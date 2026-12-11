import { NITRO_DRAIN } from '../config.js';
import { arenaCoords, track } from '../world/track.js';
import { safeSpawn } from './arenaRules.js';
import { isHidden } from './cloak.js';
import { flipSteer, poseFlippingCar, RESPAWN_PROTECTION } from './carFlip.js';
import { tickEffects } from './effects.js';
import { shiftGear } from './gearbox.js';
import { placeOpponent, poseOpponent } from './opponents.js';

// Como um bot dirige na arena: vai atrás do alvo, circula em volta dele a meia distância (para continuar atirando),
// abre quando fica perto demais, foge quando está quase destruído e desvia do muro. Quem atira é opponentCombat.

const CHASE_DISTANCE = 32, CLOSE_DISTANCE = 14, ORBIT_ANGLE = 1.05, BREAK_ANGLE = 2.1, FLEE_HEALTH = 0.28;
const TURN_RATE = 1.9, CRUISE = 20, TURNING_SPEED = 13, FLEE_SPEED = 27, ACCEL = 13, BRAKE = 26;
const WALL_SIGHT = 8, WALL_SIGHT_TIME = 0.7, WALL_MARGIN = 6, AVOID_REACH = 8, AVOID_ANGLE = 0.8;
const ORBIT_SWAP = [4, 9], NITRO_BOOST = 8, WRECK_SLOWDOWN = 1.2, KNOCK_DECAY = 3, SPIN_DECAY = 3.5, FLIP_WHEEL_TURN = 0.45;

const headingTo = (dx, dz) => Math.atan2(-dx, -dz);
const angleDiff = (to, from) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function nearestEnemy(op, field) {
  let best = null, nearest = Infinity;
  for (const other of field) {
    if (other === op || other.dead > 0 || isHidden(other)) continue;
    const distance = Math.hypot(other.x - op.x, other.z - op.z);
    if (distance < nearest) { best = other; nearest = distance; }
  }
  return best;
}

// Rumo e velocidade que o bot quer agora.
function plan(op, dt, field) {
  if ((op.orbitIn = (op.orbitIn ?? 0) - dt) <= 0) {
    op.orbit = Math.random() < 0.5 ? -1 : 1;
    op.orbitIn = ORBIT_SWAP[0] + Math.random() * (ORBIT_SWAP[1] - ORBIT_SWAP[0]);
  }
  const target = op.arsenal.target ?? nearestEnemy(op, field);
  let heading = op.heading + op.orbit * 0.4, speed = CRUISE, fleeing = false;
  if (target) {
    const dx = target.x - op.x, dz = target.z - op.z, distance = Math.hypot(dx, dz), direct = headingTo(dx, dz);
    fleeing = op.hp / op.maxHp < FLEE_HEALTH && distance < CHASE_DISTANCE;
    heading = fleeing ? direct + Math.PI + op.orbit * 0.5
      : distance > CHASE_DISTANCE ? direct : direct + op.orbit * (distance > CLOSE_DISTANCE ? ORBIT_ANGLE : BREAK_ANGLE);
    if (fleeing) speed = FLEE_SPEED;
  }
  for (const other of field) {                       // carro logo à frente: desvia
    if (other === op || other.eliminated) continue;
    const dx = other.x - op.x, dz = other.z - op.z;
    if (Math.hypot(dx, dz) < AVOID_REACH && Math.abs(angleDiff(headingTo(dx, dz), op.heading)) < 0.7) {
      heading = op.heading + op.orbit * AVOID_ANGLE;
      break;
    }
  }
  const look = WALL_SIGHT + op.v * WALL_SIGHT_TIME;
  if (Math.hypot(op.x - Math.sin(op.heading) * look, op.z - Math.cos(op.heading) * look) > track.arena.radius - WALL_MARGIN) {
    heading = headingTo(-op.x, -op.z) + op.orbit * 0.6;
  }
  return { heading, speed, fleeing };
}

function move(op, dt) {
  const fx = -Math.sin(op.heading), fz = -Math.cos(op.heading), rx = Math.cos(op.heading), rz = -Math.sin(op.heading);
  op.x += (fx * op.v + rx * op.knock) * dt;
  op.z += (fz * op.v + rz * op.knock) * dt;
  op.laneRate = op.knock;                            // as colisões leem a velocidade de lado daqui
  op.knock *= Math.exp(-KNOCK_DECAY * dt);
  const { radius } = track.arena, distance = Math.hypot(op.x, op.z);
  if (distance > radius) {
    op.x *= radius / distance;
    op.z *= radius / distance;
    op.v *= Math.exp(-4 * dt);
    op.knock = 0;
  }
  Object.assign(op, arenaCoords(op.x, op.z));
}

// Volta à luta noutro ponto, com tudo cheio.
function revive(op, field) {
  const spot = safeSpawn(field, op);
  const { arsenal } = op;
  Object.assign(op, {
    x: spot.x, z: spot.z, heading: spot.yaw, hp: op.maxHp, dead: 0, v: 0, flip: null, spin: 0, nose: 0, knock: 0, laneRate: 0,
    protectedFor: RESPAWN_PROTECTION, nitro: 0, nitroToFill: 1,
  });
  Object.assign(arsenal, { ammo: arsenal.type.magazine, reserve: arsenal.maxReserve, reloadLeft: 0, burstLeft: 0, target: null });
  for (const name in op.effects) op.effects[name] = 0;
}

export function updateArenaBot(op, dt, field, racing) {
  op.nitroActive = false;
  op.heading ??= op.yaw;
  if (op.dead > 0) {
    op.model.setNitro(false);
    if (op.eliminated) { op.dead = Math.max(1, op.dead - dt); op.v = 0; }
    else op.dead -= dt;
    if (op.dead <= 0) revive(op, field);
    else {
      op.v *= Math.exp(-WRECK_SLOWDOWN * dt);
      move(op, dt);
      placeOpponent(op);
      poseFlippingCar(op.group, op.flip, op.dead);
      op.model.steer(flipSteer(op.flip, op.dead) * FLIP_WHEEL_TURN);
      op.model.setFlash(false);
      return;
    }
  }
  op.protectedFor = Math.max(0, op.protectedFor - dt);
  if (racing) {
    tickEffects(op.effects, dt);
    if (op.overturned) op.v *= Math.exp(-WRECK_SLOWDOWN * dt);
    else {
      const { heading, speed, fleeing } = plan(op, dt, field);
      const diff = angleDiff(heading, op.heading), turn = TURN_RATE * dt;
      op.heading += Math.max(-turn, Math.min(turn, diff)) * Math.min(1, op.v / 8) + op.spin * dt;
      op.nitroActive = fleeing && op.nitro > 0 && op.effects.emp <= 0;
      if (op.nitroActive) op.nitro = Math.max(0, op.nitro - dt * NITRO_DRAIN);
      const wanted = (Math.abs(diff) > 1 ? TURNING_SPEED : speed) + (op.nitroActive ? NITRO_BOOST : 0);
      shiftGear(op, op.v, op.v < wanted, dt);
      op.v = op.v < wanted ? Math.min(wanted, op.v + ACCEL * dt) : Math.max(wanted, op.v - BRAKE * dt);
    }
    op.spin *= Math.exp(-SPIN_DECAY * dt);
    move(op, dt);
    op.model.roll(op.v * dt);
  }
  poseOpponent(op);
  op.model.setNitro(op.nitroActive);
  op.flash -= dt;
  op.model.setFlash(op.flash > 0);
}
