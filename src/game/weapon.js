import * as THREE from 'three';
import { damageOpponent } from './opponents.js';
import { damageAtDistance, DEFAULT_WEAPON, fireInterval, shakeAtDistance, stepSpin, WEAPON_TYPES } from './weaponTypes.js';
import { POWER_VALUES, shotDamage } from './weaponParts.js';
import { partHit } from './carParts.js';
import { groundHit } from '../world/track.js';

const DEFAULT_TRACER = 0xffe9a0;
const HIT_PART_TIME = 0.7;
const ROUND_PICKUP_AT = 0.5, OUT_OF_AMMO_NOTICE = 1, TRACER_LENGTH = 120, DRY_FIRE_INTERVAL = 0.35;
// Por quanto tempo (ms) um acerto direto ainda explica um abate: online, quem confirma é o navegador da vítima.
const BULLET_KILL_WINDOW = 2000;
// Recuo (type.kick): a cada tiro a mira salta, e só RECOIL_RETURN do salto volta sozinho. Essa parte fica em
// `weapon.kick`, somada à direção da cabeça (cabin.js). O resto vai para o próprio olhar (`onRecoil`), e o piloto
// corrige com o mouse. O tiro sai da câmera, então vai para onde a mira foi empurrada.
const RECOIL_RETURN = 0.6, KICK_VARIATION = 0.3, MAX_KICK_PITCH = 0.2, MAX_KICK_YAW = 0.08;
// Abertura da rajada (type.bloom): cada tiro soma `perShot` até `max`, e ela só fecha (`decay` por segundo) quando o
// piloto para de atirar, ou seja, passado o intervalo da arma mais esta folga. Assim não depende dos quadros por segundo.
const BLOOM_GRACE = 0.05;
const HEAT_GRACE = 0.15;                             // gatilho aquecido: passou disso sem atirar depois do intervalo, esfria

// `onIgnite(alvo, segundos)`: a flecha incendiária acertou um carro. `onGroundFire(ponto)`: caiu no asfalto
// (ponto de world/track.js groundHit). A granada que erra explode onde bate no chão.
// Peças da arma com efeito no momento (weaponParts `type.powers`) e as do carro chegam por:
//   damageScale(alvo)    bônus de dano do carro contra esse alvo (game/partPowers.js bulletFactor)
//   partFactor(parte, alvo)  multiplicador da parte atingida (o pneu de aço do alvo não leva o dobro)
//   isStill()            o carro está quase parado (bipé)
//   onLeech(pontos)      a munição sanguessuga curou; onMark(alvo, s) a marcadora marcou; onVeil(s) a fumígena soltou fumaça
export function createWeapon({ scene, camera, targets, extraTargets = () => [], shooter, canReload, onFired, onHit, onDamage = () => {}, onKill, onObstacleHit, onSplash = () => {}, onRecoil = () => {}, onIgnite = () => {}, onGroundFire = () => {},
  damageScale = () => 1, partFactor = part => part.multiplier, isStill = () => false, onLeech = () => {}, onMark = () => {}, onVeil = () => {} }) {
  const raycaster = new THREE.Raycaster();
  const aimOffset = new THREE.Vector2();
  const right = new THREE.Vector3();

  const tracer = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1), new THREE.MeshBasicMaterial({ color: DEFAULT_TRACER, fog: false }));
  tracer.visible = false;
  scene.add(tracer);
  let tracerTime = 0, bloom = 0, bloomHold = 0;
  const bulletHits = new WeakMap();                  // alvo → último acerto direto: distância (m) e quando foi
  // Estado das peças com efeito no momento. `heat`: tiros seguidos (gatilho aquecido); `fresh`: o próximo tiro é o
  // primeiro depois de recarregar; `rush`: segundos do gatilho defensivo; `brawl`: o próximo tiro vem depois de levar uma
  // batida; `focus`: alvo e tempo acertando ele; `corrosion`: alvo → acertos acumulados; `shotCount`: para o carregador misto.
  let heat = 0, fresh = false, quickReady = false, rush = 0, brawl = false, focus = { target: null, time: 0, lastHit: 0 }, shotCount = 0, burstLeft = 0, triggerWasHeld = false;
  const corrosion = new Map();

  const weapon = {
    type: WEAPON_TYPES[DEFAULT_WEAPON], ammo: 0, capacity: 0, reserve: 0, outOfAmmo: 0, cooldown: 0,
    isReloading: false, roundsToLoad: 0, roundProgress: 0, carryingRound: false,
    flash: 0, hitMarker: 0, hitPart: null, hitPartTime: 0, kills: 0, sinceShot: Infinity, spin: 0, shots: 0, landed: 0, dryFires: 0,   // `landed`: disparos que machucaram algum carro (mira)
    kick: { pitch: 0, yaw: 0 },
    spread: 0,                                       // abertura da rajada agora, para a mira dinâmica (ui/crosshair.js)
    burstMode: false,                                // seletor: rajada de 3 (verdadeiro) ou automático
  };
  const powers = () => weapon.type.powers ?? {};

  // `type` é a arma já montada com as peças (weaponParts.buildWeapon); `reserveFactor` é a melhoria de munição comprada.
  weapon.equip = (type, reserveFactor = 1) => {
    weapon.kick.pitch = weapon.kick.yaw = 0;
    // A arma começa descarregada: a primeira recarga é por conta do piloto.
    Object.assign(weapon, { type, ammo: 0, capacity: type.magazine, maxReserve: Math.ceil(type.reserve * reserveFactor), reserve: Math.ceil(type.reserve * reserveFactor), isReloading: false, carryingRound: false, roundProgress: 0, roundsToLoad: 0, cooldown: 0, flash: 0, hitMarker: 0, outOfAmmo: 0, kills: 0, sinceShot: Infinity, spin: 0 });
    raycaster.far = type.range;
    tracer.material.color.setHex(type.tracer ?? DEFAULT_TRACER);
    bloom = weapon.spread = 0;
    heat = rush = shotCount = burstLeft = 0;
    fresh = quickReady = brawl = false;
    focus = { target: null, time: 0, lastHit: 0 };
    corrosion.clear();
    weapon.burstMode = false;
  };

  // Arena: volta à vida com o pente cheio e a reserva no máximo.
  weapon.refill = () => {
    Object.assign(weapon, { ammo: weapon.capacity, reserve: weapon.maxReserve, isReloading: false, carryingRound: false, roundProgress: 0, roundsToLoad: 0 });
  };

  // Seletor (fuzis): alterna entre automático e rajada de 3. Devolve o modo novo, ou nulo se a arma não tem seletor.
  weapon.toggleFireMode = () => {
    if (!powers().selector) return null;
    weapon.burstMode = !weapon.burstMode;
    burstLeft = 0;
    return weapon.burstMode;
  };

  // Gatilho de bomba (o próximo tiro sai na hora) e gatilho de sangue (a arma recarrega na hora): qualquer abate do jogador.
  weapon.onKill = () => {
    const p = powers();
    if (p.killReady) weapon.cooldown = 0;
    if (p.bloodReload && weapon.reserve > 0 && weapon.ammo < weapon.capacity) {
      const amount = Math.min(weapon.capacity - weapon.ammo, weapon.reserve);
      weapon.ammo += amount;
      weapon.reserve -= amount;
      Object.assign(weapon, { isReloading: false, carryingRound: false, roundProgress: 0, roundsToLoad: 0 });
      fresh = Boolean(p.firstShot);
      quickReady = Boolean(p.quickDraw);
    }
  };
  // Gatilho defensivo: levar dano deixa a arma mais rápida por alguns segundos.
  weapon.onHurt = () => { if (powers().rush) rush = POWER_VALUES.rushTime; };
  // Alça de combate: depois de levar uma batida o próximo tiro sai mais forte.
  weapon.onRammed = () => { if (powers().brawl) brawl = true; };

  // Intervalo até o próximo tiro, com as peças que mexem nele agora.
  function nextInterval(type) {
    const p = powers();
    let interval = fireInterval(type, weapon.spin);
    if (p.heat) interval *= 1 - Math.min(POWER_VALUES.heatMax, heat * POWER_VALUES.heatStep);
    if (rush > 0) interval *= 1 - p.rush;
    if (weapon.burstMode) interval *= POWER_VALUES.burstInterval;
    if (quickReady) { interval *= p.quickDraw; quickReady = false; }
    return interval;
  }

  // Dano do tiro em `target` a `distance` metros, com a parte atingida e tudo que as peças somam agora.
  // `last`: é a última bala do pente (tambor final); `first`: primeira depois de recarregar.
  function shotOn(target, distance, part, { last, first }) {
    const p = powers(), now = performance.now() / 1000;
    let damage = shotDamage(weapon.type, distance) * partFactor(part, target) * damageScale(target);
    if (p.finalRound && last) damage *= p.finalRound;
    if (p.firstShot && first) damage *= 1 + p.firstShot;
    if (p.bipod && isStill()) damage *= 1 + p.bipod;
    if (p.brawl && brawl) damage *= 1 + p.brawl;
    if (p.focus) {
      if (focus.target !== target || now - focus.lastHit > 1) focus = { target, time: 0, lastHit: now };
      else focus.time += now - focus.lastHit;
      focus.lastHit = now;
      damage *= 1 + Math.min(POWER_VALUES.focusMax, focus.time * POWER_VALUES.focusRate);
    }
    if (p.corrode) {
      const stack = corrosion.get(target);
      const stacks = stack && now - stack.at <= POWER_VALUES.corrodeTime ? stack.stacks : 0;
      damage *= 1 + stacks * POWER_VALUES.corrodeStep;
      corrosion.set(target, { stacks: Math.min(POWER_VALUES.corrodeStacks, stacks + 1), at: now });
    }
    return damage;
  }

  // Acerto direto num carro: dano, efeitos da munição e o abate. Devolve se destruiu.
  function hitCar(target, hit, shot) {
    const p = powers(), part = partHit(hit.object, target.group.worldToLocal(hit.point.clone()));
    if (part.label) { weapon.hitPart = part.label; weapon.hitPartTime = HIT_PART_TIME; }
    bulletHits.set(target, { distance: hit.distance, at: performance.now() });
    onHit(target);
    const damage = shotOn(target, hit.distance, part, shot);
    if (p.leech) onLeech(p.leech);
    if (p.mark) onMark(target, p.mark);
    if (p.veil) onVeil(p.veil);
    const destroyed = damageOpponent(target, damage, shooter, shakeAtDistance(weapon.type, hit.distance), shot.ammo, true);
    if (target.shotDamage > 0) onDamage(target, target.shotDamage);
    if (destroyed) {
      onKill(target, 'shot');
      weapon.hitMarker = 0.4;
      return true;
    }
    return false;
  }

  weapon.setTracerColor = color => tracer.material.color.setHex(color ?? weapon.type.tracer ?? DEFAULT_TRACER);

  weapon.reload = () => {
    if (!canReload() || weapon.isReloading || weapon.ammo >= weapon.capacity) return;
    if (weapon.reserve <= 0) { weapon.outOfAmmo = OUT_OF_AMMO_NOTICE; return; }
    weapon.isReloading = true;
    weapon.roundsToLoad = Math.min(weapon.capacity - weapon.ammo, weapon.reserve);
    weapon.roundProgress = 0;
    weapon.carryingRound = false;
  };

  function showTracer(origin, direction, end) {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const start = origin.clone().addScaledVector(right, 0.35).addScaledVector(direction, 0.6);
    start.y -= 0.25;
    tracer.position.copy(start).lerp(end, 0.5);
    tracer.scale.z = start.distanceTo(end);
    tracer.lookAt(end);
    tracer.visible = true;
    tracerTime = 0.06;
    onFired(weapon.type.id, start, end);
  }

  // Lança-granadas: explode onde acertou e machuca quem estiver em volta, menos quanto mais longe.
  // Devolve se a explosão machucou algum carro (o alvo direto não conta, já contou como acerto).
  function explodeAt(point, direct) {
    const { radius, min } = weapon.type.splash;
    let hurt = false;
    onSplash(point);
    for (const target of [...targets.filter(t => !t.dead), ...extraTargets()]) {
      if (target === direct) continue;
      const distance = target.group.position.distanceTo(point);
      if (distance > radius) continue;
      const share = 1 - (1 - min) * distance / radius, amount = weapon.type.damage * share;
      if (target.isObstacle) { onObstacleHit(target, amount); continue; }
      hurt = true;
      // Munição de impacto: a explosão também balança quem ela pega, menos nas bordas.
      const destroyed = damageOpponent(target, amount, shooter, (weapon.type.shake ?? 0) * share, null, true);
      if (target.shotDamage > 0) onDamage(target, target.shotDamage);
      if (destroyed) { onKill(target, 'splash'); weapon.hitMarker = 0.4; }
    }
    return hurt;
  }

  weapon.fire = () => {
    if (weapon.cooldown > 0 || weapon.isReloading || shooter.effects.emp > 0) return;
    if (weapon.ammo <= 0) {
      if (weapon.reserve <= 0) {
        weapon.dryFires++;
        weapon.cooldown = DRY_FIRE_INTERVAL;
      }
      weapon.reload();
      return;
    }
    const { type } = weapon, p = powers();
    weapon.ammo--;
    shotCount++;
    const shot = { last: weapon.ammo === 0, first: fresh, ammo: p.mixed && shotCount % p.mixed === 0 ? 'ap' : type.ammo };
    fresh = false;
    heat++;
    weapon.cooldown = nextInterval(type);
    if (brawl) brawl = false;
    bloomHold = weapon.cooldown + BLOOM_GRACE;
    weapon.flash = 0.07;
    weapon.shots++;
    weapon.sinceShot = 0;

    aimOffset.set((Math.random() - 0.5) * 2 * bloom, (Math.random() - 0.5) * 2 * bloom);
    if (type.bloom) bloom = Math.min(type.bloom.max, bloom + type.bloom.perShot);
    weapon.spread = bloom;

    camera.updateMatrixWorld();
    raycaster.setFromCamera(aimOffset, camera);
    const { origin, direction } = raycaster.ray;
    // Chão e estruturas seguram a bala (world/shotBlock.js): o que estiver atrás deles não é atingido.
    const blocked = scene.shotBlock?.(origin, direction, type.range) ?? Infinity;
    const hits = raycaster.intersectObjects([...targets.filter(t => !t.dead), ...extraTargets()].map(t => t.group), true).filter(hit => hit.distance < blocked);
    let end = origin.clone().addScaledVector(direction, Math.min(type.range, TRACER_LENGTH, blocked)), landed = false;

    if (hits.length) {
      end = hits[0].point;
      weapon.hitMarker = 0.15;
      const target = hits[0].object.userData.opponent;
      if (target.isObstacle) {                      // obstáculos quebram a tiro e não contam como abate
        if (onObstacleHit(target, damageAtDistance(type, hits[0].distance))) weapon.hitMarker = 0.4;
      } else {
        landed = true;
        hitCar(target, hits[0], shot);
        // Munição que atravessa: segue até o próximo carro na mesma linha.
        const next = p.through && hits.find(hit => hit.object.userData.opponent !== target && !hit.object.userData.opponent.isObstacle);
        if (next) hitCar(next.object.userData.opponent, next, shot);
        if (type.ignite) onIgnite(target, type.ignite);   // munição brasa
      }
      if (type.burn && !target.isObstacle) onIgnite(target, type.burn);
      if (type.splash && explodeAt(end, target)) landed = true;
    } else if (blocked < Infinity) {
      // Bateu no chão ou numa parede: a granada explode ali e a flecha deixa fogo só se caiu no asfalto.
      if (type.splash && explodeAt(end, null)) landed = true;
      if (type.burn) { const ground = groundHit(origin, direction, blocked + 1); if (ground) onGroundFire(ground); }
    } else if (type.splash || type.burn) {
      const ground = groundHit(origin, direction, type.range);
      if (ground) {
        end = new THREE.Vector3(ground.x, ground.y, ground.z);
        if (type.splash && explodeAt(end, null)) landed = true;
        if (type.burn) onGroundFire(ground);
      }
    }
    if (landed) weapon.landed++;
    showTracer(origin, direction, end);
    addKick(type.kick, weapon.burstMode ? POWER_VALUES.burstKick : 1);
  };

  // De quantos metros saiu a bala que abateu `victim`; 0 se nenhum acerto direto recente explica o abate (mina,
  // explosão), mesmo que ele chegue como 'shot' do navegador da vítima.
  weapon.killDistance = victim => {
    const hit = bulletHits.get(victim);
    bulletHits.delete(victim);
    return hit && performance.now() - hit.at <= BULLET_KILL_WINDOW ? hit.distance : 0;
  };

  // O recuo vale para o próximo tiro: este já saiu.
  function addKick({ up, side }, scale = 1) {
    const { kick } = weapon;
    const rise = up * scale * (1 + (Math.random() - 0.5) * 2 * KICK_VARIATION), drift = (Math.random() - 0.5) * 2 * side * scale;
    kick.pitch = Math.min(MAX_KICK_PITCH, kick.pitch + rise * RECOIL_RETURN);
    kick.yaw = Math.max(-MAX_KICK_YAW, Math.min(MAX_KICK_YAW, kick.yaw + drift * RECOIL_RETURN));
    onRecoil(rise * (1 - RECOIL_RETURN), drift * (1 - RECOIL_RETURN));
  }

  // Ciclo de recarga: a mão pega no meio do ciclo e coloca na arma no fim.
  // Armas de balas soltas repetem o ciclo por bala; a submetralhadora troca o pente num ciclo só.
  function loadRounds(dt) {
    const { type } = weapon;
    weapon.roundProgress += dt / type.roundTime;
    const amount = type.reloadsWholeMagazine ? weapon.roundsToLoad : 1;

    if (!weapon.carryingRound && weapon.roundProgress >= ROUND_PICKUP_AT) {
      weapon.carryingRound = true;
      weapon.reserve -= amount;
    }
    if (weapon.roundProgress < 1) return;

    weapon.ammo += amount;
    weapon.roundsToLoad -= amount;
    weapon.roundProgress = 0;
    weapon.carryingRound = false;
    if (weapon.roundsToLoad > 0) return;
    weapon.isReloading = false;
    fresh = Boolean(powers().firstShot);             // primeiro tiro e saque rápido valem depois de cada recarga
    quickReady = Boolean(powers().quickDraw);
  }

  weapon.update = (dt, triggerHeld) => {
    weapon.cooldown -= dt;
    weapon.sinceShot += dt;
    weapon.flash -= dt;
    weapon.hitMarker -= dt;
    weapon.hitPartTime -= dt;
    weapon.outOfAmmo -= dt;
    rush = Math.max(0, rush - dt);
    if (weapon.sinceShot > fireInterval(weapon.type, weapon.spin) + HEAT_GRACE) heat = 0;   // parou de atirar: o gatilho esfria
    if (weapon.type.bloom && weapon.sinceShot > bloomHold) bloom = Math.max(0, bloom - weapon.type.bloom.decay * dt);
    weapon.spread = bloom;
    const settle = Math.exp(-weapon.type.kick.recover * dt);
    weapon.kick.pitch *= settle;
    weapon.kick.yaw *= settle;
    if (weapon.isReloading) loadRounds(dt);
    // Metralhadora: os canos só giram com o gatilho apertado e a arma pronta para atirar.
    weapon.spin = stepSpin(weapon.type, weapon.spin, triggerHeld && !weapon.isReloading && weapon.ammo > 0 && shooter.effects.emp <= 0, dt);
    if (!triggerHeld) burstLeft = 0;
    else if (!triggerWasHeld) burstLeft = POWER_VALUES.burstShots;   // seletor em rajada: cada aperto do gatilho solta 3 tiros
    triggerWasHeld = triggerHeld;
    if (weapon.type.automatic && triggerHeld && dt > 0 && (!weapon.burstMode || burstLeft > 0)) {
      const before = weapon.shots;
      weapon.fire();
      if (weapon.burstMode && weapon.shots > before) burstLeft--;
    }
    if (tracerTime > 0 && (tracerTime -= dt) <= 0) tracer.visible = false;
  };

  return weapon;
}
