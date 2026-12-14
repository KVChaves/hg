import { ARENA_DEFAULTS, arenaReserveFactor } from './arenaRules.js';

// Placar e fim do combate no modo Coliseu. Cada navegador avisa as mortes dos carros que simula (o próprio e, no do
// admin, os bots); o admin é o juiz: conta abates e vidas, manda o placar a todos e decide quando acabou. Todos
// guardam o placar, então um admin novo continua de onde parou.
//
// `link` (net/onlineMatch.js): { isHost, broadcast(dados), toHost(dados) }.

const SYNC_INTERVAL = 1;                             // segundos entre os envios do relógio
const HIDE_AFTER = 2.5;                              // eliminado some da arena depois de capotar
const END_PAUSE = 2;                                 // do último abate até o fim, para ele ser visto

export function createArena({ car, race, weapon, killFeed }) {
  let scores = new Map();                            // netId → { kills, deaths, lives (-1: sem fim), outAt }
  const seen = new Map(), killers = new Map(), outFor = new Map();
  let started = false, syncIn = 0, outCount = 0, ending = null;

  const arena = { active: false, rules: { ...ARENA_DEFAULTS }, timeLeft: 0, result: null };
  const byId = id => race.field.find(racer => racer.netId === id);
  const stateOf = racer => (racer.isPlayer ? car : racer);
  const entryOf = racer => scores.get(racer.netId);
  const isOut = racer => entryOf(racer)?.lives === 0;

  // Na largada, já com o mapa montado e os carros no lugar.
  arena.start = config => {
    const rules = Object.fromEntries(Object.entries(ARENA_DEFAULTS).map(([key, value]) => [key, config?.[key] ?? value]));
    Object.assign(arena, { active: true, rules, timeLeft: rules.minutes * 60, result: null });
    scores = new Map(race.field.filter(racer => !racer.ghost).map(racer => [racer.netId, { kills: 0, deaths: 0, lives: rules.lives || -1, outAt: 0 }]));
    seen.clear(); killers.clear(); outFor.clear();
    started = false; syncIn = 0; outCount = 0; ending = null;
    car.extinguisher = 0;
    for (const racer of race.field) {
      if (racer.isPlayer) continue;
      racer.extinguisher = 0;
      racer.arsenal.maxReserve = Math.ceil(racer.arsenal.type.reserve * arenaReserveFactor(rules.ammo));
      racer.arsenal.reserve = racer.arsenal.maxReserve;
    }
  };

  arena.stop = () => { arena.active = false; arena.result = null; };

  // Quem destruiu quem, anotado na hora do dano; a morte é contada quando o carro de fato capota.
  arena.noteKill = (victim, killer) => { if (arena.active && victim && killer) killers.set(victim, killer); };

  function snapshot(death) {
    return { k: 'as', t: Math.round(arena.timeLeft * 10) / 10, s: [...scores].map(([id, e]) => [id, e.kills, e.deaths, e.lives, e.outAt]), ...(death && { d: death }) };
  }

  // Só o admin: conta a morte e manda o placar novo.
  arena.death = (victimId, killerId, link) => {
    const victim = scores.get(victimId);
    if (!link.isHost || !victim || victim.lives === 0 || arena.result) return;
    victim.deaths++;
    if (victim.lives > 0 && --victim.lives === 0) victim.outAt = ++outCount;
    const killer = killerId !== victimId && scores.get(killerId);
    if (killer) killer.kills++;
    link.broadcast(snapshot([victimId, killer ? killerId : null]));
  };

  arena.receive = data => {
    if (!arena.active) return;
    arena.timeLeft = data.t;
    for (const [id, kills, deaths, lives, outAt] of data.s) {
      if (!scores.has(id)) continue;
      scores.set(id, { kills, deaths, lives, outAt });
      outCount = Math.max(outCount, outAt);
    }
    if (!data.d) return;
    const [victim, killer] = data.d.map(byId);
    killFeed.add(victim, killer);
  };

  // Os vivos primeiro (e, entre os fora, quem durou mais); `byLives` é o fim por sobrevivência, senão valem os abates.
  function ranking(byLives) {
    const lasted = e => (e.lives === 0 ? e.outAt : Infinity);
    return race.field.map(racer => ({ racer, e: entryOf(racer) })).filter(({ e }) => e).sort((a, b) => {
      const survival = lasted(a.e) === lasted(b.e) ? 0 : lasted(b.e) > lasted(a.e) ? 1 : -1;
      const kills = b.e.kills - a.e.kills;
      return (byLives ? survival || kills : kills || survival) || a.e.deaths - b.e.deaths || a.racer.netId.localeCompare(b.racer.netId);
    });
  }

  function endReason() {
    const { killGoal, lives } = arena.rules, entries = race.field.map(entryOf).filter(Boolean);
    if (entries.length < 2) return 'lives';           // todos os outros saíram da sala
    if (killGoal && entries.some(e => e.kills >= killGoal)) return 'kills';
    if (lives && entries.filter(e => e.lives !== 0).length <= 1) return 'lives';
    return arena.timeLeft <= 0 ? 'time' : null;
  }

  // Fim do combate, vindo do admin. Devolve a classificação no formato da chegada de uma corrida (race.applyFinish).
  arena.finish = data => {
    arena.receive({ t: data.t, s: data.s });
    const names = data.o.map(id => byId(id)?.name).filter(Boolean);
    for (const racer of race.field) if (!racer.ghost && !names.includes(racer.name)) names.push(racer.name);
    arena.result = { reason: data.why, winner: names[0] };
    return names.map(name => ({ name, time: race.time, estimated: false }));
  };

  // Munição sem fim: a reserva nunca baixa.
  function keepAmmo() {
    if (arena.rules.ammo) return;
    weapon.reserve = weapon.maxReserve;
    for (const racer of race.field) if (!racer.isPlayer && !racer.remote) racer.arsenal.reserve = racer.arsenal.maxReserve;
  }

  arena.update = (dt, link) => {
    if (!arena.active || !race.started || race.finished) return;
    if (!started) {                                  // no GO todos saem com o pente cheio
      started = true;
      weapon.refill();
    }
    arena.timeLeft = Math.max(0, arena.timeLeft - dt);
    keepAmmo();
    for (const racer of race.field) {
      const state = stateOf(racer);
      if (!racer.remote) {
        const deaths = state.destroyed, before = seen.get(racer) ?? 0;
        if (deaths > before) {
          seen.set(racer, deaths);
          const killer = killers.get(racer)?.netId ?? null;
          killers.delete(racer);
          if (entryOf(racer)?.lives === 1) state.eliminated = racer.eliminated = true;   // sem esperar a resposta do admin
          if (link.isHost) arena.death(racer.netId, killer, link);
          else link.toHost({ k: 'ad', v: racer.netId, by: killer });
        }
      }
      if (!isOut(racer)) continue;
      state.eliminated = racer.eliminated = true;
      outFor.set(racer, (outFor.get(racer) ?? 0) + dt);
      if (!racer.isPlayer && outFor.get(racer) > HIDE_AFTER) racer.group.visible = false;
    }
    if (!link.isHost) return;
    if ((syncIn -= dt) <= 0) { syncIn = SYNC_INTERVAL; link.broadcast(snapshot()); }
    const reason = endReason();
    if (!reason) { ending = null; return; }
    ending = (ending ?? (reason === 'time' ? 0 : END_PAUSE)) - dt;
    if (ending <= 0) link.broadcast({ ...snapshot(), k: 'aend', why: reason, o: ranking(reason === 'lives').map(({ racer }) => racer.netId) });
  };

  // Já eliminado há tempo bastante para a câmera sair do carro e ir assistir os outros.
  arena.watching = () => arena.active && car.eliminated && (outFor.get(race.field[0]) ?? 0) > HIDE_AFTER;

  // Classificação ao vivo, para o placar da cabine, a tabela do TAB e o HUD.
  arena.board = () => ranking(false).map(({ racer, e }) => ({ name: racer.name, isPlayer: racer.isPlayer, racer, ...e }));
  arena.statsOf = name => arena.board().find(row => row.name === name) ?? null;
  arena.mine = () => entryOf(race.field[0]) ?? null;

  return arena;
}
