import { VIEW } from '../config.js';
import { drawMapIcon } from './uiArt.js';
import { ctxText, textWidth } from '../art/font.js';
import { BIOMES } from '../world/biomes/index.js';
import { clamp, inside, markClickable, outline, pointerOnStage } from './panelKit.js';
import { disc, drawCar, drawEngine, drawMark, drawMedal, drawPaper, drawPlate, drawRoad, drawWires, INK } from './routeMapArt.js';

// Votação do próximo mapa: um mapa de percurso em papel, como o do jogo original. As corridas já feitas ficam
// para trás, a de agora mostra as opções para votar (estradas azuis) e as próximas são medalhões fechados.
// A partir da segunda corrida o líder da corrida anterior pode excluir um dos mapas (botão X no canto) e o líder
// de abates tem o voto dobrado (conta 2).

const RADIUS = 16, VISIBLE_COLUMNS = 6, COLUMN_GAP = 78, MIDDLE = 164, CHOICE_GAP = 58;
const START = { x: 218, y: 5, width: 148, height: 40 }, SCREEN = { x: 408, y: 5, width: 150, height: 40 };
const FOOT = { x: 244, y: 286, width: 152, height: 36 };
const GOLD = '#f0d060', PLAYER_COLOR = '#d02018', VETO_COLOR = '#e83030', VETO_BUTTON = 11;
const ROUTE = '#1c2166', ROAD = '#8f8d82';
// Ramos das corridas que ainda não chegaram: alturas e aros se revezam (enfeite: o mapa só sai na votação).
const FUTURE = [[[-27, 'target'], [27, 'wood']], [[-56, 'wood'], [0, 'silver'], [56, 'target']], [[-27, 'target'], [27, 'target']]];

const biomeById = id => BIOMES.find(biome => biome.id === id);
const centered = (ctx, text, y, color, scale = 1) => ctxText(ctx, text, Math.round(VIEW.width / 2 - textWidth(text, scale) / 2), y, color, scale);
const rgb = ([r, g, b], shade = 1) => `rgb(${Math.round(r * shade)},${Math.round(g * shade)},${Math.round(b * shade)})`;

export function createVoteScreen({ stage, onVote, onVeto = () => {} }) {
  const screen = { isOpen: false };
  let pointer = { x: -1, y: -1 }, state = null, boxes = [], vetoBoxes = [];
  const canVeto = () => state && !state.winner && !state.excluded && state.veto === state.myId;

  addEventListener('mousemove', e => { if (screen.isOpen) pointer = pointerOnStage(e, stage); });
  stage.addEventListener('click', e => {
    if (!screen.isOpen || !state || state.winner) return;
    const { x, y } = pointerOnStage(e, stage);
    const veto = canVeto() && vetoBoxes.find(({ box }) => inside(box, x, y));
    if (veto) { onVeto(veto.id); return; }
    const hit = boxes.find(({ box }) => inside(box, x, y));
    if (hit) onVote(hit.id);
  });
  addEventListener('keydown', e => {
    if (!screen.isOpen || !state || state.winner || e.repeat) return;
    const choice = state.candidates[Number(e.key) - 1];
    if (choice && choice.id !== state.excluded) onVote(choice.id);
  });

  // `candidates`: biomas em votação; `played`: ids já corridos, em ordem; `number`/`total`: corrida de agora e quantas há.
  // `veto`/`double`: ids de quem pode excluir um mapa e de quem tem voto dobrado (com os nomes); `excluded`: mapa já excluído.
  screen.open = ({ candidates, played, number, total, seconds, myId, veto = null, double = null, excluded = null, vetoName = '', doubleName = '' }) => {
    state = { candidates, played, number, total, seconds, timeLeft: seconds, votes: new Map(), names: new Map(), winner: null, myId, veto, double, excluded, vetoName, doubleName };
    screen.isOpen = true;
  };
  screen.close = () => { screen.isOpen = false; state = null; };
  screen.setTime = seconds => { if (state) state.timeLeft = seconds; };
  // `votes`: id do jogador -> id do bioma; `names`: id do jogador -> nome.
  screen.setVotes = (votes, names) => { if (state) { state.votes = votes; state.names = names; } };
  screen.showResult = id => { if (state) state.winner = id; };
  screen.setExcluded = id => { if (state) state.excluded = id; };

  const medalBox = ({ x, y }) => ({ x: x - RADIUS - 2, y: y - RADIUS - 2, width: RADIUS * 2 + 5, height: RADIUS * 2 + 5 });
  const iconOf = (ctx, { x, y }, id) => drawMapIcon(ctx, id, x - 12, y - 12, 2);

  // Etiqueta escura com o texto centrado em `x`.
  function tag(ctx, text, x, y, color) {
    const width = textWidth(text) + 5, left = clamp(Math.round(x - width / 2), 2, VIEW.width - width - 2);
    ctx.fillStyle = 'rgba(23,21,26,.88)';
    ctx.fillRect(left, y, width, 11);
    ctxText(ctx, text, left + 3, y + 2, color);
  }

  function badge(ctx, x, y, text, color, back = INK) {
    disc(ctx, x, y, 7, INK);
    disc(ctx, x, y, 6, back);
    ctxText(ctx, text, x - Math.floor((textWidth(text) - 1) / 2), y - 3, color);
  }

  function drawChoice(ctx, node, time) {
    const { biome } = node, id = biome.id, box = medalBox(node);
    const excluded = state.excluded === id, winner = state.winner === id, open = !state.winner && !excluded;
    const hovered = open && inside(box, pointer.x, pointer.y), mine = !state.winner && state.votes.get(state.myId) === id;
    const point = hovered ? { x: node.x, y: node.y - 2 } : node;
    drawMedal(ctx, point, 'wood', { face: rgb(biome.ground.base), halo: mine || winner ? GOLD : hovered ? '#fff6da' : null, flames: winner, time });
    iconOf(ctx, point, id);
    if (excluded || (state.winner && !winner)) disc(ctx, point.x, point.y, RADIUS - 3, 'rgba(40,30,22,.62)');
    if (excluded) {                                   // riscado em X
      ctx.fillStyle = VETO_COLOR;
      for (let i = -13; i <= 13; i++) { ctx.fillRect(node.x + i - 1, node.y + i - 1, 3, 3); ctx.fillRect(node.x + i - 1, node.y - i - 1, 3, 3); }
    }
    tag(ctx, excluded ? 'EXCLUIDO' : biome.name, node.x, node.y + RADIUS + 4, excluded ? VETO_COLOR : winner || mine ? GOLD : '#f4efd8');
    if (open) { markClickable(box); boxes.push({ id, box }); }
    if (!excluded) {
      // O voto dobrado conta 2; o selo fica vermelho quando um dos votos é o seu.
      const voters = [...state.votes].filter(([, choice]) => choice === id).map(([player]) => player);
      const count = voters.reduce((sum, player) => sum + (player === state.double ? 2 : 1), 0);
      if (count) badge(ctx, node.x + 14, node.y + 11, String(count), '#ffffff', voters.includes(state.myId) ? PLAYER_COLOR : INK);
      badge(ctx, node.x - 15, node.y - 12, String(state.candidates.indexOf(biome) + 1), '#d8d4c8');
    }
    if (canVeto()) drawVetoButton(ctx, box, id);
  }

  // Botão X no canto do mapa, para quem pode excluir.
  function drawVetoButton(ctx, box, id) {
    const button = { x: box.x + box.width - 6, y: box.y - 2, width: VETO_BUTTON, height: VETO_BUTTON };
    const hovered = inside(button, pointer.x, pointer.y);
    ctx.fillStyle = hovered ? VETO_COLOR : '#000000';
    ctx.fillRect(button.x, button.y, button.width, button.height);
    outline(ctx, button, VETO_COLOR);
    ctx.fillStyle = hovered ? '#ffffff' : VETO_COLOR;
    for (let i = 2; i < VETO_BUTTON - 2; i++) { ctx.fillRect(button.x + i, button.y + i, 1, 1); ctx.fillRect(button.x + VETO_BUTTON - 1 - i, button.y + i, 1, 1); }
    markClickable(button);
    vetoBoxes.push({ id, box: button });
  }

  // Quem tem privilégio nesta votação (a partir da segunda corrida).
  function drawPrivileges(ctx) {
    const lines = [];
    if (state.veto) lines.push([state.excluded ? `${state.vetoName} EXCLUIU ${biomeById(state.excluded).name}` : `${state.vetoName} (LIDER DA ULTIMA CORRIDA) PODE EXCLUIR UM MAPA`, '#ff7a68']);
    if (state.double) lines.push([`${state.doubleName} (LIDER DE ABATES) TEM VOTO DOBRADO`, GOLD]);
    lines.forEach(([text, color], i) => tag(ctx, text.toUpperCase(), VIEW.width / 2, 262 + i * 12, color));
  }

  // Colunas visíveis: a primeira é onde o carro está (partida ou última corrida) e a seguinte é a votação.
  function buildColumns() {
    const length = state.total + 1, shown = Math.min(VISIBLE_COLUMNS, length);   // posição 0 = partida
    const first = clamp(state.number - 1, 0, length - shown);
    const left = Math.round(VIEW.width / 2 - (shown - 1) * COLUMN_GAP / 2) - 12;
    return Array.from({ length: shown }, (_, i) => {
      const step = first + i, x = left + i * COLUMN_GAP;
      if (step === 0) return [{ x, y: MIDDLE, kind: 'start' }];
      if (step < state.number) return [{ x, y: MIDDLE, kind: 'past', biome: biomeById(state.played[step - 1]) }];
      if (step === state.number) return state.candidates.map((biome, k) => ({ x, y: Math.round(MIDDLE + (k - (state.candidates.length - 1) / 2) * CHOICE_GAP), kind: 'choice', biome }));
      if (step === state.total) return [{ x, y: MIDDLE, kind: 'future', ring: 'gold' }];
      return FUTURE[(step - state.number - 1) % FUTURE.length].map(([dy, ring]) => ({ x, y: MIDDLE + dy, kind: 'future', ring }));
    });
  }

  function drawGraph(ctx, time) {
    const columns = buildColumns();
    for (let i = 0; i + 1 < columns.length; i++) {
      const from = columns[i], to = columns[i + 1];
      from.forEach((a, j) => to.forEach((b, k) => {
        // Entre dois ramos, só liga os vizinhos: as estradas não se cruzam.
        if (from.length > 1 && to.length > 1 && Math.abs(a.y - b.y) > CHOICE_GAP / 2 + 4) return;
        const travelled = a.kind === 'start' || a.kind === 'past';
        const open = travelled && b.kind === 'choice' && state.excluded !== b.biome.id && (!state.winner || state.winner === b.biome.id);
        const route = open || (travelled && b.kind === 'past');
        drawRoad(ctx, a, b, route ? ROUTE : ROAD, { bend: (j + k + i) % 2 ? 3 : -3 });
      }));
    }
    const last = columns.at(-1)[0];
    if (last.ring === 'gold' || last.kind === 'choice') {          // o caminho segue para fora do mapa
      drawRoad(ctx, { x: last.x + RADIUS + 6, y: MIDDLE }, { x: last.x + 76, y: MIDDLE }, ROAD, { dash: 5 });
      for (let i = 0; i < 14; i += 2) {
        const angle = i / 14 * Math.PI * 2;
        disc(ctx, Math.round(last.x + 90 + Math.cos(angle) * 12), Math.round(MIDDLE + Math.sin(angle) * 12), 1, ROAD);
      }
    }
    for (const column of columns) for (const node of column) {
      if (node.kind === 'choice') drawChoice(ctx, node, time);
      else if (node.kind === 'start') drawEngine(ctx, node);
      else if (node.kind === 'past') {
        drawMedal(ctx, node, 'done');
        iconOf(ctx, node, node.biome.id);
        disc(ctx, node.x, node.y, RADIUS - 3, 'rgba(30,26,30,.55)');
      } else {
        drawMedal(ctx, node, node.ring);
        drawMark(ctx, node, node.ring);
      }
    }
    const here = columns.flat().findLast(node => node.kind === 'start' || node.kind === 'past');
    drawCar(ctx, here.x, here.y - RADIUS - 3 - (Math.sin(time * 5) > 0 ? 1 : 0));
  }

  // Botão vermelho com o tempo (a barra embaixo dele esvazia) e visor com o mapa apontado, votado ou escolhido.
  function drawPlates(ctx) {
    const red = drawPlate(ctx, START, { face: '#b01c28', light: '#e04a4c', shade: '#6e0e18' });
    const label = state.winner ? 'LARGADA >' : `VOTE ${Math.ceil(Math.max(0, state.timeLeft))}S >`;
    ctxText(ctx, label, red.x + Math.floor((red.width - textWidth(label, 2)) / 2) + 1, red.y + 8, '#3c060c', 2);
    const fraction = state.winner ? 0 : clamp(state.timeLeft / state.seconds, 0, 1);
    ctx.fillStyle = fraction > 0.3 ? '#ffd0a0' : '#ffffff';
    ctx.fillRect(red.x + 6, red.y + red.height - 6, Math.round((red.width - 12) * fraction), 2);

    drawWires(ctx, START.x + START.width, START.y + 12, SCREEN.x - START.x - START.width);
    const screenFace = drawPlate(ctx, SCREEN, { face: '#08080a', light: '#222228', shade: '#08080a' });
    const pointed = boxes.find(({ box }) => inside(box, pointer.x, pointer.y))?.id;
    const id = state.winner ?? pointed ?? state.votes.get(state.myId);
    const text = id ? biomeById(id).name : 'SELECIONE O MAPA';
    const scale = textWidth(text, 2) <= screenFace.width - 6 ? 2 : 1;
    ctxText(ctx, text, screenFace.x + Math.floor((screenFace.width - textWidth(text, scale)) / 2) + 1, screenFace.y + (scale === 2 ? 9 : 12), state.winner ? GOLD : '#ffffff', scale);

    const grey = drawPlate(ctx, FOOT, { face: '#b4b3b6', light: '#e6e5e8', shade: '#807f84' });
    const race = `CORRIDA ${state.number}/${state.total}`;
    ctxText(ctx, race, grey.x + Math.floor((grey.width - textWidth(race, 2)) / 2) + 1, grey.y + 6, '#35343a', 2);
  }

  screen.draw = ctx => {
    if (!state) return;
    boxes = [];
    vetoBoxes = [];
    const time = performance.now() / 1000;
    drawPaper(ctx);
    drawGraph(ctx, time);
    drawPrivileges(ctx);
    drawPlates(ctx);
    const hint = state.winner ? 'MAPA ESCOLHIDO' : canVeto() ? 'CLIQUE NO X PARA EXCLUIR UM MAPA E NO MAPA PARA VOTAR' : 'CLIQUE NUM MAPA (OU TECLAS 1 A 3) - EMPATE: SORTEIO';
    centered(ctx, hint, 344, '#b8b4ac');
  };
  return screen;
}
