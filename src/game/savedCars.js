import { savedLoadout } from './equipment.js';

// Carros que o jogador guardou na garagem: aparência, cabine e compras. Salvos no navegador.

const STORAGE_KEY = 'halfgrip.savedCars';
export const SAVED_CAR_SLOTS = 6;
export const CAR_NAME_LENGTH = 16;

export function loadSavedCars() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { /* sem armazenamento: começa vazio */ }
  const slots = Array.from({ length: SAVED_CAR_SLOTS }, (_, i) => (Array.isArray(saved) && saved[i]) || null);
  // Carro salvo numa versão antiga pode ter arma ou peça que saiu do jogo (equipment.savedLoadout).
  for (const slot of slots) if (slot) slot.equipment = savedLoadout(slot.equipment);
  return slots;
}

export function storeSavedCars(slots) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(slots)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}
