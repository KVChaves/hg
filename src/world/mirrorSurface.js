import * as THREE from 'three';

// Espelho plano de verdade (casa dos espelhos do Parque de Diversões): antes de ser desenhado, o espelho desenha a cena
// vista de uma câmera refletida no plano dele, numa imagem de baixa resolução (pixels nítidos, como o resto do jogo),
// e se pinta com ela. É o mesmo truque do Reflector dos exemplos do three.js, enxuto.
//
// Custo: uma cena a mais por espelho por quadro, e só quando ele aparece na tela e a câmera está a menos de `reach`
// metros. Câmeras com `userData.noReflections` (a dos outros espelhos e a do retrovisor) não fazem os espelhos se
// redesenharem: um espelho dentro de outro mostra a imagem do quadro anterior. Assim o custo não multiplica, e o
// corredor de reflexos infinitos aparece sozinho, um "eco" por quadro.

const CLIP_BIAS = 0.003;

// O que só aparece nos reflexos: o carro do próprio jogador, escondido na vista da cabine (windowView.js), mas que
// numa casa dos espelhos tem de estar lá, em todos os espelhos.
export const reflectionOnly = new Set();

const VERTEX = /* glsl */`
uniform mat4 textureMatrix;
varying vec4 vUv;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// `tint` escurece/tinge o reflexo (vidro velho); `shine` mistura um tanto de cor clara, para o espelho nunca sumir no escuro.
const FRAGMENT = /* glsl */`
uniform vec3 tint;
uniform vec3 shine;
uniform sampler2D tDiffuse;
varying vec4 vUv;
void main() {
  vec4 base = texture2DProj(tDiffuse, vUv);
  gl_FragColor = vec4(base.rgb * tint + shine, 1.0);
}`;

export function createMirrorSurface(geometry, { width = 256, height = 144, tint = 0xd8e4ff, shine = 0x080610, reach = 160 } = {}) {
  const target = new THREE.WebGLRenderTarget(width, height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const textureMatrix = new THREE.Matrix4();
  const material = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: target.texture }, textureMatrix: { value: textureMatrix }, tint: { value: new THREE.Color(tint) }, shine: { value: new THREE.Color(shine) } },
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
  const mirror = new THREE.Mesh(geometry, material);
  mirror.userData.keepsColor = true;                 // o reflexo já vem com a cor do mundo

  const virtualCamera = new THREE.PerspectiveCamera();
  virtualCamera.userData.noReflections = true;
  const plane = new THREE.Plane(), normal = new THREE.Vector3(), mirrorPosition = new THREE.Vector3(), cameraPosition = new THREE.Vector3();
  const rotation = new THREE.Matrix4(), lookAt = new THREE.Vector3(), clipPlane = new THREE.Vector4(), view = new THREE.Vector3();
  const aim = new THREE.Vector3(), q = new THREE.Vector4();

  mirror.onBeforeRender = (renderer, scene, camera) => {
    if (camera.userData.noReflections) return;
    mirrorPosition.setFromMatrixPosition(mirror.matrixWorld);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    if (cameraPosition.distanceToSquared(mirrorPosition) > reach * reach) return;
    rotation.extractRotation(mirror.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rotation);
    view.subVectors(mirrorPosition, cameraPosition);
    if (view.dot(normal) > 0) return;                // a câmera está atrás do espelho
    view.reflect(normal).negate().add(mirrorPosition);

    rotation.extractRotation(camera.matrixWorld);
    lookAt.set(0, 0, -1).applyMatrix4(rotation).add(cameraPosition);
    aim.subVectors(mirrorPosition, lookAt).reflect(normal).negate().add(mirrorPosition);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal);
    virtualCamera.lookAt(aim);
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse).multiply(mirror.matrixWorld);

    // Corta tudo o que fica atrás do espelho (plano de corte oblíquo na projeção da câmera virtual).
    plane.setFromNormalAndCoplanarPoint(normal, mirrorPosition).applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const projection = virtualCamera.projectionMatrix.elements;
    q.x = (Math.sign(clipPlane.x) + projection[8]) / projection[0];
    q.y = (Math.sign(clipPlane.y) + projection[9]) / projection[5];
    q.z = -1;
    q.w = (1 + projection[10]) / projection[14];
    clipPlane.multiplyScalar(2 / clipPlane.dot(q));
    projection[2] = clipPlane.x;
    projection[6] = clipPlane.y;
    projection[10] = clipPlane.z + 1 - CLIP_BIAS;
    projection[14] = clipPlane.w;

    mirror.visible = false;
    const hidden = [];
    for (const object of reflectionOnly) if (!object.visible) { object.visible = true; hidden.push(object); }
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, virtualCamera);
    renderer.setRenderTarget(previous);
    if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
    for (const object of hidden) object.visible = false;
    mirror.visible = true;
  };

  mirror.dispose = () => target.dispose();           // disposeGroup (scenery.js) chama ao trocar de pista
  return mirror;
}
