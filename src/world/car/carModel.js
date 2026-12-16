import * as THREE from 'three';
import { pixelTexture } from '../textures.js';
import { createBodyAddons, createTireDetails } from './carAddons.js';
import { createBumper, disposeBumper } from './carBumper.js';
import { createCore } from './carCore.js';
import { createChampionBall, createChampionCrown } from './championItems.js';
import { createPartSet } from './carShade.js';
import { createNeon, createRoofAccessory } from './carExtras.js';
import { createSignatureDetails } from './carSignature.js';
import { createBodyGeometry, createSpoilerGeometry } from './carGeometry.js';
import { createHoodOrnament, disposeHoodOrnament } from './carHood.js';
import { paintLivery, paintRim, WHEEL_POSITIONS_Z } from './carLivery.js';
import { createCarLights } from './carLights.js';
import { createMounts } from './carMounts.js';
import { CAR_SHAPES } from './carShapes.js';

const WHEEL_RADIUS = 0.34, WHEEL_WIDTH = 0.22, WHEEL_X = 0.86;

const bodyGeometries = new Map();
function bodyGeometry(model) {
  if (!bodyGeometries.has(model)) bodyGeometries.set(model, createBodyGeometry(model));
  return bodyGeometries.get(model);
}
const wheelGeometry = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 12);
wheelGeometry.rotateZ(Math.PI / 2);
const spoilerGeometries = new Map();

function spoilerGeometry(kind, model) {
  const key = `${model}:${kind}`;
  if (!spoilerGeometries.has(key)) spoilerGeometries.set(key, createSpoilerGeometry(kind, model));
  return spoilerGeometries.get(key);
}

const flashMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

// Carro destruído: até voltar, cada malha usa uma cópia do material tingida quase de preto, como lataria queimada.
const CHAR_TINT = new THREE.Color(0x2a2420);

// Camuflagem (game/cloak.js): um plano de corte anda do nariz (z negativo) até a traseira e o que fica à frente
// dele não é desenhado. Cada malha do carro troca o material por uma cópia com o plano enquanto durar.
const CLOAK_FRONT = -2.7, CLOAK_REAR = 2.9;
const BACKWARD = new THREE.Vector3(0, 0, 1);

// Escapamento: canos na traseira e o fogo do nitro saindo deles (z positivo é para trás).
// Cada tipo tem seus canos (`xs`, raio, comprimento) e chama (`layers`: raio, comprimento e cor).
const REAR_Z = 2.2;
const EXHAUST_Y = 0.36;
const EXHAUSTS = {
  stock: { xs: [-0.42, 0.42], radius: 0.08, length: 0.3, layers: [[0.15, 0.95, 0xff7a18], [0.08, 0.55, 0xffe080]] },
  muffled: { xs: [-0.42, 0.42], radius: 0.12, length: 0.42, layers: [[0.1, 0.5, 0x4a7aff], [0.05, 0.3, 0xc8e0ff]] },
  sport: { xs: [-0.55, -0.32, 0.32, 0.55], radius: 0.06, length: 0.3, layers: [[0.11, 0.85, 0xff6a18], [0.06, 0.5, 0xffe890]] },
  drift: { xs: [0], radius: 0.1, length: 0.34, layers: [[0.17, 1.0, 0x30e070], [0.09, 0.6, 0xd8ffd0]] },
  turbo: { xs: [-0.42, 0.42], radius: 0.13, length: 0.4, layers: [[0.2, 1.5, 0x3a6aff], [0.1, 0.9, 0xe8f4ff]] },
  explosive: { xs: [-0.42, 0.42], radius: 0.1, length: 0.36, layers: [[0.24, 1.4, 0xff2810], [0.13, 0.9, 0xffa020], [0.06, 0.5, 0xfff0a0]] },
  // Peças atuais (as de cima são de peças que saíram do jogo e ficam guardadas). `deco` desenha o que vai em volta dos canos.
  reaction: { xs: [-0.5, 0.5], radius: 0.09, length: 0.38, layers: [[0.15, 0.95, 0xc040ff], [0.07, 0.55, 0xf0d0ff]], deco: 'reaction' },
  living: { xs: [-0.42, 0.42], radius: 0.11, length: 0.34, layers: [[0.2, 1.3, 0x8a0808], [0.11, 0.85, 0xff2020], [0.05, 0.45, 0xffb0a0]], deco: 'living' },
  afterburn: { xs: [0], radius: 0.17, length: 0.42, layers: [[0.26, 1.9, 0xff5a10], [0.15, 1.3, 0xffb030], [0.07, 0.7, 0xfff4c0]], deco: 'afterburn' },
  backfire: { xs: [-0.36, 0.36], radius: 0.15, length: 0.22, layers: [[0.3, 0.7, 0xffc030], [0.16, 0.45, 0xfff8d0]], deco: 'backfire' },
  injection: { xs: [-0.72, 0.72], radius: 0.07, length: 0.5, layers: [[0.12, 1.1, 0x20c8e0], [0.06, 0.7, 0xd0fcff]] },
  emergency: { xs: [0.5], radius: 0.12, length: 0.36, layers: [[0.18, 1.0, 0xffa000], [0.09, 0.6, 0xfff0a0]], deco: 'emergency' },
  converter: { xs: [-0.3, 0.3], radius: 0.1, length: 0.34, layers: [[0.16, 1.0, 0x30e060], [0.08, 0.6, 0xd8ffd8]], deco: 'converter' },
  armored: { xs: [-0.42, 0.42], radius: 0.11, length: 0.3, layers: [[0.17, 1.0, 0x5070ff], [0.08, 0.6, 0xd8e0ff]], deco: 'armored' },
  combat: { xs: [-0.62, -0.42, 0.42, 0.62], radius: 0.065, length: 0.36, layers: [[0.12, 1.2, 0xff4020], [0.06, 0.7, 0xffd080]], deco: 'combat' },
};

// Detalhes em volta dos canos de cada escapamento (z positivo é para trás, EXHAUST_Y é a altura dos canos).
const EXHAUST_DECOS = {
  // Descarga de reação: condensadores roxos entre os canos, ligados por um cabo.
  reaction({ add, bar }) {
    for (const x of [-0.18, 0, 0.18]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), 0x8a30c0, { position: [x, EXHAUST_Y + 0.04, REAR_Z + 0.02] });
    bar([-0.5, EXHAUST_Y + 0.14, REAR_Z + 0.04], [0.5, EXHAUST_Y + 0.14, REAR_Z + 0.04], 0.015, 0xd8b040);
  },
  // Combustão viva: veias vermelhas saindo dos canos e uma lâmpada de vida.
  living({ bar, add }) {
    for (const x of [-0.42, 0.42]) for (const dy of [-0.08, 0.1]) bar([x, EXHAUST_Y + dy, REAR_Z + 0.1], [x * 0.6, EXHAUST_Y + dy * 2, REAR_Z - 0.05], 0.015, 0xb01010);
    add(new THREE.SphereGeometry(0.05, 6, 4), 0xff3030, { position: [0, EXHAUST_Y + 0.12, REAR_Z + 0.08] });
  },
  // Pós-combustão: bocal de turbina com anel de aletas.
  afterburn({ add, box }) {
    add(new THREE.TorusGeometry(0.2, 0.035, 5, 12), 0x5a5a60, { position: [0, EXHAUST_Y, REAR_Z + 0.2] });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      box(0.03, 0.08, 0.16, 0x7a7a80, [Math.cos(a) * 0.2, EXHAUST_Y + Math.sin(a) * 0.2, REAR_Z + 0.14], [0, 0, a]);
    }
  },
  // Backfire: bocas largas em forma de sino.
  backfire({ add }) {
    for (const x of [-0.36, 0.36]) add(new THREE.CylinderGeometry(0.2, 0.13, 0.12, 8), 0x3a3a40, { position: [x, EXHAUST_Y, REAR_Z + 0.16], rotation: [Math.PI / 2, 0, 0] });
  },
  // Saída de emergência: um cano só, com faixa de alerta amarela e preta.
  emergency({ box }) {
    for (let i = 0; i < 4; i++) box(0.06, 0.2, 0.03, i % 2 ? 0x18181c : 0xf0c020, [0.38 + i * 0.07, EXHAUST_Y + 0.02, REAR_Z + 0.02]);
  },
  // Conversor: caixa do catalisador com uma cruz verde.
  converter({ box }) {
    box(0.42, 0.16, 0.12, 0x4a4e54, [0, EXHAUST_Y + 0.02, REAR_Z - 0.02]);
    box(0.14, 0.04, 0.02, 0x30e060, [0, EXHAUST_Y + 0.04, REAR_Z + 0.05]);
    box(0.04, 0.12, 0.02, 0x30e060, [0, EXHAUST_Y + 0.04, REAR_Z + 0.05]);
  },
  // Nitro blindado: escudo de aço sobre os canos.
  armored({ box }) {
    box(1.2, 0.05, 0.36, 0x8a9098, [0, EXHAUST_Y + 0.16, REAR_Z + 0.1]);
    for (const x of [-0.56, 0.56]) box(0.05, 0.2, 0.36, 0x8a9098, [x, EXHAUST_Y + 0.06, REAR_Z + 0.1]);
  },
  // Nitro de combate: canos em bateria presos numa braçadeira vermelha.
  combat({ box }) {
    for (const x of [-0.52, 0.52]) box(0.36, 0.06, 0.06, 0xb02020, [x, EXHAUST_Y + 0.08, REAR_Z + 0.06]);
  },
};

// Base na boca do cano e ponta para trás, para a chama esticar a partir do escapamento.
function flameGeometry(radius, length) {
  const geometry = new THREE.ConeGeometry(radius, length, 5);
  geometry.translate(0, length / 2, 0);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}
// Peças novas que reaproveitam o desenho de peças que saíram do jogo.
EXHAUSTS.purge = EXHAUSTS.converter;
EXHAUST_DECOS.purge = EXHAUST_DECOS.converter;
EXHAUSTS.overdrive = EXHAUSTS.combat;
EXHAUSTS.pounce = EXHAUSTS.living;
EXHAUST_DECOS.overdrive = EXHAUST_DECOS.combat;
EXHAUST_DECOS.pounce = EXHAUST_DECOS.living;

const FLAME_FLICKER = [0.7, 1.25];

function createExhaust(kind, color) {
  const config = EXHAUSTS[kind] ?? EXHAUSTS.stock;
  const pipes = new THREE.Group(), flames = new THREE.Group();
  const deco = createPartSet();
  EXHAUST_DECOS[config.deco]?.(deco);
  pipes.add(deco.group);
  const geometries = [new THREE.CylinderGeometry(config.radius * 0.85, config.radius, config.length, 6).rotateX(Math.PI / 2)];
  const materials = [new THREE.MeshBasicMaterial({ color })];
  for (const x of config.xs) {
    const pipe = new THREE.Mesh(geometries[0], materials[0]);
    pipe.position.set(x, EXHAUST_Y, REAR_Z);
    pipes.add(pipe);
  }
  for (const [radius, length, flameColor] of config.layers) {
    const geometry = flameGeometry(radius, length), material = new THREE.MeshBasicMaterial({ color: flameColor, fog: false });
    geometries.push(geometry);
    materials.push(material);
    for (const x of config.xs) {
      const flame = new THREE.Mesh(geometry, material);
      flame.position.set(x, EXHAUST_Y, REAR_Z + config.length / 2);
      flame.raycast = () => {};                  // o fogo não conta como acerto no carro
      flames.add(flame);
    }
  }
  flames.visible = false;
  return { pipes, flames, dispose: () => { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); deco.dispose(); } };
}

// Letras brancas na lateral do pneu: tracinhos em volta, em dois arcos.
function tireLettering(side) {
  const parts = createPartSet(), x = side * (WHEEL_WIDTH / 2 + 0.008);
  for (const start of [-0.9, Math.PI - 0.9]) {
    for (let i = 0; i < 7; i++) {
      const a = start + i * 0.3;
      parts.box(0.008, 0.07, 0.04, 0xf4f4f0, [x, Math.cos(a) * 0.28, Math.sin(a) * 0.28], [a, 0, 0]);
    }
  }
  return parts;
}

// `spec` descreve o carro: veja DEFAULT_SPEC. A frente do modelo aponta para z negativo.
const DEFAULT_SPEC = {
  model: 'coupe', headlightShape: 'rect', primary: 0xc4c0b8, secondary: 0x98161e, glyph: 0xe8e4dc, pattern: 'digital', decal: 'crosses',
  spoiler: 'wing', hood: 'none', hoodColor: 0xd8d4cc, height: 0, tire: { width: 1, radius: 1 }, rim: 'spokes', rimColor: 0xb01820,
  headlight: 0xf8f4d8, glass: { color: 0x3a3c44, level: 0 }, tireColor: 0x0a0a0c, bumper: 'stock', bumperColor: 0x34343a, bumperTrimColor: 0xd8b840, tireKind: 'street', exhaustKind: 'stock', exhaustColor: 0x2a2a2e, heightKind: 'stock', glassKind: 'clear', coreKind: 'none', coreColor: 0x3a3e46,
  finish: 'gloss', champCrown: 0, champStars: 0, champStripe: 0, champBall: 0, front: 'none', side: 'none', louver: 'none', roof: 'none', roofColor: 0x26282e, neon: 'none', neonColor: 0x30e0ff,
};

export function createCarModel(initialSpec, seed = 0) {
  const group = new THREE.Group();
  const lifted = new THREE.Group();        // carroceria e aerofólio sobem e descem juntos
  group.add(lifted);

  const paint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const body = new THREE.Mesh(bodyGeometry('coupe'), paint);
  const spoiler = new THREE.Mesh(bodyGeometry('coupe'), paint);
  lifted.add(body, spoiler);

  const rim = new THREE.MeshBasicMaterial();
  const tire = new THREE.MeshBasicMaterial();
  const wheelMaterials = [tire, rim, rim];
  const wheels = [];
  for (const z of WHEEL_POSITIONS_Z) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterials);
      wheel.rotation.order = 'YXZ';          // esterço (y) antes do giro da roda (x)
      wheel.userData.side = side;
      wheel.position.z = z;
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  let exhaust = null, exhaustKey = '', flames = new THREE.Group();

  let roof = null, roofKey = '', neon = null, neonKey = '';
  let flashing = false, radiusScale = 1, hoodOrnament = null, hoodKey = '', bumper = null, bumperKey = '', addons = null, addonsKey = '', tireDetails = [], tireKey = '';
  let champion = null, championKey = '', ball = null, ballKey = '';
  let core = null, coreKey = '', signature = null, signatureKey = '', mounts = null, mountsKey = '', letters = [], lettersKey = false;

  function apply(partialSpec) {
    const spec = { ...DEFAULT_SPEC, ...partialSpec };

    const nextExhaust = `${spec.exhaustKind}|${spec.exhaustColor}`;
    if (nextExhaust !== exhaustKey) {
      exhaustKey = nextExhaust;
      if (exhaust) { lifted.remove(exhaust.pipes, exhaust.flames); exhaust.dispose(); }
      exhaust = createExhaust(spec.exhaustKind, spec.exhaustColor);
      flames = exhaust.flames;
      lifted.add(exhaust.pipes, flames);
    }

    paint.map?.dispose();
    paint.map = pixelTexture(paintLivery(spec, seed));
    paint.needsUpdate = true;
    rim.map?.dispose();
    rim.map = pixelTexture(paintRim(spec.rim, spec.rimColor));
    rim.needsUpdate = true;
    tire.color.setHex(spec.tireColor);

    body.geometry = bodyGeometry(spec.model);
    const hood = spec.champBall ? 'none' : spec.hood;   // a bola de ouro ocupa o capô
    const nextHood = `${hood}|${spec.hoodColor}|${spec.model}`;
    if (nextHood !== hoodKey) {
      hoodKey = nextHood;
      if (hoodOrnament) {
        lifted.remove(hoodOrnament);
        disposeHoodOrnament(hoodOrnament);
      }
      hoodOrnament = createHoodOrnament(hood, spec.hoodColor, spec.model);
      lifted.add(hoodOrnament);
    }

    const nextRoof = `${spec.roof}|${spec.roofColor}|${spec.model}`;
    if (nextRoof !== roofKey) {
      roofKey = nextRoof;
      roof?.dispose();
      roof = createRoofAccessory(spec.roof, spec.roofColor, spec.model);
      lifted.add(roof.group);
    }

    const nextNeon = `${spec.neon}|${spec.neonColor}`;
    if (nextNeon !== neonKey) {
      neonKey = nextNeon;
      neon?.dispose();
      neon = createNeon(spec.neon, spec.neonColor);
      group.add(neon.group);                       // no chão: não sobe com a suspensão
    }

    const nextBumper = `${spec.bumper}|${spec.bumperColor}|${spec.bumperTrimColor}`;
    if (nextBumper !== bumperKey) {
      bumperKey = nextBumper;
      if (bumper) {
        lifted.remove(bumper);
        disposeBumper(bumper);
      }
      bumper = createBumper(spec.bumper, spec.bumperColor, spec.bumperTrimColor);
      lifted.add(bumper);
    }

    const nextAddons = `${spec.model}|${spec.heightKind}|${spec.glassKind}|${spec.bumperTrimColor}`;
    if (nextAddons !== addonsKey) {
      addonsKey = nextAddons;
      addons?.dispose();
      addons = createBodyAddons({ model: spec.model, heightKind: spec.heightKind, glassKind: spec.glassKind, accent: spec.bumperTrimColor });
      lifted.add(addons.group);
    }

    const nextCore = `${spec.coreKind}|${spec.coreColor}|${spec.bumperTrimColor}|${spec.model}`;
    if (nextCore !== coreKey) {
      coreKey = nextCore;
      core?.dispose();
      core = createCore(spec.coreKind, spec.coreColor, spec.bumperTrimColor, spec.model);
      lifted.add(core.group);
    }

    const nextSignature = [spec.model, spec.primary, spec.secondary, spec.decal, spec.decalSpot, spec.decalScale, spec.decalNumber, spec.glyph].join('|');
    if (nextSignature !== signatureKey) {
      signatureKey = nextSignature;
      signature?.dispose();
      signature = createSignatureDetails(spec);
      lifted.add(signature.group);
    }

    const nextMounts = [spec.model, spec.spoiler, spec.spoilerColor, spec.secondary, spec.trimColor, spec.front, spec.frontColor, spec.side, spec.sideColor, spec.louver, spec.louverColor].join('|');
    if (nextMounts !== mountsKey) {
      mountsKey = nextMounts;
      mounts?.dispose();
      mounts = createMounts(spec);
      lifted.add(mounts.group);
    }

    const nextTires = `${spec.tireKind}|${spec.bumperTrimColor}`;
    if (nextTires !== tireKey) {
      tireKey = nextTires;
      tireDetails.forEach(set => set.dispose());
      tireDetails = wheels.map(wheel => {
        const set = createTireDetails(spec.tireKind, wheel.userData.side, spec.bumperTrimColor);
        wheel.add(set.group);
        return set;
      });
    }

    const nextChampion = `${spec.champCrown}|${spec.champStars}|${spec.model}|${spec.roof}|${roofKey}`;
    if (nextChampion !== championKey) {
      championKey = nextChampion;
      if (champion) { lifted.remove(champion.group); champion.dispose(); }
      champion = spec.champCrown ? createChampionCrown(spec.champCrown, spec.model, body.geometry, roof.group, spec.champStars) : null;
      if (champion) lifted.add(champion.group);
    }

    const nextBall = `${spec.champBall}|${spec.model}`;
    if (nextBall !== ballKey) {
      ballKey = nextBall;
      if (ball) { lifted.remove(ball.group); ball.dispose(); }
      ball = spec.champBall ? createChampionBall(spec.champBall, spec.model) : null;
      if (ball) lifted.add(ball.group);
    }

    spoiler.visible = spec.spoiler !== 'none';
    if (spoiler.visible) spoiler.geometry = spoilerGeometry(spec.spoiler, spec.model);
    lifted.position.y = spec.height;

    radiusScale = spec.tire.radius;
    const shape = CAR_SHAPES[spec.model];
    for (const wheel of wheels) {
      const size = radiusScale * (wheel.position.z < 0 ? shape.wheels.front : shape.wheels.rear);
      wheel.scale.set(spec.tire.width, size, size);
      wheel.position.x = wheel.userData.side * (WHEEL_X + (spec.tire.width - 1) * WHEEL_WIDTH / 2);
      wheel.position.y = WHEEL_RADIUS * size;
    }

    if (shape.tireLetters !== lettersKey) {
      lettersKey = shape.tireLetters;
      letters.forEach(set => set.dispose());
      letters = lettersKey ? wheels.map(wheel => {
        const set = tireLettering(wheel.userData.side);
        wheel.add(set.group);
        return set;
      }) : [];
    }
  }

  apply(initialSpec);
  const lights = createCarLights();
  lifted.add(lights.group);

  const cloakPlane = new THREE.Plane(), cloakClones = new Map();
  let cloaked = false;
  const cloakedCopy = material => {
    if (!cloakClones.has(material)) {
      const copy = material.clone();
      copy.clippingPlanes = [cloakPlane];
      cloakClones.set(material, copy);
    }
    return cloakClones.get(material);
  };
  // As peças trocadas por `apply` ou pelo clarão do tiro entram na próxima chamada.
  function swapToCloak(object) {
    if (!object.material || object.userData.cloakCopy === object.material) return;
    object.userData.cloakOriginal = object.material;
    object.material = Array.isArray(object.material) ? object.material.map(cloakedCopy) : cloakedCopy(object.material);
    object.userData.cloakCopy = object.material;
  }
  function restoreFromCloak(object) {
    if (!object.userData.cloakOriginal) return;
    if (object.material === object.userData.cloakCopy) object.material = object.userData.cloakOriginal;
    object.userData.cloakOriginal = object.userData.cloakCopy = null;
  }

  const charClones = new Map();
  let charred = false;
  const charredCopy = material => {
    if (!charClones.has(material)) {
      const copy = material.clone();
      copy.color.multiply(CHAR_TINT);
      charClones.set(material, copy);
    }
    return charClones.get(material);
  };
  function swapToChar(object) {
    if (!object.material) return;
    object.userData.charOriginal = object.material;
    object.material = Array.isArray(object.material) ? object.material.map(charredCopy) : charredCopy(object.material);
  }
  function restoreFromChar(object) {
    if (!object.userData.charOriginal) return;
    object.material = object.userData.charOriginal;
    object.userData.charOriginal = null;
  }

  return {
    group,
    apply,
    setLights: lights.setOn,                         // faróis acesos nos trechos escuros
    roll(distance) {
      const angle = distance / (WHEEL_RADIUS * radiusScale);
      for (const wheel of wheels) wheel.rotation.x -= angle;
    },
    steer(angle) {
      for (const wheel of wheels.slice(0, 2)) wheel.rotation.y = -angle;   // as duas primeiras são as dianteiras
    },
    // Chamado a cada quadro: com o nitro aberto o fogo tremula.
    setNitro(active) {
      flames.visible = active;
      if (!active) return;
      for (const flame of flames.children) {
        flame.scale.z = FLAME_FLICKER[0] + Math.random() * (FLAME_FLICKER[1] - FLAME_FLICKER[0]);
      }
    },
    setFlash(active) {
      if (active === flashing) return;
      flashing = active;
      body.material = spoiler.material = active ? flashMaterial : paint;
    },
    // Chamar a cada quadro, depois de `setFlash` e `setCloak` (destruído não há clarão nem camuflagem).
    setCharred(active) {
      if (neon) neon.group.visible = !active;        // o neon apaga junto
      if (active === charred) return;
      charred = active;
      group.traverse(active ? swapToChar : restoreFromChar);
      if (active) return;
      for (const copy of charClones.values()) copy.dispose();
      charClones.clear();
    },
    // `amount`: 0 inteiro, 1 todo escondido. Chamar depois de posicionar o carro no quadro.
    setCloak(amount) {
      if (amount <= 0) {
        if (!cloaked) return;
        cloaked = false;
        group.traverse(restoreFromCloak);
        for (const copy of cloakClones.values()) copy.dispose();
        cloakClones.clear();
        return;
      }
      cloaked = true;
      group.traverse(swapToCloak);
      group.updateWorldMatrix(true, false);
      const cut = CLOAK_FRONT + (CLOAK_REAR - CLOAK_FRONT) * Math.min(1, amount);
      cloakPlane.set(BACKWARD, -cut).applyMatrix4(group.matrixWorld);   // fica só o que está atrás do corte
    },
  };
}
