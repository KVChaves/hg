import * as THREE from 'three';
import { PROJECT } from './carAtlas.js';
import { CAR_SHAPES, finOutline, SPOILER_FINS } from './carShapes.js';

// Carroceria de poucos polígonos, compartilhada por todos os carros.

// Alturas relativas à tampa traseira de uma carroceria padrão; `decks` soma a diferença de cada modelo.
const DECK_Y = 1.0;
const SPOILERS = {
  lip: { z0: 2.06, z1: 2.3, y: 1.05, thickness: 0.05, halfWidth: 0.78, postX: 0.5, postBase: 1.0 },
  duck: { z0: 1.9, z1: 2.3, y: 1.04, thickness: 0.09, halfWidth: 0.82 },
  wing: { z0: 2.0, z1: 2.3, y: 1.16, thickness: 0.05, halfWidth: 0.82, postX: 0.58, postBase: 1.0 },
  twin: { z0: 2.0, z1: 2.32, y: 1.14, thickness: 0.04, halfWidth: 0.84, postX: 0.58, postBase: 1.0, secondBlade: 0.14 },
  gt: { z0: 1.96, z1: 2.36, y: 1.36, thickness: 0.06, halfWidth: 0.92, postX: 0.6, postBase: 1.0 },
};

function createBuilder() {
  const positions = [], uvs = [];

  function triangle(a, b, c, project) {
    for (const v of [a, b, c]) {
      positions.push(...v);
      uvs.push(...project(v));
    }
  }
  function quad(a, b, c, d, project) {
    triangle(a, b, c, project);
    triangle(a, c, d, project);
  }
  function build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return geometry;
  }
  return { triangle, quad, build };
}

// Acrescenta estações nas bordas do cockpit aberto, para o tampo poder ser recortado ali.
function splitAt(stations, cuts) {
  const out = [...stations];
  for (const z of cuts) {
    const next = out.findIndex(station => station.z > z);
    if (next <= 0 || out[next - 1].z === z) continue;
    const a = out[next - 1], b = out[next], t = (z - a.z) / (b.z - a.z);
    out.splice(next, 0, Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * t])));
  }
  return out;
}

function addLowerBody({ quad }, baseStations, open) {
  const stations = open ? splitAt(baseStations, [open.z0, open.z1]) : baseStations;
  for (let i = 0; i + 1 < stations.length; i++) {
    const s0 = stations[i], s1 = stations[i + 1];
    for (const side of [-1, 1]) {
      quad([side * s0.floorWidth, s0.floor, s0.z], [side * s1.floorWidth, s1.floor, s1.z],
        [side * s1.beltWidth, s1.belt, s1.z], [side * s0.beltWidth, s0.belt, s0.z], PROJECT.side);
    }
    if (open && s0.z >= open.z0 && s1.z <= open.z1) {     // cockpit aberto: sobram só as bordas
      for (const side of [-1, 1]) {
        quad([side * open.halfWidth, s0.belt, s0.z], [side * s0.beltWidth, s0.belt, s0.z],
          [side * s1.beltWidth, s1.belt, s1.z], [side * open.halfWidth, s1.belt, s1.z], PROJECT.top);
      }
      continue;
    }
    quad([-s0.beltWidth, s0.belt, s0.z], [s0.beltWidth, s0.belt, s0.z],
      [s1.beltWidth, s1.belt, s1.z], [-s1.beltWidth, s1.belt, s1.z], PROJECT.top);
  }
  const cap = ({ z, floor, belt, floorWidth, beltWidth }, project) => quad(
    [-floorWidth, floor, z], [floorWidth, floor, z], [beltWidth, belt, z], [-beltWidth, belt, z], project,
  );
  cap(stations[0], PROJECT.front);
  cap(stations[stations.length - 1], PROJECT.rear);
}

function addGreenhouse({ triangle, quad }, { front, roofFront, roofRear, rear }, dome) {
  const point = (side, p) => [side * p.width, p.y, p.z];
  const profile = [front, roofFront, ...dome, roofRear, rear];

  for (let i = 0; i + 1 < profile.length; i++) {
    quad(point(-1, profile[i]), point(1, profile[i]), point(1, profile[i + 1]), point(-1, profile[i + 1]), PROJECT.top);
  }
  for (const side of [-1, 1]) {
    for (let i = 1; i + 1 < profile.length; i++) triangle(point(side, front), point(side, profile[i]), point(side, profile[i + 1]), PROJECT.side);
  }
}

function addBox({ quad }, x0, x1, y0, y1, z0, z1) {
  const c = (x, y, z) => [x, y, z];
  const faces = [
    [c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)],
    [c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)],
    [c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x0, y0, z1), c(x0, y1, z1), c(x0, y1, z0)],
    [c(x1, y0, z0), c(x1, y0, z1), c(x1, y1, z1), c(x1, y1, z0)],
  ];
  for (const [a, b, d, e] of faces) quad(a, b, d, e, PROJECT.solid);
}

// Volume arredondado ao longo de z: seção de oito lados, com os chanfros de cima pintados como tampo.
function addPod({ quad }, x, sections) {
  const ring = ([z, y0, y1, w]) => {
    const h = y1 - y0;
    return [[-0.6, 0], [0.6, 0], [1, 0.28], [1, 0.68], [0.55, 1], [-0.55, 1], [-1, 0.68], [-1, 0.28]].map(([u, v]) => [x + u * w, y0 + v * h, z]);
  };
  const faces = [PROJECT.side, PROJECT.side, PROJECT.side, PROJECT.top, PROJECT.top, PROJECT.top, PROJECT.side, PROJECT.side];
  const rings = sections.map(ring);
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = 0; k < 8; k++) quad(a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k], faces[k]);
  }
  for (const [r, project] of [[rings[0], PROJECT.front], [rings.at(-1), PROJECT.rear]]) {
    for (const [a, b, c, d] of [[0, 1, 2, 7], [7, 2, 3, 6], [6, 3, 4, 5]]) quad(r[a], r[b], r[c], r[d], project);
  }
}

// Barbatana: o perfil com espessura, inclinado para fora a partir da base. Usa a cor do aerofólio.
function addFin({ triangle, quad }, side, model, fin) {
  const { profile, base } = finOutline(model, fin), { x, thickness, lean } = fin;
  const at = ([z, y], offset) => [side * (x + (y - base) * lean + offset), y, z];
  const faces = THREE.ShapeUtils.triangulateShape(profile.map(([z, y]) => new THREE.Vector2(z, y)), []);
  for (const offset of [-thickness / 2, thickness / 2]) {
    for (const [a, b, c] of faces) triangle(at(profile[a], offset), at(profile[b], offset), at(profile[c], offset), PROJECT.solid);
  }
  profile.forEach((point, i) => {
    const next = profile[(i + 1) % profile.length];
    quad(at(point, -thickness / 2), at(next, -thickness / 2), at(next, thickness / 2), at(point, thickness / 2), PROJECT.solid);
  });
}

export function createSpoilerGeometry(kind, model) {
  const builder = createBuilder();
  if (SPOILER_FINS[kind]) for (const side of [-1, 1]) addFin(builder, side, model, SPOILER_FINS[kind]);
  if (!SPOILERS[kind]) return builder.build();       // barbatanas e foguetes (carMounts.js) não têm lâmina
  const { z0, z1, y: baseY, thickness, halfWidth, postX, postBase, secondBlade } = SPOILERS[kind];
  const lift = CAR_SHAPES[model].beltAt(2.1) - DECK_Y, y = baseY + lift;
  addBox(builder, -halfWidth, halfWidth, y, y + thickness, z0, z1);
  if (secondBlade) addBox(builder, -halfWidth, halfWidth, y + secondBlade, y + secondBlade + thickness, z0 + 0.04, z1 - 0.04);
  if (postX) {
    for (const side of [-1, 1]) {
      addBox(builder, side * postX - 0.05, side * postX + 0.05, postBase + lift, y + (secondBlade ?? 0), z0 + 0.08, z0 + 0.22);
    }
  }
  return builder.build();
}

export function createBodyGeometry(model = 'coupe') {
  const builder = createBuilder(), { stations, greenhouse, pods, open, dome } = CAR_SHAPES[model];
  addLowerBody(builder, stations, open);
  if (!open) addGreenhouse(builder, greenhouse, dome);
  for (const { x, sections } of pods) for (const side of x ? [-1, 1] : [1]) addPod(builder, side * x, sections);
  return builder.build();
}
