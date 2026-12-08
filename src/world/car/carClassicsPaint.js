import { mix } from '../../art/shade.js';
import { CAR_SHAPES } from './carShapes.js';
import { BLACK, TAIL, TAIL_HOT, clearCaps, frontRect, rearRect, side, sideLine, tailLights, top, topLine } from './carSignaturePaint.js';

// Grafismos fixos dos carros de cinema (grades, lanternas, saídas de ar, vincos). O que serve em qualquer carro
// (faixas, números, relâmpago, rosto) são opções da garagem, pintadas em carLivery.js.

const AMBER = 0xf09820, CHROME = 0xc8ccd4;

// Emenda de porta: da soleira à cintura.
const doorSeams = (r, spec, model, zs) => {
  for (const z of zs) sideLine(r, [[z, 0.3], [z, CAR_SHAPES[model].beltAt(z) - 0.03]], mix(spec.primary, 0, 0.55));
};

export const CLASSIC_PAINT = {
  herbie(r, spec) {
    clearCaps(r, spec);
    doorSeams(r, spec, 'herbie', [-0.65, 0.5]);
    sideLine(r, [[-0.75, 0.9], [1.0, 0.9]], CHROME);
    for (const s of [-1, 1]) rearRect(r, s * 0.66, 0.9, s * 0.82, 0.68, TAIL);
    for (let y = 0.68; y < 0.84; y += 0.05) rearRect(r, -0.26, y, 0.26, y - 0.02, mix(spec.primary, 0, 0.5));   // ventilação do motor
  },

  delorean(r, spec) {
    clearCaps(r, spec);
    // grade preta com dois faróis quadrados de cada lado
    frontRect(r, -0.9, 0.66, 0.9, 0.46, BLACK);
    for (const s of [-1, 1]) {
      for (const [a, b] of [[0.46, 0.64], [0.68, 0.86]]) frontRect(r, s * a, 0.63, s * b, 0.49, spec.headlight);
      frontRect(r, s * 0.5, 0.42, s * 0.8, 0.36, AMBER);
    }
    rearRect(r, -0.92, 0.94, 0.92, 0.6, BLACK);
    for (const s of [-1, 1]) {
      rearRect(r, s * 0.4, 0.9, s * 0.86, 0.66, TAIL);
      rearRect(r, s * 0.56, 0.9, s * 0.7, 0.66, AMBER);
      rearRect(r, s * 0.4, 0.8, s * 0.86, 0.76, BLACK);
    }
    // saia preta e o recorte das portas asa de gaivota, que sobe até o teto
    side(r, [[-2.2, 0.22], [2.2, 0.22], [2.2, 0.36], [-2.2, 0.36]], 0x1c1e24);
    doorSeams(r, spec, 'delorean', [-0.6, 0.55]);
    for (const s of [-1, 1]) topLine(r, [[s * 0.1, -0.02], [s * 0.1, 0.74]], mix(spec.primary, 0, 0.5));
    for (const z of [0.02, 0.72]) topLine(r, [[-0.62, z], [0.62, z]], mix(spec.primary, 0, 0.5));
  },

  db5(r, spec) {
    clearCaps(r, spec);
    sideLine(r, [[-2.0, 0.78], [-0.6, 0.82], [1.4, 0.8], [2.15, 0.72]], mix(spec.primary, 0xffffff, 0.45));
    doorSeams(r, spec, 'db5', [-0.55, 0.65]);
    // saída de ar cromada atrás da roda da frente
    side(r, [[-0.92, 0.66], [-0.66, 0.66], [-0.62, 0.8], [-0.9, 0.8]], CHROME);
    for (const y of [0.7, 0.75]) sideLine(r, [[-0.9, y], [-0.65, y]], BLACK);
    for (const s of [-1, 1]) {
      rearRect(r, s * 0.6, 0.78, s * 0.76, 0.5, TAIL);
      rearRect(r, s * 0.6, 0.78, s * 0.76, 0.7, AMBER);
    }
  },

  f308(r, spec) {
    clearCaps(r, spec);
    const { roofFront, roofRear } = CAR_SHAPES.f308.greenhouse;
    top(r, [[-0.62, roofFront.z], [0.62, roofFront.z], [0.62, roofRear.z + 0.05], [-0.62, roofRear.z + 0.05]], 0x141418);   // teto targa
    // saídas de ar do capô e tomadas do motor nas portas
    for (const s of [-1, 1]) top(r, [[s * 0.28, -1.55], [s * 0.66, -1.75], [s * 0.66, -1.62], [s * 0.28, -1.42]], BLACK);
    top(r, [[-0.4, -1.12], [0.4, -1.12], [0.4, -1.05], [-0.4, -1.05]], BLACK);
    side(r, [[0.3, 0.7], [0.92, 0.84], [0.92, 0.6]], BLACK);
    doorSeams(r, spec, 'f308', [-0.6, 0.5]);
    for (let z = 1.2; z < 1.9; z += 0.14) topLine(r, [[-0.62, z], [0.62, z]], BLACK);
    frontRect(r, -0.9, 0.5, 0.9, 0.34, BLACK);
    rearRect(r, -0.88, 0.9, 0.88, 0.6, BLACK);
    for (const s of [-1, 1]) tailLights(r, s > 0 ? 0.34 : 0.62, s > 0 ? 0.54 : 0.82, 0.66, 0.84);
    side(r, [[-2.18, 0.46], [-2.18, 0.56], [-1.98, 0.6], [-1.98, 0.5]], AMBER);
  },

  deuce(r, spec) {
    clearCaps(r, spec);
    doorSeams(r, spec, 'deuce', [-0.3, 0.55]);
    sideLine(r, [[-1.85, 0.86], [-0.4, 0.92], [1.5, 0.9]], BLACK);
    for (const s of [-1, 1]) rearRect(r, s * 0.18, 0.66, s * 0.32, 0.54, TAIL);
  },

  testarossa(r, spec) {
    clearCaps(r, spec);
    frontRect(r, -0.92, 0.42, 0.92, 0.28, BLACK);
    for (const s of [-1, 1]) {
      frontRect(r, s * 0.52, 0.52, s * 0.8, 0.45, AMBER);
      topLine(r, [[s * 0.36, -1.9], [s * 0.78, -1.9], [s * 0.78, -1.35], [s * 0.36, -1.35], [s * 0.36, -1.9]], mix(spec.primary, 0, 0.4));   // farol escamoteado
    }
    // faixa preta de lanternas, atrás das lâminas (carClassics.js)
    rearRect(r, -0.95, 0.88, 0.95, 0.56, BLACK);
    for (const s of [-1, 1]) {
      rearRect(r, s * 0.58, 0.84, s * 0.9, 0.6, TAIL);
      rearRect(r, s * 0.58, 0.84, s * 0.68, 0.6, AMBER);
    }
    side(r, [[-2.2, 0.2], [2.2, 0.2], [2.2, 0.34], [-2.2, 0.34]], 0x16161a);
    doorSeams(r, spec, 'testarossa', [-0.65]);
    for (let z = 1.68; z < 2.1; z += 0.1) topLine(r, [[-0.46, z], [0.46, z]], BLACK);
  },

  supra(r, spec) {
    clearCaps(r, spec);
    for (const s of [-1, 1]) {
      for (const [x, z] of [[0.24, -1.45], [0.5, -1.58]]) top(r, [[s * x, z], [s * (x + 0.18), z - 0.08], [s * (x + 0.16), z + 0.03]], BLACK);   // saídas do capô
    }
    frontRect(r, -0.42, 0.52, 0.42, 0.32, BLACK);
    for (let x = -0.4; x < 0.4; x += 0.1) frontRect(r, x, 0.5, x + 0.02, 0.34, 0x8a909c);
    for (const s of [-1, 1]) frontRect(r, s * 0.52, 0.46, s * 0.74, 0.32, BLACK);
    doorSeams(r, spec, 'supra', [-0.62, 0.6]);
    side(r, [[0.72, 0.36], [0.92, 0.36], [0.92, 0.54], [0.78, 0.54]], BLACK);
    rearRect(r, -0.84, 0.94, 0.84, 0.68, BLACK);
    for (const s of [-1, 1]) {
      for (const x of [0.46, 0.68]) {
        rearRect(r, s * x, 0.9, s * (x + 0.14), 0.72, TAIL);
        rearRect(r, s * (x + 0.03), 0.86, s * (x + 0.11), 0.76, TAIL_HOT);
      }
    }
  },

  mcqueen(r, spec) {
    clearCaps(r, spec);
    const gold = 0xf8c420;
    // placa dourada do patrocinador no capô e na traseira
    top(r, [[-0.34, -1.5], [0, -1.68], [0.34, -1.5], [0.34, -1.12], [0, -0.96], [-0.34, -1.12]], gold);
    top(r, [[-0.24, -1.44], [0, -1.55], [0.24, -1.44], [0.24, -1.18], [0, -1.08], [-0.24, -1.18]], mix(spec.primary, 0, 0.25));
    rearRect(r, -0.36, 0.8, 0.36, 0.56, gold);
    for (const s of [-1, 1]) tailLights(r, s > 0 ? 0.52 : 0.52, 0.82, 0.7, 0.86);
    // faróis adesivos, o raio branco do paralama e os patrocinadores miúdos
    side(r, [[-2.12, 0.72], [-1.62, 0.84], [-1.68, 0.76], [-2.1, 0.66]], gold);
    side(r, [[-1.32, 0.98], [-1.0, 0.94], [-1.08, 0.9], [-0.82, 0.82], [-1.16, 0.88], [-1.1, 0.92]], 0xf4f0e8);
    const stickers = [0xf4f0e8, 0x2a60c0, gold, 0x30a050, 0xf4f0e8, 0x14141a];
    stickers.forEach((color, i) => {
      const z = -0.92 + (i % 2) * 0.17, y = 0.76 - Math.floor(i / 2) * 0.09;
      side(r, [[z, y], [z + 0.14, y], [z + 0.14, y - 0.06], [z, y - 0.06]], color);
    });
  },
};
