import * as THREE from 'three';
import { addFlora } from './flora.js';
import { paintTreeLine } from './horizon.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { alongRoad, EDGE, nearRoad, overRoad, pickFrom, scatter, solid } from './propKit.js';
import { broadleafTree, grassTuft } from './plants.js';
import { simpleGate } from './finishGates.js';

// Pôlder holandês numa noite de tempestade (irmão do Pântano Elétrico): estrada de dique entre campos de tulipa e
// canais, moinhos girando no escuro. Os raios caem do mesmo jeito (game/lightning.js): círculo azul no chão, depois
// o raio tira vida e o nitro. As alamedas de árvores são os túneis abertos, onde o raio não cai. Num trecho o
// dique rompeu e a água cobre a pista. Retas mais longas que o pântano, com curvas em ângulo nas pontas dos canais.
const SHOULDER = 4, SIDE = EDGE + SHOULDER;

export const STORM_POLDER = {
  id: 'stormPolder', name: 'POLDER NA TEMPESTADE', music: 'stormSwamp',
  challenge: ['LUZ AZUL NO CHAO: VAI CAIR UM RAIO. SAIA DALI!', 'O RAIO TIRA VIDA E O NITRO. NAS ALAMEDAS NAO CAI RAIO'],
  sky: 0x161a2a, fog: [6, 110], cabinTint: 0x9aa4c8,
  night: true,
  lightning: { interval: [3, 5.5], warning: 1.3, radius: 3.6, damage: 0.18, emp: 2.5 },   // um pouco mais frequente que o pântano
  shape: { wiggle: 0.2, targetLength: 2200, relief: 4, hillScale: 160, shoulder: SHOULDER, sharpCurves: 4, harmonics: [[2, 0.6], [4, 0.55], [8, 0.15]] },
  surface: { grip: 0.94, side: 0.8, drag: 0.03, offroad: 2 },
  layout: {
    jump: { fallLabel: 'CAIU NO CANAL', below: 1.4 },
    hazards: [{ kind: 'leaningTree', count: 2 }, { kind: 'animalCrossing', count: 2 }],   // árvores da alameda e vacas atravessando
    bumps: { height: 0.6, length: 45 },
    storm: { length: 260, label: 'DIQUE ROMPIDO', color: 0x1e2838, fog: [3, 32], wind: 10, grip: 0.6, flooded: true, waterColor: '#2a3a5a' },
    tunnels: { count: 3, length: [80, 120], open: true },
  },
  mud: true,                                         // fora da estrada levanta barro
  ground: {
    base: [40, 60, 36], variation: 12,
    // Fileiras de tulipas em faixas de cor.
    paint(ctx) {
      const colors = ['rgba(200,40,60,.55)', 'rgba(230,190,40,.5)', 'rgba(160,60,160,.5)', 'rgba(230,230,230,.4)'];
      for (let y = 0; y < 64; y += 8) { ctx.fillStyle = colors[(y / 8) % 4]; for (let x = 0; x < 64; x += 3) ctx.fillRect(x + Math.random(), y + 2, 2, 2); }
      ctx.fillStyle = 'rgba(20,30,20,.5)'; for (let y = 6; y < 64; y += 8) ctx.fillRect(0, y, 64, 1);
    },
  },
  road: {
    base: [60, 58, 62], variation: 8, edge: '#e0e0e0', center: null,
    // Tijolinho holandês molhado, refletindo o céu.
    paint(ctx) {
      for (let y = 0; y < 64; y += 4) for (let x = (y / 4) % 2 * 4; x < 64; x += 8) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y, 1, 4); }
      ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < 64; y += 4) ctx.fillRect(0, y, 64, 1);
      ctx.fillStyle = 'rgba(110,130,180,.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * 56, Math.random() * 60, 4 + Math.random() * 8, 2);
    },
  },
  kerb: ['#e0e0e0', '#2a2a30'],
  gantry: simpleGate({ post: 0x4a3a2a, cap: 0x2a2a30, beam: 0xe86a10, trim: 0xf0f0f0, light: 0x70d8ff }),
  tunnel: { rib: 0x2a2018, leaves: 0x24381e },
  wall: null,                                         // sem muro: a cerca e a vala fecham a pista
  epic: { ramp: { stone: [0x5a3a2a, 0x6a4a34, 0x4a2e20, 0x7a5a3a], mortar: 0x2a1a10, moss: [0x3a5a2a, 0x4a6a34] }, abyss: 0x1e2a4a, glow: false, edge: '#e0e0e0', tube: { wall: '#4a3a2a', speckle: ['#3a5a2a'], rib: 0x2a2018, portal: 0x5a3a2a, lines: [] } },
  weather: { count: 700, streak: 2.6, fall: 50, sway: 0.4, swaySpeed: 1, colors: [0x8a98c0] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#06080e'], [0.6, '#181e30'], [1, '#161a2a']]);
    for (let i = 0; i < 36; i++) {
      const x = Math.random() * w, y = 10 + Math.random() * h * 0.5, r = 16 + Math.random() * 24;
      ctx.fillStyle = 'rgba(34,40,60,.85)'; ctx.beginPath(); ctx.ellipse(x, y, r * 2, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(90,110,170,.2)'; ctx.fillRect(x - r, y + r * 0.4, r * 2, 1);
    }
    ctx.fillStyle = '#c8e0ff';
    for (let bolt = 0; bolt < 2; bolt++) {
      let x = 60 + Math.random() * (w - 120), y = 30;
      while (y < h * 0.8) { const nx = x + (Math.random() * 10 - 5), ny = y + 4 + Math.random() * 6; for (let k = 0; k < 6; k++) ctx.fillRect(x + (nx - x) * k / 6, y + (ny - y) * k / 6, 1, 1); x = nx; y = ny; }
    }
    // Moinhos no horizonte, em silhueta.
    ctx.fillStyle = '#0a0c12';
    for (let i = 0; i < 7; i++) {
      const x = Math.random() * w, base = h / 2;
      ctx.fillRect(x - 3, base - 22, 6, 22);
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let k = 0; k < 12; k++) ctx.fillRect(x + dx * k, base - 22 + dy * k, 2, 2);
    }
    paintSilhouette(ctx, w, h, '#0a0e0c', 20, 4, 2);
    paintTreeLine(ctx, w, h, { far: ['#161a2a', 0.8], near: ['#0a0e10', 0.75] });
  },

  addProps(ctx) {
    addFlora(ctx, { kind: 'wheat', count: 420, from: SIDE + 3, to: SIDE + 28, height: 1.6, stretch: 2.2, tint: 0x8a9070 });
    addFlora(ctx, { kind: 'grass', count: 300, from: SIDE, to: SIDE + 12, height: 0.8, tint: 0x90b080 });
    // Alamedas de choupos e árvores de copa redonda pelos campos.
    const TREES = [0x1e2e1a, 0x24361e, 0x2a3e22];
    const trees = [broadleafTree({ height: 9, crown: 3.2, colors: TREES }), broadleafTree({ height: 12, crown: 2.4, colors: TREES })];
    trees.forEach(parts => scatter(ctx, { count: 110, clearance: SIDE + 4, sizeOf: random => 0.8 + random() * 0.5, parts }));
    nearRoad(ctx, { count: 50, from: SIDE + 4, to: SIDE + 14, sizeOf: random => 0.8 + random() * 0.4, parts: trees[1] });

    // Capim e cerca baixa de madeira na beira do acostamento.
    const grass = grassTuft({ colors: [0x3a5a2a, 0x4a6a30, 0x2e4a24] });
    nearRoad(ctx, { count: 600, from: SIDE - 1, to: SIDE + 8, sizeOf: random => 0.6 + random() * 0.6, parts: grass });
    const post = new THREE.BoxGeometry(0.25, 1.4, 0.25);
    post.translate(0, 0.7, 0);
    const rail = new THREE.BoxGeometry(0.12, 0.15, 3);
    rail.translate(0, 1.1, 0);
    alongRoad(ctx, { every: 3, offset: SIDE, parts: [{ geometry: post, material: solid(0x4a3a28) }, { geometry: rail, material: solid(0x5a4a34) }] });

    // Moinhos de vento com pás girando e janela acesa.
    const tower = new THREE.CylinderGeometry(2.2, 3.6, 14, 8);
    tower.translate(0, 7, 0);
    const cap = new THREE.ConeGeometry(2.8, 3.4, 8);
    cap.translate(0, 15.7, 0);
    const towerMaterial = solid(0x5a4030), capMaterial = solid(0x2a2a30), sailMaterial = solid(0xd8d0c0), lit = solid(0xffc060, { fog: false });
    const sails = [];
    const { bounds } = ctx;
    for (let n = 0; n < 14; n++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = bounds.minX - 50 + ctx.random() * (bounds.maxX - bounds.minX + 100);
        const z = bounds.minZ - 50 + ctx.random() * (bounds.maxZ - bounds.minZ + 100);
        if (!ctx.spotIsClear(x, z, 20)) continue;
        const group = new THREE.Group(), hub = new THREE.Group();
        group.add(new THREE.Mesh(tower, towerMaterial), new THREE.Mesh(cap, capMaterial));
        const light = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, 0.2), lit);
        light.position.set(0, 8, 3);
        group.add(light);
        for (let b = 0; b < 4; b++) {
          const sail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 9, 0.12), sailMaterial);
          sail.position.y = 5;
          const arm = new THREE.Group();
          arm.add(sail);
          arm.rotation.z = b * Math.PI / 2;
          hub.add(arm);
        }
        hub.position.set(0, 14, 3.2);
        group.add(hub);
        group.position.set(x, ctx.heightAt(x, z), z);
        group.rotation.y = ctx.random() * Math.PI * 2;
        ctx.group.add(group);
        sails.push(hub);
        break;
      }
    }
    ctx.onUpdate(time => { for (const hub of sails) hub.rotation.z = time * 1.1; });

    // Casas de fazenda com frontão e janelas acesas.
    const house = new THREE.BoxGeometry(8, 5, 6);
    house.translate(0, 2.5, 0);
    const roof = new THREE.ConeGeometry(5.6, 4, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(0, 7, 0);
    const windows = new THREE.BoxGeometry(8.1, 1.2, 2);
    windows.translate(0, 2.6, 0);
    nearRoad(ctx, { count: 16, from: SIDE + 12, to: SIDE + 30, parts: [{ geometry: house, material: solid(0xffffff), colorOf: pickFrom([0x6a2a20, 0x4a3a30, 0x3a4a5a]) }, { geometry: roof, material: solid(0x2a2a30) }, { geometry: windows, material: solid(0xffc060, { fog: false }) }] });

    // Postes de luz de rua, com lâmpada que treme na tempestade.
    const pole = new THREE.CylinderGeometry(0.12, 0.16, 6, 5);
    pole.translate(0, 3, 0);
    const bulb = new THREE.BoxGeometry(0.8, 0.4, 0.8);
    bulb.translate(0, 6.2, 0);
    const bulbMaterial = solid(0xffd890, { fog: false });
    alongRoad(ctx, { every: 46, offset: SIDE + 1, parts: [{ geometry: pole, material: solid(0x2a2a30) }, { geometry: bulb, material: bulbMaterial }] });
    ctx.onUpdate(() => bulbMaterial.color.setHex(Math.random() < 0.05 ? 0x403820 : 0xffd890));

    // Vaga-lumes sobre os campos.
    const spark = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    overRoad(ctx, { count: 100, height: [1, 5], lateral: SIDE, parts: [{ geometry: spark, material: solid(0xf0e060, { fog: false }) }] });
  },
};
