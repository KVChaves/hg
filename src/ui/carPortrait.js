import * as THREE from 'three';
import { createCarModel } from '../world/car/carModel.js';

// Retrato de um carro para as telas 2D: desenha o modelo 3D uma vez, fora da tela e com fundo transparente.

export function createCarPortraits(renderer, width, height) {
  const cache = new Map();
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 100);
  camera.position.set(0, 2.5, 9);
  camera.lookAt(0, 0.6, 0);

  function paint(spec) {
    const scene = new THREE.Scene(), model = createCarModel(spec, 11);
    model.setNitro(false);
    model.group.rotation.y = 2.5;
    scene.add(model.group);

    const target = new THREE.WebGLRenderTarget(width, height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const clearColor = renderer.getClearColor(new THREE.Color()), clearAlpha = renderer.getClearAlpha();
    const pixels = new Uint8Array(width * height * 4);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearColor, clearAlpha);
    target.dispose();

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(width, height), row = width * 4;
    for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);   // o WebGL lê de baixo para cima
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  // Devolve o canvas do retrato, ou null se a aparência guardada não puder ser montada.
  return spec => {
    const key = JSON.stringify(spec);
    if (!cache.has(key)) {
      try { cache.set(key, paint(spec)); } catch (error) { console.warn('retrato do carro', error); renderer.setRenderTarget(null); cache.set(key, null); }
    }
    return cache.get(key);
  };
}
