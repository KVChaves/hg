import * as THREE from 'three';
import { mix } from '../../art/shade.js';
import { createPartSet } from './carShade.js';
import { CAR_SHAPES, finOutline, sideWidthAt, SPOILER_FINS, surfaceAt } from './carShapes.js';

// Peças que servem em qualquer carroceria: os enfeites do aerofólio (filete das barbatanas, tubos de foguete),
// a turbina da frente, os canos laterais e as persianas do vidro traseiro. A frente do carro é z negativo.

const BLACK = 0x0a0a0c, DARK = 0x1c1c22, STEEL = 0x8a909c, CHROME = 0xd8dce6;
const HALF_PI = Math.PI / 2;
const ROCKETS = [[0.26, 1.2], [0.44, 1.38], [0.62, 1.56]];

function rockets({ bar, add }, model, color) {
  for (const s of [-1, 1]) for (const [x, z] of ROCKETS) {
    const base = surfaceAt(model, z) - 0.02;
    bar([s * x, base, z], [s * x, base + 0.34, z + 0.26], 0.045, color, { sides: 8 });
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), BLACK, { position: [s * x, base + 0.345, z + 0.264], rotation: [0.65, 0, 0] });
  }
}

// Filete na borda de cima da barbatana: brilho na asa de morcego, a cor do friso na longa.
function finEdge({ bar }, model, kind, color) {
  const fin = SPOILER_FINS[kind], { profile, base } = finOutline(model, fin);
  const edge = fin.edge.map(i => profile[i]);
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < edge.length; i++) {
      const [a, b] = [edge[i], edge[i + 1]].map(([z, y]) => [s * (fin.x + (y - base) * fin.lean), y, z]);
      bar(a, b, fin.thickness / 2 + 0.008, color, { sides: 4 });
    }
  }
}

// Asa de arrancada: lâmina alta sobre dois pés, com as placas nas pontas.
function bigWing({ box, bar }, model, color) {
  const deck = CAR_SHAPES[model].beltAt(2.05), y = deck + 0.44;
  for (const s of [-1, 1]) {
    bar([s * 0.52, deck - 0.02, 1.98], [s * 0.52, y, 2.1], 0.035, STEEL, { sides: 4 });
    box(0.05, 0.2, 0.42, color, [s * 0.94, y + 0.02, 2.12]);
  }
  box(1.84, 0.05, 0.34, color, [0, y, 2.12], [0.1, 0, 0]);
  box(1.84, 0.03, 0.14, mix(color, 0, 0.25), [0, y + 0.09, 2.22], [0.3, 0, 0]);
}

// Asa de stock car: uma chapa alta e inteiriça, com as laterais descendo até a lataria.
function stockWing({ box, prism }, model, color) {
  const deck = CAR_SHAPES[model].beltAt(2.05);
  box(1.72, 0.34, 0.07, color, [0, deck + 0.17, 2.18], [-0.22, 0, 0]);
  for (const s of [-1, 1]) prism([[1.55, deck - 0.03], [2.24, deck + 0.36], [2.26, deck - 0.03]], s * 0.82, s * 0.88, color);
}

// Escudo à prova de balas erguido atrás do vidro traseiro (só enfeite).
function rearShield({ box, add }, model, color) {
  const z = Math.min(CAR_SHAPES[model].greenhouse.rear.z + 0.12, 2.12), base = surfaceAt(model, z);
  box(1.18, 0.46, 0.04, color, [0, base + 0.22, z + 0.05], [-0.15, 0, 0]);
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) add(new THREE.SphereGeometry(0.025, 5, 4), DARK, { position: [x, base + 0.38, z + 0.095] });
}

const SPOILER_EXTRAS = {
  bigwing: (parts, spec) => bigWing(parts, spec.model, spec.spoilerColor ?? CHROME),
  stockwing: (parts, spec) => stockWing(parts, spec.model, spec.spoilerColor ?? spec.primary),
  shield: (parts, spec) => rearShield(parts, spec.model, spec.spoilerColor ?? STEEL),
  finBat: (parts, spec) => finEdge(parts, spec.model, 'finBat', mix(spec.spoilerColor ?? spec.secondary, 0xffffff, 0.12)),
  finLong: (parts, spec) => finEdge(parts, spec.model, 'finLong', spec.trimColor ?? 0xe8e4dc),
  finRockets: (parts, spec) => { finEdge(parts, spec.model, 'finRockets', spec.trimColor ?? 0xe8e4dc); rockets(parts, spec.model, CHROME); },
  rockets: (parts, spec) => rockets(parts, spec.model, spec.spoilerColor ?? CHROME),
};

const FRONTS = {
  // Rosto de desenho: os olhos são pintados no para-brisa (carLivery.js) e o sorriso vai no nariz.
  face({ add }, spec) {
    const nose = CAR_SHAPES[spec.model].stations[0], y = (nose.floor + nose.belt) / 2 + 0.2;
    const z = nose.z - 0.05, sweep = Math.PI * 0.64, turn = Math.PI * 1.18;
    add(new THREE.TorusGeometry(0.36, 0.06, 4, 16, sweep), 0xf4f4f0, { position: [0, y, z], rotation: [0, 0, turn] });
    add(new THREE.TorusGeometry(0.43, 0.025, 4, 16, sweep), BLACK, { position: [0, y, z - 0.01], rotation: [0, 0, turn] });
    add(new THREE.TorusGeometry(0.3, 0.022, 4, 16, sweep), BLACK, { position: [0, y, z - 0.01], rotation: [0, 0, turn] });
  },
  // Turbina no nariz: aro, fundo negro, pás e o cone central.
  turbine({ add, box, cone }, spec, color) {
    const shape = CAR_SHAPES[spec.model], nose = shape.stations[0];
    const z = Math.min(nose.z, ...shape.pods.map(pod => pod.sections[0][0])) - 0.03;
    const y = spec.model === 'bat89' ? 0.64 : (nose.floor + nose.belt) / 2 + 0.02;
    add(new THREE.TorusGeometry(0.25, 0.055, 6, 16), color, { position: [0, y, z] });
    add(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 16), BLACK, { position: [0, y, z + 0.01], rotation: [HALF_PI, 0, 0] });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      box(0.18, 0.035, 0.02, STEEL, [Math.cos(a) * 0.13, y + Math.sin(a) * 0.13, z - 0.015], [0, 0, a + 0.4]);
    }
    cone(0.1, 0.2, DARK, [0, y, z - 0.1], [-HALF_PI, 0, 0], 10);
  },
};

const SIDES = {
  // Dois canos grossos saindo antes da roda de trás.
  // Escape corrido: um cano grosso pela soleira, alimentado por três coletores.
  lake({ bar, cone }, color, model) {
    const x = sideWidthAt(model, 0.1, 0.34) + 0.08;
    for (const s of [-1, 1]) {
      bar([s * x, 0.28, -0.85], [s * x, 0.28, 0.9], 0.065, color, { sides: 8 });
      cone(0.065, 0.16, DARK, [s * x, 0.28, 0.98], [-HALF_PI, 0, 0], 8);
      for (const z of [-0.84, -0.7, -0.56]) bar([s * (x - 0.22), 0.56, z - 0.16], [s * x, 0.3, z], 0.03, color);
    }
  },
  stacked({ bar }, color) {
    for (const s of [-1, 1]) for (const [y, x] of [[0.24, 1.0], [0.33, 0.98]]) {
      bar([s * 0.9, y + 0.06, 0.2], [s * x, y, 0.42], 0.045, mix(color, 0, 0.2));
      bar([s * x, y, 0.42], [s * x, y, 0.9], 0.05, color, { sides: 8 });
    }
  },
  // Tambor atrás da roda da frente e canos corridos pela soleira.
  chrome({ add, bar }, color) {
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 12), DARK, { position: [s * 0.94, 0.56, -0.5], rotation: [0, 0, HALF_PI] });
      add(new THREE.TorusGeometry(0.12, 0.028, 5, 12), color, { position: [s * 1.02, 0.56, -0.5], rotation: [0, HALF_PI, 0] });
      for (const dy of [0, 0.1]) bar([s * 0.97, 0.3 + dy, -0.45], [s * 0.97, 0.34 + dy, 0.35], 0.035, color);
    }
  },
};

// Persianas sobre o vidro traseiro; sem teto não há vidro para cobrir.
function slats({ box }, model, color) {
  const { open, greenhouse: { roofRear, rear } } = CAR_SHAPES[model];
  if (open) return;
  for (let i = 1; i < 5; i++) {
    const t = i / 5, mixed = (a, b) => a + (b - a) * t;
    box(mixed(roofRear.width, rear.width) * 2 + 0.02, 0.02, 0.07, color, [0, mixed(roofRear.y, rear.y) + 0.03, mixed(roofRear.z, rear.z)]);
  }
}

export function createMounts(spec) {
  const parts = createPartSet();
  SPOILER_EXTRAS[spec.spoiler]?.(parts, spec);
  FRONTS[spec.front]?.(parts, spec, spec.frontColor ?? 0x5a5e68);
  SIDES[spec.side]?.(parts, spec.sideColor ?? STEEL, spec.model);
  if (spec.louver === 'slats') slats(parts, spec.model, spec.louverColor ?? DARK);
  return parts;
}
