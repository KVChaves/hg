import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { COLOR, chamferRect, drawCorners } from './panelKit.js';
import { RECORD_INFO } from './recordsView.js';

// Aviso de recorde quebrado: o servidor manda, ao fim da corrida, cada recorde batido com quem bateu e o dono antigo. O quadro
// desce do alto da tela, fica um tempo e sobe; vários avisos entram um depois do outro. Aparece por cima de qualquer tela.

const BOX = { width: 344, height: 92, top: 38 };
const SLIDE_IN = 0.4, HOLD = 4.4, SLIDE_OUT = 0.35, FLASH = 0.7;
const MAX_QUEUE = 8;
const OWN_COLOR = '#6fe070', BEFORE_COLOR = '#ff9a8a';   // o dono antigo em tom de perda
const STARS = [[10, 30], [BOX.width - 16, 32], [14, BOX.height - 16], [BOX.width - 22, BOX.height - 14]];   // brilhos nos cantos

const easeOut = t => 1 - (1 - t) ** 3;
const upper = text => String(text).toUpperCase();

// O maior tamanho (2 ou 1) em que o texto cabe na largura.
const scaleFor = (text, width) => (textWidth(text, 2) <= width ? 2 : 1);

function centered(ctx, text, y, color, scale, shade = null) {
  const x = Math.round(VIEW.width / 2 - textWidth(text, scale) / 2);
  if (shade) ctxText(ctx, text, x + 1, y + 1, shade, scale);
  ctxText(ctx, text, x, y, color, scale);
}

// `getName`: o nome de quem está jogando aqui, para ele aparecer em verde quando é o autor.
export function createRecordBanner({ getName = () => '' } = {}) {
  const queue = [];
  let current = null;                                // { item, start }
  const now = () => performance.now() / 1000;

  function describe(item) {
    const info = RECORD_INFO[item.id];
    if (!info) return null;
    const mine = upper(item.name) === upper(getName());
    const value = info.format(item.value);
    const old = item.old;
    const before = !old ? 'PRIMEIRA MARCA DESTE RECORDE'
      : upper(old.name) === upper(item.name) ? `SUPEROU A PROPRIA MARCA: ${info.format(old.value)}`
        : `ANTES: ${upper(old.name)}  ${info.format(old.value)}`;
    return { label: info.label, holder: upper(item.name), value, mine, before };
  }

  return {
    // `items`: [{ id, name, value, old: { name, value } | null }]
    push(items = []) {
      for (const item of items) if (RECORD_INFO[item.id] && queue.length < MAX_QUEUE) queue.push(item);
    },
    reset() { queue.length = 0; current = null; },
    draw(ctx) {
      if (!current && queue.length) current = { item: queue.shift(), start: now() };
      if (!current) return;
      const elapsed = now() - current.start;
      if (elapsed > SLIDE_IN + HOLD + SLIDE_OUT) { current = null; return; }
      const text = describe(current.item);
      if (!text) { current = null; return; }

      const slideIn = Math.min(1, elapsed / SLIDE_IN), slideOut = Math.max(0, (elapsed - SLIDE_IN - HOLD) / SLIDE_OUT);
      const y = Math.round(-BOX.height + (BOX.top + BOX.height) * easeOut(slideIn) - (BOX.top + BOX.height) * slideOut * slideOut);
      const x = Math.round(VIEW.width / 2 - BOX.width / 2);
      const flash = elapsed < FLASH && Math.floor(elapsed * 14) % 2 === 0;
      const innerWidth = BOX.width - 28;

      ctx.save();
      ctx.globalAlpha = 1 - slideOut * 0.6;
      chamferRect(ctx, { x: x - 2, y: y - 2, width: BOX.width + 4, height: BOX.height + 4 }, 5, 'rgba(0, 0, 0, 0.55)');   // sombra
      chamferRect(ctx, { x, y, width: BOX.width, height: BOX.height }, 5, COLOR.gold);
      chamferRect(ctx, { x: x + 2, y: y + 2, width: BOX.width - 4, height: BOX.height - 4 }, 4, COLOR.panel);
      chamferRect(ctx, { x: x + 2, y: y + 2, width: BOX.width - 4, height: 19 }, 4, flash ? '#ffffff' : COLOR.gold);   // faixa do título
      centered(ctx, 'NOVO RECORDE!', y + 5, COLOR.ink, 2);
      const count = queue.length;
      if (count) ctxText(ctx, `+${count}`, x + BOX.width - 8 - textWidth(`+${count}`), y + 24, COLOR.muted);

      centered(ctx, text.label, y + 26, COLOR.selected, scaleFor(text.label, innerWidth), '#000000');
      const line = `${text.holder}  ${text.value}`, scale = scaleFor(line, innerWidth);
      centered(ctx, line, y + 44, text.mine ? OWN_COLOR : '#ffffff', scale, '#000000');
      centered(ctx, text.before, y + 68, BEFORE_COLOR, scaleFor(text.before, innerWidth), '#000000');

      const twinkle = Math.floor(elapsed * 6);
      STARS.forEach(([sx, sy], i) => { if ((twinkle + i) % 3 !== 0) ctxText(ctx, '*', x + sx, y + sy, COLOR.gold); });
      drawCorners(ctx, { x, y, width: BOX.width, height: BOX.height }, flash ? '#ffffff' : COLOR.gold, 5);
      ctx.restore();
    },
  };
}
