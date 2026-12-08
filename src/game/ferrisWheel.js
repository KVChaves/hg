import { CAR_MAX_HP, TRACK_WIDTH } from '../config.js';
import { track, trackAt, wrapDistance } from '../world/track.js';
import { crashDamage } from './car.js';
import { damageOpponent } from './opponents.js';
import { WHEEL, gondolaAt } from './ferrisWheelMotion.js';

// Roda-gigante do Parque de Diversões (mapLayout.js, `wheel`): fica de través sobre a pista e gira sem parar. As
// cabines penduradas passam rente ao asfalto, de um lado para o outro; quem cruza a roda escolhe a faixa entre
// duas cabines. Nada aqui é sorteado durante a corrida: o ângulo sai do relógio dela (`race.time`), então em todas
// as telas a roda está na mesma posição. Cada navegador cuida só dos carros que ele simula (o jogador e, no admin,
// os bots); os pilotos de outros navegadores (`remote`) batem lá.

const HIT_HEIGHT = 1.45;                             // base da cabine abaixo disto pega o carro
const CAR_HALF_WIDTH = 0.95, CAR_HALF_LENGTH = 1.8;
const KEEP = 0.4, SPIN = 2.2, DAMAGE = 0.14, SHOVE = 7, REHIT = 1.2;   // velocidade que sobra, giro, fração da vida, empurrão (m/s)
const BOT_SIGHT = [12, 70], BOT_DODGE_CHANCE = 0.7, BOT_LANES = [-7, -4.5, -2, 0, 2, 4.5, 7], BOT_LANE_LIMIT = TRACK_WIDTH / 2 - 1.2;

const cabin = {};

// Cabine baixa o bastante para pegar um carro na faixa `lane`, ou nulo.
function cabinAt(wheel, lane, time) {
  for (let k = 0; k < WHEEL.gondolas; k++) {
    gondolaAt(wheel, k, time, cabin);
    if (cabin.bottom < HIT_HEIGHT && Math.abs(lane - cabin.lateral) < WHEEL.cabinHalf + CAR_HALF_WIDTH) return cabin;
  }
  return null;
}

export function createFerrisWheels({ race, car, onPlayerHit, onSound }) {
  const lastHit = new Map(), plans = new Map();

  function hit(racer, wheel, { sweep }) {
    const t = trackAt(wheel.dist), side = Math.sign(sweep) || 1, kick = side * SPIN;
    if (racer.isPlayer) {
      crashDamage(car, DAMAGE);
      car.vx = car.vx * KEEP - t.tz * side * SHOVE;
      car.vz = car.vz * KEEP + t.tx * side * SHOVE;
      car.spin += kick;
      onPlayerHit();
    } else {
      damageOpponent(racer, DAMAGE * CAR_MAX_HP, null);
      racer.v *= KEEP;
      racer.spin += kick;
      racer.lane = Math.max(-BOT_LANE_LIMIT, Math.min(BOT_LANE_LIMIT, racer.lane + side * 1.5));
    }
    onSound('obstacleMetal', t.x, t.z, 0.9);
  }

  // O bot que percebe a roda calcula onde as cabines vão estar quando ele chegar e mira a faixa mais longe delas.
  function steerBot(racer, wheel, ahead, time) {
    const key = `${Math.floor((racer.dist - wheel.dist) / track.length)}`;
    let plan = plans.get(racer);
    if (!plan || plan.wheel !== wheel || plan.key !== key) {
      plan = { wheel, key, dodge: Math.random() < BOT_DODGE_CHANCE };
      plans.set(racer, plan);
    }
    if (!plan.dodge) return;
    const arrival = time + ahead / Math.max(racer.v, 6);
    let best = racer.lane, bestGap = -Infinity;
    for (const lane of BOT_LANES) {
      let gap = Infinity;
      for (let k = 0; k < WHEEL.gondolas; k++) {
        gondolaAt(wheel, k, arrival, cabin);
        if (cabin.bottom < HIT_HEIGHT + 1) gap = Math.min(gap, Math.abs(lane - cabin.lateral));
      }
      gap -= Math.abs(lane - racer.lane) * 0.15;     // entre faixas igualmente livres, prefere a mais perto
      if (gap > bestGap) { bestGap = gap; best = lane; }
    }
    racer.laneTarget = Math.max(-BOT_LANE_LIMIT, Math.min(BOT_LANE_LIMIT, best));
    racer.laneHold = 0.4;
  }

  return {
    reset() { lastHit.clear(); plans.clear(); },
    update() {
      if (!track.wheels.length || !race.started || race.finished) return;
      const time = race.time;
      for (const wheel of track.wheels) {
        for (const racer of race.field) {
          if (racer.remote || racer.dead > 0) continue;
          const along = wrapDistance(racer.dist - wheel.dist);
          if (!racer.isPlayer && -along > BOT_SIGHT[0] && -along < BOT_SIGHT[1]) steerBot(racer, wheel, -along, time);
          if (Math.abs(along) > WHEEL.cabinDepth + CAR_HALF_LENGTH) continue;
          if (racer.airborne || (racer.isPlayer && (car.airborne || car.wrecked > 0 || car.overturned))) continue;
          if (time - (lastHit.get(racer) ?? -Infinity) < REHIT) continue;
          const struck = cabinAt(wheel, racer.lane, time);
          if (!struck) continue;
          lastHit.set(racer, time);
          hit(racer, wheel, struck);
        }
      }
    },
  };
}
