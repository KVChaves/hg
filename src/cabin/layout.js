// Onde cada elemento fica na tela, em pixels da resolução interna (640x360).
// Cada estilo de cabine (styles.js) tem o seu layout; `LAYOUT` é sempre o do estilo montado agora,
// então quem lê `LAYOUT.x` na hora de desenhar ou de mirar a mão segue a troca de estilo.

// Cabine clássica: o enquadramento segue a imagem de referência.
export const CLASSIC_LAYOUT = {
  wheel: { x: 272, y: 312 },            // centro do volante
  instruments: { x: 198, y: 246 },      // canto superior esquerdo (dois mostradores do jogo original, 144x34)
  // Entre o volante e o câmbio, fora do alcance de qualquer volante girando.
  trapDisplay: { x: 344, y: 236 },
  trapButton: { x: 356, y: 258 },       // botão que solta a armadilha, logo abaixo do indicador
  trapButtonSize: 16,
  ammo: { x: 503, y: 252 },
  magazine: { x: 386, y: 240 },         // mostrador das balas no pente, à direita do mostrador da armadilha
  nitro: { x: 468, y: 280 },
  nitroNozzle: { x: 490, y: 280 },      // saída do fogo
  nitroValve: { x: 520, y: 298 },       // onde a mão abre o registro
  extinguisher: { x: 532, y: 290 },     // tanque do extintor, à direita do cilindro de nitro (24x62)
  healthShape: 'slanted',               // indicador de vida inclinado, acompanhando a coluna A
  mirror: { x: 328, y: 62 },
  charm: { x: 380, y: 100 },            // ponto do retrovisor de onde o enfeite pende
  // Pontos da grade em H onde a base da alavanca encosta.
  gatePlate: { x: 391, y: 280 },        // canto superior esquerdo da placa (48x42)
  gate: { columns: [401, 415, 429], rows: [292, 302, 312] },
  sides: {
    health: {
      l: { health: { x: 73, y: 160 }, healthPlate: { x: 30, y: 233 }, healthMirrored: false },   // placa vertical: 55x127
      r: { health: { x: 559, y: 184 }, healthPlate: { x: 578, y: 120 }, healthMirrored: true },
    },
    board: {
      l: { scoreboard: { x: 8, y: 38 } },
      r: { scoreboard: { x: 535, y: 38 } },
    },
  },
};

// Cabine moderna: teto baixo e reto, vida presa na coluna A, quadro de instrumentos atrás do volante, tela do combate
// no meio do painel e os cilindros à direita do console.
export const MODERN_LAYOUT = {
  wheel: { x: 272, y: 322 },
  instruments: { x: 212, y: 228 },      // dois mostradores e o visor digital no capuz (116x34)
  trapDisplay: { x: 348, y: 230 },      // tela central 84x36: balas no pente e item do bagageiro
  trapButton: { x: 372, y: 284 },
  trapButtonSize: 16,
  ammo: { x: 452, y: 244 },             // em cima do painel, ao pé da coluna direita
  magazine: { x: 348, y: 230 },         // dentro da tela central
  nitro: { x: 474, y: 282 },
  nitroNozzle: { x: 496, y: 282 },
  nitroValve: { x: 526, y: 300 },
  extinguisher: { x: 546, y: 292 },
  healthShape: 'pillar',
  mirror: { x: 328, y: 62 },
  charm: { x: 380, y: 100 },
  gatePlate: { x: 404, y: 306 },        // baixo o bastante para a manopla não cobrir a tela central
  gate: { columns: [414, 428, 442], rows: [318, 328, 338] },
  // Lado da vida e da tabela, escolhido na garagem (peça `sides`). `healthMirrored` espelha o indicador.
  sides: {
    health: {
      l: { health: { x: 114, y: 108 }, healthPlate: { x: 121, y: 110 }, healthMirrored: false },
      r: { health: { x: 464, y: 108 }, healthPlate: { x: 464, y: 110 }, healthMirrored: true },
    },
    board: {
      l: { scoreboard: { x: 4, y: 72 } },
      r: { scoreboard: { x: 546, y: 72 } },
    },
  },
};

export const LAYOUT = {};

// `sides`: lado da vida e lado da tabela, 'l' ou 'r' cada (ex.: 'lr' = vida à esquerda, tabela à direita).
export function useLayout(layout, sides = 'lr') {
  for (const key of Object.keys(LAYOUT)) delete LAYOUT[key];
  const [health, board] = sides;
  Object.assign(LAYOUT, layout, layout.sides.health[health] ?? layout.sides.health.l, layout.sides.board[board] ?? layout.sides.board.r);
}

// Profundidade de cada camada (quanto menor, mais perto do olho).
export const DEPTH = { handoffArm: 0.6, handoffItem: 0.62, wheel: 0.5, shifter: 0.55, gauges: 0.7, gaugeFace: 0.705, plate: 0.6, charm: 0.71, mirrorFrame: 0.72, mirrorGlass: 0.74, shell: 1, cracks: 1.01, windshield: 1.02 };
