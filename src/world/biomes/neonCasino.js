import * as THREE from 'three';
import { paintCityLine } from './horizon.js';
import { paintGradient, paintSilhouette, paintStars } from '../atmosphere.js';
import { speckle } from './wallPaint.js';
import { pixelTexture } from '../textures.js';
import { glyphTexture } from './neonGlyphs.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { partsOf } from './originalModels.js';
import { simpleGate } from './finishGates.js';

const NIGHT = 0xd0a8a0;                  // luz quente de letreiro sobre as texturas do original

function windowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 16, 32);
  for (let y = 1; y < 32; y += 2) {
    ctx.fillStyle = Math.random() < 0.55 ? '#f8d070' : '#3a2a30';   // faixas de janelas de hotel
    ctx.fillRect(1, y, 14, 1);
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Avenida dos cassinos numa noite seca e quente (irmã do Neon Tokyo): quarteirões de retas e esquinas fechadas,
// asfalto liso de aderência alta, hotéis enormes, letreiros dourados e um túnel apagado em que só brilham as bordas.
// O monstro gigante atravessa nos cruzamentos.
export const NEON_CASINO = {
  id: 'neonCasino', name: 'AVENIDA DOS CASSINOS', music: 'neonCasino',
  sky: 0x1e0a1a, fog: [18, 230], cabinTint: 0xf0b8a0,
  // Mais retas e uma grande reta central; quatro esquinas fechadas.
  shape: { wiggle: 0.14, targetLength: 2100, relief: 4, hillScale: 160, sharpCurves: 4, harmonics: [[2, 0.7], [4, 0.45]], stretch: [1.3, 0.8] },
  surface: { grip: 1.14, side: 1.12, accel: 1.06, offroad: 1.5 },
  layout: {
    jump: { fallLabel: 'CAIU NA FONTE', below: 8 },
    hazards: [{ kind: 'kaijuCrossing', count: 2 }, { kind: 'roadworks', count: 1 }],
    dark: {
      length: [170, 230], fog: [0, 3], pulse: true, glowEdges: [0xf0c030, 0xf03040],
      style: { wall: '#0a0608', speckle: ['#140c10', '#060304'], rib: 0x0c0608, portal: 0xf0c030, lines: [] },
    },
    tunnels: { count: 2, length: [80, 130] },
  },
  ground: {
    base: [30, 16, 26], variation: 10,
    paint(ctx) { ctx.fillStyle = '#5a2a3a'; for (let i = 0; i < 64; i += 16) { ctx.fillRect(i, 0, 1, 64); ctx.fillRect(0, i, 64, 1); } },
  },
  road: {
    base: [26, 22, 28], variation: 6, edge: '#f0c030', center: '#f03040',
    paint(ctx) { ctx.fillStyle = 'rgba(240,192,48,.18)'; for (let i = 0; i < 6; i++) ctx.fillRect(Math.random() * 60, Math.random() * 64, 2, 2); },   // reflexo dos letreiros
  },
  kerb: ['#f0c030', '#f03040'],
  gantry: simpleGate({ post: 0x2a1a20, cap: 0xf0c030, beam: 0xf03040, trim: 0xf0c030, light: 0xffffff }),
  tunnel: { wall: '#2a1620', speckle: ['#3a2030', '#1a0c14', '#4a2838'], rib: 0xf0c030, portal: 0xf03040, lines: [{ angle: 0.45, width: 0.035, color: 0xf0c030 }, { angle: Math.PI - 0.45, width: 0.035, color: 0xf03040 }, { angle: Math.PI / 2, width: 0.03, color: 0xffffff }] },
  // Barreira de concreto com fileira de lâmpadas de letreiro.
  wall: {
    height: 2.6, tile: 8,
    paint(ctx, w, h) {
      ctx.fillStyle = '#2a1a24'; ctx.fillRect(0, 0, w, h);
      speckle(ctx, w, h, ['#3a2430', '#1a0e16'], 200);
      ctx.fillStyle = '#f03040'; ctx.fillRect(0, 6, w, 3);
      for (let x = 2; x < w; x += 6) { ctx.fillStyle = (x / 6) % 2 < 1 ? '#f0e080' : '#f0c030'; ctx.fillRect(x, 1, 2, 2); ctx.fillRect(x, 13, 2, 2); }
      ctx.fillStyle = '#f0c030'; for (let x = 10; x < w; x += 40) { ctx.fillRect(x, 18, 8, 2); ctx.fillRect(x + 3, 16, 2, 6); }   // estrelas de cassino
    },
  },
  epic: { ramp: { stone: [0x2a1a24, 0x3a2430, 0x4a2e3a, 0x1e1018], mortar: 0x0e060a, moss: [0xf0c030, 0xf03040] }, abyss: 0x2a60c0, glow: true, edge: '#f0c030', tube: { wall: '#2a1620', speckle: ['#3a2030', '#4a2838'], rib: 0xf0c030, portal: 0xf03040, lines: [{ angle: 0.8, width: 0.05, color: 0xf0c030 }, { angle: 2.4, width: 0.05, color: 0xf03040 }, { angle: 4, width: 0.05, color: 0xffffff }, { angle: 5.5, width: 0.05, color: 0x40c0f0 }] } },
  // Confete dourado flutuando sobre a avenida.
  weather: { count: 260, size: 2, fall: 2, sway: 2.4, swaySpeed: 2.4, colors: [0xf0c030, 0xf03040, 0xffffff] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#08030a'], [0.55, '#2a0a24'], [0.88, '#8a2a3a'], [1, '#1e0a1a']]);
    paintStars(ctx, w, h, '#f0d8e0', 80);
    // Holofotes cruzando o céu.
    ctx.fillStyle = 'rgba(255,240,200,.12)';
    for (let k = 0; k < 4; k++) { const x0 = w * (0.15 + k * 0.23), tilt = (Math.random() - 0.5) * 1.2; for (let y = h / 2; y > 0; y -= 2) ctx.fillRect(x0 + (h / 2 - y) * tilt, y, 3 + (h / 2 - y) * 0.06, 2); }
    // Skyline de hotéis com faixas de janelas.
    ctx.fillStyle = '#140812';
    for (let x = 0; x < w;) { const width = 10 + Math.random() * 22, height = 20 + Math.random() * 60; ctx.fillRect(x, h / 2 - height, width, height + 2); x += width + Math.random() * 4; }
    ctx.fillStyle = 'rgba(248,208,112,.7)';
    for (let i = 0; i < 260; i++) ctx.fillRect(Math.random() * w, h / 2 - Math.random() * 60, 2, 1);
    paintSilhouette(ctx, w, h, '#0a040a', 30, 6, 2);
    paintCityLine(ctx, w, h, { far: ['#5a1830', 0.7], near: ['#160812', 0.45] });
  },

  addProps(ctx) {
    const tower = new THREE.BoxGeometry(1, 1, 1);
    tower.translate(0, 0.5, 0);
    scatter(ctx, {
      count: 170, clearance: 24, sizeOf: random => [14 + random() * 24, 20 + random() * 80, 12 + random() * 20],
      parts: [{ geometry: tower, material: new THREE.MeshBasicMaterial({ map: windowTexture() }), colorOf: pickFrom([0xa06040, 0x804060, 0xc0a070, 0x6a4a80]) }],
    });

    const variety = random => 0.85 + random() * 0.3;
    for (const [id, count, height, clearance] of [['whiteTower', 18, 82, 26], ['glassTower', 24, 70, 24], ['block', 20, 40, 22], ['apartment', 20, 30, 20], ['warehouse', 12, 14, 20]]) {
      const parts = partsOf(id, height, NIGHT);
      if (parts.length) scatter(ctx, { count, clearance, sizeOf: variety, parts });
    }

    // Palmeiras de avenida, com o tronco iluminado de baixo.
    const trunk = new THREE.CylinderGeometry(0.3, 0.45, 9, 6);
    trunk.translate(0, 4.5, 0);
    const crown = new THREE.IcosahedronGeometry(2.4, 0);
    crown.scale(1.3, 0.5, 1.3);
    crown.translate(0, 9.2, 0);
    alongRoad(ctx, { every: 22, offset: EDGE + 2, sizeOf: random => 0.85 + random() * 0.3, parts: [{ geometry: trunk, material: solid(0x6a4a3a) }, { geometry: crown, material: solid(0x2a6a3a) }] });

    // Letreiros gigantes piscando, virados para a pista.
    const sign = new THREE.BoxGeometry(1, 1, 0.4);
    sign.translate(0, 4.5, 0);
    const signMaterial = new THREE.MeshBasicMaterial({ map: glyphTexture(), fog: false });
    alongRoad(ctx, {
      every: 16, offset: EDGE + 1.5, facesRoad: true, sizeOf: random => [5 + random() * 9, 3 + random() * 6, 1],
      parts: [{ geometry: sign, material: signMaterial, colorOf: pickFrom([0xf0c030, 0xf03040, 0xffffff, 0x40c0f0, 0xf060c0]) }],
    });
    ctx.onUpdate(time => signMaterial.color.setScalar(Math.floor(time * 4) % 3 ? 1 : 0.7));

    // Entradas de cassino: fachada baixa com marquise de lâmpadas.
    const lobby = new THREE.BoxGeometry(14, 6, 8);
    lobby.translate(0, 3, 0);
    const marquee = new THREE.BoxGeometry(15, 1, 3);
    marquee.translate(0, 5, -5);
    const marqueeMaterial = solid(0xf0e080, { fog: false });
    nearRoad(ctx, { count: 90, from: EDGE + 4, to: EDGE + 14, parts: [{ geometry: lobby, material: solid(0xffffff), colorOf: pickFrom([0x4a1a2a, 0x2a1a3a, 0x5a3a1a]) }, { geometry: marquee, material: marqueeMaterial }] });
    ctx.onUpdate(time => marqueeMaterial.color.setHex(Math.floor(time * 6) % 2 ? 0xf0e080 : 0xf0c030));

    // Dados gigantes de enfeite na beira.
    const die = new THREE.BoxGeometry(3, 3, 3);
    die.translate(0, 1.5, 0);
    nearRoad(ctx, { count: 24, from: EDGE + 3, to: EDGE + 10, parts: [{ geometry: die, material: solid(0xffffff), colorOf: pickFrom([0xf0f0f0, 0xe03040]) }] });

    // Pórticos de lâmpadas sobre a avenida.
    acrossRoad(ctx, { every: 64, build: random => archFrame({ post: 0x2a1a20, beam: pickFrom([0xf0c030, 0xf03040])(random), trim: pickFrom([0xffffff, 0xf0c030])(random) }) });
  },
};
