import * as THREE from 'three';
import { addFlora } from './flora.js';
import { paintTreeLine } from './horizon.js';
import { useImage } from '../textures.js';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { paintBlocks, speckle } from './wallPaint.js';
import { acrossRoad, archFrame, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { pineTree } from './plants.js';
import { simpleGate } from './finishGates.js';

// Fiorde nórdico (irmão do Desfiladeiro): estrada cavada em penhascos de granito sobre o mar gelado. O vento do
// mar sopra em rajadas de lado; as pontes de tábua e a beira do penhasco não têm mureta. Mais longo e com mais
// pontes que o cânion, e as rajadas são mais curtas e mais fortes.
export const FJORD = {
  id: 'fjord', name: 'FIORDE', music: 'windCanyon',
  challenge: ['O VENTO DO MAR EMPURRA O CARRO: OLHE AS BIRUTAS', 'PONTES E PENHASCOS SEM MURETA: CONTRAESTERCE OU CAI NO MAR'],
  sky: 0x8aa8c0, fog: [20, 240], cabinTint: 0xd0dce8,
  shape: { wiggle: 0.24, targetLength: 2600, relief: 32, hillScale: 180, banks: 10, sharpCurves: 3, harmonics: [[2, 0.5], [4, 0.5], [3, 0.3]], stretch: [0.85, 1.2] },
  surface: { grip: 0.96, side: 0.9, drag: 0.02, offroad: 1.5 },   // pedra úmida: um pouco menos de aderência que o cânion
  layout: {
    jump: { fallLabel: 'CAIU NO MAR' },
    bridge: [
      { length: 130, below: 36, icy: false, style: 'wood', fallLabel: 'CAIU DA PONTE' },
      { length: 115, below: 32, icy: false, style: 'wood', fallLabel: 'CAIU DA PONTE' },
      { length: 100, below: 30, icy: false, style: 'wood', fallLabel: 'CAIU DA PONTE' },
      { length: 90, below: 28, icy: false, style: 'wood', fallLabel: 'CAIU DA PONTE' },
    ],
    ledges: { count: 3, length: [140, 210], depth: 44, fallLabel: 'CAIU DO PENHASCO' },
    gusts: { force: 20, period: 6.5, onBridges: true, onLedges: true },
    hazards: [{ kind: 'rockfall', count: 3, onLedges: true }, { kind: 'animalCrossing', count: 1 }],   // pedras do paredão e renas
    tunnels: { count: 2, length: [90, 140] },
  },
  ground: {
    image: useImage('assets/tex/stone-ice.png'), recolor: true, size: 128,
    base: [92, 108, 84], variation: 16,
    paint(ctx) {
      ctx.fillStyle = 'rgba(120,124,130,.55)'; for (let i = 0; i < 6; i++) ctx.fillRect(Math.random() * 60, Math.random() * 60, 3 + Math.random() * 6, 2 + Math.random() * 3);   // granito aflorando
      ctx.fillStyle = 'rgba(140,170,90,.5)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 2);
    },
  },
  road: {
    base: [96, 98, 104], variation: 10, edge: '#f0f0f0', center: '#f0c030',
    paint(ctx) {
      ctx.fillStyle = 'rgba(40,44,52,.4)'; ctx.fillRect(13, 0, 4, 64); ctx.fillRect(47, 0, 4, 64);
      ctx.fillStyle = 'rgba(140,170,200,.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * 56, Math.random() * 60, 4 + Math.random() * 6, 2);   // poças de garoa
    },
  },
  kerb: ['#e8e8e8', '#c83a2a'],
  gantry: simpleGate({ post: 0x6a5a48, cap: 0x4a3a2a, beam: 0x8a2a20, trim: 0xf0f0f0, light: 0xffd080 }),
  tunnel: { wall: '#6a6e76', speckle: ['#7a7e86', '#565a62', '#8a8e96'], rib: 0x4a4e56, portal: 0x8a8e96, lines: [{ angle: Math.PI / 2, width: 0.04, color: 0xffd080 }] },
  // Muro de pedra de granito, cinza com líquen.
  wall: {
    height: 2.6, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 16, 10, (x, y, bw, bh) => {
        ctx.fillStyle = ['#7a7e86', '#6a6e76', '#8a8e96', '#5e626a'][Math.floor(Math.random() * 4)];
        ctx.fillRect(x, y, bw - 1, bh - 1);
      });
      speckle(ctx, w, h, ['#a0b860', '#c8c880', '#3a3e46'], 110);
    },
  },
  epic: { ramp: { stone: [0x6a6e76, 0x7a7e86, 0x5e626a, 0x8a8e96], mortar: 0x3a3e46, moss: [0x6a8a4a, 0x8aa860, 0xa0b860] }, abyss: 0x1e4a6a, glow: false, edge: '#f0f0f0', tube: { wall: '#6a6e76', speckle: ['#7a7e86', '#565a62'], rib: 0x4a4e56, portal: 0x8a8e96, lines: [] } },
  // Garoa fina soprada pelo vento.
  weather: { count: 420, streak: 1.4, fall: 22, sway: 3, swaySpeed: 1.4, colors: [0xc8d8e8] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#4a6a8a'], [0.6, '#9ab4c8'], [1, '#d0dce4']]);
    ctx.fillStyle = 'rgba(240,244,248,.65)';
    for (let i = 0; i < 14; i++) { const x = Math.random() * w, y = 16 + Math.random() * 60; ctx.fillRect(x, y, 40 + Math.random() * 70, 4); ctx.fillRect(x + 10, y - 3, 30 + Math.random() * 30, 3); }
    paintSilhouette(ctx, w, h, '#5a6a7a', 6, 46, 10);          // paredões do outro lado do fiorde
    paintSilhouette(ctx, w, h, '#e8eef4', 6, 14, 42);          // neve nos cumes
    paintSilhouette(ctx, w, h, '#3a4a4a', 10, 18, 2);
    paintTreeLine(ctx, w, h, { far: ['#9ab4c8', 0.65], near: ['#3a5058', 0.45] });
  },

  addProps(ctx) {
    addFlora(ctx, { kind: 'pine', count: 150, clearance: 14, height: 12, tint: 0xc0d8d0 });
    addFlora(ctx, { kind: 'snowPine', count: 90, clearance: 18, height: 11 });
    addFlora(ctx, { kind: 'grass', count: 260, from: EDGE - 1, to: EDGE + 10, height: 0.8, tint: 0xc0d8a0 });
    const PINES = [0x1e3a2e, 0x24463a, 0x2a4e3a];
    const pine = pineTree({ height: 13, colors: PINES });
    scatter(ctx, { count: 420, clearance: 12, sizeOf: random => 0.7 + random() * 0.8, parts: pine });

    // Paredões de granito: blocos altos e estreitos.
    const cliff = new THREE.CylinderGeometry(10, 16, 40, 6);
    cliff.translate(0, 20, 0);
    scatter(ctx, { count: 30, clearance: 60, sizeOf: random => [0.8 + random(), 0.6 + random(), 0.8 + random()], parts: [{ geometry: cliff, material: solid(0xffffff), colorOf: pickFrom([0x6a6e76, 0x5e626a, 0x7a7e86]) }] });

    const boulder = new THREE.DodecahedronGeometry(2, 0);
    nearRoad(ctx, { count: 140, from: EDGE + 1, to: EDGE + 14, sizeOf: random => [0.5 + random(), 0.4 + random() * 0.8, 0.5 + random()], parts: [{ geometry: boulder, material: solid(0xffffff), colorOf: pickFrom([0x7a7e86, 0x5e626a, 0x8a9a6a]) }] });

    // Casinhas vermelhas de pescador, com telhado de grama.
    const house = new THREE.BoxGeometry(7, 4, 5);
    house.translate(0, 2, 0);
    const roof = new THREE.CylinderGeometry(0.1, 4.4, 2.6, 4, 1);
    roof.rotateY(Math.PI / 4); roof.scale(1.15, 1, 0.85);
    roof.translate(0, 5.3, 0);
    const litWindow = new THREE.BoxGeometry(7.1, 1, 1.2);
    litWindow.translate(0, 2.2, 0);
    nearRoad(ctx, { count: 24, from: EDGE + 8, to: EDGE + 24, parts: [{ geometry: house, material: solid(0xffffff), colorOf: pickFrom([0xa82a20, 0xc8a030, 0xe8e0d0]) }, { geometry: roof, material: solid(0x4a6a30) }, { geometry: litWindow, material: solid(0xffd080, { fog: false }) }] });

    // Cata-ventos: turbinas modernas nos cumes, com pás que giram mais rápido na rajada.
    const towerGeometry = new THREE.CylinderGeometry(0.4, 0.9, 22, 8);
    towerGeometry.translate(0, 11, 0);
    const towerMaterial = solid(0xf0f0f0), bladeMaterial = solid(0xe8e8ec);
    const rotors = [];
    const { bounds } = ctx;
    for (let n = 0; n < 12; n++) {
      for (let tries = 0; tries < 40; tries++) {
        const x = bounds.minX - 60 + ctx.random() * (bounds.maxX - bounds.minX + 120);
        const z = bounds.minZ - 60 + ctx.random() * (bounds.maxZ - bounds.minZ + 120);
        if (!ctx.spotIsClear(x, z, 24)) continue;
        const group = new THREE.Group(), rotor = new THREE.Group();
        group.add(new THREE.Mesh(towerGeometry, towerMaterial));
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.15), bladeMaterial);
          blade.position.y = 4;
          const arm = new THREE.Group();
          arm.add(blade);
          arm.rotation.z = b / 3 * Math.PI * 2;
          rotor.add(arm);
        }
        rotor.position.set(0, 22, 1);
        group.add(rotor);
        group.position.set(x, ctx.heightAt(x, z), z);
        group.rotation.y = ctx.random() * Math.PI * 2;
        ctx.group.add(group);
        rotors.push({ rotor, phase: ctx.random() * 6 });
        break;
      }
    }
    ctx.onUpdate(time => { for (const { rotor, phase } of rotors) rotor.rotation.z = time * 1.6 + phase; });

    // Arcos de madeira com bandeiras nórdicas.
    acrossRoad(ctx, {
      every: 160,
      build: () => {
        const arch = archFrame({ height: 9, post: 0x5a4a38, beam: 0x5a4a38 });
        [0xc83a2a, 0x2a4ab8, 0xf0f0f0, 0xc83a2a, 0x2a4ab8].forEach((color, i) => {
          const flag = new THREE.Mesh(new THREE.BoxGeometry(2, 1.4, 0.08), solid(color));
          flag.position.set(-8 + i * 4, 7.8, 0);
          arch.add(flag);
        });
        return arch;
      },
    });
  },
};
