import * as THREE from 'three';
import { paintGradient, paintSilhouette } from './atmosphere.js';
import { pixelTexture, surfaceTexture } from './textures.js';

// O Coliseu: mapa do modo de combate. Um disco de areia, o muro do pódio com os portões das feras, a arquibancada
// em degraus com a torcida e, por fora, a fachada de arcos, inteira de um lado e arruinada do outro.

export const ARENA_RADIUS = 60;                      // até onde o centro do carro vai: todos se enxergam de qualquer ponto
const CAR_HALF_WIDTH = 1.05;
const WALL_RADIUS = ARENA_RADIUS + CAR_HALF_WIDTH, WALL_HEIGHT = 3.6;
const SEGMENTS = 64, TIERS = 5, TIER_DEPTH = 4, TIER_RISE = 2.4;
const STANDS_RADIUS = WALL_RADIUS + 1.2, FACADE_RADIUS = STANDS_RADIUS + TIERS * TIER_DEPTH + 2;
const LEVEL_HEIGHT = 7;
const GROUND_HALF = 130, SAND_TILE = 12;

const solid = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, ...extra });

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Parede de blocos de pedra, com juntas alternadas e manchas.
function stones(ctx, width, height, base, mortar, blockW, blockH, random) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  for (let row = 0; row * blockH < height; row++) {
    for (let x = -(row % 2) * blockW / 2; x < width; x += blockW) {
      const shade = random();
      ctx.fillStyle = shade < 0.3 ? 'rgba(80,48,24,.18)' : shade > 0.75 ? 'rgba(255,236,200,.16)' : 'rgba(0,0,0,0)';
      ctx.fillRect(x, row * blockH, blockW, blockH);
      ctx.fillStyle = mortar;
      ctx.fillRect(x, row * blockH, 1, blockH);
    }
    ctx.fillStyle = mortar;
    ctx.fillRect(0, row * blockH, width, 1);
  }
}

// Um vão da fachada: duas pilastras, o arco recortado (dá para ver o céu) e a cornija em cima.
function archTexture(random) {
  return canvasTexture(64, 64, (ctx, w, h) => {
    stones(ctx, w, h, '#c8a878', '#8a6a46', 16, 8, random);
    ctx.fillStyle = '#a07e54';
    ctx.beginPath(); ctx.arc(32, 28, 22, Math.PI, 0); ctx.lineTo(54, 64); ctx.lineTo(10, 64); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(32, 28, 18, Math.PI, 0); ctx.lineTo(50, 64); ctx.lineTo(14, 64); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#d8bc8c';
    ctx.fillRect(0, 0, 5, h); ctx.fillRect(w - 5, 0, 5, h); ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(0, 6, w, 2); ctx.fillRect(4, 8, 1, h); ctx.fillRect(w - 5, 8, 1, h);
  });
}

// O ático, último andar: parede cheia com janelas pequenas.
function atticTexture(random) {
  return canvasTexture(64, 64, (ctx, w, h) => {
    stones(ctx, w, h, '#bc9a6c', '#86643f', 16, 8, random);
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(26, 22, 12, 16);
    ctx.fillStyle = '#d8bc8c';
    ctx.fillRect(0, 0, 4, h); ctx.fillRect(w - 4, 0, 4, h); ctx.fillRect(0, 0, w, 6); ctx.fillRect(24, 20, 16, 2);
  });
}

// Muro do pódio (o que os carros encostam): blocos, friso vermelho e, a cada trecho, um portão de ferro.
function wallTexture(random, gate) {
  return canvasTexture(64, 32, (ctx, w, h) => {
    stones(ctx, w, h, '#b89066', '#7a5636', 16, 7, random);
    ctx.fillStyle = '#e0c898'; ctx.fillRect(0, 0, w, 4);
    ctx.fillStyle = '#9a2c1c'; ctx.fillRect(0, 4, w, 4);
    ctx.fillStyle = '#e8b848'; for (let x = 2; x < w; x += 8) ctx.fillRect(x, 5, 3, 2);
    ctx.fillStyle = '#5a3c24'; ctx.fillRect(0, h - 3, w, 3);
    if (!gate) return;
    ctx.fillStyle = '#1c1008';
    ctx.beginPath(); ctx.arc(32, 21, 14, Math.PI, 0); ctx.lineTo(46, h); ctx.lineTo(18, h); ctx.fill();
    ctx.fillStyle = '#6a6460';
    for (let x = 21; x < 45; x += 5) ctx.fillRect(x, 10, 2, h);
    ctx.fillRect(18, 22, 28, 2);
  });
}

// Faixa curva de um ângulo ao outro, com a textura repetida uma vez por segmento. Um arquinho por vão.
function band(geometryParts, material, group) {
  const positions = [], uvs = [], index = [];
  geometryParts.forEach(({ i, r0, y0, r1, y1 }) => {
    const a = i / SEGMENTS * Math.PI * 2, b = (i + 1) / SEGMENTS * Math.PI * 2, base = positions.length / 3;
    positions.push(Math.cos(a) * r0, y0, Math.sin(a) * r0, Math.cos(b) * r0, y0, Math.sin(b) * r0,
      Math.cos(a) * r1, y1, Math.sin(a) * r1, Math.cos(b) * r1, y1, Math.sin(b) * r1);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
  return mesh;
}

const ring = (r0, y0, r1, y1, only = () => true) => Array.from({ length: SEGMENTS }, (_, i) => ({ i, r0, y0, r1, y1 })).filter(part => only(part.i));

// Andares da fachada em cada vão: quatro na metade preservada, caindo para dois no lado em ruínas.
function levelsAt(i) {
  if (i < 30) return 4;
  if (i < 34 || i > 59) return 3;
  return 2;
}

function addSand(group, random) {
  const texture = surfaceTexture({ base: [198, 160, 104], variation: 14 });
  const ctx = texture.image.getContext('2d');
  ctx.fillStyle = 'rgba(120,84,48,.28)';
  for (let i = 0; i < 70; i++) ctx.fillRect(Math.floor(random() * 64), Math.floor(random() * 64), 1 + Math.floor(random() * 3), 1);
  texture.needsUpdate = true;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(GROUND_HALF * 2 / SAND_TILE, GROUND_HALF * 2 / SAND_TILE);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_HALF * 2, GROUND_HALF * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture }));
  group.add(floor);
  // Anéis e a marca central pintados na areia: dão noção de distância e de velocidade no meio do vazio.
  const mark = solid(0x8a5c34, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const radius of [7, 28, 46]) group.add(new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.8, 64).rotateX(-Math.PI / 2).translate(0, 0.02, 0), mark));
  for (const turn of [0, Math.PI / 2]) group.add(new THREE.Mesh(new THREE.PlaneGeometry(12, 0.8).rotateX(-Math.PI / 2).rotateY(turn).translate(0, 0.03, 0), mark));
}

function addCrowd(group, random, onUpdate) {
  const seats = [];
  for (let tier = 0; tier < TIERS; tier++) {
    const radius = STANDS_RADIUS + tier * TIER_DEPTH + TIER_DEPTH / 2, y = WALL_HEIGHT + (tier + 1) * TIER_RISE;
    const count = Math.floor(Math.PI * 2 * radius / 1.9);
    for (let i = 0; i < count; i++) {
      if (random() < 0.3) continue;
      const angle = i / count * Math.PI * 2;
      seats.push({ x: Math.cos(angle) * radius, y: y + 0.55, z: Math.sin(angle) * radius, angle });
    }
  }
  const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff }), seats.length);
  const colors = [0xe8dcc0, 0xa83020, 0xc8802c, 0x6a4a80, 0x3a6a50, 0xd8c8a0, 0x7a2418];
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  seats.forEach((seat, i) => {
    crowd.setMatrixAt(i, matrix.makeTranslation(seat.x, seat.y, seat.z));
    crowd.setColorAt(i, tint.setHex(colors[Math.floor(random() * colors.length)]));
  });
  crowd.frustumCulled = false;
  group.add(crowd);
  // A torcida levanta em ondas que correm em volta da arena, alguns lugares por quadro.
  let next = 0;
  const SLICE = 140;
  onUpdate(time => {
    for (let k = 0; k < SLICE && k < seats.length; k++, next = (next + 1) % seats.length) {
      const seat = seats[next], wave = Math.max(0, Math.sin(seat.angle * 3 - time * 2.4)) ** 4;
      crowd.setMatrixAt(next, matrix.makeTranslation(seat.x, seat.y + wave * 0.9, seat.z));
    }
    crowd.instanceMatrix.needsUpdate = true;
  });
}

// Estandartes vermelhos no alto do muro e braseiros acesos entre eles.
function addBanners(group, onUpdate) {
  const cloth = solid(0xa02818), trim = solid(0xe8b848), pole = solid(0x4a3220), bronze = solid(0x7a5420);
  const flames = [];
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2, at = new THREE.Group();
    at.position.set(Math.cos(angle) * (WALL_RADIUS + 0.4), WALL_HEIGHT, Math.sin(angle) * (WALL_RADIUS + 0.4));
    at.rotation.y = -angle - Math.PI / 2;
    const add = (w, h, d, y, material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.y = y;
      at.add(mesh);
      return mesh;
    };
    if (i % 2) {
      add(0.25, 6, 0.25, 3, pole);
      add(2.4, 3.2, 0.12, 4, cloth);
      add(2.8, 0.3, 0.3, 5.7, trim);
      add(1, 1, 0.16, 4.1, trim);
    } else {
      add(0.5, 1.4, 0.5, 0.7, pole);
      add(1.5, 0.5, 1.5, 1.6, bronze);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 5), solid(0xff8a20, { fog: false }));
      flame.position.y = 2.6;
      at.add(flame);
      flames.push(flame);
    }
    group.add(at);
  }
  onUpdate(time => flames.forEach((flame, i) => {
    const flicker = 0.85 + 0.25 * Math.sin(time * 13 + i * 2.1) * Math.sin(time * 7 + i);
    flame.scale.set(flicker, flicker * 1.1, flicker);
  }));
}

// Monta o Coliseu em `group`. Devolve o chão plano e as malhas que seguram bala (world/shotBlock.js).
export function buildColosseum(group, random, onUpdate) {
  addSand(group, random);

  // Muro do pódio: portões nos quatro cantos.
  const isGate = i => i % (SEGMENTS / 4) === 0;
  const solids = [];
  for (const gate of [false, true]) {
    const material = new THREE.MeshBasicMaterial({ map: wallTexture(random, gate), side: THREE.DoubleSide });
    solids.push(band(ring(WALL_RADIUS, 0, WALL_RADIUS, WALL_HEIGHT, i => isGate(i) === gate), material, group));
  }
  solids.push(band(ring(WALL_RADIUS, WALL_HEIGHT, STANDS_RADIUS, WALL_HEIGHT), solid(0xe0c898), group));

  // Arquibancada: cada degrau é um espelho escuro e um piso claro.
  const riser = solid(0x8a6844), tread = solid(0xc4a474);
  for (let tier = 0; tier < TIERS; tier++) {
    const r = STANDS_RADIUS + tier * TIER_DEPTH, y = WALL_HEIGHT + tier * TIER_RISE;
    solids.push(band(ring(r, y, r, y + TIER_RISE), riser, group), band(ring(r, y + TIER_RISE, r + TIER_DEPTH, y + TIER_RISE), tread, group));
  }

  // Fachada: três andares de arcos e o ático, cada andar um pouco mais claro que o de baixo.
  const arches = archTexture(random), attic = atticTexture(random);
  const shades = [0xc8b8a8, 0xe0d4c4, 0xfff4e4, 0xfff4e4];
  for (let level = 0; level < 4; level++) {
    const material = new THREE.MeshBasicMaterial({ map: level === 3 ? attic : arches, color: shades[level], alphaTest: 0.5, side: THREE.DoubleSide });
    band(ring(FACADE_RADIUS, level * LEVEL_HEIGHT, FACADE_RADIUS, (level + 1) * LEVEL_HEIGHT, i => levelsAt(i) > level), material, group);
  }
  // Topo quebrado: blocos soltos onde a parede caiu.
  const rubble = solid(0xb89466);
  for (let i = 0; i < SEGMENTS; i++) {
    if (levelsAt(i) === 4) continue;
    const angle = (i + 0.2 + random() * 0.6) / SEGMENTS * Math.PI * 2, height = 1 + random() * 3.5;
    const block = new THREE.Mesh(new THREE.BoxGeometry(2 + random() * 3, height, 1.2), rubble);
    block.position.set(Math.cos(angle) * FACADE_RADIUS, levelsAt(i) * LEVEL_HEIGHT + height / 2, Math.sin(angle) * FACADE_RADIUS);
    block.rotation.y = -angle - Math.PI / 2;
    group.add(block);
  }

  addCrowd(group, random, onUpdate);
  addBanners(group, onUpdate);

  const flat = { minX: -GROUND_HALF, minZ: -GROUND_HALF, cellX: GROUND_HALF * 2, cellZ: GROUND_HALF * 2, nx: 1, nz: 1, heights: new Float32Array(4) };
  return { ground: flat, solids };
}

// Fica fora de BIOMES: não entra em votação nem na corrida; só o modo Coliseu usa.
export const COLOSSEUM = {
  id: 'colosseum', name: 'COLISEU', music: 'stadium',
  arena: { radius: ARENA_RADIUS },
  sky: 0xf0c890, fog: [80, 340], cabinTint: 0xfff0d8,
  surface: { grip: 1.05, side: 1, accel: 1, offroad: 1 },
  weather: { count: 120, size: 2, fall: 0.5, sway: 1.6, swaySpeed: 1.1, colors: [0xe8c890, 0xd0a868, 0xf8e0b0] },
  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#3a6cb0'], [0.55, '#a8b8c8'], [0.82, '#f0cc90'], [1, '#f0c890']]);
    ctx.fillStyle = 'rgba(255,236,200,.85)';
    for (let cloud = 0; cloud < 10; cloud++) {
      const cx = Math.random() * w, cy = 40 + Math.random() * 60;
      for (let puff = 0; puff < 8; puff++) ctx.fillRect(Math.round(cx + puff * 6 - 24), Math.round(cy + Math.sin(puff) * 2), 14, 3);
    }
    paintSilhouette(ctx, w, h, '#b08a6a', 5, 8, 4);
  },
};
