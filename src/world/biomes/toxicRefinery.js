import * as THREE from 'three';
import { useImage } from '../textures.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { speckle } from './wallPaint.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { partsOf } from './originalModels.js';
import { simpleGate } from './finishGates.js';

const SMOG = 0xa8c8a0;                 // luz esverdeada sobre as texturas do original

// Refinaria química (irmã da Fábrica de Fogo): circuito compacto de curvas fechadas, esteiras que empurram cada
// metade da pista para um lado, guindastes derrubando tambores e um salto sobre o tanque de ácido verde.
export const TOXIC_REFINERY = {
  id: 'toxicRefinery', name: 'REFINARIA TOXICA', music: 'fireFactory',
  sky: 0x2a3a1e, fog: [10, 160], cabinTint: 0xc8f0a0,
  // Mais curto e mais fechado que a fábrica: cinco curvas fortes em vez de quatro.
  shape: { wiggle: 0.24, targetLength: 1800, relief: 9, hillScale: 120, sharpCurves: 5, harmonics: [[2, 0.4], [4, 0.6], [6, 0.25]] },
  surface: { grip: 1, side: 0.88, offroad: 1.7 },
  layout: {
    jump: { fallLabel: 'CAIU NO ACIDO' },
    hazards: [{ kind: 'crane', count: 3 }, { kind: 'roadworks', count: 1 }],   // guindastes e um trecho em manutenção
    belts: { count: 3, length: 95, force: 15 },        // uma esteira a mais que a fábrica
    tunnels: { count: 2, length: [80, 120] },
  },
  ground: {
    image: useImage('assets/tex/dirt-fine.png'), recolor: true, size: 128, keepPaint: true,
    base: [42, 46, 36], variation: 14,
    paint(ctx) {
      ctx.fillStyle = 'rgba(120,230,60,.55)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 4, 1 + Math.random() * 2, 0, 0, Math.PI * 2); ctx.fill(); }   // poças de ácido
      ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 20; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
    },
  },
  road: {
    base: [70, 72, 70], variation: 10, edge: '#f0e020', center: '#80e040',
    paint(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      for (let x = 0; x < 64; x += 8) ctx.fillRect(x, 0, 1, 64);         // grade de piso industrial
      ctx.fillStyle = 'rgba(128,224,64,.35)'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.random() * 56, Math.random() * 60, 4 + Math.random() * 6, 2);   // respingos
    },
  },
  kerb: ['#f0e020', '#202020'],
  gantry: simpleGate({ post: 0x5a5e58, cap: 0xf0e020, beam: 0x3a3e38, trim: 0xf0e020, light: 0x80ff40 }),
  tunnel: { wall: '#3e423a', speckle: ['#4e5448', '#2a2e26', '#5a6a30'], rib: 0xf0e020, portal: 0xf0e020, lines: [{ angle: Math.PI / 2, width: 0.05, color: 0x80ff40 }, { angle: 0.5, width: 0.03, color: 0xf0e020 }, { angle: Math.PI - 0.5, width: 0.03, color: 0xf0e020 }] },
  // Chapas galvanizadas com o símbolo de perigo a cada tanto.
  wall: {
    height: 3.2, tile: 8,
    paint(ctx, w, h) {
      ctx.fillStyle = '#6a6e68'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 4) { ctx.fillStyle = x % 8 ? '#5e625c' : '#767a74'; ctx.fillRect(x, 0, 2, h); }   // chapa ondulada
      speckle(ctx, w, h, ['#4a5a2a', '#3a3e38'], 160);
      for (let x = 12; x < w; x += 48) { ctx.fillStyle = '#f0e020'; ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x + 7, 8); ctx.lineTo(x + 14, 22); ctx.fill(); ctx.fillStyle = '#202020'; ctx.fillRect(x + 6, 13, 2, 5); ctx.fillRect(x + 6, 19, 2, 2); }
    },
  },
  epic: { ramp: { stone: [0x3a3e38, 0x4a4e48, 0x5a5e58, 0x2e322c], mortar: 0x1a1c18, moss: [0x80ff40, 0xf0e020, 0x202020] }, abyss: 0x60e020, glow: true, edge: '#f0e020', tube: { wall: '#3e423a', speckle: ['#4e5448', '#5a6a30'], rib: 0xf0e020, portal: 0xf0e020, lines: [{ angle: 0, width: 0.04, color: 0x80ff40 }, { angle: Math.PI, width: 0.04, color: 0x80ff40 }] } },
  // Bolhas tóxicas subindo devagar.
  weather: { count: 260, size: 2, fall: -3, sway: 1.4, swaySpeed: 1.6, colors: [0x80ff40, 0xc0ff80, 0x40c020] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#0e140a'], [0.55, '#3a4a1e'], [0.85, '#7a8a2a'], [1, '#2a3a1e']]);
    ctx.fillStyle = 'rgba(30,36,20,.7)';
    for (let plume = 0; plume < 10; plume++) { const x = Math.random() * w; for (let y = 0; y < h / 2; y += 3) ctx.fillRect(x + Math.sin(y * 0.08 + plume) * 12 - y * 0.15, y, 12 + y * 0.1, 3); }
    paintSilhouette(ctx, w, h, '#141a0e', 30, 22, 8);
  },

  addProps(ctx) {
    // Torres de destilação: cilindros altos com anéis de passarela e chama de queima no topo.
    const column = new THREE.CylinderGeometry(2.2, 2.6, 30, 10);
    column.translate(0, 15, 0);
    const walkway = new THREE.CylinderGeometry(3.2, 3.2, 0.4, 10);
    walkway.translate(0, 18, 0);
    const flare = new THREE.ConeGeometry(1, 4, 5);
    flare.translate(0, 32, 0);
    const flareMaterial = solid(0x80ff40, { fog: false });
    scatter(ctx, { count: 50, clearance: 24, sizeOf: random => 0.7 + random() * 0.7, parts: [{ geometry: column, material: solid(0xb8bcb4) }, { geometry: walkway, material: solid(0xf0e020) }, { geometry: flare, material: flareMaterial }] });
    ctx.onUpdate(time => flareMaterial.color.setHex(Math.floor(time * 7) % 2 ? 0x80ff40 : 0xc0ff60));

    // Tanques esféricos sobre pernas.
    const sphere = new THREE.SphereGeometry(7, 12, 8);
    sphere.translate(0, 11, 0);
    const legs = new THREE.CylinderGeometry(5, 6, 5, 6, 1, true);
    legs.translate(0, 2.5, 0);
    scatter(ctx, { count: 40, clearance: 26, sizeOf: random => 0.7 + random() * 0.5, parts: [{ geometry: sphere, material: solid(0xffffff), colorOf: pickFrom([0xe8e8e0, 0xd8dcd0, 0xc8d0b8]) }, { geometry: legs, material: solid(0x5a5e58) }] });

    const shed = new THREE.BoxGeometry(1, 1, 1);
    shed.translate(0, 0.5, 0);
    scatter(ctx, { count: 140, clearance: 22, sizeOf: random => [12 + random() * 20, 6 + random() * 10, 10 + random() * 18], parts: [{ geometry: shed, material: solid(0xffffff), colorOf: pickFrom([0x4a4e48, 0x3a4a3a, 0x5a5a4a, 0x2e3a2e]) }] });

    const variety = random => 0.85 + random() * 0.3;
    for (const [id, count, height, clearance] of [['factory', 12, 20, 30], ['chimneys', 14, 46, 24], ['waterTower', 10, 24, 22]]) {
      const parts = partsOf(id, height, SMOG);
      if (parts.length) scatter(ctx, { count, clearance, sizeOf: variety, parts });
    }
    for (const id of ['container1', 'container2', 'container3']) {
      const parts = partsOf(id, 3.2, SMOG);
      if (parts.length) nearRoad(ctx, { count: 14, from: EDGE + 3, to: EDGE + 13, parts });
    }
    const barrels = partsOf('barrel', 2.2, 0xd0f0a0);
    if (barrels.length) nearRoad(ctx, { count: 80, from: EDGE + 2, to: EDGE + 10, sizeOf: variety, parts: barrels });

    // Tubulação baixa correndo junto da pista.
    const pipe = new THREE.CylinderGeometry(0.5, 0.5, 6, 8);
    pipe.rotateX(Math.PI / 2);
    pipe.translate(0, 1.2, 0);
    alongRoad(ctx, { every: 6, offset: EDGE + 2.5, parts: [{ geometry: pipe, material: solid(0xffffff), colorOf: pickFrom([0x8a9a40, 0x6a7a3a]) }] });

    // Luzes verdes piscando junto da zebra.
    const beacon = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    beacon.translate(0, 0.6, 0);
    const beaconMaterial = solid(0x80ff40, { fog: false });
    alongRoad(ctx, { every: 30, offset: EDGE + 0.8, parts: [{ geometry: beacon, material: beaconMaterial }] });
    ctx.onUpdate(time => beaconMaterial.color.setHex(Math.floor(time * 3) % 2 ? 0x80ff40 : 0x204010));

    // Pontes de tubos sobre a estrada.
    acrossRoad(ctx, {
      every: 58,
      build: random => {
        const arch = archFrame({ height: 8, post: 0x3a3e38, beam: 0x5a5e58, trim: 0xf0e020 });
        for (const [y, color] of [[9.6, pickFrom([0x8a9a40, 0xc8c8c0])(random)], [10.8, 0x6a7a3a]]) {
          const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 34, 8), solid(color));
          duct.rotation.z = Math.PI / 2;
          duct.position.y = y;
          arch.add(duct);
        }
        return arch;
      },
    });
  },
};
