import * as THREE from 'three';
import { CAR_MAX_HP, TRACK_WIDTH } from '../config.js';
import { track, trackAt, wrapDistance } from '../world/track.js';
import { crashDamage } from './car.js';
import { damageOpponent } from './opponents.js';
import { createModel, shapes } from '../world/meshKit.js';

// Raios da tempestade elétrica (bioma com `lightning`). De tempos em tempos um raio mira um carro: aparece no chão,
// à frente dele, um círculo azul que vai se enchendo; quando enche, o raio cai. Quem estiver dentro leva dano, perde
// velocidade, roda e fica sem nitro por uns segundos (pane elétrica). Dá para ver e desviar: o alvo fica onde o
// carro vai estar se seguir reto, então basta trocar de faixa ou frear. Entre um raio e outro o céu pisca sozinho.
//
// `shell: true` (mapas da Segunda Guerra) troca o raio por artilharia: círculo vermelho, granada caindo do céu e explosão,
// sem pane elétrica nem clarão no céu. `zone`: só cai nesse trecho da pista (track.zones), como a crista da barragem.
//
// `strafe` (metros, só com `shell` e `zone`): em vez da granada, um caça em rasante metralha uma faixa desse comprimento, ao
// longo da pista, com `radius` de meia largura. O aviso é a faixa no chão; o caça passa por cima na hora dos tiros.
//
// `config` (do bioma): interval [mín, máx] segundos entre raios, warning (segundos de aviso), radius (m),
// damage (fração da vida), emp (segundos sem nitro). Online cada navegador mira o próprio carro, na mesma frequência
// para todos; o admin mira também os bots, como os pontos de perigo, num sorteio à parte que não alivia os raios dele.

const ROAD_LIMIT = TRACK_WIDTH / 2 - 1.2, AIM_SPREAD = 2.2;
const HIT_SLOWDOWN = 0.55, HIT_SPIN = 2.4, PLAYER_SHARE = 0.55;
const BOT_DODGE_CHANCE = 0.6, BOT_DODGE_SIGHT = 70, BOT_DODGE_CLEARANCE = 2.6;
const BOLT_TIME = 0.28, BOLT_HEIGHT = 60, BOLT_SEGMENTS = 9, BOLT_JITTER = 2.4, FLASH_RANGE = 260;
const SKY_FLASH_EVERY = [4, 9], FLASH_DECAY = 7;
const THUNDER_DELAY = [0.4, 2.2], THUNDER_NEAR = 40;   // o trovão do relâmpago do céu chega depois do clarão
const SKY_THUNDER = ['thunderFar', 'thunderRoll'];
const SHELL_COLOR = 0xff3a1a, BLAST_TIME = 0.75, SHELL_FALL = 0.45, SHELL_FROM = 70;
const PLANE_LEAD = 0.55, PLANE_SPEED = 170, PLANE_HEIGHT = 9, PUFFS = 12, PUFF_DELAY = 0.025;   // o caça aparece PLANE_LEAD s antes dos tiros
const RING_COLOR = 0x70d8ff, BOLT_COLOR = 0xe8f4ff, PILLAR_HEIGHT = 26;

const between = ([low, high]) => low + Math.random() * (high - low);
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function createLightning({ scene, race, car, isAuthority, onSound, onPlayerHit }) {
  let config = null, wait = 0, botWait = 0, skyWait = 0, flash = 0;
  const strikes = [], thunders = [];                 // thunders: trovões esperando a hora de tocar
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();

  function groundPoint(dist, lane) {
    const t = trackAt(dist);
    return { x: t.x - t.tz * lane, y: t.y, z: t.z + t.tx * lane, slope: t.slope, yaw: Math.atan2(-t.tx, -t.tz) };
  }

  // Caça com o nariz para -z (o sentido da corrida, no giro do aviso).
  function createPlane() {
    return createModel()
      .add(0x5a6a4a, shapes.cyl(0.75, 0.25, 7, 7), { rx: -Math.PI / 2 })
      .add(0x4a5a3e, shapes.box(11, 0.22, 1.9), { z: -1 })
      .add(0x4a5a3e, shapes.box(4, 0.18, 1), { z: 3 })
      .add(0x4a5a3e, shapes.box(0.18, 1.6, 1.1), { y: 0.8, z: 3 })
      .add(0x9ac0d0, shapes.box(0.8, 0.7, 1.6), { y: 0.7, z: -0.4 })
      .add(0xc82a20, shapes.cyl(0.7, 0.7, 0.26, 10), { x: 3.8, z: -1 })
      .add(0xc82a20, shapes.cyl(0.7, 0.7, 0.26, 10), { x: -3.8, z: -1 })
      .add(0xffe070, shapes.box(0.2, 0.2, 1.6), { x: 2, z: -2.6 }, { glow: true })
      .add(0xffe070, shapes.box(0.2, 0.2, 1.6), { x: -2, z: -2.6 }, { glow: true }).group();
  }

  // Rajada no chão: colunas de terra subindo uma depois da outra, no rumo do caça.
  function createPuffs(at) {
    const group = new THREE.Group(), puffs = [];
    group.position.set(at.x, at.y, at.z);
    group.rotation.set(Math.atan(at.slope), at.yaw, 0, 'YXZ');
    for (let i = 0; i < PUFFS; i++) {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.6, 5), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xc8ac78 : 0xffd060, fog: false, transparent: true }));
      mesh.position.set((i % 2 ? 1 : -1) * config.radius * 0.55, 0, config.strafe * (0.5 - i / (PUFFS - 1)));
      group.add(mesh);
      puffs.push(mesh);
    }
    group.userData.update = t => puffs.forEach((mesh, i) => {
      const k = Math.max(0, Math.min(1, (t - i * PUFF_DELAY) / 0.4));
      mesh.visible = k > 0 && k < 1;
      mesh.scale.y = 0.2 + k * 1.2;
      mesh.position.y = k * 1.6;
      mesh.material.opacity = 1 - k * k;
    });
    scene.add(group);
    return group;
  }

  // Círculo de aviso no chão: a borda pisca e o disco de dentro cresce até a borda quando o raio cai.
  function createMarker(dist, lane, radius) {
    const at = groundPoint(dist, lane), group = new THREE.Group();
    group.position.set(at.x, at.y + 0.12, at.z);
    group.rotation.order = 'YXZ';
    group.rotation.set(Math.atan(at.slope), at.yaw, 0);
    const extra = { color: config.shell ? SHELL_COLOR : RING_COLOR, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide };
    const { strafe } = config;
    const ringGeometry = strafe ? new THREE.PlaneGeometry(radius * 2, strafe) : new THREE.RingGeometry(radius - 0.9, radius, 24);
    ringGeometry.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({ ...extra, opacity: 0.9 }));
    const discGeometry = strafe ? new THREE.PlaneGeometry(radius * 1.4, strafe * 0.94) : new THREE.CircleGeometry(radius, 24);
    discGeometry.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(discGeometry, new THREE.MeshBasicMaterial({ ...extra, opacity: 0.35 }));
    disc.position.y = 0.02;
    // Coluna de luz em cima do círculo: deitado no chão ele some de longe, a coluna se vê da cabine.
    const pillarGeometry = new THREE.CylinderGeometry(radius * 0.35, radius * 0.9, PILLAR_HEIGHT, 8, 1, true);
    pillarGeometry.translate(0, PILLAR_HEIGHT / 2, strafe ? strafe / 2 : 0);   // no rasante, na ponta por onde os tiros entram
    const pillar = new THREE.Mesh(pillarGeometry, new THREE.MeshBasicMaterial({ ...extra, opacity: 0.1 }));
    group.add(ring, disc, pillar);
    const shell = strafe ? createPlane() : config.shell ? new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 6).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0x2a2a26, fog: false })) : null;
    if (shell) { shell.visible = false; group.add(shell); }
    scene.add(group);
    return { group, ring, disc, pillar, shell, at };
  }

  // Explosão da granada: bola de fogo que cresce, fumaça subindo e terra voando.
  function createBlast(at) {
    const group = new THREE.Group(), pieces = [];
    group.position.set(at.x, at.y, at.z);
    const add = (geometry, color, vx, vy, vz, grow) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, fog: false, transparent: true }));
      mesh.position.y = 0.8;
      group.add(mesh);
      pieces.push({ mesh, vx, vy, vz, grow });
    };
    const radius = config.radius;
    add(new THREE.IcosahedronGeometry(radius * 0.7, 1), 0xff7a20, 0, 2, 0, 1);
    add(new THREE.IcosahedronGeometry(radius * 0.45, 1), 0xffe080, 0, 3, 0, 1);
    for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(radius * 0.35, 0), 0x3a342e, between([-4, 4]), between([5, 11]), between([-4, 4]), 1.6);
    for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(0.4, 0.4, 0.4), i % 2 ? 0x6a5638 : 0x2e2820, between([-11, 11]), between([8, 18]), between([-11, 11]), 0);
    group.userData.update = t => {
      const k = Math.min(1, t / BLAST_TIME);
      for (const { mesh, vx, vy, vz, grow } of pieces) {
        mesh.position.set(vx * t, Math.max(0, 0.8 + vy * t - (grow ? 0 : 14 * t * t)), vz * t);
        mesh.scale.setScalar(grow ? 0.4 + grow * Math.sqrt(k) : 1);
        mesh.material.opacity = 1 - k * k;
      }
    };
    scene.add(group);
    return group;
  }

  const inZone = dist => (config.strafe ? zoneHolds(dist - config.strafe / 2) && zoneHolds(dist + config.strafe / 2) : zoneHolds(dist));
  const zoneHolds = dist => {
    if (!config.zone) return true;
    const zone = track.zones[config.zone];
    return Boolean(zone) && ((dist - zone.start) % track.length + track.length) % track.length < zone.length;
  };

  // Raio em zigue-zague do céu até o centro do círculo, com um galho.
  function createBolt(at) {
    const group = new THREE.Group(), material = new THREE.MeshBasicMaterial({ color: BOLT_COLOR, fog: false });
    const addSegment = (from, to, width) => {
      direction.subVectors(to, from);
      const length = direction.length();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, length, width), material);
      mesh.position.addVectors(from, to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(up, direction.normalize());
      group.add(mesh);
    };
    let previous = new THREE.Vector3(at.x + between([-6, 6]), at.y + BOLT_HEIGHT, at.z + between([-6, 6]));
    for (let k = 1; k <= BOLT_SEGMENTS; k++) {
      const u = k / BOLT_SEGMENTS, jitter = k === BOLT_SEGMENTS ? 0 : BOLT_JITTER;
      const next = new THREE.Vector3(
        previous.x + (at.x - previous.x) / (BOLT_SEGMENTS - k + 1) + between([-jitter, jitter]),
        at.y + BOLT_HEIGHT * (1 - u),
        previous.z + (at.z - previous.z) / (BOLT_SEGMENTS - k + 1) + between([-jitter, jitter]),
      );
      addSegment(previous, next, 0.55 - u * 0.2);
      if (k === 4) {
        const tip = next.clone().add(new THREE.Vector3(between([-9, 9]), -12, between([-9, 9])));
        addSegment(next, tip, 0.25);
      }
      previous = next;
    }
    scene.add(group);
    return group;
  }

  function disposeGroup(group) {
    scene.remove(group);
    group.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
  }

  // Quem pode ser alvo neste navegador: o próprio jogador e, sendo a autoridade, os bots.
  function candidates() {
    const list = [];
    for (const racer of race.field) {
      if (racer.remote || racer.dead > 0) continue;
      if (racer.isPlayer ? car.wrecked > 0 || car.sunk > 0 : !isAuthority()) continue;
      list.push(racer);
    }
    return list;
  }

  function aimAt(target) {
    const ahead = Math.max(0, target.v) * config.warning;
    const dist = target.dist + ahead, lane = clamp(target.lane + between([-AIM_SPREAD, AIM_SPREAD]), ROAD_LIMIT);
    const index = Math.floor((((dist % track.length) + track.length) % track.length) / track.step) % track.count;
    if (!inZone(dist)) return false;
    if (track.enclosed[index] || track.gap[index] || track.roll[index]) return false;   // dentro do túnel, no vão ou no tubo não cai raio
    strikes.push({ dist, lane, t: 0, marker: createMarker(dist, lane, config.radius), bolt: null });
    warnBots(dist, lane);
    return true;
  }

  // Os bots que vêm vindo às vezes percebem o círculo e desviam.
  function warnBots(dist, lane) {
    if (!isAuthority()) return;
    for (const racer of race.field) {
      if (racer.isPlayer || racer.remote || racer.dead > 0) continue;
      const behind = wrapDistance(dist - racer.dist);
      if (behind < 0 || behind > BOT_DODGE_SIGHT || Math.abs(racer.lane - lane) > config.radius + 1) continue;
      if (Math.random() > BOT_DODGE_CHANCE) continue;
      const side = racer.lane >= lane ? 1 : -1;
      let target = lane + side * (config.radius + BOT_DODGE_CLEARANCE);
      if (Math.abs(target) > ROAD_LIMIT) target = lane - side * (config.radius + BOT_DODGE_CLEARANCE);
      racer.laneTarget = clamp(target, ROAD_LIMIT);
      racer.laneHold = config.warning + 0.5;
    }
  }

  function strike(s) {
    s.bolt = config.strafe ? createPuffs(s.marker.at) : config.shell ? createBlast(s.marker.at) : createBolt(s.marker.at);
    const { at } = s.marker, distance = Math.hypot(at.x - car.x, at.z - car.z);
    if (config.strafe) { onSound('ricochet', at.x, at.z, 1); onSound('bulletHit2', at.x, at.z, 1); }
    else if (config.shell) onSound('dynamite', at.x, at.z, 1);
    else {
      flash = Math.max(flash, 1 - Math.min(1, distance / FLASH_RANGE) * 0.7);
      onSound('emp', at.x, at.z, 1);
      onSound('thunderClose', at.x, at.z, 1);
    }
    for (const racer of race.field) {
      if (racer.remote || racer.dead > 0) continue;
      if (!racer.isPlayer && !isAuthority()) continue;
      if (Math.abs(wrapDistance(racer.dist - s.dist)) > (config.strafe ? config.strafe / 2 : config.radius + 1) || Math.abs(racer.lane - s.lane) > config.radius) continue;
      const spin = (Math.random() < 0.5 ? -1 : 1) * HIT_SPIN;
      if (racer.isPlayer) {
        if (car.airborne || car.sunk > 0 || car.wrecked > 0) continue;
        crashDamage(car, config.damage);
        car.vx *= HIT_SLOWDOWN;
        car.vz *= HIT_SLOWDOWN;
        car.spin += spin;
        if (config.emp) {
          car.effects.emp = Math.max(car.effects.emp, config.emp);
          car.effects.shock = Math.max(car.effects.shock, config.emp);
        }
        onPlayerHit(config);
      } else {
        damageOpponent(racer, config.damage * CAR_MAX_HP, null);
        racer.v *= HIT_SLOWDOWN;
        racer.spin += spin;
        if (config.emp) {
          racer.effects.emp = Math.max(racer.effects.emp, config.emp);
          racer.effects.shock = Math.max(racer.effects.shock, config.emp);
        }
      }
    }
  }

  // O caça vem de trás, passa pelo começo da faixa na hora dos tiros e some lá na frente.
  function flyPlane(s) {
    const since = s.t - config.warning, plane = s.marker.shell;
    plane.visible = since > -PLANE_LEAD;
    plane.position.set(0, PLANE_HEIGHT + Math.max(0, since) * 14, config.strafe / 2 - since * PLANE_SPEED);
  }

  const pickOne = list => list[Math.floor(Math.random() * list.length)];

  // Dois sorteios: o do próprio carro é igual em todos os navegadores; o dos bots (só o admin tem candidatos) é mais
  // espaçado, para eles continuarem levando a mesma parte que no offline.
  function strikeOnline(dt) {
    const list = candidates();
    if ((wait -= dt) <= 0) {
      const player = list.find(racer => racer.isPlayer);
      wait = player && aimAt(player) ? between(config.interval) : 0.8;
    }
    if ((botWait -= dt) <= 0) {
      const bot = pickOne(list.filter(racer => !racer.isPlayer));
      botWait = bot && aimAt(bot) ? between(config.interval) / (1 - PLAYER_SHARE) : 0.8;
    }
  }

  function reset() {
    for (const s of strikes) {
      disposeGroup(s.marker.group);
      if (s.bolt) disposeGroup(s.bolt);
    }
    strikes.length = 0;
    thunders.length = 0;
    wait = config ? between(config.interval) + 3 : 0;
    botWait = config ? between(config.interval) + 3 : 0;
    skyWait = between(SKY_FLASH_EVERY);
    flash = 0;
  }

  return {
    // Chamado a cada corrida com o `lightning` do bioma (nulo desliga).
    configure(next) {
      config = next ?? null;
      reset();
    },
    reset,
    // Clarão do céu, de 0 a 1: main.js clareia a neblina e a cabine com ele.
    get flash() { return flash * (0.75 + Math.random() * 0.25); },
    update(dt) {
      flash *= Math.exp(-FLASH_DECAY * dt);
      if (!config || dt <= 0) return;
      for (let n = thunders.length - 1; n >= 0; n--) {
        const thunder = thunders[n];
        if ((thunder.delay -= dt) > 0) continue;
        onSound(thunder.name, thunder.x, thunder.z, 0.6);
        thunders.splice(n, 1);
      }
      if (race.started && !race.finished) {
        if (race.online) strikeOnline(dt);
        else if ((wait -= dt) <= 0) {
          const list = candidates(), player = list.find(racer => racer.isPlayer), bots = list.filter(racer => !racer.isPlayer);
          const target = player && (Math.random() < PLAYER_SHARE || !bots.length) ? player : pickOne(bots);
          wait = target && aimAt(target) ? between(config.interval) : 0.8;
        }
      }
      if ((skyWait -= dt) <= 0) {                    // relâmpago distante, sem raio na pista
        skyWait = between(SKY_FLASH_EVERY);
        if (!config.shell) flash = Math.max(flash, 0.35 + Math.random() * 0.3);   // na guerra é só o canhão ao longe
        thunders.push({ delay: between(THUNDER_DELAY), name: SKY_THUNDER[Math.floor(Math.random() * SKY_THUNDER.length)], x: car.x + between([-THUNDER_NEAR, THUNDER_NEAR]), z: car.z + between([-THUNDER_NEAR, THUNDER_NEAR]) });
      }
      for (let n = strikes.length - 1; n >= 0; n--) {
        const s = strikes[n];
        s.t += dt;
        if (s.t < config.warning) {
          const progress = s.t / config.warning;
          s.marker.disc.scale.setScalar(Math.max(0.05, progress));
          s.marker.ring.material.opacity = 0.45 + 0.55 * (Math.floor(s.t * (6 + progress * 14)) % 2);
          s.marker.pillar.material.opacity = 0.08 + progress * 0.32;
          if (config.strafe) flyPlane(s);
          else if (s.marker.shell) {
            const left = (config.warning - s.t) / SHELL_FALL;
            s.marker.shell.visible = left < 1;
            s.marker.shell.position.y = SHELL_FROM * left + 1.3;
          }
          continue;
        }
        if (!s.bolt) strike(s);
        const since = s.t - config.warning, life = config.shell ? BLAST_TIME : BOLT_TIME;
        if (config.shell) { s.bolt.userData.update(since); s.marker.ring.visible = false; if (config.strafe) flyPlane(s); else s.marker.shell.visible = false; }
        else s.bolt.visible = Math.floor(s.t * 30) % 3 !== 0;
        s.marker.disc.material.opacity = Math.max(0, 0.6 * (1 - since / life));
        s.marker.pillar.visible = false;
        if (since >= life) {
          disposeGroup(s.marker.group);
          disposeGroup(s.bolt);
          strikes.splice(n, 1);
        }
      }
    },
  };
}
