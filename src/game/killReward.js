// Recompensa por abate, em pontos. Cada ponto devolve 10% do estoque inicial de munição, nitro e extintor.
// Pontos = sequência de abates sem morrer (1, 2, 3, 4, 5 e daí em diante 5) + bônus de situação do abate.
// Só o nitro ganha mais: +1 ponto a cada 100 m de distância até o líder.
// Além disso, cada abate dá um item do bagageiro, sorteado pela tabela ITEM_TABLE: os pontos escolhem a linha (o
// quanto o item é forte) e a distância até o líder escolhe a coluna (para que ele serve a quem está ali).

import { TRAP_TYPES } from './trapTypes.js';

const POINT_SHARE = 0.1;                            // fração do estoque inicial por ponto
const STREAK_POINTS_CAP = 5;                        // do penta kill em diante cada abate vale 5
const NITRO_METERS_PER_POINT = 100;
const BONUS = { blind: 1, ram: 2, air: 1, trap: 1 };   // às cegas, na pancada, no ar, com armadilha

export const nitroDistancePoints = gap => Math.floor(Math.max(0, gap) / NITRO_METERS_PER_POINT);

// `streak`: abates seguidos contando este; `cause`: 'ram' = pancada; `via`: 'trap' = explosão de armadilha;
// `blind` e `air`: o piloto estava cego / no ar quando abateu.
export function killPoints({ streak = 1, cause, via, blind = false, air = false }) {
  let points = Math.min(Math.max(streak, 1), STREAK_POINTS_CAP);
  if (blind) points += BONUS.blind;
  if (cause === 'ram') points += BONUS.ram;
  if (air) points += BONUS.air;
  if (via === 'trap') points += BONUS.trap;
  return points;
}

// Colunas: na frente (até FRONT_GAP m do líder), no meio (até MIDDLE_GAP) e atrás. Linhas: 1-2, 3-4 e 5 ou mais pontos.
const FRONT_GAP = 60, MIDDLE_GAP = 130;
const ITEM_TABLE = [
  [['oil', 'paint'], ['spikes', 'harpoon'], ['harpoon', 'cloak']],
  [['spikes', 'smoke', 'dynamite'], ['smoke', 'dynamite', 'net'], ['net', 'emp']],
  [['shield', 'dynamite'], ['barrier', 'shield', 'mine'], ['mine', 'shield', 'emp']],
];

// Item do abate, ou nulo. `slots`: o bagageiro de quem abateu. Fica de fora o item que já está no limite, o de largar
// na pista quando não há ninguém atrás (`someoneBehind`) e o de defesa para quem tem o Pacto de Sangue (`pact`). Se a
// célula ficar sem nada, vale a da coluna seguinte (mais atrás).
export function pickKillItem({ points, gap = 0, someoneBehind = true, pact = false, slots = [], random = Math.random }) {
  const row = ITEM_TABLE[points >= 5 ? 2 : points >= 3 ? 1 : 0];
  const allowed = id => {
    const type = TRAP_TYPES[id];
    if (pact && type.category === 'defense') return false;
    if (!someoneBehind && !type.powerup) return false;   // sem `powerup`: o item é largado atrás do carro
    return (slots.find(slot => slot.type.id === id)?.charges ?? 0) < type.maxCharges;
  };
  for (let column = gap <= FRONT_GAP ? 0 : gap <= MIDDLE_GAP ? 1 : 2; column < row.length; column++) {
    const options = row[column].filter(allowed);
    if (options.length) return TRAP_TYPES[options[Math.floor(random() * options.length)]];
  }
  return null;
}

// `supplies` é o que roadsideHelp.suppliesFor(piloto) devolve; `gap` é a distância (m) de quem abateu até o líder.
// Entrega os itens e devolve os nomes.
export function giveKillReward(supplies, { gap = 0, someoneBehind, pact, ...context }) {
  const points = killPoints(context), amount = points * POINT_SHARE;
  const nitro = (points + nitroDistancePoints(gap)) * POINT_SHARE;
  const percent = value => Math.round(value * 100);
  supplies.give.ammo({ amount });
  supplies.give.nitro({ amount: nitro });
  supplies.give.extinguisher({ amount });
  const type = pickKillItem({ points, gap, someoneBehind, pact, slots: supplies.slots() });
  if (type) supplies.give.trapOfType({ type });
  return [`MUNICAO ${percent(amount)}%`, `NITRO ${percent(nitro)}%`, `EXTINTOR ${percent(amount)}%`, ...(type ? [type.label] : [])];
}
