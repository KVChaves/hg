import * as THREE from 'three';
import { paintTreeLine } from './horizon.js';
import { addFlora } from './flora.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { pixelTexture, useImage } from '../textures.js';
import { acrossRoad, billboard, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { barGeometry as bar, coneGeometry as cone, palmTree, pineTree, shadedPart } from './plants.js';

// Vale pré-histórico ao sol da tarde: estrada de terra no fundo de um vale largo e aberto, com encostas suaves que
// dão para subir, manadas de pescoçudos na borda, ossadas gigantes sobre a pista e vulcões em volta. O desafio são
// os bichos que cruzam a estrada, as bombas de lava e o poço de piche, que quase não segura.

// Leito da largura da estrada; as encostas sobem 8 m até 30 m do centro. O cenário alto fica além da borda (RIM).
const VALLEY = { floor: 9, top: 30, height: 8, lip: 8 };
const RIM = VALLEY.top + VALLEY.lip;
const FERN_GREENS = ['#5a9a34', '#7ab83e', '#3e7a2a', '#98c84a'];
const BONE = 0xece0c0;

function paintFern(colors) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  for (let frond = 0; frond < 9; frond++) {
    const angle = -Math.PI / 2 + (frond / 8 - 0.5) * 2.8, length = 26 + Math.random() * 8;
    ctx.fillStyle = colors[frond % colors.length];
    for (let t = 0; t < 1; t += 0.04) {
      const x = 32 + Math.cos(angle) * length * t, y = 63 + Math.sin(angle) * length * t + t * t * 12, spread = (1 - t) * 5;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(x - spread, y - spread * 0.5, spread, 1);
      ctx.fillRect(x, y - spread * 0.5, spread, 1);
    }
  }
  return canvas;
}

const ellipsoid = (at, radius, [x, y, z]) => new THREE.IcosahedronGeometry(radius, 1).scale(x, y, z).translate(...at);

// Pescoçudo de 15 m, de frente para +x.
function longneck(colors) {
  const pieces = [
    ellipsoid([0, 5.6, 0], 2.7, [1.65, 1, 0.95]),
    bar([3.2, 6.4, 0], [6.4, 10.6, 0], 1.25, 0.75, 7), bar([6.4, 10.6, 0], [8, 14.4, 0], 0.75, 0.5, 7),
    ellipsoid([8.6, 14.7, 0], 0.8, [1.4, 0.75, 0.8]),
    bar([-3.4, 5.6, 0], [-8, 3.8, 0], 1.3, 0.6, 7), bar([-8, 3.8, 0], [-12, 2.6, 0], 0.6, 0.12, 6),
  ];
  for (const x of [-2.4, 2.4]) for (const z of [-1.4, 1.4]) pieces.push(bar([x, 5, z], [x, -0.6, z], 0.85, 0.7, 7));
  return [shadedPart(pieces.map(geometry => ({ geometry })), colors)];
}

export const DINO_VALLEY = {
  id: 'dinoValley', name: 'VALE DOS DINOSSAUROS', music: 'jungle',
  challenge: ['BICHOS CRUZAM A ESTRADA E CAI LAVA DO CEU', 'O PICHE QUASE NAO SEGURA: CHEGUE RETO E SEM FREAR'],   // aparece no pop-up de antes da largada
  sky: 0xe8d08a, fog: [34, 290], cabinTint: 0xfff0c8,
  // Curvas largas e emendadas, para usar as encostas. O poço sob a rampa corta o vale de lado a lado (chasmRange).
  shape: { wiggle: 0.24, targetLength: 2350, relief: 9, hillScale: 190, valley: VALLEY, chasmRange: [140, 190], sharpCurves: 2, harmonics: [[2, 0.7], [3, 0.6], [4, 0.2]] },
  surface: { grip: 0.97, side: 0.9, drag: 0.02, offroad: 1.2 },
  layout: {
    jump: { fallLabel: 'CAIU NA LAVA' },
    hazards: [{ kind: 'raptorCrossing', count: 2 }, { kind: 'triceratopsCrossing', count: 1 }, { kind: 'lavaBombs', count: 2 }, { kind: 'eggNest', count: 2 }],
    storm: { length: 170, label: 'PICHE', color: 0x8a7444, fog: [20, 150], wind: 4, grip: 0.66, flooded: true, waterColor: '#17120e' },
    tunnels: { count: 0, length: [0, 0] },           // vale aberto: só as ossadas passam por cima da pista
  },
  mud: true,                                         // fora da estrada levanta barro
  ground: {
    base: [126, 140, 58], variation: 20,
    paint(ctx) { for (const color of ['#98a844', '#6a8030', '#b8a850']) { ctx.fillStyle = color; for (let i = 0; i < 34; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); } },
  },
  road: {
    base: [150, 112, 70], variation: 20, image: useImage('assets/tex/dirt.png'), shade: 1.2, edge: null, center: null,
    // Pegadas de três dedos andando pela estrada.
    overlay(ctx) {
      ctx.globalCompositeOperation = 'source-over';    // o clareamento da imagem (shade) deixa o canvas somando cores
      ctx.fillStyle = 'rgba(70,46,26,.6)';
      for (const [x, y] of [[20, 10], [38, 42]]) { ctx.fillRect(x, y, 5, 4); for (const toe of [-1, 2, 5]) ctx.fillRect(x + toe, y - 4, 1, 4); }
    },
  },
  kerb: ['#a8864e', '#8a6a3a'],                      // o vale não tem zebra; só aparece se o perfil mudar
  gantry: boneGate,
  tunnel: { rib: 0xd8c89a, leaves: 0x6a9a34 },
  wall: null,                                        // sem muro: as encostas fecham a pista
  epic: { ramp: { stone: [0x5a4634, 0x6e563e, 0x4a3a2c, 0x7e6448], mortar: 0x2e221a, moss: [0x8aa03a, 0x6a8030, 0xa8b04a] }, abyss: 0xf06a1c, glow: true, edge: '#ffb030', tube: { wall: '#6e563e', speckle: ['#4a3a2c'], rib: 0x4a3a2c, portal: 0x7e6448, lines: [] } },
  // Cinza e fagulhas dos vulcões, caindo devagar.
  weather: { count: 170, size: 2, fall: 1.6, sway: 1.8, swaySpeed: 0.8, colors: [0x8a8070, 0xb0a48c, 0xff9a40] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#3a8a9a'], [0.6, '#62aca4'], [0.82, '#b4cc98'], [0.94, '#f4dc94'], [1, '#e8d08a']]);
    const horizon = h / 2;
    // Três vulcões ao longe, com lava na boca e fumaça levada pelo vento.
    for (const [at, height, half] of [[0.14, 24, 26], [0.5, 17, 21], [0.82, 28, 30]]) {
      const x = w * at;
      for (let puff = 0; puff < 9; puff++) { ctx.fillStyle = `rgba(110,92,90,${0.5 - puff * 0.045})`; ctx.beginPath(); ctx.ellipse(x + puff * 4, horizon - height - 2 - puff * 2, 3 + puff, 2 + puff * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
      for (let y = 0; y < height; y++) { const reach = 3 + (half - 3) * (y / height) ** 1.4; ctx.fillStyle = y % 5 < 3 ? '#8a6a62' : '#80625c'; ctx.fillRect(x - reach, horizon - height + y, reach * 2, 1); }
      ctx.fillStyle = '#ff7a28'; ctx.fillRect(x - 3, horizon - height, 6, 1);
      for (let y = 0; y < height * 0.6; y++) ctx.fillRect(x + Math.sin(y * 0.5) * 1.5, horizon - height + y, 1, 1);
    }
    paintSilhouette(ctx, w, h, '#a8a058', 13, 4, 2);
    paintTreeLine(ctx, w, h, { far: ['#c8c488', 0.6], near: ['#8a9a50', 0.45] });
  },

  addProps(ctx) {
    // Manadas na borda do vale.
    nearRoad(ctx, { count: 54, from: RIM + 3, to: RIM + 16, sizeOf: random => 0.8 + random() * 0.5, parts: longneck([0x6a8a9a, 0x8a7a5a, 0x7a9a5a, 0x9a6a4a]) });

    // Araucárias e cicas.
    const TREE = [0x3e7a34, 0x4e8a3a, 0x346a30];
    scatter(ctx, { count: 170, clearance: RIM + 4, sizeOf: random => 0.9 + random() * 0.7, parts: pineTree({ height: 16, width: 4.2, colors: TREE }) });
    nearRoad(ctx, { count: 110, from: RIM, to: RIM + 14, sizeOf: random => 0.8 + random() * 0.5, parts: pineTree({ height: 16, width: 4.2, colors: TREE }) });
    const cycad = palmTree({ height: 5, bend: 0.7, fronds: 11, colors: [0x5a9a34, 0x7ab03e, 0x4a8a30] });
    scatter(ctx, { count: 150, clearance: RIM + 2, sizeOf: random => 0.8 + random() * 0.8, parts: cycad });
    nearRoad(ctx, { count: 130, from: RIM, to: RIM + 12, sizeOf: random => 0.7 + random() * 0.6, parts: cycad });

    // Samambaias nas encostas: o carro passa por elas.
    nearRoad(ctx, { count: 800, from: 15, to: RIM + 6, sizeOf: random => 0.7 + random() * 1.1, parts: [billboard(paintFern(FERN_GREENS), 4.4, 3)] });

    addFlora(ctx, { kind: 'vine', count: 150, from: 16, to: RIM + 8, height: 2.4, tint: 0xd8ffc0 });
    addFlora(ctx, { kind: 'bush', count: 90, from: RIM - 4, to: RIM + 12, height: 4, tint: 0xc8e8a0 });
    addFlora(ctx, { kind: 'grass', count: 380, from: 13, to: RIM, height: 1.1, tint: 0xffe8a0 });

    const rock = new THREE.DodecahedronGeometry(2, 0);
    nearRoad(ctx, { count: 70, from: RIM, to: RIM + 12, sizeOf: random => [0.6 + random(), 0.5 + random() * 0.8, 0.6 + random()], parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x8a7a5e, 0x9a8a68, 0x75664e]) }] });

    // Vulcões de verdade fora do vale, com a boca acesa.
    const volcano = new THREE.CylinderGeometry(7, 32, 36, 9, 1, true).translate(0, 15, 0), crater = new THREE.CylinderGeometry(6.6, 6.6, 1, 9).translate(0, 32.4, 0);
    scatter(ctx, { count: 7, clearance: 80, sizeOf: random => 0.8 + random() * 0.4, parts: [shadedPart([{ geometry: volcano, color: 0x7a5a50 }]), { geometry: crater, material: solid(0xff7a28, { fog: false }) }] });

    // Ossadas gigantes atravessadas: a pista passa por dentro das costelas, cravadas nas encostas.
    const rib = new THREE.TorusGeometry(21, 0.65, 5, 14, Math.PI).scale(1, 0.62, 1);
    acrossRoad(ctx, {
      every: 420,
      build: () => {
        const bones = new THREE.Group(), material = solid(BONE);
        for (let i = 0; i < 6; i++) {
          const mesh = new THREE.Mesh(rib, material), size = 1 - Math.abs(i - 2.5) * 0.05;
          mesh.position.set(0, 0.8, i * 5 - 12.5);
          mesh.scale.set(size, size, 1);
          bones.add(mesh);
        }
        const spine = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 28), material);
        spine.position.y = 13.4;
        bones.add(spine);
        return bones;
      },
    });
  },
};

// Arco de chegada: duas presas enormes que se curvam sobre a pista, com uma caveira de tricerátopo no meio.
function boneGate(g, { postX, span }) {
  const add = (geometry, color, x, y, z = 0, rotZ = 0, extra = {}) => {
    const mesh = new THREE.Mesh(geometry, solid(color, extra));
    mesh.position.set(x, y, z);
    mesh.rotation.z = rotZ;
    g.add(mesh);
  };
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.6, 0.95, 6, 7), BONE, s * postX, 3);
    add(new THREE.CylinderGeometry(0.4, 0.6, 4.4, 7), BONE, s * (postX - 0.7), 7.7, 0, s * 0.35);
    add(new THREE.DodecahedronGeometry(1.5, 0), 0x7a6a50, s * postX, 0.5);
  }
  add(new THREE.CylinderGeometry(0.4, 0.4, span - 1, 7), 0xd8c89a, 0, 9.4, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(2.3, 1.4, 0.6, 8).rotateX(Math.PI / 2), 0xd8c89a, 0, 10, 0);
  add(new THREE.BoxGeometry(1.7, 2, 1.2), BONE, 0, 9.2, 0.5);
  for (const s of [-1, 1]) {
    add(cone([0, 0, 0], 0.28, 2.2, 6), 0xfff4d8, s * 0.7, 10, 0.9, -s * 0.35);
    add(new THREE.BoxGeometry(0.45, 0.45, 0.1), 0x2a1c10, s * 0.45, 9.4, 1.12);
  }
}
