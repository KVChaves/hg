// Movimento da roda-gigante (sem dependências: o cenário e a regra usam a mesma conta). Ver game/ferrisWheel.js.

// `radius`: do eixo até o pino das cabines; `hang`: do pino até a base da cabine; `clearance`: vão entre a cabine
// mais baixa e o asfalto. `cabinHalf` e `cabinDepth`: meia largura e meia profundidade da cabine.
export const WHEEL = { radius: 30, gondolas: 14, hang: 4.6, clearance: 0.35, cabinHalf: 1.25, cabinDepth: 1.1, rimGap: 1.5 };
WHEEL.hub = WHEEL.radius + WHEEL.hang + WHEEL.clearance;   // altura do eixo sobre a pista

// Ângulo da roda no instante `time` (0: a cabine 0 no ponto mais baixo).
export const wheelAngle = (wheel, time) => wheel.dir * Math.PI * 2 * (time / wheel.period + wheel.phase);

// Cabine `k` no instante `time`: `lateral` (metros do centro da pista, positivo à direita), `pivot` (altura do pino
// sobre a pista), `bottom` (altura da base da cabine) e `sweep` (velocidade lateral, m/s).
export function gondolaAt(wheel, k, time, out = {}) {
  const theta = wheelAngle(wheel, time) + k * Math.PI * 2 / WHEEL.gondolas;
  out.lateral = WHEEL.radius * Math.sin(theta);
  out.pivot = WHEEL.hub - WHEEL.radius * Math.cos(theta);
  out.bottom = out.pivot - WHEEL.hang;
  out.sweep = WHEEL.radius * Math.cos(theta) * wheel.dir * Math.PI * 2 / wheel.period;
  return out;
}
