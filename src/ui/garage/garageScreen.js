import { ctxText, textWidth } from '../../art/font.js';
import { panelMark } from '../uiArt.js';
import { PARTS } from '../../cabin/parts/index.js';
import { PART_KEYS, partsCost } from '../../game/carUpgrades.js';
import { equipForcedWeapon, releaseForcedWeapon, saveEquipment, savedParts, savedTrunk } from '../../game/equipment.js';
import { loadSavedCars, SAVED_CAR_SLOTS, storeSavedCars } from '../../game/savedCars.js';
import { BUDGET, fitsBudget, loadoutCost, maxUpgradeLevel, pactBlocked, trunkUnits } from '../../game/shop.js';
import { TRAP_TYPES } from '../../game/trapTypes.js';
import { WEAPON_TYPES } from '../../game/weaponTypes.js';
import { savedWeaponParts, weaponPartsCost } from '../../game/weaponParts.js';
import { Raster } from '../../art/raster.js';
import { CAR_SLOTS, loadCarSelection, randomizeLook, resolveCarSpec, saveCarSelection } from '../../world/car/carOptions.js';
import { createNameField } from '../nameField.js';
import { capturePointer } from '../../core/input.js';
import { createOptionStrip } from '../optionStrip.js';
import { COLOR, drawButton, drawCorners, drawSlotTile, drawTooltip, inside, markClickable, outline, panelBox, pointerOnStage } from '../panelKit.js';
import { createGarageScene } from './garageScene.js';
import { createReadyPanel } from './readyPanel.js';
import { createSavedCarsPanel } from './savedCarsPanel.js';
import { createStatsPanel } from './statsPanel.js';
import { exteriorThumb, interiorThumb, weaponThumb } from './garageThumbs.js';
import { createPitScreen } from './pitScreen.js';
import { createTrunkPanel } from './trunkPanel.js';
import { createUpgradesPanel } from './upgradesPanel.js';

// Garagem antes da corrida: à esquerda o interior e o equipamento, à direita o exterior. Ao clicar numa
// peça, a faixa mostra as opções dela e, quando houver, o seletor de cores. Com a partida em andamento (intervalo entre
// as corridas) no lugar dela aparece a tela de ajustes (pitScreen.js), sem nada de aparência.

// As duas colunas têm a mesma largura (152), as mesmas miniaturas e três por linha; o carro e a faixa de opções
// ficam no meio.
const TILE = { width: 46, height: 42, gapX: 48, gapY: 44 };
const LEFT_TILE = TILE;
const COLUMN_WIDTH = 152, LEFT_X = 6, RIGHT_X = 640 - 6 - COLUMN_WIDTH;
const MIDDLE = { x: LEFT_X + COLUMN_WIDTH + 6, width: RIGHT_X - 6 - (LEFT_X + COLUMN_WIDTH + 6) };
const LEFT = { x: LEFT_X, y: 40, width: COLUMN_WIDTH, columns: 3 };
const RIGHT = { x: RIGHT_X, y: 40, width: COLUMN_WIDTH, columns: 3 };
const EQUIPMENT = { x: LEFT_X, y: 196, width: COLUMN_WIDTH, columns: 3 };
const UPGRADE_PANEL = { x: LEFT_X, y: 299, width: COLUMN_WIDTH };   // a altura sai do número de melhorias (upgradesPanel.js)
const NO_FUNDS_TIME = 1.2, NOTICE_TIME = 4;
const TRUNK_BUTTON = { x: LEFT_X, y: 263, width: COLUMN_WIDTH, height: 34 };
const FUNDS_BOX = { x: LEFT_X, y: 6, width: COLUMN_WIDTH, height: 28 };
const NAME_BOX = { x: RIGHT_X, y: 6, width: COLUMN_WIDTH, height: 28 };
const SAVED_CARS_BUTTON = { x: RIGHT_X, y: 284, width: COLUMN_WIDTH, height: 22 };
const STATS_BUTTON = { x: RIGHT_X, y: 310, width: COLUMN_WIDTH, height: 22 };
// Linha de cima, entre as colunas: menu, pronto e oficina.
const MENU_BUTTON = { x: MIDDLE.x, y: 6, width: 86, height: 26 };
const NEXT_BUTTON = { x: MIDDLE.x + 90, y: 6, width: MIDDLE.width - 180, height: 26 };
const WORKSHOP_BUTTON = { x: MIDDLE.x + MIDDLE.width - 86, y: 6, width: 86, height: 26 };
const BANNER_Y = 35, BANNER_HEIGHT = 18;             // aviso do próximo mapa, logo abaixo do botão de pronto
const INTERIOR_SHORT = { wheel: 'VOLANTE', shifter: 'CAMBIO', nitro: 'NITRO', extinguisher: 'EXTINT', health: 'VIDA', charm: 'ENFEITE', cabinColor: 'COR', hands: 'MAOS' };
const COLOR_ONLY_INTERIOR = new Set(['cabinColor']);
const NO_COLOR_INTERIOR = new Set(['hands']);
// As mãos são peça da cabine (a vista mostra o interior), mas o painel CABINE está cheio: ficam ao lado da arma.
const CABIN_PANEL_KEYS = Object.keys(PARTS).filter(key => key !== 'hands');
const ORIGINAL_SWATCH = { nitro: 0x8c251a, extinguisher: 0xc8261a, cabinColor: 0x4b2825 };   // amostra quando a peça está na cor original

// Dado de pixel para o botão de sortear o visual.
function diceThumb() {
  const r = new Raster(40, 28);
  r.rect(11, 3, 20, 20, 0x101012);
  r.rect(12, 4, 18, 18, 0xf0ece0);
  r.rect(12, 20, 18, 2, 0xb8b4a8);
  for (const [x, y] of [[15, 7], [25, 7], [20, 12], [15, 17], [25, 17]]) r.rect(x, y, 2, 2, 0xb01820);
  return r.commit();
}

// Opções de arma e do bagageiro: `name` e `detail` aparecem ao passar o mouse.
const weaponOptions = () => Object.fromEntries(Object.values(WEAPON_TYPES).map(type => [type.id, {
  name: `${type.label}: ${type.summary}`, detail: `R$ ${type.price}  DANO ${type.damage}  ALCANCE ${type.range}  BALAS ${type.magazine + type.reserve}`,
}]));

export function createGarageScreen({ stage, cabin, customs, equipment, getName, setName, getReadyRoster, getUpcomingBiome = () => null, onPurchase = () => {}, onKickPlayer, onGunChange = () => {}, onProceed, onBetweenRacesEnd, onBack, onOpenWorkshop }) {
  const carSelection = loadCarSelection();
  // As peças de desempenho (para-choque, pneus, vidro, suspensão) valem pelo que está no equipamento comprado.
  const syncPartsToCar = () => { for (const key of PART_KEYS) carSelection.options[key] = equipment.parts[key]; };
  equipment.parts = savedParts(equipment.parts);
  syncPartsToCar();
  const carScene = createGarageScene(resolveCarSpec(carSelection));

  // O painel do carro tem duas abas: aparência (grátis) e desempenho (peças com preço e efeito).
  const performanceKeys = ['bumper', 'bumperTrim', 'tire', 'glass', 'height', 'exhaust', 'core'];
  const lookKeys = Object.keys(CAR_SLOTS).filter(key => !performanceKeys.includes(key));
  const tabOf = key => (performanceKeys.includes(key) ? 'performance' : 'look');

  const makeSlot = (group, key, index, panel, short, thumbOf, options, hasColor, tile = TILE) => ({
    group, key, short, options, hasColor, tab: group === 'exterior' ? tabOf(key) : null,
    thumbs: options ? Object.fromEntries(Object.entries(options).map(([id, option]) => [id, thumbOf(key, option)])) : null,
    x: panel.x + 6 + (index % panel.columns) * tile.gapX,
    y: panel.y + 16 + Math.floor(index / panel.columns) * tile.gapY,
    width: tile.width, height: tile.height,
  });

  const slots = [
    ...CABIN_PANEL_KEYS.map((key, i) => makeSlot('interior', key, i, LEFT, INTERIOR_SHORT[key], interiorThumb, COLOR_ONLY_INTERIOR.has(key) ? null : PARTS[key].options, !NO_COLOR_INTERIOR.has(key), LEFT_TILE)),
    makeSlot('interior', 'hands', 1, EQUIPMENT, INTERIOR_SHORT.hands, interiorThumb, PARTS.hands.options, false, LEFT_TILE),
    ...[...lookKeys, ...performanceKeys].map(key => makeSlot('exterior', key, (tabOf(key) === 'look' ? lookKeys : performanceKeys).indexOf(key), RIGHT, CAR_SLOTS[key].short, exteriorThumb, CAR_SLOTS[key].options ?? null, CAR_SLOTS[key].colorDefault !== undefined)),
  ];

  const equipmentSlots = [
    { key: 'weapon', short: 'ARMA', label: 'Arma', options: weaponOptions(), thumbOf: id => weaponThumb(id, customs[id], equipment.weaponParts?.[id]) },
  ].map((slot, i) => ({
    ...slot, group: 'equipment', hasColor: false, thumbs: null,
    x: EQUIPMENT.x + 6 + (i % EQUIPMENT.columns) * LEFT_TILE.gapX,
    y: EQUIPMENT.y + 16 + Math.floor(i / EQUIPMENT.columns) * LEFT_TILE.gapY,
    width: LEFT_TILE.width, height: LEFT_TILE.height,
  }));
  slots.push(...equipmentSlots);

  // As miniaturas das armas mudam quando elas são personalizadas na oficina.
  function refreshEquipmentThumbs() {
    for (const slot of equipmentSlots) slot.thumbs = Object.fromEntries(Object.keys(slot.options).map(id => [id, slot.thumbOf(id)]));
  }
  refreshEquipmentThumbs();

  // Depois das peças de aparência vem o botão que sorteia o visual inteiro (peças grátis e cores).
  const RANDOM_TILE = {
    short: 'SORTEAR', image: diceThumb(),
    x: RIGHT.x + 6 + (lookKeys.length % RIGHT.columns) * TILE.gapX,
    y: RIGHT.y + 16 + Math.floor(lookKeys.length / RIGHT.columns) * TILE.gapY,
    width: TILE.width, height: TILE.height,
  };

  const leftRows = Math.ceil(CABIN_PANEL_KEYS.length / LEFT.columns);
  const rightRows = Math.ceil((lookKeys.length + 1) / RIGHT.columns);
  const leftPanel = { ...LEFT, height: 16 + leftRows * LEFT_TILE.gapY + 4 };
  const rightPanel = { ...RIGHT, height: 16 + rightRows * TILE.gapY + 4 };
  const equipmentPanel = { ...EQUIPMENT, height: 16 + Math.ceil(equipmentSlots.length / EQUIPMENT.columns) * LEFT_TILE.gapY + 4 };

  let rightTab = 'look';
  const isShown = slot => slot.group !== 'exterior' || slot.tab === rightTab;
  const shownSlots = () => slots.filter(isShown);
  const TABS = [{ id: 'look', label: 'APARENCIA', x: RIGHT.x + 4, width: 68 }, { id: 'performance', label: 'DESEMPENHO', x: RIGHT.x + 76, width: 72 }]
    .map(tab => ({ ...tab, y: RIGHT.y + 3, height: 12 }));
  function selectTab(id) {
    rightTab = id;
    if (!isShown(active)) active = shownSlots().find(slot => slot.group === 'exterior');
  }
  let active = slots.find(slot => slot.key === 'body');
  let browsing = false, browseDone = null;           // aberta só para personalizar (menu ou sala), sem corrida; `browseDone` diz para onde voltar
  let noFunds = 0, betweenRaces = 0;                 // segundos que restam do intervalo; 0 fora dele
  let lockedWeapon = null;                           // arma do sorteio do multiplayer (game/weaponDraft.js): a única que dá para equipar
  let notice = null, noticeTime = 0;                 // aviso curto no lugar do saldo
  let waitLabel = 'AGUARDANDO...';
  let waitsForHost = false, waiting = false;         // online: o intervalo termina quando o admin largar
  const nameField = createNameField({ box: NAME_BOX, getName, setName });
  const readyPanel = createReadyPanel({ getRoster: getReadyRoster, onKick: onKickPlayer });

  const savedCars = loadSavedCars();
  const savedCarsPanel = createSavedCarsPanel({
    slotCount: SAVED_CAR_SLOTS,
    describe: index => {
      const saved = savedCars[index];
      return saved && `${WEAPON_TYPES[saved.equipment.weaponId].label}  R$ ${loadoutCost({ ...saved.equipment, trunk: savedTrunk(saved.equipment) })}`;
    },
    nameOf: index => savedCars[index]?.name ?? '',
    isActive: () => screen.isOpen,
    onSave: (index, name) => {
      savedCars[index] = { name, selection: structuredClone(carSelection), cabin: structuredClone(cabin.loadout), equipment: structuredClone(equipment) };
      storeSavedCars(savedCars);
    },
    onLoad: index => useSavedCar(savedCars[index]),
    onDelete: index => {
      savedCars[index] = null;
      storeSavedCars(savedCars);
    },
  });

  function useSavedCar(saved) {
    Object.assign(carSelection.options, saved.selection.options);
    Object.assign(carSelection.colors, saved.selection.colors);
    refreshCar();
    for (const kind of Object.keys(PARTS)) {
      cabin.setPart(kind, PARTS[kind].options[saved.cabin[kind]] ? saved.cabin[kind] : PARTS[kind].default);   // carros salvos antes de uma peça existir
      cabin.setPartColor(kind, saved.cabin.colors?.[kind] ?? null);
    }
    const savedEquipment = { ...structuredClone(saved.equipment), trunk: savedTrunk(saved.equipment), parts: savedParts(saved.equipment.parts), weaponParts: savedWeaponParts(saved.equipment.weaponParts) };
    delete savedEquipment.ownWeaponId;
    if (lockedWeapon) Object.assign(savedEquipment, { weaponId: lockedWeapon, ownWeaponId: equipment.ownWeaponId });   // com arma sorteada, o carro salvo vem com ela
    if (fitsBudget(savedEquipment)) {
      Object.assign(equipment, savedEquipment);
      saveEquipment(equipment);
    } else {
      noFunds = NO_FUNDS_TIME;                       // os preços mudaram: leva só a aparência
    }
    syncPartsToCar();
    refreshCar();
  }
  let pointer = { x: -1, y: -1 }, dragging = false;

  const screen = { isOpen: false, get view() { return !inMatch() && active.group === 'interior' ? 'cabin' : 'car'; } };

  function currentId(slot) {
    if (slot.group === 'interior') return cabin.loadout[slot.key];
    if (slot.group === 'exterior') return carSelection.options[slot.key];
    return equipment.weaponId;
  }
  const currentColor = slot => (slot.group === 'interior' ? cabin.loadout.colors[slot.key] : carSelection.colors[slot.key]);
  const labelOf = slot => (slot.label ?? (slot.group === 'interior' ? PARTS[slot.key].label : CAR_SLOTS[slot.key].label));

  function refreshCar() {
    carScene.apply(resolveCarSpec(carSelection));
    saveCarSelection(carSelection);
  }

  const withChoice = (slot, id) => ({ ...equipment, weaponId: id });

  function purchase(next) {
    if (pactBlocked(next)) { showNotice('PACTO: SEM DEFESA'); return false; }
    if (!fitsBudget(next)) { noFunds = NO_FUNDS_TIME; return false; }
    if (loadoutCost(next) > loadoutCost(equipment)) onPurchase();      // só gastar faz barulho de compra; devolver não
    Object.assign(equipment, next);
    saveEquipment(equipment);
    return true;
  }

  const chooseEquipment = (slot, id) => {
    if (lockedWeapon && id !== lockedWeapon) { showNotice('ARMA SORTEADA'); return false; }
    return purchase(withChoice(slot, id));
  };
  function showNotice(text) {
    notice = text;
    noticeTime = NOTICE_TIME;
  }

  function changeUpgrade(id, delta) {
    const level = equipment.upgrades[id] + delta;
    if (level < 0 || level > maxUpgradeLevel(id)) return;
    purchase({ ...equipment, upgrades: { ...equipment.upgrades, [id]: level } });
  }

  // Quantidade de um item do bagageiro; recusa se passar do limite do item ou do saldo.
  const withTrunk = (id, count) => ({ ...equipment, trunk: { ...equipment.trunk, [id]: count } });
  function setTrunkCount(id, count) {
    if (!TRAP_TYPES[id] || !Number.isInteger(count) || count < 0 || count > TRAP_TYPES[id].maxCharges) return false;
    return purchase(withTrunk(id, count));
  }
  const trunkPanel = createTrunkPanel({
    getTrunk: () => equipment.trunk,
    canSet: (id, count) => fitsBudget(withTrunk(id, count)),
    setCount: setTrunkCount,
    funds: () => BUDGET - loadoutCost(equipment),
  });

  const statsPanel = createStatsPanel({ getEquipment: () => equipment });
  const upgradesPanel = createUpgradesPanel({ ...UPGRADE_PANEL, equipment, onChange: changeUpgrade });

  // Com a partida em andamento (contando o intervalo ou esperando a largada) vale a tela de ajustes.
  const inMatch = () => betweenRaces > 0 || waiting;
  const pit = createPitScreen({
    equipment,
    carSlots: PART_KEYS.map(key => ({ ...slots.find(slot => slot.key === key), label: CAR_SLOTS[key].label })),
    weaponSlot: equipmentSlots[0],
    lockedWeapon: () => lockedWeapon,
    onChoosePart: (slot, id) => choose(slot, id),
    onChooseWeapon: id => chooseEquipment(equipmentSlots[0], id),
    onChooseWeaponPart: next => {                    // as peças de combate também mudam o desenho da arma
      if (!purchase(next)) return;
      refreshEquipmentThumbs();
      onGunChange(equipment.weaponId);
    },
    onUpgrade: changeUpgrade,
    onOpenTrunk: () => { trunkPanel.isOpen = true; },
    onOpenStats: () => { statsPanel.isOpen = true; },
  });

  const isPartSlot = slot => slot.group === 'exterior' && PART_KEYS.includes(slot.key);
  const withPart = (slot, id) => ({ ...equipment, parts: { ...equipment.parts, [slot.key]: id } });

  const priceOfEquipment = (slot, id) => {
    if (isPartSlot(slot)) return slot.options[id].price;
    if (slot.group !== 'equipment') return null;
    return WEAPON_TYPES[id].price + weaponPartsCost(id, equipment.weaponParts?.[id]);   // a arma já com as peças de combate dela
  };

  function choose(slot, id) {
    if (slot.group === 'equipment') {
      chooseEquipment(slot, id);
    } else if (slot.group === 'interior') {
      cabin.setPart(slot.key, id);
    } else if (isPartSlot(slot)) {
      if (!purchase(withPart(slot, id))) return;
      carSelection.options[slot.key] = id;
      refreshCar();
    } else {
      carSelection.options[slot.key] = id;
      refreshCar();
    }
  }

  // `color` nulo volta à cor original da peça.
  function setColor(slot, color) {
    if (slot.group === 'interior') {
      cabin.setPartColor(slot.key, color);
    } else {
      carSelection.colors[slot.key] = color ?? CAR_SLOTS[slot.key].colorDefault;
      refreshCar();
    }
  }

  // No interior a faixa fica no alto para não cobrir o volante; o enfeite pende do retrovisor, então nele vai para baixo.
  const stripPlacement = slot => (slot.group === 'interior' && slot.key !== 'charm' ? 'top' : 'bottom');

  // O aviso do próximo mapa aparece na garagem de corrida (não quando ela só abre para personalizar o carro).
  const upcomingBiome = () => (browsing ? null : getUpcomingBiome());
  const stripTop = () => (upcomingBiome() ? BANNER_Y + BANNER_HEIGHT + 3 : 36);

  const strip = createOptionStrip({
    x: MIDDLE.x, width: MIDDLE.width, top: stripTop, bottom: 356,
    placement: stripPlacement,
    getSlot: () => active, currentId, currentColor,
    priceOf: priceOfEquipment,
    isLocked: (slot, id) => (isPartSlot(slot) ? !fitsBudget(withPart(slot, id)) : slot.group === 'equipment' && ((lockedWeapon && id !== lockedWeapon) || !fitsBudget(withChoice(slot, id)))),
    originalSwatch: slot => ORIGINAL_SWATCH[slot.key],
    onChoose: choose, onColor: setColor,
  });

  const overPit = (x, y) => statsPanel.isOpen || trunkPanel.isOpen || readyPanel.contains(x, y) || inside(NEXT_BUTTON, x, y) || pit.contains(x, y);
  const overUi = (x, y) => (inMatch() ? overPit(x, y) : overGarage(x, y));
  const overGarage = (x, y) => savedCarsPanel.isOpen || statsPanel.isOpen || inside(STATS_BUTTON, x, y) || readyPanel.contains(x, y) || inside(NAME_BOX, x, y) || inside(SAVED_CARS_BUTTON, x, y) || trunkPanel.isOpen || inside(TRUNK_BUTTON, x, y) || inside(upgradesPanel.box, x, y) || inside(equipmentPanel, x, y) || inside(WORKSHOP_BUTTON, x, y) || inside(leftPanel, x, y) || inside(rightPanel, x, y) || strip.contains(x, y) || inside(NEXT_BUTTON, x, y) || inside(MENU_BUTTON, x, y);

  addEventListener('mousemove', e => {
    if (!screen.isOpen) return;
    pointer = pointerOnStage(e, stage);
    if ((inMatch() || !strip.pointerMove(pointer.x, pointer.y)) && dragging) carScene.rotateBy(e.movementX * 0.012);
  });
  stage.addEventListener('mousedown', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if ((!inMatch() && strip.pointerDown(x, y)) || screen.view !== 'car' || overUi(x, y)) return;
    dragging = true;
    carScene.setDragging(true);
  });
  addEventListener('mouseup', () => {
    dragging = false;
    strip.pointerUp();
    carScene.setDragging(false);
  });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if (savedCarsPanel.isOpen) { savedCarsPanel.click(x, y); return; }
    if (trunkPanel.isOpen) { trunkPanel.click(x, y); return; }
    if (statsPanel.isOpen) { statsPanel.click(x, y); return; }
    if (readyPanel.click(x, y)) return;
    if (inside(NEXT_BUTTON, x, y)) {
      if (betweenRaces > 0 && !waitsForHost) capturePointer(stage);   // o navegador só captura o mouse dentro de um clique
      screen.proceed();
      return;
    }
    if (inMatch()) { pit.click(x, y); return; }
    if (nameField.click(x, y)) return;
    if (inside(SAVED_CARS_BUTTON, x, y)) { savedCarsPanel.isOpen = true; return; }
    if (inside(STATS_BUTTON, x, y)) { statsPanel.isOpen = true; return; }
    if (betweenRaces <= 0 && !waiting && !browsing && inside(MENU_BUTTON, x, y)) { screen.isOpen = false; onBack(); return; }
    if (inside(WORKSHOP_BUTTON, x, y)) { screen.isOpen = false; onOpenWorkshop(equipment.weaponId); return; }
    if (inside(TRUNK_BUTTON, x, y)) { trunkPanel.isOpen = true; return; }
    if (upgradesPanel.click(x, y)) return;
    const tab = TABS.find(candidate => inside(candidate, x, y));
    if (tab) { selectTab(tab.id); return; }
    if (rightTab === 'look' && inside(RANDOM_TILE, x, y)) { randomizeLook(carSelection, lookKeys); refreshCar(); return; }
    const slot = shownSlots().find(candidate => inside(candidate, x, y));
    if (slot) { active = slot; return; }
    strip.click(x, y);
  });

  // Resumo das peças de desempenho escolhidas, abaixo das miniaturas da aba.
  function drawPartsSummary(ctx) {
    const top = RIGHT.y + 16 + Math.ceil(performanceKeys.length / RIGHT.columns) * TILE.gapY + 4;
    ctx.fillStyle = COLOR.edge;
    ctx.fillRect(RIGHT.x + 6, top - 3, RIGHT.width - 12, 1);
    PART_KEYS.forEach((key, i) => {
      const option = CAR_SLOTS[key].options[equipment.parts[key]], y = top + 2 + i * 12;
      ctxText(ctx, CAR_SLOTS[key].short, RIGHT.x + 8, y, COLOR.muted);
      ctxText(ctx, option.name.toUpperCase().slice(0, 8), RIGHT.x + 58, y, option.price > 0 ? COLOR.selected : COLOR.text);
      const price = option.price > 0 ? `R$${option.price}` : '-';
      ctxText(ctx, price, RIGHT.x + RIGHT.width - 8 - textWidth(price), y, COLOR.text);
    });
    const total = partsCost(equipment.parts), label = `TOTAL R$ ${total}`;
    ctxText(ctx, label, RIGHT.x + RIGHT.width - 8 - textWidth(label), top + 2 + PART_KEYS.length * 12 + 3, COLOR.selected);
  }

  function drawFunds(ctx) {
    const { x, y, width } = FUNDS_BOX;
    panelBox(ctx, FUNDS_BOX);
    const title = inMatch() ? 'AJUSTES' : 'GARAGEM';
    ctxText(ctx, title, x + Math.floor((width - textWidth(title)) / 2), y + 4, COLOR.text);
    const text = noFunds > 0 ? 'SEM SALDO' : noticeTime > 0 ? notice : `SALDO R$ ${BUDGET - loadoutCost(equipment)}`;
    ctxText(ctx, text, x + Math.floor((width - textWidth(text)) / 2), y + 15, noFunds > 0 || noticeTime > 0 ? COLOR.danger : COLOR.selected);
  }

  function hoveredInfo() {
    const fromUpgrades = upgradesPanel.hoverInfo(pointer);
    if (fromUpgrades) return fromUpgrades;
    const fromStrip = strip.hoverInfo(pointer, labelOf(active));
    if (fromStrip) return fromStrip;
    if (rightTab === 'look' && inside(RANDOM_TILE, pointer.x, pointer.y)) return { title: 'Sortear visual', detail: 'Pecas de aparencia e cores' };
    const slot = shownSlots().find(candidate => inside(candidate, pointer.x, pointer.y));
    if (slot?.group === 'equipment' && lockedWeapon) return { title: slot.options[currentId(slot)].name, detail: 'ARMA SORTEADA PARA ESTA CORRIDA' };
    return slot ? { title: slot.options ? slot.options[currentId(slot)].name : labelOf(slot), detail: labelOf(slot) } : null;
  }

  const nextButtonLabel = () => {
    const timeLeft = Number.isFinite(betweenRaces) ? ` (${Math.ceil(betweenRaces)})` : '';
    return waiting ? waitLabel : betweenRaces > 0 ? `${waitsForHost ? 'PRONTO' : 'CORRER AGORA'}${timeLeft}` : browsing ? '< VOLTAR AO MENU' : 'CORRER >';
  };
  const drawNextButton = ctx => drawButton(ctx, NEXT_BUTTON, nextButtonLabel(), inside(NEXT_BUTTON, pointer.x, pointer.y), waiting || browsing ? 'auto' : 'primary');

  function drawUpcomingBiome(ctx) {
    const upcoming = upcomingBiome();
    if (!upcoming) return;
    const text = `PROXIMO MAPA: ${upcoming}`, width = textWidth(text) + 20, box = { x: NEXT_BUTTON.x + Math.floor((NEXT_BUTTON.width - width) / 2), y: BANNER_Y, width, height: BANNER_HEIGHT };
    panelBox(ctx, box);
    ctxText(ctx, text, box.x + 10, box.y + 6, '#f0d060');
  }

  function drawPit(ctx) {
    drawFunds(ctx);
    pit.draw(ctx, pointer);
    drawNextButton(ctx);
    drawUpcomingBiome(ctx);
    readyPanel.draw(ctx, pointer, stripTop() + 2);
    if (trunkPanel.isOpen) trunkPanel.draw(ctx, pointer);
    else if (statsPanel.isOpen) statsPanel.draw(ctx, pointer);
    else pit.drawHover(ctx, pointer);
  }

  screen.draw = ctx => {
    if (inMatch()) { drawPit(ctx); return; }
    drawFunds(ctx);

    panelBox(ctx, leftPanel);
    ctxText(ctx, 'CABINE', leftPanel.x + 6, leftPanel.y + 5, COLOR.selected);
    panelMark(ctx, leftPanel, 'servo', COLOR.muted);
    panelBox(ctx, rightPanel);
    for (const tab of TABS) drawButton(ctx, tab, tab.label, inside(tab, pointer.x, pointer.y), { style: 'tab', active: tab.id === rightTab });
    panelBox(ctx, equipmentPanel);
    ctxText(ctx, 'EQUIPAMENTO', equipmentPanel.x + 6, equipmentPanel.y + 5, COLOR.selected);
    panelMark(ctx, equipmentPanel, 'gun', COLOR.muted);

    for (const slot of shownSlots()) {
      const color = currentColor(slot);
      drawSlotTile(ctx, slot, {
        image: slot.options ? slot.thumbs[currentId(slot)] : null,
        color: color ?? ORIGINAL_SWATCH[slot.key],
        chipColor: slot.hasColor ? color : null,
        active: slot === active,
        hovered: inside(slot, pointer.x, pointer.y),
      });
      if (slot.group === 'equipment' && lockedWeapon) drawCorners(ctx, slot, COLOR.gold);   // marca a arma sorteada
    }

    if (rightTab === 'look') drawSlotTile(ctx, RANDOM_TILE, { image: RANDOM_TILE.image, chipColor: null, active: false, hovered: inside(RANDOM_TILE, pointer.x, pointer.y) });
    if (rightTab === 'performance') drawPartsSummary(ctx);
    upgradesPanel.draw(ctx, pointer);
    strip.draw(ctx, pointer);
    const itemLabel = `${trunkUnits(equipment.trunk)} ITENS`;
    drawButton(ctx, TRUNK_BUTTON, 'BAGAGEIRO', inside(TRUNK_BUTTON, pointer.x, pointer.y));
    ctxText(ctx, itemLabel, TRUNK_BUTTON.x + Math.floor((TRUNK_BUTTON.width - textWidth(itemLabel)) / 2), TRUNK_BUTTON.y + TRUNK_BUTTON.height - 9, COLOR.selected);
    drawNextButton(ctx);
    drawButton(ctx, WORKSHOP_BUTTON, 'OFICINA >', inside(WORKSHOP_BUTTON, pointer.x, pointer.y));
    if (betweenRaces <= 0 && !waiting && !browsing) drawButton(ctx, MENU_BUTTON, '< MENU', inside(MENU_BUTTON, pointer.x, pointer.y));
    nameField.draw(ctx, pointer);
    drawUpcomingBiome(ctx);
    drawButton(ctx, SAVED_CARS_BUTTON, 'MEUS CARROS', inside(SAVED_CARS_BUTTON, pointer.x, pointer.y));
    drawButton(ctx, STATS_BUTTON, 'FICHA DO CARRO', inside(STATS_BUTTON, pointer.x, pointer.y));
    const stripBox = strip.box();
    readyPanel.draw(ctx, pointer, stripPlacement(active) === 'top' ? stripBox.y + stripBox.height + 4 : stripTop() + 2);
    if (savedCarsPanel.isOpen) { savedCarsPanel.draw(ctx, pointer); return; }
    if (trunkPanel.isOpen) { trunkPanel.draw(ctx, pointer); return; }
    if (statsPanel.isOpen) { statsPanel.draw(ctx, pointer); return; }

    const info = hoveredInfo();
    if (info) {
      const box = strip.box();
      drawTooltip(ctx, info, pointer.x, stripPlacement(active) === 'top' ? box.y + box.height + 4 : box.y - 34);
    }
  };

  screen.carSpec = () => resolveCarSpec(carSelection);
  screen.update = dt => {
    noFunds = Math.max(0, noFunds - dt);
    noticeTime = Math.max(0, noticeTime - dt);
    carScene.update(dt);
    strip.applyPending();
  };
  screen.renderCar = renderer => carScene.render(renderer);
  screen.open = () => {
    savedCarsPanel.cancelNaming();
    trunkPanel.isOpen = false;
    statsPanel.isOpen = false;
    screen.isOpen = true;
    refreshEquipmentThumbs();
  };
  function endBetweenRaces() {
    betweenRaces = 0;
    if (waitsForHost) waiting = true;
    else screen.isOpen = false;
    onBetweenRacesEnd();
  }

  screen.proceed = () => {
    if (!screen.isOpen || waiting) return;
    if (betweenRaces > 0) { endBetweenRaces(); return; }
    screen.isOpen = false;
    if (browsing) { browsing = false; (browseDone ?? onBack)(); return; }
    onProceed();
  };

  // Entre as corridas a garagem abre com tempo contado; o relógio segue mesmo com o jogador na oficina.
  screen.openFromMenu = onDone => {
    browsing = true;
    browseDone = onDone ?? null;
    betweenRaces = 0;
    waiting = false;
    screen.open();
  };
  screen.openBetweenRaces = (seconds, options = {}) => {
    browsing = false;
    betweenRaces = seconds;
    waitsForHost = Boolean(options.waitsForHost);
    waiting = Boolean(options.waiting);              // online: abriu antes de a corrida acabar; o botão só libera depois da votação
    waitLabel = options.waitLabel ?? 'AGUARDANDO...';
    nameField.commit();                              // a partida pode começar com a garagem do menu no meio de uma digitação
    savedCarsPanel.isOpen = false;
    screen.open();
  };
  // Garagem aberta pela sala de multiplayer (fora de partida): é a única em que o ESC volta ao menu principal.
  screen.isBrowsingFromRoom = () => screen.isOpen && browsing && browseDone !== null;
  screen.closeBrowse = () => {
    screen.isOpen = false;
    browsing = false;
    browseDone = null;
  };
  screen.isBetweenRaces = () => betweenRaces > 0 || waiting;
  screen.tickBetweenRaces = dt => {
    if (betweenRaces <= 0 || (betweenRaces -= dt) > 0) return;
    endBetweenRaces();
  };
  screen.closeAfterWait = () => {
    screen.isOpen = false;
    waiting = waitsForHost = false;
    betweenRaces = 0;
  };
  // Sorteio de armas: `id` passa a ser a única arma equipável (o saldo se ajusta se preciso); nulo solta e devolve a do jogador.
  screen.lockWeapon = id => {
    lockedWeapon = id;
    if (!id) { releaseForcedWeapon(equipment); return; }
    if (equipForcedWeapon(equipment, id)) showNotice('ITENS AJUSTADOS');   // a arma sorteada não cabia: o saldo foi refeito
    syncPartsToCar();
    refreshCar();
  };
  screen.lockedWeapon = () => lockedWeapon;
  screen.isTyping = () => nameField.isEditing() || savedCarsPanel.isNaming();
  screen.changeUpgrade = changeUpgrade;
  screen.savedCarsPanel = savedCarsPanel;
  screen.readyPanel = readyPanel;
  screen.setTrunkCount = setTrunkCount;
  screen.trunkPanel = trunkPanel;
  screen.statsPanel = statsPanel;
  screen.funds = () => BUDGET - loadoutCost(equipment);
  screen.selectSlot = key => {
    active = slots.find(slot => slot.key === key);
    if (active.group === 'exterior') rightTab = active.tab;
  };
  screen.choose = (key, id) => choose(slots.find(slot => slot.key === key), id);
  screen.chooseColor = (key, color) => setColor(slots.find(slot => slot.key === key), color);
  return screen;
}
