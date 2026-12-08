import * as THREE from 'three';

// Modelagem por peças: um modelo é uma lista de formas simples (caixa, cilindro, cone...) com posição, giro e cor.
// No fim as peças da mesma cor viram uma geometria só, então um modelo cheio de detalhe custa poucas chamadas de
// desenho. `parts()` devolve a lista no formato do propKit (scatter, nearRoad, alongRoad), para espalhar o modelo
// instanciado; `group()` devolve um THREE.Group pronto para pôr na cena.

const matrix = new THREE.Matrix4(), euler = new THREE.Euler(), quaternion = new THREE.Quaternion();
const position = new THREE.Vector3(), scale = new THREE.Vector3();

// Aplica posição, giro (radianos, ordem YXZ) e escala a uma geometria (muda a própria geometria e a devolve).
export function place(geometry, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  euler.set(rx, ry, rz, 'YXZ');
  matrix.compose(position.set(x, y, z), quaternion.setFromEuler(euler), scale.set(sx, sy, sz));
  return geometry.applyMatrix4(matrix);
}

// Junta geometrias numa só (posição e, se todas tiverem, coordenadas de textura).
export function merge(geometries) {
  const flat = geometries.map(geometry => (geometry.index ? geometry.toNonIndexed() : geometry));
  const total = flat.reduce((sum, geometry) => sum + geometry.attributes.position.count, 0);
  const withUv = flat.every(geometry => geometry.attributes.uv);
  const pos = new Float32Array(total * 3), uv = withUv ? new Float32Array(total * 2) : null;
  let offset = 0;
  for (const geometry of flat) {
    pos.set(geometry.attributes.position.array, offset * 3);
    if (uv) uv.set(geometry.attributes.uv.array, offset * 2);
    offset += geometry.attributes.position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

// Segmento de viga entre dois pontos ([x, y, z]), de seção `w` x `d`.
export function beam(from, to, w = 0.3, d = w) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), span = b.clone().sub(a), length = span.length();
  const geometry = new THREE.BoxGeometry(w, length, d);
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
  matrix.compose(a.add(b).multiplyScalar(0.5), quaternion, scale.set(1, 1, 1));
  return geometry.applyMatrix4(matrix);
}

// Formas básicas com o pé na origem quando faz sentido (`foot`), para montar de baixo para cima.
export const shapes = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (top, bottom, h, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides),
  cone: (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides),
  ball: (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail),
  rock: (r) => new THREE.DodecahedronGeometry(r, 0),
  torus: (r, tube, sides = 6, segments = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, sides, segments, arc),
  plane: (w, h) => new THREE.PlaneGeometry(w, h),
};

// Modelo por cores. `glow`: cores que brilham através da neblina (lâmpadas, lava, olhos).
export function createModel() {
  const byColor = new Map(), glowing = new Set();
  const model = {
    add(color, geometry, transform, { glow = false } = {}) {
      if (transform) place(geometry, transform);
      if (!byColor.has(color)) byColor.set(color, []);
      byColor.get(color).push(geometry);
      if (glow) glowing.add(color);
      return model;
    },
    // Peças para o propKit: uma por cor, com material liso.
    parts(extra = {}) {
      return [...byColor].map(([color, geometries]) => ({
        geometry: merge(geometries),
        material: new THREE.MeshBasicMaterial({ color, ...(glowing.has(color) ? { fog: false } : {}), ...extra }),
      }));
    },
    group(extra = {}) {
      const group = new THREE.Group();
      for (const { geometry, material } of model.parts(extra)) group.add(new THREE.Mesh(geometry, material));
      return group;
    },
  };
  return model;
}
