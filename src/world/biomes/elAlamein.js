import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { createModel, shapes } from '../meshKit.js';
import { elAlameinGate } from './finishGates.js';
import { artillerySmoke, barbedWire, sandbagNest, tankModel } from './warProps.js';

// El Alamein, Segunda Guerra: o mapa de LONGA distância. Retas enormes, pista aberta sem muro e ar limpo: quem mira bem
// acerta de longe, e armadilha quase não pega porque sobra espaço para desviar. As respostas das outras armas são os
// tanques destruídos (seguram tiro), a tempestade de areia, em que só se briga de perto, e a artilharia, que quebra a mira.
export const EL_ALAMEIN = {
  id: 'elAlamein', name: 'EL ALAMEIN', music: 'desert',
  challenge: ['CAMPO ABERTO: OS TANQUES DESTRUIDOS SEGURAM TIRO', 'CIRCULO VERMELHO NO CHAO: ARTILHARIA. SAIA DALI!'],
  sky: 0xe8c898, fog: [60, 360], cabinTint: 0xffe0a8,
  shape: { wiggle: 0.12, targetLength: 2800, relief: 7, hillScale: 420, sharpCurves: 1, harmonics: [[2, 1], [3, 0.3]], stretch: [1.4, 0.75], shoulder: 5 },
  surface: { grip: 0.95, side: 0.88, drag: 0.04, offroad: 1.5 },
  // Mais espaçada e mais leve que o raio do Pântano: atrapalha a mira sem decidir a corrida.
  lightning: { shell: true, interval: [5, 9], warning: 1.5, radius: 3.8, damage: 0.15 },
  layout: {
    jump: { fallLabel: 'CAIU NO FOSSO ANTITANQUE' },
    storm: { length: 300, label: 'AREIA', fog: [4, 42], color: 0xd2a868, wind: 55, grip: 0.9 },
    hazards: [{ kind: 'tankWreck', count: 4 }, { kind: 'mineField', count: 2 }, { kind: 'tankCrossing', count: 1 }],
    tunnels: { count: 0 },
  },
  ground: {
    base: [214, 178, 112], variation: 14,
    paint(ctx) {
      ctx.fillStyle = 'rgba(166,126,70,.45)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 9, 1);
      ctx.fillStyle = 'rgba(96,72,44,.5)'; for (let i = 0; i < 16; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);   // cascalho
    },
  },
  road: {
    base: [178, 146, 96], variation: 10, edge: null, center: null,
    // Terra batida pelos comboios: marcas de esteira dentadas dos dois lados.
    paint(ctx) {
      for (const x of [12, 44]) for (let y = 0; y < 64; y += 4) { ctx.fillStyle = 'rgba(96,70,38,.6)'; ctx.fillRect(x, y, 8, 2); ctx.fillStyle = 'rgba(226,196,140,.4)'; ctx.fillRect(x, y + 2, 8, 1); }
      for (let i = 0; i < 24; i++) { ctx.fillStyle = ['#8a6a3c', '#dcc08a', '#6e5230'][i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); }
    },
  },
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#b08a54'; ctx.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < n; x += 8) { ctx.fillStyle = y % 8 ? '#a89060' : '#c0a878'; ctx.fillRect(x, y, 7, 3); }
    },
  },
  gantry: elAlameinGate,
  tunnel: { arch: 'rock', rib: 0xa86a38, leaves: 0xc88a50 },
  wall: null,
  epic: { ramp: { stone: [0xa88858, 0xb89868, 0x988050, 0xc0a474], mortar: 0x6a5434, moss: [0xd0b480, 0x806840] }, abyss: 0x6a5030, glow: false, edge: '#f0dca8', tube: { wall: '#c8955a', speckle: ['#a86a38'], rib: 0x8a5a34, portal: 0xd6a56a, lines: [] } },
  weather: { count: 260, size: 2, fall: 0.8, sway: 8, swaySpeed: 1.2, colors: [0xe8c888, 0xd8b070, 0xf4dca8] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#5a8ab0'], [0.5, '#b8c0b0'], [0.85, '#f0d09c'], [1, '#e8c898']]);
    ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.2, 10, 0, Math.PI * 2); ctx.fill();
    // Colunas de fumaça preta da batalha, inclinadas pelo vento.
    for (let n = 0; n < 6; n++) {
      const x = Math.random() * w;
      for (let k = 0; k < 24; k++) { ctx.fillStyle = `rgba(50,40,34,${0.4 * (1 - k / 26)})`; ctx.fillRect(x + k * 1.6 + Math.sin(k) * 2, h / 2 - k * 3, 4 + k * 0.6, 4); }
    }
    for (let n = 0; n < 9; n++) {                      // esquadrilha ao longe
      const x = w * 0.55 + (n % 3) * 14 + Math.floor(n / 3) * 8, y = h * 0.2 + Math.floor(n / 3) * 7 + (n % 3) * 3;
      ctx.fillStyle = '#4a4a48'; ctx.fillRect(x, y, 7, 1); ctx.fillRect(x + 3, y - 1, 1, 4);
    }
    paintSilhouette(ctx, w, h, '#d0ac78', 6, 12, 3);
  },

  addProps(ctx) {
    const dune = new THREE.IcosahedronGeometry(4, 1);
    dune.scale(2.6, 0.45, 1.8);
    scatter(ctx, { count: 170, clearance: 26, sizeOf: random => [1 + random() * 2, 0.5 + random() * 1.1, 1 + random() * 1.8], parts: [{ geometry: dune, material: solid(0xffffff), colorOf: pickFrom([0xdcb878, 0xd0a868, 0xe6c68c]) }] });

    scatter(ctx, { count: 34, clearance: 24, parts: tankModel({ color: 0xa08a54, dark: 0x6a5a34 }).parts() });
    scatter(ctx, { count: 30, clearance: 24, parts: tankModel({ color: 0x4a4034, dark: 0x2c2620, broken: true }).parts() });
    nearRoad(ctx, { count: 26, from: EDGE + 4, to: EDGE + 16, parts: sandbagNest(0xb89a66).parts() });
    nearRoad(ctx, { count: 70, from: EDGE + 3, to: EDGE + 20, parts: barbedWire().parts() });
    scatter(ctx, { count: 20, clearance: 44, sizeOf: random => 0.8 + random() * 0.8, parts: artillerySmoke().parts() });

    // Barracas de campanha e canhões 88 camuflados.
    const tent = createModel();
    tent.add(0x9a8a5a, shapes.cyl(0.1, 3.4, 2.8, 4), { y: 1.4, ry: Math.PI / 4, sz: 1.5 });
    tent.add(0x3a3222, shapes.box(1, 1.6, 0.1), { y: 0.8, z: 3.2 });
    tent.add(0x6a5630, shapes.box(1.2, 0.9, 0.9), { x: 3.4, y: 0.45, z: 1 });
    scatter(ctx, { count: 36, clearance: 24, parts: tent.parts() });
    const gun = createModel();
    gun.add(0x7a6c44, shapes.box(4.4, 0.3, 0.5), { y: 0.3 });
    gun.add(0x7a6c44, shapes.box(0.5, 0.3, 4.4), { y: 0.3 });
    gun.add(0x5a5034, shapes.cyl(0.5, 0.7, 1.6), { y: 1 });
    gun.add(0x8a7a4c, shapes.box(0.2, 1.9, 2.4), { x: 0.5, y: 2.1 });
    gun.add(0x5a5034, shapes.cyl(0.12, 0.2, 6.5, 6), { x: 2.8, y: 3.2, rz: -Math.PI / 2 + 0.35 });
    scatter(ctx, { count: 22, clearance: 22, parts: gun.parts() });

    // Postes de telégrafo tortos, espaçados para dar noção de distância.
    const post = createModel();
    post.add(0x5a4428, shapes.cyl(0.12, 0.18, 7, 5), { y: 3.5, rz: 0.04 });
    post.add(0x5a4428, shapes.box(2.2, 0.15, 0.15), { y: 6.3, x: -0.25 });
    alongRoad(ctx, { every: 60, offset: EDGE + 6, parts: post.parts() });
    const rock = new THREE.DodecahedronGeometry(1.1, 0);
    nearRoad(ctx, { count: 120, from: EDGE + 2, to: EDGE + 22, sizeOf: random => 0.3 + random() * 0.8, parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x9a7a50, 0xb08c5c, 0x806440]) }] });
  },
};
