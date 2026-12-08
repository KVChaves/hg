// Onde cada elemento fica na tela, em pixels da resolução interna (640x360).
// O enquadramento segue a imagem de referência.

export const LAYOUT = {
  wheel: { x: 272, y: 316, scale: 1.28 },   // centro do volante e quanto a imagem é ampliada
  instruments: { x: 233, y: 269 },      // canto superior esquerdo (dois mostradores e o visor de km/h, 80x34)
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
  health: { x: 73, y: 160 },
  healthPlate: { x: 30, y: 233 },       // placa vertical de vida (55x127)
  mirror: { x: 328, y: 62 },
  scoreboard: { x: 535, y: 38 },
  charm: { x: 380, y: 100 },            // ponto do retrovisor de onde o enfeite pende
  // Pontos da grade em H onde a base da alavanca encosta.
  gatePlate: { x: 391, y: 280 },        // canto superior esquerdo da placa (48x42)
  gate: { columns: [401, 415, 429], rows: [292, 302, 312] },
};

// Carro sem teto (cabin.js `setCarModel`): o que pendia do teto passa a se apoiar no carro. O retrovisor vai para a
// coluna esquerda do para-brisa, o enfeite pende dele e o placar assenta na soleira da direita.
export const OPEN_LAYOUT = {
  mirror: { x: 40, y: 112 },
  charm: { x: 54, y: 150 },
  scoreboard: { x: 535, y: 127 },
};

// Profundidade de cada camada (quanto menor, mais perto do olho).
export const DEPTH = { handoffArm: 0.6, handoffItem: 0.62, wheel: 0.5, shifter: 0.55, gauges: 0.7, gaugeFace: 0.705, plate: 0.6, charm: 0.71, mirrorFrame: 0.72, mirrorGlass: 0.74, shell: 1, cracks: 1.01, windshield: 1.02 };
