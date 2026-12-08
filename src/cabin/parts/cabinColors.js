// Acabamento do interior. `shell` é a pasta das pinturas em assets/cabin (geradas por tools/cabin3d/bake.py).
// A cor escolhida na garagem vira um fator que multiplica a pintura; `base` é o tom médio dela (fator 1) e
// `swatch`, a amostra mostrada na cor original.
export const CABIN_COLORS = {
  standard: { name: 'Corrida', shell: 'shell', base: [75, 40, 37], swatch: 0x4b2825 },
  luxury: { name: 'Luxo', shell: 'shell-luxo', base: [42, 42, 45], swatch: 0x2a2a2d },
  neon: { name: 'Neon', shell: 'shell-neon', base: [29, 34, 55], swatch: 0x1d2237 },
  sixties: { name: 'Anos 60', shell: 'shell-anos60', base: [61, 46, 36], swatch: 0x3d2e24 },
  trucker: { name: 'Caminhoneiro', shell: 'shell-caminhoneiro', base: [50, 39, 44], swatch: 0x2c4e84 },
  inferno: { name: 'Inferno', shell: 'shell-inferno', base: [50, 35, 33], swatch: 0x6a1c1c },
};
