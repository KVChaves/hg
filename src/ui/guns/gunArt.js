import { CLEAR, Raster } from '../../art/raster.js';
import { colorRamp, dither } from '../../art/shade.js';
import { artOf, familyOf, WEAPON_TYPES } from '../../game/weaponTypes.js';
import { DARK_STEEL, layerOf, materials, STEEL } from './gunPaint.js';
import { applyCombatParts } from './gunParts.js';
import { buildAutoShotgun, buildCrossbow, buildGatling, buildGrenadeLauncher, buildMagnum, buildSniper } from './gunArtNew.js';
import { buildAssault, buildPistol } from './gunArtModern.js';
import { WAR_BUILDERS } from './gunArtWar.js';

// Armas desenhadas em partes móveis. Cada desenho tem um nome (o `art` de game/weaponTypes.js), e várias armas podem
// usar o mesmo, com cores próprias (BASE_METAL e BASE_GRIP, pelo id da arma). Cada camada é uma imagem do
// tamanho da arma, e `pose(p)` diz como ela se move. Todos os pontos são pixels da imagem:
// pivot = eixo das animações, muzzle = saída do tiro, hand = onde a mão segura, load = onde a munição
// entra, eject = de onde saem as cápsulas.

// O tambor tem uma câmara por bala do pente (6 no mínimo): a R8 abre com oito.
function buildRevolver(custom, m, type) {
  const W = 62, H = 54, accessory = custom.options.accessory;
  const chambers = Math.max(6, type?.magazine ?? 6), ring = chambers > 6 ? 5.9 : 5.4, hole = chambers > 6 ? 1.6 : 2;
  const closedCylinder = phase => layerOf(W, H, r => {
    r.rect(28, 12, 17, 16, m.steel(0.8));
    for (const x of [31, 35, 39, 43]) r.rect(x - 2 + phase, 12, 1, 16, m.metal[0]);
    r.rect(28, 12, 17, 1, m.metal[4]);
    r.rect(28, 27, 17, 1, m.metal[0]);
  });
  const openCylinder = loaded => layerOf(W, H, r => {
    r.line(36, 18, 34, 26, m.metal[1], 3);
    r.disc(35, 24, 9, m.steel(0.8));
    r.ring(35, 24, 9.4, 8.4, m.metal[0]);
    for (let i = 0; i < chambers; i++) {
      const a = i * Math.PI * 2 / chambers - Math.PI / 2, cx = 35 + Math.cos(a) * ring, cy = 24 + Math.sin(a) * ring;
      r.disc(cx, cy, hole, i < loaded ? 0xd0a040 : 0x08080a);
      if (i < loaded) r.put(cx, cy, 0x8a5a20);
    }
  });

  return {
    size: [W, H], pivot: [43, 32], muzzle: [0, 14], hand: [52, 39], load: [33, 28], eject: [40, 18],
    carry: 'round', casing: 'round', flashSize: 1, smoke: 1,
    reload: { x: 496, y: 204, angle: 0.8 },
    layers: [
      { image: layerOf(W, H, r => {
        r.poly([[41, 30], [52, 27], [61, 46], [50, 53], [45, 42]], (x, y) => dither(x, y, 0.65 - (x - 41) / 40 - (y - 27) / 90, m.grip, 0.9));
        for (let i = 0; i < 4; i++) r.line(47 + i * 2, 33 + i, 51 + i * 2, 46 + i, m.grip[0]);
        r.disc(51, 40, 1.4, m.metal[4]);
      }) },
      { image: layerOf(W, H, r => {
        r.ring(37, 33, 7, 5.6, m.metal[2]);
        r.line(38, 29, 36, 35, m.metal[1], 2);
        r.rect(0, 11, 30, 8, m.steel(0.72));
        r.rect(0, 11, 30, 2, m.metal[4]);
        for (let x = 5; x < 26; x += 5) r.rect(x, 12, 3, 1, m.metal[0]);
        r.rect(0, 10, 3, 10, m.metal[1]);
        r.rect(4, 7, 3, 4, 0xc02818);
        r.rect(6, 20, 21, 3, m.steel(0.5));
        r.rect(6, 20, 21, 1, m.metal[3]);
        r.poly([[26, 8], [50, 8], [52, 30], [42, 32], [28, 28]], m.steel(0.55));
        r.rect(26, 8, 24, 2, m.metal[3]);
        r.disc(47, 26, 1.2, m.metal[4]);
        if (accessory === 'compensator') {
          r.rect(0, 9, 11, 12, m.steel(0.45));
          for (const x of [2, 5, 8]) r.rect(x, 10, 1, 4, 0x000000);
        }
        if (accessory === 'laser') {
          r.rect(8, 23, 17, 5, 0x18181c);
          r.rect(8, 23, 17, 1, 0x4a4a52);
          r.rect(6, 24, 2, 3, 0xe02018);
        }
      }) },
      {
        variants: {
          ...Object.fromEntries([0, 1, 2, 3].map(p => [`closed${p}`, closedCylinder(p)])),
          ...Object.fromEntries(Array.from({ length: chambers + 1 }, (_, n) => [`open${n}`, openCylinder(n)])),
        },
        pose: p => (p.open > 0.4 ? { variant: `open${p.ammo}`, dy: (p.open - 0.4) * 4 } : { variant: `closed${Math.floor(p.spin * 4) % 4}` }),
      },
      {
        image: layerOf(W, H, r => {
          r.poly([[47, 8], [50, 2], [55, 4], [52, 12]], m.metal[1]);
          r.rect(50, 3, 4, 1, m.metal[3]);
        }),
        pose: p => ({ angle: p.hammer * 0.5, px: 50, py: 11 }),
      },
    ],
  };
}

function buildShotgun(custom, m) {
  const W = 100, H = 46, accessory = custom.options.accessory;
  const barrelPose = p => ({ angle: -p.open * 0.5, px: 62, py: 24 });
  return {
    size: [W, H], pivot: [74, 26], muzzle: [0, 14], hand: [84, 33], load: [62, 16], eject: [64, 12],
    carry: 'shell', casing: 'shell', flashSize: 1.7, smoke: 1.8,
    reload: { x: 500, y: 204, angle: 0.25 },
    layers: [
      { image: layerOf(W, H, r => {
        r.poly([[72, 20], [86, 17], [99, 37], [88, 45], [78, 30]], m.wood(0.75, 72));
        for (let i = 0; i < 3; i++) r.line(82 + i * 3, 23 + i, 90 + i * 3, 38 + i, m.grip[0]);
        if (accessory === 'shells') {
          r.poly([[86, 22], [97, 34], [90, 40], [80, 28]], 0x2a1c12);
          for (let i = 0; i < 4; i++) { const x = 82 + i * 3, y = 24 + i * 3.4; r.rect(x, y, 4, 5, 0xa02418); r.rect(x, y + 4, 4, 2, 0xc09a4a); }
        }
        if (accessory === 'strap') for (let i = 0; i < 6; i++) r.line(76 + i * 3, 22 + i * 3, 86 + i * 3, 17 + i * 3, i % 2 ? 0x6a5a40 : 0x9a8a60, 2);
      }) },
      { image: layerOf(W, H, r => {
        r.ring(71, 28, 6, 4.6, m.metal[2]);
        r.line(72, 25, 70, 30, m.metal[1], 2);
        r.poly([[60, 5], [80, 7], [82, 24], [60, 24]], m.steel(0.55));
        r.rect(60, 5, 20, 2, m.metal[3]);
        r.disc(76, 20, 1.3, m.metal[4]);
      }) },
      { pose: barrelPose,
        variants: Object.fromEntries([0, 1, 2].map(n => [`b${n}`, layerOf(W, H, r => {
          r.rect(0, 7, 62, 7, m.steel(0.78));
          r.rect(0, 7, 62, 1, m.metal[4]);
          r.rect(0, 15, 62, 7, m.steel(0.62));
          r.rect(0, 14, 62, 1, m.metal[0]);
          r.rect(0, 6, 3, 17, m.metal[1]);
          r.rect(5, 5, 3, 2, 0xc02818);
          r.poly([[26, 22], [58, 22], [58, 29], [30, 29]], m.wood(0.7, 26));
          for (let x = 32; x < 56; x += 3) r.rect(x, 24, 1, 4, m.grip[1]);
          if (n > 0) r.rect(59, 7, 3, 7, 0xc09a4a);
          if (n > 1) r.rect(59, 15, 3, 7, 0xc09a4a);
        })])),
        select: p => `b${Math.min(2, p.ammo)}`,
      },
      {
        image: layerOf(W, H, r => r.poly([[76, 6], [80, 0], [84, 2], [80, 9]], m.metal[1])),
        pose: p => ({ angle: p.hammers[1] * 0.5, px: 78, py: 8 }),
      },
      {
        image: layerOf(W, H, r => r.poly([[70, 5], [73, 0], [77, 2], [74, 7]], m.metal[1])),
        pose: p => ({ angle: p.hammers[0] * 0.5, px: 72, py: 7 }),
      },
    ],
  };
}

// P90: bullpup de polímero numa peça só. O pente translúcido fica deitado em cima, com as balas aparecendo, e a mira
// passa por cima dele; embaixo, o apoio da frente e o cabo se ligam pelo guarda-mato, e a coronha tem o vão do polegar.
// Na recarga o pente sobe e sai para trás; as cápsulas caem por baixo, ao lado do cabo.
const MAG_SMOKE = [0x1a1c16, 0x2c2e26, 0x40423a, 0x5a5c50], ROUND = [0x8a6420, 0xc89a40];
function buildSmg(custom, m) {
  const W = 86, H = 64, accessory = custom.options.accessory;
  const magFront = accessory === 'longMag' ? 13 : 20;
  return {
    size: [W, H], pivot: [56, 30], muzzle: [0, 21], hand: [61, 41], load: [44, 10], eject: [60, 51],
    carry: 'magazine', casing: 'round', flashSize: accessory === 'suppressor' ? 0.35 : 0.8, smoke: accessory === 'suppressor' ? 0.25 : 0.5,
    reload: { x: 494, y: 196, angle: -0.3 },
    layers: [
      { image: layerOf(W, H, r => {
        // cano curto com quebra-chamas (ou o silenciador por cima)
        r.rect(6, 20, 9, 3, m.steel(0.7));
        r.rect(0, 19, 7, 5, m.steel(0.5));
        for (const x of [2, 4]) r.rect(x, 19, 1, 5, 0x000000);
        if (accessory === 'suppressor') {
          r.rect(0, 17, 15, 9, m.steel(0.4));
          r.rect(0, 17, 15, 1, m.metal[3]);
          for (let x = 3; x < 14; x += 4) r.rect(x, 18, 1, 7, m.metal[0]);
        }
        // corpo: nariz arredondado e o lado liso até a soleira
        r.poly([[13, 21], [16, 17], [21, 15], [82, 15], [85, 18], [85, 31], [13, 31]], m.steel(0.72));
        r.rect(21, 15, 61, 1, m.metal[3]);
        r.line(20, 24, 80, 24, m.metal[1]);
        r.rect(13, 30, 72, 1, m.metal[0]);
        r.rect(84, 18, 2, 31, m.grip[0]);                                      // soleira de borracha
        // apoio da frente, guarda-mato fechado até o cabo e o gatilho
        r.poly([[14, 31], [32, 31], [30, 46], [22, 50], [16, 45]], m.steel(0.55));
        r.ellipse(23, 39, 3.5, 5, CLEAR);                                       // aro vazado do apoio
        r.poly([[28, 44], [57, 45], [57, 49], [27, 48]], m.steel(0.45));
        r.rect(28, 44, 29, 1, m.metal[0]);
        r.rect(51, 31, 2, 7, m.metal[3]);
        // cabo de polímero com as ranhuras
        r.poly([[55, 31], [65, 31], [67, 49], [59, 52], [56, 44]], (x, y) => dither(x, y, 0.75 - (x - 55) / 40 - (y - 31) / 60, m.grip, 0.9));
        for (let i = 0; i < 3; i++) r.line(58 + i * 2, 36, 60 + i * 2, 48, m.grip[0]);
        // coronha com o vão do polegar entre ela e o cabo
        r.poly([[70, 31], [85, 31], [85, 44], [81, 49], [68, 49], [67, 45], [73, 40]], m.steel(0.6));
        r.rect(68, 48, 13, 1, m.metal[0]);
        // mira em cima do pente
        r.rect(44, 3, 16, 5, m.metal[1]);
        r.rect(44, 3, 16, 1, m.metal[3]);
        r.rect(44, 4, 2, 3, 0x58b0a0);
      }) },
      {
        image: layerOf(W, H, r => {                                              // alavanca de manejo na lateral
          r.rect(24, 22, 6, 3, m.metal[3]);
          r.rect(25, 23, 4, 1, m.metal[1]);
        }),
        pose: p => ({ dx: p.bolt * 6 }),
      },
      {
        image: layerOf(W, H, r => {                                              // pente translúcido com as balas deitadas
          r.rect(magFront, 9, 68 - magFront, 6, MAG_SMOKE[1]);
          r.rect(magFront, 9, 68 - magFront, 1, MAG_SMOKE[3]);
          r.rect(magFront, 14, 68 - magFront, 1, MAG_SMOKE[0]);
          for (let x = magFront + 2; x < 64; x += 3) {
            r.rect(x, 11, 2, 2, ROUND[0]);
            r.put(x, 11, ROUND[1]);
          }
          r.rect(66, 10, 3, 5, m.metal[1]);                                      // trava do pente
        }),
        pose: p => ({ dx: p.magDrop * 10, dy: -p.magDrop * 18, hidden: p.magDrop >= 1 }),
      },
      { image: layerOf(W, H, r => {                                              // trilhos da mira, por cima do pente
        for (const x of [44, 57]) {
          r.rect(x, 7, 3, 9, m.metal[1]);
          r.rect(x, 7, 1, 9, m.metal[3]);
        }
      }) },
    ],
  };
}

function buildRifle(custom, m) {
  const W = 138, H = 40, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [88, 18], muzzle: [0, 11], hand: [96, 26], load: [82, 13], eject: [84, 10],
    carry: 'round', casing: 'long', flashSize: 1.4, smoke: 1.2,
    handFollowsLever: 6,
    reload: { x: 500, y: 200, angle: 0.35 },
    layers: [
      { image: layerOf(W, H, r => {
        r.poly([[92, 11], [136, 14], [137, 33], [124, 36], [96, 24]], m.wood(0.8, 92));
        r.rect(134, 14, 3, 20, m.grip[0]);
        for (let i = 0; i < 4; i++) r.line(100 + i * 6, 13, 106 + i * 6, 28, m.grip[1]);
        if (accessory === 'sling') {
          r.rect(126, 18, 6, 2, 0x6a4a2a);
          r.line(128, 20, 112, 38, 0x4a3218, 2);
          r.line(112, 38, 60, 30, 0x4a3218, 2);
        }
      }) },
      { image: layerOf(W, H, r => {
        r.rect(0, 9, 74, 5, m.steel(0.72));
        r.rect(0, 9, 74, 1, m.metal[4]);
        r.rect(4, 15, 62, 3, m.steel(0.55));
        r.rect(0, 8, 2, 7, m.metal[1]);
        r.rect(12, 5, 3, 4, 0xc02818);
        r.rect(58, 5, 5, 4, m.metal[1]);
        r.poly([[40, 15], [70, 15], [70, 23], [44, 23]], m.wood(0.65, 40));
        for (let x = 46; x < 68; x += 4) r.rect(x, 17, 2, 4, m.grip[1]);
        r.poly([[70, 7], [94, 8], [96, 23], [70, 23]], m.steel(0.65));
        r.rect(70, 7, 24, 2, m.metal[4]);
        r.rect(76, 11, 12, 5, m.metal[0]);
        r.disc(90, 19, 1.2, m.metal[4]);
        if (accessory === 'scope') {
          r.rect(70, 0, 28, 5, m.metal[0]);
          r.rect(70, 0, 28, 1, m.metal[3]);
          r.rect(66, 0, 4, 6, m.metal[1]);
          r.rect(98, 0, 4, 6, m.metal[1]);
          r.rect(76, 5, 3, 3, m.metal[1]);
          r.rect(90, 5, 3, 3, m.metal[1]);
        }
      }) },
      {
        image: layerOf(W, H, r => {
          r.rect(78, 11, 10, 4, m.metal[3]);
          r.rect(78, 11, 10, 1, m.metal[4]);
        }),
        pose: p => ({ dx: p.lever * 9 }),
      },
      {
        image: layerOf(W, H, r => {
          r.ring(86, 28, 7, 5.4, m.metal[2]);
          r.rect(78, 21, 16, 2, m.metal[2]);
          r.line(87, 23, 85, 28, m.metal[1], 2);
        }),
        pose: p => ({ angle: p.lever * 0.75, px: 78, py: 22 }),
      },
      {
        image: layerOf(W, H, r => r.poly([[92, 7], [96, 1], [100, 3], [96, 10]], m.metal[1])),
        pose: p => ({ angle: p.hammer * 0.5, px: 94, py: 9 }),
      },
    ],
  };
}

// As armas do jogo estão em WAR_BUILDERS (gunArtWar.js), pelo id. Os outros desenhos estão sem arma agora e ficam aqui
// para uma arma nova apontar para eles com `art`.
const BUILDERS = {
  ...WAR_BUILDERS,
  revolver: buildRevolver, shotgun: buildShotgun, smg: buildSmg, rifle: buildRifle, pistol: buildPistol, assault: buildAssault,
  magnum: buildMagnum, sniper: buildSniper, autoshotgun: buildAutoShotgun, crossbow: buildCrossbow, pump: buildGrenadeLauncher, gatling: buildGatling,
};
const BASE_METAL = {
  revolver: STEEL, shotgun: STEEL, smg: DARK_STEEL, rifle: STEEL,
  magnum: [0x3c3e44, 0x6a6c74, 0x9a9ca4, 0xc4c6cc, 0xe8eaee], sniper: colorRamp(0x5a6448), autoshotgun: colorRamp(0x6a7480), crossbow: colorRamp(0x8c8478), pump: colorRamp(0x5c6250), gatling: colorRamp(0x5a5e62),
  // Cores de cada arma: aço oxidado, fosfatizado ou azulado.
  m1897: colorRamp(0x5a5e68), lupara: colorRamp(0x6c6a66), auto5: colorRamp(0x4a4e58), ppsh41: colorRamp(0x55585c), thompson: colorRamp(0x5c6068), mg42: colorRamp(0x5e6460),
  m1911: colorRamp(0x74787a), webley: colorRamp(0x5a6070), luger: colorRamp(0x4c5468), stg44: colorRamp(0x5c5e60), garand: colorRamp(0x5c625a), m1carbine: colorRamp(0x585c60),
  kar98k: colorRamp(0x4e525e), mosin: colorRamp(0x646872), g43: colorRamp(0x565a5e),
};

// Cabo e coronha: cada arma com a sua madeira (ébano na Webley, baquelite na MG42).
const BASE_GRIP = {
  magnum: [0x5a5448, 0x8a8270, 0xb4ac98, 0xd8d0bc, 0xf0ead8], sniper: colorRamp(0x9a8a64), autoshotgun: colorRamp(0x5a4a3a), gatling: colorRamp(0x4a3a2c),
  m1897: colorRamp(0x84522c), lupara: colorRamp(0x6a3a20), auto5: colorRamp(0x944820), ppsh41: colorRamp(0xb06c34), thompson: colorRamp(0x7a4424), mg42: colorRamp(0x5a3824),
  m1911: colorRamp(0x7a4020), webley: colorRamp(0x3c3632), luger: colorRamp(0xa06a3a), stg44: colorRamp(0x8a6038), garand: colorRamp(0x7c5430), m1carbine: colorRamp(0x986234),
  kar98k: colorRamp(0x8e6038), mosin: colorRamp(0xa0602e), g43: colorRamp(0x7e5c3c),
};

// `parts`: peças de combate da arma (game/weaponParts.js), desenhadas por cima (gunParts.js).
export function buildGunArt(id, custom, parts = null) {
  const art = artOf(id), type = WEAPON_TYPES[id];
  const m = materials(BASE_METAL[id] ?? BASE_METAL[art] ?? BASE_METAL[familyOf(id)] ?? STEEL, custom, BASE_GRIP[id] ?? BASE_GRIP[art]);
  return applyCombatParts({ ...(BUILDERS[art] ?? BUILDERS[familyOf(id)])(custom, m, type), flash: m.flash }, id, parts, m);
}
