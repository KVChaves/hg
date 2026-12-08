import * as THREE from 'three';
import { Raster } from '../../art/raster.js';
import { mix } from '../../art/shade.js';
import { pixelTexture } from '../textures.js';
import { CAR_SHAPES } from './carShapes.js';
import { createPartSet } from './carShade.js';
import { createHoodSkull } from './carSkull.js';

// Acessórios colados no capô. `kind` vem de CAR_SLOTS.hood; cada um usa a cor escolhida.

const SLOPE_SPAN = 0.4;                               // metros para os dois lados ao medir a inclinação do capô
const DARK = 0x0a0a0c, METAL = 0x8a8c92;

const solid = color => new THREE.MeshBasicMaterial({ color });

function box(group, [w, h, d], [x, y, z], color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), solid(color));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function paintDecal(draw) {
  const r = new Raster(64, 52);
  draw(r);
  return r.commit();
}

function decal(group, canvas) {
  const material = new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.98), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  group.add(mesh);
}

function starPoints(cx, cy, outer, inner) {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI / 5, radius = i % 2 ? inner : outer;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

const BUILDERS = {
  skull(group, color) {
    group.add(createHoodSkull(color));
  },
  // Motor V8 sem capô: bloco, tampas de válvula, três carburadores e os coletores.
  engine(group, color) {
    const parts = createPartSet(), { box: block, add, bar } = parts, iron = 0x4a4e56;
    block(0.42, 0.24, 0.72, iron, [0, 0.08, 0]);
    for (const s of [-1, 1]) {
      block(0.17, 0.1, 0.64, color, [s * 0.18, 0.23, 0], [0, 0, -s * 0.55]);
      for (const z of [-0.22, 0, 0.22]) bar([s * 0.22, 0.14, z], [s * 0.4, -0.12, z + 0.1], 0.035, color);
    }
    block(0.18, 0.08, 0.52, iron, [0, 0.26, 0]);
    for (const z of [-0.2, 0, 0.2]) {
      add(new THREE.CylinderGeometry(0.085, 0.06, 0.12, 10), color, { position: [0, 0.35, z] });
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), 0x14141a, { position: [0, 0.42, z] });
    }
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), color, { position: [0, 0.06, -0.39], rotation: [Math.PI / 2, 0, 0] });
    group.add(parts.group);
  },
  // Compressor atravessando o capô, com polia na frente e a tomada de ar em cima.
  blower(group, color) {
    const parts = createPartSet(), { box: block, add, prism } = parts;
    const trim = mix(color, 0, 0.35), HALF_PI = Math.PI / 2;
    block(0.58, 0.06, 0.66, DARK, [0, 0.02, 0]);
    block(0.34, 0.14, 0.5, trim, [0, 0.1, 0]);
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 10), color, { position: [0, 0.23, 0], rotation: [HALF_PI, 0, 0] });
    for (let z = -0.19; z < 0.26; z += 0.11) add(new THREE.TorusGeometry(0.145, 0.014, 4, 12), trim, { position: [0, 0.23, z] });
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), 0x1c1c22, { position: [0, 0.21, -0.31], rotation: [HALF_PI, 0, 0] });
    add(new THREE.SphereGeometry(0.04, 6, 4), color, { position: [0, 0.21, -0.35] });
    prism([[-0.27, 0.36], [0.17, 0.34], [0.17, 0.44], [-0.35, 0.52]], -0.2, 0.2, mix(color, 0, 0.18));
    block(0.34, 0.1, 0.03, DARK, [0, 0.45, -0.34], [-0.1, 0, 0]);
    group.add(parts.group);
  },
  scoop(group, color) {
    box(group, [0.74, 0.05, 1.0], [0, 0.025, 0.05], mix(color, 0, 0.25));
    box(group, [0.6, 0.13, 0.62], [0, 0.11, 0.16], color);
    box(group, [0.5, 0.09, 0.02], [0, 0.11, -0.16], DARK);
    box(group, [0.64, 0.03, 0.66], [0, 0.185, 0.16], mix(color, 0xffffff, 0.25));
  },
  horns(group, color) {
    box(group, [0.5, 0.08, 0.26], [0, 0.04, 0], mix(color, 0, 0.45));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.6, 7), solid(color));
      horn.rotation.z = -side * 1.1;
      horn.position.set(side * 0.42, 0.22, 0);
      group.add(horn);
      box(group, [0.14, 0.13, 0.15], [side * 0.18, 0.13, 0], mix(color, 0, 0.3));
    }
  },
  star(group, color) {
    decal(group, paintDecal(r => {
      r.poly(starPoints(32, 27, 26, 12), DARK);
      r.poly(starPoints(32, 27, 21, 8.5), color);
    }));
  },
  target(group, color) {
    decal(group, paintDecal(r => {
      r.disc(32, 26, 26, DARK);
      r.ring(32, 26, 24, 19, color);
      r.ring(32, 26, 13, 8, color);
      r.disc(32, 26, 3.5, color);
      r.rect(30, 0, 4, 52, color);
      r.rect(4, 24, 56, 4, color);
    }));
  },
};

export function createHoodOrnament(kind, color, model) {
  const group = new THREE.Group(), { stations, greenhouse, beltAt } = CAR_SHAPES[model];
  const z = (stations[1].z + greenhouse.front.z) / 2;
  group.position.set(0, beltAt(z), z);
  group.rotation.x = -Math.atan((beltAt(z + SLOPE_SPAN) - beltAt(z - SLOPE_SPAN)) / (SLOPE_SPAN * 2));
  BUILDERS[kind]?.(group, color);
  return group;
}

export function disposeHoodOrnament(group) {
  group.traverse(object => {
    object.geometry?.dispose();
    object.material?.map?.dispose();
    if (!object.material?.vertexColors) object.material?.dispose();   // o material sombreado é compartilhado (carShade.js)
  });
}
