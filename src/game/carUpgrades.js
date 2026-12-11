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
      leech: { name: 'Sanguessuga', price: 140, summary: 'A BATIDA CURA 40% DO DANO QUE ELA CAUSA. VOCE LEVA +15% DE DANO DE BATIDA', stats: { ramHeal: 0.4, crash: 1.15 }, tags: ['SANGUE', 'CONTATO'] },
      saw: { name: 'Serra lateral', price: 120, summary: 'ENCOSTAR DE LADO EM OUTRO CARRO CAUSA 30 DE DANO POR SEGUNDO NELE, MAS FREIA VOCE', stats: { saw: 30 }, tags: ['CONTATO'] },
      shove: { name: 'Empurrador', price: 90, summary: 'A BATIDA DE FRENTE ARREMESSA O ALVO E ROUBA PARTE DA VELOCIDADE DELE', stats: { shove: 1 }, tags: ['CONTATO'] },
      thorns: { name: 'Espinhos reativos', price: 150, summary: 'METADE DO DANO DE BATIDA QUE VOCE LEVARIA VOLTA PARA QUEM BATEU', stats: { thorns: 0.5 }, tags: ['DEF', 'CONTATO'] },
      static: { name: 'Carga estatica', price: 110, summary: 'EM RETA ACIMA DE 90 KM/H ACUMULA CARGA (ATE 40 DE DANO) QUE SAI NA PROXIMA BATIDA', stats: { staticCharge: 40 }, tags: ['CONTATO'] },
      shockPlate: { name: 'Placa de choque', price: 100, summary: '-30% DE DANO DE BALA VINDA DA CURTA (ATE 50 M), +15% DA LONGA', stats: { bulletShort: 0.7, bulletLong: 1.15 }, tags: ['DEF'] },
      flankPlate: { name: 'Placa de flanco', price: 100, summary: '-30% DE DANO DE BALA VINDA DA MEDIA (50 A 105 M), +15% DA CURTA', stats: { bulletMid: 0.7, bulletShort: 1.15 }, tags: ['DEF'] },
      ballisticPlate: { name: 'Placa balistica', price: 100, summary: '-30% DE DANO DE BALA VINDA DA LONGA (ACIMA DE 105 M), +15% DA MEDIA', stats: { bulletLong: 0.7, bulletMid: 1.15 }, tags: ['DEF'] },
      hoodGuard: { name: 'Grade reforcada', price: 80, summary: 'TIRO NO CAPO NAO CAUSA DANO EXTRA. -8% DE DANO DE BALA', stats: { hoodArmor: 1, bulletShort: 0.92, bulletMid: 0.92, bulletLong: 0.92 }, tags: ['DEF'] },
      reactive: { name: 'Carga reativa', price: 90, summary: '30% DO DANO DE BATIDA QUE VOCE LEVA VIRA NITRO', stats: { crashNitro: 0.3 }, tags: ['DEF', 'CONTATO'] },
      marker: { name: 'Marcador de colisao', price: 80, summary: 'A BATIDA MARCA O ALVO POR 5 S: SEUS TIROS NELE CAUSAM +15%', stats: { ramMark: 5 }, tags: ['CONTATO'] },
      thief: { name: 'Ladrao de nitro', price: 100, summary: 'A BATIDA TIRA 20% DO TANQUE DE NITRO DO ALVO E DA PARA VOCE', stats: { nitroSteal: 0.2 }, tags: ['CONTATO'] },
    },
  },
  tire: {
    label: 'Pneus', short: 'PNEU',
    variants: {
      street: { name: 'Rua', ...NONE },
      studded: { name: 'Cravejados', price: 110, summary: 'DERRAPANDO, CAUSA 15 DE DANO POR SEGUNDO EM QUEM ESTIVER A MENOS DE 15 M', stats: { studs: 15 }, tags: ['DRIFT', 'CONTATO'] },
      charged: { name: 'Drift carregado', price: 80, summary: 'DEPOIS DE 2 S DE DRIFT, A PROXIMA BATIDA CAUSA +40%', stats: { driftRam: 0.4 }, tags: ['DRIFT', 'CONTATO'] },
      steel: { name: 'Pneus de aco', price: 70, summary: 'TIRO NO PNEU NAO CAUSA O DOBRO DE DANO. O NITRO ACELERA 10% MENOS', stats: { tireArmor: 1, nitroAccel: 0.9 }, tags: ['DEF'] },
      launch: { name: 'Impulso de drift', price: 90, summary: 'AO SAIR DE UM DRIFT GANHA UM IMPULSO DE VELOCIDADE (DURA O MESMO TEMPO DO DRIFT, ATE 1,5 S)', stats: { driftBoost: 1.5 }, tags: ['DRIFT'] },
      blaze: { name: 'Pneus de fogo', price: 100, summary: 'DERRAPANDO, DEIXA UM RASTRO DE FOGO NO CHAO', stats: { driftFire: 1 }, tags: ['DRIFT', 'FOGO'] },
    },
  },
  glass: {
    label: 'Vidros', short: 'VIDRO',
    variants: {
      clear: { name: 'Comum', ...NONE },
      hunter: { name: 'Visor de cacador', price: 60, summary: 'COM A VISAO PREJUDICADA (TINTA, FUMACA, NEBLINA, CHUVA, ESCURIDAO) OS RIVAIS GANHAM UMA MARCA VERMELHA', stats: { hunterSight: 1 } },
      butcher: { name: 'Vidro carniceiro', price: 90, summary: '+5% DE DANO (TIRO E BATIDA) POR VEZ QUE VOCE FOI DESTRUIDO NA CORRIDA, ATE +20%', stats: { deathPower: 0.05 } },
      chase: { name: 'Mira de caca', price: 100, summary: '+15% DE DANO EM QUEM ESTA NA SUA FRENTE NA CORRIDA, -10% EM QUEM ESTA ATRAS', stats: { aheadPower: 0.15 } },
      rearGuard: { name: 'Retrovisor de combate', price: 100, summary: '+15% DE DANO EM QUEM ESTA ATRAS DE VOCE NA CORRIDA, -10% EM QUEM ESTA NA FRENTE', stats: { behindPower: 0.15 } },
      laminated: { name: 'Vidro laminado', price: 110, summary: '-12% DE DANO DE BALA EM QUALQUER DISTANCIA. -5% DE DANO CAUSADO', stats: { bulletShort: 0.88, bulletMid: 0.88, bulletLong: 0.88, dealt: 0.95 }, tags: ['DEF'] },
      impactGlass: { name: 'Vidro de impacto', price: 90, summary: 'A PRIMEIRA BALA QUE ACERTA A CADA 8 S CAUSA METADE DO DANO', stats: { impactGlass: 0.5 }, tags: ['DEF'] },
      podium: { name: 'Mira de podio', price: 80, summary: '+20% DE DANO NO PRIMEIRO COLOCADO (SEM EFEITO SE FOR VOCE)', stats: { leaderPower: 0.2 } },
    },
  },
  height: {
    label: 'Suspensao', short: 'SUSPENSAO',
    variants: {
      stock: { name: 'Original', ...NONE },
      pendulum: { name: 'Pendulo', price: 60, summary: 'O DRIFT TIRA 40% MENOS VELOCIDADE, MAS O CARRO TOMBA MAIS FACIL', stats: { driftKeep: 0.6, tip: 1.3 }, tags: ['DRIFT'] },
      counterweight: { name: 'Contrapeso', price: 70, summary: 'IMUNE AO BALANCO DOS TIROS DE ESCOPETA E BEM MAIS DIFICIL DE TOMBAR. O NITRO ACELERA 15% MENOS', stats: { shakeTaken: 0, tip: 0.6, nitroAccel: 0.85 }, tags: ['DEF'] },
      hydraulic: { name: 'Direcao hidraulica', price: 90, summary: 'TUDO QUE MEXE NA DIRECAO DO CARRO (REDE, ARPAO, FURO, OLEO, CABO, DINAMITE) TEM 40% MENOS EFEITO', stats: { steer: 0.6 }, tags: ['RES'] },
      damper: { name: 'Amortecedor de impacto', price: 70, summary: 'AS BATIDAS QUE VOCE DA TIRAM 50% MENOS VELOCIDADE DE VOCE', stats: { ramKeep: 0.5 }, tags: ['CONTATO'] },
      heavy: { name: 'Chassi pesado', price: 90, summary: 'AS BATIDAS EMPURRAM O OUTRO CARRO MAIS E VOCE MENOS. O NITRO ACELERA 15% MENOS', stats: { mass: 1.6, nitroAccel: 0.85 }, tags: ['CONTATO'] },
      light: { name: 'Chassi leve', price: 80, summary: 'O NITRO ACELERA +20%, MAS O CARRO E MAIS EMPURRADO E TOMBA MAIS FACIL', stats: { nitroAccel: 1.2, mass: 0.7, tip: 1.3 } },
      active: { name: 'Suspensao ativa', price: 80, summary: 'DEPOIS DE LEVAR DANO, 3 S COM -10% DE DANO RECEBIDO (RECARREGA EM 10 S)', stats: { activeGuard: 0.1 }, tags: ['DEF'] },
      underplate: { name: 'Blindagem inferior', price: 120, summary: '-15% DE DANO DE BALA EM QUALQUER DISTANCIA. O NITRO ACELERA 10% MENOS', stats: { bulletShort: 0.85, bulletMid: 0.85, bulletLong: 0.85, nitroAccel: 0.9 }, tags: ['DEF'] },
      wake: { name: 'Esteira', price: 100, summary: 'O VACUO ALCANCA 40% MAIS LONGE E RECARREGA ATE 6% DO NITRO POR SEGUNDO', stats: { draftRange: 1.4, draftCharge: 0.06 } },
    },
  },
  exhaust: {
    label: 'Escapamento', short: 'ESCAPE',
    variants: {
      stock: { name: 'Original', ...NONE },
      living: { name: 'Combustao viva', price: 120, summary: 'COM O TANQUE VAZIO O NITRO CONTINUA, QUEIMANDO 20 DE VIDA POR SEGUNDO. PODE DESTRUIR O CARRO', stats: { burnNitro: 20 }, tags: ['SANGUE'] },
      afterburn: { name: 'Pos-combustao', price: 110, summary: 'O NITRO DEIXA DUAS MARCAS DE FOGO NA LINHA DAS RODAS: QUEM PASSAR POR CIMA QUEIMA (VOCE NAO)', stats: { nitroFire: 1 }, tags: ['FOGO'] },
      backfire: { name: 'Backfire', price: 90, summary: 'SOLTAR O NITRO DA UM ESTOURO: 15 DE DANO E UM EMPURRAO EM QUEM ESTA ATE 15 M ATRAS', stats: { backfire: 15 }, tags: ['CONTATO'] },
      injection: { name: 'Injecao por batida', price: 80, summary: 'CADA BATIDA QUE VOCE DA DEVOLVE 15% DO TANQUE DE NITRO (NO MAXIMO 1 VEZ POR SEGUNDO)', stats: { ramNitro: 0.15 }, tags: ['CONTATO'] },
      reaction: { name: 'Descarga de reacao', price: 90, summary: 'CADA PONTO DE VIDA PERDIDO DEVOLVE 0.25% DO NITRO. O TANQUE E 10% MENOR', stats: { nitroRefund: 0.0025, nitroTank: 0.9 }, tags: ['DEF'] },
      emergency: { name: 'Saida de emergencia', price: 70, summary: 'ABAIXO DE 20% DE VIDA GANHA MEIO TANQUE DE NITRO (UMA VEZ POR VIDA)', stats: { emergencyNitro: 0.5 }, tags: ['DEF'] },
      converter: { name: 'Conversor', price: 150, summary: 'COM O NITRO ABERTO CURA 10 DE VIDA POR SEGUNDO. COM A VIDA CHEIA O NITRO FUNCIONA NORMAL', stats: { nitroHeal: 10 }, tags: ['SANGUE'] },
      armored: { name: 'Nitro blindado', price: 110, summary: 'COM O NITRO ABERTO, -25% DE DANO RECEBIDO. O NITRO GASTA 15% MAIS', stats: { nitroArmor: 0.75, nitroDrain: 1.15 }, tags: ['DEF'] },
      combat: { name: 'Nitro de combate', price: 110, summary: 'APOS 1 S DE NITRO, +15% DE DANO CAUSADO (TIRO E BATIDA) ATE 3 S DEPOIS DE FECHAR. O NITRO ACELERA 15% MENOS', stats: { nitroPower: 1.15, nitroAccel: 0.85 } },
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
      parasite: { name: 'Parasita', price: 130, summary: 'DENTRO DO VACUO DE OUTRO CARRO RECUPERA ATE 6 DE VIDA POR SEGUNDO', stats: { parasite: 6 }, tags: ['SANGUE'] },
      martyr: { name: 'Martir', price: 120, summary: 'AO SER DESTRUIDO EXPLODE (80 DE DANO ATE 14 M) E DEIXA FOGO NO CHAO POR 30 S', stats: { martyr: 80 }, tags: ['FOGO'] },
      carapace: { name: 'Carapaca', price: 150, summary: 'O PRIMEIRO DANO RECEBIDO A CADA 10 S E REDUZIDO EM 80%', stats: { carapace: 0.8 }, tags: ['DEF'] },
      regen: { name: 'Regeneracao', price: 140, summary: 'DEPOIS DE 15 S SEM LEVAR DANO RECUPERA 2 DE VIDA POR SEGUNDO. -10% DE DANO CAUSADO', stats: { regen: 2, dealt: 0.9 }, tags: ['DEF'] },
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
  'activeGuard', 'impactGlass', 'hoodArmor', 'nitroRefund',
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
export const armoredHood = bumperId => Boolean(CAR_PARTS.bumper.variants[bumperId]?.stats.hoodArmor);

// Fator de dano de bala das placas para um tiro vindo de `distance` metros.
const BULLET_BY_BAND = { short: 'bulletShort', mid: 'bulletMid', long: 'bulletLong' };
export const bulletArmorAt = (stats, distance) => stats[BULLET_BY_BAND[bandOf(distance)]];

export const NEUTRAL_STATS = NEUTRAL;
