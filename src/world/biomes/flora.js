import { pngNow } from '../../cabin/pngPixels.js';
import { useImage } from '../textures.js';
import { billboard, nearRoad, scatter } from './propKit.js';

// Vegetação desenhada (imagens em assets/flora): placas cruzadas espalhadas pelo mapa. As imagens começam a carregar
// quando o jogo abre; a que ainda não chegou na montagem do mapa fica de fora.

const numbered = (name, count) => Array.from({ length: count }, (_, i) => `${name}${i + 1}`);
const KINDS = {
  pine: numbered('pine', 4), snowPine: numbered('snow-pine', 4), autumn: numbered('autumn', 4), sakura: numbered('sakura', 4),
  vine: numbered('vine', 3), wheat: ['wheat'], grass: ['grass'], snowGrass: ['grass-snow'], bush: ['bush'], snowBush: ['snow-bush'],
};
const pathOf = name => `assets/flora/${name}.png`;
Object.values(KINDS).flat().forEach(name => useImage(pathOf(name)));

// `count` plantas ao todo, divididas entre as variações do tipo, com `height` metros. Com `from` e `to` ficam na faixa
// colada à estrada; com `clearance`, espalhadas pelo mapa. `stretch` alarga a placa e `tint` multiplica a cor.
export function addFlora(ctx, { kind, count, height, from, to, clearance, stretch = 1, tint = 0xffffff }) {
  const names = KINDS[kind];
  for (const name of names) {
    const image = pngNow(pathOf(name));
    if (!image) continue;
    const part = billboard(image, height * image.width / image.height * stretch, height, -height * 0.03);
    part.material.color.setHex(tint);
    const options = { count: Math.ceil(count / names.length), parts: [part], sizeOf: random => 0.75 + random() * 0.5 };
    if (clearance === undefined) nearRoad(ctx, { ...options, from, to });
    else scatter(ctx, { ...options, clearance });
  }
}
