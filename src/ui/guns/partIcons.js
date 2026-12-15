import { CLEAR, Raster } from '../../art/raster.js';

// Miniaturas das peças de combate (game/weaponParts.js) para a oficina. O desenho é o da peça solta, igual para todas
// as armas; as cores seguem as de gunParts.js (borracha, fita laranja, etiqueta e ponta de cada munição).
// compensator, heavy, short, wide, choke, firm, steady, light, extended, quick, belt, pierce, hollow, tar, impact, brawl, bipod, armoredBipod e marker são de
// peças que saíram do jogo: ficam guardadas para reaproveitar.

const W = 36, H = 26, OUTLINE = 0x0c0806;
const STEEL = [0x2a2a30, 0x4a4c54, 0x70737c, 0x9ca0a8, 0xd0d4da];
const WOOD = [0x2c1a12, 0x4a2e1c, 0x6e4628, 0x946238];
const BRASS = [0x6a4a18, 0xb08030, 0xe0b850, 0xfff0a8];
const RUBBER = [0x121214, 0x26262a, 0x46464e];
const LEATHER = [0x2a1a10, 0x5a3820];
const PULL_TAB = [0x8a2a08, 0xe0601c, 0xffa050];
const RED = [0x5a0a0e, 0xa01818, 0xe04040], GREEN = [0x205a10, 0x58c030, 0xa8f080], GOLD = [0x8a6a18, 0xd8b040, 0xfff0a0];
const BLUE = [0x14304a, 0x2a6ad8, 0x8ac0ff], ORANGE = [0x8a2008, 0xff6a18, 0xffd060], SMOKE = [0x5a5a56, 0x9a9a94, 0xd8d8d0];

// Tubo de aço deitado, com luz em cima e sombra embaixo.
function tube(r, x, y, w, h, tones = STEEL) {
  r.rect(x, y, w, h, tones[2]);
  r.rect(x, y, w, 1, tones[4]);
  r.rect(x, y + 1, w, 1, tones[3]);
  r.rect(x, y + h - 2, w, 2, tones[1]);
}

// --- cano (a boca fica à esquerda) ------------------------------------------------------------------------------

const barrelBase = (r, x, w) => {                     // a base, igual em todos: onde o cano entra na arma
  tube(r, x + w, 8, 5, 11, [STEEL[0], STEEL[0], STEEL[1], STEEL[2], STEEL[3]]);
};

const BARREL = {
  stock(r) {
    tube(r, 3, 10, 25, 7);
    r.rect(2, 9, 2, 9, STEEL[1]);
    barrelBase(r, 3, 25);
  },
  compensator(r) {
    tube(r, 14, 10, 14, 7);
    tube(r, 2, 7, 13, 13, [STEEL[0], STEEL[0], STEEL[1], STEEL[2], STEEL[4]]);
    for (const x of [5, 8, 11]) r.rect(x, 8, 2, 6, 0x000000);
    barrelBase(r, 3, 25);
  },
  heavy(r) {
    tube(r, 3, 10, 25, 7);
    tube(r, 5, 6, 23, 15);
    for (let x = 8; x < 26; x += 4) r.rect(x, 9, 2, 9, STEEL[0]);
    r.rect(2, 9, 3, 9, STEEL[1]);
    barrelBase(r, 3, 25);
  },
  short(r) {
    tube(r, 18, 10, 10, 7);
    r.rect(17, 9, 2, 9, STEEL[4]);
    barrelBase(r, 3, 25);
    for (let x = 3; x < 15; x += 4) r.rect(x, 13, 2, 1, 0xe0601c);        // o pedaço que saiu
  },
  wide(r) {                                          // calibre maior: um sino bem aberto
    tube(r, 16, 10, 12, 7);
    r.poly([[2, 3], [17, 9], [17, 18], [2, 24]], STEEL[2]);
    r.line(2, 3, 16, 9, STEEL[4]);
    r.line(2, 24, 16, 18, STEEL[0]);
    r.rect(2, 4, 2, 20, STEEL[1]);
    barrelBase(r, 3, 25);
  },
  choke(r) {
    tube(r, 14, 10, 14, 7);
    r.poly([[3, 6], [15, 9], [15, 18], [3, 21]], STEEL[2]);
    r.line(3, 6, 14, 9, STEEL[4]);
    for (const x of [3, 7, 11]) r.rect(x, 8, 2, 11, STEEL[4]);
    barrelBase(r, 3, 25);
  },
};


// Peças atuais.
Object.assign(BARREL, {
  sawed(r) {                                         // cano cortado com a ponta em dente
    tube(r, 14, 10, 14, 7);
    for (let y = 10; y < 17; y++) r.put(13 + (y % 2), y, STEEL[4]);
    barrelBase(r, 3, 25);
    for (const [x, y] of [[4, 6], [7, 21], [9, 4]]) r.rect(x, y, 2, 2, STEEL[3]);   // lascas
  },
  reduced(r) {
    tube(r, 12, 10, 16, 7);
    r.rect(14, 9, 2, 9, PULL_TAB[1]);
    barrelBase(r, 3, 25);
  },
  conic(r) {                                         // boca em cone, abrindo
    tube(r, 16, 10, 12, 7);
    r.poly([[3, 5], [16, 9], [16, 18], [3, 22]], STEEL[2]);
    r.line(3, 5, 15, 9, STEEL[4]);
    r.line(3, 22, 15, 18, STEEL[0]);
    barrelBase(r, 3, 25);
  },
  assault(r) {                                       // compensador com dentes
    tube(r, 14, 10, 14, 7);
    tube(r, 3, 8, 12, 11);
    for (const x of [4, 8, 12]) { r.rect(x, 5, 2, 3, STEEL[4]); r.rect(x, 19, 2, 3, STEEL[4]); }
    barrelBase(r, 3, 25);
  },
  stabilized(r) {
    tube(r, 3, 7, 25, 13);
    for (let x = 6; x < 26; x += 5) r.disc(x, 13, 1, 0x000000);
    barrelBase(r, 3, 25);
  },
  suppressor(r) {                                    // lata grossa escura
    tube(r, 18, 10, 10, 7);
    tube(r, 2, 6, 17, 15, [0x0c0c0e, 0x1a1a1e, 0x26262c, 0x3a3a40, 0x5a5a60]);
    for (const x of [6, 10, 14]) r.rect(x, 7, 1, 13, 0x101012);
    barrelBase(r, 3, 25);
  },
  handSawed(r) {
    tube(r, 16, 10, 12, 7);
    for (let y = 10; y < 17; y++) r.put(15 + (y % 2), y, STEEL[4]);
    barrelBase(r, 3, 25);
    r.rect(5, 12, 6, 2, RED[1]);
  },
  duel(r) {                                          // cano polido com anel dourado
    tube(r, 3, 10, 25, 7, [STEEL[1], STEEL[2], STEEL[3], STEEL[4], 0xffffff]);
    r.rect(10, 9, 3, 9, GOLD[1]);
    r.rect(10, 9, 1, 9, GOLD[2]);
    barrelBase(r, 3, 25);
  },
  hunt(r) {                                          // fita de ventilação em cima do cano
    tube(r, 3, 11, 25, 6);
    r.rect(3, 6, 24, 2, STEEL[3]);
    for (let x = 4; x < 27; x += 4) r.rect(x, 8, 1, 3, STEEL[1]);
    barrelBase(r, 3, 25);
  },
  longRifle(r) {
    tube(r, 1, 10, 27, 7);
    tube(r, 8, 7, 20, 13);
    for (let x = 10; x < 26; x += 3) r.rect(x, 10, 1, 7, STEEL[0]);
    barrelBase(r, 3, 25);
  },
  patrol(r) {                                        // trilho dentado no guarda-mão
    tube(r, 3, 11, 25, 7);
    for (let x = 6; x < 27; x += 2) r.rect(x, 8, 1, 3, x % 4 ? STEEL[0] : STEEL[3]);
    barrelBase(r, 3, 25);
  },
  lightBarrel(r) {
    tube(r, 3, 9, 25, 9);
    for (let x = 6; x < 26; x += 4) r.rect(x, 12, 2, 3, CLEAR);
    barrelBase(r, 3, 25);
  },
  long(r) {
    tube(r, 1, 11, 27, 6);
    r.rect(2, 7, 25, 2, STEEL[3]);
    for (let x = 3; x < 27; x += 4) r.rect(x, 9, 1, 2, STEEL[1]);
    barrelBase(r, 3, 25);
  },
  muzzleBrake(r) {
    tube(r, 14, 10, 14, 7);
    tube(r, 2, 6, 13, 15, [STEEL[0], STEEL[0], STEEL[1], STEEL[2], STEEL[4]]);
    for (const x of [4, 8, 12]) r.rect(x, 7, 2, 13, 0x000000);
    barrelBase(r, 3, 25);
  },
  compact(r) {
    tube(r, 17, 10, 11, 7);
    r.rect(16, 9, 2, 9, STEEL[4]);
    barrelBase(r, 3, 25);
  },
});

// --- empunhadura ------------------------------------------------------------------------------------------------

const GRIP_SHAPE = [[10, 2], [24, 2], [29, 23], [17, 24], [13, 10]];

function gripBody(r, color) {
  r.rect(8, 2, 18, 4, STEEL[2]);
  r.rect(8, 2, 18, 1, STEEL[4]);
  r.poly(GRIP_SHAPE.map(([x, y]) => [x, y + 3 > 24 ? 24 : y + 3]), color);
}

const GRIP = {
  stock(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 7 === 0 ? WOOD[1] : WOOD[2]));
    r.disc(20, 14, 2, STEEL[3]);
  },
  firm(r) {
    gripBody(r, (x, y) => ((x + y) % 3 === 0 ? RUBBER[2] : RUBBER[1]));
    for (const y of [10, 15, 20]) r.line(13 + (y - 10) / 4, y, 26 + (y - 10) / 4, y - 1, RUBBER[0], 2);   // ressaltos dos dedos
  },
  steady(r) {                                        // apoio: base larga de borracha embaixo do cabo
    gripBody(r, (x, y) => (y > 15 ? ((x + y) % 3 === 0 ? RUBBER[2] : RUBBER[1]) : (x * 2 - y) % 7 === 0 ? WOOD[1] : WOOD[2]));
    r.rect(14, 22, 18, 3, RUBBER[1]);
    r.rect(14, 22, 18, 1, RUBBER[2]);
  },
  light(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 7 === 0 ? WOOD[2] : WOOD[3]));
    for (const [x, y] of [[17, 8], [19, 13], [21, 18]]) {
      r.rect(x - 1, y, 6, 3, CLEAR);
      r.rect(x, y - 1, 4, 5, CLEAR);
    }
  },
};


// Peças atuais.
const tint = colors => (x, y) => colors[(x + y) % colors.length];
Object.assign(GRIP, {
  shoulder(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 7 === 0 ? WOOD[1] : WOOD[2]));
    r.rect(14, 21, 18, 4, RUBBER[1]);
    for (let x = 15; x < 31; x += 3) r.rect(x, 22, 1, 2, RUBBER[2]);
  },
  pump(r) {
    gripBody(r, tint([RED[0], RED[1], RED[0]]));
    r.rect(5, 9, 6, 3, RED[2]);                      // gatilho vermelho
  },
  brawl(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 7 === 0 ? WOOD[1] : WOOD[2]));
    for (let a = 0; a <= 10; a++) { const angle = Math.PI * (0.2 + a / 10 * 0.9); r.rect(Math.round(20 + Math.cos(angle) * 12), Math.round(12 + Math.sin(angle) * 11), 2, 2, STEEL[3]); }
  },
  heatGlove(r) {                                      // luva prateada com uma chama barrada
    gripBody(r, (x, y) => ((x + y) % 5 === 0 ? STEEL[4] : STEEL[3]));
    r.poly([[2, 13], [3, 7], [6, 3], [9, 8], [10, 13]], ORANGE[1]);
    r.rect(5, 9, 3, 4, ORANGE[2]);
    r.line(1, 15, 11, 3, RED[1]);
  },
  heated(r) {
    gripBody(r, (x, y) => (y % 3 === 0 ? ORANGE[1] : RUBBER[1]));
    for (const [x, y] of [[4, 4], [6, 1], [30, 3]]) r.rect(x, y, 1, 3, ORANGE[2]);   // calor
  },
  cushioned(r) {
    gripBody(r, (x, y) => ((x + y) % 3 === 0 ? RUBBER[2] : RUBBER[1]));
    for (const y of [9, 14, 19]) r.rect(14 + (y - 9) / 3, y, 13, 2, RUBBER[0]);
  },
  bloodTrigger(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 5 === 0 ? RED[0] : RED[1]));
    r.disc(20, 14, 2, RED[2]);
  },
  quickDraw(r) {
    gripBody(r, (x, y) => ((x + y) % 4 === 0 ? LEATHER[1] : LEATHER[0]));
    for (const [x, y] of [[3, 7], [1, 11], [4, 15]]) r.rect(x, y, 7, 1, GOLD[2]);
  },
  defensive(r) {
    gripBody(r, tint([BLUE[0], BLUE[1], BLUE[0]]));
    r.poly([[3, 4], [9, 4], [9, 10], [6, 13], [3, 10]], BLUE[2]);   // escudo
  },
  focus(r) {
    gripBody(r, (x, y) => ((x + y) % 2 ? STEEL[1] : STEEL[0]));
    r.disc(20, 14, 2, RED[2]);
    r.ring?.(5, 6, 4, 2, RED[2]);
  },
  telescopic(r) {
    r.rect(4, 8, 28, 4, STEEL[2]);
    r.rect(4, 8, 28, 1, STEEL[4]);
    for (const x of [10, 16, 22]) r.rect(x, 12, 2, 6, STEEL[1]);
    r.rect(26, 6, 6, 16, RUBBER[1]);
  },
  bipod(r) {
    tube(r, 4, 4, 28, 5);
    for (let k = 0; k < 15; k++) { r.rect(14 - k / 2, 9 + k, 2, 1, STEEL[2]); r.rect(20 + k / 2, 9 + k, 2, 1, STEEL[2]); }
  },
  armoredBipod(r) {
    tube(r, 4, 4, 28, 5);
    for (let k = 0; k < 15; k++) { r.rect(14 - k / 2, 9 + k, 2, 1, STEEL[2]); r.rect(20 + k / 2, 9 + k, 2, 1, STEEL[2]); }
    r.rect(9, 13, 18, 6, STEEL[1]);
    r.rect(9, 13, 18, 1, STEEL[4]);
  },
  calmShot(r) {                                       // relógio ao lado do cabo
    gripBody(r, (x, y) => (y % 4 === 0 ? GREEN[0] : 0x2c5a44));
    r.disc(7, 8, 6, STEEL[1]);
    r.disc(7, 8, 4, STEEL[4]);
    r.rect(7, 5, 1, 4, RED[1]);
    r.rect(7, 8, 3, 1, RED[1]);
  },
  reloadPlate(r) {                                    // placa rebitada na frente do cabo
    gripBody(r, (x, y) => ((x + y) % 3 === 0 ? RUBBER[2] : RUBBER[1]));
    r.poly([[2, 3], [14, 3], [14, 15], [8, 21], [2, 15]], STEEL[2]);
    r.rect(2, 3, 13, 2, STEEL[4]);
    for (const [x, y] of [[4, 7], [11, 7], [4, 13], [11, 13]]) r.rect(x, y, 2, 2, STEEL[0]);
  },
  lightTrigger(r) {
    gripBody(r, (x, y) => ((x * 2 - y) % 7 === 0 ? WOOD[2] : WOOD[3]));
    r.rect(5, 9, 5, 2, GOLD[1]);
    for (const [x, y] of [[17, 8], [20, 15]]) r.rect(x, y, 4, 3, CLEAR);
  },
});

// --- carregador -------------------------------------------------------------------------------------------------

// Pente curvo visto de lado, com a primeira bala aparecendo em cima.
function magazine(r, x, y, h) {
  r.poly([[x, y], [x + 11, y], [x + 8, y + h], [x - 3, y + h]], STEEL[2]);
  r.line(x, y, x - 3, y + h - 1, STEEL[4]);
  for (let k = y + 4; k < y + h - 3; k += 4) r.rect(x + 1, k, 7, 2, STEEL[0]);
  r.rect(x - 4, y + h - 1, 13, 2, STEEL[1]);
  r.rect(x + 1, y - 2, 9, 2, BRASS[2]);
  r.rect(x + 1, y - 2, 2, 2, BRASS[3]);
}

const MAGAZINE = {
  stock(r) { magazine(r, 15, 6, 15); },
  extended(r) {
    magazine(r, 17, 3, 21);
    r.rect(26, 13, 9, 3, 0x78d048);                  // sinal de "mais balas"
    r.rect(29, 10, 3, 9, 0x78d048);
  },
  quick(r) {
    magazine(r, 17, 4, 14);
    r.rect(12, 18, 6, 7, PULL_TAB[1]);
    r.rect(12, 18, 2, 7, PULL_TAB[2]);
    r.rect(14, 20, 2, 3, PULL_TAB[0]);
    for (const [x, y] of [[3, 7], [1, 11], [4, 15]]) r.rect(x, y, 7, 1, PULL_TAB[2]);   // riscos de velocidade
  },
  belt(r) {
    r.rect(2, 13, 32, 8, LEATHER[1]);
    r.rect(2, 13, 32, 1, 0x7a5030);
    r.rect(2, 20, 32, 1, LEATHER[0]);
    for (let x = 4; x < 31; x += 5) {
      r.rect(x, 7, 3, 15, BRASS[1]);
      r.rect(x, 7, 1, 15, BRASS[2]);
      r.rect(x, 5, 3, 3, BRASS[2]);
      r.put(x + 1, 4, BRASS[3]);
      r.rect(x - 1, 15, 5, 3, LEATHER[0]);
    }
  },
};


// Peças atuais.
function shellRow(r, y, colors, count = 5) {
  for (let i = 0; i < count; i++) {
    const x = 4 + i * 6;
    r.rect(x, y, 4, 10, colors[1]);
    r.rect(x, y, 1, 10, colors[2]);
    r.rect(x, y + 8, 4, 2, BRASS[1]);
  }
}
Object.assign(MAGAZINE, {
  tube(r) {                                          // tubo comprido com cartuchos aparecendo
    tube(r, 2, 9, 32, 8);
    for (const x of [6, 14, 22]) r.rect(x, 11, 5, 4, RED[1]);
    r.rect(30, 8, 4, 10, STEEL[1]);
  },
  single(r) {                                        // um cartucho só, grande
    r.rect(13, 3, 10, 17, RED[1]);
    r.rect(14, 3, 3, 17, RED[2]);
    r.rect(12, 19, 12, 5, BRASS[1]);
    r.rect(12, 19, 12, 1, BRASS[3]);
  },
  bandolier(r) {
    r.rect(1, 14, 34, 7, LEATHER[1]);
    shellRow(r, 5, RED);
  },
  double(r) {                                        // dois pentes presos lado a lado
    magazine(r, 11, 5, 15);
    magazine(r, 22, 5, 15);
    r.rect(8, 12, 22, 3, PULL_TAB[1]);
  },
  armoredBox(r) {                                    // caixa de munição de aço
    r.rect(6, 6, 24, 17, STEEL[1]);
    r.rect(6, 6, 24, 2, STEEL[3]);
    for (const x of [9, 27]) r.rect(x, 8, 1, 15, STEEL[0]);
    r.rect(15, 11, 6, 4, BRASS[2]);
  },
  finalDrum(r) {                                     // tambor com uma bala dourada destacada
    r.disc(18, 13, 10, STEEL[1]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; r.disc(Math.round(18 + Math.cos(a) * 6), Math.round(13 + Math.sin(a) * 6), 2, i === 0 ? GOLD[2] : STEEL[0]); }
    r.disc(18, 13, 2, STEEL[3]);
  },
  speedloader(r) {
    r.disc(18, 15, 8, STEEL[0]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; r.disc(Math.round(18 + Math.cos(a) * 5), Math.round(15 + Math.sin(a) * 5), 2, BRASS[2]); }
    r.rect(16, 2, 4, 7, STEEL[3]);
  },
  cartridge(r) {
    r.rect(1, 13, 34, 8, LEATHER[0]);
    for (let x = 3; x < 32; x += 5) { r.rect(x, 6, 3, 13, BRASS[1]); r.rect(x, 4, 3, 3, BRASS[3]); }
  },
  selector(r) {                                      // chave seletora: 1 e 3
    r.rect(6, 8, 24, 12, STEEL[1]);
    r.disc(18, 14, 4, STEEL[3]);
    r.line(18, 14, 24, 9, RED[2], 2);
    r.rect(8, 10, 2, 2, 0xffffff);
    r.rect(26, 16, 3, 2, 0xffffff);
  },
  tape(r) {
    magazine(r, 17, 4, 15);
    r.rect(10, 11, 20, 4, BLUE[1]);
    r.rect(10, 11, 20, 1, BLUE[2]);
  },
  mixed(r) {                                         // balas com pontas de cores diferentes
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 5;
      r.rect(x, 8, 3, 14, BRASS[1]);
      r.rect(x, 4, 3, 4, i === 4 ? GOLD[2] : 0x26262e);
    }
  },
  firstShot(r) {
    magazine(r, 15, 6, 15);
    r.rect(16, 1, 9, 4, GOLD[2]);
    r.rect(27, 3, 6, 2, GOLD[1]);
  },
  doubleBelt(r) {
    r.rect(1, 17, 34, 6, LEATHER[1]);
    r.rect(1, 9, 34, 4, LEATHER[0]);
    for (let x = 3; x < 32; x += 5) { r.rect(x, 3, 3, 8, BRASS[1]); r.rect(x, 13, 3, 8, BRASS[2]); }
  },
  quickRound(r) {
    r.rect(14, 4, 8, 17, BRASS[1]);
    r.rect(15, 4, 2, 17, BRASS[3]);
    r.rect(14, 1, 8, 4, STEEL[3]);
    for (const [x, y] of [[3, 8], [1, 12], [4, 16]]) r.rect(x, y, 8, 1, PULL_TAB[2]);
  },
});

// --- munição: um cartucho grande em pé, a ponta diz o tipo ------------------------------------------------------

function casing(r) {
  r.rect(13, 12, 10, 12, BRASS[1]);
  r.rect(14, 12, 3, 12, BRASS[2]);
  r.rect(15, 12, 1, 12, BRASS[3]);
  r.rect(21, 12, 2, 12, BRASS[0]);
  r.rect(12, 22, 12, 2, BRASS[2]);
  r.rect(13, 20, 10, 1, BRASS[0]);
}

const AMMO = {
  stock(r) {
    casing(r);
    r.poly([[13, 12], [14, 6], [18, 2], [22, 6], [23, 12]], BRASS[1]);
    r.line(15, 11, 17, 4, BRASS[3]);
  },
  pierce(r) {                                         // ponta preta, longa e afiada
    casing(r);
    r.poly([[13, 12], [18, 0], [23, 12]], 0x26262e);
    r.line(15, 11, 17, 3, 0xd8d8dc);
    r.rect(13, 10, 10, 2, 0x8a8a92);
  },
  hollow(r) {                                         // ponta de cobre, aberta no meio
    casing(r);
    r.poly([[13, 12], [14, 4], [22, 4], [23, 12]], 0xc0602a);
    r.rect(14, 5, 2, 7, 0xe08a4a);
    r.rect(14, 3, 8, 2, 0xe08a4a);
    r.rect(16, 3, 4, 4, 0x1c0a04);
  },
  tar(r) {                                           // flecha de piche: ponta preta pegando fogo
    r.rect(17, 9, 2, 16, 0x8a6a40);
    r.rect(17, 9, 1, 16, 0xb08a58);
    r.rect(15, 21, 6, 4, 0xc02818);
    r.ellipse(18, 7, 4, 4, 0x18120e);
    r.rect(14, 1, 3, 4, 0xff7a20);
    r.rect(19, 0, 3, 5, 0xffb040);
    r.rect(17, 2, 2, 3, 0xffe080);
  },
  impact(r) {                                         // ponta azul arredondada, com as ondas da pancada
    casing(r);
    r.ellipse(18, 9, 5.5, 5.5, 0x2a78d8);
    r.rect(13, 9, 10, 3, 0x2a78d8);
    r.rect(15, 5, 2, 4, 0x9ad0ff);
    for (const [x, dir] of [[8, -1], [28, 1]]) {
      for (const k of [0, 4]) r.line(x + dir * k, 3 + k / 2, x + dir * (k + 2), 8, 0x5aa8ff), r.line(x + dir * (k + 2), 8, x + dir * k, 13 - k / 2, 0x5aa8ff);
    }
  },
};


// Peças atuais.
function shell(r, colors) {                          // cartucho de escopeta em pé
  r.rect(13, 4, 10, 15, colors[1]);
  r.rect(14, 4, 3, 15, colors[2]);
  r.rect(12, 18, 12, 6, BRASS[1]);
  r.rect(12, 18, 12, 1, BRASS[3]);
}
Object.assign(AMMO, {
  buck(r) {
    shell(r, [0, 0x5a5e66, 0x9aa0aa]);
    for (const [x, y] of [[15, 1], [19, 0], [17, 3], [21, 2]]) r.disc(x, y + 1, 1, STEEL[3]);   // bolas de chumbo
  },
  ember(r) {
    shell(r, ORANGE);
    r.rect(14, 0, 3, 4, ORANGE[1]);
    r.rect(19, 0, 3, 3, ORANGE[2]);
  },
  leech(r) {
    casing(r);
    r.poly([[13, 12], [14, 6], [18, 2], [22, 6], [23, 12]], RED[1]);
    r.rect(17, 0, 2, 3, RED[2]);
    r.rect(24, 14, 3, 5, RED[1]);                    // gota
  },
  corrosive(r) {
    casing(r);
    r.poly([[13, 12], [14, 6], [18, 2], [22, 6], [23, 12]], GREEN[1]);
    for (const [x, y] of [[10, 5], [26, 7], [24, 2]]) r.disc(x, y, 1, GREEN[2]);
  },
  marker(r) {
    casing(r);
    r.poly([[13, 12], [14, 5], [22, 5], [23, 12]], GOLD[1]);
    r.disc(18, 6, 2, RED[2]);
  },
  incendiary(r) {
    casing(r);
    r.poly([[13, 12], [14, 6], [18, 2], [22, 6], [23, 12]], ORANGE[1]);
    r.rect(17, 0, 2, 4, ORANGE[2]);
    for (const [x, y] of [[9, 6], [26, 5]]) r.rect(x, y, 2, 5, ORANGE[1]);   // chamas dos lados
  },
  heavyLoad(r) {
    r.rect(12, 10, 12, 14, BRASS[1]);
    r.rect(13, 10, 3, 14, BRASS[3]);
    r.poly([[12, 10], [13, 3], [18, 0], [23, 3], [24, 10]], 0x2a2a30);
  },
  smoke(r) {
    casing(r);
    r.poly([[13, 12], [14, 6], [18, 3], [22, 6], [23, 12]], SMOKE[1]);
    for (const [x, y, size] of [[9, 4, 3], [26, 5, 3], [18, 0, 2]]) r.disc(x, y, size, SMOKE[2]);
  },
  through(r) {                                        // ponta longa prateada com setas
    casing(r);
    r.poly([[13, 12], [18, 0], [23, 12]], 0xd8dce4);
    r.line(3, 6, 9, 6, 0xd8dce4);
    r.line(27, 6, 33, 6, 0xd8dce4);
  },
  tungsten(r) {
    casing(r);
    r.poly([[13, 12], [18, 1], [23, 12]], BLUE[0]);
    r.line(16, 10, 18, 3, 0x7a9ab8);
  },
});

const ICONS = { barrel: BARREL, grip: GRIP, magazine: MAGAZINE, ammo: AMMO };

// Contorno escuro em volta do que foi pintado, para a miniatura se destacar do fundo do botão.
function outline(r) {
  const painted = r.snapshot();
  const filled = (x, y) => x >= 0 && y >= 0 && x < W && y < H && painted[y * W + x] !== 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) r.put(x, y, OUTLINE);
    }
  }
}

const cache = new Map();

// `key` é a peça (barrel, grip, magazine, ammo) e `id` a variante.
export function partIcon(key, id) {
  const name = `${key}.${id}`;
  if (!cache.has(name)) {
    const r = new Raster(W, H);
    ICONS[key][id](r);
    outline(r);
    cache.set(name, r.commit());
  }
  return cache.get(name);
}
