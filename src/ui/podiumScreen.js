import { ctxText, textWidth } from '../art/font.js';
import { COLOR, drawButton, inside, MEDALS, pointerOnStage, slantRect } from './panelKit.js';
import { createReadyPanel } from './garage/readyPanel.js';
import { drawTitleLine, titleLines } from './titles.js';

// Fim da partida: os três primeiros no pódio, cada um com o seu carro em cima do degrau, e os demais em cartões
// embaixo. Fica aberta até todos darem pronto.

export const PODIUM_PORTRAITS = [{ width: 190, height: 110 }, { width: 156, height: 90 }, { width: 76, height: 44 }];   // campeão, 2º e 3º, demais

const BASE_Y = 298, STEP_WIDTH = 136, STEP_GAP = 4;
const STEPS = [                                      // por colocação: deslocamento do centro, altura e quando começa a subir
  { offset: 0, height: 92, delay: 0.5 },
  { offset: -(STEP_WIDTH + STEP_GAP), height: 74, delay: 0.25 },
  { offset: STEP_WIDTH + STEP_GAP, height: 60, delay: 0 },
];
const TITLE_LINE = 9, TITLE_WIDTH = STEP_WIDTH - 8;
const RISE_TIME = 0.55, CAR_DROP = 26;
const CENTER_ALONE = 320, CENTER_ONLINE = 216;       // online o pódio abre espaço para a lista de prontos
const REST = { x: 8, y: 308, width: 82, gap: 3, height: 46 };   // cabem os cinco do 4º ao 8º ao lado do botão
const READY_PANEL = { x: 436, top: 70 };
const BUTTON = { x: 436, y: 316, width: 196, height: 32 };
const CONFETTI_COUNT = 90, CONFETTI_COLORS = ['#e8ff3a', '#ff3b4e', '#2ee6d6', '#f4f4f8', '#ffd84a'];

const centeredAt = (ctx, text, x, y, color, scale = 1) => ctxText(ctx, text, Math.round(x - textWidth(text, scale) / 2), y, color, scale);
const fill = (ctx, color, x, y, width, height) => { ctx.fillStyle = color; ctx.fillRect(x, y, width, height); };
const easeOut = t => 1 - (1 - t) ** 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Última linha do retrato que tem carro: é ela que encosta no degrau.
function wheelLine(canvas) {
  const { width, height } = canvas, data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) if (data[y * width * 4 + x * 4 + 3] > 0) return y + 1;
  return height;
}

// `portraits` são três desenhadores de retrato, um para cada tamanho de PODIUM_PORTRAITS.
export function createPodiumScreen({ stage, localName, getRoster, getTimeLeft = () => null, onReady, onUnready = () => {}, onKick, getCarSpec = () => null, portraits = [], getMatchKills = () => 0, getTitles = () => [], getArenaStats = () => null }) {
  const screen = { isOpen: false };
  const readyPanel = createReadyPanel({ getRoster, onKick });
  let match = null, confirmed = false, pointer = { x: -1, y: -1 }, openedAt = 0, cars = [];

  addEventListener('mousemove', e => { if (screen.isOpen) pointer = pointerOnStage(e, stage); });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if (readyPanel.click(x, y) || !inside(BUTTON, x, y)) return;
    if (confirmed) {                                 // online dá para desmarcar; o segundo clique de um clique duplo não conta
      if (!getRoster() || e.detail > 1) return;
      confirmed = false;
      onUnready();
      return;
    }
    confirmed = true;
    onReady();
  });

  // Os carros são desenhados uma vez, na abertura, para a subida do pódio não engasgar.
  function paintCar(entry, place) {
    const spec = getCarSpec(entry.name), paint = portraits[place === 0 ? 0 : place < 3 ? 1 : 2];
    const image = spec && paint ? paint(spec) : null;
    return image && { image, wheels: wheelLine(image) };
  }

  screen.open = finishedMatch => {
    match = finishedMatch;
    confirmed = false;
    cars = match.standings().map(paintCar);
    openedAt = performance.now();
    screen.isOpen = true;
  };
  screen.close = () => { screen.isOpen = false; };
  screen.readyPanel = readyPanel;

  function drawConfetti(ctx, time) {
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const speed = 30 + (i * 37) % 50, x = (i * 97) % 640 + Math.sin(time * 1.5 + i) * 8, y = (time * speed + i * 53) % 370 - 8;
      fill(ctx, CONFETTI_COLORS[i % CONFETTI_COLORS.length], Math.round(x), Math.round(y), 2 + (i % 2), 2);
    }
  }

  // Fundo: duas faixas inclinadas, o facho de luz no campeão e o chão quadriculado.
  function drawArena(ctx, center) {
    fill(ctx, COLOR.backdrop, 0, 0, 640, 360);
    for (let y = 0; y < BASE_Y; y++) {
      const lean = Math.floor((BASE_Y - y) * 0.45);
      fill(ctx, '#14141c', center - 230 + lean, y, 90, 1);
      fill(ctx, '#14141c', center + 70 + lean, y, 40, 1);
      const half = 20 + Math.floor(y * 0.28);
      fill(ctx, 'rgba(232, 255, 58, 0.05)', center - half, y, half * 2, 1);
    }
    for (let x = 0; x < 640; x += 8) for (let row = 0; row < 2; row++) fill(ctx, (x / 8 + row) % 2 ? '#34343f' : '#17171f', x, BASE_Y + row * 4, 8, 4);
  }

  function drawTrophy(ctx, x, y) {
    ctx.fillStyle = MEDALS[0];
    for (const [dx, dy, w, h] of [[-9, 0, 18, 12], [-6, 12, 12, 4], [-2, 16, 4, 6], [-7, 22, 14, 3], [-13, 2, 4, 2], [-13, 2, 2, 7], [-13, 8, 5, 2], [9, 2, 4, 2], [11, 2, 2, 7], [8, 8, 5, 2]]) ctx.fillRect(x + dx, y + dy, w, h);
    fill(ctx, '#fff4c0', x - 6, y + 2, 3, 7);
  }

  // Quantos ouros, pratas e bronzes: um quadradinho da medalha e o número.
  function drawMedals(ctx, entry, x, y) {
    [entry.wins, entry.silvers, entry.bronzes].forEach((count, i) => {
      const left = x - 36 + i * 28;
      fill(ctx, MEDALS[i], left, y, 7, 7);
      ctxText(ctx, String(count), left + 10, y, COLOR.text);
    });
  }

  function drawStep(ctx, entry, place, center, time, extra) {
    const step = STEPS[place], x = center + step.offset, medal = MEDALS[place], left = x - STEP_WIDTH / 2;
    const rise = calm ? 1 : easeOut(Math.max(0, Math.min(1, (time - step.delay) / RISE_TIME)));
    const height = Math.max(6, Math.round((step.height + extra) * rise)), top = BASE_Y - height, isLocal = entry.name === localName();

    fill(ctx, '#22222d', left, top, STEP_WIDTH, height);
    fill(ctx, '#2c2c3a', left, top, 6, height);
    fill(ctx, '#17171f', left + STEP_WIDTH - 6, top, 6, height);
    fill(ctx, medal, left, top, STEP_WIDTH, 4);
    if (isLocal) fill(ctx, COLOR.selected, left, top + 4, STEP_WIDTH, 1);

    if (rise >= 1) {
      const big = textWidth(entry.name, 2) <= STEP_WIDTH - 14, textTop = top + 11;
      centeredAt(ctx, entry.name, x, textTop + (big ? 0 : 4), isLocal ? COLOR.selected : COLOR.text, big ? 2 : 1);
      const kills = getMatchKills(entry.name), lines = titleLines(getTitles(entry.name), TITLE_WIDTH);
      const shift = lines.length ? 6 + (lines.length - 1) * TITLE_LINE : 0;
      lines.forEach((line, k) => drawTitleLine(ctx, line, Math.round(x - line.width / 2), textTop + 17 + k * TITLE_LINE));
      const arena = getArenaStats(entry.name), killText = `${kills} ${kills === 1 ? 'ABATE' : 'ABATES'}`;
      centeredAt(ctx, arena ? `${killText}  ${arena.deaths} ${arena.deaths === 1 ? 'MORTE' : 'MORTES'}` : `${entry.points} PTS  ${killText}`, x, textTop + 20 + shift, COLOR.muted);
      if (!arena) drawMedals(ctx, entry, x, textTop + 33 + shift);   // Coliseu é um combate só: não há medalhas a somar
    }

    const car = cars[place], arrived = calm ? 1 : easeOut(Math.max(0, Math.min(1, (time - step.delay - RISE_TIME) / 0.35)));
    const carBottom = top + 2 - Math.round((1 - arrived) * CAR_DROP);
    if (car && arrived > 0) {
      ctx.globalAlpha = arrived;
      ctx.drawImage(car.image, Math.round(x - car.image.width / 2), carBottom - car.wheels);
      ctx.globalAlpha = 1;
    }

    // Colocação num selo da cor da medalha, na quina do degrau.
    slantRect(ctx, { x: left + 4, y: top - 8, width: 28, height: 18 }, medal, 6);
    ctxText(ctx, String(place + 1), left + 12, top - 6, COLOR.ink, 2);
    if (place === 0 && arrived >= 1) drawTrophy(ctx, x, 72 + Math.round(calm ? 0 : Math.sin(time * 2.5) * 2));
  }

  function drawRest(ctx, entry, i) {
    const x = REST.x + i * (REST.width + REST.gap), { y, width, height } = REST, isLocal = entry.name === localName();
    fill(ctx, '#3a3a4e', x, y, width, height);
    fill(ctx, '#17171f', x, y + height - 13, width, 13);
    fill(ctx, isLocal ? COLOR.selected : COLOR.edge, x, y, width, 2);
    const car = cars[i + 3];
    if (car) ctx.drawImage(car.image, Math.round(x + (width - car.image.width) / 2), y + 33 - car.wheels);
    ctxText(ctx, `${i + 4}`, x + 4, y + 6, COLOR.muted);
    const name = entry.name.slice(0, Math.floor((width - 6) / 6));
    centeredAt(ctx, name, x + width / 2, y + height - 10, isLocal ? COLOR.selected : COLOR.text);
  }

  screen.draw = ctx => {
    const roster = getRoster(), center = roster ? CENTER_ONLINE : CENTER_ALONE;
    const time = (performance.now() - openedAt) / 1000;
    drawArena(ctx, center);
    drawConfetti(ctx, time);

    const standings = match.standings(), champion = standings[0];
    const title = 'PODIO', band = textWidth(title, 3) + 30;
    slantRect(ctx, { x: Math.round(center - band / 2), y: 8, width: band, height: 27 }, COLOR.selected, 9);
    centeredAt(ctx, title, center, 11, COLOR.ink, 3);
    centeredAt(ctx, champion.name === localName() ? 'VOCE VENCEU A PARTIDA!' : `CAMPEAO: ${champion.name}`, center, 44, COLOR.text, 2);

    const titleRows = standings.slice(0, 3).map(entry => titleLines(getTitles(entry.name), TITLE_WIDTH).length);
    const extra = Math.max(0, ...titleRows.map(rows => rows - 1)) * TITLE_LINE;
    standings.slice(0, 3).forEach((entry, place) => drawStep(ctx, entry, place, center, time, extra));
    standings.slice(3, 8).forEach((entry, i) => drawRest(ctx, entry, i));

    readyPanel.draw(ctx, pointer, READY_PANEL.top, READY_PANEL.x);
    const left = roster ? getTimeLeft() : null;
    const label = confirmed ? (roster ? 'DESMARCAR' : 'AGUARDANDO...') : roster ? 'PRONTO' : 'VOLTAR AO MENU';
    if (left !== null) centeredAt(ctx, `A SALA FECHA EM ${left}S`, BUTTON.x + BUTTON.width / 2, BUTTON.y - 10, COLOR.muted);
    drawButton(ctx, BUTTON, label, inside(BUTTON, pointer.x, pointer.y), { style: confirmed ? 'normal' : 'primary', scale: 2 });
  };
  return screen;
}
