import { ctxText, textWidth } from '../../art/font.js';
import { PARTS } from '../../cabin/parts/index.js';
import { DEFAULT_PARTS, PART_KEYS, partsCost } from '../../game/carUpgrades.js';
import { arenaProfile } from '../../game/arenaRules.js';
import { equipForcedWeapon, releaseForcedWeapon, saveEquipment, settleDebt, savedParts, savedTrunk } from '../../game/equipment.js';
import { loadSavedCars, SAVED_CAR_SLOTS, storeSavedCars } from '../../game/savedCars.js';
import { BUDGET, isOverBudget, loadoutCost, maxUpgradeLevel, NO_UPGRADES, pactBlocked, trunkUnits } from '../../game/shop.js';
import { TRAP_TYPES } from '../../game/trapTypes.js';
import { DEFAULT_WEAPON, selectableWeaponIds, WEAPON_TYPES } from '../../game/weaponTypes.js';
import { partSummary, savedWeaponParts, variantsFor, WEAPON_PART_KEYS, WEAPON_PARTS, weaponPartsCost } from '../../game/weaponParts.js';
import { partIcon } from '../guns/partIcons.js';
import { Raster } from '../../art/raster.js';
import { CAR_SLOTS, chooseBody, loadCarSelection, paintSlot, randomizeLook, resolveCarSpec, saveCarSelection } from '../../world/car/carOptions.js';
import { CHAMPION_KEYS, ownedSeasons, titledSpec } from '../../world/car/championItems.js';
import { createNameField } from '../nameField.js';
import { capturePointer } from '../../core/input.js';
import { createOptionStrip } from '../optionStrip.js';
import { COLOR, drawButton, drawCorners, drawSlotTile, drawTooltip, inside, panelBox, pointerOnStage, slantRect } from '../panelKit.js';
import { createGarageScene } from './garageScene.js';
import { createReadyPanel } from './readyPanel.js';
import { createSavedCarsPanel } from './savedCarsPanel.js';
import { createStatsPanel, headlineStats } from './statsPanel.js';
import { exteriorThumb, interiorThumb, weaponThumb } from './garageThumbs.js';
import { createTrunkPanel } from './trunkPanel.js';
import { createUpgradesPanel } from './upgradesPanel.js';

// Garagem: o carro no centro e uma categoria de cada vez (abas embaixo). A coluna da esquerda lista as peças da
// categoria, a faixa de baixo mostra as opções da peça escolhida e, quando houver, o seletor de cores. À direita ficam
// o saldo, os atalhos e os números do carro. Com a partida em andamento (intervalo entre as corridas) a mesma tela só
// oferece o que muda o desempenho: peças do carro, arma e peças dela, melhorias e bagageiro.

const CATEGORIES = [
  { id: 'carro', label: 'CARRO' }, { id: 'visual', label: 'VISUAL' }, { id: 'pecas', label: 'PECAS' },
  { id: 'cabine', label: 'CABINE' }, { id: 'arma', label: 'ARMA' }, { id: 'itens', label: 'ITENS' },
  { id: 'campeao', label: 'CAMPEAO' },               // só para quem venceu alguma season
];
const MATCH_CATEGORIES = ['pecas', 'arma', 'itens'];

// Peças da categoria: duas colunas à esquerda, com a altura que couber (no máximo 40).
const CHIPS = { x: 6, y: 52, width: 58, gapX: 60, columns: 2, space: 270, tallest: 40 };
const STRIP = { x: 130, width: 380, bottom: 320, top: 36 };
const CAPTION_HEIGHT = 13;
const CAR_LIFT = 60;                                 // quanto o carro sobe na tela para não ficar atrás da faixa
const NO_FUNDS_TIME = 1.2, NOTICE_TIME = 4, RESET_CONFIRM_TIME = 3000;   // ms para confirmar o ZERAR CARRO

const SIDE_X = 516, SIDE_WIDTH = 118;
const sideButton = i => ({ x: SIDE_X, y: 40 + i * 22, width: SIDE_WIDTH, height: 19 });
const SAVED_CARS_BUTTON = sideButton(0), STATS_BUTTON = sideButton(1), WORKSHOP_BUTTON = sideButton(2), RESET_BUTTON = sideButton(3), MENU_BUTTON = sideButton(4);
const STATS_TOP = 156, STAT_ROW = 25;
const NAME_BOX = { x: 6, y: 20, width: 118, height: 28 };
const NEXT_BUTTON = { x: 450, y: 322, width: 184, height: 32 };
const categoryTab = i => ({ x: 6 + i * 63, y: 328, width: 63, height: 24 });
const UPGRADE_PANEL = { x: 150, y: 246, width: 170 };   // a altura sai do número de melhorias (upgradesPanel.js)
const TRUNK_BUTTON = { x: 328, y: 246, width: 162, height: 70 };
const BANNER_Y = 4, BANNER_HEIGHT = 18;              // aviso do próximo mapa, no alto

const INTERIOR_SHORT = { wheel: 'VOLANTE', shifter: 'CAMBIO', nitro: 'NITRO', extinguisher: 'EXTINT', health: 'VIDA', charm: 'ENFEITE', cabinColor: 'ACABAM', hands: 'MAOS' };
const NO_COLOR_INTERIOR = new Set(['hands']);
// As mãos são peça da cabine (a vista mostra o interior), mas o painel CABINE está cheio: ficam ao lado da arma.
const CABIN_PANEL_KEYS = Object.keys(PARTS).filter(key => key !== 'hands');
const ORIGINAL_SWATCH = { nitro: 0x8c251a, extinguisher: 0xc8261a };   // amostra quando a peça está na cor original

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
const weaponOptions = () => Object.fromEntries(selectableWeaponIds().map(id => WEAPON_TYPES[id]).map(type => [type.id, {
  name: `${type.label}: ${type.summary}`, detail: `R$ ${type.price}  DANO ${type.damage}  ALCANCE ${type.range}  BALAS ${type.magazine + type.reserve}`,
}]));

export function createGarageScreen({ stage, cabin, customs, equipment, getName, setName, getReadyRoster, getUpcomingBiome = () => null, onPurchase = () => {}, onKickPlayer, onGunChange = () => {}, onProceed, onBetweenRacesEnd, onUnready = () => {}, onBack, onOpenWorkshop }) {
  const carSelection = loadCarSelection();
  // As peças de desempenho (para-choque, pneus, vidro, suspensão) valem pelo que está no equipamento comprado.
  const syncPartsToCar = () => { for (const key of PART_KEYS) carSelection.options[key] = equipment.parts[key]; };
  equipment.parts = savedParts(equipment.parts);
  syncPartsToCar();
  // O carro como vai para a pista: itens de campeão só aparecem se o nome atual venceu aquela season.
  const currentSpec = () => titledSpec(resolveCarSpec(carSelection), ownedSeasons(getName()));
  const carScene = createGarageScene(currentSpec());
  cabin.setCarModel(carSelection.options.body);

  // Aparência é grátis; as peças de desempenho têm preço e efeito.
  const performanceKeys = ['bumper', 'bumperTrim', 'tire', 'glass', 'height', 'exhaust', 'core'];
  const lookKeys = Object.keys(CAR_SLOTS).filter(key => !performanceKeys.includes(key) && !CHAMPION_KEYS.includes(key));
  const categoryOfCarKey = key => (key === 'body' ? 'carro' : CHAMPION_KEYS.includes(key) ? 'campeao' : performanceKeys.includes(key) ? 'pecas' : 'visual');

  const makeSlot = (group, category, key, short, thumbOf, options, hasColor) => ({
    group, category, key, short, options, hasColor,
    thumbs: options ? Object.fromEntries(Object.entries(options).map(([id, option]) => [id, thumbOf(key, option)])) : null,
  });

  const slots = [
    ...Object.keys(PARTS).map(key => makeSlot('interior', 'cabine', key, INTERIOR_SHORT[key], interiorThumb, PARTS[key].options, !NO_COLOR_INTERIOR.has(key))),
    ...[...lookKeys, ...performanceKeys, ...CHAMPION_KEYS].map(key => makeSlot('exterior', categoryOfCarKey(key), key, CAR_SLOTS[key].short, exteriorThumb, CAR_SLOTS[key].options ?? null, CAR_SLOTS[key].colorDefault !== undefined)),
  ];

  const weaponSlot = { group: 'equipment', category: 'arma', key: 'weapon', short: 'ARMA', label: 'Arma', options: weaponOptions(), hasColor: false, thumbs: null, thumbOf: id => weaponThumb(id, customs[id], equipment.weaponParts?.[id]) };
  // Peças de combate da arma: só no intervalo entre as corridas (fora da partida elas ficam na oficina).
  const gunPartSlots = WEAPON_PART_KEYS.map(key => ({ group: 'gunpart', category: 'arma', key, short: WEAPON_PARTS[key].short, label: WEAPON_PARTS[key].label, hasColor: false, options: null, thumbs: null }));
  slots.push(weaponSlot, ...gunPartSlots);

  // As miniaturas das armas mudam quando elas são personalizadas na oficina.
  function refreshEquipmentThumbs() {
    weaponSlot.thumbs = Object.fromEntries(Object.keys(weaponSlot.options).map(id => [id, weaponSlot.thumbOf(id)]));
  }
  refreshEquipmentThumbs();

  // As peças que a arma aceita mudam de uma arma para outra.
  function refreshGunParts() {
    for (const slot of gunPartSlots) {
      const variants = variantsFor(slot.key, equipment.weaponId);
      slot.options = Object.fromEntries(variants.map(([id, variant]) => [id, { name: `${variant.name.toUpperCase()}${variant.price ? `  R$ ${variant.price}` : ''}`, detail: partSummary(variant, equipment.weaponId) }]));
      slot.thumbs = Object.fromEntries(variants.map(([id]) => [id, partIcon(slot.key, id)]));
    }
  }
  refreshGunParts();

  // Dos itens de campeão a faixa de opções só mostra as seasons vencidas pelo nome atual.
  function refreshChampionSlots() {
    const owned = ownedSeasons(getName());
    for (const slot of slots.filter(entry => entry.category === 'campeao')) {
      slot.options = Object.fromEntries(Object.entries(CAR_SLOTS[slot.key].options).filter(([, option]) => !option.value || owned.includes(option.value)));
      slot.thumbs = Object.fromEntries(Object.entries(slot.options).map(([id, option]) => [id, slot.thumbs[id] ?? exteriorThumb(slot.key, option)]));
    }
  }
  refreshChampionSlots();

  // Depois das peças de aparência vem o botão que sorteia o visual inteiro (peças grátis e cores).
  const RANDOM_ENTRY = { random: true, short: 'SORTEAR', image: diceThumb() };

  const slotOf = key => slots.find(slot => slot.key === key && slot.group !== 'gunpart');
  const picked = { carro: slotOf('body'), visual: slotOf('pattern'), pecas: slotOf('bumper'), cabine: slotOf('wheel'), arma: weaponSlot, campeao: slotOf('champCrown') };   // peça aberta em cada categoria
  let chosenCategory = 'carro';
  let browsing = false, browseDone = null;           // aberta só para personalizar (menu ou sala), sem corrida; `browseDone` diz para onde voltar
  let noFunds = 0, betweenRaces = 0;                 // segundos que restam do intervalo; 0 fora dele
  let lockedWeapon = null;                           // arma do sorteio do multiplayer (game/weaponDraft.js): a única que dá para equipar
  let notice = null, noticeTime = 0;                 // aviso curto no lugar do saldo
  let waitLabel = 'AGUARDANDO...';
  let waitsForHost = false, waiting = false;         // online: o intervalo termina quando o admin largar
  let readyTime = 0;                                 // já pronto: quanto resta do intervalo, para poder desmarcar; 0 não deixa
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
    Object.assign(carSelection.options, { front: 'none', side: 'none', louver: 'none' }, saved.selection.options);   // salvos antigos não têm essas peças
    Object.assign(carSelection.colors, saved.selection.colors);
    delete carSelection.own;                         // o visual guardado era do carro anterior
    refreshCar();
    for (const kind of Object.keys(PARTS)) {
      cabin.setPart(kind, PARTS[kind].options[saved.cabin[kind]] ? saved.cabin[kind] : PARTS[kind].default);   // carros salvos antes de uma peça existir
      cabin.setPartColor(kind, saved.cabin.colors?.[kind] ?? null);
    }
    const savedEquipment = { ...structuredClone(saved.equipment), trunk: savedTrunk(saved.equipment), parts: savedParts(saved.equipment.parts), weaponParts: savedWeaponParts(saved.equipment.weaponParts) };
    delete savedEquipment.ownWeaponId;
    if (lockedWeapon) Object.assign(savedEquipment, { weaponId: lockedWeapon, ownWeaponId: equipment.ownWeaponId });   // com arma sorteada, o carro salvo vem com ela
    if (!pactBlocked(savedEquipment)) {
      Object.assign(equipment, savedEquipment);
      saveEquipment(equipment);
    } else {
      noFunds = NO_FUNDS_TIME;                       // os preços mudaram: leva só a aparência
    }
    syncPartsToCar();
    refreshCar();
  }
  let pointer = { x: -1, y: -1 }, dragging = false;
  // Coliseu: a garagem só deixa escolher a arma, qualquer uma e de graça. A escolha vale para o combate e não mexe
  // no equipamento salvo. `arenaWeapon` nulo é a garagem normal.
  let arenaWeapon = null, arenaChoice = null;

  const screen = { isOpen: false, get view() { return category() === 'cabine' ? 'cabin' : 'car'; } };

  const categories = () => (arenaWeapon ? CATEGORIES.filter(entry => entry.id === 'arma') : inMatch() ? CATEGORIES.filter(entry => MATCH_CATEGORIES.includes(entry.id))
    : CATEGORIES.filter(entry => entry.id !== 'campeao' || ownedSeasons(getName()).length > 0));
  const category = () => (categories().some(entry => entry.id === chosenCategory) ? chosenCategory : 'arma');
  // A peça aberta (nula em ITENS). Fora da partida a arma não tem peças aqui.
  function activeSlot() {
    if (arenaWeapon) return weaponSlot;
    const slot = picked[category()] ?? null;
    return slot?.group === 'gunpart' && !inMatch() ? weaponSlot : slot;
  }
  // A mesma peça como a faixa a enxerga: no intervalo não se mexe em cor.
  function stripSlot() {
    const slot = activeSlot();
    return slot && inMatch() && slot.hasColor ? { ...slot, hasColor: false } : slot;
  }

  // Peças listadas à esquerda: { slot | random, short, x, y, width, height }.
  function chips() {
    const current = category();
    let list = [];
    if (arenaWeapon) list = [];
    else if (current === 'visual') list = [...slots.filter(slot => slot.category === 'visual'), RANDOM_ENTRY];
    else if (current === 'pecas' || current === 'cabine' || current === 'campeao') list = slots.filter(slot => slot.category === current);
    else if (current === 'arma' && inMatch()) list = [weaponSlot, ...gunPartSlots];
    const rows = Math.ceil(list.length / CHIPS.columns), gapY = Math.min(CHIPS.tallest, Math.floor(CHIPS.space / Math.max(1, rows)));
    return list.map((entry, i) => ({
      slot: entry.random ? null : entry, random: Boolean(entry.random), image: entry.image, short: entry.short,
      x: CHIPS.x + (i % CHIPS.columns) * CHIPS.gapX, y: CHIPS.y + Math.floor(i / CHIPS.columns) * gapY, width: CHIPS.width, height: gapY - 2,
    }));
  }

  function currentId(slot) {
    if (slot.group === 'interior') return cabin.loadout[slot.key];
    if (slot.group === 'exterior') return slot.category === 'campeao' && !slot.options[carSelection.options[slot.key]] ? 'none' : carSelection.options[slot.key];
    if (slot.group === 'gunpart') return equipment.weaponParts[equipment.weaponId][slot.key];
    return arenaWeapon ?? equipment.weaponId;
  }
  const currentColor = slot => (slot.group === 'interior' ? cabin.loadout.colors[slot.key] : carSelection.colors[slot.key]);
  const labelOf = slot => (slot.label ?? (slot.group === 'interior' ? PARTS[slot.key].label : CAR_SLOTS[slot.key].label));

  function refreshCar() {
    cabin.setCarModel(carSelection.options.body);
    carScene.apply(currentSpec());
    saveCarSelection(carSelection);
  }

  const withChoice = (slot, id) => ({ ...equipment, weaponId: id });
  const withGunPart = (slot, id) => ({ ...equipment, weaponParts: { ...equipment.weaponParts, [equipment.weaponId]: { ...equipment.weaponParts[equipment.weaponId], [slot.key]: id } } });

  function purchase(next) {
    if (pactBlocked(next)) { showNotice('PACTO: SEM DEFESA'); return false; }
    if (loadoutCost(next) > loadoutCost(equipment)) onPurchase();      // só gastar faz barulho de compra; devolver não
    Object.assign(equipment, next);
    saveEquipment(equipment);
    return true;
  }

  const chooseEquipment = (slot, id) => {
    if (arenaWeapon) { arenaWeapon = arenaChoice = id; return true; }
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
    canSet: (id, count) => !pactBlocked(withTrunk(id, count)),
    setCount: setTrunkCount,
    funds: () => BUDGET - loadoutCost(equipment),
  });

  const statsPanel = createStatsPanel({ getEquipment: () => equipment });
  const upgradesPanel = createUpgradesPanel({ ...UPGRADE_PANEL, equipment, onChange: changeUpgrade });

  // Com a partida em andamento (contando o intervalo ou esperando a largada) só valem as categorias de desempenho.
  const inMatch = () => betweenRaces > 0 || waiting;
  const isPartSlot = slot => slot.group === 'exterior' && PART_KEYS.includes(slot.key);
  const withPart = (slot, id) => ({ ...equipment, parts: { ...equipment.parts, [slot.key]: id } });

  const priceOfEquipment = (slot, id) => {
    if (isPartSlot(slot)) return slot.options[id].price;
    if (slot.group === 'gunpart') return WEAPON_PARTS[slot.key].variants[id].price;
    if (slot.group !== 'equipment' || arenaWeapon) return null;
    return WEAPON_TYPES[id].price + weaponPartsCost(id, equipment.weaponParts?.[id]);   // a arma já com as peças de combate dela
  };

  function choose(slot, id) {
    if (slot.group === 'equipment') {
      if (chooseEquipment(slot, id)) refreshGunParts();
    } else if (slot.group === 'gunpart') {            // as peças de combate também mudam o desenho da arma
      if (!purchase(withGunPart(slot, id))) return;
      refreshEquipmentThumbs();
      onGunChange(equipment.weaponId);
    } else if (slot.group === 'interior') {
      cabin.setPart(slot.key, id);
    } else if (isPartSlot(slot)) {
      if (!purchase(withPart(slot, id))) return;
      carSelection.options[slot.key] = id;
      refreshCar();
    } else {
      if (slot.key === 'body') chooseBody(carSelection, id);
      else carSelection.options[slot.key] = id;
      refreshCar();
    }
  }

  // `color` nulo volta à cor original da peça.
  function setColor(slot, color) {
    if (slot.group === 'interior') {
      cabin.setPartColor(slot.key, color);
    } else {
      paintSlot(carSelection, slot.key, color ?? CAR_SLOTS[slot.key].colorDefault);
      refreshCar();
    }
  }

  // No interior a faixa fica no alto para não cobrir o volante; o enfeite pende do retrovisor, então nele vai para baixo.
  const stripPlacement = slot => (slot.group === 'interior' && slot.key !== 'charm' ? 'top' : 'bottom');

  // O aviso do próximo mapa aparece na garagem de corrida (não quando ela só abre para personalizar o carro).
  const upcomingBiome = () => (browsing ? null : getUpcomingBiome());
  const stripTop = () => STRIP.top + CAPTION_HEIGHT + 2;

  const isLockedOption = (slot, id) => {
    if (isPartSlot(slot)) return pactBlocked(withPart(slot, id));
    if (slot.group === 'gunpart') return pactBlocked(withGunPart(slot, id));
    return slot.group === 'equipment' && !arenaWeapon && ((lockedWeapon && id !== lockedWeapon) || pactBlocked(withChoice(slot, id)));
  };
  const originalSwatch = slot => (slot.key === 'cabinColor' ? PARTS.cabinColor.options[cabin.loadout.cabinColor].swatch : ORIGINAL_SWATCH[slot.key]);
  const strip = createOptionStrip({
    x: STRIP.x, width: STRIP.width, top: stripTop, bottom: STRIP.bottom,
    placement: stripPlacement,
    getSlot: stripSlot, currentId, currentColor,
    priceOf: priceOfEquipment,
    isLocked: isLockedOption,
    originalSwatch,
    onChoose: choose, onColor: setColor,
  });

  const canGoBack = () => !inMatch() && !browsing;

  // Zerar o carro: tira as peças do carro e as da arma, zera as melhorias e volta a arma base. O bagageiro e o visual ficam.
  // Pede um segundo clique em até RESET_CONFIRM_TIME para não apagar a compra sem querer.
  let resetUntil = 0;
  const resetArmed = () => performance.now() < resetUntil;
  function resetCar() {
    if (!resetArmed()) { resetUntil = performance.now() + RESET_CONFIRM_TIME; return; }
    resetUntil = 0;
    Object.assign(equipment, { weaponId: DEFAULT_WEAPON, upgrades: { ...NO_UPGRADES }, parts: { ...DEFAULT_PARTS }, weaponParts: savedWeaponParts({}) });
    saveEquipment(equipment);
    syncPartsToCar();
    refreshCar();
    showNotice('CARRO ZERADO');
  }

  const sideButtons = () => [
    !inMatch() && { box: SAVED_CARS_BUTTON, label: 'MEUS CARROS', open: () => { savedCarsPanel.isOpen = true; } },
    !arenaWeapon && { box: STATS_BUTTON, label: 'FICHA DO CARRO', open: () => { statsPanel.isOpen = true; } },
    !inMatch() && { box: WORKSHOP_BUTTON, label: 'OFICINA >', open: () => { screen.isOpen = false; onOpenWorkshop(equipment.weaponId); } },
    !inMatch() && !arenaWeapon && { box: RESET_BUTTON, label: resetArmed() ? 'CONFIRMAR?' : 'ZERAR CARRO', open: resetCar },
    canGoBack() && { box: MENU_BUTTON, label: '< MENU', open: () => { if (inDebt()) { refuseDebt(); return; } screen.isOpen = false; onBack(); } },
  ].filter(Boolean);

  const hasWindow = () => savedCarsPanel.isOpen || statsPanel.isOpen || trunkPanel.isOpen;
  const overUi = (x, y) => hasWindow() || readyPanel.contains(x, y) || inside(NEXT_BUTTON, x, y)
    || (!inMatch() && inside(NAME_BOX, x, y)) || sideButtons().some(button => inside(button.box, x, y))
    || categories().some((_, i) => inside(categoryTab(i), x, y)) || chips().some(chip => inside(chip, x, y))
    || (category() === 'itens' ? inside(upgradesPanel.box, x, y) || inside(TRUNK_BUTTON, x, y) : strip.contains(x, y));

  addEventListener('mousemove', e => {
    if (!screen.isOpen) return;
    pointer = pointerOnStage(e, stage);
    if ((!stripSlot() || !strip.pointerMove(pointer.x, pointer.y)) && dragging) carScene.rotateBy(e.movementX * 0.012);
  });
  stage.addEventListener('mousedown', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    if ((stripSlot() && !hasWindow() && strip.pointerDown(x, y)) || screen.view !== 'car' || overUi(x, y)) return;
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
      if (waiting) { if (e.detail < 2) cancelReady(); return; }       // o segundo clique de um clique duplo não desmarca
      if (betweenRaces > 0 && !waitsForHost) capturePointer(stage);   // o navegador só captura o mouse dentro de um clique
      screen.proceed();
      return;
    }
    if (!inMatch() && nameField.click(x, y)) return;
    const side = sideButtons().find(button => inside(button.box, x, y));
    if (side) { side.open(); return; }
    const tab = categories().find((_, i) => inside(categoryTab(i), x, y));
    if (tab) { chosenCategory = tab.id; return; }
    const chip = chips().find(candidate => inside(candidate, x, y));
    if (chip?.random) { randomizeLook(carSelection, lookKeys); refreshCar(); return; }
    if (chip) { picked[category()] = chip.slot; return; }
    if (category() === 'itens') {
      if (inside(TRUNK_BUTTON, x, y)) trunkPanel.isOpen = true;
      else upgradesPanel.click(x, y);
      return;
    }
    strip.click(x, y);
  });

  const rightText = (ctx, text, right, y, color, scale = 1) => ctxText(ctx, text, right - textWidth(text, scale), y, color, scale);

  // Título no canto e saldo no outro; avisos curtos entram no lugar do saldo.
  function drawHeader(ctx) {
    const title = inMatch() ? 'AJUSTES' : 'GARAGEM';
    slantRect(ctx, { x: -6, y: 0, width: textWidth(title, 2) + 26, height: 18 }, COLOR.selected, 6);
    ctxText(ctx, title, 7, 2, COLOR.ink, 2);
    if (arenaWeapon) return;                         // no Coliseu não há saldo
    const balance = BUDGET - loadoutCost(equipment);
    const warning = noticeTime > 0 ? notice : balance < 0 ? 'SALDO NEGATIVO' : null;
    const value = `R$ ${balance}`, scale = textWidth(value, 3) <= SIDE_WIDTH ? 3 : 2;
    rightText(ctx, warning ?? 'SALDO', SIDE_X + SIDE_WIDTH, 4, warning ? COLOR.danger : COLOR.muted);
    rightText(ctx, value, SIDE_X + SIDE_WIDTH, 15, warning ? COLOR.danger : COLOR.text, scale);
  }

  function drawStats(ctx) {
    headlineStats(arenaWeapon ? arenaProfile({ ...equipment, weaponId: arenaWeapon, parts: {} }) : equipment).forEach((stat, i) => {
      const y = STATS_TOP + i * STAT_ROW;
      ctxText(ctx, stat.label, SIDE_X, y, COLOR.muted);
      rightText(ctx, stat.value, SIDE_X + SIDE_WIDTH, y, COLOR.text);
      for (let k = 0; k < 12; k++) slantRect(ctx, { x: SIDE_X + k * 10, y: y + 10, width: 11, height: 6 }, k < Math.round(stat.share * 12) ? COLOR.selected : COLOR.tile, 3);
    });
  }

  function drawChips(ctx) {
    for (const chip of chips()) {
      const slot = chip.slot, color = slot && currentColor(slot);
      drawSlotTile(ctx, chip, {
        image: chip.random ? chip.image : slot.options ? slot.thumbs[currentId(slot)] : null,
        color: slot ? color ?? originalSwatch(slot) : null,
        chipColor: slot?.hasColor && !inMatch() ? color : null,
        active: slot !== null && slot === activeSlot(),
        hovered: inside(chip, pointer.x, pointer.y),
      });
      if (slot === weaponSlot && lockedWeapon) drawCorners(ctx, chip, COLOR.gold);   // marca a arma sorteada
    }
    if (category() !== 'pecas') return;
    const total = `PECAS R$ ${partsCost(equipment.parts)}`, last = chips().at(-1);
    ctxText(ctx, total, CHIPS.x, last.y + last.height + 6, COLOR.selected);
  }

  // Nome da peça e do que está nela, sempre à vista em cima da faixa.
  const labelOfCurrent = slot => (slot.group === 'gunpart' ? slot.label : labelOf(slot));
  function valueOf(slot) {
    if (slot.group === 'equipment') return `${WEAPON_TYPES[currentId(slot)].label}${lockedWeapon ? ' (SORTEADA)' : ''}`;
    if (!slot.options) return '';
    return slot.options[currentId(slot)].name.split('  ')[0];
  }
  function drawCaption(ctx, slot) {
    const label = labelOfCurrent(slot).toUpperCase(), value = valueOf(slot).toUpperCase();
    const box = { x: STRIP.x, y: strip.box().y - CAPTION_HEIGHT - 2, width: textWidth(label) + textWidth(value) + 22, height: CAPTION_HEIGHT };
    slantRect(ctx, box, COLOR.panel, 4);
    ctx.fillStyle = COLOR.ember;
    ctx.fillRect(box.x, box.y, 2, box.height);
    ctxText(ctx, label, box.x + 7, box.y + 3, COLOR.muted);
    ctxText(ctx, value, box.x + 12 + textWidth(label), box.y + 3, COLOR.text);
  }

  function drawItems(ctx) {
    upgradesPanel.draw(ctx, pointer);
    const items = `${trunkUnits(equipment.trunk)} ITENS`;
    drawButton(ctx, TRUNK_BUTTON, 'BAGAGEIRO >', inside(TRUNK_BUTTON, pointer.x, pointer.y));
    ctxText(ctx, items, TRUNK_BUTTON.x + Math.floor((TRUNK_BUTTON.width - textWidth(items)) / 2), TRUNK_BUTTON.y + TRUNK_BUTTON.height - 14, COLOR.selected);
  }

  function hoveredInfo() {
    if (category() === 'itens') return upgradesPanel.hoverInfo(pointer);
    const active = activeSlot();
    const fromStrip = strip.hoverInfo(pointer, labelOfCurrent(active));
    if (fromStrip) return fromStrip;
    const chip = chips().find(candidate => inside(candidate, pointer.x, pointer.y));
    if (!chip) return null;
    if (chip.random) return { title: 'Sortear visual', detail: 'Pecas de aparencia e cores' };
    const slot = chip.slot;
    if (slot === weaponSlot && lockedWeapon) return { title: slot.options[currentId(slot)].name, detail: 'ARMA SORTEADA PARA ESTA CORRIDA' };
    return { title: slot.options ? slot.options[currentId(slot)].name : labelOfCurrent(slot), detail: labelOfCurrent(slot) };
  }

  const nextButtonLabel = () => {
    const seconds = waiting ? readyTime : betweenRaces, timeLeft = Number.isFinite(seconds) ? ` (${Math.ceil(seconds)})` : '';
    return waiting ? (readyTime > 0 ? `DESMARCAR${timeLeft}` : waitLabel) : betweenRaces > 0 ? `${waitsForHost ? 'PRONTO' : 'LARGAR'}${timeLeft}` : browsing ? '< VOLTAR' : 'CORRER >';
  };
  const drawNextButton = ctx => drawButton(ctx, NEXT_BUTTON, nextButtonLabel(), inside(NEXT_BUTTON, pointer.x, pointer.y), { style: waiting || browsing ? 'normal' : 'primary', scale: 2 });

  function drawUpcomingBiome(ctx) {
    const upcoming = upcomingBiome();
    if (!upcoming) return;
    const text = `PROXIMO MAPA: ${upcoming}`, width = textWidth(text) + 20, box = { x: Math.floor((640 - width) / 2), y: BANNER_Y, width, height: BANNER_HEIGHT };
    panelBox(ctx, box);
    ctxText(ctx, text, box.x + 10, box.y + 6, COLOR.selected);
  }

  screen.draw = ctx => {
    refreshGunParts();
    refreshChampionSlots();
    if (screen.view === 'cabin') panelBox(ctx, { x: SIDE_X - 6, y: -3, width: SIDE_WIDTH + 14, height: MENU_BUTTON.y + MENU_BUTTON.height + 8 });   // separa os atalhos do placar da cabine
    drawHeader(ctx);
    if (!inMatch()) nameField.draw(ctx, pointer);
    for (const button of sideButtons()) drawButton(ctx, button.box, button.label, inside(button.box, pointer.x, pointer.y));
    if (screen.view === 'car') drawStats(ctx);
    drawChips(ctx);

    const slot = stripSlot();
    if (slot) {
      strip.draw(ctx, pointer);
      drawCaption(ctx, slot);
    } else drawItems(ctx);

    categories().forEach((entry, i) => {
      const tab = categoryTab(i);
      drawButton(ctx, tab, entry.label, inside(tab, pointer.x, pointer.y), { style: 'tab', active: entry.id === category() });
    });
    drawNextButton(ctx);
    drawUpcomingBiome(ctx);
    const onTop = slot && stripPlacement(slot) === 'top';
    readyPanel.draw(ctx, pointer, onTop ? strip.box().y + strip.box().height + 4 : STRIP.top - 12);
    if (savedCarsPanel.isOpen) { savedCarsPanel.draw(ctx, pointer); return; }
    if (trunkPanel.isOpen) { trunkPanel.draw(ctx, pointer); return; }
    if (statsPanel.isOpen) { statsPanel.draw(ctx, pointer); return; }

    const info = hoveredInfo();
    if (!info) return;
    const y = !slot ? upgradesPanel.box.y - 34 : onTop ? strip.box().y + strip.box().height + 4 : strip.box().y - CAPTION_HEIGHT - 36;
    drawTooltip(ctx, info, pointer.x, y);
  };

  screen.carSpec = currentSpec;
  screen.refreshLook = () => carScene.apply(currentSpec());   // mudou o nome ou a lista de campeões
  screen.update = dt => {
    noFunds = Math.max(0, noFunds - dt);
    noticeTime = Math.max(0, noticeTime - dt);
    carScene.update(dt);
    strip.applyPending();
  };
  screen.renderCar = (renderer, onCover = false) => carScene.render(renderer, { lift: screen.isOpen ? CAR_LIFT : 0, onCover });
  screen.open = () => {
    savedCarsPanel.cancelNaming();
    trunkPanel.isOpen = false;
    statsPanel.isOpen = false;
    screen.isOpen = true;
    refreshEquipmentThumbs();
    refreshGunParts();
  };
  // Saldo negativo não sai da garagem: o jogador precisa cortar gastos; se o tempo acaba, o jogo corta por ele.
  const inDebt = () => !arenaWeapon && isOverBudget(equipment);
  screen.canLeave = () => !inDebt();
  function refuseDebt() {
    noFunds = NO_FUNDS_TIME;
    showNotice('SALDO NEGATIVO');
  }
  function settleIfInDebt() {
    if (arenaWeapon || !settleDebt(equipment)) return;
    syncPartsToCar();
    refreshCar();
    refreshEquipmentThumbs();
    refreshGunParts();
    showNotice('ITENS RETIRADOS');
  }
  function endBetweenRaces() {
    settleIfInDebt();
    readyTime = waitsForHost ? Math.max(0, betweenRaces) : 0;
    betweenRaces = 0;
    if (waitsForHost) waiting = true;
    else screen.isOpen = false;
    onBetweenRacesEnd();
  }

  // Desmarca o pronto: o intervalo continua de onde está, pois o relógio não parou.
  function cancelReady() {
    if (!waiting || readyTime <= 0) return;
    betweenRaces = readyTime;
    readyTime = 0;
    waiting = false;
    onUnready();
  }

  screen.proceed = () => {
    if (!screen.isOpen || waiting) return;
    if (inDebt()) { refuseDebt(); return; }
    if (betweenRaces > 0) { endBetweenRaces(); return; }
    screen.isOpen = false;
    if (browsing) { browsing = false; (browseDone ?? onBack)(); return; }
    onProceed();
  };

  // Entre as corridas a garagem abre com tempo contado; o relógio segue mesmo com o jogador na oficina.
  screen.openFromMenu = onDone => {
    arenaWeapon = null;
    browsing = true;
    browseDone = onDone ?? null;
    betweenRaces = readyTime = 0;
    waiting = false;
    screen.open();
  };
  screen.openBetweenRaces = (seconds, options = {}) => {
    browsing = false;
    betweenRaces = seconds;
    readyTime = 0;
    arenaWeapon = options.arena ? arenaChoice ?? equipment.weaponId : null;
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
    settleIfInDebt();
    screen.isOpen = false;
    browsing = false;
    browseDone = null;
  };
  screen.isBetweenRaces = () => betweenRaces > 0 || waiting;
  screen.tickBetweenRaces = dt => {
    readyTime = Math.max(0, readyTime - dt);
    if (betweenRaces <= 0 || (betweenRaces -= dt) > 0) return;
    endBetweenRaces();
  };
  screen.closeAfterWait = () => {
    settleIfInDebt();
    screen.isOpen = false;
    waiting = waitsForHost = false;
    betweenRaces = readyTime = 0;
    arenaWeapon = null;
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
  screen.arenaWeapon = () => arenaChoice ?? equipment.weaponId;   // a arma do combate no Coliseu
  screen.isTyping = () => nameField.isEditing() || savedCarsPanel.isNaming();
  screen.changeUpgrade = changeUpgrade;
  screen.savedCarsPanel = savedCarsPanel;
  screen.readyPanel = readyPanel;
  screen.setTrunkCount = setTrunkCount;
  screen.trunkPanel = trunkPanel;
  screen.statsPanel = statsPanel;
  screen.funds = () => BUDGET - loadoutCost(equipment);
  screen.selectSlot = key => {
    const slot = slotOf(key);
    chosenCategory = slot.category;
    picked[slot.category] = slot;
  };
  screen.selectCategory = id => { chosenCategory = id; };
  screen.choose = (key, id) => choose(slotOf(key), id);
  screen.chooseColor = (key, color) => setColor(slotOf(key), color);
  return screen;
}
