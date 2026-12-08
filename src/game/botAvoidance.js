import { TRACK_WIDTH } from '../config.js';
import { wrapDistance } from '../world/track.js';

// Desvio de obstáculos dos bots. Roda depois de toda a outra direção (tática, ultrapassagem, armadilhas), então
// manda por último: escolhe uma faixa livre de tudo o que vem pela frente e, se não der para chegar nela a tempo,
// freia. A troca de faixa não depende da velocidade, então mesmo parado atrás de algo inquebrável o bot sai de lado.

export const CAR_HALF_WIDTH = 0.95, CAR_HALF_LENGTH = 1.8;
const SIGHT = 60, SIGHT_TIME = 2.2;                  // vê a 60 m ou 2,2 s à frente
const CLEARANCE = CAR_HALF_WIDTH + 0.5;              // do centro do carro à borda do obstáculo
const SIDE_SPEED = 6;                                // m/s de lado que o bot conta para saber se dá tempo
// Chance de o bot perceber o que quebra (decidida uma vez por obstáculo). A barreira inflável é arma de outro piloto
// e engana mais. O que não quebra é sempre desviado: bater nele não abre caminho.
const NOTICE = 0.92, NOTICE_BARRIER = 0.65;
const MIN_SPEED_BREAKABLE = 8;                       // sem tempo de desviar do que quebra, passa por cima sem parar

// Faixa que o obstáculo ocupa: a árvore caída cobre da base até a outra ponta.
export function obstacleSpan(ob) {
  if (ob.motion === 'topple') return { lane: ob.lane - ob.side * ob.type.length / 2, halfWidth: ob.type.length / 2 };
  return { lane: ob.lane, halfWidth: ob.type.halfWidth };
}

// Trechos de faixa fechados à frente de `op`, do mais perto ao mais longe.
function blocksAhead(op, obstacles) {
  const sight = Math.max(SIGHT, op.v * SIGHT_TIME), blocks = [];
  for (const ob of obstacles) {
    if (ob.dead || (ob.motion === 'topple' && ob.phase === 'idle')) continue;   // a árvore de pé ainda não atrapalha
    const reach = ob.type.halfLength + CAR_HALF_LENGTH, ahead = wrapDistance(ob.dist - op.dist);
    if (ahead < -reach || ahead > sight) continue;
    if (!ob.type.solid) {
      if (!ob.decisions.has(op)) ob.decisions.set(op, Math.random() < (ob.type.life ? NOTICE_BARRIER : NOTICE));
      if (!ob.decisions.get(op)) continue;
    }
    const speed = ob.motion === 'drive' && ob.travelled < ob.kind.travel ? ob.kind.speed : 0;
    const gap = Math.max(0, ahead - reach), time = gap / Math.max(op.v - speed, 5);
    let { lane, halfWidth } = obstacleSpan(ob);
    let low = lane - halfWidth, high = lane + halfWidth;
    if (ob.motion === 'cross') {                     // quem atravessa: onde está e onde vai estar quando o bot chegar
      const waiting = ob.phase === 'warning' ? Math.max(0, ob.kind.warning - ob.t) : 0;
      const move = ob.walk * ob.kind.speed * Math.max(0, time - waiting);
      low += Math.min(0, move);
      high += Math.max(0, move);
    }
    blocks.push({ low: low - CLEARANCE, high: high + CLEARANCE, gap, time, speed, solid: Boolean(ob.type.solid) });
  }
  return blocks.sort((a, b) => a.gap - b.gap);
}

const inside = (lane, block) => lane > block.low + 0.01 && lane < block.high - 0.01;

// Faixa livre mais cômoda: perto de onde está e de onde queria ir, sem cruzar na frente do que já está em cima.
function freeLane(op, blocks, limit) {
  const candidates = [op.laneTarget, op.lane, -limit, limit, ...blocks.flatMap(block => [block.low, block.high])];
  let best = null, bestCost = Infinity;
  for (const lane of candidates) {
    if (Math.abs(lane) > limit + 0.01 || blocks.some(block => inside(lane, block))) continue;
    const crossing = blocks.filter(block => {
      const from = Math.min(op.lane, lane), to = Math.max(op.lane, lane);
      return from < block.high - 0.01 && to > block.low + 0.01 && !inside(op.lane, block) && Math.abs(lane - op.lane) / SIDE_SPEED > block.time;
    }).length;
    const cost = Math.abs(lane - op.lane) + 0.3 * Math.abs(lane - op.laneTarget) + 100 * crossing;
    if (cost < bestCost) { best = lane; bestCost = cost; }
  }
  return best;
}

// Ajusta `op.laneTarget` e devolve a velocidade máxima para não bater (Infinity quando o caminho está livre).
// `limit`: até onde vai a faixa neste trecho.
export function avoidObstacles(op, obstacles, limit = TRACK_WIDTH / 2 - 1.2) {
  const blocks = blocksAhead(op, obstacles);
  if (!blocks.length) return Infinity;
  const wanted = blocks.filter(block => inside(op.laneTarget, block) || inside(op.lane, block));
  const crosses = blocks.some(block => Math.min(op.lane, op.laneTarget) < block.high && Math.max(op.lane, op.laneTarget) > block.low);
  if (!wanted.length && !crosses) return Infinity;

  // Sem faixa livre de tudo, resolve primeiro o que está mais perto.
  let count = blocks.length, lane = null;
  while (count > 0 && (lane = freeLane(op, blocks.slice(0, count), limit)) === null) count--;
  if (lane !== null) {
    op.laneTarget = lane;
    op.laneHold = Math.max(op.laneHold, 0.4);
    op.dodgeTime = Math.max(op.dodgeTime, 0.2);      // troca de faixa rápida
  }

  let cap = Infinity;
  for (const block of blocks) {
    if (!inside(op.lane, block)) continue;
    // Quanto falta andar de lado para sair da frente e se isso cabe antes de chegar.
    const side = lane === null ? Infinity : lane >= block.high - 0.01 ? block.high - op.lane : op.lane - block.low;
    const needed = side / SIDE_SPEED;
    if (needed <= block.time) continue;
    const floor = block.solid || lane === null ? 0 : MIN_SPEED_BREAKABLE;   // sem saída: espera passar
    cap = Math.min(cap, Math.max(floor, block.speed + (needed === Infinity ? block.gap - 3 : block.gap / needed)));
  }
  return Math.max(0, cap);
}
