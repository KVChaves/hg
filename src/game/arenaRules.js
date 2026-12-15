import { track } from '../world/track.js';
import { maxUpgradeLevel, upgradeFactor } from './shop.js';

// Regras do modo Coliseu (arena de combate do multiplayer): as opções que o admin escolhe na sala, o carro "de fábrica"
// e os pontos em que os carros nascem.

// Opções de cada ajuste da sala, na ordem das setas. 0 em vidas, abates e munição quer dizer sem limite.
// `ammo` é a porcentagem da reserva máxima da arma (com a melhoria de munição no último nível) que se ganha a cada vida.
export const ARENA_FIELDS = [
  { key: 'lives', label: 'VIDAS', options: [1, 2, 3, 5, 7, 10, 0], show: value => (value ? String(value) : 'SEM FIM') },
  { key: 'killGoal', label: 'ABATES', options: [3, 5, 10, 15, 20, 30, 0], show: value => (value ? String(value) : 'SEM FIM') },
  { key: 'ammo', label: 'MUNICAO', options: [50, 100, 200, 300, 0], show: value => (value ? `${value}%` : 'SEM FIM') },
  { key: 'minutes', label: 'TEMPO', options: [2, 3, 5, 7, 10, 15], show: value => `${value} MIN` },
];
export const ARENA_DEFAULTS = { lives: 3, killGoal: 10, ammo: 100, minutes: 5 };

export const isArenaRoom = room => room?.config?.mode === 'arena';

export const arenaReserveFactor = ammo => upgradeFactor('ammo', maxUpgradeLevel('ammo')) * (ammo || 100) / 100;

// Bot na arena: a arma dele sem peças, nenhum item e o carro sem melhorias.
export const arenaProfile = profile => ({ ...profile, weaponParts: undefined, parts: undefined, trunk: {}, traps: [], upgrades: { life: 0, nitro: 0, ammo: 0, extinguisher: 0 } });

const SPAWN_INSET = 9, SPAWN_CHOICES = 12;

// Ponto na borda da arena, virado para o centro.
function spawnAt(angle) {
  const radius = track.arena.radius - SPAWN_INSET, x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
  return { x, z, yaw: Math.atan2(x, z) };
}

// Na largada os carros se espalham em volta, na ordem do grid (igual em todos os navegadores).
export const gridSpawn = (slot, total) => spawnAt(slot / total * Math.PI * 2);

// Quem volta nasce no ponto mais afastado dos que estão vivos.
export function safeSpawn(field, racer) {
  const alive = field.filter(other => other !== racer && !(other.dead > 0));
  let best = null, bestClear = -1;
  const turn = Math.random() * Math.PI * 2;
  for (let i = 0; i < SPAWN_CHOICES; i++) {
    const spot = spawnAt(turn + i / SPAWN_CHOICES * Math.PI * 2);
    const clear = Math.min(Infinity, ...alive.map(other => Math.hypot(other.x - spot.x, other.z - spot.z)));
    if (clear > bestClear) { best = spot; bestClear = clear; }
  }
  return best;
}
