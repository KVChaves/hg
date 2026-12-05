import * as THREE from 'three';
import { addFlora } from './flora.js';
import { useImage } from '../textures.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { cutTop, paintBlocks, speckle } from './wallPaint.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { broadleafTree } from './plants.js';
import { simpleGate } from './finishGates.js';

// Outback australiano no fim da tarde (irmão do Deserto): estrada de terra vermelha, retas longas e largas,
// um monólito gigante no horizonte, cupinzeiros, eucaliptos, cangurus atravessando e uma tempestade de poeira.
export const OUTBACK = {
  id: 'outback', name: 'OUTBACK', music: 'desert',
  sky: 0xe8a070, fog: [22, 240], cabinTint: 0xffc8a0,
  // Oval esticado como o deserto, mas com uma curva fechada a mais e lombadas menores e mais seguidas.
  shape: { wiggle: 0.28, targetLength: 2600, relief: 18, hillScale: 240, banks: 7, sharpCurves: 2, harmonics: [[2, 0.9], [3, 0.35], [5, 0.12]], stretch: [1.3, 0.78] },
  surface: { grip: 0.9, side: 0.78, drag: 0.08, top: 0.97, offroad: 2.1 },
  layout: {
    jump: { fallLabel: 'CAIU NA RAVINA' },
    hazards: [{ kind: 'tumbleweeds', count: 2 }, { kind: 'animalCrossing', count: 2 }, { kind: 'rockfall', count: 1 }, { kind: 'roadworks', count: 1 }],
    bumps: { height: 1.3, length: 80 },
    storm: { length: 320, label: 'POEIRA', fog: [3, 28], color: 0xc0603a, wind: 55, grip: 0.84 },
    tunnels: { count: 2, length: [90, 140], open: true },     // arcos naturais de pedra
  },
  mud: true,                                         // fora da estrada levanta barro
  ground: {
    image: useImage('assets/tex/dirt-fine.png'), recolor: true, size: 128, keepPaint: true,
    base: [190, 96, 52], variation: 16,
    paint(ctx) {
      ctx.fillStyle = 'rgba(140,60,30,.45)'; for (let i = 0; i < 24; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 7, 1);
      ctx.fillStyle = 'rgba(170,160,80,.6)'; for (let i = 0; i < 10; i++) { const x = Math.random() * 64, y = Math.random() * 64; ctx.fillRect(x, y, 1, 2); ctx.fillRect(x + 1, y - 1, 1, 2); ctx.fillRect(x - 1, y, 1, 1); }   // tufos de spinifex
    },
  },
  road: {
    base: [170, 86, 48], variation: 10, edge: '#f0e0c8', center: null,
    paint(ctx) {
      ctx.fillStyle = 'rgba(100,40,20,.45)'; ctx.fillRect(14, 0, 5, 64); ctx.fillRect(45, 0, 5, 64);
      ctx.fillStyle = 'rgba(230,150,100,.4)'; for (let y = 3; y < 64; y += 5) ctx.fillRect(20, y + Math.random() * 2, 24, 1);   // costela de vaca na terra
      for (let i = 0; i < 16; i++) { ctx.fillStyle = ['#7a3a1a', '#e0a070', '#5a2a14'][i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); }
    },
  },
  kerb: ['#f0e0c8', '#a83a1a'],
  gantry: simpleGate({ post: 0x6a4a2a, cap: 0x4a3018, beam: 0xc83a1a, trim: 0xf0e0c8, light: 0xffd060 }),
  tunnel: { arch: 'rock', rib: 0xa84a24, leaves: 0xc86a3a },
  // Muro de pedra empilhada vermelha.
  wall: {
    height: 2.6, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 20, 10, (x, y, bw, bh) => {
        ctx.fillStyle = ['#a84a24', '#c05a2e', '#8a3a1c'][Math.floor(Math.random() * 3)];
        ctx.fillRect(x, y, bw - 1, bh - 1);
        ctx.fillStyle = 'rgba(255,200,160,.25)'; ctx.fillRect(x + 1, y + 1, bw - 4, 1);
      });
      speckle(ctx, w, h, ['#5a2a14', '#e0a070'], 90);
      cutTop(ctx, w, x => Math.round(1 + Math.abs(Math.sin(x * 0.23)) * 2));
    },
  },
  epic: { ramp: { stone: [0x8a3a1c, 0xa84a24, 0xc05a2e, 0x7a321a], mortar: 0x4a1e0c, moss: [0xa0a050, 0xb8b060, 0x8a8a40] }, abyss: 0x6a2a14, glow: false, edge: '#f0e0c8', tube: { wall: '#a84a24', speckle: ['#c05a2e', '#7a321a'], rib: 0x6a2a14, portal: 0xc05a2e, lines: [{ angle: Math.PI * 0.5, width: 0.05, color: 0xf0e0c8 }] } },
  weather: { count: 600, size: 2, fall: 1, sway: 8, swaySpeed: 1.3, colors: [0xd07040, 0xb85a30, 0xe8a070] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#3a5a98'], [0.5, '#c88a78'], [0.85, '#f0a060'], [1, '#e8a070']]);
    ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.36, 13, 0, Math.PI * 2); ctx.fill();   // sol baixo
    // O monólito: rocha enorme e arredondada no horizonte.
    ctx.fillStyle = '#a03a1a';
    ctx.beginPath(); ctx.ellipse(w * 0.66, h / 2, 90, 26, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(80,20,10,.4)'; for (let k = 0; k < 6; k++) ctx.fillRect(w * 0.66 - 60 + k * 22, h / 2 - 20, 2, 20);   // sulcos
    paintSilhouette(ctx, w, h, '#b05a30', 6, 8, 2);
  },

  addProps(ctx) {
    addFlora(ctx, { kind: 'wheat', count: 300, from: EDGE + 1, to: EDGE + 24, height: 1.1, stretch: 2, tint: 0xf8c080 });
    // Cupinzeiros altos e pontudos.
    const mound = new THREE.ConeGeometry(1.4, 5, 6);
    mound.translate(0, 2.5, 0);
    scatter(ctx, { count: 320, clearance: 11, sizeOf: random => [0.6 + random() * 0.8, 0.5 + random() * 1.2, 0.6 + random() * 0.8], parts: [{ geometry: mound, material: solid(0xffffff), colorOf: pickFrom([0xb85a30, 0xa04a24, 0xc86a3a]) }] });

    // Eucaliptos de tronco claro e copa rala.
    const gum = broadleafTree({ height: 10, crown: 3, bark: 0xd8ccb8, colors: [0x6a7a4a, 0x7a8a58, 0x5a6a40] });
    scatter(ctx, { count: 170, clearance: 14, sizeOf: random => 0.7 + random() * 0.7, parts: gum });

    // Tufos de spinifex.
    const tuft = new THREE.IcosahedronGeometry(1, 0);
    tuft.scale(1.3, 0.6, 1.3);
    tuft.translate(0, 0.4, 0);
    scatter(ctx, { count: 300, clearance: 10, sizeOf: random => 0.6 + random() * 0.9, parts: [{ geometry: tuft, material: solid(0xffffff), colorOf: pickFrom([0xa0a050, 0xb8b060, 0x8a8a40]) }] });

    // Rochas redondas empilhadas.
    const boulder = new THREE.SphereGeometry(3, 8, 6);
    boulder.scale(1, 0.8, 1);
    boulder.translate(0, 2, 0);
    scatter(ctx, { count: 60, clearance: 20, sizeOf: random => 0.7 + random() * 1.4, parts: [{ geometry: boulder, material: solid(0xffffff), colorOf: pickFrom([0xa04a24, 0xb85a30, 0x8a3a1c]) }] });

    // Montes de terra vermelha colados à beira.
    const drift = new THREE.IcosahedronGeometry(3, 0);
    drift.scale(1.8, 0.45, 1.2);
    nearRoad(ctx, { count: 240, from: EDGE - 1.5, to: EDGE + 7, sizeOf: random => 0.6 + random(), parts: [{ geometry: drift, material: solid(0xffffff), colorOf: pickFrom([0xc06030, 0xb05028, 0xd07040]) }] });

    // Bombas de água com cata-vento e casas de fazenda de telhado de zinco.
    const house = new THREE.BoxGeometry(8, 3.6, 6);
    house.translate(0, 1.8, 0);
    const roof = new THREE.BoxGeometry(9, 0.4, 7);
    roof.rotateX(0.08);
    roof.translate(0, 3.9, 0);
    const porch = new THREE.BoxGeometry(8.4, 0.2, 2);
    porch.translate(0, 2.8, 3.8);
    nearRoad(ctx, { count: 18, from: EDGE + 10, to: EDGE + 26, parts: [{ geometry: house, material: solid(0xe8dcc0) }, { geometry: roof, material: solid(0xa8acb0) }, { geometry: porch, material: solid(0x8a6a48) }] });
    const tankStand = new THREE.CylinderGeometry(0.2, 0.8, 7, 4);
    tankStand.translate(0, 3.5, 0);
    const waterTank = new THREE.CylinderGeometry(1.8, 1.8, 2.4, 10);
    waterTank.translate(0, 8.2, 0);
    scatter(ctx, { count: 20, clearance: 18, parts: [{ geometry: tankStand, material: solid(0x6a6a6e) }, { geometry: waterTank, material: solid(0xb8bcc0) }] });

    // Placas amarelas de canguru ao longo da estrada.
    const signPost = new THREE.BoxGeometry(0.15, 2.4, 0.15);
    signPost.translate(0, 1.2, 0);
    const signFace = new THREE.BoxGeometry(1.4, 1.4, 0.08);
    signFace.rotateZ(Math.PI / 4);
    signFace.translate(0, 2.8, 0);
    alongRoad(ctx, { every: 120, offset: EDGE + 1.5, facesRoad: true, parts: [{ geometry: signPost, material: solid(0x6a6a6a) }, { geometry: signFace, material: solid(0xf0c020) }] });

    // Pórticos de estação de gado.
    acrossRoad(ctx, {
      every: 240,
      build: () => {
        const arch = archFrame({ height: 10, post: 0x5a3a20, beam: 0x7a4a28 });
        const plank = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 0.2), solid(0xd8c8a8));
        plank.position.y = 8.6;
        arch.add(plank);
        return arch;
      },
    });
  },
};
