// Lado da vida e da tabela de posições, escolhido na garagem. O id tem duas letras: a primeira é o lado da vida e a
// segunda o da tabela ('l' esquerda, 'r' direita). A miniatura é um esquema da cabine com os dois no lugar.

const THUMB = { width: 64, height: 40 };
const thumbs = {};

function paintThumb([health, board]) {
  const canvas = document.createElement('canvas');
  canvas.width = THUMB.width;
  canvas.height = THUMB.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2b2f';
  ctx.fillRect(0, 0, THUMB.width, THUMB.height);
  ctx.fillStyle = '#7aa6cc';                                       // para-brisa
  ctx.beginPath();
  ctx.moveTo(16, 9); ctx.lineTo(48, 9); ctx.lineTo(43, 27); ctx.lineTo(21, 27);
  ctx.fill();
  ctx.fillStyle = '#4a4c52';                                       // painel
  ctx.fillRect(0, 27, THUMB.width, 13);

  // vida: barra verde ao longo da coluna
  const healthX = health === 'l' ? 11 : 49;
  ctx.fillStyle = '#e6f000';
  for (let i = 0; i < 5; i++) ctx.fillRect(healthX + (health === 'l' ? i : -i), 10 + i * 3, 4, 2);
  ctx.fillStyle = '#ff3226';
  ctx.fillRect(healthX + (health === 'l' ? -1 : 1), 6, 4, 3);

  // tabela: placa clara pendurada no teto
  const boardX = board === 'l' ? 1 : 52;
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(boardX + 4, 4, 3, 3);
  ctx.fillRect(boardX, 7, 11, 14);
  ctx.fillStyle = '#f01818';
  ctx.fillRect(boardX + 2, 11, 7, 2);
  return canvas;
}

const option = (id, name) => ({ name, image: () => (thumbs[id] ??= paintThumb(id)) });

export const CABIN_SIDE_OPTIONS = {
  lr: option('lr', 'Vida esquerda, tabela direita'),
  rl: option('rl', 'Vida direita, tabela esquerda'),
  ll: option('ll', 'Vida e tabela na esquerda'),
  rr: option('rr', 'Vida e tabela na direita'),
};
