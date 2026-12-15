import { ctxText, textWidth } from '../art/font.js';

// Títulos da season: cada um tem um único dono por vez. Quem decide o dono é o servidor (server/awards.py).

export const TITLES = {
  chosen: { label: 'THE CHOSEN ONE', color: '#f0c840', rule: 'LIDER DA SEASON', value: v => `DESEMP. ${v.toFixed(1)}` },
  mvp: { label: 'MVP', color: '#40e0b0', rule: 'MELHOR JOGADOR GERAL', value: v => `${v.toFixed(1)} PONTOS` },
  killer: { label: 'SERIAL KILLER', color: '#ff5a4a', rule: 'MAIS ABATES POR CORRIDA', value: v => `${v.toFixed(2)} / CORRIDA` },
  diehard: { label: 'DIE HARD', color: '#ff7ab8', rule: 'MAIS ABATES POR MORTE', value: v => `${v.toFixed(2)} / MORTE` },
  hitman: { label: 'HITMAN', color: '#80e0ff', rule: 'MELHOR PRECISAO', value: v => `${(v * 100).toFixed(1)}%` },
  jigsaw: { label: 'JIGSAW', color: '#c890ff', rule: 'MAIS ACERTOS DE ARMADILHA', value: v => `${v.toFixed(2)} / CORRIDA` },
  indestructible: { label: 'INDESTRUCTIBLE', color: '#6fe070', rule: 'MENOS MORTES POR CORRIDA', value: v => `${v.toFixed(2)} / CORRIDA` },
  sniper: { label: 'SNIPER', color: '#ffb030', rule: 'ABATE MAIS DISTANTE', value: v => `${v} M` },
};

const TITLE_GAP = 8;

// Os títulos de um piloto distribuídos em linhas de até `maxWidth` pontos: cada linha é { width, items }.
export function titleLines(ids = [], maxWidth) {
  const lines = [];
  for (const id of ids.filter(id => TITLES[id])) {
    const { label, color } = TITLES[id], width = textWidth(label);
    let line = lines.at(-1);
    if (!line || line.width + TITLE_GAP + width > maxWidth) lines.push(line = { width: -TITLE_GAP, items: [] });
    line.items.push({ label, color, x: line.width + TITLE_GAP });
    line.width += TITLE_GAP + width;
  }
  return lines;
}

export function drawTitleLine(ctx, line, x, y) {
  for (const item of line.items) ctxText(ctx, item.label, x + item.x, y, item.color);
}
