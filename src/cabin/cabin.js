import { poseFlippingCar } from '../game/carFlip.js';
import { poseRig } from '../game/carRoll.js';
import * as THREE from 'three';
import { gradientMap } from '../art/recolor.js';
import { colorRamp } from '../art/shade.js';
import { BLUE_NITRO, EYE, VIEW, WINDOW_VIEW } from '../config.js';
import { createCharmPendulum } from './charmPendulum.js';
import { createDashboard } from './dashboard.js';
import { EXTINGUISHER_TRIGGER } from './extinguisherTank.js';
import { createHandoff } from './handoff.js';
import { DEPTH, LAYOUT, useLayout } from './layout.js';
import { saveLoadout } from './loadout.js';
import { createMirror } from './mirror.js';
import { createScoreboard } from './scoreboard.js';
import { PARTS } from './parts/index.js';
import { buildShell, isShellMaterial, setShellAmbient, setShellTint } from './shell/shell.js';
import { HALF_HEIGHT } from './sprite.js';
import { Sprite } from './sprite.js';
import { CABIN_STYLES, DEFAULT_CABIN_STYLE } from './styles.js';
import { alignToTwist } from '../world/track.js';
import { createWindshieldCracks } from './windshieldCracks.js';
import { createWindshieldEffects } from './windshieldEffects.js';

const STEER_VISUAL = 1.4;
const REBUILDS = new Set(['style', 'sides']);       // peças que remontam a cabine em vez de virar sprite
const KNOB_SMOOTHING = 0.25;

const resolveImage = image => (typeof image === 'function' ? image() : image);
const tinted = (image, color) => {
  const source = resolveImage(image);
  return color === null || typeof source === 'string' ? source : gradientMap(source, color);
};
// `base` é o tom médio da pintura do estilo: a cor escolhida dividida por ele vira o fator que multiplica a cabine.
const channels = color => [color >> 16 & 255, color >> 8 & 255, color & 255];
const cabinTint = (color, base) => {
  if (color === null) return [1, 1, 1];
  const baseChannels = channels(base);
  return channels(color).map((channel, i) => Math.max(0.15, Math.min(3.5, channel / baseChannels[i])));
};

// Solta da GPU tudo o que um grupo desenha (geometria, material e texturas).
function disposeGroup(group) {
  group.traverse(object => {
    object.geometry?.dispose();
    if (!object.material) return;
    object.material.map?.dispose();
    object.material.alphaMap?.dispose();
    object.material.dispose();
  });
}

// Pneu furado: uma batida a cada FLAT_METERS_PER_BUMP metros, com altura (m) e balanço do bico (rad) máximos a partir de
// FLAT_FULL_SPEED m/s; nos últimos FLAT_FADE segundos do efeito a batida vai sumindo.
const FLAT_METERS_PER_BUMP = 3.5, FLAT_MAX_HZ = 4.5, FLAT_FULL_SPEED = 12, FLAT_LIFT = 0.05, FLAT_NOD = 0.012, FLAT_FADE = 0.5;

// Monta a cabine em volta da câmera. Tudo fica num grupo no olho do piloto, que acompanha o carro.
// O estilo (styles.js) decide a pintura, o painel e onde fica cada mostrador; trocar de estilo desmonta o grupo
// `frame` e monta de novo, com as mesmas peças e cores da garagem.

export function createCabin({ camera, car, loadout }) {
  const scene = new THREE.Scene();
  const body = new THREE.Group();          // posição e rotação do carro
  body.rotation.order = 'YXZ';
  const cockpit = new THREE.Group();       // olho do piloto; a cabine é desenhada ao redor dele
  cockpit.position.set(EYE.x, EYE.y, EYE.z);
  body.add(cockpit);
  scene.add(body);

  const head = new THREE.Group();          // só a cabeça gira com o mouse
  head.rotation.order = 'YXZ';
  head.add(camera);
  cockpit.add(head);

  // Tudo o que o estilo desenha fica em `frame`; é recriado na troca de estilo.
  let styleId = null, current = null, frame = null;
  let dashboard, updateWindshield, updateCracks, mirror, updateScoreboard, handoff;
  let weaponShown = null, mirrorEvery = 1;

  const mounted = {};
  const options = {};
  const knob = { column: 1, row: 1 };
  const pendulum = createCharmPendulum();
  let lastYaw = car.yaw;
  let lastHealth = -1;
  let flatPhase = 0;                                 // ritmo das batidas do pneu furado

  const builders = {
    wheel(option, color) {
      return new Sprite(frame, tinted(option.image, color), { ...LAYOUT.wheel, depth: DEPTH.wheel, anchor: 'center' });
    },
    shifter(option, color) {
      const { columns, rows } = LAYOUT.gate;
      return new Sprite(frame, tinted(option.image, color), {
        x: columns[1], y: rows[1], depth: DEPTH.shifter, anchor: option.anchor,
      });
    },
    charm(option, color) {
      if (option.none) return { dispose() {} };
      pendulum.nudge();
      return new Sprite(frame, tinted(option.image, color), { ...LAYOUT.charm, depth: DEPTH.charm, anchor: 'center' });
    },
    nitro(option, color) {
      dashboard.setNitroPalette(color === null ? option.palette : colorRamp(color), option.style);
      return { dispose() {} };
    },
    extinguisher(option, color) {
      dashboard.setExtinguisherPalette(color === null ? option.palette : colorRamp(color), option.style);
      return { dispose() {} };
    },
    // As mãos não são sprite da cabine: hands.js lê `loadout.hands` e desenha o estilo escolhido.
    hands() {
      return { dispose() {} };
    },
    cabinColor(option, color) {
      setShellTint(cabinTint(color, current.baseColor));
      return { dispose() {} };
    },
    health(option, color) {
      const meter = option.create(color, LAYOUT.healthShape, LAYOUT.healthMirrored);
      meter.draw(1);
      const sprite = new Sprite(frame, meter.canvas, { ...LAYOUT[option.layout ?? 'health'], depth: DEPTH.gauges });
      sprite.draw = value => { meter.draw(value); sprite.refresh(); };
      meter.ready?.then(() => { lastHealth = -1; });   // quando as imagens chegam, desenha de novo
      return sprite;
    },
  };

  function mount(kind, id) {
    mounted[kind]?.dispose();
    options[kind] = PARTS[kind].options[id];
    mounted[kind] = builders[kind](options[kind], loadout.colors[kind]);
    loadout[kind] = id;
    if (kind === 'health') lastHealth = -1;
  }

  function setPart(kind, id) {
    if (kind === 'style') setStyle(id);
    else if (kind === 'sides') setSides(id);
    else mount(kind, id);
    saveLoadout(loadout);
  }

  function setPartColor(kind, color) {
    if (REBUILDS.has(kind)) return;                  // tipo de cabine e lados não têm cor
    const position = kind === 'shifter' ? { x: mounted.shifter.x, y: mounted.shifter.y } : null;
    loadout.colors[kind] = color;
    mount(kind, loadout[kind]);
    if (position) mounted.shifter.moveTo(position.x, position.y);
    saveLoadout(loadout);
  }

  function build(id) {
    styleId = id;
    current = CABIN_STYLES[id];
    useLayout(current.layout, loadout.sides);
    frame = new THREE.Group();
    cockpit.add(frame);

    buildShell(frame, current);
    dashboard = createDashboard(frame, current);
    if (weaponShown) dashboard.setWeapon(...weaponShown);
    updateWindshield = createWindshieldEffects(frame);
    updateCracks = createWindshieldCracks(frame);
    mirror = createMirror(frame, car, cockpit);
    mirror.setEvery(mirrorEvery);
    updateScoreboard = createScoreboard(frame);
    handoff = createHandoff(frame, { arm: DEPTH.handoffArm, item: DEPTH.handoffItem });
    new Sprite(frame, 'assets/cabin/gate.png', { ...LAYOUT.gatePlate, depth: DEPTH.plate });
    for (const kind in PARTS) if (!REBUILDS.has(kind)) mount(kind, loadout[kind]);
    lastHealth = -1;
    paintAmbient();
  }

  function teardown() {
    mirror.dispose();
    for (const kind in mounted) delete mounted[kind];
    cockpit.remove(frame);
    disposeGroup(frame);
  }

  // Troca o estilo da cabine (CABIN_STYLES) na hora, inclusive no meio da corrida.
  function setStyle(id) {
    if (!CABIN_STYLES[id] || id === styleId) return;
    loadout.style = id;
    teardown();
    build(id);
  }

  // Lado da vida e da tabela ('lr', 'rl', 'll', 'rr'): muda o layout, então remonta a cabine.
  function setSides(id) {
    if (!PARTS.sides.options[id] || id === loadout.sides) return;
    loadout.sides = id;
    teardown();
    build(styleId);
  }

  function swingCharm(dt, frameTime) {
    const yawRate = dt > 0 ? (car.yaw - lastYaw) / dt : 0;
    lastYaw = car.yaw;
    const angle = pendulum.step(frameTime, { speed: car.speed, yawRate, bob: car.bob });

    const sprite = mounted.charm;
    if (!sprite.mesh) return;
    const reach = sprite.texture.image.height / 2;   // o giro é em volta do topo da imagem
    sprite.moveTo(LAYOUT.charm.x + Math.sin(angle) * reach, LAYOUT.charm.y + Math.cos(angle) * reach);
    sprite.rotation = angle;
  }

  // Pneu furado (espinhos): a roda murcha bate a cada volta e a vista sobe e desce. O ritmo acompanha a velocidade, até
  // FLAT_MAX_HZ para não virar tremedeira; parado não bate. Some aos poucos no fim do efeito.
  function flatTireBounce(dt) {
    const left = car.effects.puncture;
    if (left <= 0 || car.wrecked > 0) { flatPhase = 0; return { lift: 0, nod: 0 }; }
    flatPhase += dt * Math.PI * 2 * Math.min(Math.abs(car.speed) / FLAT_METERS_PER_BUMP, FLAT_MAX_HZ);
    const strength = Math.min(1, left / FLAT_FADE) * Math.min(1, Math.abs(car.speed) / FLAT_FULL_SPEED);
    const bump = Math.abs(Math.sin(flatPhase));     // topo do pneu bom / batida da parte murcha
    return { lift: (bump - 0.5) * 2 * FLAT_LIFT * strength, nod: Math.sin(flatPhase * 2) * FLAT_NOD * strength };
  }

  function update({ look, gear, weapon, race, traps, rivals, dt, frameTime }) {
    const motion = Math.min(Math.abs(car.speed) * 3.6 / 60, 1);
    const flat = flatTireBounce(dt);
    body.position.set(car.wx, car.wy + Math.sin(car.bob * 2.3) * 0.012 * motion + flat.lift, car.wz);
    body.rotation.set(car.pitch + Math.sin(car.bob * 1.7) * 0.004 * motion + flat.nod, car.yaw, car.roll + car.twist);
    if (car.wrecked > 0) poseFlippingCar(body, car.flip, car.wrecked);
    else if (car.rig.active) poseRig(body, car.rig);
    alignToTwist(body, car);
    head.rotation.set(look.pitch + weapon.kick.pitch, look.yaw + weapon.kick.yaw, 0);   // o recuo da arma empurra a mira
    scene.updateMatrixWorld(true);

    mounted.wheel.rotation = -car.visualSteer * STEER_VISUAL;

    knob.column += (gear.gate[0] - knob.column) * KNOB_SMOOTHING;
    knob.row += (gear.gate[1] - knob.row) * KNOB_SMOOTHING;
    const { columns, rows } = LAYOUT.gate;
    mounted.shifter.moveTo(
      Math.round(columns[0] + (columns[2] - columns[0]) * knob.column / 2),
      Math.round(rows[0] + (rows[2] - rows[0]) * knob.row / 2),
    );

    if (Math.abs(car.health - lastHealth) > 0.01) {
      lastHealth = car.health;
      mounted.health.draw(car.health);
    }

    dashboard.update({ gear, nitroLevel: car.nitro, nitroOpen: car.nitroActive, nitroBlueLevel: car.blueNitro / BLUE_NITRO.time, extinguisherLevel: car.extinguisher, extinguisherOpen: car.spraying, reserveAmmo: weapon.reserve, magazineAmmo: weapon.ammo, trapSlot: traps.current, trapReady: traps.isReady(), dt });
    updateWindshield(car.effects, dt);
    updateCracks(car.capsizes);
    swingCharm(dt, frameTime);
    handoff.update(dt);
    updateScoreboard(race, weapon.kills, rivals);
  }

  // Pontos, em pixels da cabine, onde as mãos do piloto seguram.
  function grips() {
    const { anchor, grip } = options.shifter;
    return {
      wheel: { ...LAYOUT.wheel, radius: options.wheel.gripRadius, steerAngle: car.visualSteer * STEER_VISUAL },
      knob: { x: mounted.shifter.x - anchor[0] + grip[0], y: mounted.shifter.y - anchor[1] + grip[1] },
      nitro: LAYOUT.nitroValve,
      extinguisher: { x: LAYOUT.extinguisher.x + EXTINGUISHER_TRIGGER.x, y: LAYOUT.extinguisher.y + EXTINGUISHER_TRIGGER.y },
      trapButton: { x: LAYOUT.trapButton.x + LAYOUT.trapButtonSize / 2, y: LAYOUT.trapButton.y + LAYOUT.trapButtonSize / 2 },
    };
  }

  // A luz do bioma pinta toda a cabine, menos o espelho. Só refaz quando a cor muda.
  let ambient = 0xffffff;
  function paintAmbient() {
    setShellAmbient(ambient);
    scene.traverse(object => {
      if (!object.material || object.userData.keepsColor || isShellMaterial(object.material)) return;
      object.material.color.setHex(ambient);
    });
  }
  function setAmbient(hex) {
    if (hex === ambient) return;
    ambient = hex;
    paintAmbient();
  }

  // Ponto do mundo atrás do teto ou do painel, olhando para a frente.
  const pointInCockpit = new THREE.Vector3();
  function isBehindCabin(x, y, z) {
    cockpit.worldToLocal(pointInCockpit.set(x, y, z));
    if (pointInCockpit.z >= 0) return false;
    const screenY = (1 - pointInCockpit.y / -pointInCockpit.z / HALF_HEIGHT) / 2 * VIEW.height;
    return screenY < current.roofLine || screenY > current.dashLine;
  }

  // Um NPC da beira da pista entrega `item` pela janela do lado em que está (`giver`: roupa e posição no mundo).
  const giverInCockpit = new THREE.Vector3();
  function handOff(item, giver) {
    cockpit.worldToLocal(giverInCockpit.set(giver.x, giver.y, giver.z));
    handoff.start(item, giver, Math.sign(giverInCockpit.x) || 1);
  }

  // Visão pela janela: a cabeça sai pela janela do motorista. O interior não é desenhado (ver main.js).
  function setWindowView(on) {
    const { x, y, z } = WINDOW_VIEW.head;
    head.position.set(on ? x : 0, on ? y : 0, on ? z : 0);
  }

  // O retrovisor é recriado com o estilo; quem chama guarda só esta função.
  const renderMirror = (renderer, worldScene, far) => mirror(renderer, worldScene, far);
  renderMirror.setEvery = value => {
    mirrorEvery = value;
    mirror.setEvery(value);
  };
  function setWeapon(type, reserve) {
    weaponShown = [type, reserve];
    dashboard.setWeapon(type, reserve);
  }

  build(CABIN_STYLES[loadout.style] ? loadout.style : DEFAULT_CABIN_STYLE);

  return {
    scene, update, handOff, setAmbient, isBehindCabin, setWindowView, renderMirror, setPart, setPartColor, loadout, grips, setStyle, setWeapon,
    style: () => styleId,
    setTrapButtonPressed: pressed => dashboard.setTrapButtonPressed(pressed),
    ammoSlot: (reserve, carrying) => dashboard.ammoSlot(reserve, carrying),
  };
}
