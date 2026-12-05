import * as THREE from 'three';
import { useImage } from '../textures.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { cutTop, paintBlocks, speckle } from './wallPaint.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { simpleGate } from './finishGates.js';

// Encosta de vulcão ativo (irmã da Montanha Nevada): sobe e desce muito, cinza fina e pedra-pomes seguram pouco,
// uma chuva de cinza fecha a vista num trecho, e a ponte de basalto sem mureta passa por cima de um rio de lava.
export const ASH_VOLCANO = {
  id: 'ashVolcano', name: 'ENCOSTAS DO VULCAO', music: 'winterMountain',
  sky: 0x3a2a2a, fog: [14, 190], cabinTint: 0xe8b8a0,
  // Ainda mais relevo que a montanha, em serpentina: muitas curvas médias e três fechadas.
  shape: { wiggle: 0.3, targetLength: 2300, relief: 50, hillScale: 130, banks: 12, sharpCurves: 3, harmonics: [[3, 0.6], [5, 0.4], [2, 0.3]] },
  surface: { grip: 0.76, side: 0.48, accel: 0.94, offroad: 1.5 },
  layout: {
    jump: { fallLabel: 'CAIU NA LAVA' },
    hazards: [{ kind: 'rockfall', count: 4 }],          // bombas vulcânicas caindo da encosta
    bridge: { length: 140, below: 18, icy: false, style: 'wood', fallLabel: 'CAIU NA LAVA' },
    storm: { length: 300, label: 'CINZAS', color: 0x5a5054, fog: [4, 32], wind: 30, grip: 0.82 },
    tunnels: { count: 2, length: [110, 160] },
  },
  ground: {
    image: useImage('assets/tex/stone-ice.png'), recolor: true, size: 128, keepPaint: true,
    base: [58, 52, 54], variation: 14,
    paint(ctx) {
      ctx.fillStyle = '#ff6a10'; for (let i = 0; i < 5; i++) { let x = Math.random() * 64, y = Math.random() * 64; for (let k = 0; k < 8; k++) { ctx.fillRect(x, y, 1, 1); x += Math.random() * 3 - 1; y += Math.random() * 2; } }   // rachaduras de lava
      ctx.fillStyle = 'rgba(140,130,130,.45)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 5, 1);   // cinza
    },
  },
  road: {
    base: [84, 78, 78], variation: 10, edge: '#e8e0d8', center: '#e86a20',
    paint(ctx) {
      ctx.fillStyle = 'rgba(40,34,34,.5)'; ctx.fillRect(14, 0, 4, 64); ctx.fillRect(46, 0, 4, 64);
      ctx.fillStyle = 'rgba(180,170,170,.55)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 5, 1);   // cinza assentada
    },
  },
  kerb: ['#2a2426', '#e86a20'],
  gantry: simpleGate({ post: 0x2a2426, cap: 0x4a4044, beam: 0x3a3234, trim: 0xff7a18, light: 0xffa030 }),
  tunnel: {
    wall: '#2e2628', speckle: ['#3e3436', '#1e1a1a', '#8a3a10'], rib: 0x4a3a34, portal: 0xff7a18,
    lines: [{ angle: Math.PI / 2, width: 0.05, color: 0xff7a18 }],
    spikes: { color: 0x3a3032, count: 90 },
  },
  // Muro de blocos de basalto com cinza em cima.
  wall: {
    height: 3, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 14, 14, (x, y, bw, bh) => {
        ctx.fillStyle = ['#2e2628', '#3a3234', '#262022'][Math.floor(Math.random() * 3)];
        ctx.fillRect(x, y, bw - 1, bh - 1);
      });
      speckle(ctx, w, h, ['#ff6a10', '#6a5a5a'], 60);
      ctx.fillStyle = '#8a8284';
      for (let x = 0; x < w; x++) ctx.fillRect(x, 0, 1, 4 + Math.round(Math.sin(x * 0.3) * 1.5));
      cutTop(ctx, w, x => Math.round(1.5 + Math.sin(x * 0.21) * 1.5));
    },
  },
  epic: { ramp: { stone: [0x2e2628, 0x3a3234, 0x4a4044, 0x262022], mortar: 0x140e0e, moss: [0xff6a10, 0xffa030, 0x8a8284] }, abyss: 0xff5a10, glow: true, edge: '#ffa030', tube: { wall: '#2e2628', speckle: ['#3e3436', '#8a3a10'], rib: 0x4a3a34, portal: 0xff7a18, lines: [{ angle: Math.PI * 0.5, width: 0.04, color: 0xff7a18 }] } },
  // Cinza caindo devagar, como neve suja.
  weather: { count: 600, size: 2, fall: 6, sway: 2.6, swaySpeed: 1.4, colors: [0x8a8284, 0x6a6466, 0xa8a0a0] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#140c0e'], [0.5, '#3a2a2a'], [0.85, '#7a3a20'], [1, '#3a2a2a']]);
    // A coluna de fumaça do vulcão, saindo do cume.
    ctx.fillStyle = 'rgba(30,24,24,.85)';
    for (let y = 0; y < h * 0.42; y += 3) ctx.fillRect(w * 0.55 - 10 - y * 0.25 + Math.sin(y * 0.1) * 6, y, 20 + y * 0.5, 3);
    ctx.fillStyle = '#1e1618';
    ctx.beginPath(); ctx.moveTo(w * 0.35, h * 0.5); ctx.lineTo(w * 0.52, h * 0.42); ctx.lineTo(w * 0.58, h * 0.42); ctx.lineTo(w * 0.75, h * 0.5); ctx.fill();
    ctx.fillStyle = '#ff6a10'; ctx.fillRect(w * 0.52, h * 0.42 - 1, w * 0.06, 2);     // boca acesa
    for (let k = 0; k < 4; k++) { ctx.fillStyle = 'rgba(255,106,16,.7)'; let x = w * (0.53 + k * 0.012), y = h * 0.42; while (y < h * 0.5) { ctx.fillRect(x, y, 1, 2); x += Math.random() * 2 - 1; y += 2; } }   // lava escorrendo
    paintSilhouette(ctx, w, h, '#2a2022', 8, 12, 2);
  },

  addProps(ctx) {
    // Colunas de basalto hexagonais em grupos.
    const basalt = new THREE.CylinderGeometry(1.4, 1.4, 1, 6);
    basalt.translate(0, 0.5, 0);
    scatter(ctx, { count: 360, clearance: 12, sizeOf: random => [0.8 + random() * 0.6, 2 + random() * 9, 0.8 + random() * 0.6], parts: [{ geometry: basalt, material: solid(0xffffff), colorOf: pickFrom([0x2e2628, 0x3a3234, 0x262022]) }] });

    // Pedras-pomes e blocos de lava solidificada.
    const rock = new THREE.DodecahedronGeometry(2.6, 0);
    scatter(ctx, { count: 160, clearance: 12, sizeOf: random => [0.6 + random() * 1.6, 0.5 + random() * 1.1, 0.6 + random() * 1.6], parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x4a4044, 0x5a5054, 0x3a3234]) }] });

    // Fumarolas: pedra rachada com brilho laranja que pulsa.
    const vent = new THREE.ConeGeometry(2, 2.4, 7);
    vent.translate(0, 1.2, 0);
    const glow = new THREE.CylinderGeometry(0.7, 0.9, 0.4, 7);
    glow.translate(0, 2.5, 0);
    const glowMaterial = solid(0xff6a10, { fog: false });
    nearRoad(ctx, { count: 60, from: EDGE + 2, to: EDGE + 16, sizeOf: random => 0.7 + random() * 0.8, parts: [{ geometry: vent, material: solid(0x3a3234) }, { geometry: glow, material: glowMaterial }] });
    ctx.onUpdate(time => glowMaterial.color.setHex(Math.sin(time * 4) > 0 ? 0xff6a10 : 0xffa030));

    // Montes de cinza na beira fechando a pista.
    const drift = new THREE.IcosahedronGeometry(3, 0);
    drift.scale(1.6, 0.6, 1.2);
    nearRoad(ctx, { count: 280, from: EDGE - 1.5, to: EDGE + 6, sizeOf: random => 0.6 + random(), parts: [{ geometry: drift, material: solid(0xffffff), colorOf: pickFrom([0x6a6466, 0x7a7274, 0x5a5456]) }] });

    // Árvores mortas carbonizadas.
    const trunk = new THREE.CylinderGeometry(0.25, 0.5, 8, 5);
    trunk.translate(0, 4, 0);
    const branch = new THREE.BoxGeometry(3.6, 0.25, 0.25);
    branch.rotateZ(0.5);
    branch.translate(0.6, 6, 0);
    scatter(ctx, { count: 200, clearance: 12, sizeOf: random => 0.7 + random() * 0.6, parts: [{ geometry: trunk, material: solid(0x1a1414) }, { geometry: branch, material: solid(0x1a1414) }] });

    // Postos de observação vulcanológica com antena e luz.
    const hut = new THREE.BoxGeometry(6, 4, 5);
    hut.translate(0, 2, 0);
    const mast = new THREE.CylinderGeometry(0.1, 0.12, 6, 4);
    mast.translate(2, 7, 0);
    const litWindow = new THREE.BoxGeometry(6.1, 1, 1.4);
    litWindow.translate(0, 2.4, 0);
    nearRoad(ctx, { count: 14, from: EDGE + 8, to: EDGE + 22, parts: [{ geometry: hut, material: solid(0xd8d0c8) }, { geometry: mast, material: solid(0xb8b0a8) }, { geometry: litWindow, material: solid(0xffc860, { fog: false }) }] });

    // Balizas refletivas na beira (a neblina de cinza esconde a curva).
    const stake = new THREE.BoxGeometry(0.2, 1.6, 0.2);
    stake.translate(0, 0.8, 0);
    const reflector = new THREE.BoxGeometry(0.22, 0.3, 0.22);
    reflector.translate(0, 1.4, 0);
    alongRoad(ctx, { every: 12, offset: EDGE - 0.3, parts: [{ geometry: stake, material: solid(0xe8e0d8) }, { geometry: reflector, material: solid(0xff7a18, { fog: false }) }] });

    // Pórticos de aviso de evacuação.
    acrossRoad(ctx, { every: 200, build: () => archFrame({ height: 10, post: 0x2a2426, beam: 0xe86a20, trim: 0xf0e020 }) });
  },
};
