import * as THREE from 'three';
import { paintGradient } from '../atmosphere.js';
import { acrossRoad, alongRoad, EDGE, nearRoad, scatter, solid } from './propKit.js';
import { barGeometry as bar, broadleafTree, shadedPart as shadePart } from './plants.js';

// Mundo de doces: estrada de chocolate sobre colinas de glacê, com pirulitos, árvores de algodão-doce e rosquinhas
// gigantes por cima da pista. Corrida rápida: placas de turbo espalhadas, chão de gelatina que ondula, uma ponte de
// chocolate sem mureta e um salto comprido sobre o rio de chocolate, com turbo na entrada da rampa.
const CANDY = [0xf0508c, 0x40b8f0, 0xf8c830, 0x6ad060, 0xa868e0, 0xff8040];
const SPRINKLES = ['#f0508c', '#40b8f0', '#f8c830', '#6ad060', '#ffffff'];
const CHOCOLATE = 0x6a3a20, CREAM = 0xfff4e4, RED = 0xe83048;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ball = (radius, [x, y, z], squash = 1) => new THREE.IcosahedronGeometry(radius, 1).scale(1, squash, 1).translate(x, y, z);
const sprinkle = (ctx, w, h, amount) => { for (let i = 0; i < amount; i++) { ctx.fillStyle = SPRINKLES[i % SPRINKLES.length]; if (i % 2) ctx.fillRect(Math.random() * w, Math.random() * h, 3, 1); else ctx.fillRect(Math.random() * w, Math.random() * h, 1, 3); } };

// A luz falsa das plantas escurece demais para doce: clareia as cores já sombreadas (e a versão de longe, se houver).
const GLOSS = 1.45;
function brighten(part) {
  for (const geometry of [part.geometry, part.geometry.userData.far]) {
    const colors = geometry?.attributes.color.array ?? [];
    for (let i = 0; i < colors.length; i++) colors[i] = Math.min(1, colors[i] * GLOSS);
  }
  return part;
}
const shadedPart = (pieces, colors) => brighten(shadePart(pieces, colors));

// Bengala doce em anéis vermelhos e brancos, com a volta no alto.
function candyCane() {
  const pieces = [], color = i => (i % 2 ? CREAM : RED);
  for (let i = 0; i < 8; i++) pieces.push({ geometry: bar([0, i * 0.8 - 0.4, 0], [0, i * 0.8 + 0.4, 0], 0.34, 0.34, 7), color: color(i) });
  for (let i = 0; i < 6; i++) {
    const point = k => [0, 6 + Math.sin(k / 6 * Math.PI) * 1.2, 1.2 - Math.cos(k / 6 * Math.PI) * 1.2];
    pieces.push({ geometry: bar(point(i), point(i + 1), 0.34, 0.34, 7), color: color(i) });
  }
  return [shadedPart(pieces)];
}

// Pirulito: palito e disco com um anel claro.
function lollipop() {
  const disc = new THREE.CylinderGeometry(2.1, 2.1, 0.6, 14).rotateX(Math.PI / 2).translate(0, 7, 0);
  const swirl = [1.5, 0.75].map(radius => ({ geometry: new THREE.TorusGeometry(radius, 0.2, 4, 14).scale(1, 1, 2).translate(0, 7, 0), color: CREAM }));
  return [shadedPart([{ geometry: bar([0, -0.4, 0], [0, 5.2, 0], 0.16, 0.16, 6), color: CREAM }, ...swirl]), shadedPart([{ geometry: disc }], CANDY)];
}

export const CANDY_LAND = {
  id: 'candyLand', name: 'MUNDO DOS DOCES', music: 'saltFlats',
  challenge: ['PLACAS DE TURBO JOGAM O CARRO A 152 KM/H', 'PONTE DE CHOCOLATE SEM MURETA: NAO SAIA DO MEIO'],   // aparece no pop-up de antes da largada
  sky: 0xfcd0e0, fog: [40, 330], cabinTint: 0xfff0f4,
  shape: { wiggle: 0.22, targetLength: 2550, relief: 11, hillScale: 180, sharpCurves: 2, harmonics: [[2, 0.7], [3, 0.5], [4, 0.2]], stretch: [1.25, 0.8] },
  surface: { grip: 1.02, side: 0.92, top: 1.02, offroad: 1.4 },
  layout: {
    jump: { gap: 46, boost: true, fallLabel: 'CAIU NO CHOCOLATE' },
    bridge: { length: 120, below: 14, icy: false, style: 'wood', fallLabel: 'CAIU DA PONTE' },
    boosts: { count: 5, half: 2.6 },
    bumps: { height: 1.5, length: 85 },              // gelatina debaixo do chocolate
    hazards: [{ kind: 'donutRoll', count: 2 }, { kind: 'gingerbreadCrossing', count: 1 }, { kind: 'candyCaneFall', count: 1 }, { kind: 'gumdropPatch', count: 1 }],
    tunnels: { count: 1, length: [70, 110] },        // rocambole oco
  },
  ground: {
    base: [248, 184, 208], variation: 8,             // glacê de morango com confeitos
    paint(ctx) { ctx.fillStyle = 'rgba(255,232,240,.6)'; for (let i = 0; i < 10; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 6 + Math.random() * 8, 2); sprinkle(ctx, 64, 64, 18); },
  },
  road: {
    base: [112, 66, 40], variation: 8, edge: '#fff4e4', center: '#f8a8c8',
    // Barra de chocolate: gomos com a quina clara.
    paint(ctx) {
      for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
        ctx.fillStyle = 'rgba(160,104,66,.55)'; ctx.fillRect(x, y, 16, 1); ctx.fillRect(x, y, 1, 16);
        ctx.fillStyle = 'rgba(60,30,16,.55)'; ctx.fillRect(x, y + 15, 16, 1); ctx.fillRect(x + 15, y, 1, 16);
      }
    },
  },
  kerb: ['#e83048', '#fff4e4'],
  gantry: candyGate,
  tunnel: { wall: '#e8b878', speckle: ['#f4d098', '#c88a50', '#fff0d8'], rib: 0xf8a8c8, portal: 0xfff4e4, lines: [{ angle: Math.PI / 2, width: 0.05, color: 0xf0508c }] },
  // Parede de wafer com cobertura escorrida.
  wall: {
    height: 1.5, tile: 8,
    paint(ctx, w, h) {
      ctx.fillStyle = '#e0a860'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#b87a3a'; for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = '#f478a8'; for (let x = 0; x < w; x++) ctx.fillRect(x, 0, 1, 6 + Math.round(Math.sin(x * Math.PI / 8) * 3));
      sprinkle(ctx, w, 5, 24);
    },
  },
  epic: { ramp: { stone: [0xe0a860, 0xd09850, 0xecb870, 0xc88a44], mortar: 0x9a6030, moss: [0xf478a8, 0xfff4e4, 0x40b8f0] }, abyss: 0x7a4426, glow: false, edge: '#f0508c', tube: { wall: '#e8b878', speckle: ['#c88a50'], rib: 0xf8a8c8, portal: 0xfff4e4, lines: [] } },
  // Açúcar de confeiteiro colorido no ar.
  weather: { count: 150, size: 2, fall: 1.4, sway: 1.4, swaySpeed: 0.9, colors: [0xffffff, 0xff90b8, 0x80d8ff, 0xffe070] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#58b8f0'], [0.6, '#78c8f4'], [0.84, '#b8e0f8'], [0.95, '#fce0ec'], [1, '#fcd0e0']]);
    const horizon = h / 2;
    ctx.lineWidth = 2;                               // arco-íris
    ['#ff80a0', '#ffb070', '#ffe880', '#90e090', '#80c8ff', '#c0a0f0'].forEach((color, i) => { ctx.strokeStyle = color; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(w * 0.35, horizon, 46 - i * 2, Math.PI, Math.PI * 2); ctx.stroke(); });
    ctx.globalAlpha = 1;
    // Nuvens de algodão-doce.
    for (const [at, y, size] of [[0.05, 98, 6], [0.2, 84, 5], [0.5, 100, 6], [0.64, 86, 5], [0.78, 102, 5], [0.92, 90, 7]]) {
      for (const [dx, dy, r] of [[-1.3, 0.3, 0.7], [-0.5, -0.2, 1], [0.6, 0, 0.9], [1.4, 0.4, 0.6]]) {
        ctx.fillStyle = '#f8b0d0'; ctx.beginPath(); ctx.arc(w * at + dx * size, y + dy * size + 1, r * size, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe4f0'; ctx.beginPath(); ctx.arc(w * at + dx * size, y + dy * size, r * size * 0.88, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Montanhas de sorvete com calda.
    for (const [at, height, half, color] of [[0.1, 13, 18, '#f8c8a0'], [0.24, 9, 14, '#c8e8c0'], [0.44, 14, 19, '#f4a8c4'], [0.6, 10, 15, '#f8e0a0'], [0.74, 15, 20, '#c8e8c0'], [0.92, 11, 16, '#f4a8c4']]) {
      for (let x = -half; x <= half; x++) {
        const top = height * Math.sqrt(1 - (x / half) ** 2), drip = Math.min(top, 3 + Math.sin(x * 0.9) * 1.5);
        ctx.fillStyle = color; ctx.fillRect(w * at + x, horizon - top, 1, top + 1);
        ctx.fillStyle = '#8a5030'; if (Math.abs(x) < half * 0.75) ctx.fillRect(w * at + x, horizon - top, 1, drip);
      }
    }
  },

  addProps(ctx) {
    // Árvores de algodão-doce.
    const COTTON = [0xff9cc4, 0x90d4fc, 0xffd0e4, 0xc8b0f8];
    const trees = [broadleafTree({ bark: CREAM, colors: COTTON }), broadleafTree({ height: 5.5, crown: 2.8, bark: CREAM, colors: COTTON })].map(parts => parts.map(brighten));
    trees.forEach(parts => scatter(ctx, { count: 110, clearance: EDGE + 8, sizeOf: random => 0.8 + random() * 0.7, parts }));
    trees.forEach(parts => nearRoad(ctx, { count: 35, from: EDGE + 8, to: EDGE + 24, sizeOf: random => 0.7 + random() * 0.5, parts }));

    const pops = lollipop();
    scatter(ctx, { count: 120, clearance: EDGE + 6, sizeOf: random => 0.8 + random() * 1.1, parts: pops });
    nearRoad(ctx, { count: 90, from: EDGE + 4, to: EDGE + 16, sizeOf: random => 0.7 + random() * 0.6, parts: pops });

    // Balas de goma.
    const gum = new THREE.SphereGeometry(1.5, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1);
    nearRoad(ctx, { count: 260, from: EDGE + 3, to: EDGE + 26, sizeOf: random => 0.5 + random() * 1.1, parts: [shadedPart([{ geometry: gum }], CANDY)] });

    // Bolinhos e casquinhas de sorvete do tamanho de casas.
    const cupcake = [
      shadedPart([{ geometry: new THREE.CylinderGeometry(3.4, 2.5, 3.6, 12).translate(0, 1.5, 0), color: 0xb87440 }, { geometry: ball(0.8, [0, 8.1, 0]), color: RED }]),
      shadedPart([ball(3.6, [0, 4, 0], 0.5), ball(2.6, [0, 5.5, 0], 0.55), ball(1.5, [0, 6.8, 0], 0.7)].map(geometry => ({ geometry })), [0xffa0c8, 0xfff0d8, 0xa0e0d0]),
    ];
    nearRoad(ctx, { count: 44, from: EDGE + 12, to: EDGE + 34, sizeOf: random => 0.8 + random() * 0.8, parts: cupcake });
    const cornet = [
      shadedPart([{ geometry: new THREE.ConeGeometry(2, 7, 9).rotateX(Math.PI).translate(0, 3, 0), color: 0xe0a050 }]),
      shadedPart([ball(2.3, [0, 7.4, 0]), ball(1.8, [0.2, 10.2, 0])].map(geometry => ({ geometry })), [0xffa0c8, 0xfff0d8, 0x8a5030, 0xa0e0b0]),
    ];
    nearRoad(ctx, { count: 36, from: EDGE + 12, to: EDGE + 34, sizeOf: random => 0.9 + random() * 0.8, parts: cornet });

    alongRoad(ctx, { every: 30, offset: EDGE + 2.6, facesRoad: true, parts: candyCane() });

    // Rosquinhas gigantes em pé: a pista passa pelo furo.
    const dough = new THREE.TorusGeometry(18, 2.8, 8, 24), icing = new THREE.TorusGeometry(18, 2.5, 8, 24), bit = new THREE.BoxGeometry(0.4, 1.5, 0.3);
    acrossRoad(ctx, {
      every: 480,
      build: random => {
        const donut = new THREE.Group(), glaze = CANDY[Math.floor(random() * CANDY.length)];
        const add = (geometry, color, x, y, z, turn = 0) => { const mesh = new THREE.Mesh(geometry, solid(color)); mesh.position.set(x, y, z); mesh.rotation.z = turn; donut.add(mesh); };
        add(dough, 0xd89850, 0, 4, 0);
        for (const z of [-0.7, 0.7]) add(icing, glaze, 0, 4, z);
        for (let i = 0; i < 22; i++) {
          const angle = 0.1 + i / 21 * (Math.PI - 0.2), reach = 18 + (i % 3 - 1) * 1.1;
          for (const z of [-3.2, 3.2]) add(bit, [0xffffff, 0xf8c830, 0x40b8f0][i % 3], Math.cos(angle) * reach, 4 + Math.sin(angle) * reach, z, i * 1.7);
        }
        return donut;
      },
    });
  },
};

// Arco de chegada: duas bengalas doces, barra de chocolate por cima e balas coloridas acesas.
function candyGate(g, { postX, span }) {
  const add = (geometry, color, x, y, z = 0, extra = {}) => {
    const mesh = new THREE.Mesh(geometry, solid(color, extra));
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.65, 0.65, 1, 9), i % 2 ? CREAM : RED, s * postX, i + 0.5);
    add(new THREE.IcosahedronGeometry(1.2, 1), CANDY[s > 0 ? 1 : 2], s * postX, 9.9);
  }
  add(new THREE.BoxGeometry(span, 1.8, 0.9), CHOCOLATE, 0, 9);
  add(new THREE.BoxGeometry(span, 0.5, 1.1), 0xf478a8, 0, 10);
  let i = 0;
  for (let x = -span / 2 + 2.4; x < span / 2 - 2; x += 1.8) add(new THREE.IcosahedronGeometry(0.5, 1), CANDY[i++ % CANDY.length], x, 9, 0.5, { fog: false });
}
