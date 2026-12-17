// `shake` (escopetas): o carro atingido balança, com giro, empurrão lateral e inclinação; quanto mais perto, mais forte.
// `recoil`: só o tranco visual da arma na mão. `kick`: o recuo de verdade, que levanta a mira (game/weapon.js):
//   up      radianos que cada tiro sobe a mira (com uma variação pequena)
//   side    radianos que cada tiro pode jogar a mira para um lado ou para o outro
//   recover por segundo, quão rápido volta a parte do salto que volta sozinha (o resto o piloto corrige com o mouse)
// `bloom`: abertura das automáticas, em frações da tela (as balas se espalham em volta da mira).
// O recuo segue a arma de verdade: a força do disparo faz o salto, e peso e coronha seguram. Do maior para o menor:
//   escopetas            chumbo grosso: a Lupara serrada é o maior coice do jogo, a Auto-5 o menor das três
//   Webley e M1911       cartucho .45 numa arma de mão, sem apoio
//   Kar98k e Mosin       disparo enorme numa arma comprida: sobe reto, quase sem sair para o lado
//   Garand e G43         cartucho de fuzil inteiro, um tiro por clique
//   StG 44               fuzil automático: sobe e espalha a rajada
//   Thompson, M1 Carbine e PPSh   munição leve em armas pesadas: pouco por tiro, soma na rajada
//   MG42                 o peso quase não deixa subir, mas a rajada longa faz tremer para os lados
// Armas da Segunda Guerra. A arma começa descarregada, então `reserve` é toda a munição da corrida: dano × reserva fica
// perto de 850 para todas. O preço (`price`, em reais) depende de quão fácil é aproveitar esse dano numa corrida; os
// fuzis custam mais de propósito, porque servem para tudo.
// `art`: desenho (ui/guns/), sons e peças desenhadas de outro nome, quando a arma não usa os do próprio id.
// `style`: o jeito de mover (ui/guns/gunAnimator.js). `family`: o último recurso.
// `range`: alcance em metros. `falloff` (escopetas): dano cheio até `full`; depois, a cada `step` metros, perde `loss` do
// dano cheio, em degraus, até zerar em `zero`.
// `scope`: o botão direito fecha o campo de visão até `fov` graus (ui/scope.js).
// `ping`: o clipe vazio salta com um estalo no último tiro (Garand).

const SHOTGUN_FALLOFF = { full: 50, zero: 80, step: 10, loss: 0.25 };

export const WEAPON_TYPES = {
  // Escopetas
  m1897: {
    id: 'm1897', family: 'shotgun', style: 'pump', label: 'WINCHESTER M1897', price: 220, summary: 'ESCOPETA DE TRINCHEIRA, DE BOMBA',
    damage: 100, falloff: SHOTGUN_FALLOFF, shake: 1.2, interval: 0.95, range: 90,
    magazine: 5, reserve: 8, roundTime: 0.5, recoil: 1.9, kick: { up: 0.072, side: 0.017, recover: 3.5 },
  },
  lupara: {
    id: 'lupara', family: 'shotgun', style: 'shotgun', label: 'LUPARA', price: 200, summary: 'DOIS CANOS SERRADOS, DOIS TIROS BRUTOS',
    damage: 150, falloff: SHOTGUN_FALLOFF, shake: 1.7, interval: 0.35, range: 80,
    magazine: 2, reserve: 5, roundTime: 2.6, reloadsWholeMagazine: true, recoil: 2.4, kick: { up: 0.085, side: 0.022, recover: 3.2 },
  },
  auto5: {
    id: 'auto5', family: 'shotgun', style: 'autoshotgun', label: 'BROWNING AUTO-5', price: 250, summary: 'ESCOPETA SEMIAUTOMATICA DE RITMO',
    damage: 70, falloff: SHOTGUN_FALLOFF, shake: 0.9, interval: 0.5, range: 85,
    magazine: 5, reserve: 11, roundTime: 0.35, recoil: 1.5, kick: { up: 0.055, side: 0.015, recover: 3.8 },
  },
  // Rajada. `botBurst`: quantos tiros os bots dão por rajada.
  ppsh41: {
    id: 'ppsh41', family: 'smg', style: 'smg', label: 'PPSH-41', price: 230, summary: 'TAMBOR DE 71 BALAS, CURTA E FURIOSA',
    damage: 9, interval: 0.055, range: 100, magazine: 71, reserve: 95, roundTime: 2.8, recoil: 0.32, kick: { up: 0.006, side: 0.008, recover: 5 },
    automatic: true, reloadsWholeMagazine: true, botBurst: [8, 16], bloom: { perShot: 0.002, max: 0.03, decay: 0.12 },
  },
  thompson: {
    id: 'thompson', family: 'smg', style: 'smg', label: 'THOMPSON M1A1', price: 250, summary: 'PESADA E FIRME: BOA NA MEDIA',
    damage: 14, interval: 0.085, range: 120, magazine: 30, reserve: 60, roundTime: 2, recoil: 0.4, kick: { up: 0.008, side: 0.005, recover: 5 },
    automatic: true, reloadsWholeMagazine: true, botBurst: [5, 10], bloom: { perShot: 0.0022, max: 0.02, decay: 0.13 },
  },
  mg42: {
    id: 'mg42', family: 'smg', style: 'gatling', label: 'MG42', price: 260, summary: 'A MAIS RAPIDA, COM RECARGA LENTA',
    damage: 8, interval: 0.045, range: 140, magazine: 120, reserve: 105, roundTime: 4.2, recoil: 0.28, kick: { up: 0.0045, side: 0.01, recover: 4.5 },
    automatic: true, reloadsWholeMagazine: true, botBurst: [16, 32], bloom: { perShot: 0.0014, max: 0.042, decay: 0.08 },
  },
  // Pesadas
  m1911: {
    id: 'm1911', family: 'revolver', style: 'smg', label: 'COLT M1911', price: 210, summary: 'PISTOLA .45: ACERTE O PRIMEIRO',
    damage: 58, interval: 0.52, range: 150, magazine: 7, reserve: 15, roundTime: 1.3, recoil: 1.7, kick: { up: 0.058, side: 0.018, recover: 3.8 },
    reloadsWholeMagazine: true,
  },
  webley: {
    id: 'webley', family: 'revolver', style: 'topbreak', label: 'WEBLEY MK VI', price: 180, summary: 'REVOLVER DE QUEBRAR, SEIS TIROS FORTES',
    damage: 62, interval: 0.7, range: 140, magazine: 6, reserve: 14, roundTime: 0.3, recoil: 1.7, kick: { up: 0.06, side: 0.014, recover: 4 },
  },
  luger: {
    id: 'luger', family: 'revolver', style: 'smg', label: 'LUGER P08', price: 200, summary: 'PISTOLA LEVE E RAPIDA, FACIL DE ACERTAR',
    damage: 28, interval: 0.2, range: 120, magazine: 8, reserve: 30, roundTime: 1.4, recoil: 0.8, kick: { up: 0.022, side: 0.009, recover: 5 },
    reloadsWholeMagazine: true,
  },
  // Fuzis
  stg44: {
    id: 'stg44', family: 'rifle', style: 'smg', label: 'STG 44', price: 400, summary: 'FUZIL DE ASSALTO: FORTE, MAS PULA MUITO',
    damage: 21, interval: 0.11, range: 170, magazine: 30, reserve: 40, roundTime: 2.3, recoil: 0.85, kick: { up: 0.022, side: 0.011, recover: 4 },
    automatic: true, reloadsWholeMagazine: true, bloom: { perShot: 0.004, max: 0.03, decay: 0.1 },
  },
  garand: {
    id: 'garand', family: 'rifle', style: 'smg', label: 'M1 GARAND', price: 380, summary: 'OITO TIROS FORTES, UM POR CLIQUE',
    damage: 40, interval: 0.3, range: 190, magazine: 8, reserve: 21, roundTime: 1.8, recoil: 1.2, kick: { up: 0.034, side: 0.01, recover: 4.2 },
    reloadsWholeMagazine: true, ping: true,
  },
  m1carbine: {
    id: 'm1carbine', family: 'rifle', style: 'smg', label: 'M1 CARBINE', price: 360, summary: 'LEVE E CONTROLADA, DANO BAIXO',
    damage: 14, interval: 0.09, range: 150, magazine: 30, reserve: 60, roundTime: 1.8, recoil: 0.45, kick: { up: 0.01, side: 0.005, recover: 5 },
    automatic: true, reloadsWholeMagazine: true, bloom: { perShot: 0.0025, max: 0.02, decay: 0.13 },
  },
  // Precisão
  kar98k: {
    id: 'kar98k', family: 'rifle', style: 'bolt', label: 'KAR98K', price: 300, summary: 'FERROLHO COM LUNETA: UM TIRO DE LONGE',
    damage: 125, interval: 1.4, range: 230, magazine: 5, reserve: 7, roundTime: 0.9, recoil: 2.1, kick: { up: 0.065, side: 0.006, recover: 3 },
    scope: { fov: 20 },
  },
  mosin: {
    id: 'mosin', family: 'rifle', style: 'bolt', label: 'MOSIN-NAGANT', price: 230, summary: 'FERROLHO BARATO, SEM LUNETA',
    damage: 110, interval: 1.2, range: 210, magazine: 5, reserve: 8, roundTime: 0.8, recoil: 2, kick: { up: 0.062, side: 0.008, recover: 3.2 },
  },
  g43: {
    id: 'g43', family: 'rifle', style: 'smg', label: 'GEWEHR 43', price: 330, summary: 'SEMIAUTOMATICO COM LUNETA',
    damage: 55, interval: 0.55, range: 200, magazine: 10, reserve: 15, roundTime: 2.2, recoil: 1.4, kick: { up: 0.042, side: 0.009, recover: 3.8 },
    reloadsWholeMagazine: true, scope: { fov: 28 },
  },
};

// Famílias ocultas (menos as armas com luneta): seguem em WEAPON_TYPES (desenho, sons, estatísticas e os adversários que usam), mas o jogador não as escolhe nem as sorteia.
// Para voltar uma família, tire-a desta lista.
const HIDDEN_FAMILIES = ['rifle', 'revolver', 'smg'];
// As armas com luneta (`scope`) continuam à mostra, mesmo nas famílias ocultas.
export const isWeaponHidden = id => HIDDEN_FAMILIES.includes(WEAPON_TYPES[id]?.family) && !WEAPON_TYPES[id]?.scope;
export const selectableWeaponIds = () => Object.keys(WEAPON_TYPES).filter(id => !isWeaponHidden(id));

export const DEFAULT_WEAPON = 'm1897';
// Armas que saíram do jogo e a que ficou no lugar delas, para não perder o que estava salvo nem as estatísticas antigas.
const RETIRED = {
  cz75: 'luger', deagle: 'm1911', r8: 'webley', nova: 'm1897', mag7: 'lupara', m249: 'mg42', p90: 'ppsh41', ak47: 'stg44', m4a4: 'm1carbine', aug: 'g43', awp: 'kar98k',
  revolver: 'webley', magnum: 'm1911', smg: 'ppsh41', heavymg: 'mg42', shotgun: 'm1897', autoshotgun: 'auto5',
  grenade: 'm1897', rifle: 'stg44', sniper: 'kar98k', crossbow: 'mosin',
};
export const knownWeaponId = id => (WEAPON_TYPES[id] ? id : RETIRED[id] ?? null);
export const currentWeaponId = id => { const known = knownWeaponId(id); return known && !isWeaponHidden(known) ? known : DEFAULT_WEAPON; };

// Desenho que a arma usa (o próprio id quando ela tem desenho próprio).
export const artOf = id => WEAPON_TYPES[id]?.art ?? id;

// Família da arma (revolver, shotgun, smg ou rifle): o que não tem pelo id nem pelo desenho segue a família.
export const familyOf = id => WEAPON_TYPES[id]?.family ?? id;

// Escopetas: o dano cai em degraus (`falloff`), e as peças da arma podem garantir um mínimo (`min`).
export function damageAtDistance(type, distance) {
  if (!type.falloff) return type.damage;
  const { full, step, loss, min = 0 } = type.falloff;
  const steps = distance < full ? 0 : Math.floor((distance - full) / step) + 1;
  return Math.max(min, type.damage * Math.max(0, 1 - steps * loss));
}

// Força do balanço no carro atingido a `distance` metros: a mesma queda do dano, com um mínimo para o tiro longe ainda sacudir.
const SHAKE_MIN_SHARE = 0.25;
export function shakeAtDistance(type, distance) {
  if (!type.shake) return 0;
  return type.shake * Math.max(SHAKE_MIN_SHARE, damageAtDistance(type, distance) / type.damage);
}

// Intervalo entre tiros com os canos girando a `spin` (0 parado, 1 no máximo). Armas sem giro atiram sempre no mesmo ritmo.
export function fireInterval(type, spin = 1) {
  if (!type.spinUp) return type.interval;
  return type.spinUp.startInterval + (type.interval - type.spinUp.startInterval) * Math.max(0, Math.min(1, spin));
}

// Giro dos canos depois de `dt` segundos com o gatilho apertado (`held`) ou solto.
export function stepSpin(type, spin, held, dt) {
  if (!type.spinUp) return 0;
  return held ? Math.min(1, spin + dt / type.spinUp.time) : Math.max(0, spin - dt / type.spinUp.spinDown);
}
