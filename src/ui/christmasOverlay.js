import { VIEW } from '../config.js';

// Enfeite dos menus no Natal: fio de luzes no alto e neve caindo. Nunca aparece durante a corrida.
const BULBS = ['#ff3030', '#ffd030', '#30e060', '#40a0ff'];
const FLAKES = 70;

export function drawChristmasOverlay(ctx) {
  const time = performance.now() / 1000, step = Math.floor(time * 2.5);
  ctx.fillStyle = 'rgba(244, 248, 255, 0.75)';
  for (let i = 0; i < FLAKES; i++) {
    const size = i % 4 ? 1 : 2;
    const x = (i * 97.3 + Math.sin(time * 0.7 + i) * 8 + VIEW.width) % VIEW.width;
    const y = (i * 53.7 + time * (10 + i % 5 * 4)) % VIEW.height;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  for (let x = 0; x < VIEW.width; x += 4) {          // o fio, em arcos entre os pregos
    const y = Math.round(2 + Math.abs(Math.sin(x * Math.PI / 80)) * 6);
    ctx.fillStyle = '#1e5a30';
    ctx.fillRect(x, y, 4, 1);
    if (x % 20 !== 8) continue;
    const bulb = x / 20 | 0;
    ctx.globalAlpha = (step + bulb) % 3 ? 1 : 0.4;
    ctx.fillStyle = BULBS[bulb % BULBS.length];
    ctx.fillRect(x, y + 1, 3, 4);
    ctx.globalAlpha = 1;
  }
}
