import { VIEW } from '../config.js';
import { panelMark } from './uiArt.js';
import { ctxText, textWidth } from '../art/font.js';
import { accessoriesOf, saveWeaponCustoms, WEAPON_PATTERNS } from '../game/weaponCustomization.js';
import { familyOf, fireInterval, selectableWeaponIds, stepSpin, WEAPON_TYPES } from '../game/weaponTypes.js';
import { saveEquipment } from '../game/equipment.js';
import { saveSettings } from '../game/settings.js';
import { BUDGET, loadoutCost, pactBlocked } from '../game/shop.js';
import { buildWeapon, partSummary, variantsFor, WEAPON_PART_KEYS, WEAPON_PARTS } from '../game/weaponParts.js';
import { CROSSHAIR_STYLES, crosshairThumb, drawCrosshair, ORIGINAL_CROSSHAIR_COLOR, paintCrosshairBackdrop } from './crosshair.js';
import { createGunAnimator } from './guns/gunAnimator.js';
import { createGunEffects } from './guns/gunEffects.js';
import { createGunRig } from './guns/gunRig.js';
import { partIcon } from './guns/partIcons.js';
import { createOptionStrip } from './optionStrip.js';
import { COLOR, drawButton, drawSlotTile, drawTooltip, inside, panelBox, pointerOnStage } from './panelKit.js';

// Oficina: a arma fica no centro, atirando e recarregando em demonstração, e cada parte é personalizável.
// À direita, em cima, as peças visuais (grátis); embaixo, as de combate (weaponParts.js), pagas com o saldo da garagem.
// À esquerda, embaixo, a ficha da arma montada, com o que as peças mudaram em destaque.
// A aba MIRA (em cima, à direita) troca as peças pela mira (ui/crosshair.js), que vale para todas as armas: as opções
// aparecem na mesma faixa de miniaturas, e o modelo tem a mesma barra de cor das peças.

const TILE = { width: 46, height: 42, gapX: 48, gapY: 44 };
// As armas usam botões mais baixos, para a lista inteira e a ficha caberem na coluna da esquerda.
const WEAPON_TILE = { ...TILE, height: 25, gapY: 27 };
const LEFT = { x: 6, y: 40, width: 106, height: 16 + Math.ceil(selectableWeaponIds().length / 2) * WEAPON_TILE.gapY + 4, columns: 2 };
const RIGHT = { x: 528, y: 40, width: 106, height: 156, columns: 2 };
const COMBAT = { x: 528, y: 200, width: 106, height: 16 + 2 * 44 + 4, columns: 2 };
const STATS = { x: 6, y: LEFT.y + LEFT.height + 4, width: 106, height: 72 };
const NO_FUNDS_TIME = 1.2;
const BACK_BUTTON = { x: 240, y: 6, width: 160, height: 26 };
const PREVIEW = { x: 320, y: 150, maxWidth: 400, maxScale: 3 };
const DEMO = { pause: 0.9, shotsPerRound: 3, minInterval: 0.55, burstInterval: 0.09, burstShots: 8, spinShots: 36 };
// Tiros de cada rodada da demonstração: a metralhadora precisa de uma rajada longa para os canos chegarem no máximo.
const burstOf = type => (type.spinUp ? DEMO.spinShots : type.automatic ? DEMO.burstShots : DEMO.shotsPerRound);
export const WEAPON_SHORT = {
  m1897: 'M1897', lupara: 'LUPARA', auto5: 'AUTO-5', ppsh41: 'PPSH-41', thompson: 'TOMMY', mg42: 'MG42', m1911: 'M1911', webley: 'WEBLEY', luger: 'LUGER',
  stg44: 'STG 44', garand: 'GARAND', m1carbine: 'CARBINE', kar98k: 'KAR98K', mosin: 'MOSIN', g43: 'GEW 43',
};

const SLOT_DEFS = [
  { key: 'metal', short: 'METAL', label: 'Cor do metal', hasColor: true },
  { key: 'grip', short: 'CABO', label: 'Cor do cabo', hasColor: true },
  { key: 'pattern', short: 'PADRAO', label: 'Padrao do metal', hasColor: true, optionGroup: 'pattern' },
  { key: 'accessory', short: 'ACESS', label: 'Acessorio', hasColor: false, optionGroup: 'accessory' },
  { key: 'flash', short: 'FOGO', label: 'Cor do disparo', hasColor: true },
];
const ORIGINAL_SWATCH = { metal: 0x7c7e82, grip: 0x5a3a26, pattern: 0x4a5a30, flash: 0xffd060 };

const MODE_TABS = { weapon: { x: 530, y: 8, width: 50, height: 22, label: 'ARMA' }, crosshair: { x: 582, y: 8, width: 50, height: 22, label: 'MIRA' } };
const CROSS_PANEL = { x: 528, y: 40, width: 106, height: 16 + 3 * 44 + 4, columns: 2 };
const CROSS_PREVIEW = { x: 224, y: 60, width: 64, height: 44, scale: 3, flashEvery: 2.5, flashTime: 0.25 };
const CROSS_SLOT_TILE = 26;                          // miniatura do botão da peça, em tamanho real
const pixels = value => (value ? `${value} PIXELS` : 'FECHADA');
// Cada ajuste da mira é uma "peça": `field` é o campo em settings.crosshair e `values` as escolhas, uma miniatura cada.
const CROSS_SLOT_DEFS = [
  { field: 'style', short: 'MODELO', label: 'Modelo da mira', hasColor: true, thumb: 28, values: CROSSHAIR_STYLES.map(style => style.id), name: id => CROSSHAIR_STYLES.find(style => style.id === id).label, detail: 'Vale para todas as armas' },
  { field: 'size', short: 'TAMANHO', label: 'Tamanho', thumb: 36, values: [2, 3, 5, 7, 10], name: pixels, detail: 'Comprimento de cada braco' },
  { field: 'thickness', short: 'LINHA', label: 'Espessura', thumb: 36, values: [1, 2, 3], name: value => ['FINA', 'MEDIA', 'GROSSA'][value - 1], detail: 'Grossura das linhas' },
  { field: 'gap', short: 'CENTRO', label: 'Centro', thumb: 36, values: [0, 1, 2, 4, 6, 8], name: pixels, detail: 'Espaco livre no meio da mira' },
  { field: 'outline', short: 'BORDA', label: 'Contorno', thumb: 36, values: [false, true], name: on => (on ? 'COM CONTORNO' : 'SEM CONTORNO'), detail: 'Borda preta: le melhor na neve e no ceu' },
  { field: 'dynamic', short: 'RAJADA', label: 'Mira dinamica', thumb: 36, values: [false, true], name: on => (on ? 'ABRE NA RAJADA' : 'FIXA'), detail: 'Abre ate onde as balas podem ir' },
];

// `equipment` é o mesmo objeto da garagem: as peças de combate saem do saldo dela. `onPurchase` toca o som da compra.
// `settings` são as configurações do jogador: a mira fica em settings.crosshair.
export function createWeaponWorkshop({ stage, customs, equipment, settings, onChange, onPurchase = () => {}, onClose }) {
  const weaponIds = selectableWeaponIds();
  let weaponId = weaponIds[0], rig = null, animator = null, effects = null, demo = null;
  let pointer = { x: -1, y: -1 };

  const screen = { isOpen: false };
  const custom = () => customs[weaponId];

  const weaponTiles = weaponIds.map((id, i) => ({
    id, short: WEAPON_SHORT[id],
    x: LEFT.x + 6 + (i % LEFT.columns) * WEAPON_TILE.gapX,
    y: LEFT.y + 16 + Math.floor(i / LEFT.columns) * WEAPON_TILE.gapY,
    width: WEAPON_TILE.width, height: WEAPON_TILE.height, image: null,
  }));

  const slots = SLOT_DEFS.map((def, i) => ({
    ...def, options: null, thumbs: null,
    x: RIGHT.x + 6 + (i % RIGHT.columns) * TILE.gapX,
    y: RIGHT.y + 16 + Math.floor(i / RIGHT.columns) * TILE.gapY,
    width: TILE.width, height: TILE.height,
  }));
  const combatSlots = WEAPON_PART_KEYS.map((key, i) => ({
    key, combat: true, short: WEAPON_PARTS[key].short, label: WEAPON_PARTS[key].label, hasColor: false, options: null, thumbs: null,
    x: COMBAT.x + 6 + (i % COMBAT.columns) * TILE.gapX,
    y: COMBAT.y + 16 + Math.floor(i / COMBAT.columns) * TILE.gapY,
    width: TILE.width, height: TILE.height,
  }));
  const allSlots = [...slots, ...combatSlots];
  const crossSlots = CROSS_SLOT_DEFS.map((def, i) => ({
    ...def, key: `cross.${def.field}`, cross: true, hasColor: Boolean(def.hasColor), options: null, thumbs: null,
    x: CROSS_PANEL.x + 6 + (i % CROSS_PANEL.columns) * TILE.gapX,
    y: CROSS_PANEL.y + 16 + Math.floor(i / CROSS_PANEL.columns) * TILE.gapY,
    width: TILE.width, height: TILE.height,
  }));
  let active = slots[0], noFunds = 0, mode = 'weapon', crossTile = null;
  const visibleSlots = () => (mode === 'weapon' ? allSlots : crossSlots);

  // As miniaturas da mira mostram a mira atual com só aquele ajuste trocado, em tamanho real.
  const crosshair = () => settings.crosshair;
  const valueOf = (slot, id) => slot.values.find(value => String(value) === id);
  function refreshCrossSlots() {
    for (const slot of crossSlots) {
      slot.options = Object.fromEntries(slot.values.map(value => [String(value), { name: slot.name(value), detail: slot.detail }]));
      slot.thumbs = Object.fromEntries(slot.values.map(value => [String(value), crosshairThumb({ ...crosshair(), [slot.field]: value }, slot.thumb, { spread: slot.field === 'dynamic' && value ? 0.02 : 0 })]));
    }
    crossTile = crosshairThumb(crosshair(), CROSS_SLOT_TILE);
  }
  function saveCrosshair() {
    saveSettings(settings);
    refreshCrossSlots();
  }
  function setMode(next) {
    mode = next;
    active = mode === 'weapon' ? slots[0] : crossSlots[0];
    if (mode === 'crosshair') refreshCrossSlots();
  }

  // Peças de combate da arma na tela. O saldo é conferido como se ela fosse a equipada: a garagem só deixa
  // equipar uma arma se ela couber com as peças dela.
  const combatParts = (id = weaponId) => equipment.weaponParts[id];
  const builtType = () => buildWeapon(weaponId, combatParts());
  const withCombatPart = (key, id) => ({ ...equipment, weaponId, weaponParts: { ...equipment.weaponParts, [weaponId]: { ...combatParts(), [key]: id } } });
  const isEquipped = () => equipment.weaponId === weaponId;

  function refreshCombatSlots() {
    for (const slot of combatSlots) {
      const variants = variantsFor(slot.key, weaponId);
      slot.options = Object.fromEntries(variants.map(([id, variant]) => [id, { name: `${variant.name.toUpperCase()}${variant.price ? `  R$ ${variant.price}` : ''}`, detail: partSummary(variant, weaponId) }]));
      slot.thumbs = Object.fromEntries(variants.map(([id]) => [id, partIcon(slot.key, id)]));
    }
  }

  function chooseCombatPart(slot, id) {
    const next = withCombatPart(slot.key, id);
    if (pactBlocked(next)) { noFunds = NO_FUNDS_TIME; return; }
    if (loadoutCost(next) > loadoutCost({ ...equipment, weaponId })) onPurchase();
    equipment.weaponParts = next.weaponParts;
    saveEquipment(equipment);
    rebuild();                                       // as peças de combate também mudam o desenho
    resetDemo();
  }

  const optionsFor = slot => (slot.optionGroup === 'pattern' ? WEAPON_PATTERNS : accessoriesOf(weaponId));
  const withOption = (group, id) => ({ colors: custom().colors, options: { ...custom().options, [group]: id } });

  function refreshThumbs() {
    refreshCombatSlots();
    for (const tile of weaponTiles) tile.image = createGunRig(tile.id, customs[tile.id], combatParts(tile.id)).snapshot();
    for (const slot of slots) {
      if (!slot.optionGroup) continue;
      slot.options = optionsFor(slot);
      slot.thumbs = Object.fromEntries(Object.keys(slot.options).map(id => [id, createGunRig(weaponId, withOption(slot.optionGroup, id), combatParts()).snapshot()]));
    }
  }

  function resetDemo() {
    const type = builtType();                        // a demonstração atira e recarrega no ritmo das peças escolhidas
    animator = createGunAnimator(weaponId);
    effects = createGunEffects(58);
    demo = { type, ammo: type.magazine, timer: DEMO.pause, shotsLeft: burstOf(type), spin: 0, reloading: false, progress: 0, carrying: false, toLoad: 0, recoil: 0, velocity: 0, flash: 0, seed: 0 };
  }

  function rebuild() {
    rig = createGunRig(weaponId, custom(), combatParts());
    refreshThumbs();
    onChange(weaponId);
    saveWeaponCustoms(customs);
  }

  function selectWeapon(id) {
    weaponId = id;
    rig = createGunRig(id, custom(), combatParts(id));
    refreshThumbs();
    resetDemo();
  }

  const currentId = slot => (slot.cross ? String(crosshair()[slot.field]) : slot.combat ? combatParts()[slot.key] : custom().options[slot.optionGroup]);
  const currentColor = slot => (slot.cross ? crosshair().color : custom().colors[slot.key]);

  const strip = createOptionStrip({
    x: 118, width: 404, top: 36, bottom: 356,
    placement: () => 'bottom',
    getSlot: () => active, currentId, currentColor,
    priceOf: (slot, id) => (slot.combat ? WEAPON_PARTS[slot.key].variants[id].price : null),
    isLocked: (slot, id) => slot.combat && pactBlocked(withCombatPart(slot.key, id)),
    originalSwatch: slot => (slot.cross ? ORIGINAL_CROSSHAIR_COLOR : ORIGINAL_SWATCH[slot.key]),
    onChoose: (slot, id) => {
      if (slot.cross) { crosshair()[slot.field] = valueOf(slot, id); saveCrosshair(); return; }
      if (slot.combat) { chooseCombatPart(slot, id); return; }
      custom().options[slot.optionGroup] = id;
      rebuild();
    },
    onColor: (slot, color) => {
      if (slot.cross) { crosshair().color = color; saveCrosshair(); return; }
      custom().colors[slot.key] = color;
      rebuild();
    },
  });

  addEventListener('mousemove', e => {
    if (!screen.isOpen) return;
    pointer = pointerOnStage(e, stage);
    strip.pointerMove(pointer.x, pointer.y);
  });
  stage.addEventListener('mousedown', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    strip.pointerDown(x, y);
  });
  addEventListener('mouseup', () => strip.pointerUp());
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if (inside(BACK_BUTTON, x, y)) { screen.isOpen = false; onClose(); return; }
    const tab = Object.keys(MODE_TABS).find(key => inside(MODE_TABS[key], x, y));
    if (tab) { if (tab !== mode) setMode(tab); return; }
    const tile = weaponTiles.find(candidate => inside(candidate, x, y));
    if (tile) { if (mode !== 'weapon') setMode('weapon'); selectWeapon(tile.id); return; }
    const slot = visibleSlots().find(candidate => inside(candidate, x, y));
    if (slot) { active = slot; return; }
    strip.click(x, y);
  });

  // Roteiro da demonstração: alguns tiros, recarga e recomeça.
  function fireDemo() {
    demo.ammo--;
    demo.flash = 0.07;
    demo.seed = Math.random();
    demo.velocity += demo.type.recoil * 11;
    animator.fire();
    const [mx, my] = rig.art.muzzle, [px, py] = rig.art.pivot;
    effects.puffSmoke(mx - px, my - py, rig.art.smoke);
  }

  function stepDemo(dt) {
    // Metralhadora: os canos aceleram durante a rajada e param devagar depois dela.
    demo.spin = stepSpin(demo.type, demo.spin, !demo.reloading && demo.shotsLeft > 0 && demo.ammo > 0 && demo.timer <= DEMO.pause * 0.5, dt);
    if (demo.reloading) {
      demo.progress += dt / demo.type.roundTime;
      if (demo.progress >= 0.5) demo.carrying = true;
      if (demo.progress >= 1) {
        const amount = demo.type.reloadsWholeMagazine ? demo.toLoad : 1;
        demo.ammo += amount;
        demo.toLoad -= amount;
        demo.progress = 0;
        demo.carrying = false;
        if (demo.toLoad <= 0) {
          demo.reloading = false;
          demo.timer = DEMO.pause;
          demo.shotsLeft = burstOf(demo.type);
        }
      }
      return;
    }
    if ((demo.timer -= dt) > 0) return;
    if (demo.shotsLeft > 0 && demo.ammo > 0) {
      fireDemo();
      demo.shotsLeft--;
      demo.timer = demo.type.spinUp ? fireInterval(demo.type, demo.spin) : demo.type.automatic ? DEMO.burstInterval : Math.max(demo.type.interval, DEMO.minInterval);
    } else {
      demo.reloading = true;
      demo.progress = 0;
      demo.carrying = false;
      demo.toLoad = demo.type.magazine - demo.ammo;
    }
  }

  function updateDemo(dt) {
    stepDemo(dt);
    demo.flash -= dt;
    const { stiffness, damping } = rig.art.recoil;
    demo.velocity += (-stiffness * demo.recoil - damping * demo.velocity) * dt;
    demo.recoil += demo.velocity * dt;

    const events = animator.update(dt, { reloading: demo.reloading, ammo: demo.ammo, capacity: demo.type.magazine, roundProgress: demo.progress, carrying: demo.carrying, spin: demo.spin });
    const [ex, ey] = rig.art.eject, [px, py] = rig.art.pivot;
    for (const { eject } of events) for (let i = 0; i < eject; i++) effects.ejectCasing(ex - px, ey - py, rig.art.casing);
    effects.update(dt);
  }

  function drawPreview(ctx) {
    const scale = Math.min(PREVIEW.maxScale, Math.floor(PREVIEW.maxWidth / rig.art.size[0]));
    ctx.save();
    const [width, height] = rig.art.size, [pivotX, pivotY] = rig.art.pivot;
    ctx.translate(PREVIEW.x + (pivotX - width / 2) * scale, PREVIEW.y + (pivotY - height / 2) * scale);
    ctx.scale(scale, scale);
    ctx.save();
    const { back, up, tilt } = rig.art.recoil;
    ctx.translate(demo.recoil * back * 0.8, -demo.recoil * up * 0.65);
    ctx.rotate(demo.recoil * tilt * 0.75);
    rig.draw(ctx, animator.pose);
    if (demo.flash > 0) rig.drawFlash(ctx, demo.seed);
    ctx.restore();
    effects.draw(ctx);
    ctx.restore();
  }

  // Prévia da mira, ampliada, sobre um pedaço de pista. Com a mira dinâmica ela abre e fecha como numa rajada;
  // de tempos em tempos pisca a cor de acerto.
  const crossCanvas = document.createElement('canvas');
  crossCanvas.width = CROSS_PREVIEW.width;
  crossCanvas.height = CROSS_PREVIEW.height;
  function drawCrosshairPreview(ctx) {
    const p = crossCanvas.getContext('2d'), { width, height, scale } = CROSS_PREVIEW, t = performance.now() / 1000;
    paintCrosshairBackdrop(p, width, height);
    drawCrosshair(p, width / 2, height / 2, crosshair(), { hit: t % CROSS_PREVIEW.flashEvery < CROSS_PREVIEW.flashTime, spread: 0.025 * (0.5 + 0.5 * Math.sin(t * 2.4)) });
    const box = { x: CROSS_PREVIEW.x, y: CROSS_PREVIEW.y, width: width * scale, height: height * scale };
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(box.x - 2, box.y - 2, box.width + 4, box.height + 4);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(crossCanvas, box.x, box.y, box.width, box.height);
    ctx.restore();
    const hint = crosshair().dynamic ? 'ABRE NA RAJADA E PISCA NO ACERTO' : 'FIXA, PISCA NO ACERTO';
    ctxText(ctx, hint, Math.round(VIEW.width / 2 - textWidth(hint) / 2), box.y + box.height + 6, COLOR.muted);
    ctx.drawImage(crossTile, Math.round(VIEW.width / 2 - CROSS_SLOT_TILE / 2), box.y + box.height + 16);   // em tamanho real
  }

  const labelOf = slot => slot.label;

  function hoveredInfo() {
    const fromStrip = strip.hoverInfo(pointer, labelOf(active));
    if (fromStrip) return fromStrip;
    if (inside(MODE_TABS.crosshair, pointer.x, pointer.y)) return { title: 'Mira', detail: 'Personalizar a mira de todas as armas' };
    if (inside(MODE_TABS.weapon, pointer.x, pointer.y)) return { title: 'Arma', detail: 'Pecas visuais e de combate' };
    const tile = weaponTiles.find(candidate => inside(candidate, pointer.x, pointer.y));
    if (tile) return { title: WEAPON_TYPES[tile.id].label, detail: 'Trocar de arma' };
    const slot = visibleSlots().find(candidate => inside(candidate, pointer.x, pointer.y));
    if (!slot) return null;
    if (slot.combat || slot.cross) {
      const option = slot.options[currentId(slot)];
      return { title: `${labelOf(slot)}: ${option.name}`, detail: option.detail };
    }
    return { title: slot.optionGroup ? slot.options[currentId(slot)].name : labelOf(slot), detail: labelOf(slot) };
  }

  // Ficha da arma montada; o que as peças mudaram aparece em destaque.
  function drawStats(ctx) {
    const base = WEAPON_TYPES[weaponId], type = builtType();
    const rows = [
      ['DANO', Math.round(type.damage), Math.round(base.damage)],
      ['TIROS/S', (1 / type.interval).toFixed(1), (1 / base.interval).toFixed(1)],
      ['RECUO', `${Math.round(type.kick.up / base.kick.up * 100)}%`, '100%'],
      ['MIRA VOLTA', `${Math.round(type.kick.recover / base.kick.recover * 100)}%`, '100%'],
      ['RECARGA', `${type.roundTime.toFixed(2)}S`, `${base.roundTime.toFixed(2)}S`],
      ['PENTE/RES', `${type.magazine}/${type.reserve}`, `${base.magazine}/${base.reserve}`],
    ];
    panelBox(ctx, STATS);
    ctxText(ctx, 'FICHA', STATS.x + 6, STATS.y + 4, COLOR.selected);
    rows.forEach(([label, value, original], i) => {
      const y = STATS.y + 14 + i * 9, text = String(value);
      ctxText(ctx, label, STATS.x + 6, y, COLOR.muted);
      ctxText(ctx, text, STATS.x + STATS.width - 6 - textWidth(text), y, text === String(original) ? COLOR.text : COLOR.selected);
    });
  }

  screen.draw = ctx => {
    ctx.fillStyle = COLOR.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (mode === 'weapon') drawPreview(ctx);
    else drawCrosshairPreview(ctx);

    panelBox(ctx, { x: 6, y: 6, width: 106, height: 26 });
    ctxText(ctx, 'OFICINA', 6 + Math.floor((106 - textWidth('OFICINA')) / 2), 10, COLOR.text);
    const balance = BUDGET - loadoutCost(equipment);
    const funds = noFunds > 0 ? 'PACTO: SEM DEFESA' : `SALDO R$ ${balance}`;
    ctxText(ctx, funds, 6 + Math.floor((106 - textWidth(funds)) / 2), 20, noFunds > 0 || balance < 0 ? COLOR.danger : COLOR.selected);
    drawButton(ctx, BACK_BUTTON, '< VOLTAR', inside(BACK_BUTTON, pointer.x, pointer.y));
    panelBox(ctx, { x: 528, y: 6, width: 106, height: 26 });
    for (const [key, tab] of Object.entries(MODE_TABS)) drawButton(ctx, tab, tab.label, inside(tab, pointer.x, pointer.y), { style: 'tab', active: mode === key });

    panelBox(ctx, LEFT);
    ctxText(ctx, 'ARMA', LEFT.x + 6, LEFT.y + 5, COLOR.selected);
    panelMark(ctx, LEFT, 'gun', COLOR.muted);
    for (const tile of weaponTiles) drawSlotTile(ctx, tile, { image: tile.image, active: tile.id === weaponId, hovered: inside(tile, pointer.x, pointer.y) });

    if (mode === 'crosshair') {
      panelBox(ctx, CROSS_PANEL);
      ctxText(ctx, 'MIRA', CROSS_PANEL.x + 6, CROSS_PANEL.y + 5, COLOR.selected);
      for (const slot of crossSlots) {
        drawSlotTile(ctx, slot, { image: crossTile, chipColor: slot.hasColor ? crosshair().color : null, active: slot === active, hovered: inside(slot, pointer.x, pointer.y) });
      }
    }
    if (mode === 'weapon') {
      panelBox(ctx, RIGHT);
      ctxText(ctx, 'PECAS', RIGHT.x + 6, RIGHT.y + 5, COLOR.selected);
      panelMark(ctx, RIGHT, 'external', COLOR.muted);
      for (const slot of slots) {
        const color = slot.hasColor ? currentColor(slot) : null;
        drawSlotTile(ctx, slot, {
          image: slot.optionGroup ? slot.thumbs[currentId(slot)] : null,
          color: color ?? ORIGINAL_SWATCH[slot.key], chipColor: color,
          active: slot === active, hovered: inside(slot, pointer.x, pointer.y),
        });
      }

      panelBox(ctx, COMBAT);
      ctxText(ctx, 'COMBATE', COMBAT.x + 6, COMBAT.y + 5, COLOR.selected);
      panelMark(ctx, COMBAT, 'passive', COLOR.muted);
      for (const slot of combatSlots) {
        drawSlotTile(ctx, slot, { image: slot.thumbs[currentId(slot)], chipColor: null, active: slot === active, hovered: inside(slot, pointer.x, pointer.y) });
      }
    }
    drawStats(ctx);

    const label = mode === 'weapon' ? WEAPON_TYPES[weaponId].label : 'MIRA: VALE PARA TODAS AS ARMAS';
    ctxText(ctx, label, Math.round(VIEW.width / 2 - textWidth(label) / 2), 46, COLOR.selected);
    if (mode === 'weapon' && !isEquipped()) {
      const note = 'NAO EQUIPADA: AS PECAS DE COMBATE SO CONTAM AO EQUIPAR';
      ctxText(ctx, note, Math.round(VIEW.width / 2 - textWidth(note) / 2), 56, COLOR.muted);
    }

    strip.draw(ctx, pointer);
    const info = hoveredInfo();
    if (info) drawTooltip(ctx, info, pointer.x, strip.box().y - 34);
  };

  screen.update = dt => {
    if (!screen.isOpen) return;
    noFunds = Math.max(0, noFunds - dt);
    strip.applyPending();
    updateDemo(dt);
  };
  screen.open = id => {
    screen.isOpen = true;
    mode = 'weapon';
    active = slots[0];
    selectWeapon(id);
  };
  screen.selectSlot = key => { active = slots.find(slot => slot.key === key); };   // só as peças visuais
  return screen;
}
