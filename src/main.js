import * as THREE from 'three';
import { CAR_MAX_HP, CAR_TOUGHNESS, LOOK, MAX_RACERS, VIEW, WINDOW_VIEW } from './config.js';
import { createAudioSystem } from './audio/audioSystem.js';
import { createRenderer, createWorldPass } from './core/renderer.js';
import { clampLook, isLocked, keys, look, pushLook, releasePointer, capturePointer, setupInput } from './core/input.js';
import { TOUCH } from './core/touchMode.js';
import { createArena } from './game/arena.js';
import { arenaReserveFactor } from './game/arenaRules.js';
import { createAimAssist } from './game/aimAssist.js';
import { createTouchControls } from './ui/touchControls.js';
import { updateKeyboard } from './ui/touchKeyboard.js';
import { setupMobileShell } from './ui/mobileShell.js';
import { createCabin } from './cabin/cabin.js';
import { loadLoadout } from './cabin/loadout.js';
import { bearingFrom, createCar, updateCar } from './game/car.js';
import { shockedByLightning } from './game/effects.js';
import { readGearbox } from './game/gearbox.js';
import { createOpponentCombat } from './game/opponentCombat.js';
import { assignProfile, createOpponents, dressField } from './game/opponents.js';
import { countKill } from './game/botParts.js';
import { rankedProfiles, setRankedPlaystyles, withWeapon } from './game/rankedPlay.js';
import { biomeById, createSoloRounds, ME as SOLO_ME } from './game/soloRounds.js';
import { drawBotNames } from './game/opponentProfiles.js';
import { createRace } from './game/race.js';
import { createTraps } from './game/traps.js';
import { createMines } from './game/mines.js';
import { createNets } from './game/nets.js';
import { createEmp } from './game/emp.js';
import { shieldLevel } from './game/shield.js';
import { CLOAK_TOTAL, cloakLevel, cloakSecondsLeft } from './game/cloak.js';
import { TRAP_TYPES } from './game/trapTypes.js';
import { createPowerVisuals } from './world/powerVisuals.js';
import { createBurning } from './game/burning.js';
import { flipElevation } from './game/carFlip.js';
import { rigElevation } from './game/carRoll.js';
import { createMatch } from './game/championship.js';
import { createHarpoon, createPullReceiver } from './game/harpoon.js';
import { loadPlayerName, savePlayerName } from './game/playerProfile.js';
import { armoredTires, partStats } from './game/carUpgrades.js';
import { PART_DAMAGE } from './game/carParts.js';
import { createPartPowers } from './game/partPowers.js';
import { createProfileSync } from './net/profileSync.js';
import { loadEquipment, releaseForcedWeapon } from './game/equipment.js';
import { upgradeFactor } from './game/shop.js';
import { sprayExtinguisher } from './game/extinguisher.js';
import { createRoadsideHelp } from './game/roadsideHelp.js';
import { loadSettings } from './game/settings.js';
import { qualityOf, useSceneryQuality } from './game/quality.js';
import { loadWeaponCustoms } from './game/weaponCustomization.js';
import { createWeapon } from './game/weapon.js';
import { buildWeapon } from './game/weaponParts.js';
import { createLapSupplies } from './game/lapSupplies.js';
import { createOnlineMatch } from './net/onlineMatch.js';
import { createRoomClient, LEFT_REASONS } from './net/roomClient.js';
import { createDriftTracker } from './game/driftTracker.js';
import { createGarageScreen } from './ui/garage/garageScreen.js';
import { createFeatFeed } from './ui/featFeed.js';
import { createFeats } from './ui/feats.js';
import { createKillFeed } from './ui/killFeed.js';
import { createRecordBanner } from './ui/recordBanner.js';
import { createHands } from './ui/hands.js';
import { createScope } from './ui/scope.js';
import { createPauseMenu } from './ui/pauseMenu.js';
import { clockText, createHud, GRID_PORTRAIT } from './ui/hud.js';
import { CHAMPION_PORTRAIT, createMainMenu } from './ui/mainMenu.js';
import { createCarPortraits } from './ui/carPortrait.js';
import { createMultiplayerScreen } from './ui/multiplayerScreen.js';
import { createChatBox } from './ui/chatBox.js';
import { createPodiumScreen, PODIUM_PORTRAITS } from './ui/podiumScreen.js';
import { clickableAt, isClickable, pointerOnStage } from './ui/panelKit.js';
import { createMatchSetupScreen } from './ui/matchSetupScreen.js';
import { createResultsScreen, WINNER_PORTRAIT } from './ui/resultsScreen.js';
import { createMatchTable } from './ui/matchTable.js';
import { createVoteScreen } from './ui/voteScreen.js';
import { createWeaponDraftScreen } from './ui/weaponDraftScreen.js';
import { weaponThumb } from './ui/garage/garageThumbs.js';
import { createWeaponWorkshop } from './ui/weaponWorkshop.js';
import { createCarDamageEffects } from './world/carDamageEffects.js';
import { COLOSSEUM } from './world/colosseum.js';
import { createWindowView } from './world/windowView.js';
import { createCarLights } from './world/car/carLights.js';
import { darkZoneAt, gustAt, stormAt, track, trackAt, wrapDistance } from './world/track.js';
import { setRainGrip, setSurface, setWeatherGrip } from './game/surface.js';
import { rollWeather, weatherLevel } from './game/dynamicWeather.js';
import { setGravity } from './game/flight.js';
import { findRivals } from './game/rivals.js';
import { createSpectator } from './game/spectator.js';
import { gapToLeader } from './game/deficit.js';
import { giveKillReward } from './game/killReward.js';
import { createCombatStats } from './game/combatStats.js';
import { onDamageDealt } from './game/damageDealt.js';
import { createObstacles } from './game/obstacles.js';
import { createFerrisWheels } from './game/ferrisWheel.js';
import { createLightning } from './game/lightning.js';
import { createFoamEffect } from './world/foamEffect.js';
import { BIOMES, pickMatchBiome } from './world/biomes/index.js';
import { createHarpoonVisual } from './world/harpoonVisual.js';
import { createRoadsideNpcs } from './world/roadsideNpcs.js';
import { createWorldScene } from './world/scenery.js';

const MAX_FRAME_TIME = 0.05;
const PLAYER_CAR_SEED = 11;
const NO_KEYS = {};                                  // comandos do carro destruído ou capotado
const DAMAGE_EFFECT_RANGE = 150;                     // além disso não vale gastar partículas
const PAN_FULL_DISTANCE = 6;                         // perto disso o som vem do próprio carro, sem lado

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const cover = document.getElementById('cover');       // capa e título atrás do carro na tela inicial
const coverArt = document.getElementById('cover-art');
const renderer = createRenderer(glCanvas);
const worldPass = createWorldPass(renderer);
const camera = new THREE.PerspectiveCamera(VIEW.fov, VIEW.width / VIEW.height, 0.1, 400);
const world = createWorldScene();
let biome = BIOMES[0];
useSceneryQuality(loadSettings().quality);           // o mapa de fundo já sai na qualidade salva
world.buildMap(biome, 1);                            // mapa de fundo, antes da primeira corrida

const car = createCar();
const opponents = createOpponents(world, MAX_RACERS);   // um a mais: assistindo a uma sala cheia, os 8 são de fora

// Som que acontece num ponto da pista: mais baixo de longe e vindo do lado certo.
function playAt(name, x, z, strength) {
  const distance = Math.hypot(x - car.x, z - car.z);
  const pan = -Math.sin(bearingFrom(car, look, x, z)) * Math.min(1, distance / PAN_FULL_DISTANCE);
  audio.playWorldSound(name, distance, pan, strength);
}

const outOfAction = () => car.wrecked > 0 || car.overturned;
const featFeed = createFeatFeed();

let matchKills = 0;
const raceKills = new Map();                         // nome → abates nesta corrida, de todos os pilotos (a tela de resultados mostra o rei dos abates)
function addRaceKill(killer, victim) {
  if (killer?.name && killer !== victim) raceKills.set(killer.name, (raceKills.get(killer.name) ?? 0) + 1);
}
// De que corrida da partida são os abates em `raceKills`. Eles vão para a partida (match.setRaceKills) no fim da corrida e de
// novo na largada seguinte, já com os números finais do online; até lá a tabela soma a contagem ao vivo.
let raceKillsOf = null;                              // { match, index } ou nulo antes da primeira largada
function saveRaceKills() {
  if (raceKillsOf && raceKillsOf.match === match) match.setRaceKills(raceKillsOf.index, raceKills);
}
// Abates de um piloto na partida inteira, incluindo a corrida atual.
function matchKillsOf(name) {
  if (!match) return 0;
  const live = raceKillsOf?.match === match ? raceKillsOf.index : null;
  return match.killsOf(name, live) + (live === null ? 0 : raceKills.get(name) ?? 0);
}
const killFeed = createKillFeed();
const recordBanner = createRecordBanner({ getName: () => playerName });

// Todo carro destruído com autor vira linha no feed; se foi o jogador, a tela de destruído mostra quem foi.
function announceDestruction(victim, killer) {
  if (!victim) return;
  if (victim.isPlayer) {
    car.destroyedBy = killer?.name ?? null;
    combatStats.killedBy(killer);
    partPowers.onDestroyedBy(killer);                // núcleo Rancor
  }
  arena.noteKill(victim, killer);
  if (!arena.active) killFeed.add(victim, killer);   // na arena a lista segue o placar do admin, igual para todos
}

// `cause`: como o jogador destruiu (ver ui/feats.js); muda a mensagem.
function creditKill(victim, cause, via) {
  announceDestruction(victim, race.field.find(racer => racer.isPlayer));
  weapon.kills++;
  matchKills++;
  addRaceKill(race.field[0], victim);
  combatStats.kill(victim, cause, !arena.active && Boolean(victim) && wrapDistance(victim.dist - race.field[0].dist) < 0, cause === 'shot' ? weapon.killDistance(victim) : 0);
  audio.playKill();
  const context = feats.kill(victim, cause);
  partPowers.onKill();                               // núcleos Predador e Sede de Sangue
  weapon.onKill();                                   // gatilho de bomba e gatilho de sangue
  rewardKillFor(race.field.find(racer => racer.isPlayer), victim, { ...context, cause, via });
  if (victim) featFeed.setCount(victim, 'Abate', weapon.kills);
}

// Abate rende pontos (ver game/killReward.js) convertidos em munição, nitro e extintor, mais um item. Bots só ganham os pontos de sequência/pancada/armadilha.
// Só quem é simulado neste navegador recebe aqui; os outros recebem no navegador que os simula.
function rewardKillFor(racer, victim, context = {}) {
  countKill(victim, racer);                                     // peças dos bots: Sede de sangue e Rancor
  if (arena.active || !racer || racer.remote || !race.started || race.finished) return;   // na arena abate não rende suprimentos
  const supplies = roadsideHelp.suppliesFor(racer);
  if (!supplies) return;
  const someoneBehind = race.field.some(other => other !== racer && other.dist < racer.dist && !race.hasFinished(other));
  const gains = giveKillReward(supplies, { ...context, gap: gapToLeader(racer, race.field), someoneBehind, pact: Boolean(racer.isPlayer && car.parts.pact) });
  if (!racer.isPlayer) return;
  roadsideHelp.showMessage(gains);
  audio.playWorldSound('itemCollected', 0, 0);
}

function announceTrapCatch(racer, type) {
  partPowers.onTrapCatch(racer);                          // núcleo Emboscador
  feats.trapCaught(`CAIU ${type.caughtText}`);
  featFeed.addCount(racer, 'Armadilha');
}

// `owner` nulo: a armadilha é do jogador deste navegador.
function onTrapCaught(racer, type, owner, id) {
  if (racer.isPlayer && owner) combatStats.caughtInTrap();
  if (owner?.remote) online.sendCaught(racer, type, owner, id);
  else if (!owner && !racer.isPlayer) {
    combatStats.trapScored(id);
    announceTrapCatch(racer, type);
  }
}

function onRacerDestroyed(victim, killer, cause, via) {
  if (!killer?.isPlayer) announceDestruction(victim, killer);   // o do jogador entra por creditKill
  if (victim.isPlayer) feats.playerDestroyed(killer);
  if (killer?.isPlayer) creditKill(victim, cause, via);
  else if (killer?.remote) online.sendKill(victim, killer, cause);
  else {                                             // bot simulado aqui
    addRaceKill(killer, victim);
    rewardKillFor(killer, victim, { cause, via });
  }
}

const driftTracker = createDriftTracker(car, duration => {
  feats.drift(duration);
  if (race.started && !race.finished && !race.crossed) combatStats.drifted(duration);
});

const race = createRace(car, opponents, {
  onCrash: playAt, onDestroyed: onRacerDestroyed,
  onContact: (a, b) => mines.transfer(a, b),                // a mina grudada passa para o carro que bateu
});
race.setRacerCount(MAX_RACERS);                    // fora do modo assistir, no máximo o jogador e mais 7
const feats = createFeats({ featFeed, race, car, driftTracker });
const net = createRoomClient();
let online = null;                                   // criado mais abaixo; os sistemas só avisam quando há partida online
const pulls = createPullReceiver(car, { onKill: onRacerDestroyed });
// Quem atravessa o cabo de um arpão: o carro de outro navegador avisa pela rede; o jogador vê o aviso.
function announceRopeTrip(racer) { if (racer.isPlayer) featFeed.announce('ENROSCOU NO CABO', { color: '#ffd060' }); }
function onRopeTrip(racer, side) {
  if (racer.remote) online.sendTrip(racer, side);
  else announceRopeTrip(racer);
}
const burning = createBurning({
  race, car, onDestroyed: onRacerDestroyed,
  onIgnite: (racer, attacker) => {
    playAt('fire', racer.x, racer.z);
    if (attacker?.isPlayer) featFeed.addCount(racer, 'Fogo');
  },
  onRemoteIgnite: (racer, seconds, attacker) => racer.onRemoteIgnite?.(seconds, attacker),
  playerBurnTime: () => weapon.type.powers?.heatGlove ?? 1,
});
// Dano do meu tiro sobre o carro atingido (online, o valor vem de quem simula o carro).
// O carro do jogador mede em fração da vida padrão; os outros, na escala de CAR_MAX_HP.
onDamageDealt((victim, attacker, amount) => {
  const dealt = victim === car ? amount * CAR_MAX_HP : amount;
  if (!attacker.isPlayer) online?.sendDealt(attacker, dealt);
  else if (victim !== car) combatStats.dealt(dealt);
});
function showShotDamage(target, amount) { featFeed.addDamage(target, amount); }
const weapon = createWeapon({ onRecoil: (pitch, yaw) => pushLook(pitch * scope.kickScale(), yaw * scope.kickScale()), scene: world, camera, targets: opponents, shooter: race.field[0], canReload: () => race.started, onFired: (id, from, end) => online.sendShot(id, from, end), onHit: () => feats.hit(), onDamage: showShotDamage, onKill: creditKill, extraTargets: () => obstacles.active, onObstacleHit: (ob, damage) => obstacles.shoot(ob, damage), onSplash: point => { combat.explodeAt(point.x, point.y, point.z); playAt('dynamite', point.x, point.z); },
  onIgnite: (target, seconds) => burning.ignite(target, race.field[0], seconds),
  onGroundFire: ground => traps.burnGround(ground.dist, ground.lane, null, race.field[0]),   // só recarrega depois do GO
  // Peças do carro e da arma que mudam o tiro (game/partPowers.js e weaponParts `powers`).
  damageScale: target => partPowers.bulletFactor(target),
  // Pneu de aço de outro jogador tira o dano extra da parte.
  partFactor: (part, target) => (part === PART_DAMAGE.tire && armoredTires(target.tireKind) ? 1 : part.multiplier),
  onLeech: hp => partPowers.heal(hp),
  onVeil: seconds => partPowers.veil(seconds) });
const combatStats = createCombatStats({ weapon, car });
// Modo Coliseu (game/arena.js): placar, vidas e fim do combate.
const arena = createArena({ car, race, weapon, killFeed });
race.arenaBoard = () => (arena.active ? arena.board() : null);
race.onArenaRespawn = () => weapon.refill();
race.arenaClock = () => (arena.active ? clockText(arena.timeLeft) : null);
const harpoon = createHarpoon({ owner: race.field[0], car, race, holdToExtend: false, playerAim: true, aimYaw: () => car.yaw + look.yaw, visual: createHarpoonVisual(world), onSound: playAt, onRemotePull: (target, shooter) => online.sendPull(target, shooter), onTetherEnd: target => online.sendPullEnd(target, race.field[0]), onTrip: onRopeTrip, onKill: onRacerDestroyed, onHooked: target => {
  featFeed.announce('ARPOADO', { color: '#8ad0ff' });
  featFeed.addCount(target, 'Arpao');
} });
const foam = createFoamEffect(world);
const powerVisuals = createPowerVisuals(world);
const mines = createMines({
  scene: world, race, car, onSound: playAt,
  onExplode: (x, y, z) => combat.explodeAt(x, y, z),
  onAttach: mine => online.sendMine(mine),
  onTransfer: (mine, next) => { if (next.isPlayer) featFeed.announce('MINA PASSOU PARA VOCE', { color: '#ff6a50' }); },
  onKill: onRacerDestroyed,                          // já anuncia, credita o jogador e premia bot simulado aqui
});
const nets = createNets({ scene: world, race, onSound: playAt, onCatch: (target, owner) => online.sendNet(target, owner) });
const emp = createEmp({ race, mines, visuals: powerVisuals, onSound: playAt, onPulse: racer => online.sendEmp(racer) });

// Linhas de estado dos poderes sobre o jogador, desenhadas pelo HUD.
function powerStatus() {
  if (car.wrecked > 0) return [];
  const lines = [], me = race.field[0], fuse = mines.fuseOn(me);
  if (car.effects.cloak > 0) lines.push({ text: cloakLevel(me) >= 1 ? `CAMUFLADO ${cloakSecondsLeft(me).toFixed(1)}S` : car.effects.cloak > CLOAK_TOTAL / 2 ? 'CAMUFLANDO...' : 'REAPARECENDO', color: '#7ee0c8' });
  if (car.effects.shield > 0) lines.push({ text: `ESCUDO ${Math.round(shieldLevel(me, 1) * 100)}%`, color: '#6cc0ff' });
  if (car.effects.emp > 0) lines.push({ text: shockedByLightning(car.effects) ? `SEM NITRO, TIRO E ITENS ${car.effects.emp.toFixed(1)}S` : `EMP ${car.effects.emp.toFixed(1)}S: SEM NITRO E TIRO`, color: '#ff6a50' });
  if (harpoon.tetherLeft > 0) lines.push({ text: `ARPAO PRESO ${harpoon.tetherLeft.toFixed(1)}S`, color: '#ffd060' });
  const hooked = pulls.leftFor(me);
  if (hooked > 0) lines.push({ text: `PRESO NO ARPAO ${hooked.toFixed(1)}S: SO O EMP SOLTA`, color: '#ffd060' });
  if (car.effects.net > 0) lines.push({ text: `NA REDE ${car.effects.net.toFixed(1)}S: DIRECAO TRAVADA`, color: '#e8dcb0' });
  if (fuse > 0) lines.push({ text: `MINA GRUDADA ${fuse.toFixed(1)}S: USE O EMP`, color: '#ff4030' });
  // Rajada de vento (cânion): avisa de que lado ela vai empurrar, para dar tempo de contraesterçar.
  const gust = track.gusts.length ? gustAt(race.playerDist, race.time) : null;
  if (gust && (gust.warn > 0.05 || gust.level > 0.05)) {
    const label = gust.level > 0.3 ? 'RAJADA' : 'VENTO VINDO';
    lines.push({ text: gust.dir > 0 ? `${label} >>>` : `<<< ${label}`, color: gust.level > 0.3 ? '#ff9a40' : '#f0e0a0' });
  }
  if (weather.level > 0.3) lines.push({ text: weather.plan.type.warning, color: '#9ad0f0' });
  if (car.boost > 0) lines.push({ text: 'TURBO!', color: '#30f0ff' });
  lines.push(...partPowers.status());
  if (weapon.type.powers.selector) lines.push({ text: weapon.burstMode ? 'SELETOR: RAJADA DE 3 (B)' : 'SELETOR: AUTOMATICO (B)', color: '#c8d0d8' });
  return lines;
}
// Um pulso do jato de extintor de qualquer piloto daqui (game/extinguisher.js): espuma, som e aviso aos outros navegadores.
function extinguisherPuff(racer, sound) {
  foam.spray(racer);
  if (sound) playAt('extinguisher', racer.x, racer.z);
  online.sendExtinguisher(racer, sound);
}
const traps = createTraps({ scene: world, car, race, harpoon, burning, mines, nets, emp, deployBarrier: (dist, lane, racer) => {
  const ob = obstacles.deployBarrier(dist, lane, racer);
  if (racer.isPlayer) combatStats.trapPlaced(ob.id);
}, onCaught: onTrapCaught, onSound: playAt, onPlaced: (type, dist, lane, owner, id) => { if (owner?.isPlayer && !type.burns) { combatStats.trapPlaced(id); partPowers.onTrapPlaced(); } online.sendTrap(type, dist, lane, owner, id); }, onDetonated: id => online.sendTrapBoom(id), onDestroyed: onRacerDestroyed });
// Poderes das peças do carro do jogador: o carro consulta por `car.guard` o dano que chega.
const partPowers = createPartPowers({
  car, race, traps, getWeapon: () => weapon,
  onDestroyed: onRacerDestroyed,
  onSelfDestroyed: () => { announceDestruction(race.field[0], null); feats.playerDestroyed(null); },   // combustão viva
  onBlast: (x, y, z, strength = 1) => { combat.explodeAt(x, y, z); playAt('dynamite', x, z, strength); },
  sendNitroDrain: (target, amount) => online.sendNitroDrain(target, amount),
});
car.guard = partPowers;
const obstacles = createObstacles({
  scene: world, race, car, onSound: playAt,
  isAuthority: () => !online.active || net.isAdmin,
  onPlayerHit: type => featFeed.announce(`BATEU ${type.hitText}`, { color: '#f06050' }),
  onSpawned: ob => online.sendObstacle(ob),
  onBroken: ob => online.sendObstacleBreak(ob),
  onCaught: (racer, ob) => onTrapCaught(racer, TRAP_TYPES.barrier, ob.owner.isPlayer ? null : ob.owner, ob.id),   // barreira inflável de alguém
});
// Roda-gigante do Parque de Diversões: as cabines varrem a pista (game/ferrisWheel.js).
const ferrisWheels = createFerrisWheels({
  race, car, onSound: playAt,
  onPlayerHit: () => featFeed.announce('BATEU NA RODA-GIGANTE', { color: '#f06050' }),
});
const lightning = createLightning({
  scene: world, race, car, onSound: playAt,
  isAuthority: () => !online.active || net.isAdmin,
  onPlayerHit: config => (config.strafe ? featFeed.announce('METRALHADO PELO CACA', { color: '#ff7a40' }) : config.shell ? featFeed.announce('ATINGIDO PELA ARTILHARIA', { color: '#ff7a40' }) : featFeed.announce('ATINGIDO PELO RAIO', { color: '#70d8ff' })),
});
const combat = createOpponentCombat({
  scene: world, car, race, opponents, traps, mines, nets, burning, look, onSound: playAt,
  onShot: (weaponId, distance, pan) => audio.playEnemyShot(weaponId, distance, pan),
  onDestroyed: (x, z) => playAt('crash', x, z),
  onBotShot: (id, from, to) => online.sendShot(id, from, to),
  onTrip: onRopeTrip,
  onRemotePull: (target, shooter) => online.sendPull(target, shooter),
  onTetherEnd: (target, shooter) => online.sendPullEnd(target, shooter),
  onPlayerShot: () => audio.playBulletHit(),
  onExtinguisher: extinguisherPuff,
  allowBackShots: () => backShotsAllowed(),
  onKill: (victim, killer) => {
    announceDestruction(victim, killer);
    if (victim.isPlayer) feats.playerDestroyed(killer);
    addRaceKill(killer, victim);
    rewardKillFor(killer, victim);
  },
});
const roadsideNpcs = createRoadsideNpcs(world);
const roadsideHelp = createRoadsideHelp({
  race, car, weapon, traps,
  onPlayerOffer: offer => roadsideNpcs.show(offer),
  onPlayerPickup: item => {
    const giver = roadsideNpcs.hideItems(item);
    if (giver) cabin.handOff(item, giver);
    audio.playWorldSound('itemCollected', 0, 0);
  },
});
const lapSupplies = createLapSupplies({
  race,
  suppliesFor: racer => roadsideHelp.suppliesFor(racer),
  onPlayerSupplied: ({ nitro, ammo, extinguisher, items }) => {
    featFeed.announce('SUPRIMENTOS', { color: '#6fe070' });
    roadsideHelp.showMessage([{ id: 'nitro', amount: nitro }, { id: 'ammo', amount: ammo }, { id: 'extinguisher', amount: extinguisher }, ...items]);
    audio.playWorldSound('itemCollected', 0, 0);
  },
  onLeaderReward: ({ ammo, extinguisher, items }) => {
    featFeed.announce('BONUS DO LIDER', { color: '#ffe060' });
    roadsideHelp.showMessage([{ id: 'ammo', amount: ammo }, { id: 'extinguisher', amount: extinguisher }, ...items]);
    audio.playWorldSound('itemCollected', 0, 0);
  },
});
const damageEffects = createCarDamageEffects(world, MAX_RACERS + 1, () => (spectator.active ? spectator.camera : camera));
const racerConditions = Array.from({ length: MAX_RACERS + 1 }, () => ({}));
let activeConditions = racerConditions;
const cabin = createCabin({ camera, car, loadout: loadLoadout() });
const customs = loadWeaponCustoms();
const equipment = loadEquipment();
releaseForcedWeapon(equipment);                      // arma de sorteio de uma partida que acabou (ou foi largada) ao recarregar
const hands = createHands({
  weapon,
  customs,
  onGunSound: moment => audio.playWeaponSound(weapon.type.id, moment),
  traps,
  look,
  cabin,
  isAiming: () => Boolean(keys.aim),
  wantsFire: () => Boolean(keys.fire) && !traps.aiming && !outOfAction() && !shotBlocked(),
  // A mão vai ao gatilho só quando o jato pode sair (game/extinguisher.js): sem carga, com a vida cheia ou no EMP ela fica no volante.
  wantsExtinguisher: () => Boolean(keys.extinguisher) && car.extinguisher > 0 && car.effects.emp <= 0 && (car.effects.burning > 0 || car.health < 1) && race.started && car.sunk <= 0 && !inMenus() && !outOfAction(),
  isSpraying: () => car.spraying,
  wantsNitro: () => Boolean(keys.nitro) && (car.nitro > 0 || car.parts.burnNitro > 0) && !car.nitroLocked && race.started && !car.airborne && car.sunk <= 0 && !inMenus() && !outOfAction(),   // no ar o registro não abre
});
const scope = createScope({
  camera, weapon, hands, car,
  isAiming: () => Boolean(keys.aim),
  canAim: () => !spectator.active && !inMenus() && !outOfAction(),
});

// `arenaAmmo` (porcentagem): modo Coliseu, com o carro de fábrica e só a arma, sem peças, itens nem melhorias.
function applyEquipment({ weaponId, trunk, upgrades, parts, weaponParts }, arenaAmmo = null) {
  if (arenaAmmo !== null) {
    weapon.equip(buildWeapon(weaponId), arenaReserveFactor(arenaAmmo));
    race.field[0].weaponId = weaponId;
    weapon.setTracerColor(customs[weaponId].colors.flash);
    cabin.setWeapon(weapon.type, weapon.maxReserve);
    traps.setLoadout([]);
    car.armor = CAR_TOUGHNESS;
    car.parts = partStats({});
    car.shakeScale = 1;
    car.nitroCapacity = car.extinguisherCapacity = 1;
    return;
  }
  weapon.equip(buildWeapon(weaponId, weaponParts?.[weaponId]), upgradeFactor('ammo', upgrades.ammo));
  race.field[0].weaponId = weaponId;                // os bots sabem com o que o jogador atira (botStyles.weaponOf)
  weapon.setTracerColor(customs[weaponId].colors.flash);
  cabin.setWeapon(weapon.type, weapon.maxReserve);
  traps.setLoadout(Object.entries(trunk).flatMap(([id, count]) => (count > 0 ? [{ id, count }] : [])));
  car.armor = CAR_TOUGHNESS;
  car.parts = partStats(parts);
  car.shakeScale = car.parts.shakeTaken * (weapon.type.powers.steady ?? 1);   // contrapeso e punho amortecido
  car.nitroCapacity = upgradeFactor('nitro', upgrades.nitro) * car.parts.nitroTank;
  car.extinguisherCapacity = upgradeFactor('extinguisher', upgrades.extinguisher);
}

const stage = document.getElementById('stage');
const settings = loadSettings();
const audio = createAudioSystem(settings);
const SETTING_APPLIERS = {
  music: value => audio.setMusicVolume(value),
  menuMusic: value => audio.setMenuMusicVolume(value),
  effects: value => audio.setEffectsVolume(value),
  sensitivity: () => {},                             // a entrada lê o valor direto de `settings`
  quality: level => applyQuality(level),
};

// Qualidade gráfica (game/quality.js): resolução do mundo, alcance da vista, retrovisor e partículas.
function applyQuality(level) {
  const quality = qualityOf(level);
  worldPass.setScale(quality.worldScale);
  world.setViewLimit(quality.viewLimit);
  world.setParticleDensity(quality.particles);
  cabin.renderMirror.setEvery(quality.mirrorEvery);
  useSceneryQuality(level);
}
const mainMenu = createMainMenu({
  stage,
  settings,
  net,
  getName: () => playerName,
  carPortrait: createCarPortraits(renderer, CHAMPION_PORTRAIT.width, CHAMPION_PORTRAIT.height),
  onRankingOpen: () => introduce(),
  onSingleplayer: () => matchSetup.open(),
  onMultiplayer: () => multiplayer.open(),
  onGarage: () => garage.openFromMenu(),
  onSettingChange: (key, value) => SETTING_APPLIERS[key](value),
  onEffectsPreview: () => audio.playWeaponSound('webley', 'fire'),
});
let playerName = loadPlayerName();
const changePlayerName = name => {
  playerName = name;
  savePlayerName(name);
  net.setName(name);                                 // o chat global mostra este nome, esteja ou não numa sala
  garage.refreshLook();
};
const multiplayer = createMultiplayerScreen({
  stage,
  net,
  getName: () => playerName,
  setName: changePlayerName,
  onBack: () => { net.leave(); mainMenu.open(); },
  onGarage: () => garage.openFromMenu(() => multiplayer.open()),
  isWaiting: () => Boolean(net.room) && net.room.phase === 'playing' && !online.active,   // entrou com a partida em andamento
  watchStatus: () => watchStatus,
  onStopWatching: () => stopWatching(),
});
const matchSetup = createMatchSetupScreen({
  stage,
  // Corrida rápida pula a garagem: corre com o carro e as compras salvos.
  onContinue: () => {
    prepareSoloMatch(matchSetup.matchConfig());
    if (matchSetup.config.mode !== 'quick') { soloIntermission(() => garage.open()); return; }   // como online: mapa e armas antes da garagem
    windowView.applySpec(garage.carSpec());
    startMatch(matchSetup.matchConfig());
  },
  onBack: () => mainMenu.open(),
});
// O carro de qualquer piloto, para os retratos dos resultados e do pódio: o dos humanos de fora chega pela rede.
function carSpecByName(name) {
  if (name === race.field[0].name) return garage.carSpec();
  const racer = race.field.find(candidate => candidate.name === name);
  return racer?.carSpec ?? racer?.livery ?? null;
}
// Votação do próximo mapa e sorteio de armas: online quem decide é o admin (net/onlineMatch.js); no single, soloRounds.
const voteScreen = createVoteScreen({ stage,
  onVote: biomeId => (online?.active ? online.castVote(biomeId) : soloRounds.castVote(biomeId)),
  onVeto: biomeId => (online?.active ? online.castVeto(biomeId) : soloRounds.castVeto(biomeId)) });
// Sorteio de armas antes de cada garagem do multiplayer; as miniaturas usam a pintura e as peças que este jogador deu a cada arma.
const draftScreen = createWeaponDraftScreen({ stage, thumbOf: id => weaponThumb(id, customs[id], equipment.weaponParts?.[id]), onPick: id => (online?.active ? online.pickWeapon(id) : soloRounds.pickWeapon(id)), onPoint: (x, y) => online?.pointWeapon(x, y),
  onConfirm: () => online?.confirmDraft(), getRoster: () => online?.readyRoster() ?? null, onKick: id => net.kick(id) });
const results = createResultsScreen({
  stage,
  carPortrait: createCarPortraits(renderer, WINNER_PORTRAIT.width, WINNER_PORTRAIT.height),
  getCarSpec: carSpecByName,
  onNext: () => (online.active ? garage.openBetweenRaces(TIME_BETWEEN_RACES) : soloNextRound()),
  onFinished: () => podium.open(match),
  localName: () => race.field[0].name,
  getUpcomingBiome: () => upcomingBiomeName(),
  getRaceKills: () => raceKills,
  getMatchKills: matchKillsOf,
});
// Os títulos da season do piloto (só online; bots não têm).
function titlesOf(name) {
  return net.room?.players.find(player => player.name === name)?.awards;
}
const podium = createPodiumScreen({
  stage,
  getCarSpec: carSpecByName,
  portraits: PODIUM_PORTRAITS.map(({ width, height }) => createCarPortraits(renderer, width, height)),
  getMatchKills: matchKillsOf,
  getTitles: titlesOf,
  getArenaStats: name => (arena.active ? arena.statsOf(name) : null),
  localName: () => race.field[0].name,
  getRoster: () => online.readyRoster(),
  getTimeLeft: () => online?.podiumLeft?.() ?? null,
  onKick: id => net.kick(id),
  onReady: () => {
    if (online.active) online.markReady();
    else location.reload();                          // recarregar volta ao menu com tudo zerado
  },
  onUnready: () => online.unmarkReady(),
});
let garageReopening = false;
const workshop = createWeaponWorkshop({
  stage,
  customs,
  equipment,
  settings,
  onPurchase: () => audio.playBuy(),
  onChange: id => {
    hands.rebuildGun(id);
    if (id === weapon.type.id) weapon.setTracerColor(customs[id].colors.flash);
  },
  // Só depois deste clique, senão ele acionaria a garagem. Se o intervalo acabou nesse meio-tempo, a corrida já começou.
  onClose: () => {
    garageReopening = true;                          // neste intervalo nenhuma tela está aberta: o clique não pode capturar o mouse
    setTimeout(() => { garageReopening = false; if (!match || garage.isBetweenRaces()) garage.open(); });
  },
});
const garage = createGarageScreen({
  stage,
  cabin,
  customs,
  equipment,
  getName: () => (online?.active ? race.field[0].name : playerName),   // online vale o nome confirmado pelo servidor
  setName: name => {
    changePlayerName(name);
    if (online.active || net.room) net.setName(name);
    else renameSoloDriver(name);
  },
  getReadyRoster: () => online.readyRoster(),
  getUpcomingBiome: () => upcomingBiomeName(),
  onPurchase: () => audio.playBuy(),
  onKickPlayer: id => net.kick(id),
  onOpenWorkshop: id => workshop.open(id),
  onGunChange: id => hands.rebuildGun(id),
  onProceed: () => {
    windowView.applySpec(garage.carSpec());
    startMatch(matchSetup.matchConfig());
  },
  onBetweenRacesEnd: () => {
    workshop.isOpen = false;                         // o tempo vale também para quem está na oficina
    windowView.applySpec(garage.carSpec());
    if (online.active) {
      if (!garage.isOpen) garage.open();
      online.markReady();
    } else {
      startNextRace();
    }
  },
  onUnready: () => online.unmarkReady(),
  onBack: () => { garage.lockWeapon(null); mainMenu.open(); },   // desistiu antes da largada: a arma sorteada solta
});
const spectator = createSpectator({ opponents, race, camera: new THREE.PerspectiveCamera(VIEW.fov, VIEW.width / VIEW.height, 0.1, 400) });
const windowView = createWindowView({ scene: world, car, initialSpec: garage.carSpec(), seed: PLAYER_CAR_SEED });

applyEquipment(equipment);
// Pausa da corrida (ver os eventos de ESC mais abaixo).
const pause = createPauseMenu({
  stage,
  isOnline: () => online.active,
  onResume: () => capturePointer(stage),   // logo depois do ESC o navegador pode recusar: aí basta clicar
  onRestart: () => restartRace(),
  onMainMenu: () => location.reload(),               // recarregar volta ao menu com tudo zerado (online, sai da sala)
  onQuit: () => window.close(),                      // o navegador só permite em abas abertas por script
});
const matchTable = createMatchTable({
  getMatch: () => match, race, localName: () => race.field[0].name, getMatchKills: matchKillsOf, getTitles: titlesOf, arena,
  // O jogador guarda a vida em fração (car.health); os bots, em pontos. Quem é de outro navegador manda a vida máxima.
  lifeOf: racer => {
    if (racer.isPlayer) { const max = CAR_MAX_HP * car.armor; return { hp: car.health * max, max }; }
    const max = (racer.remote && racer.lifeMax) || racer.maxHp;
    return { hp: racer.hp / racer.maxHp * max, max };
  },
  isBlocked: () => mainMenu.isOpen || multiplayer.isOpen || matchSetup.isOpen || podium.isOpen,   // ainda montando a partida ou já acabou
});
const chat = createChatBox({
  stage, net,
  isOwn: line => line.name === playerName || line.name === race.field[0]?.name,
  openCodes: () => settings.bindings.chat,
  isRebinding: () => mainMenu.isRebinding(),
  canOpen: () => !garage.isTyping() && !multiplayer.isTyping(),   // com um campo de nome aberto, o ENTER é dele
  isRacing: () => inRaceView(),
});
// Com a caixa do chat aberta, o clique (dentro ou fora) é só dela: fora fecha, e nada chega na tela de baixo.
stage.addEventListener('click', event => {
  const { x, y } = pointerOnStage(event, stage);
  if (chat.isOpen()) chat.click(x, y);
  else if (isLocked() || !chat.clickIcon(x, y)) return;
  event.stopImmediatePropagation();
}, true);
// Jogo por toque (celular): botões na tela, ajuda de mira, paisagem e tela cheia.
const isInSmoke = (x, z) => darkness.level > 0.5 || sandstorm.level > 0.6 || car.effects.smoke > 0 || traps.smokeBlocks(car.x, car.z, x, z);
const lookLimits = () => (windowView.active ? WINDOW_VIEW : NORMAL_LOOK);
const aimAssist = createAimAssist({
  opponents, camera, weapon, look,
  isHidden: (x, y, z) => isInSmoke(x, z) || (!windowView.active && !scope.active && cabin.isBehindCabin(x, y, z)),
});
const touch = TOUCH ? createTouchControls({
  stage,
  isRacing: () => inRaceView() && !chat.isOpen(),
  isWatching: () => spectator.active,
  sensitivity: () => settings.sensitivity * scope.sensitivity(),
  friction: aimAssist.friction,
  limits: lookLimits,
  hasItems: () => Boolean(traps.current),
  hasSelector: () => Boolean(weapon.type.powers?.selector),
  canRefire: () => !weapon.type.automatic && weapon.cooldown <= 0 && !weapon.isReloading && weapon.ammo > 0 && !traps.aiming,
  unreadChat: () => chat.unread(),
  // Anéis em volta dos botões e o botão que pisca pedindo atenção (pegando fogo, pente vazio).
  meters: () => ({ nitro: car.nitro }),
  burning: () => car.effects.burning > 0,
  alerts: () => ({ reload: weapon.ammo === 0 && !weapon.isReloading && weapon.reserve > 0 }),
  ammo: () => `${weapon.ammo} / ${weapon.reserve}`,
  fireMode: () => (weapon.burstMode ? 'RAJADA' : 'AUTO'),
  currentItem: () => (traps.current ? { id: traps.current.type.id, charges: traps.current.charges, ready: traps.isReady() } : null),
  onPause: () => pause.open(),
  onChat: () => chat.open(),
  onCycle: step => traps.cycle(step),
}) : null;
setupMobileShell({ onHidden: () => { if (inRaceView() && !spectator.active) pause.open(); } });
// Teclas que mostram uma tabela enquanto seguradas; digitando num campo, elas são só texto.
const isHeld = action => Boolean(keys[action]) && !(garage.isTyping() || multiplayer.isTyping() || chat.isOpen());
let rankingWasHeld = false;                          // o ranking é pedido de novo a cada aperto
const gridPortraits = createCarPortraits(renderer, GRID_PORTRAIT.width, GRID_PORTRAIT.height);
const drawHud = createHud(hudCanvas, { arena, touch, portraits: gridPortraits, carSpecOf: racer => (racer.isPlayer ? garage.carSpec() : racer.carSpec ?? racer.livery ?? null), netPing: () => net.ping, settings, chat, matchTable, isTableHeld: () => isHeld('scoreboard'), isRankingHeld: () => isHeld('ranking'), killFeed, pause, scope, featFeed, mainMenu, multiplayer, podium, matchSetup, results, voteScreen, draftScreen, recordBanner, matchLabel: () => (arena.active ? 'COMBATE' : `CORRIDA ${match ? match.currentRace : 1} DE ${match ? match.raceCount : 1}`), biomeName: () => biome.name, mapBest: () => (net.mapBest?.biome === biome.id ? net.mapBest : null), biomeChallenge: () => biome.challenge ?? [], race, weapon, hands, garage, workshop, windowView, spectator, spectatorExit: () => (race.watching ? 'ESPACO SAIR' : online.active ? 'ESPACO IR PARA A GARAGEM' : 'ESPACO VER RESULTADOS'), isLocked, combat, car, roadsideHelp, traps, powerStatus, opponents, activeCamera: () => (spectator.active ? spectator.camera : camera), isBehindCabin: (x, y, z) => !spectator.active && cabin.isBehindCabin(x, y, z), isInSmoke,
  // Visor de caçador: as marcas aparecem com a visão prejudicada (tinta, fumaça, escuridão, tempestade, chuva ou neblina, noite).
  showHunterMarks: () => partPowers.huntsInDark() && (car.effects.paint > 0 || car.effects.smoke > 0 || darkness.level > 0.3 || sandstorm.level > 0.3 || weather.level > 0.3 || Boolean(biome?.night)) });
const inMenus = () => pause.isOpen || mainMenu.isOpen || multiplayer.isOpen || podium.isOpen || matchSetup.isOpen || results.isOpen || voteScreen.isOpen || draftScreen.isOpen || garage.isOpen || workshop.isOpen;

// ESC (o navegador solta o mouse) ou perder o foco no meio da corrida abre a pausa; ESC de novo continua.
const inRaceView = () => !inMenus() && !garageReopening;
document.addEventListener('pointerlockchange', () => { if (!isLocked() && inRaceView()) pause.open(); });
addEventListener('keydown', event => {
  if (event.code !== 'Escape' || event.repeat || isLocked()) return;
  if (garage.isBrowsingFromRoom()) {                 // na garagem da sala o ESC sai da sala e volta ao menu principal
    if (!event.defaultPrevented && !garage.isTyping() && !workshop.isOpen && garage.canLeave()) { garage.closeBrowse(); net.leave(); mainMenu.open(); }
    return;
  }
  if (pause.isOpen) pause.resume();
  else if (inRaceView()) pause.open();
});

traps.aimYaw = () => car.yaw + look.yaw;
setupInput(stage, {
  bindings: () => settings.bindings,
  isRebinding: () => mainMenu.isRebinding(),
  onFire: () => {
    if (chat.isOpen() || outOfAction() || shotBlocked()) return;
    if (traps.aiming) { traps.throwItem(car.yaw + look.yaw); return; }
    hands.requestFire();
  },
  onReload: weapon.reload,
  onDropTrap: () => {
    traps.explainDenied();
    hands.requestTrap();
  },
  onCycleTrap: traps.cycle,
  onFireMode: () => {                                // seletor do fuzil (tecla B)
    if (chat.isOpen() || inMenus()) return;
    const burst = weapon.toggleFireMode();
    if (burst !== null) featFeed.announce(burst ? 'RAJADA DE 3' : 'AUTOMATICO', { color: '#c8d0d8' });
  },
  canLockPointer: () => !inMenus() && !garageReopening,
  sensitivity: () => settings.sensitivity * scope.sensitivity(),
  isTyping: () => garage.isTyping() || multiplayer.isTyping() || chat.isOpen(),
  limits: lookLimits,
});
stage.addEventListener('click', event => {
  if (!inMenus()) return;
  const { x, y } = pointerOnStage(event, stage);
  if (isClickable(x, y)) audio.playUiClick();
}, true);
// Passar o mouse por cima de um botão: um tique ao entrar nele.
let hoveredBox = null;
stage.addEventListener('pointermove', event => {
  if (!inMenus()) { hoveredBox = null; return; }
  const { x, y } = pointerOnStage(event, stage);
  const box = clickableAt(x, y);
  const key = box && `${box.x},${box.y},${box.width},${box.height}`;
  if (key && key !== hoveredBox) audio.playUiHover();
  hoveredBox = key;
});
race.reset();

// Na cabine o próprio carro não aparece, então ele só solta fumaça vista de fora.
const elevationOf = (state, timer) => (timer > 0 ? flipElevation(state.flip, timer) : rigElevation(state.rig));

function readRacerConditions() {
  Object.assign(racerConditions[0], { x: car.wx, z: car.wz, yaw: car.yaw, vx: car.vx, vz: car.vz, health: car.health, burning: car.effects.burning > 0, elevation: car.wy + elevationOf(car, car.wrecked), visible: windowView.active, cloaked: cloakLevel(race.field[0]) > 0 });
  opponents.forEach((op, i) => {
    const yaw = op.group.rotation.y;
    Object.assign(racerConditions[i + 1], {
      x: op.wx, z: op.wz, yaw, vx: -Math.sin(yaw) * op.v, vz: -Math.cos(yaw) * op.v, health: op.hp / op.maxHp, burning: op.effects.burning > 0 && op.dead <= 0, elevation: op.wy + elevationOf(op, op.dead),
      visible: !op.eliminated && Math.hypot(op.x - car.x, op.z - car.z) < DAMAGE_EFFECT_RANGE, cloaked: cloakLevel(op) > 0,
    });
  });
  return activeConditions;
}

const NEUTRAL_AMBIENT = 0xffffff;                    // na garagem a cabine mostra as cores reais

// Trechos escuros (caverna, túnel sem luz): a cena escurece, a cabine também, e os faróis acendem. O nível anda em
// degraus para a cabine não ser repintada a cada quadro.
const DARK_CABIN = 0x2a2a34, DARK_STEPS = 16, PULSE_PERIOD = 2.4;
const darkness = { level: 0 }, sandstorm = { level: 0 };
const weather = { plan: null, level: 0, announced: false };   // clima dinâmico da corrida (game/dynamicWeather.js)
const WEATHER_TINT = 0x8a96a4;
let stormZoneColor = 0xd2a868;
const playerLights = createCarLights({ beams: false, lamps: false });   // a mancha de luz na frente do jogador, vista da cabine
playerLights.group.rotation.order = 'YXZ';
world.add(playerLights.group);
const cabinTint = new THREE.Color(), darkCabin = new THREE.Color(DARK_CABIN), stormTint = new THREE.Color();
function updateDarkness() {
  const spot = inMenus() ? null : darkZoneAt(race.playerDist);
  // Túnel que pisca (neon): alterna breu e luz no ritmo da música.
  const blink = spot?.zone.pulse ? 0.12 + 0.88 * Math.min(1, Math.max(0, 0.5 + Math.sin(performance.now() / 1000 * Math.PI * 2 / PULSE_PERIOD) * 1.5)) : 1;
  darkness.level = spot ? Math.round(spot.level * blink * DARK_STEPS) / DARK_STEPS : 0;
  const storm = inMenus() || !track.stormZones.length ? null : stormAt(race.playerDist);
  sandstorm.level = storm ? Math.round(storm.level * DARK_STEPS) / DARK_STEPS : 0;
  if (storm) stormZoneColor = storm.zone.color;
  world.setStorm(sandstorm.level, storm?.zone ?? null);
  setWeatherGrip(sandstorm.level, storm?.zone.grip);
  weather.level = inMenus() || !race.started ? 0 : Math.round(weatherLevel(weather.plan, race.time) * DARK_STEPS) / DARK_STEPS;
  if (weather.level > 0.15 && !weather.announced) {
    weather.announced = true;
    featFeed.announce(`${weather.plan.type.label}!`, { color: '#9ad0f0' });
  }
  world.setWeather(weather.plan?.type ?? null, weather.level);
  setRainGrip(weather.level, weather.plan?.type.grip);
  world.setDarkness(darkness.level, spot?.zone.fog ?? [0, 0]);
  const flash = inMenus() ? 0 : lightning.flash;
  world.setFlash(flash);
  updateGustParticles();
  // Bioma noturno (`night`): faróis acesos a corrida toda.
  const night = Boolean(biome?.night) && !inMenus();
  const lit = racerDist => night || (track.darkZones.length > 0 && darkZoneAt(racerDist) !== null);
  for (const op of opponents) op.model.setLights(lit(op.dist));
  windowView.setLights(night || darkness.level > 0);
  playerLights.setOn((night || darkness.level > 0) && !windowView.active);
  playerLights.group.position.set(car.wx, car.wy, car.wz);
  playerLights.group.rotation.set(car.pitch, car.yaw, car.twist);
  cabinTint.setHex(biome.cabinTint).lerp(darkCabin, darkness.level);
  if (sandstorm.level > 0) cabinTint.lerp(stormTint.setHex(stormZoneColor), sandstorm.level * 0.6);
  if (weather.level > 0) cabinTint.lerp(stormTint.setHex(WEATHER_TINT), weather.level * 0.3);
  if (flash > 0.05) cabinTint.lerp(flashTint, Math.round(flash * 4) / 4 * 0.7);   // em degraus, como a escuridão
  return cabinTint.getHex();
}
const flashTint = new THREE.Color(0xe0ecff);

// Na rajada a poeira do clima corre de lado na pista, no sentido do empurrão.
const GUST_PARTICLE_SPEED = 32;
function updateGustParticles() {
  const gust = !inMenus() && track.gusts.length ? gustAt(race.playerDist, race.time) : null;
  if (!gust) { world.setGust(0, 0); return; }
  const t = trackAt(race.playerDist), speed = gust.dir * Math.max(gust.level, gust.warn * 0.2) * GUST_PARTICLE_SPEED;
  world.setGust(-t.tz * speed, t.tx * speed);
}
const TIME_BETWEEN_RACES = 45;                       // segundos na garagem antes da próxima corrida
const RESULTS_DELAY = 2.5;                           // segundos entre cruzar a linha e ver os resultados
let match = null, raceRecorded = false, sinceFinish = 0;

function setRacerCount(cars) {
  race.setRacerCount(cars);
  activeConditions = racerConditions.slice(0, cars);
}

online = createOnlineMatch({ arena, onRopeTripped: announceRopeTrip,
  onPlayerKilledBy: killer => { announceDestruction(race.field.find(racer => racer.isPlayer), killer); feats.playerDestroyed(killer); },
  onPlayerShot: () => audio.playBulletHit(),
  onShotDamage: showShotDamage,
  net, scene: world, race, car, opponents, combat, traps, mines, nets, emp, burning, foam, harpoon, pulls, weapon, look, garage, results, podium, voteScreen, draftScreen, playAt, setRacerCount, creditKill, rewardKillFor, announceTrapCatch, obstacles, raceKills, addRaceKill,
  onLateJoin: () => multiplayer.close(),
  onSpectateRace: () => multiplayer.close(),
  onSpectateIdle: status => {                        // entre as corridas quem assiste espera na tela da sala
    watchStatus = status;
    audio.returnToMenu();
    multiplayer.open();
  },
  closeWorkshop: () => { workshop.isOpen = false; },
  getSpec: () => garage.carSpec(),
  // Para o registro do servidor: carro, cabine e a arma com as peças e a pintura dela; `ownWeaponId` indica arma sorteada.
  getLoadout: () => {
    const { weaponId, ownWeaponId, trunk, upgrades, parts, weaponParts } = equipment;
    return {
      weaponId, ownWeaponId, weaponParts: weaponParts[weaponId], weaponLook: customs[weaponId],
      trunk, upgrades, parts, car: garage.carSpec(), cabin: cabin.loadout,
    };
  },
  setMatch: created => {
    match = created;
    if (!created) arena.stop();
    matchKills = 0;
    partPowers.resetMatch();
  },
  getMatchKills: () => matchKills,
  combatStats,
  getMatch: () => match,
  getBiome: () => biome,
  beginRace,
});
// Conecta (se preciso) e se apresenta ao servidor: o nome e o carro atual.
function introduce() {
  net.connect(() => {
    net.setName(playerName);
    net.sendCar(garage.carSpec());
    net.requestPlaystyles();                         // como jogam os do ranking: os bots imitam (game/rankedPlay.js)
  });
}
net.onChampions = () => garage.refreshLook();
net.onRecordsBroken = items => recordBanner.push(items);
introduce();                                         // o chat é global: conecta já na abertura do jogo
net.onProfile = createProfileSync({ net, getName: () => playerName }).onProfile;   // carros e compras do nome, vindos do servidor
net.onChat = message => { if (message.name !== playerName && message.name !== race.field[0]?.name) audio.playMessage(); };   // mensagem dos outros
net.onStarted = room => {
  multiplayer.close();
  workshop.isOpen = false;                           // quem estava personalizando pela sala sai da oficina e da garagem
  garage.closeBrowse();
  online.start(room);
};
// Assistir à partida de outros. Para sair a página é zerada, voltando à lista de salas.
let watchStatus = '';
net.onWatch = (room, replay) => {
  multiplayer.close();
  workshop.isOpen = false;
  garage.closeBrowse();
  online.watch(room, replay);
};
function stopWatching() {
  net.leave();
  sessionStorage.setItem(LEFT_NOTICE_KEY, '');
  location.reload();
}
net.onRoomChange = room => online.onRoomChange(room);
net.onEnded = () => {
  online.returnToLobby();
  audio.returnToMenu();
  multiplayer.open();
};
// Quem cai da sala no meio da partida volta para a lista de salas, com a página zerada.
const LEFT_NOTICE_KEY = 'halfgrip.notice';
net.onLeft = reason => {
  if (!online.active) return;
  sessionStorage.setItem(LEFT_NOTICE_KEY, LEFT_REASONS[reason] ?? '');
  location.reload();
};
const pendingNotice = sessionStorage.getItem(LEFT_NOTICE_KEY);
if (pendingNotice !== null) {
  sessionStorage.removeItem(LEFT_NOTICE_KEY);
  mainMenu.isOpen = false;
  multiplayer.open(pendingNotice);
}

// Entre as corridas o piloto muda de nome e continua com os pontos; o bot de mesmo nome cede, como na largada.
function renameSoloDriver(name) {
  if (!match || race.field[0].name === name) return;
  const rename = (racer, newName) => {
    match.renameRacer(racer.name, newName);
    race.renameRacer(racer, newName);
  };
  const bot = opponents.find(op => op.name === name);
  if (bot) rename(bot, `${name} Bot`);
  rename(race.field[0], name);
}

// Bioma escolhido na corrida rápida; nulo sorteia um a cada corrida.
let matchBiome = null;

// Regras do single, as mesmas da sala do multiplayer (ui/matchSetupScreen.js).
let soloRules = { backShots: true, weaponDraft: false }, soloCycle = { seen: [], last: [] }, soloPrepared = false;
// Tiro para trás: a sala do multiplayer ou a configuração do single pode proibir, para o jogador e para os bots.
function backShotsAllowed() { return online?.active ? net.room?.config?.backShots !== false : soloRules.backShots; }

// Pilotos do single antes da partida: nomes sorteados (únicos na tabela) e cada bot imitando um jogador do ranking.
// Roda antes da votação e do sorteio de armas, que já precisam dos bots.
function prepareSoloMatch(config) {
  soloRules = { backShots: config.backShots !== false, weaponDraft: Boolean(config.weaponDraft) };
  soloCycle = { seen: [], last: [] };
  setRacerCount(config.cars);
  race.setPlayerName(playerName);
  const botNames = drawBotNames(opponents.length, new Set([playerName]));
  setRankedPlaystyles(net.playstyles);
  const profiles = rankedProfiles(opponents.length);
  opponents.forEach((op, i) => { op.name = botNames[i]; assignProfile(op, profiles[i]); });
  garage.lockWeapon(null);
  previewedBiome = null;
  soloPrepared = true;
}

const soloRounds = createSoloRounds({
  voteScreen, draftScreen,
  bots: () => race.field.filter(racer => !racer.isPlayer),
  names: () => new Map([[SOLO_ME, playerName], ...race.field.filter(racer => !racer.isPlayer).map(racer => [racer.netId, racer.name])]),
});

// Quem passa direto no mata-mata do sorteio: o vencedor da última corrida e quem mais abateu nela (empate: ninguém).
function soloDraftPriority() {
  if (!match || match.racesDone === 0) return {};
  const idOf = name => (name === race.field[0].name ? SOLO_ME : race.field.find(racer => racer.name === name)?.netId ?? null);
  const [best, next] = [...raceKills].filter(([, kills]) => kills > 0).sort((a, b) => b[1] - a[1]);
  return { leader: idOf(match.lastOrder?.[0]), killer: best && !(next && next[1] === best[1]) ? idOf(best[0]) : null };
}

// Antes de cada corrida do campeonato: votação do mapa e, se ligado, sorteio de armas; depois `then` (a garagem).
function soloIntermission(then) {
  const done = match?.racesDone ?? 0, total = match?.raceCount ?? matchSetup.matchConfig().races;
  const played = match ? [...match.biomesPlayed] : [];
  soloRounds.startVote({ played, number: done + 1, total, veto: done > 0, onDone: biomeId => {
    if (biomeId && match) { match.biomesPlayed = [...played, biomeId]; match.upcomingBiome = biomeId; }
    else if (biomeId) previewedBiome = biomeById(biomeId);
    if (!soloRules.weaponDraft) { then(); return; }
    soloRounds.startDraft({ number: done + 1, total, cycle: match?.weaponCycle ?? soloCycle, priority: soloDraftPriority(), onDone: assigned => {
      garage.lockWeapon(assigned[SOLO_ME] ?? null);  // a garagem só deixa equipar a arma conquistada
      for (const op of opponents) if (assigned[op.netId]) assignProfile(op, withWeapon(op.profile, assigned[op.netId]));
      then();
    } });
  } });
}

// Fim dos resultados no single: com bioma fixo (corrida rápida) vai direto para a garagem; senão, vota antes.
function soloNextRound() {
  if (matchBiome) { planUpcomingBiome(); garage.openBetweenRaces(TIME_BETWEEN_RACES); return; }
  soloIntermission(() => garage.openBetweenRaces(TIME_BETWEEN_RACES));
}

function startMatch({ cars, races, biome: biomeId = 'random' }) {
  matchBiome = BIOMES.find(candidate => candidate.id === biomeId) ?? null;
  setRacerCount(cars);
  race.setPlayerName(playerName);
  if (!soloPrepared) prepareSoloMatch(matchSetup.matchConfig());
  soloPrepared = false;
  for (const op of opponents) if (op.name === playerName) op.name = `${playerName} Bot`;   // trocou de nome na garagem para o de um bot
  match = createMatch({ racerNames: race.field.map(racer => racer.name), raceCount: races });
  partPowers.resetMatch();
  match.weaponCycle = soloCycle;                     // o sorteio de antes da primeira corrida já andou o ciclo de armas
  if (!matchBiome && previewedBiome) {               // o aviso da garagem vale para a primeira corrida
    match.biomesPlayed.push(previewedBiome.id);
    match.upcomingBiome = previewedBiome.id;
  }
  previewedBiome = null;
  startNextRace();
}

// A largada de cada corrida é a ordem de chegada da anterior.
function startNextRace() {
  const planned = BIOMES.find(candidate => candidate.id === match.upcomingBiome);
  match.upcomingBiome = null;
  beginRace(planned ?? matchBiome ?? pickMatchBiome(match.biomesPlayed), Math.floor(Math.random() * 1e9), match.nextGrid);
}

// Entre as corridas todos veem o bioma da próxima; online quem sorteia é o admin (net/onlineMatch.js).
function planUpcomingBiome() {
  if (!match.isOver && !match.upcomingBiome) match.upcomingBiome = (matchBiome ?? pickMatchBiome(match.biomesPlayed)).id;
}
// Antes da primeira corrida (a partida ainda não existe) o bioma é o escolhido na configuração ou um sorteado na hora.
let previewedBiome = null;
const firstBiome = () => BIOMES.find(candidate => candidate.id === matchSetup.matchConfig().biome) ?? (previewedBiome ??= pickMatchBiome([]));
const upcomingBiomeName = () => {
  if (match?.upcomingBiome === COLOSSEUM.id) return `${COLOSSEUM.name} - CARRO BASE, SO A ARMA CONTA`;
  return match ? BIOMES.find(candidate => candidate.id === match.upcomingBiome)?.name ?? null : firstBiome().name;
};

// `grid` são os nomes na ordem de largada; sem ele usa a largada padrão.
let lastRace = null;                                 // bioma, semente e largada da corrida atual, para reiniciá-la igual
function restartRace() {
  if (lastRace) beginRace(lastRace.biome, lastRace.seed, lastRace.grid);
}

function beginRace(chosenBiome, seed, grid) {
  saveRaceKills();
  raceKills.clear();
  raceKillsOf = match && { match, index: match.racesDone };
  lastRace = { biome: chosenBiome, seed, grid };
  biome = chosenBiome;
  net.requestMapBest(biome.id);
  setSurface(biome.surface);
  weather.plan = rollWeather(biome.id, seed);       // chuva, neve ou neblina no meio da corrida, só em parte das corridas
  weather.level = 0;
  weather.announced = false;
  setGravity(biome.gravity ?? 9.81);
  world.buildMap(biome, seed);
  dressField(opponents, seed);
  audio.setPhase(biome.music);
  traps.reset();
  mines.reset();
  nets.reset();
  powerVisuals.reset();
  harpoon.reset();
  pulls.reset();
  foam.reset();
  featFeed.reset();
  killFeed.reset();
  feats.reset();
  driftTracker.reset();
  lapSupplies.reset();
  arena.stop();
  race.reset(grid);
  combatStats.reset();
  if (biome.arena) applyEquipment({ ...equipment, weaponId: garage.arenaWeapon() }, net.room?.config?.ammo ?? 100);
  else applyEquipment(equipment);
  partPowers.reset();
  combat.reset();
  roadsideHelp.reset();
  obstacles.reset();
  ferrisWheels.reset();
  lightning.configure(biome.lightning);
  damageEffects.reset();
  look.yaw = look.pitch = 0;
  raceRecorded = false;
  sinceFinish = 0;
  skipSpectate = false;
  spectator.reset();
  if (biome.arena) arena.start(net.room?.config);
  audio.startRace();
}

// Espectar vale depois de cruzar a linha: online até o fim da corrida; offline até o jogador apertar ESPACO.
let skipSpectate = false;
const prevKeys = {};
const pressed = code => { const down = Boolean(keys[code]); const fresh = down && !prevKeys[code]; prevKeys[code] = down; return fresh; };
// Online, quem já cruzou a linha escolhe entre espectar (padrão) e ir à garagem enquanto os outros terminam. Nesse
// tempo a corrida segue rodando para todos (o admin simula os bots): só o carro dele fica sem controle.
const earlyGarage = () => online.active && race.crossed && !race.finished && (garage.isOpen || workshop.isOpen);
function goToGarageEarly() {
  releasePointer();
  windowView.applySpec(garage.carSpec());
  garage.openBetweenRaces(Infinity, { waitsForHost: true, waiting: true, waitLabel: 'ESPERANDO O FIM DA CORRIDA' });
}
const wantsSpectate = () => (!inMenus() || (race.watching && pause.isOpen)) && !skipSpectate && spectator.hasTargets() && (race.watching ? true : arena.active ? arena.watching() && !race.finished : online.active ? race.crossed && !race.finished : race.finished);

function finishRaceFlow(frameTime) {
  if (!race.finished || results.isOpen || !match) return;
  if (race.watching) {                               // o placar vem pronto do admin; aqui só o fim do ronco
    if (!raceRecorded) audio.stopRace();
    raceRecorded = true;
    return;
  }
  if (!raceRecorded) {
    raceRecorded = true;
    match.recordRace(race.finishOrder);
    saveRaceKills();
    if (!online.active && matchBiome) planUpcomingBiome();   // sem bioma fixo, o próximo sai da votação (soloNextRound)
  }
  if ((sinceFinish += frameTime) < RESULTS_DELAY) return;
  if (!online.active && !skipSpectate && spectator.hasTargets()) return;   // offline: espera o ESPACO do espectador
  sinceFinish = -Infinity;                           // abre uma vez só
  audio.stopRace();
  releasePointer();
  if (online.active) { garage.closeAfterWait(); workshop.isOpen = false; }   // quem esperava na garagem vê os resultados e a votação por cima
  if (arena.active) return;                          // o combate vai direto para o pódio (net/onlineMatch.js)
  results.open(match, race.finishResults, { waitsForHost: online.active });
}

// A sala pode proibir tiro para trás: com o olhar virado além de 90° (só possível com a cabeça para fora da janela) nada dispara nem é arremessado.
function aimsBackward() { return Math.abs(look.yaw) > Math.PI / 2; }
function shotBlocked() { return !backShotsAllowed() && aimsBackward(); }

// Com a cabeça para fora da janela dá para olhar e atirar para trás sem perder velocidade. A cabeça sai pela tecla de olhar
// para trás ou levando o mouse todo para a esquerda (o limite da cabine passa um pouco do ponto de abrir a janela).
// Voltar o olhar para perto da frente recolhe a cabeça sozinha.
const WINDOW_OPEN_YAW = LOOK.maxYaw + 0.02, WINDOW_CLOSE_YAW = LOOK.maxYaw - 0.2;
const NORMAL_LOOK = { minYaw: -LOOK.maxYaw, maxYaw: WINDOW_OPEN_YAW + 0.08, maxPitchUp: LOOK.maxPitchUp, maxPitchDown: LOOK.maxPitchDown };
// Q vira o olhar para trás: a cabeça sai pela janela, dá para atirar para trás
// (a regra da sala sobre tiro para trás vale igual) e o mouse continua girando a vista. Q de novo volta o olhar para a frente.
function toggleLookBack() {
  if (inMenus() || spectator.active || outOfAction()) return;
  if (windowView.active || look.yaw > WINDOW_OPEN_YAW) { look.yaw = 0; look.pitch = 0; return; }
  look.yaw = WINDOW_VIEW.backYaw;
  look.pitch = 0;
}

function updateWindowView() {
  const allowed = !inMenus() && !spectator.active && !outOfAction();
  const wanted = allowed && (windowView.active ? look.yaw > WINDOW_CLOSE_YAW : look.yaw > WINDOW_OPEN_YAW);
  if (wanted === windowView.active) return;
  windowView.setActive(wanted);
  cabin.setWindowView(wanted);
  if (!wanted) clampLook();
}

function step(frameTime) {
  if (isHeld('ranking') && !rankingWasHeld) net.requestLiveRanking();
  rankingWasHeld = isHeld('ranking');
  mainMenu.update();
  multiplayer.update();
  matchSetup.update();
  results.update();
  soloRounds.update(frameTime);
  touch?.update();
  updateKeyboard();
  const left = pressed('ArrowLeft'), right = pressed('ArrowRight'), enter = pressed('Space');
  if (spectator.active) {
    if (left) spectator.cycle(-1);
    if (right) spectator.cycle(1);
    if (enter && !online.active) skipSpectate = true;
    else if (enter && race.watching) stopWatching();
    else if (enter && online.active && !arena.active) goToGarageEarly();
  }
  spectator.update(frameTime, wantsSpectate());
  race.follow = race.watching ? spectator.target : null;
  if (inMenus() && isLocked()) releasePointer();   // numa tela de menu o mouse nunca fica preso
  if (pressed('rearView')) toggleLookBack();
  updateWindowView();
  // A corrida fica parada nas telas de menu; online a pausa não pode parar os outros, só tira o controle do carro.
  const dt = inMenus() && !(online.active && (pause.isOpen || earlyGarage())) ? 0 : frameTime;
  const driving = outOfAction() || spectator.active || pause.isOpen || earlyGarage() ? NO_KEYS : keys;
  if (!race.watching) updateCar(car, dt, driving, race.started, hands.isNitroReady());
  if (!race.watching) sprayExtinguisher(car, dt, Boolean(driving.extinguisher) && race.started && hands.isExtinguisherReady(), {   // a mão precisa estar no gatilho
    life: () => car.health,
    heal: share => { car.health = Math.min(1, car.health + share * (car.parts.pact ? 2 : 1)); },   // Pacto de Sangue: cura em dobro
    onPuff: sound => extinguisherPuff(race.field[0], sound),
  });
  race.update(dt, traps.active);
  if (!race.watching) driftTracker.update(dt);
  combatStats.update(dt, race.started && !race.finished && !race.crossed, race.crossed);
  if (!arena.active && !race.watching) lapSupplies.update();
  featFeed.update(dt);
  killFeed.update(dt);
  feats.update(dt);
  traps.update(dt);
  mines.update(dt);
  nets.update(dt);
  powerVisuals.update(race.field, dt);
  burning.update(dt);
  obstacles.update(dt);
  ferrisWheels.update(dt);
  lightning.update(dt);
  if (car.boostKick) {
    car.boostKick = false;
    playAt('itemCollected', car.x, car.z, 1);
  }
  harpoon.setHeld(Boolean(keys.trap) && !outOfAction());   // com o cabo ainda em voo, E de novo cancela
  harpoon.update(dt);
  pulls.update(dt);
  foam.update(dt);
  combat.update(dt);
  if (!race.watching) partPowers.update(dt);
  if (!arena.active && !race.watching) roadsideHelp.update(dt);
  roadsideNpcs.update(dt, car.x, car.z);
  damageEffects.update(dt, readRacerConditions());
  world.updateMap(dt, car.x, car.y, car.z, car.yaw);
  const darkTint = updateDarkness();
  cabin.setAmbient(garage.isOpen ? NEUTRAL_AMBIENT : darkTint);
  weapon.update(dt, driving.fire && !traps.aiming && hands.isGunReady() && !shotBlocked());
  const gear = readGearbox(car, driving.accelerate);
  cabin.update({ look, weapon, gear, race, traps, rivals: arena.active ? null : findRivals(race, opponents, car), dt, frameTime });
  hands.update(dt, gear);
  scope.update(frameTime);
  if (touch) aimAssist.update(dt, Boolean(driving.fire || driving.aim) && hands.isHoldingGun() && !traps.aiming, lookLimits());
  windowView.update(dt);
  audio.update({ gear, race, keys: driving, nitroOpen: car.nitroActive, drifting: car.slipping, burning: car.effects.burning > 0 && car.wrecked <= 0 });
  audio.setMenuMusic(inMenus());

  if (garage.isOpen || mainMenu.isOpen || multiplayer.isOpen || matchSetup.isOpen) garage.update(frameTime);
  workshop.update(frameTime);
  garage.tickBetweenRaces(frameTime);
  online.update(frameTime);
  if (!document.hidden) drawFrame();                // escondida, a aba online segue só com a partida, sem desenhar
  finishRaceFlow(frameTime);
}

function drawFrame() {
  // Sem a imagem da capa carregada, o carro aparece no mesmo fundo da garagem.
  const onTitle = mainMenu.isOpen && mainMenu.onCover, onCover = onTitle && coverArt.naturalWidth > 0;
  cover.hidden = !onTitle;
  if (mainMenu.isOpen || multiplayer.isOpen || matchSetup.isOpen || garage.isOpen && garage.view === 'car') {
    garage.renderCar(renderer, onCover);
  } else if (spectator.active) {
    fitViewDistance(spectator.camera);
    worldPass.render(world, spectator.camera);
  } else if (windowView.active || scope.active) {
    fitViewDistance(camera);
    worldPass.render(world, camera);                 // pela janela e pela luneta não se vê a cabine
  } else {
    fitViewDistance(camera);
    cabin.renderMirror(renderer, world, camera.far);
    worldPass.render(world, camera);
    renderer.clearDepth();
    renderer.render(cabin.scene, camera);
  }
  drawHud();
}

// A câmera para logo depois do fim da neblina: além dela tudo já tem a cor do céu e só gastaria a placa de vídeo.
function fitViewDistance(view) {
  const far = world.viewDistance();
  if (view.far === far) return;
  view.far = far;
  view.updateProjectionMatrix();
}

let lastTime = performance.now();
function tick(now) {
  const dt = Math.max(0, Math.min((now - lastTime) / 1000, MAX_FRAME_TIME));
  lastTime = now;
  step(dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  tick(now);
}
// Com a aba escondida o navegador para o `requestAnimationFrame`. Online a partida não pode parar junto (a aba do admin
// marca a largada e simula os bots), então quem marca o passo é um worker, cujo relógio não é segurado em segundo plano.
const BACKGROUND_STEP_MS = 30;
const backgroundClock = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${BACKGROUND_STEP_MS});`], { type: 'text/javascript' })));
backgroundClock.onmessage = () => { if (document.hidden && online?.active) tick(performance.now()); };
applyQuality(settings.quality);
requestAnimationFrame(frame);

export const game = { mines, nets, killFeed, lightning, getPause: () => pause.isOpen, beginRace, obstacles, lapSupplies, roadsideNpcs, featFeed, podium, multiplayer, net, online: () => online, pulls, world, getBiome: () => biome, harpoon, matchSetup, results, getMatch: () => match, roadsideHelp, mainMenu, settings, step, keys, look, car, race, opponents, combat, weapon, traps, burning, scope, cabin, hands, audio, garage, workshop, windowView, renderer, glCanvas, hudCanvas };
