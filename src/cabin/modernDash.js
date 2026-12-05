import { Raster } from '../art/raster.js';
import { plotTrapIcon } from '../art/trapIcons.js';
import { rasterText } from '../art/font.js';
import { DEPTH, LAYOUT } from './layout.js';
import { Sprite } from './sprite.js';

// Mostradores da cabine moderna: telas digitais de leitura rápida, com números grandes e cores com significado
// (verde, âmbar e vermelho). Cada um guarda o fundo fixo e só redesenha quando o que mostra muda.

const SCREEN = 0x05070a, SCANLINE = 0x080b0f, FRAME = 0x1c232a, LABEL = 0x56656f;
const DIGITS = 0xe8f2f4, AMBER = 0xf0a020, ALERT = 0xf02a1c;

function paintScreen(r) {
  r.rect(0, 0, r.width, r.height, SCREEN);
  for (let y = 1; y < r.height; y += 2) r.rect(0, y, r.width, 1, SCANLINE);
}

// Números alinhados à direita terminando em `right`, para não pularem quando encolhem.
function plotNumber(r, text, right, y, color, scaleX = 2, scaleY = scaleX) {
  rasterText(r, text, right - (text.length * 6 - 1) * scaleX, y, color, scaleX, scaleY);
}

// Quadro atrás do volante (116x34): giro à esquerda e velocidade à direita, em mostradores de ponteiro (Dial.png), com
// o visor digital da velocidade e da marcha no meio.
const CLUSTER = { width: 116, height: 34 };
const DIAL = 'assets/cabin/dial.png', DIAL_RADIUS = 13;
const LEFT_DIAL = [16, 17], RIGHT_DIAL = [100, 17];
const READOUT = { x: 34, y: 3, width: 48, height: 28 };
const SPEEDOMETER_MAX_KMH = 180, NEEDLE_START = Math.PI * 0.75, NEEDLE_SWEEP = Math.PI * 1.5;

function plotNeedle(r, [cx, cy], value, color) {
  const a = NEEDLE_START + NEEDLE_SWEEP * Math.min(1, Math.max(0, value));
  r.line(cx, cy, cx + Math.cos(a) * (DIAL_RADIUS - 2.5), cy + Math.sin(a) * (DIAL_RADIUS - 2.5), color);
  r.rect(cx - 1, cy - 1, 3, 3, 0x6a6a6a);
}

export function createCluster(parent) {
  const r = new Raster(CLUSTER.width, CLUSTER.height);
  r.rect(READOUT.x - 1, READOUT.y - 1, READOUT.width + 2, READOUT.height + 2, FRAME);
  r.rect(READOUT.x, READOUT.y, READOUT.width, READOUT.height, SCREEN);
  for (let y = READOUT.y + 1; y < READOUT.y + READOUT.height; y += 2) r.rect(READOUT.x, y, READOUT.width, 1, SCANLINE);
  r.rect(READOUT.x + 2, READOUT.y + 17, READOUT.width - 4, 1, FRAME);
  rasterText(r, 'KM/H', READOUT.x + 22, READOUT.y + 19, LABEL);
  const base = r.snapshot();
  const { x, y } = LAYOUT.instruments;
  const sprite = new Sprite(parent, r.commit(), { x, y, depth: DEPTH.gauges });
  for (const [cx, cy] of [LEFT_DIAL, RIGHT_DIAL]) new Sprite(parent, DIAL, { x: x + cx - 16, y: y + cy - 16, depth: DEPTH.gaugeFace });

  let last = '';
  return ({ kmh, rpm, label, shifting }) => {
    const speed = String(Math.round(kmh));
    const key = `${speed}|${Math.round(rpm * 40)}|${label}|${shifting}`;
    if (key === last) return;
    last = key;

    r.restore(base);
    plotNeedle(r, LEFT_DIAL, rpm, rpm > 0.85 ? ALERT : 0xf02818);
    plotNeedle(r, RIGHT_DIAL, kmh / SPEEDOMETER_MAX_KMH, 0xf02818);
    plotNumber(r, speed, READOUT.x + READOUT.width - 3, READOUT.y + 2, DIGITS);
    const gearColor = shifting ? LABEL : label === 'R' ? ALERT : AMBER;
    rasterText(r, label, READOUT.x + 4, READOUT.y + 19, gearColor);
    r.commit();
    sprite.refresh();
  };
}

// Tela central (84x36): balas no pente à esquerda e o item do bagageiro (ícone e usos) à direita.
const WEAPON_SCREEN = { width: 84, height: 36 };
const DIVIDER_X = 43;

export function createWeaponScreen(parent) {
  const r = new Raster(WEAPON_SCREEN.width, WEAPON_SCREEN.height);
  paintScreen(r);
  r.rect(DIVIDER_X, 3, 1, WEAPON_SCREEN.height - 6, FRAME);
  rasterText(r, 'BALAS', 4, 3, LABEL);
  rasterText(r, 'ITEM', 48, 3, LABEL);
  const base = r.snapshot();
  const sprite = new Sprite(parent, r.commit(), { ...LAYOUT.trapDisplay, depth: DEPTH.gauges });

  let last = '';
  return (ammo, slot) => {
    const shown = Math.max(0, Math.min(999, ammo));
    const item = slot ? `${slot.type.id}|${slot.charges}` : 'empty';
    const key = `${shown}|${item}`;
    if (key === last) return;
    last = key;

    r.restore(base);
    plotNumber(r, String(shown), 39, 16, shown > 0 ? AMBER : ALERT);
    if (slot) {
      const charges = String(slot.charges), color = slot.charges > 0 ? ALERT : 0x4a1410;
      plotTrapIcon(r, slot.type.id, 47, 17, slot.charges <= 0);
      plotNumber(r, charges, 81, 16, color, charges.length > 1 ? 1 : 2, 2);
    } else {
      rasterText(r, '--', 58, 20, LABEL);
    }
    r.commit();
    sprite.refresh();
  };
}
