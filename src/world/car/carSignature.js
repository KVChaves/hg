import * as THREE from 'three';
import { Raster } from '../../art/raster.js';
import { mix } from '../../art/shade.js';
import { rasterText, textWidth } from '../../art/font.js';
import { pixelTexture } from '../textures.js';
import { createPartSet } from './carShade.js';
import { CAR_SHAPES, sideWidthAt } from './carShapes.js';
import { decalSpot } from './carLivery.js';
import { CLASSIC_DETAILS } from './carClassics.js';

// Peças 3D fixas dos carros de assinatura (cockpit, bolhas, detalhes de nariz e traseira) e as placas dos adesivos
// redondos, que servem em qualquer carro. A forma da lataria está em carShapes.js e as peças trocáveis em carMounts.js.
// Nada aqui conta como acerto. A frente do carro aponta para z negativo.

const BLACK = 0x0a0a0c, DARK = 0x1c1c22, STEEL = 0x8a909c, CHROME = 0xd8dce6, RED = 0xc81c1c, BLOOD = 0x7a0c10;
const HALF_PI = Math.PI / 2;
const noRaycast = () => {};

// Banco com encosto e apoio de cabeça.
function seat({ box }, x, z, color) {
  box(0.4, 0.12, 0.46, color, [x, 0.52, z]);
  box(0.4, 0.52, 0.12, color, [x, 0.78, z + 0.26], [0.2, 0, 0]);
  box(0.24, 0.16, 0.1, mix(color, 0, 0.2), [x, 1.08, z + 0.33], [0.2, 0, 0]);
  for (const s of [-1, 1]) box(0.06, 0.4, 0.14, mix(color, 0, 0.3), [x + s * 0.2, 0.74, z + 0.22], [0.2, 0, 0]);
}

// Interior à mostra do cockpit aberto: assoalho, forro, painel, dois bancos e volante.
function cockpit(parts, model, lining, seats) {
  const { open, beltAt } = CAR_SHAPES[model], { box, add, bar } = parts;
  const { z0, z1, halfWidth, floor } = open, length = z1 - z0, middle = (z0 + z1) / 2, rim = beltAt(middle);
  box(halfWidth * 2, 0.04, length, mix(lining, 0, 0.5), [0, floor, middle]);
  for (const s of [-1, 1]) box(0.03, rim - floor, length, lining, [s * (halfWidth - 0.01), (rim + floor) / 2, middle]);
  for (const z of [z0 + 0.01, z1 - 0.01]) box(halfWidth * 2, beltAt(z) - floor, 0.03, lining, [0, (beltAt(z) + floor) / 2, z]);
  box(halfWidth * 2, 0.14, 0.22, DARK, [0, beltAt(z0) - 0.06, z0 + 0.12]);        // painel
  box(0.1, 0.2, length - 0.2, DARK, [0, floor + 0.12, middle]);                    // console
  for (const x of [-0.31, 0.31]) seat(parts, x, middle, seats);
  add(new THREE.TorusGeometry(0.14, 0.022, 5, 14), BLACK, { position: [-0.31, 0.92, z0 + 0.34], rotation: [-0.35, 0, 0] });
  bar([-0.31, 0.92, z0 + 0.34], [-0.31, 0.8, z0 + 0.14], 0.02, STEEL);
}

// Para-brisa curvo e transparente: meia-coroa que abraça o piloto, fechando um pouco no alto.
function windscreen(extra, { x = 0, y, z, width, depth, height, color = 0x9ad0f0 }) {
  const geometry = new THREE.CylinderGeometry(0.72, 1, height, 12, 1, true, HALF_PI, Math.PI);
  geometry.translate(0, height / 2, 0);
  geometry.scale(width, 1, depth);
  const glass = extra.mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(x, y, z);
  const edge = new THREE.TorusGeometry(0.72, 0.018, 4, 16, Math.PI);     // aro no alto do vidro
  edge.rotateX(-HALF_PI);
  edge.scale(width, 1, depth);
  extra.parts.add(edge, CHROME, { position: [x, y + height, z] });
}

// Placa nas duas laterais, sem sair espelhada em nenhuma.
function doorEmblem(extra, canvas, { model, y, z, width, height }) {
  const material = new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const x = Math.max(...[-0.4, 0, 0.4].map(t => sideWidthAt(model, z + t * width, y))) + 0.012;
  for (const s of [-1, 1]) {
    const mesh = extra.mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(s * x, y, z);
    mesh.rotation.y = s * HALF_PI;
  }
}

function racingNumber(label, color) {
  const r = new Raster(32, 32), scale = label.length > 1 ? 2 : 3;
  const dark = ((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255) < 200;   // número escuro vai em disco branco
  r.disc(16, 16, 15, color);
  r.disc(16, 16, dark ? 13.5 : 12.5, dark ? 0xf4f0e8 : 0xf8c828);
  rasterText(r, label, Math.round(16 - textWidth(label, scale) / 2), Math.round(16 - 3.5 * scale), color, scale, scale);
  return r.commit();
}

function batEmblem(color) {
  const r = new Raster(40, 24);
  const oval = (rx, ry, tone) => r.ellipse(20, 12, rx, ry, tone);
  oval(19, 11, color);
  oval(16, 8.5, 0xf4f0e8);
  r.poly([[5, 11], [13, 7], [17, 10], [18, 7], [20, 9], [22, 7], [23, 10], [27, 7], [35, 11], [29, 13], [25, 12], [23, 16], [20, 14], [17, 16], [15, 12], [11, 13]], mix(color, 0, 0.18));
  return r.commit();
}

// Número grande sobre o relâmpago: amarelo com contorno escuro.
function boltNumber(label, color) {
  const r = new Raster(40, 28), scale = 3, x = Math.round(20 - textWidth(label, scale) / 2), y = 4;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) rasterText(r, label, x + dx, y + dy, 0x14100c, scale, scale);
  rasterText(r, label, x, y, color, scale, scale);
  return r.commit();
}

// Adesivos redondos nas laterais (número e morcego). No teto, capô ou porta-malas quem desenha é a pintura.
function decalPlates(extra, spec) {
  const k = spec.decalScale ?? 1;
  if (spec.decal === 'lightning') {
    doorEmblem(extra, boltNumber(spec.decalNumber ?? '95', spec.glyph ?? 0xf8c420), { model: spec.model, z: 0.2, y: 0.66, width: 0.66 * k, height: 0.46 * k });
    return;
  }
  if (!['roundel', 'bat', 'mach', 'twin'].includes(spec.decal)) return;
  const spot = spec.decal === 'mach' || spec.decal === 'twin' ? { region: 'side', z: 0.0, y: 0.66 } : decalSpot(spec);
  if (spot.region !== 'side') return;
  const color = spec.glyph ?? 0xd81c1c, bat = spec.decal === 'bat';
  const canvas = bat ? batEmblem(color) : racingNumber(spec.decalNumber ?? '27', color);
  doorEmblem(extra, canvas, { model: spec.model, z: spot.z, y: spot.y, width: (bat ? 0.4 : 0.44) * k, height: (bat ? 0.24 : 0.44) * k });
}

const DETAILS = {
  mach5(extra, spec) {
    const { box, bar, add } = extra.parts;
    cockpit(extra.parts, 'mach5', 0x8a1010, 0xd82020);
    windscreen(extra, { y: 0.86, z: -0.3, width: 0.68, depth: 0.44, height: 0.38 });
    // arco atrás dos bancos, na cor da lataria
    for (const x of [-0.31, 0.31]) box(0.46, 0.1, 0.24, spec.primary, [x, 0.98, 0.86]);
    // faróis redondos nas pontas, entradas de ar do nariz e serras recolhidas
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.09, 8, 6), 0xfff4c0, { position: [s * 0.68, 0.64, -1.98] });
      box(0.2, 0.1, 0.04, BLACK, [s * 0.3, 0.4, -2.02], [0, s * 0.5, 0]);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), CHROME, { position: [s * 0.4, 0.36, -2.0], rotation: [0, 0, HALF_PI] });
    }
    bar([0, 0.5, -2.34], [0, 0.44, -2.42], 0.03, spec.primary);
  },

  bat89(extra, spec) {
    const { box, bar, add, cone } = extra.parts, body = spec.primary;
    // dentes do para-choque dianteiro
    for (const s of [-1, 1]) cone(0.05, 0.26, body, [s * 0.4, 0.34, -2.34], [-HALF_PI, 0, 0], 4);
    // entrada de ar sobre a cabine e a quilha que desce até a traseira
    box(0.4, 0.13, 0.34, body, [0, 1.39, 0.66]);
    box(0.3, 0.07, 0.02, BLACK, [0, 1.4, 0.48]);
    bar([0, 1.36, 0.8], [0, 0.98, 1.75], 0.06, body, { sides: 4 });
    // moldura da cabine
    for (const s of [-1, 1]) {
      bar([s * 0.5, 0.88, -0.45], [s * 0.37, 1.33, 0.15], 0.03, body, { sides: 4 });
      bar([s * 0.37, 1.33, 0.15], [s * 0.37, 1.35, 0.75], 0.03, body, { sides: 4 });
    }
    // turbina traseira
    add(new THREE.TorusGeometry(0.22, 0.06, 6, 14), STEEL, { position: [0, 0.66, 2.24] });
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 14), BLACK, { position: [0, 0.66, 2.22], rotation: [HALF_PI, 0, 0] });
    add(new THREE.SphereGeometry(0.07, 8, 6), 0xff7a20, { position: [0, 0.66, 2.23] });
  },

  bat66(extra, spec) {
    const { box, bar, add, cone } = extra.parts;
    cockpit(extra.parts, 'bat66', BLOOD, RED);
    // duas bolhas, uma para cada piloto, e a divisória entre elas
    for (const x of [-0.34, 0.34]) windscreen(extra, { x, y: 0.88, z: -0.28, width: 0.34, depth: 0.34, height: 0.34 });
    bar([0, 0.9, -0.56], [0, 1.22, -0.4], 0.025, CHROME);
    // boca cromada, lâmina do nariz e escudo no capô
    for (const y of [0.44, 0.52]) bar([-0.46, y, -2.3], [0.46, y, -2.3], 0.018, CHROME);
    cone(0.06, 0.22, spec.primary, [0, 0.58, -2.4], [-HALF_PI, 0, 0], 4);
    box(0.14, 0.03, 0.1, spec.secondary, [0, 0.96, -0.9]);
  },

  interceptor(extra) {
    const { box } = extra.parts;
    for (const s of [-1, 1]) {
      box(0.18, 0.1, 0.1, BLACK, [s * 0.98, 1.06, -0.28]);        // retrovisor
    }
    // para-choques pretos e a placa
    box(1.86, 0.13, 0.12, DARK, [0, 0.42, -2.28]);
    box(1.82, 0.13, 0.1, DARK, [0, 0.46, 2.24]);
    box(0.42, 0.13, 0.02, 0xe8e4d4, [-0.26, 0.38, -2.35]);
  },
};

export function createSignatureDetails(spec) {
  const parts = createPartSet(), geometries = [], materials = new Set();
  // Malhas com material próprio (vidro, emblema, luz): também não contam como acerto.
  const mesh = (geometry, material) => {
    const object = new THREE.Mesh(geometry, material);
    object.raycast = noRaycast;
    geometries.push(geometry);
    materials.add(material);
    parts.group.add(object);
    return object;
  };
  (DETAILS[spec.model] ?? CLASSIC_DETAILS[spec.model])?.({ parts, mesh }, spec);
  decalPlates({ parts, mesh }, spec);
  return {
    group: parts.group,
    dispose() {
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => { material.map?.dispose(); material.dispose(); });
      parts.dispose();
    },
  };
}
