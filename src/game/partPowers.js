import { CAR_MAX_HP } from '../config.js';
import { wrapDistance } from '../world/track.js';
import { damageOpponent } from './opponents.js';
import { DRIFT_TRAIL, PYRE, TRAIL_FIRE } from './trapTypes.js';
import { RANGE_BANDS } from './weaponParts.js';

// Poderes das peças do carro do jogador (game/carUpgrades.js): o que depende do momento da corrida, como curar ao bater,
// queimar vida no nitro ou explodir ao ser destruído. Os números fixos das peças ficam em `car.parts`; aqui fica o estado
// (cargas, marcas, tempos de espera) e as regras. Só o carro deste navegador tem poderes: os bots não usam peças de carro
// e cada humano aplica os seus no próprio navegador. O dano que estes poderes causam passa por damageOpponent, que manda
// para o navegador de quem simula o alvo; por isso vale igual para bots, para este jogador e para os outros humanos.
//
// Vida: o jogador guarda a vida em fração (car.health); as peças falam em pontos (CAR_MAX_HP vezes a melhoria de vida).

const SECOND_WINDOW = 1;                             // tempo de espera de injeção por batida e ladrão de nitro (por alvo)
const STATIC_SPEED = 90 / 3.6, STATIC_STEER = 0.25, STATIC_RATE = 8;   // carga estática: em reta acima disso, +8 de dano por segundo
const DRIFT_ARM_TIME = 2, DRIFT_ARMED_TIME = 8;      // drift carregado: 2 s de drift arma a próxima batida por até 8 s
const DRIFT_BOOST_SHARE = 1, DRIFT_BOOST_MIN = 0.4;   // impulso de drift: o mesmo tempo derrapando (drift de menos de 0,4 s não conta)
const SCOPE_GLASS_DIST = 105;                        // Vidro de mira: o bônus de longe só vale além disto
const STUDS_REACH = 15, BACKFIRE_REACH = 15, BACKFIRE_LANE = 4, BACKFIRE_SHAKE = 1.4, BACKFIRE_MIN_NITRO = 0.3;
const FIRE_TRAIL_STEP = 10, DRIFT_FIRE_STEP = 3.4, FIRE_BEHIND = 5, DRIFT_FIRE_BEHIND = 1.5, DRIFT_FIRE_MIN_SPEED = 12;
const WHEEL_TRACK = 0.86;                            // o rastro do nitro e o do pneu de drift saem na linha das duas rodas
const EMERGENCY_AT = 0.2, LAST_BREATH_TIME = 3, LAST_BREATH_FLOOR = 0.01;
const CARAPACE_WAIT = 10, REGEN_WAIT = 15;
const COMBAT_NITRO_CHARGE = 1, COMBAT_NITRO_TIME = 3;   // segundos de nitro aberto para armar o bônus e quanto ele dura depois de fechar
const ACTIVE_GUARD_TIME = 3, ACTIVE_GUARD_WAIT = 10, IMPACT_GLASS_WAIT = 8;
const PREDATOR_TIME = 6, PREDATOR_STACKS = 3;
const MARTYR_REACH = 14, MARTYR_EDGE_SHARE = 0.4;
const BUTCHER_MAX = 0.2, BEHIND_PENALTY = 0.1;       // vidro carniceiro (teto); as miras pioram 10% no lado oposto
const BULLET_MARK_BONUS = 0.15;                      // marcador de colisão (tiros)
const SHOVE_SPEED_SHARE = 0.3, SHOVE_SHAKE = 2.2, SHOVE_BOT_SLOW = 0.7;
const CRASH_NITRO_PER_HP = 0.01;                     // carga reativa: cada ponto de dano levado vira 1% do tanque (vezes a fração da peça)
const SAW_SLOW = 0.8;                                // a serra freia o próprio carro (por segundo de contato)
const TRAP_MARK_TIME = 6, AMBUSH_TIME = 4, AMBUSH_REACH = 40, MIRROR_REACH = 40, CLOSE_REACH = 30, BURST_TIME = 1.5;   // alvo marcado, freio de emboscada, espelho, corpo a corpo, bote
const TRAP_CATCH_WAIT = 4;                           // emboscador: tempo entre uma recompensa e a outra
const EXECUTE_BELOW = 0.25;                           // carrasco: alvo com menos dessa fração de vida
const FLUSH_TIME = 0.25;                             // o dano contínuo (serra, pneus) sai em pacotes para não lotar a rede

export function createPartPowers({ car, race, traps, getWeapon, onDestroyed, onSelfDestroyed, onBlast, sendNitroDrain }) {
  const me = () => race.field[0];
  const maxHp = () => CAR_MAX_HP * car.armor;
  const parts = () => car.parts;
  let clock = 0, life = null;
  const trapMarks = new Map(), ambushMarks = new Map(), lastGaps = new Map();   // alvo → até quando está marcado; folga anterior de cada rival
  const bulletMarks = new Map();                     // alvo → instante até quando está marcado
  const cooldowns = new Map();                       // `${poder}:${netId}` → instante em que volta a valer
  const pending = new Map();                         // dano contínuo esperando para sair: alvo → { amount, cause }
  const grudges = new Set();                         // nomes de quem destruiu o jogador nesta partida (núcleo Rancor)
  let flushIn = FLUSH_TIME, wasNitro = false, nitroTime = 0, trailFrom = 0, driftFireFrom = 0, wasAlive = true, destroyedSeen = 0;

  // Estado de cada vida (zera quando o carro volta depois de destruído).
  const freshLife = () => ({ nearRival: false, trapAt: 0, activeLeft: 0, activeAt: 0, glassAt: 0, emergencyUsed: false, lastBreathUsed: false, lastBreathLeft: 0, carapaceAt: 0, hurtAt: clock, staticCharge: 0, driftTime: 0, driftArmedUntil: 0, predator: 0, predatorLeft: 0, combatLeft: 0 });

  const powers = {
    reset() {
      clock = 0;
      life = freshLife();
      bulletMarks.clear();
      trapMarks.clear();
      ambushMarks.clear();
      lastGaps.clear();
      cooldowns.clear();
      pending.clear();
      wasNitro = false;
      wasAlive = true;
      destroyedSeen = 0;
      car.nitroBoost = 1;
      car.driftBoost = 0;
    },
    resetMatch() { grudges.clear(); },
  };

  const alive = () => car.health > 0 && car.wrecked <= 0;

  // ---- vida

  powers.heal = hp => {
    if (hp <= 0 || !alive()) return;
    car.health = Math.min(1, car.health + hp * (parts().pact ? 2 : 1) / maxHp());
  };

  // Dano que o próprio carro se causa (combustão viva): não passa por escudo, imunidade nem blindagem e pode destruir.
  function hurtSelf(hp) {
    if (!alive() || car.done) return;
    car.health = Math.max(0, car.health - hp / maxHp());
    if (car.health <= 0) onSelfDestroyed();
  }

  // Dano que chega no carro (game/car.js damagePlayer), em fração da vida padrão, antes do escudo.
  powers.incoming = amount => {
    if (!life) powers.reset();
    const p = parts(), weapon = getWeapon();
    amount *= p.taken * (car.nitroActive ? p.nitroArmor : 1);
    if (weapon.isReloading) amount *= weapon.type.powers.reloadGuard ?? 1;   // placa de recarga
    if (life.lastBreathLeft > 0) return 0;
    if (p.carapace && clock >= life.carapaceAt) {
      amount *= 1 - p.carapace;
      life.carapaceAt = clock + CARAPACE_WAIT;
    }
    // Suspensão ativa: o golpe que a dispara passa inteiro; os seguintes, por alguns segundos, doem menos.
    if (p.activeGuard) {
      if (life.activeLeft > 0) amount *= 1 - p.activeGuard;
      else if (clock >= life.activeAt) {
        life.activeLeft = ACTIVE_GUARD_TIME;
        life.activeAt = clock + ACTIVE_GUARD_WAIT;
      }
    }
    life.hurtAt = clock;
    weapon.onHurt?.();
    return amount;
  };

  // Só bala (tiro de bot ou de outro jogador), antes das placas: o vidro de impacto corta a primeira de tempos em tempos.
  powers.bulletTaken = amount => {
    if (!life) powers.reset();
    const p = parts();
    if (p.closeGuard && life.nearRival) amount *= 1 - p.closeGuard;
    const cut = p.impactGlass;
    if (!cut || car.invulnerable > 0 || clock < life.glassAt) return amount;
    life.glassAt = clock + IMPACT_GLASS_WAIT;
    return amount * (1 - cut);
  };

  // Vida depois de um golpe: o Último Suspiro segura o carro na primeira vez que ele cai abaixo do limite.
  powers.settle = (before, after) => {
    if (!life) powers.reset();
    const limit = parts().lastBreath;
    if (limit && !life.lastBreathUsed && before >= limit && after < limit) {
      life.lastBreathUsed = true;
      life.lastBreathLeft = LAST_BREATH_TIME;
      after = Math.max(after, LAST_BREATH_FLOOR);
    }
    // Descarga de reação: a vida que de fato saiu (em pontos) devolve nitro.
    const lost = (before - Math.max(0, after)) * maxHp();
    if (parts().nitroRefund && lost > 0) car.nitro = Math.min(1, car.nitro + lost * parts().nitroRefund);
    return after;
  };

  // ---- dano causado

  function racePosition(target) {
    const p = parts();
    if (!p.aheadPower && !p.behindPower) return 1;
    const ahead = target.dist > me().dist;
    if (p.aheadPower) return ahead ? 1 + p.aheadPower : 1 - BEHIND_PENALTY;
    return ahead ? 1 - BEHIND_PENALTY : 1 + p.behindPower;
  }

  // Multiplicador de todo dano que o jogador causa em `target` (tiros, batidas e poderes).
  powers.dealtFactor = target => {
    const p = parts();
    let factor = p.dealt * (life?.combatLeft > 0 ? p.nitroPower : 1) * racePosition(target);
    if (p.predator) factor *= 1 + p.predator * life.predator;
    if (p.deathPower) factor *= 1 + Math.min(BUTCHER_MAX, p.deathPower * car.destroyed);
    if (p.leaderPower && target.name === race.order[0]?.name) factor *= 1 + p.leaderPower;
    if (p.grudge && grudges.has(target.name)) factor *= 1 + p.grudge;
    return factor;
  };

  // Só para os tiros: soma a marca do para-choque marcador.
  powers.bulletFactor = target => powers.dealtFactor(target) * ((bulletMarks.get(target) ?? 0) > clock ? 1 + BULLET_MARK_BONUS : 1) * shotBonus(target);

  // Bônus só dos tiros, que dependem da situação: vácuo, drift, distância, armadilha, emboscada e vida do alvo.
  function shotBonus(target) {
    const p = parts();
    let bonus = 1;
    if (p.slipPower && car.slipstream > 0) bonus += p.slipPower;
    if (p.driftPower && car.drifting) bonus += p.driftPower;
    if (p.farPower || p.nearPower) {
      const distance = Math.hypot(target.x - car.x, target.z - car.z);
      // Só o Vidro de mira tem farPower positivo; o desconto do Vidro de duelo continua no limite da faixa longa.
      if (distance > (p.farPower > 0 ? SCOPE_GLASS_DIST : RANGE_BANDS.long)) bonus += p.farPower;
      else if (distance < RANGE_BANDS.short) bonus += p.nearPower;
    }
    if (p.trapMark && (trapMarks.get(target) ?? 0) > clock) bonus += p.trapMark;
    if (p.ambushPower && (ambushMarks.get(target) ?? 0) > clock) bonus += p.ambushPower;
    if (p.mirrorPower) {
      const gap = wrapDistance(target.dist - me().dist);
      if (gap < 0 && gap > -MIRROR_REACH) bonus += p.mirrorPower;
    }
    if (p.closePower) bonus += life.nearRival ? p.closePower : -p.closeLonely;
    if (p.executePower && target.maxHp > 0 && target.hp / target.maxHp < EXECUTE_BELOW) bonus += p.executePower;
    return bonus;
  }

  powers.veil = seconds => { car.effects.veil = Math.max(car.effects.veil, seconds); };

  // Dano dos poderes em outro carro (serra, pneus, estouro, explosão). Abate conta para o jogador. `scaled`: soma os
  // bônus de dano causado do jogador (falso quando o valor já vem com eles, ou para o que só volta, como os espinhos).
  function strike(target, amount, cause, shake = 0, scaled = true) {
    if (amount <= 0 || target === me()) return;
    if (damageOpponent(target, amount * (scaled ? powers.dealtFactor(target) : 1), me(), shake, 'power')) onDestroyed(target, me(), cause);
  }
  function addPending(target, amount, cause) {
    const entry = pending.get(target) ?? { amount: 0, cause };
    entry.amount += amount;
    pending.set(target, entry);
  }
  function flush() {
    for (const [target, { amount, cause }] of pending) strike(target, amount, cause);
    pending.clear();
  }

  const ready = (name, target) => (cooldowns.get(`${name}:${target.netId}`) ?? 0) <= clock;
  const wait = (name, target) => cooldowns.set(`${name}:${target.netId}`, clock + SECOND_WINDOW);

  // ---- batidas (game/collisions.js)

  // Batida forte em `other` com `damage` pontos de dano base: devolve o multiplicador e o dano extra que o jogador causa.
  // Gasta as cargas (estática, drift carregado).
  powers.ramDealt = (other, damage) => {
    if (!life) powers.reset();
    const p = parts();
    let factor = powers.dealtFactor(other), flat = 0;
    if (p.driftRam && life.driftArmedUntil > clock) {
      factor *= 1 + p.driftRam;
      life.driftArmedUntil = 0;
    }
    if (p.staticCharge && life.staticCharge > 0) {
      flat += life.staticCharge;
      life.staticCharge = 0;
    }
    return { factor, flat: flat * powers.dealtFactor(other) };
  };

  // Batida que o jogador leva: o multiplicador do dano dele e quanto volta para quem bateu (espinhos reativos).
  powers.ramTaken = damage => {
    const thorns = parts().thorns;
    return { factor: 1 - thorns, reflect: damage * thorns };
  };
  // Dano de batida pronto (já com os bônus) ou que só volta para quem bateu (espinhos reativos).
  powers.hit = (other, amount) => strike(other, amount, 'ram', 0, false);

  // Depois da batida: cura, nitro, marca e empurrão. `dealt`/`taken` em pontos; `front`: bateu com o bico; `striker`: veio mais rápido.
  powers.afterRam = (other, { dealt, taken, striker, front }) => {
    const p = parts();
    if (p.ramHeal && dealt > 0) powers.heal(dealt * p.ramHeal);
    if (p.ramNitro && ready('injection', other)) {
      wait('injection', other);
      car.nitro = Math.min(1, car.nitro + p.ramNitro);
    }
    if (p.nitroSteal && ready('thief', other)) {
      wait('thief', other);
      const stolen = other.remote ? p.nitroSteal : Math.min(other.nitro ?? 0, p.nitroSteal);
      if (other.remote) sendNitroDrain(other, p.nitroSteal);
      else other.nitro = Math.max(0, (other.nitro ?? 0) - stolen);
      car.nitro = Math.min(1, car.nitro + stolen);
    }
    if (p.crashNitro && taken > 0) car.nitro = Math.min(1, car.nitro + taken * p.crashNitro * CRASH_NITRO_PER_HP);
    if (p.ramMark) bulletMarks.set(other, clock + p.ramMark);
    if (p.shove && striker && front) shove(other);
  };

  // Empurrador: o alvo é arremessado e perde velocidade; o jogador ganha parte dela.
  function shove(other) {
    if (!ready('shove', other)) return;
    wait('shove', other);
    const fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw), speed = Math.max(0, other.v ?? 0);
    car.vx += fx * speed * SHOVE_SPEED_SHARE;
    car.vz += fz * speed * SHOVE_SPEED_SHARE;
    if (!other.remote) other.v = speed * SHOVE_BOT_SLOW;
    damageOpponent(other, 1, me(), SHOVE_SHAKE, 'power');   // o balanço viaja junto com um toque de dano (quem simula aplica)
  }

  // Contato enquanto os carros se encostam (a cada quadro). `side`: encostou com a lateral do carro do jogador.
  powers.contact = (other, { side }, dt) => {
    const saw = parts().saw;
    if (!saw || !side || other.dead > 0) return;
    addPending(other, saw * dt, 'ram');
    const slow = Math.exp(-SAW_SLOW * dt);
    car.vx *= slow;
    car.vz *= slow;
  };

  // ---- quadro a quadro

  function newLife() {
    life = freshLife();
    car.nitroBoost = 1;
    car.driftBoost = 0;
  }

  function onDeath() {
    const p = parts();
    if (p.martyr) explodeMartyr(p.martyr);
    life.staticCharge = 0;
  }

  function explodeMartyr(power) {
    onBlast(car.x, car.y + 1, car.z);
    for (const racer of race.field) {
      if (racer === me() || racer.dead > 0) continue;
      const distance = Math.hypot(racer.x - car.x, racer.z - car.z);
      if (distance <= MARTYR_REACH) strike(racer, power * (1 - (1 - MARTYR_EDGE_SHARE) * distance / MARTYR_REACH), 'splash', 1);
    }
    traps.burnGround(race.playerDist, car.lateral, null, me(), PYRE);
  }

  function racersNear(reach, filter = () => true) {
    return race.field.filter(racer => racer !== me() && racer.dead <= 0 && Math.hypot(racer.x - car.x, racer.z - car.z) <= reach && filter(racer));
  }

  function updateNitro(dt) {
    const p = parts();
    if (car.nitroActive) {
      nitroTime += dt;
      if (p.nitroPower > 1 && nitroTime >= COMBAT_NITRO_CHARGE) life.combatLeft = COMBAT_NITRO_TIME;
      if (p.burnNitro && car.nitro <= 0) hurtSelf(p.burnNitro * dt);
      if (p.nitroHeal && car.health < 1) powers.heal(p.nitroHeal * dt);
      if (p.nitroFire && race.playerDist - trailFrom >= FIRE_TRAIL_STEP) {
        trailFrom = race.playerDist;
        for (const side of [-1, 1]) traps.burnGround(race.playerDist - FIRE_BEHIND, car.lateral + side * WHEEL_TRACK, null, me(), TRAIL_FIRE);
      }
    } else {
      life.combatLeft = Math.max(0, life.combatLeft - dt);   // a mão sai do registro para atirar: o bônus tem de sobrar
      trailFrom = race.playerDist;
      if (wasNitro && p.backfire && nitroTime >= BACKFIRE_MIN_NITRO) backfire(p.backfire);
      if (wasNitro && p.nitroAmmo && nitroTime >= BACKFIRE_MIN_NITRO) refillFromReserve(p.nitroAmmo);
      nitroTime = 0;
    }
    wasNitro = car.nitroActive;
    if (p.emergencyNitro && !life.emergencyUsed && car.health < EMERGENCY_AT) {
      life.emergencyUsed = true;
      car.nitro = Math.min(1, car.nitro + p.emergencyNitro);
    }
  }

  // Descarga de pente: passa parte do pente da reserva para a arma, sem a animação de recarga.
  function refillFromReserve(share) {
    const weapon = getWeapon();
    if (weapon.isReloading || weapon.reserve <= 0 || weapon.ammo >= weapon.capacity) return;
    loadRounds(Math.ceil(weapon.capacity * share));
  }

  function loadRounds(count) {
    const weapon = getWeapon();
    if (weapon.isReloading || weapon.reserve <= 0 || weapon.ammo >= weapon.capacity) return;
    const amount = Math.min(weapon.capacity - weapon.ammo, weapon.reserve, count);
    weapon.ammo += amount;
    weapon.reserve -= amount;
  }

  function backfire(power) {
    const behind = racersNear(BACKFIRE_REACH, racer => {
      const gap = wrapDistance(racer.dist - me().dist);
      return gap < 0 && Math.abs(racer.lane - me().lane) < BACKFIRE_LANE;
    });
    onBlast(car.x + Math.sin(car.yaw) * 2.6, car.y + 0.5, car.z + Math.cos(car.yaw) * 2.6, 0.5);
    for (const racer of behind) strike(racer, power, 'splash', BACKFIRE_SHAKE);
  }

  function updateDrift(dt) {
    const p = parts();
    if (car.drifting) {
      life.driftTime += dt;
      if (p.driftNitro) car.nitro = Math.min(1, car.nitro + p.driftNitro * dt);
      if (p.driftRam && life.driftTime >= DRIFT_ARM_TIME) life.driftArmedUntil = clock + DRIFT_ARMED_TIME;
      if (p.studs) for (const racer of racersNear(STUDS_REACH)) addPending(racer, p.studs * dt, 'ram');
      if (p.driftFire && Math.abs(car.speed) > DRIFT_FIRE_MIN_SPEED && Math.abs(race.playerDist - driftFireFrom) >= DRIFT_FIRE_STEP) {
        driftFireFrom = race.playerDist;
        for (const side of [-1, 1]) traps.burnGround(race.playerDist - DRIFT_FIRE_BEHIND, car.lateral + side * WHEEL_TRACK, null, me(), DRIFT_TRAIL);   // faixa contínua atrás de cada roda, como o rastro do pneu
      }
      return;
    }
    driftFireFrom = race.playerDist;
    if (p.driftBoost && life.driftTime >= DRIFT_BOOST_MIN) car.driftBoost = Math.min(p.driftBoost, life.driftTime * DRIFT_BOOST_SHARE);
    life.driftTime = 0;
  }

  // Quem está perto (corpo a corpo) e quem acabou de ultrapassar o jogador (freio de emboscada).
  function trackRivals() {
    const p = parts();
    if (!p.closePower && !p.closeGuard && !p.ambushPower) return;
    let near = false;
    for (const racer of race.field) {
      if (racer === me() || racer.dead > 0) continue;
      if (Math.hypot(racer.x - car.x, racer.z - car.z) <= CLOSE_REACH) near = true;
      if (!p.ambushPower) continue;
      const gap = wrapDistance(racer.dist - me().dist), before = lastGaps.get(racer);
      if (before !== undefined && before < 0 && gap >= 0 && gap < AMBUSH_REACH) ambushMarks.set(racer, clock + AMBUSH_TIME);
      lastGaps.set(racer, gap);
    }
    life.nearRival = near;
  }

  function updateStatic(dt) {
    const p = parts();
    if (!p.staticCharge || car.drifting || car.airborne) return;
    if (car.speed > STATIC_SPEED && Math.abs(car.steer) < STATIC_STEER) life.staticCharge = Math.min(p.staticCharge, life.staticCharge + STATIC_RATE * dt);
  }

  powers.update = dt => {
    if (!life) powers.reset();
    if (dt <= 0) return;
    clock += dt;
    const living = alive();
    if (wasAlive && !living && car.health <= 0) onDeath();
    if (car.destroyed !== destroyedSeen && living) {   // voltou depois de destruído: vida nova
      destroyedSeen = car.destroyed;
      newLife();
    }
    wasAlive = living;
    life.lastBreathLeft = Math.max(0, life.lastBreathLeft - dt);
    life.predatorLeft = Math.max(0, life.predatorLeft - dt);
    life.activeLeft = Math.max(0, life.activeLeft - dt);
    if (life.predatorLeft <= 0) life.predator = 0;
    car.nitroBoost = (1 + parts().predator * life.predator) * (parts().nitroBurst && car.nitroActive && nitroTime < BURST_TIME ? 1 + parts().nitroBurst : 1);
    if (!living || !race.started) { wasNitro = false; return; }

    updateNitro(dt);
    updateDrift(dt);
    updateStatic(dt);
    trackRivals();
    const p = parts();
    if (p.regen && clock - life.hurtAt >= REGEN_WAIT) powers.heal(p.regen * dt);
    if (p.parasite && car.slipstream > 0) powers.heal(p.parasite * car.slipstream * dt);
    if ((flushIn -= dt) <= 0) {
      flushIn = FLUSH_TIME;
      flush();
    }
  };

  // Abate do jogador (qualquer causa).
  powers.onKill = () => {
    if (!life) powers.reset();
    const p = parts();
    if (p.predator) {
      life.predator = Math.min(PREDATOR_STACKS, life.predator + 1);
      life.predatorLeft = PREDATOR_TIME;
    }
    if (p.killHeal) powers.heal(p.killHeal * maxHp());
    if (p.killAmmo) refillFromReserve(p.killAmmo);
  };

  // Um carro caiu numa armadilha do jogador (main.js announceTrapCatch): o Emboscador devolve nitro e vida.
  powers.onTrapCatch = racer => {
    const p = parts();
    if (!alive()) return;
    if (p.trapMark && racer) trapMarks.set(racer, clock + TRAP_MARK_TIME);
    if (!p.trapNitro || clock < life.trapAt) return;
    life.trapAt = clock + TRAP_CATCH_WAIT;
    car.nitro = Math.min(1, car.nitro + p.trapNitro);
    powers.heal(p.trapHeal);
  };

  // O jogador soltou uma armadilha (main.js onPlaced): o Armadilheiro devolve um tiro da reserva.
  powers.onTrapPlaced = () => { if (parts().trapAmmo && alive()) loadRounds(parts().trapAmmo); };

  // Quem destruiu o jogador (para o núcleo Rancor).
  powers.onDestroyedBy = killer => { if (killer?.name && !killer.isPlayer) grudges.add(killer.name); };

  // Visão prejudicada: quem tem o visor de caçador vê as marcas.
  powers.huntsInDark = () => Boolean(parts().hunterSight);

  // Estado das peças para o HUD (main.js powerStatus): cada um vira um símbolo (ui/powerIcons.js), com `value` no canto.
  powers.status = () => {
    const p = parts(), badges = [];
    if (!life || !alive()) return badges;
    const add = (icon, color, value) => badges.push({ icon, color, value });
    if (life.lastBreathLeft > 0) add('heart', '#ff8a8a', life.lastBreathLeft.toFixed(1));
    if (p.burnNitro && car.nitroActive && car.nitro <= 0) add('flame', '#ff5030');
    if (life.combatLeft > 0) add('flame', '#ffb030', life.combatLeft.toFixed(1));
    if (p.staticCharge && life.staticCharge >= 1) add('bolt', '#a8d8ff', Math.round(life.staticCharge));
    if (p.driftRam && life.driftArmedUntil > clock) add('drift', '#ffd060');
    if (car.driftBoost > 0) add('boost', '#30f0ff');
    if (life.activeLeft > 0) add('spring', '#9ad0a0', life.activeLeft.toFixed(1));
    if (p.impactGlass && clock >= life.glassAt) add('glass', '#a8d8ff');
    if (life.predator > 0) add('claws', '#ff9a40', life.predator);
    if (car.effects.veil > 0) add('smoke', '#c8c0b0');
    if (p.carapace && clock >= life.carapaceAt) add('shell', '#9ad0a0');
    return badges;
  };

  return powers;
}
