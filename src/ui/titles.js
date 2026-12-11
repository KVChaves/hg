// Títulos da season: cada um tem um único dono por vez. Quem decide o dono é o servidor (server/awards.py).

export const TITLES = {
  chosen: { label: 'THE CHOSEN ONE', color: '#f0c840', rule: 'LIDER DA SEASON', value: v => `DESEMP. ${v.toFixed(1)}` },
  killer: { label: 'SERIAL KILLER', color: '#ff5a4a', rule: 'MAIS ABATES POR CORRIDA', value: v => `${v.toFixed(2)} / CORRIDA` },
  hitman: { label: 'HITMAN', color: '#80e0ff', rule: 'MELHOR PRECISAO', value: v => `${(v * 100).toFixed(1)}%` },
  jigsaw: { label: 'JIGSAW', color: '#c890ff', rule: 'MAIS ACERTOS DE ARMADILHA', value: v => `${v.toFixed(2)} / CORRIDA` },
  indestructible: { label: 'INDESTRUCTIBLE', color: '#6fe070', rule: 'MENOS MORTES POR CORRIDA', value: v => `${v.toFixed(2)} / CORRIDA` },
  sniper: { label: 'SNIPER', color: '#ffb030', rule: 'ABATE MAIS DISTANTE', value: v => `${v} M` },
};
