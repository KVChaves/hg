// Dano por parte do carro: o dano geral continua o da arma; o pneu leva mais.

export const PART_DAMAGE = {
  tire: { multiplier: 2, label: 'PNEU' },
  body: { multiplier: 1, label: null },
};

const BOT_TIRE_CHANCE = 0.2;

// `object` é a malha atingida.
export function partHit(object) {
  if (object.userData.side !== undefined) return PART_DAMAGE.tire;          // só as rodas têm `side`
  return PART_DAMAGE.body;
}

// Os bots não miram numa parte: sorteiam onde o tiro acertou.
export function rollPart() {
  const roll = Math.random();
  if (roll < BOT_TIRE_CHANCE) return PART_DAMAGE.tire;
  return PART_DAMAGE.body;
}
