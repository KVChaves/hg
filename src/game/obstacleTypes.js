// Obstáculos da pista. Quem decide onde e como cada um aparece (cai, tomba, atravessa, fica parado) são os pontos
// de perigo de hazardKinds.js. `keep` é a fração da velocidade que sobra na batida e `spin` o giro causado; `damage` é a fração da vida padrão do carro; `hp` é quanto de tiro ele aguenta
// (o revólver dá 34 por tiro); `radius`: a bola de neve rola enquanto atravessa; `solid`: não quebra (nem batendo
// nem a tiro), quem bate é empurrado para fora (obstacles.js, bump).

export const OBSTACLE_TYPES = {
  stalactite: { id: 'stalactite', keep: 0.45, spin: 0, hitText: 'NA ESTALACTITE', halfLength: 1.4, halfWidth: 1.3, damage: 0.25, hp: 70, debris: [0x9ad8f0, 0xd8f4ff] },
  snowball: { id: 'snowball', keep: 0.35, spin: 1.2, hitText: 'NA BOLA DE NEVE', halfLength: 1.8, halfWidth: 1.8, damage: 0.3, hp: 120, radius: 1.7, debris: [0xe6eef6, 0xb8c8d8] },
  tree: { id: 'tree', keep: 0.2, spin: 1.5, hitText: 'NA ARVORE', halfLength: 1.1, length: 9, damage: 0.3, hp: 140, debris: [0x5a3a20, 0x2f7a2a, 0x3a8c30] },
  animal: { id: 'animal', keep: 0.6, spin: 0.8, hitText: 'NO ANIMAL', halfLength: 1.6, halfWidth: 1.0, damage: 0.15, hp: 60, debris: [0xc88a3a, 0x2a1a10] },
  rock: { id: 'rock', keep: 0.15, spin: 2.0, hitText: 'NA ROCHA', halfLength: 1.7, halfWidth: 1.7, damage: 0.3, hp: 150, debris: [0x7c7870, 0x6a665e] },
  tires: { id: 'tires', keep: 0.6, spin: 0.6, hitText: 'NOS PNEUS', halfLength: 1.1, halfWidth: 1.2, damage: 0.12, hp: 40, debris: [0x161618, 0x303034] },
  cones: { id: 'cones', keep: 0.9, spin: 0, hitText: 'NOS CONES', halfLength: 0.8, halfWidth: 1.7, damage: 0.06, hp: 25, debris: [0xf06a10, 0xf0f0f0] },
  kaiju: { id: 'kaiju', keep: 0.12, spin: 2.2, hitText: 'NA GODZILINHA', halfLength: 2.2, halfWidth: 1.8, damage: 0.4, hp: 220, debris: [0x3a9a4a, 0xc03030, 0xffee40] },
  barrels: { id: 'barrels', keep: 0.5, spin: 1.0, hitText: 'NOS BARRIS', halfLength: 1.2, halfWidth: 1.4, damage: 0.2, hp: 45, debris: [0xb02820, 0xe8c020] },
  bigTire: { id: 'bigTire', keep: 0.5, spin: 1.2, hitText: 'NO PNEU', halfLength: 1.1, halfWidth: 1.4, damage: 0.2, hp: 80, radius: 1.4, debris: [0x161618, 0x303034, 0xf0d020] },
  tumbleweed: { id: 'tumbleweed', keep: 0.85, spin: 0, hitText: 'NO MATO SECO', halfLength: 1.3, halfWidth: 1.3, damage: 0.1, hp: 30, radius: 1.2, debris: [0xb89a5a, 0x8a6e3a] },
  camel: { id: 'camel', keep: 0.4, spin: 1.2, hitText: 'NO CAMELO', halfLength: 1.9, halfWidth: 1.0, damage: 0.25, hp: 110, debris: [0xc89a5a, 0x8a6a3a] },
  cactus: { id: 'cactus', keep: 0.5, spin: 0.8, hitText: 'NO CACTO', halfLength: 1.0, halfWidth: 1.1, damage: 0.2, hp: 70, debris: [0x3a8a3a, 0x5aa84a, 0xe8a0c0] },
  pillar: { id: 'pillar', keep: 0.15, spin: 1.8, hitText: 'NA COLUNA DE ARENITO', halfLength: 1.2, length: 9, damage: 0.32, hp: 150, debris: [0xc88a50, 0xa86a38, 0xe0b078] },
  crab: { id: 'crab', keep: 0.85, spin: 0, hitText: 'NO SIRI', halfLength: 0.9, halfWidth: 0.9, damage: 0.1, hp: 30, debris: [0xd84a2a, 0xf08060] },
  beachBall: { id: 'beachBall', keep: 0.85, spin: 0.3, hitText: 'NA BOLA DE PRAIA', halfLength: 1.3, halfWidth: 1.3, damage: 0.12, hp: 30, radius: 1.3, debris: [0xe83a3a, 0xf0d030, 0x3a7ae8, 0xffffff] },
  umbrella: { id: 'umbrella', keep: 0.7, spin: 0.4, hitText: 'NO GUARDA-SOL', halfLength: 1.0, halfWidth: 1.6, damage: 0.15, hp: 45, debris: [0xe83a3a, 0xffffff, 0xd8b070] },
  coconut: { id: 'coconut', keep: 0.7, spin: 0.4, hitText: 'NO COCO', halfLength: 0.9, halfWidth: 0.9, damage: 0.18, hp: 35, debris: [0x6a4a28, 0xf0ead8] },
  meteor: { id: 'meteor', keep: 0.2, spin: 2.0, hitText: 'NO METEORO', halfLength: 1.5, halfWidth: 1.5, damage: 0.3, hp: 150, debris: [0x4a4440, 0xff8a30, 0x8a8480] },
  rover: { id: 'rover', keep: 0.3, spin: 1.5, hitText: 'NO ROVER', halfLength: 2.0, halfWidth: 1.3, damage: 0.25, hp: 120, debris: [0xd8d8e0, 0x2848a8, 0x303038] },
  antenna: { id: 'antenna', keep: 0.25, spin: 1.2, hitText: 'NA ANTENA', halfLength: 1.0, length: 9, damage: 0.3, hp: 140, debris: [0xb8bcc8, 0xe84030, 0x6a6e7a] },
  crystal: { id: 'crystal', keep: 0.5, spin: 0.9, hitText: 'NOS CRISTAIS', halfLength: 1.0, halfWidth: 1.4, damage: 0.2, hp: 70, debris: [0x40e0f0, 0xa0f4ff, 0x2a90c0] },
  cannonball: { id: 'cannonball', keep: 0.25, spin: 1.6, hitText: 'NA BALA DE CANHAO', halfLength: 1.1, halfWidth: 1.1, damage: 0.3, hp: 220, debris: [0x2a2a2e, 0x4a4a50, 0x8a8478] },
  rollingBarrel: { id: 'rollingBarrel', keep: 0.6, spin: 0.9, hitText: 'NO BARRIL', halfLength: 1.0, halfWidth: 1.1, damage: 0.15, hp: 45, radius: 0.8, debris: [0x7a4a24, 0x5a3a20, 0x3a3a3a] },
  boar: { id: 'boar', keep: 0.55, spin: 1.0, hitText: 'NO JAVALI', halfLength: 1.2, halfWidth: 0.8, damage: 0.18, hp: 70, debris: [0x4a3a2e, 0x2a201a] },
  goat: { id: 'goat', keep: 0.65, spin: 0.8, hitText: 'NO BODE', halfLength: 1.1, halfWidth: 0.7, damage: 0.12, hp: 50, debris: [0xe8e0cc, 0x6a5a48, 0x2a2420] },
  deer: { id: 'deer', keep: 0.6, spin: 0.8, hitText: 'NO CERVO', halfLength: 1.5, halfWidth: 0.9, damage: 0.15, hp: 60, debris: [0x9a6a3a, 0xe8dcc8, 0x3a2a1a] },
  carriage: { id: 'carriage', solid: true, keep: 0.3, spin: 1.4, hitText: 'NA CARRUAGEM', halfLength: 3.6, halfWidth: 1.4, damage: 0.25, hp: 140, debris: [0x7a4a24, 0xc8a040, 0x5a3a20, 0x8a2a2a] },
  raptor: { id: 'raptor', keep: 0.6, spin: 0.9, hitText: 'NO RAPTOR', halfLength: 1.1, halfWidth: 1.5, damage: 0.16, hp: 60, debris: [0xc8642c, 0x4a2a1a] },
  triceratops: { id: 'triceratops', keep: 0.2, spin: 1.8, hitText: 'NO TRICERATOPO', halfLength: 1.5, halfWidth: 2.6, damage: 0.32, hp: 190, debris: [0x5a8a7a, 0xd8b070, 0xf0e8d0] },
  lavaBomb: { id: 'lavaBomb', keep: 0.25, spin: 1.8, hitText: 'NA BOMBA DE LAVA', halfLength: 1.4, halfWidth: 1.4, damage: 0.28, hp: 130, debris: [0x3a2a24, 0xff7a28, 0xffc050] },
  dinoEggs: { id: 'dinoEggs', keep: 0.75, spin: 0.4, hitText: 'NOS OVOS', halfLength: 1.1, halfWidth: 1.4, damage: 0.1, hp: 35, debris: [0xf0e4c0, 0xf8c830, 0x8aa870] },
  ghost: { id: 'ghost', keep: 0.75, spin: 1.4, hitText: 'NO FANTASMA', halfLength: 1.0, halfWidth: 1.0, damage: 0.12, hp: 40, debris: [0xd8fff0, 0x70f090] },
  pumpkin: { id: 'pumpkin', keep: 0.6, spin: 0.8, hitText: 'NA ABOBORA', halfLength: 1.4, halfWidth: 1.4, damage: 0.16, hp: 55, radius: 1.4, debris: [0xe8701c, 0xffb040, 0x4a6a2a] },
  tombstones: { id: 'tombstones', keep: 0.4, spin: 1.0, hitText: 'NA LAPIDE', halfLength: 0.8, halfWidth: 1.7, damage: 0.2, hp: 90, debris: [0x8a849a, 0x5a5468] },
  deadTree: { id: 'deadTree', keep: 0.25, spin: 1.4, hitText: 'NA ARVORE SECA', halfLength: 1.0, length: 9, damage: 0.28, hp: 120, debris: [0x4a3c54, 0x2e2436] },
  donut: { id: 'donut', keep: 0.65, spin: 0.8, hitText: 'NA ROSQUINHA', halfLength: 0.8, halfWidth: 1.6, damage: 0.15, hp: 60, radius: 1.6, debris: [0xd89850, 0xf0508c, 0xffffff] },
  gingerbread: { id: 'gingerbread', keep: 0.7, spin: 0.6, hitText: 'NO BISCOITO', halfLength: 0.9, halfWidth: 0.8, damage: 0.12, hp: 45, debris: [0xb87440, 0xffffff, 0xe83048] },
  candyCane: { id: 'candyCane', keep: 0.3, spin: 1.3, hitText: 'NA BENGALA DOCE', halfLength: 1.0, length: 9, damage: 0.26, hp: 120, debris: [0xe83048, 0xfff4e4] },
  gumdrops: { id: 'gumdrops', keep: 0.75, spin: 0.5, hitText: 'NAS BALAS', halfLength: 1.1, halfWidth: 1.5, damage: 0.1, hp: 45, debris: [0xf0508c, 0x40b8f0, 0xf8c830] },
  // Mina de Carvão: vagonetas nos trilhos, montes de carvão na pista e pedras que se soltam do teto da caverna.
  minecart: { id: 'minecart', solid: true, keep: 0.3, spin: 1.3, hitText: 'NA VAGONETA', halfLength: 2.6, halfWidth: 1.0, damage: 0.22, hp: 140, debris: [0x3c3c44, 0x6a3a22, 0x121214] },
  coalPile: { id: 'coalPile', keep: 0.55, spin: 0.6, hitText: 'NO CARVAO', halfLength: 1.4, halfWidth: 1.6, damage: 0.12, hp: 70, debris: [0x121214, 0x24242a, 0x4a4a58] },
  caveRock: { id: 'caveRock', keep: 0.15, spin: 2.0, hitText: 'NA PEDRA DO TETO', halfLength: 1.5, halfWidth: 1.5, damage: 0.3, hp: 150, debris: [0x4a4238, 0x2e2822, 0x5a5044] },
  // Parque de Diversões
  bumperCar: { id: 'bumperCar', keep: 0.55, spin: 1.2, hitText: 'NO CARRINHO DE BATE-BATE', halfLength: 1.4, halfWidth: 1.0, damage: 0.15, hp: 80, debris: [0xd8343a, 0x2a2a2e, 0xf0d030] },
  teacup: { id: 'teacup', keep: 0.6, spin: 1.6, hitText: 'NA XICARA', halfLength: 1.7, halfWidth: 1.7, damage: 0.14, hp: 70, debris: [0xe84a90, 0xf4ecd8, 0x70c8e8] },
  clownHead: { id: 'clownHead', keep: 0.45, spin: 1.0, hitText: 'NA CABECA DO PALHACO', halfLength: 1.5, halfWidth: 1.6, damage: 0.2, hp: 90, debris: [0xf4ecd8, 0xe02020, 0xf07a20] },
  clown: { id: 'clown', keep: 0.65, spin: 0.9, hitText: 'NO PALHACO', halfLength: 0.9, halfWidth: 0.9, damage: 0.12, hp: 50, debris: [0xf4ecd8, 0xe02020, 0x2a60c0, 0xf0c030] },
  clownJuggler: { id: 'clownJuggler', keep: 0.6, spin: 1.0, hitText: 'NO PALHACO MALABARISTA', halfLength: 1.0, halfWidth: 1.0, damage: 0.14, hp: 60, debris: [0xf4ecd8, 0xe84a90, 0x38b060, 0xf0c030] },
  coasterCart: { id: 'coasterCart', keep: 0.35, spin: 1.4, hitText: 'NO CARRINHO DA MONTANHA-RUSSA', halfLength: 3.4, halfWidth: 1.1, damage: 0.2, hp: 130, debris: [0xd8343a, 0xf0c030, 0x2a2a2e] },
  // Fim do Mundo
  slab: { id: 'slab', keep: 0.2, spin: 1.8, hitText: 'NO CONCRETO', halfLength: 1.4, halfWidth: 1.8, damage: 0.3, hp: 160, debris: [0x7a746e, 0x5a5450, 0x5a2a1a] },
  wreck: { id: 'wreck', keep: 0.35, spin: 1.4, hitText: 'NA CARCACA', halfLength: 2.0, halfWidth: 1.1, damage: 0.22, hp: 120, debris: [0x4a3a34, 0x2a2224, 0xff8a20] },
  // Inferno
  bonePillar: { id: 'bonePillar', keep: 0.2, spin: 1.6, hitText: 'NA COLUNA DE OSSOS', halfLength: 1.2, length: 9, damage: 0.3, hp: 140, debris: [0xe8dcc0, 0xc8b898, 0x5a1010] },
  cage: { id: 'cage', keep: 0.25, spin: 1.8, hitText: 'NA JAULA', halfLength: 1.4, halfWidth: 1.4, damage: 0.28, hp: 170, debris: [0x3a3436, 0x6a6062, 0xe8dcc0] },
  stakes: { id: 'stakes', keep: 0.5, spin: 0.9, hitText: 'NAS ESTACAS EM BRASA', halfLength: 1.1, halfWidth: 1.5, damage: 0.18, hp: 80, debris: [0x1a1014, 0xff5a10, 0xffb040] },
  // Segunda Guerra
  landMines: { id: 'landMines', keep: 0.5, spin: 1.2, hitText: 'NO CAMPO MINADO', halfLength: 1.3, halfWidth: 1.6, damage: 0.24, hp: 45, debris: [0x4a4a3a, 0xff8a20, 0xffd070] },
  tank: { id: 'tank', keep: 0.2, spin: 1.8, hitText: 'NO TANQUE', halfLength: 1.6, halfWidth: 2.8, damage: 0.32, hp: 260, debris: [0x8a7a4a, 0x5a5030, 0x2a2a2a] },
  tankWreck: { id: 'tankWreck', solid: true, keep: 0.3, spin: 1.4, hitText: 'NO TANQUE DESTRUIDO', halfLength: 2.8, halfWidth: 1.6, damage: 0.25, hp: 260, debris: [0x3a342c, 0x5a4a3a, 0xff8a20] },
  hayBale: { id: 'hayBale', keep: 0.65, spin: 0.7, hitText: 'NO FENO', halfLength: 1.1, halfWidth: 1.2, damage: 0.12, hp: 50, radius: 1.2, debris: [0xd8b858, 0xb08c38] },
  sandbags: { id: 'sandbags', keep: 0.4, spin: 0.9, hitText: 'NOS SACOS DE AREIA', halfLength: 0.9, halfWidth: 1.8, damage: 0.18, hp: 110, debris: [0x9a8660, 0xc8b080] },
  hedgehog: { id: 'hedgehog', keep: 0.35, spin: 1.3, hitText: 'NO OURICO DE ACO', halfLength: 1.1, halfWidth: 1.3, damage: 0.22, hp: 130, debris: [0x5a4a40, 0x7a4a30, 0x3a3634] },
  facade: { id: 'facade', keep: 0.2, spin: 1.5, hitText: 'NA FACHADA', halfLength: 1.2, length: 9, damage: 0.3, hp: 150, debris: [0x8a7a70, 0x9a5a44, 0xe6eef6] },
  palm: { id: 'palm', keep: 0.25, spin: 1.3, hitText: 'NO COQUEIRO', halfLength: 1.0, length: 9, damage: 0.26, hp: 110, debris: [0x7a5a38, 0x2f8a3a, 0x3aa048] },
  // Barreira inflável (item do bagageiro, game/traps.js): não vem de ponto de perigo. Fecha metade da pista; só bloqueia depois de cheia. `life` são
  // os segundos até murchar sozinha e `inflate` o tempo que leva para encher depois de cair.
  barrier: { id: 'barrier', keep: 0.3, spin: 0.6, hitText: 'NA BARREIRA', halfLength: 1.2, halfWidth: 4.4, damage: 0.04, hp: 90, life: 25, inflate: 1, debris: [0xd02820, 0xf0ece4, 0x7a1810] },
  crates: { id: 'crates', keep: 0.55, spin: 0.7, hitText: 'NAS CAIXAS', halfLength: 1.3, halfWidth: 1.6, damage: 0.18, hp: 60, debris: [0x8a6030, 0x9a7038] },
};

