import * as THREE from 'three';
import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { cloakLevel } from '../game/cloak.js';

// Nome discreto sobre os carros próximos: aparece aos poucos conforme a distância diminui.

const FADE_START = 48, FULL_AT = 22, MAX_ALPHA = 0.7, HEIGHT_ABOVE_CAR = 1.9;
const point = new THREE.Vector3(), inCamera = new THREE.Vector3();

// `isHidden(x, y, z)` diz se o ponto está atrás de algo da cabine.
export function drawRacerNames(ctx, camera, racers, isHidden) {
  camera.updateMatrixWorld();
  for (const racer of racers) {
    point.set(racer.wx, racer.wy + HEIGHT_ABOVE_CAR, racer.wz);
    inCamera.copy(point).applyMatrix4(camera.matrixWorldInverse);
    if (inCamera.z >= 0 || cloakLevel(racer) > 0) continue;   // camuflado: o nome some junto
    const distance = inCamera.length();
    if (distance >= FADE_START) continue;

    point.project(camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
    if (isHidden?.(racer.wx, racer.wy + HEIGHT_ABOVE_CAR, racer.wz)) continue;

    const x = Math.round((point.x + 1) / 2 * VIEW.width - textWidth(racer.name) / 2);
    const y = Math.round((1 - point.y) / 2 * VIEW.height);
    ctx.globalAlpha = MAX_ALPHA * Math.min(1, (FADE_START - distance) / (FADE_START - FULL_AT));
    ctxText(ctx, racer.name, x + 1, y + 1, '#000000');
    ctxText(ctx, racer.name, x, y, '#e8e4d8');
  }
  ctx.globalAlpha = 1;
}

// Visor de caçador (vidro, game/carUpgrades.js): com a visão prejudicada, cada rival ao alcance ganha um losango vermelho
// por cima do carro, que atravessa fumaça, neblina e escuridão. Quem está camuflado continua sumido.
const HUNT_REACH = 160, MARK_SIZE = 4, MARK_HEIGHT = 1.2;
export function drawHunterMarks(ctx, camera, racers) {
  camera.updateMatrixWorld();
  for (const racer of racers) {
    if (racer.dead > 0 || cloakLevel(racer) > 0) continue;
    point.set(racer.wx, racer.wy + MARK_HEIGHT, racer.wz);
    inCamera.copy(point).applyMatrix4(camera.matrixWorldInverse);
    if (inCamera.z >= 0 || inCamera.length() > HUNT_REACH) continue;
    point.project(camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
    const x = Math.round((point.x + 1) / 2 * VIEW.width), y = Math.round((1 - point.y) / 2 * VIEW.height);
    for (let row = -MARK_SIZE; row <= MARK_SIZE; row++) {
      const half = MARK_SIZE - Math.abs(row);
      ctx.fillStyle = '#200000';
      ctx.fillRect(x - half - 1, y + row, half * 2 + 3, 1);
      ctx.fillStyle = Math.abs(row) === MARK_SIZE ? '#ff8080' : '#e82020';
      ctx.fillRect(x - half, y + row, half * 2 + 1, 1);
    }
  }
}
