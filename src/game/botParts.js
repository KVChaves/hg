import { wrapDistance } from '../world/track.js';
import { DEFAULT_PARTS, partStats } from './carUpgrades.js';
import { PYRE, DRIFT_TRAIL, TRAIL_FIRE } from './trapTypes.js';

// Peças do carro (carUpgrades.js) nos bots: eles copiam as montagens dos jogadores, então precisam dos mesmos efeitos.
// O carro do jogador tem as regras completas em partPowers.js; aqui ficam as das peças que os jogadores levam (e os
// multiplicadores, que saem de graça). As outras peças não fazem nada num bot.
// Só vale para bot simulado neste navegador: gente aplica as próprias peças no navegador dela.

const LAST_BREATH_TIME = 3, LAST_BREATH_FLOOR = 0.01, IMPACT_GLASS_WAIT = 8, COMBAT_NITRO_TIME = 3, BEHIND_PENALTY = 0.1;
const FIRE_TRAIL_STEP = 10, DRIFT_FIRE_STEP = 3.4, FIRE_BEHIND = 5, DRIFT_FIRE_BEHIND = 1.5, DRIFT_FIRE_MIN_SPEED = 12, DRIFT_FIRE_ANGLE = 0.2;
const WHEEL_TRACK = 0.86, BACKFIRE_REACH = 15, BACKFIRE_LANE = 4, BACKFIRE_SHAKE = 1.4, BACKFIRE_MIN_TIME = 0.3;
const MARTYR_REACH = 14, MARTYR_EDGE_SHARE = 0.4;

export const kitOf = racer => (racer && !racer.isPlayer && !racer.remote ? racer.parts ?? null : null);

// Veste o bot com as peças do perfil. Os `...Kind` são o que os tiros e as batidas olham (grade, pneu de aço, peso).
export function fitParts(op, parts) {
  op.parts = partStats(parts ?? DEFAULT_PARTS);
  op.tireKind = parts?.tire ?? null;
  op.bumperKind = parts?.bumper ?? null;
  op.heightKind = parts?.height ?? null;
}

// Estado de cada vida e de cada corrida.
export function newKitLife(op) {
  Object.assign(op, { glassWait: 0, lastBreathUsed: false, lastBreathLeft: 0, combatLeft: 0, nitroTime: 0, fireFrom: op.dist, driftFireFrom: op.dist });
}
export function newKitRace(op) {
  op.foes = new Set();                               // quem já destruiu este bot (núcleo Rancor)
  newKitLife(op);
}

// Multiplicador de todo dano que o bot `attacker` causa em `target`.
export function dealtFactor(attacker, target) {
  const p = kitOf(attacker);
  if (!p) return 1;
  let factor = p.dealt * (attacker.combatLeft > 0 ? p.nitroPower : 1);
  const ahead = target.dist > attacker.dist;
  if (p.aheadPower) factor *= ahead ? 1 + p.aheadPower : 1 - BEHIND_PENALTY;
  if (p.behindPower) factor *= ahead ? 1 - BEHIND_PENALTY : 1 + p.behindPower;
  if (p.leaderPower && target.isLeader) factor *= 1 + p.leaderPower;
  if (p.grudge && attacker.foes?.has(target.name)) factor *= 1 + p.grudge;
  return factor;
}

// Dano que chega no bot, antes do escudo. `bullet`: é tiro (o vidro de impacto corta um de tempos em tempos).
export function takenDamage(op, amount, bullet) {
  const p = kitOf(op);
  if (!p) return amount;
  if (op.lastBreathLeft > 0) return 0;
  if (bullet && p.impactGlass && op.glassWait <= 0) {
    op.glassWait = IMPACT_GLASS_WAIT;
    amount *= 1 - p.impactGlass;
  }
  return amount * p.taken * (op.nitroActive ? p.nitroArmor : 1);
}

// Último suspiro: segura o bot na primeira vez que a vida cai abaixo do limite.
export function settleHealth(op, before) {
  const limit = kitOf(op)?.lastBreath;
  if (!limit || op.lastBreathUsed || before < limit * op.maxHp || op.hp >= limit * op.maxHp) return;
  op.lastBreathUsed = true;
  op.lastBreathLeft = LAST_BREATH_TIME;
  op.hp = Math.max(op.hp, LAST_BREATH_FLOOR * op.maxHp);
}

// Abate de qualquer causa: o bot que abateu se cura (Sede de sangue) e a vítima guarda quem foi.
export function countKill(victim, killer) {
  if (killer === victim) return;
  if (killer?.name) victim?.foes?.add(killer.name);
  const p = kitOf(killer);
  if (p?.killHeal && killer.dead <= 0) killer.hp = Math.min(killer.maxHp, killer.hp + p.killHeal * killer.maxHp);
}

// Quadro a quadro: tempos de espera e o fogo que o carro deixa. `strike(alvo, dano, balanço)` é o dano do estouro.
export function updateKit(op, dt, field, traps, strike) {
  const p = kitOf(op);
  if (!p) return;
  op.glassWait -= dt;
  op.lastBreathLeft = Math.max(0, op.lastBreathLeft - dt);
  if (op.nitroActive) {
    op.nitroTime += dt;
    if (p.nitroPower > 1 && op.nitroTime >= 1) op.combatLeft = COMBAT_NITRO_TIME;
    if (p.nitroFire && op.dist - op.fireFrom >= FIRE_TRAIL_STEP) {
      op.fireFrom = op.dist;
      for (const side of [-1, 1]) traps.burnGround(op.dist - FIRE_BEHIND, op.lane + side * WHEEL_TRACK, null, op, TRAIL_FIRE);
    }
  } else {
    op.combatLeft = Math.max(0, op.combatLeft - dt);
    op.fireFrom = op.dist;
    if (p.backfire && op.nitroTime >= BACKFIRE_MIN_TIME) {
      for (const other of field) {
        if (other === op || other.dead > 0) continue;
        const gap = wrapDistance(other.dist - op.dist);
        if (gap < 0 && gap > -BACKFIRE_REACH && Math.abs(other.lane - op.lane) < BACKFIRE_LANE) strike(other, p.backfire, BACKFIRE_SHAKE);
      }
    }
    op.nitroTime = 0;
  }
  const drifting = Math.abs(op.driftAngle) > DRIFT_FIRE_ANGLE && op.v > DRIFT_FIRE_MIN_SPEED;
  if (!drifting) op.driftFireFrom = op.dist;
  else if (p.driftFire && op.dist - op.driftFireFrom >= DRIFT_FIRE_STEP) {
    op.driftFireFrom = op.dist;
    for (const side of [-1, 1]) traps.burnGround(op.dist - DRIFT_FIRE_BEHIND, op.lane + side * WHEEL_TRACK, null, op, DRIFT_TRAIL);
  }
}

// Mártir: o carro destruído explode e deixa fogo no chão.
export function explodeMartyr(op, field, traps, strike) {
  const power = kitOf(op)?.martyr;
  if (!power) return;
  for (const other of field) {
    if (other === op || other.dead > 0) continue;
    const distance = Math.hypot(other.x - op.x, other.z - op.z);
    if (distance <= MARTYR_REACH) strike(other, power * (1 - (1 - MARTYR_EDGE_SHARE) * distance / MARTYR_REACH), 1);
  }
  traps.burnGround(op.dist, op.lane, null, op, PYRE);
}
