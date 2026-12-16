import * as THREE from 'three';
import { enableCulling } from '../instancing.js';
import { pixelTexture } from '../textures.js';
import { track } from '../track.js';

// Mar dos mapas de costa: um plano abaixo da estrada. Onde o terreno desce além dele, vira água. Devolve a altura do mar.
const SEA_BELOW = 2.6;
export function addSea(ctx, { base, wave, foam }) {
  let level = track.sea;                             // com litoral (`shape.coast`) a altura já vem do relevo
  if (level === null) {
    level = Infinity;
    for (let i = 0; i < track.count; i += 4) level = Math.min(level, track.py[i]);
    level -= SEA_BELOW;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const art = canvas.getContext('2d');
  art.fillStyle = base; art.fillRect(0, 0, 32, 32);
  art.fillStyle = wave; for (let i = 0; i < 20; i++) art.fillRect(Math.random() * 28, Math.random() * 32, 3 + Math.random() * 4, 1);
  art.fillStyle = foam; for (let i = 0; i < 6; i++) art.fillRect(Math.random() * 30, Math.random() * 32, 2, 1);
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(240, 240);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture }));
  sea.position.set((ctx.bounds.minX + ctx.bounds.maxX) / 2, level, (ctx.bounds.minZ + ctx.bounds.maxZ) / 2);
  ctx.group.add(sea);
  ctx.onUpdate(time => { texture.offset.set(time * 0.012, time * 0.007); });
  return sea.position.y;
}

// Barcos (`parts`) só onde o terreno ficou abaixo da água. `reach`: metros além da pista em que podem ficar.
export function floatOnSea(ctx, { count, parts, seaLevel, clearance = 30, reach = 80, sizeOf = () => 1 }) {
  const { bounds, random } = ctx, meshes = parts.map(part => new THREE.InstancedMesh(part.geometry, part.material, count));
  const matrix = new THREE.Matrix4(), euler = new THREE.Euler(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < count; tries++) {
    const x = bounds.minX - reach + random() * (bounds.maxX - bounds.minX + reach * 2), z = bounds.minZ - reach + random() * (bounds.maxZ - bounds.minZ + reach * 2);
    if (ctx.heightAt(x, z) > seaLevel - 2 || !ctx.spotIsClear(x, z, clearance)) continue;
    quaternion.setFromEuler(euler.set(0, random() * Math.PI * 2, 0));
    matrix.compose(new THREE.Vector3(x, seaLevel, z), quaternion, scale.setScalar(sizeOf(random)));
    meshes.forEach(mesh => mesh.setMatrixAt(placed, matrix));
    placed++;
  }
  meshes.forEach(mesh => { mesh.count = placed; enableCulling(mesh); ctx.group.add(mesh); });
}
