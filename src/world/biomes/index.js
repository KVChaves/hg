import { ALPS } from './alps.js';
import { AMUSEMENT_PARK } from './amusementPark.js';
import { BEACH } from './beach.js';
import { CANDY_LAND } from './candyLand.js';
import { COAL_MINE } from './coalMine.js';
import { DESERT } from './desert.js';
import { DINO_VALLEY } from './dinoValley.js';
import { FIRE_FACTORY } from './fireFactory.js';
import { HAUNTED_VILLAGE } from './hauntedVillage.js';
import { INFERNO } from './inferno.js';
import { KINGS_ROAD } from './kingsRoad.js';
import { NEON_TOKYO } from './neonTokyo.js';
import { PIRATE_PORT } from './piratePort.js';
import { SPACE } from './space.js';
import { STADIUM } from './stadium.js';
import { STORM_SWAMP } from './stormSwamp.js';
import { WIND_CANYON } from './windCanyon.js';
import { WINTER_MOUNTAIN } from './winterMountain.js';
import { WORLDS_END } from './worldsEnd.js';

// Para criar um bioma novo, basta um arquivo como estes e uma entrada aqui.
export const BIOMES = [DINO_VALLEY, HAUNTED_VILLAGE, FIRE_FACTORY, NEON_TOKYO, STADIUM, WINTER_MOUNTAIN, DESERT, BEACH, SPACE, WIND_CANYON, CANDY_LAND, STORM_SWAMP, KINGS_ROAD, PIRATE_PORT, COAL_MINE, ALPS, AMUSEMENT_PARK, WORLDS_END, INFERNO];

// Mapas que saíram do jogo: o histórico e as estatísticas ainda citam esses ids.
const RETIRED_NAMES = { jungle: 'SELVA', forest: 'FLORESTA', saltFlats: 'SALAR DO RECORDE' };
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

const shuffle = list => [...list].sort(() => Math.random() - 0.5);

// Opções da votação do próximo mapa: até `count` biomas sorteados. Nenhum volta à votação antes de todos terem sido
// oferecidos, ganhando ou não. Quando sobram menos que `count`, eles entram e o resto vem da rodada seguinte.
// O da corrida anterior (`played`) só aparece se for o que falta para fechar a rodada.
export function voteCandidates(played, count = 3) {
  const offered = loadOffered(), last = played.at(-1);
  const fresh = shuffle(BIOMES.filter(biome => !offered.includes(biome.id)))
    .sort((a, b) => (a.id === last) - (b.id === last));
  const picked = fresh.slice(0, count);
  if (picked.length === count) {
    saveOffered([...offered, ...picked.map(biome => biome.id)]);
    return picked;
  }
  // Rodada nova: para completar, prefere o que ainda não foi corrido neste campeonato.
  const rest = shuffle(BIOMES.filter(biome => !picked.includes(biome) && biome.id !== last))
    .sort((a, b) => played.includes(a.id) - played.includes(b.id));
  const options = [...picked, ...rest.slice(0, count - picked.length)];
  saveOffered(options.map(biome => biome.id));
  return shuffle(options);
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
