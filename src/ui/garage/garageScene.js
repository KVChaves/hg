import * as THREE from 'three';
import { createCarModel } from '../../world/car/carModel.js';
import { SKY_COLOR, VIEW } from '../../config.js';

// Carro do jogador sobre uma plataforma giratória. Na tela inicial ele gira sobre a capa: sem fundo nem plataforma.

const AUTO_SPIN = 0.3;
// Enquadramento sobre a capa: menor, para caber entre os pilotos, e centrado no círculo de marcas de pneu da imagem
// (`lift` sobe e `shift` leva para a direita, em pixels de 640 x 360).
const COVER = { zoom: 0.8, lift: 16, shift: 5 };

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

  const backdrop = scene.background, platform = [floor, rim, glow];
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: 0x1a0c04, transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  shadow.visible = false;
  scene.add(shadow);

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
    // Com `onCover` o fundo fica transparente, para a capa aparecer por trás.
    render(renderer, { lift = 0, onCover = false } = {}) {
      scene.background = onCover ? null : backdrop;
      for (const part of platform) part.visible = !onCover;
      shadow.visible = onCover;
      camera.zoom = onCover ? COVER.zoom : 1;
      const up = onCover ? COVER.lift : lift, aside = onCover ? COVER.shift : 0;
      if (up || aside) camera.setViewOffset(VIEW.width, VIEW.height, -aside, up, VIEW.width, VIEW.height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      if (onCover) {
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.setClearColor(SKY_COLOR);
      }
      renderer.render(scene, camera);
    },
  };
}
