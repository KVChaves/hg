import * as THREE from 'three';
import { pngNow } from '../../cabin/pngPixels.js';
import { pixelTexture, useImage } from '../textures.js';
import { alongRoad, EDGE, solid } from './propKit.js';

// Letreiros e cartazes de Tóquio (assets/signs).

const VERTICAL = ['izakaya', 'shop-blue', 'beer', 'sale-red', 'gun-blue', 'cheap-red', 'shop-green', 'beer-pink', 'medicine', 'izakaya-white', 'sale-black', 'gun-black', 'neon-stack', 'cheap-black', 'sale-brown'];
const POSTERS = ['poster-beer', 'poster-fish', 'poster-japan', 'poster-missing', 'neon-pink', 'neon-yellow'];
const SQUARE = new Set(['medicine', 'neon-stack']);
const path = name => `assets/signs/${name}.png`;
for (const name of [...VERTICAL, ...POSTERS, 'banner']) useImage(path(name));

// Plano com a imagem na altura `height` (m), ou nulo se ela ainda não chegou.
function picture(name, height) {
  const image = pngNow(path(name));
  if (!image) return null;
  const width = height * image.width / image.height;
  return { width, geometry: new THREE.PlaneGeometry(width, height), material: new THREE.MeshBasicMaterial({ map: pixelTexture(image), alphaTest: 0.4 }) };
}

// Placas em postes dos dois lados da rua, de frente para quem vem. Elas se revezam a cada `every` metros.
export function addStreetSigns(ctx, every = 13) {
  const base = 2.6;
  VERTICAL.forEach((name, i) => {
    const height = SQUARE.has(name) ? 2.8 : 4.6, face = picture(name, height);
    if (!face) return;
    face.geometry.translate(0, base + height / 2, 0.14);
    const board = new THREE.BoxGeometry(face.width + 0.3, height + 0.3, 0.22).translate(0, base + height / 2, 0);
    const post = new THREE.BoxGeometry(0.18, base, 0.18).translate(0, base / 2, 0);
    alongRoad(ctx, {
      every, offset: EDGE + 1.4, where: d => Math.floor(d / every) % VERTICAL.length === i,
      parts: [{ geometry: face.geometry, material: face.material }, { geometry: board, material: solid(0x14101e) }, { geometry: post, material: solid(0x2a2638) }],
    });
  });
}

// Quatro cartazes, um em cada face de uma caixa de `width` x `depth` metros com o centro no chão. `set` escolhe o grupo.
export function posterParts(width, depth, set = 0) {
  const faces = [[-2.4, -depth / 2 - 0.03, Math.PI], [2.4, depth / 2 + 0.03, 0], [-width / 2 - 0.03, 0.8, -Math.PI / 2], [width / 2 + 0.03, -0.8, Math.PI / 2]];
  return faces.flatMap(([x, z, yaw], i) => {
    const poster = picture(POSTERS[(set + i) % POSTERS.length], 2.1);
    if (!poster) return [];
    poster.geometry.rotateY(yaw).translate(x, 1.7, z);
    return [{ geometry: poster.geometry, material: poster.material }];
  });
}

// Faixa "corrida de carros de Tóquio" no alto do pórtico de largada.
export function addBanner(gate, span, y) {
  const width = span * 0.62, image = pngNow(path('banner'));
  if (!image) return;
  const banner = picture('banner', width * image.height / image.width);
  banner.material.fog = false;
  const mesh = new THREE.Mesh(banner.geometry, banner.material);
  mesh.position.set(0, y, 0.35);
  gate.add(mesh);
}
