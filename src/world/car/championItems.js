import * as THREE from 'three';
import { sidePixel } from './carAtlas.js';
import { CAR_SHAPES } from './carShapes.js';

// Itens de campeão: cada season tem uma coroa comemorativa e uma faixa lateral próprias, liberadas só para quem a venceu.
// Cor, formato da coroa e desenho da faixa saem do número da season, então toda season nova já nasce com os dela.
// Na descrição do carro (`champCrown`, `champStripe`) vai o número da season; 0 é sem o item.

export const CHAMPION_SEASONS = 40;                  // quantas seasons a garagem sabe desenhar
export const CHAMPION_KEYS = ['champCrown', 'champStripe'];

const PALETTES = [
  { metal: 0xf0c030, light: 0xffe890, gem: 0xe84a40 },     // ouro e rubi
  { metal: 0xc8d4e4, light: 0xf8fcff, gem: 0x2a70e0 },     // prata e safira
  { metal: 0x30b060, light: 0xa8f0b8, gem: 0xf0d040 },     // esmeralda
  { metal: 0xc83038, light: 0xff8a80, gem: 0xf8f4e0 },     // carmim
  { metal: 0x7a48c8, light: 0xc8a0ff, gem: 0x40e0d0 },     // ametista
  { metal: 0xc87838, light: 0xffc080, gem: 0x38c0e0 },     // cobre
  { metal: 0x28a8c0, light: 0xa0f0ff, gem: 0xf06090 },     // turquesa
  { metal: 0x2c2c36, light: 0x8a8a9a, gem: 0xf0c030 },     // ônix
];
// `spikes` pontas de altura `tall`; `tip` é o que vai no alto de cada uma.
const CROWNS = [
  { spikes: 5, tall: 0.28, tip: null },
  { spikes: 4, tall: 0.38, tip: 'orb' },
  { spikes: 8, tall: 0.18, tip: null },
  { spikes: 3, tall: 0.44, tip: 'gem' },
  { spikes: 6, tall: 0.24, tip: 'orb' },
];
const STRIPES = ['checker', 'chevrons', 'diamonds', 'bars', 'zigzag', 'dots'];

export const championStyle = season => ({
  ...PALETTES[(season - 1) % PALETTES.length],
  crown: CROWNS[(season - 1) % CROWNS.length],
  stripe: STRIPES[(season - 1) % STRIPES.length],
});

// A mesma descrição só com os itens que o dono dela conquistou (`seasons`).
export function titledSpec(spec, seasons) {
  const clean = { ...spec };
  for (const key of CHAMPION_KEYS) if (!seasons.includes(clean[key])) clean[key] = 0;
  return clean;
}

const STORAGE_KEY = 'halfgrip.champions';
let champions = null;                                // [{ season, name }] como o servidor mandou da última vez

export function setChampions(list) {
  champions = list.map(({ season, name }) => ({ season, name }));
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(champions)); } catch { /* sem armazenamento: só não lembra */ }
}

// Seasons vencidas por `name`; sem servidor vale a última lista que ele mandou.
export function ownedSeasons(name) {
  if (!champions) {
    try { champions = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []; } catch { champions = []; }
  }
  const wanted = String(name ?? '').toLowerCase();
  return champions.filter(champion => champion.name.toLowerCase() === wanted && champion.season <= CHAMPION_SEASONS).map(champion => champion.season);
}

// Coroa comemorativa: bem menor que a do líder e grudada no teto, sem girar nem flutuar.
const RADIUS = 0.2, BAND = 0.11, SPIKE_SCALE = 0.65, SUNK = 0.03;

// Altura da lataria em (0, z). A coroa assenta no ponto mais baixo da base dela, para não sobrar vão onde o teto é curvo.
function roofHeight(geometry, z) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const heights = [-RADIUS, 0, RADIUS].map(dz => ray.set(new THREE.Vector3(0, 9, z + dz), down) ?? ray.intersectObject(mesh)[0]?.point.y);
  mesh.material.dispose();
  return Math.min(...heights.filter(y => y !== undefined));
}

export function createChampionCrown(season, model, body, roofTaken) {
  const { metal, light, gem, crown } = championStyle(season);
  const group = new THREE.Group(), geometries = [], materials = new Map();
  group.name = 'champCrown';                         // a coroa do líder esconde esta (world/leaderFlair.js)
  const material = color => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    return materials.get(color);
  };
  const add = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    mesh.raycast = () => {};                         // enfeite não conta como acerto no carro
    geometries.push(geometry);
    group.add(mesh);
  };
  add(new THREE.CylinderGeometry(RADIUS, RADIUS * 0.9, BAND, 10, 1, true), metal, 0, BAND / 2, 0);
  const tall = crown.tall * SPIKE_SCALE;
  for (let i = 0; i < crown.spikes; i++) {
    const a = Math.PI / 2 + i / crown.spikes * Math.PI * 2, x = Math.cos(a) * RADIUS * 0.92, z = Math.sin(a) * RADIUS * 0.92;
    add(new THREE.ConeGeometry(0.055, tall, 4), i % 2 ? light : metal, x, BAND + tall / 2, z);
    if (crown.tip) add(new THREE.BoxGeometry(0.055, 0.055, 0.055), crown.tip === 'gem' ? gem : light, x, BAND + tall, z);
  }
  add(new THREE.BoxGeometry(0.07, 0.07, 0.04), gem, 0, BAND / 2, RADIUS * 0.95);    // joia virada para trás

  const { open, greenhouse: { roofFront, roofRear, rear } } = CAR_SHAPES[model];
  // Conversível não tem teto: vai na tampa traseira. Com acessório no teto, na beirada da frente, que costuma ficar livre.
  const z = open ? rear.z + 0.35 : roofTaken ? roofFront.z + RADIUS : (roofFront.z + roofRear.z) / 2;
  group.position.set(0, roofHeight(body, z) - SUNK, z);
  return { group, dispose: () => { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); } };
}

// Desenho dentro da faixa: `u` corre ao longo dela e `v` de cima (0) para baixo, em pixels. Todos são simétricos,
// porque a mesma textura vale para os dois lados do carro.
export const STRIPE_MOTIFS = {
  checker: (u, v) => (Math.floor(u / 4) + Math.floor(v / 4)) % 2 === 0,
  chevrons: (u, v) => (u + Math.abs(v - 4)) % 12 < 5,
  diamonds: (u, v) => Math.abs(u % 12 - 6) + Math.abs(v - 4) <= 4,
  bars: u => u % 8 < 3,
  zigzag: (u, v) => Math.abs(v - 1 - Math.abs(u % 12 - 6)) < 2,
  dots: (u, v) => (u % 10 - 5) ** 2 + (v - 4) ** 2 <= 8,
};
const STRIPE_Y = 0.55, STRIPE_HALF = 5;

export function plotChampionStripe(r, season) {
  const { metal, light, gem, stripe } = championStyle(season);
  const [left, top] = sidePixel(2.15, STRIPE_Y), [right] = sidePixel(-2.15, STRIPE_Y);
  const from = Math.round(Math.min(left, right)), to = Math.round(Math.max(left, right)), y = Math.round(top) - STRIPE_HALF;
  r.rect(from, y - 2, to - from, STRIPE_HALF * 2 + 4, light);
  r.rect(from, y, to - from, STRIPE_HALF * 2, metal);
  for (let u = 0; u < to - from; u++) for (let v = 0; v < STRIPE_HALF * 2 - 1; v++) if (STRIPE_MOTIFS[stripe](u, v)) r.put(from + u, y + v, gem);
}
