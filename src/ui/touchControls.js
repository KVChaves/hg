import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { look, setTouchKey } from '../core/input.js';
import { chamferRect, COLOR, inside, pointerOnStage } from './panelKit.js';

// Controles de toque da corrida, desenhados no HUD, com dois analógicos. O carro acelera sozinho; o analógico esquerdo
// dirige (para baixo freia e dá ré) e o direito atira enquanto o dedo está nele, girando a mira para onde é empurrado.
// Arrastar numa área livre mira sem atirar. O drift fica do lado do tiro, para segurar enquanto o outro polegar dirige.
// Fora da corrida, o arrasto do dedo vira arrasto de mouse (girar o carro, controles deslizantes, cores) e rolagem.

const LOOK_SPEED = 0.0055, PITCH_SHARE = 0.7;        // radianos por pixel de tela arrastado
const SCROLL_STEP = 24;                              // pixels do jogo por passo de rolagem
const SLOP = 4;
const IDLE_ALPHA = 0.5, HELD_ALPHA = 0.9;
const STICK_RADIUS = 46, KNOB_RADIUS = 20;           // pixels do jogo
const STEER_DEAD = 0.12, STEER_FULL = 0.85;          // fração do raio: abaixo não vira, a partir daí o volante vai ao fim
const BRAKE_AT = 0.6;                                // fração do raio para baixo que freia
const AIM_DEAD = 0.1, AIM_RATE = 2.4, AIM_CURVE = 1.7;   // radianos por segundo no fim do curso; a curva dá precisão no meio
// `zone`: onde o dedo pode pousar para pegar o analógico (vale também nas faixas pretas ao lado do jogo); o centro dele
// passa a ser o ponto do toque.
const STICKS = {
  move: { x: 74, y: 290, label: '', color: COLOR.tile, zone: (x, y) => x < 190 && y > 232 },
  fire: { x: 566, y: 290, label: 'FOGO', color: COLOR.rust, zone: (x, y) => x > 514 && y > 232 },
};

const button = (id, label, x, y, width, height, extra = {}) => ({ id, label, x, y, width, height, ...extra });

const DRIVING = [
  button('pause', 'II', 4, 4, 34, 24),
  button('chat', 'CHAT', 42, 4, 40, 24),
  button('scoreboard', 'TABELA', 86, 4, 48, 24, { action: 'scoreboard' }),
  button('handbrake', 'DRIFT', 444, 296, 66, 58, { action: 'handbrake' }),
  button('nitro', 'NITRO', 444, 232, 66, 58, { action: 'nitro' }),
  button('aim', 'MIRA', 388, 306, 50, 48),
  button('extinguisher', 'EXTINTOR', 384, 254, 54, 46, { action: 'extinguisher' }),
  button('reload', 'RECARGA', 582, 178, 52, 46, { action: 'reload' }),
  button('trap', 'ITEM', 526, 178, 50, 46, { action: 'trap' }),
  button('cycle', 'TROCAR', 470, 178, 50, 46, { visible: 'hasItems' }),
  button('rearView', 'ATRAS', 6, 180, 68, 46, { action: 'rearView' }),
  button('fireMode', 'MODO', 80, 180, 52, 46, { action: 'fireMode', visible: 'hasSelector' }),
];
const WATCHING = [
  DRIVING[0], DRIVING[1], DRIVING[2],
  button('previous', '<', 6, 300, 68, 54, { code: 'ArrowLeft', scale: 3 }),
  button('next', '>', 80, 300, 68, 54, { code: 'ArrowRight', scale: 3 }),
  button('leave', 'SAIR', 560, 300, 74, 54, { code: 'Space', scale: 2 }),
];

export function createTouchControls({ stage, isRacing, isWatching, sensitivity, friction, limits, hasItems, hasSelector, canRefire, unreadChat, onPause, onChat, onCycle }) {
  const fingers = new Map();                         // identificador do toque → o que aquele dedo está fazendo
  let aimHeld = false, wasRacing = false, lastUpdate = performance.now();
  const conditions = { hasItems, hasSelector };
  const layout = () => (isWatching() ? WATCHING : DRIVING).filter(b => !b.visible || conditions[b.visible]());

  // Toques nas faixas pretas ao lado do jogo contam como a borda dele.
  const onStage = touch => {
    const p = pointerOnStage(touch, stage);
    return { x: Math.max(0, Math.min(VIEW.width - 1, p.x)), y: Math.max(0, Math.min(VIEW.height - 1, p.y)) };
  };
  const buttonAt = ({ x, y }) => layout().find(b => inside({ x: b.x - SLOP, y: b.y - SLOP, width: b.width + SLOP * 2, height: b.height + SLOP * 2 }, x, y));
  const isHeld = id => [...fingers.values()].some(finger => finger.button?.id === id);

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

  const stickFinger = name => [...fingers.values()].find(finger => finger.stick === name);
  // Qual analógico o toque pega, se ainda está livre. Espectando não há nenhum.
  function stickAt({ x, y }) {
    if (isWatching()) return null;
    return Object.keys(STICKS).find(name => STICKS[name].zone(x, y) && !stickFinger(name)) ?? null;
  }
  // Empurrão do analógico, em frações do raio, sem passar da borda.
  function pushStick(finger, touch) {
    const p = pointerOnStage(touch, stage);
    const dx = (p.x - finger.origin.x) / STICK_RADIUS, dy = (p.y - finger.origin.y) / STICK_RADIUS;
    const length = Math.max(1, Math.hypot(dx, dy));
    finger.push = { x: dx / length, y: dy / length };
    if (finger.stick === 'move') drive(finger.push);
  }
  function drive({ x, y }) {
    const amount = Math.max(0, Math.min(1, (Math.abs(x) - STEER_DEAD) / (STEER_FULL - STEER_DEAD)));
    setTouchKey('steerAxis', Math.sign(x) * amount);
    setTouchKey('brake', y > BRAKE_AT);
  }
  function releaseStick(name) {
    if (name === 'move') drive({ x: 0, y: 0 });
    else setTouchKey('fire', false);
  }
  // O analógico de tiro gira a mira enquanto está empurrado.
  function turn(dt) {
    const finger = stickFinger('fire');
    if (!finger) return;
    const { x, y } = finger.push, length = Math.hypot(x, y);
    if (length > AIM_DEAD) {
      const speed = AIM_RATE * ((length - AIM_DEAD) / (1 - AIM_DEAD)) ** AIM_CURVE / length;
      turnHead(x * speed * dt, y * speed * dt * PITCH_SHARE);
    }
    // Arma de um tiro por clique: com o dedo no analógico, o gatilho é apertado de novo assim que ela fica pronta.
    if (canRefire()) {
      setTouchKey('fire', false);
      setTouchKey('fire', true);
    }
  }

  function releaseAll() {
    for (const [id, finger] of fingers) {
      if (!finger.racing) continue;
      fingers.delete(id);
      if (finger.button) release(finger.button);
      if (finger.stick) releaseStick(finger.stick);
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
        finger.button = buttonAt(onStage(touch)) ?? null;
        const raw = pointerOnStage(touch, stage);
        finger.stick = finger.button ? null : stickAt(raw);
        if (finger.stick) Object.assign(finger, { origin: raw, push: { x: 0, y: 0 } });
        fingers.set(touch.identifier, finger);
        if (finger.button) press(finger.button);
        if (finger.stick === 'fire') setTouchKey('fire', true);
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
        else if (!finger.button) drag(finger, touch);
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
      if (finger.stick) releaseStick(finger.stick);
      if (!finger.button) continue;
      if (finger.button.id === 'chat' && e.type === 'touchend') onChat();
      else release(finger.button);
    }
  };
  addEventListener('touchend', end, { passive: false });
  addEventListener('touchcancel', end, { passive: false });

  function drawButton(ctx, b) {
    const held = b.id === 'aim' ? aimHeld : isHeld(b.id);
    ctx.globalAlpha = held ? HELD_ALPHA : IDLE_ALPHA;
    chamferRect(ctx, b, 6, COLOR.ink);
    chamferRect(ctx, { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 }, 5, held ? COLOR.selected : COLOR.tile);
    ctx.globalAlpha = held ? 1 : 0.85;
    const count = b.id === 'chat' ? unreadChat() : 0;
    const label = count ? `CHAT ${count > 9 ? '9+' : count}` : b.label, scale = b.scale ?? 1;
    ctxText(ctx, label, b.x + Math.round((b.width - textWidth(label, scale)) / 2), b.y + Math.round((b.height - 7 * scale) / 2), held ? COLOR.ink : count ? COLOR.selected : COLOR.text, scale);
    ctx.globalAlpha = 1;
  }

  function disc(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    for (let row = -radius; row < radius; row++) {
      const half = Math.round(Math.sqrt(radius * radius - (row + 0.5) ** 2));
      ctx.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2, 1);
    }
  }
  // Parado, o analógico fica no seu canto; com o dedo, aparece onde ele pousou.
  function drawStick(ctx, name) {
    const stick = STICKS[name], finger = stickFinger(name);
    const center = finger?.origin ?? stick, push = finger?.push ?? { x: 0, y: 0 };
    const x = center.x + push.x * STICK_RADIUS, y = center.y + push.y * STICK_RADIUS;
    ctx.globalAlpha = 0.3;
    disc(ctx, center.x, center.y, STICK_RADIUS + 2, COLOR.ink);
    disc(ctx, center.x, center.y, STICK_RADIUS, stick.color);
    ctx.globalAlpha = finger ? HELD_ALPHA : IDLE_ALPHA + 0.2;
    disc(ctx, x, y, KNOB_RADIUS + 1, COLOR.ink);
    disc(ctx, x, y, KNOB_RADIUS, finger ? COLOR.selected : stick.color);
    ctx.globalAlpha = 1;
    if (stick.label) ctxText(ctx, stick.label, Math.round(x - textWidth(stick.label) / 2), Math.round(y) - 3, finger ? COLOR.ink : COLOR.text);
    else for (const [arrow, side] of [['<', -1], ['>', 1]]) ctxText(ctx, arrow, Math.round(center.x + side * 34 - textWidth(arrow, 2) / 2), Math.round(center.y) - 7, COLOR.text, 2);
    if (name === 'move') ctxText(ctx, 'RE', Math.round(center.x - textWidth('RE') / 2), Math.round(center.y) + 31, COLOR.muted);
  }

  return {
    // Uma vez por quadro, antes do carro: acelera sozinho (menos com o freio), gira a mira pelo analógico e solta tudo
    // quando a corrida sai da tela.
    update() {
      const now = performance.now(), dt = Math.min(0.05, (now - lastUpdate) / 1000);
      lastUpdate = now;
      const racing = isRacing();
      if (wasRacing && !racing) releaseAll();
      wasRacing = racing;
      if (!racing) return;
      if (isWatching()) for (const [id, finger] of fingers) if (finger.stick) { releaseStick(finger.stick); fingers.delete(id); }
      turn(dt);
      setTouchKey('accelerate', !isWatching() && !(stickFinger('move')?.push.y > BRAKE_AT));
    },
    draw(ctx) {
      if (!isRacing()) return;
      if (!isWatching()) for (const name in STICKS) drawStick(ctx, name);
      for (const b of layout()) drawButton(ctx, b);
    },
  };
}
