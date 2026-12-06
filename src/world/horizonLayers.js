import * as THREE from 'three';
import { loadPng, pngNow } from '../cabin/pngPixels.js';

// Camadas de horizonte em parallax: cada uma é um anel de imagem (PNG com transparência) em volta da câmera, por cima do céu
// pintado e por baixo do mundo. Elas não ficam coladas ao mundo: a camada de `follow` 0 é a mais distante e fica parada no
// mundo; as de `follow` maior giram junto com o carro (parte do giro dele), então nas curvas as de perto deslizam contra as
// de longe e dão a sensação de profundidade.
//
// O bioma declara `parallax: [{ image, copies, lift, tint, follow }, ...]`, da mais distante para a mais próxima:
//   image  caminho do PNG (precisa emendar nas bordas esquerda/direita);
//   copies quantas vezes a imagem se repete em 360° (define a largura e, pela proporção, a altura aparente);
//   lift   graus da base da imagem em relação ao horizonte (negativo = base abaixo dele; o chão do mundo tapa o excesso);
//   tint   [cor, força]: puxa a imagem para a cor do ar do mapa (perspectiva atmosférica);
//   follow fração do giro do carro que a camada acompanha (0 = parada no mundo).

const SEGMENTS = 72;
const RENDER_ORDER = -0.9;                      // depois do domo do céu (-1), antes de qualquer coisa do mundo

const eye = new THREE.Vector3(), turn = new THREE.Matrix4(), size = new THREE.Matrix4();

export function createHorizonLayers(scene) {
  const layers = [];                            // { mesh, follow }
  let wanted = null, built = false, yaw = 0, lastYaw = null, shade = 1;
  const group = new THREE.Group();
  scene.add(group);

  function clear() {
    for (const { mesh } of layers) {
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
      group.remove(mesh);
    }
    layers.length = 0;
  }

  function tintedTexture(source, tint, copies) {
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = tint[1];
      ctx.fillStyle = tint[0];
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.set(copies, 1);
    return texture;
  }

  // Monta as camadas quando todas as imagens já chegaram; antes disso o céu fica só com o gradiente.
  function build() {
    if (!wanted || built) return;
    const images = wanted.map(spec => pngNow(spec.image));
    if (images.some(image => !image)) return;
    built = true;
    wanted.forEach((spec, i) => {
      const image = images[i], copies = spec.copies ?? 6, lift = spec.lift ?? 0;
      // Cada cópia ocupa 360/copies graus; a altura vem da proporção da imagem, para os pixels ficarem quadrados.
      const height = (360 / copies) * image.height / image.width;
      const low = Math.tan(THREE.MathUtils.degToRad(lift)), high = Math.tan(THREE.MathUtils.degToRad(lift + height));
      const geometry = new THREE.CylinderGeometry(1, 1, high - low, SEGMENTS, 1, true);
      geometry.translate(0, (high + low) / 2, 0);
      geometry.scale(-1, 1, 1);                 // visto de dentro, a imagem sai sem espelhar
      const material = new THREE.MeshBasicMaterial({ map: tintedTexture(image, spec.tint, copies), alphaTest: 0.5, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = RENDER_ORDER + i * 0.01;
      mesh.frustumCulled = false;
      // Como o domo: centrada na câmera que desenha (frente, retrovisor, espectador) e dentro do alcance dela.
      mesh.onBeforeRender = (renderer, _scene, camera) => {
        const radius = Math.min(360, camera.far * 0.9);
        eye.setFromMatrixPosition(camera.matrixWorld);
        mesh.matrixWorld.copy(turn.makeRotationY(yaw * (spec.follow ?? 0))).premultiply(size.makeScale(radius, radius, radius)).setPosition(eye);
      };
      group.add(mesh);
      layers.push({ mesh });
    });
    applyShade();
  }

  function applyShade() { for (const { mesh } of layers) mesh.material.color.setRGB(shade, shade, shade); }

  return {
    // `spec` é a lista `parallax` do bioma (ou nada, para um bioma sem camadas).
    setBiome(spec) {
      clear();
      built = false;
      wanted = spec?.length ? spec : null;
      if (wanted) for (const { image } of wanted) loadPng(image).catch(() => {});
      build();
    },
    // `heading` é a guinada do carro em radianos; o giro é somado sem saltos quando passa de ±π.
    update(heading) {
      if (!wanted) return;
      if (!built) build();
      if (lastYaw !== null) yaw += Math.atan2(Math.sin(heading - lastYaw), Math.cos(heading - lastYaw));
      lastYaw = heading;
    },
    // Mesmo escurecimento que o clima dinâmico aplica ao céu.
    setShade(value) { shade = value; applyShade(); },
  };
}
