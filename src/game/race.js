import { CAR_MAX_HP, LAPS, TRACK_WIDTH } from '../config.js';
import { arenaCoords, beltPush, boostAt, bridgeHalfAt, CLIFF_EDGE, splitAt, forkAt, gustAt, hazardAt, raceClock, inFlightZone, inGap, isEpic, ledgeAt, nearestIndex, onBridge, OPEN_WALL, surfaceAt, track, trackAt, valleyRise, valleySlope, wrapDistance } from '../world/track.js';
import { gridDistance, gridLane } from './startGrid.js';
import { BOOST_SPEED, BOOST_TIME, crashDamage, damagePlayer, resetCar, trackCapsizes } from './car.js';
import { resetRig, rigLean } from './carRoll.js';
import { createFlip, flipLandingTime, lifeAfterDestruction, RESPAWN_PROTECTION } from './carFlip.js';
import { createCollisions } from './collisions.js';
import { placeOpponent, resetOpponent, updateOpponent, updateRemoteRacer } from './opponents.js';
import { updateArenaBot } from './arenaBots.js';
import { gridSpawn, safeSpawn } from './arenaRules.js';
import { slipstreamStrength } from './slipstream.js';
import { cloakLevel } from './cloak.js';
import { capJumpArc, FALL_TIME, fallIsCertain, GRAVITY, sinkStep, stepFlight } from './flight.js';
import { LEDGE_REACH } from './mapLayout.js';

const CRASH_MIN_IMPACT = 4, CRASH_FULL_IMPACT = 25, CRASH_MIN_STRENGTH = 0.25;
const ROAD_HALF = TRACK_WIDTH / 2 + 1.4, SHOULDER_BLEND = 6;
const WRONG_WAY_DELAY = 0.7, WRONG_WAY_MIN_SPEED = 3, WRONG_WAY_HEADING = -0.25;  // uma rodada rápida não dispara o aviso
const WALL_BOUNCE = 0.4, TUNNEL_WALL_BOUNCE = 0.05, TUNNEL_SCRAPE_SPEED = 6;   // m/s de batida que no túnel não tiram vida
const WALL_NOSE_IN = 0.05, WALL_KEEP_BACKWARD = -0.6, WALL_TURN_RATE = 3;   // rad/s
const INTRO_TIME = 5;                                // segundos do pop-up de ajuda antes da contagem
// O nitro larga vazio e enche uma vez depois do GO: o tanque normal leva 10 s; um tanque maior (melhoria) recebe
// o mesmo tanto por segundo, então demora mais. Assim quem larga na frente não dispara enquanto as armas ainda
// estão descarregadas e as armadilhas bloqueadas. `nitroToFill` é quanto do tanque ainda falta essa carga dar.
const NITRO_FILL_TIME = 10;
const SLIPSTREAM_RESPONSE = 4;                       // o vácuo entra e sai aos poucos
const MIN_TIME_GAP = 0.05;                           // segundos entre tempos estimados consecutivos
const IMPACT_DAMAGE = 0.4;                           // pontos de vida por m/s de batida
const SOFT_LANDING = 2;                                // m/s de descida a partir dos quais o pouso faz barulho de suspensão
const HARD_LANDING = 11;                            // a partir de 11 m/s de descida o pouso faz o barulho forte (sem dano)
const AIR_PITCH_RATE = 3, BANK_RATE = 8;             // no ar o bico acompanha a trajetória aos poucos
const BOOST_MIN_SPEED = 3;                           // de ré ou parado a placa de turbo não faz nada
const FACE_BOUNCE = 0.2;                             // quem bate na face da outra margem volta com isso da velocidade
const PARAPET_GRAB = 0.6;                            // metros além da mureta em que o carro ainda pousa na plataforma

export function createRace(car, opponents, { onCrash, onDestroyed, onContact }) {
  const playerProxy = { name: 'Player', netId: 'player', sunk: 0, slipstream: 0, wx: 0, wy: 0, wz: 0, twist: 0, y: 0, yaw: 0, dist: 0, lane: 0, v: 0, dead: 0, protectedFor: 0, x: 0, z: 0, isPlayer: true, effects: car.effects };
  const field = [playerProxy, ...opponents];
  const finishTimes = new Map();                     // nome -> tempo em que cruzou a linha final
  let playerStart = 0, wrongWayTime = 0;
  let startedAt = 0;                                 // relógio real da minha largada (online)
  const allOpponents = [...opponents];               // `opponents` e `field` guardam só quem corre nesta partida

  const collisions = createCollisions({ car, field, onCrash, onDestroyed, onContact });

  const race = {
    grid: [], intro: INTRO_TIME, countdown: 3.8, started: false, goTimer: 0, time: 0,
    playerDist: 0, lastS: 0,
    finished: false, finalRank: 0, rank: 1, order: [], finishOrder: [], finishResults: [], wrongWay: false,
    online: false, crossed: false,                   // online: o admin é quem encerra a corrida de todos
    ownFinishTime: 0,                                // online: meu tempo, que vai para os outros; 0 antes de cruzar a linha
    field,
    watching: false, follow: null,                   // assistindo: o meu carro é um fantasma que acompanha `follow`
    get lap() { return Math.min(Math.floor(this.playerDist / track.length), LAPS); },
  };

  // `impact` é a velocidade em m/s contra o obstáculo; toques de leve não fazem barulho.
  function reportWallCrash(impact) {
    if (impact < CRASH_MIN_IMPACT) return;
    onCrash('crash', car.x, car.z, Math.max(CRASH_MIN_STRENGTH, Math.min(1, impact / CRASH_FULL_IMPACT)));
  }

  function placeOnGrid(grid) {
    race.grid = grid;                                  // a ordem de largada, mostrada antes da contagem
    if (track.arena) { grid.forEach((racer, slot) => placeInArena(racer, gridSpawn(slot, grid.length))); return; }
    grid.forEach((racer, slot) => {
      const lane = gridLane(slot), distance = gridDistance(slot), t = trackAt(distance);
      if (racer.isPlayer) {
        car.x = t.x - t.tz * lane;
        car.z = t.z + t.tx * lane;
        car.y = t.y;
        car.pitch = Math.atan(t.slope);
        car.yaw = Math.atan2(-t.tx, -t.tz);
        car.trackIndex = -1;
        race.playerDist = playerStart = distance;
        race.lastS = distance % track.length;
        race.rank = slot + 1;
      } else {
        racer.dist = distance;
        racer.lane = racer.laneTarget = racer.preferredLane = lane;
        placeOpponent(racer);
      }
    });
  }

  // Põe um carro num ponto da arena, virado para o rumo dado.
  function placeInArena(racer, { x, z, yaw }) {
    if (!racer.isPlayer) {
      Object.assign(racer, { x, z, heading: yaw });
      placeOpponent(racer);
      return;
    }
    const { dist, lane } = arenaCoords(x, z);
    Object.assign(car, { x, z, yaw, y: 0, wx: x, wy: 0, wz: z, pitch: 0, vx: 0, vz: 0, trackIndex: -1 });
    race.playerDist = playerStart = race.lastS = dist;
    Object.assign(playerProxy, { x, z, wx: x, wy: 0, wz: z, y: 0, yaw, dist, lane });
  }

  // Arena: chão plano e um muro redondo em volta.
  function updatePlayerInArena(dt) {
    const { radius } = track.arena, distance = Math.hypot(car.x, car.z);
    if (distance > radius) {
      const nx = car.x / distance, nz = car.z / distance, vn = car.vx * nx + car.vz * nz;
      car.x = nx * radius;
      car.z = nz * radius;
      if (vn > 0) {
        reportWallCrash(vn);
        car.vx -= nx * vn * (1 + WALL_BOUNCE);
        car.vz -= nz * vn * (1 + WALL_BOUNCE);
        crashDamage(car, vn * IMPACT_DAMAGE / CAR_MAX_HP);
      }
      const side = -Math.sin(car.yaw) * -nz - Math.cos(car.yaw) * nx < 0 ? -1 : 1;   // desliza para o lado em que o bico já aponta
      turnAlongWall(nx, nz, -nz * side, nx * side, dt);
    }
    const { dist, lane } = arenaCoords(car.x, car.z);
    Object.assign(car, { y: 0, vy: 0, airborne: false, sunk: 0, jump: null, enclosed: false, icy: false, tube: false, twist: 0, offTrack: 0, lateral: lane, roadTurn: 0, gust: 0, wx: car.x, wy: 0, wz: car.z });
    race.prevDist = race.playerDist = dist;
    Object.assign(playerProxy, { dist, lane, v: car.speed });
  }

  // Na primeira corrida o jogador larga perto do fim do grid.
  function firstGrid() {
    const grid = [...opponents];
    grid.splice(Math.min(opponents.length, Math.max(1, field.length - 3)), 0, playerProxy);
    return grid;
  }

  // Encostado na parede o carro quase não anda, e sem andar o volante não vira: é o que prendia o bico no muro.
  // Enquanto o bico aponta para a parede, o carro gira até ficar paralelo a ela.
  function turnAlongWall(wallX, wallZ, tx, tz, dt) {
    const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw);
    if (fx * wallX + fz * wallZ < WALL_NOSE_IN) return;
    const direction = fx * tx + fz * tz < WALL_KEEP_BACKWARD ? -1 : 1;     // quem vinha na contramão continua nela
    const target = Math.atan2(-tx * direction, -tz * direction);
    const error = Math.atan2(Math.sin(target - car.yaw), Math.cos(target - car.yaw));
    car.yaw += Math.sign(error) * Math.min(Math.abs(error), WALL_TURN_RATE * dt);
  }

  // Leva o carro até `limit` metros do centro da pista, tirando a velocidade contra a parede. `into`: lado em que ela
  // está (1 direita, -1 esquerda). Devolve o novo afastamento.
  function hitWall(i, offset, limit, into, dt) {
    const nx = -track.tz[i], nz = track.tx[i], push = limit - offset;
    car.x += nx * push;
    car.z += nz * push;
    const vn = car.vx * nx + car.vz * nz;
    if (vn * into > 0) {
      const impact = Math.abs(vn), enclosed = track.enclosed[i] === 1;       // no túnel a parede raspa em vez de rebater
      const bounce = 1 + (enclosed ? TUNNEL_WALL_BOUNCE : WALL_BOUNCE);
      reportWallCrash(impact);
      car.vx -= nx * vn * bounce;
      car.vz -= nz * vn * bounce;
      crashDamage(car, Math.max(0, impact - (enclosed ? TUNNEL_SCRAPE_SPEED : 0)) * IMPACT_DAMAGE / CAR_MAX_HP);
    }
    turnAlongWall(nx * into, nz * into, track.tx[i], track.tz[i], dt);
    return limit;
  }

  function updatePlayerOnTrack(dt) {
    if (track.arena) { updatePlayerInArena(dt); return; }
    const { length, step, px, pz, tx, tz } = track;
    const i = car.trackIndex = nearestIndex(car.x, car.z, car.trackIndex);
    const dx = car.x - px[i], dz = car.z - pz[i];
    const s = i * step + dx * tx[i] + dz * tz[i];
    let offset = dx * -tz[i] + dz * tx[i];

    // Nos túneis a parede fica bem perto da pista; na beira do penhasco o lado aberto não tem parede (o carro cai).
    let wall = track.ledge[i] && Math.sign(offset) === track.ledge[i] ? LEDGE_REACH : track.wall[i];
    // Salto: a mureta só existe na rampa e nas plataformas. No ar sobre o vão não há o que segure o carro, e quem
    // chega do outro lado por fora da plataforma passa direto por ela e cai.
    const flying = car.airborne || car.sunk > 0, jumping = car.jump?.type === 'jump' || car.jump?.type === 'castle';
    car.overboard = flying && !track.gap[i] && jumping && Math.abs(offset) > wall + PARAPET_GRAB;
    if ((flying && track.gap[i]) || car.overboard) wall = car.jump?.sideWall ?? Infinity;   // `sideWall`: a rocha da ravina da mina
    const fork = forkAt(s);                            // bifurcação da mina: parede no meio e a de fora mais justa
    if (fork) wall -= fork.room;
    if (Math.abs(offset) > wall) offset = hitWall(i, offset, wall * Math.sign(offset), Math.sign(offset), dt);
    if (fork && Math.abs(offset) < fork.inner) {
      const side = Math.sign(offset) || 1;
      offset = hitWall(i, offset, fork.inner * side, -side, dt);
    }
    car.enclosed = track.enclosed[i] === 1;
    car.icy = track.bridge[i] === 1;
    if (!car.airborne && car.sunk <= 0 && track.belts.length) {   // esteira rolante: empurra o carro ao longo da pista
      const push = beltPush(race.playerDist, offset) * dt;
      car.vx += tx[i] * push;
      car.vz += tz[i] * push;
    }
    // Rajada de vento (cânion): empurra de lado, no chão e no ar. Na ponte sem mureta pode jogar o carro no abismo.
    const gust = track.gusts.length && car.sunk <= 0 ? gustAt(race.playerDist, race.time) : null;
    car.gust = gust ? gust.push : 0;
    if (gust) {
      car.vx += -tz[i] * gust.push * dt;
      car.vz += tx[i] * gust.push * dt;
    }
    // Placa de turbo: ao entrar nela o carro é jogado para a frente, acima da velocidade máxima.
    const pad = track.boosts.length && !car.airborne && car.sunk <= 0 ? boostAt(race.playerDist, offset) : null;
    if (pad && pad !== car.boostPad) {
      const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), forward = car.vx * fx + car.vz * fz;
      if (forward > BOOST_MIN_SPEED) {
        const kick = Math.max(0, BOOST_SPEED - forward);
        car.vx += fx * kick;
        car.vz += fz * kick;
        car.boost = BOOST_TIME;
        car.boostKick = true;
      }
    }
    car.boostPad = pad;
    car.roadTurn = track.turn[i] * (-Math.sin(car.yaw) * tx[i] - Math.cos(car.yaw) * tz[i]);   // a curva como o carro a enxerga, de frente ou de ré
    car.offTrack = track.wall[i] < OPEN_WALL ? 0 : Math.abs(offset);   // túnel e tubo não têm mato: a faixa junto da parede não freia; no vale a encosta freia
    car.lateral = offset;

    let delta = s - race.lastS;
    if (delta < -length / 2) delta += length;
    else if (delta > length / 2) delta -= length;
    race.prevDist = race.playerDist;
    race.playerDist += delta;
    race.lastS = s;

    placePlayerOnSurface(offset, dt);
    playerProxy.dist = race.playerDist;
    playerProxy.lane = offset;
    playerProxy.v = car.speed;
  }

  // Altura do chão sob o carro, ou nulo no vão sobre o rio. No vale a encosta sobe dos dois lados da estrada;
  // nos outros biomas, saindo do asfalto o carro vai descendo até a altura do terreno.
  function groundUnder(t, offset) {
    if (car.overboard) return null;                    // caindo por fora da plataforma de um salto
    if (isEpic(race.playerDist)) {
      if (inGap(race.playerDist)) return null;
      // Ponte sem borda: fora dela (ou já abaixo dela, caindo) não há chão.
      if (onBridge(race.playerDist) && (Math.abs(offset) > bridgeHalfAt(race.playerDist) || (car.airborne && car.y < t.y - 0.5))) return null;
      return t.y;
    }
    if (track.valley) return t.y + valleyRise(offset);
    // Penhasco: do lado aberto, passou da beira (ou já caiu abaixo dela), não há chão.
    const ledge = ledgeAt(race.playerDist);
    if (ledge && Math.sign(offset) === ledge && Math.abs(offset) > CLIFF_EDGE) return null;
    if (car.jump?.type === 'ledge' && car.airborne && car.y < t.y - 0.5) return null;
    // Pista dividida: no buraco do meio (ou já caindo nele) não há chão.
    if (Math.abs(offset) < splitAt(race.playerDist)) return null;
    if (car.jump?.type === 'split' && car.airborne && car.y < t.y - 0.5) return null;
    if (track.pier) return t.y;                      // píer: o deque vai até a cerca, tudo na altura da estrada
    const k = Math.min(1, Math.max(0, (Math.abs(offset) - ROAD_HALF - track.shoulder) / SHOULDER_BLEND));   // acostamento largo: plano até o fim dele
    return t.y + (track.heightAt(car.x, car.z) - t.y) * k * k * (3 - 2 * k);
  }

  // Na rampa e na encosta do vale a gravidade puxa o carro morro abaixo: devagar ele não sobe.
  function pullDownhill(t, bank, dt) {
    const along = inFlightZone(race.playerDist) ? t.slope : 0, nx = -t.tz, nz = t.tx;
    if (!along && !bank) return;
    const scale = GRAVITY * dt / (1 + along * along + bank * bank);
    car.vx -= (along * t.tx + bank * nx) * scale;
    car.vz -= (along * t.tz + bank * nz) * scale;
  }

  // Volta ao começo do trecho (base da rampa, cabeceira da ponte) depois de cair.
  function respawnAtRamp() {
    const t = trackAt(car.jump.respawn);
    Object.assign(car, { x: t.x, z: t.z, y: t.y, vy: 0, vx: 0, vz: 0, speed: 0, spin: 0, airborne: false, sunk: 0, jump: null, trackIndex: -1 });
    car.yaw = Math.atan2(-t.tx, -t.tz);
    car.invulnerable = RESPAWN_PROTECTION;
  }

  // Bateu na face da outra margem por baixo da borda: volta para o vão e cai.
  function bounceOffBank(t) {
    const edge = car.jump.gaps[0][1], overshoot = wrapDistance(race.playerDist - edge) + 0.3;
    const along = car.vx * t.tx + car.vz * t.tz;
    car.x -= t.tx * overshoot;
    car.z -= t.tz * overshoot;
    car.vx -= t.tx * along * (1 + FACE_BOUNCE);
    car.vz -= t.tz * along * (1 + FACE_BOUNCE);
    reportWallCrash(Math.abs(along));
    crashDamage(car, Math.abs(along) * IMPACT_DAMAGE / CAR_MAX_HP);
  }

  // Altura do carro: colado no chão, voando sobre o rio ou boiando nele.
  function updateHeight(t, offset, bank, dt) {
    const ground = groundUnder(t, offset);
    const groundRate = (car.vx * t.tx + car.vz * t.tz) * t.grade + (car.vx * -t.tz + car.vz * t.tx) * bank;
    if (ground === null) car.jump = hazardAt(race.playerDist) ?? car.jump;
    // Por fora da passagem, do outro lado há rocha (mina) ou muralha (castelo): bate nela e cai no vão.
    if (car.overboard && (car.jump.sideWall || car.jump.type === 'castle')) bounceOffBank(t);
    if (car.sunk > 0) {
      if (sinkStep(car, car.jump.water, dt)) onCrash('crash', car.x, car.z, 0.6);   // bateu na água
      if (car.sunk <= 0) respawnAtRamp();
      return;
    }
    if (!car.airborne && !inFlightZone(race.playerDist) && ground !== null) {
      car.y = ground ?? car.y;
      car.vy = groundRate;
      car.jump = null;
      return;
    }
    let result = stepFlight(car, ground, groundRate, dt);
    if (result === 'blocked' && car.jump) bounceOffBank(t);
    else if (result === 'blocked') {                  // sem desafio nenhum embaixo: foi só um pouso duro
      car.impact = groundRate - car.vy;
      Object.assign(car, { y: ground, vy: groundRate, airborne: false });
      result = 'landed';
    }
    // De volta ao chão o desafio acaba. Um trecho antigo guardado faria uma queda em outro lugar devolver o carro
    // a ele, que na volta da pista pode estar à frente: o carro avançava em vez de voltar.
    if (result === 'ground' || result === 'landed') car.jump = null;
    if (ground === null) capJumpArc(car, car.jump, car.vx * t.tx + car.vz * t.tz);
    if (result === 'landed') {
      if (car.impact >= SOFT_LANDING) onCrash('land', car.x, car.z, Math.min(1, car.impact / HARD_LANDING));
      reportWallCrash(car.impact);
    }
    if (ground === null && fallIsCertain(car, car.jump, race.playerDist)) car.sunk = FALL_TIME;   // não alcança mais: está caindo
  }

  function placePlayerOnSurface(offset, dt) {
    const t = trackAt(race.playerDist);
    const bank = track.valley && !isEpic(race.playerDist) ? valleySlope(offset) : 0;
    updateHeight(t, offset, bank, dt);
    if (!car.airborne && car.sunk <= 0) pullDownhill(t, bank, dt);
    const forward = -Math.sin(car.yaw) * t.tx - Math.cos(car.yaw) * t.tz;
    if (car.airborne || car.sunk > 0) {
      const flat = Math.hypot(car.vx, car.vz), target = car.sunk > 0 ? 0.08 : Math.atan2(car.vy, Math.max(flat, 1)) * Math.sign(forward || 1);
      car.pitch += (target - car.pitch) * Math.min(1, dt * AIR_PITCH_RATE);
    } else {
      car.pitch = Math.atan(t.slope * forward);
    }
    const point = surfaceAt(race.playerDist, offset);
    // Saindo do tubo o carro deu uma volta completa (2π): equivale a giro nenhum, e não pode "desgirar" de volta.
    if (car.tube && point.roll === 0) car.twist = Math.atan2(Math.sin(car.twist), Math.cos(car.twist));
    car.tube = point.roll !== 0;
    // Na encosta do vale o carro deita junto com o chão, como dentro do tubo (o giro é em volta da pista).
    const lean = car.tube ? point.roll : car.airborne ? car.twist * Math.exp(-dt * BANK_RATE / 4) : Math.atan(bank);
    car.twist = car.tube ? lean : car.twist + (lean - car.twist) * Math.min(1, dt * BANK_RATE);
    if (Math.abs(car.twist) < 1e-4 && !car.tube) car.twist = 0;
    car.twistHeading = point.heading;
    car.twistYaw = car.tube ? point.twistYaw : 0;
    car.twistPitch = car.tube ? point.twistPitch : 0;
    car.wx = car.tube ? point.x : car.x;
    car.wy = car.tube ? point.y : car.y;
    car.wz = car.tube ? point.z : car.z;
  }

  // Contramão: bico virado contra o sentido da pista e andando nessa direção. Dar ré não conta.
  function updateWrongWay(dt) {
    const t = trackAt(race.playerDist);
    const heading = -Math.sin(car.yaw) * t.tx - Math.cos(car.yaw) * t.tz, along = car.vx * t.tx + car.vz * t.tz;
    const against = race.started && !race.finished && car.wrecked <= 0 && !car.overturned && heading < WRONG_WAY_HEADING && along < -WRONG_WAY_MIN_SPEED;
    wrongWayTime = against ? wrongWayTime + dt : 0;
    race.wrongWay = wrongWayTime >= WRONG_WAY_DELAY;
  }

  function fillNitro(racer, dt) {
    if (racer.nitroToFill <= 0) return;
    const amount = Math.min(racer.nitroToFill, dt / NITRO_FILL_TIME / racer.nitroCapacity, 1 - racer.nitro);
    racer.nitro += amount;
    racer.nitroToFill = racer.nitro >= 1 ? 0 : racer.nitroToFill - amount;
  }

  function updateSlipstreams(dt) {
    const blend = Math.min(1, dt * SLIPSTREAM_RESPONSE);
    playerProxy.draftRange = car.parts.draftRange;   // a suspensão esteira do jogador alcança mais longe
    for (const racer of field) {
      if (!racer.remote && !racer.ghost) racer.slipstream += (slipstreamStrength(racer, field) - racer.slipstream) * blend;
    }
    car.slipstream = playerProxy.slipstream;
  }

  // Assistindo: o meu carro não bate, não é alvo nem entra na classificação; só anda junto do piloto observado, para o
  // mapa, o som e o clima daqui serem os de onde ele está.
  function haunt() {
    car.eliminated = playerProxy.eliminated = true;
    car.wrecked = playerProxy.dead = 1;
    const target = race.follow;
    if (!target) return;
    Object.assign(car, {
      x: target.x, y: target.y, z: target.z, wx: target.wx, wy: target.wy, wz: target.wz, yaw: target.yaw, speed: target.v, lateral: target.lane,
      vx: -Math.sin(target.yaw) * target.v, vz: -Math.cos(target.yaw) * target.v, vy: 0, airborne: false, sunk: 0, jump: null, twist: target.twist, trackIndex: -1,
    });
    race.playerDist = target.dist;
    if (!track.arena) {
      car.trackIndex = nearestIndex(car.x, car.z, -1);
      car.enclosed = track.enclosed[car.trackIndex] === 1;
    }
    Object.assign(playerProxy, { dist: target.dist, lane: target.lane, v: target.v });
  }

  // Enquanto rola, o carro destruído vai para o centro da pista e aponta para a frente; ao tocar o chão já chegou.
  function returnToTrack(dt) {
    const remaining = flipLandingTime(car.flip, car.wrecked);
    const t = trackAt(race.playerDist), k = remaining > dt ? dt / remaining : 1;
    const turn = Math.atan2(-t.tx, -t.tz) - car.yaw;
    car.x += (t.x - car.x) * k;
    car.z += (t.z - car.z) * k;
    car.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
  }

  // Sem vida o carro capota; depois volta ao centro da pista com menos vida do que antes.
  function respawnPlayer() {
    if (track.arena) {                               // volta longe dos outros, com a vida cheia
      placeInArena(playerProxy, safeSpawn(field, playerProxy));
      car.speed = car.spin = car.nitro = 0;
      car.nitroToFill = 1;
      car.health = 1;
      race.onArenaRespawn?.(playerProxy);
    } else {
      const t = trackAt(race.playerDist);
      car.x = t.x;
      car.z = t.z;
      car.yaw = Math.atan2(-t.tx, -t.tz);
      car.vx = car.vz = car.spin = 0;
      car.health = lifeAfterDestruction(car.destroyed);
      if (car.sunk <= 0) Object.assign(car, { y: t.y, vy: 0, airborne: false, jump: null });   // destruído no ar: volta no chão (dentro d'água a queda termina sozinha)
    }
    car.invulnerable = RESPAWN_PROTECTION;
    car.flip = null;
    car.destroyedBy = null;
    for (const name in car.effects) car.effects[name] = 0;
  }

  function updatePlayerCondition(dt) {
    car.invulnerable = Math.max(0, car.invulnerable - dt);
    if (car.wrecked > 0) {
      if (car.eliminated) car.wrecked = Math.max(1, car.wrecked - dt);   // sem vidas na arena: não volta mais
      else if ((car.wrecked -= dt) <= 0) {
        car.wrecked = 0;
        respawnPlayer();
      } else if (!track.arena) {
        returnToTrack(dt);
      }
    } else if (car.health <= 0) {
      car.destroyed++;
      const lean = rigLean(car.rig);
      car.flip = createFlip({ direction: Math.sign(lean) || 1, startRoll: Math.abs(lean) });
      car.wrecked = car.flip.duration;
      resetRig(car.rig);
      car.overturned = false;
    }
    trackCapsizes(car, dt);
    playerProxy.dead = Math.max(0, car.wrecked);
    if (car.wrecked > 0) car.effects.cloak = 0;      // destruído, a camuflagem acaba
    playerProxy.sunk = car.sunk;
    playerProxy.protectedFor = car.invulnerable;
    playerProxy.health = car.health;                 // a IA escolhe alvo pela vida (botStyles.healthOf)
    playerProxy.overturned = car.overturned;
  }

  // A corrida termina quando o jogador cruza a linha. Quem já chegou fica na ordem real de chegada;
  // quem ainda está correndo recebe um tempo estimado pelo que falta, no ritmo do jogador.
  function closeRace(order, line) {
    const arrived = order.filter(entry => finishTimes.has(entry.name))
      .map(entry => ({ name: entry.name, time: finishTimes.get(entry.name), estimated: false }))
      .sort((a, b) => a.time - b.time);
    const pace = (line - playerStart) / Math.max(race.time, 1);
    let last = arrived.at(-1)?.time ?? race.time;
    const running = order.filter(entry => !finishTimes.has(entry.name)).map(entry => {
      last = Math.max(last + MIN_TIME_GAP, race.time + (line - entry.progress) / pace);
      return { name: entry.name, time: last, estimated: true };
    });
    race.finishResults = [...arrived, ...running];
    race.finishOrder = race.finishResults.map(result => result.name);
    race.finalRank = race.finishOrder.indexOf(playerProxy.name) + 1;
    race.finished = true;
  }

  // `done`: cruzou a linha. Daí em diante não sofre nem causa dano (damagePlayer, damageOpponent) e o fogo apaga.
  function markDone() {
    for (const racer of field) {
      const done = finishTimes.has(racer.name);
      if (done && !racer.done && !racer.remote) racer.effects.burning = 0;
      racer.done = done;
    }
    car.done = playerProxy.done;
  }

  function updateRanking() {
    if (track.arena) {                               // a classificação da arena é o placar do combate (game/arena.js)
      race.order = race.arenaBoard?.() ?? field.map(racer => ({ name: racer.name, isPlayer: racer.isPlayer }));
      race.rank = race.order.findIndex(entry => entry.isPlayer) + 1;
      return;
    }
    const order = race.watching ? [] : [{ name: playerProxy.name, progress: race.playerDist, isPlayer: true }];
    for (const op of opponents) order.push({ name: op.name, progress: op.dist });
    order.sort((a, b) => b.progress - a.progress);
    race.order = order;
    race.rank = order.findIndex(entry => entry.isPlayer) + 1;
    if (race.finished) return;
    const line = (LAPS + 1) * track.length;
    // Online o tempo de cada humano é medido no navegador dele (reportFinish): pela posição que chega pela rede, o atraso
    // contaria contra ele. O meu é em tempo real desde a minha largada: `race.time` limita cada quadro (main.js), e um
    // navegador travando ou com a aba escondida contaria menos tempo do que passou.
    for (const racer of field) {
      if (racer.ghost || racer.dist < line || finishTimes.has(racer.name) || (race.online && racer.reportsFinish)) continue;
      const ownClock = race.online && racer.isPlayer;
      finishTimes.set(racer.name, ownClock ? (performance.now() - startedAt) / 1000 : race.time);
      if (ownClock) race.ownFinishTime = finishTimes.get(racer.name);
    }
    markDone();
    if (race.online) race.crossed = finishTimes.has(playerProxy.name);
    else if (race.playerDist >= line) closeRace(order, line);
  }

  race.setWatching = on => { race.watching = playerProxy.ghost = on; };
  // Quem chega para assistir no meio pula o que já passou da apresentação, da contagem e da corrida.
  race.skipAhead = seconds => {
    const racing = seconds - INTRO_TIME - race.countdown;
    if (racing < 0) {
      race.countdown -= Math.max(0, seconds - INTRO_TIME);
      race.intro = Math.max(0, INTRO_TIME - seconds);
      return;
    }
    Object.assign(race, { intro: 0, countdown: 0, started: true, goTimer: 0, time: racing });
  };
  race.setRacerCount = count => {
    opponents.splice(0, opponents.length, ...allOpponents.slice(0, count - 1));
    field.splice(1, field.length - 1, ...opponents);
    for (const op of allOpponents.slice(count - 1)) op.group.visible = false;
  };

  // Prepara uma nova corrida. `finishNames` é a ordem de chegada da anterior; sem ela usa o grid inicial.
  race.reset = finishNames => {
    Object.assign(race, { intro: INTRO_TIME, countdown: 3.8, started: false, goTimer: 0, time: 0, finished: false, crossed: false, ownFinishTime: 0, finalRank: 0, finishOrder: [], finishResults: [] });
    finishTimes.clear();
    car.done = false;
    for (const racer of field) racer.done = false;
    wrongWayTime = 0;
    race.wrongWay = false;
    resetCar(car);
    opponents.forEach(resetOpponent);
    Object.assign(playerProxy, { dead: 0, protectedFor: 0, slipstream: 0, eliminated: false });
    // Quem não estava na corrida anterior (entrou depois) larga no fim do grid.
    const previous = finishNames?.map(name => field.find(racer => racer.name === name)).filter(Boolean);
    placeOnGrid(previous ? [...previous, ...field.filter(racer => !previous.includes(racer))] : firstGrid());
  };
  race.setPlayerName = name => { playerProxy.name = name; };
  race.renameRacer = (racer, name) => {
    if (finishTimes.has(racer.name)) {
      finishTimes.set(name, finishTimes.get(racer.name));
      finishTimes.delete(racer.name);
    }
    racer.name = name;
  };
  race.setOnline = value => { race.online = value; };
  race.hasFinished = racer => finishTimes.has(racer.name);
  // Tempo que outro humano mediu no navegador dele. Vale o primeiro que chegar.
  race.reportFinish = (racer, seconds) => {
    if (!race.finished && !finishTimes.has(racer.name) && Number.isFinite(seconds) && seconds > 0) finishTimes.set(racer.name, seconds);
  };

  // Quem simula a partida online encerra a corrida de todos; os outros recebem o resultado pronto.
  race.closeForAll = () => {
    closeRace(race.order, (LAPS + 1) * track.length);
    return race.finishResults;
  };
  race.applyFinish = results => {
    race.finishResults = results;
    race.finishOrder = results.map(result => result.name);
    race.finalRank = race.finishOrder.indexOf(playerProxy.name) + 1;
    race.finished = true;
  };

  race.removeRacer = racer => {
    racer.group.visible = false;
    opponents.splice(opponents.indexOf(racer), 1);
    field.splice(field.indexOf(racer), 1);
  };

  race.update = (dt, activeTraps) => {
    if (!race.started) {
      if (race.intro > 0) race.intro -= dt;               // pop-up de ajuda antes da contagem
      else if ((race.countdown -= dt) <= 0) { race.started = true; race.goTimer = 1.2; startedAt = performance.now(); }
    } else {
      race.goTimer -= dt;
      if (!race.finished) race.time += dt;
    }
    raceClock.time = race.time;
    if (race.watching) haunt();
    else {
      updatePlayerCondition(dt);
      updatePlayerOnTrack(dt);
    }
    if (!track.arena && !race.watching) { updateWrongWay(dt); updateSlipstreams(dt); }
    else { race.wrongWay = false; car.slipstream = 0; }
    if (race.started) {
      fillNitro(car, dt);
      for (const op of opponents) if (!op.remote) fillNitro(op, dt);
    }
    for (const op of opponents) {
      if (op.remote) updateRemoteRacer(op, dt);
      else if (track.arena) updateArenaBot(op, dt, field, race.started);
      else updateOpponent(op, dt, field, race.started, activeTraps, race.time, race.obstacles);
      if (op.remote) op.effects.cloak = Math.max(0, op.effects.cloak - dt);   // entre um retrato e outro da rede
      else if (op.dead > 0) op.effects.cloak = 0;    // destruído, a camuflagem acaba
      op.model.setCloak(cloakLevel(op));
      op.model.setCharred(op.dead > 0);
    }
    collisions.update(dt);
    playerProxy.x = car.x;
    playerProxy.y = car.y;
    playerProxy.airborne = car.airborne;
    playerProxy.z = car.z;
    playerProxy.yaw = car.yaw;
    Object.assign(playerProxy, { wx: car.wx, wy: car.wy, wz: car.wz, twist: car.twist });
    updateRanking();
  };
  return race;
}
