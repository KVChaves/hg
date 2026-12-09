// Sequência do carro destruído: o piloto puxa o volante para um lado e, num segundo, para o outro; o carro rebola,
// se inclina sobre duas rodas, capota, rola perdendo força, para de lado, tomba sobre as rodas e assenta.
// A regra é a mesma para qualquer piloto; a pose só depende do tempo decorrido.

export const RESPAWN_PROTECTION = 3.2;              // segundos sem levar dano depois de voltar

const LIFE_LOST_PER_DESTRUCTION = 0.165, MIN_LIFE = 0.5;

// Meia altura e meia largura do carro: a altura do centro depende de qual lado encosta no chão.
const HALF_HEIGHT = 0.71, HALF_WIDTH = 0.97;
const ROLL_EASING = 2.2;                            // perde giro ao rolar e ganha ao tombar

// duration: segundos até voltar a correr; rollingEnd: chega deitado de lado; landedAt: as rodas tocam o chão.
// bounces: início, fim e altura de cada quicada. rollStart: o giro de verdade começa, já com o carro inclinado pela guinada.
const WRECK = {
  duration: 5.2, rollingEnd: 3.1, landedAt: 4.05, turns: 2, rollStart: 0.5, slide: 1.1,
  bounces: [[1.8, 2.4, 0.3], [2.4, 2.85, 0.12]],
};

// Volante do piloto, de 0 a 1 em volta do instante da batida, visto no lado de quem vai tombar (positivo = para o lado de fora, que é
// o lado em que o carro tomba; negativo = o contrário): reage, puxa para um lado, desvia para o outro com mais força e solta.
// [segundo, volante]; entre os pontos a mudança é suave, mas curta, para o movimento parecer um tranco.
const STEER_KEYS = [[0, 0], [0.05, 0], [0.22, -0.85], [0.36, -0.8], [0.54, 1], [1.1, 1], [1.75, 0]];
const YAW_GAIN = 1.15, YAW_TAU = 0.07, LEAN_GAIN = 0.26, LEAN_TAU = 0.12, YAW_FADE = [0.8, 0.65, 0.85], UNWIND_FROM = 1.25, TABLE_STEP = 1 / 120;

// Depois de tocar o chão a suspensão balança e para.
const SETTLE_LIFT = 0.22, SETTLE_ROLL = 0.18, SETTLE_DECAY = 5, SETTLE_LIFT_RATE = 9, SETTLE_ROLL_RATE = 11;

// Fração da vida total com que o carro volta depois de ser destruído `times` vezes.
export const lifeAfterDestruction = times => Math.max(MIN_LIFE, 1 - times * LIFE_LOST_PER_DESTRUCTION);

// `direction` 1 tomba para a esquerda; `startRoll` é a inclinação que o carro já tinha.
export function createFlip({ direction = 1, startRoll = 0 } = {}) {
  return { direction, startRoll, finalRoll: WRECK.turns * Math.PI * 2, ...WRECK };
}

const elapsedIn = (flip, timer) => flip.duration - timer;
export const flipLandingTime = (flip, timer) => flip.landedAt - elapsedIn(flip, timer);

// Oscilação que morre até zerar exatamente no fim da animação.
function settle(flip, elapsed, size, rate) {
  const s = elapsed - flip.landedAt, span = flip.duration - flip.landedAt;
  return size * Math.exp(-SETTLE_DECAY * s) * Math.sin(rate * s) * (1 - s / span);
}

const smooth = t => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

function steerKeyed(t) {
  const last = STEER_KEYS[STEER_KEYS.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < STEER_KEYS.length - 1; i++) {
    const [a, x] = STEER_KEYS[i], [b, y] = STEER_KEYS[i + 1];
    if (t >= a && t < b) return x + (y - x) * smooth((t - a) / (b - a));
  }
  return 0;
}

// O carro responde ao volante com atraso: o corpo gira devagar atrás da mão e a carroceria se inclina um pouco depois, e a guinada
// perde força quando as rodas saem do chão. Calculado uma vez, em passos fixos, porque a pose só recebe o tempo decorrido.
const STEER_TABLE = [], YAW_TABLE = [], LEAN_TABLE = [];
{
  let yawFollow = 0, lean = 0, yaw = 0;
  const [fadeStart, fadeLength, fadeAmount] = YAW_FADE;
  for (let t = 0; t <= WRECK.duration + TABLE_STEP; t += TABLE_STEP) {
    const steer = steerKeyed(t);
    yawFollow += (steer - yawFollow) * (1 - Math.exp(-TABLE_STEP / YAW_TAU));
    lean += (steer - lean) * (1 - Math.exp(-TABLE_STEP / LEAN_TAU));
    yaw += YAW_GAIN * yawFollow * (1 - fadeAmount * smooth((t - fadeStart) / fadeLength)) * TABLE_STEP;
    STEER_TABLE.push(steer); YAW_TABLE.push(yaw); LEAN_TABLE.push(lean);
  }
}
function tabled(table, elapsed) {
  const at = Math.max(0, Math.min(table.length - 1.001, elapsed / TABLE_STEP)), i = Math.floor(at);
  return table[i] + (table[i + 1] - table[i]) * (at - i);
}

// Volante do piloto no mesmo sentido de `car.visualSteer` (positivo = para a direita), para a cabine e as rodas dianteiras.
export function flipSteer(flip, timer) {
  return tabled(STEER_TABLE, elapsedIn(flip, timer)) * flip.direction;
}

// Guinada do corpo: vai para um lado, é puxada para o outro e vai alinhando durante o giro até pousar reto.
function swerveAt(flip, elapsed) {
  const unwind = smooth((elapsed - UNWIND_FROM) / (flip.landedAt - UNWIND_FROM));
  return -flip.direction * tabled(YAW_TABLE, elapsed) * (1 - unwind);
}

// O carro escorrega de lado para o lado em que o volante puxou, sem sair do chão.
function slideAt(flip, elapsed) {
  return flip.direction * flip.slide * smooth(elapsed / flip.landedAt) * (1 - smooth((elapsed - flip.rollingEnd) / (flip.duration - flip.rollingEnd)));
}

function rollAt(flip, elapsed) {
  const onSide = flip.finalRoll - Math.PI / 2;
  const lean = flip.startRoll + LEAN_GAIN * tabled(LEAN_TABLE, elapsed);   // o peso passa para fora da curva que o volante fez
  if (elapsed < flip.rollingEnd) {
    const t = Math.max(0, elapsed - flip.rollStart) / (flip.rollingEnd - flip.rollStart);
    return lean + (onSide - lean) * smooth(t) ** 1.3;
  }
  if (elapsed < flip.landedAt) {
    const falling = (elapsed - flip.rollingEnd) / (flip.landedAt - flip.rollingEnd);
    return onSide + (flip.finalRoll - onSide) * falling ** ROLL_EASING;
  }
  return flip.finalRoll + settle(flip, elapsed, SETTLE_ROLL, SETTLE_ROLL_RATE);
}

function liftAt(flip, elapsed) {
  const bounce = flip.bounces.find(([start, end]) => elapsed >= start && elapsed < end);
  if (bounce) {
    const [start, end, height] = bounce, t = (elapsed - start) / (end - start);
    return height * 4 * t * (1 - t);
  }
  return elapsed < flip.landedAt ? 0 : Math.abs(settle(flip, elapsed, SETTLE_LIFT, SETTLE_LIFT_RATE));
}

// Altura do centro do carro acima do chão: depende de qual lado encosta e de quanto ele quicou.
function centerHeight(roll, lift) {
  return lift + HALF_HEIGHT * Math.abs(Math.cos(roll)) + HALF_WIDTH * Math.abs(Math.sin(roll));
}

// Quanto o meio do carro está acima da posição normal; zero quando ele não está capotando.
export function flipElevation(flip, timer) {
  const elapsed = elapsedIn(flip, timer);
  return centerHeight(rollAt(flip, elapsed), liftAt(flip, elapsed)) - HALF_HEIGHT;
}

// Inclina um objeto já posicionado no chão, girando em volta do meio do carro.
function poseRolled(object, roll, lift, swerve, slide) {
  object.rotation.y += swerve;
  object.position.x += Math.cos(object.rotation.y) * slide;
  object.position.z -= Math.sin(object.rotation.y) * slide;
  const yaw = object.rotation.y, side = HALF_HEIGHT * Math.sin(roll);
  object.position.x += Math.cos(yaw) * side;
  object.position.z -= Math.sin(yaw) * side;
  object.position.y += centerHeight(roll, lift) - HALF_HEIGHT * Math.cos(roll);
  object.rotation.z += roll;
}

export function poseFlippingCar(object, flip, timer) {
  const elapsed = elapsedIn(flip, timer);
  poseRolled(object, rollAt(flip, elapsed) * flip.direction, liftAt(flip, elapsed), swerveAt(flip, elapsed), slideAt(flip, elapsed));
}
