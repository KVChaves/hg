import * as THREE from 'three';
import { mix } from '../../art/shade.js';

// Peças 3D fixas dos carros de cinema (faróis, grades, para-choques, retrovisores). A forma está em carShapes.js e
// as peças trocáveis (motor exposto, escape corrido, asas, rosto) em carHood.js e carMounts.js.

const BLACK = 0x0a0a0c, DARK = 0x1c1c22, STEEL = 0x8a909c, CHROME = 0xd8dce6, LAMP = 0xfff4c8, AMBER = 0xf09820;
const HALF_PI = Math.PI / 2;

// Farol redondo de frente: aro, lente e miolo.
function lamp({ add }, x, y, z, radius, rim = CHROME) {
  add(new THREE.CylinderGeometry(radius, radius * 0.8, 0.1, 14), rim, { position: [x, y, z], rotation: [HALF_PI, 0, 0] });
  add(new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, 0.03, 14), LAMP, { position: [x, y, z - 0.055], rotation: [HALF_PI, 0, 0] });
}

// Retrovisores nas duas portas.
function mirrors({ box, bar }, color, x, y, z) {
  for (const s of [-1, 1]) {
    bar([s * (x - 0.12), y - 0.06, z], [s * x, y, z], 0.022, color);
    box(0.17, 0.1, 0.09, color, [s * (x + 0.05), y + 0.01, z]);
  }
}

// Para-choque de barra cromada, com as duas garras.
function chromeBumper({ bar }, z, y, halfWidth) {
  bar([-halfWidth, y, z], [halfWidth, y, z], 0.045, CHROME, { sides: 8 });
  for (const s of [-1, 1]) {
    bar([s * halfWidth, y, z], [s * (halfWidth + 0.08), y, z - Math.sign(z) * 0.18], 0.045, CHROME);
    bar([s * 0.46, y - 0.08, z], [s * 0.46, y + 0.14, z], 0.035, CHROME);
  }
}

export const CLASSIC_DETAILS = {
  herbie({ parts }, spec) {
    const { box, bar } = parts;
    for (const s of [-1, 1]) {
      lamp(parts, s * 0.74, 0.76, -1.88, 0.14);
      for (const turn of [0, HALF_PI]) box(0.21, 0.022, 0.012, DARK, [s * 0.74, 0.76, -1.955], [0, 0, turn]);   // fita em cruz
      box(0.2, 0.05, 1.3, 0xb8b4a8, [s * 0.82, 0.3, 0.02]);                                                   // estribo
      box(0.03, 0.035, 0.12, CHROME, [s * 0.75, 0.84, 0.32]);                                                 // maçaneta
    }
    chromeBumper(parts, -2.24, 0.42, 0.74);
    chromeBumper(parts, 2.24, 0.46, 0.74);
    bar([-0.7, 0.55, -2.22], [0.7, 0.55, -2.22], 0.022, CHROME);
    mirrors(parts, CHROME, 0.9, 1.04, -0.62);
  },

  delorean({ parts }, spec) {
    const { box } = parts;
    box(1.86, 0.18, 0.14, DARK, [0, 0.38, -2.24]);
    box(1.86, 0.2, 0.12, DARK, [0, 0.46, 2.23]);
    box(0.2, 0.09, 0.02, CHROME, [0, 0.56, -2.235]);                            // emblema
    box(0.44, 0.12, 0.02, 0xe8e4d4, [0, 0.38, -2.32]);
    mirrors(parts, DARK, 0.98, 1.0, -0.5);
  },

  db5({ parts }, spec) {
    const { box, add } = parts;
    for (const s of [-1, 1]) lamp(parts, s * 0.72, 0.64, -2.2, 0.15, mix(spec.primary, 0xffffff, 0.2));
    // grade cromada trapezoidal
    box(0.9, 0.24, 0.04, BLACK, [0, 0.5, -2.23]);
    box(0.96, 0.03, 0.05, CHROME, [0, 0.635, -2.235]);
    box(0.7, 0.03, 0.05, CHROME, [0, 0.375, -2.235]);
    for (let x = -0.4; x <= 0.41; x += 0.1) box(0.018, 0.24, 0.05, CHROME, [x, 0.5, -2.24]);
    chromeBumper(parts, -2.3, 0.36, 0.78);
    chromeBumper(parts, 2.26, 0.48, 0.7);
    box(0.46, 0.13, 0.02, BLACK, [0, 0.36, -2.36]);                              // placa
    for (const x of [-0.15, -0.08, 0.02, 0.09, 0.16]) box(0.045, 0.07, 0.01, 0xf4f0e8, [x, 0.36, -2.375]);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.06, 8, 6), CHROME, { position: [s * 0.76, 1.04, -1.1] });   // retrovisor no paralama
  },

  f308({ parts }, spec) {
    const { box } = parts;
    box(1.82, 0.14, 0.12, DARK, [0, 0.44, -2.23]);
    box(1.82, 0.16, 0.1, DARK, [0, 0.46, 2.23]);
    for (const s of [-1, 1]) box(0.28, 0.08, 0.02, AMBER, [s * 0.66, 0.45, -2.295]);
    mirrors(parts, DARK, 0.98, 0.98, -0.5);
  },

  deuce({ parts }, spec) {
    const { box, bar, add } = parts, body = spec.primary;
    // radiador em pé, com a grade
    box(0.62, 0.62, 0.16, body, [0, 0.66, -1.96]);
    box(0.5, 0.52, 0.02, BLACK, [0, 0.65, -2.05]);
    for (let x = -0.2; x <= 0.21; x += 0.08) box(0.018, 0.52, 0.02, STEEL, [x, 0.65, -2.065]);
    add(new THREE.SphereGeometry(0.045, 8, 6), CHROME, { position: [0, 1.0, -1.96] });
    for (const s of [-1, 1]) {
      lamp(parts, s * 0.5, 0.78, -1.96, 0.14);
      bar([s * 0.5, 0.68, -1.92], [s * 0.28, 0.56, -1.9], 0.025, CHROME);
      bar([s * 0.24, 0.42, -2.0], [s * 0.34, 0.34, -0.5], 0.05, DARK);          // longarinas
      bar([s * 0.28, 0.46, -1.3], [s * 0.8, 0.36, -1.3], 0.035, CHROME);        // braços da suspensão
      bar([s * 0.5, 0.52, 1.35], [s * 0.8, 0.4, 1.35], 0.05, DARK);
    }
    bar([-0.8, 0.34, -1.3], [0.8, 0.34, -1.3], 0.04, CHROME);                    // eixo dianteiro
    bar([-0.34, 0.4, -2.12], [0.34, 0.4, -2.12], 0.03, CHROME);
    box(0.3, 0.13, 0.02, AMBER, [0, 0.42, -2.15]);
    chromeBumper(parts, 2.24, 0.55, 0.5);
  },

  testarossa({ parts }, spec) {
    const { box } = parts;
    for (let i = 0; i < 4; i++) box(1.84, 0.028, 0.03, DARK, [0, 0.62 + i * 0.07, 2.23]);   // lâminas sobre as lanternas
    box(1.84, 0.14, 0.1, spec.primary, [0, 0.46, 2.23]);
    box(0.4, 0.12, 0.02, 0xe8e4d4, [0, 0.46, 2.29]);
    box(1.8, 0.05, 0.14, DARK, [0, 0.28, -2.22]);
    mirrors(parts, spec.primary, 1.02, 1.02, -0.5);
  },

  supra({ parts }, spec) {
    const { box, add } = parts;
    for (const s of [-1, 1]) {
      const lens = new THREE.SphereGeometry(0.15, 12, 8);
      lens.scale(1.25, 0.7, 0.7);
      add(lens, 0xe8ecf4, { position: [s * 0.58, 0.66, -2.14], rotation: [0, s * 0.35, 0] });
      add(new THREE.SphereGeometry(0.045, 6, 4), STEEL, { position: [s * 0.62, 0.66, -2.24] });
    }
    box(1.7, 0.07, 0.2, spec.primary, [0, 0.27, -2.2]);
    box(1.7, 0.12, 0.1, spec.primary, [0, 0.42, 2.22]);
    mirrors(parts, spec.primary, 0.98, 1.06, -0.48);
  },

  mcqueen({ parts }, spec) {
    const { box } = parts;
    box(1.6, 0.06, 0.16, mix(spec.primary, 0, 0.3), [0, 0.28, -2.18]);
    box(0.5, 0.05, 0.62, spec.primary, [0, 1.47, 0.28]);                         // reforço do teto
  },
};
