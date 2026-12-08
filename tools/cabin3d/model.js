import * as THREE from 'three';

// Modelo 3D da cabine, só para gerar as pinturas (bake.py); o jogo não carrega este arquivo.
// Coordenadas a partir do olho do piloto: x para a direita, y para cima, z negativo para a frente.
// O carro é simétrico em torno de x = CENTER, e o piloto senta à esquerda dele.

const CENTER = 0.252;
const HALF = 1.19;                        // do centro até a parede lateral
const FLOOR = -1.35, TOP = 0.46, WINDOW_TOP = 0.2, REAR = 1.0;
const SILL = -0.4;                        // soleira reta e na mesma altura nas duas portas
const STUB = 0.64;                        // carro sem teto: quanto sobra da coluna

// Os contornos da frente vêm da imagem de referência: [px, py, distância] na tela 640x360 com a cabeça centrada.
// Cada coluna tem a borda do vidro (`foot` a `head`). O lado de fora é uma reta só na parede da porta, do canto
// da soleira (distância `door`) ao canto da moldura do teto (distância `rail`).
const PILLARS = {
  left: { foot: [186, 249, 1.35], head: [77, 81, 0.75], door: 1.33, rail: 0.657 },
  right: { foot: [555, 245, 1.35], head: [825, 70, 0.65], door: 1.225, rail: 0.5 },
};
const HEADER = [[77, 81, 0.75], [401, 60, 0.9], [535, 58, 0.85], [640, 66, 0.8], [825, 70, 0.65]];   // borda de baixo do teto
// Tampo do painel: do pé de uma coluna ao da outra, com o pico no meio, e o lábio.
const PEAK = [373, 227, 1.42];
const LIP = [[197, 272, 1.05], [373, 272, 1.05], [540, 281, 1.05]];

const METER = [[73, 172], [101, 160], [149, 216], [128, 227]];   // onde o jogo desenha o medidor de vida
const VENT = [[32, 107], [50, 104], [69, 129], [53, 132]];

const HALF_HEIGHT = Math.tan(35 * Math.PI / 180), HALF_WIDTH = HALF_HEIGHT * 16 / 9;
const atPixel = (px, py, depth) => [(px / 320 - 1) * HALF_WIDTH * depth, (1 - py / 180) * HALF_HEIGHT * depth, -depth];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Acabamentos. Cada material é [textura, cor que a multiplica, ganho, aceso?]; `texels` é quantos pixels da textura
// cabem numa unidade (quanto maior, menor o desenho). As texturas saem de materials.py.
// `stripe`: largura do filete na borda do vidro. `rivets`, `marks` (remendos nas colunas), `stitching` (pespontos) e
// `roofStitch` ligam os detalhes; com um material `led`, o painel e as portas ganham filetes acesos.
const COMMON = { hole: [null, 0x0c0806], glass: [null, 0xd8f0ee], glassShade: [null, 0x24282c] };
export const THEMES = {
  // Vermelho gasto: filete largo, rebites e remendos.
  race: {
    textures: 'textures', output: 'shell', texels: {}, stripe: 12, rivets: true, marks: true, roofStitch: true,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 1.35], pillar: ['paint', 0xd8d0cc], dash: ['paint', 0xffffff], face: ['plate', 0xffffff, 1.6],
      panel: ['plate', 0xffffff, 2.6], door: ['paint', 0xb09088], vinyl: ['vinyl', 0xffffff, 1.7],
      trim: ['steel', 0xc8c0b8], floor: ['plate', 0xb0b0b0], bolt: ['steel', 0xffffff, 1.9], stripe: ['steel', 0xd8d0c8],
      mark: ['paint', 0x70504c], stitch: [null, 0x6a5844], thread: [null, 0x0e0906],
    },
  },
  // Luxo: couro preto, alcantara, carbono, alumínio fino, matelassê caramelo, pespontos e luz ambiente.
  luxury: {
    textures: 'textures-luxo', output: 'shell-luxo', texels: { paint: 330, plate: 420, vinyl: 520 }, stripe: 5, stitching: true,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 0.5], pillar: ['paint', 0xffffff, 1.35], dash: ['paint', 0xffffff, 1.9], face: ['plate', 0xffffff, 1.1],
      panel: ['plate', 0xffffff, 1.8], door: ['paint', 0xffffff, 1.4], vinyl: ['vinyl', 0xffffff, 0.8],
      trim: ['steel', 0xffffff, 0.85], floor: ['plate', 0xffffff, 0.7], bolt: ['steel', 0xffffff, 0.9], stripe: ['steel', 0xffffff, 0.95],
      stitch: [null, 0xb87c4c], thread: [null, 0x121212], led: [null, 0x58d0ff, 1, true],
    },
  },
  // Neon: preto azulado, trama roxa, circuito, cromado azul, colmeia e filetes magenta.
  neon: {
    textures: 'textures-neon', output: 'shell-neon', texels: { paint: 300, liner: 260, plate: 300, vinyl: 420 }, stripe: 5,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 0.8], pillar: ['paint', 0xffffff, 3], dash: ['paint', 0xffffff, 4.5], face: ['plate', 0xffffff, 1.8],
      panel: ['plate', 0xffffff, 3], door: ['paint', 0xffffff, 3], vinyl: ['vinyl', 0xffffff, 1.4],
      trim: ['steel', 0xffffff, 2], floor: ['plate', 0xffffff, 1.2], bolt: ['steel', 0xffffff, 2.4], stripe: ['steel', 0xffffff, 2.4],
      thread: [null, 0x0a0814], led: [null, 0xff2ea8, 1, true],
    },
  },
  // Anos 60: nogueira, vinil creme furado, carpete, cromado e couro vinho em gomos.
  sixties: {
    textures: 'textures-anos60', output: 'shell-anos60', texels: { paint: 250, liner: 460, plate: 300, vinyl: 460 }, stripe: 7, stitching: true,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 0.5], pillar: ['paint', 0xffffff, 0.8], dash: ['paint', 0xffffff, 1.15], face: ['plate', 0xffffff, 1.5],
      panel: ['paint', 0xffffff, 0.75], door: ['paint', 0xffffff, 0.8], vinyl: ['vinyl', 0xffffff, 0.9],
      trim: ['steel', 0xffffff, 0.75], floor: ['plate', 0xffffff, 1], bolt: ['steel', 0xffffff, 0.85], stripe: ['steel', 0xffffff, 0.75],
      stitch: [null, 0xd8c8a0], thread: [null, 0x6a5a44],
    },
  },
  // Caminhoneiro: azul estampado, veludo vermelho, chapa antiderrapante, latão, matelassê roxo, rebites e pespontos.
  trucker: {
    textures: 'textures-caminhoneiro', output: 'shell-caminhoneiro', texels: { paint: 380, liner: 480, plate: 380, vinyl: 380 }, stripe: 9,
    rivets: true, stitching: true, roofStitch: true,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 0.6], pillar: ['paint', 0xffffff, 0.85], dash: ['paint', 0xffffff, 1.1], face: ['plate', 0xffffff, 1.2],
      panel: ['plate', 0xffffff, 2], door: ['paint', 0xffffff, 0.85], vinyl: ['vinyl', 0xffffff, 1.2],
      trim: ['steel', 0xffffff, 0.9], floor: ['plate', 0xffffff, 0.9], bolt: ['steel', 0xffffff, 1.4], stripe: ['steel', 0xffffff, 1],
      stitch: [null, 0xe8c050], thread: [null, 0x24060a],
    },
  },
  // Inferno: couro escamado, cinza, rocha rachada em brasa, osso, pregas pretas, remendos, rebites e filetes em brasa.
  inferno: {
    textures: 'textures-inferno', output: 'shell-inferno', texels: { paint: 280, liner: 200, plate: 220, steel: 220, vinyl: 460 }, stripe: 10,
    rivets: true, marks: true, roofStitch: true,
    tones: {
      ...COMMON,
      roof: ['liner', 0xffffff, 0.7], pillar: ['paint', 0xffffff, 0.8], dash: ['paint', 0xffffff, 1.05], face: ['plate', 0xffffff, 2.2],
      panel: ['plate', 0xffffff, 3], door: ['paint', 0xffffff, 0.75], vinyl: ['vinyl', 0xffffff, 1.2],
      trim: ['steel', 0xffffff, 0.55], floor: ['plate', 0xffffff, 1.4], bolt: ['steel', 0xffffff, 0.85], stripe: ['steel', 0xffffff, 0.55],
      mark: ['paint', 0x705050], stitch: [null, 0x8a1c14], thread: [null, 0x0c0606], led: [null, 0xff6a10, 1, true],
    },
  },
};
const TEXELS = 190;                       // padrão
const LIGHT = new THREE.Vector3(0.25, 0.85, 0.45).normalize();

const loaded = {};                        // texturas por acabamento
export async function loadTextures(theme) {
  const loader = new THREE.TextureLoader();
  const { textures, tones } = THEMES[theme];
  loaded[theme] = {};
  for (const name of new Set(Object.values(tones).map(([map]) => map).filter(Boolean))) {
    const texture = await loader.loadAsync(new URL(`./${textures}/${name}.png`, import.meta.url).href);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    loaded[theme][name] = texture;
  }
}

// Escurece o que fica abaixo da janela, como sombra do próprio interior.
const shadeAt = y => Math.max(0.5, Math.min(1, 1 + (y + 0.38) * 0.7));

export function buildCabin({ open = false, theme = 'race' } = {}) {
  const group = new THREE.Group();
  const { tones: TONE, texels, stripe: STRIPE, rivets, marks, stitching, roofStitch } = THEMES[theme];

  // Sem luz na cena: o tom de cada vértice vem do ângulo da face e da altura; a textura é projetada pelo eixo mais
  // de frente para a face.
  function mesh(geometry, [map, color, gain = 1, lit = false]) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.computeVertexNormals();
    const position = flat.attributes.position, normal = flat.attributes.normal;
    const base = new THREE.Color(color), colors = [], uvs = [];
    const n = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      n.fromBufferAttribute(normal, i);
      p.fromBufferAttribute(position, i);
      const k = lit ? gain : (0.62 + 0.38 * Math.abs(n.dot(LIGHT))) * shadeAt(p.y) * gain;
      colors.push(base.r * k, base.g * k, base.b * k);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      const [u, v] = ax >= ay && ax >= az ? [p.z, p.y] : ay >= az ? [p.x, p.z] : [p.x, p.y];
      const scale = (texels[map] ?? TEXELS) / 256;
      uvs.push(u * scale, v * scale);
    }
    flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    flat.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    group.add(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ vertexColors: true, map: loaded[theme][map] ?? null, side: THREE.DoubleSide })));
  }

  // Polígono plano e convexo.
  function face(points, tone) {
    const geometry = new THREE.BufferGeometry();
    const triangles = [];
    for (let i = 1; i + 1 < points.length; i++) triangles.push(...points[0], ...points[i], ...points[i + 1]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles, 3));
    mesh(geometry, tone);
  }

  function tube(from, to, radius, tone) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 8);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn));
    geometry.translate(...a.add(b).multiplyScalar(0.5).toArray());
    mesh(geometry, tone);
  }

  function box(size, position, tone) {
    const geometry = new THREE.BoxGeometry(...size);
    geometry.translate(...position);
    mesh(geometry, tone);
  }

  const left = CENTER - HALF, right = CENTER + HALF;
  const pixel = point => atPixel(...point);

  // Polígono desenhado em pixels da tela, a uma distância: detalhes chapados do painel.
  const screen = (points, depth, tone) => face(points.map(([px, py]) => atPixel(px, py, depth)), tone);
  const rect = (x0, y0, x1, y1, depth, tone) => screen([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], depth, tone);

  // Colunas do para-brisa. Cada uma é um plano que passa pela borda do vidro e pelo canto da porta; o contorno é
  // desenhado em pixels da tela, com a mesma grossura dos dois lados, e projetado nesse plano.
  const pillars = {};
  for (const [name, { foot, head, door, rail }] of Object.entries(PILLARS)) {
    const wallX = name === 'left' ? left : right;
    const corner = [wallX, SILL, -door];                       // onde a coluna encontra a soleira
    const joint = [wallX, WINDOW_TOP, -rail];                  // onde encontra a moldura do teto
    const [a, b, c] = [pixel(foot), pixel(head), corner].map(p => new THREE.Vector3(...p));
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const offset = normal.dot(a);
    const onPlane = ([px, py], lift = 0) => {
      const ray = new THREE.Vector3(...atPixel(px, py, 1));
      return ray.multiplyScalar(offset / normal.dot(ray) * (1 - lift)).toArray();
    };
    // Perpendicular à borda do vidro, apontando para fora do para-brisa.
    const length = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
    const side = name === 'left' ? 1 : -1;
    const out = [side * (head[1] - foot[1]) / length, -side * (head[0] - foot[0]) / length];
    const edge = (along, across = 0) => [0, 1].map(i => foot[i] + (head[i] - foot[i]) * along + out[i] * across);

    const t = open ? STUB : 1;
    const top = onPlane(edge(t)), outerTop = open ? lerp(corner, joint, STUB) : joint;
    face([pixel(foot), top, outerTop], TONE.pillar);
    face([pixel(foot), outerTop, corner], TONE.pillar);
    tube(corner, outerTop, 0.007, TONE.hole);
    // Filete e detalhes ficam bem à frente da chapa: vistos do olho, a distância não muda o desenho.
    const strip = (from, to, tone, lift) => face([edge(from), edge(to), edge(to, STRIPE), edge(from, STRIPE)].map(p => onPlane(p, lift)), tone);
    strip(0, t, TONE.stripe, 0.08);
    if (marks) for (const [from, to] of [[0.18, 0.3], [0.78, 0.86]]) if (from < t) strip(from, Math.min(to, t), TONE.mark, 0.09);
    if (open) tube(top, outerTop, 0.012, TONE.bolt);
    pillars[name] = { onPlane, corner, joint, wallX, top };
  }

  // Sem teto: a borda de cima do para-brisa, de uma coluna à outra, para o carro não parecer sem vidro.
  if (open) {
    const [from, to] = [pillars.left.top, pillars.right.top];
    const arch = t => lerp(from, to, t).map((v, axis) => v + (axis === 1 ? 0.045 * Math.sin(Math.PI * t) : 0));
    const STEPS = 24;
    for (let i = 0; i < STEPS; i++) {
      const a = arch(i / STEPS), b = arch((i + 1) / STEPS);
      tube(a, b, 0.0028, TONE.glass);                                                   // o brilho da quina
      tube([a[0], a[1] - 0.005, a[2]], [b[0], b[1] - 0.005, b[2]], 0.0022, TONE.glassShade);   // a espessura, embaixo
    }
  }

  // Saída de ar e encaixe do medidor, no plano da coluna esquerda.
  const onPillar = pillars.left.onPlane;
  const frame = METER.map(p => onPillar(p, 0.1));
  face(frame, TONE.hole);
  frame.forEach((point, i) => tube(point, frame[(i + 1) % 4], 0.007, TONE.bolt));
  if (!open) {
    face(VENT.map(p => onPillar(p, 0.1)), TONE.panel);
    const [a, b, c, d] = VENT;
    for (const [u0, u1] of [[0.14, 0.42], [0.58, 0.86]]) {
      face([lerp(a, b, u0), lerp(a, b, u1), lerp(d, c, u1), lerp(d, c, u0)].map(p => onPillar(p, 0.11)), TONE.hole);
    }
  }

  // Painel: tampo, lábio, filete no pé do vidro e a face que desce até o piso.
  const back = [pillars.left.corner, pixel(PILLARS.left.foot), pixel(PEAK), pixel(PILLARS.right.foot), pillars.right.corner];
  const lip = [[left, -0.43, -1], ...LIP.map(pixel), [right, -0.43, -1]];
  const down = ([x, , z]) => [x, FLOOR, z - 0.06];
  for (let i = 0; i + 1 < back.length; i++) {
    face([back[i], back[i + 1], lip[i + 1], lip[i]], TONE.dash);
    tube(lip[i], lip[i + 1], 0.012, TONE.trim);
    face([lip[i], lip[i + 1], down(lip[i + 1]), down(lip[i])], TONE.face);
  }
  for (const i of [1, 2]) tube(back[i], back[i + 1], 0.009, TONE.stripe);
  for (const [{ corner, wallX }, end] of [[pillars.left, lip[0]], [pillars.right, lip.at(-1)]]) {
    face([corner, end, down(end), [wallX, FLOOR, corner[2]]], TONE.face);
  }

  // Abaixo do tampo: copo dos mostradores, coluna, botões, porta-luvas e túnel com tapete.
  screen([[206, 280], [218, 271], [330, 271], [344, 280], [344, 322], [206, 322]], 1.035, TONE.hole);
  rect(347, 273, 361, 420, 1.03, TONE.hole);
  rect(361, 276, 392, 420, 1.032, TONE.panel);
  for (const x of [363, 377]) {
    rect(x, 283, x + 10, 294, 1.026, TONE.trim);
    rect(x + 3, 286, x + 7, 291, 1.022, TONE.hole);
  }
  rect(461, 277, 668, 372, 1.03, TONE.panel);
  rect(468, 283, 660, 366, 1.025, TONE.face);
  screen([[381, 308], [458, 308], [476, 430], [366, 430]], 0.98, TONE.panel);
  for (let y = 314; y < 430; y += 6) {
    const spread = (y - 308) * 0.12;
    tube(atPixel(383 - spread, y, 0.975), atPixel(456 + spread, y, 0.975), 0.003, TONE.hole);
  }

  face([[left, FLOOR, -1.15], [right, FLOOR, -1.15], [right, FLOOR, REAR], [left, FLOOR, REAR]], TONE.floor);

  // Portas, soleiras com filete, colunas do meio e de trás.
  for (const [{ corner, joint, wallX: x }, inward] of [[pillars.left, 1], [pillars.right, -1]]) {
    const front = corner[2];
    face([[x, FLOOR, front], [x, FLOOR, REAR], [x, SILL, REAR], corner], TONE.door);
    face([corner, [x, SILL, REAR], [x + inward * 0.07, SILL - 0.012, REAR], [x + inward * 0.07, SILL - 0.012, front]], TONE.trim);
    tube([x + inward * 0.004, SILL + 0.006, front], [x + inward * 0.004, SILL + 0.006, REAR], 0.01, TONE.stripe);
    for (const [z0, z1] of [[-0.9, 0.04], [0.22, 0.9]]) {
      box([0.03, 0.34, z1 - z0], [x + inward * 0.015, -0.68, (z0 + z1) / 2], TONE.vinyl);                // forro
      box([0.07, 0.06, (z1 - z0) * 0.7], [x + inward * 0.035, -0.76, (z0 + z1) / 2 + 0.04], TONE.panel);  // apoio de braço
      box([0.04, 0.03, 0.11], [x + inward * 0.03, -0.49, z0 + 0.14], TONE.bolt);                         // maçaneta
    }
    if (open) continue;
    const wall = (points, tone) => face(points.map(([y, z]) => [x, y, z]), tone);
    wall([[SILL, 0.06], [SILL, 0.22], [TOP, 0.22], [TOP, 0.06]], TONE.pillar);              // coluna do meio
    wall([[SILL, 0.8], [SILL, REAR], [TOP, REAR], [TOP, 0.62]], TONE.pillar);                // coluna de trás
    wall([[WINDOW_TOP, joint[2]], [WINDOW_TOP, REAR], [TOP, REAR], [TOP, joint[2] - 0.1]], TONE.roof);   // moldura do teto
  }

  if (rivets) {
    // Rebites: nas colunas, no lábio do painel e nas portas.
    const rivet = ([x, y, z], radius = 0.012) => {
      const geometry = new THREE.IcosahedronGeometry(radius, 1);
      geometry.translate(x * 0.985, y * 0.985, z * 0.985);       // um pouco à frente da chapa
      mesh(geometry, TONE.bolt);
    };
    for (const [name, { foot, head }] of Object.entries(PILLARS)) {
      const { onPlane } = pillars[name];
      const side = name === 'left' ? 1 : -1, length = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
      const out = [side * (head[1] - foot[1]) / length, -side * (head[0] - foot[0]) / length];
      for (const along of [0.08, 0.27, 0.46, 0.66, 0.86]) {
        if (open && along > STUB) continue;
        rivet(onPlane([0, 1].map(i => foot[i] + (head[i] - foot[i]) * along + out[i] * (STRIPE + 7)), 0.1), 0.01);
      }
    }
    for (let i = 0; i + 1 < lip.length; i++) {
      for (const t of [0.12, 0.5, 0.88]) rivet(lerp(lip[i], lip[i + 1], t).map((v, axis) => v + [0, 0.026, 0][axis]), 0.01);
    }
    for (const { wallX } of Object.values(pillars)) {
      const x = wallX - Math.sign(wallX) * 0.036;
      for (const z of [-0.86, -0.4, 0, 0.26, 0.86]) for (const y of [-0.51, -0.85]) rivet([x, y, z]);
    }
  }
  if (stitching) {
    // Pesponto: pontos curtos ao longo de uma linha, um pouco à frente da superfície.
    const seam = (from, to, step = 0.034) => {
      const near = point => point.map(v => v * 0.985);
      const count = Math.max(1, Math.round(Math.hypot(...to.map((v, i) => v - from[i])) / step));
      for (let i = 0; i < count; i++) tube(near(lerp(from, to, i / count)), near(lerp(from, to, (i + 0.6) / count)), 0.0028, TONE.stitch);
    };
    for (const [name, { foot, head }] of Object.entries(PILLARS)) {
      const side = name === 'left' ? 1 : -1, length = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
      const out = [side * (head[1] - foot[1]) / length, -side * (head[0] - foot[0]) / length];
      const at = along => pillars[name].onPlane([0, 1].map(i => foot[i] + (head[i] - foot[i]) * along + out[i] * (STRIPE + 6)), 0.09);
      seam(at(0.04), at(open ? STUB - 0.04 : 0.98), 0.022);
    }
    // No tampo, acompanhando o lábio, e no alto das portas.
    for (let i = 0; i + 1 < lip.length; i++) seam(lerp(lip[i], back[i], 0.14), lerp(lip[i + 1], back[i + 1], 0.14));
    for (const { corner, wallX } of Object.values(pillars)) {
      const x = wallX - Math.sign(wallX) * 0.012;
      seam([x, SILL - 0.05, corner[2] + 0.08], [x, SILL - 0.05, REAR], 0.04);
    }
  }
  if (TONE.led) {                                    // luz ambiente logo abaixo do lábio e nas portas
    for (let i = 0; i + 1 < lip.length; i++) {
      const under = ([x, y, z]) => [x, y - 0.026, z + 0.012];
      tube(under(lip[i]), under(lip[i + 1]), 0.0036, TONE.led);
    }
    for (const { corner, wallX } of Object.values(pillars)) {
      const x = wallX - Math.sign(wallX) * 0.012;
      tube([x, -0.9, corner[2] + 0.1], [x, -0.9, REAR], 0.0045, TONE.led);
      tube([x, -0.465, corner[2] + 0.1], [x, -0.465, REAR], 0.004, TONE.led);
    }
  }

  if (open) return group;

  // Teto liso, da borda do para-brisa até atrás, e a parede de trás.
  const header = [pillars.left.joint, ...HEADER.map(pixel), pillars.right.joint];
  for (let i = 0; i + 1 < header.length; i++) {
    const [p, q] = [header[i], header[i + 1]];
    face([p, q, [q[0], TOP, REAR], [p[0], TOP, REAR]], TONE.roof);
    tube(p, q, 0.008, TONE.face);
  }
  // Emendas do forro com os pontos da costura.
  for (const px of [150, 505]) {
    const from = atPixel(px, 81 - (px - 77) * 0.065, 0.8), to = [from[0], TOP, REAR];
    const at = t => lerp(from, to, t).map((v, axis) => v - [0, 0.006, 0][axis]);
    tube(at(0), at(1), 0.004, TONE.thread);
    if (!roofStitch) continue;                             // sem isso a emenda é lisa
    for (let t = 0.01; t < 0.5; t += 0.018) {
      const [x, y, z] = at(t);
      tube([x - 0.016, y - 0.003, z], [x + 0.016, y - 0.003, z + 0.012], 0.0022, TONE.stitch);
    }
  }
  face([[left, FLOOR, REAR], [right, FLOOR, REAR], [right, SILL, REAR], [left, SILL, REAR]], TONE.face);
  face([[left, WINDOW_TOP, REAR], [right, WINDOW_TOP, REAR], [right, TOP, REAR], [left, TOP, REAR]], TONE.roof);
  return group;
}
