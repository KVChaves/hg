import { CAR_MAX_HP, CAR_TOUGHNESS } from '../config.js';
import { bearingFrom, damagePlayer } from '../game/car.js';
import { arenaProfile, isArenaRoom } from '../game/arenaRules.js';
import { createMatch } from '../game/championship.js';
import { COLOSSEUM } from '../world/colosseum.js';
import { assignProfile, damageOpponent } from '../game/opponents.js';
import { rankedProfiles, setRankedPlaystyles } from '../game/rankedPlay.js';
import { drawBotNames, seededRandom } from '../game/opponentProfiles.js';
import { bulletArmorAt } from '../game/carUpgrades.js';
import { shakeCar } from '../game/shake.js';
import { bulletHit, RANGE_BANDS } from '../game/weaponParts.js';
import { createLeaderFlair } from '../world/leaderFlair.js';
import { titledSpec } from '../world/car/championItems.js';
import { drawOffer, draftResultTime, resolveDraft } from '../game/weaponDraft.js';
import { hazardType } from '../game/trapTypes.js';
import { BIOMES, pickMatchBiome } from '../world/biomes/index.js';
import { createHarpoonVisual } from '../world/harpoonVisual.js';

// Partida online. Cada navegador simula o próprio carro e o admin simula os bots; todos enviam a posição
// do que simulam. Dano e puxões vão para quem simula o alvo, que é quem aplica. O admin marca o ritmo:
// garagem, largada, fim da corrida e próxima rodada.

const SNAPSHOT_INTERVAL = 1 / 15;
const VOTE_TIME = 10, VOTE_RESULT_TIME = 1.8, VOTE_CHOICES = 3, VETO_TIME = 4;   // com alguém podendo excluir um mapa, a votação dura um pouco mais
const DRAFT_SETTLE = 1.5, CURSOR_INTERVAL = 1 / 15;   // sorteio de armas: com todos apontando, espera antes de revelar; envio da mão
const GARAGE_TIME = 45, GARAGE_GRACE = 1, RESULTS_TIME = 16, FINISH_GRACE = 30, PODIUM_TIME = 20;   // PODIUM_TIME: o pódio fecha sozinho, mesmo sem todos darem pronto
const ARENA_END_TIME = 4;                            // do fim do combate no Coliseu até o pódio
const HIT_FLASH_TIME = 0.3, HARPOON_HEIGHT = 0.62, NOSE_FORWARD = 2.3;
const BOT_PREFIX = 'bot';

const round = value => Math.round(value * 100) / 100;
const isBotId = id => id.startsWith(BOT_PREFIX);

export function createOnlineMatch({ arena, onRopeTripped = () => {}, onPlayerKilledBy = () => {}, onPlayerShot = () => {}, onShotDamage = () => {}, net, scene, race, car, opponents, combat, traps, mines, nets, emp, burning, foam, harpoon, pulls, weapon, look, garage, results, podium, voteScreen, draftScreen, getSpec, getLoadout, setRacerCount, setMatch, getMatch, getMatchKills, combatStats, beginRace, getBiome, playAt, creditKill, rewardKillFor, announceTrapCatch, obstacles, raceKills: killTable, addRaceKill, onLateJoin, closeWorkshop = () => {}, onSpectateRace = () => {}, onSpectateIdle = () => {} }) {
  let lead = { leader: null, time: new Map(), lost: new Map() };   // liderança da corrida (só o admin usa)
  const byId = new Map(), harpoonVisuals = new Map(), ready = new Set(), pool = [...opponents];
  let isHost = false, phase = 'idle', phaseTimer = 0, snapshotTimer = 0, finishGrace = 0;
  let podiumEnd = 0;                                 // quando o pódio fecha sozinho (relógio local; vale igual para todos)
  let vote = null;                                   // votação em andamento: { candidates, played, timeLeft, votes, veto, double, excluded }
  let draft = null;                                  // sorteio de armas: { offer, players, priority, round, taken, picks, settle, result, resultTime }
  let cursor = null, cursorTimer = 0;               // onde está a minha mão no sorteio, ainda não enviada
  const draftOks = new Set();                        // quem já deu OK para começar o sorteio (todos guardam, para um admin novo continuar)
  let raceKills = new Map(), raceStartKills = 0;     // abates de cada humano na última corrida (só o admin junta) e o meu total na largada

  const online = { podiumLeft: () => (phase === 'podium' ? Math.max(0, Math.ceil((podiumEnd - performance.now()) / 1000)) : null), active: false, watching: false, start, watch, update, markReady, unmarkReady, castVote, castVeto, confirmDraft, pickWeapon, pointWeapon, readyRoster, returnToLobby, onRoomChange, sendKill, sendCaught, sendShot, sendTrap, sendTrapBoom, sendExtinguisher, sendPull, sendMine, sendNet, sendTrip, sendEmp, sendPullEnd, sendObstacle, sendObstacleBreak, sendNitroDrain, sendDealt };
  const me = () => race.field[0];                    // assistindo, é um carro fantasma: não corre nem aparece
  const humanIds = () => race.field.filter(racer => !isBotId(racer.netId)).map(racer => racer.netId);
  const ownerOf = racer => (isBotId(racer.netId) ? net.room.hostId : racer.netId);

  function broadcast(data) {
    net.relay(data);
    handle(net.id, data);
  }

  // O que o juiz do Coliseu (game/arena.js) precisa da rede.
  const link = { get isHost() { return isHost; }, broadcast, toHost: data => net.relay(data, net.room.hostId) };

  // `ammo`: tipo de munição; quem recebe aplica o efeito dela contra o escudo e a blindagem do próprio carro.
  function sendHit(target, amount, attacker, shake = 0, ammo = null, fromShot = false) {
    if (amount <= 0) return;
    net.relay({ k: 'hit', t: target.netId, a: amount, by: attacker?.netId ?? null, ...(shake > 0 && { s: round(shake) }), ...(ammo && { m: ammo }), ...(fromShot && { w: 1 }) }, ownerOf(target));
  }

  const flair = createLeaderFlair();                // coroa do líder da season, vista no carro dele pelos outros

  function setUpRacers(room) {
    isHost = room.hostId === net.id;
    const others = room.players.filter(player => player.id !== net.id);
    const botCount = room.config.bots;
    setRacerCount(room.players.length + botCount + (online.watching ? 1 : 0));   // o fantasma não conta como piloto
    race.setPlayerName(online.watching ? '' : room.players.find(player => player.id === net.id).name);
    me().netId = net.id;
    byId.clear();
    byId.set(net.id, me());

    const taken = new Set(room.players.map(player => player.name));
    const botNames = drawBotNames(botCount, taken, seededRandom(room.matchId || room.id));   // mesma semente, mesmos nomes em todos os clientes
    setRankedPlaystyles(net.playstyles);             // cada bot imita um jogador do ranking (quem simula é o admin)
    const profiles = rankedProfiles(botCount, seededRandom(`${room.matchId || room.id}:bots`));
    opponents.forEach((op, i) => {
      const bot = i < botCount;
      op.netId = bot ? `${BOT_PREFIX}${i}` : others[i - botCount].id;
      op.remote = bot ? !isHost : true;
      op.reportsFinish = !bot;                         // humano mede o próprio tempo de chegada (game/race.js)
      op.heightKind = op.tireKind = op.bumperKind = null;              // os dos humanos chegam com a aparência deles (k: 'spec')
      op.carSpec = null;
      op.name = bot ? botNames[i] : others[i - botCount].name;
      flair.apply(op, !bot && others[i - botCount].leader);
      if (isArenaRoom(room)) {                       // Coliseu: todo carro é o de fábrica, com a vida padrão
        assignProfile(op, arenaProfile(bot ? profiles[i] : op.profile));
        op.maxHp = op.hp = CAR_MAX_HP * CAR_TOUGHNESS;
      } else if (bot) assignProfile(op, profiles[i]);
      op.onRemoteDamage = (amount, attacker, shake, ammo, fromShot) => sendHit(op, amount, attacker, shake, ammo, fromShot);
      op.onRemoteIgnite = (seconds, attacker) => net.relay({ k: 'burn', t: op.netId, s: seconds, by: attacker?.netId ?? null }, ownerOf(op));
      byId.set(op.netId, op);
    });
  }

  // `seconds` infinito: só larga quando todos derem pronto.
  function openGarage(seconds) {
    results.close();
    ready.clear();
    phase = 'garage';
    phaseTimer = seconds + GARAGE_GRACE;
    garage.openBetweenRaces(seconds, { waitsForHost: true, arena: isArenaRoom(net.room) });
  }

  function start(room) {
    online.active = true;
    race.setOnline(true);
    setUpRacers(room);
    const created = createMatch({ racerNames: race.field.map(racer => racer.name), raceCount: isArenaRoom(room) ? 1 : room.config.races });
    setMatch(created);
    phase = 'waiting';
    if (isArenaRoom(room)) {                         // o mapa é um só: direto para a garagem, escolher a arma
      created.upcomingBiome = COLOSSEUM.id;
      openGarage(Infinity);
    } else if (isHost) startVote();                  // o mapa se vota antes da garagem; a partida só larga com todos prontos
  }

  // Assistir (sem correr): monta os mesmos carros dos pilotos, todos remotos, e segue as mensagens deles. `replay` vem
  // do servidor: a largada da corrida em andamento (se houver), há quanto tempo foi, a aparência de cada um e o placar.
  let watchScore = null;
  const driverNames = () => race.field.filter(racer => !racer.ghost).map(racer => racer.name);

  function watch(room, replay) {
    online.active = online.watching = true;
    race.setOnline(true);
    race.setWatching(true);
    setUpRacers(room);
    const created = createMatch({ racerNames: driverNames(), raceCount: isArenaRoom(room) ? 1 : room.config.races });
    watchScore = replay.match;
    if (watchScore) created.restore(watchScore, driverNames());
    setMatch(created);
    phase = 'waiting';
    if (!replay.go) { onSpectateIdle('AGUARDANDO A PROXIMA CORRIDA'); return; }
    HANDLERS.go(replay.go);
    for (const [from, data] of Object.entries(replay.specs)) HANDLERS.spec(data, from);
    race.skipAhead(replay.elapsed);
  }

  // Do que os pilotos mandam para a sala, o que quem assiste acompanha (nada de votação, sorteio de armas e garagem).
  const WATCHED = new Set(['s', 'go', 'spec', 'as', 'aend', 'end', 'inter', 'podium', 'trap', 'boom', 'ob', 'obx', 'shot', 'ext', 'mine', 'net', 'emp', 'pend', 'kk']);

  // Privilégios da votação, a partir da segunda corrida: o humano que chegou na frente na última corrida pode excluir
  // um dos mapas (`x`) e o que mais abateu nela tem o voto dobrado (`d`; empate não dá a ninguém). Bot não vota, então
  // vale o humano mais bem colocado.
  function votePrivileges(match, candidates) {
    if (match.racesDone === 0) return {};
    const { leader, killer } = lastRaceLeaders(match);
    const veto = candidates.length >= VOTE_CHOICES ? leader : null;
    return { ...(veto && { x: veto }), ...(killer && { d: killer }) };
  }

  // Ids do humano mais bem colocado na última corrida e do que mais abateu nela (empate nos abates: ninguém). Nulos
  // antes da primeira corrida. Só o admin sabe os abates de todos.
  function lastRaceLeaders(match) {
    if (match.racesDone === 0) return { leader: null, killer: null };
    const humans = new Map(race.field.filter(racer => !isBotId(racer.netId)).map(racer => [racer.name, racer.netId]));
    const ids = new Set(humans.values());
    const leader = (match.lastOrder ?? []).map(name => humans.get(name)).find(Boolean) ?? null;
    const [best, next] = [...raceKills].filter(([id, kills]) => ids.has(id) && kills > 0).sort((a, b) => b[1] - a[1]);
    return { leader, killer: best && !(next && next[1] === best[1]) ? best[0] : null };
  }

  // O admin pede ao servidor os mapas da votação (server/map_offer.py), dizendo quem lidera a partida: o humano mais bem
  // colocado no placar (antes da primeira corrida, ninguém).
  function startVote() {
    const match = getMatch(), humans = new Set(voteNames().values());
    const leader = match.racesDone ? match.standings().find(entry => humans.has(entry.name))?.name : null;
    net.requestOffer(BIOMES.map(biome => biome.id), match.biomesPlayed, leader ?? null);
  }

  // Chegaram os mapas: abre a votação. Com uma só opção não há o que votar.
  net.onOffer = ids => {
    if (!online.active || !isHost || phase !== 'waiting') return;
    const match = getMatch(), played = [...match.biomesPlayed], candidates = ids.map(id => BIOMES.find(biome => biome.id === id)).filter(Boolean);
    if (!candidates.length) candidates.push(pickMatchBiome([...played]));
    if (candidates.length === 1) { broadcast({ k: 'vr', b: candidates[0].id, p: played, auto: true }); return; }
    const privileges = votePrivileges(match, candidates);
    broadcast({ k: 'vt', c: candidates.map(biome => biome.id), p: played, n: match.racesDone + 1, tot: match.raceCount, s: VOTE_TIME + (privileges.x ? VETO_TIME : 0), ...privileges });
  };

  const voteNames = () => new Map(race.field.filter(racer => !isBotId(racer.netId)).map(racer => [racer.netId, racer.name]));
  const showVotes = () => voteScreen.setVotes(vote.votes, voteNames());
  const voteWeight = player => (player === vote.double ? 2 : 1);

  // Maioria vence (o voto dobrado conta 2); empate (ou ninguém votou) o admin sorteia entre os empatados e avisa todos.
  function resolveVote() {
    const tally = new Map(vote.candidates.filter(id => id !== vote.excluded).map(id => [id, 0]));
    for (const [player, choice] of vote.votes) if (tally.has(choice)) tally.set(choice, tally.get(choice) + voteWeight(player));
    const top = Math.max(...tally.values()), tied = [...tally].filter(([, count]) => count === top).map(([id]) => id);
    broadcast({ k: 'vr', b: tied[Math.floor(Math.random() * tied.length)], p: vote.played });
  }

  // O jogador clicou num mapa: vale o último clique até a votação acabar.
  function castVote(biomeId) {
    if (phase === 'vote' && biomeId !== vote.excluded) broadcast({ k: 'vv', b: biomeId });
  }

  // O líder da última corrida tirou um mapa da votação (uma vez só).
  function castVeto(biomeId) {
    if (phase === 'vote' && vote.veto === net.id && !vote.excluded) broadcast({ k: 'vx', b: biomeId });
  }

  // Na largada guarda o meu total de abates; no fim manda ao admin quantos foram nesta corrida.
  function reportRaceKills() {
    const kills = getMatchKills() - raceStartKills;
    if (isHost) { raceKills.set(net.id, kills); shareRaceKills(); }
    else net.relay({ k: 'rk', n: kills }, net.room.hostId);
  }

  // O admin junta os abates da corrida de todos (os dele e dos bots já estão em `killTable`; os dos outros humanos vêm em `rk`)
  // e manda a tabela a todos, para a tela de resultados mostrar o rei dos abates. Reenvia a cada relato novo.
  function shareRaceKills() {
    const table = new Map(killTable);
    for (const [id, kills] of raceKills) {
      const name = race.field.find(racer => racer.netId === id)?.name;
      if (name) table.set(name, kills);
    }
    for (const [name, kills] of table) killTable.set(name, kills);
    net.relay({ k: 'kk', n: [...table] });
  }

  // O jogador terminou a garagem: avisa todos e espera a largada.
  function markReady() {
    ready.add(net.id);
    net.relay({ k: 'ready' });
  }

  // Desmarcou o pronto (garagem ou pódio): a espera volta a contar com ele.
  function unmarkReady() {
    if (!ready.delete(net.id)) return;
    net.relay({ k: 'ready', off: 1 });
  }

  function readyRoster() {
    if (!online.active || !['garage', 'podium', 'draftReady', 'draft'].includes(phase)) return null;
    const isReady = id => (phase === 'draftReady' ? draftOks.has(id) : phase === 'draft' ? !draft.players.includes(id) || id in draft.taken || draft.picks.has(id) : ready.has(id));
    const players = race.field.filter(racer => !isBotId(racer.netId))
      .map(racer => ({ id: racer.netId, name: racer.name, ready: isReady(racer.netId), isMe: racer === me() }));
    return { canKick: isHost, players };
  }

  function launchRace() {
    const names = race.field.map(racer => racer.name);
    const previous = getMatch().nextGrid?.filter(name => names.includes(name));
    const grid = previous ?? [...names].sort(() => Math.random() - 0.5);
    const match = getMatch(), biomeId = match.upcomingBiome ?? pickMatchBiome(match.biomesPlayed).id;   // o sorteado entre as corridas, se houver
    broadcast({ k: 'go', b: biomeId, s: Math.floor(Math.random() * 1e9), g: grid });
  }

  function stepHost(dt) {
    if (phase === 'garage') {
      phaseTimer -= dt;
      if (phaseTimer <= 0 || humanIds().every(id => ready.has(id))) launchRace();
    } else if (phase === 'race' && !arena.active && race.started && !race.finished) {
      trackLead(dt);
      const humans = race.field.filter(racer => !isBotId(racer.netId));
      const done = humans.filter(racer => race.hasFinished(racer)).length;
      if (done > 0) finishGrace += dt;
      if (done === humans.length || finishGrace >= FINISH_GRACE) {
        const finished = race.closeForAll();
        net.endRace(getBiome()?.id, raceResults(finished));
        broadcast({ k: 'end', r: finished });
      }
    } else if (phase === 'results' && (phaseTimer -= dt) <= 0) {
      phase = 'waiting';
      const match = getMatch();
      match.setRaceKills(match.racesDone - 1, killTable);   // os abates finais da corrida vão junto, para quem entra agora
      broadcast({ k: match.isOver ? 'podium' : 'inter', m: match.snapshot() });
    } else if (phase === 'podium' && (humanIds().every(id => ready.has(id)) || performance.now() >= podiumEnd)) {
      phase = 'waiting';
      net.endMatch();
    }
  }

  // Liderança, medida só pelo admin para todos verem o mesmo número: tempo na frente e quantas vezes perdeu a ponta.
  // Para de contar quando alguém cruza a linha (dali em diante a ordem não é mais disputa).
  function trackLead(dt) {
    if (race.field.some(racer => race.hasFinished(racer))) return;
    const leader = race.order[0]?.name;
    if (!leader) return;
    if (lead.leader && leader !== lead.leader) lead.lost.set(lead.leader, (lead.lost.get(lead.leader) ?? 0) + 1);
    lead.leader = leader;
    lead.time.set(leader, (lead.time.get(leader) ?? 0) + dt);
  }

  // Ordem de chegada da corrida, com o id de rede de cada humano (os bots vão só com o nome).
  function raceResults(finished) {
    return finished.map((entry, i) => {
      const racer = race.field.find(candidate => candidate.name === entry.name);
      const human = racer && !isBotId(racer.netId);
      return {
        ...(human ? { id: racer.netId } : {}), name: entry.name, position: i + 1, time: entry.time,
        lead: Math.min(entry.time, Math.round((lead.time.get(entry.name) ?? 0) * 10) / 10),   // a liderança é do relógio do admin; o tempo, do piloto
        lost: lead.lost.get(entry.name) ?? 0,
      };
    });
  }

  function snapshotOf(racer) {
    const isMe = racer === me(), state = isMe ? car : racer;
    const tip = (isMe ? harpoon.tip : combat.harpoonTip(racer));
    const dist = isMe ? race.playerDist : racer.dist, lane = isMe ? car.lateral : racer.lane;
    const speed = isMe ? car.speed : racer.v, vx = isMe ? car.vx : -Math.sin(racer.yaw) * racer.v, vz = isMe ? car.vz : -Math.cos(racer.yaw) * racer.v;
    const health = isMe ? car.health : racer.hp / racer.maxHp, dead = isMe ? Math.max(0, car.wrecked) : Math.max(0, racer.dead);
    const pitch = isMe ? car.pitch : racer.group.rotation.x;
    return [
      racer.netId, round(dist), round(lane), round(racer.x), round(racer.y), round(racer.z), round(racer.yaw), round(pitch),
      round(speed), round(vx), round(vz), round(health), round(dead), round(isMe ? car.invulnerable : racer.protectedFor),
      state.overturned ? 1 : 0, (isMe ? car.nitroActive : racer.nitroActive) ? 1 : 0,
      state.rig.active ? 1 : 0, round(state.rig.angle), round(state.rig.y), tip ? tip.map(round) : 0,
      (isMe ? car.effects : racer.effects).burning > 0 ? 1 : 0,
      (isMe ? car.effects : racer.effects).shield > 0 ? 1 : 0,
      round((isMe ? car.effects : racer.effects).cloak),
      isMe ? round(race.ownFinishTime) : 0,           // repetido em todo retrato: um pacote perdido ou um admin novo não o perdem
      round(isMe ? CAR_MAX_HP * car.armor : racer.maxHp),   // vida máxima, para a tabela do TAB: só quem simula sabe as melhorias do carro
      round((isMe ? car.effects : racer.effects).veil ?? 0),   // fumaça da munição fumígena
    ];
  }

  function sendSnapshots(frameTime) {
    if (online.watching || (snapshotTimer -= frameTime) > 0) return;
    snapshotTimer = SNAPSHOT_INTERVAL;
    const local = race.field.filter(racer => !racer.remote);
    net.relay({ k: 's', r: local.map(snapshotOf) });
  }

  function receiveSnapshot(values) {
    const racer = byId.get(values[0]);
    if (!racer || !racer.remote) return;
    const [, dist, lane, x, y, z, yaw, pitch, v, vx, vz, health, dead, protectedFor, overturned, nitro, rigActive, rigAngle, rigY, tip, burningNow, shieldNow, cloakNow = 0, finishedAt = 0, lifeMax = 0, veilNow = 0] = values;
    if (finishedAt > 0 && racer.reportsFinish) race.reportFinish(racer, finishedAt);
    racer.lifeMax = lifeMax;
    racer.snapshot = {
      dist, lane, x, y, z, yaw, pitch, v, vx, vz, health, dead, protectedFor, age: 0,
      overturned: Boolean(overturned), nitro: Boolean(nitro), rigActive: Boolean(rigActive), rigAngle, rigY, tip: tip || null,
    };
    racer.effects.shield = shieldNow ? 1 : 0;        // idem: só desenha a bolha
    racer.effects.burning = burningNow ? 1 : 0;      // só para mostrar as chamas; quem queima é o navegador dele
    if (cloakNow > 0 && racer.effects.cloak <= 0) playAt('cloak', racer.x, racer.z);
    racer.effects.cloak = cloakNow;                  // segundos que faltam: aqui só some o carro e ninguém trava nele (game/race.js desconta entre retratos)
    // Fumaça da fumígena: de longe (além da faixa curta) o carro some como na camuflagem; de perto continua à vista.
    racer.effects.veil = veilNow;
    if (veilNow > 0 && Math.hypot(x - car.x, z - car.z) > RANGE_BANDS.short) racer.effects.cloak = Math.max(racer.effects.cloak, veilNow);
  }

  function drawRemoteHarpoons() {
    for (const racer of race.field) {
      if (!racer.remote) continue;
      const tip = racer.snapshot?.tip;
      if (!tip && !harpoonVisuals.has(racer)) continue;
      if (!harpoonVisuals.has(racer)) harpoonVisuals.set(racer, createHarpoonVisual(scene));
      const visual = harpoonVisuals.get(racer);
      if (!tip) { visual.hide(); continue; }
      visual.show(racer.x - Math.sin(racer.yaw) * NOSE_FORWARD, racer.y + HARPOON_HEIGHT, racer.z - Math.cos(racer.yaw) * NOSE_FORWARD, tip[0], tip[1], tip[2]);
    }
  }

  // Contagem da votação (em todos os navegadores) e a pausa curta para ver o mapa escolhido antes da garagem.
  function tickVote(dt) {
    if (phase === 'vote' && vote) {
      vote.timeLeft = Math.max(0, vote.timeLeft - dt);
      voteScreen.setTime(vote.timeLeft);
      if (isHost && (vote.timeLeft <= 0 || humanIds().every(id => vote.votes.has(id)))) resolveVote();
    } else if (phase === 'voteResult' && (phaseTimer -= dt) <= 0) {
      voteScreen.close();
      if (draftEnabled()) openDraftGate();
      else openGarage(firstGarageOr(GARAGE_TIME));
    }
  }

  const draftEnabled = () => net.room?.config.weaponDraft === true;   // desligado por padrão: só com o admin ligando
  const firstGarageOr = seconds => (getMatch().racesDone === 0 ? Infinity : seconds);   // antes da 1ª corrida a garagem não tem tempo

  // As telas do sorteio cobrem tudo: garagem e oficina abertas por baixo ainda receberiam os cliques.
  function clearForDraft() {
    voteScreen.close();
    results.close();
    closeWorkshop();
    if (garage.isOpen) garage.closeAfterWait();
  }

  // Antes de a mesa aparecer, todos os humanos dão OK; só então o admin sorteia as armas.
  function openDraftGate() {
    clearForDraft();
    phase = 'draftReady';
    draft = null;
    const match = getMatch();
    draftScreen.openGate({ myId: net.id, number: match.racesDone + 1, total: match.raceCount });
  }

  // O mesmo botão dá e tira o OK, enquanto a mesa não aparece.
  function confirmDraft() {
    if (phase === 'draftReady') broadcast({ k: 'wo', ...(draftOks.has(net.id) && { off: 1 }) });
  }

  // Sorteio de armas (game/weaponDraft.js), entre a votação do mapa e a garagem. O admin monta a mesa, junta quem
  // apontou para onde e decide as disputas; todos animam a mesma revelação e entram juntos na garagem.
  function startDraft() {
    const match = getMatch(), players = humanIds();
    const { offer, seen } = drawOffer(match.weaponCycle.seen, players.length, match.weaponCycle.last);
    broadcast({ k: 'wd', o: offer, p: players, c: seen, n: match.racesDone + 1, tot: match.raceCount, r: 1, tk: {}, pr: lastRaceLeaders(match) });
  }

  const draftPlayers = () => draft.players.filter(id => byId.has(id));   // quem saiu no meio não segura o sorteio
  const stillChoosing = taken => draftPlayers().filter(id => !(id in taken));
  const freeWeapons = () => draft.offer.filter(id => !Object.values(draft.taken).includes(id));
  const showPicks = () => { draftScreen.setPlayers(draftPlayers()); draftScreen.setPicks(draft.picks, voteNames()); };

  // O jogador clicou numa arma livre: vale o último clique até a revelação.
  function pickWeapon(weaponId) {
    if (phase === 'draft' && draft.players.includes(net.id) && !(net.id in draft.taken) && freeWeapons().includes(weaponId)) broadcast({ k: 'wp', w: weaponId, r: draft.round });
  }

  // Posição da minha mão na mesa; sai no próximo envio.
  function pointWeapon(x, y) {
    if (draft) cursor = [Math.round(x), Math.round(y)];
  }

  function sendCursor(dt) {
    if ((cursorTimer -= dt) > 0 || !cursor) return;
    cursorTimer = CURSOR_INTERVAL;
    net.relay({ k: 'wc', x: cursor[0], y: cursor[1] });
    cursor = null;
  }

  function resolveWeaponDraft() {
    const players = stillChoosing(draft.taken), result = resolveDraft({ offer: freeWeapons(), players, picks: draft.picks, priority: draft.priority });
    broadcast({ k: 'wr', a: result.assigned, d: result.duels, p: [...draft.picks].filter(([id]) => players.includes(id)) });
  }

  function tickDraft(dt) {
    if (phase === 'draftReady') {
      if (isHost && humanIds().every(id => draftOks.has(id))) startDraft();
      return;
    }
    if (phase !== 'draft' && phase !== 'draftResult') return;
    sendCursor(dt);
    if (phase === 'draft') {
      // Sem tempo limite: a revelação só vem quando todos que faltam apontarem (o admin pode expulsar quem sumiu).
      const everyone = stillChoosing(draft.taken).every(id => draft.picks.has(id));
      draft.settle = everyone ? (draft.settle ?? DRAFT_SETTLE) - dt : null;
      if (isHost && everyone && draft.settle <= 0) resolveWeaponDraft();
      return;
    }
    phaseTimer -= dt;
    draftScreen.setElapsed(draft.resultTime - Math.max(0, phaseTimer));
    if (phaseTimer > 0) return;
    const taken = { ...draft.taken, ...draft.result.assigned };
    if (!stillChoosing(taken).length) {
      draftScreen.close();
      openGarage(firstGarageOr(GARAGE_TIME));
    } else if (isHost) broadcast({ k: 'wn', r: draft.round + 1, tk: taken });   // quem perdeu aponta de novo
  }

  function update(frameTime) {
    if (!online.active) return;
    flair.update(performance.now() / 1000);
    tickVote(frameTime);
    tickDraft(frameTime);
    if (isHost) stepHost(frameTime);
    if (phase === 'race') {
      arena.update(frameTime, link);
    }
    if (phase === 'race' || (phase === 'results' && arena.active)) {   // no Coliseu os carros seguem se movendo até o pódio
      sendSnapshots(frameTime);
      drawRemoteHarpoons();
    }
  }

  function receiveHit({ t, a, by, s = 0, m = null, w = 0 }) {
    const target = byId.get(t), attacker = byId.get(by);
    if (!target || target.remote) return;
    let destroyed = false, dealt = 0;
    if (target === me()) {
      // Só o tiro que tira a última vida abate: os que chegam antes do carro começar a capotar não contam de novo.
      const wasAlive = car.health > 0 && car.wrecked <= 0;
      const distance = attacker ? Math.hypot(attacker.x - car.x, attacker.z - car.z) : 0;   // as placas protegem pela faixa de onde veio o tiro
      const bullet = m !== 'power';                  // dano das peças do carro dele: não é bala
      const amount = bullet && m !== 'ap' ? car.guard?.bulletTaken(a) ?? a : a;
      const hit = bulletHit(m, amount, bullet ? bulletArmorAt(car.parts, distance) : 1, car.effects.shield > 0);
      dealt = damagePlayer(car, hit.amount / CAR_MAX_HP, hit.pierce, attacker) * CAR_MAX_HP;
      destroyed = wasAlive && car.health <= 0;
      if (s > 0 && car.health > 0) shakeCar(car, s * car.shakeScale);
      if (destroyed) onPlayerKilledBy(attacker);
      if (attacker) {
        onPlayerShot();
        combat.hitFlash = HIT_FLASH_TIME;
        combat.hitAngle = bearingFrom(car, look, attacker.x, attacker.z);
      }
    } else {
      destroyed = damageOpponent(target, a, attacker, s, m);
      dealt = target.shotDamage;
      if (destroyed) arena.noteKill(target, attacker);
    }
    // Tiro de arma: devolve ao atirador o dano que de fato chegou (só aqui se sabem placas, vidro e peças).
    if (w && attacker && dealt > 0) net.relay({ k: 'dm', t, d: round(dealt) }, ownerOf(attacker));
    if (destroyed && attacker) sendKill(target, attacker, 'shot');
  }

  const HANDLERS = {
    s: data => data.r.forEach(receiveSnapshot),
    vt: data => {
      const match = getMatch();
      if (!match) return;
      results.close();
      ready.clear();
      match.upcomingBiome = null;
      phase = 'vote';
      vote = { candidates: data.c, played: data.p, timeLeft: data.s, votes: new Map(), veto: data.x ?? null, double: data.d ?? null, excluded: data.e ?? null };
      const names = voteNames();
      voteScreen.open({
        candidates: data.c.map(id => BIOMES.find(biome => biome.id === id)), played: data.p, number: data.n, total: data.tot, seconds: VOTE_TIME + (data.x ? VETO_TIME : 0), myId: net.id,
        veto: vote.veto, double: vote.double, excluded: vote.excluded, vetoName: names.get(vote.veto), doubleName: names.get(vote.double),
      });
      voteScreen.setTime(data.s);
      showVotes();
    },
    vv: (data, from) => {                            // `by`: o admin repassa os votos já dados a quem entrou no meio
      if (phase !== 'vote' || !vote.candidates.includes(data.b) || data.b === vote.excluded) return;
      vote.votes.set(data.by ?? from, data.b);
      showVotes();
    },
    vx: (data, from) => {                            // mapa excluído: os votos nele caem e quem votou escolhe outro
      if (phase !== 'vote' || from !== vote.veto || vote.excluded || !vote.candidates.includes(data.b)) return;
      vote.excluded = data.b;
      for (const [player, choice] of [...vote.votes]) if (choice === data.b) vote.votes.delete(player);
      voteScreen.setExcluded(data.b);
      showVotes();
    },
    wg: () => {                                      // quem entrou no meio: também dá OK antes de a mesa aparecer
      if (getMatch() && phase !== 'draftReady') openDraftGate();
    },
    wo: (data, from) => {                            // `by`: o admin repassa os OKs já dados a quem entrou no meio; `off`: tirou o OK
      if (data.off) draftOks.delete(from);
      else draftOks.add(data.by ?? from);
    },
    wd: data => {                                    // mesa nova: o ciclo de armas anda junto, para quem assumir o admin depois
      const match = getMatch();                      // `r` e `tk`: quem entra no meio pega a rodada em andamento e quem já tem arma
      if (!match) return;
      match.weaponCycle = { seen: [...data.c], last: [...data.o] };
      clearForDraft();
      phase = 'draft';
      draft = { offer: data.o, players: data.p, priority: data.pr, round: data.r, taken: data.tk, picks: new Map(), settle: null, result: null, resultTime: 0 };
      cursor = null;
      draftScreen.open({ offer: data.o, players: data.p, names: voteNames(), myId: net.id, number: data.n, total: data.tot, priority: data.pr });
      draftScreen.nextRound(data.r, data.tk);
      showPicks();
    },
    wn: data => {                                    // nova rodada, aberta pelo admin; as escolhas dela chegam sempre depois
      if (!draft || phase !== 'draftResult') return;
      phase = 'draft';
      Object.assign(draft, { round: data.r, taken: data.tk, picks: new Map(), settle: null, result: null });
      draftScreen.nextRound(data.r, data.tk);
      showPicks();
    },
    wp: (data, from) => {                            // `by`: o admin repassa as escolhas já feitas a quem entrou no meio
      const player = data.by ?? from;
      if (phase !== 'draft' || data.r !== draft.round || !draft.players.includes(player) || player in draft.taken || !freeWeapons().includes(data.w)) return;
      draft.picks.set(player, data.w);
      draft.settle = null;                           // mudou de ideia: a espera recomeça
      showPicks();
    },
    wc: (data, from) => { if (draft) draftScreen.setCursor(from, data.x, data.y); },
    wr: data => {
      if (phase !== 'draft') return;
      draft.result = { assigned: data.a, duels: data.d };
      draft.picks = new Map(data.p);
      draft.resultTime = draftResultTime(data.d);
      phase = 'draftResult';
      phaseTimer = data.t ?? draft.resultTime;       // `t`: quem entrou no meio da revelação pega o tempo que falta
      draftScreen.setNames(voteNames());
      draftScreen.showResult({ assigned: data.a, duels: data.d, picks: draft.picks });
      draftScreen.setElapsed(draft.resultTime - phaseTimer);
      if (data.a[net.id]) garage.lockWeapon(data.a[net.id]);   // a garagem só deixa equipar a arma conquistada
    },
    rk: (data, from) => { if (isHost) { raceKills.set(from, data.n); shareRaceKills(); } },
    kk: data => { if (!isHost) { killTable.clear(); for (const [name, kills] of data.n) killTable.set(name, kills); } },
    vr: data => {
      const match = getMatch();
      if (!match) return;
      match.biomesPlayed = [...data.p, data.b];
      draftOks.clear();                              // aqui, e não ao abrir a tela: o OK de quem a abriu antes não se perde
      match.upcomingBiome = data.b;
      if (!data.auto && voteScreen.isOpen) voteScreen.showResult(data.b);
      phase = 'voteResult';
      phaseTimer = data.auto ? 0.1 : VOTE_RESULT_TIME;
    },
    ad: data => arena.death(data.v, data.by, link),
    as: data => arena.receive(data),
    aend: data => {
      if (phase !== 'race' || !arena.active) return;
      race.applyFinish(arena.finish(data));
      killTable.clear();
      for (const row of arena.board()) killTable.set(row.name, row.kills);
      phase = 'results';
      phaseTimer = ARENA_END_TIME;
    },
    hit: receiveHit,
    dm: data => { const target = byId.get(data.t); if (target) onShotDamage(target, data.d); },
    dd: data => combatStats.dealt(data.d),
    nd: data => {                                    // para-choque ladrão de nitro de outro jogador: o nosso carro perde nitro
      const target = byId.get(data.t);
      if (target === me()) car.nitro = Math.max(0, car.nitro - data.a);
      else if (target && !target.remote) target.nitro = Math.max(0, target.nitro - data.a);
    },
    kill: data => {
      if (data.b) { addRaceKill(byId.get(data.b)); rewardKillFor(byId.get(data.b)); return; }   // abate de bot: o admin conta
      creditKill(byId.get(data.t), data.c);
      weapon.hitMarker = 0.4;
    },
    caught: data => {
      const racer = byId.get(data.t);
      if (data.by !== net.id || !racer) return;
      combatStats.trapScored(data.n);
      announceTrapCatch(racer, hazardType(data.i));
    },
    burn: data => {
      const target = byId.get(data.t);
      if (target && !target.remote) burning.ignite(target, byId.get(data.by) ?? null, data.s);
    },
    shot: data => { learnWeapon(data.w, data.f); combat.showRemoteShot(data.w, data.f, data.e); },
    ob: data => obstacles.spawnFromNetwork(data),
    obx: data => obstacles.removeFromNetwork(data.n),
    trap: data => traps.placeFromNetwork(data.i, data.d, data.l, byId.get(data.by), data.n),
    boom: data => traps.detonateFromNetwork(data.n),
    ext: data => {
      const racer = byId.get(data.r);
      if (!racer) return;
      foam.spray(racer);
      if (data.s !== 0) playAt('extinguisher', racer.x, racer.z);   // o jato manda vários pulsos; o som vem só em alguns
    },
    mine: data => {                                  // outro navegador grudou uma mina: aqui só o aviso e a explosão
      const owner = byId.get(data.o), target = byId.get(data.t);
      if (owner && target) mines.addGhost(owner, target, data.f, data.n);
    },
    net: data => {                                   // alguém prendeu um carro na rede: trava se ele é nosso e mostra a rede
      const target = byId.get(data.t);
      if (target) nets.catchFromNetwork(target);
    },
    emp: data => {
      const owner = byId.get(data.r);
      if (owner) emp.receive(owner);
    },
    trip: data => {                                  // alguém atravessou um cabo de arpão: aplica o tranco se o carro é nosso
      const racer = byId.get(data.t);
      if (!racer || racer.remote) return;
      pulls.trip(racer, data.s);
      onRopeTripped(racer);
    },
    pend: data => {                                  // o dono soltou o cabo do arpão
      const owner = byId.get(data.by);
      if (owner) pulls.endFrom(owner);
    },
    pull: data => {
      const target = byId.get(data.t);
      if (target && !target.remote) pulls.start(target, byId.get(data.by));
    },
    spec: (data, from) => {
      const racer = byId.get(from);
      if (!racer) return;
      // Itens de campeão só valem se o servidor diz que este jogador venceu a season.
      const look = titledSpec(data.s, net.room?.players.find(player => player.id === from)?.titles ?? []);
      racer.model?.apply(look);
      racer.carSpec = look;                          // para o retrato do vencedor nos resultados
      // Das peças dele, o que muda a conta daqui: o peso do chassi nas batidas e o pneu de aço nos tiros.
      if (isArenaRoom(net.room)) return;             // no Coliseu as peças não valem
      racer.heightKind = data.s.heightKind;
      racer.tireKind = data.s.tireKind;
      racer.bumperKind = data.s.bumper;
    },
    ready: (data, from) => { if (data.off) ready.delete(from); else ready.add(from); },
    go: data => {
      if (online.watching) {                          // a sala pode ter mudado desde a corrida anterior
        const before = watchScore ?? getMatch().snapshot();
        setUpRacers(net.room);
        getMatch().restore(before, driverNames());
        onSpectateRace();
      }
      getMatch().upcomingBiome = null;
      garage.closeAfterWait();
      for (const visual of harpoonVisuals.values()) visual.hide();
      beginRace(data.b === COLOSSEUM.id ? COLOSSEUM : BIOMES.find(biome => biome.id === data.b), data.s, data.g);
      if (!online.watching) {
        net.relay({ k: 'spec', s: getSpec() });
        if (!arena.active) net.sendLoadout(getLoadout());
      }
      phase = 'race';
      finishGrace = 0;
      lead = { leader: null, time: new Map(), lost: new Map() };
      raceKills = new Map();
      raceStartKills = getMatchKills();
      snapshotTimer = 0;
    },
    end: data => {
      if (!race.finished) race.applyFinish(data.r);
      if (!online.watching && race.field.includes(me())) {
        if (!isArenaRoom(net.room)) net.sendCombat(combatStats.snapshot());      // cada humano manda as próprias; o Coliseu não conta
        reportRaceKills();
      }
      phase = 'results';
      phaseTimer = RESULTS_TIME;
    },
    inter: data => {
      if (online.watching) {
        watchScore = data.m;
        getMatch().restore(data.m, driverNames());
        phase = 'waiting';
        onSpectateIdle('AGUARDANDO A PROXIMA CORRIDA');
        return;
      }
      if (!online.active) { joinLate(data.m); return; }
      getMatch().upcomingBiome = null;
      resyncRoster(data.m);
      results.close();
      phase = 'waiting';
      if (isHost) startVote();                       // o próximo mapa se vota antes de voltar à garagem
    },
    podium: () => {
      if (online.watching) {
        phase = 'waiting';
        onSpectateIdle(`FIM DA PARTIDA. VENCEDOR: ${getMatch().standings()[0]?.name.toUpperCase() ?? '-'}`);
        return;
      }
      results.close();
      ready.clear();
      phase = 'podium';
      podiumEnd = performance.now() + PODIUM_TIME * 1000;
      podium.open(getMatch());
    },
  };

  // Todos deram pronto no pódio: desfaz a partida para a sala poder começar outra.
  function returnToLobby() {
    online.active = false;
    phase = 'idle';
    race.setOnline(false);
    for (const visual of harpoonVisuals.values()) visual.hide();
    for (const op of pool) {
      op.remote = false;
      op.reportsFinish = false;
      op.snapshot = null;
      op.lifeMax = 0;
      op.name = op.profile.name;
      flair.clear(op);
      op.model.apply(op.livery);
      op.carSpec = null;
    }
    podium.close();
    results.close();
    voteScreen.close();
    draftScreen.close();
    vote = null;
    draft = null;
    draftOks.clear();
    garage.lockWeapon(null);                         // fora da partida, a arma volta a ser a do jogador
    setMatch(null);
  }

  // Entrou com a partida em andamento: esperou a corrida acabar e agora entra na garagem entre as corridas.
  function joinLate(matchData) {
    const room = net.room;
    if (!room || room.phase !== 'playing' || !matchData) return;
    online.active = true;
    race.setOnline(true);
    setUpRacers(room);
    const names = race.field.map(racer => racer.name);
    const created = createMatch({ racerNames: names, raceCount: isArenaRoom(room) ? 1 : room.config.races });
    created.restore(matchData, names);
    setMatch(created);
    onLateJoin();
    if (matchData.upcomingBiome) openGarage(isArenaRoom(room) ? Infinity : GARAGE_TIME);   // mapa já escolhido: entra na garagem; senão espera a votação em andamento
    else { results.close(); phase = 'waiting'; }
  }

  // Quem entrou (ou saiu) durante a corrida passa a valer na garagem seguinte: a vaga livre vira um carro novo.
  function resyncRoster(matchData) {
    const room = net.room;
    if (!room || !matchData) return;
    const known = race.field.filter(racer => !isBotId(racer.netId)).map(racer => racer.netId);
    const knownBots = race.field.length - known.length;
    if (knownBots === room.config.bots && room.players.length === known.length && room.players.every(player => known.includes(player.id))) return;
    setUpRacers(room);
    getMatch().restore(matchData, race.field.map(racer => racer.name));
  }

  function handle(from, data) {
    if (online.watching && !WATCHED.has(data.k)) return;
    if (online.active || (data.k === 'inter' && net.room?.phase === 'playing')) HANDLERS[data.k]?.(data, from);
  }
  net.onGame = handle;

  // Quem saiu durante a partida sai também da pista.
  function renameRacer(racer, name) {
    getMatch().renameRacer(racer.name, name);
    race.renameRacer(racer, name);
  }

  // Renomear na garagem: o servidor garante nome único entre os jogadores e o bot cede o dele, como na montagem da sala.
  function applyRenames(room) {
    for (const player of room.players) {
      const racer = byId.get(player.id);
      if (!racer || racer.name === player.name) continue;
      const bot = race.field.find(candidate => isBotId(candidate.netId) && candidate.name === player.name);
      if (bot) renameRacer(bot, `${player.name} Bot`);
      renameRacer(racer, player.name);
    }
  }

  function onRoomChange(room) {
    if (!online.active) return;
    if (online.watching) {                             // só tira quem saiu; quem entrou aparece na próxima largada
      for (const racer of [...race.field]) {
        if (racer.ghost || isBotId(racer.netId) || room.players.some(player => player.id === racer.netId)) continue;
        harpoonVisuals.get(racer)?.hide();
        byId.delete(racer.netId);
        race.removeRacer(racer);
      }
      return;
    }
    applyRenames(room);
    const nowHost = room.hostId === net.id;
    if (nowHost !== isHost) {                          // o admin saiu e este jogador assumiu: passa a simular os bots
      isHost = nowHost;
      for (const racer of race.field) if (isBotId(racer.netId)) racer.remote = !isHost;
      if (isHost && phase === 'waiting' && !isArenaRoom(room)) startVote();   // o admin saiu antes de abrir a votação
    }
    for (const racer of [...race.field]) {
      if (racer === me() || isBotId(racer.netId) || room.players.some(player => player.id === racer.netId)) continue;
      harpoonVisuals.get(racer)?.hide();
      byId.delete(racer.netId);
      ready.delete(racer.netId);
      race.removeRacer(racer);
    }
    // Quem entra enquanto todos ainda estão na garagem não espera a corrida: todos o encaixam na pista agora
    // e o admin manda a ele o placar para entrar na garagem junto.
    if (phase === 'vote') for (const id of [...vote.votes.keys()]) if (!room.players.some(player => player.id === id)) vote.votes.delete(id);
    if (phase === 'draft' || phase === 'draftResult') {
      for (const id of [...draft.picks.keys()]) if (phase === 'draft' && !byId.has(id)) draft.picks.delete(id);
      draftScreen.setPlayers(draftPlayers());
      draftScreen.setNames(voteNames());
    }
    if (phase === 'draftReady') for (const id of [...draftOks]) if (!room.players.some(player => player.id === id)) draftOks.delete(id);
    if (['garage', 'vote', 'voteResult', 'draftReady', 'draft', 'draftResult'].includes(phase)) {
      const joined = room.players.filter(player => !byId.has(player.id));
      if (joined.length) {
        resyncRoster(getMatch().snapshot());
        if (isHost) for (const player of joined) {
          net.relay({ k: 'inter', m: getMatch().snapshot() }, player.id);
          if (phase === 'vote') {
            net.relay({ k: 'vt', c: vote.candidates, p: vote.played, n: getMatch().racesDone + 1, tot: getMatch().raceCount, s: vote.timeLeft, ...(vote.veto && { x: vote.veto }), ...(vote.double && { d: vote.double }), ...(vote.excluded && { e: vote.excluded }) }, player.id);
            for (const [by, b] of vote.votes) net.relay({ k: 'vv', b, by }, player.id);
          }
          if (draftEnabled() && (phase === 'voteResult' || phase === 'draftReady')) {
            net.relay({ k: 'wg' }, player.id);
            for (const by of draftOks) net.relay({ k: 'wo', by }, player.id);
          }
          if ((phase === 'draft' || phase === 'draftResult') && draft) {
            const match = getMatch();
            net.relay({ k: 'wd', o: draft.offer, p: draft.players, c: match.weaponCycle.seen, n: match.racesDone + 1, tot: match.raceCount, r: draft.round, tk: draft.taken, pr: draft.priority }, player.id);
            for (const [by, w] of draft.picks) net.relay({ k: 'wp', w, by, r: draft.round }, player.id);
            if (draft.result) net.relay({ k: 'wr', a: draft.result.assigned, d: draft.result.duels, p: [...draft.picks], t: Math.max(0.1, phaseTimer) }, player.id);
          }
        }
      }
    }
    if (phase === 'vote' && vote) showVotes();
  }

  // Avisa o piloto humano que destruiu ou pegou numa armadilha um carro simulado aqui.
  // `cause`: como foi destruído (ver ui/feats.js), para as estatísticas de quem abateu.
  function sendKill(victim, killer, cause) {
    if (!online.active) return;
    // Bot: quem recompensa é o admin, que simula os bots (`b` diz qual bot).
    if (isBotId(killer.netId)) net.relay({ k: 'kill', t: victim.netId, b: killer.netId }, net.room.hostId);
    else net.relay({ k: 'kill', t: victim.netId, ...(cause && { c: cause }) }, killer.netId);
  }
  // `id`: qual armadilha pegou, para o dono contar as que acertaram alguém.
  function sendCaught(victim, type, owner, id) {
    if (online.active && !isBotId(owner.netId)) net.relay({ k: 'caught', t: victim.netId, i: type.id, by: owner.netId, n: id }, owner.netId);
  }

  // Quem é visto atirando revela a arma: os bots daqui passam a levá-la em conta (botStyles.weaponOf).
  // O tiro não diz quem atirou, então vale o carro remoto mais perto da boca do cano.
  const SHOOTER_REACH = 5;
  function learnWeapon(weaponId, start) {
    let shooter = null, nearest = SHOOTER_REACH;
    for (const racer of race.field) {
      if (!racer.remote) continue;
      const distance = Math.hypot(racer.wx - start[0], racer.wz - start[2]);
      if (distance < nearest) { nearest = distance; shooter = racer; }
    }
    if (shooter) shooter.weaponId = weaponId;
  }

  function sendShot(weaponId, from, end) {
    if (!online.active) return;
    net.relay({ k: 'shot', w: weaponId, f: [round(from.x), round(from.y), round(from.z)], e: [round(end.x), round(end.y), round(end.z)] });
  }
  function sendTrap(type, dist, lane, owner, id) {
    if (online.active) net.relay({ k: 'trap', i: type.id, d: round(dist), l: round(lane), by: owner.netId, n: id });
  }
  function sendTrapBoom(id) {
    if (online.active) net.relay({ k: 'boom', n: id });
  }
  function sendObstacle(ob) {
    if (online.active) net.relay({ k: 'ob', n: ob.id, i: ob.type.id, d: round(ob.dist), l: round(ob.lane), s: ob.side, w: ob.site ? ob.site.index : -1, p: ob.phase, by: ob.owner?.netId });
  }
  function sendObstacleBreak(ob) {
    if (online.active) net.relay({ k: 'obx', n: ob.id });
  }
  function sendExtinguisher(racer, sound) {
    if (online.active) net.relay({ k: 'ext', r: racer.netId, s: sound ? 1 : 0 });
  }
  function sendMine(mine) {
    if (online.active) net.relay({ k: 'mine', o: mine.owner.netId, t: mine.target.netId, f: round(mine.fuse), n: mine.id });
  }
  function sendNet(target) {
    if (online.active) net.relay({ k: 'net', t: target.netId });
  }
  function sendTrip(racer, side) {
    if (online.active) net.relay({ k: 'trip', t: racer.netId, s: side }, ownerOf(racer));
  }
  function sendEmp(racer) {
    if (online.active) net.relay({ k: 'emp', r: racer.netId });
  }
  function sendPullEnd(target, shooter) {
    if (online.active) net.relay({ k: 'pend', by: shooter.netId }, ownerOf(target));
  }
  // Para-choque ladrão de nitro: quem simula o carro batido tira o nitro dele.
  // Dano que este navegador mediu e foi causado por outro jogador: volta para a estatística dele.
  function sendDealt(attacker, amount) {
    if (online.active && attacker.netId && !isBotId(attacker.netId)) net.relay({ k: 'dd', d: round(amount) }, ownerOf(attacker));
  }

  function sendNitroDrain(target, amount) {
    if (online.active) net.relay({ k: 'nd', t: target.netId, a: round(amount) }, ownerOf(target));
  }
  function sendPull(target, shooter) {
    if (online.active) net.relay({ k: 'pull', t: target.netId, by: shooter.netId }, ownerOf(target));
  }

  return online;
}
