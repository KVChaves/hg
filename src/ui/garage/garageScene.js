import * as THREE from 'three';
import { createCarModel } from '../../world/car/carModel.js';
import { VIEW } from '../../config.js';

// Carro do jogador sobre uma plataforma giratória.

const AUTO_SPIN = 0.3;

// Fundo chapado (sem degradê, para casar com o pixel art): quase preto, com duas faixas inclinadas de luz atrás do carro.
function startBackdrop() {
  const width = 320, height = 180, canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c0c11';
  ctx.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y++) {
    const x = Math.floor(190 - y * 0.55);
    ctx.fillStyle = '#16161f';
    ctx.fillRect(x - 35, y, 85, 1);
    ctx.fillStyle = '#1c1c27';
    ctx.fillRect(x + 62, y, 24, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createGarageScene(spec) {
  const scene = new THREE.Scene();
  scene.background = startBackdrop();

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.1, 40), new THREE.MeshBasicMaterial({ color: 0x181821 }));
  floor.position.y = -0.05;
  scene.add(floor);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.04, 40), new THREE.MeshBasicMaterial({ color: 0x050508 }));
  rim.position.y = -0.09;
  scene.add(rim);
  // filete de luz na beira da plataforma
  const glow = new THREE.Mesh(new THREE.RingGeometry(4.32, 4.4, 64), new THREE.MeshBasicMaterial({ color: 0x5c661c }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.002;
  scene.add(glow);

  const model = createCarModel(spec, 11);
  model.group.rotation.y = 2.5;
  scene.add(model.group);

  const camera = new THREE.PerspectiveCamera(30, VIEW.width / VIEW.height, 0.1, 100);
  camera.position.set(0, 3.1, 11);
  camera.lookAt(0, 0.55, 0);

  let dragging = false;

  return {
    apply: nextSpec => model.apply(nextSpec),
    setDragging(active) { dragging = active; },
    rotateBy(angle) { model.group.rotation.y += angle; },
    update(dt) { if (!dragging) model.group.rotation.y += AUTO_SPIN * dt; },
    // `lift` sobe o carro na tela (em pixels de 360), para ele não ficar atrás das faixas de baixo da garagem.
    render(renderer, lift = 0) {
      if (lift) camera.setViewOffset(VIEW.width, VIEW.height, 0, lift, VIEW.width, VIEW.height);
      else camera.clearViewOffset();
      renderer.render(scene, camera);
    },
  };
}
