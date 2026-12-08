import { VIEW } from '../config.js';
import { ctxText, plotText, textWidth } from '../art/font.js';
import { loadPng, pngNow } from '../cabin/pngPixels.js';

// Peças visuais compartilhadas pelas telas de menu, no estilo "grid de largada": quase preto, branco,
// amarelo-limão para o que está escolhido e vermelho para a ação de largar.

export const COLOR = {
  panel: '#14141c', edge: '#34343f', tile: '#1f1f29', tileHover: '#32323f', tileBevel: '#2c2c38', tileDark: '#0f0f15',
  selected: '#e8ff3a', text: '#f4f4f8', button: '#3a3a4a', buttonHover: '#e6243a',
  tooltip: '#14141c', tooltipEdge: '#e8ff3a', muted: '#9a9aae', backdrop: '#0c0c11', danger: '#ff5a6a',
  ink: '#06060a', gold: '#ffd84a', ember: '#ff3b4e', rust: '#8a1f30',
};

// Tons de cada tipo de botão: corpo, brilho de cima, sombra de baixo, contorno e texto (normal e com o ponteiro em cima).
const TONES = {
  normal: {
    idle: { body: '#22222d', light: '#30303d', shade: '#17171f', edge: COLOR.ink, text: COLOR.text },
    hover: { body: '#333342', light: '#454556', shade: '#21212b', edge: COLOR.ink, text: '#ffffff' },
  },
  primary: {
    idle: { body: '#e6243a', light: '#ff6a78', shade: '#9a1022', edge: '#2a0208', text: '#ffffff' },
    hover: { body: '#ff3b4e', light: '#ff96a0', shade: '#b81830', edge: '#2a0208', text: '#ffffff' },
  },
  danger: {
    idle: { body: '#2a1119', light: '#451a26', shade: '#1a090f', edge: COLOR.ink, text: '#ff9aa4' },
    hover: { body: '#6a1626', light: '#94243a', shade: '#400c16', edge: COLOR.ink, text: '#ffffff' },
  },
};

// Arte de interface antiga (cinza). Fica carregada para quem ainda usa `uiImage`, mas o kit agora desenha tudo em código.
const UI = {
  panel: 'assets/ui/panel.png', button: 'assets/ui/button.png', buttonPressed: 'assets/ui/button-pressed.png',
  cell: 'assets/ui/cell.png', cellHover: 'assets/ui/cell-hover.png', sliderThumb: 'assets/ui/slider-thumb.png',
};
for (const path of Object.values(UI)) loadPng(path).catch(() => {});
export const uiImage = name => pngNow(UI[name]);

export const MEDALS = ['#f0c840', '#c8d4e4', '#cc8448'];     // ouro, prata e bronze

export const inside = ({ x, y, width, height }, px, py) => px >= x && py >= y && px < x + width && py < y + height;
export const toCss = c => `#${c.toString(16).padStart(6, '0')}`;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// O que a tela desenhou de clicável neste quadro; serve para tocar o som de clique só em cima de algo.
const clickable = [];
export const clearClickable = () => { clickable.length = 0; };
export const markClickable = box => { clickable.push(box); };
export const isClickable = (x, y) => clickable.some(box => inside(box, x, y));
export const clickableAt = (x, y) => clickable.find(box => inside(box, x, y)) ?? null;

const now = () => performance.now() / 1000;

function fill(ctx, color, x, y, width, height) {
  if (width <= 0 || height <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

export function outline(ctx, { x, y, width, height }, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, 1);
  ctx.fillRect(x, y + height - 1, width, 1);
  ctx.fillRect(x, y, 1, height);
  ctx.fillRect(x + width - 1, y, 1, height);
}

// Retângulo com os cantos cortados em diagonal (`cut` pixels). As faixas não se sobrepõem, então cores com alfa ficam uniformes.
export function chamferRect(ctx, { x, y, width, height }, cut, color) {
  cut = Math.max(0, Math.min(cut, Math.floor(width / 2), Math.floor(height / 2)));
  ctx.fillStyle = color;
  ctx.fillRect(x + cut, y, width - cut * 2, height);
  for (let i = 0; i < cut; i++) {
    const inset = cut - i;
    ctx.fillRect(x + i, y + inset, 1, height - inset * 2);
    ctx.fillRect(x + width - 1 - i, y + inset, 1, height - inset * 2);
  }
}

const shrink = (box, by) => ({ x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 });

// Peça com contorno, corpo, brilho em cima e sombra embaixo: a base de botões e células.
function slab(ctx, box, tone, cut) {
  chamferRect(ctx, box, cut, tone.edge);
  const body = shrink(box, 1), inner = Math.max(0, cut - 1);
  chamferRect(ctx, body, inner, tone.body);
  fill(ctx, tone.light, body.x + inner, body.y, body.width - inner * 2, 1);
  const shadeRows = body.height >= 16 ? 2 : 1;
  fill(ctx, tone.shade, body.x + inner, body.y + body.height - shadeRows, body.width - inner * 2, shadeRows);
}

// Faixa de luz diagonal que atravessa o botão principal de tempos em tempos.
function sheen(ctx, body, speed) {
  const period = body.width + body.height + 60;
  const head = ((now() * speed) % period) - body.height;
  ctx.fillStyle = 'rgba(255, 248, 220, 0.38)';
  for (let row = 0; row < body.height; row++) {
    const left = Math.max(body.x, body.x + head + (body.height - row)), right = Math.min(body.x + body.width, left + 4);
    if (right > left) ctx.fillRect(left, body.y + row, right - left, 1);
  }
}

// Seta em pixels (7 de altura), apontando para `dir` (-1 esquerda, 1 direita).
export function drawChevron(ctx, cx, cy, dir, color) {
  ctx.fillStyle = color;
  for (let row = 0; row < 7; row++) {
    const reach = Math.abs(row - 3);
    ctx.fillRect(dir < 0 ? cx - 2 + reach : cx - reach, cy - 3 + row, 2, 1);
  }
}

// Texto com a parte depois de ": " realçada (ex.: "OLHAR PARA TRAS: SEGURAR").
function labelText(ctx, label, x, y, color, accent, scale = 1) {
  const split = label.lastIndexOf(': ');
  if (split < 0 || !accent) { ctxText(ctx, label, x, y, color, scale); return; }
  const head = label.slice(0, split + 2);
  ctxText(ctx, head, x, y, color, scale);
  ctxText(ctx, label.slice(split + 2), x + textWidth(head, scale), y, accent, scale);
}

const centerX = (box, text, scale = 1) => box.x + Math.floor((box.width - textWidth(text, scale)) / 2);
const centerY = (box, scale = 1) => box.y + Math.floor((box.height - 7 * scale) / 2);

function resolveStyle(label, style) {
  if (style && style !== 'auto') return style;
  if (label === '<' || label === '>') return 'arrow';
  if (label.startsWith('< ')) return 'back';
  return 'normal';
}

// Botão. `options` pode ser só o estilo ou { style, active, scale, quiet }:
//   normal  — ação comum;  primary — a ação principal da tela;  danger — sair, expulsar, apagar;
//   back    — voltar (rótulos "< ..." viram este sozinhos);  tab — aba (`active` marca a aberta);
//   arrow   — setas "<" e ">" (automático);  menu — item inclinado do menu principal.
// `quiet` deixa o botão apagado até o ponteiro chegar: para ações que se repetem em cada linha de uma lista.
export function drawButton(ctx, box, label, hovered, options) {
  const { style: wanted, active = false, scale = 1, quiet = false } = typeof options === 'string' ? { style: options } : options ?? {};
  const style = resolveStyle(label, wanted);
  markClickable(box);
  if (quiet && !hovered && (style === 'normal' || style === 'danger')) { drawQuiet(ctx, box, label, style); return; }
  ({ back: drawBack, tab: drawTab, arrow: drawArrow, menu: drawMenuItem }[style] ?? drawSlabButton)(ctx, box, label, hovered, { style, active, scale });
}

function drawQuiet(ctx, box, label, style) {
  chamferRect(ctx, box, 1, 'rgba(8, 8, 12, 0.35)');
  ctxText(ctx, label, centerX(box, label), centerY(box), style === 'danger' ? '#c0606c' : COLOR.muted);
}

function drawSlabButton(ctx, box, label, hovered, { style, scale }) {
  const tones = TONES[style] ?? TONES.normal, tone = hovered ? tones.hover : tones.idle;
  const cut = box.height >= 22 ? 2 : 1;
  slab(ctx, box, tone, cut);
  const body = shrink(box, 1);
  if (style === 'primary') sheen(ctx, { x: body.x + 1, y: body.y + 1, width: body.width - 2, height: body.height - 3 }, hovered ? 140 : 70);
  else if (hovered) fill(ctx, style === 'danger' ? COLOR.danger : COLOR.selected, body.x, body.y + cut, 2, body.height - cut * 2);
  const nudge = hovered && style !== 'primary' ? 1 : 0;
  const size = textWidth(label, scale) <= box.width - 10 ? scale : 1;
  labelText(ctx, label, centerX(box, label, size) + nudge, centerY(box, size), tone.text, style === 'normal' ? COLOR.selected : null, size);
}

function drawBack(ctx, box, label, hovered) {
  const text = label.replace(/^<\s*/, ''), width = textWidth(text) + 10;
  chamferRect(ctx, box, 2, hovered ? 'rgba(50, 50, 64, 0.95)' : 'rgba(18, 18, 26, 0.86)');
  const left = box.x + Math.floor((box.width - width) / 2), y = centerY(box), color = hovered ? COLOR.selected : COLOR.muted;
  drawChevron(ctx, left + 2 - (hovered ? 2 : 0), y + 3, -1, color);
  ctxText(ctx, text, left + 10, y, hovered ? COLOR.text : COLOR.muted);
  if (hovered) fill(ctx, COLOR.selected, left + 10, y + 9, textWidth(text) - 1, 1);
}

// Faixa inclinada: o paralelogramo das abas, do título e do botão de largada.
export function slantRect(ctx, { x, y, width, height }, color, lean = Math.floor(height / 3)) {
  for (let row = 0; row < height; row++) fill(ctx, color, x + Math.floor((height - 1 - row) * lean / height), y + row, width - lean, 1);
}

// Aba: a aberta é amarela; as outras são claras o bastante para saltar do fundo, com um filete vermelho embaixo.
function drawTab(ctx, box, label, hovered, { active }) {
  const lean = Math.floor(box.height / 3);
  slantRect(ctx, box, active ? COLOR.selected : hovered ? '#6a6a8c' : '#46465e');
  fill(ctx, active ? '#b4c81c' : hovered ? COLOR.selected : COLOR.ember, box.x + 1, box.y + box.height - 2, box.width - lean - 1, 2);
  ctxText(ctx, label, centerX(box, label), centerY(box), active ? COLOR.ink : '#ffffff');
}

function drawArrow(ctx, box, label, hovered) {
  slab(ctx, box, hovered ? TONES.normal.hover : TONES.normal.idle, 1);
  const dir = label === '<' ? -1 : 1, cx = box.x + Math.floor(box.width / 2) + (hovered ? dir : 0);
  drawChevron(ctx, cx, box.y + Math.floor(box.height / 2), dir, hovered ? COLOR.selected : COLOR.text);
}

// Item do menu principal: faixa inclinada, texto alinhado à esquerda; com o ponteiro em cima vira amarelo e avança.
function drawMenuItem(ctx, box, label, hovered, { scale }) {
  const slant = Math.floor((box.height - 1) / 3), push = hovered ? 6 : 0;
  const rowLeft = row => box.x + push + Math.floor((box.height - 1 - row) / 3);
  const span = box.width - slant;
  for (let row = 0; row < box.height; row++) {
    const left = rowLeft(row);
    if (hovered) {
      const last = box.height - 1;
      const color = row === 0 || row === last ? COLOR.ink : row <= 2 ? '#f6ff9a' : row >= last - 2 ? '#b4c81c' : COLOR.selected;
      fill(ctx, color, left, box.y + row, span, 1);
    } else {
      fill(ctx, 'rgba(16, 16, 23, 0.9)', left, box.y + row, span, 1);
      fill(ctx, row < box.height / 2 ? COLOR.ember : COLOR.rust, left, box.y + row, 3, 1);
    }
  }
  const textX = box.x + push + slant + 8, textY = centerY(box, scale);
  if (hovered) {
    ctxText(ctx, label, textX, textY, COLOR.ink, scale);
    const tip = box.x + push + span - 4, cy = box.y + Math.floor(box.height / 2);
    drawChevron(ctx, tip - 8, cy, 1, '#7a8a0c');
    drawChevron(ctx, tip - 3, cy, 1, COLOR.ink);
  } else {
    ctxText(ctx, label, textX + 1, textY + 1, COLOR.ink, scale);
    ctxText(ctx, label, textX, textY, COLOR.text, scale);
  }
}

// Três riscos inclinados em amarelo, vermelho e vinho: a marca de corrida no canto dos painéis grandes.
function drawSpeedMarks(ctx, x, y) {
  [COLOR.selected, COLOR.ember, COLOR.rust].forEach((color, i) => {
    ctx.fillStyle = color;
    for (let row = 0; row < 5; row++) ctx.fillRect(x + i * 6 + (4 - row), y + row, 3, 1);
  });
}

export function panelBox(ctx, box, { marks = true } = {}) {
  const big = box.width >= 200 && box.height >= 80, cut = big ? 3 : 2;
  chamferRect(ctx, box, cut, COLOR.ink);
  const body = shrink(box, 1), inner = cut - 1;
  chamferRect(ctx, body, inner, COLOR.panel);
  fill(ctx, COLOR.edge, body.x + inner, body.y, body.width - inner * 2, 1);          // fio claro na borda de cima
  fill(ctx, '#22222c', body.x, body.y + inner, 1, body.height - inner * 2);
  fill(ctx, '#0b0b10', body.x + inner, body.y + body.height - 1, body.width - inner * 2, 1);
  if (big && marks) drawSpeedMarks(ctx, box.x + box.width - 26, box.y + 4);
}

// Riscos inclinados em sequência; `tones` vai de perto do texto para longe.
function drawSlashes(ctx, x, y, height, tones, dir) {
  tones.forEach((color, i) => {
    ctx.fillStyle = color;
    const base = x + dir * i * 5;
    for (let row = 0; row < height; row++) ctx.fillRect(base + Math.floor((height - 1 - row) / 2), y + row, 2, 1);
  });
}

// Título de tela: sombra vinho; centralizado, ganha riscos de corrida dos dois lados; à esquerda, um sublinhado.
export function drawHeading(ctx, text, x, y, { scale = 2, align = 'center', color = '#ffffff' } = {}) {
  const width = textWidth(text, scale) - scale, left = align === 'center' ? Math.round(x - width / 2) : x;
  ctxText(ctx, text, left + 1, y + 1, COLOR.rust, scale);
  ctxText(ctx, text, left, y, color, scale);
  const height = 7 * scale;
  if (align === 'center') {
    const tones = [COLOR.selected, COLOR.ember, COLOR.rust], markHeight = height - 2, reach = Math.floor((markHeight - 1) / 2);
    drawSlashes(ctx, left - 10 - reach, y + 1, markHeight, tones, -1);
    drawSlashes(ctx, left + width + 8, y + 1, markHeight, tones, 1);
  } else {
    fill(ctx, COLOR.selected, left, y + height + 3, 18, 2);
    fill(ctx, COLOR.ember, left + 20, y + height + 3, 8, 2);
    fill(ctx, COLOR.rust, left + 30, y + height + 3, 4, 2);
  }
}

// Linha de tabela: listras leves para guiar o olho e realce âmbar com o ponteiro em cima.
export function drawRowStripe(ctx, box, index, hovered = false) {
  if (hovered) {
    fill(ctx, 'rgba(232, 255, 58, 0.12)', box.x, box.y, box.width, box.height);
    fill(ctx, COLOR.selected, box.x, box.y, 2, box.height);
  } else if (index % 2 === 0) fill(ctx, 'rgba(255, 255, 255, 0.04)', box.x, box.y, box.width, box.height);
}

// Fio fino sob o cabeçalho de uma tabela.
export function drawRule(ctx, x, y, width) {
  fill(ctx, COLOR.edge, x, y, width, 1);
  fill(ctx, COLOR.rust, x, y, Math.min(24, width), 1);
}

// Controle deslizante: trilho fundo, preenchimento amarelo e um pino claro.
export function drawSlider(ctx, box, t, hovered = false) {
  t = clamp(t, 0, 1);
  chamferRect(ctx, box, 1, COLOR.ink);
  const track = shrink(box, 1);
  fill(ctx, '#1b1b25', track.x, track.y, track.width, track.height);
  fill(ctx, '#0f0f15', track.x, track.y, track.width, 1);
  const filled = Math.round(track.width * t);
  fill(ctx, '#9cb010', track.x, track.y, filled, track.height);
  fill(ctx, '#d4ec24', track.x, track.y, filled, Math.ceil(track.height / 2));
  fill(ctx, '#f6ff9a', track.x, track.y, filled, 1);
  const knob = { x: box.x + Math.round((box.width - 8) * t), y: box.y - 3, width: 8, height: box.height + 6 };
  chamferRect(ctx, knob, 1, COLOR.ink);
  chamferRect(ctx, shrink(knob, 1), 1, hovered ? '#ffffff' : COLOR.text);
  fill(ctx, hovered ? COLOR.ember : '#7a7a8c', knob.x + 3, knob.y + 3, 2, knob.height - 6);
}

export function fitImage(ctx, image, box) {
  const scale = Math.min(box.width / image.width, box.height / image.height, 1);
  const w = Math.max(1, Math.round(image.width * scale)), h = Math.max(1, Math.round(image.height * scale));
  ctx.drawImage(image, box.x + Math.round((box.width - w) / 2), box.y + Math.round((box.height - h) / 2), w, h);
}

export function drawColorChip(ctx, x, y, width, height, color) {
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color === null || color === undefined ? COLOR.tileDark : toCss(color);
  ctx.fillRect(x + 1, y + 1, width - 2, height - 2);
}

// Cantoneiras âmbar nos quatro cantos: marca a peça escolhida sem fechar uma moldura inteira.
export function drawCorners(ctx, { x, y, width, height }, color = COLOR.selected, size = 4) {
  ctx.fillStyle = color;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + width - 1, y, -1, 1], [x, y + height - 1, 1, -1], [x + width - 1, y + height - 1, -1, -1]]) {
    ctx.fillRect(dx > 0 ? cx : cx - size + 1, cy, size, 1);
    ctx.fillRect(cx, dy > 0 ? cy : cy - size + 1, 1, size);
  }
}

// Célula das listas de peças: fundo escuro; a escolhida ganha borda e faixa amarelas.
export function drawCell(ctx, box, { hovered = false, active = false } = {}) {
  chamferRect(ctx, box, 1, active ? COLOR.selected : COLOR.ink);
  const body = shrink(box, 1);
  fill(ctx, hovered ? COLOR.tileHover : COLOR.tile, body.x, body.y, body.width, body.height);
  fill(ctx, hovered ? '#4a4a5c' : COLOR.tileBevel, body.x, body.y, body.width, 1);
  if (active) fill(ctx, COLOR.selected, body.x, body.y + body.height - 2, body.width, 2);
}

// Peça com miniatura (ou só a cor) e o nome embaixo.
export function drawSlotTile(ctx, slot, { image, color, chipColor, active, hovered }) {
  markClickable(slot);
  drawCell(ctx, slot, { hovered, active });
  fill(ctx, active ? COLOR.selected : 'rgba(8, 8, 12, 0.6)', slot.x + 1, slot.y + slot.height - 11, slot.width - 2, 10);

  if (image) {
    fitImage(ctx, image, { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 16 });
    if (chipColor !== null && chipColor !== undefined) drawColorChip(ctx, slot.x + slot.width - 11, slot.y + 2, 9, 9, chipColor);
  } else {
    drawColorChip(ctx, slot.x + 8, slot.y + 5, slot.width - 16, slot.height - 21, color);
  }
  ctxText(ctx, slot.short, centerX(slot, slot.short), slot.y + slot.height - 9, active ? COLOR.ink : COLOR.text);
}

// Quebra o texto em linhas que cabem em `width`.
function wrapText(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines[lines.length - 1], next = line ? `${line} ${word}` : word;
    if (line && textWidth(next) > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

const TOOLTIP_TEXT = 320;

// `y` é o alto de uma dica de uma linha; as linhas a mais crescem para cima quando ela está na metade de baixo da tela.
export function drawTooltip(ctx, info, pointerX, y) {
  const lines = wrapText(info.detail, TOOLTIP_TEXT), extra = (lines.length - 1) * 10;
  const width = Math.max(textWidth(info.title), ...lines.map(line => textWidth(line))) + 16;
  const x = clamp(Math.round(pointerX - width / 2), 4, VIEW.width - width - 4), box = { x, y: y > VIEW.height / 2 ? y - extra : y, width, height: 30 + extra };
  chamferRect(ctx, box, 2, COLOR.tooltipEdge);
  chamferRect(ctx, shrink(box, 1), 1, COLOR.tooltip);
  ctxText(ctx, info.title, x + 8, box.y + 5, COLOR.selected);
  lines.forEach((line, i) => ctxText(ctx, line, x + 8, box.y + 17 + i * 10, COLOR.muted));
}

// Logo inclinado (itálico em pixels), com contorno escuro, sombra vermelha e preenchimento de branco a amarelo.
// São milhares de pixels: desenha uma vez numa tela própria e depois só copia.
const logos = new Map();
function paintLogo(text, scale) {
  const height = 7 * scale, lean = py => Math.floor((height - py) / (scale * 1.5)), pad = 2;
  const canvas = document.createElement('canvas');
  canvas.width = textWidth(text, scale) + lean(0) + pad + 4;
  canvas.height = height + pad + 4;
  const ctx = canvas.getContext('2d');
  const bands = ['#ffffff', '#ffffff', '#f6ff9a', '#e8ff3a', '#c8de18'];
  const plot = (dx, dy, color) => plotText(text, (px, py) => {
    ctx.fillStyle = typeof color === 'function' ? color(py) : color;
    ctx.fillRect(pad + px + lean(py) + dx, pad + py + dy, 1, 1);
  }, scale);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [3, 3], [2, 3], [3, 2]]) plot(dx, dy, COLOR.ink);
  plot(2, 2, '#e6243a');
  plot(0, 0, py => bands[Math.min(bands.length - 1, Math.floor(py / height * bands.length))]);
  return { canvas, pad };
}

export function drawLogo(ctx, text, x, y, scale = 4) {
  const key = `${scale}:${text}`;
  if (!logos.has(key)) logos.set(key, paintLogo(text, scale));
  const { canvas, pad } = logos.get(key);
  ctx.drawImage(canvas, x - pad, y - pad);
}

export function pointerOnStage(event, stage) {
  const rect = stage.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width * VIEW.width, y: (event.clientY - rect.top) / rect.height * VIEW.height };
}
