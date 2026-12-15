import { BLOOD_PACT, isDefensePart, PART_KEYS, partsCost } from './carUpgrades.js';
import { TRAP_TYPES } from './trapTypes.js';
import { WEAPON_TYPES } from './weaponTypes.js';
import { weaponPartsCost, weaponPartsWithTag } from './weaponParts.js';

// Orçamento de cada piloto. Arma e itens têm o preço em weaponTypes e trapTypes; aqui ficam as melhorias.
// O preço de um nível é o total até ele, então descer um nível devolve a diferença.
// Personalização visual é de graça.

export const BUDGET = 1015;

// Cada melhoria tem 5 níveis além do original. `factor` multiplica o tanque de nitro, a munição da corrida ou o
// tanque do extintor (game/extinguisher.js).
const levels = (prices, factors) => [{ price: 0, factor: 1 }, ...prices.map((price, i) => ({ price, factor: factors[i] }))];

export const UPGRADES = {
  nitro: { label: 'NITRO', levels: levels([45, 90, 135, 180, 230], [1.2, 1.4, 1.6, 1.8, 2]) },
  ammo: { label: 'MUNICAO', levels: levels([45, 95, 145, 195, 250], [1.16, 1.32, 1.48, 1.64, 1.8]) },
  extinguisher: { label: 'EXTINTOR', levels: levels([35, 75, 115, 155, 200], [1.2, 1.4, 1.6, 1.8, 2]) },
};

export const NO_UPGRADES = { nitro: 0, ammo: 0, extinguisher: 0 };
export const maxUpgradeLevel = id => UPGRADES[id].levels.length - 1;
export const upgradeFactor = (id, level) => UPGRADES[id].levels[level].factor;
export const upgradePrice = (id, level) => UPGRADES[id].levels[level].price;

// `loadout` é { weaponId, trunk, upgrades, parts, weaponParts }; `trunk` é { idDoItem: quantidade } e itens ausentes valem 0.
// `weaponParts` guarda as peças de combate de cada arma ({ idDaArma: { barrel, grip, magazine, ammo } }); só as da
// arma equipada entram na conta.
export const trunkCost = trunk => Object.entries(trunk).reduce((sum, [id, count]) => sum + (TRAP_TYPES[id] ? TRAP_TYPES[id].price * count : 0), 0);
export const trunkUnits = trunk => Object.values(trunk).reduce((sum, count) => sum + count, 0);

export function loadoutCost({ weaponId, trunk, upgrades, parts: carParts, weaponParts }) {
  const items = trunkCost(trunk);
  const upgradesCost = Object.keys(UPGRADES).reduce((sum, id) => sum + upgradePrice(id, upgrades[id]), 0);
  return WEAPON_TYPES[weaponId].price + weaponPartsCost(weaponId, weaponParts?.[weaponId]) + items + upgradesCost + partsCost(carParts);
}

// Núcleo Pacto de Sangue: nenhuma peça de defesa ou resistência (carro e arma equipada) e nenhum item de defesa no bagageiro.
export function pactBlocked({ weaponId, trunk, parts, weaponParts }) {
  if (parts?.core !== BLOOD_PACT) return false;
  if (PART_KEYS.some(key => isDefensePart(key, parts[key]))) return true;
  if (weaponPartsWithTag(weaponId, weaponParts?.[weaponId], 'DEF').length) return true;
  return Object.entries(trunk ?? {}).some(([id, count]) => count > 0 && TRAP_TYPES[id]?.category === 'defense');
}

// Cabe no saldo e respeita o Pacto de Sangue: tudo que dá para comprar passa por aqui.
// Escolher não exige saldo: o saldo pode ficar negativo na garagem, mas ela só fecha com ele em dia (ou o jogo desfaz).
export const isOverBudget = loadout => loadoutCost(loadout) > BUDGET;
export const fitsBudget = loadout => loadoutCost(loadout) <= BUDGET && !pactBlocked(loadout);
