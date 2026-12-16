import { LAPS, MAX_RACERS, VIEW } from '../config.js';
import { drawMapIcon } from './uiArt.js';
import { ctxText, textWidth } from '../art/font.js';
import { BIOMES } from '../world/biomes/index.js';
import { COLOR, drawButton, drawHeading, inside, panelBox, pointerOnStage } from './panelKit.js';

// Configuração da partida do singleplayer. Campeonato: quantos carros e quantas corridas, depois a garagem.
// Corrida rápida: quantos carros e em qual bioma; vai direto para a pista com o carro e as compras salvos.
// As mesmas regras da sala do multiplayer: tiro para trás (nos dois modos) e sorteio de armas (no campeonato).

const PANEL = { x: 110, y: 46, width: 420, height: 268 };
const ROW_Y = [88, 118, 148, 178, 208], ARROW = 30, VALUE_WIDTH = 176, ROW_X = 268;
const CONTINUE = { x: 330, y: 274, width: 170, height: 28 };
const BACK = { x: 140, y: 274, width: 170, height: 28 };

const MODES = [
  { id: 'championship', name: 'CAMPEONATO', note: `CADA CORRIDA TEM ${LAPS} VOLTAS. QUEM VENCER MAIS CORRIDAS GANHA.` },
  { id: 'quick', name: 'CORRIDA RAPIDA', note: 'UMA CORRIDA SO, DIRETO NA PISTA COM O CARRO DA GARAGEM.' },
];
const BIOME_CHOICES = ['random', ...BIOMES.map(biome => biome.id)];
const biomeName = id => (id === 'random' ? 'ALEATORIO' : BIOMES.find(biome => biome.id === id).name);

// Cada linha muda um campo: por lista de opções (`choices`) ou por número (`min`/`max`).
const FIELD = {
  mode: { key: 'mode', label: 'MODO', choices: MODES.map(mode => mode.id), show: id => MODES.find(mode => mode.id === id).name },
  cars: { key: 'cars', label: 'CARROS', min: 2, max: MAX_RACERS },
  races: { key: 'races', label: 'CORRIDAS', min: 1, max: 10 },
  biome: { key: 'biome', label: 'BIOMA', choices: BIOME_CHOICES, show: biomeName },
  backShots: { key: 'backShots', label: 'TIRO TRAS', choices: [true, false], show: on => (on ? 'LIGADO' : 'DESLIGADO') },
  weaponDraft: { key: 'weaponDraft', label: 'SORTEIO', choices: [false, true], show: on => (on ? 'LIGADO' : 'DESLIGADO') },
};

export function createMatchSetupScreen({ stage, onContinue, onBack }) {
  const config = { mode: 'championship', cars: MAX_RACERS, races: 3, biome: 'random', backShots: true, weaponDraft: false };
  const screen = { isOpen: false, config };
  let pointer = { x: -1, y: -1 }, queued = null;

  const rows = () => (config.mode === 'quick' ? [FIELD.mode, FIELD.cars, FIELD.biome, FIELD.backShots] : [FIELD.mode, FIELD.cars, FIELD.races, FIELD.backShots, FIELD.weaponDraft]);
  const arrows = () => rows().flatMap((field, row) => [
    { field, step: -1, label: '<', x: ROW_X, y: ROW_Y[row] - 6, width: ARROW, height: 24 },
    { field, step: 1, label: '>', x: ROW_X + ARROW + VALUE_WIDTH, y: ROW_Y[row] - 6, width: ARROW, height: 24 },
  ]);

  function change(field, step) {
    const { key, choices, min, max } = field;
    if (choices) config[key] = choices[(choices.indexOf(config[key]) + step + choices.length) % choices.length];
    else config[key] = Math.max(min, Math.min(max, config[key] + step));
  }

  addEventListener('mousemove', e => { if (screen.isOpen) pointer = pointerOnStage(e, stage); });
  stage.addEventListener('click', e => {
    if (!screen.isOpen) return;
    const { x, y } = pointerOnStage(e, stage);
    const arrow = arrows().find(candidate => inside(candidate, x, y));
    if (arrow) { change(arrow.field, arrow.step); return; }
    // Trocar de tela só no próximo quadro evita que este clique acione também a tela seguinte.
    const leave = action => { queued = () => { screen.isOpen = false; action(); }; };
    if (inside(CONTINUE, x, y)) leave(onContinue);
    if (inside(BACK, x, y)) leave(onBack);
  });

  screen.update = () => {
    if (!queued) return;
    queued();
    queued = null;
  };
  screen.open = () => { screen.isOpen = true; };
  // O que vale para a partida: a corrida rápida é sempre uma corrida só e não tem sorteio de armas.
  // No campeonato o bioma de cada corrida sai da votação (o escolhido na corrida rápida não vale).
  screen.matchConfig = () => {
    const quick = config.mode === 'quick';
    return { ...config, races: quick ? 1 : config.races, biome: quick ? config.biome : 'random', weaponDraft: !quick && config.weaponDraft };
  };

  screen.draw = ctx => {
    panelBox(ctx, PANEL);
    const title = 'NOVA PARTIDA';
    drawHeading(ctx, title, VIEW.width / 2, PANEL.y + 16);

    rows().forEach((field, row) => {
      const y = ROW_Y[row], value = field.show ? field.show(config[field.key]) : String(config[field.key]);
      ctxText(ctx, field.label, PANEL.x + 24, y, COLOR.text, 2);
      const size = textWidth(value, 2) > VALUE_WIDTH ? 1 : 2;   // nome comprido (VALE DOS DINOSSAUROS) cabe na letra pequena
      ctxText(ctx, value, ROW_X + ARROW + Math.round((VALUE_WIDTH - textWidth(value, size)) / 2), y + (size === 1 ? 4 : 0), COLOR.selected, size);
      if (field === FIELD.biome) drawMapIcon(ctx, config.biome, PANEL.x + 98, y - 5, 2);
    });
    for (const arrow of arrows()) drawButton(ctx, arrow, arrow.label, inside(arrow, pointer.x, pointer.y));

    const note = MODES.find(mode => mode.id === config.mode).note;
    ctxText(ctx, note, Math.round(VIEW.width / 2 - textWidth(note) / 2), 240, COLOR.muted);

    drawButton(ctx, BACK, '< MENU', inside(BACK, pointer.x, pointer.y));
    drawButton(ctx, CONTINUE, config.mode === 'quick' ? 'CORRER >' : 'CONTINUAR >', inside(CONTINUE, pointer.x, pointer.y), 'primary');
  };
  return screen;
}
