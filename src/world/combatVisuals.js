import * as THREE from 'three';
import { effectTexture } from './effectSprites.js';
import { nearestIndex, track } from './track.js';
import { TRACK_WIDTH } from '../config.js';

// Efeitos de combate dos adversários na pista: rastro das balas, clarão no carro e explosões.

const SHOT_POOL = 10, EXPLOSION_POOL = 6;
const FIREBALLS = 36, PUFFS = 36, SCORCHES = 10;
const FIREBALL_LIFE = 0.5, PUFF_LIFE = 1.4, SCORCH_LIFE = 9, GRAVITY = 14;
const SHOT_LIFE = 0.06, EXPLOSION_LIFE = 0.55, EXPLOSION_START_SIZE = 1.2, EXPLOSION_GROWTH = 5;
// Marca de queimado: só no asfalto e só quando a explosão foi rente a ele (no ar, fora da estrada, sobre um vão ou no
// tubo ela ficaria solta no cenário, parecendo uma sombra sem dono).
const SCORCH_SIZE = [4, 5.5], SCORCH_OPACITY = 0.5, SCORCH_BELOW = 1, SCORCH_ABOVE = 1.8, SCORCH_MAX_ROLL = 0.05;

const glowing = color => new THREE.MeshBasicMaterial({ color, fog: false });

export function createCombatVisuals(scene) {
  const tracerShape = new THREE.BoxGeometry(0.06, 0.06, 1);
  // A imagem do clarão traz dois quadros lado a lado; cada disparo mostra um deles.
  const flashFrames = [0, 1].map(frame => {
    const map = effectTexture('muzzle-flash');
    map.repeat.set(0.5, 1);
    map.offset.set(frame * 0.5, 0);
    return new THREE.SpriteMaterial({ map, fog: false, transparent: true, depthWrite: false });
  });
  const fireMap = effectTexture('fireball'), smokeMap = effectTexture('smoke-puff'), softMap = effectTexture('soft');
  const fireShape = new THREE.IcosahedronGeometry(1, 1);

  const hidden = mesh => { mesh.visible = false; scene.add(mesh); return mesh; };
  const shots = Array.from({ length: SHOT_POOL }, () => ({
    tracer: hidden(new THREE.Mesh(tracerShape, glowing(0xffd890))),
    flash: hidden(new THREE.Sprite(flashFrames[0])),
    life: 0,
  }));
  const explosions = Array.from({ length: EXPLOSION_POOL }, () => ({
    mesh: hidden(new THREE.Mesh(fireShape, new THREE.MeshBasicMaterial({ color: 0xffc040, fog: false, transparent: true, depthWrite: false }))), age: EXPLOSION_LIFE,
  }));

  const particle = (map, extra) => ({ mesh: hidden(new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...extra }))), age: 0, life: 0, vx: 0, vy: 0, vz: 0, size: 1 });
  const fireballs = Array.from({ length: FIREBALLS }, () => particle(fireMap, { fog: false }));
  const puffs = Array.from({ length: PUFFS }, () => particle(smokeMap));
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const scorches = Array.from({ length: SCORCHES }, () => ({
    mesh: hidden(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: softMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))), age: SCORCH_LIFE,
  }));
  let nextFireball = 0, nextPuff = 0, nextScorch = 0;

  // Deita a marca no asfalto embaixo de (x, y, z), na inclinação da pista. Sem chão ali, não marca.
  function leaveScorch(x, y, z) {
    const k = nearestIndex(x, z, -1);
    if (track.gap[k] || Math.abs(track.roll[k]) > SCORCH_MAX_ROLL) return;
    const n = Math.hypot(track.tx[k], track.tz[k]) || 1, tx = track.tx[k] / n, tz = track.tz[k] / n;
    const dx = x - track.px[k], dz = z - track.pz[k], along = dx * tx + dz * tz, lane = -dx * tz + dz * tx;
    const room = TRACK_WIDTH / 2 - Math.abs(lane);             // da explosão até a beira do asfalto
    const ground = track.py[k] + track.slope[k] * along;
    if (room < 1 || y - ground < -SCORCH_BELOW || y - ground > SCORCH_ABOVE) return;
    const scorch = scorches[nextScorch++ % SCORCHES];
    scorch.age = 0;
    scorch.mesh.position.set(x, ground + 0.06, z);
    scorch.mesh.rotation.set(Math.atan(track.slope[k]), Math.atan2(-tx, -tz), 0, 'YXZ');
    scorch.mesh.scale.setScalar(Math.min(SCORCH_SIZE[0] + Math.random() * (SCORCH_SIZE[1] - SCORCH_SIZE[0]), 2 * room + 1));
    scorch.mesh.visible = true;
  }

  // Corrida nova: nada do mapa anterior fica na tela.
  function reset() {
    for (const { mesh } of [...fireballs, ...puffs, ...scorches]) mesh.visible = false;
    for (const explosion of explosions) { explosion.mesh.visible = false; explosion.age = EXPLOSION_LIFE; }
    for (const shot of shots) { shot.tracer.visible = shot.flash.visible = false; shot.life = 0; }
  }

  function launch(p, x, y, z, speed, rise, life, size) {
    const angle = Math.random() * Math.PI * 2, out = speed * (0.4 + Math.random() * 0.6);
    Object.assign(p, { age: 0, life: life * (0.7 + Math.random() * 0.6), vx: Math.cos(angle) * out, vy: rise * (0.5 + Math.random()), vz: Math.sin(angle) * out, size });
    p.mesh.position.set(x, y, z);
    p.mesh.material.rotation = Math.random() * Math.PI * 2;
    p.mesh.visible = true;
  }

  function drift(list, dt, gravity, scaleAt, opacityAt) {
    for (const p of list) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) { p.mesh.visible = false; continue; }
      p.vy -= gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.size * scaleAt(t));
      p.mesh.material.opacity = opacityAt(t);
    }
  }

  function showShot(from, to) {
    const shot = shots.reduce((oldest, candidate) => (candidate.life < oldest.life ? candidate : oldest));
    shot.life = SHOT_LIFE;
    shot.tracer.position.copy(from).lerp(to, 0.5);
    shot.tracer.scale.z = from.distanceTo(to);
    shot.tracer.lookAt(to);
    shot.tracer.visible = true;
    shot.flash.position.copy(from);
    shot.flash.material = flashFrames[Math.random() < 0.5 ? 0 : 1];
    shot.flash.scale.setScalar(0.8 + Math.random() * 0.5);
    shot.flash.visible = true;
  }

  function explode(x, y, z) {
    const explosion = explosions.reduce((oldest, candidate) => (candidate.age > oldest.age ? candidate : oldest));
    explosion.age = 0;
    explosion.mesh.position.set(x, y + 1.2, z);
    explosion.mesh.visible = true;
    for (let i = 0; i < 7; i++) launch(fireballs[nextFireball++ % FIREBALLS], x, y + 1.2, z, 11, 5, FIREBALL_LIFE, 1.7);
    for (let i = 0; i < 6; i++) launch(puffs[nextPuff++ % PUFFS], x, y + 1.4, z, 3.5, 2.4, PUFF_LIFE, 2.6);
    leaveScorch(x, y, z);
  }

  function update(dt) {
    drift(fireballs, dt, GRAVITY, t => 1 - t * 0.6, t => 1 - t * t);
    drift(puffs, dt, -0.6, t => 0.6 + t * 1.4, t => 0.85 * (1 - t));
    for (const scorch of scorches) {
      if (!scorch.mesh.visible) continue;
      scorch.age += dt;
      scorch.mesh.visible = scorch.age < SCORCH_LIFE;
      scorch.mesh.material.opacity = SCORCH_OPACITY * Math.min(1, (SCORCH_LIFE - scorch.age) / 3);
    }
    for (const shot of shots) {
      if (shot.life <= 0) continue;
      shot.life -= dt;
      if (shot.life <= 0) shot.tracer.visible = shot.flash.visible = false;
    }
    for (const explosion of explosions) {
      if (!explosion.mesh.visible) continue;
      explosion.age += dt;
      const progress = explosion.age / EXPLOSION_LIFE;
      explosion.mesh.visible = progress < 1;
      explosion.mesh.scale.setScalar(EXPLOSION_START_SIZE + progress * EXPLOSION_GROWTH);
      explosion.mesh.material.color.setHex(progress < 0.45 ? 0xffc040 : 0xd84a14);
      explosion.mesh.material.opacity = 0.65 * (1 - progress);          // clarão ralo: as bolas de fogo aparecem por dentro
    }
  }

  return { showShot, explode, update, reset };
}
