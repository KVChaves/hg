import * as THREE from 'three';

// Materiais dos efeitos desenhados (assets/fx).
export function effectTexture(name) {
  const map = new THREE.TextureLoader().load(`assets/fx/${name}.png`);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  return map;
}
