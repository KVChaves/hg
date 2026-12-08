import * as THREE from 'three';
import { paintCityLine } from './horizon.js';
import { paintGradient } from '../atmosphere.js';
import { pixelTexture } from '../textures.js';
import { acrossRoad, alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { beam, createModel, shapes } from '../meshKit.js';

// O fim do mundo acontecendo agora: céu cor de ferrugem, um meteoro gigante parado no alto, cinza caindo sem parar e
// uma cidade em ruínas. Prédios tortos e partidos encostam na pista (sem muro), carros empilhados na beira, viadutos
// quebrados por cima, crateras ainda em brasa. A avenida é de placas de concreto desalinhadas, com fendas de magma.
// O trecho épico é descer um arranha-céu de 144 andares tombado: a estrada sobe até o alto de um morro e desce a
// fachada inteira numa reta de 520 m (~13°), sem mureta nenhuma, com a fenda lá embaixo. O salto passa por cima de um
// viaduto desabado. Do céu caem meteoros (com a sombra avisando) e dos viadutos despencam pedaços de concreto.

const CONCRETE = 0x6a6460, DARK = 0x2a2422, EMBER = 0xff6a18;

// Fachada de prédio morto: janelas apagadas, algumas estouradas, raras acesas em laranja (fogo lá dentro).
function ruinWindows() {
  const canvas = document.createElement('canvas');
  canvas.width = 16; canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a4442'; ctx.fillRect(0, 0, 16, 32);
  for (let y = 1; y < 32; y += 3) for (let x = 1; x < 16; x += 3) {
    const roll = Math.random();
    ctx.fillStyle = roll < 0.06 ? '#ff8a30' : roll < 0.35 ? '#0a0808' : '#22201e';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(10,8,8,.55)';                  // fuligem escorrendo das janelas
  for (let i = 0; i < 6; i++) { const x = Math.random() * 16 | 0; ctx.fillRect(x, Math.random() * 20 | 0, 1, 6 + Math.random() * 8); }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Arranha-céu em ruínas: corpo de janelas, topo partido em degraus com vigas de aço expostas. `lean`: quanto tomba.
function towerParts(lean) {
  const body = new THREE.BoxGeometry(1, 1, 1);
  body.translate(0, 0.5, 0);
  body.rotateZ(lean);
  const top = createModel();
  top.add(0x4a4442, shapes.box(0.6, 0.08, 0.7), { x: -0.2 + Math.sin(-lean), y: 1.02, z: 0.1, rz: lean });
  top.add(0x4a4442, shapes.box(0.35, 0.12, 0.5), { x: 0.15 + Math.sin(-lean), y: 1.06, z: -0.2, rz: lean });
  for (let i = 0; i < 6; i++) top.add(0x3a1a12, shapes.box(0.02, 0.18, 0.02), { x: -0.4 + i * 0.16 + Math.sin(-lean), y: 1.08, z: 0.3 - (i % 2) * 0.5, rz: lean + (i % 3 - 1) * 0.4 });
  return [{ geometry: body, material: new THREE.MeshBasicMaterial({ map: ruinWindows() }), colorOf: pickFrom([0xb0a8a0, 0x9a8a84, 0xc0a898, 0x8a8a90]) }, ...top.parts()];
}

// Pilha de carros amassados: uns por cima dos outros, um de rodas para cima.
function carPileParts() {
  const model = createModel(), colors = [0x6a2a1a, 0x3a4a5a, 0x5a5a40, 0x7a6a5a, 0x2a2a30];
  const car = (x, y, z, ry, rz, color, flipped = false) => {
    model.add(color, shapes.box(3.8, 0.9, 1.7), { x, y: y + 0.6, z, ry, rz });
    model.add(color, shapes.box(1.9, 0.55, 1.5), { x: x - 0.1, y: y + (flipped ? -0.1 : 1.3), z, ry, rz });
    model.add(0x14161a, shapes.box(1.5, 0.35, 1.52), { x: x - 0.1, y: y + (flipped ? -0.05 : 1.35), z, ry, rz });
    for (const wx of [-1.2, 1.2]) for (const wz of [-0.8, 0.8]) model.add(0x141414, shapes.cyl(0.38, 0.38, 0.28, 8), { x: x + wx * Math.cos(ry), y: y + (flipped ? 1.2 : 0.3), z: z + wz - wx * Math.sin(ry), rx: Math.PI / 2, ry });
  };
  car(0, 0, 0, 0.1, 0, colors[0]);
  car(0.6, 0, 2.2, -0.2, 0, colors[1]);
  car(0.2, 1.5, 1.1, 0.4, 0.12, colors[2], true);
  car(-0.4, 2.9, 0.9, -0.3, -0.1, colors[3]);
  return model.parts();
}

// Poste de rua torto, com a lâmpada ainda piscando.
function lampParts() {
  const model = createModel(), tilt = 0.18;
  model.add(0x3a3634, shapes.cyl(0.12, 0.18, 7, 6), { y: 3.5, rz: tilt, x: -0.6 });
  model.add(0x3a3634, shapes.box(1.8, 0.15, 0.15), { x: -1.2, y: 6.8, rz: tilt });
  model.add(0xffb050, shapes.box(0.6, 0.2, 0.4), { x: -1.9, y: 6.6, rz: tilt }, { glow: true });
  return model.parts();
}

// Outdoor rasgado: estrutura de ferro e painel com tiras soltas.
function billboardParts() {
  const model = createModel();
  for (const x of [-3, 3]) model.add(0x3a3634, shapes.box(0.35, 6, 0.35), { x, y: 3 });
  model.add(0x2a2422, shapes.box(8.4, 4, 0.25), { y: 7.5 });
  const strips = [0xc8a040, 0x8a2a1a, 0xe8dcc0, 0x3a5a7a];
  for (let i = 0; i < 9; i++) model.add(strips[i % 4], shapes.box(0.85, 2 + (i * 37 % 5) * 0.4, 0.05), { x: -3.6 + i * 0.9, y: 8 - (i % 3) * 0.6, z: 0.16, rz: (i % 2 ? 0.08 : -0.06) });
  model.add(0xff3020, shapes.box(2.2, 0.5, 0.08), { x: 1.5, y: 9.1, z: 0.18 }, { glow: true });   // pedaço de letreiro ainda aceso
  return model.parts();
}

// Cratera de impacto ainda em brasa (rasa: só um anel de terra e o miolo brilhando).
function craterParts() {
  const model = createModel();
  model.add(0x2a1a14, shapes.cyl(6, 7.5, 0.9, 12), { y: 0.1 });
  model.add(0x1a0e0a, shapes.cyl(4.6, 4.6, 0.95, 12), { y: 0.15 });
  model.add(EMBER, shapes.cyl(2.6, 2.6, 1, 10), { y: 0.2 }, { glow: true });
  model.add(0xffd070, shapes.rock(1.2), { y: 0.8 }, { glow: true });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; model.add(0x3a2a24, shapes.rock(0.9), { x: Math.cos(a) * 6.6, y: 0.5, z: Math.sin(a) * 6.6 }); }
  return model.parts();
}

// Meteoro enorme enterrado no chão, com rachaduras de magma.
function boulderParts() {
  const model = createModel();
  model.add(0x2a2420, shapes.rock(9), { y: 5, sx: 1.2, sz: 0.9 });
  for (let i = 0; i < 8; i++) { const a = i * 0.8; model.add(EMBER, shapes.box(0.5, 6, 0.5), { x: Math.cos(a) * 8.6, y: 5 + Math.sin(a * 3) * 2, z: Math.sin(a) * 7.2, rz: a, rx: a * 0.5 }, { glow: true }); }
  model.add(0x4a3a34, shapes.cyl(14, 16, 1.2, 12), { y: 0.3 });
  return model.parts();
}

// Torre de alta tensão tombada pela metade.
function pylonParts() {
  const model = createModel(), lean = 0.35;
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) model.add(0x5a5450, beam([x, 0, z], [x * 0.25 + 18 * Math.sin(lean), 30 * Math.cos(lean), z * 0.25], 0.3));
  for (let h = 6; h < 30; h += 6) { const k = h / 30, cx = 18 * Math.sin(lean) * k, size = 4 * (1 - k * 0.75); model.add(0x5a5450, shapes.box(size, 0.2, size), { x: cx, y: h * Math.cos(lean) }); }
  model.add(0x5a5450, shapes.box(12, 0.4, 0.4), { x: 18 * Math.sin(lean) * 0.85, y: 25 * Math.cos(lean), rz: lean });
  return model.parts();
}

// Fumaça de incêndio: bolas escuras empilhadas, cada vez mais largas.
function smokeParts() {
  const model = createModel();
  for (let i = 0; i < 7; i++) model.add(i < 2 ? 0x1a1410 : 0x2a2220, shapes.ball(3 + i * 1.3, 0), { x: i * 1.6, y: 4 + i * 6.5, z: Math.sin(i) * 2 });
  model.add(EMBER, shapes.cone(2.4, 5, 5), { y: 2.5 }, { glow: true });
  return model.parts();
}

// Barricada de tambores queimando e sacos de areia (beira da pista).
function fireBarrelParts() {
  const model = createModel();
  for (const [x, z] of [[0, 0], [1.3, 0.4], [0.5, 1.3]]) {
    model.add(0x5a3a2a, shapes.cyl(0.55, 0.55, 1.4, 8), { x, y: 0.7, z });
    model.add(EMBER, shapes.cone(0.5, 1.4, 5), { x, y: 2, z }, { glow: true });
    model.add(0xffd070, shapes.cone(0.28, 0.8, 5), { x, y: 1.75, z }, { glow: true });
  }
  for (let i = 0; i < 5; i++) model.add(0x8a7a5a, shapes.box(1.1, 0.45, 0.6), { x: -1.6 + i * 0.4, y: 0.25 + (i % 2) * 0.45, z: -1.2, ry: 0.2 });
  return model.parts();
}

// Viaduto partido por cima da pista: pilares nas duas beiras e as duas metades do tabuleiro caídas para dentro.
function brokenOverpass(random) {
  const model = createModel(), half = 14, deckY = 11;
  for (const s of [-1, 1]) {
    model.add(CONCRETE, shapes.box(2.6, deckY, 3), { x: s * half, y: deckY / 2 });
    model.add(CONCRETE, shapes.box(5, 1.2, 3.6), { x: s * half, y: deckY + 0.2 });
    const reach = 4 + random() * 3, droop = 0.25 + random() * 0.2;
    model.add(0x5a5652, shapes.box(reach * 2, 1, 7), { x: s * (half - reach + 0.6), y: deckY + 0.4 - Math.sin(droop) * reach * 0.6, z: 0, rz: s * droop });
    for (let i = 0; i < 5; i++) model.add(0x5a2a1a, shapes.box(0.1, 2.4, 0.1), { x: s * (half - reach * 2 + 0.5), y: deckY - Math.sin(droop) * reach * 1.2, z: -2.6 + i * 1.3, rz: s * (0.9 + i * 0.1) });
    model.add(0xd8c040, shapes.box(0.2, 0.6, 7), { x: s * (half - 1), y: deckY + 1.3 });   // guarda-corpo amarelo
    model.add(0xff2010, shapes.box(0.4, 0.4, 0.4), { x: s * (half + 1.4), y: deckY + 1.4 }, { glow: true });
  }
  return model.group();
}

// Arco de chegada: pórtico de placa de rodovia torto, placa verde pendurada e luz âmbar de emergência.
function brokenSignGate(g, { postX, span }) {
  const model = createModel();
  for (const s of [-1, 1]) {
    model.add(0x5a5652, shapes.box(0.7, 9.5, 0.7), { x: s * postX, y: 4.75 });
    model.add(0x5a5652, shapes.box(1.6, 0.6, 1.6), { x: s * postX, y: 0.3 });
  }
  model.add(0x5a5652, shapes.box(span + 1, 0.6, 0.6), { y: 9.2, rz: 0.03 });
  model.add(0x5a5652, shapes.box(span + 1, 0.3, 0.3), { y: 8.1, rz: 0.03 });
  model.add(0x1a5a3a, shapes.box(span * 0.4, 2.6, 0.2), { x: -span * 0.2, y: 7.5, rz: -0.12 });
  model.add(0xe8e8e0, shapes.box(span * 0.36, 0.25, 0.22), { x: -span * 0.2, y: 7.9, rz: -0.12 });
  model.add(0xe8e8e0, shapes.box(span * 0.26, 0.25, 0.22), { x: -span * 0.22, y: 7.2, rz: -0.12 });
  model.add(0x1a5a3a, shapes.box(span * 0.3, 2.2, 0.2), { x: span * 0.22, y: 6.4, rz: 0.5 });   // a outra placa pendurada por uma ponta
  model.add(0xffa020, shapes.box(0.8, 0.5, 0.8), { x: -span * 0.45, y: 10 }, { glow: true });
  model.add(0xd8c040, shapes.box(span * 0.9, 0.4, 0.1), { y: 8.6 });
  g.add(model.group());
}

export const WORLDS_END = {
  id: 'worldsEnd', name: 'FIM DO MUNDO', music: 'fireFactory',
  challenge: ['DESCIDA DO PREDIO CAIDO: LADEIRA INGREME E SEM MURETA', 'METEOROS E CONCRETO CAINDO: OLHE A SOMBRA NO CHAO'],
  sky: 0x4a1a12, fog: [24, 320], cabinTint: 0xf0a888,
  // Avenidas largas e retas (a do prédio caído precisa de reta longa), duas curvas fechadas.
  // `straight`: uma reta de verdade de 520 m. A estrada sobe antes dela até 110 m e desce a reta inteira de uma vez:
  // é a fachada do arranha-céu tombado (~12° do começo ao fim).
  shape: { wiggle: 0.2, targetLength: 2600, relief: 14, hillScale: 170, sharpCurves: 2, harmonics: [[2, 0.7], [3, 0.4], [5, 0.18]], stretch: [1.3, 0.85], straight: { length: 520, height: 110, climb: 0.1 } },
  surface: { grip: 0.98, side: 0.96, offroad: 1.6 },
  layout: {
    // O prédio caído ocupa a reta longa inteira; nada mais vai nela.
    keepOut: ['straight'],
    bridge: { zone: 'straight', below: 40, icy: false, style: 'building', half: 11, fallLabel: 'CAIU DO PREDIO' },
    jump: { fallLabel: 'CAIU NA CIDADE AFUNDADA', below: 10 },
    // Tempestade de cinzas: a vista fecha e o carro escorrega um pouco.
    storm: { length: 240, fog: [4, 60], color: 0x5a3a2e, wind: 4, grip: 0.92, label: 'CINZAS' },
    hazards: [{ kind: 'meteorShower', count: 2 }, { kind: 'slabFall', count: 2 }, { kind: 'burningWreck', count: 1 }],
    bumps: { height: 0.7, length: 70 },               // os terremotos deixaram o asfalto ondulado
    tunnels: { count: 1, length: [80, 120] },          // túnel de metrô rachado
  },
  ground: {
    base: [64, 36, 28], variation: 14,
    // Terra queimada rachada, com brasas.
    paint(ctx) {
      ctx.fillStyle = 'rgba(20,10,8,.6)';
      for (let i = 0; i < 6; i++) { let x = Math.random() * 64, y = Math.random() * 64; for (let k = 0; k < 18; k++) { ctx.fillRect(x | 0, y | 0, 1, 1); x += Math.random() * 2 - 1; y += Math.random() * 2 - 0.5; } }
      ctx.fillStyle = '#ff7a20'; for (let i = 0; i < 7; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
      ctx.fillStyle = 'rgba(140,130,120,.35)'; for (let i = 0; i < 30; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);   // cinza
    },
  },
  // Avenida partida pelo terremoto: placas de concreto desalinhadas (umas mais claras, outras afundadas), fendas
  // abertas com magma lá no fundo, faixa pintada só em restos, bueiro sem tampa, cinza e marcas de pneu queimado.
  road: {
    base: [92, 86, 80], variation: 9, edge: null, center: null,
    paint(ctx) {
      const image = ctx.getImageData(0, 0, 64, 64), px = image.data;
      // Placas de 16 x 16 px, cada uma com um tom (desnível) e a junta escura entre elas.
      const tone = Array.from({ length: 16 }, () => 0.78 + Math.random() * 0.34);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const i = (y * 64 + x) * 4, k = tone[(y >> 4) * 4 + (x >> 4)], joint = x % 16 === 0 || y % 16 === 0;
        const f = joint ? 0.45 : k;
        px[i] *= f; px[i + 1] *= f; px[i + 2] *= f;
      }
      ctx.putImageData(image, 0, 0);
      // Fendas: zigue-zague atravessando a pista, com a borda escura e o magma aceso no meio.
      for (let n = 0; n < 2; n++) {
        let x = Math.random() * 64, y = Math.random() * 64;
        const dir = Math.random() < 0.5 ? 1 : -1;
        for (let k = 0; k < 40; k++) {
          ctx.fillStyle = '#1a0e0a'; ctx.fillRect(x - 1 | 0, y - 1 | 0, 3, 3);
          ctx.fillStyle = k % 3 ? '#ff5a10' : '#ffb030'; ctx.fillRect(x | 0, y | 0, 1, 1);
          x += dir * (0.6 + Math.random()); y += Math.random() * 2 - 1;
        }
      }
      // Restos da faixa do meio e das bordas, apagados e quebrados.
      ctx.fillStyle = 'rgba(220,190,90,.75)'; ctx.fillRect(31, 2, 2, 9); ctx.fillRect(31, 40, 2, 5);
      ctx.fillStyle = 'rgba(220,214,200,.6)'; ctx.fillRect(2, 0, 2, 13); ctx.fillRect(2, 30, 2, 20); ctx.fillRect(60, 8, 2, 24); ctx.fillRect(60, 52, 2, 9);
      // Bueiro sem tampa.
      ctx.fillStyle = '#2a2624'; ctx.fillRect(44, 22, 7, 7); ctx.fillStyle = '#0a0606'; ctx.fillRect(45, 23, 5, 5);
      ctx.fillStyle = 'rgba(14,10,10,.5)'; ctx.fillRect(14, 0, 5, 64); ctx.fillRect(45, 0, 4, 20);   // pneu queimado
      ctx.fillStyle = 'rgba(170,160,150,.6)'; for (let i = 0; i < 20; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);   // cinza
      ctx.fillStyle = '#5a524c'; for (let i = 0; i < 8; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);                  // cascalho solto
    },
  },
  // Meio-fio quebrado: concreto com pedaços faltando e ferro aparecendo.
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#8a847c'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#6a645e'; for (let i = 0; i < 8; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 3, 1);
      ctx.fillStyle = '#2a2220'; for (let i = 0; i < 3; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 4 + Math.random() * 4, 3);
      ctx.fillStyle = '#7a3a20'; ctx.fillRect(Math.random() * n, Math.random() * n, 1, 3);
      ctx.fillStyle = '#ff6a18'; ctx.fillRect(Math.random() * n, Math.random() * n, 1, 1);
    },
  },
  gantry: brokenSignGate,
  tunnel: { wall: '#4a4442', speckle: ['#5a5450', '#2a2624', '#3a3230'], rib: 0x2a2422, portal: 0x6a6460, lines: [{ angle: Math.PI / 2, width: 0.03, color: 0xffa020 }] },
  // Barreira de concreto rachada, com faixa zebrada e pichação.
  // Sem muro: a cidade em ruínas encosta na pista (o limite de colisão continua no mesmo lugar).
  wall: null,
  epic: {
    ramp: { stone: [0x6a6460, 0x5a5450, 0x7a746e, 0x4a4440], mortar: 0x2a2624, moss: [0x2a2220, 0x1a1412, 0xff6a18] },
    abyss: 0xff5410, glow: true, edge: '#f0c020',
    tube: { wall: '#4a4442', speckle: ['#5a5450', '#2a2624'], rib: 0x2a2422, portal: 0x6a6460, lines: [] },
  },
  // Cinza caindo e algumas brasas no meio.
  weather: { count: 460, size: 2, fall: 1.2, sway: 1.4, swaySpeed: 1.1, colors: [0x8a8480, 0x5a5450, 0xa8a09a, 0xff7a30] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#0e0404'], [0.35, '#3a0e08'], [0.7, '#9a3a14'], [0.92, '#d86a20'], [1, '#4a1a12']]);
    // O meteoro gigante: rocha escura com a borda em brasa e um rastro de fogo, parado no alto.
    const mx = w * 0.62, my = h * 0.16;
    for (let i = 0; i < 60; i++) {
      const k = i / 60;
      ctx.fillStyle = `rgba(${255},${120 + k * 100 | 0},${40 + k * 40 | 0},${0.5 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(mx - 110 * k, my - 46 * k, 26 * (1 - k * 0.6), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffd070'; ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2420'; ctx.beginPath(); ctx.arc(mx + 2, my + 2, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a20'; for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 16; ctx.fillRect(mx + 2 + Math.cos(a) * r, my + 2 + Math.sin(a) * r, 2, 1); }
    // Meteoros pequenos riscando o céu.
    for (let n = 0; n < 9; n++) {
      const x = Math.random() * w, y = Math.random() * h * 0.35;
      for (let k = 0; k < 18; k++) { ctx.fillStyle = `rgba(255,${200 - k * 8},90,${1 - k / 18})`; ctx.fillRect(x - k * 2, y - k, 2, 1); }
    }
    // Colunas de fumaça subindo da cidade.
    for (let n = 0; n < 7; n++) {
      const x = Math.random() * w;
      for (let y = h / 2; y > h * 0.1; y -= 3) { ctx.fillStyle = 'rgba(20,10,8,.22)'; ctx.fillRect(x + Math.sin(y / 14) * 6 + (h / 2 - y) * 0.25, y, 8 + (h / 2 - y) * 0.12, 3); }
    }
    paintCityLine(ctx, w, h, { far: ['#3a120a', 0.8], near: ['#140806', 0.85], lights: false });
    ctx.fillStyle = 'rgba(255,110,30,.8)';            // incêndios no horizonte
    for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * w, h / 2 - Math.random() * 18, 2, 1);
  },

  addProps(ctx) {
    // Arranha-céus em ruínas, uns de pé e outros tombando.
    for (const [lean, count] of [[0, 40], [0.08, 30], [-0.12, 26]]) {
      scatter(ctx, { count, clearance: 26, sizeOf: random => [12 + random() * 14, 30 + random() * 60, 12 + random() * 12], parts: towerParts(lean) });
    }
    // Prédios baixos destruídos colados na beira, para fechar a vista em corredor.
    const block = new THREE.BoxGeometry(1, 1, 1);
    block.translate(0, 0.5, 0);
    nearRoad(ctx, { count: 70, from: EDGE + 8, to: EDGE + 22, sizeOf: random => [8 + random() * 10, 6 + random() * 14, 8 + random() * 8], parts: [{ geometry: block, material: new THREE.MeshBasicMaterial({ map: ruinWindows() }), colorOf: pickFrom([0x9a8a84, 0xb0a098, 0x8a7a70]) }] });

    nearRoad(ctx, { count: 50, from: EDGE + 2, to: EDGE + 10, parts: carPileParts() });
    nearRoad(ctx, { count: 36, from: EDGE + 2, to: EDGE + 9, parts: fireBarrelParts() });
    alongRoad(ctx, { every: 90, offset: EDGE + 6, facesRoad: true, parts: billboardParts() });
    alongRoad(ctx, { every: 34, offset: EDGE + 1.5, parts: lampParts() });
    scatter(ctx, { count: 40, clearance: 20, sizeOf: random => 0.7 + random() * 0.8, parts: craterParts() });
    scatter(ctx, { count: 7, clearance: 60, sizeOf: random => 0.8 + random() * 0.6, parts: boulderParts() });
    scatter(ctx, { count: 14, clearance: 36, sizeOf: random => 0.9 + random() * 0.4, parts: pylonParts() });
    scatter(ctx, { count: 22, clearance: 30, sizeOf: random => 0.8 + random() * 0.9, parts: smokeParts() });

    // Entulho espalhado na beira.
    const rubble = new THREE.DodecahedronGeometry(1.2, 0);
    nearRoad(ctx, { count: 200, from: EDGE + 1, to: EDGE + 16, sizeOf: random => [0.5 + random() * 1.4, 0.3 + random() * 0.8, 0.5 + random() * 1.2], parts: [{ geometry: rubble, material: solid(0xffffff), colorOf: pickFrom([CONCRETE, 0x5a5450, 0x4a4440, DARK]) }] });

    acrossRoad(ctx, { every: 260, build: brokenOverpass });
  },
};
