// Dano causado (estatística e recorde). Quem mede é o navegador que simula o carro atingido, o único que sabe o que de fato
// saiu (escudo, placas, peças): car.js e opponents.js avisam aqui e o main.js credita ao atacante.
let listener = () => {};
export const onDamageDealt = handler => { listener = handler; };

// `raw`: dano que chegou ao carro; `through`: a parte que passou do escudo; `before` e `after`: a vida antes e depois,
// e `lost`: quanto ela cairia sem piso. O que o escudo segurou conta; o que passaria da vida que restava, não.
export function reportDamage(victim, attacker, { raw, through, before, after, lost }) {
  if (!attacker || attacker === victim) return;
  const share = lost > 0 ? Math.min(1, Math.max(0, before - Math.max(0, after)) / lost) : 0;
  const amount = raw - through + through * share;
  if (amount > 0) listener(victim, attacker, amount);
}
