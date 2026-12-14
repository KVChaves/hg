import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { chamferRect, COLOR, panelBox, slantRect } from './panelKit.js';
import { drawSkull } from './standingsKit.js';

// Barra do alto no Coliseu, em três blocos: os meus abates (com a posição e quanto falta para a meta), o relógio e as
// minhas vidas (com quantos ainda estão de pé).

const Y = 3, HEIGHT = 30, SIDE = 112, CLOCK = 72, GAP = 2;
const LEFT_X = Math.round(VIEW.width / 2 - CLOCK / 2) - GAP - SIDE;
const CLOCK_X = LEFT_X + SIDE + GAP, RIGHT_X = CLOCK_X + CLOCK + GAP;
const BAR_WIDTH = SIDE - 16, BAR_Y = Y + HEIGHT - 7;
const HURRY = 30, KILL_FLASH = 0.6;                  // segundos: relógio em alerta e destaque do abate novo
const EMPTY = '#2c2c38', LEADER = COLOR.ember;
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];

const fill = (ctx, color, x, y, width, height) => { ctx.fillStyle = color; ctx.fillRect(x, y, width, height); };

function text(ctx, value, x, y, color, scale = 1) {
  ctxText(ctx, value, x + 1, y + 1, COLOR.ink, scale);
  ctxText(ctx, value, x, y, color, scale);
}

function drawHeart(ctx, x, y, color) {
  ctx.fillStyle = color;
  HEART.forEach((row, dy) => [...row].forEach((c, dx) => { if (c === 'X') ctx.fillRect(x + dx, y + dy, 1, 1); }));
}

export function createArenaBar() {
  let lastKills = 0, killedAt = -Infinity;

  // Abates: o número grande, a meta, a posição no placar e a barra da meta com a marca do melhor adversário.
  function drawKills(ctx, now, mine, board, goal) {
    panelBox(ctx, { x: LEFT_X, y: Y, width: SIDE, height: HEIGHT });
    if (mine.kills > lastKills) killedAt = now;
    lastKills = mine.kills;
    const flash = now - killedAt < KILL_FLASH && Math.floor(now * 10) % 2 === 0;
    drawSkull(ctx, LEFT_X + 8, Y + 9, flash ? COLOR.selected : COLOR.text);
    const count = String(mine.kills);
    text(ctx, count, LEFT_X + 20, Y + 5, flash ? '#ffffff' : COLOR.selected, 2);
    if (goal) text(ctx, `/${goal}`, LEFT_X + 20 + textWidth(count, 2), Y + 12, COLOR.muted);

    const best = Math.max(0, ...board.filter(row => !row.isPlayer).map(row => row.kills));
    const rank = `${board.findIndex(row => row.isPlayer) + 1}o`;
    text(ctx, rank, LEFT_X + SIDE - 7 - textWidth(rank), Y + 8, mine.kills > 0 && mine.kills >= best ? COLOR.gold : COLOR.text);

    const scale = goal || Math.max(1, mine.kills, best), at = value => Math.round(BAR_WIDTH * Math.min(1, value / scale));
    fill(ctx, EMPTY, LEFT_X + 8, BAR_Y, BAR_WIDTH, 3);
    fill(ctx, COLOR.selected, LEFT_X + 8, BAR_Y, at(mine.kills), 3);
    if (best > 0) fill(ctx, LEADER, LEFT_X + 8 + Math.max(0, at(best) - 2), BAR_Y - 1, 2, 5);
  }

  // Relógio, com o tempo que resta escorrendo embaixo; no fim, pisca em vermelho.
  function drawClock(ctx, now, timeLeft, total, clock) {
    const hurry = timeLeft < HURRY, beat = hurry && Math.floor(now * 2) % 2 === 0;
    const box = { x: CLOCK_X, y: Y, width: CLOCK, height: HEIGHT + 3 };
    chamferRect(ctx, box, 3, COLOR.ink);
    slantRect(ctx, { x: box.x + 4, y: box.y + 1, width: CLOCK - 8, height: box.height - 2 }, beat ? '#8a1f30' : COLOR.tile, 0);
    fill(ctx, hurry ? COLOR.ember : COLOR.selected, box.x + 4, box.y + 1, CLOCK - 8, 2);
    text(ctx, clock, CLOCK_X + Math.round((CLOCK - textWidth(clock, 2) + 2) / 2), Y + 9, hurry ? '#ff96a0' : '#ffffff', 2);
    const width = CLOCK - 16;
    fill(ctx, EMPTY, CLOCK_X + 8, BAR_Y + 3, width, 2);
    fill(ctx, hurry ? COLOR.ember : COLOR.text, CLOCK_X + 8, BAR_Y + 3, Math.ceil(width * Math.min(1, timeLeft / total)), 2);
  }

  // Vidas em corações (o último pisca) e quantos ainda estão de pé; sem limite de vidas, mostra as mortes.
  function drawLives(ctx, now, mine, board, lives) {
    panelBox(ctx, { x: RIGHT_X, y: Y, width: SIDE, height: HEIGHT }, { marks: false });
    const middle = RIGHT_X + SIDE / 2;
    const centered = (value, y, color) => text(ctx, value, Math.round(middle - textWidth(value) / 2), y, color);
    if (!lives) {
      centered('VIDAS SEM FIM', Y + 6, COLOR.text);
      centered(`MORTES ${mine.deaths}`, Y + 18, COLOR.muted);
      return;
    }
    if (mine.lives === 0) centered('ELIMINADO', Y + 6, COLOR.danger);
    else {
      const left = Math.round(middle - (lives * 9 - 2) / 2);
      const last = mine.lives === 1 && lives > 1 && Math.floor(now * 3) % 2 === 0;
      for (let i = 0; i < lives; i++) drawHeart(ctx, left + i * 9, Y + 7, i < mine.lives ? (last ? '#ffffff' : COLOR.ember) : EMPTY);
    }
    centered(`DE PE ${board.filter(row => row.lives !== 0).length}/${board.length}`, Y + 18, COLOR.muted);
  }

  // `clock` é o relógio já escrito ("2:31"); `board` é arena.board() e `mine` a linha do jogador nela.
  return (ctx, { timeLeft, clock, rules, board }) => {
    const mine = board.find(row => row.isPlayer);
    if (!mine) return;
    const now = performance.now() / 1000;
    drawKills(ctx, now, mine, board, rules.killGoal);
    drawClock(ctx, now, timeLeft, rules.minutes * 60, clock);
    drawLives(ctx, now, mine, board, rules.lives);
  };
}
