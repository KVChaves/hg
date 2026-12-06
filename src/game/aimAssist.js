import * as THREE from 'three';
import { cloakLevel } from './cloak.js';

// Ajuda de mira do jogo por toque: arrastar o dedo é bem menos preciso que o mouse. Com a arma na mão, perto de um
// carro visível, o olhar é puxado devagar até a borda dele e o arrasto fica mais lento. Não atira sozinha e não corrige
// o tiro: a bala continua saindo do centro da mira. Quem joga com mouse não tem nada disso.

const RANGE = 120;                                   // metros; além disso os pilotos mal se enxergam
const CONE = 0.13;                                   // radianos em volta da mira em que o carro puxa
const BODY_HEIGHT = 0.7, BODY_RADIUS = 0.6;          // metros: centro do carro e a folga onde já não puxa
const PULL_RATE = 6, MAX_PULL = 0.55;                // fração do erro por segundo e limite em radianos por segundo
const FRICTION = 0.55;                               // fator do arrasto com um carro na mira

export function createAimAssist({ opponents, camera, weapon, look, isHidden }) {
  const point = new THREE.Vector3();
  let onTarget = false;

  // O carro visível mais perto da mira, com o erro em radianos (yaw positivo à direita, pitch positivo acima).
  function nearest() {
    let best = null;
    const range = Math.min(RANGE, weapon.type.range);
    for (const op of opponents) {
      if (!op.group.visible || op.dead > 0 || cloakLevel(op) >= 0.5) continue;
      point.set(op.wx, op.wy + BODY_HEIGHT, op.wz);
      if (isHidden(point.x, point.y, point.z)) continue;
      point.applyMatrix4(camera.matrixWorldInverse);
      const distance = point.length();
      if (point.z >= 0 || distance > range) continue;
      const yaw = Math.atan2(point.x, -point.z), pitch = Math.atan2(point.y, -point.z);
      const slack = Math.atan(BODY_RADIUS / distance), error = Math.hypot(yaw, pitch);
      if (error > CONE + slack || (best && error >= best.error)) continue;
      best = { yaw, pitch, error, slack };
    }
    return best;
  }

  return {
    friction: () => (onTarget ? FRICTION : 1),
    // `limits`: até onde a cabeça vira agora (core/input.js).
    update(dt, active, limits) {
      const target = active && dt > 0 ? nearest() : null;
      onTarget = Boolean(target);
      if (!target || target.error <= target.slack) return;
      const excess = (target.error - target.slack) / target.error;
      const step = Math.min(target.error * excess * Math.min(1, PULL_RATE * dt), MAX_PULL * dt);
      const yaw = look.yaw - target.yaw / target.error * step, pitch = look.pitch + target.pitch / target.error * step;
      look.yaw = Math.max(limits.minYaw, Math.min(limits.maxYaw, yaw));
      look.pitch = Math.max(-limits.maxPitchDown, Math.min(limits.maxPitchUp, pitch));
    },
  };
}
