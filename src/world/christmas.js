import * as THREE from 'three';
import { TRACK_WIDTH } from '../config.js';
import { sceneryQuality } from '../game/quality.js';
import { addCulledInstances } from './instancing.js';
import { track, trackAt } from './track.js';

// Natal (game/holidays.js): neve leve, árvores, bonecos de neve, presentes e bengalas na beira, pisca-pisca no arco de
// chegada. Nada daqui colide nem segura tiro. Cores chapadas e sem luz, como o resto do jogo.

const BULBS = [0xff3030, 0xffd030, 0x30e060, 0x40a0ff];
const material = (color, fog = true) => new THREE.MeshBasicMaterial({ color, fog });

// Junta peças da mesma cor numa geometria só (basta a posição: o material não usa luz nem textura).
function merge(...geometries) {
  const data = [];
  for (const geometry of geometries) {
    data.push(...(geometry.index ? geometry.toNonIndexed() : geometry).attributes.position.array);
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
  return merged;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cone = (r, h, y, sides = 7) => new THREE.ConeGeometry(r, h, sides).translate(0, y, 0);
const ball = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
const tube = (r, h, y, x = 0, sides = 6) => new THREE.CylinderGeometry(r, r, h, sides).translate(x, y, 0);
const star = (r, x, y, z) => new THREE.OctahedronGeometry(r).translate(x, y, z);

// Bolinhas em volta de uma camada da árvore.
const ring = (count, radius, y, turn) => Array.from({ length: count }, (_, i) => {
  const a = turn + i / count * Math.PI * 2;
  return ball(0.13, Math.cos(a) * radius, y, Math.sin(a) * radius);
});

// Cada enfeite é uma lista de [geometria, cor, neblina]. Sem neblina = luz que brilha de longe.
const tree = () => [
  [tube(0.22, 0.8, 0.4), 0x5a3818],
  [merge(cone(1.5, 1.6, 1.5), cone(1.15, 1.4, 2.4), cone(0.8, 1.3, 3.25)), 0x1e6a34],
  [cone(0.3, 0.45, 3.72), 0xf4f8ff],
  [star(0.3, 0, 4.15, 0), 0xffe060, false],
  [merge(...ring(5, 1.22, 1.1, 0), ...ring(3, 0.55, 2.75, 1)), 0xff3030, false],
  [merge(...ring(4, 0.9, 2.05, 0.6)), 0xffd030, false],
];
const snowman = () => [
  [merge(ball(0.7, 0, 0.6, 0), ball(0.48, 0, 1.55, 0), ball(0.33, 0, 2.2, 0)), 0xf4f8ff],
  [merge(tube(0.3, 0.45, 2.68), tube(0.45, 0.07, 2.47)), 0x1c1a20],
  [new THREE.ConeGeometry(0.08, 0.4, 5).rotateX(Math.PI / 2).translate(0, 2.2, 0.45), 0xf08020],
  [merge(tube(0.38, 0.16, 1.93), box(0.16, 0.55, 0.12, 0.24, 1.65, 0.36)), 0xd82828],
];
const gifts = (paper, ribbon) => () => [
  [merge(box(1, 0.8, 1, 0, 0.4, 0), box(0.65, 0.55, 0.65, 0.95, 0.28, 0.35)), paper],
  [merge(box(1.04, 0.84, 0.2, 0, 0.4, 0), box(0.2, 0.84, 1.04, 0, 0.4, 0), box(0.69, 0.59, 0.13, 0.95, 0.28, 0.35), box(0.45, 0.18, 0.18, 0, 0.9, 0)), ribbon],
];
const cane = () => [
  [merge(tube(0.13, 0.4, 0.2), tube(0.13, 0.4, 1), tube(0.13, 0.4, 1.8), box(0.26, 0.26, 0.26, 0.62, 2.12, 0)), 0xf4f0e8],
  [merge(tube(0.13, 0.4, 0.6), tube(0.13, 0.4, 1.4), box(0.45, 0.26, 0.26, 0.24, 2.12, 0), box(0.26, 0.3, 0.26, 0.62, 1.84, 0)), 0xd82828],
];
const PROPS = [tree, cane, snowman, tree, gifts(0xc82830, 0xf0c030), cane, tree, gifts(0x2060c0, 0xf0f0f8)];

const SPACING = 13, KERB = 1.4;
function addRoadside(group, { spotIsClear, isOpen, random }) {
  const blocked = ['gap', 'drop', 'bed', 'lift', 'bridge', 'split', 'ledge', 'cliff', 'enclosed', 'ownFloor'];
  const spots = PROPS.map(() => []);
  const spacing = SPACING / sceneryQuality().props;
  let n = 0;
  for (let d = 9; d < track.length; d += spacing) {
    const k = Math.floor(d / track.step) % track.count;
    if (track.pier || !isOpen(d) || blocked.some(flag => track[flag]?.[k] > 0)) continue;
    const side = n % 2 ? 1 : -1, t = trackAt(d);
    const lateral = side * (TRACK_WIDTH / 2 + KERB + (track.valley ? 0 : track.shoulder) + 2.2 + random() * 2);
    const x = t.x - t.tz * lateral, z = t.z + t.tx * lateral, y = track.heightAt(x, z);
    if (Math.abs(y - t.y) > 4 || !spotIsClear(x, z, TRACK_WIDTH / 2 + 2)) continue;
    spots[n++ % PROPS.length].push({ x, y, z, yaw: Math.atan2(t.tz * side, -t.tx * side) });   // de frente para a pista
  }
  const lamps = [], matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  PROPS.forEach((build, i) => {
    if (!spots[i].length) return;
    const meshes = build().map(([geometry, color, fog = true]) => {
      const mesh = new THREE.InstancedMesh(geometry, material(color, fog), spots[i].length);
      spots[i].forEach((spot, j) => mesh.setMatrixAt(j, matrix.compose(position.set(spot.x, spot.y, spot.z), turn.setFromAxisAngle(up, spot.yaw), one)));
      if (!fog) lamps.push({ material: mesh.material, color });
      return mesh;
    });
    addCulledInstances(group, meshes, spots[i].length);
  });
  return lamps;
}

// Pisca-pisca no alto e nos pilares do arco de chegada, com uma estrela em cima. Serve para o arco de qualquer bioma.
function addGateLights(gantry) {
  const top = new THREE.Box3().setFromObject(gantry).max.y - gantry.position.y;
  const postX = TRACK_WIDTH / 2 + 2.5, colors = BULBS.map(() => []);
  let n = 0;
  const bulb = (x, y) => { for (const z of [-1, 1]) colors[n % BULBS.length].push(box(0.24, 0.24, 0.24, x, y, z)); n++; };
  for (let x = -postX; x <= postX; x += 0.8) bulb(x, top + 0.1 + Math.abs(Math.sin(x * 1.2)) * 0.3);
  for (let y = 0.5; y < top; y += 0.6) for (const side of [-1, 1]) bulb(side * (postX - 1.1), y);
  const lamps = colors.map((parts, i) => {
    const mesh = new THREE.Mesh(merge(...parts), material(BULBS[i], false));
    gantry.add(mesh);
    return { material: mesh.material, color: BULBS[i] };
  });
  gantry.add(new THREE.Mesh(merge(star(0.9, 0, top + 1.3, 0), box(2.4, 0.18, 0.18, 0, top + 1.3, 0)), material(0xffe060, false)));
  return lamps;
}

export function buildChristmas(group, { spotIsClear, isOpen, random, onUpdate }) {
  const gantry = group.getObjectByName('gantry');
  const lamps = [...(gantry ? addGateLights(gantry) : []), ...addRoadside(group, { spotIsClear, isOpen, random })];
  onUpdate(time => {
    const step = Math.floor(time * 2.5);
    lamps.forEach((lamp, i) => lamp.material.color.setHex(lamp.color).multiplyScalar((step + i) % 3 ? 1 : 0.4));
  });
}

// Neve fina em volta do carro, por cima do clima do bioma. Pouca, para não esconder adversário.
const FLAKES = 450, AREA = { x: 60, y: 24, z: 60 };
const NO_SNOW = ['space', 'coalMine'];
export function createHolidaySnow(scene) {
  const offsets = new Float32Array(FLAKES * 3).map(() => Math.random() * 60), positions = new Float32Array(FLAKES * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xf4f8ff, size: 2, sizeAttenuation: false, fog: false }));
  points.frustumCulled = false;
  scene.add(points);
  let allowed = true, visible = true, density = 1, time = 0;
  const wrap = (value, size) => ((value % size) + size) % size - size / 2;
  return {
    setBiome(id) { allowed = !NO_SNOW.includes(id); },
    setVisible(value) { visible = value; },
    setDensity(value) { density = value; },
    update(dt, x, y, z) {
      time += dt;
      points.visible = allowed && visible;
      if (!points.visible) return;
      const count = Math.round(FLAKES * density);
      for (let i = 0; i < count * 3; i += 3) {
        offsets[i + 1] -= 2.4 * dt;
        positions[i] = x + wrap(offsets[i] - x, AREA.x) + Math.sin(time + i) * 0.6;
        positions[i + 1] = y + wrap(offsets[i + 1], AREA.y) + AREA.y * 0.35;
        positions[i + 2] = z + wrap(offsets[i + 2] - z, AREA.z);
      }
      geometry.setDrawRange(0, count);
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
