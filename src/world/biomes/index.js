import { ALPS } from './alps.js';
import { BEACH } from './beach.js';
import { BOCAGE } from './bocage.js';
import { CANDY_LAND } from './candyLand.js';
import { COAL_MINE } from './coalMine.js';
import { D_DAY } from './dDay.js';
import { DESERT } from './desert.js';
import { DINO_VALLEY } from './dinoValley.js';
import { EL_ALAMEIN } from './elAlamein.js';
import { FIRE_FACTORY } from './fireFactory.js';
import { HAUNTED_VILLAGE } from './hauntedVillage.js';
import { KINGS_ROAD } from './kingsRoad.js';
import { NEON_TOKYO } from './neonTokyo.js';
import { PACIFIC_ISLAND } from './pacificIsland.js';
import { PIRATE_PORT } from './piratePort.js';
import { RUHR_DAM } from './ruhrDam.js';
import { SPACE } from './space.js';
import { STADIUM } from './stadium.js';
import { STALINGRAD } from './stalingrad.js';
import { STORM_SWAMP } from './stormSwamp.js';
import { WIND_CANYON } from './windCanyon.js';
import { WINTER_MOUNTAIN } from './winterMountain.js';
import { WORLDS_END } from './worldsEnd.js';

// Para criar um bioma novo, basta um arquivo como estes e uma entrada aqui.
export const BIOMES = [DINO_VALLEY, HAUNTED_VILLAGE, FIRE_FACTORY, NEON_TOKYO, STADIUM, WINTER_MOUNTAIN, DESERT, BEACH, SPACE, WIND_CANYON, CANDY_LAND, STORM_SWAMP, KINGS_ROAD, PIRATE_PORT, COAL_MINE, ALPS, WORLDS_END, EL_ALAMEIN, BOCAGE, RUHR_DAM, D_DAY, STALINGRAD, PACIFIC_ISLAND];

// Mapas que saíram do jogo: o histórico e as estatísticas ainda citam esses ids.
const RETIRED_NAMES = { jungle: 'SELVA', forest: 'FLORESTA', saltFlats: 'SALAR DO RECORDE', amusementPark: 'PARQUE DE DIVERSOES', inferno: 'INFERNO' };
export const biomeLabel = id => BIOMES.find(biome => biome.id === id)?.name ?? RETIRED_NAMES[id] ?? String(id || '-').toUpperCase();

// Mapas já oferecidos em votação na rodada atual. Fica salvo para valer entre partidas (campeonato é curto demais
// para passar por todos); no multiplayer vale o do admin, que é quem sorteia.
const OFFERED_KEY = 'halfgrip.offeredBiomes';
let offeredMemory = [];

function loadOffered() {
  try { offeredMemory = JSON.parse(localStorage.getItem(OFFERED_KEY) || '[]'); } catch { /* sem armazenamento: vale só nesta sessão */ }
  return offeredMemory;
}

function saveOffered(ids) {
  offeredMemory = ids;
  try { localStorage.setItem(OFFERED_KEY, JSON.stringify(ids)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}

// Fisher-Yates: todas as ordens têm a mesma chance.
function shuffle(list) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

// Votação do singleplayer (no multiplayer quem escolhe é o servidor, server/map_offer.py): até `count` biomas sorteados.
// Mapa já corrido na partida (`played`) não volta nela, e nenhum é oferecido de novo antes de todos terem sido.
export function voteCandidates(played, count = 3) {
  const offered = loadOffered(), available = BIOMES.filter(biome => !played.includes(biome.id));
  const picked = shuffle(available.filter(biome => !offered.includes(biome.id))).slice(0, count);
  const extra = shuffle(available.filter(biome => !picked.includes(biome))).slice(0, count - picked.length);
  const ids = [...picked, ...extra].map(biome => biome.id);
  const closed = extra.length && BIOMES.every(biome => offered.includes(biome.id) || picked.includes(biome));
  saveOffered(closed ? extra.map(biome => biome.id) : [...new Set([...offered, ...ids])]);
  return shuffle([...picked, ...extra]);
}

// Bioma da próxima corrida do campeonato: nenhum se repete até todos terem saído. Aí começa outra rodada
// (sem repetir o da corrida anterior logo em seguida). `played`: ids já corridos, em ordem; recebe o sorteado.
export function pickMatchBiome(played) {
  const cycle = played.slice(played.length - played.length % BIOMES.length), last = played.at(-1);
  let options = BIOMES.filter(biome => !cycle.includes(biome.id) && biome.id !== last);
  if (!options.length) options = BIOMES.filter(biome => !cycle.includes(biome.id));
  const biome = options[Math.floor(Math.random() * options.length)];
  played.push(biome.id);
  return biome;
}
