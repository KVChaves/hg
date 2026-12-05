import * as THREE from 'three';
import { MAX_RACERS, TRACK_WIDTH } from '../config.js';
import { pngNow } from '../cabin/pngPixels.js';
import { gridDistance, gridLane } from '../game/startGrid.js';
import { addCulledInstances } from './instancing.js';
import { pixelTexture, useImage } from './textures.js';
import { track, trackAt } from './track.js';

// Sinalização comum a todos os mapas (imagens em assets/road): vagas de largada, setas de curva, avisos e cavaletes
// antes dos saltos, pontes e pistas divididas. É só visual: nada daqui entra na colisão.

const HALF = TRACK_WIDTH / 2;
const CURVE_RADIUS = 52, CURVE_EVERY = 8, CURVE_LEAD = 6, CURVE_MIN = 18;
const NAMES = ['grid-slot', 'curve-left', 'curve-right', 'warning', 'barricade', 'barrier-concrete', 'barrier-red', 'barrier-fence'];
const path = name => `assets/road/${name}.png`;
for (const name of NAMES) useImage(path(name));

function imageMaterial(name, extra = {}) {
  const image = pngNow(path(name));
  return image && new THREE.MeshBasicMaterial({ map: pixelTexture(image), alphaTest: 0.4, side: THREE.DoubleSide, ...extra });
}

// Ponto ao lado da pista (`lateral` positivo à direita), no chão ou na altura da estrada, o que for mais alto.
function beside(dist, lateral) {
  const t = trackAt(dist), x = t.x - t.tz * lateral, z = t.z + t.tx * lateral;
  const y = Math.abs(lateral) <= HALF + 3 ? t.y : Math.max(t.y, track.heightAt(x, z));
  return { x, y, z, yaw: Math.atan2(-t.tx, -t.tz) };
}

function put(group, geometry, material, { x, y, z, yaw }, up = 0, turn = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + up, z);
  mesh.rotation.y = yaw + turn;
  group.add(mesh);
}

function addGridSlots(group) {
  const material = imageMaterial('grid-slot', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  if (!material) return;
  const mark = new THREE.PlaneGeometry(3.4, 2).rotateX(-Math.PI / 2);
  for (let slot = 0; slot < MAX_RACERS; slot++) put(group, mark, material, beside(gridDistance(slot) + 1.8, gridLane(slot)), 0.04);
}

// Placas de seta do lado de fora das curvas mais fechadas, apontando para onde a pista vira.
function addCurveSigns(group, biome, isOpen) {
  const { count, step, curvature, turn } = track;
  const clear = k => isOpen(k * step) && !track.gap[k] && !track.drop[k] && !track.bed[k] && !track.lift[k] && !track.roll[k] && !track.bridge[k] && !track.ledge[k] && !track.split[k];
  const sharp = k => curvature[((k % count) + count) % count] > 1 / CURVE_RADIUS;
  const spots = { 'curve-left': [], 'curve-right': [] };
  for (let k = 0; k < count; k++) {
    if (!sharp(k) || sharp(k - 1)) continue;
    let end = k;
    while (sharp(end + 1) && end - k < count) end++;
    if ((end - k) * step < CURVE_MIN / 2) continue;
    const right = turn[((k + end) >> 1) % count] > 0;
    for (let d = k * step - CURVE_LEAD; d <= end * step; d += CURVE_EVERY) {
      const sample = ((Math.round(d / step) % count) + count) % count;
      if (!clear(sample)) continue;
      const edge = track.valley ? track.valley.floor + 3 : track.openWall + 1.7;
      spots[right ? 'curve-right' : 'curve-left'].push(beside(d, right ? -edge : edge));
    }
  }
  const base = (biome.wall?.height ?? 0) + 0.5;
  const board = new THREE.PlaneGeometry(1.6, 1.7).translate(0, base + 0.85, 0);
  const post = new THREE.BoxGeometry(0.16, base + 3, 0.16).translate(0, (base - 3) / 2, -0.05);
  const postMaterial = new THREE.MeshBasicMaterial({ color: 0x4a4a4a });
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3(1, 1, 1), euler = new THREE.Euler();
  for (const [name, list] of Object.entries(spots)) {
    const material = imageMaterial(name, { side: THREE.FrontSide });
    if (!material || !list.length) continue;
    const meshes = [new THREE.InstancedMesh(board, material, list.length), new THREE.InstancedMesh(post, postMaterial, list.length)];
    list.forEach((at, i) => {
      matrix.compose(position.set(at.x, at.y, at.z), rotation.setFromEuler(euler.set(0, at.yaw, 0)), scale);
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
    });
    addCulledInstances(group, meshes, list.length);
  }
}

// Antes de cada salto, ponte sem borda e pista dividida: placa de perigo e cavaletes na beira.
function addWarnings(group, isOpen) {
  const starts = [...track.jumps.map(jump => jump.gaps[0][0] - 45), ...track.bridges.map(bridge => bridge.start), ...track.splits.map(split => split.start)];
  const sign = imageMaterial('warning'), plane = new THREE.PlaneGeometry(2, 1.9), pole = new THREE.BoxGeometry(0.16, 2.6, 0.16);
  const poleMaterial = new THREE.MeshBasicMaterial({ color: 0x4a4a4a });
  const barriers = [['barricade', 3.1, 1.05], ['barrier-concrete', 2, 1.1], ['barrier-red', 1.6, 1.2], ['barrier-fence', 2.6, 1.3]]
    .flatMap(([name, width, height]) => {
      const material = imageMaterial(name);
      return material ? [{ material, geometry: new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0) }] : [];
    });
  starts.forEach((start, n) => {
    for (const side of [-1, 1]) {
      if (sign && isOpen(start - 62)) {
        const at = beside(start - 62, side * (HALF + 2.6 + track.shoulder));
        put(group, pole, poleMaterial, at, 1.3);
        put(group, plane, sign, at, 3.2);
      }
      if (!barriers.length) continue;
      // Cavaletes virados de leve para quem vem, um tipo por perigo.
      const barrier = barriers[n % barriers.length];
      for (const back of [28, 21, 14]) if (isOpen(start - back)) put(group, barrier.geometry, barrier.material, beside(start - back, side * (HALF + 2.4)), 0, -side * 1.1);
    }
  });
}

export function buildRoadside(group, biome, isOpen) {
  addGridSlots(group);
  addCurveSigns(group, biome, isOpen);
  addWarnings(group, isOpen);
}
