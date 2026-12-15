import * as THREE from 'three';
import { createPartSet } from './carShade.js';

// Para-choques de desempenho (game/carUpgrades.js). A frente do carro aponta para z negativo.
// `main` é a cor do corpo e `accent` a do detalhe, as duas escolhidas na garagem; o resto tem cor fixa.
// Os desenhos de sport, steel, ram, explosive e absorber são de peças que saíram do jogo: ficam guardados para reaproveitar.

const STEEL = 0x9aa0aa, DARK = 0x1a1a1e, LAMP = 0xfff2b0, RED = 0xc02424;
const BLOOD = 0x8a0c10, COPPER = 0xc07a3a, ELECTRIC = 0x60c8ff, NITRO_BLUE = 0x2a6ad8, BRASS = 0xc8a040, RUBBER = 0x141418;
const HALF_PI = Math.PI / 2;

const DESIGNS = {
  stock() {},

  // Splitter baixo com aletas, entrada de ar com colméia e difusor com aletas atrás.
  sport({ box, prism }, { main, accent }) {
    prism([[-2.56, 0.2], [-2.1, 0.2], [-2.1, 0.3], [-2.46, 0.27]], -0.9, 0.9, main);
    box(0.16, 0.12, 0.34, main, [-0.9, 0.3, -2.3], [0, -0.35, 0]);               // aletas laterais
    box(0.16, 0.12, 0.34, main, [0.9, 0.3, -2.3], [0, 0.35, 0]);
    box(1.0, 0.16, 0.06, DARK, [0, 0.38, -2.26]);                                // entrada de ar
    for (let i = -2; i <= 2; i++) box(0.04, 0.16, 0.07, accent, [i * 0.18, 0.38, -2.27]);
    box(1.4, 0.04, 0.4, main, [0, 0.52, -2.2], [0.12, 0, 0]);                    // lábio sobre a entrada
    prism([[2.12, 0.2], [2.5, 0.2], [2.46, 0.34], [2.12, 0.34]], -0.84, 0.84, main);   // difusor
    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) box(0.035, 0.14, 0.4, accent, [x, 0.27, 2.32]);
  },

  // Gaiola de tubos de aço com protetor de cárter, faróis auxiliares e ganchos de reboque.
  steel({ box, bar, add, prism }, { main, accent }) {
    bar([-0.86, 0.46, -2.42], [0.86, 0.46, -2.42], 0.075, main, { sides: 8 });
    bar([-0.86, 0.26, -2.4], [0.86, 0.26, -2.4], 0.07, main, { sides: 8 });
    for (const x of [-0.86, 0.86]) bar([x, 0.22, -2.4], [x, 0.62, -2.34], 0.07, main, { sides: 8 });
    for (const x of [-0.45, 0, 0.45]) bar([x, 0.26, -2.4], [x, 0.46, -2.42], 0.045, main);
    for (const x of [-0.6, 0.6]) bar([x, 0.46, -2.42], [x * 0.9, 0.5, -2.1], 0.05, STEEL);   // braços até o chassi
    prism([[-2.38, 0.14], [-1.5, 0.14], [-1.5, 0.19], [-2.34, 0.2]], -0.6, 0.6, STEEL);       // protetor de cárter
    for (const x of [-0.5, 0.5]) {
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), accent, { position: [x, 0.62, -2.4], rotation: [HALF_PI, 0, 0] });
      add(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 10), LAMP, { position: [x, 0.62, -2.435], rotation: [HALF_PI, 0, 0] });
    }
    for (const x of [-0.3, 0.3]) add(new THREE.TorusGeometry(0.07, 0.022, 5, 8), accent, { position: [x, 0.3, -2.46] });   // ganchos
    box(1.8, 0.2, 0.2, main, [0, 0.38, 2.34]);                                   // barra traseira
    for (const x of [-0.6, 0.6]) add(new THREE.TorusGeometry(0.07, 0.022, 5, 8), accent, { position: [x, 0.36, 2.47] });
  },

  // Arado afiado: lâmina inclinada, três pontas, chifres laterais e reforços.
  ram({ box, bar, prism, cone }, { main, accent }) {
    prism([[-2.66, 0.2], [-2.2, 0.18], [-2.2, 0.62], [-2.44, 0.5]], -0.9, 0.9, main);
    prism([[-2.7, 0.22], [-2.62, 0.22], [-2.62, 0.4]], -0.9, 0.9, STEEL);                   // fio da lâmina
    for (const x of [-0.6, 0, 0.6]) cone(0.09, 0.4, accent, [x, 0.44, -2.8], [-HALF_PI, 0, 0], 6);
    for (const side of [-1, 1]) {
      box(0.12, 0.34, 0.5, main, [side * 0.96, 0.4, -2.38], [0, side * 0.3, 0]);
      cone(0.07, 0.36, accent, [side * 1.04, 0.44, -2.5], [-HALF_PI, 0, side * 0.5], 5);
    }
    for (const x of [-0.5, 0.5]) bar([x, 0.55, -2.4], [x * 0.9, 0.8, -2.0], 0.045, STEEL);   // reforços até o capô
    box(1.7, 0.2, 0.24, main, [0, 0.4, 2.3]);
    for (const x of [-0.5, 0.5]) cone(0.07, 0.3, accent, [x, 0.42, 2.58], [HALF_PI, 0, 0]);
  },

  // Feixe de dinamite amarrado na frente, com pavios e faixas de aviso.
  explosive({ box, add, cone, prism }, { main, accent }) {
    prism([[-2.5, 0.2], [-2.5, 0.3], [-2.2, 0.3], [-2.2, 0.2]], -0.9, 0.9, main);           // base
    for (const row of [0.38, 0.54]) {
      for (let i = -3; i <= 3; i++) {
        add(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 8), RED, { position: [i * 0.23, row, -2.42], rotation: [HALF_PI, 0, 0] });
        cone(0.05, 0.12, DARK, [i * 0.23, row, -2.7], [-HALF_PI, 0, 0], 6);               // pavio
      }
    }
    for (const x of [-0.5, 0.5]) box(0.07, 0.34, 0.5, accent, [x, 0.46, -2.42]);           // fitas
    box(1.7, 0.2, 0.2, main, [0, 0.38, 2.34]);
    box(1.4, 0.05, 0.05, RED, [0, 0.5, 2.46]);
  },

  // Bloco grosso de borracha com cantos arredondados, faixas de aviso e refletores.
  absorber({ box, add, prism }, { main, accent }) {
    prism([[-2.54, 0.2], [-2.54, 0.5], [-2.42, 0.62], [-2.2, 0.62], [-2.2, 0.2]], -0.86, 0.86, main);
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.42, 10), main, { position: [side * 0.86, 0.41, -2.34] });
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8), RED, { position: [side * 0.86, 0.5, -2.5], rotation: [HALF_PI, 0, 0] });
    }
    for (const y of [0.3, 0.44]) box(1.72, 0.045, 0.05, accent, [0, y, -2.565]);             // faixas
    for (let i = -3; i <= 3; i++) box(0.05, 0.2, 0.05, i % 2 ? accent : DARK, [i * 0.2, 0.37, -2.58], [0, 0, 0.5]);   // chevrons
    prism([[2.2, 0.2], [2.54, 0.22], [2.5, 0.54], [2.2, 0.58]], -0.84, 0.84, main);
    box(1.4, 0.05, 0.05, RED, [0, 0.42, 2.57]);
    box(1.4, 0.04, 0.05, accent, [0, 0.32, 2.57]);
  },
};


// ---- Peças atuais.

// Sanguessuga: presas de aço apontando para a frente e dois frascos de sangue ligados por mangueiras.
DESIGNS.leech = ({ box, bar, cone, add, prism }, { main, accent }) => {
  prism([[-2.52, 0.2], [-2.52, 0.42], [-2.36, 0.56], [-2.2, 0.56], [-2.2, 0.2]], -0.88, 0.88, main);
  for (let i = -3; i <= 3; i++) cone(0.06, 0.3, STEEL, [i * 0.22, 0.3, -2.66], [-Math.PI / 2 - 0.35, 0, 0], 5);   // presas
  box(1.6, 0.05, 0.06, accent, [0, 0.46, -2.53]);
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 8), BLOOD, { position: [side * 0.72, 0.5, -2.4] });
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8), STEEL, { position: [side * 0.72, 0.69, -2.4] });
    bar([side * 0.72, 0.36, -2.4], [side * 0.3, 0.3, -2.56], 0.025, BLOOD);
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
  for (const x of [-0.5, 0.5]) cone(0.05, 0.22, STEEL, [x, 0.38, 2.5], [Math.PI / 2, 0, 0], 5);
};

// Serra lateral: lâminas redondas nas saias, perto das rodas, e uma barra simples na frente.
DESIGNS.saw = ({ box, add, cone }, { main, accent }) => {
  box(1.76, 0.16, 0.22, main, [0, 0.34, -2.3]);
  for (const side of [-1, 1]) {
    box(0.06, 0.12, 3.2, main, [side * 0.98, 0.24, 0]);                              // trilho da saia
    for (const z of [-0.85, 0.85]) {
      add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), STEEL, { position: [side * 1.04, 0.36, z], rotation: [0, 0, Math.PI / 2] });
      add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), accent, { position: [side * 1.06, 0.36, z], rotation: [0, 0, Math.PI / 2] });
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        cone(0.035, 0.09, STEEL, [side * 1.04, 0.36 + Math.cos(a) * 0.29, z + Math.sin(a) * 0.29], [a, 0, 0], 3);
      }
    }
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
};

// Empurrador: lâmina larga de trator com nervuras e borrachas na ponta.
DESIGNS.shove = ({ box, prism, bar }, { main, accent }) => {
  prism([[-2.7, 0.16], [-2.56, 0.16], [-2.4, 0.4], [-2.48, 0.74], [-2.62, 0.74]], -1.02, 1.02, main);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) box(0.06, 0.5, 0.12, accent, [x, 0.46, -2.5]);
  box(2.06, 0.08, 0.1, RUBBER, [0, 0.18, -2.7]);
  for (const x of [-0.55, 0.55]) bar([x, 0.45, -2.42], [x * 0.9, 0.5, -2.05], 0.06, STEEL);   // braços
  box(1.7, 0.2, 0.22, main, [0, 0.38, 2.34]);
};

// Espinhos reativos: para-choque cheio de espinhos, na frente e atrás.
DESIGNS.thorns = ({ prism, cone, box }, { main, accent }) => {
  prism([[-2.5, 0.2], [-2.5, 0.58], [-2.2, 0.62], [-2.2, 0.2]], -0.9, 0.9, main);
  for (const y of [0.3, 0.5]) for (let i = -3; i <= 3; i++) cone(0.06, 0.24 + (i % 2 ? 0.06 : 0), i % 2 ? accent : STEEL, [i * 0.25 + (y > 0.4 ? 0.12 : 0), y, -2.62], [-Math.PI / 2, 0, 0], 5);
  for (const side of [-1, 1]) cone(0.07, 0.3, STEEL, [side * 0.95, 0.44, -2.4], [0, 0, -side * Math.PI / 2], 5);
  box(1.7, 0.2, 0.2, main, [0, 0.38, 2.34]);
  for (let i = -2; i <= 2; i++) cone(0.05, 0.2, STEEL, [i * 0.32, 0.38, 2.52], [Math.PI / 2, 0, 0], 5);
};

// Carga estática: duas bobinas de cobre com antena e esfera azul, em cima de uma barra baixa.
DESIGNS.static = ({ box, add, bar }, { main, accent }) => {
  box(1.76, 0.18, 0.24, main, [0, 0.32, -2.32]);
  box(1.7, 0.04, 0.05, accent, [0, 0.42, -2.45]);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.1, 0.025, 5, 10), COPPER, { position: [side * 0.6, 0.5 + k * 0.07, -2.36], rotation: [Math.PI / 2, 0, 0] });
    bar([side * 0.6, 0.5, -2.36], [side * 0.6, 0.98, -2.36], 0.018, STEEL, { sides: 4 });
    add(new THREE.SphereGeometry(0.07, 6, 5), ELECTRIC, { position: [side * 0.6, 1.0, -2.36] });
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
  box(1.4, 0.04, 0.04, ELECTRIC, [0, 0.47, 2.45]);
};

// Placa de choque: chapa grossa inclinada na frente baixa, cheia de parafusos.
DESIGNS.shockPlate = ({ prism, add, box }, { main, accent }) => {
  prism([[-2.62, 0.16], [-2.2, 0.16], [-2.2, 0.66], [-2.36, 0.66]], -0.96, 0.96, main);
  box(1.9, 0.05, 0.05, accent, [0, 0.4, -2.52], [0.4, 0, 0]);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) for (const [y, z] of [[0.24, -2.56], [0.56, -2.4]]) add(new THREE.SphereGeometry(0.035, 5, 4), STEEL, { position: [x, y, z] });
  box(1.7, 0.2, 0.2, main, [0, 0.38, 2.34]);
};

// Placa de flanco: chapas aparafusadas nas portas, dos dois lados, e um friso na frente.
DESIGNS.flankPlate = ({ box, add }, { main, accent }) => {
  box(1.76, 0.16, 0.2, main, [0, 0.32, -2.3]);
  for (const side of [-1, 1]) {
    box(0.06, 0.34, 2.2, main, [side * 1.0, 0.5, 0.1]);
    box(0.02, 0.04, 2.2, accent, [side * 1.035, 0.6, 0.1]);
    for (const z of [-0.8, -0.2, 0.4, 1.0]) for (const y of [0.38, 0.62]) add(new THREE.SphereGeometry(0.03, 5, 4), STEEL, { position: [side * 1.035, y, z] });
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
};

// Placa balística: escudo alto e em camadas na frente, com uma fresta de visão.
DESIGNS.ballisticPlate = ({ box, prism }, { main, accent }) => {
  prism([[-2.5, 0.18], [-2.24, 0.18], [-2.24, 0.86], [-2.42, 0.86]], -0.92, 0.92, main);
  box(1.6, 0.3, 0.06, STEEL, [0, 0.4, -2.5]);
  box(1.4, 0.04, 0.07, DARK, [0, 0.72, -2.44]);                                     // fresta
  box(1.84, 0.05, 0.06, accent, [0, 0.84, -2.42]);
  box(1.8, 0.24, 0.2, main, [0, 0.4, 2.34]);
  box(1.6, 0.1, 0.06, STEEL, [0, 0.46, 2.46]);
};

// Grade reforçada: grade de barras na frente que sobe cobrindo a ponta do capô.
DESIGNS.hoodGuard = ({ box, bar }, { main, accent }) => {
  box(1.76, 0.18, 0.22, main, [0, 0.32, -2.3]);
  for (const x of [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8]) {
    bar([x, 0.3, -2.42], [x, 0.84, -2.34], 0.028, STEEL);
    bar([x, 0.84, -2.34], [x * 0.95, 1.0, -1.7], 0.028, STEEL);                     // sobre o capô
  }
  for (const [y, z] of [[0.58, -2.38], [0.86, -2.34], [1.0, -1.72]]) bar([-0.84, y, z], [0.84, y, z], 0.035, accent);
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
};

// Carga reativa: cilindros azuis de nitro deitados, com mangueiras e válvulas.
DESIGNS.reactive = ({ box, add, bar }, { main, accent }) => {
  box(1.76, 0.16, 0.22, main, [0, 0.28, -2.3]);
  for (const x of [-0.5, 0, 0.5]) {
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 8), NITRO_BLUE, { position: [x, 0.47, -2.36], rotation: [0, 0, Math.PI / 2] });
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6), accent, { position: [x, 0.6, -2.36] });
    bar([x, 0.6, -2.36], [x * 0.5, 0.72, -2.1], 0.018, DARK);
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), NITRO_BLUE, { position: [0, 0.52, 2.42], rotation: [0, 0, Math.PI / 2] });
};

// Marcador de colisão: bicos de tinta e uma luz de mira vermelha no meio.
DESIGNS.marker = ({ box, add, cone }, { main, accent }) => {
  box(1.76, 0.2, 0.24, main, [0, 0.36, -2.32]);
  box(0.5, 0.26, 0.06, accent, [0, 0.38, -2.46]);
  add(new THREE.TorusGeometry(0.09, 0.02, 4, 12), RED, { position: [0, 0.38, -2.5] });
  add(new THREE.SphereGeometry(0.035, 5, 4), RED, { position: [0, 0.38, -2.5] });
  for (const side of [-1, 1]) {
    cone(0.05, 0.16, accent, [side * 0.7, 0.48, -2.5], [-Math.PI / 2, 0, 0], 6);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), accent, { position: [side * 0.7, 0.48, -2.36], rotation: [Math.PI / 2, 0, 0] });
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
};

// Ladrão de nitro: duas agulhas de sifão para a frente e um tanque azul no meio.
DESIGNS.thief = ({ box, add, bar, cone }, { main, accent }) => {
  box(1.76, 0.18, 0.22, main, [0, 0.32, -2.3]);
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 8), NITRO_BLUE, { position: [0, 0.52, -2.34], rotation: [0, 0, Math.PI / 2] });
  for (const side of [-1, 1]) {
    bar([side * 0.55, 0.4, -2.34], [side * 0.55, 0.4, -2.82], 0.03, STEEL);
    cone(0.03, 0.12, accent, [side * 0.55, 0.4, -2.88], [-Math.PI / 2, 0, 0], 4);
    bar([side * 0.55, 0.4, -2.4], [side * 0.22, 0.5, -2.36], 0.02, BRASS);
  }
  box(1.7, 0.18, 0.2, main, [0, 0.38, 2.34]);
};

// Peças novas que reaproveitam o desenho de peças que saíram do jogo.
DESIGNS.slipBlade = DESIGNS.flankPlate;
DESIGNS.salvage = DESIGNS.static;
DESIGNS.huntMirror = DESIGNS.ballisticPlate;

export function createBumper(kind, mainColor, accentColor = 0xd8b840) {
  const parts = createPartSet();
  (DESIGNS[kind] ?? DESIGNS.stock)(parts, { main: mainColor, accent: accentColor });
  parts.group.userData.dispose = parts.dispose;
  return parts.group;
}

export const disposeBumper = group => group.userData.dispose?.();
