import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { paintTrapIcon, TRAP_ICON_SIZE } from '../art/trapIcons.js';
import { look, setTouchKey } from '../core/input.js';
import { chamferRect, COLOR, inside, pointerOnStage } from './panelKit.js';

// Controles de toque da corrida, desenhados no HUD, no jeito dos jogos de tiro de celular. O carro acelera sozinho.
// Polegar esquerdo: analógico flutuante (aparece onde o dedo pousa) que dirige; para baixo freia e dá ré, para cima
// solta o nitro e arrastado para o lado além da borda faz drift.
// Polegar direito: o botão de tiro grande atira enquanto o dedo está nele e, arrastado, gira a mira como o resto da
// tela. Em volta dele ficam a mira (toque liga e desliga; segurar olha para trás) e o item (toque usa; deslizar troca).
// Atirar de pente vazio recarrega, e tocar na contagem de munição recarrega antes. O extintor abre sozinho.
// Chat, placar e pausa ficam atrás de um botão de menu.
// Arrastar numa área livre mira sem atirar. Fora da corrida, o arrasto do dedo vira arrasto de mouse (girar o carro,
// controles deslizantes, cores) e rolagem.

const LOOK_SPEED = 0.0055, PITCH_SHARE = 0.7;        // radianos por pixel de tela arrastado
const SCROLL_STEP = 24;                              // pixels do jogo por passo de rolagem
const SLOP = 5;                                      // folga do toque em volta de cada botão
const IDLE_ALPHA = 0.55, HELD_ALPHA = 0.95;
const STICK = { x: 86, y: 282, radius: 46, knob: 20 };   // analógico parado; com o dedo, o centro vai para o toque
const stickZone = (x, y) => x < 250 && y > 130;      // onde o dedo pega o analógico (vale nas faixas pretas ao lado)
const STEER_DEAD = 0.12, STEER_FULL = 0.85;          // fração do raio: abaixo não vira, a partir daí o volante vai ao fim
const BRAKE_AT = 0.6;                                // fração do raio para baixo que freia
const NITRO_AT = 0.75;                               // fração do raio para cima que solta o nitro
const DRIFT_AT = 1.4, DRIFT_KEEP = 1.15;             // raios para o lado: onde o drift começa e até onde continua
const HOLD_MS = 320;                                 // mira segurada por este tempo olha para trás
const SWIPE = 18;                                    // pixels do jogo de arrasto no item que trocam de item
const BLINK = 4;                                     // piscadas por segundo do botão que pede atenção

// Ícones 11x11, desenhados no dobro (ou no triplo, no tiro).
const ART = {
  fire: ['.....#.....', '....###....', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...........', '..#######..', '..#######..', '..#######..'],
  aim: ['...#####...', '.##.....##.', '.#...#...#.', '#....#....#', '#.........#', '#.##...##.#', '#.........#', '#....#....#', '.#...#...#.', '.##.....##.', '...#####...'],
  item: ['...........', '.#########.', '.#.......#.', '.#########.', '.#...#...#.', '.#..###..#.', '.#...#...#.', '.#.......#.', '.#########.', '...........', '...........'],
  pause: ['...........', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '...........'],
  menu: ['...........', '...........', '.#########.', '...........', '...........', '.#########.', '...........', '...........', '.#########.', '...........', '...........'],
  chat: ['...........', '.#########.', '#.........#', '#.##.##.#.#', '#.........#', '.#########.', '..##.......', '..#........', '...........', '...........', '...........'],
  scoreboard: ['...........', '##.#######.', '...........', '##.#######.', '...........', '##.#######.', '...........', '##.#######.', '...........', '...........', '...........'],
  previous: ['...........', '......##...', '.....##....', '....##.....', '...##......', '..##.......', '...##......', '....##.....', '.....##....', '......##...', '...........'],
  next: ['...........', '...##......', '....##.....', '.....##....', '......##...', '.......##..', '......##...', '.....##....', '....##.....', '...##......', '...........'],
};
const ICON = 11;

// Redondos: `x`, `y` são o centro. Retangulares (`width`): `x`, `y` são o canto.
const round = (id, x, y, radius, extra = {}) => ({ id, x, y, radius, ...extra });
const chip = (id, x, y, width, height, extra = {}) => ({ id, x, y, width, height, ...extra });

const MENU = chip('menu', 4, 4, 34, 26);
// Abertos pelo botão de menu, numa fileira ao lado dele.
const MENU_ITEMS = [
  chip('pause', 42, 4, 34, 26),
  chip('chat', 80, 4, 34, 26),
  chip('scoreboard', 118, 4, 34, 26, { action: 'scoreboard' }),
];
const DRIVING = [
  round('fire', 572, 288, 34, { action: 'fire', scale: 3, tone: 'fire' }),
  round('aim', 500, 310, 24),
  round('trap', 494, 252, 24, { action: 'trap', icon: 'item', visible: 'hasItems' }),
  chip('reload', 562, 222, 66, 24, { text: 'ammo' }),
  chip('fireMode', 580, 192, 48, 24, { action: 'fireMode', visible: 'hasSelector', text: 'fireMode' }),
];
const WATCHING = [
  round('previous', 40, 310, 28, { code: 'ArrowLeft' }),
  round('next', 110, 310, 28, { code: 'ArrowRight' }),
  chip('leave', 560, 296, 74, 50, { code: 'Space', label: 'SAIR', textScale: 2 }),
];

const isRound = b => b.radius !== undefined;
function hits(b, x, y) {
  if (isRound(b)) return Math.hypot(x - b.x, y - b.y) <= b.radius + SLOP;
  return inside({ x: b.x - SLOP, y: b.y - SLOP, width: b.width + SLOP * 2, height: b.height + SLOP * 2 }, x, y);
}

export function createTouchControls({ stage, isRacing, isWatching, sensitivity, friction, limits, hasItems, hasSelector, canRefire, unreadChat, meters = () => ({}), alerts = () => ({}), burning = () => false, ammo = () => null, fireMode = () => '', currentItem = () => null, onPause, onChat, onCycle }) {
  const fingers = new Map();                         // identificador do toque → o que aquele dedo está fazendo
  let aimHeld = false, wasRacing = false, menuOpen = false, lastUpdate = performance.now();
  const pulses = new Set();                          // comandos de um toque só: soltos no quadro seguinte
  const conditions = { hasItems, hasSelector };
  const layout = () => [MENU, ...(menuOpen ? MENU_ITEMS : []), ...(isWatching() ? WATCHING : DRIVING)].filter(b => !b.visible || conditions[b.visible]());
  const pulse = name => { setTouchKey(name, true); pulses.add(name); };
  const itemIcons = new Map();                       // tipo de item → desenho (art/trapIcons.js)

  // Toques nas faixas pretas ao lado do jogo contam como a borda dele.
  const onStage = touch => {
    const p = pointerOnStage(touch, stage);
    return { x: Math.max(0, Math.min(VIEW.width - 1, p.x)), y: Math.max(0, Math.min(VIEW.height - 1, p.y)) };
  };
  // O botão mais perto do toque, se ele caiu em algum.
  const buttonAt = ({ x, y }) => {
    const touched = layout().filter(b => hits(b, x, y));
    const distance = b => (isRound(b) ? Math.hypot(x - b.x, y - b.y) - b.radius : 0);
    return touched.sort((a, b) => distance(a) - distance(b))[0] ?? null;
  };
  const isHeld = id => [...fingers.values()].some(finger => finger.button?.id === id);
  const stickFinger = () => [...fingers.values()].find(finger => finger.stick);

  function press(finger) {
    const b = finger.button;
    if (b.id === 'menu') { menuOpen = !menuOpen; return; }
    if (b.id === 'pause') { menuOpen = false; onPause(); }
    else if (b.id === 'chat' || b.id === 'trap') return;   // agem ao soltar (o teclado virtual só obedece nesse momento)
    else if (b.id === 'aim') finger.since = performance.now();
    else if (b.id === 'reload') pulse('reload');
    else setTouchKey(b.action ?? b.code, true);
  }
  function release(finger, cancelled) {
    const b = finger.button, key = b.action ?? b.code;
    if (b.id === 'chat') { if (!cancelled) { menuOpen = false; onChat(); } return; }
    if (b.id === 'trap') { if (!cancelled && !finger.swiped) pulse('trap'); return; }
    if (b.id === 'aim') {
      if (cancelled || finger.looked) return;
      aimHeld = !aimHeld;
      setTouchKey('aim', aimHeld);
      return;
    }
    if (b.id === 'scoreboard') menuOpen = false;
    if (key && !pulses.has(key) && !isHeld(b.id)) setTouchKey(key, false);
  }
  // Deslizar o dedo sobre o item troca de item, uma vez por toque.
  function swipeItem(finger, touch) {
    const p = pointerOnStage(touch, stage), dx = p.x - finger.start.x, dy = p.y - finger.start.y;
    if (finger.swiped || Math.hypot(dx, dy) < SWIPE) return;
    finger.swiped = true;
    onCycle(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy));
  }

  // Empurrão do analógico, em frações do raio, sem passar da borda. O drift vale quando o dedo passa bem dela, de lado.
  function pushStick(finger, touch) {
    const p = pointerOnStage(touch, stage);
    const dx = (p.x - finger.origin.x) / STICK.radius, dy = (p.y - finger.origin.y) / STICK.radius;
    const length = Math.max(1, Math.hypot(dx, dy));
    finger.push = { x: dx / length, y: dy / length };
    finger.drift = Math.abs(dx) > (finger.drift ? DRIFT_KEEP : DRIFT_AT);
    drive(finger.push, finger.drift);
  }
  function drive({ x, y }, drift = false) {
    const amount = Math.max(0, Math.min(1, (Math.abs(x) - STEER_DEAD) / (STEER_FULL - STEER_DEAD)));
    setTouchKey('steerAxis', Math.sign(x) * amount);
    setTouchKey('brake', y > BRAKE_AT);
    setTouchKey('nitro', y < -NITRO_AT);
    setTouchKey('handbrake', drift);
  }

  function releaseAll() {
    for (const [id, finger] of fingers) {
      if (!finger.racing) continue;
      fingers.delete(id);
      if (finger.button) release(finger, true);
      if (finger.stick) drive({ x: 0, y: 0 });
    }
    aimHeld = menuOpen = false;
    for (const key of ['aim', 'accelerate', 'extinguisher', 'trap', 'reload', 'rearView']) setTouchKey(key, false);
    pulses.clear();
  }

  // Gira o olhar: `right` e `down` em radianos, já sem a sensibilidade.
  function turnHead(right, down) {
    const speed = sensitivity() * friction(), { minYaw, maxYaw, maxPitchUp, maxPitchDown } = limits();
    look.yaw = Math.max(minYaw, Math.min(maxYaw, look.yaw - right * speed));
    look.pitch = Math.max(-maxPitchDown, Math.min(maxPitchUp, look.pitch - down * speed));
  }
  const drag = (finger, touch) => turnHead((touch.clientX - finger.x) * LOOK_SPEED, (touch.clientY - finger.y) * LOOK_SPEED * PITCH_SHARE);

  function mouse(type, touch, extra = {}) {
    stage.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: touch.clientX, clientY: touch.clientY, button: 0, ...extra }));
  }

  addEventListener('touchstart', e => {
    if (!stage.parentElement.contains(e.target)) return;      // barra do teclado e afins seguem normais
    const racing = isRacing();
    if (racing) e.preventDefault();                  // sem clique sintético: o toque é só dos controles
    for (const touch of e.changedTouches) {
      const finger = { racing, x: touch.clientX, y: touch.clientY, scroll: 0 };
      if (racing) {
        const point = onStage(touch);
        finger.button = buttonAt(point);
        finger.start = pointerOnStage(touch, stage);
        if (menuOpen && !finger.button) menuOpen = false;
        if (!finger.button && !isWatching() && !stickFinger() && stickZone(point.x, point.y)) {
          Object.assign(finger, { stick: true, origin: pointerOnStage(touch, stage), push: { x: 0, y: 0 } });
        }
        fingers.set(touch.identifier, finger);
        if (finger.button) press(finger);
      } else {
        fingers.set(touch.identifier, finger);
        mouse('mousemove', touch);
        mouse('mousedown', touch);
      }
    }
  }, { passive: false });

  addEventListener('touchmove', e => {
    if (!stage.parentElement.contains(e.target)) return;
    e.preventDefault();                              // a página nunca rola nem dá zoom
    for (const touch of e.changedTouches) {
      const finger = fingers.get(touch.identifier);
      if (!finger) continue;
      const dx = touch.clientX - finger.x, dy = touch.clientY - finger.y;
      if (finger.racing) {
        if (finger.stick) pushStick(finger, touch);
        else if (finger.button?.id === 'trap') swipeItem(finger, touch);
        else if (!finger.button || finger.button.id === 'fire') drag(finger, touch);   // o tiro também mira
      } else {
        mouse('mousemove', touch, { movementX: dx, movementY: dy });
        finger.scroll -= dy / stage.getBoundingClientRect().height * VIEW.height;
        if (Math.abs(finger.scroll) >= SCROLL_STEP) {
          stage.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: touch.clientX, clientY: touch.clientY, deltaY: Math.sign(finger.scroll) }));
          finger.scroll = 0;
        }
      }
      finger.x = touch.clientX;
      finger.y = touch.clientY;
    }
  }, { passive: false });

  const end = e => {
    for (const touch of e.changedTouches) {
      const finger = fingers.get(touch.identifier);
      if (!finger) continue;
      fingers.delete(touch.identifier);
      if (!finger.racing) { mouse('mouseup', touch); continue; }
      if (e.cancelable) e.preventDefault();
      if (finger.stick) drive({ x: 0, y: 0 });
      if (finger.button) release(finger, e.type !== 'touchend');
    }
  };
  addEventListener('touchend', end, { passive: false });
  addEventListener('touchcancel', end, { passive: false });

  // ---- Desenho ----

  function disc(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    for (let row = -radius; row < radius; row++) {
      const half = Math.round(Math.sqrt(radius * radius - (row + 0.5) ** 2));
      ctx.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2, 1);
    }
  }
  // Anel de `thickness` pixels em volta do centro, cheio até `fraction`, no sentido do relógio a partir do alto.
  function ring(ctx, x, y, radius, thickness, fraction, color) {
    const path = new Path2D(), limit = fraction * Math.PI * 2;
    for (let j = -radius; j < radius; j++) for (let i = -radius; i < radius; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5);
      if (d > radius || d < radius - thickness) continue;
      const angle = (Math.atan2(i + 0.5, -(j + 0.5)) + Math.PI * 2) % (Math.PI * 2);
      if (angle <= limit) path.rect(Math.round(x) + i, Math.round(y) + j, 1, 1);
    }
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  function drawArt(ctx, name, cx, cy, scale, color) {
    const rows = ART[name], size = ICON * scale, ox = Math.round(cx - size / 2), oy = Math.round(cy - size / 2);
    const path = new Path2D();
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') path.rect(ox + i * scale, oy + j * scale, scale, scale); });
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  function itemIcon(id) {
    if (!itemIcons.has(id)) itemIcons.set(id, paintTrapIcon(id));
    return itemIcons.get(id);
  }

  function drawRound(ctx, b, blink) {
    const held = b.id === 'aim' ? aimHeld || isHeld(b.id) : isHeld(b.id), alert = alerts()[b.id] && blink;
    const fire = b.tone === 'fire', meter = b.meter ? meters()[b.meter] : undefined;
    const body = held ? COLOR.selected : fire ? COLOR.rust : COLOR.tile;
    const radius = held ? b.radius + 2 : b.radius;   // apertado, o botão cresce um pouco
    ctx.globalAlpha = held ? HELD_ALPHA : IDLE_ALPHA;
    disc(ctx, b.x, b.y, radius + 1, alert ? COLOR.ember : COLOR.ink);
    disc(ctx, b.x, b.y, radius, body);
    if (!held) {                                     // brilho em cima, como um botão de plástico
      ctx.globalAlpha *= 0.35;
      disc(ctx, b.x, b.y - Math.round(radius * 0.35), Math.round(radius * 0.55), fire ? COLOR.ember : COLOR.tileHover);
    }
    // Medidor: carga do nitro, balas no pente, tanque do extintor.
    if (meter !== undefined) {
      ctx.globalAlpha = held ? 1 : 0.85;
      ring(ctx, b.x, b.y, radius, 2, 1, COLOR.tileDark);
      ring(ctx, b.x, b.y, radius, 2, Math.max(0, Math.min(1, meter)), meter < 0.25 ? COLOR.danger : held ? COLOR.ink : COLOR.selected);
    }
    ctx.globalAlpha = held ? 1 : 0.9;
    const color = held ? COLOR.ink : COLOR.text, scale = b.scale ?? 2;
    const item = b.id === 'trap' ? currentItem() : null;
    if (item) {
      const { width, height } = TRAP_ICON_SIZE, s = 2;
      ctx.globalAlpha = item.ready ? (held ? 1 : 0.95) : 0.4;
      ctx.drawImage(itemIcon(item.id), Math.round(b.x - width * s / 2), Math.round(b.y - height * s / 2), width * s, height * s);
      if (item.charges > 1) {
        const text = String(item.charges), tx = Math.round(b.x + radius * 0.45), ty = Math.round(b.y + radius * 0.35);
        ctx.globalAlpha = 1;
        ctx.fillStyle = COLOR.ink;
        ctx.fillRect(tx - 1, ty - 1, textWidth(text) + 1, 9);
        ctxText(ctx, text, tx, ty, COLOR.selected);
      }
    } else if (b.label) {
      const s = b.textScale ?? 1;
      ctxText(ctx, b.label, Math.round(b.x - textWidth(b.label, s) / 2), Math.round(b.y - 7 * s / 2), color, s);
    } else {
      drawArt(ctx, b.icon ?? b.id, b.x, b.y, scale, b.id === 'trap' ? COLOR.muted : color);
    }
    ctx.globalAlpha = 1;
  }

  function drawChip(ctx, b, blink) {
    // Com o menu fechado, o aviso de mensagens fica no botão dele.
    const held = isHeld(b.id) || (b.id === 'menu' && menuOpen), count = b.id === 'chat' || (b.id === 'menu' && !menuOpen) ? unreadChat() : 0;
    const alert = alerts()[b.id] && blink;
    ctx.globalAlpha = held ? HELD_ALPHA : IDLE_ALPHA;
    chamferRect(ctx, b, 5, alert ? COLOR.ember : COLOR.ink);
    chamferRect(ctx, { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 }, 4, held ? COLOR.selected : COLOR.tile);
    ctx.globalAlpha = held ? 1 : 0.9;
    const color = held ? COLOR.ink : COLOR.text;
    const label = b.text === 'ammo' ? ammo() : b.text === 'fireMode' ? fireMode() : b.label;
    if (label) {
      const s = b.textScale ?? 1;
      ctxText(ctx, label, b.x + Math.round((b.width - textWidth(label, s)) / 2), b.y + Math.round((b.height - 7 * s) / 2), color, s);
    } else drawArt(ctx, b.id, b.x + b.width / 2, b.y + b.height / 2, 1, count ? COLOR.selected : color);
    ctx.globalAlpha = 1;
    if (count) {                                     // mensagens não lidas: bolinha com o número no canto
      const text = count > 9 ? '9+' : String(count), w = textWidth(text) + 3;
      ctx.fillStyle = COLOR.ember;
      ctx.fillRect(b.x + b.width - w + 3, b.y - 2, w, 10);
      ctxText(ctx, text, b.x + b.width - w + 5, b.y - 1, '#ffffff');
    }
  }

  // Parado, o analógico fica no seu canto, mais apagado; com o dedo, aparece onde ele pousou.
  function drawStick(ctx) {
    const finger = stickFinger(), center = finger?.origin ?? STICK, push = finger?.push ?? { x: 0, y: 0 };
    const x = center.x + push.x * STICK.radius, y = center.y + push.y * STICK.radius;
    ctx.globalAlpha = finger ? 0.35 : 0.2;
    disc(ctx, center.x, center.y, STICK.radius + 2, COLOR.ink);
    disc(ctx, center.x, center.y, STICK.radius, COLOR.tile);
    ctx.globalAlpha = finger ? 0.5 : 0.3;
    ring(ctx, center.x, center.y, STICK.radius, 1, 1, COLOR.text);
    // Marcas de direção: virar para os lados e frear embaixo; a de freio acende quando está freando.
    const braking = push.y > BRAKE_AT;
    ctx.globalAlpha = finger ? 0.8 : 0.5;
    drawArt(ctx, 'previous', center.x - STICK.radius + 12, center.y, 1, COLOR.text);
    drawArt(ctx, 'next', center.x + STICK.radius - 12, center.y, 1, COLOR.text);
    ctxText(ctx, 'RE', Math.round(center.x - textWidth('RE') / 2), Math.round(center.y + STICK.radius - 15), braking ? COLOR.ember : COLOR.muted);
    ctxText(ctx, 'NITRO', Math.round(center.x - textWidth('NITRO') / 2), Math.round(center.y - STICK.radius + 8), push.y < -NITRO_AT ? COLOR.ember : COLOR.muted);
    // Carga do nitro em volta do analógico, e o drift marcado do lado de fora.
    const charge = Math.max(0, Math.min(1, meters().nitro ?? 0));
    ring(ctx, center.x, center.y, STICK.radius + 5, 3, charge, charge < 0.25 ? COLOR.danger : COLOR.selected);
    for (const side of [-1, 1]) {
      const active = finger?.drift && Math.sign(push.x) === side;
      ctxText(ctx, 'DRIFT', Math.round(center.x + side * (STICK.radius + 24) - textWidth('DRIFT') / 2), Math.round(center.y - 3), active ? COLOR.ember : COLOR.muted);
    }
    ctx.globalAlpha = finger ? HELD_ALPHA : 0.45;
    disc(ctx, x, y, STICK.knob + 1, COLOR.ink);
    disc(ctx, x, y, STICK.knob, finger ? COLOR.selected : COLOR.tileHover);
    ctx.globalAlpha = 1;
  }

  return {
    // Uma vez por quadro, antes do carro: acelera sozinho (menos com o freio), reaperta o gatilho das armas de um tiro
    // por clique e solta tudo quando a corrida sai da tela.
    update() {
      const now = performance.now();
      lastUpdate = now;
      const racing = isRacing();
      if (wasRacing && !racing) releaseAll();
      wasRacing = racing;
      if (!racing) return;
      for (const name of pulses) setTouchKey(name, false);
      pulses.clear();
      // Mira segurada: olha para trás (e de novo para voltar).
      for (const finger of fingers.values()) if (finger.button?.id === 'aim' && !finger.looked && now - finger.since > HOLD_MS) {
        finger.looked = true;
        pulse('rearView');
      }
      // O extintor abre sozinho: o jogo só solta o jato com carga e com o carro danificado ou em chamas. A mão é uma só,
      // então sem fogo o nitro passa na frente.
      setTouchKey('extinguisher', !isWatching() && (burning() || !(stickFinger()?.push.y < -NITRO_AT)));
      if (isWatching()) for (const [id, finger] of fingers) if (finger.stick) { drive({ x: 0, y: 0 }); fingers.delete(id); }
      // Arma de um tiro por clique: com o dedo no tiro, o gatilho é apertado de novo assim que ela fica pronta.
      if (isHeld('fire') && canRefire()) {
        setTouchKey('fire', false);
        setTouchKey('fire', true);
      }
      setTouchKey('accelerate', !isWatching() && !(stickFinger()?.push.y > BRAKE_AT));
    },
    draw(ctx) {
      if (!isRacing()) return;
      if (!isWatching()) drawStick(ctx);
      const blink = Math.floor(lastUpdate / 1000 * BLINK) % 2 === 0;
      for (const b of layout()) (isRound(b) ? drawRound : drawChip)(ctx, b, blink);
    },
  };
}
