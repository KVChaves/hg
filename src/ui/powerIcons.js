import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';

// Estado das peças do carro como símbolos numa fileira no alto da tela, no teto da cabine. Cada um é um desenho de
// 11x11 na cor da peça; o número no canto é o tempo que resta, a carga ou a contagem.

const ART = {
  heart: ['...........', '.###...###.', '#####.#####', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....', '...........'],
  flame: ['.....#.....', '....##.....', '....###....', '...####.#..', '..#####.##.', '.#########.', '.####.####.', '.###...###.', '.###...###.', '..##...##..', '...#####...'],
  bolt: ['......###..', '.....###...', '....###....', '...###.....', '..########.', '.########..', '.....###...', '....###....', '...###.....', '..##.......', '..#........'],
  drift: ['...........', '.##....##..', '..##....##.', '...##....##', '....##....#', '....##....#', '...##....##', '..##....##.', '.##....##..', '##....##...', '...........'],
  boost: ['.....#.....', '....###....', '...#####...', '..###.###..', '.###...###.', '.....#.....', '....###....', '...#####...', '..###.###..', '.###...###.', '...........'],
  spring: ['.#########.', '.#########.', '.......##..', '.....##....', '...##......', '..#######..', '......##...', '....##.....', '..##.......', '.#########.', '.#########.'],
  glass: ['...........', '..#######..', '.#...#...#.', '.#...#...#.', '#.....#...#', '#..#####..#', '#....#.#..#', '#...#...#.#', '#..#.....##', '###########', '...........'],
  claws: ['.#...#...#.', '.##..##..##', '..##..##..#', '..##..##..#', '...##..##..', '...##..##..', '....##..##.', '....##..##.', '.....#...##', '.....#...#.', '...........'],
  smoke: ['...........', '....###....', '..#######..', '.#########.', '.#########.', '###########', '###########', '.#########.', '..##...##..', '...........', '..#..#..#..'],
  shell: ['...........', '...#####...', '..#..#..#..', '.#..###..#.', '.###...###.', '#..#...#..#', '#..#...#..#', '####...####', '#...###...#', '###########', '...........'],
};

const SIZE = 11, SCALE = 2, BOX = SIZE * SCALE + 4, GAP = 3, TOP = 2;

function drawArt(ctx, rows, x, y, color) {
  const path = new Path2D();
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') path.rect(x + i * SCALE, y + j * SCALE, SCALE, SCALE);
  });
  ctx.fillStyle = color;
  ctx.fill(path);
}

// `badges`: { icon, color, value? } na ordem em que aparecem.
export function drawPowerIcons(ctx, badges) {
  let x = Math.round((VIEW.width - badges.length * (BOX + GAP) + GAP) / 2);
  for (const { icon, color, value } of badges) {
    ctx.fillStyle = color;
    ctx.fillRect(x, TOP, BOX, BOX);
    ctx.fillStyle = '#141014';
    ctx.fillRect(x + 1, TOP + 1, BOX - 2, BOX - 2);
    drawArt(ctx, ART[icon], x + 2, TOP + 2, color);
    if (value !== undefined) {
      const text = String(value), tx = x + BOX - textWidth(text), ty = TOP + BOX - 8;
      ctx.fillStyle = '#141014';
      ctx.fillRect(tx - 1, ty - 1, textWidth(text) + 1, 9);
      ctxText(ctx, text, tx, ty, '#ffffff');
    }
    x += BOX + GAP;
  }
}
