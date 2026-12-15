import * as THREE from 'three';
import { CAR_SHAPES } from './carShapes.js';
import { WHEEL_POSITIONS_Z } from './carLivery.js';
import { createPartSet } from './carShade.js';

// Detalhes de pneu, suspensão e vidro (game/carUpgrades.js). Ficam presos ao carro e à roda, então acompanham a altura e o giro.
// Os desenhos wide, offroad, big e slim (pneus), slammed, low, high e lifted (suspensão) e light, medium, dark e black
// (vidro) são de peças que saíram do jogo: ficam guardados para reaproveitar.

const STEEL = 0x9aa0aa, DARK = 0x1a1a1e, RUBBER = 0x141418, LAMP = 0xfff2b0, ORANGE = 0xe07820, WHITE = 0xe8e8ec;
const YELLOW = 0xf0c020, RED = 0xc82020, GOLD = 0xd8b040, CARBON = 0x26262c, COPPER = 0xc07a3a;
const WHEEL_RADIUS = 0.34, WHEEL_HALF_WIDTH = 0.11;
const HALF_PI = Math.PI / 2;

// ---- Pneus: desenhos na roda (o eixo da roda é x, e o lado de fora é `side`).

const TIRE_DETAILS = {
  street() {},

  // Corrida: letras brancas na lateral e um aro de freio colorido.
  wide({ add }, side, accent) {
    add(new THREE.TorusGeometry(0.29, 0.016, 4, 20), WHITE, { position: [side * (WHEEL_HALF_WIDTH + 0.004), 0, 0], rotation: [0, HALF_PI, 0] });
    add(new THREE.TorusGeometry(0.2, 0.012, 4, 14), accent, { position: [side * (WHEEL_HALF_WIDTH + 0.004), 0, 0], rotation: [0, HALF_PI, 0] });
  },

  // Off-road: garras altas no ombro do pneu, em duas fileiras.
  offroad({ box }) {
    const lugs = 16;
    for (let i = 0; i < lugs; i++) {
      const angle = (i / lugs) * Math.PI * 2, stagger = i % 2 ? 0.05 : -0.05, radius = WHEEL_RADIUS + 0.025;
      box(0.09, 0.07, 0.06, RUBBER, [stagger, Math.cos(angle) * radius, Math.sin(angle) * radius], [angle, 0, 0]);
    }
  },

  // Run-flat: anel de reforço laranja e parafusos na lateral.
  big({ add, cone }, side) {
    add(new THREE.TorusGeometry(0.27, 0.03, 5, 16), ORANGE, { position: [side * (WHEEL_HALF_WIDTH + 0.006), 0, 0], rotation: [0, HALF_PI, 0] });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 6), STEEL, {
        position: [side * (WHEEL_HALF_WIDTH + 0.012), Math.cos(angle) * 0.2, Math.sin(angle) * 0.2], rotation: [0, 0, HALF_PI],
      });
    }
  },

  // Fino (gelo): pinos metálicos espalhados na banda de rodagem.
  slim({ add }) {
    const studs = 18;
    for (let i = 0; i < studs; i++) {
      const angle = (i / studs) * Math.PI * 2, x = (i % 3 - 1) * 0.045, radius = WHEEL_RADIUS + 0.012;
      add(new THREE.ConeGeometry(0.018, 0.05, 4), STEEL, { position: [x, Math.cos(angle) * radius, Math.sin(angle) * radius], rotation: [angle, 0, 0] });
    }
  },
};


// Peças atuais.
const SIDEWALL = WHEEL_HALF_WIDTH + 0.006;

// Cravejados: cravos de aço grandes saindo da banda de rodagem.
TIRE_DETAILS.studded = ({ cone }) => {
  const count = 14;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2, radius = WHEEL_RADIUS + 0.035;
    for (const x of [-0.06, 0.06]) cone(0.03, 0.08, STEEL, [x, Math.cos(angle) * radius, Math.sin(angle) * radius], [angle, 0, 0], 4);
  }
};

// Drift carregado: raios amarelos na lateral, em volta de um anel azul.
TIRE_DETAILS.charged = ({ add, box }, side, accent) => {
  add(new THREE.TorusGeometry(0.22, 0.014, 4, 16), 0x40a0ff, { position: [side * SIDEWALL, 0, 0], rotation: [0, HALF_PI, 0] });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    box(0.01, 0.04, 0.1, YELLOW, [side * SIDEWALL, Math.cos(angle) * 0.27, Math.sin(angle) * 0.27], [angle + 0.8, 0, 0]);
  }
  add(new THREE.TorusGeometry(0.14, 0.01, 4, 12), accent, { position: [side * SIDEWALL, 0, 0], rotation: [0, HALF_PI, 0] });
};

// Pneus de aço: tampa de aço com parafusos cobrindo a lateral e correntes cruzando a banda.
TIRE_DETAILS.steel = ({ add, box }, side) => {
  add(new THREE.CylinderGeometry(0.29, 0.29, 0.015, 14), STEEL, { position: [side * (WHEEL_HALF_WIDTH + 0.01), 0, 0], rotation: [0, 0, HALF_PI] });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    add(new THREE.SphereGeometry(0.02, 4, 3), DARK, { position: [side * (WHEEL_HALF_WIDTH + 0.02), Math.cos(angle) * 0.22, Math.sin(angle) * 0.22] });
    box(0.24, 0.015, 0.03, 0x6a6e76, [0, Math.cos(angle) * (WHEEL_RADIUS + 0.012), Math.sin(angle) * (WHEEL_RADIUS + 0.012)], [angle, 0, 0]);
  }
};

// Impulso de drift: faixa vermelha na lateral com setas apontando para a frente do giro.
TIRE_DETAILS.launch = ({ add, box }, side, accent) => {
  add(new THREE.TorusGeometry(0.28, 0.02, 4, 20), RED, { position: [side * SIDEWALL, 0, 0], rotation: [0, HALF_PI, 0] });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    for (const turn of [-0.6, 0.6]) box(0.01, 0.07, 0.02, accent, [side * SIDEWALL, Math.cos(angle) * 0.2, Math.sin(angle) * 0.2], [angle + turn, 0, 0]);
  }
};

// Pneus de fogo: labaredas pintadas na lateral, em laranja e amarelo.
TIRE_DETAILS.blaze = ({ cone }, side) => {
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    cone(0.04, 0.12, i % 2 ? ORANGE : YELLOW, [side * SIDEWALL, Math.cos(angle) * 0.24, Math.sin(angle) * 0.24], [angle + Math.PI, 0, 0], 3);
  }
};

// Monta os detalhes de pneu de uma roda; devolve o conjunto para descartar depois.
export function createTireDetails(kind, side, accent) {
  const parts = createPartSet();
  (TIRE_DETAILS[kind] ?? TIRE_DETAILS.street)(parts, side, accent);
  return parts;
}

// ---- Suspensão e vidro: dependem do formato da carroceria.

const SUSPENSION = {
  stock() {},

  // Saias laterais baixas com faixa e abas na frente.
  slammed({ box, prism }, { accent }) {
    for (const side of [-1, 1]) {
      prism([[-0.55, 0.1], [0.65, 0.1], [0.65, 0.24], [-0.55, 0.28]], side * 0.97, side * 0.9 + (side > 0 ? 0.02 : -0.02), DARK);
      box(0.02, 0.025, 1.05, accent, [side * 0.985, 0.2, 0.05]);
    }
  },

  low({ prism }) {
    for (const side of [-1, 1]) prism([[-0.55, 0.15], [0.65, 0.15], [0.65, 0.25], [-0.55, 0.27]], side * 0.96, side * 0.9, DARK);
  },

  // Elevada: protetor de cárter na frente e para-lamas de borracha atrás de cada roda.
  high({ box, prism }) {
    prism([[-2.0, 0.08], [-1.0, 0.08], [-0.9, 0.18], [-2.04, 0.18]], -0.6, 0.6, STEEL);
    for (const side of [-1, 1]) for (const z of WHEEL_POSITIONS_Z) box(0.04, 0.3, 0.26, RUBBER, [side * 0.94, 0.14, z + 0.5]);
  },

  // Rally: tudo da elevada, mais barra de faróis no teto e snorkel lateral.
  lifted(parts, extras) {
    SUSPENSION.high(parts, extras);
    const { box, bar, add } = parts, { greenhouse } = extras.shape, roof = greenhouse.roofFront;
    const y = roof.y + 0.05, z = roof.z + 0.1;
    box(1.1, 0.07, 0.1, DARK, [0, y + 0.03, z]);
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), LAMP, { position: [x, y + 0.06, z - 0.07], rotation: [HALF_PI, 0, 0] });
    for (const x of [-0.5, 0.5]) bar([x, roof.y, z], [x, y, z], 0.025, STEEL);
    bar([-0.9, 0.7, -0.4], [-0.9, 1.3, -0.5], 0.05, DARK, { sides: 6 });          // snorkel
  },
};


// ---- Suspensões atuais.

// Molas grossas na caixa de roda: anéis empilhados acima de cada roda.
function springs({ add }, color, x = 0.78, rings = 4) {
  for (const side of [-1, 1]) for (const z of WHEEL_POSITIONS_Z) {
    for (let k = 0; k < rings; k++) add(new THREE.TorusGeometry(0.07, 0.018, 4, 8), color, { position: [side * x, 0.62 + k * 0.045, z], rotation: [HALF_PI, 0, 0] });
  }
}

// Pêndulo: um peso pendurado sob a traseira e saias com aletas inclinadas.
SUSPENSION.pendulum = (parts, { accent }) => {
  const { box, bar, add } = parts;
  bar([0, 0.3, 1.6], [0, 0.12, 1.75], 0.02, STEEL);
  add(new THREE.SphereGeometry(0.09, 6, 5), accent, { position: [0, 0.1, 1.78] });
  for (const side of [-1, 1]) for (const z of [-0.4, 0, 0.4]) box(0.04, 0.12, 0.2, DARK, [side * 0.97, 0.22, z], [0.5, 0, 0]);
};

// Contrapeso: blocos de aço com faixa de perigo nas soleiras.
SUSPENSION.counterweight = ({ box }) => {
  for (const side of [-1, 1]) for (const z of [-0.45, 0.45]) {
    box(0.12, 0.16, 0.5, 0x5a5e66, [side * 0.93, 0.2, z]);
    for (let i = 0; i < 4; i++) box(0.02, 0.05, 0.1, i % 2 ? DARK : YELLOW, [side * 0.995, 0.23, z - 0.18 + i * 0.12], [0.6, 0, 0]);
  }
};

// Direção hidráulica: cilindros hidráulicos acima das rodas da frente, com mangueiras.
SUSPENSION.hydraulic = ({ bar, add }, { accent }) => {
  const front = WHEEL_POSITIONS_Z[0];
  for (const side of [-1, 1]) {
    bar([side * 0.8, 0.5, front - 0.1], [side * 0.8, 0.82, front], 0.045, STEEL);
    bar([side * 0.8, 0.82, front], [side * 0.8, 0.95, front + 0.04], 0.028, 0xd8dce2);
    add(new THREE.SphereGeometry(0.04, 5, 4), accent, { position: [side * 0.8, 0.5, front - 0.1] });
    bar([side * 0.8, 0.6, front - 0.05], [side * 0.5, 0.7, front + 0.3], 0.015, accent);
  }
};

// Amortecedor de impacto: molas vermelhas grossas em cada roda.
SUSPENSION.damper = parts => springs(parts, RED, 0.78, 5);

// Chassi pesado: longarinas de aço rebitadas ao longo das duas laterais.
SUSPENSION.heavy = ({ box, add }) => {
  for (const side of [-1, 1]) {
    box(0.1, 0.12, 3.6, 0x4a4e56, [side * 0.94, 0.16, 0]);
    for (let z = -1.6; z <= 1.6; z += 0.4) add(new THREE.SphereGeometry(0.025, 4, 3), STEEL, { position: [side * 0.995, 0.16, z] });
  }
};

// Chassi leve: saias de carbono vazadas.
SUSPENSION.light = ({ box }, { accent }) => {
  for (const side of [-1, 1]) {
    box(0.04, 0.1, 2.4, CARBON, [side * 0.96, 0.2, 0]);
    for (let z = -1; z <= 1; z += 0.33) box(0.045, 0.05, 0.12, 0x0a0a0c, [side * 0.965, 0.2, z]);
    box(0.045, 0.015, 2.4, accent, [side * 0.96, 0.255, 0]);
  }
};

// Esteira: difusor traseiro com aletas compridas e geradores de vórtice no teto.
SUSPENSION.wake = ({ box }, { shape, accent }) => {
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) box(0.03, 0.16, 0.5, CARBON, [x, 0.2, 2.2]);
  box(1.4, 0.03, 0.5, CARBON, [0, 0.12, 2.2]);
  const { roofRear } = shape.greenhouse;
  for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) box(0.02, 0.06, 0.12, accent, [x, roofRear.y + 0.03, roofRear.z - 0.1], [0, x * 0.6, 0]);
};

const GLASS = {
  clear() {},

  // Anti-tinta: pala de sol sobre o para-brisa e calhas de chuva nas janelas.
  light({ box }, { shape }) {
    const { roofFront, roofRear } = shape.greenhouse;
    box(roofFront.width * 2 + 0.04, 0.045, 0.2, DARK, [0, roofFront.y + 0.03, roofFront.z - 0.12], [0.3, 0, 0]);
    for (const side of [-1, 1]) box(0.03, 0.04, roofRear.z - roofFront.z, DARK, [side * (roofFront.width + 0.03), roofFront.y - 0.02, (roofFront.z + roofRear.z) / 2]);
  },

  // Fumê: calhas de chuva mais compridas e um friso cromado na base do vidro.
  medium({ box }, { shape }) {
    const { front, rear, roofFront, roofRear } = shape.greenhouse;
    for (const side of [-1, 1]) {
      box(0.03, 0.04, roofRear.z - roofFront.z + 0.1, DARK, [side * (roofFront.width + 0.03), roofFront.y - 0.02, (roofFront.z + roofRear.z) / 2]);
      box(0.015, 0.025, rear.z - front.z - 0.3, STEEL, [side * (front.width + 0.01), front.y + 0.03, (front.z + rear.z) / 2]);
    }
  },

  // Blindado: barras de reforço cruzando para-brisa e vidro traseiro, com parafusos.
  dark({ bar, add }, { shape }) {
    const { front, roofFront, roofRear, rear } = shape.greenhouse;
    const out = 0.02;
    for (const [lower, upper] of [[front, roofFront], [rear, roofRear]]) {
      const lowY = lower.y + out, topY = upper.y + out;
      for (const side of [-1, 1]) bar([side * lower.width, lowY, lower.z], [side * upper.width, topY, upper.z], 0.03, STEEL, { sides: 5 });
      bar([-lower.width * 0.5, lowY, lower.z], [lower.width * 0.5, topY, upper.z], 0.022, STEEL, { sides: 5 });
      bar([lower.width * 0.5, lowY, lower.z], [-lower.width * 0.5, topY, upper.z], 0.022, STEEL, { sides: 5 });
      for (const side of [-1, 1]) add(new THREE.SphereGeometry(0.035, 5, 4), STEEL, { position: [side * lower.width, lowY, lower.z] });
    }
  },

  // Preto total: colunas pretas largas e película cobrindo a borda do teto.
  black({ bar, box }, { shape }) {
    const { front, roofFront, roofRear, rear } = shape.greenhouse;
    for (const side of [-1, 1]) {
      bar([side * front.width, front.y, front.z], [side * roofFront.width, roofFront.y, roofFront.z], 0.07, DARK, { sides: 4 });
      bar([side * rear.width, rear.y, rear.z], [side * roofRear.width, roofRear.y, roofRear.z], 0.07, DARK, { sides: 4 });
    }
    box(roofFront.width * 2, 0.03, roofRear.z - roofFront.z, DARK, [0, roofFront.y + 0.02, (roofFront.z + roofRear.z) / 2]);
  },
};


// ---- Vidros atuais.

// Visor de caçador: faixa vermelha no alto do para-brisa e uma luneta no teto.
GLASS.hunter = ({ box, add }, { shape }) => {
  const { roofFront } = shape.greenhouse;
  box(roofFront.width * 2 - 0.1, 0.06, 0.03, RED, [0, roofFront.y - 0.06, roofFront.z - 0.06], [0.6, 0, 0]);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), DARK, { position: [0.3, roofFront.y + 0.06, roofFront.z + 0.1], rotation: [HALF_PI, 0, 0] });
  add(new THREE.SphereGeometry(0.035, 5, 4), RED, { position: [0.3, roofFront.y + 0.06, roofFront.z - 0.06] });
};

// Vidro carniceiro: moldura vermelho-escura e ganchos de açougue nas colunas.
GLASS.butcher = ({ bar, add }, { shape }) => {
  const { front, roofFront } = shape.greenhouse;
  for (const side of [-1, 1]) {
    bar([side * front.width, front.y + 0.02, front.z], [side * roofFront.width, roofFront.y, roofFront.z], 0.04, 0x6a0a0e, { sides: 4 });
    add(new THREE.TorusGeometry(0.05, 0.012, 4, 8, Math.PI * 1.3), STEEL, { position: [side * (front.width + 0.04), front.y + 0.12, front.z + 0.1], rotation: [0, HALF_PI, 0] });
  }
};

// Mira de caça: retícula no alto do para-brisa e duas alças de mira no capô.
GLASS.chase = ({ box, add }, { shape, accent }) => {
  const { front, roofFront } = shape.greenhouse;
  add(new THREE.TorusGeometry(0.08, 0.012, 4, 12), accent, { position: [0, (front.y + roofFront.y) / 2 + 0.1, (front.z + roofFront.z) / 2 - 0.04], rotation: [0.9, 0, 0] });
  for (const x of [-0.6, 0.6]) box(0.03, 0.12, 0.03, DARK, [x, front.y + 0.06, front.z - 0.5]);
};

// Retrovisor de combate: espelhos grandes nas colunas e lâminas no vidro de trás.
GLASS.rearGuard = ({ box, bar }, { shape }) => {
  const { front, rear, roofRear } = shape.greenhouse;
  for (const side of [-1, 1]) {
    bar([side * front.width, front.y + 0.08, front.z + 0.05], [side * (front.width + 0.24), front.y + 0.14, front.z + 0.05], 0.02, DARK);
    box(0.06, 0.16, 0.24, DARK, [side * (front.width + 0.3), front.y + 0.16, front.z + 0.05]);
    box(0.012, 0.13, 0.2, 0xb8d0e0, [side * (front.width + 0.335), front.y + 0.16, front.z + 0.05]);
  }
  for (let k = 0; k < 4; k++) {
    const t = (k + 0.5) / 4;
    box(rear.width * 1.8, 0.025, 0.04, DARK, [0, rear.y + (roofRear.y - rear.y) * t, rear.z + (roofRear.z - rear.z) * t + 0.02]);
  }
};

// Mira de pódio: coroa dourada sobre o para-brisa.
GLASS.podium = ({ box, cone }, { shape }) => {
  const { roofFront } = shape.greenhouse;
  box(roofFront.width * 1.4, 0.04, 0.05, GOLD, [0, roofFront.y + 0.02, roofFront.z - 0.02]);
  for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) cone(0.03, x === 0 ? 0.16 : 0.1, GOLD, [x, roofFront.y + 0.08, roofFront.z - 0.02], [0, 0, 0], 4);
};

// Suspensão ativa: braços com sensores verdes ao lado de cada roda.
SUSPENSION.active = ({ bar, add, box }, { accent }) => {
  for (const side of [-1, 1]) {
    for (const z of WHEEL_POSITIONS_Z) {
      bar([side * 0.9, 0.62, z - 0.3], [side * 0.9, 0.72, z + 0.3], 0.025, STEEL);
      add(new THREE.SphereGeometry(0.045, 5, 4), 0x30e060, { position: [side * 0.93, 0.67, z] });
    }
    box(0.03, 0.04, 1.0, accent, [side * 0.97, 0.22, 0]);
  }
};

// Blindagem inferior: chapa grossa sob o carro, com saias rebitadas.
SUSPENSION.underplate = ({ box, add, prism }) => {
  prism([[-2.1, 0.06], [2.0, 0.06], [1.9, 0.16], [-2.0, 0.16]], -0.82, 0.82, 0x4a4e56);
  for (const side of [-1, 1]) {
    box(0.05, 0.2, 2.5, 0x6a6e76, [side * 0.96, 0.18, 0]);
    for (let z = -1.1; z <= 1.1; z += 0.44) add(new THREE.SphereGeometry(0.025, 4, 3), DARK, { position: [side * 0.99, 0.2, z] });
  }
};

// Vidro laminado: molduras claras em camadas no para-brisa e no vidro de trás.
GLASS.laminated = ({ bar }, { shape }) => {
  const { front, roofFront, roofRear, rear } = shape.greenhouse;
  for (const [lower, upper] of [[front, roofFront], [rear, roofRear]]) {
    for (const side of [-1, 1]) bar([side * lower.width, lower.y + 0.02, lower.z], [side * upper.width, upper.y + 0.02, upper.z], 0.035, 0x9ac8d8, { sides: 4 });
    bar([-lower.width, lower.y + 0.03, lower.z], [lower.width, lower.y + 0.03, lower.z], 0.03, 0x9ac8d8, { sides: 4 });
    bar([-upper.width, upper.y + 0.02, upper.z], [upper.width, upper.y + 0.02, upper.z], 0.03, 0x9ac8d8, { sides: 4 });
  }
};

// Vidro de impacto: tela de aço em losangos na frente do para-brisa.
GLASS.impactGlass = ({ bar }, { shape }) => {
  const { front, roofFront } = shape.greenhouse, lowY = front.y + 0.04, topY = roofFront.y + 0.03;
  for (const t of [-0.8, -0.3, 0.2, 0.7]) {
    bar([front.width * t - 0.1, lowY, front.z - 0.03], [roofFront.width * (t + 0.45), topY, roofFront.z - 0.03], 0.012, STEEL, { sides: 4 });
    bar([front.width * -t + 0.1, lowY, front.z - 0.03], [roofFront.width * -(t + 0.45), topY, roofFront.z - 0.03], 0.012, STEEL, { sides: 4 });
  }
};

// Peças novas que reaproveitam o desenho de peças que saíram do jogo.
TIRE_DETAILS.kinetic = TIRE_DETAILS.charged;
TIRE_DETAILS.chaser = TIRE_DETAILS.studded;
TIRE_DETAILS.dash = TIRE_DETAILS.launch;
SUSPENSION.ambush = SUSPENSION.counterweight;
SUSPENSION.longTravel = SUSPENSION.hydraulic;
SUSPENSION.gyro = SUSPENSION.pendulum;
GLASS.scope = GLASS.rearGuard;
GLASS.closeGlass = GLASS.butcher;

// Alvo marcado: mira vermelha no alto do para-brisa e um LED de alvo na coluna.
GLASS.markGlass = ({ box, add }, { shape }) => {
  const { front, roofFront } = shape.greenhouse;
  const y = (front.y + roofFront.y) / 2 + 0.1, z = (front.z + roofFront.z) / 2 - 0.04;
  add(new THREE.TorusGeometry(0.09, 0.014, 4, 12), RED, { position: [0, y, z], rotation: [0.9, 0, 0] });
  box(0.2, 0.014, 0.014, RED, [0, y, z], [0.9, 0, 0]);
  box(0.014, 0.014, 0.2, RED, [0, y, z], [0.9, 0, 0]);
};

// Detalhes presos à carroceria: suspensão e vidro, na forma do modelo escolhido.
export function createBodyAddons({ model, heightKind, glassKind, accent }) {
  const parts = createPartSet(), extras = { shape: CAR_SHAPES[model] ?? CAR_SHAPES.coupe, accent };
  (SUSPENSION[heightKind] ?? SUSPENSION.stock)(parts, extras);
  (GLASS[glassKind] ?? GLASS.clear)(parts, extras);
  return parts;
}
