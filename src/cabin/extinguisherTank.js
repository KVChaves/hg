import { Raster } from '../art/raster.js';
import { dither, vnoise } from '../art/shade.js';
import { DEPTH, LAYOUT } from './layout.js';
import { Sprite } from './sprite.js';

// Tanque do extintor, preso ao lado do cilindro de nitro (game/extinguisher.js). Um visor no corpo mostra a carga e o
// gatilho abaixa enquanto o jato sai (tecla F, com a mão do piloto apertando: ui/hands.js). A cor e o grafismo são
// peça da cabine (parts/extinguishers.js).

export const EXTINGUISHER_SIZE = { width: 24, height: 62 };
const BAR = { x: 8, top: 26, height: 30 };
// Onde a mão aperta o gatilho, em pixels do tanque.
export const EXTINGUISHER_TRIGGER = { x: 11, y: 6 };

// Grafismos pintados sobre o corpo (x de 2 a 19, y de 16 a 62).
const TANK_STYLES = {
  label(r) {
    r.rect(2, 21, 18, 3, 0xe8e4dc);                  // faixa branca do rótulo
  },
  hazard(r) {
    for (let i = 0; i < 5; i++) r.poly([[2, 30 + i * 6], [19, 26 + i * 6], [19, 28 + i * 6], [2, 32 + i * 6]], 0x101012);
  },
  stripe(r) {
    r.rect(14, 18, 3, 40, 0x6a7a3a);                 // faixa oliva de um lado só
  },
  bands(r) {
    for (const y of [22, 40]) r.rect(2, y, 18, 2, 0x34363c);
  },
  frost(r) {
    for (const [x, y] of [[4, 22], [15, 30], [5, 46], [16, 52]]) {
      r.rect(x, y - 2, 1, 5, 0xe8f4ff);
      r.rect(x - 2, y, 5, 1, 0xe8f4ff);
    }
  },
};

export function paintExtinguisherTank(r, palette, style = 'label') {
  const body = (x, y) => dither(x, y, 0.78 - Math.abs(x - 10) / 13 + (vnoise(x / 4, y / 6) - 0.5) * 0.2, palette, 0.8);
  r.poly([[5, 16], [16, 16], [19, 20], [19, 59], [16, 62], [5, 62], [2, 59], [2, 20]], body);
  r.rect(2, 57, 18, 2, palette[0]);
  (TANK_STYLES[style] ?? TANK_STYLES.label)(r);
  // pescoço, válvula e mangueira
  r.rect(7, 10, 8, 6, 0x3a3a40);
  r.rect(8, 11, 6, 4, 0x6a6a72);
  r.rect(14, 8, 6, 3, 0x1a1a1c);                     // bico
  r.line(19, 9, 22, 14, 0x141416, 2);
  r.line(22, 14, 21, 40, 0x141416, 2);               // mangueira descendo pela lateral
  r.rect(BAR.x - 1, BAR.top - 1, 6, BAR.height + 2, 0x140403);
}

// Gatilho de cima: levantado parado, abaixado com o jato saindo.
function plotTrigger(r, open) {
  if (open) r.poly([[5, 9], [16, 7], [16, 9], [5, 11]], 0x9a9aa2);
  else r.poly([[5, 9], [16, 2], [17, 4], [6, 11]], 0x9a9aa2);
  r.rect(4, 7, 4, 4, 0x2a2a2e);
}

export function createExtinguisherTank(parent) {
  const r = new Raster(EXTINGUISHER_SIZE.width, EXTINGUISHER_SIZE.height);
  const sprite = new Sprite(parent, r.commit(), { ...LAYOUT.extinguisher, depth: DEPTH.gauges });
  let base = r.snapshot(), last = '', level = 1, open = false;

  function redraw() {
    const filled = Math.round(BAR.height * Math.max(0, Math.min(1, level)));
    const key = `${filled}|${open}`;
    if (key === last) return;
    last = key;
    r.restore(base);
    r.rect(BAR.x, BAR.top + BAR.height - filled, 4, filled, 0xf0f6ff);
    if (filled > 0) r.rect(BAR.x, BAR.top + BAR.height - filled, 4, 1, 0xa8d8ff);
    plotTrigger(r, open);
    r.commit();
    sprite.refresh();
  }

  return {
    // `nextLevel` de 0 a 1; `nextOpen`: o jato está saindo.
    update(nextLevel, nextOpen) {
      level = nextLevel;
      open = nextOpen;
      redraw();
    },
    setPalette(palette, style) {
      r.data.fill(0);
      paintExtinguisherTank(r, palette, style);
      base = r.snapshot();
      last = '';
      redraw();
    },
  };
}
