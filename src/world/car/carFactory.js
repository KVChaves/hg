// Visual de fábrica dos carros de assinatura, com as mesmas chaves de CAR_SLOTS (carOptions.js). A garagem aplica ao
// escolher a carroceria e os bots usam como pintura. Sem dependências, para a pintura e as opções importarem.

const BASE_OPTIONS = { pattern: 'plain', finish: 'gloss', decal: 'none', decalSpot: 'auto', decalSize: 'normal', decalNumber: '27', trim: 'none', spoiler: 'none', hood: 'none', roof: 'none', front: 'none', side: 'none', louver: 'none', headlight: 'rect', rim: 'spokes' };
const BASE_COLORS = { body: 0xc8c4bc, pattern: 0x98161e, decal: 0xe8e4dc, trim: 0xe8e4dc, spoiler: 0x7a1218, hood: 0xd8d4cc, roof: 0x26282e, front: 0x5a5e68, side: 0x8a909c, louver: 0x1c1c22, headlight: 0xf8f4d8, rim: 0xb01820 };

const factory = (options, colors) => ({ options: { ...BASE_OPTIONS, ...options }, colors: { ...BASE_COLORS, ...colors } });

export const FACTORY_LOOKS = {
  mach5: factory(
    { decal: 'mach', decalNumber: '5', spoiler: 'finMach', rim: 'hubcap' },
    { body: 0xeeeae2, pattern: 0xd81c1c, decal: 0xd81c1c, spoiler: 0xeeeae2, rim: 0xd8dce4 }),
  bat89: factory(
    { finish: 'matte', spoiler: 'finBat', front: 'turbine', side: 'chrome', rim: 'deep' },
    { body: 0x262a34, pattern: 0x0c0c10, spoiler: 0x262a34, front: 0x464a54, rim: 0x4a505c }),
  bat66: factory(
    { finish: 'matte', decal: 'bat', trim: 'arches', spoiler: 'finRockets', roof: 'arch', rim: 'star' },
    { body: 0x101014, pattern: 0xf0601c, decal: 0xd81c1c, trim: 0xf0601c, spoiler: 0x101014, roof: 0xff3020, rim: 0xd8dce4 }),
  interceptor: factory(
    { finish: 'dusty', spoiler: 'duck', hood: 'blower', roof: 'wing', side: 'stacked', louver: 'slats', rim: 'deep' },
    { body: 0x1e1c1c, pattern: 0x3a342e, spoiler: 0x141414, hood: 0xd8dce6, roof: 0x0c0c0e, side: 0x9a8878, rim: 0x2c2c30 }),
  herbie: factory(
    { pattern: 'tricolor', decal: 'twin', decalNumber: '53', rim: 'hubcap' },
    { body: 0xe0dccb, pattern: 0xc42820, decal: 0x14141a, rim: 0xbcb8a4 }),
  delorean: factory(
    { finish: 'metallic', trim: 'thick', louver: 'slats', rim: 'turbine' },
    { body: 0xa4aab2, trim: 0x22242a, rim: 0xd0d4dc }),
  db5: factory(
    { finish: 'metallic', hood: 'scoop', spoiler: 'shield', rim: 'spokes' },
    { body: 0xaeb2b6, hood: 0xaeb2b6, spoiler: 0x8a9098, rim: 0xd8dce4 }),
  f308: factory(
    { trim: 'line', rim: 'star' },
    { body: 0xd01814, trim: 0x14141a, rim: 0xd8dce4 }),
  deuce: factory(
    { hood: 'engine', side: 'lake', rim: 'deep' },
    { body: 0xf0bc38, hood: 0xd8dce6, side: 0xd8dce6, rim: 0xd8dce4 }),
  testarossa: factory(
    { trim: 'strakes', rim: 'star' },
    { body: 0xf0ede6, trim: 0xf0ede6, rim: 0xf0ede6 }),
  supra: factory(
    { pattern: 'vinyl', spoiler: 'bigwing', rim: 'star' },
    { body: 0xf06410, pattern: 0x7a9a58, spoiler: 0xc8ccd4, rim: 0xd8dce4 }),
  mcqueen: factory(
    { decal: 'lightning', decalNumber: '95', spoiler: 'stockwing', front: 'face', side: 'stacked', rim: 'disc' },
    { body: 0xd41414, decal: 0xf8c420, spoiler: 0xd41414, side: 0xd8dce6, rim: 0xd41414 }),
};

// Descrição pronta para o modelo 3D (as chaves de `resolveCarSpec`).
export function factorySpec(model) {
  const { options, colors } = FACTORY_LOOKS[model];
  return {
    model, pattern: options.pattern, finish: options.finish, decal: options.decal, decalNumber: options.decalNumber,
    trim: options.trim, spoiler: options.spoiler, hood: options.hood, roof: options.roof, front: options.front, side: options.side,
    louver: options.louver, rim: options.rim, headlightShape: options.headlight,
    primary: colors.body, secondary: colors.pattern, glyph: colors.decal, trimColor: colors.trim, spoilerColor: colors.spoiler,
    hoodColor: colors.hood, roofColor: colors.roof, frontColor: colors.front, sideColor: colors.side, louverColor: colors.louver,
    headlight: colors.headlight, rimColor: colors.rim,
  };
}
