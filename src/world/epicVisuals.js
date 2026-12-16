import * as THREE from 'three';
import { enableCulling } from './instancing.js';
import { TRACK_WIDTH } from '../config.js';
import { JUMP_WALL } from '../game/mapLayout.js';
import { CLIFF_EDGE, nearestIndex, track, trackAt, TWIST_RADIUS } from './track.js';
import { pixelTexture, imageCanvas, useImage } from './textures.js';
import { wallTexture } from './tunnels.js';
import { ctxText, textWidth } from '../art/font.js';

// Aparência dos trechos épicos: o salto (rampa e plataformas de pedra sobre água ou abismo) e o tubo em que a estrada gira.

const TUBE_RADIUS = 14.5, TUBE_SEGMENTS = 18, TUBE_OVERHANG = 10, RIB_EVERY = 14, PORTAL_DEPTH = 3, PORTAL_GROW = 1.2;
const EDGE_THICKNESS = 0.04, EDGE_LIFT = 0.05, EDGE_DEPTH = 1, KERB_WIDTH = 1.4;
const CAR_HALF_WIDTH = 1.05, PARAPET_THICKNESS = 0.7, PARAPET_HEIGHT = 0.75;
const PARAPET_INNER = JUMP_WALL + CAR_HALF_WIDTH, BLOCK_HALF_WIDTH = PARAPET_INNER + PARAPET_THICKNESS;
const BLOCK_TOP_DROP = 0.12, BLOCK_SINK = 3;

function tubeBand(from, to, radius, thetaA, thetaB) {
  const rings = Math.max(1, Math.round((to - from) / track.step)), verts = (rings + 1) * (TUBE_SEGMENTS + 1);
  const pos = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), index = [];
  for (let i = 0; i <= rings; i++) {
    const distance = from + (to - from) * i / rings, t = trackAt(distance);
    for (let a = 0; a <= TUBE_SEGMENTS; a++) {
      const theta = thetaA + (thetaB - thetaA) * a / TUBE_SEGMENTS, side = Math.cos(theta) * radius, v = i * (TUBE_SEGMENTS + 1) + a;
      pos.set([t.x - t.tz * side, t.y + TWIST_RADIUS + Math.sin(theta) * radius, t.z + t.tx * side], v * 3);
      uv.set([a / 3, distance / 8], v * 2);
      if (i < rings && a < TUBE_SEGMENTS) index.push(v, v + TUBE_SEGMENTS + 1, v + 1, v + 1, v + TUBE_SEGMENTS + 1, v + TUBE_SEGMENTS + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function addTube(group, { start, length }, style) {
  const from = start - TUBE_OVERHANG, to = start + length + TUBE_OVERHANG, full = Math.PI * 2;
  const material = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, ...extra });
  group.add(new THREE.Mesh(tubeBand(from, to, TUBE_RADIUS, 0, full), new THREE.MeshBasicMaterial({ map: wallTexture(style), side: THREE.DoubleSide })));
  for (let d = 0; d <= to - from; d += RIB_EVERY) group.add(new THREE.Mesh(tubeBand(from + d - 0.5, from + d + 0.5, TUBE_RADIUS - 0.3, 0, full), material(style.rib)));
  for (const line of style.lines) group.add(new THREE.Mesh(tubeBand(from, to, TUBE_RADIUS - 0.4, line.angle - line.width, line.angle + line.width), material(line.color, { fog: false })));
  for (const d of [from, to]) group.add(new THREE.Mesh(tubeBand(d - PORTAL_DEPTH / 2, d + PORTAL_DEPTH / 2, TUBE_RADIUS + PORTAL_GROW, 0, full), material(style.portal)));
  if (style.teeth) addTeeth(group, from, style.teeth);
}

// Boca de besta na entrada do tubo (Inferno): presas em volta da borda, apontando para o eixo. Vão da parede até
// TEETH_REACH m do eixo, sempre por fora da faixa em que a estrada gira, então não encostam em ninguém.
const TEETH = 20, TEETH_REACH = 11.2;
function addTeeth(group, distance, color) {
  const t = trackAt(distance), center = new THREE.Vector3(t.x, t.y + TWIST_RADIUS, t.z), material = new THREE.MeshBasicMaterial({ color });
  const gum = new THREE.MeshBasicMaterial({ color: 0x5a0a10 }), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < TEETH; i++) {
    const theta = i / TEETH * Math.PI * 2, length = (TUBE_RADIUS + PORTAL_GROW - TEETH_REACH) * (i % 2 ? 0.7 : 1);
    const dir = new THREE.Vector3(-t.tz * Math.cos(theta), Math.sin(theta), t.tx * Math.cos(theta));
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.9, length, 5), material);
    tooth.quaternion.setFromUnitVectors(up, dir.clone().negate());
    tooth.position.copy(center).addScaledVector(dir, TUBE_RADIUS + PORTAL_GROW - length / 2);
    group.add(tooth);
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(TUBE_RADIUS + PORTAL_GROW + 0.6, 1.4, 6, 32), gum);
  lip.position.copy(center);
  lip.rotation.y = Math.atan2(-t.tx, -t.tz);
  group.add(lip);
}

// Faixa sólida que acompanha a pista entre `from` e `to`, de `left` a `right` metros do centro, com o topo e a
// base dados por (ponto da pista) => altura. Serve para o bloco sob a rampa e para as muretas.
export function slabGeometry(from, to, left, right, topOf, bottomOf) {
  const steps = Math.max(1, Math.round((to - from) / track.step)), pos = new Float32Array((steps + 1) * 12), uv = new Float32Array((steps + 1) * 8), index = [];
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  for (let i = 0; i <= steps; i++) {
    const distance = from + (to - from) * i / steps, t = trackAt(distance), top = topOf(t), bottom = bottomOf(t), v = i * 4, u = distance / 8, depth = (top - bottom) / 8;
    const point = lateral => [t.x - t.tz * lateral, t.z + t.tx * lateral];
    const [lx, lz] = point(left), [rx, rz] = point(right);
    pos.set([lx, top, lz, lx, bottom, lz, rx, bottom, rz, rx, top, rz], v * 3);
    uv.set([u, 0, u, depth, u + (right - left) / 8, depth, u + (right - left) / 8, 0], v * 2);
    if (i < steps) {
      quad(v, v + 1, v + 5, v + 4);                  // lado esquerdo
      quad(v + 3, v + 7, v + 6, v + 2);              // lado direito
      quad(v, v + 4, v + 7, v + 3);                  // tampo
    }
  }
  quad(0, 1, 2, 3);                                  // as duas pontas
  quad(steps * 4 + 3, steps * 4 + 2, steps * 4 + 1, steps * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// Pedras assentadas em fiadas desencontradas, com rejunte e manchas (musgo, neve, fuligem) mais fortes em cima.
// `stone`: tons das pedras; `mortar`: rejunte; `moss`: cores das manchas. A imagem cobre 8 x 8 m.
export function masonryTexture({ stone, mortar, moss = [] }) {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), hex = c => `#${c.toString(16).padStart(6, '0')}`;
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = hex(mortar);
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < size / 6 + 1; row++) {
    let x = row % 2 ? -5 : 0;
    while (x < size) {
      const w = 7 + Math.floor(random() * 6), color = stone[Math.floor(random() * stone.length)], y = row * 6;
      ctx.fillStyle = hex(color);
      ctx.fillRect(x + 1, y + 1, w - 1, 5);
      ctx.fillStyle = hex(stone[0]);
      ctx.fillRect(x + 1, y + 5, w - 1, 1);                // sombra embaixo de cada pedra
      x += w;
    }
  }
  for (let i = 0; i < 70 && moss.length; i++) {
    const y = Math.floor(random() ** 2 * size);             // mais manchas perto do topo
    ctx.fillStyle = hex(moss[i % moss.length]);
    ctx.fillRect(Math.floor(random() * size), y, 1 + Math.floor(random() * 4), 1 + Math.floor(random() * 2));
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Rampa e plataformas: bloco de pedra da estrada até dentro da água, com mureta baixa dos dois lados.
function addBlocks(group, blocks, bottomY, style) {
  const material = new THREE.MeshBasicMaterial({ map: style.stone ? masonryTexture(style) : wallTexture(style), side: THREE.DoubleSide });
  const road = t => t.y - BLOCK_TOP_DROP, parapetTop = t => t.y + PARAPET_HEIGHT, parapetBase = t => t.y - BLOCK_TOP_DROP;
  for (const [from, to] of blocks) {
    group.add(new THREE.Mesh(slabGeometry(from, to, -BLOCK_HALF_WIDTH, BLOCK_HALF_WIDTH, road, () => bottomY - BLOCK_SINK), material));
    group.add(new THREE.Mesh(slabGeometry(from, to, -BLOCK_HALF_WIDTH, -PARAPET_INNER, parapetTop, parapetBase), material));
    group.add(new THREE.Mesh(slabGeometry(from, to, PARAPET_INNER, BLOCK_HALF_WIDTH, parapetTop, parapetBase), material));
  }
}

// Faixa pintada na beirada de cada plataforma, para enxergar onde a estrada termina e recomeça. É tinta: não tem volume.
function addEdges(group, { gaps }, color) {
  const material = new THREE.MeshBasicMaterial({ color, fog: false });
  const stripe = new THREE.BoxGeometry(TRACK_WIDTH + KERB_WIDTH * 2, EDGE_THICKNESS, EDGE_DEPTH);
  for (const [from, to] of gaps) {
    for (const [distance, inward] of [[from, -1], [to, 1]]) {
      const t = trackAt(distance + inward * EDGE_DEPTH / 2), mesh = new THREE.Mesh(stripe, material);
      mesh.position.set(t.x, t.y + EDGE_LIFT, t.z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.set(Math.atan(t.slope), Math.atan2(-t.tx, -t.tz), 0);
      group.add(mesh);
    }
  }
}

// Rio que cruza a pista sob o vão (água, lava ou o fundo luminoso do abismo, conforme o bioma), correndo de um
// lado para o outro. Só cobre o chão cujo ponto
// mais próximo da pista é o leito do rio, para não alagar outro trecho da estrada que passe perto.
const RIVER_CELL = 8, RIVER_MARGIN = 15, RIVER_FLOW = 0.35;   // a correnteza anda RIVER_FLOW texturas (8 m) por segundo
function riverTexture(color) {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), base = new THREE.Color(color);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = 0.85 + Math.random() * 0.25;
    ctx.fillStyle = `rgb(${base.r * 255 * k | 0},${base.g * 255 * k | 0},${base.b * 255 * k | 0})`;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = 'rgba(200,235,220,.55)';           // espuma em riscos no sentido da correnteza
  for (let i = 0; i < 18; i++) ctx.fillRect(Math.floor(Math.random() * size), Math.floor(Math.random() * size), 3 + Math.floor(Math.random() * 6), 1);
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// `span`: de quantos a quantos metros do centro da pista ele vai (padrão: os dois lados).
function addRiver(group, { start, length }, y, color, glow, onUpdate, span = null) {
  const { count, step } = track, width = track.chasmRange[0] + RIVER_MARGIN, [left, right] = span ?? [-width, width];
  const bed = [];
  for (let k = Math.floor(start / step); k * step <= start + length; k++) if (track.bed[k % count] > 0) bed.push(k);
  if (!bed.length) return;
  const first = bed[0] - 2, last = bed[bed.length - 1] + 2, wet = index => {
    const offset = ((index - first) % count + count) % count;
    return offset <= last - first;
  };
  const columns = Math.ceil((right - left) / RIVER_CELL), rows = Math.ceil((last - first) * step / RIVER_CELL);
  const pos = new Float32Array((rows + 1) * (columns + 1) * 3), uv = new Float32Array((rows + 1) * (columns + 1) * 2), index = [];
  for (let r = 0; r <= rows; r++) {
    const along = first * step + (last - first) * step * r / rows, t = trackAt(along);
    for (let c = 0; c <= columns; c++) {
      const lateral = left + c * RIVER_CELL, v = r * (columns + 1) + c;
      pos.set([t.x - t.tz * lateral, y, t.z + t.tx * lateral], v * 3);
      uv.set([lateral / 8, along / 8], v * 2);
      if (r < rows && c < columns) {
        const mid = trackAt(along + (last - first) * step / rows / 2), centre = lateral + RIVER_CELL / 2;
        if (wet(nearestIndex(mid.x - mid.tz * centre, mid.z + mid.tx * centre, -1))) index.push(v, v + columns + 1, v + 1, v + 1, v + columns + 1, v + columns + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const map = riverTexture(color);
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: !glow })));   // lava e neon brilham através da neblina
  onUpdate?.(time => { map.offset.x = time * RIVER_FLOW; });
}

// Ponte de gelo: uma laje translúcida da largura da estrada, sem mureta, com pingentes por baixo e pilares de gelo
// até o lago congelado.
const BRIDGE_THICKNESS = 1.4, PILLAR_EVERY = 45, ICICLES = 70;
const ICE = useImage('assets/tex/ice-tile.png');
function iceTexture() {
  const tile = imageCanvas(ICE, 64, 1.12);
  if (tile) {
    const texture = pixelTexture(tile);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = Math.random() * 30;
    ctx.fillStyle = `rgb(${168 + k | 0},${214 + k * 0.8 | 0},${236 + k * 0.6 | 0})`;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,.75)';             // rachaduras brancas
  for (let i = 0; i < 6; i++) {
    let x = Math.random() * size, y = Math.random() * size;
    for (let k = 0; k < 12; k++) { ctx.fillRect(x | 0, y | 0, 1, 1); x += Math.random() * 2 - 0.5; y += Math.random() * 2 - 1; }
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function addBridge(group, { start, length, water }) {
  const half = TRACK_WIDTH / 2, map = iceTexture();
  const ice = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(slabGeometry(start, start + length, -half, half, t => t.y, t => t.y - BRIDGE_THICKNESS), ice));
  const edge = new THREE.MeshBasicMaterial({ color: 0xeaf8ff });   // a quina da laje, para ver onde acaba
  for (const side of [-1, 1]) group.add(new THREE.Mesh(slabGeometry(start, start + length, side * half - 0.25 * (side > 0), side * half + 0.25 * (side < 0), t => t.y + 0.02, t => t.y - 0.05), edge));
  const pillar = new THREE.MeshBasicMaterial({ map, color: 0xb8dcf0 });
  for (let d = PILLAR_EVERY; d < length - 10; d += PILLAR_EVERY) {
    const t = trackAt(start + d), height = t.y - BRIDGE_THICKNESS - water + 2;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, height, 7), pillar);
    mesh.position.set(t.x, water - 2 + height / 2, t.z);
    group.add(mesh);
  }
  const icicle = new THREE.ConeGeometry(0.35, 1, 5);
  icicle.rotateX(Math.PI);
  icicle.translate(0, -0.5, 0);
  const icicles = new THREE.InstancedMesh(icicle, new THREE.MeshBasicMaterial({ color: 0xd4f0fc }), ICICLES);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
  for (let i = 0; i < ICICLES; i++) {
    const t = trackAt(start + Math.random() * length), side = (Math.random() * 2 - 1) * (half - 0.4);
    matrix.compose(position.set(t.x - t.tz * side, t.y - BRIDGE_THICKNESS, t.z + t.tx * side), rotation, scale.set(1, 0.8 + Math.random() * 2.4, 1));
    icicles.setMatrixAt(i, matrix);
  }
  enableCulling(icicles);                            // paradas: com a esfera certa a câmera descarta a ponte fora da tela
  group.add(icicles);
}

// Ponte pênsil de tábuas (cânion): sem mureta, só o tabuleiro, torres nas cabeceiras e cabos lá no alto. Os cabos
// e os tirantes não seguram ninguém: quem sai pela beirada cai no rio do fundo.
const TOWER_HEIGHT = 16, CABLE_SAG = 9, HANGER_EVERY = 10, TRESTLE_EVERY = 30;
export function plankTexture() {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < size; y += 4) {
    const k = Math.random() * 26;
    ctx.fillStyle = `rgb(${120 + k | 0},${80 + k * 0.7 | 0},${46 + k * 0.4 | 0})`;
    ctx.fillRect(0, y, size, 3);
    ctx.fillStyle = '#2a1a0e';
    ctx.fillRect(0, y + 3, size, 1);                // fresta entre as tábuas
    ctx.fillStyle = 'rgba(40,24,12,.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(Math.random() * size, y + 1, 2 + Math.random() * 5, 1);
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(3, y + 1, 1, 1); ctx.fillRect(size - 4, y + 1, 1, 1);   // pregos
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Tampo do tabuleiro: as tábuas atravessam a pista (uma imagem a cada PLANK_REPEAT metros de pista).
const PLANK_REPEAT = 4;
export function deckGeometry(from, to, half) {
  const steps = Math.max(1, Math.round((to - from) / track.step)), pos = [], uv = [], index = [];
  for (let i = 0; i <= steps; i++) {
    const distance = from + (to - from) * i / steps, t = trackAt(distance);
    for (const [lateral, u] of [[-half, 0], [half, half * 2 / 8]]) {
      pos.push(t.x - t.tz * lateral, t.y, t.z + t.tx * lateral);
      uv.push(u, (distance - from) / PLANK_REPEAT);
    }
    if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function addWoodBridge(group, { start, length, water }) {
  const half = TRACK_WIDTH / 2, map = plankTexture();
  group.add(new THREE.Mesh(slabGeometry(start, start + length, -half, half, t => t.y - 0.01, t => t.y - 0.8), new THREE.MeshBasicMaterial({ color: 0x4a2e18 })));
  group.add(new THREE.Mesh(deckGeometry(start, start + length, half), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })));
  const edge = new THREE.MeshBasicMaterial({ color: 0xf0c040 });   // faixa amarela na quina, para ver onde acaba
  for (const side of [-1, 1]) group.add(new THREE.Mesh(slabGeometry(start, start + length, side * half - 0.3 * (side > 0), side * half + 0.3 * (side < 0), t => t.y + 0.02, t => t.y - 0.05), edge));
  const post = new THREE.MeshBasicMaterial({ color: 0x5a3a22 }), rope = new THREE.MeshBasicMaterial({ color: 0xb89a6a });
  const box = (w, h, d, x, y, z, yaw, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    group.add(mesh);
  };
  const yawAt = t => Math.atan2(-t.tx, -t.tz);
  // Torres nas duas cabeceiras, uma de cada lado.
  for (const along of [0, length]) {
    const t = trackAt(start + along);
    for (const side of [-1, 1]) {
      const lateral = side * (half + 1.6);
      box(1.2, TOWER_HEIGHT, 1.2, t.x - t.tz * lateral, t.y + TOWER_HEIGHT / 2 - 3, t.z + t.tx * lateral, yawAt(t), post);
    }
    box(TRACK_WIDTH + 4.4, 0.9, 0.9, t.x, t.y + TOWER_HEIGHT - 3.5, t.z, yawAt(t), post);
  }
  // Cabo principal em curva de um topo ao outro e tirantes descendo até a beira do tabuleiro.
  const cableY = u => TOWER_HEIGHT - 3 - CABLE_SAG * 4 * u * (1 - u);
  for (const side of [-1, 1]) {
    const lateral = side * (half + 1.2);
    for (let d = 0; d < length; d += 3) {
      const a = trackAt(start + d), b = trackAt(start + Math.min(length, d + 3));
      const ya = a.y + cableY(d / length), yb = b.y + cableY(Math.min(1, (d + 3) / length));
      const from = new THREE.Vector3(a.x - a.tz * lateral, ya, a.z + a.tx * lateral), to = new THREE.Vector3(b.x - b.tz * lateral, yb, b.z + b.tx * lateral);
      const span = to.clone().sub(from), mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, span.length(), 0.22), rope);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
      group.add(mesh);
    }
    for (let d = HANGER_EVERY; d < length - 2; d += HANGER_EVERY) {
      const t = trackAt(start + d), height = cableY(d / length);
      if (height < 1) continue;
      box(0.08, height, 0.08, t.x - t.tz * lateral, t.y + height / 2, t.z + t.tx * lateral, yawAt(t), rope);
    }
  }
  // Cavaletes de madeira até o rio.
  for (let d = TRESTLE_EVERY; d < length - 10; d += TRESTLE_EVERY) {
    const t = trackAt(start + d), height = t.y - 0.8 - water + 2;
    for (const side of [-0.6, 0.6]) box(0.9, height, 0.9, t.x - t.tz * side * half, water - 2 + height / 2, t.z + t.tx * side * half, yawAt(t), post);
  }
}

// Navio atravessado (Porto dos Piratas): prancha de tábuas sobe do píer até o convés, o convés do navio é a pista
// (mais estreito que ela, sem mureta: só um friso dourado marca a beira) e outra prancha desce do outro lado. Por
// baixo do convés, o casco escuro com portinholas até dentro d'água; por baixo das pranchas, cavaletes.
const SHIP_HULL = 0x4a2e18, SHIP_TRIM = 0xc8a040, GANGWAY_POST_EVERY = 5;
function addShipCrossing(group, { start, length, half, ramp, water }) {
  const deckFrom = start + ramp, deckTo = start + length - ramp, map = plankTexture();
  group.add(new THREE.Mesh(deckGeometry(start, start + length, half), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })));
  group.add(new THREE.Mesh(slabGeometry(start, start + length, -half, half, t => t.y - 0.02, t => t.y - 0.5), new THREE.MeshBasicMaterial({ color: 0x3a2414 })));   // espessura das tábuas
  const hull = new THREE.MeshBasicMaterial({ color: SHIP_HULL }), trim = new THREE.MeshBasicMaterial({ color: SHIP_TRIM });
  group.add(new THREE.Mesh(slabGeometry(deckFrom - 4, deckTo + 4, -half - 0.4, half + 0.4, t => t.y - 0.5, () => water - 2.5), hull));
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-half - 0.45, -half + 0.3] : [half - 0.3, half + 0.45];
    group.add(new THREE.Mesh(slabGeometry(deckFrom - 4, deckTo + 4, a, b, t => t.y + 0.22, t => t.y - 0.9), trim));   // friso dourado na beirada
  }
  const yawAt = t => Math.atan2(-t.tx, -t.tz), black = new THREE.MeshBasicMaterial({ color: 0x141414 });
  // Proa em ponta na frente e popa arredondada atrás, por baixo das pranchas: de longe ele é um navio, não uma caixa.
  for (const [distance, ahead] of [[deckTo + 4, 1], [deckFrom - 4, -1]]) {
    const t = trackAt(distance), top = t.y - 0.6, height = top - (water - 2.5);
    const end = ahead > 0
      ? new THREE.ConeGeometry(half + 0.4, 9, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, height / (half + 0.4) / 2 * 1.4, 1)
      : new THREE.CylinderGeometry(half + 0.4, half + 0.4, height, 10, 1, false, 0, Math.PI).rotateY(Math.PI / 2);
    const mesh = new THREE.Mesh(end, hull);
    mesh.position.set(t.x + t.tx * ahead * (ahead > 0 ? 4.5 : 0), top - height / 2, t.z + t.tz * ahead * (ahead > 0 ? 4.5 : 0));
    mesh.rotation.y = yawAt(t) + (ahead > 0 ? Math.PI : 0);
    group.add(mesh);
  }
  for (let d = deckFrom; d <= deckTo; d += 5) {
    const t = trackAt(d);
    for (const side of [-1, 1]) {
      const lateral = side * (half + 0.42), port = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 1), black);
      port.position.set(t.x - t.tz * lateral, t.y - 1.6, t.z + t.tx * lateral);
      port.rotation.y = yawAt(t);
      group.add(port);
    }
  }
  // Mastro curto com a bandeira negra no canto do convés, do lado de fora da beirada.
  const corner = trackAt(deckFrom + 3), mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 12, 6), new THREE.MeshBasicMaterial({ color: 0x3a2410 }));
  mast.position.set(corner.x - corner.tz * (half + 1), corner.y + 4, corner.z + corner.tx * (half + 1));
  group.add(mast);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({ color: 0x141414, side: THREE.DoubleSide }));
  flag.position.set(mast.position.x, corner.y + 9, mast.position.z);
  flag.rotation.y = yawAt(corner);
  group.add(flag);
  // Cavaletes sob as pranchas, até a água.
  const post = new THREE.MeshBasicMaterial({ color: 0x3a2a1a });
  for (const [from, to] of [[start, deckFrom - 2], [deckTo + 2, start + length]]) {
    for (let d = from + 2; d < to; d += GANGWAY_POST_EVERY) {
      const t = trackAt(d), height = t.y - water + 2;
      for (const side of [-1, 1]) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, height, 0.4), post);
        mesh.position.set(t.x - t.tz * side * (half - 0.4), water - 2 + height / 2, t.z + t.tx * side * (half - 0.4));
        group.add(mesh);
      }
    }
  }
}

// Vulcão sob o vão: cone de rocha saindo do fundo do buraco, cratera com lava (a lava em que o carro cai) e
// fumaça e brasas subindo da boca.
// A borda fica 4 m acima do pé da rampa: logo abaixo do bico, então o cone aparece mas não atrapalha o voo.
const CRATER_RADIUS = 15, VOLCANO_BASE_RADIUS = 48, RIM_ABOVE_LAVA = 5.6, SMOKE_PUFFS = 14, EMBERS = 50;
function volcanoTexture() {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = Math.random() * 18;
    ctx.fillStyle = `rgb(${34 + k | 0},${26 + k | 0},${24 + k | 0})`;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = '#ff6a10';                           // filetes de lava escorrendo
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * size;
    for (let y = 0; y < size; y++) { ctx.fillRect(x | 0, y, 1, 1); x += Math.random() * 2 - 1; }
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 3);
  return texture;
}

function smokeTexture() {
  const size = 16, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5) / 8;
    if (d > 1 || Math.random() < d * 0.6) continue;
    const k = 60 + Math.random() * 40;
    ctx.fillStyle = `rgb(${k | 0},${k * 0.9 | 0},${k * 0.85 | 0})`;
    ctx.fillRect(x, y, 1, 1);
  }
  return pixelTexture(canvas);
}

function addVolcano(group, { gaps: [[from, to]], water, floor }, onUpdate) {
  const t = trackAt((from + to) / 2), rim = water + RIM_ABOVE_LAVA, base = floor - 4, height = rim - base;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(CRATER_RADIUS + 1, VOLCANO_BASE_RADIUS, height, 28, 4, true), new THREE.MeshBasicMaterial({ map: volcanoTexture() }));
  cone.position.set(t.x, base + height / 2, t.z);
  group.add(cone);
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(CRATER_RADIUS + 1, CRATER_RADIUS - 1, RIM_ABOVE_LAVA + 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x2a1410, side: THREE.DoubleSide }));
  crater.position.set(t.x, water + (RIM_ABOVE_LAVA - 1) / 2, t.z);
  group.add(crater);
  const lavaMap = riverTexture(0xff5a10);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(CRATER_RADIUS, 24), new THREE.MeshBasicMaterial({ map: lavaMap, fog: false }));
  lava.rotation.x = -Math.PI / 2;
  lava.position.set(t.x, water, t.z);
  group.add(lava);

  const smokeMaterial = new THREE.SpriteMaterial({ map: smokeTexture(), transparent: true, depthWrite: false });
  const puffs = Array.from({ length: SMOKE_PUFFS }, (_, i) => {
    const sprite = new THREE.Sprite(smokeMaterial);
    group.add(sprite);
    return { sprite, phase: i / SMOKE_PUFFS, angle: Math.random() * Math.PI * 2, spread: Math.random() * CRATER_RADIUS * 0.6 };
  });
  const emberGeometry = new THREE.BoxGeometry(0.25, 0.25, 0.25), emberMaterial = new THREE.MeshBasicMaterial({ color: 0xffb030, fog: false });
  const embers = Array.from({ length: EMBERS }, () => {
    const mesh = new THREE.Mesh(emberGeometry, emberMaterial);
    group.add(mesh);
    return { mesh, phase: Math.random(), angle: Math.random() * Math.PI * 2, spread: Math.random() * CRATER_RADIUS * 0.8, speed: 0.25 + Math.random() * 0.3 };
  });
  const SMOKE_CYCLE = 9, SMOKE_RISE = 70;
  onUpdate?.(time => {
    lavaMap.offset.set(Math.sin(time * 0.3) * 0.2, time * 0.05);
    for (const puff of puffs) {
      const u = (time / SMOKE_CYCLE + puff.phase) % 1, size = 6 + u * 26;
      puff.sprite.position.set(t.x + Math.cos(puff.angle) * puff.spread * (1 + u), water + 1 + u * SMOKE_RISE, t.z + Math.sin(puff.angle) * puff.spread * (1 + u));
      puff.sprite.scale.set(size, size, 1);
    }
    for (const ember of embers) {
      const u = (time * ember.speed + ember.phase) % 1;
      ember.mesh.position.set(t.x + Math.cos(ember.angle) * ember.spread, water + u * 30, t.z + Math.sin(ember.angle) * ember.spread);
      ember.mesh.visible = u < 0.9;
    }
  });
}

// Prédio caído (Fim do Mundo): um arranha-céu de 144 andares tombado numa fenda. A pista chega ao alto de um morro,
// passa para a fachada dele e desce a fachada inteira numa reta só, sem mureta nenhuma. O prédio é o deck da
// ponte: fachada de vidro e concreto em cima (andares de 3,6 m passando por baixo do carro, colunas de janelas no
// sentido da pista), laterais com janelas estouradas e pegando fogo, e corpo até o fundo da fenda. Números de andar
// pintados no vidro contam a descida. Na ponta de cima, a coroa do prédio com a caixa d'água, a antena e o letreiro
// de neon caído para o lado; na de baixo, o pé arrancado com vergalhões e o saguão esmagado.
const FLOOR = 3.6, BAY = 2.75, BUILDING_SKIRT = 0.6, WARNING_EVERY = 18, FLOOR_SIGN_EVERY = 10;
function facadeTexture({ lit = 0.1, broken = 0.18, fire = 0.04, tone = 1 } = {}) {
  const cell = 16, size = cell * 4, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), shade = hex => { const n = parseInt(hex.slice(1), 16), f = c => Math.min(255, Math.round(c * tone)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  ctx.fillStyle = shade('#8a8682'); ctx.fillRect(0, 0, size, size);               // concreto entre as janelas
  for (let i = 0; i < 220; i++) { ctx.fillStyle = shade(Math.random() < 0.5 ? '#7a7672' : '#9a9692'); ctx.fillRect(Math.random() * size | 0, Math.random() * size | 0, 1, 1); }
  // Cada célula: um vão (coluna, através da pista) por um andar (ao longo da pista). A faixa de concreto do
  // andar (peitoril) atravessa a pista; as colunas correm no sentido dela.
  for (let floor = 0; floor < 4; floor++) for (let bay = 0; bay < 4; bay++) {
    const x = bay * cell, y = floor * cell, roll = Math.random();
    ctx.fillStyle = shade('#6a6662'); ctx.fillRect(x, y, 2, cell);                   // coluna
    ctx.fillStyle = shade('#b0aca6'); ctx.fillRect(x, y + cell - 4, cell, 4);        // peitoril claro
    ctx.fillStyle = shade('#5a5652'); ctx.fillRect(x, y + cell - 1, cell, 1);
    const gx = x + 3, gy = y + 1, gw = cell - 4, gh = cell - 6;
    if (roll < fire) {                                                               // janela em chamas
      ctx.fillStyle = '#ff7a18'; ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = '#ffd060'; ctx.fillRect(gx + 2, gy + 3, gw - 4, gh - 5);
      ctx.fillStyle = 'rgba(20,14,12,.7)'; ctx.fillRect(gx, gy - 1, gw, 2);
    } else if (roll < fire + lit) {                                                  // luz acesa lá dentro
      ctx.fillStyle = '#e8b050'; ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = '#f8d890'; ctx.fillRect(gx + 1, gy + 1, 3, gh - 2);
    } else if (roll < fire + lit + broken) {                                         // estourada: buraco escuro e cacos
      ctx.fillStyle = '#0c0a0a'; ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = shade('#a8b4c0'); ctx.fillRect(gx, gy, 3, 2); ctx.fillRect(gx + gw - 2, gy + gh - 3, 2, 3); ctx.fillRect(gx + 5, gy + gh - 1, 3, 1);
    } else {                                                                         // vidro espelhado com reflexo
      ctx.fillStyle = shade(roll < 0.7 ? '#2a3442' : '#34404e'); ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = shade('#4e5e70'); for (let k = 0; k < 4; k++) ctx.fillRect(gx + 1 + k * 2, gy + gh - 2 - k * 2, 2, 1);
      ctx.fillStyle = shade('#1e2630'); ctx.fillRect(gx + gw / 2 | 0, gy, 1, gh);   // montante do caixilho
    }
  }
  ctx.fillStyle = 'rgba(16,12,10,.5)';                                                // rachaduras e fuligem
  for (let i = 0; i < 4; i++) { let x = Math.random() * size, y = Math.random() * size; for (let k = 0; k < 18; k++) { ctx.fillRect(x | 0, y | 0, 1, 1); x += Math.random() * 2 - 1; y += Math.random() * 2 - 0.4; } }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Faixa ao longo do prédio entre dois cantos da seção ([lateral, altura a partir da pista]); as coordenadas de
// textura seguem a fachada: `u` atravessa (4 vãos por imagem) e `v` corre com os andares (4 por imagem).
// `bottomOf` (com 'bottom' no lugar da altura): canto que desce até o fundo da fenda, a `span` m do outro.
function buildingFace(from, to, [la, ya], [lb, yb], bottomOf = null, span = 0) {
  const steps = Math.max(1, Math.round((to - from) / track.step)), pos = [], uv = [], index = [];
  const across = (bottomOf ? span : Math.hypot(lb - la, yb - ya)) / (BAY * 4);
  for (let i = 0; i <= steps; i++) {
    const distance = from + (to - from) * i / steps, t = trackAt(distance), v = (distance - from) / (FLOOR * 4);
    const yOf = y => (bottomOf && y === 'bottom' ? bottomOf(t) : t.y + y);
    pos.push(t.x - t.tz * la, yOf(ya), t.z + t.tx * la, t.x - t.tz * lb, yOf(yb), t.z + t.tx * lb);
    uv.push(0, v, across, v);
    if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function signTexture(text, color, glow, width = 64, height = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.font = `bold ${height - 3}px monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (glow) { ctx.fillStyle = glow; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(text, width / 2 + dx, height / 2 + 1 + dy); }
  ctx.fillStyle = color; ctx.fillText(text, width / 2, height / 2 + 1);
  return pixelTexture(canvas);
}

function addFallenBuilding(group, { start, length, half, below }, onUpdate) {
  const end = start + length, outer = half + BUILDING_SKIRT, depth = below + 6, yawAt = t => Math.atan2(-t.tx, -t.tz);
  const bottomOf = t => t.y - depth, sample = d => ({ ...trackAt(d) });   // trackAt devolve sempre o mesmo objeto
  const at = (t, lateral, y) => new THREE.Vector3(t.x - t.tz * lateral, y, t.z + t.tx * lateral);
  const box = (w, h, d, position, yaw, material, tilt = 0, roll = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.copy(position);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(tilt, yaw, roll);
    group.add(mesh);
    return mesh;
  };
  const slopeAt = t => Math.atan(t.slope ?? 0);

  // Corpo: fachada de cima (a pista), as duas laterais até o fundo da fenda e a quina clara.
  const top = new THREE.MeshBasicMaterial({ map: facadeTexture(), side: THREE.DoubleSide });
  group.add(new THREE.Mesh(buildingFace(start, end, [-outer, 0], [outer, 0]), top));
  const sideMap = facadeTexture({ lit: 0.08, broken: 0.3, fire: 0.08, tone: 0.78 });
  const side = new THREE.MeshBasicMaterial({ map: sideMap, side: THREE.DoubleSide });
  for (const s of [-1, 1]) group.add(new THREE.Mesh(buildingFace(start, end, [s * outer, -0.02], [s * outer, 'bottom'], bottomOf, depth), side));
  const corner = new THREE.MeshBasicMaterial({ color: 0xc8c2b8 });
  for (const s of [-1, 1]) group.add(new THREE.Mesh(slabGeometry(start, end, s > 0 ? outer - 0.5 : -outer - 0.1, s > 0 ? outer + 0.1 : -outer + 0.5, t => t.y + 0.04, t => t.y - 0.8), corner));
  // Colunas de concreto saltadas nas laterais, de cima a baixo do prédio (seis por lado, a cada vão duplo).
  const rib = new THREE.MeshBasicMaterial({ color: 0x7a7672 });
  for (const s of [-1, 1]) for (let k = 1; k < 6; k++) {
    const y = -depth * k / 6;
    group.add(new THREE.Mesh(slabGeometry(start, end, s > 0 ? outer : -outer - 0.5, s > 0 ? outer + 0.5 : -outer, t => t.y + y + 0.35, t => t.y + y - 0.35), rib));
  }

  // Números de andar pintados no vidro, de dez em dez, descendo até o térreo.
  const floors = Math.round(length / FLOOR), paint = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  for (let floor = Math.floor(floors / FLOOR_SIGN_EVERY) * FLOOR_SIGN_EVERY; floor > 0; floor -= FLOOR_SIGN_EVERY) {
    const d = start + (floors - floor) * FLOOR;
    if (d < start + 12 || d > end - 12) continue;
    const material = paint.clone();
    material.map = signTexture(String(floor), '#e8dcc0', null, 32, 16);
    const quad = buildingFace(d - 1.6, d + 1.6, [-3.2, 0.03], [3.2, 0.03]);
    // A imagem do número vai inteira no quadrado (sem repetir) e de frente para quem desce.
    const uv = quad.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, i % 2, Math.floor(i / 2) / (uv.count / 2 - 1));
    group.add(new THREE.Mesh(quad, material));
  }

  // Luzes vermelhas de aviso nas quinas, piscando: a beira do prédio, sem mureta.
  const warn = new THREE.MeshBasicMaterial({ color: 0xff2010, fog: false });
  for (let d = start + 6; d < end - 4; d += WARNING_EVERY) {
    const t = trackAt(d);
    for (const s of [-1, 1]) box(0.5, 0.35, 0.5, at(t, s * (outer - 0.2), t.y + 0.2), yawAt(t), warn);
  }

  // Aparelhos de ar e janelas em chamas saindo das laterais, em várias alturas.
  const unit = new THREE.MeshBasicMaterial({ color: 0x9a9690 }), grille = new THREE.MeshBasicMaterial({ color: 0x3a3836 });
  const flame = new THREE.MeshBasicMaterial({ color: 0xff8a20, fog: false }), core = new THREE.MeshBasicMaterial({ color: 0xffe070, fog: false });
  const smoke = new THREE.MeshBasicMaterial({ color: 0x2a2220, transparent: true, opacity: 0.55, depthWrite: false });
  const flames = [], plumes = [];
  for (let d = start + 6; d < end - 6; d += 4 + Math.random() * 6) {
    const t = trackAt(d), s = Math.random() < 0.5 ? -1 : 1, y = t.y - 2 - Math.random() * (depth - 6);
    if (Math.random() < 0.55) {
      box(1.3, 1, 1.5, at(t, s * (outer + 0.65), y), yawAt(t), unit);
      box(0.05, 0.7, 1.1, at(t, s * (outer + 1.32), y), yawAt(t), grille);
    } else {
      const fire = box(3, 1.8, 2.6, at(t, s * (outer + 1.4), y + 0.6), yawAt(t), flame, 0, s * 1.2);
      const inner = box(1.8, 1, 1.6, at(t, s * (outer + 0.9), y + 0.4), yawAt(t), core, 0, s * 1.2);
      flames.push({ fire, inner, phase: Math.random() * 6 });
    }
  }
  for (let d = start + 40; d < end - 30; d += 70 + Math.random() * 40) {   // colunas de fumaça subindo das laterais
    const t = trackAt(d), s = Math.random() < 0.5 ? -1 : 1;
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + k * 1.6, 0), smoke);
      puff.position.copy(at(t, s * (outer + 4 + k * 1.5), t.y + 2 + k * 6));
      group.add(puff);
      plumes.push({ puff, base: puff.position.y, phase: Math.random() * 6 + k });
    }
  }

  // Coroa do prédio na ponta de cima: platibanda e casa de máquinas encostadas no morro, caixa d'água tombada,
  // antena treliçada deitada para fora e o letreiro de neon pendurado na lateral, piscando.
  const head = sample(start), concrete = new THREE.MeshBasicMaterial({ color: 0x8a847e }), dark = new THREE.MeshBasicMaterial({ color: 0x3a3634 });
  box(outer * 2 + 1.2, depth, 1.6, at(head, 0, head.y - depth / 2), yawAt(head), concrete);
  const tankSide = Math.random() < 0.5 ? -1 : 1;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 7, 12), new THREE.MeshBasicMaterial({ color: 0x5a3a2a }));
  tank.position.copy(at(head, tankSide * (outer + 4.5), head.y + 1));
  tank.rotation.set(Math.PI / 2, yawAt(head) + 0.4, 0);
  group.add(tank);
  for (const s of [-1, 1]) box(0.3, 7, 0.3, at(head, tankSide * (outer + 4.5) + s * 2.2, head.y - 2.5), yawAt(head), dark, 0, s * 0.3);
  // Antena: mastro treliçado saindo da quina de cima para o lado, com a luz vermelha ainda piscando na ponta.
  const mastSide = -tankSide, mast = sample(start + 8);
  for (let k = 0; k < 8; k++) box(0.25, 0.25, 0.25, at(mast, mastSide * (outer + 3 + k * 3), mast.y - 1 - k * 0.6), yawAt(mast), dark);
  box(0.35, 0.35, 24, at(mast, mastSide * (outer + 12), mast.y - 3.2), yawAt(mast) + Math.PI / 2, dark, -0.07);
  box(0.35, 0.35, 24, at(mast, mastSide * (outer + 12), mast.y - 4.6), yawAt(mast) + Math.PI / 2, dark, -0.07);
  const tip = box(0.8, 0.8, 0.8, at(mast, mastSide * (outer + 24), mast.y - 5), yawAt(mast), warn);
  // Letreiro: moldura de ferro saindo da lateral, perto do topo, com as letras de neon (umas apagadas).
  const signAt = sample(start + 30), signSide = tankSide, neon = new THREE.MeshBasicMaterial({ map: signTexture('HOTEL', '#ff3a6a', '#5a0a20', 80, 18), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, fog: false });
  box(0.6, 7, 26, at(signAt, signSide * (outer + 0.3), signAt.y - 6), yawAt(signAt), dark, -slopeAt(signAt));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.4), neon);
  panel.position.copy(at(signAt, signSide * (outer + 0.7), signAt.y - 6));
  panel.rotation.order = 'YXZ';
  panel.rotation.set(0, yawAt(signAt) + signSide * Math.PI / 2, 0);
  panel.rotateZ(signSide * slopeAt(signAt));
  group.add(panel);

  // Pé do prédio na ponta de baixo: concreto arrancado, vergalhões tortos, a marquise do saguão esmagada e entulho.
  const foot = sample(end), rebar = new THREE.MeshBasicMaterial({ color: 0x6a3a24 });
  const rubble = [0x6a6460, 0x4a4440, 0x8a847e].map(color => new THREE.MeshBasicMaterial({ color }));
  for (let i = 0; i < 14; i++) {
    const lateral = -outer + Math.random() * outer * 2, y = foot.y - 1 - Math.random() * depth * 0.8;
    box(0.14, 2 + Math.random() * 3, 0.14, at(foot, lateral, y), yawAt(foot), rebar, 1.2 + Math.random() * 0.6, Math.random() - 0.5);
  }
  for (const s of [-1, 1]) box(4 + Math.random() * 3, 3, 5, at(foot, s * (outer - 2), foot.y - 2.2), yawAt(foot) + s * 0.3, rubble[1], 0.2, s * 0.3);
  box(outer * 2 + 4, 0.5, 4, at(sample(end - 4), 0, foot.y - 4), yawAt(foot), concrete, 0.2);   // marquise
  for (let i = 0; i < 36; i++) {
    const s = Math.random() < 0.5 ? -1 : 1, t = trackAt(end - 10 + Math.random() * 40), size = 0.8 + Math.random() * 2.8;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), rubble[i % 3]);
    rock.position.copy(at(t, s * (outer + 2 + Math.random() * 12), t.y - size * 0.3));
    rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    group.add(rock);
  }

  onUpdate?.(time => {
    for (const { fire, inner, phase } of flames) {
      const k = 0.75 + 0.35 * Math.abs(Math.sin(time * 7 + phase)) + 0.15 * Math.sin(time * 19 + phase * 3);
      fire.scale.set(k, 1, 1);
      inner.scale.set(1.6 - k * 0.5, 1, 1);
    }
    for (const { puff, base, phase } of plumes) puff.position.y = base + Math.sin(time * 0.6 + phase) * 1.2;
    const blink = Math.floor(time * 2) % 2 === 0;
    warn.visible = blink;
    tip.visible = blink;
    neon.opacity = Math.sin(time * 23) > -0.7 || Math.floor(time * 3) % 5 ? 1 : 0.15;   // o neon falha de vez em quando
  });
}

// Montanha-russa (Parque de Diversões): o chão é o próprio trilho. Dormentes escuros atravessados com frestas, vários
// pares de trilhos vermelhos correndo junto com a pista, longarinas vermelhas grossas nas beiradas (sem mureta: é só
// para ver onde acaba) com lâmpadas, e cavaletes de treliça descendo até o chão. Na entrada, a plataforma de embarque
// com o letreiro. Cada pedaço do trecho (mapLayout.placeCoaster) desenha o seu; juntos eles formam o trilho inteiro.
const COASTER_POST_EVERY = 7, COASTER_BULB_EVERY = 2.5, COASTER_SPINE = 0.9;
function coasterTexture() {
  const size = 32, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c0612'; ctx.fillRect(0, 0, size, size);                    // vão entre os dormentes
  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = '#4a3a52'; ctx.fillRect(0, y, size, 4);                       // dormente
    ctx.fillStyle = '#6a5a72'; ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = '#9a9aa8'; for (const x of [4, 9, 22, 27]) ctx.fillRect(x, y + 2, 1, 1);   // parafusos
  }
  for (const x of [5, 24]) {
    ctx.fillStyle = '#8a1a20'; ctx.fillRect(x, 0, 3, size);                       // trilho
    ctx.fillStyle = '#ff5a50'; ctx.fillRect(x + 1, 0, 1, size);                   // brilho no topo do trilho
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function addCoaster(group, section) {
  const { start, length, half } = section, from = start - 0.5, to = start + length + 0.5;
  group.add(new THREE.Mesh(deckGeometry(from, to, half), new THREE.MeshBasicMaterial({ map: coasterTexture(), side: THREE.DoubleSide })));
  group.add(new THREE.Mesh(slabGeometry(from, to, -half + 0.4, half - 0.4, t => t.y - 0.05, t => t.y - COASTER_SPINE), new THREE.MeshBasicMaterial({ color: 0x2a1a30 })));
  const rail = new THREE.MeshBasicMaterial({ color: 0xd8343a });
  for (const side of [-1, 1]) group.add(new THREE.Mesh(slabGeometry(from, to, side * half - 0.35, side * half + 0.35, t => t.y + 0.3, t => t.y - 0.6), rail));

  // Cavaletes: dois pilares por ponto, com travessas, do trilho até o chão do parque.
  const unit = new THREE.BoxGeometry(1, 1, 1), matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pieces = [];
  for (let d = (COASTER_POST_EVERY - (start % COASTER_POST_EVERY)) % COASTER_POST_EVERY; d <= length; d += COASTER_POST_EVERY) {
    const t = trackAt(start + d), yaw = Math.atan2(-t.tx, -t.tz), top = t.y - COASTER_SPINE;
    const feet = [-1, 1].map(side => {
      const lateral = side * (half - 1.2), x = t.x - t.tz * lateral, z = t.z + t.tx * lateral;
      return { x, z, ground: track.heightAt(x, z) - 0.6 };
    });
    for (const { x, z, ground } of feet) if (top - ground > 0.3) pieces.push({ x, y: (top + ground) / 2, z, w: 0.6, h: top - ground, d: 0.6, yaw });
    const low = Math.max(...feet.map(foot => foot.ground));
    for (let y = top - 3.5; y > low + 1; y -= 4) pieces.push({ x: t.x, y, z: t.z, w: (half - 1.2) * 2, h: 0.3, d: 0.3, yaw });
  }
  if (pieces.length) {
    const posts = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ color: 0x6a5a7a }), pieces.length);
    pieces.forEach(({ x, y, z, w, h, d, yaw }, i) => {
      rotation.setFromAxisAngle(up, yaw);
      posts.setMatrixAt(i, matrix.compose(position.set(x, y, z), rotation, scale.set(w, h, d)));
    });
    enableCulling(posts);
    group.add(posts);
  }

  // Lâmpadas nas duas longarinas, alternando amarelo e rosa.
  const bulbs = [];
  for (let d = 0; d <= length; d += COASTER_BULB_EVERY) for (const side of [-1, 1]) {
    const t = trackAt(start + d), lateral = side * half;
    bulbs.push([t.x - t.tz * lateral, t.y + 0.45, t.z + t.tx * lateral]);
  }
  for (const [parity, color] of [[0, 0xffe080], [1, 0xe84a90]]) {
    const mine = bulbs.filter((_, i) => Math.floor(i / 2) % 2 === parity);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial({ color, fog: false }), mine.length);
    mine.forEach(([x, y, z], i) => mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), rotation.identity(), scale.set(1, 1, 1))));
    enableCulling(mesh);
    group.add(mesh);
  }
  if (Math.abs(start - section.coaster.start) < 0.01) addCoasterStation(group, start, half);
}

// Plataforma de embarque no pé da subida: pilares listrados, telhado roxo e o letreiro aceso.
function addCoasterStation(group, at, half) {
  const t = trackAt(at - 6), yaw = Math.atan2(-t.tx, -t.tz), station = new THREE.Group();
  station.position.set(t.x, t.y, t.z);
  station.rotation.y = yaw;
  const box = (w, h, d, x, y, z, color, extra) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color, ...extra }));
    mesh.position.set(x, y, z);
    station.add(mesh);
  };
  for (const side of [-1, 1]) for (const z of [-5, 5]) for (let y = 0; y < 8; y++) box(0.7, 1, 0.7, side * (half + 1.6), y + 0.5, z, y % 2 ? 0xf4ecd8 : 0xd8343a);
  box(half * 2 + 5, 0.6, 13, 0, 8.3, 0, 0x2a1438);
  for (let x = -half - 2; x <= half + 2; x += 1.2) box(0.35, 0.35, 0.35, x, 7.9, 6.5, 0xffe080, { fog: false });
  const canvas = document.createElement('canvas');
  canvas.width = 96; canvas.height = 16;
  const ctx = canvas.getContext('2d'), text = 'MONTANHA-RUSSA';
  ctx.fillStyle = '#5a2a7a'; ctx.fillRect(0, 0, 96, 16);
  ctx.fillStyle = '#f0c030'; ctx.fillRect(0, 0, 96, 1); ctx.fillRect(0, 15, 96, 1);
  ctxText(ctx, text, Math.round(48 - textWidth(text) / 2), 5, '#ffe080');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 3), new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), fog: false, side: THREE.DoubleSide }));
  sign.position.set(0, 10.2, 6.4);
  station.add(sign);
  group.add(station);
}

// Barragem (mapLayout.placeDam): muro de concreto com mureta dos dois lados, a represa de um lado e, do outro, a face
// inclinada descendo até o rio do vale, com contrafortes e jatos d'água. Torres e lâmpadas de blackout na crista.
const DAM_END = 14, DAM_SPREAD = 13, DAM_TOWER_EVERY = 105, DAM_JET_EVERY = 52, DAM_LAMP_EVERY = 26;
function addDam(group, section, biome, onUpdate) {
  const { start, length, side, lake, floor } = section, from = start - DAM_END, to = start + length + DAM_END;
  const far = track.chasmRange[1], spanOf = s => (s > 0 ? [PARAPET_INNER, far] : [-far, -PARAPET_INNER]);
  addRiver(group, section, lake, biome.epic.lake, false, onUpdate, spanOf(-side));
  addRiver(group, section, floor + 2, biome.epic.abyss, false, onUpdate, spanOf(side));
  addBlocks(group, [[from, to]], floor, biome.epic.ramp);
  const concrete = new THREE.MeshBasicMaterial({ map: masonryTexture(biome.epic.ramp), side: THREE.DoubleSide });
  group.add(new THREE.Mesh(ledgeStrip(from, to, side * BLOCK_HALF_WIDTH, side * (BLOCK_HALF_WIDTH + DAM_SPREAD), t => t.y - 0.6, () => floor - 1), concrete));
  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const put = (geometry, material, distance, lateral, y) => {
    const t = trackAt(distance), mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(t.x - t.tz * lateral, y ?? t.y, t.z + t.tx * lateral);
    mesh.rotation.y = Math.atan2(-t.tx, -t.tz);
    group.add(mesh);
    return mesh;
  };
  const stone = flat(0x6a7078), dark = flat(0x3c424a), roof = flat(0x2a3038), glow = flat(0xffc060, { fog: false });
  // Casas de comando na crista, por fora da mureta, com telhado em ponta.
  const house = new THREE.BoxGeometry(5, 13, 6).translate(0, 3.5, 0), cap = new THREE.ConeGeometry(4.6, 3.6, 4).rotateY(Math.PI / 4).translate(0, 11.8, 0), window = new THREE.BoxGeometry(5.1, 1.2, 1).translate(0, 6, 0);
  for (let d = DAM_TOWER_EVERY / 2; d < length; d += DAM_TOWER_EVERY) for (const s of [-1, 1]) {
    const lateral = s * (BLOCK_HALF_WIDTH + 2.5);
    put(house, stone, start + d, lateral); put(cap, roof, start + d, lateral); put(window, glow, start + d, lateral);
  }
  const pole = new THREE.BoxGeometry(0.2, 3.4, 0.2).translate(0, 1.7, 0), hood = new THREE.BoxGeometry(0.8, 0.25, 0.8).translate(0, 3.5, 0), lamp = new THREE.BoxGeometry(0.4, 0.2, 0.4).translate(0, 3.3, 0);
  for (let d = DAM_LAMP_EVERY / 2; d < length; d += DAM_LAMP_EVERY) for (const s of [-1, 1]) for (const [geometry, material] of [[pole, dark], [hood, dark], [lamp, glow]]) put(geometry, material, start + d, s * BLOCK_HALF_WIDTH);
  // Contrafortes e comportas abertas na face do vale.
  const height = trackAt(start + length / 2).y - floor, water = flat(0xb8d4e0, { transparent: true, opacity: 0.8 }), jets = [];
  const rib = new THREE.BoxGeometry(5, height * 0.8, 2.4), jet = new THREE.BoxGeometry(2, height * 0.62, 4).translate(0, -height * 0.31, 0);
  for (let d = DAM_JET_EVERY / 2; d < length; d += DAM_JET_EVERY) {
    put(rib, stone, start + d + DAM_JET_EVERY / 2, side * (BLOCK_HALF_WIDTH + 6), floor + height * 0.35);
    jets.push(put(jet, water, start + d, side * (BLOCK_HALF_WIDTH + DAM_SPREAD), floor + height * 0.62));
  }
  onUpdate?.(time => jets.forEach((mesh, i) => { mesh.scale.x = mesh.scale.z = 1 + Math.sin(time * 9 + i) * 0.12; }));
}

export function buildEpicSections(group, layout, biome, onUpdate) {
  for (const section of layout.epics) {
    if (section.type === 'dam') {
      addDam(group, section, biome, onUpdate);
    } else if (section.type === 'twist') {
      addTube(group, section, biome.epic.tube);
    } else if (section.type === 'castle') {
      addRiver(group, section, section.water, biome.epic.abyss, false, onUpdate);   // o fosso; o resto é de castle.js
    } else if (section.type === 'bridge' && section.style === 'coaster') {
      addCoaster(group, section);                    // sem rio embaixo: o trilho passa por cima do parque
    } else if (section.type === 'bridge' && section.style === 'ship') {
      addShipCrossing(group, section);               // o mar em volta já é do bioma (Porto dos Piratas)
    } else if (section.type === 'bridge') {
      addRiver(group, section, section.water, biome.epic.abyss, false, onUpdate);
      if (section.style === 'wood') addWoodBridge(group, section);
      else if (section.style === 'building') addFallenBuilding(group, section, onUpdate);
      else addBridge(group, section);
    } else {
      // Com vulcão a lava em volta fica lá no fundo do buraco; a que importa é a da cratera.
      addRiver(group, section, section.volcano ? section.floor + 3 : section.water, biome.epic.abyss, biome.epic.glow, onUpdate);
      if (section.volcano) addVolcano(group, section, onUpdate);
      addBlocks(group, section.blocks, section.floor, biome.epic.ramp ?? biome.epic.tube);
      addEdges(group, section, biome.epic.edge);
    }
  }
}

// Beira de penhasco (layout.ledges): face de pedra do lado aberto, da beira da estrada até o fundo do cânion, faixa
// clara na quina (para ver onde o chão acaba) e o rio correndo lá embaixo. Nas pontas do trecho a face diminui junto
// com o abismo (track.cliff).
const LEDGE_RAMP_DRAW = 40, CLIFF_FACE = 0.8, RIVER_FROM_FACE = 3, RIVER_WIDTH = 75;
function ledgeStrip(from, to, inner, outer, topOf, bottomOf) {
  const steps = Math.max(1, Math.round((to - from) / track.step)), pos = [], uv = [], index = [];
  for (let s = 0; s <= steps; s++) {
    const distance = from + (to - from) * s / steps, t = trackAt(distance);
    const k = Math.floor((((distance % track.length) + track.length) % track.length) / track.step) % track.count;
    const top = topOf(t, k), bottom = bottomOf(t, k);
    for (const [lateral, y, v] of [[inner, top, 0], [outer, bottom, (top - bottom) / 8]]) {
      pos.push(t.x - t.tz * lateral, y, t.z + t.tx * lateral);
      uv.push(distance / 8, v);
    }
    if (s < steps) index.push(s * 2, s * 2 + 2, s * 2 + 1, s * 2 + 1, s * 2 + 2, s * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

export function buildLedges(group, layout, biome, onUpdate) {
  if (!layout.ledges?.length) return;
  const rockMap = wallTexture(biome.tunnel);
  rockMap.wrapS = rockMap.wrapT = THREE.RepeatWrapping;
  const rock = new THREE.MeshBasicMaterial({ map: rockMap, side: THREE.DoubleSide });
  const edge = new THREE.MeshBasicMaterial({ color: biome.epic.edge, side: THREE.DoubleSide });
  const waterMap = riverTexture(biome.epic.abyss), water = new THREE.MeshBasicMaterial({ map: waterMap, side: THREE.DoubleSide });
  for (const { start, length, side, water: level } of layout.ledges) {
    const from = start - LEDGE_RAMP_DRAW, to = start + length + LEDGE_RAMP_DRAW, at = lateral => side * lateral;
    const depthAt = (t, k) => t.y - (t.y - track.cliffFloor[k]) * track.cliff[k];   // fundo do abismo naquele ponto
    // Face quase a prumo: desce da beira até o fundo, avançando um pouco para fora.
    group.add(new THREE.Mesh(ledgeStrip(from, to, at(CLIFF_EDGE), at(CLIFF_EDGE + CLIFF_FACE), t => t.y + 0.02, (t, k) => depthAt(t, k) - 2), rock));
    group.add(new THREE.Mesh(ledgeStrip(from, to, at(CLIFF_EDGE - 0.5), at(CLIFF_EDGE), t => t.y + 0.04, t => t.y + 0.04), edge));
    group.add(new THREE.Mesh(ledgeStrip(start - 10, start + length + 10, at(CLIFF_EDGE + RIVER_FROM_FACE), at(CLIFF_EDGE + RIVER_WIDTH), () => level, () => level), water));
  }
  onUpdate?.(time => { waterMap.offset.x = time * RIVER_FLOW; });
}
