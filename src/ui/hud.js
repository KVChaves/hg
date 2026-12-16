import { CHRISTMAS } from '../game/holidays.js';
import { drawChristmasOverlay } from './christmasOverlay.js';
import { SLIPSTREAM_KMH, VIEW } from '../config.js';
import { ARENA_FIELDS } from '../game/arenaRules.js';
import { drawStartLights } from './uiArt.js';
import { drawCrosshair } from './crosshair.js';
import { drawPowerIcons } from './powerIcons.js';
import { paintHelpIcon } from '../art/roadsideCrew.js';
import { ctxText, textWidth } from '../art/font.js';
import { bayer, hash } from '../art/shade.js';
import { clearClickable } from './panelKit.js';
import { TOUCH } from '../core/touchMode.js';
import { loadPng, pngNow } from '../cabin/pngPixels.js';
import { drawHunterMarks, drawRacerNames } from './racerNames.js';
import { createArenaBar } from './arenaBar.js';

// Elementos de tela: mãos e arma (ver hands.js), mira e avisos.

const CENTER_X = VIEW.width / 2, CENTER_Y = VIEW.height / 2;

const SLIPSTREAM_MIN_SHOWN = 0.08, SLIPSTREAM_STREAKS = 26, SLIPSTREAM_CENTER_Y = 145, SLIPSTREAM_TOP = 62, SLIPSTREAM_BOTTOM = 228;
const TOP_MESSAGE_X = 275, TOP_MESSAGE_Y = 32;       // abaixo do título dos feitos, ainda no teto da cabine
const SUPPLY_ICON = 26, SUPPLY_BIG_COUNT = 4;       // com mais ganhos que isto, a letra fica pequena para não cobrir o placar
const SUPPLY_ICON_GAP = 1, SUPPLY_GAP = 8;
const WRONG_WAY_BLINK = 5;                           // meias-piscadas por segundo do aviso de contramão
const BURN_FLAMES = 34, BURN_FLAME_HEIGHT = 46, BURN_FRAMES = 12;   // chamas no pé da tela com o carro pegando fogo
const BURN_COLORS = ['#7a1808', '#d83a10', '#ff8a20', '#ffd060'];
const FIRE_SPRITE = 'assets/fx/fire.png', SPEED_LINE_SPRITE = 'assets/fx/speed-line.png';
loadPng(FIRE_SPRITE).catch(() => {});
loadPng(SPEED_LINE_SPRITE).catch(() => {});

function centered(ctx, text, y, color, scale = 1) {
  const x = Math.round(CENTER_X - textWidth(text, scale) / 2);
  ctxText(ctx, text, x + 1, y + 1, '#000000', scale);
  ctxText(ctx, text, x, y, color, scale);
}

const supplyIcons = new Map();                       // cada ícone é pintado uma vez só

function supplyIcon(item) {
  const key = item.slot?.type.id ?? item.type?.id ?? item.id;
  if (!supplyIcons.has(key)) supplyIcons.set(key, paintHelpIcon(item));
  return supplyIcons.get(key);
}

// O que o jogador acabou de ganhar, em linha: ícone do item e a quantidade ao lado.
function drawSupplies(ctx, gains) {
  const scale = gains.length > SUPPLY_BIG_COUNT ? 1 : 2;
  const widths = gains.map(({ text }) => SUPPLY_ICON + SUPPLY_ICON_GAP + textWidth(text, scale));
  const total = widths.reduce((sum, width) => sum + width, SUPPLY_GAP * (gains.length - 1));
  let x = Math.round(TOP_MESSAGE_X - total / 2);
  const textY = TOP_MESSAGE_Y + (scale === 1 ? 4 : 0), iconY = TOP_MESSAGE_Y - 6;
  gains.forEach(({ item, text }, i) => {
    ctx.drawImage(supplyIcon(item), x, iconY);
    const textX = x + SUPPLY_ICON + SUPPLY_ICON_GAP;
    ctxText(ctx, text, textX + 1, textY + 1, '#000000', scale);
    ctxText(ctx, text, textX, textY, '#6fe070', scale);
    x += widths[i] + SUPPLY_GAP;
  });
}

export const GRID_PORTRAIT = { width: 76, height: 38 };

// Pop-up antes da contagem: os carros da corrida na ordem de largada, duas colunas como as duas filas do grid.
// Linhas do melhor do mapa: [texto, cor]. Vazio se ninguém venceu nele ainda.
function mapBestLines(best) {
  if (!best?.wins) return [];
  const names = entry => entry.names.join(' E ').toUpperCase();
  return [
    [`MAIS VITORIAS NESTE MAPA: ${names(best.wins)} (${best.wins.value})`, '#ffe9a0'],
    [`MAIOR % DE VITORIA: ${names(best.rate)} (${best.rate.value}%)`, '#80e0ff'],
  ];
}

export const clockText = seconds => `${Math.floor(Math.ceil(seconds) / 60)}:${String(Math.ceil(seconds) % 60).padStart(2, '0')}`;

// As regras do combate, no lugar do melhor do mapa: [texto, cor].
const arenaLines = rules => [
  [ARENA_FIELDS.map(({ key, label, show }) => `${label}: ${show(rules[key])}`).join('   '), '#ffe9a0'],
  ['CARRO DE FABRICA, SEM PECAS E ITENS. SO A ARMA CONTA.', '#80e0ff'],
];
const ARENA_ENDINGS = { kills: 'META DE ABATES ALCANCADA', lives: 'ULTIMO DE PE', time: 'TEMPO ESGOTADO' };

function drawIntroPopup(ctx, timeLeft, grid, portraitOf, best, rules = null) {
  const w = 440, rowH = GRID_PORTRAIT.height + 4, rows = Math.ceil(grid.length / 2);
  const lines = rules ? arenaLines(rules) : mapBestLines(best);
  const h = 44 + rows * rowH + 22 + lines.length * 12;
  const x = Math.round(CENTER_X - w / 2), y = Math.round(VIEW.height / 2 - h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#f0d060'; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
  centered(ctx, rules ? 'COMBATE NO COLISEU' : 'ORDEM DE LARGADA', y + 8, '#f0d060', 2);
  const colW = (w - 24) / 2;
  grid.forEach((racer, slot) => {
    const cx = x + 12 + (slot & 1) * colW, cy = y + 32 + (slot >> 1) * rowH;
    const mine = racer.isPlayer;
    ctx.fillStyle = mine ? 'rgba(240,208,96,0.18)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(cx, cy, colW - 6, rowH - 2);
    ctxText(ctx, String(slot + 1), cx + 6, cy + 14, mine ? '#f0d060' : '#a89878', 2);
    const portrait = portraitOf(racer);
    if (portrait) ctx.drawImage(portrait, cx + 26, cy);
    ctxText(ctx, racer.name, cx + 26 + GRID_PORTRAIT.width + 6, cy + 14, mine ? '#ffe9a0' : '#e8d8c0');
  });
  lines.forEach(([text, color], i) => centered(ctx, text, y + 34 + rows * rowH + i * 12, color));
  centered(ctx, `${rules ? 'O COMBATE' : 'A CORRIDA'} COMECA EM ${Math.ceil(timeLeft)}`, y + h - 14, '#a89878');
}

const DAMAGE_BAND = 22;                           // largura em pixels da borda vermelha ao levar dano
const DAMAGE_COLOR = '#d01810';
const SECTOR = Math.PI / 4;

// Borda quadriculada, mais densa junto à beirada da tela. `edgeAt(x, y)` é a distância até a beirada.
function paintDamageBand(width, height, edgeAt) {
  const band = document.createElement('canvas');
  band.width = width;
  band.height = height;
  const ctx = band.getContext('2d');
  ctx.fillStyle = DAMAGE_COLOR;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) if (bayer(x, y) < 1 - edgeAt(x, y) / DAMAGE_BAND) ctx.fillRect(x, y, 1, 1);
  }
  return band;
}

export function createHud(canvas, { arena, chat, matchTable, isTableHeld, isRankingHeld, killFeed, pause, scope, featFeed, mainMenu, multiplayer, podium, matchSetup, results, voteScreen, draftScreen, recordBanner = { draw() {} }, matchLabel, biomeName, mapBest = () => null, biomeChallenge = () => [], race, weapon, hands, garage, workshop, windowView, spectator, spectatorExit, isLocked, combat, car, activeCamera, opponents, isBehindCabin, isInSmoke, roadsideHelp, traps, powerStatus = () => [], showHunterMarks = () => false, settings, netPing = () => null, touch = null, carSpecOf = () => null, portraits = () => null }) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const gridPortrait = racer => { const spec = carSpecOf(racer); return spec && portraits(spec); };
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;


  const bands = {
    front: paintDamageBand(VIEW.width, DAMAGE_BAND, (x, y) => y),
    back: paintDamageBand(VIEW.width, DAMAGE_BAND, (x, y) => DAMAGE_BAND - 1 - y),
    left: paintDamageBand(DAMAGE_BAND, VIEW.height, x => x),
    right: paintDamageBand(DAMAGE_BAND, VIEW.height, x => DAMAGE_BAND - 1 - x),
  };
  const drawBand = {
    front: () => ctx.drawImage(bands.front, 0, 0),
    back: () => ctx.drawImage(bands.back, 0, VIEW.height - DAMAGE_BAND),
    left: () => ctx.drawImage(bands.left, 0, 0),
    right: () => ctx.drawImage(bands.right, VIEW.width - DAMAGE_BAND, 0),
  };

  // Coliseu: o eliminado já assistindo (ou com o combate encerrado) não fica com o próprio carro destruído na tela.
  const outOfArena = () => arena.active && (spectator.active || race.finished);

  // Mostra de que lado veio o tiro; o carro destruído fica com a tela toda cercada.
  function drawDamage() {
    if (car.wrecked > 0 && !outOfArena() && !race.watching) {
      Object.values(drawBand).forEach(draw => draw());
      return;
    }
    if (combat.hitFlash <= 0) return;
    const angle = combat.hitAngle;
    if (Math.abs(angle) < SECTOR) drawBand.front();
    else if (Math.abs(angle) > Math.PI - SECTOR) drawBand.back();
    else if (angle > 0) drawBand.left();
    else drawBand.right();
  }

  // Escudo, EMP e mina grudada: uma linha de estado para cada, logo abaixo do topo. As peças do carro vêm com `icon`
  // e viram símbolos no teto.
  function drawPowerStatus() {
    const status = powerStatus();
    status.filter(entry => !entry.icon).forEach(({ text, color }, i) => centered(ctx, text, 40 + i * 14, color, 1));
    if (!spectator.active) drawPowerIcons(ctx, status.filter(entry => entry.icon));
  }

  // Carro em chamas: línguas de fogo em pixel subindo do pé da tela, mais altas quanto mais fogo resta.
  function drawBurning() {
    const left = car.effects.burning;
    if (left <= 0 || car.wrecked > 0) return;
    const frame = Math.floor(performance.now() / 1000 * BURN_FRAMES), strength = Math.min(1, left / 1.5);
    const fireArt = pngNow(FIRE_SPRITE);
    if (fireArt) {
      const count = 16, step = VIEW.width / count;
      for (let i = 0; i < count; i++) {
        const edge = Math.abs(i / (count - 1) - 0.5) * 2;
        const h = Math.round(80 * strength * (0.4 + 0.6 * edge) * (0.65 + 0.35 * hash(i, frame))), w = Math.round(h * 0.9);
        if (h < 4) continue;
        ctx.save();
        if ((frame + i) & 1) { ctx.translate(Math.round(i * step + step / 2 + w / 2), 0); ctx.scale(-1, 1); } else ctx.translate(Math.round(i * step + step / 2 - w / 2), 0);
        ctx.drawImage(fireArt, 0, VIEW.height - h, w, h);
        ctx.restore();
      }
      if (Math.floor(performance.now() / 250) % 2 === 0) centered(ctx, 'PEGANDO FOGO', 290, '#ffb040', 2);
      return;
    }
    const width = VIEW.width / BURN_FLAMES;
    for (let i = 0; i < BURN_FLAMES; i++) {
      const edge = Math.abs(i / (BURN_FLAMES - 1) - 0.5) * 2;           // mais alto nos cantos, para não tapar a pista
      const h = Math.round(BURN_FLAME_HEIGHT * strength * (0.35 + 0.65 * edge) * (0.55 + 0.45 * hash(i, frame)));
      const x = Math.round(i * width + (hash(i + 50, frame) - 0.5) * 4);
      // cada língua afina até a ponta e entorta um pouco; as camadas de dentro são mais claras e baixas
      BURN_COLORS.forEach((color, layer) => {
        const lh = Math.round(h * (1 - layer * 0.24)), lw = width * 1.6 * (1 - layer * 0.22);
        ctx.fillStyle = color;
        for (let row = 0; row < lh; row += 2) {
          const t = row / Math.max(1, lh), w = Math.max(1, Math.round(lw * (1 - t) ** 0.8));
          const bend = Math.round(Math.sin(t * 3 + i + frame * 0.7) * t * 3);
          ctx.fillRect(Math.round(x + width / 2 - w / 2) + bend, VIEW.height - row - 2, w, 2);
        }
      });
    }
    if (Math.floor(performance.now() / 250) % 2 === 0) centered(ctx, 'PEGANDO FOGO', 290, '#ffb040', 2);
  }

  // Mira escolhida na oficina (ui/crosshair.js): pisca em vermelho no acerto e abre com a rajada.
  const drawGunCrosshair = () => drawCrosshair(ctx, CENTER_X, CENTER_Y, settings.crosshair, { hit: weapon.hitMarker > 0, spread: weapon.spread });

  // Mira de arremesso (arpão, mina e rede): anel com cantos, bem diferente da mira da arma.
  // Fecha os cantos e fica verde quando há um carro na área de mira; sem ninguém, avisa e o clique não gasta a carga.
  function drawThrowReticle() {
    const kind = traps.current?.type.id, locked = Boolean(traps.aimLock);
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / (locked ? 70 : 120)), color = locked ? '#a0ff9c' : ({ mine: '#ff6a50', net: '#b890ff' }[kind] ?? '#ffd060');
    ctx.globalAlpha = pulse;
    ctx.fillStyle = color;
    const r = locked ? 10 : 14;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.fillRect(CENTER_X + sx * r - (sx > 0 ? 6 : 0), CENTER_Y + sy * r - (sy > 0 ? 2 : 0), 6, 2);
      ctx.fillRect(CENTER_X + sx * r - (sx > 0 ? 2 : 0), CENTER_Y + sy * r - (sy > 0 ? 6 : 0), 2, 6);
    }
    ctx.fillRect(CENTER_X - 1, CENTER_Y - 1, 2, 2);
    ctx.globalAlpha = 1;
    const cancel = TOUCH ? 'ITEM: CANCELAR' : 'E: CANCELAR', throwKey = TOUCH ? 'FOGO' : 'CLIQUE';
    centered(ctx, locked ? `${throwKey}: ${kind === 'net' ? 'LANCAR REDE' : 'ARREMESSAR'}  ${cancel}` : `SEM ALVO NA MIRA  ${cancel}`, CENTER_Y + 34, color);
  }

  // Riscos de vento na direção do centro e o ganho atual; a força acompanha o vácuo.
  function drawSlipstream() {
    const strength = car.slipstream;
    if (strength < SLIPSTREAM_MIN_SHOWN || !race.started || race.finished) return;
    const time = performance.now() / 1000;
    const lineArt = pngNow(SPEED_LINE_SPRITE);
    if (lineArt) {
      ctx.globalAlpha = Math.min(0.85, strength * 0.85);
      for (let i = 0; i < SLIPSTREAM_STREAKS / 2; i++) {
        const angle = i * 2.399 * 2, phase = (time * 2.4 + i * 0.37) % 1, dx = Math.cos(angle), dy = Math.sin(angle) * 0.55;
        const reach = 60 + phase * 190, y = SLIPSTREAM_CENTER_Y + dy * reach;
        if (y < SLIPSTREAM_TOP || y > SLIPSTREAM_BOTTOM) continue;
        ctx.save();
        ctx.translate(Math.round(CENTER_X + dx * reach), Math.round(y));
        ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(lineArt, 0, -2, Math.round(24 + phase * 60), 4);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      centered(ctx, `VACUO +${Math.ceil(strength * SLIPSTREAM_KMH)} KM/H`, 63, '#80e0ff');
      return;
    }
    ctx.fillStyle = '#d8f0ff';
    ctx.globalAlpha = Math.min(0.75, strength * 0.75);
    for (let i = 0; i < SLIPSTREAM_STREAKS; i++) {
      const angle = i * 2.399, phase = (time * 2.4 + i * 0.37) % 1, dx = Math.cos(angle), dy = Math.sin(angle) * 0.55;
      for (let step = 0; step < 9; step++) {
        const reach = 60 + phase * 190 + step * (2 + phase * 3), y = Math.round(SLIPSTREAM_CENTER_Y + dy * reach);
        if (y > SLIPSTREAM_TOP && y < SLIPSTREAM_BOTTOM) ctx.fillRect(Math.round(CENTER_X + dx * reach), y, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    centered(ctx, `VACUO +${Math.ceil(strength * SLIPSTREAM_KMH)} KM/H`, 63, '#80e0ff');
  }

  // Coliseu: a barra do alto (ui/arenaBar.js). Espera o semáforo do GO sair da frente.
  const drawArenaBar = createArenaBar();
  const arenaBarShown = () => arena.active && race.started && !race.finished && race.goTimer <= 0;
  function drawArenaStatus() {
    if (!arenaBarShown()) return;
    let board = arena.board();
    if (race.watching) board = board.map(row => ({ ...row, isPlayer: row.racer === spectator.target }));   // assistindo, a barra é do observado
    drawArenaBar(ctx, { timeLeft: arena.timeLeft, clock: clockText(arena.timeLeft), rules: arena.rules, board });
  }

  function drawMessages() {
    featFeed.draw(ctx, activeCamera());
    drawSlipstream();
    if (weapon.isReloading) centered(ctx, 'RECARREGANDO', 214, '#e8d8c0');
    if (traps.notice.time > 0) centered(ctx, traps.notice.text, 228, traps.notice.good ? '#6fe070' : '#f06050');
    if (roadsideHelp.messageTime > 0) drawSupplies(ctx, roadsideHelp.message);
    if (weapon.hitPartTime > 0 && weapon.hitPart) centered(ctx, `${weapon.hitPart}!`, 198, '#ff8040');
    if (weapon.outOfAmmo > 0) centered(ctx, 'SEM MUNICAO', 214, '#f06050');
    if (!TOUCH && !isLocked() && !spectator.active && !pause.isOpen) centered(ctx, 'CLIQUE PARA CAPTURAR O MOUSE', 150, '#e8d8c0');
    if (race.wrongWay && race.goTimer <= 0) {
      if (Math.floor(race.time * WRONG_WAY_BLINK) % 2 === 0) centered(ctx, 'CONTRAMAO', 112, '#ff3a2a', 3);
      centered(ctx, 'VIRE O CARRO', 142, '#ffe9a0');
    }

    if (!race.started) {
      centered(ctx, matchLabel(), 80, '#e8d8c0', 2);
      centered(ctx, biomeName(), 100, '#ffe9a0');
    }
    if (!race.started && race.intro <= 0) {
      const count = Math.min(3, Math.ceil(race.countdown));
      drawStartLights(ctx, VIEW.width / 2, 12, count >= 3 ? ['red'] : count === 2 ? ['red', 'yellow'] : ['yellow']);
      centered(ctx, String(count), 118, '#ffe9a0', 4);
      if (!arena.active) mapBestLines(mapBest()).forEach(([text, color], i) => centered(ctx, text, 166 + i * 12, color));
    }
    if (race.started && race.goTimer > 0) drawStartLights(ctx, VIEW.width / 2, 12, ['green']);
    if (!race.started && race.intro > 0) drawIntroPopup(ctx, race.intro, race.grid.filter(racer => !racer.ghost), gridPortrait, mapBest(), arena.active ? arena.rules : null);
    else if (race.goTimer > 0) centered(ctx, 'GO!', 118, '#6fe070', 4);
    if (race.started) killFeed.draw(ctx);
    if (car.wrecked > 0 && !outOfArena() && !race.watching) {
      centered(ctx, car.eliminated ? 'ELIMINADO' : 'CARRO DESTRUIDO', 118, '#f06050', 2);
      if (car.destroyedBy) centered(ctx, `POR ${String(car.destroyedBy).toUpperCase()}`, 140, '#ffe9a0');
    } else if (car.sunk > 0) {
      centered(ctx, car.jump?.fallLabel ?? 'CAIU', 118, '#5ac8f0', 2);
      centered(ctx, `VOLTA EM ${Math.ceil(car.sunk)}`, 142, '#e8d8c0');
    } else if (car.overturned) {
      centered(ctx, 'CAPOTOU', 118, '#f06050', 2);
    }
    if (race.crossed && !race.finished) {
      centered(ctx, 'VOCE CHEGOU!', 118, '#ffe9a0', 2);
      centered(ctx, 'AGUARDANDO OS OUTROS PILOTOS', 142, '#e8d8c0');
    }
    if (spectator.active) {
      const top = arena.active ? 40 : 20;              // no Coliseu a barra ocupa o alto
      centered(ctx, `ESPECTANDO ${spectator.targetName}`, top, '#ffe9a0', 2);
      const exit = arena.active && !race.watching ? 'ASSISTA ATE O FIM' : TOUCH ? 'SAIR' : spectatorExit();
      centered(ctx, `< > TROCA DE PILOTO    ${exit}`, TOUCH ? top + 20 : 336, '#e8d8c0');
    }
    if (arena.active) {
      drawArenaStatus();
      if (arena.result) {
        centered(ctx, race.finalRank === 1 && !race.watching ? 'VOCE VENCEU!' : `VENCEDOR: ${arena.result.winner.toUpperCase()}`, 118, '#ffe9a0', 2);
        centered(ctx, ARENA_ENDINGS[arena.result.reason] ?? '', 142, '#e8d8c0');
      }
    } else if (race.finished) {
      centered(ctx, race.watching ? `VENCEDOR: ${race.finishOrder[0]?.toUpperCase() ?? '-'}` : `CHEGOU EM ${race.finalRank} DE ${race.field.length}`, 118, '#ffe9a0', 2);
    }
  }

  // Ping até o servidor e quadros por segundo no canto, para saber se o engasgo é da rede ou do computador.
  const meter = { frames: 0, since: performance.now(), fps: 0 };
  function drawNetMeter() {
    const now = performance.now();
    meter.frames++;
    if (now - meter.since >= 1000) Object.assign(meter, { fps: Math.round(meter.frames * 1000 / (now - meter.since)), frames: 0, since: now });
    const ping = netPing();
    const text = `PING ${ping ?? '--'} MS  FPS ${meter.fps || '--'}`;
    const x = VIEW.width - textWidth(text) - 4, y = TOUCH ? 4 : VIEW.height - 11;    // no toque, o canto de baixo é dos botões
    ctxText(ctx, text, x + 1, y + 1, '#000000');
    ctxText(ctx, text, x, y, '#c8d0d8');
  }

  function drawScreen() {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    clearClickable();
    if (mainMenu.isOpen) { mainMenu.draw(ctx); return; }
    if (multiplayer.isOpen) { multiplayer.draw(ctx); return; }
    if (podium.isOpen) { podium.draw(ctx); return; }
    if (matchSetup.isOpen) { matchSetup.draw(ctx); return; }
    if (voteScreen.isOpen) { voteScreen.draw(ctx); return; }
    if (draftScreen.isOpen) { draftScreen.draw(ctx); return; }
    if (results.isOpen) { results.draw(ctx); return; }
    if (garage.isOpen) {
      if (garage.view === 'cabin') hands.draw(ctx);
      garage.draw(ctx);
      return;
    }
    if (workshop.isOpen) { workshop.draw(ctx); return; }
    const scoped = scope.active && !spectator.active;
    if (!spectator.active && !scoped) {
      hands.draw(ctx, { outside: windowView.active });
      if (traps.aiming) drawThrowReticle();
      else if (hands.isHoldingGun()) drawGunCrosshair();
    }
    if (race.started) drawRacerNames(ctx, activeCamera(), opponents.filter(op => op.group.visible), (x, y, z) => isInSmoke(x, z) || (!windowView.active && !scoped && isBehindCabin(x, y, z)));
    if (race.started && !spectator.active && showHunterMarks()) drawHunterMarks(ctx, activeCamera(), opponents);
    if (scoped) scope.draw(ctx);
    if (!windowView.active && !spectator.active) drawBurning();
    drawPowerStatus();
    drawDamage();
    drawMessages();
    drawNetMeter();
    if (pause.isOpen) pause.draw(ctx);
  }

  // A tabela da partida (TAB) e o ranking da season (') vão por cima de qualquer tela.
  return () => {
    drawScreen();
    if (CHRISTMAS && (mainMenu.isOpen || multiplayer.isOpen || matchSetup.isOpen)) drawChristmasOverlay(ctx);
    touch?.draw(ctx);
    if (isRankingHeld()) mainMenu.drawSeasonRanking(ctx);
    else if (isTableHeld()) matchTable.draw(ctx);
    recordBanner.draw(ctx);
    chat.draw(ctx);
  };
}
