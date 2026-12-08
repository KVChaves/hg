import { mix } from '../../art/shade.js';
import { frontPixel, rearPixel, sidePixel, topPixel } from './carAtlas.js';

// Grafismos fixos dos carros de assinatura (faróis, lanternas e vincos próprios), pintados por cima da pintura
// escolhida (carLivery.js). O M, os frisos e a poeira são opções da garagem, que qualquer carro pode usar.

export const BLACK = 0x08080a, TAIL = 0xd81818, TAIL_HOT = 0xff4030;

export const side = (r, points, color) => r.poly(points.map(([z, y]) => sidePixel(z, y)), color);
export const top = (r, points, color) => r.poly(points.map(([x, z]) => topPixel(z, x)), color);
const cap = pixel => (r, x0, y0, x1, y1, color) => r.poly([pixel(x0, y0), pixel(x1, y0), pixel(x1, y1), pixel(x0, y1)], color);
export const frontRect = cap(frontPixel), rearRect = cap(rearPixel);
export const sideLine = (r, points, color, width = 1) => {
  for (let i = 0; i + 1 < points.length; i++) r.line(...sidePixel(...points[i]), ...sidePixel(...points[i + 1]), color, width);
};
export const topLine = (r, points, color, width = 1) => {
  for (let i = 0; i + 1 < points.length; i++) r.line(...topPixel(points[i][1], points[i][0]), ...topPixel(points[i + 1][1], points[i + 1][0]), color, width);
};

// Frente e traseira lisas: apaga a grade e as lanternas dos carros comuns.
export function clearCaps(r, spec) {
  frontRect(r, -1, 1.5, 1, 0.15, spec.primary);
  rearRect(r, -1, 1.5, 1, 0.15, mix(spec.primary, 0, 0.25));
}

export function tailLights(r, inner, outer, y0, y1) {
  for (const s of [-1, 1]) {
    rearRect(r, s * inner, y1, s * outer, y0, TAIL);
    rearRect(r, s * (inner + 0.05), y1 - 0.03, s * (outer - 0.05), y0 + 0.03, TAIL_HOT);
  }
}

export const SIGNATURE_PAINT = {
  mach5(r, spec) {
    clearCaps(r, spec);
    tailLights(r, 0.5, 0.82, 0.62, 0.8);
    // luzes amarelas nas pontas dos paralamas e vinco lateral
    side(r, [[-2.28, 0.42], [-1.9, 0.62], [-1.78, 0.5], [-2.1, 0.4]], 0xf4c020);
    sideLine(r, [[-1.8, 0.78], [-0.5, 0.7], [0.8, 0.72], [2.1, 0.84]], mix(spec.primary, 0, 0.3));
  },

  bat89(r, spec) {
    clearCaps(r, spec);
    const shade = mix(spec.primary, 0, 0.6), shine = mix(spec.primary, 0xffffff, 0.28);
    // cúpula inteiriça, sem coluna de porta
    side(r, [[-0.32, 0.94], [0.18, 1.29], [0.75, 1.31], [1.28, 1.02], [0.7, 0.94]], 0x0e1016);
    sideLine(r, [[-0.12, 1.06], [0.22, 1.24], [0.6, 1.25]], 0x5a6478);
    // fio de brilho no ombro
    sideLine(r, [[-2.2, 0.6], [-1.35, 0.9], [-0.4, 0.78], [0.8, 0.8], [2.2, 0.82]], shine);
    // venezianas na lateral traseira
    for (let z = 0.35; z < 0.95; z += 0.14) sideLine(r, [[z, 0.4], [z + 0.1, 0.68]], BLACK, 2);
    // grelhas das metralhadoras nos paralamas e frestas no nariz
    for (const s of [-1, 1]) {
      top(r, [[s * 0.55, -1.05], [s * 0.85, -1.05], [s * 0.85, -0.6], [s * 0.55, -0.6]], shade);
      for (const z of [-0.95, -0.83, -0.71]) topLine(r, [[s * 0.57, z], [s * 0.83, z]], BLACK);
      topLine(r, [[s * 0.34, -2.2], [s * 0.34, -0.5]], BLACK);
    }
    // lanternas finas e a boca da turbina traseira
    tailLights(r, 0.56, 0.84, 0.74, 0.82);
    // faróis embutidos nas pontas dos paralamas
    for (const s of [-1, 1]) frontRect(r, s * 0.64, 0.5, s * 0.76, 0.44, spec.headlight);
  },

  bat66(r, spec) {
    clearCaps(r, spec);
    // frisos do nariz e dos paralamas, que acompanham o friso lateral escolhido
    if (spec.trim === 'arches') {
      const line = spec.trimColor ?? 0xe8e4dc;
      for (const s of [-1, 1]) {
        topLine(r, [[s * 0.97, 0.6], [s * 0.97, 2.3]], line);
        topLine(r, [[s * 0.03, -2.3], [s * 0.2, -1.85], [s * 0.24, -0.7]], line);
        topLine(r, [[s * 0.74, -2.2], [s * 0.7, -1.2], [s * 0.7, -0.6]], line);
      }
    }
    tailLights(r, 0.5, 0.82, 0.56, 0.78);
    frontRect(r, -0.5, 0.58, 0.5, 0.4, BLACK);
    for (const s of [-1, 1]) frontRect(r, s * 0.6, 0.68, s * 0.8, 0.56, spec.headlight);
  },

  interceptor(r, spec) {
    // saídas de ar no capô e atrás da roda traseira
    for (const s of [-1, 1]) top(r, [[s * 0.42, -0.85], [s * 0.62, -0.85], [s * 0.62, -0.7], [s * 0.42, -0.7]], BLACK);
    for (let z = 0.62; z < 0.9; z += 0.08) sideLine(r, [[z, 0.66], [z, 0.84]], BLACK);
    sideLine(r, [[-2.2, 0.72], [2.2, 0.76]], mix(spec.primary, 0xffffff, 0.16));
    // grade preta de ponta a ponta, com os faróis retangulares nos cantos
    frontRect(r, -0.86, 0.76, 0.86, 0.46, BLACK);
    for (const s of [-1, 1]) {
      frontRect(r, s * 0.46, 0.7, s * 0.8, 0.52, spec.headlight);
      frontRect(r, s * 0.54, 0.65, s * 0.72, 0.57, mix(spec.headlight, 0xffffff, 0.6));
      frontRect(r, s * 0.04, 0.72, s * 0.38, 0.69, 0x3a3a40);
    }
    side(r, [[-2.22, 0.58], [-2.22, 0.68], [-2.05, 0.7], [-2.05, 0.6]], 0xe08820);
    side(r, [[2.2, 0.76], [2.2, 0.96], [2.06, 0.98], [2.06, 0.78]], TAIL);
  },
};
