// Estatísticas do jogador numa corrida online (combate e as marcas do livro dos recordes): cada navegador conta as do próprio piloto e manda ao
// servidor no fim (aba ESTATÍSTICAS > COMBATE). A liderança não entra aqui: quem mede é o admin (onlineMatch).

export const KILL_CAUSES = ['shot', 'ram', 'fire', 'splash'];   // o resto conta como 'other'

export function createCombatStats({ weapon, car }) {
  let stats, streak, baseShots, baseLanded, lastDestroyed, placed, scored, airTime;

  function reset() {
    stats = { killStreak: 0, longestKill: 0, damage: 0, kills: 0, backKills: 0, deaths: 0, victims: {}, killers: {}, causes: {}, trapsPlaced: 0, trapsScored: 0, caught: 0, drift: 0, air: 0, topSpeed: 0, finishHealth: null };
    airTime = 0;
    streak = 0;                                      // abates seguidos sem morrer
    baseShots = weapon.shots;
    baseLanded = weapon.landed;
    lastDestroyed = car.destroyed;
    placed = new Set();                              // armadilhas que o jogador soltou nesta corrida
    scored = new Set();                              // dessas, as que já pegaram alguém
  }
  reset();

  const add = (table, key) => { table[key] = (table[key] ?? 0) + 1; };

  return {
    reset,
    // Toda destruição do carro conta como morte, até as sem autor (queda, obstáculo, raio).
    // `racing`: entre a largada e a minha chegada; `crossed`: já cruzei a linha final.
    update(dt, racing, crossed) {
      if (car.destroyed > lastDestroyed) { stats.deaths += car.destroyed - lastDestroyed; streak = 0; }
      lastDestroyed = car.destroyed;
      if (crossed && stats.finishHealth === null) stats.finishHealth = car.health;   // a vida no instante da chegada
      const driving = racing && car.wrecked <= 0 && car.sunk <= 0;
      if (driving) stats.topSpeed = Math.max(stats.topSpeed, Math.round(Math.abs(car.speed) * 3.6));
      if (driving && car.airborne) { airTime += dt; return; }
      if (driving) stats.air = Math.max(stats.air, Math.round(airTime * 100) / 100);   // só voo que termina em pouso
      airTime = 0;
    },
    dealt(amount) { stats.damage += amount; },
    drifted(seconds) { stats.drift = Math.max(stats.drift, Math.round(seconds * 100) / 100); },
    // `behind`: a vítima estava atrás do jogador (na pista) quando foi abatida. `distance`: de quantos metros saiu a
    // bala do abate (0 quando não foi um tiro direto).
    kill(victim, cause, behind = false, distance = 0) {
      stats.longestKill = Math.max(stats.longestKill, Math.round(distance));
      stats.kills++;
      stats.killStreak = Math.max(stats.killStreak, ++streak);
      if (behind) stats.backKills++;
      if (victim?.name) add(stats.victims, victim.name);
      add(stats.causes, KILL_CAUSES.includes(cause) ? cause : 'other');
    },
    killedBy(killer) {
      if (killer?.name && !killer.isPlayer) add(stats.killers, killer.name);
    },
    trapPlaced(id) {
      stats.trapsPlaced++;
      placed.add(id);
    },
    // Uma armadilha do jogador pegou alguém: conta uma vez por armadilha, por mais carros que ela pegue.
    trapScored(id) {
      if (!placed.has(id) || scored.has(id)) return;
      scored.add(id);
      stats.trapsScored++;
    },
    caughtInTrap() { stats.caught++; },
    snapshot: () => ({ ...stats, damage: Math.round(stats.damage), weapon: weapon.type.id, shots: Math.max(0, weapon.shots - baseShots), hits: Math.max(0, weapon.landed - baseLanded) }),
  };
}
