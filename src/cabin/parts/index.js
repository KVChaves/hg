import { HEALTH_METERS } from './healthMeters.js';
import { CABIN_COLORS } from './cabinColors.js';
import { CABIN_SIDE_OPTIONS } from './cabinSides.js';
import { CABIN_STYLE_OPTIONS } from './cabinStyles.js';
import { DEFAULT_CABIN_STYLE } from '../styles.js';
import { CHARMS } from './charms.js';
import { EXTINGUISHERS } from './extinguishers.js';
import { HANDS } from './hands.js';
import { NITROS } from './nitros.js';
import { SHIFTERS } from './shifters.js';
import { WHEELS } from './wheels.js';

// Catálogo de peças trocáveis. Para adicionar uma opção, basta uma entrada no arquivo da peça.
// `style` (tipo de cabine) e `sides` (lado da vida e da tabela) não são sprites: trocá-los remonta a cabine (cabin.js).
export const PARTS = {
  style: { label: 'Tipo de cabine', options: CABIN_STYLE_OPTIONS, default: DEFAULT_CABIN_STYLE },
  sides: { label: 'Lado da vida e da tabela', options: CABIN_SIDE_OPTIONS, default: 'lr' },
  wheel: { label: 'Volante', options: WHEELS, default: 'bullSkull' },
  health: { label: 'Indicador de vida', options: HEALTH_METERS, default: 'bar' },
  shifter: { label: 'Câmbio', options: SHIFTERS, default: 'classic' },
  nitro: { label: 'Cilindro de nitro', options: NITROS, default: 'standard' },
  extinguisher: { label: 'Tanque do extintor', options: EXTINGUISHERS, default: 'standard' },
  charm: { label: 'Enfeite do retrovisor', options: CHARMS, default: 'cross' },
  cabinColor: { label: 'Cor da cabine', options: CABIN_COLORS, default: 'standard' },
  hands: { label: 'Maos', options: HANDS, default: 'glove' },
};
