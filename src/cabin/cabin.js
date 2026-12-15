import { flipSteer, poseFlippingCar } from '../game/carFlip.js';
import { poseRig } from '../game/carRoll.js';
import * as THREE from 'three';
import { gradientMap } from '../art/recolor.js';
import { colorRamp } from '../art/shade.js';
import { BLUE_NITRO, EYE, VIEW, WINDOW_VIEW } from '../config.js';
import { createCharmPendulum } from './charmPendulum.js';
import { createDashboard } from './dashboard.js';
import { EXTINGUISHER_TRIGGER } from './extinguisherTank.js';
import { createHandoff } from './handoff.js';
import { DEPTH, LAYOUT, OPEN_LAYOUT } from './layout.js';
import { saveLoadout } from './loadout.js';
import { createMirror } from './mirror.js';
import { createScoreboard } from './scoreboard.js';
import { PARTS } from './parts/index.js';
import { buildShell, isShellMaterial, setShellAmbient, setShellTint } from './shell/shell.js';
import { HALF_HEIGHT } from './sprite.js';
import { Sprite } from './sprite.js';
import { alignToTwist } from '../world/track.js';
import { CAR_SHAPES } from '../world/car/carShapes.js';
import { createWindshieldCracks } from './windshieldCracks.js';
import { createWindshieldEffects } from './windshieldEffects.js';

const STEER_VISUAL = 1.4;
const KNOB_SMOOTHING = 0.25;

const resolveImage = image => (typeof image === 'function' ? image() : image);
const tinted = (image, color) => {
  const source = resolveImage(image);
  return color === null || typeof source === 'string' ? source : gradientMap(source, color);
};
const cabinTint = (color, base) => (color === null ? [1, 1, 1] : [color >> 16 & 255, color >> 8 & 255, color & 255]
  .map((channel, i) => Math.max(0.15, Math.min(3.5, channel / base[i]))));

// Pneu furado: uma batida a cada FLAT_METERS_PER_BUMP metros, com altura (m) e balanço do bico (rad) máximos a partir de
// FLAT_FULL_SPEED m/s; nos últimos FLAT_FADE segundos do efeito a batida vai sumindo.
const FLAT_METERS_PER_BUMP = 3.5, FLAT_MAX_HZ = 4.5, FLAT_FULL_SPEED = 12, FLAT_LIFT = 0.05, FLAT_NOD = 0.012, FLAT_FADE = 0.5;

// Monta a cabine em volta da câmera. Tudo fica num grupo no olho do piloto, que acompanha o carro.
const ROOF_LINE = 62, DASH_LINE = 232;                // pixels da tela: acima e abaixo disso a cabine cobre a vista

export function createCabin({ camera, car, loadout }) {
  const scene = new THREE.Scene();
  const body = new THREE.Group();          // posição e rotação do carro
  body.rotation.order = 'YXZ';
  const cockpit = new THREE.Group();       // olho do piloto; a cabine é desenhada ao redor dele
  cockpit.position.set(EYE.x, EYE.y, EYE.z);
  body.add(cockpit);
  scene.add(body);

  // O interior (painel, volante, placa de vida, paredes) fica parado na tela: acompanha a rotação da câmera, então só o
  // mundo gira quando o piloto olha para os lados, a arma dá coice ou o carro balança. O `cockpit` segue preso ao carro.
  const interior = new THREE.Group();
  interior.rotation.order = 'YXZ';
  cockpit.add(interior);

  const head = new THREE.Group();          // só a cabeça gira com o mouse
  head.rotation.order = 'YXZ';
  head.add(camera);
  cockpit.add(head);

  const shell = buildShell(interior);
  let open = false;                        // carro sem teto: a cabine também é aberta
  const charmSpot = () => (open ? OPEN_LAYOUT.charm : LAYOUT.charm);
  const dashboard = createDashboard(interior);
  const updateWindshield = createWindshieldEffects(interior);
  const updateCracks = createWindshieldCracks(interior);
  const renderMirror = createMirror(interior, car, cockpit);
  const updateScoreboard = createScoreboard(interior);
  const handoff = createHandoff(interior, { arm: DEPTH.handoffArm, item: DEPTH.handoffItem });

  const mounted = {};
  const options = {};
  const knob = { column: 1, row: 1 };
  const pendulum = createCharmPendulum();
  let lastYaw = car.yaw;
  let lastHealth = -1;
  let flatPhase = 0;                                 // ritmo das batidas do pneu furado

  const builders = {
    wheel(option, color) {
      return new Sprite(interior, tinted(option.image, color), { ...LAYOUT.wheel, depth: DEPTH.wheel, anchor: 'center' });
    },
    shifter(option, color) {
      const { columns, rows } = LAYOUT.gate;
      return new Sprite(interior, tinted(option.image, color), {
        x: columns[1], y: rows[1], depth: DEPTH.shifter, anchor: option.anchor,
      });
    },
    charm(option, color) {
      if (option.none) return { dispose() {} };
      pendulum.nudge();
      return new Sprite(interior, tinted(option.image, color), { ...charmSpot(), depth: DEPTH.charm, anchor: 'center' });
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
      shell.setSkin(option.shell);
      setShellTint(cabinTint(color, option.base));
      return { dispose() {} };
    },
    health(option, color) {
      const meter = option.create(color);
      meter.draw(1);
      const sprite = new Sprite(interior, meter.canvas, { ...LAYOUT[option.layout ?? 'health'], depth: DEPTH.gauges });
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
    mount(kind, id);
    saveLoadout(loadout);
  }

  function setPartColor(kind, color) {
    const position = kind === 'shifter' ? { x: mounted.shifter.x, y: mounted.shifter.y } : null;
    loadout.colors[kind] = color;
    mount(kind, loadout[kind]);
    if (position) mounted.shifter.moveTo(position.x, position.y);
    saveLoadout(loadout);
  }

  const gatePlate = new Sprite(interior, 'assets/cabin/gate.png', { ...LAYOUT.gatePlate, depth: DEPTH.plate });
  for (const kind in PARTS) mount(kind, loadout[kind]);

  function swingCharm(dt, frameTime) {
    const yawRate = dt > 0 ? (car.yaw - lastYaw) / dt : 0;
    lastYaw = car.yaw;
    const angle = pendulum.step(frameTime, { speed: car.speed, yawRate, bob: car.bob });

    const sprite = mounted.charm;
    if (!sprite.mesh) return;
    const reach = sprite.texture.image.height / 2;   // o giro é em volta do topo da imagem
    const { x, y } = charmSpot();
    sprite.moveTo(x + Math.sin(angle) * reach, y + Math.cos(angle) * reach);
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

  // Destruído, o volante segue o tranco da sequência de capotagem em vez do que o jogador comandava.
  const wheelSteer = () => (car.wrecked > 0 && car.flip ? flipSteer(car.flip, car.wrecked) : car.visualSteer);

  function update({ look, gear, weapon, race, traps, rivals, dt, frameTime }) {
    const motion = Math.min(Math.abs(car.speed) * 3.6 / 60, 1);
    const flat = flatTireBounce(dt);
    body.position.set(car.wx, car.wy + Math.sin(car.bob * 2.3) * 0.012 * motion + flat.lift, car.wz);
    body.rotation.set(car.pitch + Math.sin(car.bob * 1.7) * 0.004 * motion + flat.nod, car.yaw, car.roll + car.twist);
    if (car.wrecked > 0) poseFlippingCar(body, car.flip, car.wrecked);
    else if (car.rig.active) poseRig(body, car.rig);
    alignToTwist(body, car);
    head.rotation.set(look.pitch + weapon.kick.pitch, look.yaw + weapon.kick.yaw, 0);   // o recuo da arma empurra a mira
    interior.rotation.copy(head.rotation);             // a cabine vai junto da câmera: fica parada na tela
    scene.updateMatrixWorld(true);

    mounted.wheel.rotation = -wheelSteer() * STEER_VISUAL;

    knob.column += (gear.gate[0] - knob.column) * KNOB_SMOOTHING;
    knob.row += (gear.gate[1] - knob.row) * KNOB_SMOOTHING;
    const { columns, rows } = LAYOUT.gate;
    mounted.shifter.moveTo(
      Math.round(columns[0] + (columns[2] - columns[0]) * knob.column / 2),
      Math.round(rows[0] + (rows[2] - rows[0]) * knob.row / 2),
    );

    const panelOff = car.wrecked > 0;                  // destruído: o painel só volta quando o carro liga de novo
    const shownHealth = panelOff ? 0 : car.health;
    if (Math.abs(shownHealth - lastHealth) > 0.01 || (panelOff && lastHealth !== 0)) {
      lastHealth = shownHealth;
      mounted.health.draw(shownHealth);
    }

    dashboard.update({ gear, nitroLevel: car.nitro, nitroOpen: car.nitroActive, nitroBlueLevel: car.blueNitro / BLUE_NITRO.time, extinguisherLevel: car.extinguisher, extinguisherOpen: car.spraying, reserveAmmo: weapon.reserve, magazineAmmo: weapon.ammo, trapSlot: traps.current, trapReady: traps.isReady(), off: panelOff, dt });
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
      wheel: { ...LAYOUT.wheel, radius: options.wheel.gripRadius * LAYOUT.wheel.scale, steerAngle: wheelSteer() * STEER_VISUAL },
      knob: { x: mounted.shifter.x - anchor[0] + grip[0], y: mounted.shifter.y - anchor[1] + grip[1] },
      nitro: LAYOUT.nitroValve,
      extinguisher: { x: LAYOUT.extinguisher.x + EXTINGUISHER_TRIGGER.x, y: LAYOUT.extinguisher.y + EXTINGUISHER_TRIGGER.y },
      trapButton: { x: LAYOUT.trapButton.x + LAYOUT.trapButtonSize / 2, y: LAYOUT.trapButton.y + LAYOUT.trapButtonSize / 2 },
    };
  }

  // A luz do bioma pinta toda a cabine, menos o espelho. Só refaz quando a cor muda.
  let ambient = 0xffffff;
  function setAmbient(hex) {
    if (hex === ambient) return;
    ambient = hex;
    setShellAmbient(hex);
    scene.traverse(object => {
      if (!object.material || object.userData.keepsColor || isShellMaterial(object.material)) return;
      object.material.color.setHex(hex);
    });
  }

  // Ponto do mundo atrás do teto ou do painel, olhando para a frente.
  const pointInCockpit = new THREE.Vector3();
  function isBehindCabin(x, y, z) {
    interior.worldToLocal(pointInCockpit.set(x, y, z));
    if (pointInCockpit.z >= 0) return false;
    const screenY = (1 - pointInCockpit.y / -pointInCockpit.z / HALF_HEIGHT) / 2 * VIEW.height;
    return (!open && screenY < ROOF_LINE) || screenY > DASH_LINE;
  }

  // Um NPC da beira da pista entrega `item` pela janela do lado em que está (`giver`: roupa e posição no mundo).
  const giverInCockpit = new THREE.Vector3();
  function handOff(item, giver) {
    cockpit.worldToLocal(giverInCockpit.set(giver.x, giver.y, giver.z));
    handoff.start(item, giver, Math.sign(giverInCockpit.x) || 1);
  }

  // A cabine acompanha a carroceria escolhida: nos carros sem teto não há teto, colunas nem janelas.
  function setCarModel(model) {
    const next = Boolean(CAR_SHAPES[model]?.open);
    if (next === open) return;
    open = next;
    shell.setOpen(open);
    renderMirror.setOpen(open);
    updateScoreboard.setOpen(open);
    mount('charm', loadout.charm);                    // o enfeite muda de lugar junto
    if (ambient !== 0xffffff) mounted.charm.mesh?.material.color.setHex(ambient);
  }

  // Visão pela janela: a cabeça sai pela janela do motorista. O interior não é desenhado (ver main.js).
  function setWindowView(on) {
    const { x, y, z } = WINDOW_VIEW.head;
    head.position.set(on ? x : 0, on ? y : 0, on ? z : 0);
  }

  return { scene, update, setCarModel, handOff, setAmbient, isBehindCabin, setWindowView, renderMirror, setPart, setPartColor, loadout, grips, setTrapButtonPressed: dashboard.setTrapButtonPressed, setWeapon: dashboard.setWeapon, ammoSlot: dashboard.ammoSlot };
}
