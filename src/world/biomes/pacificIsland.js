import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { track, trackAt } from '../track.js';
import { alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { broadleafTree, bush, grassTuft, palmTree } from './plants.js';
import { createModel, shapes } from '../meshKit.js';
import { pacificGate } from './finishGates.js';
import { addSea, floatOnSea } from './sea.js';
import { artillerySmoke, landingCraft, parkedPlane, sandbagNest, tankModel, warship } from './warProps.js';

// Ilha do Pacífico, Segunda Guerra: o outro mapa EQUILIBRADO, com um ambiente para cada distância. A pista de pouso é uma
// reta plana e limpa, em que caças metralham uma faixa (longa); a trilha da selva é sinuosa e de mata fechada (curta, e
// armadilha forte); a encosta debaixo de chuva deixa ver até uns 75 m (média). A praia fica entre elas, aberta.
const inZone = (d, zone) => Boolean(zone) && ((d - zone.start) % track.length + track.length) % track.length < zone.length;
const inJungle = d => inZone(d, track.zones.jungle), onAirstrip = d => inZone(d, track.zones.straight);

export const PACIFIC_ISLAND = {
  id: 'pacificIsland', name: 'ILHA DO PACIFICO', music: 'jungle',
  challenge: ['PISTA DE POUSO: CACAS METRALHAM A FAIXA MARCADA', 'NA SELVA A BRIGA E DE PERTO: OLHE AS ARMADILHAS'],
  sky: 0xa8d0d4, fog: [44, 270], cabinTint: 0xe8f4e0,
  shape: {
    wiggle: 0.26, targetLength: 2550, relief: 9, hillScale: 190, coast: { from: 52, to: 96, depth: 8 }, sharpCurves: 2, harmonics: [[2, 0.7], [3, 0.5], [4, 0.2]], stretch: [1.2, 0.85],
    straight: { length: 360, height: 0 }, waves: { amplitude: 12, wavelength: 135, length: 640, zone: 'jungle' },
  },
  surface: { grip: 0.97, side: 0.93, offroad: 1.5 },
  lightning: { shell: true, strafe: 34, zone: 'straight', interval: [3, 5.5], warning: 1.5, radius: 2, damage: 0.13 },
  layout: {
    keepOut: ['straight'],
    jump: { fallLabel: 'CAIU NO RIO' },
    storm: [
      { mist: true, zone: 'jungle', label: 'SELVA', fog: [6, 50], color: 0x5c7c5c, wind: 1 },
      { mist: true, length: 700, avoid: ['straight', 'jungle'], label: 'CHUVA', fog: [14, 86], color: 0x8aa4a4, wind: 10, grip: 0.94 },
    ],
    hazards: [{ kind: 'palmFall', count: 2, tight: true }, { kind: 'coconutFall', count: 2 }, { kind: 'mineField', count: 1 }, { kind: 'tankWreck', count: 1 }],
    tunnels: { count: 0 },
  },
  mud: true,
  ground: {
    base: [104, 138, 66], variation: 16,
    paint(ctx) {
      for (const color of ['#5c8038', '#7ca04c', '#4c6c30']) { ctx.fillStyle = color; for (let i = 0; i < 34; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 2 + Math.random() * 2); }
      ctx.fillStyle = 'rgba(206,186,130,.6)'; for (let i = 0; i < 16; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 4, 1);
    },
  },
  // Coral moído batido, com marca de pneu de caminhão.
  road: {
    base: [186, 168, 126], variation: 10, edge: null, center: null,
    paint(ctx) {
      ctx.fillStyle = 'rgba(130,108,70,.5)'; ctx.fillRect(16, 0, 6, 64); ctx.fillRect(42, 0, 6, 64);
      for (let i = 0; i < 40; i++) { ctx.fillStyle = ['#e0d4ac', '#a08a5c', '#d0c090'][i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); }
      ctx.fillStyle = 'rgba(92,120,56,.6)'; for (let i = 0; i < 20; i++) ctx.fillRect(29 + Math.random() * 6, Math.random() * 64, 1, 2);
    },
  },
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#94844e'; ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 22; i++) { ctx.fillStyle = ['#5c8038', '#7ca04c', '#b8a670'][i % 3]; ctx.fillRect(Math.random() * n, Math.random() * n, 1, 3); }
    },
  },
  gantry: pacificGate,
  tunnel: { arch: 'palm', rib: 0x8a6a40, leaves: 0x2f8a3a },
  wall: null,
  epic: { ramp: { stone: [0x7a6a50, 0x8a785a, 0x6a5c44, 0x948264], mortar: 0x4a3e2c, moss: [0x4c7c34, 0x5c8c3c] }, abyss: 0x2a8a9a, glow: false, edge: '#f0e4b8', tube: { wall: '#7a6a50', speckle: ['#5a4c38'], rib: 0x4a3e2c, portal: 0x6a5c44, lines: [] } },
  weather: { count: 260, size: 2, fall: 0.6, sway: 3, swaySpeed: 1, colors: [0xf4f0c8, 0xbfe0c0, 0xffffff] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#2c78b4'], [0.5, '#6cb0cc'], [0.88, '#d4e4cc'], [1, '#a8d0d4']]);
    for (let i = 0; i < 12; i++) { const x = Math.random() * w, y = h * 0.14 + Math.random() * h * 0.22; ctx.fillStyle = 'rgba(255,255,250,.8)'; ctx.fillRect(x, y, 34, 4); ctx.fillRect(x + 6, y - 5, 20, 5); ctx.fillStyle = 'rgba(160,196,206,.8)'; ctx.fillRect(x, y + 4, 34, 2); }
    for (let n = 0; n < 12; n++) { const x = w * 0.2 + (n % 4) * 15 + Math.floor(n / 4) * w * 0.3, y = h * 0.16 + (n % 4) * 4; ctx.fillStyle = '#3c4a40'; ctx.fillRect(x, y, 8, 1); ctx.fillRect(x + 3, y - 2, 2, 5); }   // esquadrilhas
    ctx.fillStyle = '#2a8aa0'; ctx.fillRect(0, h / 2 - 4, w, 6);
    const peak = w * 0.7;                              // vulcão extinto com fumaça
    for (let k = 0; k < 44; k++) { ctx.fillStyle = k > 36 ? '#7a9a94' : '#5c8480'; ctx.fillRect(peak - 60 + k * 1.2, h / 2 - k, 120 - k * 2.4, 1); }
    paintSilhouette(ctx, w, h, '#4a7a5c', 6, 12, 3);
  },

  addProps(ctx) {
    const seaLevel = addSea(ctx, { base: '#2498ac', wave: '#50bcc8', foam: '#e8fafa' });
    floatOnSea(ctx, { count: 5, seaLevel, clearance: 70, reach: 160, parts: warship().parts() });
    floatOnSea(ctx, { count: 14, seaLevel, clearance: 80, reach: 130, parts: landingCraft().parts() });

    // Selva: parede de mato alto e árvores de copa larga coladas na trilha. Fora dela, coqueiros e capim.
    const greens = [0x2c6a30, 0x387c38, 0x245a28, 0x4a8a3c], { jungle } = track.zones;
    if (jungle) {
      for (const height of [9, 12]) nearRoad(ctx, { count: 150, zone: jungle, from: EDGE, to: EDGE + 16, sizeOf: random => 0.8 + random() * 0.5, parts: broadleafTree({ height, crown: height * 0.5, colors: greens }) });
      nearRoad(ctx, { count: 420, zone: jungle, from: EDGE, to: EDGE + 9, sizeOf: random => 1 + random() * 1.1, parts: bush({ radius: 1.8, colors: greens }) });
    }
    const palms = [palmTree({ colors: greens }), palmTree({ height: 12, bend: 3, colors: greens })], palmSize = random => 0.85 + random() * 0.5;
    const offStrip = d => !onAirstrip(d);
    for (const parts of palms) {
      nearRoad(ctx, { count: 130, from: EDGE + 1, to: EDGE + 18, sizeOf: palmSize, where: offStrip, parts });
      scatter(ctx, { count: 150, clearance: 34, sizeOf: palmSize, parts });
    }
    const grass = grassTuft({ colors: [0x6c9440, 0x84a850, 0x587c34, 0xa8a860] });
    nearRoad(ctx, { count: 520, from: EDGE, to: EDGE + 14, sizeOf: random => 0.6 + random() * 0.8, parts: grass });
    scatter(ctx, { count: 200, clearance: 32, sizeOf: random => 1 + random(), parts: bush({ radius: 1.8, colors: greens }) });

    this.addAirstrip(ctx);

    // Acampamento: barracas, caixotes, ninhos e fumaça.
    const tent = createModel();
    tent.add(0x5c6a40, shapes.cyl(0.1, 3.4, 2.8, 4), { y: 1.4, ry: Math.PI / 4, sz: 1.5 });
    tent.add(0x2c3420, shapes.box(1, 1.6, 0.1), { y: 0.8, z: 3.2 });
    for (const [x, y] of [[3.2, 0.5], [4.3, 0.5], [3.7, 1.5]]) tent.add(0x8a6c40, shapes.box(1, 1, 1), { x, y });
    scatter(ctx, { count: 34, clearance: 28, parts: tent.parts() });
    nearRoad(ctx, { count: 28, from: EDGE + 3, to: EDGE + 14, parts: sandbagNest(0xa89460).parts() });
    scatter(ctx, { count: 12, clearance: 28, parts: tankModel({ color: 0x5a6a44, dark: 0x3a462c }).parts() });
    scatter(ctx, { count: 10, clearance: 46, parts: artillerySmoke().parts() });
    // Cabanas de palha sobre estacas.
    const hut = createModel();
    for (const x of [-2, 2]) for (const z of [-1.6, 1.6]) hut.add(0x6a4e30, shapes.box(0.25, 2, 0.25), { x, y: 1, z });
    hut.add(0x9a7a48, shapes.box(5, 2, 4), { y: 3 });
    hut.add(0xc0a058, shapes.cone(4.6, 2.6, 4), { y: 5.2, ry: Math.PI / 4 });
    hut.add(0x2a2016, shapes.box(1, 1.5, 4.1), { y: 2.8 });
    scatter(ctx, { count: 22, clearance: 28, parts: hut.parts() });
    const rock = new THREE.DodecahedronGeometry(1.3, 0);
    nearRoad(ctx, { count: 110, from: EDGE + 1, to: EDGE + 18, sizeOf: random => 0.4 + random() * 0.8, where: offStrip, parts: [{ geometry: rock, material: solid(0xffffff), colorOf: pickFrom([0x6a6a5c, 0x7c7a68, 0x585a4e]) }] });
  },

  // Pista de pouso: faixas pintadas, luzes de borda, aviões estacionados, torre de controle, hangares e biruta.
  addAirstrip(ctx) {
    const { straight } = track.zones;
    if (!straight) return;
    const at = (d, lateral, up = 0) => { const t = trackAt(d); return { x: t.x - t.tz * lateral, y: t.y + up, z: t.z + t.tx * lateral, yaw: Math.atan2(-t.tx, -t.tz) }; };
    const put = (object, { x, y, z, yaw }, turn = 0) => { object.position.set(x, y, z); object.rotation.y = yaw + turn; ctx.group.add(object); };
    const onGround = (d, lateral) => { const spot = at(d, lateral); return { ...spot, y: ctx.heightAt(spot.x, spot.z) }; };
    const paint = solid(0xf4f0e0, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const dash = new THREE.PlaneGeometry(0.6, 12).rotateX(-Math.PI / 2), bar = new THREE.PlaneGeometry(1.1, 14).rotateX(-Math.PI / 2);
    for (let d = 40; d < straight.length - 30; d += 24) put(new THREE.Mesh(dash, paint), at(straight.start + d, 0, 0.03));
    for (const d of [14, straight.length - 14]) for (let lane = -7.5; lane <= 7.5; lane += 2.5) if (lane) put(new THREE.Mesh(bar, paint), at(straight.start + d, lane, 0.03));
    const lamp = createModel().add(0x3a3c38, shapes.box(0.3, 0.5, 0.3), { y: 0.25 }).add(0xffe080, shapes.box(0.36, 0.25, 0.36), { y: 0.6 }, { glow: true });
    alongRoad(ctx, { every: 14, offset: EDGE, where: onAirstrip, parts: lamp.parts() });

    const planes = [parkedPlane({ color: 0x4a5c74, mark: 0xf0f0f0 }), parkedPlane({ color: 0x5c6a4a, mark: 0xc82a20 }), parkedPlane({ color: 0x4c4a40, mark: 0xc82a20, broken: true })];
    for (let d = 30, n = 0; d < straight.length - 20; d += 34, n++) {
      const side = n % 2 ? 1 : -1, spot = onGround(straight.start + d, side * (EDGE + 12));
      if (ctx.spotIsClear(spot.x, spot.z, EDGE + 7)) put(planes[n % 3].group(), spot, side > 0 ? Math.PI : 0);
    }
    const tower = createModel();
    for (const x of [-1.8, 1.8]) for (const z of [-1.8, 1.8]) tower.add(0x6a5438, shapes.box(0.35, 11, 0.35), { x, y: 5.5, z });
    tower.add(0x7c8460, shapes.box(5.4, 2.8, 5.4), { y: 12 });
    tower.add(0x9cd0dc, shapes.box(5.5, 1.1, 5.5), { y: 12.5 });
    tower.add(0x4c5638, shapes.box(6.4, 0.4, 6.4), { y: 13.6 });
    tower.add(0xff3020, shapes.box(0.4, 0.4, 0.4), { y: 15.2 }, { glow: true });
    tower.add(0x3a3c38, shapes.box(0.12, 1.5, 0.12), { y: 14.4 });
    const hangar = createModel();
    hangar.add(0x6c7654, shapes.cyl(9, 9, 18, 12).scale(1, 1, 0.75), { y: 0, rz: Math.PI / 2 });
    hangar.add(0x1c2018, shapes.box(0.3, 5, 10), { x: 9, y: 2.5 });
    const sock = createModel().add(0xe0e0dc, shapes.cyl(0.1, 0.14, 7, 6), { y: 3.5 }).add(0xf07020, shapes.cyl(0.7, 0.3, 3, 8), { x: 1.6, y: 6.6, rz: Math.PI / 2 - 0.2 });
    const place = (model, along, lateral, clear, turn) => { const spot = onGround(straight.start + straight.length * along, lateral); if (ctx.spotIsClear(spot.x, spot.z, clear)) put(model.group(), spot, turn); };
    place(tower, 0.5, EDGE + 26, 24, 0);
    for (const [along, side] of [[0.2, 1], [0.8, 1], [0.35, -1], [0.65, -1]]) place(hangar, along, side * (EDGE + 32), 28, side > 0 ? Math.PI : 0);
    for (const [along, side] of [[0.05, 1], [0.95, -1]]) place(sock, along, side * (EDGE + 5), EDGE + 2, 0);
  },
};
