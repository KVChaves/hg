import * as THREE from 'three';
import { CAR_SHAPES } from './carShapes.js';
import { createPartSet } from './carShade.js';

// Núcleo do carro (game/carUpgrades.js `core`): uma caixa presa no meio da traseira, acima do para-choque, com o
// desenho de cada núcleo. Fica à vista de quem vem atrás. `main` é a cor escolhida na garagem; `accent` a do detalhe
// do para-choque. A traseira do carro fica em z = 2,2 (z positivo é para trás).

const DARK = 0x1a1a1e, STEEL = 0x9aa0aa, RED = 0xd02424, BLOOD = 0x7a0a0e, GREEN = 0x30e060, ORANGE = 0xff8a20, GOLD = 0xd8b040, BONE = 0xe8e0c8;
const BACK = 2.22, HALF_PI = Math.PI / 2;

const DESIGNS = {
  none() {},

  // Último suspiro: monitor cardíaco com a linha verde e uma luz vermelha.
  lastBreath({ box, add }, { y, main }) {
    box(0.5, 0.28, 0.1, main, [0, y, BACK + 0.05]);
    box(0.4, 0.18, 0.02, 0x0a140c, [0, y, BACK + 0.11]);
    const line = [[-0.17, 0], [-0.06, 0], [-0.03, 0.06], [0, -0.06], [0.03, 0.03], [0.06, 0], [0.17, 0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, y0] = line[i], [x1, y1] = line[i + 1], length = Math.hypot(x1 - x0, y1 - y0);
      box(length, 0.012, 0.01, GREEN, [(x0 + x1) / 2, y + (y0 + y1) / 2, BACK + 0.125], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
    }
    add(new THREE.SphereGeometry(0.035, 6, 4), RED, { position: [0.2, y + 0.16, BACK + 0.08] });
  },

  // Pacto de sangue: frasco de sangue em pé numa moldura com pontas.
  pact({ box, add, cone }, { y, accent }) {
    box(0.46, 0.04, 0.12, accent, [0, y - 0.15, BACK + 0.06]);
    box(0.46, 0.04, 0.12, accent, [0, y + 0.15, BACK + 0.06]);
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 10), BLOOD, { position: [0, y, BACK + 0.08] });
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.27, 8), RED, { position: [0, y, BACK + 0.12] });
    for (const x of [-0.2, 0.2]) {
      box(0.03, 0.3, 0.03, accent, [x, y, BACK + 0.06]);
      cone(0.025, 0.08, accent, [x, y + 0.2, BACK + 0.06], [0, 0, 0], 4);
    }
  },

  // Predador: três garras de aço e um olho laranja.
  predator({ prism, add }, { y, main }) {
    for (const x of [-0.15, 0, 0.15]) prism([[BACK, y - 0.14], [BACK + 0.16, y + 0.06], [BACK + 0.04, y + 0.16], [BACK, y + 0.12]], x - 0.025, x + 0.025, STEEL);
    add(new THREE.SphereGeometry(0.05, 6, 4), ORANGE, { position: [0, y - 0.13, BACK + 0.06] });
    prism([[BACK, y - 0.2], [BACK + 0.06, y - 0.2], [BACK + 0.06, y - 0.08], [BACK, y - 0.08]], -0.26, 0.26, main);
  },

  // Bastião: brasão de escudo em aço com uma cruz da cor escolhida.
  bastion({ prism, box }, { y, main }) {
    const shield = [[BACK, y + 0.17], [BACK, y - 0.05], [BACK + 0.02, y - 0.17], [BACK + 0.08, y - 0.17], [BACK + 0.1, y - 0.05], [BACK + 0.1, y + 0.17]];
    prism(shield, -0.2, 0.2, STEEL);
    box(0.06, 0.28, 0.02, main, [0, y, BACK + 0.11]);
    box(0.3, 0.06, 0.02, main, [0, y + 0.04, BACK + 0.11]);
  },

  // Sede de sangue: duas presas grandes saindo de um tanque vermelho.
  thirst({ add, cone, box }, { y, main }) {
    box(0.5, 0.2, 0.1, main, [0, y + 0.04, BACK + 0.05]);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), BLOOD, { position: [0, y + 0.06, BACK + 0.12], rotation: [0, 0, HALF_PI] });
    for (const x of [-0.12, 0.12]) cone(0.045, 0.2, BONE, [x, y - 0.12, BACK + 0.1], [Math.PI, 0, 0], 5);
  },

  // Rancor: placa escura com marcas de abate (riscos em X).
  grudge({ box }, { y, main }) {
    box(0.5, 0.26, 0.08, DARK, [0, y, BACK + 0.04]);
    for (const x of [-0.14, 0, 0.14]) for (const turn of [-0.7, 0.7]) box(0.12, 0.025, 0.02, RED, [x, y, BACK + 0.09], [0, 0, turn]);
    box(0.5, 0.03, 0.09, main, [0, y + 0.14, BACK + 0.04]);
  },

  // Parasita: casulo verde com tubos que se agarram à lataria.
  parasite({ add, bar }, { y }) {
    add(new THREE.SphereGeometry(0.13, 8, 6), 0x2a6a30, { position: [0, y, BACK + 0.08] });
    add(new THREE.SphereGeometry(0.07, 6, 5), GREEN, { position: [0, y + 0.02, BACK + 0.17] });
    for (const side of [-1, 1]) {
      bar([side * 0.1, y + 0.05, BACK + 0.06], [side * 0.42, y + 0.16, BACK + 0.01], 0.02, 0x3a8a40);
      bar([side * 0.1, y - 0.05, BACK + 0.06], [side * 0.38, y - 0.14, BACK + 0.01], 0.02, 0x3a8a40);
    }
  },

  // Mártir: barril de explosivo com faixas de perigo e pavio.
  martyr({ add, box, bar }, { y }) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.44, 10), RED, { position: [0, y, BACK + 0.1], rotation: [0, 0, HALF_PI] });
    for (const x of [-0.14, 0, 0.14]) box(0.04, 0.25, 0.25, x === 0 ? 0xf0c020 : DARK, [x, y, BACK + 0.1]);
    bar([0.22, y + 0.02, BACK + 0.1], [0.3, y + 0.16, BACK + 0.12], 0.012, BONE);
  },

  // Carapaça: casco de tartaruga em gomos, com borda da cor escolhida.
  carapace({ add, box }, { y, main }) {
    const shell = new THREE.SphereGeometry(0.22, 8, 4, 0, Math.PI * 2, 0, HALF_PI);
    add(shell, 0x5a6a3a, { position: [0, y - 0.06, BACK + 0.02], rotation: [HALF_PI, 0, 0] });
    for (const [x, dy] of [[0, 0.06], [-0.1, -0.04], [0.1, -0.04]]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 6), 0x8a9a5a, { position: [x, y + dy, BACK + 0.2], rotation: [HALF_PI, 0, 0] });
    box(0.5, 0.04, 0.06, main, [0, y - 0.08, BACK + 0.03]);
  },

  // Regeneração: cápsula clara com a cruz verde.
  regen({ add, box }, { y, main }) {
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 10), 0xd8e0d8, { position: [0, y, BACK + 0.1], rotation: [0, 0, HALF_PI] });
    for (const x of [-0.24, 0.24]) add(new THREE.SphereGeometry(0.11, 8, 5), main, { position: [x, y, BACK + 0.1] });
    box(0.14, 0.04, 0.02, GREEN, [0, y, BACK + 0.21]);
    box(0.04, 0.14, 0.02, GREEN, [0, y, BACK + 0.21]);
  },
};

// Altura do meio da traseira: entre o para-choque e a linha de cintura do modelo.
function mountHeight(model) {
  const shape = CAR_SHAPES[model] ?? CAR_SHAPES.coupe, back = shape.stations.at(-1);
  return (back.floor + back.belt) / 2 + 0.06;
}

// Peças novas que reaproveitam o desenho de peças que saíram do jogo.
DESIGNS.trapper = DESIGNS.parasite;
DESIGNS.closer = DESIGNS.regen;

// Armadilheiro: caixa de ferramentas com pontas de espinho saindo para trás.
DESIGNS.trapsmith = ({ box, cone }, { y, main }) => {
  box(0.5, 0.22, 0.12, main, [0, y, BACK + 0.06]);
  box(0.5, 0.04, 0.13, ORANGE, [0, y + 0.09, BACK + 0.065]);
  for (const x of [-0.16, 0, 0.16]) cone(0.05, 0.16, STEEL, [x, y - 0.02, BACK + 0.2], [HALF_PI, 0, 0], 5);
};

// Corpo a corpo: placa com uma mira laranja.
DESIGNS.closeQuarters = ({ box, add }, { y, main }) => {
  box(0.5, 0.28, 0.08, main, [0, y, BACK + 0.04]);
  add(new THREE.TorusGeometry(0.1, 0.018, 4, 12), ORANGE, { position: [0, y, BACK + 0.1] });
  box(0.32, 0.02, 0.02, ORANGE, [0, y, BACK + 0.11]);
  box(0.02, 0.32, 0.02, ORANGE, [0, y, BACK + 0.11]);
};

export function createCore(kind, mainColor, accentColor, model) {
  const parts = createPartSet();
  (DESIGNS[kind] ?? DESIGNS.none)(parts, { y: mountHeight(model), main: mainColor, accent: accentColor });
  return { group: parts.group, dispose: parts.dispose };
}
