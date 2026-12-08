import { ctxText, textWidth } from '../../art/font.js';
import { CAR_MAX_HP, CAR_TOUGHNESS, NITRO_DRAIN } from '../../config.js';
import { partStats } from '../../game/carUpgrades.js';
import { upgradeFactor } from '../../game/shop.js';
import { EXTINGUISHER_LIFE } from '../../game/extinguisher.js';
import { bandFactor, buildWeapon, RANGE_BANDS } from '../../game/weaponParts.js';
import { WEAPON_TYPES } from '../../game/weaponTypes.js';
import { clearClickable, COLOR, drawButton, drawHeading, inside, panelBox } from '../panelKit.js';

// Janela da ficha do carro: os números do carro e da arma com tudo o que foi comprado, calculados como na corrida.
// Verde é melhor que o carro (ou a arma) original; vermelho é pior.

const BOX = { x: 190, y: 40, width: 260, height: 280 };
const CLOSE = { x: 250, y: 290, width: 140, height: 22 };
const COLUMN_WIDTH = 220, LEFT = BOX.x + (BOX.width - COLUMN_WIDTH) / 2;
const TOP = BOX.y + 38, ROW = 12, SECTION_GAP = 7;
const GOOD = '#6fe070';

const round = (value, digits = 0) => Number(value.toFixed(digits));
const signed = factor => `${Math.round((factor - 1) * 100) > 0 ? '+' : ''}${Math.round((factor - 1) * 100)}%`;

// Uma linha: `better` é positivo quando o valor ganha do original, negativo quando perde.
const row = (label, value, better = 0) => ({ label, value, better: Math.abs(better) < 1e-6 ? 0 : better });
// Bônus sobre o original: 0% quando nada foi comprado.
const bonus = (label, share) => row(label, signed(1 + share), share);

function carSection({ upgrades, parts }) {
  const stats = partStats(parts);
  const baseLife = CAR_MAX_HP * CAR_TOUGHNESS;
  const life = baseLife * upgradeFactor('life', upgrades.life);
  const nitroTime = upgradeFactor('nitro', upgrades.nitro) * stats.nitroTank / (NITRO_DRAIN * stats.nitroDrain);
  // Vida que o tanque cheio do extintor devolve, em pontos (o Pacto de Sangue dobra).
  const heal = share => share * life * (stats.pact ? 2 : 1);
  const extinguisherHeal = heal(EXTINGUISHER_LIFE * upgradeFactor('extinguisher', upgrades.extinguisher));
  const rows = [
    row('VIDA (HP)', String(Math.round(life)), life - baseLife),
    bonus('DEFESA EM BATIDA', 1 - stats.crash * stats.taken),
    bonus('DEFESA GERAL', 1 - stats.taken),
    bonus('DEFESA CONTRA TIRO (MEDIA)', 1 - (stats.bulletShort + stats.bulletMid + stats.bulletLong) / 3),
    bonus('DANO CAUSADO', stats.dealt - 1),
    row('DURACAO DO NITRO', `${round(nitroTime, 1)}S`, nitroTime - 1 / NITRO_DRAIN),
    bonus('ACELERACAO DO NITRO', stats.nitroAccel - 1),
    row('CURA DO EXTINTOR (TANQUE)', String(Math.round(extinguisherHeal)), extinguisherHeal - heal(EXTINGUISHER_LIFE)),
  ];
  return { title: 'CARRO', rows };
}

function weaponSection({ weaponId, upgrades, weaponParts }) {
  const base = WEAPON_TYPES[weaponId], type = buildWeapon(weaponId, weaponParts?.[weaponId]);
  // A arma larga descarregada: a reserva é o total de balas da corrida (weapon.equip).
  const ammo = Math.ceil(type.reserve * upgradeFactor('ammo', upgrades.ammo));
  return { title: type.label, rows: [
    row('DANO POR TIRO', String(round(type.damage, 1)), type.damage - base.damage),
    row('TIROS POR SEGUNDO', String(round(1 / type.interval, 1)), base.interval - type.interval),
    row('BALAS NA CORRIDA', String(ammo), ammo - base.reserve),
    row('ALCANCE', `${type.range}M`, type.range - base.range),
    // Peças de faixa: o dano em cada distância (curta, média, longa) em relação à arma original.
    row('CURTA / MEDIA / LONGA', [bandFactor(type, 0), bandFactor(type, RANGE_BANDS.short + 1), bandFactor(type, RANGE_BANDS.long + 1)].map(signed).join(' '),
      bandFactor(type, 0) + bandFactor(type, RANGE_BANDS.short + 1) + bandFactor(type, RANGE_BANDS.long + 1) - 3),
  ] };
}

// Os quatro números que a garagem mostra sempre, com a fração da barra de cada um.
export function headlineStats(equipment) {
  const { upgrades, parts, weaponId, weaponParts } = equipment, stats = partStats(parts);
  const baseLife = CAR_MAX_HP * CAR_TOUGHNESS, life = baseLife * upgradeFactor('life', upgrades.life);
  const nitro = upgradeFactor('nitro', upgrades.nitro) * stats.nitroTank / (NITRO_DRAIN * stats.nitroDrain);
  const type = buildWeapon(weaponId, weaponParts?.[weaponId]), guns = Object.values(WEAPON_TYPES);
  const share = (value, top) => Math.max(0.05, Math.min(1, value / top));
  return [
    { label: 'VIDA', value: String(Math.round(life)), share: share(life, baseLife * 1.6) },
    { label: 'NITRO', value: `${round(nitro, 1)}S`, share: share(nitro, 2 / NITRO_DRAIN) },
    { label: 'DANO', value: String(round(type.damage, 1)), share: share(Math.sqrt(type.damage), Math.sqrt(Math.max(...guns.map(gun => gun.damage)))) },
    { label: 'CADENCIA', value: String(round(1 / type.interval, 1)), share: share(Math.sqrt(1 / type.interval), Math.sqrt(1 / Math.min(...guns.map(gun => gun.interval)))) },
  ];
}

export function createStatsPanel({ getEquipment }) {
  function drawSection(ctx, { title, rows }, x, y) {
    ctxText(ctx, title, x, y, COLOR.selected);
    ctx.fillStyle = COLOR.edge;
    ctx.fillRect(x, y + 9, COLUMN_WIDTH, 1);
    y += ROW + 3;
    for (const { label, value, better } of rows) {
      ctxText(ctx, label, x, y, COLOR.muted);
      ctxText(ctx, value, x + COLUMN_WIDTH - textWidth(value), y, better > 0 ? GOOD : better < 0 ? COLOR.danger : COLOR.text);
      y += ROW;
    }
    return y + SECTION_GAP;
  }

  const panel = {
    isOpen: false,
    // Com a janela aberta, ela consome todos os cliques.
    click(x, y) {
      if (inside(CLOSE, x, y) || !inside(BOX, x, y)) panel.isOpen = false;
    },
    draw(ctx, pointer) {
      clearClickable();                              // o que está por trás da janela não recebe clique
      panelBox(ctx, BOX);
      drawHeading(ctx, 'FICHA DO CARRO', BOX.x + 20, BOX.y + 10, { align: 'left' });
      const equipment = getEquipment();
      [carSection(equipment), weaponSection(equipment)].reduce((y, section) => drawSection(ctx, section, LEFT, y), TOP);
      const legend = 'VERDE: MELHOR  VERMELHO: PIOR';
      ctxText(ctx, legend, BOX.x + Math.floor((BOX.width - textWidth(legend)) / 2), CLOSE.y - 14, COLOR.muted);
      drawButton(ctx, CLOSE, 'FECHAR', inside(CLOSE, pointer.x, pointer.y), 'back');
    },
  };
  return panel;
}
