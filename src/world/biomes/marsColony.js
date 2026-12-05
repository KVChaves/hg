import * as THREE from 'three';
import { paintGradient, paintSilhouette, paintStars } from '../atmosphere.js';
import { paintBlocks, speckle } from './wallPaint.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { simpleGate } from './finishGates.js';

// Colônia em Marte (irmã da Estação Lunar): gravidade baixa, chão vermelho solto, duas luas no céu cor de
// caramelo, estufas e tempestade de poeira. Traçado mais fechado que o da Lua, com mais ondulações para flutuar.
export const MARS_COLONY = {
  id: 'marsColony', name: 'COLONIA MARCIANA', music: 'space',
  sky: 0xc87a4a, fog: [50, 380], cabinTint: 0xffc8a0,
  gravity: 7,                                        // um pouco mais pesado que a Lua: voos longos, mas controláveis
  shape: { wiggle: 0.25, targetLength: 2250, relief: 26, hillScale: 100, sharpCurves: 3, harmonics: [[3, 0.7], [5, 0.35]], stretch: [0.95, 1.15] },
  surface: { grip: 0.82, side: 0.58, accel: 0.95, offroad: 1.35 },
  layout: {
    jump: { fallLabel: 'CAIU NO CANION MARINER' },
    hazards: [{ kind: 'meteorShower', count: 2 }, { kind: 'roverCrossing', count: 2 }, { kind: 'brokenAntenna', count: 2 }, { kind: 'crystalPatch', count: 1 }],
    bumps: { height: 2.6, length: 70 },
    storm: { length: 300, label: 'TEMPESTADE', color: 0xb8643a, fog: [4, 30], wind: 35, grip: 0.72 },
    tunnels: { count: 2, length: [100, 150] },
  },
  ground: {
    base: [176, 84, 48], variation: 16,
    paint(ctx) {
      ctx.fillStyle = 'rgba(110,44,24,.5)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(4 + Math.random() * 56, 4 + Math.random() * 56, 2 + Math.random() * 5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(230,150,100,.45)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 3, 1);
    },
  },
  road: {
    base: [92, 70, 64], variation: 8, edge: '#f0f0f0', center: '#f08a30',
    paint(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,.4)'; for (let x = 0; x < 64; x += 32) ctx.fillRect(x, 0, 1, 64);
      ctx.fillStyle = 'rgba(200,110,70,.45)'; for (let i = 0; i < 18; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 6, 1);   // poeira vermelha sobre as placas
    },
  },
  kerb: ['#f0f0f0', '#e06a20'],
  gantry: simpleGate({ post: 0xd8d8e0, cap: 0x8a8a96, beam: 0xe06a20, trim: 0xf0f0f0, light: 0x60f0a0 }),
  tunnel: { wall: '#d8d4d0', speckle: ['#c0bcb8', '#e8e4e0', '#a8a4a0'], rib: 0xe06a20, portal: 0xf0f0f0, lines: [{ angle: Math.PI / 2, width: 0.05, color: 0x60f0a0 }] },
  // Paredes de módulos brancos com faixa laranja.
  wall: {
    height: 2.4, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 32, 12, (x, y, bw, bh) => { ctx.fillStyle = ['#e0dcd8', '#d0ccc8'][Math.floor(Math.random() * 2)]; ctx.fillRect(x, y, bw - 1, bh - 1); });
      ctx.fillStyle = '#e06a20'; ctx.fillRect(0, h - 6, w, 3);
      ctx.fillStyle = '#60f0a0'; for (let x = 10; x < w; x += 32) ctx.fillRect(x, 4, 4, 2);
      speckle(ctx, w, h, ['#c87a4a', '#a85a30'], 120);       // poeira grudada
    },
  },
  epic: { ramp: { stone: [0x8a3a20, 0xa04a28, 0x6e2e1a, 0xb05a34], mortar: 0x401a10, moss: [0xe06a20, 0xf0f0f0] }, abyss: 0x3a140a, glow: false, edge: '#f0f0f0', tube: { wall: '#d8d4d0', speckle: ['#c0bcb8', '#a8a4a0'], rib: 0xe06a20, portal: 0xf0f0f0, lines: [{ angle: Math.PI * 0.5, width: 0.05, color: 0x60f0a0 }] } },
  weather: { count: 360, size: 2, fall: 0.3, sway: 4, swaySpeed: 1, colors: [0xd88a5a, 0xb8643a, 0xe8a880] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#3a1a20'], [0.5, '#a0583a'], [1, '#e0a070']]);
    paintStars(ctx, w, h, '#ffe8d0', 60);
    for (const [x, y, r, c] of [[0.25, 34, 9, '#c8b8a8'], [0.62, 22, 5, '#a89888']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w * x, y, r, 0, Math.PI * 2); ctx.fill(); }   // Fobos e Deimos
    paintSilhouette(ctx, w, h, '#8a3a22', 3, 30, 6);           // o Olympus Mons ao fundo
    paintSilhouette(ctx, w, h, '#6a2a18', 8, 12, 2);
  },

  addProps(ctx) {
    const rock = new THREE.DodecahedronGeometry(2.2, 0);
    scatter(ctx, { count: 260, clearance: 11, sizeOf: random => [0.4 + random() * 1.8, 0.3 + random() * 1.2, 0.4 + random() * 1.8], parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x8a3a20, 0xa04a28, 0x6e2e1a, 0x5a2a1a]) }] });

    // Estufas: meia cápsula transparente com plantas verdes dentro.
    const tube = new THREE.CylinderGeometry(4, 4, 16, 10, 1, false, 0, Math.PI);
    tube.rotateZ(Math.PI / 2); tube.rotateY(Math.PI / 2);
    const crops = new THREE.BoxGeometry(5.6, 1.2, 14);
    crops.translate(0, 0.6, 0);
    nearRoad(ctx, { count: 16, from: EDGE + 10, to: EDGE + 30, parts: [{ geometry: tube, material: solid(0xc8f0e0, { transparent: true, opacity: 0.55 }) }, { geometry: crops, material: solid(0x40b050, { fog: false }) }] });

    // Habitats: cilindros brancos empilhados com janela iluminada.
    const hab = new THREE.CylinderGeometry(5, 5, 6, 12);
    hab.translate(0, 3, 0);
    const habTop = new THREE.CylinderGeometry(3, 5, 2, 12);
    habTop.translate(0, 7, 0);
    const ring = new THREE.CylinderGeometry(5.05, 5.05, 0.8, 12);
    ring.translate(0, 4, 0);
    nearRoad(ctx, { count: 12, from: EDGE + 14, to: EDGE + 36, parts: [{ geometry: hab, material: solid(0xe8e4e0) }, { geometry: habTop, material: solid(0xd0ccc8) }, { geometry: ring, material: solid(0xffd080, { fog: false }) }] });

    // Foguetes de pé na plataforma.
    const body = new THREE.CylinderGeometry(1.6, 1.6, 18, 10);
    body.translate(0, 11, 0);
    const nose = new THREE.ConeGeometry(1.6, 5, 10);
    nose.translate(0, 22.5, 0);
    const pad = new THREE.CylinderGeometry(6, 6, 2, 12);
    pad.translate(0, 1, 0);
    scatter(ctx, { count: 5, clearance: 40, parts: [{ geometry: pad, material: solid(0x5a5a64) }, { geometry: body, material: solid(0xf0f0f0) }, { geometry: nose, material: solid(0xe06a20) }] });

    // Turbinas eólicas finas (o vento de Marte), com pás que giram.
    const mast = new THREE.CylinderGeometry(0.25, 0.5, 16, 6);
    mast.translate(0, 8, 0);
    scatter(ctx, { count: 30, clearance: 18, parts: [{ geometry: mast, material: solid(0xe8e8f0) }] });

    const lamppost = new THREE.CylinderGeometry(0.15, 0.2, 7, 5);
    lamppost.translate(0, 3.5, 0);
    const lamp = new THREE.BoxGeometry(1.4, 0.4, 0.5);
    lamp.translate(0, 7.2, 0);
    alongRoad(ctx, { every: 38, offset: EDGE - 0.4, parts: [{ geometry: lamppost, material: solid(0xd8d8e0) }, { geometry: lamp, material: solid(0x60f0a0, { fog: false }) }] });

    acrossRoad(ctx, { every: 220, build: () => archFrame({ height: 10, post: 0xd8d8e0, beam: 0xe06a20, trim: 0x60f0a0 }) });
  },
};
