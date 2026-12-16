import * as THREE from 'three';
import { TRACK_WIDTH } from '../config.js';
import { fbm } from '../art/shade.js';
import { insertCastle, insertSerpentine, insertStraight, insertWaves, resample } from './trackShapes.js';

// Pista gerada por semente: uma curva fechada em volta do centro, reamostrada em passos iguais, apoiada
// num relevo. `track` é sempre o mesmo objeto; gerar outra pista troca o conteúdo dele.

export const track = { length: 1, count: 0, step: 1, px: null, py: null, pz: null, tx: null, tz: null, slope: null, curvature: null, turn: null, wall: null, shoulder: 0, roll: null, gap: null, epic: null, drop: null, bed: null, enclosed: null, lift: null, flight: null, bridge: null, ownFloor: null, pier: null, bridgeHalf: null, split: null, ledge: null, cliff: null, cliffSide: null, cliffFloor: null, castle: null, mount: null, blendArms: false, zones: {}, jumps: [], bridges: [], ledges: [], splits: [], darkZones: [], stormZones: [], belts: [], gusts: [], boosts: [], hazards: [], wheels: [], arena: null, valley: null, openWall: 0, signLift: 0, chasmRange: null, heightAt: () => 0, meshHeightAt: () => 0 };

const CONTROL_COUNT = 18, HARMONICS = [[2, 0.8], [3, 0.55], [4, 0.3]];
export const OPEN_WALL = TRACK_WIDTH / 2 + 3;         // até onde o centro do carro pode sair da pista, onde ficam os muros
export const TWIST_RADIUS = 10;                       // distância da estrada ao eixo do tubo em que ela gira
export const SHARP_RADIUS = 34;                       // raio (m) a partir do qual a curva conta como fechada
const FLAT_OUT_RADIUS = 62;                           // acima desse raio dá para fazer a curva a 120 km/h sem frear
const NOTCH_MIN_SPACING = 4, NOTCH_IN = [0.56, 0.7], NOTCH_OUT = [1.32, 1.5];
const MIN_ARM_DISTANCE = 62, ARM_INDEX_GAP = 60, MAX_ATTEMPTS = 60;   // braços da pista precisam ficar longe um do outro
const MAX_SLOPE = 0.2, MAX_RELIEF_RETRIES = 8, RELIEF_REDUCTION = 0.8;
const FLAT_START_RADIUS = 150, ROAD_LIFT = 0.2;       // a largada é plana; a estrada fica um pouco acima do terreno
const BLEND_FROM = 10, BLEND_TO = 30;                 // perto da estrada o terreno acompanha a altura dela
const CHASM_FROM = 42, CHASM_TO = 80;                 // sob o tubo o chão desce até essa distância
const RIVER_FROM = 80, RIVER_TO = 130;                // largura padrão do leito do rio, a partir da pista (`chasmRange` muda)
const BANK_FROM = 16, BANK_TO = 50;                   // barrancos ao lado da estrada, nos biomas que têm (`bankRange` muda)
const GROUND_SINK = 1.4, SINK_TO = 18;                // e passa por baixo do asfalto, para nunca atravessá-lo
const VALLEY_BLEND = 30;                              // além da borda do vale o terreno volta ao relevo livre
const VALLEY_MESH_SINK = 4, VALLEY_MESH_MARGIN = 12;  // sob as encostas desenhadas a malha grossa do chão afunda, para não furá-las
// Beira de penhasco (mapLayout.js, `ledges`): do lado aberto, passando de CLIFF_EDGE metros do centro, o chão
// despenca até o fundo do cânion (`track.cliffFloor`), que segue plano por CLIFF_FLOOR metros e volta ao relevo.
export const CLIFF_EDGE = TRACK_WIDTH / 2 + 2;
const CLIFF_FLOOR = 80, CLIFF_RISE = 70;

const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Vale côncavo (`shape.valley`): o leito plano vai até `floor` metros do centro, a encosta sobe como meia
// parábola até `top` (`height` metros de altura) e depois amansa numa borda de `lip` metros. Sem acostamento:
// a terra começa onde a estrada acaba, e o carro pode subir a encosta.
export function valleyRise(offset, valley = track.valley) {
  const { floor, top, height, lip } = valley, d = Math.abs(offset);
  if (d <= floor) return 0;
  if (d <= top) return height * ((d - floor) / (top - floor)) ** 2;
  const edge = 2 * height / (top - floor), x = Math.min(d - top, lip);
  return height + edge * x - edge * x * x / (2 * lip);
}

// Inclinação da encosta (metros de subida por metro de lado), com sinal: positiva quando sobe para `offset` maior.
export function valleySlope(offset, valley = track.valley) {
  const { floor, top, height, lip } = valley, d = Math.abs(offset), edge = 2 * height / (top - floor);
  const slope = d <= floor ? 0 : d <= top ? edge * (d - floor) / (top - floor) : edge * Math.max(0, 1 - (d - top) / lip);
  return Math.sign(offset) * slope;
}

// Largura total do vale até a borda.
export const valleyReach = (valley = track.valley) => valley.top + valley.lip;

export function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ao redor de um centro os ângulos só aumentam, então a curva nunca se cruza.
// `harmonics` ([[ondas, peso]]) escolhe o feitio do traçado (poucas ondas = curvas largas, muitas = sinuoso) e
// `stretch` ([x, z]) achata ou alonga a volta toda: oval comprido, por exemplo.
function controlPoints(random, { wiggle, targetLength, sharpCurves = 0, harmonics = HARMONICS, stretch = [1, 1] }) {
  const baseRadius = targetLength / (Math.PI * 2 * 1.1);
  // Ondas longas dão curvas amplas, feitas sem frear; as fechadas vêm só de addNotches.
  const waves = harmonics.map(([k, weight]) => ({ k, amplitude: wiggle * weight * (0.6 + random() * 0.4), phase: random() * Math.PI * 2 }));
  const radii = Array.from({ length: CONTROL_COUNT }, (_, i) => {
    const angle = i / CONTROL_COUNT * Math.PI * 2;
    return 1 + waves.reduce((sum, { k, amplitude, phase }) => sum + amplitude * Math.sin(k * angle + phase), 0);
  });
  addNotches(radii, random, sharpCurves);
  return radii.map((r, i) => {
    const angle = i / CONTROL_COUNT * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * r * baseRadius * stretch[0], 0, Math.sin(angle) * r * baseRadius * stretch[1]);
  });
}

// Um ponto muito para dentro ou para fora, com os vizinhos no raio normal, vira uma curva bem fechada.
function addNotches(radii, random, wanted) {
  const between = ([low, high]) => low + random() * (high - low);
  const taken = [];
  for (let tries = 0; tries < 80 && taken.length < wanted; tries++) {
    const i = 3 + Math.floor(random() * (CONTROL_COUNT - 5));
    if (taken.some(other => Math.min(Math.abs(other - i), CONTROL_COUNT - Math.abs(other - i)) < NOTCH_MIN_SPACING)) continue;
    taken.push(i);
    radii[i] *= between(random() < 0.6 ? NOTCH_IN : NOTCH_OUT);
  }
}

function sampleCurve(points) {
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  curve.updateArcLengths();
  const length = curve.getLength(), count = Math.round(length / 3);
  return { length, count, step: length / count, points: curve.getSpacedPoints(count) };
}

// `exempt` ([de, até], em amostras): trecho cujos braços podem ficar juntos entre si (a serpentina).
function armsKeepApart({ count, points }, exempt = null) {
  const limit = MIN_ARM_DISTANCE * MIN_ARM_DISTANCE, inExempt = i => exempt && i >= exempt[0] && i <= exempt[1];
  for (let i = 0; i < count; i += 4) {
    for (let k = i + ARM_INDEX_GAP; k < count; k += 4) {
      if (Math.min(k - i, count - k + i) < ARM_INDEX_GAP || (inExempt(i) && inExempt(k))) continue;
      const dx = points[i].x - points[k].x, dz = points[i].z - points[k].z;
      if (dx * dx + dz * dz < limit) return false;
    }
  }
  return true;
}

function fillGeometry(sampled) {
  const { count, step, points } = sampled;
  const px = new Float32Array(count), pz = new Float32Array(count), tx = new Float32Array(count), tz = new Float32Array(count);
  for (let i = 0; i < count; i++) { px[i] = points[i].x; pz[i] = points[i].z; }
  for (let i = 0; i < count; i++) {
    const a = (i - 1 + count) % count, b = (i + 1) % count, dx = px[b] - px[a], dz = pz[b] - pz[a], len = Math.hypot(dx, dz);
    tx[i] = dx / len; tz[i] = dz / len;
  }
  // `turn` tem sinal (positivo vira à direita); `curvature` é o módulo.
  const raw = new Float32Array(count), turn = new Float32Array(count), curvature = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = (i - 1 + count) % count, b = (i + 1) % count;
    raw[i] = Math.atan2(tx[a] * tz[b] - tz[a] * tx[b], tx[a] * tx[b] + tz[a] * tz[b]) / (2 * step);
  }
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += raw[(i + k + count) % count];
    turn[i] = sum / 7;
    curvature[i] = Math.abs(turn[i]);
  }
  return { length: sampled.length, count, step, px, pz, tx, tz, turn, curvature };
}

// Relevo único para o mundo todo: a estrada e o terreno sempre concordam, mesmo entre braços próximos.
function createHeightField(random, { relief, hillScale }, startX, startZ) {
  const offsetX = random() * 1000, offsetZ = random() * 1000;
  const raw = (x, z) => (fbm(x / hillScale + offsetX, z / hillScale + offsetZ) - 0.5) * 2 * relief;
  const startHeight = raw(startX, startZ);
  return (x, z) => {
    const t = Math.min(1, Math.hypot(x - startX, z - startZ) / FLAT_START_RADIUS), blend = t * t * (3 - 2 * t);
    return startHeight + (raw(x, z) - startHeight) * blend;
  };
}

function measureRoad({ count, step, px, pz }, heightAt) {
  const py = new Float32Array(count), slope = new Float32Array(count);
  for (let i = 0; i < count; i++) py[i] = heightAt(px[i], pz[i]) + ROAD_LIFT;
  let steepest = 0;
  for (let i = 0; i < count; i++) {
    slope[i] = (py[(i + 1) % count] - py[(i - 1 + count) % count]) / (2 * step);
    steepest = Math.max(steepest, Math.abs(slope[i]));
  }
  return { py, slope, steepest };
}

// Altura final do terreno: livre longe da pista e assentada sob a estrada perto dela.
// `banks` é a altura dos barrancos e `bankRange` [de, até] a distância do centro da pista em que eles sobem:
// começando colado na pista, a estrada corre no fundo de um vale. Com `valley` o vale tem perfil próprio
// (valleyRise). `track.lift` é o que a rampa ergueu a estrada: o chão fica na altura de antes.
// Devolve a altura de verdade e a da malha grossa do chão, que no vale fica um pouco abaixo das encostas.
// `shoulder` empurra o perfil todo para fora: o chão fica na altura da estrada (um pouco abaixo) por mais tantos metros.
// Com `track.mount` (perfil da montanha, ver mountainProfile) o relevo em volta sobe junto com a estrada, sumindo até
// MOUNT_TO metros dela. Com `track.blendArms` o chão de um ponto mistura o que os dois braços mais próximos pedem
// (peso pelo inverso da distância): entre braços de alturas diferentes (as pernas da serpentina, a montanha e o vale)
// vira uma encosta contínua, sem degrau na linha do meio.
// `coast` ({ from, to, depth, facing }): litoral. Do lado de fora da volta o chão desce, de `from` a `to` metros da pista, até
// `depth` metros abaixo do mar (track.sea, um pouco abaixo do ponto mais baixo da estrada): a pista contorna uma ilha. Com
// `facing` o mar fica só de um lado do mapa (+x) e o resto é terra.
const SEA_BELOW = 2.6, COAST_FACING = [-0.15, 0.25];
const seaLevel = py => py.reduce((low, y) => Math.min(low, y), Infinity) - SEA_BELOW;
function coastProfile({ count, px, pz }, py, coast, shoulder) {
  let area = 0, minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    area += px[i] * pz[next] - px[next] * pz[i];
    minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]);
  }
  const floor = seaLevel(py) - coast.depth, outside = area > 0 ? -1 : 1, middle = (minX + maxX) / 2, half = (maxX - minX) / 2;
  // `lateral`: de que lado da pista o ponto está (positivo à direita).
  return (ground, x, distance, lateral) => {
    if (Math.sign(lateral) !== outside || ground <= floor) return ground;
    const side = coast.facing ? smoothstep(COAST_FACING[0], COAST_FACING[1], (x - middle) / half) : 1;
    return ground + (floor - ground) * side * smoothstep(coast.from, coast.to, distance - shoulder);
  };
}
const MOUNT_FROM = 24, MOUNT_TO = 230, ARM_GAP_SAMPLES = 25, BLEND_POWER = 4, BLEND_SKIP = 0.002, BLEND_MESH_SINK = 2.2;
function conformToRoad(terrainAt, { count, px, pz, tx, tz }, py, { coast = null, banks = 0, bankRange: [bankFrom, bankTo] = [BANK_FROM, BANK_TO], valley = null, pier = null, shoulder = 0, chasmRange: [riverFrom, riverTo] = [RIVER_FROM, RIVER_TO] } = {}) {
  const toSea = coast && coastProfile({ count, px, pz }, py, coast, shoulder);
  const height = (x, z, mesh) => {
    let nearest = Infinity, index = 0;
    for (let i = 0; i < count; i++) {
      const dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz;
      if (d < nearest) { nearest = d; index = i; }
    }
    const own = groundFor(x, z, mesh, index, Math.sqrt(nearest));
    if (!track.blendArms) return own;
    // Outro braço: a amostra mais próxima a mais de ARM_GAP_SAMPLES amostras desta.
    let second = Infinity, other = -1;
    for (let i = 0; i < count; i++) {
      const gap = Math.abs(i - index);
      if (Math.min(gap, count - gap) < ARM_GAP_SAMPLES) continue;
      const dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz;
      if (d < second) { second = d; other = i; }
    }
    const weight = other < 0 ? 0 : (nearest / Math.max(second, 1e-6)) ** (BLEND_POWER / 2);
    const sink = mesh ? BLEND_MESH_SINK * (1 - smoothstep(TRACK_WIDTH / 2 + 3, TRACK_WIDTH / 2 + 15, Math.sqrt(nearest))) : 0;
    if (weight < BLEND_SKIP) return own - sink;
    const far = groundFor(x, z, mesh, other, Math.sqrt(second));
    return (own + far * weight) / (1 + weight) - sink;
  };
  function groundFor(x, z, mesh, index, distance) {
    const raise = track.mount ? track.mount[index] * (1 - smoothstep(MOUNT_FROM, MOUNT_TO, distance)) : 0;
    const terrain = terrainAt(x, z) + raise, road = py[index] - track.lift[index] - ROAD_LIFT;
    const chasm = track.drop[index] * (1 - smoothstep(CHASM_FROM, CHASM_TO, distance));   // sob o tubo o terreno afunda
    let ground, sink = 0;
    if (pier) {
      // Píer: a estrada corre sobre palafitas e o fundo do mar fica `pier.depth` abaixo dela, perto e longe.
      ground = road - pier.depth - chasm;
    } else if (valley) {
      const reach = valleyReach(valley);
      if (mesh) sink = VALLEY_MESH_SINK * (1 - smoothstep(reach, reach + VALLEY_MESH_MARGIN, distance));
      ground = road + valleyRise(distance, valley) + (terrain - road) * smoothstep(reach, reach + VALLEY_BLEND, distance) - chasm;
    } else {
      const away = Math.max(0, distance - shoulder);
      const bank = banks * smoothstep(bankFrom, bankTo, away) - chasm;
      ground = away >= BLEND_TO ? terrain + bank
        : road + (terrain - road) * smoothstep(BLEND_FROM, BLEND_TO, away) - GROUND_SINK * (1 - smoothstep(BLEND_FROM, SINK_TO, away)) + bank;
      // Penhasco: do lado aberto, além da beira, o chão cai até o fundo do cânion (com transição nas pontas do trecho).
      const cliff = track.cliff?.[index] ?? 0;
      if (cliff > 0 && distance > CLIFF_EDGE && Math.sign((x - px[index]) * -tz[index] + (z - pz[index]) * tx[index]) === track.cliffSide[index]) {
        const floor = track.cliffFloor[index], out = distance - CLIFF_EDGE;
        const target = floor + (ground - floor) * smoothstep(CLIFF_FLOOR, CLIFF_FLOOR + CLIFF_RISE, out);
        ground += (Math.min(ground, target) - ground) * cliff;
      }
    }
    if (toSea) ground = toSea(ground, x, distance, (x - px[index]) * -tz[index] + (z - pz[index]) * tx[index]);
    // O rio corta barrancos e encostas: o leito fica `bed` metros abaixo da estrada, por mais alto que o chão seja.
    const river = track.bed[index] > 0 ? 1 - smoothstep(riverFrom, riverTo, distance) : 0;
    return ground + (road - track.bed[index] - ground) * river - sink;
  }
  return [(x, z) => height(x, z, false), (x, z) => height(x, z, true)];
}

// Trechos separados em que a curva é mais fechada que `radius`.
function countSharpCurves({ count, curvature }, radius) {
  let curves = 0;
  for (let i = 0; i < count; i++) {
    const inside = curvature[i] > 1 / radius, before = curvature[(i - 1 + count) % count] > 1 / radius;
    if (inside && !before) curves++;
  }
  return curves;
}

// Trechos desenhados à mão (trackShapes.js): `shape.castle` põe o castelo com a ponte levadiça e `shape.waves` uma
// sequência de curvas onduladas. Devolve a pista nova e as distâncias (m) dos pontos que importam, ou nulo.
export const CASTLE_RADIUS = 12;                     // raio das curvas de 90° do pátio do castelo
const CASTLE_SHAPE = { radius: CASTLE_RADIUS, exit: 120, rejoin: 460, keepClear: [320, 220], maxRejoinCurve: 1 / 140 };
const WAVE_SHAPE = { keepClear: [220, 160] };
// Serpentina (`shape.serpentine`): zigue-zague de curvas de 180° descendo a montanha (insertSerpentine). Não se
// combina com castelo nem ondas. Fica na segunda metade da volta, para a subida até o cume caber antes dela.
const SERPENTINE_SHAPE = { radius: 22, hairpins: 4, reach: 62, rejoin: 150, maxRejoinCurve: 1 / 110 };
const SERPENTINE_FROM = 0.5, SERPENTINE_FINISH_CLEAR = 260;
// Reta longa (`shape.straight`: { length, height, climb }): fica na segunda metade da volta, e a estrada sobe antes
// dela até `height` m para descê-la inteira numa ladeira reta (straightProfile).
const STRAIGHT_SHAPE = { rejoin: 220, maxRejoinCurve: 1 / 110 }, STRAIGHT_FROM = 0.45, STRAIGHT_FINISH_CLEAR = 200, STRAIGHT_WAVE_GAP = 60;
function shapeTrack(sampled, random, shape) {
  let points = sampled.points.slice(0, sampled.count), castle = null, zones = {};
  if (shape.straight) {
    const spec = { ...STRAIGHT_SHAPE, ...shape.straight, keepClear: [sampled.length * STRAIGHT_FROM, STRAIGHT_FINISH_CLEAR] };
    const result = insertStraight(points, sampled.step, random, spec);
    if (!result) return null;
    const { sampled: next, at } = resample(result.points, 3, result.marks);
    zones = { straight: { start: at.straightFrom, length: at.straightTo - at.straightFrom } };
    if (!shape.waves) return { sampled: next, castle, zones };
    points = next.points;                            // reta e ondas na mesma pista (a pista de pouso e a selva da Ilha do Pacífico)
    sampled = next;
  }
  if (shape.serpentine) {
    const spec = { ...SERPENTINE_SHAPE, ...shape.serpentine, keepClear: [sampled.length * SERPENTINE_FROM, SERPENTINE_FINISH_CLEAR] };
    const result = insertSerpentine(points, sampled.step, random, spec);
    if (!result) return null;
    const { sampled: next, at } = resample(result.points, 3, result.marks);
    zones = { serpentine: { start: at.serpFrom, length: at.serpTo - at.serpFrom } };
    return { sampled: next, castle, zones, exempt: [Math.floor(at.serpFrom / next.step), Math.ceil(at.serpTo / next.step)] };
  }
  if (shape.castle) {
    const { approach, inside } = shape.castle;
    const result = insertCastle(points, sampled.step, random, { ...CASTLE_SHAPE, approach, inside });
    if (!result) return null;
    const { sampled: next, at } = resample(result.points, 3, result.marks);
    points = next.points;
    castle = { ...at, side: result.side };
    sampled = next;
  }
  if (shape.waves) {
    const avoid = castle ? [[castle.gate - shape.castle.approach - 120, castle.rejoin]] : [], { straight } = zones;
    if (straight) avoid.push([straight.start - STRAIGHT_WAVE_GAP, straight.start + straight.length + STRAIGHT_WAVE_GAP]);
    const result = insertWaves(points, sampled.step, random, { ...WAVE_SHAPE, ...shape.waves }, avoid);
    if (!result) return null;
    // As ondas alongam um pouco a pista: as distâncias marcadas (início e fim delas, pontos do castelo) são refeitas.
    const marks = { waveFrom: Math.round(result.from / sampled.step), waveTo: Math.round(result.to / sampled.step) };
    if (castle) for (const [name, d] of Object.entries(castle)) if (name !== 'side') marks[name] = Math.round(d / sampled.step) % points.length;
    if (straight) Object.assign(marks, { straightFrom: Math.round(straight.start / sampled.step), straightTo: Math.round((straight.start + straight.length) / sampled.step) });
    const { sampled: next, at } = resample(result.points, 3, marks);
    if (straight) zones = { straight: { start: at.straightFrom, length: at.straightTo - at.straightFrom } };
    zones = { ...zones, [shape.waves.zone ?? 'waves']: { start: at.waveFrom, length: at.waveTo - at.waveFrom } };
    if (castle) for (const name of Object.keys(castle)) if (name !== 'side') castle[name] = at[name];
    sampled = next;
  }
  return { sampled, castle, zones };
}

// Chão plano sob o castelo: a estrada fica na altura da largada do trecho de `from` a `to` (metros) e emenda
// com o relevo em `blend` metros de cada lado.
const CASTLE_FLAT_BLEND = 140;
function flattenRoad(py, step, from, to) {
  const count = py.length, total = count * step, level = py[Math.round(from / step) % count];
  for (let i = 0; i < count; i++) {
    const d = i * step, before = ((from - d) % total + total) % total, after = ((d - to) % total + total) % total;
    const inside = ((d - from) % total + total) % total <= to - from;
    const weight = inside ? 1 : Math.max(before < CASTLE_FLAT_BLEND ? 1 - smoothstep(0, CASTLE_FLAT_BLEND, before) : 0, after < CASTLE_FLAT_BLEND ? 1 - smoothstep(0, CASTLE_FLAT_BLEND, after) : 0);
    if (weight > 0) py[i] += (level - py[i]) * weight;
  }
}

// Perfil da montanha (metros a mais na estrada, por amostra): sobe com rampa suave até `height` m (no máximo
// `climb` de inclinação média), segue no cume por `summit` m e desce pela serpentina inteira na mesma inclinação. As
// pontas de cada rampa amaciam em EASE m. Acrescenta às zonas o cume (`summit`, onde fica o salto) e a subida (`climb`).
const MOUNT = { height: 64, grade: 0.105, climb: 0.065, summit: 380 }, MOUNT_START_CLEAR = 160, MOUNT_EASE = 70;
// Fração (0 a 1) de uma rampa de `length` m em `x`, com a inclinação crescendo e diminuindo nos `ease` m das pontas.
function easedRamp(x, length, ease) {
  const e = Math.min(ease, length / 2), t = Math.max(0, Math.min(length, x)), area = length - e;
  if (t < e) return t * t / (2 * e) / area;
  if (t <= length - e) return (e / 2 + t - e) / area;
  return (area - (length - t) ** 2 / (2 * e)) / area;
}
// Ladeira reta (`shape.straight`): na reta a estrada perde o relevo (fica uma linha entre as duas pontas) e ganha
// `height` m no começo, descendo até zero no fim numa inclinação só (as pontas amaciam em STRAIGHT_EASE m). Antes da
// reta ela sobe com inclinação `climb`, como a subida da montanha. Mexe em `py` (tira o relevo da reta) e devolve os
// metros a mais por amostra.
const STRAIGHT_EASE = 22, STRAIGHT_CLIMB_EASE = 60;
function straightProfile({ count, step }, py, { start, length }, { height = 100, climb = 0.1 } = {}) {
  const a = Math.round(start / step) % count, b = Math.round((start + length) / step) % count;
  for (let k = a; k <= b; k++) py[k % count] = py[a] + (py[b] - py[a]) * (k - a) / (b - a);
  const climbLength = Math.min(height / climb, start - MOUNT_START_CLEAR), from = start - climbLength;
  const lift = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const d = i * step;
    if (d < from || d > start + length) continue;
    lift[i] = d < start ? height * easedRamp(d - from, climbLength, STRAIGHT_CLIMB_EASE) : height * (1 - easedRamp(d - start, length, STRAIGHT_EASE));
  }
  return lift;
}

function mountainProfile({ count, step }, zones, options) {
  const { height: wanted, grade, climb, summit } = { ...MOUNT, ...(options.mountain ?? {}) };
  const { start, length } = zones.serpentine, height = Math.min(wanted, length * grade);
  const top = start - summit, climbLength = Math.min(height / climb, top - MOUNT_START_CLEAR), from = top - climbLength;
  zones.summit = { start: top, length: summit };
  zones.climb = { start: from, length: climbLength };
  const mount = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const d = i * step;
    if (d < from || d > start + length) continue;
    mount[i] = d < top ? height * easedRamp(d - from, climbLength, MOUNT_EASE) : d < start ? height : height * (1 - easedRamp(d - start, length, MOUNT_EASE));
  }
  return mount;
}

// `shape` traz wiggle, targetLength, relief e hillScale, definidos por bioma.
export function generateTrack(seed, shape) {
  const random = createRandom(seed);
  const wanted = shape.sharpCurves ?? 0;
  let geometry = null, bestScore = -Infinity, extras = { castle: null, zones: {} };
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const sampled = sampleCurve(controlPoints(random, shape));
    if (!armsKeepApart(sampled)) continue;
    const base = fillGeometry(sampled), sharp = countSharpCurves(base, SHARP_RADIUS), bends = countSharpCurves(base, FLAT_OUT_RADIUS);
    // Fora as curvas fechadas pedidas, nenhuma outra deve exigir freada (conta na curva sorteada, antes dos trechos à mão).
    const score = -Math.abs(sharp - wanted) * 2 - Math.abs(bends - wanted);
    if (score <= bestScore) continue;
    const shaped = shape.castle || shape.waves || shape.serpentine || shape.straight ? shapeTrack(sampled, random, shape) : { sampled, castle: null, zones: {} };
    if (!shaped || !armsKeepApart(shaped.sampled, shaped.exempt)) continue;
    geometry = shaped.sampled === sampled ? base : fillGeometry(shaped.sampled);
    extras = shaped;
    bestScore = score;
    if (score === 0) break;
  }
  if (!geometry) geometry = fillGeometry(sampleCurve(controlPoints(random, { ...shape, sharpCurves: 0 })));

  let heights = shape.relief, road, heightAt, mount = null;
  for (let i = 0; i < MAX_RELIEF_RETRIES; i++) {
    heightAt = createHeightField(createRandom(seed + 1), { ...shape, relief: heights }, geometry.px[0], geometry.pz[0]);
    road = measureRoad(geometry, heightAt);
    if (extras.castle) {                             // o castelo e a ponte ficam no plano
      flattenRoad(road.py, geometry.step, extras.castle.gate - shape.castle.approach - 40, extras.castle.causewayEnd + 40);
      road.steepest = 0;
      for (let k = 0; k < geometry.count; k++) {
        road.slope[k] = (road.py[(k + 1) % geometry.count] - road.py[(k - 1 + geometry.count) % geometry.count]) / (2 * geometry.step);
        road.steepest = Math.max(road.steepest, Math.abs(road.slope[k]));
      }
    }
    if (extras.zones.serpentine) {                   // a serpentina desce a montanha: a estrada sobe antes até o cume
      mount = mountainProfile(geometry, extras.zones, shape.serpentine);
      road.steepest = 0;
      for (let k = 0; k < geometry.count; k++) road.py[k] += mount[k];
      for (let k = 0; k < geometry.count; k++) {
        road.slope[k] = (road.py[(k + 1) % geometry.count] - road.py[(k - 1 + geometry.count) % geometry.count]) / (2 * geometry.step);
        road.steepest = Math.max(road.steepest, Math.abs(road.slope[k]));
      }
    }
    if (extras.zones.straight) {                     // a ladeira reta: sobe antes e desce a reta inteira
      mount = straightProfile(geometry, road.py, extras.zones.straight, shape.straight);
      for (let k = 0; k < geometry.count; k++) road.py[k] += mount[k];
      const { start, length } = extras.zones.straight;
      road.steepest = 0;
      for (let k = 0; k < geometry.count; k++) {
        road.slope[k] = (road.py[(k + 1) % geometry.count] - road.py[(k - 1 + geometry.count) % geometry.count]) / (2 * geometry.step);
        const d = k * geometry.step;
        if (d < start - 20 || d > start + length + 20) road.steepest = Math.max(road.steepest, Math.abs(road.slope[k]));   // a ladeira é de propósito
      }
    }
    if (road.steepest <= MAX_SLOPE) break;
    heights *= RELIEF_REDUCTION;
  }
  // No vale o limite lateral fica na borda dele: a encosta toda é pista. `shoulder` alarga o acostamento (metros a
  // mais de cada lado): o limite, a faixa de terra e o cenário se afastam juntos.
  const shoulder = shape.shoulder ?? 0;
  const openWall = shape.valley ? valleyReach(shape.valley) : OPEN_WALL + shoulder;
  const [groundAt, meshAt] = conformToRoad(heightAt, geometry, road.py, shape);
  Object.assign(track, geometry, {
    py: road.py, slope: road.slope, wall: new Float32Array(geometry.count).fill(openWall), openWall, shoulder, sea: shape.coast ? seaLevel(road.py) : null, valley: shape.valley ?? null, pier: shape.pier ?? null, chasmRange: shape.chasmRange ?? [RIVER_FROM, RIVER_TO],
    roll: new Float32Array(geometry.count), gap: new Uint8Array(geometry.count), epic: new Uint8Array(geometry.count),
    drop: new Float32Array(geometry.count), bed: new Float32Array(geometry.count), enclosed: new Uint8Array(geometry.count),
    lift: new Float32Array(geometry.count), flight: new Uint8Array(geometry.count), bridge: new Uint8Array(geometry.count), ownFloor: new Uint8Array(geometry.count),
    bridgeHalf: new Float32Array(geometry.count), split: new Float32Array(geometry.count),
    ledge: new Int8Array(geometry.count), cliff: new Float32Array(geometry.count), cliffSide: new Int8Array(geometry.count), cliffFloor: new Float32Array(geometry.count),
    arena: null, castle: extras.castle, zones: extras.zones, mount, blendArms: Boolean(mount), jumps: [], bridges: [], ledges: [], splits: [], darkZones: [], stormZones: [], belts: [], gusts: [], boosts: [], hazards: [], wheels: [],
    heightAt: groundAt, meshHeightAt: meshAt,
  });
}

// Arena (modo Coliseu): um disco plano de `radius` metros, sem pista. Para fogo no chão, tiro e rede continuarem
// valendo, ela registra uma volta "fantasma" no meio do disco: a distância é o ângulo e a faixa é o quanto se está
// para dentro dessa volta (arenaCoords). Quem precisa de movimento ou vizinhança de verdade olha `track.arena`.
const ARENA_FAR = 1000;                               // "sem muro" para as contas de pista: quem segura é o raio da arena
export function generateArena(radius) {
  const ring = radius / 2, count = Math.round(Math.PI * 2 * ring / 3), length = Math.PI * 2 * ring, step = length / count;
  const floats = () => new Float32Array(count), bytes = () => new Uint8Array(count), signed = () => new Int8Array(count);
  const px = floats(), pz = floats(), tx = floats(), tz = floats();
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    px[i] = Math.cos(angle) * ring; pz[i] = Math.sin(angle) * ring;
    tx[i] = -Math.sin(angle); tz[i] = Math.cos(angle);
  }
  Object.assign(track, {
    length, count, step, px, pz, tx, tz, py: floats(), slope: floats(), turn: floats(), curvature: floats(),
    wall: floats().fill(ARENA_FAR), openWall: ARENA_FAR, shoulder: 0, valley: null, pier: null, chasmRange: [RIVER_FROM, RIVER_TO],
    roll: floats(), gap: bytes(), epic: bytes(), drop: floats(), bed: floats(), enclosed: bytes(), lift: floats(), flight: bytes(), bridge: bytes(), ownFloor: bytes(),
    bridgeHalf: floats(), split: floats(), ledge: signed(), cliff: floats(), cliffSide: signed(), cliffFloor: floats(),
    arena: { radius, ring }, sea: null, castle: null, zones: {}, mount: null, blendArms: false, mud: false, jumps: [], bridges: [], ledges: [], splits: [], darkZones: [], stormZones: [], belts: [], gusts: [], boosts: [], hazards: [], wheels: [],
    heightAt: () => 0, meshHeightAt: () => 0,
  });
}

// (x, z) da arena em distância e faixa da volta fantasma, o inverso de `trackAt(dist)` + faixa.
export function arenaCoords(x, z) {
  const { ring } = track.arena, angle = Math.atan2(z, x);
  return { dist: (angle < 0 ? angle + Math.PI * 2 : angle) * ring, lane: ring - Math.hypot(x, z) };
}

const sample = { x: 0, y: 0, z: 0, tx: 0, tz: -1, slope: 0, grade: 0 };

// Ponto da pista a uma distância (m) do início. Retorna um objeto compartilhado: use na hora.
export function trackAt(distance) {
  const { length, count, step, px, py, pz, tx, tz, slope } = track;
  const f = ((distance % length) + length) % length / step;
  const i = Math.floor(f) % count, j = (i + 1) % count, u = f - Math.floor(f);
  sample.x = px[i] + (px[j] - px[i]) * u;
  sample.y = py[i] + (py[j] - py[i]) * u;
  sample.z = pz[i] + (pz[j] - pz[i]) * u;
  sample.slope = slope[i] + (slope[j] - slope[i]) * u;
  sample.grade = (py[j] - py[i]) / step;             // inclinação do trecho reto entre as amostras: é por ele que o carro anda
  const x = tx[i] + (tx[j] - tx[i]) * u, z = tz[i] + (tz[j] - tz[i]) * u, n = Math.hypot(x, z) || 1;
  sample.tx = x / n;
  sample.tz = z / n;
  return sample;
}

// Índice da amostra mais próxima; com `hint` >= 0 procura só na vizinhança.
export function nearestIndex(x, z, hint) {
  const { count, px, pz } = track;
  let best = Infinity, bestIndex = Math.max(hint, 0);
  const from = hint < 0 ? 0 : -20, to = hint < 0 ? count - 1 : 20;
  for (let k = from; k <= to; k++) {
    const i = hint < 0 ? k : (((hint + k) % count) + count) % count;
    const dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz;
    if (d < best) { best = d; bestIndex = i; }
  }
  return bestIndex;
}

// Onde a reta que sai de `origin` na direção `dir` (normalizada) bate no asfalto, até `range` metros.
// Devolve { x, y, z, dist, lane } ou nulo (não chegou ao chão, caiu fora da pista, num vão ou no tubo).
const GROUND_RAY_STEP = 0.75, MAX_GROUND_ROLL = 0.2;
export function groundHit(origin, dir, range) {
  let index = -1;
  for (let d = GROUND_RAY_STEP; d <= range; d += GROUND_RAY_STEP) {
    const x = origin.x + dir.x * d, y = origin.y + dir.y * d, z = origin.z + dir.z * d;
    index = nearestIndex(x, z, index);
    if (y > track.py[index]) continue;
    if (Math.abs(track.roll[index]) > MAX_GROUND_ROLL || track.gap[index] === 1) return null;
    const n = Math.hypot(track.tx[index], track.tz[index]) || 1, tx = track.tx[index] / n, tz = track.tz[index] / n;
    const lane = -(x - track.px[index]) * tz + (z - track.pz[index]) * tx;
    if (Math.abs(lane) > track.openWall) return null;
    return { x, y: track.py[index], z, dist: index * track.step, lane };
  }
  return null;
}

// Ponto do mapa sobre o leito do rio ou ao lado do tubo: ali o chão afunda, então não vai cenário.
export function isOverChasm(x, z) {
  let nearest = Infinity, index = 0;
  for (let i = 0; i < track.count; i++) {
    const dx = x - track.px[i], dz = z - track.pz[i], d = dx * dx + dz * dz;
    if (d < nearest) { nearest = d; index = i; }
  }
  if (track.bed[index] > 0) return nearest < track.chasmRange[1] ** 2;
  return track.drop[index] > 0 && nearest < CHASM_TO * CHASM_TO;
}

const sampleIndex = distance => Math.floor((((distance % track.length) + track.length) % track.length) / track.step) % track.count;
export const isEpic = distance => track.epic[sampleIndex(distance)] === 1;
export const inGap = distance => track.gap[sampleIndex(distance)] === 1;
export const inFlightZone = distance => track.flight[sampleIndex(distance)] === 1;

export const onBridge = distance => track.bridge[sampleIndex(distance)] > 0;   // 1: ponte de gelo, 2: ponte seca
export const ledgeAt = distance => track.ledge[sampleIndex(distance)];
export const bridgeHalfAt = distance => track.bridgeHalf[sampleIndex(distance)];   // meia largura do tabuleiro (ponte, convés de navio)
export const splitAt = distance => track.split[sampleIndex(distance)];             // meia largura do buraco no meio da pista dividida (0: sem buraco)   // -1 ou 1: lado aberto do penhasco; 0: sem penhasco

const offsetInto = (distance, from) => (((distance - from) % track.length) + track.length) % track.length;

// Bifurcação com paredes (mina): `inner` é o mais perto do meio que o centro do carro chega e `room` o quanto o limite
// de fora recua, para a lataria não entrar na rocha. Os dois crescem aos poucos nos metros antes da boca (e somem depois
// da saída), então quem chega pelo meio é desviado para um lado em vez de pular de lugar. Nulo fora dela.
const FORK_LEAD = 8, FORK_CAR_HALF = 1, FORK_MIN_HOLE = 0.25;
export function forkAt(distance) {
  for (const split of track.splits) {
    if (!split.walled) continue;
    const into = offsetInto(distance, split.start - FORK_LEAD), span = split.length + FORK_LEAD * 2;
    if (into >= span) continue;
    const k = Math.min(1, into / FORK_LEAD, (span - into) / FORK_LEAD);
    return { inner: (Math.max(FORK_MIN_HOLE, splitAt(distance)) + FORK_CAR_HALF) * k, room: FORK_CAR_HALF * k };
  }
  return null;
}

// Trecho perigoso (vão de um salto, ponte sem borda ou beira de penhasco) que contém `distance`, ou nulo. É dele a água em que o
// carro cai e o ponto para onde volta.
export function hazardAt(distance) {
  return track.jumps.find(jump => jump.gaps.some(([from, to]) => offsetInto(distance, from) < to - from))
    ?? track.bridges.find(bridge => offsetInto(distance, bridge.start) < bridge.length)
    ?? track.ledges.find(ledge => offsetInto(distance, ledge.start) < ledge.length)
    ?? track.splits.find(split => offsetInto(distance, split.start) < split.length) ?? null;
}

// Quanto o trecho escuro (caverna, túnel sem luz) envolve o ponto: 0 fora, 1 dentro, com transição na boca.
const DARK_FADE = 18;
export function darkZoneAt(distance) {
  for (const zone of track.darkZones) {
    const offset = offsetInto(distance, zone.start - DARK_FADE);
    if (offset >= zone.length + DARK_FADE * 2) continue;
    return { zone, level: Math.min(1, offset / DARK_FADE, (zone.length + DARK_FADE * 2 - offset) / DARK_FADE) };
  }
  return null;
}

// Tempestade de areia: igual ao trecho escuro, mas a céu aberto. 0 fora, 1 no meio dela, com transição de 40 m.
const STORM_FADE = 40;
export function stormAt(distance) {
  for (const zone of track.stormZones) {
    const offset = offsetInto(distance, zone.start - STORM_FADE);
    if (offset >= zone.length + STORM_FADE * 2) continue;
    return { zone, level: Math.min(1, offset / STORM_FADE, (zone.length + STORM_FADE * 2 - offset) / STORM_FADE) };
  }
  return null;
}

// Esteira rolante: a metade esquerda da pista (offset < 0) corre num sentido e a direita no outro (`dir` +1 ou -1
// para a esquerda). Devolve a aceleração (m/s², com sinal, positiva = no sentido da corrida) em (distance, offset).
export function beltPush(distance, offset) {
  for (const belt of track.belts) {
    const along = offsetInto(distance, belt.start);
    if (along < belt.length) return belt.force * belt.dir * (offset < 0 ? 1 : -1);
  }
  return 0;
}

// Rajada de vento: cada trecho alterna calmaria, aviso e rajada num ciclo de `period` segundos, e a cada ciclo o
// vento troca de lado. Depende só do relógio da corrida, então todos sentem o mesmo vento ao mesmo tempo.
// Devolve { push, level, warn, dir }: `push` é a aceleração lateral (m/s², positiva para a direita de quem corre),
// `level` de 0 a 1 (rajada cheia), `warn` de 0 a 1 enquanto ela se arma. Fora dos trechos, nulo.
// Relógio da corrida (race.js atualiza): o cenário usa para mostrar o mesmo vento que a física sente.
export const raceClock = { time: 0 };
const GUST_FADE = 15, GUST_CALM = 0.42, GUST_WARN = 0.58, GUST_FULL = 0.66, GUST_END = 0.9;
const gustState = { push: 0, level: 0, warn: 0, dir: 1, zone: null };
export function gustAt(distance, time) {
  for (const zone of track.gusts) {
    const along = offsetInto(distance, zone.start);
    if (along >= zone.length) continue;
    const cycle = time / zone.period + zone.phase, u = cycle - Math.floor(cycle);
    const dir = zone.dir * (Math.floor(cycle) % 2 ? -1 : 1);
    const edge = Math.min(1, along / GUST_FADE, (zone.length - along) / GUST_FADE);
    let level = 0, warn = 0;
    if (u >= GUST_CALM && u < GUST_WARN) warn = (u - GUST_CALM) / (GUST_WARN - GUST_CALM);
    else if (u >= GUST_WARN && u < GUST_FULL) { warn = 1; level = (u - GUST_WARN) / (GUST_FULL - GUST_WARN); }
    else if (u >= GUST_FULL && u < GUST_END) level = 1;
    else if (u >= GUST_END) level = 1 - (u - GUST_END) / (1 - GUST_END);
    // Enquanto avisa, uma brisa leve já puxa um pouco para o lado da rajada.
    Object.assign(gustState, { push: zone.force * dir * edge * Math.max(level, warn * 0.12), level: level * edge, warn: warn * edge, dir, zone });
    return gustState;
  }
  return null;
}

// Placa de turbo sob (distance, lane), ou nula.
export function boostAt(distance, lane) {
  for (const pad of track.boosts) {
    if (offsetInto(distance, pad.start) < pad.length && Math.abs(lane - pad.lane) < pad.half) return pad;
  }
  return null;
}

// Próxima placa de turbo da rampa (a que leva ao salto grande) até `range` metros à frente: a IA mira nela.
export function jumpBoostAhead(distance, range) {
  for (const pad of track.boosts) {
    if (pad.jump && offsetInto(pad.start, distance) < range) return pad;
  }
  return null;
}

const surface = { x: 0, y: 0, z: 0, roll: 0, heading: 0, twistYaw: 0, twistPitch: 0 };

// Ponto da superfície da pista em (distância, faixa). A física segue plana; no tubo a estrada gira em volta
// do eixo, e é aqui que a faixa vira parede e teto. Devolve um objeto compartilhado: use na hora.
export function surfaceAt(distance, lane) {
  const f = ((distance % track.length) + track.length) % track.length / track.step;
  const i = Math.floor(f) % track.count, j = (i + 1) % track.count;
  let delta = track.roll[j] - track.roll[i];
  if (delta < -Math.PI) delta += Math.PI * 2;        // saída do tubo: o giro completo equivale a giro nenhum
  const roll = track.roll[i] + delta * (f - Math.floor(f)), rate = delta / track.step;
  const t = trackAt(distance);
  const side = TWIST_RADIUS * Math.sin(roll) + lane * Math.cos(roll);
  surface.x = t.x - t.tz * side;
  surface.y = t.y + TWIST_RADIUS * (1 - Math.cos(roll)) + lane * Math.sin(roll);
  surface.z = t.z + t.tx * side;
  surface.roll = roll;
  surface.heading = Math.atan2(-t.tx, -t.tz);
  // A estrada é uma hélice: quem anda nela aponta um pouco para o lado para onde ela gira, e sobe ou desce conforme a faixa.
  surface.twistYaw = Math.atan(TWIST_RADIUS * rate);
  surface.twistPitch = Math.atan(lane * rate);
  return surface;
}

// Depois de posar o carro: alinha o objeto com a estrada dentro do tubo. O quanto o carro está virado em relação
// à pista gira em volta do chão dele, não da vertical do mundo; senão, no teto, o volante pareceria invertido.
// O retrovisor olha para trás, e para ele a subida da hélice tem o sinal contrário (`climbSign`).
export function alignToTwist(object, racer, climbSign = 1) {
  if (!racer.twist) return;
  const relative = Math.atan2(Math.sin(racer.yaw - racer.twistHeading), Math.cos(racer.yaw - racer.twistHeading));
  object.rotation.y -= relative;
  object.rotateY(relative - racer.twistYaw);
  object.rotateX(racer.twistPitch * climbSign);
}

// Curvatura com sinal no ponto (1/m): positiva vira à direita.
export function turnAt(distance) {
  const { length, count, step, turn } = track;
  return turn[Math.floor((((distance % length) + length) % length) / step) % count];
}

// Normaliza uma diferença de distância para o intervalo [-L/2, L/2).
export function wrapDistance(d) {
  const L = track.length;
  return ((d % L) + L + L / 2) % L - L / 2;
}
