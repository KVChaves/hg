import * as THREE from 'three';
import { addFlora } from './flora.js';
import { paintGradient } from '../atmosphere.js';
import { paintBlocks, speckle } from './wallPaint.js';
import { EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { pineTree, shadedPart } from './plants.js';
import { useImage } from '../textures.js';
import { wallTexture } from '../tunnels.js';
import { nearestIndex, track, trackAt, turnAt, wrapDistance } from '../track.js';
import { TUNNEL_HALF_WIDTH, TUNNEL_HEIGHT } from '../../game/mapLayout.js';
import { sceneryQuality } from '../../game/quality.js';

// Alpes, nos picos: a estrada corre pelas cristas, bem acima de um mar de nuvens, com o terreno despencando dos dois
// lados e picos nevados enormes saindo das nuvens em volta. A volta tem uma subida longa até o cume, onde fica o salto
// sobre o precipício entre duas montanhas, e logo depois a serpentina: curvas de 180° uma atrás da outra descendo a
// encosta (traçado em trackShapes.js, perfil da montanha em track.js). Túneis atravessam picos por dentro, e nos
// trechos de desfiladeiro há paredão de um lado e abismo do outro. Pedras rolam das encostas (na serpentina, do lado de
// cima) e bodes descem a montanha e cruzam a estrada. Chão de pedra, cascalho e neve: nada de prado nem vila.

const ROCK = { wall: '#6e6c6a', speckle: ['#8a8784', '#54524f', '#9c9a94', '#4a4846'], rib: 0x4a4846, portal: 0x8a8680 };
const CLOUD_BELOW = 38;                               // o mar de nuvens fica tantos metros abaixo do ponto mais baixo da estrada

export const ALPS = {
  id: 'alps', name: 'ALPES', music: 'winterMountain',
  challenge: ['SERPENTINA: CURVAS FECHADAS DESCENDO O PICO. FREIE ANTES DE CADA UMA', 'NO CUME, SALTO ENTRE DOIS PICOS: CHEGUE EMBALADO OU CAI NAS NUVENS'],
  sky: 0xc4dcf2, fog: [90, 540], cabinTint: 0xf0f4fa,
  // `banks` negativo: a estrada vai pela crista e o chão despenca dos dois lados (de 12 a 85 m do centro, 95 m abaixo).
  // `serpentine` põe o zigue-zague e a montanha que ele desce.
  shape: { wiggle: 0.2, targetLength: 2500, relief: 30, hillScale: 190, banks: -95, bankRange: [12, 85], sharpCurves: 2, serpentine: {} },
  surface: { grip: 0.9, side: 0.82, accel: 0.94, offroad: 1.5 },   // terra e cascalho: segura um pouco menos que asfalto
  layout: {
    keepOut: ['serpentine'],                         // na serpentina só vão as pedras dela
    jump: { zone: 'summit', gap: 34, below: 48, boost: true, fallLabel: 'CAIU NO PRECIPICIO' },
    ledges: { count: 2, length: [150, 200], depth: 110, fallLabel: 'CAIU DO DESFILADEIRO' },
    tunnels: { count: 3, length: [100, 150] },
    hazards: [{ kind: 'slopeRockfall', count: 3 }, { kind: 'rockfall', count: 3, onLedges: true }, { kind: 'goatCrossing', count: 3 }],
  },
  ground: {
    // Encosta de alta montanha: cascalho cinza, placas de neve e um ou outro tufo de grama rala.
    base: [126, 122, 116], variation: 14, image: useImage('assets/tex/dirt-fine.png'), recolor: true, size: 128, keepPaint: true,
    paint(ctx) {
      ctx.fillStyle = 'rgba(240,244,250,.85)';
      for (let i = 0; i < 9; i++) { const x = Math.random() * 64, y = Math.random() * 64, w = 4 + Math.random() * 10; ctx.fillRect(x, y, w, 2 + Math.random() * 3); ctx.fillRect(x + 2, y - 1, w - 4, 1); }
      ctx.fillStyle = 'rgba(70,66,62,.6)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1);
      ctx.fillStyle = 'rgba(176,172,164,.7)'; for (let i = 0; i < 20; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
      ctx.fillStyle = 'rgba(110,128,80,.55)'; for (let i = 0; i < 8; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 2);
    },
  },
  // Chão natural: terra batida com cascalho, sem faixa pintada. Só as marcas que os pneus deixam.
  road: {
    base: [150, 128, 98], variation: 16, image: useImage('assets/tex/dirt.png'), shade: 1.5, tint: '#d8d2c8', edge: null, center: null,
    overlay(ctx) {
      ctx.fillStyle = 'rgba(96,84,70,.26)'; ctx.fillRect(12, 0, 5, 64); ctx.fillRect(47, 0, 5, 64);   // sulcos de roda
      ctx.fillStyle = 'rgba(200,196,188,.8)'; for (let i = 0; i < 38; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1);   // cascalho
      ctx.fillStyle = 'rgba(70,62,54,.55)'; for (let i = 0; i < 16; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
      ctx.fillStyle = 'rgba(240,244,250,.8)'; for (let i = 0; i < 8; i++) { const x = Math.random() < 0.5 ? Math.random() * 5 : 59 + Math.random() * 5; ctx.fillRect(x, Math.random() * 64, 2, 1); }   // neve na beira
    },
  },
  // Beira de pedras soltas com neve acumulada, no lugar da zebra.
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#8a8680'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#6e6a64'; for (let i = 0; i < 10; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 2, 1);
      ctx.fillStyle = '#eef2f8'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 3 + Math.random() * 4, 2);
      ctx.fillStyle = '#a8a49a'; ctx.fillRect(3, 5, 3, 2); ctx.fillRect(10, 11, 2, 2);
      ctx.fillStyle = '#5a5650'; ctx.fillRect(3, 7, 3, 1); ctx.fillRect(10, 13, 2, 1);
    },
  },
  gantry: alpsGate,
  tunnel: { ...ROCK, lines: [{ angle: Math.PI / 2, width: 0.035, color: 0xffd480 }] },
  // Mureta de pedra seca, baixa, com neve por cima: do outro lado dela é o abismo.
  wall: {
    height: 1.5, tile: 8,
    paint(ctx, w, h) {
      paintBlocks(w, h, 14, 7, (x, y, bw, bh) => {
        ctx.fillStyle = ['#8a8680', '#9c9890', '#76726c', '#a8a49a'][Math.floor(Math.random() * 4)];
        ctx.fillRect(x, y, bw - 1, bh - 1);
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.fillRect(x + 1, y + 1, bw - 4, 1);
      });
      speckle(ctx, w, h, ['#5a5852', '#c8ccd2'], 70);
      ctx.fillStyle = '#f0f4fa';
      for (let x = 0; x < w; x++) ctx.fillRect(x, 0, 1, 2 + Math.round(Math.abs(Math.sin(x * 0.4)) * 2));
    },
  },
  epic: {
    ramp: { stone: [0x6e6c6a, 0x8a8784, 0x7a7874, 0x5e5c5a], mortar: 0x3a3836, moss: [0xe8eef4, 0xd4dce6, 0xc8ccd0] },
    abyss: 0x5aa8c8, glow: false, edge: '#e8e4d8',
    tube: { ...ROCK, lines: [] },
  },
  // Flocos de neve soprados pelo vento do alto.
  weather: { count: 170, size: 1, fall: 1.4, sway: 2.6, swaySpeed: 1.2, colors: [0xffffff, 0xe8f0fa] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#10306e'], [0.5, '#4c86cc'], [1, '#c4dcf2']]);   // céu de altitude: azul bem fundo no alto
    // Cordilheira: picos saindo do mar de nuvens; a fileira de trás mais clara (ar no meio).
    paintRange(ctx, w, h, { rock: '#9ab2cc', snow: '#f0f6fc', base: 0.5, height: 0.22, peaks: 12 });
    paintRange(ctx, w, h, { rock: '#6a809c', snow: '#fafcfe', base: 0.5, height: 0.15, peaks: 8 });
    // Mar de nuvens: cobre o pé das montanhas e tudo abaixo do horizonte.
    const top = h / 2 - 10;
    for (let x = 0; x < w; x++) {
      const bump = Math.abs(Math.sin(x * 0.05)) * 5 + Math.abs(Math.sin(x * 0.013 + 1)) * 6;
      ctx.fillStyle = '#f4f8fc'; ctx.fillRect(x, Math.round(top - bump), 1, h);
      ctx.fillStyle = '#d4e0ec'; ctx.fillRect(x, Math.round(top - bump * 0.4 + 6), 1, 2);
    }
  },

  addProps(ctx) {
    const quality = sceneryQuality().props;
    const cloudLevel = Math.min(...track.py) - CLOUD_BELOW;
    // Picos gigantes saindo do fundo dos vales, bem acima da estrada, com o terço de cima nevado.
    const peak = shadedPart([
      { geometry: jaggedCone(62, 190, 7, 3), color: 0x6e6c6a },
      { geometry: jaggedCone(27, 84, 7, 5).translate(0, 106.5, 0), color: 0xf4f6f8 },
    ]);
    scatter(ctx, { count: 60, clearance: 130, sizeOf: random => [0.8 + random() * 0.7, 0.8 + random() * 0.9, 0.8 + random() * 0.7], parts: [peak] });
    // Agulhas de pedra mais perto da estrada: sobem lá de baixo e passam da altura dela.
    const needle = shadedPart([
      { geometry: jaggedCone(15, 130, 6, 11), color: 0x5e5c5a },
      { geometry: jaggedCone(5, 34, 6, 13).translate(0, 96, 0), color: 0xf0f4f8 },
    ]);
    scatter(ctx, { count: 34, clearance: 60, sizeOf: random => [0.8 + random() * 0.6, 0.8 + random() * 0.6, 0.8 + random() * 0.6], parts: [needle] });

    // Pinheiros só lá embaixo, nos vales (somem nas nuvens); na crista, tufos ralos de grama.
    const pine = pineTree({ height: 13, width: 3.6, colors: [0x1e4630, 0x24503a, 0x2c5a3e] });
    scatter(ctx, { count: 260, clearance: 70, sizeOf: random => 0.7 + random() * 0.7, parts: pine });
    addFlora(ctx, { kind: 'snowGrass', count: 160, from: EDGE - 1, to: EDGE + 6, height: 0.6 });

    // Pedras e neve na beira: pedregulhos, montes de neve e marcos de pedra empilhada (os totens dos montanhistas).
    const boulder = new THREE.DodecahedronGeometry(2, 0);
    const rockColor = pickFrom([0x7a7874, 0x8a8784, 0x6a6864, 0x9a968e]);
    scatter(ctx, { count: 220, clearance: 16, sizeOf: random => [0.8 + random() * 2, 0.6 + random() * 1.4, 0.8 + random() * 2], parts: [{ geometry: boulder, material: solid(0xffffff), colorOf: rockColor }] });
    nearRoad(ctx, { count: 140, from: EDGE + 1, to: EDGE + 10, sizeOf: random => [0.4 + random() * 0.8, 0.3 + random() * 0.6, 0.4 + random() * 0.8], parts: [{ geometry: boulder, material: solid(0xffffff), colorOf: rockColor }] });
    const drift = new THREE.IcosahedronGeometry(2.6, 0).scale(1.6, 0.5, 1.2);
    nearRoad(ctx, { count: 220, from: EDGE - 1.5, to: EDGE + 7, sizeOf: random => 0.5 + random() * 0.9, parts: [{ geometry: drift, material: solid(0xffffff), colorOf: pickFrom([0xf4f8fc, 0xe4ecf4, 0xd4e0ec]) }] });
    addCairns(ctx);

    const rock = rockMaterial();
    addTunnelMountains(ctx, rock);
    addGorgeWalls(ctx, rock);
    addJumpPeaks(ctx);
    addCloudSea(ctx, cloudLevel);
    if (quality > 0) addGoats(ctx, Math.round(44 * quality));
  },
};

// Marcos de pedra empilhada na beira da crista.
function addCairns(ctx) {
  const stone = (r, y) => new THREE.DodecahedronGeometry(r, 0).scale(1, 0.6, 1).translate(0, y, 0);
  nearRoad(ctx, {
    count: 46, from: EDGE + 1.5, to: EDGE + 5, sizeOf: random => 0.8 + random() * 0.5,
    parts: [{ geometry: stone(0.8, 0.4), material: solid(0x7a7874) }, { geometry: stone(0.6, 1.1), material: solid(0x8a8784) }, { geometry: stone(0.42, 1.65), material: solid(0x6a6864) }, { geometry: stone(0.26, 2.05), material: solid(0x9a968e) }],
  });
}

// Mar de nuvens: um tapete branco bem abaixo da estrada, cobrindo os vales, com rolos de nuvem em volta das
// montanhas. Corre devagar com o vento.
const CLOUD_MARGIN = 1600;
function addCloudSea(ctx, level) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  g.fillStyle = '#eef3f9'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 64, y = Math.random() * 64, w = 6 + Math.random() * 16;
    g.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#d8e2ee';
    g.fillRect(x, y, w, 2 + Math.random() * 3);
    g.fillRect(x - 64, y, w, 3); g.fillRect(x, y - 64, w, 3);   // emenda nas bordas
  }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const { minX, maxX, minZ, maxZ } = ctx.bounds, width = maxX - minX + CLOUD_MARGIN * 2, depth = maxZ - minZ + CLOUD_MARGIN * 2;
  map.repeat.set(width / 60, depth / 60);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map }));
  sea.position.set((minX + maxX) / 2, level, (minZ + maxZ) / 2);
  ctx.group.add(sea);
  ctx.onUpdate(time => { map.offset.set(time * 0.004, time * 0.0015); });
  // Rolos de nuvem por cima do tapete, longe da estrada.
  const puff = new THREE.IcosahedronGeometry(1, 0).scale(1, 0.32, 0.8);
  const spots = [];
  for (let tries = 0; tries < 600 && spots.length < 90; tries++) {
    const x = minX - 300 + ctx.random() * (maxX - minX + 600), z = minZ - 300 + ctx.random() * (maxZ - minZ + 600);
    if (!ctx.spotIsClear(x, z, 70)) continue;
    spots.push({ x, z, size: 14 + ctx.random() * 30, yaw: ctx.random() * Math.PI * 2 });
  }
  const mesh = new THREE.InstancedMesh(puff, solid(0xffffff), spots.length), matrix = new THREE.Matrix4(), color = new THREE.Color();
  spots.forEach(({ x, z, size, yaw }, i) => {
    mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, level + size * 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(size, size, size)));
    mesh.setColorAt(i, color.setHex(ctx.random() < 0.5 ? 0xffffff : 0xe4ecf4));
  });
  ctx.group.add(mesh);
}

// Fileira de picos no céu pintado: triângulos com a ponta branca.
function paintRange(ctx, w, h, { rock, snow, base, height, peaks }) {
  const horizon = h * base;
  for (let n = 0; n < peaks; n++) {
    const x = (n + Math.random() * 0.6) / peaks * w, top = horizon - h * height * (0.55 + Math.random() * 0.45), half = 26 + Math.random() * 30;
    const line = y => (y - top) / (horizon - top) * half;
    for (let y = Math.floor(top); y < horizon; y++) {
      const spread = line(y);
      ctx.fillStyle = y - top < (horizon - top) * 0.28 ? snow : rock;
      ctx.fillRect(Math.round(x - spread), y, Math.round(spread * 2), 1);
    }
    ctx.fillStyle = 'rgba(0,0,0,.12)';                  // lado na sombra
    for (let y = Math.floor(top); y < horizon; y++) ctx.fillRect(Math.round(x), y, Math.round(line(y)), 1);
  }
}

// Cone com os vértices mexidos de leve, para virar pico de pedra e não sorvete.
function jaggedCone(radius, height, sides, seed) {
  const geometry = new THREE.ConeGeometry(radius, height, sides, 3);
  geometry.translate(0, height / 2, 0);
  const pos = geometry.attributes.position, moved = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(2)},${pos.getY(i).toFixed(2)},${pos.getZ(i).toFixed(2)}`;
    if (!moved.has(key)) {
      const k = moved.size + seed * 31, wobble = Math.sin(k * 12.9898) * 0.5 + 0.5;
      moved.set(key, pos.getY(i) > height * 0.98 || pos.getY(i) < 0.01 ? 1 : 0.82 + wobble * 0.32);
    }
    const f = moved.get(key);
    pos.setX(i, pos.getX(i) * f);
    pos.setZ(i, pos.getZ(i) * f);
  }
  return geometry;
}

// Textura clara de pedra: a cor de cada vértice decide se ali é grama, rocha ou neve (ver SLOPE_COLORS).
function rockMaterial() {
  const map = wallTexture({ wall: '#e4e2de', speckle: ['#ffffff', '#c4c2be', '#d4d2ce', '#a8a6a2'] });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
}

const SLOPE_COLORS = { grass: [0.44, 0.6, 0.3], rock: [0.52, 0.51, 0.49], snow: [0.98, 0.99, 1] };
// Cor do vértice pela altura relativa na encosta (0 no pé, 1 no cume), com um pouco de sorteio na divisa.
function slopeColor(random, rel, light, snowy = true, grassy = true) {
  const jitter = (random() - 0.5) * 0.12, level = rel + jitter;
  const [r, g, b] = SLOPE_COLORS[snowy && level > 0.62 ? 'snow' : level > 0.32 || !grassy ? 'rock' : 'grass'];
  return [r * light, g * light, b * light];
}

// Ponto ao lado da pista: `lateral` positivo é à direita de quem corre.
const beside = (t, lateral) => ({ x: t.x - t.tz * lateral, z: t.z + t.tx * lateral });

// Montanha por cima de cada túnel fechado: a encosta sobe do chão dos lados até um cume acima do teto, com neve no
// alto, e nas duas bocas uma face de pedra com o buraco do túnel. Não avança sobre outro braço da pista.
const MOUNT_RINGS = 4, MOUNT_COLUMNS = 16, MOUNT_REACH = 66, MOUNT_ROOF = TUNNEL_HEIGHT + 3.5, FACE_SKIRT = 6, PORTAL_ROOM = 1.3;
function addTunnelMountains(ctx, material) {
  const tunnels = (ctx.layout?.tunnels ?? []).filter(tunnel => !tunnel.open && !tunnel.dark);
  for (const { start, length } of tunnels) {
    const top = 46 + ctx.random() * 30, rings = Math.max(2, Math.round(length / MOUNT_RINGS));
    const pos = [], color = [], uv = [], index = [], columns = MOUNT_COLUMNS * 2 + 1;
    const profiles = [];
    for (let r = 0; r <= rings; r++) {
      const along = r / rings, d = start + length * along, t = trackAt(d), turn = turnAt(d), inner = Math.sign(turn);
      const ridge = top * Math.sin(Math.PI * along) ** 0.7;   // mais alta no meio; nas bocas, só o que cobre o túnel
      const profile = [];
      for (let c = 0; c < columns; c++) {
        const u = (c - MOUNT_COLUMNS) / MOUNT_COLUMNS, side = Math.sign(u) || 1;
        // Do lado de dentro de uma curva (o lado para onde ela vira) o leque das seções se fecharia: ali a montanha vai menos longe.
        const reach = side === inner ? Math.min(MOUNT_REACH, 0.8 / Math.abs(turn)) : MOUNT_REACH;
        const lateral = u * reach, p = beside(t, lateral), ground = ctx.heightAt(p.x, p.z);
        const k = nearestIndex(p.x, p.z, -1), ownArm = Math.abs(wrapDistance(k * track.step - d)) < Math.abs(lateral) + 40;
        const fall = 1 - smooth((Math.abs(lateral) - TUNNEL_HALF_WIDTH - 2) / (reach - TUNNEL_HALF_WIDTH - 2));
        const crest = t.y + MOUNT_ROOF + ridge * Math.cos(u * Math.PI / 2) ** 1.4;
        const y = ownArm ? Math.max(ground + 0.3, ground + (crest - ground) * fall) : ground - 2;
        profile.push([lateral, y - t.y, ground - t.y]);
        pos.push(p.x, y, p.z);
        uv.push(lateral / 10, d / 10);
        const light = 0.86 + 0.14 * Math.sign(u) * Math.min(1, Math.abs(u) * 3) + ctx.random() * 0.06;   // um lado ao sol, o outro na sombra
        color.push(...slopeColor(ctx.random, (y - t.y) / (MOUNT_ROOF + top), light, ridge > 10, false));   // acima da estrada: pedra e neve
        if (r < rings && c < columns - 1) {
          const v = r * columns + c;
          index.push(v, v + columns, v + 1, v + 1, v + columns, v + columns + 1);
        }
      }
      profiles.push({ d, profile });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    ctx.group.add(new THREE.Mesh(geometry, material));
    for (const { d, profile } of [profiles[0], profiles[profiles.length - 1]]) addPortalFace(ctx, d, profile, material);
  }
}

// Face da montanha na boca do túnel: do contorno da montanha até um pouco abaixo do chão, com o buraco do arco. A base
// acompanha o chão coluna por coluna (na crista ele despenca dos lados): com base reta o contorno se cruzaria e a face
// sairia cheia de buracos, ou sobraria uma placa lisa acima do chão.
function addPortalFace(ctx, d, profile, material) {
  const outline = profile.map(([lateral, up]) => new THREE.Vector2(lateral, up));
  const base = profile.map(([lateral, up, ground]) => new THREE.Vector2(lateral, Math.min(ground, up, 0) - FACE_SKIRT)).reverse();
  const shape = new THREE.Shape([...outline, ...base]);
  const hole = [], w = TUNNEL_HALF_WIDTH + PORTAL_ROOM, h = TUNNEL_HEIGHT + PORTAL_ROOM;
  for (let a = 0; a <= 20; a++) { const theta = Math.PI * a / 20; hole.push(new THREE.Vector2(Math.cos(theta) * w, Math.sin(theta) * h)); }
  hole.push(new THREE.Vector2(-w, -0.5), new THREE.Vector2(w, -0.5));
  shape.holes.push(new THREE.Path(hole.reverse()));
  const geometry = new THREE.ShapeGeometry(shape), pos = geometry.attributes.position, t = trackAt(d), colors = [];
  for (let i = 0; i < pos.count; i++) {
    const lateral = pos.getX(i), up = pos.getY(i), p = beside(t, lateral);
    pos.setXYZ(i, p.x, t.y + up, p.z);
    colors.push(...slopeColor(ctx.random, 0.5, 0.82 + ctx.random() * 0.06, false));
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 10, uv.getY(i) / 10);
  ctx.group.add(new THREE.Mesh(geometry, material));
}

const smooth = u => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };

// Desfiladeiro: do lado fechado da beira do penhasco um paredão de pedra sobe logo atrás da mureta, inclinado para
// trás, com saliências; do outro lado é o abismo (epicVisuals.buildLedges).
const GORGE_WALL_FROM = 13.6, GORGE_TAPER = 30, GORGE_STEP = 3;
function addGorgeWalls(ctx, material) {
  const levels = [[0, -1.5], [1.2, 12], [3.4, 26], [6.2, 40], [9.5, 52], [14, 58]];   // [metros para fora, altura] do pé ao topo
  for (const { start, length, side } of track.ledges) {
    const wallSide = -side, from = start - GORGE_TAPER, to = start + length + GORGE_TAPER, rings = Math.round((to - from) / GORGE_STEP);
    const pos = [], color = [], uv = [], index = [];
    for (let r = 0; r <= rings; r++) {
      const d = from + (to - from) * r / rings, t = trackAt(d);
      const rise = smooth(Math.min(d - from, to - d) / GORGE_TAPER), bulge = Math.sin(d * 0.09) * 1.2 + Math.sin(d * 0.23) * 0.6;
      levels.forEach(([out, up], c) => {
        const p = beside(t, wallSide * (GORGE_WALL_FROM + out + (c > 0 ? bulge : 0))), ground = ctx.heightAt(p.x, p.z);
        const y = Math.max(ground - 1.5, t.y + up * rise + (c > 0 ? ctx.random() * 1.6 : 0));
        pos.push(p.x, y, p.z);
        uv.push(d / 9, up / 9);
        const light = (c === levels.length - 1 ? 1.05 : 0.82 + c * 0.05) + ctx.random() * 0.06;
        color.push(...slopeColor(ctx.random, c >= levels.length - 2 ? 0.9 : 0.5, light, true, false));   // paredão de pedra, neve em cima
        if (r < rings && c < levels.length - 1) {
          const v = r * levels.length + c;
          index.push(v, v + levels.length, v + 1, v + 1, v + levels.length, v + levels.length + 1);
        }
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    ctx.group.add(new THREE.Mesh(geometry, material));
  }
}

// Salto do cume: dois picos de cada lado do precipício, na decolagem e no pouso, para o pulo ser de uma montanha à outra.
function addJumpPeaks(ctx) {
  const crag = shadedPart([
    { geometry: jaggedCone(24, 150, 6, 7), color: 0x6e6c6a },
    { geometry: jaggedCone(8.5, 52, 6, 9).translate(0, 98, 0), color: 0xf4f6f8 },
  ]);
  const spots = [];
  for (const jump of ctx.layout?.epics ?? []) {
    if (jump.type !== 'jump') continue;
    const [gapFrom, gapTo] = jump.gaps[0];
    for (const [d, sizeBase] of [[gapFrom - 14, 1], [gapTo + 16, 1.15]]) {
      const t = trackAt(d);
      for (const side of [-1, 1]) {
        const p = beside(t, side * (TUNNEL_HALF_WIDTH + 26 + ctx.random() * 6));
        spots.push({ ...p, y: Math.min(t.y - 4, ctx.heightAt(p.x, p.z)), size: sizeBase * (0.85 + ctx.random() * 0.4), yaw: ctx.random() * Math.PI * 2 });
      }
    }
  }
  if (!spots.length) return;
  const mesh = new THREE.InstancedMesh(crag.geometry, crag.material, spots.length), matrix = new THREE.Matrix4();
  spots.forEach(({ x, y, z, size, yaw }, i) => mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(size, size, size))));
  ctx.group.add(mesh);
}

// Bodes pastando e andando pelas encostas: cada um vai e volta devagar num trecho curto de morro, parando de vez em
// quando, em grupinhos. Todos numa malha instanciada só, que se move toda a cada quadro (só cenário: não bate).
const GOAT_PATH_POINTS = 8;
function addGoats(ctx, wanted) {
  const fur = 0xe8e0cc, shade = 0xc8bca4, horn = 0x6a5a48, dark = 0x2a2420;
  const goat = shadedPart([
    { geometry: new THREE.BoxGeometry(1.2, 0.58, 0.56).translate(0, 0.98, 0), color: fur },
    { geometry: new THREE.BoxGeometry(0.28, 0.5, 0.28).rotateZ(-0.35).translate(0.66, 1.34, 0), color: fur },
    { geometry: new THREE.BoxGeometry(0.46, 0.28, 0.28).translate(0.92, 1.62, 0), color: fur },
    { geometry: new THREE.BoxGeometry(0.15, 0.11, 0.18).translate(1.16, 1.58, 0), color: dark },
    { geometry: new THREE.BoxGeometry(0.09, 0.26, 0.09).translate(1.05, 1.38, 0), color: shade },
    ...[0.09, -0.09].map(z => ({ geometry: new THREE.BoxGeometry(0.09, 0.42, 0.08).rotateZ(0.75).translate(0.74, 1.9, z), color: horn })),
    ...[[0.45, 0.17], [0.45, -0.17], [-0.45, 0.17], [-0.45, -0.17]].map(([x, z]) => ({ geometry: new THREE.BoxGeometry(0.12, 0.7, 0.12).translate(x, 0.35, z), color: shade })),
    { geometry: new THREE.BoxGeometry(0.12, 0.2, 0.1).rotateZ(0.5).translate(-0.66, 1.24, 0), color: shade },
  ]);
  const goats = [];
  for (let tries = 0; tries < wanted * 6 && goats.length < wanted; tries++) {
    const d = ctx.random() * track.length, t = trackAt(d), side = ctx.random() < 0.5 ? -1 : 1;
    const center = beside(t, side * (EDGE + 6 + ctx.random() * 22));
    const herd = 1 + Math.floor(ctx.random() * 4);
    for (let n = 0; n < herd && goats.length < wanted; n++) {
      const x0 = center.x + (ctx.random() - 0.5) * 10, z0 = center.z + (ctx.random() - 0.5) * 10, heading = ctx.random() * Math.PI * 2, span = 5 + ctx.random() * 10;
      const x1 = x0 + Math.cos(heading) * span, z1 = z0 + Math.sin(heading) * span;
      if (!ctx.spotIsClear(x0, z0, EDGE + 4) || !ctx.spotIsClear(x1, z1, EDGE + 4)) continue;
      const heights = Array.from({ length: GOAT_PATH_POINTS + 1 }, (_, k) => ctx.heightAt(x0 + (x1 - x0) * k / GOAT_PATH_POINTS, z0 + (z1 - z0) * k / GOAT_PATH_POINTS));
      const speed = 0.5 + ctx.random() * 0.5, pause = 1.5 + ctx.random() * 4;
      goats.push({ x0, z0, x1, z1, heights, span, speed, pause, phase: ctx.random() * 40, size: 0.85 + ctx.random() * 0.3, yaw: heading });
    }
  }
  if (!goats.length) return;
  const mesh = new THREE.InstancedMesh(goat.geometry, goat.material, goats.length);
  mesh.frustumCulled = false;                        // as posições mudam a cada quadro: a esfera de recorte ficaria velha
  ctx.group.add(mesh);
  const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), euler = new THREE.Euler(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const place = time => {
    goats.forEach((g, i) => {
      // Vai, para, volta, para: `u` de 0 a 1 ao longo do caminho.
      const walk = g.span / g.speed, cycle = (walk + g.pause) * 2, c = ((time + g.phase) % cycle + cycle) % cycle;
      const out = c < walk + g.pause, u = out ? Math.min(1, c / walk) : 1 - Math.min(1, (c - walk - g.pause) / walk);
      const moving = out ? c < walk : c - walk - g.pause < walk;
      const f = u * GOAT_PATH_POINTS, k = Math.min(GOAT_PATH_POINTS - 1, Math.floor(f)), y = g.heights[k] + (g.heights[k + 1] - g.heights[k]) * (f - k);
      const hop = moving ? Math.abs(Math.sin(time * 7 + g.phase)) * 0.08 : 0;
      position.set(g.x0 + (g.x1 - g.x0) * u, y + hop, g.z0 + (g.z1 - g.z0) * u);
      euler.set(0, -g.yaw + (out ? 0 : Math.PI), 0);   // de frente para +x: vira para onde anda
      mesh.setMatrixAt(i, matrix.compose(position, quaternion.setFromEuler(euler), scale.setScalar(g.size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  ctx.onUpdate(place);
}

// Arco de chegada: dois troncos, uma tábua com telhadinho de chalé e sinos de vaca pendurados.
function alpsGate(g, { postX, span }) {
  const add = (geometry, color, x, y, z = 0) => {
    const mesh = new THREE.Mesh(geometry, solid(color));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.7, 0.85, 9.6, 7), 0x6a4426, s * postX, 4.8);
    add(new THREE.DodecahedronGeometry(1.4, 0), 0x8a8784, s * postX, 0.6);
  }
  add(new THREE.BoxGeometry(span + 1.6, 1.6, 0.5), 0x8a5a30, 0, 8.4);
  add(new THREE.BoxGeometry(span * 0.62, 0.9, 0.55), 0xc8302a, 0, 8.4);
  add(new THREE.BoxGeometry(span * 0.1, 0.5, 0.6), 0xf4f4f4, 0, 8.4);
  const roof = add(new THREE.CylinderGeometry(0.01, 2.4, 1.6, 4, 1), 0x4a3a30, 0, 10.0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set((span + 3) / 3.4, 1, 0.5);
  for (let x = -span / 2 + 1.5; x < span / 2 - 1; x += 3) {
    add(new THREE.BoxGeometry(0.06, 0.8, 0.06), 0x3a3a3a, x, 7.2);
    add(new THREE.CylinderGeometry(0.22, 0.38, 0.6, 6), 0xd8b040, x, 6.6);
  }
}
