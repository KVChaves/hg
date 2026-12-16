import * as THREE from 'three';
import { track } from '../track.js';

// Paredes da pista dividida (mapLayout.placeSplits, `hedge`): uma no meio, separando as duas faixas, e uma de cada lado
// fechando a beira. Ficam rentes ao limite que segura o carro (track.forkAt) e seguram tiro.
// `texture` se repete a cada 4 m ao longo da pista.
const SINK = 1.2;
export function addSplitWalls(ctx, { height, texture }) {
  const sections = ctx.layout.splits.filter(split => split.hedge);
  if (!sections.length) return sections;
  const { count, step, px, py, pz, tx, tz, split, wall } = track;
  const positions = [], uvs = [], index = [];
  // Prisma ao longo da pista entre as bordas laterais `from(k)` e `to(k)`: lado, topo, lado e as duas tampas.
  const prism = (k0, k1, from, to) => {
    const base = positions.length / 3;
    for (let k = k0; k <= k1; k++) {
      const i = k % count, a = from(i), b = to(i), u = i * step / 4;
      const at = (lat, y) => [px[i] - tz[i] * lat, py[i] + y, pz[i] + tx[i] * lat];
      positions.push(...at(a, -SINK), ...at(a, height), ...at(b, height), ...at(b, -SINK));
      uvs.push(u, 0, u, 0.7, u, 0.7 + Math.abs(b - a) / 4, u, 1.4 + Math.abs(b - a) / 4);
    }
    const stations = k1 - k0 + 1;
    for (let s = 0; s < stations - 1; s++) for (let v = 0; v < 3; v++) {
      const p = base + s * 4 + v, q = p + 4;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
    for (const s of [0, stations - 1]) { const p = base + s * 4; index.push(p, p + 1, p + 2, p, p + 2, p + 3); }
  };
  for (const section of sections) {
    const k0 = Math.ceil(section.start / step), k1 = Math.floor((section.start + section.length) / step);
    prism(k0, k1, k => -Math.max(0.25, split[k]), k => Math.max(0.25, split[k]));
    for (const side of [-1, 1]) prism(k0, k1, k => (side < 0 ? -wall[k] - 1.6 : wall[k] + 0.05), k => (side < 0 ? -wall[k] - 0.05 : wall[k] + 1.6));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const walls = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  walls.userData.stopsShots = true;
  ctx.group.add(walls);
  return sections;
}
