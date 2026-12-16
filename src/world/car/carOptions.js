import { seasonName } from '../../game/seasonNames.js';
import { CAR_PARTS, DEFAULT_PARTS, PART_KEYS } from '../../game/carUpgrades.js';
import { FACTORY_LOOKS } from './carFactory.js';
import { CHAMPION_KEYS, CHAMPION_SEASONS } from './championItems.js';

// Peças externas do carro do jogador. `options` são as variações; `colorDefault` indica que a peça
// aceita qualquer cor. Peças só com cor não têm `options`; a altura não tem cor.

const named = entries => Object.fromEntries(entries.map(([id, name]) => [id, { name, value: id }]));

export const CAR_SLOTS = {
  body: {
    label: 'Carroceria', short: 'CARRO', default: 'coupe', colorDefault: 0xc8c4bc,
    options: named([['coupe', 'Esportivo'], ['muscle', 'Muscle'], ['wedge', 'Cunha'], ['hatch', 'Hatch'], ['wagon', 'Perua'], ['mach5', 'Mach 5'], ['bat89', 'Batmovel 89'], ['bat66', 'Batmovel 66'], ['interceptor', 'Interceptor'], ['herbie', 'Fusca 53'], ['delorean', 'DeLorean'], ['db5', 'DB5'], ['f308', '308 GTS'], ['deuce', 'Hot Rod 32'], ['testarossa', 'Testarossa'], ['supra', 'Supra'], ['mcqueen', 'McQueen']]),
  },
  pattern: {
    label: 'Pintura', short: 'PINTURA', default: 'digital', colorDefault: 0x98161e,
    options: named([['plain', 'Lisa'], ['digital', 'Blocos'], ['bands', 'Faixas'], ['split', 'Duas cores'], ['stripe', 'Faixa central'], ['checker', 'Xadrez'], ['flames', 'Chamas'], ['rust', 'Ferrugem'], ['camo', 'Camuflada'], ['tiger', 'Tigrada'], ['racing', 'Faixas de corrida'], ['carbon', 'Fibra de carbono'], ['fade', 'Degrade'], ['tricolor', 'Faixas tricolores'], ['vinyl', 'Adesivo de rua']]),
  },
  finish: {
    label: 'Acabamento', short: 'BRILHO', default: 'gloss',
    options: named([['gloss', 'Brilhante'], ['matte', 'Fosco'], ['metallic', 'Metalico'], ['pearl', 'Perolado'], ['chrome', 'Cromado'], ['dusty', 'Empoeirado']]),
  },
  decal: { label: 'Adesivo', short: 'ADESIVO', default: 'crosses', colorDefault: 0xe8e4dc, options: named([['none', 'Nenhum'], ['crosses', 'Cruzes'], ['number', 'Numero'], ['bolt', 'Raio'], ['stars', 'Estrelas'], ['bars', 'Barras'], ['skull', 'Caveira'], ['flag', 'Bandeira xadrez'], ['flame', 'Chama'], ['chevrons', 'Setas'], ['heart', 'Coracao'], ['crown', 'Coroa'], ['target', 'Alvo'], ['wings', 'Asas'], ['bigM', 'M gigante'], ['roundel', 'Numero em circulo'], ['mach', 'M e numero'], ['bat', 'Morcego'], ['twin', 'Numero porta e capo'], ['lightning', 'Relampago e numero']]) },
  decalSpot: {
    label: 'Posicao do adesivo', short: 'POSICAO', default: 'auto',
    options: named([['auto', 'Padrao'], ['door', 'Porta'], ['fender', 'Lateral traseira'], ['nose', 'Lateral dianteira'], ['roof', 'Teto'], ['hood', 'Capo'], ['trunk', 'Porta-malas']]),
  },
  decalSize: {
    label: 'Tamanho do adesivo', short: 'TAMANHO', default: 'normal',
    options: { small: { name: 'Pequeno', value: 0.7 }, normal: { name: 'Normal', value: 1 }, large: { name: 'Grande', value: 1.4 } },
  },
  decalNumber: {
    label: 'Numero do adesivo', short: 'NUMERO', default: '27',
    options: named([['27', '27'], ['07', '07'], ['13', '13'], ['42', '42'], ['69', '69'], ['88', '88'], ['99', '99'], ['1', '1'], ['00', '00'], ['3', '3'], ['11', '11'], ['77', '77'], ['5', '5'], ['53', '53'], ['95', '95']]),
  },
  trim: {
    label: 'Friso lateral', short: 'FRISO', default: 'none', colorDefault: 0xe8e4dc,
    options: named([['none', 'Nenhum'], ['line', 'Fino'], ['thick', 'Grosso'], ['double', 'Duplo'], ['dashed', 'Tracejado'], ['zigzag', 'Zigue-zague'], ['fade', 'Faixa degrade'], ['arches', 'Contorno das rodas'], ['strakes', 'Laminas laterais']]),
  },
  spoiler: { label: 'Aerofolio', short: 'AEROF', default: 'wing', colorDefault: 0x7a1218, options: named([['none', 'Sem aerofolio'], ['lip', 'Discreto'], ['duck', 'Rabo de pato'], ['wing', 'Medio'], ['twin', 'Duplo'], ['gt', 'GT alto'], ['finMach', 'Barbatanas retas'], ['finBat', 'Asas de morcego'], ['finLong', 'Barbatanas longas'], ['rockets', 'Tubos de foguete'], ['finRockets', 'Longas e foguetes'], ['bigwing', 'Asa de arrancada'], ['stockwing', 'Asa de stock car'], ['shield', 'Escudo traseiro']]) },
  hood: {
    label: 'Capo', short: 'CAPO', default: 'none', colorDefault: 0xd8d4cc,
    options: named([['none', 'Nenhum'], ['skull', 'Caveira'], ['blower', 'Motor externo'], ['engine', 'Motor exposto'], ['scoop', 'Entrada de ar'], ['horns', 'Chifres'], ['star', 'Adesivo estrela'], ['target', 'Adesivo alvo']]),
  },
  roof: {
    label: 'Teto', short: 'TETO', default: 'none', colorDefault: 0x26282e,
    options: named([['none', 'Nada'], ['rack', 'Bagageiro'], ['antenna', 'Antena com bandeira'], ['fin', 'Barbatana'], ['scoop', 'Entrada de ar'], ['beacon', 'Giroflex'], ['wing', 'Aerofolio de teto'], ['arch', 'Giroflex em arco']]),
  },
  front: { label: 'Frente', short: 'FRENTE', default: 'none', colorDefault: 0x5a5e68, options: named([['none', 'Nada'], ['turbine', 'Turbina'], ['face', 'Rosto de desenho']]) },
  side: { label: 'Lateral', short: 'LATERAL', default: 'none', colorDefault: 0x8a909c, options: named([['none', 'Nada'], ['stacked', 'Escape lateral'], ['chrome', 'Canos cromados'], ['lake', 'Escape corrido']]) },
  louver: { label: 'Vidro de tras', short: 'PERSIANA', default: 'none', colorDefault: 0x1c1c22, options: named([['none', 'Nada'], ['slats', 'Persianas']]) },
  rim: { label: 'Aro', short: 'ARO', default: 'spokes', colorDefault: 0xb01820, options: named([['spokes', 'Raios finos'], ['star', 'Estrela'], ['disc', 'Disco'], ['mesh', 'Malha'], ['turbine', 'Turbina'], ['deep', 'Fundo'], ['split', 'Raios duplos'], ['hubcap', 'Calota']]) },
  headlight: {
    label: 'Farol', short: 'FAROL', default: 'rect', colorDefault: 0xf8f4d8,
    options: named([['rect', 'Retangular'], ['round', 'Redondo'], ['twin', 'Duplo'], ['slim', 'Fino'], ['covered', 'Com grade'], ['angry', 'Bravo'], ['led', 'Faixa de LED']]),
  },
  neon: {
    label: 'Neon', short: 'NEON', default: 'none', colorDefault: 0x30e0ff,
    options: named([['none', 'Desligado'], ['under', 'Embaixo'], ['wheels', 'Nas rodas'], ['pulse', 'Pulsante'], ['rainbow', 'Arco-iris']]),
  },
  bumperTrim: { label: 'Detalhe do para-choque', short: 'DETALHE', colorDefault: 0xd8b840 },
};

// Itens de campeão (championItems.js): o valor é o número da season. A garagem só oferece os conquistados.
const championOptions = item => ({
  none: { name: 'Nenhum', value: 0 },
  ...Object.fromEntries(Array.from({ length: CHAMPION_SEASONS }, (_, i) => [`s${i + 1}`, { name: `${item}: ${seasonName(i + 1).toLowerCase()}`, value: i + 1 }])),
});
CAR_SLOTS.champCrown = { label: 'Coroa de campeao', short: 'COROA', default: 'none', options: championOptions('Coroa') };
CAR_SLOTS.champStripe = { label: 'Faixa de campeao', short: 'FAIXA', default: 'none', options: championOptions('Faixa') };
CAR_SLOTS.champBall = { label: 'Bola de ouro (capo)', short: 'BOLA', default: 'none', options: championOptions('Bola de ouro') };

// Peças de desempenho (para-choque, pneus, vidro, suspensão, escapamento e núcleo): nome, preço e efeito vêm de
// game/carUpgrades.js. O `value` é o que o modelo usa para desenhar: largura e raio do pneu, altura da suspensão e o
// escuro da película do vidro; as outras peças desenham pelo próprio id (world/car/carBumper.js, carAddons.js, carModel.js).
// Os desenhos das peças que saíram do jogo continuam nesses arquivos, guardados para reaproveitar.
const PART_LOOKS = {
  tire: {
    street: { width: 1, radius: 1 }, studded: { width: 1.12, radius: 1.04 }, charged: { width: 1.25, radius: 1 },
    steel: { width: 1.15, radius: 1.1 }, launch: { width: 1.4, radius: 1 }, blaze: { width: 1.2, radius: 1.02 },
    kinetic: { width: 1.3, radius: 1.03 }, chaser: { width: 1.12, radius: 1.04 }, dash: { width: 1.4, radius: 1 },
  },
  height: { stock: 0, pendulum: -0.06, counterweight: -0.03, hydraulic: 0.05, damper: 0.07, heavy: 0.02, light: -0.09, wake: -0.11, active: 0.03, underplate: -0.05, longTravel: 0.06, gyro: -0.03, ambush: 0.02 },
  glass: { clear: 0, hunter: 0.3, butcher: 0.12, chase: 0.25, rearGuard: 0.2, podium: 0.18, laminated: 0.45, impactGlass: 0.22, scope: 0.3, closeGlass: 0.15, markGlass: 0.2 },
};
const PART_COLORS = { bumper: 0x34343a, tire: 0x0a0a0c, glass: 0x3a3c44, exhaust: 0x2a2a2e, core: 0x3a3e46 };
const PART_SLOT_NAMES = { bumper: 'CHOQUE', tire: 'PNEU', glass: 'VIDRO', height: 'ALTURA', exhaust: 'ESCAPE', core: 'NUCLEO' };
for (const key of PART_KEYS) {
  const options = Object.fromEntries(Object.entries(CAR_PARTS[key].variants).map(([id, variant]) => [id, {
    id, name: variant.name, value: PART_LOOKS[key]?.[id] ?? id, price: variant.price, detail: `R$ ${variant.price}  ${variant.summary}`,
  }]));
  CAR_SLOTS[key] = { label: CAR_PARTS[key].label, short: PART_SLOT_NAMES[key], default: DEFAULT_PARTS[key], ...(PART_COLORS[key] !== undefined && { colorDefault: PART_COLORS[key] }), options };
}

// Carros de assinatura saem de fábrica como o original (carFactory.js); depois dá para mudar qualquer peça.
function applyFactoryLook(selection) {
  const look = FACTORY_LOOKS[selection.options.body];
  if (!look) return;
  Object.assign(selection.options, look.options);
  Object.assign(selection.colors, look.colors);
}

// Troca a carroceria. Ao entrar num carro de assinatura, o visual do jogador fica guardado em `selection.own`
// e volta quando ele escolhe de novo uma carroceria comum.
const pickKeys = (source, template) => Object.fromEntries(Object.keys(template).map(key => [key, source[key]]));

export function chooseBody(selection, id) {
  const wasSignature = Boolean(FACTORY_LOOKS[selection.options.body]);
  if (id === selection.options.body) return;
  if (FACTORY_LOOKS[id] && !wasSignature) {
    selection.own = { options: pickKeys(selection.options, FACTORY_LOOKS[id].options), colors: pickKeys(selection.colors, FACTORY_LOOKS[id].colors) };
  } else if (!FACTORY_LOOKS[id] && wasSignature && selection.own) {
    Object.assign(selection.options, selection.own.options);
    Object.assign(selection.colors, selection.own.colors);
    delete selection.own;
  }
  selection.options.body = id;
  applyFactoryLook(selection);
}

// Muda a cor de uma peça. Barbatanas que estavam na cor da lataria continuam acompanhando a lataria.
export function paintSlot(selection, key, color) {
  if (key === 'body' && selection.options.spoiler.startsWith('fin') && selection.colors.spoiler === selection.colors.body) selection.colors.spoiler = color;
  selection.colors[key] = color;
}

const STORAGE_KEY = 'halfgrip.car';

// Carro do primeiro acesso: peças e cores sorteadas, só nas peças de aparência. Vidro, farol e pneu ficam no padrão.
const RANDOM_COLORED = ['body', 'pattern', 'decal', 'spoiler', 'hood', 'rim', 'trim', 'roof', 'neon'];
// No primeiro carro estas ficam desligadas: o sorteio da garagem (botão SORTEAR) é que pode ligá-las.
const FIRST_CAR_PLAIN = ['roof', 'neon', 'finish', 'front', 'side', 'louver'];

function randomColor() {
  const hue = Math.random(), saturation = 0.55 + Math.random() * 0.35, lightness = 0.35 + Math.random() * 0.25;
  const f = n => {
    const k = (n + hue * 12) % 12, a = saturation * Math.min(lightness, 1 - lightness);
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)].reduce((hex, channel) => (hex << 8) | Math.round(channel * 255), 0);
}

const pickOne = list => list[Math.floor(Math.random() * list.length)];

function randomCarSelection() {
  const selection = { options: {}, colors: {} };
  for (const [key, slot] of Object.entries(CAR_SLOTS)) {
    if (PART_KEYS.includes(key)) {
      selection.options[key] = DEFAULT_PARTS[key];   // peças de desempenho custam: o carro novo começa com as de fábrica
    } else if (CHAMPION_KEYS.includes(key)) {
      selection.options[key] = slot.default;
    } else if (slot.options) {
      selection.options[key] = FIRST_CAR_PLAIN.includes(key) ? slot.default : pickOne(Object.keys(slot.options));
    }
    if (slot.colorDefault !== undefined) selection.colors[key] = RANDOM_COLORED.includes(key) ? randomColor() : slot.colorDefault;
  }
  applyFactoryLook(selection);
  return selection;
}

// Sorteia só o visual (peças grátis e cores) de `selection`, sem tocar nas peças de desempenho que o jogador pagou.
// As cores saem de uma mesma família: uma base, um contraste e um destaque, para o carro não virar um arco-íris.
export function randomizeLook(selection, keys) {
  const base = randomColor(), contrast = randomColor(), accent = Math.random() < 0.5 ? contrast : randomColor();
  const colorFor = { body: base, pattern: contrast, decal: accent, trim: accent, spoiler: Math.random() < 0.5 ? base : contrast, hood: accent, rim: Math.random() < 0.4 ? accent : 0xc8ccd4, roof: Math.random() < 0.5 ? 0x26282e : base, neon: accent };
  for (const key of keys) {
    const slot = CAR_SLOTS[key];
    if (slot.options) selection.options[key] = pickOne(Object.keys(slot.options));
    if (colorFor[key] !== undefined) selection.colors[key] = colorFor[key];
  }
  delete selection.own;
  applyFactoryLook(selection);
}

export function loadCarSelection() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* sem armazenamento: segue sem salvo */ }
  if (raw === null) {                                // primeiro acesso: carro aleatório, que passa a ser o dele
    const selection = randomCarSelection();
    saveCarSelection(selection);
    return selection;
  }

  let saved = {};
  try { saved = JSON.parse(raw || '{}'); } catch { /* salvo corrompido: usa o padrão */ }

  const selection = { options: {}, colors: {} };
  for (const [key, slot] of Object.entries(CAR_SLOTS)) {
    if (slot.options) selection.options[key] = slot.options[saved.options?.[key]] ? saved.options[key] : slot.default;
    if (slot.colorDefault !== undefined) selection.colors[key] = Number.isInteger(saved.colors?.[key]) ? saved.colors[key] : slot.colorDefault;
  }
  if (saved.own) selection.own = saved.own;
  if (!saved.options?.front) applyFactoryLook(selection);   // carro de assinatura salvo antes de as peças serem separadas
  return selection;
}

export function saveCarSelection(selection) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(selection)); } catch { /* sem armazenamento: não persiste */ }
}

// Converte a escolha do jogador nos valores usados pelo modelo.
export function resolveCarSpec({ options, colors }) {
  const value = key => CAR_SLOTS[key].options[options[key]].value;
  return {
    model: value('body'),
    headlightShape: value('headlight'),
    primary: colors.body,
    secondary: colors.pattern,
    pattern: value('pattern'),
    finish: value('finish'),
    decal: value('decal'),
    glyph: colors.decal,
    decalSpot: value('decalSpot'),
    decalScale: value('decalSize'),
    decalNumber: value('decalNumber'),
    trim: value('trim'),
    trimColor: colors.trim,
    spoiler: value('spoiler'),
    spoilerColor: colors.spoiler,
    hood: value('hood'),
    hoodColor: colors.hood,
    roof: value('roof'),
    roofColor: colors.roof,
    neon: value('neon'),
    neonColor: colors.neon,
    front: value('front'),
    frontColor: colors.front,
    side: value('side'),
    sideColor: colors.side,
    louver: value('louver'),
    louverColor: colors.louver,
    height: value('height'),
    bumper: options.bumper,
    tireKind: options.tire,
    heightKind: options.height,
    glassKind: options.glass,
    exhaustKind: options.exhaust,
    exhaustColor: colors.exhaust,
    coreKind: options.core,
    coreColor: colors.core,
    bumperColor: colors.bumper,
    bumperTrimColor: colors.bumperTrim,
    tire: value('tire'),
    tireColor: colors.tire,
    rim: value('rim'),
    rimColor: colors.rim,
    headlight: colors.headlight,
    glass: { color: colors.glass, level: value('glass') },
    champCrown: value('champCrown'),
    champStripe: value('champStripe'),
    champBall: value('champBall'),
  };
}
