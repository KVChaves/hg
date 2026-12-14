import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { COLOR, drawHeading, drawRule, panelBox } from './panelKit.js';
import { drawCount, drawMedal, drawPlaceBadge, drawSkull, drawStandingRow, nameColor, PLAYER_COLOR } from './standingsKit.js';
import { drawTitleLine, titleLines } from './titles.js';

// Tabela da partida (segure TAB): classificação da competição, títulos da season de cada piloto, abates de cada piloto na partida e, durante a corrida,
// a posição e a vida (atual/máxima) de cada um agora. Aparece em qualquer tela depois que a partida começou, menos nos menus que ainda montam a partida.

const WIDTH = 500, ROW = 16, TITLE_ROW = 10, HEAD_Y = 36, FIRST_ROW_Y = 52;
// Centro de cada coluna (o nome começa em `name` e o título em `title`).
const COLUMNS = { place: 18, name: 32, title: 112, gold: 206, silver: 234, bronze: 262, kills: 302, points: 352, live: 400, life: 457 };
const LOW_LIFE = 0.3;                                // abaixo desta fração a vida fica vermelha

// `lifeOf(carro)`: { hp, max } de um carro de `race.field`, na mesma escala do dano.
// Coliseu: a classificação do combate, do que mais abateu para o que menos.
const ARENA_WIDTH = 340, ARENA_COLUMNS = { place: 18, name: 32, kills: 150, deaths: 196, lives: 244, life: 298 };

export function createMatchTable({ arena, getMatch, race, localName, isBlocked, getMatchKills = () => 0, getTitles = () => [], lifeOf }) {
  const table = { visible: () => false };

  function drawArena(ctx) {
    const rows = arena.board();
    const height = FIRST_ROW_Y + rows.length * ROW + 24;
    const box = { x: Math.round((VIEW.width - ARENA_WIDTH) / 2), y: Math.round((VIEW.height - height) / 2), width: ARENA_WIDTH, height };
    ctx.fillStyle = 'rgba(24, 10, 5, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panelBox(ctx, box);
    drawHeading(ctx, 'COLISEU', box.x + ARENA_WIDTH / 2, box.y + 10);
    const headY = box.y + HEAD_Y, at = column => box.x + ARENA_COLUMNS[column];
    const centeredText = (text, column, y, color) => ctxText(ctx, text, at(column) - Math.floor(textWidth(text) / 2) + 1, y, color);
    ctxText(ctx, 'PILOTO', at('name'), headY, COLOR.muted);
    drawSkull(ctx, at('kills') - 3, headY, COLOR.text);
    for (const [title, column] of [['MORTES', 'deaths'], ['VIDAS', 'lives'], ['VIDA', 'life']]) centeredText(title, column, headY, COLOR.muted);
    drawRule(ctx, box.x + 8, headY + 11, ARENA_WIDTH - 16);
    rows.forEach((row, i) => {
      const top = box.y + FIRST_ROW_Y + i * ROW, y = top + 4, mine = row.name === localName();
      drawStandingRow(ctx, { x: box.x + 6, y: top, width: ARENA_WIDTH - 12, height: ROW - 1 }, i, mine);
      drawPlaceBadge(ctx, at('place'), top + 7, i);
      ctxText(ctx, row.name, at('name'), y, nameColor(i, mine));
      drawCount(ctx, row.kills, at('kills'), y, COLOR.selected);
      drawCount(ctx, row.deaths, at('deaths'), y, COLOR.text);
      centeredText(row.lives < 0 ? '-' : String(row.lives), 'lives', y, row.lives === 0 ? PLAYER_COLOR : COLOR.text);
      const { hp, max } = lifeOf(row.racer);
      centeredText(row.lives === 0 ? 'FORA' : `${Math.ceil(Math.max(0, hp))}/${Math.round(max)}`, 'life', y, hp < max * LOW_LIFE ? PLAYER_COLOR : COLOR.text);
    });
    const hint = 'SOLTE TAB PARA FECHAR';
    ctxText(ctx, hint, box.x + Math.round((ARENA_WIDTH - textWidth(hint)) / 2), box.y + height - 15, COLOR.muted);
  }

  table.draw = ctx => {
    const match = getMatch();
    if (!match || isBlocked()) return;
    if (arena.active) { drawArena(ctx); return; }
    const standings = match.standings();
    const liveRank = new Map((race.order ?? []).map((entry, i) => [entry.name, i + 1]));
    const showLive = race.started && !race.finished;
    const racers = new Map((race.field ?? []).map(racer => [racer.name, racer]));

    // Mais de um título não cabe na coluna: eles descem para baixo do nome, com a largura toda da tabela.
    const titles = standings.map(entry => {
      const ids = getTitles(entry.name) ?? [];
      return { inline: ids.length === 1, lines: titleLines(ids, WIDTH - COLUMNS.name - 8) };
    });
    const rowHeights = titles.map(({ inline, lines }) => ROW + (inline ? 0 : lines.length * TITLE_ROW));
    const height = FIRST_ROW_Y + rowHeights.reduce((sum, row) => sum + row, 0) + 24;
    const box = { x: Math.round((VIEW.width - WIDTH) / 2), y: Math.round((VIEW.height - height) / 2), width: WIDTH, height };
    ctx.fillStyle = 'rgba(24, 10, 5, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panelBox(ctx, box);

    drawHeading(ctx, `PARTIDA: CORRIDA ${match.currentRace} DE ${match.raceCount}`, box.x + WIDTH / 2, box.y + 10);

    const headY = box.y + HEAD_Y, at = column => box.x + COLUMNS[column];
    ctxText(ctx, 'PILOTO', at('name'), headY, COLOR.muted);
    [at('gold'), at('silver'), at('bronze')].forEach((x, place) => drawMedal(ctx, x, headY + 3, place));
    drawSkull(ctx, at('kills') - 3, headY, COLOR.text);
    ctxText(ctx, 'PTS', at('points') - Math.floor(textWidth('PTS') / 2) + 1, headY, COLOR.selected);
    if (showLive) for (const [title, column] of [['PISTA', 'live'], ['VIDA', 'life']]) ctxText(ctx, title, at(column) - Math.floor(textWidth(title) / 2) + 1, headY, COLOR.muted);
    drawRule(ctx, box.x + 8, headY + 11, WIDTH - 16);

    let rowTop = box.y + FIRST_ROW_Y;
    standings.forEach((entry, i) => {
      const top = rowTop, y = top + 4, mine = entry.name === localName();
      rowTop += rowHeights[i];
      drawStandingRow(ctx, { x: box.x + 6, y: top, width: WIDTH - 12, height: rowHeights[i] - 1 }, i, mine);
      drawPlaceBadge(ctx, at('place'), top + 7, i);
      ctxText(ctx, entry.name, at('name'), y, nameColor(i, mine));
      const { inline, lines } = titles[i];
      lines.forEach((line, k) => drawTitleLine(ctx, line, at(inline ? 'title' : 'name'), inline ? y : y + (k + 1) * TITLE_ROW));
      drawCount(ctx, entry.wins, at('gold'), y);
      drawCount(ctx, entry.silvers, at('silver'), y);
      drawCount(ctx, entry.bronzes, at('bronze'), y);
      drawCount(ctx, getMatchKills(entry.name), at('kills'), y, COLOR.text);
      drawCount(ctx, entry.points, at('points'), y, COLOR.selected);
      if (showLive && liveRank.has(entry.name)) {
        const label = `${liveRank.get(entry.name)}o`;
        ctxText(ctx, label, at('live') - Math.floor(textWidth(label) / 2) + 1, y, mine ? PLAYER_COLOR : COLOR.text);
      }
      if (showLive && racers.has(entry.name)) {
        const { hp, max } = lifeOf(racers.get(entry.name));
        const label = `${Math.ceil(Math.max(0, hp))}/${Math.round(max)}`;   // arredonda para cima: carro vivo nunca mostra 0
        ctxText(ctx, label, at('life') - Math.floor(textWidth(label) / 2) + 1, y, hp < max * LOW_LIFE ? PLAYER_COLOR : COLOR.text);
      }
    });

    const hint = 'SOLTE TAB PARA FECHAR';
    ctxText(ctx, hint, box.x + Math.round((WIDTH - textWidth(hint)) / 2), box.y + height - 15, COLOR.muted);
  };
  return table;
}
