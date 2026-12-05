import { CLASSIC_LAYOUT, MODERN_LAYOUT } from './layout.js';
import { paintFront, paintFrontSkirt } from './shell/front.js';
import { graphite, graphiteCanvas } from './shell/graphite.js';
import { paintModernFront, paintModernFrontSkirt } from './shell/modernFront.js';

// Estilos de cabine, escolhidos na garagem (peça `style`, parts/cabinStyles.js). Cada um traz o layout (onde fica cada mostrador), a pintura da
// frente e o jeito do painel. As peças da garagem (volante, câmbio, vida, nitro, extintor, enfeite, cor) valem nos dois.
// `walls` repinta as paredes laterais e o teto, que os estilos compartilham; `baseColor` é o tom médio da pintura,
// usado para a cor de cabine escolhida na garagem dar o mesmo resultado nos dois.
// `roofLine` e `dashLine`: pixels da tela acima e abaixo dos quais a cabine cobre a vista.
export const CABIN_STYLES = {
  modern: {
    label: 'MODERNA', layout: MODERN_LAYOUT, dashboard: 'modern',
    paintFront: paintModernFront, paintFrontSkirt: paintModernFrontSkirt, walls: graphiteCanvas, symmetric: true,
    roofLine: 94, dashLine: 240, baseColor: graphite(0x4b2825),
  },
  classic: {
    label: 'CLASSICA', layout: CLASSIC_LAYOUT, dashboard: 'classic',
    paintFront, paintFrontSkirt, walls: null,
    roofLine: 62, dashLine: 232, baseColor: 0x4b2825,
  },
};

export const CABIN_STYLE_IDS = Object.keys(CABIN_STYLES);
export const DEFAULT_CABIN_STYLE = 'modern';
