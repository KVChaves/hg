// Peças que mudam o jeito de jogar: para-choque, pneus, vidro, suspensão, escapamento e núcleo. Cada variante tem preço
// (sai do mesmo orçamento da garagem) e efeitos próprios. Nenhuma mexe na aderência nem serve só contra um item
// específico: elas abrem estratégias (contato, sangue, fogo, drift, defesa) que se combinam entre si.
//
// Os efeitos ficam em `stats`. Multiplicadores (1 não muda nada):
//   crash        dano que o carro leva em batida            taken / dealt   todo dano recebido / causado
//   bulletShort / bulletMid / bulletLong   dano de bala vindo de cada faixa de distância (weaponParts.RANGE_BANDS)
//   nitroAccel / nitroDrain   aceleração e gasto do nitro     nitroArmor / nitroPower   dano recebido com o nitro aberto / causado depois de usá-lo
//   driftKeep    quanta velocidade o drift tira             tip   facilidade de tombar numa pancada
//   draftRange   alcance do vácuo atrás de outro carro      mass  peso nas batidas entre carros
//   steer        duração de tudo que mexe na direção do carro (rede, arpão, furo, óleo, cabo, dinamite)
//   shakeTaken   balanço que o tiro de escopeta causa no carro
// Somas (0 não muda nada): os poderes das peças; quem aplica cada um é game/partPowers.js (o carro do jogador) e
// game/collisions.js (as batidas). Os valores estão nos próprios nomes: `ramHeal: 0.4` cura 40% do dano da batida.
// `tags`: DEF (defesa) e RES (resistência) não podem ser equipadas com o núcleo Pacto de Sangue.
// A chave de cada peça é a mesma do slot do carro (carOptions.js): a suspensão é `height`.

import { bandOf } from './weaponParts.js';

export const PART_KEYS = ['bumper', 'tire', 'glass', 'height', 'exhaust', 'core'];
export const DEFAULT_PARTS = { bumper: 'stock', tire: 'street', glass: 'clear', height: 'stock', exhaust: 'stock', core: 'none' };
export const BLOOD_PACT = 'pact';                    // o núcleo que proíbe qualquer defesa

const NONE = { price: 0, summary: 'SEM EFEITO', stats: {} };

export const CAR_PARTS = {
  bumper: {
    label: 'Para-choque', short: 'PARACHOQUE',
    variants: {
      stock: { name: 'Original', ...NONE },
      shove: { name: 'Empurrador', price: 90, summary: 'A BATIDA DE FRENTE ARREMESSA O ALVO E ROUBA PARTE DA VELOCIDADE DELE', stats: { shove: 1 }, tags: ['CONTATO'] },
      thorns: { name: 'Espinhos reativos', price: 150, summary: 'METADE DO DANO DE BATIDA QUE VOCE LEVARIA VOLTA PARA QUEM BATEU', stats: { thorns: 0.5 }, tags: ['DEF', 'CONTATO'] },
      shockPlate: { name: 'Placa de choque', price: 100, summary: '-30% DE DANO DE BALA VINDA DA CURTA (ATE 50 M), +15% DA LONGA', stats: { bulletShort: 0.7, bulletLong: 1.15 }, tags: ['DEF'] },
      slipBlade: { name: 'Lamina de vacuo', price: 100, summary: 'DENTRO DO VACUO DE OUTRO CARRO, SEUS TIROS CAUSAM +15% DE DANO', stats: { slipPower: 0.15 }, tags: ['VACUO'] },
      huntMirror: { name: 'Espelho de cacada', price: 90, summary: '+20% DE DANO DE TIRO EM QUEM ESTA ATRAS DE VOCE A MENOS DE 40 M', stats: { mirrorPower: 0.2 }, tags: ['EMBOSCADA'] },
      salvage: { name: 'Sucata', price: 95, summary: 'CADA ABATE RECARREGA 40% DO PENTE DIRETO DA RESERVA', stats: { killAmmo: 0.4 } },
      hoodGuard: { name: 'Grade reforcada', price: 80, summary: '-8% DE DANO DE BALA', stats: { bulletShort: 0.92, bulletMid: 0.92, bulletLong: 0.92 }, tags: ['DEF'] },
    },
  },
  tire: {
    label: 'Pneus', short: 'PNEU',
    variants: {
      street: { name: 'Rua', ...NONE },
      blaze: { name: 'Pneus de fogo', price: 100, summary: 'DERRAPANDO, DEIXA UM RASTRO DE FOGO NO CHAO', stats: { driftFire: 1 }, tags: ['DRIFT', 'FOGO'] },
      kinetic: { name: 'Pneus cineticos', price: 90, summary: 'DERRAPANDO, RECARREGA 12% DO NITRO POR SEGUNDO. O DRIFT TIRA 15% MAIS VELOCIDADE', stats: { driftNitro: 0.12, driftKeep: 1.15 }, tags: ['DRIFT'] },
      chaser: { name: 'Pneus de cacada', price: 80, summary: 'O VACUO ALCANCA 30% MAIS LONGE E O NITRO ACELERA 8% MAIS. +10% DE DANO DE BALA NA CURTA (ATE 50 M)', stats: { draftRange: 1.3, nitroAccel: 1.08, bulletShort: 1.1 } },
      dash: { name: 'Pneus de arrancada', price: 90, summary: 'AO SAIR DE UM DRIFT, VELOCIDADE DE NITRO (SEM GASTAR) PELO MESMO TEMPO DO DRIFT, ATE 1,2 S', stats: { driftBoost: 1.2 }, tags: ['DRIFT'] },
    },
  },
  glass: {
    label: 'Vidros', short: 'VIDRO',
    variants: {
      clear: { name: 'Comum', ...NONE },
      hunter: { name: 'Visor de cacador', price: 60, summary: 'COM A VISAO PREJUDICADA (TINTA, FUMACA, NEBLINA, CHUVA, ESCURIDAO) OS RIVAIS GANHAM UMA MARCA VERMELHA', stats: { hunterSight: 1 } },
      chase: { name: 'Mira de caca', price: 100, summary: '+15% DE DANO EM QUEM ESTA NA SUA FRENTE NA CORRIDA, -10% EM QUEM ESTA ATRAS', stats: { aheadPower: 0.15 } },
      laminated: { name: 'Vidro laminado', price: 110, summary: '-12% DE DANO DE BALA EM QUALQUER DISTANCIA. -5% DE DANO CAUSADO', stats: { bulletShort: 0.88, bulletMid: 0.88, bulletLong: 0.88, dealt: 0.95 }, tags: ['DEF'] },
      impactGlass: { name: 'Vidro de impacto', price: 90, summary: 'A PRIMEIRA BALA QUE ACERTA A CADA 8 S CAUSA METADE DO DANO', stats: { impactGlass: 0.5 }, tags: ['DEF'] },
      podium: { name: 'Mira de podio', price: 80, summary: '+20% DE DANO NO PRIMEIRO COLOCADO (SEM EFEITO SE FOR VOCE)', stats: { leaderPower: 0.2 } },
      scope: { name: 'Vidro de mira', price: 90, summary: '+18% DE DANO DE TIRO EM QUEM ESTA A MAIS DE 105 M, -10% EM QUEM ESTA A MENOS DE 50 M', stats: { farPower: 0.18, nearPower: -0.1 }, tags: ['LONGA'] },
      closeGlass: { name: 'Vidro de duelo', price: 90, summary: '+18% DE DANO DE TIRO EM QUEM ESTA A MENOS DE 50 M, -10% EM QUEM ESTA A MAIS DE 80 M', stats: { nearPower: 0.18, farPower: -0.1 }, tags: ['CURTA'] },
      markGlass: { name: 'Alvo marcado', price: 90, summary: 'CARRO QUE CAI NUMA ARMADILHA SUA FICA MARCADO POR 6 S: SEUS TIROS NELE CAUSAM +25%', stats: { trapMark: 0.25 }, tags: ['ARMADILHA'] },
    },
  },
  height: {
    label: 'Suspensao', short: 'SUSPENSAO',
    variants: {
      stock: { name: 'Original', ...NONE },
      damper: { name: 'Amortecedor de impacto', price: 70, summary: 'AS BATIDAS QUE VOCE DA TIRAM 50% MENOS VELOCIDADE DE VOCE', stats: { ramKeep: 0.5 }, tags: ['CONTATO'] },
      light: { name: 'Chassi leve', price: 80, summary: 'O NITRO ACELERA +20%, MAS O CARRO E MAIS EMPURRADO E TOMBA MAIS FACIL', stats: { nitroAccel: 1.2, mass: 0.7, tip: 1.3 } },
      underplate: { name: 'Blindagem inferior', price: 120, summary: '-15% DE DANO DE BALA EM QUALQUER DISTANCIA. O NITRO ACELERA 10% MENOS', stats: { bulletShort: 0.85, bulletMid: 0.85, bulletLong: 0.85, nitroAccel: 0.9 }, tags: ['DEF'] },
      longTravel: { name: 'Curso longo', price: 90, summary: '-12% DE DANO DE BALA VINDA DA MEDIA E DA LONGA (ACIMA DE 50 M). O NITRO ACELERA 8% MENOS', stats: { bulletMid: 0.88, bulletLong: 0.88, nitroAccel: 0.92 }, tags: ['DEF'] },
      gyro: { name: 'Giroscopio', price: 90, summary: 'DERRAPANDO, SEUS TIROS CAUSAM +15% DE DANO', stats: { driftPower: 0.15 }, tags: ['DRIFT'] },
      ambush: { name: 'Freio de emboscada', price: 85, summary: 'QUEM TE ULTRAPASSA A MENOS DE 40 M FICA MARCADO POR 4 S: SEUS TIROS NELE CAUSAM +25%. O NITRO ACELERA 8% MENOS', stats: { ambushPower: 0.25, nitroAccel: 0.92 }, tags: ['EMBOSCADA'] },
    },
  },
  exhaust: {
    label: 'Escapamento', short: 'ESCAPE',
    variants: {
      stock: { name: 'Original', ...NONE },
      afterburn: { name: 'Pos-combustao', price: 110, summary: 'O NITRO DEIXA DUAS MARCAS DE FOGO NA LINHA DAS RODAS: QUEM PASSAR POR CIMA QUEIMA (VOCE NAO)', stats: { nitroFire: 1 }, tags: ['FOGO'] },
      backfire: { name: 'Backfire', price: 90, summary: 'SOLTAR O NITRO DA UM ESTOURO: 15 DE DANO E UM EMPURRAO EM QUEM ESTA ATE 15 M ATRAS', stats: { backfire: 15 }, tags: ['CONTATO'] },
      reaction: { name: 'Descarga de reacao', price: 90, summary: 'CADA PONTO DE VIDA PERDIDO DEVOLVE 0.25% DO NITRO. O TANQUE E 10% MENOR', stats: { nitroRefund: 0.0025, nitroTank: 0.9 }, tags: ['DEF'] },
      emergency: { name: 'Saida de emergencia', price: 70, summary: 'ABAIXO DE 20% DE VIDA GANHA MEIO TANQUE DE NITRO (UMA VEZ POR VIDA)', stats: { emergencyNitro: 0.5 }, tags: ['DEF'] },
      armored: { name: 'Nitro blindado', price: 110, summary: 'COM O NITRO ABERTO, -25% DE DANO RECEBIDO. O NITRO GASTA 15% MAIS', stats: { nitroArmor: 0.75, nitroDrain: 1.15 }, tags: ['DEF'] },
      purge: { name: 'Descarga de pente', price: 100, summary: 'AO FECHAR O NITRO (APOS 0,3 S ABERTO) RECARREGA 30% DO PENTE DIRETO DA RESERVA', stats: { nitroAmmo: 0.3 } },
      overdrive: { name: 'Sobrealimentacao', price: 100, summary: 'O NITRO GASTA 20% MENOS, MAS ACELERA 8% MENOS', stats: { nitroDrain: 0.8, nitroAccel: 0.92 } },
      pounce: { name: 'Bote', price: 100, summary: 'NOS PRIMEIROS 1,5 S DE NITRO A ACELERACAO SOBE 40%. O NITRO GASTA 25% MAIS', stats: { nitroBurst: 0.4, nitroDrain: 1.25 } },
    },
  },
  // Núcleo: uma regra que muda o carro inteiro. Fica numa caixa presa na traseira.
  core: {
    label: 'Nucleo', short: 'NUCLEO',
    variants: {
      none: { name: 'Nenhum', ...NONE },
      lastBreath: { name: 'Ultimo suspiro', price: 160, summary: 'AO CAIR ABAIXO DE 15% DE VIDA FICA 3 S IMUNE (UMA VEZ POR VIDA). O DANO QUE VOCE CAUSA A SI MESMO CONTINUA', stats: { lastBreath: 0.15 }, tags: ['DEF'] },
      pact: { name: 'Pacto de sangue', price: 120, summary: 'TODA CURA VALE O DOBRO, MAS NENHUMA DEFESA FUNCIONA: SEM ESCUDO E SEM PECAS OU ITENS DE DEFESA', stats: { pact: 1 }, tags: ['SANGUE'] },
      predator: { name: 'Predador', price: 150, summary: 'CADA ABATE DA +10% DE DANO E +10% DE ACELERACAO DO NITRO POR 6 S (ATE 3 VEZES)', stats: { predator: 0.1 } },
      bastion: { name: 'Bastiao', price: 140, summary: '-20% DE TODO DANO RECEBIDO, -20% DE TODO DANO CAUSADO', stats: { taken: 0.8, dealt: 0.8 }, tags: ['DEF'] },
      thirst: { name: 'Sede de sangue', price: 150, summary: 'CADA ABATE RECUPERA 20% DA VIDA', stats: { killHeal: 0.2 }, tags: ['SANGUE'] },
      grudge: { name: 'Rancor', price: 80, summary: '+10% DE DANO EM QUEM JA DESTRUIU VOCE NESTA PARTIDA', stats: { grudge: 0.1 } },
      martyr: { name: 'Martir', price: 120, summary: 'AO SER DESTRUIDO EXPLODE (80 DE DANO ATE 14 M) E DEIXA FOGO NO CHAO POR 30 S', stats: { martyr: 80 }, tags: ['FOGO'] },
      carapace: { name: 'Carapaca', price: 150, summary: 'O PRIMEIRO DANO RECEBIDO A CADA 10 S E REDUZIDO EM 80%', stats: { carapace: 0.8 }, tags: ['DEF'] },
      trapper: { name: 'Emboscador', price: 110, summary: 'CARRO QUE CAI NUMA ARMADILHA SUA DA 12% DE NITRO E CURA 6 DE VIDA (NO MAXIMO A CADA 4 S)', stats: { trapNitro: 0.12, trapHeal: 6 }, tags: ['SANGUE'] },
      closer: { name: 'Carrasco', price: 120, summary: '+15% DE DANO DE TIRO EM QUEM ESTA COM MENOS DE 25% DE VIDA. -8% DE TODO DANO CAUSADO', stats: { executePower: 0.15, dealt: 0.92 } },
      trapsmith: { name: 'Armadilheiro', price: 110, summary: 'CADA ARMADILHA QUE VOCE SOLTA RECARREGA 1 TIRO DIRETO DA RESERVA', stats: { trapAmmo: 1 }, tags: ['ARMADILHA'] },
      closeQuarters: { name: 'Corpo a corpo', price: 130, summary: 'COM UM RIVAL A MENOS DE 30 M: -15% DE DANO DE BALA E +12% DE DANO DE TIRO. SEM NINGUEM PERTO: -10% DE DANO DE TIRO', stats: { closeGuard: 0.15, closePower: 0.12, closeLonely: 0.1 }, tags: ['DEF'] },
    },
  },
};

const MULTIPLIERS = {
  crash: 1, taken: 1, dealt: 1, bulletShort: 1, bulletMid: 1, bulletLong: 1, nitroAccel: 1, nitroDrain: 1, nitroArmor: 1, nitroPower: 1,
  driftKeep: 1, tip: 1, draftRange: 1, mass: 1, steer: 1, shakeTaken: 1, nitroTank: 1,
};
const POWERS = [
  'ramHeal', 'saw', 'shove', 'thorns', 'staticCharge', 'crashNitro', 'ramMark', 'nitroSteal', 'studs', 'driftRam', 'tireArmor', 'driftBoost', 'driftFire',
  'hunterSight', 'deathPower', 'aheadPower', 'behindPower', 'leaderPower', 'ramKeep', 'draftCharge', 'burnNitro', 'nitroFire', 'backfire', 'ramNitro',
  'emergencyNitro', 'nitroHeal', 'lastBreath', 'pact', 'predator', 'killHeal', 'grudge', 'parasite', 'martyr', 'carapace', 'regen',
  'activeGuard', 'impactGlass', 'nitroRefund',
  'slipPower', 'killAmmo', 'driftNitro', 'nitroBurst', 'trapMark', 'trapAmmo', 'mirrorPower', 'ambushPower', 'closePower', 'closeGuard', 'closeLonely', 'farPower', 'nearPower', 'driftPower', 'nitroAmmo', 'trapNitro', 'trapHeal', 'executePower',
];
const NEUTRAL = { ...MULTIPLIERS, ...Object.fromEntries(POWERS.map(name => [name, 0])) };

export const partPrice = (key, id) => CAR_PARTS[key].variants[id]?.price ?? 0;
export const partsCost = parts => PART_KEYS.reduce((sum, key) => sum + partPrice(key, parts?.[key] ?? DEFAULT_PARTS[key]), 0);
export const isPartId = (key, id) => Boolean(CAR_PARTS[key].variants[id]);
export const partHasTag = (key, id, tag) => Boolean(CAR_PARTS[key].variants[id]?.tags?.includes(tag));

// Efeitos somados das peças escolhidas; o que não aparece fica neutro.
export function partStats(parts = DEFAULT_PARTS) {
  const stats = { ...NEUTRAL };
  for (const key of PART_KEYS) {
    const variant = CAR_PARTS[key].variants[parts?.[key]] ?? CAR_PARTS[key].variants[DEFAULT_PARTS[key]];
    for (const [name, value] of Object.entries(variant.stats)) stats[name] = name in MULTIPLIERS ? stats[name] * value : stats[name] + value;
  }
  return stats;
}

// Peças que o Pacto de Sangue proíbe: as de defesa e as de resistência.
export const isDefensePart = (key, id) => partHasTag(key, id, 'DEF') || partHasTag(key, id, 'RES');

// O que os outros navegadores precisam saber das peças de um carro, pelo id que chega com a aparência (k: 'spec').
export const massOf = heightId => CAR_PARTS.height.variants[heightId]?.stats.mass ?? 1;
export const armoredTires = tireId => Boolean(CAR_PARTS.tire.variants[tireId]?.stats.tireArmor);

// Fator de dano de bala das placas para um tiro vindo de `distance` metros.
const BULLET_BY_BAND = { short: 'bulletShort', mid: 'bulletMid', long: 'bulletLong' };
export const bulletArmorAt = (stats, distance) => stats[BULLET_BY_BAND[bandOf(distance)]];

export const NEUTRAL_STATS = NEUTRAL;
