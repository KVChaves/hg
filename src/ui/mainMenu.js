import { MAX_RACERS, VIEW } from '../config.js';
import { pointsFor } from '../game/championship.js';
import { ctxText, textWidth } from '../art/font.js';
import { PATCH_NOTES } from './patchNotes.js';
import { biomeLabel } from '../world/biomes/index.js';
import { TITLES } from './titles.js';
import { isEvent, seasonName } from '../game/seasonNames.js';
import { createRecordsView } from './recordsView.js';
import { ACTIONS, codeLabel, defaultBindings, saveSettings, SETTINGS_RANGE } from '../game/settings.js';
import { QUALITY, QUALITY_LEVELS } from '../game/quality.js';
import { WEAPON_TYPES } from '../game/weaponTypes.js';
import { chamferRect, COLOR, drawButton, drawHeading, drawRowStripe, drawRule, drawSlider, inside, markClickable, MEDALS, outline, panelBox, pointerOnStage } from './panelKit.js';

// Menu inicial: Singleplayer, Multiplayer, Garagem, Ranking, Configurações e Sair.

// A tela inicial fica no meio da capa, entre os pilotos desenhados dos dois lados: o título (imagem em index.html) no
// alto, o carro girando e os botões embaixo. Jogar em destaque, depois garagem e ranking e, na linha menor, o resto.
const MENU = { x: 231, width: 178, half: 88 };
const left = (y, height) => ({ x: MENU.x, y, width: MENU.half, height });
const right = (y, height) => ({ x: MENU.x + MENU.width - MENU.half, y, width: MENU.half, height });
const wide = y => ({ x: MENU.x, y, width: MENU.width, height: 20 });
const PANEL = { x: 130, y: 44, width: 380, height: 272 };
const BACK = { x: 245, y: 278, width: 150, height: 28 };
const SETTINGS_BACK = { x: 170, y: 278, width: 145, height: 28 };
const CONTROLS_BUTTON = { x: 325, y: 278, width: 145, height: 28 };
// Tela de controles: duas colunas de ações, cada uma com dois botões de tecla.
const CONTROLS_ROWS = 9, CONTROLS_COLUMN = { x: [46, 328], firstY: 64, gap: 23, labelWidth: 130, slotWidth: 68, slotGap: 4, height: 18 };
const CONTROLS_BACK = { x: 160, y: 302, width: 150, height: 26 };
const CONTROLS_RESET = { x: 330, y: 302, width: 150, height: 26 };
const slotBox = (index, slot) => ({
  x: CONTROLS_COLUMN.x[Math.floor(index / CONTROLS_ROWS)] + CONTROLS_COLUMN.labelWidth + slot * (CONTROLS_COLUMN.slotWidth + CONTROLS_COLUMN.slotGap),
  y: CONTROLS_COLUMN.firstY + (index % CONTROLS_ROWS) * CONTROLS_COLUMN.gap, width: CONTROLS_COLUMN.slotWidth, height: CONTROLS_COLUMN.height,
});
const SLIDER = { x: 170, width: 300, height: 12, firstY: 88, gap: 38 };
const RANKING_PANEL = { x: 30, y: 28, width: 580, height: 268 };
const RANKING_TABS = [
  { view: 'ranking', label: 'RANKING', x: 228, y: 34, width: 62, height: 22 },
  { view: 'history', label: 'HISTORICO', x: 293, y: 34, width: 72, height: 22 },
  { view: 'stats', label: 'ESTATISTICAS', x: 368, y: 34, width: 90, height: 22 },
  { view: 'champions', label: 'CAMPEOES', x: 461, y: 34, width: 68, height: 22 },
  { view: 'records', label: 'RECORDES', x: 532, y: 34, width: 70, height: 22 },
];
const RANKING_TITLES = { ranking: 'RANKING', history: 'HISTORICO', stats: 'ESTATISTICAS', champions: 'CAMPEOES', records: 'RECORDES' };
// Campeões: um cartão por season, a mais nova primeiro; com mais do que cabe, as setas passam as páginas.
const CHAMPION_CARD = { x: 42, y: 66, width: 180, height: 194, gap: 8 };
const CHAMPION_CARDS = 3;
export const CHAMPION_PORTRAIT = { width: 172, height: 104 };
const CHAMPION_PREV = { x: 46, y: 276, width: 18, height: 16 };
const CHAMPION_NEXT = { x: 576, y: 276, width: 18, height: 16 };
// Títulos de uma season encerrada: uma linha por título, com o dono, a regra e a marca dele.
const SEASON_TITLE_ROW = { x: 42, y: 86, width: 556, height: 23, gap: 1 };
const RANKING_BACK = { x: 245, y: 302, width: 150, height: 26 };
const RANKING_ROWS = 13;
const HELP_BUTTON = { x: 588, y: 274, width: 16, height: 16 };       // "?" no canto inferior direito do bloco: abre/fecha a explicação da pontuação
const HELP_PANEL = { x: 44, y: 62, width: 552 };
const HELP_LINE = 11;
const HELP_TEXT = [
  { text: 'COMO FUNCIONA A PONTUACAO', kind: 'title' },
  { text: 'CADA CORRIDA RENDE UMA NOTA DE 0 A 1 CONFORME A SUA POSICAO: QUEM CHEGA EM 1 TIRA 1, QUEM CHEGA EM ULTIMO TIRA 0 E OS OUTROS FICAM NO MEIO, PROPORCIONAL AO NUMERO DE CORREDORES.' },
  { text: 'DESEMP. E A MEDIA DAS NOTAS DE TODAS AS SUAS CORRIDAS, NUMA ESCALA DE 0 A 100. 50 E O DESEMPENHO MEDIO.' },
  { text: 'O RANKING VALE POR SEASON, QUE DURA 10 DIAS COM CORRIDA RANKEADA. QUEM TERMINA EM 1 VIRA O CAMPEAO DELA E O RANKING RECOMECA DO ZERO.' },
  { text: 'AS SETAS DO FILTRO MOSTRAM AS SEASONS ANTERIORES, O GERAL (TODAS SOMADAS) E AS SEMANAS. AS ESTATISTICAS SEGUEM A SEASON OU O GERAL ESCOLHIDO.' },
  { text: 'SO GANHA POSICAO NO RANKING QUEM TEM 5 CORRIDAS OU MAIS. ANTES DISSO O JOGADOR APARECE EM CINZA COM O CONTADOR (EX: 3/5), SEM CLASSIFICACAO.' },
  { text: 'A ORDEM PADRAO E PELO DESEMP. EM EMPATE, GANHA QUEM TEM MAIS VITORIAS E DEPOIS MAIS CORRIDAS.' },
  { text: 'CLIQUE NO TITULO DE UMA COLUNA PARA ORDENAR POR ELA (EM POS MEDIA, A MENOR VEM PRIMEIRO). EMPATES SEGUEM O DESEMP.' },
  { text: 'SO CONTAM PARTIDAS ONLINE SEM BOTS E COM PELO MENOS 3 JOGADORES. POS MEDIA, ABATES E PARTIDAS SO INFORMAM, NAO ENTRAM NA NOTA.' },
  { text: 'QUEM SAI OU CAI NO MEIO DE UMA CORRIDA RANKEADA FICA EM ULTIMO NELA. SE VARIOS SAIREM, O PRIMEIRO A SAIR FICA ATRAS.' },
  { text: 'NO FILTRO POR SEMANA VALEM AS MESMAS REGRAS, SO COM AS CORRIDAS DE SEGUNDA A DOMINGO. OS ABATES NAO SAO GUARDADOS POR SEMANA.' },
];
// `sort` é o campo da linha que ordena a tabela quando o título é clicado; `ascending`: nele, menor é melhor.
const RANKING_COLUMNS = [
  { label: 'JOGADOR', x: 40 }, { label: 'DESEMP.', x: 140, sort: 'rating' }, { label: 'CORRIDAS', x: 196, sort: 'races' }, { label: 'VITORIAS', x: 258, sort: 'wins' },
  { label: 'POS MEDIA', x: 328, sort: 'average', ascending: true }, { label: 'ABATES', x: 408, sort: 'kills' }, { label: 'PARTIDAS', x: 478, sort: 'matches' },
];
const SORT_COLOR = '#f0c840';                       // coluna que está ordenando a tabela
const WEEKLY_MISSING = ['kills'];                   // o histórico não guarda, então o filtro por semana não tem
// Estatísticas: seletor de jogador no topo (setas e nome), geral à esquerda, mapas e confrontos à direita.
const STATS_PREV = { x: 46, y: 68, width: 18, height: 16 };
const STATS_NAME = { x: 68, y: 68, width: 150, height: 16 };
const STATS_NEXT = { x: 222, y: 68, width: 18, height: 16 };
const STATS_PAGES = [
  { page: 'general', label: 'GERAL', x: 424, y: 68, width: 48, height: 16 },
  { page: 'combat', label: 'COMBATE', x: 475, y: 68, width: 58, height: 16 },
  { page: 'positions', label: 'POSICOES', x: 536, y: 68, width: 66, height: 16 },
];
const KILL_CAUSE_LABELS = [['shot', 'TIRO'], ['ram', 'PANCADA'], ['fire', 'FOGO'], ['splash', 'EXPLOSAO'], ['other', 'OUTROS']];
const POSITION_COLUMNS = { place: 120, count: 200, share: 270, bar: 330, barWidth: 190 };   // página POSICOES das estatísticas
const BEST_COLOR = '#6fe070';   // estatística em que o jogador é o melhor de todos
const WORST_COLOR = '#ff5a4a';  // e em que é o pior
const STATS_TOP = 98, STATS_LINE = 13, STATS_LEFT = 46, STATS_LEFT_VALUE = 196, STATS_LEFT_AVERAGE = 262, STATS_RIGHT = 318, STATS_RIGHT_VALUE = 410;
const HISTORY_COLUMNS = [{ label: 'DATA', x: 14 }, { label: 'BIOMA', x: 82 }, { label: 'VENCEDOR', x: 150 }, { label: 'TEMPO', x: 246 }, { label: 'HUMANOS', x: 290 }];
const MATCH_BUTTON = { x: 46, y: 268, width: 150, height: 24 };
// Histórico: seletor de jogador (setas e nome; sem filtro mostra TODOS) na faixa entre as abas e a tabela.
const FILTER_PREV = { x: 46, y: 57, width: 18, height: 13 };
const FILTER_NAME = { x: 68, y: 57, width: 150, height: 13 };
const FILTER_NEXT = { x: 222, y: 57, width: 18, height: 13 };
const FILTER_BOXES = { prev: FILTER_PREV, name: FILTER_NAME, next: FILTER_NEXT };
// O período (season, geral ou semana) fica na barra de baixo, ao lado do VOLTAR, igual em todas as abas do ranking.
const PERIOD_BOXES = {
  prev: { x: 410, y: 309, width: 18, height: 13 },
  name: { x: 432, y: 309, width: 150, height: 13 },
  next: { x: 586, y: 309, width: 18, height: 13 },
};
const NOTES_PANEL = { x: 30, y: 28, width: 580, height: 268 };
const NOTES_BACK = { x: 245, y: 302, width: 150, height: 26 };
const NOTES_VIEW = { x: 44, y: 78, width: 552, height: 210 };   // área que rola (o texto é cortado nela)
const NOTES_LINE = 11, NOTES_WRAP = 86;                          // altura da linha e caracteres por linha

const SLIDERS = [
  { key: 'menuMusic', label: 'MUSICA DO MENU' },
  { key: 'music', label: 'MUSICA DA CORRIDA' },
  { key: 'effects', label: 'EFEITOS SONOROS' },
  { key: 'sensitivity', label: 'SENSIBILIDADE DA CAMERA' },
];
// Qualidade gráfica: três botões lado a lado, na linha abaixo do último ajuste.
const QUALITY_ROW = { y: SLIDER.firstY + SLIDERS.length * SLIDER.gap - 4, height: 18, gap: 6 };
const qualityBox = index => {
  const width = (SLIDER.width - QUALITY_ROW.gap * (QUALITY_LEVELS.length - 1)) / QUALITY_LEVELS.length;
  return { x: SLIDER.x + index * (width + QUALITY_ROW.gap), y: QUALITY_ROW.y, width, height: QUALITY_ROW.height };
};
const sliderBox = index => ({ x: SLIDER.x, y: SLIDER.firstY + index * SLIDER.gap, width: SLIDER.width, height: SLIDER.height });

// Jogadores conectados, no canto de cima à direita do menu: ícone de pessoa (pixel art) e o número.
const ONLINE_BADGE = { right: VIEW.width - 12, y: 10, height: 17, padding: 5, gap: 4 };
const PERSON_ICON = ['..###..', '.#####.', '.#####.', '..###..', '.......', '.#####.', '#######', '#######', '#######'];

function drawPerson(ctx, x, y, color) {
  ctx.fillStyle = color;
  PERSON_ICON.forEach((row, j) => [...row].forEach((cell, i) => { if (cell === '#') ctx.fillRect(x + i, y + j, 1, 1); }));
}

// "AAAA-MM-DD" da segunda-feira -> "23/11 A 29/11". As contas são em UTC para o fuso de quem olha não mudar o dia.
function weekLabel(monday) {
  const format = date => `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  const start = new Date(`${monday}T00:00:00Z`), end = new Date(start.getTime() + 6 * 86400000);
  return `${format(start)} A ${format(end)}`;
}

const meters = distance => (distance ? `${distance} M` : '-');
const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function createMainMenu({ stage, settings, net, getName = () => '', carPortrait, onRankingOpen = () => {}, onSingleplayer, onMultiplayer, onGarage, onSettingChange, onEffectsPreview }) {
  let page = 'main', helpOpen = false, notesScroll = 0, pointer = { x: -1, y: -1 }, dragging = null, rebinding = null, swallowClick = false, queued = null, view = 'ranking', selectedRace = null, viewingMatch = null, historyFilter = null, historyScroll = 0, rankingWeek = null, rankingSeason = null, rankingSort = 'rating', statsPlayer = null, statsPage = 'general', championPage = 0, titlesSeason = null;

  const screen = { isOpen: true, isRebinding: () => rebinding !== null };
  // Clicar num recorde ou título abre as estatísticas do dono.
  const records = createRecordsView({ net, panel: RANKING_PANEL, getName, onPlayer: name => { view = 'stats'; rankingSeason = null; showStats(name); } });
  const TITLE_ROW = STATS_TOP + 11 * STATS_LINE;

  function setPage(next) {
    if (next === 'ranking') {
      view = 'ranking';
      selectedRace = viewingMatch = historyFilter = rankingWeek = rankingSeason = null;
      historyScroll = championPage = 0;
      titlesSeason = null;
      onRankingOpen();                                // antes do pedido: o carro enviado já vem na resposta
      net.requestRanking();
      net.requestHistory();
    }
    page = next;
    helpOpen = false;
    rebinding = null;
  }

  // Trocar de tela só no próximo quadro evita que este clique acione também a tela seguinte.
  const leave = go => () => { queued = () => { screen.isOpen = false; go(); }; };
  const entries = [
    { ...left(264, 30), label: 'SINGLEPLAYER', action: leave(onSingleplayer) },
    { ...right(264, 30), label: 'MULTIPLAYER', style: 'primary', action: leave(onMultiplayer) },
    { ...wide(297), label: 'GARAGEM', action: leave(onGarage) },
    { ...wide(320), label: 'RANKING', action: () => setPage('ranking') },
    { ...left(343, 15), label: 'PATCH NOTES', action: () => { notesScroll = 0; setPage('notes'); } },
    { ...right(343, 15), label: 'CONFIGURACOES', action: () => setPage('settings') },
  ];
  Object.defineProperty(screen, 'onCover', { get: () => page === 'main' });

  function dragTo(x) {
    const { key } = SLIDERS[dragging], [low, high] = SETTINGS_RANGE[key];
    const t = Math.max(0, Math.min(1, (x - SLIDER.x) / SLIDER.width));
    settings[key] = low + (high - low) * t;
    onSettingChange(key, settings[key]);
  }

  // Trocar uma tecla: o próximo botão (teclado ou mouse) vira o novo; ESC cancela e BACKSPACE/DELETE deixa o espaço vazio.
  // Se a tecla já era de outra ação, as duas trocam de lugar.
  function assignBinding(code) {
    const { action, slot } = rebinding, { bindings } = settings, previous = bindings[action][slot];
    rebinding = null;
    if (code) for (const other of ACTIONS) other && bindings[other.id].forEach((used, i) => {
      if (used === code && !(other.id === action && i === slot)) bindings[other.id][i] = previous;
    });
    bindings[action][slot] = code;
    saveSettings(settings);
  }
  addEventListener('keydown', e => {
    if (!rebinding) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') rebinding = null;
    else assignBinding(e.code === 'Backspace' || e.code === 'Delete' ? '' : e.code);
  }, true);
  addEventListener('mousedown', e => {
    if (!rebinding) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    swallowClick = true;                             // o clique que vem depois não deve apertar o botão que estiver embaixo
    assignBinding(`Mouse${e.button}`);
  }, true);

  addEventListener('mousemove', e => {
    if (!screen.isOpen) return;
    pointer = pointerOnStage(e, stage);
    if (dragging !== null) dragTo(pointer.x);
  });
  stage.addEventListener('mousedown', e => {
    if (!screen.isOpen || page !== 'settings') return;
    const { x, y } = pointerOnStage(e, stage);
    const index = SLIDERS.findIndex((_, i) => {
      const box = sliderBox(i);
      return inside({ ...box, y: box.y - 6, height: box.height + 12 }, x, y);
    });
    if (index < 0) return;
    dragging = index;
    dragTo(x);
  });
  addEventListener('mouseup', () => {
    if (dragging === null) return;
    if (SLIDERS[dragging].key === 'effects') onEffectsPreview();
    dragging = null;
    saveSettings(settings);
  });
  stage.addEventListener('wheel', e => {
    if (!screen.isOpen) return;
    const history = page === 'ranking' && view === 'history' && !selectedRace && !viewingMatch;
    if (page !== 'notes' && !history) return;
    e.preventDefault();
    if (history) historyScroll = Math.max(0, Math.min(historyMax(), historyScroll + Math.sign(e.deltaY) * 3));
    else notesScroll = Math.max(0, Math.min(notesMax(), notesScroll + Math.sign(e.deltaY) * NOTES_LINE * 3));
  }, { passive: false });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    if (swallowClick) { swallowClick = false; return; }
    const { x, y } = pointerOnStage(e, stage);
    if (page === 'main') entries.find(entry => inside(entry, x, y))?.action();
    else if (page === 'settings' && QUALITY_LEVELS.some((_, i) => inside(qualityBox(i), x, y))) {
      settings.quality = QUALITY_LEVELS.find((_, i) => inside(qualityBox(i), x, y));
      onSettingChange('quality', settings.quality);
      saveSettings(settings);
    }
    else if (page === 'settings' && inside(CONTROLS_BUTTON, x, y)) setPage('controls');
    else if (page === 'settings' && inside(SETTINGS_BACK, x, y)) setPage('main');
    else if (page === 'controls') clickControls(x, y);
    else if (page === 'notes' && inside(NOTES_BACK, x, y)) setPage('main');
    else if (page === 'ranking' && RANKING_TABS.some(tab => inside(tab, x, y))) {
      view = RANKING_TABS.find(tab => inside(tab, x, y)).view;
      selectedRace = viewingMatch = titlesSeason = null;
      helpOpen = false;
      if (view !== 'ranking') rankingWeek = null;                        // semana só existe no RANKING
      applyPeriod();
    } else if (page === 'ranking' && clickPeriod(x, y)) {
      // o período mudou e a aba pediu os dados dele
    } else if (page === 'ranking' && view === 'ranking' && inside(HELP_BUTTON, x, y)) {
      helpOpen = !helpOpen;
    } else if (inside(page === 'ranking' ? RANKING_BACK : BACK, x, y)) {
      if (page === 'ranking' && viewingMatch) viewingMatch = null;        // voltar fecha, um nível por vez: partida, corrida, lista
      else if (page === 'ranking' && selectedRace) selectedRace = null;
      else if (page === 'ranking' && titlesSeason) { titlesSeason = null; rankingSeason = null; }
      else setPage('main');
    } else if (page === 'ranking' && view === 'history') clickHistory(x, y);
    else if (page === 'ranking' && view === 'champions') clickChampions(x, y);
    else if (page === 'ranking' && view === 'stats') clickStats(x, y);
    else if (page === 'ranking' && view === 'records') records.click(x, y);
    else if (page === 'ranking' && view === 'ranking' && !helpOpen) {
      const header = sortableColumns().find(column => inside(headerBox(column), x, y));
      if (header) { rankingSort = header.sort; return; }
      const row = (sortedRanking() ?? []).slice(0, RANKING_ROWS).find((_, i) => inside(historyRowBox(i), x, y));
      if (row) { view = 'stats'; showStats(row.name); }              // clicar num jogador abre as estatísticas dele
    }
  });

  const sortableColumns = () => RANKING_COLUMNS.filter(column => column.sort && !(rankingWeek && WEEKLY_MISSING.includes(column.sort)));
  const headerBox = ({ label, x }) => ({ x: RANKING_PANEL.x + x - 3, y: RANKING_PANEL.y + 42, width: textWidth(label) + 6, height: 13 });
  // Coluna que vale agora: a escolhida ou, se ela não existe neste filtro, o desempenho (a escolha volta com o GERAL).
  const sortColumn = () => sortableColumns().find(column => column.sort === rankingSort) ?? RANKING_COLUMNS[1];

  // O servidor já manda pela ordem do desempenho, que desempata as outras (a ordenação é estável). Quem ainda não tem
  // posição continua no fim, e quem não tem o número da coluna vem depois de quem tem.
  function sortedRanking() {
    const { sort, ascending } = sortColumn();
    if (sort === 'rating') return net.ranking;
    const value = row => (row[sort] == null ? -Infinity : ascending ? -row[sort] : row[sort]);
    return net.ranking && [...net.ranking].sort((a, b) => (a.ranked === false) - (b.ranked === false) || (value(b) > value(a)) - (value(b) < value(a)));
  }

  // O período vale para todas as abas do ranking: nulo (a season atual), o número de uma anterior ou 'all' (geral). Só o
  // RANKING tem também as semanas. Cada aba pede ao servidor o que mostra nesse período.
  function applyPeriod() {
    selectedRace = viewingMatch = null;
    historyScroll = 0;
    if (view === 'ranking') net.requestRanking(rankingWeek ?? '', rankingSeason);
    else if (view === 'stats') showStats(net.stats?.name ?? statsPlayer ?? getName());
    else if (view === 'history') net.requestHistory(historyFilter ?? '', rankingSeason);
    else if (view === 'records') net.requestRecords(rankingSeason);
    else if (view === 'champions') titlesSeason = typeof rankingSeason === 'number' && net.champions?.some(champion => champion.season === rankingSeason && champion.titles) ? rankingSeason : null;
  }

  function setPeriod({ week = null, season = null } = {}) {
    rankingWeek = week;
    rankingSeason = season;
    applyPeriod();
  }

  // Da season atual, < volta pelas anteriores, depois o GERAL e (no RANKING) as semanas, a mais nova primeiro, dando a volta.
  function periodOptions() {
    const current = net.season?.number ?? 1;
    const past = Array.from({ length: current - 1 }, (_, i) => ({ season: i + 1 }));
    const weeks = view === 'ranking' ? net.rankingWeeks.map(week => ({ week })) : [];
    return [...weeks, { season: 'all' }, ...past, {}];
  }

  // Clicar no nome volta para a season atual.
  function clickPeriod(x, y) {
    if ((rankingWeek || rankingSeason) && inside(PERIOD_BOXES.name, x, y)) { setPeriod(); return true; }
    const step = inside(PERIOD_BOXES.prev, x, y) ? -1 : inside(PERIOD_BOXES.next, x, y) ? 1 : 0;
    if (!step) return false;
    const options = periodOptions();
    const index = options.findIndex(option => (option.week ?? null) === rankingWeek && (option.season ?? null) === rankingSeason);
    setPeriod(options[(Math.max(0, index) + step + options.length) % options.length]);
    return true;
  }

  const seasonLabel = season => (season === 'all' ? 'GERAL' : seasonName(season ?? net.season?.number ?? 1));

  const championPages = () => Math.max(1, Math.ceil((net.champions?.length ?? 0) / CHAMPION_CARDS));

  // Os cartões da página atual, a season mais nova primeiro.
  function championCards() {
    const champions = [...(net.champions ?? [])].reverse().slice(championPage * CHAMPION_CARDS, (championPage + 1) * CHAMPION_CARDS);
    const { y, width, height, gap } = CHAMPION_CARD;
    const left = Math.round(VIEW.width / 2 - (champions.length * (width + gap) - gap) / 2);
    return champions.map((champion, i) => ({ champion, x: left + i * (width + gap), y, width, height }));
  }

  function clickChampions(x, y) {
    if (titlesSeason) return;
    const card = championCards().find(box => inside(box, x, y));
    if (card?.champion.titles) { titlesSeason = rankingSeason = card.champion.season; return; }
    const step = inside(CHAMPION_PREV, x, y) ? -1 : inside(CHAMPION_NEXT, x, y) ? 1 : 0;
    championPage = (championPage + step + championPages()) % championPages();
  }

  function showStats(name) {
    statsPlayer = name;
    net.requestStats(name ?? '', rankingSeason);
  }

  // Os títulos do jogador na season, como etiquetas no pé da página GERAL (duas linhas quando não cabem numa).
  function titleChips(ids = []) {
    let x = STATS_LEFT, y = TITLE_ROW + 11;
    return ids.filter(id => TITLES[id]).map(id => {
      const width = textWidth(TITLES[id].label) + 10;
      if (x + width > STATS_RIGHT - 8) { x = STATS_LEFT; y += 15; }
      const chip = { id, x, y, width, height: 13 };
      x += width + 4;
      return chip;
    });
  }

  function drawTitles(ctx, ids = []) {
    if (rankingSeason === 'all') return;
    ctxText(ctx, 'TITULOS', STATS_LEFT, TITLE_ROW, COLOR.selected);
    if (!ids.length) { ctxText(ctx, 'NENHUM NESTA SEASON', STATS_LEFT, TITLE_ROW + 14, COLOR.muted); return; }
    for (const chip of titleChips(ids)) {
      chamferRect(ctx, chip, 2, COLOR.edge);
      chamferRect(ctx, { x: chip.x + 1, y: chip.y + 1, width: chip.width - 2, height: chip.height - 2 }, 1, COLOR.tileDark);
      ctxText(ctx, TITLES[chip.id].label, chip.x + 5, chip.y + 3, TITLES[chip.id].color);
    }
  }

  // Setas trocam o jogador, dando a volta na lista; clicar no nome volta para você.
  function clickStats(x, y) {
    const page = STATS_PAGES.find(box => inside(box, x, y));
    if (page) { statsPage = page.page; return; }
    const players = net.statsPlayers ?? [], current = net.stats?.name ?? statsPlayer ?? '';
    if (inside(STATS_NAME, x, y) && getName()) { showStats(getName()); return; }
    const step = inside(STATS_PREV, x, y) ? -1 : inside(STATS_NEXT, x, y) ? 1 : 0;
    if (!step || !players.length) return;
    const index = players.findIndex(name => name.toLowerCase() === current.toLowerCase());
    showStats(players[((index < 0 ? 0 : index + step) % players.length + players.length) % players.length]);
  }

  function clickControls(x, y) {
    if (inside(CONTROLS_BACK, x, y)) { setPage('settings'); return; }
    if (inside(CONTROLS_RESET, x, y)) { Object.assign(settings.bindings, defaultBindings()); saveSettings(settings); rebinding = null; return; }
    ACTIONS.forEach(({ id }, index) => [0, 1].forEach(slot => { if (inside(slotBox(index, slot), x, y)) rebinding = { action: id, slot }; }));
  }

  function setHistoryFilter(name) {
    historyFilter = name;
    historyScroll = 0;
    selectedRace = null;
    net.requestHistory(name ?? '', rankingSeason);
  }

  function clickHistory(x, y) {
    if (viewingMatch) return;
    if (selectedRace) {
      if (selectedRace.match && inside(MATCH_BUTTON, x, y)) { viewingMatch = selectedRace.match; net.requestMatch(viewingMatch); return; }
      const racer = selectedRace.racers.slice(0, MAX_RACERS).find((candidate, i) => candidate.human && inside(detailNameBox(i), x, y));
      if (racer) setHistoryFilter(racer.name);                          // clicar num nome filtra o histórico por ele
      return;
    }
    if (historyFilter && inside(FILTER_NAME, x, y)) { setHistoryFilter(null); return; }
    const step = inside(FILTER_PREV, x, y) ? -1 : inside(FILTER_NEXT, x, y) ? 1 : 0;
    if (step) { stepHistoryFilter(step); return; }
    const index = visibleRaces().findIndex((_, i) => inside(historyRowBox(i), x, y));
    if (index >= 0) selectedRace = visibleRaces()[index];
  }

  // As setas percorrem TODOS e cada jogador do histórico, dando a volta.
  function stepHistoryFilter(step) {
    const options = [null, ...net.historyPlayers];
    if (options.length < 2) return;
    const index = Math.max(0, options.findIndex(name => name?.toLowerCase() === historyFilter?.toLowerCase()));
    setHistoryFilter(options[(index + step + options.length) % options.length]);
  }

  const historyMax = () => Math.max(0, (net.history?.length ?? 0) - RANKING_ROWS);
  const visibleRaces = () => (net.history ?? []).slice(historyScroll, historyScroll + RANKING_ROWS);

  function drawBack(ctx, label = '< VOLTAR', box = BACK) {
    drawButton(ctx, box, label, inside(box, pointer.x, pointer.y));
  }

  function heading(ctx, text) {
    drawHeading(ctx, text, VIEW.width / 2, PANEL.y + 14);
  }

  // Sem conexão o ícone fica apagado e o número vira um traço.
  function drawOnlineCount(ctx) {
    const online = net.status === 'online' && Number.isFinite(net.online);
    const label = online ? String(net.online) : '-', color = online ? COLOR.selected : COLOR.muted;
    const { right, y, height, padding, gap } = ONLINE_BADGE, iconWidth = PERSON_ICON[0].length;
    const width = padding * 2 + iconWidth + gap + textWidth(label), x = right - width;
    chamferRect(ctx, { x, y, width, height }, 2, COLOR.edge);
    chamferRect(ctx, { x: x + 1, y: y + 1, width: width - 2, height: height - 2 }, 1, COLOR.panel);
    drawPerson(ctx, x + padding, y + (height - PERSON_ICON.length) / 2 | 0, color);
    ctxText(ctx, label, x + padding + iconWidth + gap, y + (height - 7) / 2 | 0, online ? COLOR.text : COLOR.muted);
  }

  function drawMain(ctx) {
    drawOnlineCount(ctx);
    for (const entry of entries) {
      const hovered = inside(entry, pointer.x, pointer.y);
      drawButton(ctx, entry, entry.label, hovered, entry.style);
    }
  }

  function drawSettings(ctx) {
    panelBox(ctx, PANEL);
    heading(ctx, 'CONFIGURACOES');
    SLIDERS.forEach(({ key, label }, i) => {
      const box = sliderBox(i), [low, high] = SETTINGS_RANGE[key], t = (settings[key] - low) / (high - low);
      markClickable(box);
      const percent = `${Math.round(settings[key] * 100)}%`;
      ctxText(ctx, label, box.x, box.y - 14, COLOR.text);
      ctxText(ctx, percent, box.x + box.width - textWidth(percent), box.y - 14, COLOR.selected);
      drawSlider(ctx, box, t, dragging === i || inside({ ...box, y: box.y - 6, height: box.height + 12 }, pointer.x, pointer.y));
    });
    ctxText(ctx, 'QUALIDADE GRAFICA', SLIDER.x, QUALITY_ROW.y - 14, COLOR.text);
    QUALITY_LEVELS.forEach((level, i) => {
      const box = qualityBox(i);
      drawButton(ctx, box, QUALITY[level].label, inside(box, pointer.x, pointer.y), { style: 'tab', active: settings.quality === level });
    });
    drawBack(ctx, '< VOLTAR', SETTINGS_BACK);
    drawButton(ctx, CONTROLS_BUTTON, 'CONTROLES', inside(CONTROLS_BUTTON, pointer.x, pointer.y));
  }

  function drawControls(ctx) {
    panelBox(ctx, RANKING_PANEL);
    drawHeading(ctx, 'CONTROLES', VIEW.width / 2, RANKING_PANEL.y + 14);
    ACTIONS.forEach(({ id, label }, index) => {
      const first = slotBox(index, 0);
      ctxText(ctx, label, first.x - CONTROLS_COLUMN.labelWidth, first.y + 6, COLOR.text);
      [0, 1].forEach(slot => {
        const box = slotBox(index, slot), waiting = rebinding?.action === id && rebinding.slot === slot;
        const text = waiting ? (Math.floor(performance.now() / 400) % 2 ? '...' : 'APERTE') : codeLabel(settings.bindings[id][slot]);
        drawButton(ctx, box, text, inside(box, pointer.x, pointer.y), { style: 'tab', active: waiting });
      });
    });
    const hint = rebinding ? 'APERTE UMA TECLA OU BOTAO DO MOUSE. ESC CANCELA, BACKSPACE LIMPA.' : 'CLIQUE NUM BOTAO E APERTE A NOVA TECLA. CADA ACAO TEM DUAS TECLAS.';
    ctxText(ctx, hint, Math.round(VIEW.width / 2 - textWidth(hint) / 2), RANKING_PANEL.y + RANKING_PANEL.height - 26, COLOR.muted);
    drawBack(ctx, '< VOLTAR', CONTROLS_BACK);
    drawButton(ctx, CONTROLS_RESET, 'RESTAURAR PADRAO', inside(CONTROLS_RESET, pointer.x, pointer.y));
  }

  // Tabela de jogadores: `cells` devolve o texto de cada coluna (menos a do nome) de uma linha.
  // `readOnly`: só para olhar (tecla '), sempre pela ordem do desempenho e sem nada clicável.
  function drawPlayerTable(ctx, columns, rows, cells, emptyMessage, readOnly = false) {
    const top = RANKING_PANEL.y + 44, sorted = readOnly ? RANKING_COLUMNS[1] : sortColumn(), sortable = readOnly ? [] : sortableColumns();
    for (const column of columns) {
      const box = headerBox(column), active = column === sorted;
      let color = active ? SORT_COLOR : COLOR.muted;
      if (sortable.includes(column)) {
        markClickable(box);
        if (!active && !helpOpen && inside(box, pointer.x, pointer.y)) color = COLOR.text;
      }
      ctxText(ctx, column.label, RANKING_PANEL.x + column.x, top, color);
    }
    drawRule(ctx, RANKING_PANEL.x + 8, top + 10, RANKING_PANEL.width - 16);
    const message = net.status === 'offline' ? 'SERVIDOR NAO ENCONTRADO' : !rows ? 'CARREGANDO...' : rows.length ? '' : emptyMessage;
    if (message) ctxText(ctx, message, Math.round(VIEW.width / 2 - textWidth(message) / 2), top + 60, COLOR.text);
    (rows ?? []).slice(0, RANKING_ROWS).forEach((row, i) => {
      const y = top + 16 + i * 16;
      const unranked = row.ranked === false;       // poucas partidas: aparece, mas sem posição
      const box = { x: RANKING_PANEL.x + 8, y: y - 4, width: RANKING_PANEL.width - 16, height: 16 };
      if (!readOnly) markClickable(box);           // clicar abre as estatísticas do jogador
      drawRowStripe(ctx, box, i, !readOnly && !helpOpen && inside(box, pointer.x, pointer.y));
      ctxText(ctx, unranked ? `${row.races}/${row.minRaces}` : `${i + 1}.`, RANKING_PANEL.x + 14, y, unranked ? COLOR.muted : MEDALS[i] ?? COLOR.selected);
      ctxText(ctx, row.name, RANKING_PANEL.x + 40, y, unranked ? COLOR.muted : COLOR.text);
      cells(row).forEach((value, column) => {
        const { x } = columns[column + 1];
        ctxText(ctx, String(value), RANKING_PANEL.x + x, y, unranked ? COLOR.muted : columns[column + 1] === sorted ? SORT_COLOR : COLOR.text);
      });
    });
  }

  // Quando a corrida terminou, no fuso de quem olha o ranking.
  function formatDate(iso) {
    const date = new Date(iso), two = value => String(value).padStart(2, '0');
    return Number.isNaN(date.getTime()) ? '-' : `${two(date.getDate())}/${two(date.getMonth() + 1)} ${two(date.getHours())}:${two(date.getMinutes())}`;
  }

  function fit(text, width) {
    while (text.length > 1 && textWidth(text) > width) text = text.slice(0, -1);
    return text;
  }

  const historyRowBox = i => ({ x: RANKING_PANEL.x + 8, y: RANKING_PANEL.y + 44 + 16 + i * 16 - 4, width: RANKING_PANEL.width - 16, height: 16 });
  const detailNameBox = i => ({ x: RANKING_PANEL.x + 62, y: RANKING_PANEL.y + 44 + 42 + i * 18 - 4, width: 150, height: 16 });

  // Detalhe de uma corrida do histórico: a posição e o tempo de cada piloto. Clicar num nome filtra o histórico por ele.
  function drawRaceDetail(ctx, race) {
    const left = RANKING_PANEL.x + 16, top = RANKING_PANEL.y + 44;
    ctxText(ctx, `${formatDate(race.at)}   ${String(race.biome || '-').toUpperCase()}   SALA ${race.room}${race.n ? `   CORRIDA ${race.n}` : ''}`, left, top, COLOR.muted);
    ctxText(ctx, 'POS', left, top + 24, COLOR.muted);
    ctxText(ctx, 'JOGADOR', left + 50, top + 24, COLOR.muted);
    ctxText(ctx, 'TEMPO', left + 200, top + 24, COLOR.muted);
    race.racers.slice(0, MAX_RACERS).forEach((racer, i) => {
      const y = top + 42 + i * 18, color = racer.position === 1 ? COLOR.selected : COLOR.text, box = detailNameBox(i);
      if (racer.human) {
        markClickable(box);
        if (inside(box, pointer.x, pointer.y)) drawRowStripe(ctx, box, i, true);
      }
      ctxText(ctx, `${racer.position}`, left, y, color);
      ctxText(ctx, fit(racer.name + (racer.human && !racer.left ? '' : ' (SAIU)'), 140), left + 50, y, color);
      ctxText(ctx, racer.time == null ? '-' : formatTime(racer.time), left + 200, y, color);
    });
    ctxText(ctx, 'CLIQUE NO NOME PARA VER AS CORRIDAS DO JOGADOR', left, MATCH_BUTTON.y - 12, COLOR.muted);
    if (race.match) drawButton(ctx, MATCH_BUTTON, 'VER A PARTIDA', inside(MATCH_BUTTON, pointer.x, pointer.y));
  }

  // Resultado de uma partida: a posição de cada jogador em cada corrida e os pontos somados, como no campeonato.
  function drawMatchSummary(ctx) {
    const left = RANKING_PANEL.x + 16, top = RANKING_PANEL.y + 44, races = net.matchRaces;
    if (!races) { ctxText(ctx, net.status === 'online' ? 'CARREGANDO...' : 'SERVIDOR NAO ENCONTRADO', left, top + 40, COLOR.text); return; }
    ctxText(ctx, `${races.length} CORRIDAS   SALA ${races[0]?.room ?? '-'}`, left, top, COLOR.muted);
    const totals = new Map();
    races.forEach(race => race.racers.forEach(racer => {
      const entry = totals.get(racer.name) ?? { name: racer.name, positions: [], points: 0 };
      entry.positions.push(racer.position);
      if (!racer.left) entry.points += pointsFor(racer.position);   // quem abandonou não pontua
      totals.set(racer.name, entry);
    }));
    ctxText(ctx, 'JOGADOR', left + 24, top + 24, COLOR.muted);
    ctxText(ctx, 'POSICOES', left + 150, top + 24, COLOR.muted);
    ctxText(ctx, 'PONTOS', left + 470, top + 24, COLOR.muted);
    [...totals.values()].sort((a, b) => b.points - a.points).slice(0, MAX_RACERS).forEach((entry, i) => {
      const y = top + 42 + i * 18, color = i === 0 ? COLOR.selected : COLOR.text;
      ctxText(ctx, `${i + 1}.`, left, y, color);
      ctxText(ctx, fit(entry.name, 120), left + 24, y, color);
      ctxText(ctx, fit(entry.positions.join('  '), 300), left + 150, y, color);
      ctxText(ctx, String(entry.points), left + 470, y, color);
    });
  }

  // Histórico do multiplayer: todas as corridas, a mais nova primeiro, com o vencedor e a posição de cada humano.
  function drawHistory(ctx) {
    panelBox(ctx, RANKING_PANEL);
    if (viewingMatch) return drawMatchSummary(ctx);
    if (selectedRace) return drawRaceDetail(ctx, selectedRace);
    const top = RANKING_PANEL.y + 44;
    historyScroll = Math.min(historyScroll, historyMax());
    drawHistoryFilter(ctx);
    HISTORY_COLUMNS.forEach(({ label, x }) => ctxText(ctx, label, RANKING_PANEL.x + x, top, COLOR.muted));
    drawRule(ctx, RANKING_PANEL.x + 8, top + 10, RANKING_PANEL.width - 16);
    const races = net.history;
    const message = net.status === 'offline' ? 'SERVIDOR NAO ENCONTRADO' : !races ? 'CARREGANDO...' : races.length ? '' : 'NENHUMA CORRIDA ONLINE AINDA';
    if (message) ctxText(ctx, message, Math.round(VIEW.width / 2 - textWidth(message) / 2), top + 60, COLOR.text);
    visibleRaces().forEach((race, i) => {
      const y = top + 16 + i * 16, winner = race.racers[0], humans = race.racers.filter(racer => racer.human);
      const cells = [
        formatDate(race.at), String(race.biome || '-').toUpperCase(), winner?.name ?? '-',
        winner?.time == null ? '-' : formatTime(winner.time), humans.map(racer => `${racer.position} ${racer.name}`).join('  '),
      ];
      const box = historyRowBox(i), hovered = inside(box, pointer.x, pointer.y);
      markClickable(box);
      drawRowStripe(ctx, box, i, hovered);
      cells.forEach((value, column) => {
        const { x } = HISTORY_COLUMNS[column], next = HISTORY_COLUMNS[column + 1]?.x ?? RANKING_PANEL.width - 8;
        ctxText(ctx, fit(value, next - x - 6), RANKING_PANEL.x + x, y, column === 0 ? COLOR.muted : COLOR.text);
      });
    });
    if (historyMax() > 0) {   // barra de rolagem
      const trackTop = top + 12, trackHeight = RANKING_ROWS * 16, thumb = Math.max(16, trackHeight * RANKING_ROWS / races.length);
      ctx.fillStyle = COLOR.rust;
      ctx.fillRect(RANKING_PANEL.x + RANKING_PANEL.width - 6, Math.round(trackTop + (trackHeight - thumb) * historyScroll / historyMax()), 3, Math.round(thumb));
    }
  }

  // Seletor com setas e nome; `clickable` diz se clicar no nome limpa o filtro. Devolve se o mouse está sobre o nome clicável.
  function drawFilter(ctx, label, clickable, { prev, name, next } = FILTER_BOXES) {
    drawButton(ctx, prev, '<', inside(prev, pointer.x, pointer.y), { style: 'arrow' });
    drawButton(ctx, next, '>', inside(next, pointer.x, pointer.y), { style: 'arrow' });
    const hovered = clickable && !helpOpen && inside(name, pointer.x, pointer.y);
    if (clickable) markClickable(name);
    drawRowStripe(ctx, name, 0, hovered);
    const shown = fit(label, name.width - 8);
    ctxText(ctx, shown, Math.round(name.x + name.width / 2 - textWidth(shown) / 2), name.y + 3, COLOR.selected);
    return hovered;
  }

  const drawFilterHint = (ctx, hint) => ctxText(ctx, hint, FILTER_NEXT.x + FILTER_NEXT.width + 10, FILTER_NAME.y + 3, COLOR.muted);

  // Na aba RANKING, onde ficava o seletor, a explicação do período.
  function drawRankingHint(ctx) {
    const progress = net.season ? `${seasonLabel(null)}   ${net.season.day}/${net.season.days} DIAS` : '';
    const hint = rankingWeek ? 'SEMANA DE SEGUNDA A DOMINGO' : rankingSeason === 'all' ? 'TODAS AS SEASONS SOMADAS' : rankingSeason ? (isEvent(rankingSeason) ? 'TORNEIO ENCERRADO' : 'SEASON ENCERRADA') : progress;
    ctxText(ctx, hint, FILTER_PREV.x, FILTER_NAME.y + 3, COLOR.muted);
  }

  function drawPeriod(ctx) {
    drawFilter(ctx, rankingWeek ? weekLabel(rankingWeek) : seasonLabel(rankingSeason), Boolean(rankingWeek || rankingSeason), PERIOD_BOXES);
  }

  function drawHistoryFilter(ctx) {
    const hovered = drawFilter(ctx, historyFilter?.toUpperCase() ?? 'TODOS', Boolean(historyFilter));
    const total = net.history?.length ?? 0;
    const count = !total ? '' : historyMax() ? `${historyScroll + 1}-${historyScroll + visibleRaces().length} DE ${total}   RODA DO MOUSE ROLA` : `${total} ${total === 1 ? 'CORRIDA' : 'CORRIDAS'}`;
    drawFilterHint(ctx, hovered ? 'CLIQUE PARA VER TODOS' : count);
  }

  // Estatísticas de um jogador (só partidas rankeadas), com setas para ver as dos outros.
  function drawStats(ctx) {
    panelBox(ctx, RANKING_PANEL);
    const stats = net.stats, players = net.statsPlayers;
    const message = net.status === 'offline' ? 'SERVIDOR NAO ENCONTRADO' : !players ? 'CARREGANDO...' : !players.length ? `SEM CORRIDAS RANKEADAS: ${seasonLabel(rankingSeason)}. MUDE O PERIODO NA BARRA DE BAIXO` : '';
    if (message) { ctxText(ctx, message, Math.round(VIEW.width / 2 - textWidth(message) / 2), RANKING_PANEL.y + 104, COLOR.text); return; }

    const name = stats?.name ?? statsPlayer ?? '';
    const index = players.findIndex(player => player.toLowerCase() === name.toLowerCase());
    drawButton(ctx, STATS_PREV, '<', inside(STATS_PREV, pointer.x, pointer.y), { style: 'arrow' });
    drawButton(ctx, STATS_NEXT, '>', inside(STATS_NEXT, pointer.x, pointer.y), { style: 'arrow' });
    markClickable(STATS_NAME);
    const nameHover = inside(STATS_NAME, pointer.x, pointer.y);
    drawRowStripe(ctx, STATS_NAME, 0, nameHover);
    const shown = fit(name.toUpperCase(), STATS_NAME.width - 8);
    ctxText(ctx, shown, Math.round(STATS_NAME.x + STATS_NAME.width / 2 - textWidth(shown) / 2), STATS_NAME.y + 5, COLOR.selected);
    const hint = nameHover && getName() ? 'CLIQUE PARA VER AS SUAS' : `${index + 1}/${players.length}   SETAS TROCAM O JOGADOR`;
    ctxText(ctx, hint, STATS_NEXT.x + STATS_NEXT.width + 10, STATS_NAME.y + 5, COLOR.muted);
    drawRule(ctx, RANKING_PANEL.x + 8, STATS_TOP - 10, RANKING_PANEL.width - 16);
    for (const box of STATS_PAGES) drawButton(ctx, box, box.label, inside(box, pointer.x, pointer.y), { style: 'tab', active: box.page === statsPage });
    if (!stats) { ctxText(ctx, 'CARREGANDO...', STATS_LEFT, STATS_TOP + 20, COLOR.text); return; }
    if (statsPage === 'combat') { drawCombatStats(ctx, stats.combat, stats.best?.combat, stats.worst?.combat); return; }
    if (statsPage === 'positions') { drawPositionStats(ctx, stats.positions); return; }

    const percent = (part, whole) => (whole ? `${Math.round(100 * part / whole)}%` : '-');
    const rankColor = rankColors(stats.best?.general, stats.worst?.general);
    const { races } = stats;
    drawTotalAndAverage(ctx, [
      { header: 'GERAL' },
      ['DESEMPENHO', '', stats.rating?.toFixed(1) ?? '-', 'rating'],
      ['CORRIDAS', races, ''],
      ['VITORIAS', stats.wins, percent(stats.wins, races), 'wins'],
      ['PODIOS', stats.podiums ?? '-', stats.podiumRate == null ? '-' : `${stats.podiumRate}%`, 'podiumRate'],
      ['POSICAO MEDIA', '', stats.average?.toFixed(2) ?? '-', 'average'],
      ['MAIOR SEQ. DE VITORIAS', stats.winStreak, '', 'winStreak'],
      ['MAIOR SEQ. DE PODIOS', stats.podiumStreak, '', 'podiumStreak'],
      ['ATRAS DO 1o', '', stats.gap == null ? '-' : `${stats.gap.toFixed(1)} S`, 'gap'],
    ], rankColor);
    drawTitles(ctx, stats.titles);

    const mapLine = (row, detail) => (row ? fit(`${biomeLabel(row.biome)}  ${detail(row)}`, RANKING_PANEL.x + RANKING_PANEL.width - 12 - STATS_RIGHT_VALUE) : '-');
    const maps = [
      ['MELHOR MAPA', mapLine(stats.bestMap, row => row.rating.toFixed(0))],
      ['PIOR MAPA', mapLine(stats.worstMap, row => row.rating.toFixed(0))],
      ['MAIS JOGADO', mapLine(stats.mostPlayed, row => `${row.races}X`)],
    ];
    ctxText(ctx, 'MAPAS', STATS_RIGHT, STATS_TOP, COLOR.selected);
    maps.forEach(([label, value], i) => {
      const y = STATS_TOP + (i + 1) * STATS_LINE;
      ctxText(ctx, label, STATS_RIGHT, y, COLOR.muted);
      ctxText(ctx, value, STATS_RIGHT_VALUE, y, COLOR.text);
    });

    const duelTop = STATS_TOP + 5 * STATS_LINE;
    ctxText(ctx, 'CONFRONTO DIRETO', STATS_RIGHT, duelTop, COLOR.selected);
    ctxText(ctx, 'ADVERSARIO', STATS_RIGHT, duelTop + STATS_LINE, COLOR.muted);
    ctxText(ctx, 'JUNTOS', STATS_RIGHT_VALUE, duelTop + STATS_LINE, COLOR.muted);
    ctxText(ctx, 'NA FRENTE', STATS_RIGHT_VALUE + 56, duelTop + STATS_LINE, COLOR.muted);
    if (!stats.rivals.length) ctxText(ctx, '-', STATS_RIGHT, duelTop + 2 * STATS_LINE, COLOR.text);
    stats.rivals.forEach((rival, i) => {
      const y = duelTop + (i + 2) * STATS_LINE, ahead = rival.ahead * 2 > rival.races, behind = rival.ahead * 2 < rival.races;
      ctxText(ctx, fit(rival.name, STATS_RIGHT_VALUE - STATS_RIGHT - 8), STATS_RIGHT, y, COLOR.text);
      ctxText(ctx, String(rival.races), STATS_RIGHT_VALUE, y, COLOR.text);
      ctxText(ctx, `${rival.ahead} X ${rival.races - rival.ahead}`, STATS_RIGHT_VALUE + 56, y, ahead ? BEST_COLOR : behind ? WORST_COLOR : COLOR.text);
    });

    const footer = `${seasonLabel(rankingSeason)}   SO PARTIDAS RANKEADAS${stats.last ? `   ULTIMA CORRIDA ${formatDate(stats.last)}` : ''}`;
    ctxText(ctx, footer, STATS_LEFT, RANKING_PANEL.y + RANKING_PANEL.height - 14, COLOR.muted);
  }

  // Página POSICOES: quantas vezes o jogador chegou em cada posição e que parte das corridas dele isso representa.
  function drawPositionStats(ctx, positions = []) {
    const total = positions.reduce((sum, count) => sum + count, 0);
    if (!total) {
      const message = 'SEM CORRIDAS NO HISTORICO AINDA';
      ctxText(ctx, message, Math.round(VIEW.width / 2 - textWidth(message) / 2), STATS_TOP + 50, COLOR.text);
      return;
    }
    const { place, count: countX, share, bar, barWidth } = POSITION_COLUMNS, most = Math.max(...positions);
    [['POSICAO', place], ['VEZES', countX], ['% DAS CORRIDAS', share]].forEach(([label, x]) => ctxText(ctx, label, x, STATS_TOP + 4, COLOR.muted));
    drawRule(ctx, place, STATS_TOP + 14, bar + barWidth - place);
    positions.forEach((times, i) => {
      const y = STATS_TOP + 22 + i * 17, color = times ? COLOR.text : COLOR.muted;
      drawRowStripe(ctx, { x: place - 6, y: y - 5, width: bar + barWidth - place + 12, height: 17 }, i);
      ctxText(ctx, `${i + 1}o`, place, y, MEDALS[i] ?? color);
      ctxText(ctx, String(times), countX, y, color);
      ctxText(ctx, `${(100 * times / total).toFixed(1)}%`, share, y, color);
      ctx.fillStyle = MEDALS[i] ?? COLOR.rust;
      ctx.fillRect(bar, y, Math.round(barWidth * times / most), 7);
    });
    const footer = `${total} ${total === 1 ? 'CORRIDA' : 'CORRIDAS'}   ${seasonLabel(rankingSeason)}   SO PARTIDAS RANKEADAS`;
    ctxText(ctx, footer, STATS_LEFT, RANKING_PANEL.y + RANKING_PANEL.height - 14, COLOR.muted);
  }

  // Cor de uma estatística em que o jogador é o melhor ou o pior de todos (undefined nas outras).
  function rankColors(best = [], worst = []) {
    return key => (best.includes(key) ? BEST_COLOR : worst.includes(key) ? WORST_COLOR : undefined);
  }

  // Linhas de rótulo, valor e chave opcional (a da comparação de melhor e pior). Linha com `header` vira título da seção.
  function drawStatLines(ctx, lines, x, valueX, rankColor = () => undefined) {
    lines.forEach((line, i) => {
      if (!line) return;
      const y = STATS_TOP + i * STATS_LINE;
      if (line.header) { ctxText(ctx, line.header, x, y, COLOR.selected); return; }
      ctxText(ctx, line[0], x, y, COLOR.muted);
      ctxText(ctx, String(line[1]), valueX, y, rankColor(line[2]) ?? COLOR.text);
    });
  }

  const perRace = (total, races) => (races ? (total / races).toFixed(1) : '-');

  // Coluna da esquerda com o TOTAL e a MEDIA por corrida: linhas de rótulo, total, média e chave. A cor de melhor e pior vai
  // na média (nas linhas que só têm um número, como as sequências, vai nele).
  function drawTotalAndAverage(ctx, lines, rankColor, lineHeight = STATS_LINE) {
    ctxText(ctx, 'TOTAL', STATS_LEFT_VALUE, STATS_TOP, COLOR.muted);
    ctxText(ctx, 'MEDIA', STATS_LEFT_AVERAGE, STATS_TOP, COLOR.muted);
    lines.forEach((line, i) => {
      const y = STATS_TOP + i * lineHeight;
      if (line.header) { ctxText(ctx, line.header, STATS_LEFT, y, COLOR.selected); return; }
      const [label, total, average, key] = line, color = rankColor(key) ?? COLOR.text;
      ctxText(ctx, label, STATS_LEFT, y, COLOR.muted);
      ctxText(ctx, String(total), STATS_LEFT_VALUE, y, average === '' ? color : COLOR.text);
      ctxText(ctx, String(average), STATS_LEFT_AVERAGE, y, color);
    });
  }

  // Página COMBATE: tiro, armadilhas e liderança à esquerda; vítimas, carrascos e forma do abate à direita.
  function drawCombatStats(ctx, combat, best, worst) {
    const rankColor = rankColors(best, worst);
    if (!combat || (!combat.races && !combat.leadRaces)) {
      ['SEM DADOS DE COMBATE AINDA', 'CONTA A PARTIR DAS PROXIMAS CORRIDAS RANKEADAS'].forEach((text, i) =>
        ctxText(ctx, text, Math.round(VIEW.width / 2 - textWidth(text) / 2), STATS_TOP + 50 + i * 14, i ? COLOR.muted : COLOR.text));
      return;
    }
    const percent = (part, whole) => (whole ? `${Math.round(100 * part / whole)}%` : '-');
    const { races, leadRaces, favoriteWeapon } = combat;
    const favorite = favoriteWeapon ? fit(`${WEAPON_TYPES[favoriteWeapon.id]?.label ?? favoriteWeapon.id.toUpperCase()} ${favoriteWeapon.races}X`, STATS_RIGHT - STATS_LEFT_VALUE - 6) : '-';
    drawTotalAndAverage(ctx, [
      { header: 'TIRO E ABATES' },
      ['ABATES', combat.kills, perRace(combat.kills, races), 'kills'],
      ['ABATES QUALIFICADOS', combat.qualityKills ? combat.qualityKills.toFixed(1) : '-', combat.qualityKills ? perRace(combat.qualityKills, races) : '-', 'qualityKills'],
      ['DANO CAUSADO', combat.damage ?? '-', combat.damageAverage == null ? '-' : combat.damageAverage.toFixed(1), 'damage'],
      ['ABATES PARA TRAS', combat.kills ? `${combat.backKills ?? 0} (${percent(combat.backKills ?? 0, combat.kills)})` : '-', perRace(combat.backKills ?? 0, races), 'backKills'],
      ['MORTES', combat.deaths, perRace(combat.deaths, races), 'deaths'],
      ['ABATES POR MORTE', combat.deaths ? (combat.kills / combat.deaths).toFixed(2) : combat.kills ? 'INVICTO' : '-', '', 'killDeath'],
      ['MIRA', combat.shots ? `${combat.hits}/${combat.shots}` : '-', percent(combat.hits, combat.shots), 'accuracy'],
      ['ARMA FAVORITA', favorite, ''],
      ['ARMADILHAS SOLTAS', combat.trapsPlaced, perRace(combat.trapsPlaced, races), 'trapsPlaced'],
      ['PEGARAM ALGUEM', combat.trapsPlaced ? `${combat.trapsScored} (${percent(combat.trapsScored, combat.trapsPlaced)})` : '-', perRace(combat.trapsScored, races), 'trapsScored'],
      ['CAIU EM ARMADILHA', combat.caught, perRace(combat.caught, races), 'caught'],
      { header: 'LIDERANCA' },
      ['TEMPO NA FRENTE', leadRaces && combat.leadTime != null ? `${combat.leadTime} S` : '-', combat.leadAverage == null ? '-' : `${combat.leadAverage.toFixed(1)} S`, 'leadAverage'],
      ['PARTE DA CORRIDA', '', combat.leadShare == null ? '-' : `${combat.leadShare}%`, 'leadShare'],
      ['PERDEU A PONTA', leadRaces ? combat.leadLost : '-', perRace(combat.leadLost, leadRaces ? races : 0), 'leadLost'],
    ], rankColor, 11);                                 // 11 px entre as linhas para não bater no rodapé

    const people = list => [0, 1, 2].map(i => (list[i]
      ? [fit(list[i].name, STATS_RIGHT_VALUE - STATS_RIGHT + 40), `${list[i].count}X`]
      : i === 0 ? ['-', ''] : null));
    drawStatLines(ctx, [
      { header: 'VITIMAS FAVORITAS' }, ...people(combat.victims), null,
      { header: 'CARRASCOS' }, ...people(combat.killers),
      { header: 'FORMA DO ABATE' },
    ], STATS_RIGHT, STATS_RIGHT_VALUE + 60);
    const causes = KILL_CAUSE_LABELS.map(([id, label]) => `${label} ${combat.causes?.[id] ?? 0}`);
    ctxText(ctx, causes.slice(0, 3).join('   '), STATS_RIGHT, STATS_TOP + 10 * STATS_LINE, COLOR.text);
    ctxText(ctx, causes.slice(3).join('   '), STATS_RIGHT, STATS_TOP + 11 * STATS_LINE, COLOR.text);

    const streakY = STATS_TOP + 12 * STATS_LINE, longestY = streakY + STATS_LINE;
    ctxText(ctx, 'ABATE MAIS LONGO', STATS_RIGHT, longestY, COLOR.muted);
    ctxText(ctx, meters(combat.longestKill), STATS_RIGHT_VALUE + 100, longestY, rankColor('longestKill') ?? COLOR.text);
    ctxText(ctx, 'MAIOR SEQ. NA CORRIDA', STATS_RIGHT, streakY, COLOR.muted);
    ctxText(ctx, String(combat.killStreak ?? 0), STATS_RIGHT_VALUE + 100, streakY, rankColor('killStreak') ?? COLOR.text);

    const footer = `${races} ${races === 1 ? 'CORRIDA' : 'CORRIDAS'}   ${seasonLabel(rankingSeason)}   SO PARTIDAS RANKEADAS`;
    ctxText(ctx, footer, STATS_LEFT, RANKING_PANEL.y + RANKING_PANEL.height - 14, COLOR.muted);
  }

  const shortDay = day => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}` : '-');
  const centered = (ctx, text, middle, y, color, scale = 1) => ctxText(ctx, text, Math.round(middle - textWidth(text, scale) / 2), y, color, scale);

  function drawCarPortrait(ctx, car, middle, y) {
    const portrait = car && carPortrait(car);
    if (portrait) ctx.drawImage(portrait, Math.round(middle - CHAMPION_PORTRAIT.width / 2), y);
    else centered(ctx, 'CARRO SEM REGISTRO', middle, y + 48, COLOR.muted);
  }

  // O campeão de cada season, com o último carro que ele usou nela, e o resto do pódio. Clicar no cartão abre os títulos.
  function drawChampions(ctx) {
    panelBox(ctx, RANKING_PANEL);
    const champions = net.champions, middle = VIEW.width / 2;
    const message = net.status === 'offline' ? 'SERVIDOR NAO ENCONTRADO' : !champions ? 'CARREGANDO...' : champions.length ? '' : 'NENHUMA SEASON ENCERRADA AINDA';
    if (message) centered(ctx, message, middle, RANKING_PANEL.y + 104, COLOR.text);
    if (net.status === 'offline' || !champions) return;
    const selected = champions.find(champion => champion.season === titlesSeason);
    if (selected) return drawSeasonTitles(ctx, selected);
    championPage = Math.min(championPage, championPages() - 1);
    for (const card of championCards()) {
      const { champion, x, y, width, height } = card, center = x + width / 2;
      const hovered = Boolean(champion.titles) && inside(card, pointer.x, pointer.y);
      if (champion.titles) markClickable(card);
      chamferRect(ctx, card, 3, hovered ? COLOR.selected : COLOR.edge);
      chamferRect(ctx, { x: x + 1, y: y + 1, width: width - 2, height: height - 2 }, 2, COLOR.tileDark);
      centered(ctx, seasonName(champion.season), center, y + 8, hovered ? COLOR.selected : COLOR.muted);
      centered(ctx, champion.name, center, y + 22, MEDALS[0], 2);
      drawCarPortrait(ctx, champion.car, center, y + 38);
      centered(ctx, `DESEMPENHO ${champion.rating.toFixed(1)}`, center, y + 144, COLOR.text);
      (champion.podium ?? []).slice(1).forEach((entry, i) => centered(ctx, fit(`${i + 2}o ${entry.name}`, width - 12), center, y + 158 + i * 11, MEDALS[i + 1]));
      centered(ctx, `${shortDay(champion.start)} A ${shortDay(champion.end)}`, center, y + 182, COLOR.muted);
    }
    const season = net.season;
    if (champions.length) centered(ctx, 'CLIQUE NUMA SEASON PARA VER OS TITULOS', middle, CHAMPION_CARD.y + CHAMPION_CARD.height + 7, COLOR.muted);
    if (season) centered(ctx, `${seasonName(season.number)} EM ANDAMENTO   ${season.day} DE ${season.days} DIAS JOGADOS`, middle, CHAMPION_PREV.y + 5, COLOR.selected);
    if (championPages() > 1) {
      drawButton(ctx, CHAMPION_PREV, '<', inside(CHAMPION_PREV, pointer.x, pointer.y), { style: 'arrow' });
      drawButton(ctx, CHAMPION_NEXT, '>', inside(CHAMPION_NEXT, pointer.x, pointer.y), { style: 'arrow' });
    }
  }

  // Os títulos de uma season encerrada e quem ficou com cada um. Título que ninguém alcançou não aparece.
  function drawSeasonTitles(ctx, champion) {
    centered(ctx, `${seasonName(champion.season)}   ${shortDay(champion.start)} A ${shortDay(champion.end)}`, VIEW.width / 2, RANKING_PANEL.y + 40, COLOR.selected);
    const titles = champion.titles.filter(title => TITLES[title.id]);
    if (!titles.length) centered(ctx, 'NENHUM TITULO NESTA SEASON', VIEW.width / 2, RANKING_PANEL.y + 104, COLOR.text);
    const { x, y, width, height, gap } = SEASON_TITLE_ROW;
    titles.forEach((title, i) => {
      const { label, color, rule, value } = TITLES[title.id], top = y + i * (height + gap);
      chamferRect(ctx, { x, y: top, width, height }, 2, COLOR.tileDark);
      ctxText(ctx, label, x + 10, top + 10, color);
      ctxText(ctx, fit(title.name, 190), x + 130, top + 6, COLOR.text, 2);
      ctxText(ctx, rule, x + 340, top + 4, COLOR.muted);
      ctxText(ctx, value(title.value), x + 340, top + 16, COLOR.text);
    });
  }

  const rankingCells = row => [row.rating.toFixed(1), row.races, row.wins, row.average.toFixed(1), row.kills ?? '-', row.matches];

  // A tabela da season atual por cima de qualquer tela, enquanto a tecla ' está apertada.
  screen.drawSeasonRanking = ctx => {
    ctx.fillStyle = 'rgba(24, 10, 5, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panelBox(ctx, RANKING_PANEL);
    drawHeading(ctx, 'RANKING', RANKING_PANEL.x + 22, RANKING_PANEL.y + 12, { align: 'left' });
    const season = net.season ? `${seasonLabel(null)}   ${net.season.day}/${net.season.days} DIAS` : '';
    ctxText(ctx, season, RANKING_PANEL.x + RANKING_PANEL.width - 16 - textWidth(season), RANKING_PANEL.y + 18, COLOR.selected);
    drawPlayerTable(ctx, RANKING_COLUMNS, net.liveRanking, rankingCells, 'NENHUMA CORRIDA RANKEADA NESTA SEASON', true);
  };

  function drawRanking(ctx) {
    if (view === 'champions') drawChampions(ctx);
    else if (view === 'history') drawHistory(ctx);
    else if (view === 'stats') drawStats(ctx);
    else if (view === 'records') records.draw(ctx, pointer);
    else {
      panelBox(ctx, RANKING_PANEL);
      drawPlayerTable(ctx, RANKING_COLUMNS, sortedRanking(), rankingCells, rankingWeek || rankingSeason === 'all' ? 'NENHUMA CORRIDA RANKEADA AINDA' : `NENHUMA CORRIDA RANKEADA NA ${seasonLabel(rankingSeason)}`);
      drawRankingHint(ctx);
    }
    drawHeading(ctx, view === 'history' ? (viewingMatch ? 'PARTIDA' : selectedRace ? 'CORRIDA' : 'HISTORICO') : view === 'champions' && titlesSeason ? 'TITULOS' : RANKING_TITLES[view], RANKING_PANEL.x + 22, RANKING_PANEL.y + 12, { align: 'left' });
    for (const tab of RANKING_TABS) drawButton(ctx, tab, tab.label, inside(tab, pointer.x, pointer.y), { style: 'tab', active: tab.view === view });
    drawButton(ctx, RANKING_BACK, '< VOLTAR', inside(RANKING_BACK, pointer.x, pointer.y));
    drawPeriod(ctx);
    if (view === 'ranking') drawHelp(ctx);
  }

  // Botão "?" e, aberto por clique (outro clique fecha), o quadro que explica a pontuação.
  const helpLines = HELP_TEXT.flatMap(({ text, kind }) => kind === 'title'
    ? [{ text, kind }]
    : wrap(text, 80).map((line, i) => ({ text: i ? `   ${line}` : `- ${line}`, kind: 'item' })));
  function drawHelp(ctx) {
    const hovered = inside(HELP_BUTTON, pointer.x, pointer.y);
    markClickable(HELP_BUTTON);
    chamferRect(ctx, HELP_BUTTON, 3, hovered || helpOpen ? COLOR.selected : COLOR.rust);
    chamferRect(ctx, { x: HELP_BUTTON.x + 1, y: HELP_BUTTON.y + 1, width: HELP_BUTTON.width - 2, height: HELP_BUTTON.height - 2 }, 2, COLOR.tile);
    ctxText(ctx, '?', HELP_BUTTON.x + 6, HELP_BUTTON.y + 5, hovered || helpOpen ? COLOR.selected : COLOR.text);
    if (!helpOpen) return;
    const box = { ...HELP_PANEL, height: helpLines.length * HELP_LINE + 16 };
    panelBox(ctx, box);
    outline(ctx, box, COLOR.tooltipEdge);
    helpLines.forEach(({ text, kind }, i) => ctxText(ctx, text, box.x + 12, box.y + 9 + i * HELP_LINE, kind === 'title' ? COLOR.selected : COLOR.text));
  }

  // Quebra o texto em linhas de no máximo NOTES_WRAP caracteres.
  function wrap(text, limit = NOTES_WRAP) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      if (line && (line + ' ' + word).length > limit) { lines.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    return [...lines, line];
  }

  // Linhas já quebradas: { text, kind } com kind = title | item | cont | gap.
  const noteLines = PATCH_NOTES.flatMap(({ title, items }) => [
    { text: title, kind: 'title' },
    ...items.flatMap(item => wrap(item).map((text, i) => ({ text, kind: i ? 'cont' : 'item' }))),
    { text: '', kind: 'gap' },
  ]);
  const notesMax = () => Math.max(0, noteLines.length * NOTES_LINE - NOTES_VIEW.height);

  function drawNotes(ctx) {
    panelBox(ctx, NOTES_PANEL);
    drawHeading(ctx, 'PATCH NOTES', NOTES_PANEL.x + 22, NOTES_PANEL.y + 12, { align: 'left' });
    ctxText(ctx, 'VERSAO 3   (RODA DO MOUSE ROLA)', NOTES_PANEL.x + 22, NOTES_PANEL.y + 34, COLOR.muted);
    ctx.save();
    ctx.beginPath();
    ctx.rect(NOTES_VIEW.x, NOTES_VIEW.y, NOTES_VIEW.width, NOTES_VIEW.height);
    ctx.clip();
    noteLines.forEach(({ text, kind }, i) => {
      const y = NOTES_VIEW.y + i * NOTES_LINE - notesScroll;
      if (y < NOTES_VIEW.y - NOTES_LINE || y > NOTES_VIEW.y + NOTES_VIEW.height) return;
      if (kind === 'title') ctxText(ctx, text, NOTES_VIEW.x, y, COLOR.selected);
      else if (kind === 'item') { ctxText(ctx, '-', NOTES_VIEW.x + 4, y, COLOR.ember); ctxText(ctx, text, NOTES_VIEW.x + 16, y, COLOR.text); }
      else if (kind === 'cont') ctxText(ctx, text, NOTES_VIEW.x + 16, y, COLOR.text);
    });
    ctx.restore();
    if (notesMax() > 0) {   // barra de rolagem
      const trackHeight = NOTES_VIEW.height, thumb = Math.max(16, trackHeight * NOTES_VIEW.height / (noteLines.length * NOTES_LINE));
      ctx.fillStyle = COLOR.rust;
      ctx.fillRect(NOTES_VIEW.x + NOTES_VIEW.width + 4, NOTES_VIEW.y + (trackHeight - thumb) * notesScroll / notesMax(), 3, thumb);
    }
    drawButton(ctx, NOTES_BACK, '< VOLTAR', inside(NOTES_BACK, pointer.x, pointer.y));
  }

  const pages = { main: drawMain, settings: drawSettings, controls: drawControls, ranking: drawRanking, notes: drawNotes };
  screen.draw = ctx => pages[page](ctx);
  screen.update = () => {
    if (!queued) return;
    queued();
    queued = null;
  };
  screen.open = () => {
    screen.isOpen = true;
    page = 'main';
  };
  return screen;
}
