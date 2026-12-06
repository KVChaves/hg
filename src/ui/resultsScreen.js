import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { COLOR, drawButton, drawHeading, drawRule, inside, panelBox, pointerOnStage } from './panelKit.js';
import { drawCount, drawMedal, drawMove, drawPlaceBadge, drawSkull, drawStandingRow, nameColor } from './standingsKit.js';

// Depois de cada corrida, em duas páginas. Primeiro a corrida: a ordem de chegada (com a diferença para o vencedor e os
// abates), o carro do vencedor e o rei dos abates. Depois a classificação da partida, sozinha (medalhas, abates na
// partida, pontos e quantas posições cada um ganhou ou perdeu nesta corrida).

const FINISH = { x: 16, y: 50, width: 300, height: 228 };
const WINNER = { x: 324, y: 50, width: 300, height: 228 };
const TABLE = { x: 127, y: 50, width: 386, height: 228 };
export const WINNER_PORTRAIT = { width: 276, height: 138 };
const RACE_PAGE_TIME = 8000;                         // ms na página da corrida quando quem avança é o admin (online)
const BUTTON = { x: 220, y: 322, width: 200, height: 28 };
const HEAD = 12, RULE = 24, FIRST_ROW = 30, ROW_HEIGHT = 24;
// Centro de cada coluna da classificação (o nome começa em `name`).
const COLUMNS = { place: 14, move: 26, name: 46, gold: 182, silver: 212, bronze: 242, kills: 288, points: 346 };

const formatTime = seconds => {
  const whole = Math.floor(seconds), hundredths = Math.floor((seconds - whole) * 100);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
};
// Diferença para o vencedor: segundos com centésimos e, passando de um minuto, minutos também.
const formatGap = seconds => `+${seconds >= 60 ? formatTime(seconds) : seconds.toFixed(2)}`;

const centered = (ctx, text, y, color, scale = 1, middle = VIEW.width / 2) => ctxText(ctx, text, Math.round(middle - textWidth(text, scale) / 2), y, color, scale);
const rowTop = (panel, i) => panel.y + FIRST_ROW + i * ROW_HEIGHT;

export function createResultsScreen({ stage, onNext, onFinished, localName, getUpcomingBiome = () => null, getRaceKills = () => new Map(), getMatchKills = () => 0, getCarSpec = () => null, carPortrait = () => null }) {
  const screen = { isOpen: false };
  let pointer = { x: -1, y: -1 }, match = null, finish = [], queued = null, waitsForHost = false;
  let page = 'race', openedAt = 0, winnerSpec = null;

  addEventListener('mousemove', e => { if (screen.isOpen) pointer = pointerOnStage(e, stage); });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if (!inside(BUTTON, x, y) || queued) return;
    if (page === 'race') { page = 'table'; return; }  // online também dá para ir logo à classificação
    if (waitsForHost) return;
    // Trocar de tela só no próximo quadro evita que este clique acione também a tela seguinte.
    queued = () => { screen.isOpen = false; (match.isOver ? onFinished : onNext)(); };
  });

  screen.update = () => {
    if (screen.isOpen && waitsForHost && page === 'race' && performance.now() - openedAt >= RACE_PAGE_TIME) page = 'table';
    if (!queued) return;
    queued();
    queued = null;
  };

  // `finishResults` traz { name, time, estimated } na ordem de chegada da corrida que acabou.
  // Online quem avança é o admin, então a tela não tem botão.
  screen.open = (currentMatch, finishResults, options = {}) => {
    match = currentMatch;
    finish = finishResults;
    waitsForHost = Boolean(options.waitsForHost);
    page = 'race';
    openedAt = performance.now();
    winnerSpec = finish[0] ? getCarSpec(finish[0].name) : null;
    screen.isOpen = true;
  };
  screen.close = () => { screen.isOpen = false; };

  const isMine = name => name === localName();

  function drawPanelHeader(ctx, panel, title) {
    panelBox(ctx, panel);
    ctxText(ctx, title, panel.x + 10, panel.y + HEAD, COLOR.selected);
    drawRule(ctx, panel.x + 8, panel.y + RULE, panel.width - 16);
  }

  // Chegada: posição, piloto, abates nesta corrida e tempo (o vencedor com o tempo, os outros com a diferença para ele).
  function drawFinish(ctx) {
    drawPanelHeader(ctx, FINISH, 'CHEGADA');
    const right = FINISH.x + FINISH.width - 10, killsX = FINISH.x + 178;
    drawSkull(ctx, killsX, FINISH.y + HEAD, COLOR.muted);
    ctxText(ctx, 'TEMPO', right - textWidth('TEMPO'), FINISH.y + HEAD, COLOR.muted);
    const kills = getRaceKills(), winnerTime = finish[0]?.time ?? 0;
    finish.forEach(({ name, time, estimated }, i) => {
      const top = rowTop(FINISH, i), y = top + 8, mine = isMine(name);
      drawStandingRow(ctx, { x: FINISH.x + 4, y: top, width: FINISH.width - 8, height: ROW_HEIGHT - 2 }, i, mine);
      drawPlaceBadge(ctx, FINISH.x + 14, top + 11, i);
      ctxText(ctx, name, FINISH.x + 28, y, nameColor(i, mine));
      if (kills.get(name)) drawCount(ctx, kills.get(name), killsX + 3, y, COLOR.text);
      const label = `${i === 0 ? formatTime(time) : formatGap(time - winnerTime)}${estimated ? '*' : ''}`;
      ctxText(ctx, label, right - textWidth(label), y, i === 0 ? COLOR.gold : estimated ? COLOR.muted : COLOR.text);
    });
    if (finish.some(result => result.estimated)) ctxText(ctx, '* AINDA CORRENDO, ESTIMADO', FINISH.x, FINISH.y + FINISH.height + 6, COLOR.muted);
  }

  // Classificação da partida: posição, quanto subiu ou caiu, piloto, medalhas, abates na partida e pontos.
  function drawTable(ctx) {
    drawPanelHeader(ctx, TABLE, 'CLASSIFICACAO');
    const at = column => TABLE.x + COLUMNS[column], headY = TABLE.y + HEAD;
    [at('gold'), at('silver'), at('bronze')].forEach((x, place) => drawMedal(ctx, x, headY + 3, place));
    drawSkull(ctx, at('kills') - 15, headY, COLOR.text);
    ctxText(ctx, 'ABATES', at('kills') - 6, headY, COLOR.text);
    ctxText(ctx, 'PTS', at('points') - Math.floor(textWidth('PTS') / 2) + 1, headY, COLOR.selected);
    const before = match.standingsBefore?.(), placeBefore = before && new Map(before.map((entry, i) => [entry.name, i]));
    match.standings().forEach((entry, i) => {
      const top = rowTop(TABLE, i), y = top + 8, mine = isMine(entry.name);
      drawStandingRow(ctx, { x: TABLE.x + 4, y: top, width: TABLE.width - 8, height: ROW_HEIGHT - 2 }, i, mine);
      drawPlaceBadge(ctx, at('place'), top + 11, i);
      if (placeBefore?.has(entry.name)) drawMove(ctx, at('move'), top + 11, placeBefore.get(entry.name) - i);
      ctxText(ctx, entry.name, at('name'), y, nameColor(i, mine));
      drawCount(ctx, entry.wins, at('gold'), y);
      drawCount(ctx, entry.silvers, at('silver'), y);
      drawCount(ctx, entry.bronzes, at('bronze'), y);
      drawCount(ctx, getMatchKills(entry.name), at('kills'), y);
      // Pontos grandes; zero fica pequeno e apagado, para não pesar.
      if (entry.points) drawCount(ctx, entry.points, at('points'), top + 4, COLOR.selected, 2);
      else drawCount(ctx, 0, at('points'), y);
    });
  }

  // Quem mais abateu na corrida (empate lista todos); nulo se ninguém abateu.
  function killKing() {
    const entries = [...getRaceKills()].filter(([, kills]) => kills > 0);
    if (!entries.length) return null;
    const most = Math.max(...entries.map(([, kills]) => kills));
    return { names: entries.filter(([, kills]) => kills === most).map(([name]) => name), kills: most };
  }

  // Carro do vencedor em destaque, com o nome dele e, embaixo, o rei dos abates da corrida.
  function drawWinner(ctx) {
    drawPanelHeader(ctx, WINNER, 'VENCEDOR');
    const middle = WINNER.x + WINNER.width / 2, winner = finish[0]?.name;
    if (!winner) return;
    const portrait = winnerSpec && carPortrait(winnerSpec);
    if (portrait) ctx.drawImage(portrait, Math.round(middle - WINNER_PORTRAIT.width / 2), WINNER.y + 28);
    centered(ctx, winner, WINNER.y + 168, COLOR.gold, 2, middle);
    drawRule(ctx, WINNER.x + 8, WINNER.y + 188, WINNER.width - 16);
    drawKillKing(ctx, killKing(), middle);
  }

  // Rei dos abates entre duas caveiras; empate lista todos (ou o primeiro e quantos mais, se não couber).
  function drawKillKing(ctx, king, middle) {
    const title = 'REI DOS ABATES', top = WINNER.y + 195, half = Math.round(textWidth(title) / 2);
    drawSkull(ctx, middle - half - 12, top, COLOR.gold);
    centered(ctx, title, top, COLOR.muted, 1, middle);
    drawSkull(ctx, middle + half + 4, top, COLOR.gold);
    if (!king) { centered(ctx, 'NINGUEM ABATEU', top + 14, COLOR.muted, 1, middle); return; }
    let names = king.names.join(' E ');
    if (textWidth(names) > WINNER.width - 16) names = `${king.names[0]} E MAIS ${king.names.length - 1}`;
    centered(ctx, names, top + 13, COLOR.gold, 1, middle);
    centered(ctx, `${king.kills} ${king.kills === 1 ? 'ABATE' : 'ABATES'}`, top + 24, COLOR.text, 1, middle);
  }

  function drawStandingsFooter(ctx) {
    if (match.isOver) {
      const champion = match.standings()[0].name;
      centered(ctx, champion === localName() ? 'VOCE VENCEU A PARTIDA!' : `CAMPEAO: ${champion}`, 300, '#f0d060', 2);
    }
    const upcoming = !match.isOver && getUpcomingBiome();
    if (upcoming) centered(ctx, `PROXIMO MAPA: ${upcoming}`, 300, '#f0d060', 2);
    if (waitsForHost) centered(ctx, match.isOver ? 'O PODIO ABRE EM INSTANTES' : 'A GARAGEM ABRE EM INSTANTES', BUTTON.y + 10, COLOR.muted);
    else drawButton(ctx, BUTTON, match.isOver ? 'VER PODIO >' : 'PROXIMA CORRIDA >', inside(BUTTON, pointer.x, pointer.y), 'primary');
  }

  screen.draw = ctx => {
    ctx.fillStyle = COLOR.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawHeading(ctx, `CORRIDA ${match.racesDone} DE ${match.raceCount}`, VIEW.width / 2, 24);
    if (page === 'race') {
      drawFinish(ctx);
      drawWinner(ctx);
      drawButton(ctx, BUTTON, 'CLASSIFICACAO >', inside(BUTTON, pointer.x, pointer.y), 'primary');
    } else {
      drawTable(ctx);
      drawStandingsFooter(ctx);
    }
  };
  return screen;
}
