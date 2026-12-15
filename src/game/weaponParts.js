import { damageAtDistance, WEAPON_TYPES } from './weaponTypes.js';

// Peças de combate de cada arma: cano, empunhadura, carregador e munição. Cada classe de arma tem as suas peças (uma
// peça nunca serve em duas classes), para nenhuma combinação render muito mais numa arma do que em outra. Cada variante
// tem preço (sai do mesmo orçamento da garagem, e só conta a da arma equipada) e troca uma vantagem por um custo.
// `buildWeapon` devolve a arma com as peças aplicadas. O jogador e os bots usam a mesma função, e o `id` continua o
// da arma: aparência, som e animação não mudam (a cor, o padrão e o acessório da oficina seguem só visuais).
//
// Efeitos fixos (multiplicadores; 1 não muda nada):
//   damage     dano por tiro                    interval   tempo entre tiros (menor = atira mais rápido)
//   kick       força do recuo                   roundTime  tempo de recarga (por bala ou pelo pente inteiro)
//   reserve    balas de reserva                 bloom      abertura das automáticas
//   reach      até onde a escopeta mantém o dano (falloff)
//   magazineScale  tamanho do pente               shake      balanço do carro atingido (escopetas)
//   bandShort / bandMid / bandLong   dano nas faixas de distância (RANGE_BANDS)
// Somas: `rounds` (balas a mais no pente), `floor` (fração do dano que a escopeta mantém longe), `ignite` (segundos de
// fogo no carro atingido; o tiro que erra não queima o chão).
// `ammo`: tipo de munição; muda o dano contra escudo e blindagem (ver bulletHit).
// Os efeitos que dependem do momento (o que acontece ao abater, ao recarregar, ao acertar) vão em `type.powers` e quem
// os aplica é a arma do jogador (game/weapon.js); os bots só levam os efeitos fixos.
// `tags`: DEF marca peça de defesa (o núcleo Pacto de Sangue não deixa equipar).

// Faixas de distância (m): curta até `short`, longa a partir de `long`, média entre as duas. Os pilotos só se enxergam
// até uns 120 m, então a longa começa cedo para as peças dela valerem.
export const RANGE_BANDS = { short: 50, long: 80 };
export const bandOf = distance => (distance < RANGE_BANDS.short ? 'short' : distance > RANGE_BANDS.long ? 'long' : 'mid');
export const BAND_LABELS = { short: 'CURTA', mid: 'MEDIA', long: 'LONGA' };

// Classes de arma: cada uma tem peças próprias.
export const WEAPON_CLASSES = {
  shotgun: { label: 'ESCOPETAS', band: 'CURTA', ids: ['m1897', 'lupara', 'auto5'] },
  burst: { label: 'RAJADA', band: 'CURTA A MEDIA', ids: ['ppsh41', 'thompson', 'mg42'] },
  heavy: { label: 'PESADAS', band: 'MEDIA', ids: ['m1911', 'webley', 'luger'] },
  rifle: { label: 'FUZIS', band: 'MEDIA A LONGA', ids: ['stg44', 'garand', 'm1carbine'] },
  precision: { label: 'PRECISAO', band: 'LONGA', ids: ['kar98k', 'mosin', 'g43'] },
};
export const classOf = weaponId => Object.keys(WEAPON_CLASSES).find(id => WEAPON_CLASSES[id].ids.includes(weaponId)) ?? null;
const of = id => WEAPON_CLASSES[id].ids;

export const WEAPON_PART_KEYS = ['barrel', 'grip', 'magazine', 'ammo'];
export const DEFAULT_WEAPON_PARTS = { barrel: 'stock', grip: 'stock', magazine: 'stock', ammo: 'stock' };

const STOCK = { name: 'Original', price: 0, summary: 'SEM EFEITO', stats: {}, only: Object.keys(WEAPON_TYPES) };

// Valores dos efeitos que dependem do momento (lidos por game/weapon.js e pelo núcleo do carro).
export const POWER_VALUES = {
  heatStep: 0.01, heatMax: 0.1,                      // gatilho aquecido: intervalo cai 1% por tiro seguido, até 10%
  corrodeStep: 0.02, corrodeStacks: 5, corrodeTime: 3,   // corrosiva: +2% de dano por acerto no mesmo alvo, até 5
  focusRate: 0.1, focusMax: 0.25,                    // punho de foco: +10% por segundo no mesmo alvo, até 25%
  rushTime: 2,                                       // gatilho defensivo
  calmTime: 2,                                       // tiro calmo: segundos sem atirar para o próximo tiro sair mais forte
  burstShots: 3, burstInterval: 0.75, burstKick: 0.7,   // seletor no modo rajada
};

export const WEAPON_PARTS = {
  barrel: {
    label: 'Cano', short: 'CANO',
    variants: {
      stock: STOCK,
      sawed: { name: 'Serrado', price: 55, summary: 'DANO +25%, MAS O DANO SOME 30% MAIS PERTO', stats: { damage: 1.25, reach: 0.7 }, only: of('shotgun') },
      reduced: { name: 'Reduzido', price: 45, summary: 'ATIRA 15% MAIS RAPIDO, DANO -8%, RECUO +35%', stats: { interval: 0.85, damage: 0.92, kick: 1.35 }, only: of('shotgun') },
      conic: { name: 'Conico', price: 50, summary: 'O DANO CAI MAIS DEVAGAR: NA MEDIA MANTEM 20% DO DANO. DANO DE PERTO -15%', stats: { reach: 1.3, floor: 0.2, damage: 0.85 }, only: of('shotgun') },
      assault: { name: 'Assalto', price: 45, summary: 'DANO +12% NA CURTA, -10% NA MEDIA', stats: { bandShort: 1.12, bandMid: 0.9 }, only: of('burst') },
      stabilized: { name: 'Estabilizado', price: 40, summary: 'ABERTURA DA MIRA -30%, DANO -5%', stats: { bloom: 0.7, damage: 0.95 }, only: of('burst') },
      suppressor: { name: 'Supressao', price: 50, summary: 'DANO +15% NA MEDIA, -15% NA CURTA', stats: { bandMid: 1.15, bandShort: 0.85 }, only: ['mg42'] },
      handSawed: { name: 'Serrado de mao', price: 45, summary: 'DANO +12% NA CURTA, -10% NA MEDIA', stats: { bandShort: 1.12, bandMid: 0.9 }, only: of('heavy') },
      duel: { name: 'Duelo', price: 55, summary: 'DANO +18% NA MEDIA, -15% NA CURTA E NA LONGA', stats: { bandMid: 1.18, bandShort: 0.85, bandLong: 0.85 }, only: of('heavy') },
      hunt: { name: 'Caca', price: 50, summary: 'DANO +10% ACIMA DE 50 M, RECUO +10%', stats: { bandMid: 1.1, bandLong: 1.1, kick: 1.1 }, only: of('heavy') },
      longRifle: { name: 'Longo de fuzil', price: 50, summary: 'DANO +12% NA LONGA, -10% NA CURTA', stats: { bandLong: 1.12, bandShort: 0.9 }, only: of('rifle') },
      patrol: { name: 'Patrulha', price: 45, summary: 'DANO +10% NA MEDIA, RECUO -10%', stats: { bandMid: 1.1, kick: 0.9 }, only: of('rifle') },
      lightBarrel: { name: 'Leve', price: 40, summary: 'ATIRA 8% MAIS RAPIDO, DANO -6%', stats: { interval: 0.92, damage: 0.94 }, only: of('rifle') },
      long: { name: 'Longo', price: 60, summary: 'DANO +25% NA LONGA', stats: { bandLong: 1.25 }, only: of('precision') },
      muzzleBrake: { name: 'Freio de boca', price: 40, summary: 'RECUO -50%, DANO -8%', stats: { kick: 0.5, damage: 0.92 }, only: of('precision') },
      compact: { name: 'Compacto', price: 45, summary: 'ATIRA 15% MAIS RAPIDO, DANO -8%', stats: { interval: 0.85, damage: 0.92 }, only: of('precision') },
    },
  },
  grip: {
    label: 'Empunhadura', short: 'EMPUNH',
    variants: {
      stock: STOCK,
      shoulder: { name: 'Coronha de ombro', price: 35, summary: 'RECUO -35%, RECARGA +15%', stats: { kick: 0.65, roundTime: 1.15 }, only: of('shotgun') },
      pump: { name: 'Gatilho de bomba', price: 50, summary: 'DEPOIS DE UM ABATE O PROXIMO TIRO SAI SEM INTERVALO. INTERVALO +10%', stats: { interval: 1.1, killReady: 1 }, only: of('shotgun') },
      heatGlove: { name: 'Luva termica', price: 45, summary: 'O FOGO NO SEU CARRO DURA 50% MENOS', stats: { heatGlove: 0.5 }, only: of('shotgun'), tags: ['DEF'] },
      heated: { name: 'Gatilho aquecido', price: 50, summary: 'O INTERVALO CAI 1% POR TIRO SEGUIDO (ATE -10%). RECUO +20%', stats: { heat: 1, kick: 1.2 }, only: of('burst') },
      cushioned: { name: 'Punho amortecido', price: 35, summary: 'O BALANCO DOS TIROS RECEBIDOS MEXE 50% MENOS NA SUA MIRA. RECARGA +10%', stats: { steady: 0.5, roundTime: 1.1 }, only: of('burst'), tags: ['DEF'] },
      bloodTrigger: { name: 'Gatilho de sangue', price: 60, summary: 'ABATER RECARREGA A ARMA NA HORA. INTERVALO +10%', stats: { bloodReload: 1, interval: 1.1 }, only: of('heavy') },
      quickDraw: { name: 'Saque rapido', price: 40, summary: 'O PRIMEIRO TIRO DEPOIS DE RECARREGAR DEIXA O SEGUINTE PRONTO 65% MAIS CEDO', stats: { quickDraw: 0.35 }, only: of('heavy') },
      defensive: { name: 'Gatilho defensivo', price: 45, summary: 'AO LEVAR DANO, ATIRA 20% MAIS RAPIDO POR 2 S. RECUO +15%', stats: { rush: 0.2, kick: 1.15 }, only: of('heavy'), tags: ['DEF'] },
      focus: { name: 'Punho de foco', price: 60, summary: '+10% DE DANO POR SEGUNDO ACERTANDO O MESMO ALVO (ATE +25%). TROCOU DE ALVO, ZERA', stats: { focus: 1 }, only: of('rifle') },
      telescopic: { name: 'Coronha telescopica', price: 35, summary: 'RECUO -30%, ABERTURA DA MIRA +20%', stats: { kick: 0.7, bloom: 1.2 }, only: of('rifle') },
      calmShot: { name: 'Tiro calmo', price: 50, summary: 'DEPOIS DE 2 S SEM ATIRAR, O PROXIMO TIRO CAUSA +15%', stats: { calmShot: 0.15 }, only: of('precision') },
      reloadPlate: { name: 'Placa de recarga', price: 50, summary: 'ENQUANTO RECARREGA, -25% DE DANO RECEBIDO', stats: { reloadGuard: 0.75 }, only: of('precision'), tags: ['DEF'] },
      lightTrigger: { name: 'Gatilho leve', price: 45, summary: 'ATIRA 15% MAIS RAPIDO, DANO -10%', stats: { interval: 0.85, damage: 0.9 }, only: of('precision') },
    },
  },
  magazine: {
    label: 'Carregador', short: 'PENTE',
    variants: {
      stock: STOCK,
      tube: { name: 'Tubo estendido', price: 45, summary: '+3 CARTUCHOS, RECARGA +25%', stats: { rounds: 3, roundTime: 1.25 }, only: ['m1897', 'auto5'] },
      single: { name: 'Cartucho unico', price: 60, summary: '-3 CARTUCHOS (A LUPARA FICA COM 1), DANO +25% NA CURTA', stats: { rounds: -3, bandShort: 1.25 }, only: of('shotgun') },
      bandolier: { name: 'Bandoleira', price: 35, summary: 'RECARGA -25%, RESERVA -25%', stats: { roundTime: 0.75, reserve: 0.75 }, only: of('shotgun') },
      double: { name: 'Pente duplo', price: 45, summary: 'RECARGA -40%, PENTE -30%', stats: { roundTime: 0.6, magazineScale: 0.7 }, only: of('burst') },
      armoredBox: { name: 'Caixa blindada', price: 50, summary: 'PENTE +40%, RECARGA +50%, RECUO -15%', stats: { magazineScale: 1.4, roundTime: 1.5, kick: 0.85 }, only: ['ppsh41', 'thompson'] },
      finalDrum: { name: 'Tambor final', price: 55, summary: 'A ULTIMA BALA DO PENTE CAUSA O DOBRO DE DANO', stats: { finalRound: 2 }, only: of('heavy') },
      speedloader: { name: 'Speedloader', price: 40, summary: 'RECARGA -30%, RESERVA -15%', stats: { roundTime: 0.7, reserve: 0.85 }, only: of('heavy') },
      cartridge: { name: 'Cartucheira', price: 35, summary: 'RESERVA +30%, RECARGA +20%', stats: { reserve: 1.3, roundTime: 1.2 }, only: of('heavy') },
      selector: { name: 'Seletor', price: 45, summary: 'TECLA B ALTERNA ENTRE AUTOMATICO E RAJADA DE 3 (MAIS RAPIDA E COM 30% MENOS RECUO)', stats: { selector: 1 }, only: ['stg44', 'm1carbine'] },
      tape: { name: 'Fita', price: 40, summary: 'RECARGA -30%, RESERVA -15%', stats: { roundTime: 0.7, reserve: 0.85 }, only: of('rifle') },
      mixed: { name: 'Misto', price: 55, summary: 'CADA 5o TIRO IGNORA TODO O ESCUDO E A BLINDAGEM DO ALVO', stats: { mixed: 5 }, only: of('rifle') },
      firstShot: { name: 'Primeiro tiro', price: 45, summary: 'O PRIMEIRO TIRO DEPOIS DE RECARREGAR CAUSA +20%', stats: { firstShot: 0.2 }, only: of('precision') },
      doubleBelt: { name: 'Cartucheira dupla', price: 50, summary: '+2 BALAS NO PENTE, RECARGA +20%', stats: { rounds: 2, roundTime: 1.2 }, only: of('precision') },
      quickRound: { name: 'Cartucho rapido', price: 40, summary: 'RECARGA -30%, RESERVA -20%', stats: { roundTime: 0.7, reserve: 0.8 }, only: of('precision') },
    },
  },
  ammo: {
    label: 'Municao', short: 'MUNIC',
    variants: {
      stock: STOCK,
      buck: { name: 'Chumbo grosso', price: 40, summary: 'O ACERTO EMPURRA O CARRO ATINGIDO 80% MAIS FORTE', stats: { shake: 1.8 }, only: of('shotgun') },
      ember: { name: 'Brasa', price: 70, summary: 'O ALVO PEGA FOGO POR 3 S. DANO -10%', stats: { ignite: 3, damage: 0.9 }, only: of('shotgun') },
      leech: { name: 'Sanguessuga', price: 90, summary: 'CADA TIRO QUE ACERTA CURA 1 DE VIDA. DANO -15%', stats: { leech: 1, damage: 0.85 }, only: of('burst') },
      corrosive: { name: 'Corrosiva', price: 60, summary: 'CADA ACERTO NO MESMO ALVO SOMA +2% DE DANO NELE (ATE 5 VEZES, SOME EM 3 S SEM ACERTAR)', stats: { corrode: 1 }, only: of('burst') },
      incendiary: { name: 'Incendiaria', price: 50, summary: 'O ALVO PEGA FOGO POR 1,5 S. DANO -8%', stats: { ignite: 1.5, damage: 0.92 }, only: of('heavy') },
      heavyLoad: { name: 'Carga pesada', price: 55, summary: 'DANO +10%, RESERVA -25%', stats: { damage: 1.1, reserve: 0.75 }, only: of('heavy') },
      smoke: { name: 'Fumigena', price: 50, summary: 'O ACERTO SOLTA FUMACA: POR 1,5 S NINGUEM A MAIS DE 50 M TRAVA EM VOCE', stats: { veil: 1.5 }, only: of('rifle'), tags: ['DEF'] },
      through: { name: 'Atravessa', price: 60, summary: 'A BALA ATRAVESSA O ALVO E ACERTA QUEM ESTIVER ATRAS. DANO -12%', stats: { through: 1, damage: 0.88 }, only: of('precision') },
      tungsten: { name: 'Tungstenio', price: 55, summary: 'IGNORA 70% DO ESCUDO E DA BLINDAGEM. DANO -15%', stats: { ammo: 'tungsten', damage: 0.85 }, only: of('precision') },
    },
  },
};

// Efeitos que não são multiplicadores da arma: vão para `type.powers`.
const POWER_KEYS = new Set(['killReady', 'heatGlove', 'heat', 'steady', 'bloodReload', 'quickDraw', 'rush', 'focus', 'calmShot', 'reloadGuard', 'finalRound', 'selector', 'mixed', 'firstShot', 'leech', 'corrode', 'veil', 'through']);
const SUM_KEYS = new Set(['rounds', 'floor', 'ignite']);

export const fitsWeapon = (key, variantId, weaponId) => Boolean(WEAPON_PARTS[key].variants[variantId]?.only.includes(weaponId));
// Variantes que essa arma aceita, na ordem da tabela.
export const variantsFor = (key, weaponId) => Object.entries(WEAPON_PARTS[key].variants).filter(([, variant]) => variant.only.includes(weaponId));
export const partSummary = variant => variant.summary;
export const hasTag = (variant, tag) => Boolean(variant?.tags?.includes(tag));

// Peças de uma arma; o que não existe ou não serve nela volta ao original.
export function sanitizeWeaponParts(weaponId, saved) {
  return Object.fromEntries(WEAPON_PART_KEYS.map(key => [key, fitsWeapon(key, saved?.[key], weaponId) ? saved[key] : 'stock']));
}
export function savedWeaponParts(saved) {
  return Object.fromEntries(Object.keys(WEAPON_TYPES).map(id => [id, sanitizeWeaponParts(id, saved?.[id])]));
}

export const weaponPartsCost = (weaponId, parts) => WEAPON_PART_KEYS.reduce((sum, key) => {
  const id = parts?.[key];
  return sum + (fitsWeapon(key, id, weaponId) ? WEAPON_PARTS[key].variants[id].price : 0);
}, 0);

// Peças equipadas de uma arma com a tag `tag` (DEF: defesa).
export const weaponPartsWithTag = (weaponId, parts, tag) => WEAPON_PART_KEYS.filter(key => fitsWeapon(key, parts?.[key], weaponId) && hasTag(WEAPON_PARTS[key].variants[parts[key]], tag));

// A arma `weaponId` com as peças `parts` ({ barrel, grip, magazine, ammo }).
export function buildWeapon(weaponId, parts) {
  const base = WEAPON_TYPES[weaponId], chosen = sanitizeWeaponParts(weaponId, parts);
  const m = { damage: 1, interval: 1, kick: 1, roundTime: 1, reserve: 1, reach: 1, bloom: 1, shake: 1, magazineScale: 1, bandShort: 1, bandMid: 1, bandLong: 1, rounds: 0, floor: 0, ignite: 0, ammo: null };
  const powers = {};
  for (const key of WEAPON_PART_KEYS) {
    for (const [name, value] of Object.entries(WEAPON_PARTS[key].variants[chosen[key]].stats)) {
      if (name === 'ammo') m.ammo = value;
      else if (POWER_KEYS.has(name)) powers[name] = value;
      else if (SUM_KEYS.has(name)) m[name] += value;
      else m[name] *= value;
    }
  }
  const type = {
    ...base, parts: chosen, ammo: m.ammo, powers,
    bands: { short: m.bandShort, mid: m.bandMid, long: m.bandLong },
    damage: base.damage * m.damage,
    interval: base.interval * m.interval,
    roundTime: base.roundTime * m.roundTime,
    reserve: Math.max(1, Math.round(base.reserve * m.reserve)),
    magazine: Math.max(1, Math.round(base.magazine * m.magazineScale) + m.rounds),
    recoil: base.recoil * m.kick,                    // o tranco visual acompanha o recuo de verdade
    kick: { ...base.kick, up: base.kick.up * m.kick, side: base.kick.side * m.kick },
  };
  if (base.bloom) type.bloom = { ...base.bloom, perShot: base.bloom.perShot * m.bloom, max: base.bloom.max * m.bloom };
  if (base.spinUp) type.spinUp = { ...base.spinUp, startInterval: base.spinUp.startInterval * m.interval };
  if (base.falloff) {
    const { full, zero, step, loss } = base.falloff;
    type.falloff = { full: full * m.reach, zero: zero * m.reach, step: step * m.reach, loss, min: type.damage * m.floor };
    type.range = Math.max(base.range, Math.ceil(type.falloff.zero));
  }
  if (base.shake) type.shake = base.shake * m.shake;
  if (m.ignite) type.ignite = m.ignite;
  return type;
}

// Multiplicador das peças na faixa de distância do tiro.
export const bandFactor = (type, distance) => type.bands?.[bandOf(distance)] ?? 1;
// Dano de um tiro a `distance` metros, já com a queda da escopeta e as peças de faixa.
export const shotDamage = (type, distance) => damageAtDistance(type, distance) * bandFactor(type, distance);

// Dano de bala depois da proteção do alvo. `armor`: fator de dano de bala das peças do carro (1 sem blindagem).
// `shielded`: escudo ligado. Devolve o dano e a fração dele que passa direto pelo escudo (shield.absorbShield). Vale
// igual em todos os navegadores: o tipo de munição viaja junto com o acerto.
//   tungsten  ignora 70% da blindagem e do escudo (munição de tungstênio)
//   ap        ignora tudo (o 5o tiro do carregador misto)
//   power     não é bala (dano das peças do carro de outro jogador): placas e vidro não contam
const TUNGSTEN_SHARE = 0.7;
export function bulletHit(kind, amount, armor = 1, shielded = false) {
  if (kind === 'ap') return { amount, pierce: 1 };
  if (kind === 'tungsten') return { amount: amount * (1 - (1 - armor) * (1 - TUNGSTEN_SHARE)), pierce: shielded ? TUNGSTEN_SHARE : 0 };
  return { amount: amount * armor, pierce: 0 };
}
