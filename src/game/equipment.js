import { DEFAULT_PARTS, isPartId, PART_KEYS, partPrice } from './carUpgrades.js';
import { fitsBudget, isOverBudget, maxUpgradeLevel, NO_UPGRADES, UPGRADES, upgradePrice } from './shop.js';
import { TRAP_TYPES } from './trapTypes.js';
import { currentWeaponId, DEFAULT_WEAPON, selectableWeaponIds } from './weaponTypes.js';
import { DEFAULT_WEAPON_PARTS, savedWeaponParts } from './weaponParts.js';

// Arma, itens do bagageiro e melhorias comprados na garagem, salvos no navegador.
// `trunk` é { idDoItem: quantidade } com todos os tipos de item (0 = não leva), cada um limitado ao seu `maxCharges`.
const STORAGE_KEY = 'halfgrip.equipment';
const DEFAULT = { weaponId: DEFAULT_WEAPON, trunk: { spikes: 3, oil: 3, dynamite: 2 } };

const clampCount = (id, value) => {
  const count = Number(value);
  return Number.isInteger(count) ? Math.max(0, Math.min(TRAP_TYPES[id].maxCharges, count)) : 0;
};

export const emptyTrunk = () => Object.fromEntries(Object.keys(TRAP_TYPES).map(id => [id, 0]));

// Aceita o formato atual ({ trunk }) e o antigo de vagas ({ trapIds, trapCounts }).
export function savedTrunk(saved) {
  const trunk = emptyTrunk();
  if (saved?.trunk && typeof saved.trunk === 'object') {
    for (const id of Object.keys(trunk)) trunk[id] = clampCount(id, saved.trunk[id]);
  } else if (Array.isArray(saved?.trapIds)) {
    saved.trapIds.forEach((id, i) => { if (TRAP_TYPES[id]) trunk[id] = Math.max(1, clampCount(id, saved.trapCounts?.[i] ?? TRAP_TYPES[id].charges)); });
  } else {
    return savedTrunk({ trunk: DEFAULT.trunk });
  }
  return trunk;
}

function savedLevels(saved) {
  const levels = {};
  for (const id of Object.keys(UPGRADES)) {
    const level = Number(saved?.[id]);
    levels[id] = Number.isInteger(level) ? Math.max(0, Math.min(maxUpgradeLevel(id), level)) : 0;
  }
  return levels;
}

// Peças de desempenho do carro; qualquer valor desconhecido volta ao padrão.
export function savedParts(saved) {
  return Object.fromEntries(PART_KEYS.map(key => [key, isPartId(key, saved?.[key]) ? saved[key] : DEFAULT_PARTS[key]]));
}

// Uma compra gravada, trazida para o jogo de hoje: arma que saiu vira a que ficou no lugar dela, e melhoria ou peça
// que falta ou não existe mais volta ao padrão. Vale para o equipamento atual e para os carros salvos.
export function savedLoadout(saved) {
  return {
    weaponId: currentWeaponId(saved?.weaponId),
    trunk: savedTrunk(saved),
    upgrades: savedLevels(saved?.upgrades),
    parts: savedParts(saved?.parts),
    weaponParts: savedWeaponParts(saved?.weaponParts),
  };
}

export function loadEquipment() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { /* sem armazenamento: usa o padrão */ }

  // `ownWeaponId` só existe enquanto uma arma sorteada está imposta: recarregar a página é sair da partida, então volta a dele.
  const equipment = savedLoadout({ ...saved, weaponId: selectableWeaponIds().includes(saved.ownWeaponId) ? saved.ownWeaponId : saved.weaponId });
  // Se os preços mudaram e a compra salva não cabe mais, desfaz o que for preciso.
  if (!fitsBudget(equipment)) equipment.weaponParts[equipment.weaponId] = { ...DEFAULT_WEAPON_PARTS };
  if (!fitsBudget(equipment)) equipment.parts = { ...DEFAULT_PARTS };
  if (!fitsBudget(equipment)) equipment.upgrades = { ...NO_UPGRADES };
  if (!fitsBudget(equipment)) Object.assign(equipment, { weaponId: DEFAULT.weaponId, trunk: savedTrunk({ trunk: DEFAULT.trunk }) });
  return equipment;
}

// Arma imposta pelo sorteio do multiplayer (game/weaponDraft.js). Guarda a arma que o jogador tinha escolhido em
// `ownWeaponId`, equipa a sorteada e desfaz o que não couber no saldo. Devolve se precisou desfazer.
export function equipForcedWeapon(equipment, weaponId) {
  const { loadout, trimmed } = trimToBudget({ ...equipment, weaponId });
  Object.assign(equipment, loadout, { ownWeaponId: equipment.ownWeaponId ?? equipment.weaponId });
  saveEquipment(equipment);
  return trimmed;
}

// Cópia da compra que cabe no saldo, desfazendo o mínimo nesta ordem: itens do bagageiro (o mais caro primeiro), níveis
// de melhoria, peças de combate da arma e peças do carro.
export function trimToBudget(loadout) {
  const { weaponId } = loadout, next = { ...loadout, trunk: { ...loadout.trunk }, upgrades: { ...loadout.upgrades }, weaponParts: { ...loadout.weaponParts } };
  const trunkByPrice = Object.keys(next.trunk).filter(id => TRAP_TYPES[id]).sort((a, b) => TRAP_TYPES[b].price - TRAP_TYPES[a].price);
  let trimmed = false;
  while (!fitsBudget(next)) {
    trimmed = true;
    const item = trunkByPrice.find(id => next.trunk[id] > 0);
    if (item) { next.trunk[item]--; continue; }
    const upgrade = Object.keys(next.upgrades).find(id => next.upgrades[id] > 0);
    if (upgrade) { next.upgrades[upgrade]--; continue; }
    if (Object.values(next.weaponParts[weaponId] ?? {}).some(id => id !== 'stock')) { next.weaponParts[weaponId] = { ...DEFAULT_WEAPON_PARTS }; continue; }
    next.parts = { ...DEFAULT_PARTS };
    break;
  }
  return { loadout: next, trimmed };
}

// Tempo esgotado com o saldo negativo: tira peças do carro (a mais cara primeiro), depois peças de combate da arma e
// por fim reduz as melhorias (o nível mais caro primeiro) até o saldo voltar a ser positivo. Itens do bagageiro só
// saem se ainda faltar. Altera `equipment` e o salva; devolve se algo mudou.
export function settleDebt(equipment) {
  let changed = false;
  const weaponParts = () => equipment.weaponParts[equipment.weaponId];
  const dearest = (entries, price) => entries.reduce((best, entry) => (!best || price(entry) > price(best) ? entry : best), null);
  while (isOverBudget(equipment)) {
    const carPart = dearest(PART_KEYS.filter(key => partPrice(key, equipment.parts[key]) > 0), key => partPrice(key, equipment.parts[key]));
    if (carPart) { equipment.parts = { ...equipment.parts, [carPart]: DEFAULT_PARTS[carPart] }; changed = true; continue; }
    if (Object.values(weaponParts() ?? {}).some(id => id !== 'stock')) { equipment.weaponParts = { ...equipment.weaponParts, [equipment.weaponId]: { ...DEFAULT_WEAPON_PARTS } }; changed = true; continue; }
    const upgrade = dearest(Object.keys(UPGRADES).filter(id => equipment.upgrades[id] > 0), id => upgradePrice(id, equipment.upgrades[id]) - upgradePrice(id, equipment.upgrades[id] - 1));
    if (upgrade) { equipment.upgrades = { ...equipment.upgrades, [upgrade]: equipment.upgrades[upgrade] - 1 }; changed = true; continue; }
    const { loadout } = trimToBudget(equipment);     // só sobrou o bagageiro e a arma
    Object.assign(equipment, loadout);
    changed = true;
    break;
  }
  if (changed) saveEquipment(equipment);
  return changed;
}

// Fim da partida: volta a arma que o jogador tinha, se ela couber no saldo de agora.
export function releaseForcedWeapon(equipment) {
  const own = equipment.ownWeaponId;
  if (own === undefined) return;
  delete equipment.ownWeaponId;
  if (selectableWeaponIds().includes(own) && fitsBudget({ ...equipment, weaponId: own })) equipment.weaponId = own;
  saveEquipment(equipment);
}

export function saveEquipment(equipment) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(equipment)); } catch { /* sem armazenamento: não persiste */ }
}
