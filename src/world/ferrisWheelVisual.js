import * as THREE from 'three';
import { TRACK_WIDTH } from '../config.js';
import { WHEEL, gondolaAt, wheelAngle } from '../game/ferrisWheelMotion.js';
import { raceClock, trackAt } from './track.js';
import { pixelTexture } from './textures.js';
import { beam, createModel, shapes } from './meshKit.js';

// Roda-gigante do Parque de Diversões (a regra fica em game/ferrisWheel.js). No grupo da roda, x é o lado da pista
// (positivo à direita), y é para cima e z aponta para trás (o carro vem do +z). A roda gira em volta do eixo z:
// dois aros de treliça, raios, cubo com a cara do palhaço e um anel de lâmpadas que correm. As cabines ficam fora
// do rotor e só mudam de lugar, sempre de pé. Dois cavaletes em A, um na frente e outro atrás da roda, apoiam o eixo
// com os pés fora da pista.

const R = WHEEL.radius, GAP = WHEEL.rimGap, LEG_SPREAD = 24, FRAME_Z = 4.2, BURY = 5;
const SPOKES = WHEEL.gondolas * 2, BULBS = 96;
const CABIN_COLORS = [0xd8343a, 0xf0b828, 0x2aa0b0, 0x8a48c0, 0xe8702a, 0x38b060, 0xe84a90];
const STEEL = 0xd8d0c0, STEEL_DARK = 0x6a5a6a, BULB_A = 0xfff0a0, BULB_B = 0xff5040;

// Rosto de palhaço pintado no disco do cubo.
function clownFace() {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), dot = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  dot(16, 16, 16, '#f4ecd8');
  for (let a = 0; a < 12; a++) { ctx.fillStyle = a % 2 ? '#d8343a' : '#f0b828'; ctx.beginPath(); ctx.moveTo(16, 16); ctx.arc(16, 16, 16, a / 12 * Math.PI * 2, (a + 1) / 12 * Math.PI * 2); ctx.fill(); }
  dot(16, 16, 11, '#f4ecd8');
  dot(11, 13, 2.6, '#1a1020'); dot(21, 13, 2.6, '#1a1020');
  dot(11, 12, 0.9, '#ffffff'); dot(21, 12, 0.9, '#ffffff');
  dot(16, 17, 2.8, '#e02020');
  ctx.strokeStyle = '#a01020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(16, 18, 6, 0.2, Math.PI - 0.2); ctx.stroke();
  return pixelTexture(canvas);
}

// Faixa zebrada atravessando a pista embaixo da roda: o aviso de onde as cabines passam.
function stripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32; canvas.height = 8;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < 32; x += 8) { ctx.fillStyle = '#f0d030'; ctx.fillRect(x, 0, 4, 8); ctx.fillStyle = '#1a1418'; ctx.fillRect(x + 4, 0, 4, 8); }
  const texture = pixelTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function buildRotor() {
  const rotor = new THREE.Group(), model = createModel();
  for (const z of [-GAP, GAP]) {
    model.add(STEEL, shapes.torus(R, 0.38, 6, 96), { z });
    model.add(STEEL, shapes.torus(R - 2.2, 0.22, 5, 80), { z });
    model.add(STEEL_DARK, shapes.torus(R * 0.32, 0.3, 5, 40), { z });
    // Treliça entre o aro de fora e o de dentro: zigue-zague.
    for (let i = 0; i < 64; i++) {
      const a = i / 64 * Math.PI * 2, b = (i + 1) / 64 * Math.PI * 2;
      model.add(STEEL, beam([Math.sin(a) * R, -Math.cos(a) * R, z], [Math.sin(b) * (R - 2.2), -Math.cos(b) * (R - 2.2), z], 0.16));
    }
    // Raios do anel de dentro até o aro.
    for (let i = 0; i < SPOKES; i++) {
      const a = (i + 0.5) / SPOKES * Math.PI * 2;
      model.add(STEEL, beam([Math.sin(a) * R * 0.32, -Math.cos(a) * R * 0.32, z], [Math.sin(a) * R, -Math.cos(a) * R, z], 0.22));
    }
    // Do cubo ao anel de dentro.
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      model.add(STEEL_DARK, beam([Math.sin(a) * 2, -Math.cos(a) * 2, z * 1.3], [Math.sin(a) * R * 0.32, -Math.cos(a) * R * 0.32, z], 0.4));
    }
  }
  // Eixo de cada cabine, ligando os dois aros.
  for (let k = 0; k < WHEEL.gondolas; k++) {
    const a = k / WHEEL.gondolas * Math.PI * 2;
    model.add(STEEL_DARK, shapes.cyl(0.22, 0.22, GAP * 2 + 0.6, 6), { x: Math.sin(a) * R, y: -Math.cos(a) * R, rx: Math.PI / 2 });
  }
  // Cubo: tambor grande no sentido do eixo.
  model.add(STEEL_DARK, shapes.cyl(2.6, 2.6, GAP * 2 + 2.6, 16), { rx: Math.PI / 2 });
  model.add(0xd8343a, shapes.cyl(2.9, 2.9, 0.4, 16), { z: GAP + 1.4, rx: Math.PI / 2 });
  model.add(0xd8343a, shapes.cyl(2.9, 2.9, 0.4, 16), { z: -GAP - 1.4, rx: Math.PI / 2 });
  rotor.add(model.group());

  // Disco com a cara do palhaço nos dois lados do cubo.
  const face = new THREE.MeshBasicMaterial({ map: clownFace(), fog: false });
  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 20), face);
    disc.position.z = side * (GAP + 1.65);
    disc.rotation.y = side > 0 ? 0 : Math.PI;
    rotor.add(disc);
  }

  // Lâmpadas no aro de fora, nos dois lados, em duas cores que se alternam (parece que correm).
  const bulb = new THREE.BoxGeometry(0.5, 0.5, 0.5), sets = [];
  for (const color of [BULB_A, BULB_B]) {
    const material = new THREE.MeshBasicMaterial({ color, fog: false }), mesh = new THREE.InstancedMesh(bulb, material, BULBS);
    sets.push({ mesh, material });
    rotor.add(mesh);
  }
  const m = new THREE.Matrix4(), counts = [0, 0];
  for (let i = 0; i < BULBS; i++) {
    const a = i / BULBS * Math.PI * 2, set = i % 2, z = (i % 4 < 2 ? 1 : -1) * (GAP + 0.3);
    m.makeTranslation(Math.sin(a) * (R + 0.5), -Math.cos(a) * (R + 0.5), z);
    sets[set].mesh.setMatrixAt(counts[set]++, m);
  }
  sets.forEach((set, i) => { set.mesh.count = counts[i]; });
  return { rotor, bulbs: sets };
}

// Cabine: pino no topo (origem), haste, telhado de pirâmide com bandeirinha, janelas abertas e casco pintado.
function buildCabin(color) {
  const model = createModel(), h = WHEEL.hang, w = WHEEL.cabinHalf * 2, d = WHEEL.cabinDepth * 2;
  model.add(STEEL_DARK, shapes.box(0.2, 1.3, 0.2), { y: -0.65 });
  model.add(STEEL_DARK, shapes.box(1.4, 0.18, 0.18), { y: -1.25 });
  model.add(color, shapes.cone(1.85, 0.9, 4), { y: -1.75, ry: Math.PI / 4 });
  model.add(0xf4ecd8, shapes.box(w + 0.15, 0.2, d + 0.15), { y: -2.25 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) model.add(0xf4ecd8, shapes.box(0.16, 0.95, 0.16), { x: sx * (w / 2 - 0.08), y: -2.8, z: sz * (d / 2 - 0.08) });
  model.add(color, shapes.box(w, 1.0, d), { y: -h + 0.9 });
  model.add(0xf4ecd8, shapes.box(w + 0.04, 0.22, d + 0.04), { y: -h + 1.25 });   // friso claro
  model.add(0x3a2a30, shapes.box(w + 0.1, 0.4, d + 0.1), { y: -h + 0.2 });       // saia escura
  model.add(0x2a1a24, shapes.box(w - 0.3, 0.6, d - 0.3), { y: -3.0 });           // banco e gente sombra lá dentro
  model.add(0xf0d030, shapes.box(0.05, 0.5, 0.6), { y: -1.05, z: 0.3 });         // bandeirinha
  model.add(0xfff0a0, shapes.box(0.32, 0.32, 0.32), { y: -2.1, z: d / 2 + 0.05 }, { glow: true });
  model.add(0xfff0a0, shapes.box(0.32, 0.32, 0.32), { y: -2.1, z: -d / 2 - 0.05 }, { glow: true });
  return model.group();
}

// Cavaletes em A (frente e trás), base de concreto, cabine de comando e varais de lâmpadas.
function buildFrame(lean) {
  const model = createModel(), hub = WHEEL.hub, legX = y => LEG_SPREAD * (1 - y / hub);
  for (const z of [-FRAME_Z, FRAME_Z]) {
    for (const side of [-1, 1]) {
      const foot = [side * LEG_SPREAD * (1 + BURY / hub), -BURY, z];
      model.add(0xb83a40, beam([0, hub, z * 0.55], foot, 1.1, 0.9));
      model.add(0xb83a40, beam([side * 1.2, hub - 2, z * 0.6], [foot[0] + side * 1.6, -BURY, z], 0.5, 0.5));
      model.add(0x8a8a90, shapes.box(4, 2.4, 3.6), { x: side * LEG_SPREAD, y: -0.2, z });
    }
    // Travessas altas (longe dos carros) e diagonais entre as pernas.
    for (const y of [12, 20, 27]) model.add(0xb83a40, shapes.box(legX(y) * 2, 0.5, 0.5), { y, z });
    for (const [y0, y1] of [[12, 20], [20, 27]]) for (const side of [-1, 1]) model.add(0xb83a40, beam([side * legX(y0), y0, z], [-side * legX(y1) * 0.1, y1, z], 0.3));
  }
  // Mancal do eixo no alto, ligando os dois cavaletes.
  model.add(STEEL_DARK, shapes.cyl(1.3, 1.3, FRAME_Z * 2 + 1, 10), { y: hub, rx: Math.PI / 2 });
  // Cabine de comando ao pé do cavalete, fora da pista, com toldo listrado.
  const booth = lean * (LEG_SPREAD + 5);
  model.add(0x2a6a8a, shapes.box(4, 3, 3), { x: booth, y: 1.5, z: 8 });
  model.add(0xf4ecd8, shapes.box(4.6, 0.3, 3.6), { x: booth, y: 3.1, z: 8 });
  for (let i = 0; i < 4; i++) model.add(i % 2 ? 0xd8343a : 0xf4ecd8, shapes.box(1.15, 0.12, 1.4), { x: booth - 1.7 + i * 1.15, y: 3.0, z: 6.2, rx: -0.5 });
  model.add(0xfff0a0, shapes.box(2.4, 0.9, 0.1), { x: booth, y: 2, z: 6.45 }, { glow: true });
  return model.group();
}

// Varais de lâmpadas do alto do cavalete até postes no chão, dos dois lados.
function lightStrings(group) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffd080, fog: false }), bulb = new THREE.BoxGeometry(0.35, 0.35, 0.35);
  const wire = new THREE.MeshBasicMaterial({ color: 0x2a2028 });
  for (const side of [-1, 1]) for (const z of [-FRAME_Z - 6, FRAME_Z + 6]) {
    const from = new THREE.Vector3(side * 3, WHEEL.hub - 3, Math.sign(z) * FRAME_Z), to = new THREE.Vector3(side * (LEG_SPREAD + 10), 6, z);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7, 0.3), wire);
    pole.position.set(to.x, 2.5, to.z);
    group.add(pole);
    for (let i = 1; i < 18; i++) {
      const u = i / 18, sag = Math.sin(u * Math.PI) * 4, mesh = new THREE.Mesh(bulb, material);
      mesh.position.lerpVectors(from, to, u).y -= sag;
      group.add(mesh);
    }
  }
}

export function buildFerrisWheels(group, layout, onUpdate) {
  for (const wheel of layout.wheels ?? []) {
    const t = trackAt(wheel.dist), root = new THREE.Group();
    root.position.set(t.x, t.y, t.z);
    root.rotation.y = Math.atan2(-t.tx, -t.tz);
    group.add(root);

    const { rotor, bulbs } = buildRotor();
    rotor.position.y = WHEEL.hub;
    root.add(rotor, buildFrame(wheel.dir));
    lightStrings(root);

    const strip = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH + 2, WHEEL.cabinDepth * 2 + 1.6), new THREE.MeshBasicMaterial({ map: stripeTexture(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    strip.material.map.repeat.set((TRACK_WIDTH + 2) / 4, 1);
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.12;
    root.add(strip);

    const cabins = Array.from({ length: WHEEL.gondolas }, (_, k) => {
      const cabin = buildCabin(CABIN_COLORS[k % CABIN_COLORS.length]);
      root.add(cabin);
      return cabin;
    });
    const spot = {};
    onUpdate(time => {
      const clock = raceClock.time;
      rotor.rotation.z = wheelAngle(wheel, clock);
      cabins.forEach((cabin, k) => {
        gondolaAt(wheel, k, clock, spot);
        cabin.position.set(spot.lateral, spot.pivot, 0);
        cabin.rotation.z = -spot.sweep * 0.025;     // balança um pouco para o lado em que anda
      });
      const flip = Math.floor(time * 5) % 2;
      bulbs[0].material.color.setHex(flip ? BULB_A : BULB_B);
      bulbs[1].material.color.setHex(flip ? BULB_B : BULB_A);
    });
  }
}
