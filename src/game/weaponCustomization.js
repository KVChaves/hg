import { artOf, familyOf, WEAPON_TYPES } from './weaponTypes.js';

// Personalização visual das armas, guardada por arma. Cor nula = cor original.

export const WEAPON_PATTERNS = {
  none: { name: 'Liso' },
  camo: { name: 'Camuflado' },
  tiger: { name: 'Tigre' },
  engraved: { name: 'Gravado' },
  worn: { name: 'Desgastado' },
};

const SLING = { none: { name: 'Nenhum' }, sling: { name: 'Bandoleira' } };
const SHOTGUN_GEAR = { none: { name: 'Nenhum' }, shells: { name: 'Porta-cartuchos' }, wrap: { name: 'Fita no cabo' } };
const SIDEARM_GEAR = { none: { name: 'Nenhum' }, lanyard: { name: 'Cordao' }, wrap: { name: 'Fita no cabo' } };
const RIFLE_GEAR = { ...SLING, bayonet: { name: 'Baioneta' } };
export const WEAPON_ACCESSORIES = {
  revolver: { none: { name: 'Nenhum' }, compensator: { name: 'Compensador' }, laser: { name: 'Mira laser' } },
  shotgun: { none: { name: 'Nenhum' }, shells: { name: 'Porta-cartuchos' }, strap: { name: 'Fita no cabo' } },
  smg: { none: { name: 'Nenhum' }, suppressor: { name: 'Silenciador' }, longMag: { name: 'Pente longo' } },
  rifle: { none: { name: 'Nenhum' }, scope: { name: 'Luneta' }, sling: { name: 'Bandoleira' } },
  // Armas com desenho próprio têm acessórios próprios; as outras seguem os da família.
  sniper: { none: { name: 'Nenhum' }, bipod: { name: 'Bipe' }, sling: { name: 'Bandoleira' } },
  autoshotgun: { none: { name: 'Nenhum' }, shells: { name: 'Porta-cartuchos' }, strap: { name: 'Fita no cabo' } },
  crossbow: { none: { name: 'Nenhum' }, scope: { name: 'Luneta' }, quiver: { name: 'Aljava' } },
  pump: { none: { name: 'Nenhum' }, bandolier: { name: 'Cartucheira' }, foregrip: { name: 'Empunhadura' } },
  gatling: { none: { name: 'Nenhum' }, shield: { name: 'Escudo' }, bipod: { name: 'Bipe' } },
  pistol: { none: { name: 'Nenhum' }, compensator: { name: 'Compensador' }, laser: { name: 'Mira laser' } },
  assault: { none: { name: 'Nenhum' }, suppressor: { name: 'Silenciador' }, sling: { name: 'Bandoleira' } },
  // Armas da Segunda Guerra (ui/guns/gunArtWar.js).
  m1897: SHOTGUN_GEAR, lupara: SHOTGUN_GEAR, auto5: SHOTGUN_GEAR,
  ppsh41: { ...SLING, wrap: { name: 'Fita no cabo' } }, thompson: { ...SLING, wrap: { name: 'Fita no cabo' } }, mg42: { ...SLING, bipod: { name: 'Bipe aberto' } },
  m1911: SIDEARM_GEAR, webley: SIDEARM_GEAR, luger: SIDEARM_GEAR,
  stg44: RIFLE_GEAR, garand: RIFLE_GEAR, m1carbine: RIFLE_GEAR, kar98k: RIFLE_GEAR, mosin: RIFLE_GEAR, g43: RIFLE_GEAR,
};
// Pelo id da arma, depois pelo desenho que ela usa, depois pela família.
export const accessoriesOf = id => WEAPON_ACCESSORIES[id] ?? WEAPON_ACCESSORIES[artOf(id)] ?? WEAPON_ACCESSORIES[familyOf(id)];

const STORAGE_KEY = 'halfgrip.weapons';
const COLOR_KEYS = ['metal', 'grip', 'pattern', 'flash'];

function sanitize(id, saved = {}) {
  const pattern = WEAPON_PATTERNS[saved.options?.pattern] ? saved.options.pattern : 'none';
  const accessory = accessoriesOf(id)[saved.options?.accessory] ? saved.options.accessory : 'none';
  const colors = Object.fromEntries(COLOR_KEYS.map(key => [key, Number.isInteger(saved.colors?.[key]) ? saved.colors[key] : null]));
  return { options: { pattern, accessory }, colors };
}

export function loadWeaponCustoms() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { /* sem armazenamento: usa o padrão */ }
  return Object.fromEntries(Object.keys(WEAPON_TYPES).map(id => [id, sanitize(id, saved[id])]));
}

export function saveWeaponCustoms(customs) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(customs)); } catch { /* sem armazenamento: não persiste */ }
}
