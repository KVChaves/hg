import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { paintTrapIcon, TRAP_ICON_SIZE } from '../art/trapIcons.js';
import { look, setTouchKey } from '../core/input.js';
import { chamferRect, COLOR, inside, pointerOnStage } from './panelKit.js';

// Controles de toque da corrida, desenhados no HUD, no jeito dos jogos de tiro de celular. O carro acelera sozinho.
// Polegar esquerdo: analógico flutuante (aparece onde o dedo pousa) que dirige; para baixo freia e dá ré.
// Polegar direito: o botão de tiro grande atira enquanto o dedo está nele e, arrastado, gira a mira como o resto da
// tela. Em volta dele, num arco ao alcance do polegar, ficam mira, drift, nitro e recarga, botões redondos com ícone.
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
const BLINK = 4;                                     // piscadas por segundo do botão que pede atenção

// Ícones 11x11, desenhados no dobro (ou no triplo, no tiro).
const ART = {
  fire: ['.....#.....', '....###....', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...........', '..#######..', '..#######..', '..#######..'],
  aim: ['...#####...', '.##.....##.', '.#...#...#.', '#....#....#', '#.........#', '#.##...##.#', '#.........#', '#....#....#', '.#...#...#.', '.##.....##.', '...#####...'],
  reload: ['...####..#.', '.##....###.', '.#.....###.', '#.....####.', '#..........', '#.........#', '..........#', '.####.....#', '.###.....#.', '.###....##.', '.#..####...'],
  nitro: ['.....#.....', '....##.....', '....###....', '...####.#..', '..#####.##.', '.#########.', '.####.####.', '.###...###.', '.###...###.', '..##...##..', '...#####...'],
  drift: ['...........', '.##....##..', '..##....##.', '...##....##', '....##....#', '....##....#', '...##....##', '..##....##.', '.##....##..', '##....##...', '...........'],
  extinguisher: ['..###......', '...#..####.', '.#####...#.', '.#...#.....', '.#####.....', '.#####.....', '.##.##.....', '.#...#.....', '.##.##.....', '.#####.....', '..###......'],
  item: ['...........', '.#########.', '.#.......#.', '.#########.', '.#...#...#.', '.#..###..#.', '.#...#...#.', '.#.......#.', '.#########.', '...........', '...........'],
  cycle: ['...........', '......#....', '......##...', '.#########.', '......##...', '......#....', '....#......', '...##......', '.#########.', '...##......', '....#......'],
  rearView: ['...........', '.#########.', '#.........#', '#.##...##.#', '#.##...##.#', '#.........#', '.#########.', '.....#.....', '.....#.....', '....###....', '...........'],
  fireMode: ['...........', '.#...#...#.', '###.###.###', '###.###.###', '###.###.###', '###.###.###', '###.###.###', '...........', '###.###.###', '###.###.###', '...........'],
  pause: ['...........', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '..##...##..', '...........'],
  chat: ['...........', '.#########.', '#.........#', '#.##.##.#.#', '#.........#', '.#########.', '..##.......', '..#........', '...........', '...........', '...........'],
  scoreboard: ['...........', '##.#######.', '...........', '##.#######.', '...........', '##.#######.', '...........', '##.#######.', '...........', '...........', '...........'],
  previous: ['...........', '......##...', '.....##....', '....##.....', '...##......', '..##.......', '...##......', '....##.....', '.....##....', '......##...', '...........'],
  next: ['...........', '...##......', '....##.....', '.....##....', '......##...', '.......##..', '......##...', '.....##....', '....##.....', '...##......', '...........'],
};
const ICON = 11;

// Redondos: `x`, `y` são o centro. Retangulares (`width`): `x`, `y` são o canto.
const round = (id, x, y, radius, extra = {}) => ({ id, x, y, radius, ...extra });
const chip = (id, x, y, width, height, extra = {}) => ({ id, x, y, width, height, ...extra });

const DRIVING = [
  chip('pause', 4, 4, 28, 22),
  chip('chat', 36, 4, 30, 22),
  chip('scoreboard', 70, 4, 28, 22, { action: 'scoreboard' }),
  round('fire', 572, 288, 34, { action: 'fire', scale: 3, tone: 'fire' }),
  round('reload', 599, 221, 20, { action: 'reload', meter: 'reload' }),
  round('nitro', 545, 216, 22, { action: 'nitro', meter: 'nitro' }),
  round('handbrake', 508, 254, 24, { action: 'handbrake', icon: 'drift' }),
  round('aim', 500, 310, 22),
  round('trap', 440, 300, 22, { action: 'trap', icon: 'item' }),
  round('cycle', 440, 252, 15, { visible: 'hasItems', scale: 1 }),
  round('fireMode', 554, 160, 15, { action: 'fireMode', visible: 'hasSelector', scale: 1 }),
  round('extinguisher', 608, 160, 18, { action: 'extinguisher', meter: 'extinguisher' }),
  round('rearView', 34, 170, 20, { action: 'rearView' }),
];
const WATCHING = [
  DRIVING[0], DRIVING[1], DRIVING[2],
  round('previous', 40, 310, 28, { code: 'ArrowLeft' }),
  round('next', 110, 310, 28, { code: 'ArrowRight' }),
  chip('leave', 560, 296, 74, 50, { code: 'Space', label: 'SAIR', textScale: 2 }),
];

const isRound = b => b.radius !== undefined;
function hits(b, x, y) {
  if (isRound(b)) return Math.hypot(x - b.x, y - b.y) <= b.radius + SLOP;
  return inside({ x: b.x - SLOP, y: b.y - SLOP, width: b.width + SLOP * 2, height: b.height + SLOP * 2 }, x, y);
}

export function createTouchControls({ stage, isRacing, isWatching, sensitivity, friction, limits, hasItems, hasSelector, canRefire, unreadChat, meters = () => ({}), alerts = () => ({}), currentItem = () => null, onPause, onChat, onCycle }) {
  const fingers = new Map();                         // identificador do toque → o que aquele dedo está fazendo
  let aimHeld = false, wasRacing = false, lastUpdate = performance.now();
  const conditions = { hasItems, hasSelector };
  const layout = () => (isWatching() ? WATCHING : DRIVING).filter(b => !b.visible || conditions[b.visible]());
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

  function press(b) {
    if (b.id === 'pause') onPause();
    else if (b.id === 'chat') return;                // abre ao soltar: o teclado virtual só obedece nesse momento
    else if (b.id === 'cycle') onCycle(1);
    else if (b.id === 'aim') { aimHeld = !aimHeld; setTouchKey('aim', aimHeld); }
    else setTouchKey(b.action ?? b.code, true);
  }
  function release(b) {
    const key = b.action ?? b.code;
    if (key && !isHeld(b.id)) setTouchKey(key, false);
  }

  // Empurrão do analógico, em frações do raio, sem passar da borda.
  function pushStick(finger, touch) {
    const p = pointerOnStage(touch, stage);
    const dx = (p.x - finger.origin.x) / STICK.radius, dy = (p.y - finger.origin.y) / STICK.radius;
    const length = Math.max(1, Math.hypot(dx, dy));
    finger.push = { x: dx / length, y: dy / length };
    drive(finger.push);
  }
  function drive({ x, y }) {
    const amount = Math.max(0, Math.min(1, (Math.abs(x) - STEER_DEAD) / (STEER_FULL - STEER_DEAD)));
    setTouchKey('steerAxis', Math.sign(x) * amount);
    setTouchKey('brake', y > BRAKE_AT);
  }

  function releaseAll() {
    for (const [id, finger] of fingers) {
      if (!finger.racing) continue;
      fingers.delete(id);
      if (finger.button) release(finger.button);
      if (finger.stick) drive({ x: 0, y: 0 });
    }
    aimHeld = false;
    setTouchKey('aim', false);
    setTouchKey('accelerate', false);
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
        if (!finger.button && !isWatching() && !stickFinger() && stickZone(point.x, point.y)) {
          Object.assign(finger, { stick: true, origin: pointerOnStage(touch, stage), push: { x: 0, y: 0 } });
        }
        fingers.set(touch.identifier, finger);
        if (finger.button) press(finger.button);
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
      if (!finger.button) continue;
      if (finger.button.id === 'chat' && e.type === 'touchend') onChat();
      else release(finger.button);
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
    const held = b.id === 'aim' ? aimHeld : isHeld(b.id), alert = alerts()[b.id] && blink;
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

  function drawChip(ctx, b) {
    const held = isHeld(b.id), count = b.id === 'chat' ? unreadChat() : 0;
    ctx.globalAlpha = held ? HELD_ALPHA : IDLE_ALPHA;
    chamferRect(ctx, b, 5, COLOR.ink);
    chamferRect(ctx, { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 }, 4, held ? COLOR.selected : COLOR.tile);
    ctx.globalAlpha = held ? 1 : 0.9;
    const color = held ? COLOR.ink : COLOR.text;
    if (b.label) {
      const s = b.textScale ?? 1;
      ctxText(ctx, b.label, b.x + Math.round((b.width - textWidth(b.label, s)) / 2), b.y + Math.round((b.height - 7 * s) / 2), color, s);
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
      for (const b of layout()) (isRound(b) ? drawRound(ctx, b, blink) : drawChip(ctx, b));
    },
  };
}
