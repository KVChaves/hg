import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { track, trackAt } from '../track.js';
import { addFlora } from './flora.js';
import { acrossRoad, alongRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { paintBlocks, speckle } from './wallPaint.js';
import { createModel, shapes } from '../meshKit.js';
import { ruhrDamGate } from './finishGates.js';
import { barbedWire, sandbagNest } from './warProps.js';

// Represa do Ruhr, Segunda Guerra, noite de lua cheia: o mapa EQUILIBRADO, com um trecho para cada distância. A crista
// da barragem é uma reta longa e exposta (longa), as galerias de inspeção são estreitas e mal iluminadas (curta, e
// armadilha forte) e a estrada da encosta tem curvas abertas (média). As bombas caem só na crista, e ela tem mureta.
export const RUHR_DAM = {
  id: 'ruhrDam', name: 'REPRESA DO RUHR', music: 'coalMine',
  challenge: ['CRISTA DA BARRAGEM: RETA EXPOSTA E BOMBAS CAINDO', 'NAS GALERIAS A BRIGA E DE PERTO: OLHE AS ARMADILHAS'],
  sky: 0x2c3e5c, fog: [34, 260], cabinTint: 0xb0c4e4,
  night: true,
  // `straight` sem altura: a reta da crista é plana.
  shape: { wiggle: 0.28, targetLength: 2500, relief: 13, hillScale: 190, banks: 5, sharpCurves: 3, harmonics: [[2, 0.6], [3, 0.5], [4, 0.25]], stretch: [1.15, 0.9], straight: { length: 380, height: 0 } },
  surface: { grip: 1, side: 0.97, offroad: 1.5 },
  lightning: { shell: true, zone: 'straight', interval: [3.5, 6], warning: 1.5, radius: 3.6, damage: 0.14 },
  layout: {
    dam: { zone: 'straight', depth: 38, lakeBelow: 5 },
    jump: { fallLabel: 'CAIU NO VERTEDOURO' },
    // Três galerias mal iluminadas (só se vê até uns 48 m) e a neblina da encosta (até uns 80 m): a curta e a média.
    dark: [1, 2, 3].map(() => ({ length: [170, 200], fog: [8, 48] })),
    storm: { mist: true, length: 900, label: 'NEBLINA', fog: [8, 88], color: 0x4a5c78, wind: 3, grip: 1 },
    tunnels: { count: 0 },
    hazards: [{ kind: 'sandbagPatch', count: 2 }, { kind: 'crane', count: 1 }, { kind: 'rockfall', count: 1 }],
  },
  ground: {
    base: [48, 66, 58], variation: 12,
    paint(ctx) {
      for (const color of ['#2c4238', '#44604e', '#587464']) { ctx.fillStyle = color; for (let i = 0; i < 34; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 2 + Math.random() * 2); }
    },
  },
  road: {
    base: [88, 94, 104], variation: 8, edge: '#c8ccd0', center: null,
    // Placas de concreto com junta de piche e faixa central branca de blackout.
    paint(ctx) {
      ctx.fillStyle = 'rgba(30,34,42,.7)'; ctx.fillRect(0, 0, 64, 1); ctx.fillRect(0, 32, 64, 1); ctx.fillRect(31, 0, 1, 64);
      ctx.fillStyle = 'rgba(224,228,232,.8)'; ctx.fillRect(31, 6, 2, 18);
      ctx.fillStyle = 'rgba(40,44,54,.35)'; ctx.fillRect(14, 0, 5, 64); ctx.fillRect(45, 0, 5, 64);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#727a86', '#4a505c'][i % 2]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); }
    },
  },
  kerb: ['#c8ccd0', '#2a3038'],
  gantry: ruhrDamGate,
  // Galeria de concreto com fios de luz fracos nas paredes.
  tunnel: { wall: '#4e565e', speckle: ['#5e6870', '#3a424a', '#464e58'], rib: 0x343c44, portal: 0x6a727a, lines: [{ angle: Math.PI * 0.16, width: 0.02, color: 0xffb850 }, { angle: Math.PI * 0.84, width: 0.02, color: 0xffb850 }] },
  wall: {
    height: 1.9, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 26, 11, (x, y, bw, bh) => { ctx.fillStyle = ['#5a646e', '#525a66', '#646e78'][Math.floor(Math.random() * 3)]; ctx.fillRect(x, y, bw - 1, bh - 1); ctx.fillStyle = '#78828c'; ctx.fillRect(x, y, bw - 1, 1); });
      speckle(ctx, w, h, ['#3c444e', '#4a6052'], 90);
    },
  },
  epic: { ramp: { stone: [0x5c646c, 0x68727a, 0x747e86, 0x626a74], mortar: 0x3a4048, moss: [0x46584e, 0x3c4c48] }, abyss: 0x2c4c68, lake: 0x24425e, glow: false, edge: '#e8e0b0', tube: { wall: '#4e565e', speckle: ['#3a424a'], rib: 0x343c44, portal: 0x6a727a, lines: [] } },
  weather: { count: 150, size: 2, fall: 0.5, sway: 2, swaySpeed: 0.7, colors: [0x8aa0b8, 0xb0c0d0, 0x6a7a90] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#0c1428'], [0.6, '#223454'], [1, '#2c3e5c']]);
    for (let i = 0; i < 160; i++) { ctx.fillStyle = i % 4 ? 'rgba(200,214,240,.6)' : '#ffffff'; ctx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h * 0.44), 1, 1); }
    const mx = w * 0.66, my = h * 0.2;                 // lua cheia com halo
    ctx.fillStyle = 'rgba(180,200,230,.16)'; for (const r of [34, 25]) { ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f0f2e4'; ctx.beginPath(); ctx.arc(mx, my, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ccd0c8'; for (const [x, y, r] of [[-5, -4, 3], [4, 3, 4], [5, -7, 2], [-6, 6, 2]]) { ctx.beginPath(); ctx.arc(mx + x, my + y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0c1220'; ctx.fillRect(mx - 9, my + 1, 16, 2); ctx.fillRect(mx - 2, my - 2, 3, 8); ctx.fillRect(mx + 5, my - 1, 2, 4);   // bombardeiro na frente da lua
    for (let n = 0; n < 24; n++) { ctx.fillStyle = n % 3 ? '#f0a040' : '#ffe0a0'; ctx.fillRect(Math.random() * w, h * 0.24 + Math.random() * h * 0.16, 2, 2); }   // antiaérea
    paintSilhouette(ctx, w, h, '#1c2a44', 8, 26, 7);
    paintSilhouette(ctx, w, h, '#16222e', 15, 14, 3);
  },

  addProps(ctx) {
    addFlora(ctx, { kind: 'pine', count: 420, clearance: 20, height: 13, tint: 0x6a88a0 });
    addFlora(ctx, { kind: 'pine', count: 200, from: EDGE + 4, to: EDGE + 24, height: 11, tint: 0x7a98ac });
    addFlora(ctx, { kind: 'grass', count: 180, from: EDGE, to: EDGE + 10, height: 0.8, tint: 0x80a0a8 });

    // Holofotes varrendo o céu: o facho gira devagar em volta da base.
    const beams = [], beam = new THREE.CylinderGeometry(5, 0.5, 90, 8, 1, true).translate(0, 45, 0);
    const light = new THREE.MeshBasicMaterial({ color: 0xd8e8ff, transparent: true, opacity: 0.13, fog: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const base = createModel().add(0x2a323a, shapes.cyl(1.4, 1.7, 1.4), { y: 0.7 }).add(0xe8f4ff, shapes.cyl(1.1, 1.1, 0.4), { y: 1.5 }, { glow: true });
    for (let d = 90, n = 0; d < track.length; d += 260, n++) {
      const t = trackAt(d), side = n % 2 ? 1 : -1, x = t.x - t.tz * side * 38, z = t.z + t.tx * side * 38;
      if (!ctx.spotIsClear(x, z, 24)) continue;
      const group = base.group(), ray = new THREE.Mesh(beam, light);
      group.position.set(x, ctx.heightAt(x, z), z);
      ray.position.y = 1.5;
      group.add(ray);
      ctx.group.add(group);
      beams.push({ ray, phase: n * 1.7 });
    }
    ctx.onUpdate(time => { for (const { ray, phase } of beams) ray.rotation.set(Math.sin(time * 0.35 + phase) * 0.5, 0, Math.cos(time * 0.27 + phase) * 0.5); });

    // Casa de força: blocos de concreto com janelas altas acesas, isoladores e torre de alta tensão.
    const plant = createModel();
    plant.add(0x4c565e, shapes.box(16, 9, 9), { y: 4.5 });
    plant.add(0x363e46, shapes.box(17, 0.8, 10), { y: 9.3 });
    for (let x = -6; x <= 6; x += 3) plant.add(0xe8a848, shapes.box(1, 4, 9.2), { x, y: 5 }, { glow: true });
    for (const x of [-11, -13]) { plant.add(0x3a424a, shapes.box(1.2, 3, 1.2), { x, y: 1.5 }); plant.add(0xb8c0c4, shapes.cyl(0.3, 0.3, 1.6, 6), { x, y: 3.8 }); }
    scatter(ctx, { count: 9, clearance: 30, parts: plant.parts() });
    const pylon = createModel();
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) pylon.add(0x56606a, shapes.box(0.25, 20, 0.25), { x: x * 0.6, y: 10, z: z * 0.6, rz: x * 0.05, rx: -z * 0.05 });
    for (const y of [13, 16.5]) pylon.add(0x56606a, shapes.box(10, 0.3, 0.3), { y });
    pylon.add(0xff3020, shapes.box(0.5, 0.5, 0.5), { y: 20.3 }, { glow: true });
    scatter(ctx, { count: 18, clearance: 26, parts: pylon.parts() });

    // Canhões antiaéreos em plataformas de sacos de areia.
    const flak = sandbagNest(0x6a7068);
    for (const x of [-0.3, 0.3]) flak.add(0x3a424a, shapes.cyl(0.1, 0.13, 4, 6), { x, y: 3, z: 0.8, rx: 0.8 });
    nearRoad(ctx, { count: 22, from: EDGE + 4, to: EDGE + 16, parts: flak.parts() });
    nearRoad(ctx, { count: 40, from: EDGE + 2, to: EDGE + 10, parts: barbedWire().parts() });
    const rock = new THREE.DodecahedronGeometry(1.8, 0);
    nearRoad(ctx, { count: 150, from: EDGE + 2, to: EDGE + 22, sizeOf: random => 0.4 + random() * 1.1, parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x48545e, 0x3c4650, 0x566270]) }] });

    const lamp = createModel();
    lamp.add(0x2a323a, shapes.box(0.2, 6, 0.2), { y: 3 });
    lamp.add(0x2a323a, shapes.cone(0.7, 0.5, 8), { y: 6.1 });
    lamp.add(0xffc060, shapes.box(0.5, 0.2, 0.5), { y: 5.8 }, { glow: true });
    alongRoad(ctx, { every: 42, offset: EDGE + 1.5, parts: lamp.parts() });
    acrossRoad(ctx, { every: 420, build: () => archFrame({ height: 9.5, post: 0x3a444e, beam: 0x4a545e, trim: 0xe8b030 }) });
  },
};
