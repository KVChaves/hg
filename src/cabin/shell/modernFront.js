import { Raster, CLEAR } from '../../art/raster.js';
import { clamp, dither, distToLine, fbm, hash, vnoise } from '../../art/shade.js';
import { graphitePalette } from './graphite.js';

// Frente da cabine moderna (640x360, o enquadramento da tela). Teto baixo e reto, colunas A grossas e iguais dos dois
// lados (o lado direito é o espelho do esquerdo, como a parede lateral: paintMirroredLeftWall em sides.js), painel
// liso com o capuz do quadro de instrumentos atrás do volante, tela central do combate e console com a grade do câmbio.
// As bordas encostam nas paredes laterais: teto até y 86, moldura da porta até 121, vidro até 300, soleira até 326.
// Os lugares dos mostradores batem com MODERN_LAYOUT (layout.js).

const ROOF = graphitePalette([0x120d09, 0x19130e, 0x211a14, 0x2b2219, 0x352a20]);
const PILLAR = graphitePalette([0x0e0807, 0x160d0a, 0x20130e, 0x2a1a13, 0x35221a, 0x422b20]);
const SILL = graphitePalette([0x170d09, 0x26170f, 0x352217, 0x452e21, 0x553a2b]);
const DASH_TOP = graphitePalette([0x2a1513, 0x3a1e1b, 0x4b2825, 0x5c3530, 0x6e443d, 0x80544a]);
const FACE = graphitePalette([0x070302, 0x0e0504, 0x160908, 0x1f0e0b, 0x2a1410, 0x361c16]);
const BEZEL = [0x08090b, 0x121418, 0x1c1f24, 0x282c33, 0x363b44];
const RECESS = 0x030405, SEAL = 0x06070a, LIP = 0x4a4e56;

const mirror = points => points.map(([x, y]) => [640 - x, y]);

const ROOF_SHAPE = [[0, 0], [640, 0], [640, 86], [548, 96], [92, 96], [0, 86]];
const WINDSHIELD = [[150, 96], [490, 96], [440, 240], [200, 240]];
const L_FRAME = [[0, 86], [92, 96], [96, 106], [0, 121]];                         // moldura de cima da porta
const L_PILLAR = [[92, 96], [150, 96], [200, 240], [188, 250], [150, 258], [96, 106]];
const L_GLASS = [[0, 121], [96, 106], [150, 258], [140, 266], [0, 300]];
const L_SILL = [[0, 300], [140, 266], [172, 270], [0, 326]];
// Faixa de cima do painel, a parte que pega luz; a borda da frente fica em y 270.
const DASH_TOP_SHAPE = [[140, 266], [150, 258], [188, 250], [200, 240], [440, 240], [452, 250], [490, 258], [500, 266], [468, 270], [172, 270]];
const CONSOLE = [[340, 282], [466, 282], [478, 360], [328, 360]];
const HOOD = [[204, 262], [206, 230], [214, 220], [326, 220], [334, 230], [336, 262]];

const roofShade = (x, y) => dither(x, y, 0.3 + 0.45 * fbm(x / 90, y / 30) - clamp((y - 70) / 26) * 0.25, ROOF, 0.7);
const faceShade = (x, y) => dither(x, y, 0.62 - 0.5 * clamp((y - 270) / 100) + (vnoise(x / 40, y / 20) - 0.5) * 0.12, FACE, 0.8);
const sillShade = (x, y) => dither(x, y, 0.42 + (vnoise(x / 24, y / 6) - 0.5) * 0.4, SILL, 0.6);
const bezelShade = (top, height) => (x, y) => dither(x, y, 0.8 - (y - top) / height * 0.75, BEZEL, 0.6);

// Coluna A: clara junto ao vidro (pega a luz que entra), escurecendo para fora.
function pillarShade(glassEdge) {
  return (x, y) => {
    const d = distToLine(x, y, ...glassEdge);
    return dither(x, y, 0.78 - d / 48 + (vnoise(x / 30, y / 30) - 0.5) * 0.14, PILLAR, 0.7);
  };
}

function dashTopShade(x, y) {
  const depth = clamp((y - 240) / 30);
  return dither(x, y, 0.78 - depth * 0.45 + 0.06 * Math.sin(x / 60) + (vnoise(x / 30, y / 4) - 0.5) * 0.08, DASH_TOP, 0.6);
}

function chamfer(r, x, y, w, h, cut, color) {
  r.poly([[x + cut, y], [x + w - cut, y], [x + w, y + cut], [x + w, y + h - cut], [x + w - cut, y + h], [x + cut, y + h], [x, y + h - cut], [x, y + cut]], color);
}

// Moldura de plástico com recesso escuro; `inset` é a espessura da borda.
function housing(r, x, y, w, h, inset = 3) {
  chamfer(r, x + 1, y + 2, w, h, 4, SEAL);
  chamfer(r, x, y, w, h, 4, bezelShade(y, h));
  r.rect(x + 4, y, w - 8, 1, LIP);
  chamfer(r, x + inset, y + inset, w - inset * 2, h - inset * 2, 2, RECESS);
}

function paintRoof(r) {
  r.poly(ROOF_SHAPE, roofShade);
  // quebra-sóis dobrados contra o teto, um de cada lado do retrovisor
  for (const [from, to] of [[166, 306], [452, 474]]) {
    r.poly([[from, 80], [to, 80], [to + 2, 95], [from - 2, 95]], (x, y) => dither(x, y, 0.55 - (y - 80) / 40, ROOF, 0.6));
    r.line(from - 2, 95, to + 2, 95, SEAL);
  }
  r.line(92, 96, 548, 96, SEAL, 2);                              // borracha do vidro, em cima
}

function paintSide(r, flip) {
  const side = flip ? mirror : points => points;
  const edge = flip ? [490, 96, 440, 240] : [150, 96, 200, 240];
  r.poly(side(L_FRAME), (x, y) => dither(x, y, 0.4 + (vnoise(x / 20, y / 8) - 0.5) * 0.2, PILLAR, 0.6));
  r.poly(side(L_PILLAR), pillarShade(edge));
  r.poly(side(L_GLASS), CLEAR);
  r.poly(side(L_SILL), sillShade);

  const [a, b] = flip ? [[490, 96], [440, 240]] : [[150, 96], [200, 240]];
  r.line(...a, ...b, SEAL, 2);                                    // borracha do para-brisa
  const [c, d] = side([[96, 106], [150, 258]]);
  r.line(...c, ...d, SEAL);                                       // borracha do vidro lateral
  const [e, f] = side([[0, 121], [96, 106]]);
  r.line(...e, ...f, SEAL);
  const [g, h] = side([[140, 266], [0, 300]]);
  r.line(...g, ...h, SEAL);
  // parafusos da coluna
  for (const [x, y] of side([[118, 112], [178, 232]])) {
    r.rect(x, y, 2, 2, SEAL);
    r.put(x, y, LIP);
  }
}

function paintDash(r) {
  r.poly(DASH_TOP_SHAPE, dashTopShade);
  r.line(200, 240, 440, 240, SEAL);                               // onde o vidro encontra o painel
  r.line(172, 269, 468, 269, LIP);
  r.line(172, 270, 468, 270, SEAL);
  for (let x = 236; x < 420; x += 6) r.rect(x, 244, 4, 1, SEAL); // grade do desembaçador
}

// Capuz do quadro de instrumentos, atrás do volante. O quadro (sprite) fica no recesso.
function paintHood(r) {
  r.poly(HOOD.map(([x, y]) => [x + 1, y + 2]), SEAL);
  r.poly(HOOD, (x, y) => dither(x, y, 0.82 - (y - 220) / 46 + (vnoise(x / 20, y / 6) - 0.5) * 0.08, DASH_TOP, 0.6));
  r.rect(216, 220, 108, 1, LIP);
  r.rect(210, 226, 120, 36, RECESS);
  r.rect(210, 226, 120, 2, 0x000000);                             // a aba do capuz faz sombra no quadro
}

// Moldura da tela central (combate) e do botão do item, logo abaixo.
function paintCenter(r) {
  housing(r, 344, 226, 92, 44, 3);
  chamfer(r, 368, 280, 24, 24, 3, bezelShade(280, 24));
  r.rect(371, 283, 18, 18, SEAL);
}

// Console entre os bancos, com o vão da grade do câmbio, e a coluna de direção.
function paintConsole(r) {
  r.poly(CONSOLE, (x, y) => dither(x, y, 0.55 - (y - 282) / 110 + (vnoise(x / 18, y / 10) - 0.5) * 0.12, BEZEL, 0.6));
  r.line(340, 282, 466, 282, LIP);
  r.line(340, 282, 328, 360, SEAL, 2);
  r.line(466, 282, 478, 360, SEAL, 2);
  r.rect(402, 304, 52, 46, SEAL);
  r.poly([[256, 330], [288, 330], [294, 360], [250, 360]], (x, y) => dither(x, y, 0.3 - (y - 330) / 80, BEZEL, 0.6));
}

// Base onde ficam os cilindros de nitro e do extintor, à direita do console.
function paintBottleShelf(r) {
  r.poly([[480, 344], [588, 336], [592, 352], [482, 360]], (x, y) => dither(x, y, 0.45 - (y - 336) / 60, BEZEL, 0.6));
  r.line(480, 344, 588, 336, LIP);
}

function paintWear(r) {
  for (let i = 0; i < 18; i++) {
    const x = 180 + hash(i, 3) * 140, y = 280 + hash(i, 9) * 60;
    r.line(x, y, x + 4 + hash(i, 5) * 8, y + hash(i, 7) * 2 - 1, 0x1a1c20);
  }
}

export function paintModernFront() {
  const r = new Raster(640, 360);
  r.rect(0, 0, 640, 360, faceShade);
  paintRoof(r);
  r.poly(WINDSHIELD, CLEAR);
  paintSide(r, false);
  paintSide(r, true);
  paintDash(r);
  paintConsole(r);
  paintBottleShelf(r);
  paintHood(r);
  paintCenter(r);
  paintWear(r);
  return r.commit();
}

// Continuação da frente abaixo da tela, visível ao olhar um pouco para baixo.
export function paintModernFrontSkirt() {
  const r = new Raster(640, 154);
  r.rect(0, 0, 640, 154, (x, y) => faceShade(x, y + 360));
  r.poly([[328, 0], [478, 0], [496, 154], [310, 154]], (x, y) => dither(x, y, 0.2 - y / 300, BEZEL, 0.6));
  r.line(328, 0, 310, 154, SEAL, 2);
  r.line(478, 0, 496, 154, SEAL, 2);
  r.poly([[250, 0], [294, 0], [300, 60], [244, 60]], (x, y) => dither(x, y, 0.1, BEZEL, 0.6));
  return r.commit();
}
