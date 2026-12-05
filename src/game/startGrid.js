import { TRACK_WIDTH } from '../config.js';
import { track } from '../world/track.js';

// Posições de largada: usadas pela corrida (race.js) e pelas marcas pintadas no asfalto (world/roadside.js).
const GRID_ROW_GAP = 16, GRID_STAGGER = 7;           // metros entre as filas e entre os dois carros de uma fila
export const gridDistance = slot => track.length - 8 - (slot >> 1) * GRID_ROW_GAP - (slot & 1) * GRID_STAGGER;
export const gridLane = slot => (slot & 1 ? 1 : -1) * TRACK_WIDTH * 0.27;   // duas filas, uma de cada lado do centro
