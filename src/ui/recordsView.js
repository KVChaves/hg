// Aba RECORDES do ranking: o livro dos recordes do jogo (todas as seasons) e os donos dos títulos da season.

import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { biomeLabel } from '../world/biomes/index.js';
import { COLOR, drawButton, drawRowStripe, drawRule, inside, markClickable, panelBox } from './panelKit.js';
import { TITLES } from './titles.js';
import { seasonName } from '../game/seasonNames.js';

const PAGES = [
  { page: 'records', label: 'RECORDES', x: 46, y: 62, width: 70, height: 16 },
  { page: 'titles', label: 'TITULOS', x: 119, y: 62, width: 62, height: 16 },
];
const TOP = 86, ROW = 14, TITLE_ROW = 21;
const FOOTER_X = 46;
const OWN_COLOR = '#6fe070';                          // o nome de quem está olhando
const TITLE_COLUMNS = { title: 46, rule: 160, holder: 336, value: 430 };
// Recordes em duas colunas: combate e campeões à esquerda, pilotagem e chegada à direita. `value` e `holder` contam do começo da coluna.
const RECORD_COLUMNS = [42, 326], RECORD = { value: 154, holder: 204, width: 282 };

const seconds = v => `${v.toFixed(2)} S`;
const plain = v => String(v);
const percent = v => `${(v * 100).toFixed(1)}%`;
// Por coluna, na ordem em que aparecem: id (o do servidor), nome e formato da marca.
const RECORDS = [
  [
    ['kills', 'ABATES NUMA CORRIDA', plain], ['killStreak', 'SEQUENCIA DE ABATES', plain], ['longestKill', 'ABATE MAIS DISTANTE', v => `${v} M`],
    ['shots', 'TIROS NUMA CORRIDA', plain], ['trapsScored', 'ACERTOS DE ARMADILHA', plain], ['deaths', 'MORTES NUMA CORRIDA', plain],
    ['caught', 'CAIU EM ARMADILHAS', plain], ['seasons', 'SEASONS VENCIDAS', plain], ['rating', 'DESEMPENHO DE CAMPEAO', v => v.toFixed(1)],
    ['mvpScore', 'DESEMPENHO DE MVP', v => v.toFixed(1)],
    ['seasonKills', 'ABATES NA SEASON', plain], ['seasonKd', 'ABATES/MORTE NA SEASON', v => v.toFixed(2)], ['seasonAim', 'MIRA NA SEASON', percent],
  ],
  [
    ['damage', 'DANO NUMA CORRIDA', plain], ['drift', 'DRIFT MAIS LONGO', seconds], ['air', 'MAIOR VOO', seconds], ['topSpeed', 'VELOCIDADE MAXIMA', v => `${v} KM/H`],
    ['finishHealth', 'VITORIA POR UM FIO', v => `${Math.ceil(v * 100)}%`], ['closest', 'CHEGADA MAIS APERTADA', seconds],
    ['widest', 'MAIOR VANTAGEM', seconds], ['winStreak', 'VITORIAS SEGUIDAS', plain], ['podiumStreak', 'PODIOS SEGUIDOS', plain],
    ['dayWins', 'VITORIAS NUM SO DIA', plain], ['matchWins', 'VITORIAS NUMA PARTIDA', plain],
    ['seasonWins', 'VITORIAS NA SEASON', plain], ['seasonLead', 'NA FRENTE NA SEASON', percent],
  ],
];

// Nome e formato de cada recorde pelo id do servidor; o aviso de recorde quebrado usa o mesmo.
export const RECORD_INFO = Object.fromEntries(RECORDS.flat().map(([id, label, format]) => [id, { label, format }]));

const day = at => (at ? `${at.slice(8, 10)}/${at.slice(5, 7)}` : '');
const fit = (text, width) => {
  while (text.length > 1 && textWidth(text) > width) text = text.slice(0, -1);
  return text;
};

// `panel`: o quadro do ranking; `getName`: o nome de quem está olhando; `onPlayer`: clicar numa linha com dono abre as estatísticas dele.
export function createRecordsView({ net, panel, getName, onPlayer }) {
  let page = 'records', pointer = { x: -1, y: -1 };
  const nameColor = name => (name.toLowerCase() === getName().toLowerCase() ? OWN_COLOR : COLOR.text);

  // As linhas da página atual, cada uma com a caixa onde é desenhada: o clique e o desenho usam as mesmas.
  function lines() {
    const data = net.records;
    if (!data) return [];
    const full = (i, height) => ({ x: panel.x + 8, y: TOP + 14 + i * height, width: panel.width - 16, height });
    if (page === 'titles') {
      return Object.keys(TITLES).map((id, i) => ({ ...data.titles.find(title => title.id === id), id, box: full(i, TITLE_ROW) }));
    }
    const found = [...data.race, ...data.career, ...data.track];
    return RECORDS.flatMap((column, side) => column.map(([id, label, format], i) => ({
      ...found.find(row => row.id === id), id, label, format, index: i,
      box: { x: RECORD_COLUMNS[side] - 4, y: TOP + 14 + i * ROW, width: RECORD.width, height: ROW },
    })));
  }

  function click(x, y) {
    const tab = PAGES.find(box => inside(box, x, y));
    if (tab) { page = tab.page; return; }
    const line = lines().find(row => row.name && inside(row.box, x, y));
    if (line) onPlayer(line.name);
  }

  function drawStripe(ctx, line, i) {
    if (line.name) markClickable(line.box);
    drawRowStripe(ctx, line.box, i, Boolean(line.name) && inside(line.box, pointer.x, pointer.y));
  }

  function drawTitles(ctx) {
    const { title, rule, holder, value } = TITLE_COLUMNS;
    [['TITULO', title], ['COMO GANHAR', rule], ['DONO', holder], ['MARCA', value]].forEach(([label, x]) => ctxText(ctx, label, x, TOP, COLOR.muted));
    lines().forEach((line, i) => {
      const info = TITLES[line.id], y = line.box.y + 8;
      drawStripe(ctx, line, i);
      ctxText(ctx, info.label, title, y, info.color);
      ctxText(ctx, info.rule, rule, y, COLOR.muted);
      ctxText(ctx, line.name ?? 'SEM DONO', holder, y, line.name ? nameColor(line.name) : COLOR.muted);
      if (line.name) ctxText(ctx, info.value(line.value), value, y, COLOR.selected);
    });
  }

  function drawRecords(ctx) {
    for (const x of RECORD_COLUMNS) {
      ctxText(ctx, 'RECORDE', x, TOP, COLOR.muted);
      ctxText(ctx, 'MARCA', x + RECORD.value, TOP, COLOR.muted);
      ctxText(ctx, 'DONO', x + RECORD.holder, TOP, COLOR.muted);
    }
    lines().forEach(line => {
      const x = line.box.x + 4, y = line.box.y + 4;
      drawStripe(ctx, line, line.index);
      ctxText(ctx, line.label, x, y, line.name ? COLOR.text : COLOR.muted);
      ctxText(ctx, line.name ? line.format(line.value) : '-', x + RECORD.value, y, line.name ? COLOR.selected : COLOR.muted);
      if (line.name) ctxText(ctx, fit(line.name, RECORD.width - RECORD.holder - 6), x + RECORD.holder, y, nameColor(line.name));
    });
  }

  // Com o mouse sobre um recorde, o rodapé conta quando e onde ele foi feito.
  function footer() {
    if (page === 'titles') return `${net.records.season === 'all' ? 'GERAL: OS TITULOS SAO DE CADA SEASON' : seasonName(net.records.season)}   MINIMO DE 10 CORRIDAS (LIDER: 5, MVP: 30)`;
    const line = lines().find(row => row.name && inside(row.box, pointer.x, pointer.y));
    const detail = line && [line.season && seasonName(line.season), day(line.at), line.biome && biomeLabel(line.biome), line.other && `${line.name} X ${line.other}`];
    return detail?.filter(Boolean).join('   ') || 'RECORDES DE TODAS AS SEASONS, SO PARTIDAS RANKEADAS';
  }

  function draw(ctx, at) {
    pointer = at;
    panelBox(ctx, panel);
    for (const box of PAGES) drawButton(ctx, box, box.label, inside(box, pointer.x, pointer.y), { style: 'tab', active: box.page === page });
    drawRule(ctx, panel.x + 8, TOP - 5, panel.width - 16);
    if (net.status === 'offline' || !net.records) {
      const message = net.status === 'offline' ? 'SERVIDOR NAO ENCONTRADO' : 'CARREGANDO...';
      ctxText(ctx, message, Math.round(VIEW.width / 2 - textWidth(message) / 2), TOP + 80, COLOR.text);
      return;
    }
    if (page === 'titles') drawTitles(ctx);
    else drawRecords(ctx);
    ctxText(ctx, footer(), FOOTER_X, panel.y + panel.height - 12, COLOR.muted);
  }

  return { click, draw, page: () => page };
}
