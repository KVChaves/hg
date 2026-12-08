import * as THREE from 'three';
import { paintGradient, paintStars } from '../atmosphere.js';
import { pixelTexture } from '../textures.js';
import { trackAt } from '../track.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, overRoad, pickFrom, scatter, solid } from './propKit.js';
import { beam, createModel, shapes } from '../meshKit.js';

// Parque de diversões abandonado numa noite roxa, mas ainda ligado: varais de lâmpadas amarelas, barracas de jogos,
// tendas de circo listradas, carrosséis girando vazios e montanhas-russas no fundo. A roda-gigante fica de través
// sobre a pista e as cabines dela varrem o asfalto (game/ferrisWheel.js). O salto sai pela boca de um palhaço gigante
// e atravessa um aro de fogo sobre o lago; o tubo é o loop coberto da montanha-russa; o trecho escuro é o trem
// fantasma. Na pista, carrinhos de bate-bate e xícaras giratórias fugidos dos brinquedos.

const PURPLE = 0x2a1438, BULB = 0xffe080, RED = 0xd8343a, YELLOW = 0xf0c030, CREAM = 0xf4ecd8, TEAL = 0x2aa0b0, PINK = 0xe84a90;

// Listras verticais de duas cores (tendas, toldos, postes).
function stripes(a, b, count = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = count * 4; canvas.height = 4;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < count; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(i * 4, 0, 4, 4); }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Tenda de circo: tambor listrado, telhado cônico listrado, beiral recortado, mastro com bandeira.
function tentParts(a, b) {
  const map = stripes(a, b, 4);
  map.repeat.set(6, 1);
  const wall = new THREE.CylinderGeometry(9, 9, 7, 16, 1, true);
  wall.translate(0, 3.5, 0);
  const roof = new THREE.ConeGeometry(10.5, 9, 16, 1, true);
  roof.translate(0, 11.5, 0);
  const trim = createModel();
  for (let i = 0; i < 16; i++) { const a2 = i / 16 * Math.PI * 2; trim.add(i % 2 ? 0xf4ecd8 : 0xd8343a, shapes.cone(1, 1.4, 3), { x: Math.cos(a2) * 10.2, y: 6.5, z: Math.sin(a2) * 10.2, rx: Math.PI }); }
  trim.add(0x3a2a30, shapes.cyl(0.18, 0.18, 4), { y: 17.5 });
  trim.add(0xf0c030, shapes.box(0.08, 1.2, 2), { y: 19, z: 1 });
  trim.add(0x1a0c14, shapes.box(4, 4.5, 0.3), { y: 2.25, z: 8.9 });   // entrada escura
  trim.add(BULB, shapes.box(4.6, 0.3, 0.3), { y: 4.7, z: 9 }, { glow: true });
  return [
    { geometry: wall, material: new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }) },
    { geometry: roof, material: new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }) },
    ...trim.parts(),
  ];
}

// Barraca de jogo: balcão, toldo listrado inclinado, prateleiras de prêmios (bichos de pelúcia) e letreiro aceso.
function stallParts(awningA, awningB, body) {
  const model = createModel();
  model.add(body, shapes.box(5, 3, 3), { y: 1.5 });
  model.add(0x1a0c14, shapes.box(4.2, 1.6, 0.1), { y: 2, z: 1.52 });
  model.add(0x6a3a2a, shapes.box(5.2, 0.3, 0.8), { y: 1.1, z: 1.7 });
  for (let i = 0; i < 6; i++) model.add(i % 2 ? awningB : awningA, shapes.box(0.86, 0.12, 1.8), { x: -2.15 + i * 0.86, y: 3.3, z: 2.2, rx: -0.45 });
  for (let i = 0; i < 6; i++) model.add([PINK, TEAL, YELLOW, 0x8a48c0, RED, 0x38b060][i], shapes.ball(0.28), { x: -1.6 + i * 0.64, y: 2.25, z: 1.35 });
  for (let i = 0; i < 5; i++) model.add([YELLOW, PINK, TEAL, RED, 0x38b060][i], shapes.ball(0.24), { x: -1.3 + i * 0.64, y: 1.65, z: 1.35 });
  model.add(PURPLE, shapes.box(3.6, 1, 0.2), { y: 4.2, z: 1.4 });
  model.add(BULB, shapes.box(3.2, 0.6, 0.22), { y: 4.2, z: 1.45 }, { glow: true });
  for (const x of [-2.4, 2.4]) model.add(0xf4ecd8, shapes.box(0.2, 3.6, 0.2), { x, y: 1.8, z: 2.9 });
  return model.parts();
}

// Montanha-russa ao fundo: dois cavaletes de treliça e o trilho em arco de um morro, com o carrinho parado no alto.
function coasterHillParts() {
  const model = createModel(), span = 26, height = 22;
  for (const x of [-span / 2, span / 2]) for (const z of [-1.4, 1.4]) {
    model.add(0x6a5a6a, beam([x * 0.85, 0, z * 2.2], [x * 0.55, height * 0.75, z], 0.4));
  }
  for (let y = 4; y < height * 0.7; y += 4) model.add(0x6a5a6a, shapes.box(span * 0.5 * (1 - y / height * 0.6), 0.25, 0.25), { y });
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI, b = (i + 1) / 24 * Math.PI, xa = -Math.cos(a) * span / 2, xb = -Math.cos(b) * span / 2;
    for (const z of [-1.2, 1.2]) model.add(RED, beam([xa, height * 0.45 + Math.sin(a) * height * 0.55, z], [xb, height * 0.45 + Math.sin(b) * height * 0.55, z], 0.35));
    if (i % 2 === 0) model.add(0x3a2a30, shapes.box(0.3, 0.3, 2.8), { x: xa, y: height * 0.45 + Math.sin(a) * height * 0.55 });
    if (i % 3 === 0) model.add(BULB, shapes.box(0.4, 0.4, 0.4), { x: xa, y: height * 0.45 + Math.sin(a) * height * 0.55 + 0.5, z: 1.4 }, { glow: true });
  }
  model.add(YELLOW, shapes.box(3, 1.2, 2), { x: -2, y: height + 0.9 });
  model.add(TEAL, shapes.box(3, 1.2, 2), { x: 1.3, y: height + 0.8, rz: -0.15 });
  return model.parts();
}

// Cabeça de palhaço decorativa na beira, maior que um carro, com chapéu.
function clownDecorParts() {
  const model = createModel();
  model.add(0x5a3a4a, shapes.cyl(1.2, 1.6, 2, 8), { y: 1 });
  model.add(CREAM, shapes.ball(2.6, 1), { y: 4.4 });
  for (const s of [-1, 1]) model.add(0xf07a20, shapes.ball(1.3, 0), { x: s * 2.4, y: 4.8 });
  for (const s of [-1, 1]) model.add(0x1a1020, shapes.box(0.5, 0.7, 0.2), { x: s * 0.9, y: 5.2, z: 2.4 });
  model.add(0xff2020, shapes.ball(0.6, 1), { y: 4.4, z: 2.7 }, { glow: true });
  model.add(RED, shapes.box(2.4, 0.35, 0.3), { y: 3.2, z: 2.35 });
  model.add(0x8a48c0, shapes.cone(1.6, 3.4, 6), { y: 8.2, rz: 0.2 });
  model.add(YELLOW, shapes.ball(0.45, 0), { x: -0.6, y: 10 });
  return model.parts();
}

// Poste de praça com globo de luz e bandeirinha.
function lampParts() {
  const model = createModel();
  model.add(0x2a2030, shapes.cyl(0.14, 0.22, 5.4, 6), { y: 2.7 });
  model.add(0x2a2030, shapes.box(1.4, 0.12, 0.12), { y: 5.2 });
  for (const s of [-1, 1]) model.add(BULB, shapes.ball(0.35, 1), { x: s * 0.7, y: 4.85 }, { glow: true });
  model.add(PINK, shapes.box(0.05, 0.6, 0.9), { y: 4.3, z: 0.45 });
  return model.parts();
}

// Carrinho de pipoca.
function popcornParts() {
  const model = createModel();
  model.add(RED, shapes.box(1.6, 1.1, 1), { y: 0.95 });
  model.add(0xfff0c8, shapes.box(1.4, 0.9, 0.9), { y: 1.95 }, { glow: true });
  model.add(RED, shapes.cone(1.2, 0.6, 4), { y: 2.7, ry: Math.PI / 4 });
  for (const x of [-0.6, 0.6]) model.add(0x1a1a1a, shapes.cyl(0.3, 0.3, 0.15, 8), { x, y: 0.3, z: 0.55, rx: Math.PI / 2 });
  return model.parts();
}

// Carrossel: plataforma, mastro, telhado listrado e cavalinhos que sobem e descem enquanto ele gira.
function buildCarousel(random) {
  const carousel = new THREE.Group(), spinner = new THREE.Group(), base = createModel();
  base.add(0x5a3a4a, shapes.cyl(8, 8.4, 1, 18), { y: 0.5 });
  base.add(YELLOW, shapes.cyl(8.1, 8.1, 0.2, 18), { y: 1.05 });
  carousel.add(base.group(), spinner);
  const top = createModel();
  top.add(0xf4ecd8, shapes.cyl(0.8, 0.8, 7, 10), { y: 4.5 });
  top.add(0xd8a040, shapes.cyl(2.2, 2.2, 5.5, 12), { y: 4.2 });
  top.add(BULB, shapes.torus(7.8, 0.18, 4, 24), { y: 7.6, rx: Math.PI / 2 }, { glow: true });
  top.add(0x2a1a30, shapes.cyl(7.9, 7.9, 0.7, 18), { y: 7.9 });
  top.add(YELLOW, shapes.ball(0.6, 0), { y: 13.4 });
  spinner.add(top.group());
  const roofMap = stripes('#d8343a', '#f4ecd8', 6);
  roofMap.repeat.set(4, 1);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 4.6, 18, 1, true), new THREE.MeshBasicMaterial({ map: roofMap, side: THREE.DoubleSide }));
  roof.position.y = 10.5;
  spinner.add(roof);
  const horses = [];
  const horseColors = [CREAM, 0xf0d8a0, 0xc8a8e0, 0x8ad0e0];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, horse = createModel(), color = horseColors[i % 4];
    horse.add(0xd8c070, shapes.cyl(0.1, 0.1, 6.5, 5), { y: 3.2 });
    horse.add(color, shapes.box(1.8, 0.8, 0.6), { y: 2.4 });
    horse.add(color, shapes.box(0.5, 1.1, 0.5), { x: 0.9, y: 3, rz: -0.4 });
    horse.add(color, shapes.box(0.8, 0.45, 0.45), { x: 1.3, y: 3.4 });
    horse.add(0x3a2a30, shapes.box(0.2, 0.9, 0.5), { x: 0.7, y: 3.4 });   // crina
    for (const x of [-0.6, 0.6]) horse.add(color, shapes.box(0.2, 1, 0.2), { x, y: 1.6, rz: x > 0 ? 0.4 : -0.4 });
    horse.add(RED, shapes.box(0.6, 0.15, 0.7), { y: 2.85 });
    const mesh = horse.group();
    mesh.position.set(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8);
    mesh.rotation.y = -a;
    spinner.add(mesh);
    horses.push({ mesh, phase: random() * 6 });
  }
  return { carousel, spinner, horses };
}

// Torre de queda: coluna de treliça com o anel de assentos que sobe devagar e despenca.
function buildDropTower() {
  const tower = new THREE.Group(), frame = createModel(), height = 46;
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) frame.add(0xb8b0c0, shapes.box(0.3, height, 0.3), { x, y: height / 2, z });
  for (let y = 3; y < height; y += 3) frame.add(0x8a8090, shapes.box(2.7, 0.2, 2.7), { y });
  frame.add(RED, shapes.box(4, 3, 4), { y: height + 1.5 });
  frame.add(0xff3020, shapes.box(0.6, 0.6, 0.6), { y: height + 3.4 }, { glow: true });
  frame.add(0x3a2a40, shapes.cyl(4, 4.6, 2, 12), { y: 1 });
  tower.add(frame.group());
  const ring = createModel();
  ring.add(YELLOW, shapes.cyl(3.6, 3.6, 1.6, 14), {});
  ring.add(0x2a1a30, shapes.cyl(2.6, 2.6, 1.7, 14), {});
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ring.add(BULB, shapes.box(0.3, 0.3, 0.3), { x: Math.cos(a) * 3.7, y: 0.9, z: Math.sin(a) * 3.7 }, { glow: true }); }
  const seats = ring.group();
  tower.add(seats);
  return { tower, seats, height };
}

// Espalha grupos únicos (animados) longe da pista.
function placeGroups(ctx, count, clearance, build) {
  const { bounds, random } = ctx, placed = [];
  for (let n = 0; n < count; n++) {
    for (let tries = 0; tries < 50; tries++) {
      const x = bounds.minX - 60 + random() * (bounds.maxX - bounds.minX + 120), z = bounds.minZ - 60 + random() * (bounds.maxZ - bounds.minZ + 120);
      if (!ctx.spotIsClear(x, z, clearance)) continue;
      const item = build(random);
      const root = item.group ?? item.carousel ?? item.tower;
      root.position.set(x, ctx.heightAt(x, z), z);
      root.rotation.y = random() * Math.PI * 2;
      ctx.group.add(root);
      placed.push(item);
      break;
    }
  }
  return placed;
}

// Boca do palhaço na base da rampa e aro de fogo sobre o vão do salto.
function addJumpShow(ctx) {
  const jump = ctx.layout.epics.find(section => section.type === 'jump');
  if (!jump) return;
  const at = trackAt(jump.start + 4), yaw = Math.atan2(-at.tx, -at.tz), half = 12;
  const mouth = createModel();
  for (const s of [-1, 1]) {
    mouth.add(CREAM, shapes.box(4, 9, 4), { x: s * (half + 1.6), y: 4.5 });               // bochechas
    mouth.add(RED, shapes.box(4.4, 1.2, 4.4), { x: s * (half + 1.6), y: 1.2 });
    mouth.add(0xf07a20, shapes.ball(4.2, 0), { x: s * (half + 4.5), y: 14 });            // cabelo
    mouth.add(0x1a1020, shapes.box(2.4, 3, 0.6), { x: s * 4.5, y: 16, z: 3 });            // olhos
    mouth.add(0x2a60c0, shapes.box(0.6, 3.6, 0.7), { x: s * 4.5, y: 16, z: 3.1, rz: s * 0.3 });
    for (let i = 0; i < 4; i++) mouth.add(CREAM, shapes.box(2.4, 1.4, 1.2), { x: s * (2 + i * 2.6), y: 9.4, z: 2.2 });   // dentes de cima
  }
  mouth.add(CREAM, shapes.box(half * 2 + 7, 13, 5), { y: 16 });                                 // testa e rosto
  mouth.add(RED, shapes.box(half * 2 + 4, 1.6, 5.2), { y: 10 });                                  // lábio de cima
  mouth.add(0xff2020, shapes.ball(2.6, 1), { y: 13.5, z: 3.4 }, { glow: true });                 // nariz
  mouth.add(0x8a48c0, shapes.cone(9, 12, 8), { y: 28.5, rz: 0.15 });                             // chapéu
  mouth.add(YELLOW, shapes.ball(1.6, 0), { x: -1.6, y: 35 });
  for (let i = 0; i < 18; i++) mouth.add(BULB, shapes.box(0.6, 0.6, 0.6), { x: -half - 2 + i * (half * 2 + 4) / 17, y: 8.7, z: 2.8 }, { glow: true });
  const head = mouth.group();
  head.position.set(at.x, at.y, at.z);
  head.rotation.y = yaw;
  ctx.group.add(head);

  // Aro de fogo de pé no meio do vão: o carro voa por dentro dele.
  const [from, to] = jump.gaps[0], middle = trackAt((from + to) / 2), lip = trackAt(from - 1);
  const ring = new THREE.Group(), flame = new THREE.MeshBasicMaterial({ color: 0xff7a20, fog: false }), core = new THREE.MeshBasicMaterial({ color: 0xffe070, fog: false });
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(12, 0.5, 6, 40), solid(0x3a3036)));
  const tongues = [];
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, big = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 5), i % 2 ? flame : core);
    big.position.set(Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0);
    big.rotation.z = a - Math.PI / 2;
    ring.add(big);
    tongues.push(big);
  }
  for (const s of [-1, 1]) ring.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 30, 0.8), solid(0x3a3036)).translateX(s * 13).translateY(-14));
  ring.position.set(middle.x, lip.y + 5, middle.z);
  ring.rotation.y = Math.atan2(-middle.tx, -middle.tz);
  ctx.group.add(ring);
  ctx.onUpdate(time => tongues.forEach((tongue, i) => { tongue.scale.y = 0.7 + 0.5 * Math.abs(Math.sin(time * 9 + i * 1.7)); }));
}

// Arco de chegada: postes listrados de bengala, letreiro roxo cheio de lâmpadas e uma estrela no topo.
function parkGate(g, { postX, span }) {
  const model = createModel();
  for (const s of [-1, 1]) {
    for (let y = 0; y < 10; y++) model.add(y % 2 ? CREAM : RED, shapes.cyl(0.75, 0.75, 1, 10), { x: s * postX, y: y + 0.5 });
    model.add(YELLOW, shapes.ball(1.1, 1), { x: s * postX, y: 10.6 });
    model.add(PINK, shapes.box(0.08, 1.4, 2.2), { x: s * postX, y: 12.2, z: 1.1 });
  }
  model.add(PURPLE, shapes.box(span + 1, 2.6, 0.8), { y: 9.4 });
  model.add(0x5a2a7a, shapes.box(span - 2, 1.4, 0.9), { y: 9.4 });
  for (let x = -span / 2; x <= span / 2; x += 1.2) { model.add(BULB, shapes.box(0.4, 0.4, 0.4), { x, y: 10.8, z: 0.5 }, { glow: true }); model.add(BULB, shapes.box(0.4, 0.4, 0.4), { x, y: 8, z: 0.5 }, { glow: true }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; model.add(YELLOW, shapes.box(0.9, 3, 0.5), { y: 13.4 + Math.cos(a) * 0.9, x: Math.sin(a) * 0.9, rz: -a }, { glow: true }); }
  g.add(model.group());
}

export const AMUSEMENT_PARK = {
  id: 'amusementPark', name: 'PARQUE DE DIVERSOES', music: 'neonTokyo',
  challenge: ['RODA-GIGANTE: AS CABINES VARREM A PISTA, ESCOLHA A FAIXA', 'TRES CURVAS FECHADAS EM S ENTRE AS BARRACAS: EMENDE O DRIFT'],
  sky: 0x1c0c26, fog: [16, 210], cabinTint: 0xd8b4ec,
  night: true,                                       // faróis acesos: o parque só tem a luz das lâmpadas
  // Muitas curvas médias entre as barracas e três fechadas.
  shape: { wiggle: 0.26, targetLength: 2300, relief: 8, hillScale: 150, sharpCurves: 3, harmonics: [[2, 0.6], [3, 0.5], [6, 0.2]], stretch: [1.15, 0.9] },
  surface: { grip: 1.05, side: 1.02, offroad: 1.5 },
  layout: {
    wheel: { count: 1, period: 24 },
    twist: true,                                     // o loop coberto da montanha-russa
    jump: { fallLabel: 'CAIU NO LAGO DOS CISNES', below: 3 },
    dark: {                                          // trem fantasma: só as bordas e os sustos brilham
      length: [130, 170], fog: [0, 4], pulse: true, glowEdges: [0xf0c030, 0xe84a90],
      style: { wall: '#0c0610', speckle: ['#1a0c1e', '#060308'], rib: 0x1a0c1e, portal: 0xe84a90, lines: [] },
    },
    boosts: { count: 2, half: 2.6 },
    hazards: [{ kind: 'bumperCars', count: 2 }, { kind: 'teacupSpin', count: 1 }, { kind: 'clownHeads', count: 1 }],
    tunnels: { count: 1, length: [70, 110] },
  },
  ground: {
    base: [36, 22, 44], variation: 10,
    // Grama pisada, pipoca e confete.
    paint(ctx) {
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#f0c030', '#e84a90', '#2aa0b0', '#f4ecd8'][i % 4]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
      ctx.fillStyle = 'rgba(20,10,24,.5)'; for (let i = 0; i < 30; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
    },
  },
  // Calçadão de tábuas do parque (nada de asfalto): tábuas atravessadas com frestas e pregos, cada uma num tom, faixa
  // de circo listrada pintada nas beiras, estrelas amarelas no meio no lugar da faixa e confete, pipoca e ingresso
  // caídos pelo chão.
  road: {
    base: [118, 74, 50], variation: 6, edge: null, center: null,
    paint(ctx) {
      for (let y = 0; y < 64; y += 8) {
        const tone = 0.72 + Math.random() * 0.32, shift = Math.random() * 64 | 0;
        ctx.fillStyle = `rgba(${tone > 0.9 ? '255,220,170' : '40,20,16'},${Math.abs(tone - 0.88) * 1.4})`; ctx.fillRect(0, y, 64, 8);
        ctx.fillStyle = '#2a160e'; ctx.fillRect(0, y + 7, 64, 1);                                  // fresta entre as tábuas
        ctx.fillStyle = '#3a2216'; ctx.fillRect(shift, y, 1, 7);                                   // emenda da tábua
        ctx.fillStyle = 'rgba(60,34,22,.5)'; for (let k = 0; k < 3; k++) ctx.fillRect(Math.random() * 64, y + 2 + Math.random() * 4, 6 + Math.random() * 10, 1);   // veio da madeira
        ctx.fillStyle = '#c8c0b0'; ctx.fillRect(shift + 2, y + 2, 1, 1); ctx.fillRect(shift + 2, y + 5, 1, 1); ctx.fillRect((shift + 33) % 64, y + 3, 1, 1);   // pregos
      }
      // Faixa de circo nas beiras: listras vermelhas e creme na diagonal.
      for (const x0 of [1, 57]) for (let y = 0; y < 64; y += 4) { ctx.fillStyle = (y / 4) % 2 ? '#f4ecd8' : '#d8343a'; ctx.fillRect(x0, y, 6, 4); }
      // Estrelas amarelas no meio, no lugar da faixa.
      ctx.fillStyle = '#f0c030';
      for (const y of [10, 42]) { ctx.fillRect(30, y, 4, 4); ctx.fillRect(31, y - 2, 2, 8); ctx.fillRect(28, y + 1, 8, 2); }
      for (let i = 0; i < 30; i++) { ctx.fillStyle = ['#f0c030', '#e84a90', '#2aa0b0', '#8a48c0', '#38b060'][i % 5]; ctx.fillRect(8 + Math.random() * 48, Math.random() * 64, 1, 1); }   // confete
      ctx.fillStyle = '#fff4d8'; for (let i = 0; i < 7; i++) ctx.fillRect(8 + Math.random() * 48, Math.random() * 64, 2, 1);   // pipoca
      ctx.fillStyle = '#e84a90'; ctx.fillRect(18, 26, 5, 3); ctx.fillStyle = '#fff4d8'; ctx.fillRect(19, 27, 1, 1); ctx.fillRect(21, 27, 1, 1);   // ingresso rasgado
    },
  },
  // Beira de letreiro de parque: friso roxo com lâmpadas amarelas e vermelhas.
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#2a1438'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#f0c030'; ctx.fillRect(0, 0, n, 1); ctx.fillRect(0, n - 1, n, 1);
      for (const [y, color] of [[2, '#ffe080'], [10, '#ff5040']]) { ctx.fillStyle = color; ctx.fillRect(5, y, 5, 4); ctx.fillStyle = '#fffff0'; ctx.fillRect(6, y + 1, 2, 1); }
    },
  },
  gantry: parkGate,
  tunnel: { wall: '#2a1438', speckle: ['#3a1c4a', '#1a0c24', '#4a2a5a'], rib: 0xf0c030, portal: 0xd8343a, lines: [{ angle: 0.45, width: 0.035, color: 0xffe080 }, { angle: Math.PI - 0.45, width: 0.035, color: 0xffe080 }] },
  // Sem cerca: barracas, postes e lâmpadas encostam na pista (o limite de colisão continua no mesmo lugar).
  wall: null,
  epic: {
    ramp: { stone: [0x5a2a6a, 0x6a3a7a, 0x4a2058, 0x7a4a8a], mortar: 0x1a0c24, moss: [0xf0c030, 0xe84a90] },
    abyss: 0x1a6a7a, glow: true, edge: '#f0c030',
    // Loop da montanha-russa: parede roxa de treliça, costelas vermelhas e duas fileiras de lâmpadas como trilhos.
    tube: { wall: '#2a1438', speckle: ['#4a2a5a', '#1a0c24'], rib: 0xd8343a, portal: 0xf0c030, lines: [{ angle: 1.2, width: 0.03, color: 0xffe080 }, { angle: 1.94, width: 0.03, color: 0xffe080 }, { angle: 4.2, width: 0.05, color: 0xe84a90 }, { angle: 5.2, width: 0.05, color: 0x2aa0b0 }] },
  },
  // Vaga-lumes e brilho de confete flutuando no ar parado da noite.
  weather: { count: 180, size: 2, fall: 0.3, sway: 1.6, swaySpeed: 1.2, colors: [0xffe080, 0xe84a90, 0x80e0ff] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#06020a'], [0.5, '#1c0c26'], [0.85, '#5a2a5a'], [1, '#1c0c26']]);
    paintStars(ctx, w, h, '#f0e0ff', 90);
    // Lua cheia baixa.
    ctx.fillStyle = '#f0e8d0'; ctx.beginPath(); ctx.arc(w * 0.78, h * 0.18, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,190,170,.6)'; ctx.fillRect(w * 0.78 - 4, h * 0.18 - 3, 3, 3); ctx.fillRect(w * 0.78 + 5, h * 0.18 + 2, 4, 2);
    // Fogos de artifício estourando.
    for (let f = 0; f < 6; f++) {
      const cx = Math.random() * w, cy = h * (0.12 + Math.random() * 0.22), color = ['#ffe080', '#e84a90', '#80e0ff', '#a0ff80'][f % 4], radius = 8 + Math.random() * 10;
      ctx.fillStyle = color;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; for (let r = radius * 0.4; r < radius; r += 2) ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r + r * 0.08, 1, 1); }
    }
    // Silhuetas do parque no horizonte: tendas, montanha-russa, torre de queda e outra roda-gigante.
    const base = h / 2;
    ctx.fillStyle = '#12081a';
    for (let x = 0; x < w; x += 70 + Math.random() * 90) {
      const kind = Math.floor(Math.random() * 4), size = 0.6 + Math.random() * 0.6;
      if (kind === 0) { ctx.beginPath(); ctx.moveTo(x - 22 * size, base); ctx.lineTo(x, base - 28 * size); ctx.lineTo(x + 22 * size, base); ctx.fill(); }
      else if (kind === 1) for (let i = 0; i < 60; i++) ctx.fillRect(x + i, base - Math.abs(Math.sin(i / 60 * Math.PI * 2)) * 30 * size - 6, 2, 2);
      else if (kind === 2) { ctx.fillRect(x, base - 60 * size, 3, 60 * size); ctx.fillStyle = '#ff3020'; ctx.fillRect(x, base - 62 * size, 3, 2); ctx.fillStyle = '#12081a'; }
      else { ctx.strokeStyle = '#12081a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, base - 26 * size, 22 * size, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(255,224,128,.7)'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.fillRect(x + Math.cos(a) * 22 * size, base - 26 * size + Math.sin(a) * 22 * size, 2, 2); } ctx.fillStyle = '#12081a'; }
    }
    ctx.fillRect(0, base - 4, w, 6);
    ctx.fillStyle = 'rgba(255,224,128,.8)';
    for (let i = 0; i < 160; i++) ctx.fillRect(Math.random() * w, base - 4 - Math.random() * 10, 1, 1);
  },

  addProps(ctx) {
    // Tendas de circo grandes, em três combinações de cores.
    for (const [a, b] of [['#d8343a', '#f4ecd8'], ['#2a60c0', '#f0c030'], ['#8a48c0', '#f4ecd8']]) {
      scatter(ctx, { count: 6, clearance: 34, sizeOf: random => 0.8 + random() * 0.6, parts: tentParts(a, b) });
    }
    // Montanhas-russas e torres ao fundo.
    scatter(ctx, { count: 10, clearance: 40, sizeOf: random => [0.9 + random() * 0.4, 0.8 + random() * 0.6, 1], parts: coasterHillParts() });

    // Barracas de jogos coladas na beira, em três estilos.
    for (const [a, b, body] of [[RED, CREAM, 0x3a2a5a], [TEAL, YELLOW, 0x5a2a3a], [PINK, CREAM, 0x2a3a5a]]) {
      nearRoad(ctx, { count: 34, from: EDGE + 3, to: EDGE + 12, parts: stallParts(a, b, body) });
    }
    nearRoad(ctx, { count: 14, from: EDGE + 4, to: EDGE + 14, sizeOf: random => 0.9 + random() * 0.4, parts: clownDecorParts() });
    nearRoad(ctx, { count: 30, from: EDGE + 2, to: EDGE + 8, parts: popcornParts() });
    alongRoad(ctx, { every: 26, offset: EDGE + 1.6, parts: lampParts() });

    // Balões soltos flutuando acima da pista.
    const balloon = new THREE.SphereGeometry(0.7, 8, 6);
    balloon.scale(1, 1.2, 1);
    const string = new THREE.BoxGeometry(0.03, 2, 0.03);
    string.translate(0, -1.6, 0);
    overRoad(ctx, { count: 50, height: [9, 24], lateral: 18, parts: [{ geometry: balloon, material: solid(0xffffff), colorOf: pickFrom([RED, YELLOW, PINK, TEAL, 0x8a48c0]) }, { geometry: string, material: solid(0xd8d0c0) }] });

    // Varais de lâmpadas atravessando a pista, com bandeirinhas.
    const lamps = [];
    acrossRoad(ctx, {
      every: 70,
      build: random => {
        const arch = archFrame({ height: 8.5, post: 0x2a1438, beam: 0x2a1438 });
        for (let x = -12; x <= 12; x += 1.5) {
          const y = 8 - Math.cos(x / 12 * Math.PI / 2) * 1.6, bulb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: BULB, fog: false }));
          bulb.position.set(x, y, 0);
          arch.add(bulb);
          lamps.push({ mesh: bulb, phase: random() });
          const flag = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 3), solid(pickFrom([RED, YELLOW, PINK, TEAL])(random)));
          flag.position.set(x + 0.75, y - 0.3, 0);
          flag.rotation.x = Math.PI;
          arch.add(flag);
        }
        return arch;
      },
    });
    ctx.onUpdate(time => { for (const { mesh, phase } of lamps) mesh.visible = (time * 2 + phase) % 1 > 0.08; });   // algumas lâmpadas falham

    // Carrosséis girando vazios e torres de queda que sobem e despencam.
    const carousels = placeGroups(ctx, 4, 30, buildCarousel);
    const towers = placeGroups(ctx, 3, 32, () => buildDropTower());
    ctx.onUpdate(time => {
      for (const { spinner, horses } of carousels) {
        spinner.rotation.y = time * 0.45;
        for (const { mesh, phase } of horses) mesh.position.y = Math.sin(time * 2 + phase) * 0.6;
      }
      towers.forEach(({ seats, height }, i) => {
        const cycle = (time / 9 + i * 0.37) % 1;
        seats.position.y = cycle < 0.7 ? 3 + (height - 6) * (cycle / 0.7) : 3 + (height - 6) * (1 - ((cycle - 0.7) / 0.3) ** 2);
      });
    });

    addJumpShow(ctx);
  },
};

