import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { cutTop, speckle } from './wallPaint.js';
import { mineGate } from './finishGates.js';
import { addCulledInstances } from '../instancing.js';
import { track, trackAt } from '../track.js';
import { TUNNEL_HALF_WIDTH, TUNNEL_HEIGHT } from '../../game/mapLayout.js';

// Mina de carvão: a pista inteira corre dentro de uma caverna escura, com lâmpadas de mina penduradas no teto, trilhos
// no meio da estrada, vagonetas, montes de carvão e pedras que se soltam do teto. Só o poço do salto fica sem teto.
// A caverna é feita de túneis contínuos (`layout.cave`, game/mapLayout.js); aqui ficam as lâmpadas, os trilhos e os detalhes.
const AMBER = 0xffc870;

// O teto é meia elipse (mesma de world/tunnels.js): altura do teto a `lateral` metros do centro da pista.
const roofAt = lateral => TUNNEL_HEIGHT * Math.sqrt(Math.max(0, 1 - (lateral / TUNNEL_HALF_WIDTH) ** 2));

export const COAL_MINE = {
  id: 'coalMine', name: 'MINA DE CARVAO', music: 'fireFactory',
  challenge: ['A MINA INTEIRA FICA NO ESCURO: SIGA AS LAMPADAS', 'PEDRAS CAEM DO TETO E VAGONETAS ANDAM NOS TRILHOS'],   // aparece no pop-up de antes da largada
  sky: 0x0a0806, fog: [5, 95], cabinTint: 0xe8b880,
  night: true,                                       // faróis acesos a corrida toda
  // Galerias sinuosas, com curvas fechadas que pedem drift, quase sem relevo.
  shape: { wiggle: 0.3, targetLength: 2300, relief: 4, hillScale: 160, sharpCurves: 3, harmonics: [[2, 0.55], [3, 0.5], [5, 0.25]] },
  surface: { grip: 0.96, side: 0.88, offroad: 1.7 },
  layout: {
    jump: { fallLabel: 'CAIU NO POCO DA MINA', reach: 31 },   // o carro pousa até 31 m depois do bico (o poço tem 26 m): a parede de chegada fica uns 6 m depois da borda
    // Trens de vagonetas andando nos trilhos do meio, vagonetas paradas neles, carvão despejado e pedras do teto.
    hazards: [{ kind: 'minecartTrain', count: 2 }, { kind: 'minecartParked', count: 2 }, { kind: 'coalPile', count: 3 }, { kind: 'ceilingRocks', count: 3 }],
    // A bifurcação vira dois túneis estreitos, sem lâmpada nem trilho, só o farol do carro; o salto vira o salão da ravina.
    split: { count: 1, length: 150, hole: 2.4, fallLabel: 'CAIU NO POCO DA MINA' },
    cave: { margin: 14, fork: { fog: [0, 9] } },
    tunnels: { count: 0 },
  },
  ground: {
    base: [30, 26, 22], variation: 10,
    paint(ctx) {
      ctx.fillStyle = 'rgba(10,8,8,.6)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 6, 1 + Math.random() * 2);
      ctx.fillStyle = 'rgba(110,90,66,.35)'; for (let i = 0; i < 14; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
    },
  },
  road: {
    base: [64, 56, 48], variation: 10, edge: '#9a7a30', center: '#3a3028',
    // Terra batida com pó de carvão: marcas de roda, cascalho e lascas pretas.
    paint(ctx) {
      ctx.fillStyle = 'rgba(14,12,10,.5)'; ctx.fillRect(13, 0, 5, 64); ctx.fillRect(46, 0, 5, 64);
      ctx.fillStyle = 'rgba(10,8,8,.55)'; for (let i = 0; i < 22; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2 + Math.random() * 7, 1);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#2a2622', '#7a6a50', '#1a1816', '#5a4c3a'][i % 4]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); }
      ctx.fillStyle = 'rgba(140,112,60,.3)'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * 60, Math.random() * 64, 3 + Math.random() * 4, 1);   // poças de água barrenta
    },
  },
  kerb: ['#8a5a28', '#2a1c10'],
  gantry: mineGate,
  // Galeria escorada: rocha escura com veios de carvão e escoras de madeira a cada poucos metros, estalactites escuras no teto.
  tunnel: { wall: '#3a342c', speckle: ['#4a4236', '#26221c', '#141416', '#5a4a38', '#6a6a78'], rib: 0x5a3a1c, portal: 0x3a2814, lines: [], spikes: { color: 0x2a2622, perMeter: 0.22 } },
  // Muro de rocha (só aparece onde a caverna se abre, no poço do salto).
  wall: {
    height: 2.6, tile: 8,
    paint(ctx, w, h) {
      ctx.fillStyle = '#34302a';
      ctx.fillRect(0, 0, w, h);
      speckle(ctx, w, h, ['#4a4236', '#1c1a18', '#141416', '#5a4a38'], 260);
      cutTop(ctx, w, x => Math.round(1 + Math.abs(Math.sin(x * 0.17)) * 3));
    },
  },
  epic: { ramp: { stone: [0x2a2622, 0x3a342e, 0x4a4238, 0x322c26], mortar: 0x120e0a, moss: [0x6a5a30, 0x4a4228, 0x2a261c] }, abyss: 0x050404, glow: false, buoys: false, edge: '#c8a040', tube: { wall: '#2e2a26', speckle: ['#4a4236', '#26221c', '#141416'], rib: 0x5a3a1c, portal: 0x4a3a28, lines: [] } },
  // Pó de carvão e poeira flutuando devagar no ar da mina.
  weather: { count: 320, size: 1.5, fall: 0.2, sway: 2.6, swaySpeed: 0.7, colors: [0x8a7a68, 0xb0a088, 0xffc880] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#030202'], [1, '#0e0a07']]);
    paintSilhouette(ctx, w, h, '#060504', 11, 14, 4);   // o teto da gruta, quando ele aparece no alto
    ctx.fillStyle = '#ff9a30';                          // lâmpadas lá no fundo da galeria
    for (let i = 0; i < 10; i++) ctx.fillRect(Math.floor(Math.random() * w), h / 2 - 3 - Math.floor(Math.random() * 6), 1, 1);
  },

  addProps(ctx) {
    const { group } = ctx, { count, step, px, py, pz, tx, tz, enclosed } = track;
    const dummy = new THREE.Object3D(), unit = new THREE.Color();
    const inFork = d => track.splits.some(split => d >= split.start - 1 && d <= split.start + split.length + 1);   // trecho sem luz: nada de lâmpada, trilho nem carga
    const caveAt = d => enclosed[Math.floor(d / step) % count] === 1 && !inFork(d);
    // Percorre a caverna de `spacing` em `spacing` metros (com `jitter` de folga); a amostra de trackAt vale só na hora.
    const eachInCave = (spacing, visit, jitter = 0) => {
      let n = 0;
      for (let d = spacing / 2; d < track.length; d += spacing, n++) {
        const at = d + (ctx.random() * 2 - 1) * jitter;
        if (caveAt(at)) visit(trackAt(at), n);
      }
    };
    const beside = (t, lateral) => [t.x - t.tz * lateral, t.z + t.tx * lateral];
    // Várias malhas com as mesmas matrizes (as partes de uma peça), repartidas em blocos que a câmera pode descartar.
    const instance = (parts, matrices, colors = null) => {
      if (!matrices.length) return;
      const meshes = parts.map(part => {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
        matrices.forEach((matrix, i) => { mesh.setMatrixAt(i, matrix); if (colors && part.tinted) mesh.setColorAt(i, unit.setHex(colors[i])); });
        return mesh;
      });
      addCulledInstances(group, meshes, matrices.length);
    };
    const place = (x, y, z, { yaw = 0, pitch = 0, scale = [1, 1, 1] } = {}) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(pitch, yaw, 0, 'YXZ');
      dummy.scale.set(...scale);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    };
    const solid = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
    const glow = new THREE.MeshBasicMaterial({ map: radialGlow('255,200,110'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const pool = new THREE.MeshBasicMaterial({ map: radialGlow('255,170,80'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

    // Trilhos no meio da pista: duas fitas de aço (em blocos curtos para a câmera descartar os de longe) e os dormentes.
    const GAUGE = 0.72, RAIL_HALF = 0.07, RAIL_LIFT = 0.08, CHUNK = 40;
    const railMaterial = solid(0x7a7a86, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const segments = [];
    for (let i = 0; i < count; i++) if (enclosed[i] && enclosed[(i + 1) % count] && !inFork(i * step)) segments.push(i);
    for (let from = 0; from < segments.length; from += CHUNK) {
      const piece = segments.slice(from, from + CHUNK), pos = [], index = [];
      for (const i of piece) {
        const j = (i + 1) % count, base = pos.length / 3;
        for (const rail of [-1, 1]) for (const k of [i, j]) for (const edge of [-1, 1]) {
          const lateral = rail * GAUGE + edge * RAIL_HALF;
          pos.push(px[k] - tz[k] * lateral, py[k] + RAIL_LIFT, pz[k] + tx[k] * lateral);
        }
        for (const offset of [0, 4]) index.push(base + offset, base + offset + 1, base + offset + 2, base + offset + 1, base + offset + 3, base + offset + 2);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setIndex(index);
      geometry.computeBoundingSphere();
      group.add(new THREE.Mesh(geometry, railMaterial));
    }
    const sleeperGeometry = new THREE.BoxGeometry(2.1, 0.1, 0.3);
    const sleepers = [], sleeperColors = [];
    eachInCave(1.6, (t, n) => {
      sleepers.push(place(t.x, t.y + 0.05, t.z, { yaw: Math.atan2(-t.tx, -t.tz), pitch: Math.atan(t.grade) }));
      sleeperColors.push(n % 3 ? 0x4a3018 : 0x3a2410);
    });
    instance([{ geometry: sleeperGeometry, material: solid(0xffffff), tinted: true }], sleepers, sleeperColors);

    // Lâmpadas de mina penduradas no teto, a cada 26 m, de um lado e do outro: gaiola, lâmpada acesa (que a neblina não apaga),
    // um halo de luz e, no chão, a poça de luz alaranjada sobre a estrada.
    const LAMP_EVERY = 26, LAMP_SIDE = 3.8, HANG = 1.6;
    const cord = new THREE.BoxGeometry(0.05, HANG, 0.05); cord.translate(0, -HANG / 2, 0);
    const cap = new THREE.ConeGeometry(0.36, 0.3, 6); cap.translate(0, -HANG - 0.05, 0);
    const cage = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 6); const cageLow = cage.clone();
    cage.translate(0, -HANG - 0.28, 0); cageLow.translate(0, -HANG - 0.78, 0);
    const bulb = new THREE.IcosahedronGeometry(0.26, 0); bulb.translate(0, -HANG - 0.53, 0);
    const halo = crossedQuads(5.4, -HANG - 0.53 - 2.7);
    const lamps = [], pools = [];
    const poolGeometry = new THREE.PlaneGeometry(15, 15); poolGeometry.rotateX(-Math.PI / 2);
    eachInCave(LAMP_EVERY, (t, n) => {
      const side = n % 2 ? 1 : -1, lateral = side * LAMP_SIDE, [x, z] = beside(t, lateral);
      lamps.push(place(x, t.y + roofAt(lateral) - 0.05, z));
      const [poolX, poolZ] = beside(t, side * 2.2);
      pools.push(place(poolX, t.y + 0.07, poolZ, { yaw: Math.atan2(-t.tx, -t.tz), pitch: Math.atan(t.grade) }));
    });
    instance([
      { geometry: cord, material: solid(0x2a2420) }, { geometry: cap, material: solid(0x1e1a18) },
      { geometry: cage, material: solid(0x3a3630) }, { geometry: cageLow, material: solid(0x3a3630) },
      { geometry: bulb, material: solid(AMBER, { fog: false }) }, { geometry: halo, material: glow },
    ], lamps);
    instance([{ geometry: poolGeometry, material: pool }], pools);
    // A chama das lâmpadas tremula um pouco.
    ctx.onUpdate(time => {
      const flicker = 0.82 + 0.1 * Math.sin(time * 9.1) + 0.05 * Math.sin(time * 23.7 + 1);
      glow.opacity = flicker;
      pool.opacity = flicker * 0.9;
    });

    // Detalhes colados às paredes, entre o limite do carro e a rocha: carvão amontoado, caixotes e barris.
    const WALL_AT = 9.5;
    const heap = new THREE.IcosahedronGeometry(1, 0), heaps = [], heapColors = [];
    eachInCave(8, t => {
      const side = ctx.random() < 0.5 ? -1 : 1, [x, z] = beside(t, side * (WALL_AT + ctx.random() * 0.4));
      heaps.push(place(x, t.y, z, { yaw: ctx.random() * 6, scale: [0.9 + ctx.random() * 1.1, 0.5 + ctx.random() * 0.8, 0.8 + ctx.random() * 0.9] }));
      heapColors.push([0x141416, 0x1e1e22, 0x2a2a30][Math.floor(ctx.random() * 3)]);
    }, 2);
    instance([{ geometry: heap, material: solid(0xffffff), tinted: true }], heaps, heapColors);

    const crate = new THREE.BoxGeometry(1, 1, 1); crate.translate(0, 0.5, 0);
    const barrel = new THREE.CylinderGeometry(0.42, 0.42, 0.95, 8); barrel.translate(0, 0.48, 0);
    const crates = [], crateColors = [], barrels = [];
    eachInCave(34, (t, n) => {
      const side = ctx.random() < 0.5 ? -1 : 1, lateral = side * (WALL_AT + 0.1);
      const [x, z] = beside(t, lateral), yaw = Math.atan2(-t.tx, -t.tz) + (ctx.random() - 0.5) * 0.4;
      if (n % 3 === 2) {                                                       // barris de óleo
        for (let k = 0; k < 2; k++) { const [bx, bz] = beside(t, lateral); barrels.push(place(bx - t.tx * k * 0.9, t.y, bz - t.tz * k * 0.9)); }
      } else {                                                                 // caixotes empilhados; de vez em quando, de explosivo
        const size = 0.85 + ctx.random() * 0.25, color = n % 3 === 1 ? 0xa02818 : [0x7a5a30, 0x6a4a28][n % 2];
        crates.push(place(x, t.y, z, { yaw, scale: [size, size, size] })); crateColors.push(color);
        if (ctx.random() < 0.5) { crates.push(place(x, t.y + size, z, { yaw: yaw + 0.3, scale: [size * 0.8, size * 0.8, size * 0.8] })); crateColors.push(0x8a6a3a); }
      }
    }, 6);
    instance([{ geometry: crate, material: solid(0xffffff), tinted: true }], crates, crateColors);
    instance([{ geometry: barrel, material: solid(0x5a3a1c) }], barrels);
  },
};

// Textura de brilho redondo (do centro, opaco, até a borda, transparente) na cor `rgb`.
function radialGlow(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${rgb},1)`);
  gradient.addColorStop(0.35, `rgba(${rgb},0.38)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// Dois planos verticais cruzados (visíveis de qualquer lado), de `size` m, com a base a `bottom` m da origem.
function crossedQuads(size, bottom) {
  const half = size / 2, pos = [], uv = [], index = [];
  [[half, 0], [0, half]].forEach(([dx, dz], plane) => {
    pos.push(-dx, bottom, -dz, dx, bottom, dz, dx, bottom + size, dz, -dx, bottom + size, -dz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    const v = plane * 4;
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}
