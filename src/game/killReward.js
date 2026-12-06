// Recompensa por abate, em pontos. Cada ponto devolve 10% do estoque inicial de munição, nitro e extintor.
// Pontos = sequência de abates sem morrer (1, 2, 3, 4, 5 e daí em diante 5) + bônus de situação do abate.
// Só o nitro ganha mais: +1 ponto a cada 100 m de distância até o líder.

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

// `supplies` é o que roadsideHelp.suppliesFor(piloto) devolve; `gap` é a distância (m) de quem abateu até o líder.
// Entrega os itens e devolve os nomes.
export function giveKillReward(supplies, { gap = 0, ...context }) {
  const points = killPoints(context), amount = points * POINT_SHARE;
  const nitro = (points + nitroDistancePoints(gap)) * POINT_SHARE;
  const percent = value => Math.round(value * 100);
  supplies.give.ammo({ amount });
  supplies.give.nitro({ amount: nitro });
  supplies.give.extinguisher({ amount });
  return [`MUNICAO ${percent(amount)}%`, `NITRO ${percent(nitro)}%`, `EXTINTOR ${percent(amount)}%`];
}
