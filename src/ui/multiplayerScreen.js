import { MAX_RACERS, VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { ARENA_DEFAULTS, ARENA_FIELDS, isArenaRoom } from '../game/arenaRules.js';
import { createNameField } from './nameField.js';
import { ROOM_NAME_LENGTH } from '../net/roomClient.js';
import { COLOR, drawButton, drawHeading, drawRowStripe, drawRule, inside, panelBox, pointerOnStage } from './panelKit.js';
import { createTextPrompt } from './textPrompt.js';
import { drawTitleLine, titleLines } from './titles.js';

// Multiplayer: lista de salas e, dentro de uma sala, os corredores e a configuração do admin.

const PANEL = { x: 60, y: 24, width: 520, height: 312 };
const NAME_BOX = { x: 80, y: 62, width: 150, height: 28 };
const CREATE = { x: 420, y: 64, width: 140, height: 26 };
const BACK = { x: 245, y: 300, width: 150, height: 26 };
const ROOM_ROW = { top: 122, height: 26, count: 6 };
const JOIN_X = 484, JOIN_WIDTH = 76, WATCH_X = 398, WATCH_WIDTH = 80;
const ROOM_PROMPT = { x: 150, y: 70, width: 340, height: 200 };

// Dentro da sala: pilotos à esquerda, regras à direita e as ações no rodapé.
const MODE_Y = PANEL.y + 31, SECTION_Y = 71;
const PILOTS = { x: 74, width: 240 }, RULES = { x: 326, width: 240 };
const ROSTER = { x: PILOTS.x + 6, top: 85, height: 22 };
// Quem tem mais títulos ganha uma linha mais alta e as outras encolhem o que faltar. A largura deixa livre o EXPULSAR.
const ROSTER_SPACE = 181, TITLE_LINE = 9, TITLE_WIDTH = 146;
const KICK = { x: 250, width: 62, height: 20 };
const RULE_ROW = { top: 85, height: 24 };
const ARROW = 22, VALUE_WIDTH = 60, ARROW_X = RULES.x + RULES.width - ARROW * 2 - VALUE_WIDTH - 2;
const NOTE_Y = 244, FOOTER_Y = 270;
const LEAVE = { x: PILOTS.x, y: 296, width: 120, height: 28 };
const GARAGE = { x: 204, y: 296, width: 120, height: 28 };
const START = { x: 366, y: 296, width: 200, height: 28 };

// Cada regra da sala vira uma linha "NOME  < valor >": `show` escreve o valor e `change` diz o que muda com a seta.
const numberRule = (key, label) => ({ label, show: ({ config }) => String(config[key]), change: ({ config }, step) => ({ [key]: config[key] + step }) });   // o servidor limita ao que cabe na sala
const switchRule = (key, label, isOn) => ({ label, show: ({ config }) => (isOn(config) ? 'SIM' : 'NAO'), change: ({ config }) => ({ [key]: !isOn(config) }) });
const optionRule = ({ key, label, options, show }) => {
  const valueOf = ({ config }) => config[key] ?? ARENA_DEFAULTS[key];
  return {
    label, show: room => show(valueOf(room)),
    change: (room, step) => ({ [key]: options[(options.indexOf(valueOf(room)) + step + options.length) % options.length] }),
  };
};
const BOTS = numberRule('bots', 'BOTS');
const BACK_SHOTS = switchRule('backShots', 'ATIRAR PARA TRAS', config => config.backShots !== false);   // vem ligado
const RACE_RULES = [
  BOTS,
  numberRule('races', 'CORRIDAS'),
  BACK_SHOTS,
  switchRule('weaponDraft', 'SORTEIO DE ARMAS', config => config.weaponDraft === true),               // só vale ligado de verdade
  switchRule('ranked', 'RANKEADA', config => config.ranked !== false),
];
const ARENA_RULES = [BOTS, ...ARENA_FIELDS.map(optionRule), BACK_SHOTS];   // o Coliseu não tem ranking nem sorteio de armas
const rulesOf = room => (isArenaRoom(room) ? ARENA_RULES : RACE_RULES);

const centered = (ctx, text, y, color, scale = 1) => ctxText(ctx, text, Math.round(VIEW.width / 2 - textWidth(text, scale) / 2), y, color, scale);

export function createMultiplayerScreen({ stage, net, getName, setName, onBack, onGarage, isWaiting, watchStatus, onStopWatching }) {
  const screen = { isOpen: false };
  let pointer = { x: -1, y: -1 }, queued = null;

  const nameField = createNameField({ box: NAME_BOX, getName, setName: name => { setName(name); net.setName(name); } });

  const roomPrompt = createTextPrompt({
    box: ROOM_PROMPT, title: 'NOME DA SALA', confirmLabel: 'CRIAR', maxLength: ROOM_NAME_LENGTH, allowEmpty: true,
    isActive: () => screen.isOpen,
    choices: [{ id: 'race', label: 'CORRIDA NORMAL' }, { id: 'arena', label: 'ARENA COLISEU' }],
    onConfirm: (name, mode) => net.create(name, mode),
  });

  const joinButton = index => ({ x: JOIN_X, y: ROOM_ROW.top + index * ROOM_ROW.height + 2, width: JOIN_WIDTH, height: ROOM_ROW.height - 6 });
  const watchButton = index => ({ ...joinButton(index), x: WATCH_X, width: WATCH_WIDTH });
  // Onde fica cada linha da lista de pilotos.
  function rosterRows(room) {
    const rows = Array.from({ length: MAX_RACERS }, (_, i) => {
      const lines = titleLines(room.players[i]?.awards, TITLE_WIDTH);
      return { lines, height: lines.length ? Math.max(ROSTER.height, 12 + lines.length * TITLE_LINE) : 0 };
    });
    const tall = rows.filter(row => row.height);
    const rest = Math.min(ROSTER.height, Math.floor((ROSTER_SPACE - tall.reduce((sum, row) => sum + row.height, 0)) / (MAX_RACERS - tall.length)));
    let top = ROSTER.top;
    for (const row of rows) {
      row.height ||= rest;
      row.top = top;
      top += row.height;
    }
    return rows;
  }
  const kickButton = (room, index) => {
    const { top, height } = rosterRows(room)[index], button = Math.min(KICK.height, height - 2);
    return { ...KICK, y: top + Math.floor((height - button) / 2), height: button };
  };
  const ruleArrows = room => rulesOf(room).flatMap((rule, row) => {
    const y = RULE_ROW.top + row * RULE_ROW.height + 1;
    return [
      { rule, step: -1, label: '<', x: ARROW_X, y, width: ARROW, height: 20 },
      { rule, step: 1, label: '>', x: ARROW_X + ARROW + VALUE_WIDTH, y, width: ARROW, height: 20 },
    ];
  });

  const isOpenRoomFull = room => room.players >= MAX_RACERS;

  function clickBrowse(x, y) {
    if (nameField.click(x, y)) return;
    if (inside(BACK, x, y)) { queued = () => { screen.isOpen = false; onBack(); }; return; }
    if (net.status !== 'online') return;
    if (inside(CREATE, x, y)) { roomPrompt.open({ emptyHint: `EM BRANCO FICA SALA DE ${getName()}` }); return; }
    net.rooms.slice(0, ROOM_ROW.count).forEach((room, i) => {
      if (inside(joinButton(i), x, y) && !isOpenRoomFull(room)) net.join(room.id);
      if (inside(watchButton(i), x, y) && room.phase === 'playing') net.watch(room.id);
    });
  }

  function clickRoom(x, y) {
    const { room } = net;
    if (net.watching) {
      if (inside(LEAVE, x, y)) queued = onStopWatching;
      return;
    }
    if (inside(LEAVE, x, y)) { net.leave(); return; }
    if (inside(GARAGE, x, y)) { queued = () => { screen.isOpen = false; onGarage(); }; return; }   // a sala continua aberta
    if (!net.isAdmin) return;
    if (inside(START, x, y)) { net.start(); return; }
    const arrow = ruleArrows(room).find(candidate => inside(candidate, x, y));
    if (arrow) { net.configure(arrow.rule.change(room, arrow.step)); return; }
    room.players.forEach((player, i) => {
      if (player.id !== net.id && inside(kickButton(room, i), x, y)) net.kick(player.id);
    });
    // Expulsar um bot libera a vaga; os bots são iguais na lista, então sai um deles.
    for (let i = room.players.length; i < room.players.length + room.config.bots; i++) {
      if (inside(kickButton(room, i), x, y)) { net.configure({ bots: room.config.bots - 1 }); return; }
    }
  }

  addEventListener('mousemove', e => { if (screen.isOpen) pointer = pointerOnStage(e, stage); });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if (roomPrompt.isOpen()) roomPrompt.click(x, y);
    else if (net.room) clickRoom(x, y);
    else clickBrowse(x, y);
  });

  screen.open = notice => {
    roomPrompt.cancel();
    screen.isOpen = true;
    if (notice) net.notice = notice;
    net.connect(() => net.setName(getName()));
  };
  screen.close = () => { screen.isOpen = false; };
  screen.isTyping = () => nameField.isEditing() || roomPrompt.isOpen();
  screen.update = () => {
    if (!queued) return;
    queued();
    queued = null;
  };

  function drawNotice(ctx, y) {
    if (net.notice) centered(ctx, net.notice, y, COLOR.danger);
  }

  function drawBrowse(ctx) {
    drawHeading(ctx, 'MULTIPLAYER', VIEW.width / 2, PANEL.y + 12);
    nameField.draw(ctx, pointer);
    if (net.status === 'online') drawButton(ctx, CREATE, 'CRIAR SALA', inside(CREATE, pointer.x, pointer.y), 'primary');
    else if (net.status === 'connecting') ctxText(ctx, 'CONECTANDO...', CREATE.x, CREATE.y + 9, COLOR.muted);

    ctxText(ctx, 'SALAS ABERTAS', PANEL.x + 20, ROOM_ROW.top - 14, COLOR.muted);
    drawRule(ctx, PANEL.x + 14, ROOM_ROW.top - 4, PANEL.width - 28);
    if (!net.rooms.length && net.status === 'online') centered(ctx, 'NENHUMA SALA. CRIE A SUA!', ROOM_ROW.top + 50, COLOR.text);
    net.rooms.slice(0, ROOM_ROW.count).forEach((room, i) => {
      const y = ROOM_ROW.top + i * ROOM_ROW.height + 7, button = joinButton(i), full = isOpenRoomFull(room);
      const row = { x: PANEL.x + 14, y: ROOM_ROW.top + i * ROOM_ROW.height, width: PANEL.width - 28, height: ROOM_ROW.height - 2 };
      const rowHovered = inside(row, pointer.x, pointer.y) && (!full || room.phase === 'playing');
      drawRowStripe(ctx, row, i, rowHovered);
      ctxText(ctx, room.name, PANEL.x + 20, y, COLOR.text);
      ctxText(ctx, `${room.players}/${room.cars}`, PANEL.x + 300, y, full ? COLOR.danger : COLOR.muted);
      if (room.mode === 'arena') ctxText(ctx, 'COLISEU', PANEL.x + 232, y, '#f0a040');
      const watch = watchButton(i);                  // partida em andamento: dá para assistir, mesmo com a sala cheia
      if (room.phase === 'playing') drawButton(ctx, watch, 'ASSISTIR', inside(watch, pointer.x, pointer.y), { quiet: !rowHovered });
      if (full) ctxText(ctx, 'CHEIA', button.x + 20, y, COLOR.danger);
      else drawButton(ctx, button, 'ENTRAR', inside(button, pointer.x, pointer.y), { quiet: !rowHovered });
    });
    drawNotice(ctx, BACK.y - 16);
    drawButton(ctx, BACK, '< MENU', inside(BACK, pointer.x, pointer.y));
  }

  function drawRoster(ctx, room) {
    const rows = rosterRows(room);
    for (let i = 0; i < MAX_RACERS; i++) {
      const { top, height, lines } = rows[i], player = room.players[i], kick = kickButton(room, i);
      const y = top + Math.floor((height - 8) / 2), nameY = lines.length ? top + 3 : y;
      const isBot = !player && i < room.players.length + room.config.bots;
      drawRowStripe(ctx, { x: PILOTS.x, y: top, width: PILOTS.width, height: height - 1 }, i);
      ctxText(ctx, `${i + 1}.`, ROSTER.x, y, COLOR.muted);
      if (player) {
        ctxText(ctx, player.name, ROSTER.x + 24, nameY, player.id === net.id ? COLOR.selected : COLOR.text);   // com título, o nome sobe
        lines.forEach((line, k) => drawTitleLine(ctx, line, ROSTER.x + 24, top + 13 + k * TITLE_LINE));
        if (player.id === room.hostId) ctxText(ctx, 'ADMIN', ROSTER.x + 110, nameY, COLOR.selected);
        if (player.leader) drawCrownIcon(ctx, ROSTER.x + 150, nameY - 1);
        if (net.isAdmin && player.id !== net.id) drawButton(ctx, kick, 'EXPULSAR', inside(kick, pointer.x, pointer.y), { style: 'danger', quiet: true });
      } else {
        ctxText(ctx, isBot ? 'BOT' : 'VAGA LIVRE', ROSTER.x + 24, y, COLOR.muted);
        if (isBot && net.isAdmin) drawButton(ctx, kick, 'EXPULSAR', inside(kick, pointer.x, pointer.y), { style: 'danger', quiet: true });
      }
    }
  }

  // Coroa pequena (pixels): o líder da season aparece com ela na lista.
  function drawCrownIcon(ctx, x, y) {
    ctx.fillStyle = '#f0c030';
    for (const [dx, dy, w, h] of [[0, 2, 1, 5], [3, 0, 1, 7], [6, 2, 1, 5], [9, 0, 1, 7], [12, 2, 1, 5], [0, 6, 13, 3]]) ctx.fillRect(x + dx, y + dy, w, h);
    ctx.fillStyle = '#e84a40'; ctx.fillRect(x + 5, y + 6, 3, 1);
  }

  function drawSection(ctx, { x, width }, title, detail = '') {
    ctxText(ctx, title, x + 6, SECTION_Y, COLOR.muted);
    if (detail) ctxText(ctx, detail, x + width - textWidth(detail) - 2, SECTION_Y, COLOR.muted);
    drawRule(ctx, x, SECTION_Y + 10, width);
  }

  // As setas só aparecem para o admin; os demais veem os mesmos valores, no mesmo lugar.
  function drawRules(ctx, room) {
    rulesOf(room).forEach((rule, row) => {
      const top = RULE_ROW.top + row * RULE_ROW.height, value = rule.show(room);
      drawRowStripe(ctx, { x: RULES.x, y: top, width: RULES.width, height: RULE_ROW.height - 2 }, row);
      ctxText(ctx, rule.label, RULES.x + 6, top + 7, COLOR.text);
      ctxText(ctx, value, ARROW_X + ARROW + Math.round((VALUE_WIDTH - textWidth(value)) / 2), top + 7, COLOR.selected);
    });
    if (net.isAdmin) for (const arrow of ruleArrows(room)) drawButton(ctx, arrow, arrow.label, inside(arrow, pointer.x, pointer.y));
  }

  // Embaixo das regras: se a partida vale para o ranking (ou, no Coliseu, o que muda nele).
  function drawNote(ctx, room) {
    const note = (text, color, line = 0) => ctxText(ctx, text, RULES.x + 6, NOTE_Y + line * 11, color);
    if (isArenaRoom(room)) {
      note('CARRO BASE: SO A ARMA CONTA', '#f0a040');
      note('SEM RANKING', COLOR.muted, 1);
      return;
    }
    const ranked = room.ranked ?? { ok: true };
    const reasons = { bots: 'COM BOTS', disabled: 'DESATIVADA PELO ADMIN' };
    if (ranked.ok) note('PARTIDA RANKEADA', COLOR.selected);
    else note(`SEM RANKING: ${reasons[ranked.reason] ?? `MENOS DE ${ranked.min ?? 3} JOGADORES`}`, COLOR.muted);
  }

  function drawFooter(ctx) {
    drawRule(ctx, PANEL.x + 14, FOOTER_Y + 14, PANEL.width - 28);
    drawButton(ctx, LEAVE, 'SAIR DA SALA', inside(LEAVE, pointer.x, pointer.y), 'danger');
    drawButton(ctx, GARAGE, 'GARAGEM', inside(GARAGE, pointer.x, pointer.y));
    const status = (text, color, y) => ctxText(ctx, text, START.x + Math.round((START.width - textWidth(text)) / 2), y, color);
    if (isWaiting()) {                                 // ocupa o lugar do botão INICIAR, que não aparece enquanto espera
      status('PARTIDA EM ANDAMENTO', COLOR.selected, START.y + 5);
      status('VOCE ENTRA QUANDO ELA ACABAR', COLOR.text, START.y + 17);
    } else if (net.isAdmin) drawButton(ctx, START, 'INICIAR PARTIDA', inside(START, pointer.x, pointer.y), 'primary');
    else status('AGUARDANDO O ADMIN', COLOR.muted, START.y + 11);
  }

  function drawRoom(ctx, room) {
    drawHeading(ctx, room.name, VIEW.width / 2, PANEL.y + 12);
    if (net.status === 'reconnecting') centered(ctx, 'RECONECTANDO...', MODE_Y, COLOR.selected);
    else if (isArenaRoom(room)) centered(ctx, 'ARENA COLISEU', MODE_Y, '#f0a040');
    else centered(ctx, 'CORRIDA NORMAL', MODE_Y, COLOR.muted);
    const { players, config } = room;
    drawSection(ctx, PILOTS, 'PILOTOS', `${players.length + config.bots}/${MAX_RACERS}`);
    drawSection(ctx, RULES, 'REGRAS', net.isAdmin ? '' : 'SO O ADMIN MUDA');
    drawRoster(ctx, room);
    drawRules(ctx, room);
    drawNote(ctx, room);
    drawFooter(ctx);
  }

  // Assistindo, entre uma corrida e outra: quem está jogando e o que se espera.
  function drawWatching(ctx, room) {
    drawHeading(ctx, room.name, VIEW.width / 2, PANEL.y + 12);
    centered(ctx, 'ASSISTINDO', MODE_Y, COLOR.selected);
    const names = [...room.players.map(player => player.name), ...Array(room.config.bots).fill('BOT')];
    names.forEach((name, i) => centered(ctx, name, SECTION_Y + i * 20, COLOR.text));
    centered(ctx, watchStatus(), NOTE_Y, COLOR.muted);
    drawRule(ctx, PANEL.x + 14, FOOTER_Y + 14, PANEL.width - 28);
    drawButton(ctx, LEAVE, 'PARAR', inside(LEAVE, pointer.x, pointer.y), 'danger');
  }

  screen.draw = ctx => {
    panelBox(ctx, PANEL);
    if (roomPrompt.isOpen()) { roomPrompt.draw(ctx, pointer); return; }
    const { room } = net;
    if (!room) { drawBrowse(ctx); return; }
    if (net.watching) drawWatching(ctx, room);
    else drawRoom(ctx, room);
  };
  return screen;
}
