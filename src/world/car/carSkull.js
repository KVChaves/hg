import * as THREE from 'three';
import { mix } from '../../art/shade.js';
import { createPartSet } from './carShade.js';

// Caveira do capô: crânio facetado, órbitas fundas com brasas, mandíbula entreaberta e ossos cruzados.
// A frente do carro é z negativo.

const SOCKET = 0x0c0a0c, EMBER = 0xff3a14, GLINT = 0xffc040;
const SCALE = 1.2, TILT = 0.14;                       // o rosto olha um pouco para cima

// Fatias do crânio, da testa à nuca: [z, meia largura, base, topo].
const CRANIUM = [
  [-0.14, 0.15, 0.17, 0.39],
  [-0.09, 0.19, 0.16, 0.45],
  [0.03, 0.21, 0.17, 0.49],
  [0.14, 0.19, 0.19, 0.46],
  [0.21, 0.12, 0.23, 0.39],
];
// Contorno de cada fatia em (x, y) relativos, no sentido anti-horário; mais largo em cima que embaixo.
const RING = [[0.62, 0], [0.88, 0.2], [1, 0.52], [0.9, 0.8], [0.52, 0.97], [0, 1], [-0.52, 0.97], [-0.9, 0.8], [-1, 0.52], [-0.88, 0.2], [-0.62, 0]];

function craniumGeometry() {
  const positions = [];
  const rings = CRANIUM.map(([z, width, y0, y1]) => RING.map(([u, v]) => [u * width, y0 + v * (y1 - y0), z]));
  const triangle = (...points) => points.forEach(point => positions.push(...point));
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = 0; k < RING.length; k++) {
      const next = (k + 1) % RING.length;
      triangle(a[k], a[next], b[next]);
      triangle(a[k], b[next], b[k]);
    }
  }
  for (const [ring, front] of [[rings[0], true], [rings.at(-1), false]]) {
    const center = [0, ring.reduce((sum, p) => sum + p[1], 0) / ring.length, ring[0][2]];
    ring.forEach((point, k) => {
      const next = ring[(k + 1) % ring.length];
      triangle(center, front ? next : point, front ? point : next);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export function createHoodSkull(color) {
  const parts = createPartSet(), { add, box, bar } = parts;
  const bone = mix(color, 0xffffff, 0.12), shade = mix(color, 0, 0.18), deep = mix(color, 0, 0.45);
  const tooth = mix(color, 0xfff8e4, 0.6);

  const head = new THREE.Group();
  head.position.set(0, 0.02, 0);
  head.rotation.x = TILT;
  parts.group.add(head);

  // Placa no plano (x, y) com espessura de z0 a z1: dá relevo ao rosto.
  const plate = (points, z0, z1, tone) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
    geometry.translate(0, 0, z0);
    return add(geometry, tone, { parent: head });
  };

  add(craniumGeometry(), bone, { parent: head });

  for (const side of [-1, 1]) {
    const mirrored = points => points.map(([x, y]) => [side * x, y]);
    // Órbita inclinada (cara de bravo) com a brasa no fundo.
    plate(mirrored([[0.03, 0.27], [0.055, 0.315], [0.15, 0.355], [0.165, 0.29], [0.125, 0.24], [0.06, 0.237]]), -0.152, -0.13, SOCKET);
    plate(mirrored([[0.075, 0.285], [0.097, 0.31], [0.12, 0.285], [0.097, 0.262]]), -0.158, -0.15, EMBER);
    box(0.016, 0.016, 0.006, GLINT, [side * 0.097, 0.288, -0.16], undefined, head);
    // Sobrancelha saliente, maçã do rosto e arco zigomático indo para trás.
    plate(mirrored([[0.012, 0.3], [0.17, 0.372], [0.18, 0.41], [0.06, 0.39], [0.005, 0.35]]), -0.185, -0.11, bone);
    plate(mirrored([[0.075, 0.225], [0.17, 0.27], [0.185, 0.22], [0.14, 0.17], [0.09, 0.175]]), -0.18, -0.1, shade);
    bar([side * 0.168, 0.235, -0.12], [side * 0.19, 0.22, 0.04], 0.025, shade, { parent: head });
    // Têmpora afundada.
    box(0.012, 0.09, 0.1, deep, [side * 0.196, 0.28, 0.01], [0, side * 0.12, 0], head);
  }

  // Ponte e cavidade do nariz.
  plate([[-0.025, 0.31], [0.025, 0.31], [0.018, 0.255], [-0.018, 0.255]], -0.17, -0.13, bone);
  plate([[0, 0.258], [0.042, 0.188], [0.016, 0.175], [0, 0.196], [-0.016, 0.175], [-0.042, 0.188]], -0.168, -0.135, SOCKET);

  // Maxilar de cima, a boca escura e a fileira de dentes.
  plate([[-0.105, 0.18], [0.105, 0.18], [0.095, 0.125], [-0.095, 0.125]], -0.16, -0.02, shade);
  box(0.17, 0.08, 0.1, SOCKET, [0, 0.095, -0.09], undefined, head);
  const teeth = (y, height, z, xs) => xs.forEach(x => box(0.027, height, 0.025, tooth, [x, y, z], undefined, head));
  teeth(0.11, 0.04, -0.158, [-0.048, -0.016, 0.016, 0.048]);
  teeth(0.07, 0.035, -0.158, [-0.048, -0.016, 0.016, 0.048]);
  for (const side of [-1, 1]) {
    add(new THREE.ConeGeometry(0.019, 0.075, 4), tooth, { position: [side * 0.082, 0.093, -0.157], rotation: [Math.PI, 0, 0], parent: head });   // presa de cima
    add(new THREE.ConeGeometry(0.015, 0.05, 4), tooth, { position: [side * 0.078, 0.076, -0.162], parent: head });                             // presa de baixo
    // Ramo da mandíbula subindo até o crânio.
    bar([side * 0.115, 0.045, -0.08], [side * 0.17, 0.22, 0.03], 0.028, shade, { parent: head, radiusEnd: 0.022 });
  }
  plate([[-0.12, 0.062], [0.12, 0.062], [0.085, 0.005], [0.035, -0.01], [-0.035, -0.01], [-0.085, 0.005]], -0.162, -0.06, bone);   // queixo

  // Rachadura no alto, visível para quem vem atrás.
  const crack = [[0.02, 0.5, 0.03], [0.055, 0.49, 0.08], [0.035, 0.477, 0.13], [0.075, 0.442, 0.17], [0.06, 0.41, 0.2]];
  crack.slice(1).forEach((point, i) => bar(crack[i], point, 0.008, deep, { parent: head, sides: 4 }));
  // Nuca e primeira vértebra apoiando no capô.
  bar([0, 0, 0.06], [0, 0.2, 0.07], 0.07, deep, { parent: head, radiusEnd: 0.055 });

  // Ossos cruzados deitados no capô, com as duas cabeças em cada ponta.
  for (const side of [-1, 1]) {
    const y = 0.035 + side * 0.008, from = [-0.34, y, -side * 0.24], to = [0.34, y, side * 0.24];
    bar(from, to, 0.032, shade);
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const across = [-(to[2] - from[2]) / length * 0.037, (to[0] - from[0]) / length * 0.037];
    for (const [x, , z] of [from, to]) {
      for (const s of [-1, 1]) add(new THREE.IcosahedronGeometry(0.05, 0), bone, { position: [x + across[0] * s, y, z + across[1] * s] });
    }
  }

  parts.group.scale.setScalar(SCALE);
  return parts.group;
}
