import * as THREE from 'three';
import { TRACK_WIDTH } from '../config.js';
import { createMapLayout } from '../game/mapLayout.js';
import { createAtmosphere } from './atmosphere.js';
import { buildTunnels } from './tunnels.js';
import { buildWalls } from './walls.js';
import { buildEpicSections, buildLedges } from './epicVisuals.js';
import { buildFerrisWheels } from './ferrisWheelVisual.js';
import { buildCastle, castleFootprint } from './castle.js';
import { buildBeltSites, buildBoostSites, buildGustSites, buildHazardSites, buildStormSites } from './hazardSites.js';
import { buildColosseum } from './colosseum.js';
import { createRandom, generateArena, generateTrack, isOverChasm, surfaceAt, track, trackAt, valleyReach } from './track.js';
import { pixelTexture, surfaceTexture } from './textures.js';
import { enableCulling } from './instancing.js';
import { collectSolids, createShotBlock } from './shotBlock.js';
import { flushProps } from './biomes/propKit.js';
import { pngNow } from '../cabin/pngPixels.js';
import { buildRoadside } from './roadside.js';
import { useImage } from './textures.js';
import { CHRISTMAS } from '../game/holidays.js';
import { buildChristmas, createHolidaySnow } from './christmas.js';

const pngReady = path => Boolean(pngNow(path));

// Cenário de cada corrida: terreno, estrada, largada e objetos do bioma, refeitos a cada mapa novo.

const OPEN_MARGIN = 12;
const KERB_WIDTH = 1.4, SHOULDER_WIDTH = 6, GROUND_MARGIN = 340, GROUND_CELL = 12, GROUND_TILE = 8;

// Faixa ao longo da pista. `skip(k)` deixa um trecho sem faixa (o vão dos saltos, por exemplo).
function stripGeometry(offsetA, offsetB, tileLength, heightA, heightB, skip = () => false) {
  const { count, step, px, pz, tx, tz } = track;
  const pos = new Float32Array((count + 1) * 6), uv = new Float32Array((count + 1) * 4), index = [];
  for (let i = 0; i <= count; i++) {
    const k = i % count, rx = -tz[k], rz = tx[k], a = i * 2, v = i * step / tileLength;
    const ax = px[k] + rx * offsetA, az = pz[k] + rz * offsetA, bx = px[k] + rx * offsetB, bz = pz[k] + rz * offsetB;
    pos.set([ax, heightA(k, ax, az), az, bx, heightB(k, bx, bz), bz], a * 3);
    if (track.roll[k] !== 0) {                       // no tubo a faixa acompanha a estrada girando
      const distance = k * step;
      for (const [offset, at] of [[offsetA, 0], [offsetB, 3]]) {
        const point = surfaceAt(distance, offset);
        pos.set([point.x, point.y, point.z], a * 3 + at);
      }
    }
    uv.set([0, v, 1, v], a * 2);
    if (i < count && !skip(k) && !skip((k + 1) % count)) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function trackBounds() {
  const { px, pz } = track;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  px.forEach((x, i) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]);
  });
  return { minX, maxX, minZ, maxZ };
}

function addGround(group, biome, bounds, groundMaterial) {
  const minX = bounds.minX - GROUND_MARGIN, minZ = bounds.minZ - GROUND_MARGIN;
  const width = bounds.maxX + GROUND_MARGIN - minX, depth = bounds.maxZ + GROUND_MARGIN - minZ;
  const nx = Math.ceil(width / GROUND_CELL), nz = Math.ceil(depth / GROUND_CELL);
  const tile = biome.ground.tile ?? GROUND_TILE;     // metros por repetição da textura do chão
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), index = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = minX + width * i / nx, z = minZ + depth * j / nz, v = j * (nx + 1) + i;
      pos.set([x, track.meshHeightAt(x, z), z], v * 3);
      uv.set([x / tile, z / tile], v * 2);
      if (i < nx && j < nz) index.push(v, v + nx + 1, v + 1, v + 1, v + nx + 1, v + nx + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  group.add(new THREE.Mesh(geometry, groundMaterial));
  const heights = new Float32Array((nx + 1) * (nz + 1));
  for (let v = 0; v < heights.length; v++) heights[v] = pos[v * 3 + 1];
  return { minX, minZ, cellX: width / nx, cellZ: depth / nz, nx, nz, heights };   // para o tiro bater no chão (shotBlock.js)
}

// `paint` só desenha quando não há imagem; `overlay` vai por cima de qualquer um dos dois (folhas, pedrinhas).
// `edge` e `center` são as faixas pintadas; em piso natural ficam de fora (null).
function roadTexture({ base, variation, edge, center, paint, overlay, image, shade, tint }) {
  const asphalt = surfaceTexture({ base, variation, image, shade, tint });
  const ctx = asphalt.image.getContext('2d');
  if (!image || !pngReady(image)) paint?.(ctx);
  overlay?.(ctx);
  if (edge) { ctx.fillStyle = edge; ctx.fillRect(2, 0, 2, 64); ctx.fillRect(60, 0, 2, 64); }
  if (center) { ctx.fillStyle = center; ctx.fillRect(31, 0, 2, 32); }
  asphalt.needsUpdate = true;
  return asphalt;
}

// Borda da pista: lista de duas cores (listras) ou `{ paint(ctx, size) }` para uma imagem própria do bioma.
// A imagem se repete a cada 4 m ao longo da pista.
function kerbTexture(kerb) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (Array.isArray(kerb)) {
    canvas.width = 2; canvas.height = 8;
    ctx.fillStyle = kerb[0]; ctx.fillRect(0, 0, 2, 4);
    ctx.fillStyle = kerb[1]; ctx.fillRect(0, 4, 2, 4);
  } else {
    canvas.width = canvas.height = 16;
    kerb.paint(ctx, 16);
  }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Encostas do vale, de cada lado da estrada até além da borda, numa malha fina que segue a curva do perfil.
// Sem acostamento: a primeira coluna começa colada na beira da estrada, na altura do chão dela.
const VALLEY_COLUMN = 2, VALLEY_OVERLAP = 12;
function valleyGeometry(side) {
  const { count, step, px, py, pz, tx, tz, lift, drop, bed } = track, floor = track.valley.floor;
  const columns = Math.ceil((valleyReach() + VALLEY_OVERLAP - floor) / VALLEY_COLUMN), rowSize = columns + 1;
  const pos = new Float32Array((count + 1) * rowSize * 3), uv = new Float32Array((count + 1) * rowSize * 2), index = [];
  for (let i = 0; i <= count; i++) {
    const k = i % count;
    for (let c = 0; c <= columns; c++) {
      const lateral = side * (floor + c * VALLEY_COLUMN), x = px[k] - tz[k] * lateral, z = pz[k] + tx[k] * lateral, v = i * rowSize + c;
      pos.set([x, c === 0 ? py[k] - lift[k] : track.heightAt(x, z), z], v * 3);
      uv.set([lateral / 8, i * step / 8], v * 2);
      const next = (k + 1) % count;
      if (i < count && c < columns && !drop[k] && !drop[next] && !bed[k] && !bed[next]) {
        if (side > 0) index.push(v, v + rowSize, v + 1, v + 1, v + rowSize, v + rowSize + 1);
        else index.push(v, v + 1, v + rowSize, v + 1, v + rowSize + 1, v + rowSize);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function addRoad(group, biome, groundMaterial) {
  const { py } = track, half = TRACK_WIDTH / 2, outer = half + KERB_WIDTH;
  const offset = n => ({ polygonOffset: true, polygonOffsetFactor: n, polygonOffsetUnits: n });
  const roadMaterial = new THREE.MeshBasicMaterial({ map: roadTexture(biome.road), side: THREE.DoubleSide, ...offset(-2) });
  const kerbMaterial = new THREE.MeshBasicMaterial({ map: kerbTexture(biome.kerb), side: THREE.DoubleSide, ...offset(-3) });

  const roadY = k => py[k], kerbY = k => py[k] + 0.005, groundY = (k, x, z) => track.heightAt(x, z);
  const isGap = k => track.gap[k] === 1 || track.bridge[k] > 0 || track.ownFloor[k] === 1, overChasm = k => track.drop[k] > 0 || track.bed[k] > 0 || track.lift[k] > 0;   // a rampa é de pedra e a ponte, de gelo (desenhadas em epicVisuals): sem estrada comum nem barranco
  group.add(new THREE.Mesh(stripGeometry(-half, half, 10, roadY, roadY, k => isGap(k) || track.split[k] > 0), roadMaterial));
  if (track.splits.length) addSplitLanes(group, roadMaterial, biome);
  if (track.valley) {                                // vale: sem zebra nem acostamento, a terra sobe direto da estrada
    // As encostas do vale são mais altas que a grade do chão perto da estrada: seguram bala como estrutura.
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(valleyGeometry(side), groundMaterial);
      slope.userData.stopsShots = true;
      group.add(slope);
    }
    return;
  }
  group.add(new THREE.Mesh(stripGeometry(-outer, -half, 4, kerbY, kerbY, isGap), kerbMaterial));
  group.add(new THREE.Mesh(stripGeometry(half, outer, 4, kerbY, kerbY, isGap), kerbMaterial));
  if (track.pier) { addPier(group, roadMaterial, outer, isGap); return; }
  // Faixa de terra que desce da beira da estrada até o terreno, para não sobrar degrau.
  // Acostamento largo (`track.shoulder`): faixa plana na altura da estrada antes da descida.
  const flat = track.shoulder, slopeFrom = outer + flat;
  if (flat > 0) {
    group.add(new THREE.Mesh(stripGeometry(-slopeFrom, -outer, 3, roadY, roadY, overChasm), groundMaterial));
    group.add(new THREE.Mesh(stripGeometry(outer, slopeFrom, 3, roadY, roadY, overChasm), groundMaterial));
  }
  // Do lado aberto do penhasco não há acostamento: a face de pedra (epicVisuals.buildLedges) desce da beira.
  const cliffOn = side => k => overChasm(k) || (track.cliff[k] > 0 && track.cliffSide[k] === side);
  group.add(new THREE.Mesh(stripGeometry(-slopeFrom - SHOULDER_WIDTH, -slopeFrom, 3, groundY, roadY, cliffOn(-1)), groundMaterial));
  group.add(new THREE.Mesh(stripGeometry(slopeFrom, slopeFrom + SHOULDER_WIDTH, 3, roadY, groundY, cliffOn(1)), groundMaterial));
}

// Pista dividida (track.split): as duas faixas de cada lado do buraco, com a borda de dentro acompanhando a
// abertura dele, faixa clara na quina e uma boia na ponta onde ele começa e termina.
const SPLIT_EDGE = 0.5, BUOY_IN = 14;
function addSplitLanes(group, roadMaterial, biome) {
  const { count, step, split, py } = track, half = TRACK_WIDTH / 2;
  const edgeMaterial = new THREE.MeshBasicMaterial({ color: biome.epic?.edge ?? '#f0e0a0', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const side of [-1, 1]) {
    const lane = { pos: [], uv: [], index: [] }, edge = { pos: [], index: [] };
    let vertex = 0;
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % count;
      if (!(split[k] > 0 || split[next] > 0)) continue;
      const base = vertex;
      for (const i of [k, next]) {
        const t = { x: track.px[i], z: track.pz[i], tx: track.tx[i], tz: track.tz[i] }, inner = split[i], v = i * step / 10;
        const point = lateral => [t.x - t.tz * side * lateral, py[i], t.z + t.tx * side * lateral];
        lane.pos.push(...point(inner), ...point(half));
        lane.uv.push((side * inner + half) / (2 * half), v, (side * half + half) / (2 * half), v);
        edge.pos.push(...point(inner), ...point(Math.min(half, inner + SPLIT_EDGE)));
        vertex += 2;
      }
      lane.index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      edge.index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const laneGeometry = new THREE.BufferGeometry();
    laneGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lane.pos, 3));
    laneGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(lane.uv, 2));
    laneGeometry.setIndex(lane.index);
    group.add(new THREE.Mesh(laneGeometry, roadMaterial));
    const edgeGeometry = new THREE.BufferGeometry();
    edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edge.pos, 3));
    edgeGeometry.setIndex(edge.index);
    group.add(new THREE.Mesh(edgeGeometry, edgeMaterial));
  }
  // Boias listradas nas pontas do buraco: dá para ver de longe onde a pista se divide.
  const buoy = new THREE.Group();
  buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 2.2, 8).translate(0, 1.1, 0), new THREE.MeshBasicMaterial({ color: 0xd83a2a })));
  buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.5, 8).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ color: 0xf0ece0 })));
  buoy.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3).translate(0, 2.4, 0), new THREE.MeshBasicMaterial({ color: 0xffd060, fog: false })));
  for (const { start, length } of biome.epic?.buoys === false ? [] : track.splits) {
    for (const d of [start + BUOY_IN, start + length - BUOY_IN]) {   // já dentro do buraco: ninguém passa por cima dela
      const t = trackAt(d), mesh = buoy.clone();
      mesh.position.set(t.x, t.y - 1.2, t.z);
      group.add(mesh);
    }
  }
}

// Píer (`track.pier`): o deque de tábuas continua da zebra até além da cerca, com viga de borda, e estacas descem
// dos dois lados até o fundo do mar, com travessas entre elas. Não há terra: dos dois lados é mar.
const PIER_PILE_EVERY = 6, PIER_BEAM = 1.1;
function addPier(group, deckMaterial, outer, isGap) {
  const { deck } = track.pier, roadY = k => track.py[k];
  const skip = k => isGap(k) || track.lift[k] > 0;   // na rampa do salto e nas pontes o desenho é outro
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-deck, -outer] : [outer, deck];
    group.add(new THREE.Mesh(stripGeometry(a, b, 4, roadY, roadY, skip), deckMaterial));
    const edge = side * deck;
    group.add(new THREE.Mesh(stripGeometry(edge, edge, 4, k => track.py[k] - PIER_BEAM, roadY, skip), new THREE.MeshBasicMaterial({ color: 0x3a2414, side: THREE.DoubleSide })));
  }
  // Estacas: troncos escuros do deque até o fundo, dos dois lados e no meio.
  const pile = new THREE.CylinderGeometry(0.42, 0.5, 1, 6);
  pile.translate(0, -0.5, 0);
  const spots = [];
  for (let d = 0; d < track.length; d += PIER_PILE_EVERY) {
    const k = Math.floor(d / track.step) % track.count;
    if (skip(k)) continue;
    for (const lateral of [-deck + 0.5, -4, 4, deck - 0.5]) spots.push({ d, lateral, depth: track.pier.depth + 1 });
  }
  const mesh = new THREE.InstancedMesh(pile, new THREE.MeshBasicMaterial({ color: 0x3a2a1a }), spots.length);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
  spots.forEach(({ d, lateral, depth }, i) => {
    const t = trackAt(d);
    matrix.compose(position.set(t.x - t.tz * lateral, t.y - 0.15, t.z + t.tx * lateral), rotation, scale.set(1, depth, 1));
    mesh.setMatrixAt(i, matrix);
  });
  enableCulling(mesh);
  group.add(mesh);
}

const FINISH = useImage('assets/road/finish.png');

function addStartLine(group, biome) {
  const canvas = document.createElement('canvas');
  canvas.width = 16; canvas.height = 4;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
    ctx.fillStyle = (x + y) & 1 ? '#e8e0d4' : '#141010';
    ctx.fillRect(x, y, 1, 1);
  }

  const t = trackAt(0), yaw = Math.atan2(-t.tx, -t.tz);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 2.4),
    new THREE.MeshBasicMaterial({ map: pixelTexture(pngNow(FINISH) ?? canvas), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  line.position.set(t.x, t.y + 0.02, t.z);
  line.rotation.set(-Math.PI / 2, 0, yaw);
  group.add(line);

  const gantry = new THREE.Group();
  gantry.name = 'gantry';
  gantry.position.set(t.x, t.y, t.z);
  gantry.rotation.y = yaw;
  const postX = TRACK_WIDTH / 2 + 2.5, span = TRACK_WIDTH + 5.8;
  if (typeof biome.gantry === 'function') {          // arco de chegada próprio do bioma (world/biomes/finishGates.js)
    biome.gantry(gantry, { postX, span });
  } else {
    const box = (w, h, d, x, y, color) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(x, y, 0);
      gantry.add(mesh);
    };
    const [post, banner, trim] = biome.gantry;
    box(0.8, 8, 0.8, -postX, 4, post);
    box(0.8, 8, 0.8, postX, 4, post);
    box(span, 1.4, 1, 0, 8, banner);
    box(span, 0.3, 1.1, 0, 7.2, trim);
  }
  group.add(gantry);
}

function spotChecker() {
  const { count, px, pz } = track;
  return (x, z, clearance) => {
    const limit = clearance * clearance;
    for (let k = 0; k < count; k += 2) {
      const dx = x - px[k], dz = z - pz[k];
      if (dx * dx + dz * dz < limit) return false;
    }
    return true;
  };
}

// Trechos sem túnel nem parte épica, onde cabem enfeites na beira ou por cima da pista.
const WHEEL_CLEAR = 30;                               // a roda-gigante e os cavaletes dela: nada de cenário colado
function openCheck({ tunnels, epics, wheels = [] }) {
  const inside = (d, start, length) => {
    const offset = ((d - start) % track.length + track.length) % track.length;
    return offset < length || offset > track.length - OPEN_MARGIN;
  };
  const closed = [...tunnels, ...epics, ...wheels.map(wheel => ({ start: wheel.dist - WHEEL_CLEAR, length: WHEEL_CLEAR * 2 }))];
  return d => !closed.some(t => inside(d, t.start - OPEN_MARGIN, t.length + OPEN_MARGIN * 2));
}

function disposeGroup(group) {
  group.traverse(object => {
    object.geometry?.dispose();
    object.material?.map?.dispose();
    object.material?.dispose();
    object.dispose?.();
  });
}

const FLASH_FOG_FAR = 320;
const MAX_VIEW = 400, VIEW_MARGIN = 20;              // metros: alcance máximo da câmera e folga além do fim da neblina

export function createWorldScene() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 15, 230);
  const atmosphere = createAtmosphere(scene);
  const snow = CHRISTMAS ? createHolidaySnow(scene) : null;
  let content = null, time = 0, biomeAnimations = [], currentBiome = null;
  const shotBlock = createShotBlock();
  const stormColor = new THREE.Color(), daySky = new THREE.Color(), black = new THREE.Color(0x000000);

  // Gera pista e cenário novos com o bioma pedido.
  scene.buildMap = (biome, seed) => {
    if (content) {
      scene.remove(content);
      disposeGroup(content);
    }
    if (biome.arena) generateArena(biome.arena.radius);
    else generateTrack(seed, biome.shape);
    const layout = biome.arena ? null : createMapLayout(biome.layout, seed);   // define também o relevo dos saltos, antes de desenhar o chão
    content = new THREE.Group();
    scene.add(content);

    currentBiome = biome;
    track.signLift = biome.wall?.signLift ?? 0;      // muro alto: as placas de perigo ficam por cima dele
    track.mud = biome.mud ?? false;                  // carro fora da estrada levanta barro (carDamageEffects.js)
    scene.background = new THREE.Color(biome.sky);
    scene.fog.color.setHex(biome.sky);
    [scene.fog.near, scene.fog.far] = biome.fog;
    limitFog();

    atmosphere.setBiome(biome);
    snow?.setBiome(biome.id);
    if (biome.arena) {                               // arena não tem estrada nem beira de pista: é um cenário só
      biomeAnimations = [];
      const { ground, solids } = buildColosseum(content, createRandom(seed + 2), animation => biomeAnimations.push(animation));
      shotBlock.setGround(ground);
      shotBlock.setRoad(Infinity);                   // o chão inteiro é piso plano
      shotBlock.setSolids(solids);
      return layout;
    }
    const texture = surfaceTexture(biome.ground);
    const { image, keepPaint, paint } = biome.ground;
    if (!image || !pngReady(image) || keepPaint) {   // `keepPaint`: os detalhes pintados vão por cima da imagem
      const ctx = texture.image.getContext('2d');
      ctx.save();
      ctx.scale(texture.image.width / 64, texture.image.height / 64);
      paint?.(ctx);
      ctx.restore();
      texture.needsUpdate = true;
    }
    const groundMaterial = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    const bounds = trackBounds();
    shotBlock.setGround(addGround(content, biome, bounds, groundMaterial));
    shotBlock.setRoad(TRACK_WIDTH / 2 + KERB_WIDTH + (track.valley ? 0 : track.shoulder));
    addRoad(content, biome, groundMaterial);
    addStartLine(content, biome);

    // Estruturas: tudo o que esses construtores põem no mapa segura bala (shotBlock.js).
    const structuresFrom = content.children.length;
    buildTunnels(content, layout, biome.tunnel);
    biomeAnimations = [];
    // Chão que corre (lava, água) e pulsa de brilho: `ground.flow` = [u, v] por segundo, `ground.pulse` = quanto escurece.
    if (biome.ground.flow) {
      const [u, v] = biome.ground.flow, pulse = biome.ground.pulse ?? 0;
      biomeAnimations.push(t => {
        texture.offset.set(t * u, t * v);
        if (pulse) groundMaterial.color.setScalar(1 - pulse * (0.5 + 0.5 * Math.sin(t * 1.3)));
      });
    }
    buildEpicSections(content, layout, biome, animation => biomeAnimations.push(animation));
    buildCastle(content, layout, biome, animation => biomeAnimations.push(animation));
    buildLedges(content, layout, biome, animation => biomeAnimations.push(animation));
    buildWalls(content, layout, biome.wall);
    shotBlock.setSolids(collectSolids([...content.children.slice(structuresFrom), ...content.children.filter(child => child.userData.stopsShots)]));
    buildHazardSites(content, layout, animation => biomeAnimations.push(animation));
    buildStormSites(content, layout, animation => biomeAnimations.push(animation));
    buildBeltSites(content, layout, animation => biomeAnimations.push(animation));
    buildGustSites(content, layout, animation => biomeAnimations.push(animation));
    buildBoostSites(content, layout, animation => biomeAnimations.push(animation));
    buildFerrisWheels(content, layout, animation => biomeAnimations.push(animation));
    const props = {
      pending: new Map(),
      onUpdate: animation => biomeAnimations.push(animation), group: content, layout, random: createRandom(seed + 2), bounds, heightAt: track.heightAt, spotIsClear: (() => { const isClear = spotChecker(), inCastle = castleFootprint(layout); return (x, z, distance) => isClear(x, z, distance) && !isOverChasm(x, z) && !inCastle(x, z); })(), isOpen: openCheck(layout),
    };
    buildRoadside(content, biome, props.isOpen);
    biome.addProps(props);
    flushProps(props);
    if (CHRISTMAS) buildChristmas(content, { spotIsClear: props.spotIsClear, isOpen: props.isOpen, random: createRandom(seed + 9), onUpdate: props.onUpdate });
    return layout;
  };

  // Escuridão de 0 (dia do bioma) a 1 (breu do trecho escuro). `fog` é a neblina [perto, longe] lá dentro: tudo
  // que não brilha some no preto a essa distância do olho, como se só os faróis iluminassem.
  // Tempestade de areia: tinge a neblina com a cor dela e a aperta até quase tapar a pista. Chame antes de setDarkness.
  let stormLevel = 0, stormZone = null;
  scene.setStorm = (level, zone) => {
    stormLevel = level;
    stormZone = zone;
    atmosphere.setStorm(level, zone?.wind ?? 0);
  };

  // Clima dinâmico (game/dynamicWeather.js): `type` é o tipo do evento (ou null) e `level` de 0 a 1 quanto dele está no ar.
  // Aperta e tinge a neblina e escurece o céu; chame antes de setDarkness.
  let weatherType = null, weatherLevel = 0;
  scene.setWeather = (type, level) => {
    weatherType = level > 0 ? type : null;
    weatherLevel = level;
    atmosphere.setPrecipitation(type?.precip ?? null, level, type?.dim ?? 0);
  };

  scene.setDarkness = (level, fog) => {
    if (!currentBiome) return;
    const [near, far] = currentBiome.fog;
    daySky.setHex(currentBiome.sky);
    scene.fog.color.copy(daySky).lerp(black, level);
    scene.background.copy(scene.fog.color);
    scene.fog.near = level > 0 ? near + (fog[0] - near) * level : near;
    scene.fog.far = level > 0 ? far + (fog[1] - far) * level : far;
    if (stormLevel > 0 && stormZone) {
      scene.fog.color.lerp(stormColor.setHex(stormZone.color), stormLevel);
      scene.background.copy(scene.fog.color);
      scene.fog.near += (stormZone.fog[0] - scene.fog.near) * stormLevel;
      scene.fog.far += (stormZone.fog[1] - scene.fog.far) * stormLevel;
    }
    if (weatherLevel > 0 && weatherType) {
      scene.fog.color.lerp(stormColor.setHex(weatherType.color), weatherLevel * 0.7);
      scene.background.copy(scene.fog.color);
      scene.fog.near += (weatherType.fog[0] - scene.fog.near) * weatherLevel;
      scene.fog.far += (Math.min(weatherType.fog[1], scene.fog.far) - scene.fog.far) * weatherLevel;
    }
    atmosphere.setWeatherVisible(level < 0.3);
    snow?.setVisible(level < 0.3);
    limitFog();
  };

  // Qualidade gráfica: a neblina fecha no máximo a `limit` metros, para a câmera poder parar ali.
  let viewLimit = Infinity;
  function limitFog() {
    if (scene.fog.far <= viewLimit) return;
    scene.fog.near *= viewLimit / scene.fog.far;
    scene.fog.far = viewLimit;
  }
  scene.setViewLimit = limit => { viewLimit = limit; };
  scene.setParticleDensity = value => {
    atmosphere.setDensity(value);
    snow?.setDensity(value);
  };

  // Até onde vale desenhar: logo além do fim da neblina, porque depois dela tudo tem a cor do céu. No escuro e na
  // tempestade a neblina aperta, mas faróis e luzes (que ignoram a neblina) continuam visíveis até o alcance normal do bioma.
  // Em quantos metros um tiro que sai de `origin` na direção `dir` (normalizada) bate no chão ou numa estrutura,
  // até `far` metros; Infinity se passar livre.
  scene.shotBlock = (origin, dir, far) => shotBlock.distance(origin, dir, far);

  scene.viewDistance = () => {
    const biomeFar = Math.min(currentBiome?.fog[1] ?? MAX_VIEW, viewLimit);
    return Math.min(MAX_VIEW, Math.max(scene.fog.far, biomeFar) + VIEW_MARGIN);
  };

  // Clarão de relâmpago (0 a 1), chamado depois de setDarkness: a neblina abre e clareia, como se o raio
  // iluminasse tudo por um instante.
  const flashColor = new THREE.Color(0xc8d8ff);
  scene.setFlash = level => {
    if (level <= 0.01) return;
    scene.fog.color.lerp(flashColor, level * 0.75);
    scene.background.copy(scene.fog.color);
    scene.fog.far += (FLASH_FOG_FAR - scene.fog.far) * level;
    limitFog();
  };

  // Rajada de vento: as partículas do clima correm de lado (x, z em m/s no mundo).
  scene.setGust = (x, z) => atmosphere.setGust(x, z);

  // Anima céu, clima e bioma em volta da posição (x, y, z) do carro.
  scene.updateMap = (dt, x, y, z, yaw) => {
    time += dt;
    atmosphere.update(dt, x, y, z, yaw);
    snow?.update(dt, x, y, z);
    for (const animate of biomeAnimations) animate(time);
  };
  return scene;
}
