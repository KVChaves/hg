// Câmbio automático: a marcha sobe e desce com a velocidade; cada uma puxa um tanto e a subida corta o motor.
// Quem anda (carro do jogador ou bot) guarda `gear` e `shiftCut`.

import { GEAR_ACCEL, SHIFT_CUT } from '../config.js';

const UPPER_KMH = [30, 55, 80, 100];                 // limite de cima da 1ª à 4ª; a 5ª não tem
const DOWNSHIFT_MARGIN = 6;                          // km/h abaixo do limite para reduzir: não fica trocando em cima dele
const TOP_GEAR_KMH = 130;                            // onde o giro da 5ª chega ao fim
const ENGINE_TAPER = 4;                              // m/s: perto da máxima o motor vai perdendo força
export const GEAR_LABELS = ['R', '1', '2', '3', '4', '5'];

// Posição na grade em H: [coluna 0-2, linha 0=cima 1=meio 2=baixo]
const GATE = { N: [1, 1], 1: [0, 0], 2: [0, 2], 3: [1, 0], 4: [1, 2], 5: [2, 0], R: [2, 2] };

// `forward` em m/s; `pushing` diz se o pé está no acelerador (só aí a troca corta o motor).
export function shiftGear(racer, forward, pushing, dt) {
  racer.shiftCut = Math.max(0, racer.shiftCut - dt);
  const kmh = forward * 3.6, before = racer.gear;
  while (racer.gear <= UPPER_KMH.length && kmh >= UPPER_KMH[racer.gear - 1]) racer.gear++;
  while (racer.gear > 1 && kmh < UPPER_KMH[racer.gear - 2] - DOWNSHIFT_MARGIN) racer.gear--;
  if (racer.gear > before && pushing) racer.shiftCut = SHIFT_CUT;
}

export function engineAccel(racer, forward, top) {
  if (racer.shiftCut > 0) return 0;
  return GEAR_ACCEL[racer.gear - 1] * Math.max(0, Math.min(1, (top - forward) / ENGINE_TAPER));
}

export function readGearbox(car, throttleHeld) {
  const kmh = Math.abs(car.speed) * 3.6;
  const reversing = car.speed < -0.5;
  const parked = car.speed < 0.3 && !reversing && !throttleHeld;

  const index = reversing ? 0 : car.gear;
  const low = index > 1 ? UPPER_KMH[index - 2] : 0;
  const high = UPPER_KMH[Math.max(index - 1, 0)] ?? TOP_GEAR_KMH;
  const rpm = reversing
    ? Math.min(kmh / 40, 1)
    : Math.min(Math.max((kmh - low) / (high - low), 0) * 0.75 + 0.15, 1);

  return { kmh, index, shifting: car.shiftCut > 0, label: GEAR_LABELS[index], rpm, gate: parked ? GATE.N : GATE[GEAR_LABELS[index]] };
}
