import * as THREE from 'three';

// Aparência dos obstáculos e dos cacos quando eles quebram. A origem do grupo fica no chão; `body` é o que se anima.

const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
function add(parent, geometry, color, x = 0, y = 0, z = 0, extra) {
  const mesh = new THREE.Mesh(geometry, basic(color, extra));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides);
const cylinder = (rTop, rBottom, h, sides = 8) => new THREE.CylinderGeometry(rTop, rBottom, h, sides);
const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

// Corpo de palhaço (de frente para +x, ~2,8 m): sapatões, macacão de bolinhas, gola de babados, cara branca com
// nariz vermelho, peruca e chapeuzinho. `roll(passo)` ginga as pernas e o corpo enquanto anda.
function clownFigure(body, { suit, dots, wig, hat, armsUp }) {
  const legs = [];
  for (const z of [-0.32, 0.32]) {
    const leg = new THREE.Group();
    leg.position.set(0, 1.2, z);
    body.add(leg);
    add(leg, box(0.5, 1.0, 0.45), suit, 0, -0.55, 0);
    add(leg, box(1.1, 0.3, 0.5), 0xd8343a, 0.25, -1.05, 0);                        // sapatão
    legs.push(leg);
  }
  const torso = new THREE.Group();
  torso.position.y = 1.2;
  body.add(torso);
  add(torso, box(0.95, 1.1, 1.1), suit, 0, 0.55, 0);
  for (const [y, z] of [[0.3, 0.3], [0.75, -0.25], [0.5, -0.05]]) add(torso, box(0.06, 0.2, 0.2), dots, 0.49, y, z);   // bolinhas e botões
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(torso, box(0.3, 0.16, 0.3), i % 2 ? 0xf4ecd8 : dots, Math.cos(a) * 0.5, 1.15, Math.sin(a) * 0.55).rotation.y = -a; }   // gola de babados
  add(torso, ball(0.5, 1), 0xf4ecd8, 0, 1.65, 0);
  for (const z of [-0.18, 0.18]) {
    add(torso, box(0.06, 0.26, 0.1), 0x2a60c0, 0.46, 1.78, z);                    // olhos pintados
    add(torso, box(0.08, 0.08, 0.08), 0x1a1020, 0.49, 1.74, z);
  }
  add(torso, ball(0.15, 0), 0xff1a1a, 0.52, 1.62, 0, { fog: false });              // nariz
  add(torso, box(0.06, 0.1, 0.45), 0xd8343a, 0.46, 1.45, 0);                      // boca
  for (const z of [-0.45, 0.45]) add(torso, ball(0.32, 0), wig, -0.05, 1.75, z);   // peruca
  add(torso, cone(0.26, 0.6, 6), hat, 0, 2.3, 0).rotation.z = -0.25;
  add(torso, ball(0.1, 0), 0xf0c030, 0.08, 2.6, 0);
  for (const z of [-0.65, 0.65]) {
    const arm = add(torso, box(0.25, 0.95, 0.25), suit, 0.1, armsUp ? 1.25 : 0.65, z);
    arm.rotation.x = armsUp ? Math.sign(z) * -0.6 : Math.sign(z) * 0.2;
    if (!armsUp) arm.rotation.z = 0.9;
    add(torso, ball(0.17, 0), 0xf4ecd8, armsUp ? 0.1 : 0.55, armsUp ? 1.75 : 0.95, z * (armsUp ? 1.4 : 1));   // luvas
  }
  let walk = 0;
  return {
    roll(step) {
      walk += step * 2.4;
      legs[0].rotation.z = Math.sin(walk) * 0.5;
      legs[1].rotation.z = -Math.sin(walk) * 0.5;
      torso.rotation.x = Math.sin(walk) * 0.12;
      body.position.y = Math.abs(Math.sin(walk)) * 0.15;
    },
  };
}

// Blindado de frente para +x. `broken`: torre arrancada e canhão caído.
function tankHull(body, color, dark, broken = false) {
  for (const z of [-1.15, 1.15]) {
    add(body, box(4.6, 0.85, 0.6), 0x26241e, 0, 0.5, z);
    for (let x = -1.8; x <= 1.8; x += 0.9) add(body, cylinder(0.34, 0.34, 0.66, 8).rotateX(Math.PI / 2), dark, x, 0.42, z);
  }
  add(body, box(4.2, 0.7, 2.2), color, 0, 1.1, 0);
  add(body, box(1, 0.5, 2.1), dark, 1.9, 1, 0).rotation.z = -0.5;
  const turret = new THREE.Group();
  turret.position.set(-0.1, 1.45, 0);
  if (broken) { turret.position.set(-0.8, 1.35, 0.5); turret.rotation.set(0.25, 0.7, 0.2); }
  body.add(turret);
  add(turret, box(2, 0.8, 1.7), color, 0, 0.4, 0);
  add(turret, cylinder(0.4, 0.45, 0.3, 8), dark, -0.4, 0.95, 0);
  add(turret, cylinder(0.12, 0.15, 2.8, 6).rotateZ(Math.PI / 2), dark, 2.2, 0.4, 0).rotation.z = broken ? -0.2 : 0;
}

const BUILDERS = {
  stalactite(body) {
    const down = (r, h) => { const g = cone(r, h); g.rotateX(Math.PI); return g; };   // ponta para baixo, cravada no chão
    add(body, down(0.9, 3.4), 0x9ad8f0, 0, 1.7, 0);
    add(body, down(0.5, 2.2), 0xc8ecfa, 0.8, 1.1, 0.3);
    add(body, down(0.45, 1.8), 0xc8ecfa, -0.7, 0.9, -0.4);
  },
  snowball(body) {
    add(body, ball(1.7), 0xe6eef6, 0, 1.7, 0);
    add(body, ball(0.9), 0xb8c8d8, 0.9, 2.1, 0.9);
    add(body, ball(0.7), 0xb8c8d8, -1.1, 1.2, -0.9);
  },
  tree(body) {                                       // base na origem, tronco para cima (tomba girando em z)
    add(body, cylinder(0.35, 0.5, 8.5, 6), 0x5a3a20, 0, 4.25, 0);
    add(body, ball(2.0), 0x2f7a2a, 0, 8.2, 0);
    add(body, ball(1.5), 0x3a8c30, 1.1, 6.6, 0.6);
    add(body, ball(1.4), 0x2a6a24, -1.1, 7.2, -0.5);
  },
  animal(body) {                                     // de frente para +x
    add(body, box(1.7, 0.85, 0.9), 0xc88a3a, 0, 0.95, 0);
    add(body, box(0.6, 0.55, 0.6), 0xc88a3a, 1.05, 1.15, 0);
    add(body, box(0.15, 0.2, 0.15), 0x2a1a10, 1.15, 1.5, 0.2);
    add(body, box(0.15, 0.2, 0.15), 0x2a1a10, 1.15, 1.5, -0.2);
    add(body, box(0.8, 0.14, 0.14), 0xc88a3a, -1.2, 1.15, 0);
    for (const [x, z] of [[0.6, 0.32], [0.6, -0.32], [-0.6, 0.32], [-0.6, -0.32]]) add(body, box(0.2, 0.55, 0.2), 0x2a1a10, x, 0.28, z);
    for (const [x, y, z] of [[-0.4, 1.2, 0.46], [0.2, 1.0, 0.46], [-0.1, 1.2, -0.46], [0.5, 1.1, -0.46], [-0.3, 1.4, 0.1]]) add(body, box(0.26, 0.26, 0.1), 0x2a1a10, x, y, z);
  },
  rock(body) {
    add(body, new THREE.DodecahedronGeometry(1.6, 0), 0x7c7870, 0, 1.2, 0).scale.set(1, 0.8, 1.1);
    add(body, new THREE.DodecahedronGeometry(0.9, 0), 0x6a665e, 1.3, 0.7, 0.5);
    add(body, new THREE.DodecahedronGeometry(0.6, 0), 0x8a867e, -1.2, 0.5, -0.6);
  },
  tires(body) {
    const tire = () => { const g = new THREE.TorusGeometry(0.5, 0.22, 6, 10); g.rotateX(Math.PI / 2); return g; };
    add(body, tire(), 0x161618, -0.55, 0.22, 0);
    add(body, tire(), 0x161618, 0.55, 0.22, 0.1);
    add(body, tire(), 0x232326, 0, 0.66, 0.05);
  },
  bigTire(body) {                                    // dois pneus de pé, girando em volta do eixo (z): o corpo fica no centro
    body.position.y = 1.4;
    for (const z of [-0.5, 0.5]) {
      add(body, new THREE.TorusGeometry(1.0, 0.42, 8, 14), 0x161618, 0, 0, z);
      add(body, cylinder(0.62, 0.62, 0.3, 10).rotateX(Math.PI / 2), 0xb8b8c0, 0, 0, z);
      add(body, box(0.5, 0.18, 0.32), 0xf0d020, 0.8, 0.8, z * 1.5);   // faixa amarela: dá para ver que está rolando
    }
  },
  cones(body) {
    for (const x of [-1.1, 0, 1.1]) {
      add(body, cone(0.4, 1.1, 8), 0xf06a10, x, 0.55, 0);
      add(body, cylinder(0.26, 0.29, 0.18), 0xf0f0f0, x, 0.6, 0);
      add(body, box(0.9, 0.06, 0.9), 0x303034, x, 0.03, 0);
    }
  },
  barrels(body) {
    for (const [x, z] of [[-0.6, 0], [0.6, 0.2], [0, -0.7]]) {
      add(body, cylinder(0.45, 0.45, 1.1), 0xb02820, x, 0.55, z);
      add(body, cylinder(0.47, 0.47, 0.14), 0xe8c020, x, 0.75, z);
    }
  },
  tumbleweed(body) {                                 // bola de galhos secos: rola ao atravessar
    add(body, ball(1.2), 0xb89a5a, 0, 1.2, 0);
    for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) {
      const ring = new THREE.TorusGeometry(1.25, 0.1, 5, 12);
      ring.rotateX(rx); ring.rotateY(ry);
      add(body, ring, 0x8a6e3a, 0, 1.2, 0);
    }
    add(body, ball(0.7, 0), 0xa08448, 0.5, 1.5, 0.4);
  },
  camel(body) {                                      // de frente para +x
    const fur = 0xc89a5a, dark = 0x8a6a3a;
    add(body, box(2.2, 0.95, 0.95), fur, 0, 1.85, 0);
    add(body, cone(0.5, 0.9, 6), fur, -0.35, 2.7, 0);
    add(body, cone(0.5, 0.9, 6), fur, 0.5, 2.65, 0);
    add(body, box(0.5, 1.3, 0.5), fur, 1.25, 2.5, 0).rotation.z = -0.35;
    add(body, box(0.8, 0.45, 0.45), fur, 1.75, 3.2, 0);
    add(body, box(0.1, 0.1, 0.1), 0x1a1208, 1.95, 3.35, 0.2);
    add(body, box(0.1, 0.1, 0.1), 0x1a1208, 1.95, 3.35, -0.2);
    add(body, box(0.15, 0.7, 0.15), dark, -1.2, 1.7, 0);
    add(body, box(1.5, 0.12, 0.98), 0xb02828, 0, 2.35, 0);   // manta
    for (const [x, z] of [[0.8, 0.32], [0.8, -0.32], [-0.8, 0.32], [-0.8, -0.32]]) add(body, box(0.22, 1.45, 0.22), dark, x, 0.72, z);
  },
  cactus(body) {
    const green = 0x3a8a3a, light = 0x5aa84a;
    add(body, cylinder(0.45, 0.5, 3.4, 8), green, 0, 1.7, 0);
    add(body, box(0.9, 0.3, 0.3), green, -0.7, 1.9, 0);
    add(body, cylinder(0.25, 0.28, 1.3, 6), light, -1.15, 2.5, 0);
    add(body, box(0.9, 0.3, 0.3), green, 0.7, 1.4, 0);
    add(body, cylinder(0.25, 0.28, 1.1, 6), light, 1.15, 1.95, 0);
    add(body, ball(0.18, 0), 0xe8a0c0, 0, 3.5, 0);
  },
  pillar(body) {                                     // base na origem, coluna para cima (tomba girando em z)
    const bands = [0xc88a50, 0xa86a38, 0xe0b078, 0xb87a44, 0xd09860];
    bands.forEach((color, i) => add(body, cylinder(0.85 - i * 0.04, 0.95 - i * 0.04, 1.7, 7), color, 0, 0.85 + i * 1.7, 0));
    add(body, cylinder(1.3, 0.85, 0.8, 7), 0xa86a38, 0, 9.0, 0);
  },
  crab(body) {                                       // de frente para +x (anda de lado)
    add(body, box(1.1, 0.4, 0.8), 0xd84a2a, 0, 0.45, 0);
    add(body, box(0.25, 0.25, 0.5), 0xf08060, 0.55, 0.65, 0.55);
    add(body, box(0.25, 0.25, 0.5), 0xf08060, 0.55, 0.65, -0.55);
    for (const z of [0.4, -0.4]) add(body, box(0.1, 0.35, 0.1), 0x1a1208, 0.45, 0.8, z * 0.5);
    for (const z of [-1, 1]) for (const x of [-0.3, 0, 0.3]) add(body, box(0.08, 0.08, 0.5), 0xb83a20, x, 0.2, z * 0.6);
  },
  beachBall(body) {                                  // rola ao atravessar
    const part = (color, from) => add(body, new THREE.SphereGeometry(1.3, 12, 8, from, Math.PI / 3), color, 0, 1.3, 0);
    [[0xe83a3a, 0], [0xffffff, Math.PI / 3], [0xf0d030, Math.PI * 2 / 3], [0xffffff, Math.PI], [0x3a7ae8, Math.PI * 4 / 3], [0xffffff, Math.PI * 5 / 3]].forEach(([color, from]) => part(color, from));
  },
  umbrella(body) {
    add(body, cylinder(0.06, 0.06, 2.6, 5), 0xd8d8d0, 0, 1.3, 0);
    add(body, cone(1.8, 0.8, 8), 0xe83a3a, 0, 2.7, 0);
    add(body, cone(1.82, 0.4, 8), 0xffffff, 0, 2.55, 0);
    add(body, box(1.6, 0.06, 1.0), 0x3a7ae8, 0.2, 0.04, 1.4);   // toalha
  },
  coconut(body) {
    for (const [x, z, r] of [[0, 0, 0.55], [0.7, 0.3, 0.45], [-0.5, 0.5, 0.4]]) {
      add(body, ball(r), 0x6a4a28, x, r, z);
      add(body, ball(0.1, 0), 0x2a1a10, x + r * 0.3, r * 1.7, z);
    }
  },
  meteor(body) {
    add(body, new THREE.DodecahedronGeometry(1.5, 0), 0x4a4440, 0, 1.4, 0).scale.set(1, 0.85, 1.1);
    add(body, new THREE.DodecahedronGeometry(0.8, 0), 0xff8a30, 0.5, 1.7, 0.4, { fog: false });
    add(body, new THREE.DodecahedronGeometry(0.5, 0), 0xffd070, -0.8, 1.0, -0.5, { fog: false });
  },
  rover(body) {                                      // de frente para +x
    add(body, box(2.6, 0.7, 1.5), 0xd8d8e0, 0, 1.0, 0);
    add(body, box(1.2, 0.6, 1.1), 0xb0b4c0, 0.3, 1.65, 0);
    add(body, box(1.0, 0.08, 1.8), 0x2848a8, -0.7, 2.1, 0);
    add(body, cylinder(0.04, 0.04, 1.4, 4), 0x8a8e9a, -1.1, 2.0, 0.5);
    add(body, box(0.3, 0.3, 0.3), 0xf0f0ff, 1.5, 1.2, 0.4, { fog: false });
    for (const x of [-1, 0, 1]) for (const z of [0.85, -0.85]) add(body, cylinder(0.4, 0.4, 0.3, 8).rotateX(Math.PI / 2), 0x303038, x, 0.4, z);
  },
  antenna(body) {                                    // base na origem, mastro para cima (tomba girando em z)
    add(body, cylinder(0.15, 0.25, 8.5, 6), 0xb8bcc8, 0, 4.25, 0);
    for (const y of [2, 4.5, 7]) add(body, box(0.9, 0.12, 0.12), 0x6a6e7a, 0, y, 0);
    add(body, cone(1.3, 0.8, 8).rotateX(Math.PI), 0xe8eaf0, 0, 8.9, 0);
    add(body, box(0.25, 0.25, 0.25), 0xe84030, 0, 9.5, 0, { fog: false });
  },
  crystal(body) {
    for (const [x, z, h, t] of [[0, 0, 2.6, 0.1], [0.8, 0.4, 1.7, -0.25], [-0.7, 0.3, 1.9, 0.3], [0.2, -0.7, 1.4, 0.15]]) {
      const mesh = add(body, cone(0.5, h, 5), 0x40e0f0, x, h / 2, z, { fog: false });
      mesh.rotation.z = t;
    }
  },
  cannonball(body) {                                 // bala de ferro meio afundada nas tábuas, com o cais rachado em volta
    add(body, ball(1.0, 1), 0x2a2a2e, 0, 0.75, 0);
    add(body, ball(0.35, 0), 0x5a5a60, 0.45, 1.35, 0.3);     // brilho
    for (let i = 0; i < 6; i++) add(body, box(1.2, 0.12, 0.3), 0x6a4a2a, Math.cos(i) * 1.3, 0.06, Math.sin(i) * 1.3).rotation.y = i;   // lascas
  },
  rollingBarrel(body) {                              // deitado, eixo ao longo da pista (z): o corpo fica no eixo e rola
    body.position.y = 0.8;
    add(body, cylinder(0.8, 0.8, 1.6, 10).rotateX(Math.PI / 2), 0x7a4a24);
    for (const z of [-0.55, 0.55]) add(body, cylinder(0.83, 0.83, 0.12, 10).rotateX(Math.PI / 2), 0x3a3a3a, 0, 0, z);
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {   // aduelas claras: dá para ver que está rolando
      add(body, box(0.18, 0.06, 1.5), 0xa8743c, Math.cos(angle) * 0.8, Math.sin(angle) * 0.8, 0).rotation.z = angle;
    }
  },
  barrier(body) {                                    // dois rolos infláveis empilhados, de través na pista (eixo x), com listras
    const big = new THREE.Group();                     // as medidas abaixo são metade do tamanho final
    big.scale.setScalar(2);
    body.add(big);                                     // por fora do `body`, que é quem a animação de encher escala
    const roll = (y, radius) => {
      add(big, cylinder(radius, radius, 3.6, 10).rotateZ(Math.PI / 2), 0xd02820, 0, y, 0);
      for (const x of [-1.8, 1.8]) add(big, ball(radius, 1), 0xd02820, x, y, 0);   // pontas arredondadas: 8,8 m, metade da pista
      for (const x of [-1.25, -0.42, 0.42, 1.25]) add(big, cylinder(radius + 0.03, radius + 0.03, 0.26, 10).rotateZ(Math.PI / 2), 0xf0ece4, x, y, 0);
    };
    roll(0.42, 0.42);
    roll(1.2, 0.38);
    add(big, box(0.12, 0.2, 0.12), 0x3a3a40, 1.5, 1.62, 0);   // válvula
    for (const x of [-1.7, 0, 1.7]) add(big, box(0.5, 0.06, 1.0), 0x7a1810, x, 0.03, 0);   // abas no chão
  },
  boar(body) {                                       // de frente para +x: corpo baixo e peludo, focinho comprido e presas
    const fur = 0x4a3a2e, dark = 0x2a201a;
    add(body, box(1.6, 0.85, 0.8), fur, 0, 0.85, 0);
    add(body, box(1.2, 0.25, 0.5), dark, -0.1, 1.38, 0);           // crina no lombo
    add(body, box(0.6, 0.55, 0.6), fur, 0.95, 0.85, 0);
    add(body, box(0.4, 0.3, 0.36), 0x6a5040, 1.38, 0.72, 0);       // focinho
    for (const z of [0.16, -0.16]) {
      add(body, box(0.24, 0.08, 0.06), 0xf0ead8, 1.45, 0.9, z);    // presas
      add(body, box(0.14, 0.22, 0.12), dark, 0.85, 1.22, z * 1.4); // orelhas
    }
    for (const [x, z] of [[0.55, 0.24], [0.55, -0.24], [-0.55, 0.24], [-0.55, -0.24]]) add(body, box(0.16, 0.5, 0.16), dark, x, 0.25, z);
  },
  deer(body) {                                       // de frente para +x: corpo alto e fino, pescoço erguido, galhada
    const fur = 0x9a6a3a, dark = 0x5a3a1e, belly = 0xe8dcc8;
    add(body, box(1.6, 0.75, 0.62), fur, 0, 1.45, 0);
    add(body, box(1.2, 0.2, 0.5), belly, 0, 1.08, 0);
    add(body, box(0.32, 0.9, 0.3), fur, 0.85, 2.0, 0).rotation.z = -0.4;   // pescoço
    add(body, box(0.62, 0.36, 0.34), fur, 1.25, 2.42, 0);
    add(body, box(0.2, 0.16, 0.24), 0x2a1a10, 1.58, 2.36, 0);   // focinho
    for (const z of [0.15, -0.15]) {
      add(body, box(0.08, 0.6, 0.08), dark, 1.15, 2.85, z * 1.4);
      add(body, box(0.36, 0.07, 0.07), dark, 1.0, 3.05, z * 2.2);
      add(body, box(0.07, 0.32, 0.07), dark, 0.88, 3.25, z * 2.6);
      add(body, box(0.2, 0.08, 0.14), fur, 1.0, 2.62, z * 2.4);   // orelhas
    }
    add(body, box(0.22, 0.24, 0.2), belly, -0.86, 1.62, 0);       // rabo branco
    for (const [x, z] of [[0.62, 0.2], [0.62, -0.2], [-0.6, 0.2], [-0.6, -0.2]]) add(body, box(0.14, 1.08, 0.14), dark, x, 0.54, z);
  },
  goat(body) {                                       // de frente para +x: bode-montês de pelo claro, chifres curvos para trás e barbicha
    const fur = 0xe8e0cc, shade = 0xc8bca4, dark = 0x2a2420, horn = 0x6a5a48;
    add(body, box(1.3, 0.62, 0.6), fur, 0, 1.0, 0);
    add(body, box(1.0, 0.18, 0.5), shade, 0, 0.66, 0);
    add(body, box(0.3, 0.55, 0.3), fur, 0.7, 1.38, 0).rotation.z = -0.35;   // pescoço
    add(body, box(0.5, 0.3, 0.3), fur, 0.98, 1.7, 0);
    add(body, box(0.16, 0.12, 0.2), dark, 1.24, 1.66, 0);          // focinho
    add(body, box(0.1, 0.3, 0.1), shade, 1.12, 1.42, 0);           // barbicha
    for (const z of [0.1, -0.1]) {
      add(body, box(0.1, 0.42, 0.09), horn, 0.82, 2.0, z).rotation.z = 0.7;   // chifre: sobe e curva para trás
      add(body, box(0.09, 0.28, 0.08), horn, 0.6, 2.18, z * 1.3).rotation.z = 1.5;
      add(body, box(0.18, 0.06, 0.12), fur, 0.9, 1.8, z * 3);      // orelhas
    }
    add(body, box(0.14, 0.22, 0.12), shade, -0.7, 1.28, 0).rotation.z = 0.5;   // rabinho
    const legs = [];
    for (const [x, z] of [[0.48, 0.18], [0.48, -0.18], [-0.48, 0.18], [-0.48, -0.18]]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.72, z);
      add(leg, box(0.13, 0.72, 0.13), shade, 0, -0.36, 0);
      add(leg, box(0.15, 0.1, 0.15), dark, 0, -0.68, 0);           // casco
      body.add(leg);
      legs.push(leg);
    }
    let travelled = 0;
    return {
      roll(step) {                                   // trote: patas cruzadas e um pulinho a cada passo
        travelled += step;
        legs.forEach((leg, i) => { leg.rotation.z = Math.sin(travelled * 4.5 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5; });
        body.position.y = Math.abs(Math.sin(travelled * 4.5)) * 0.12;
      },
    };
  },
  carriage(body) {                                   // de frente para +x: cavalo na frente, cocheiro e caixa com teto atrás
    const wood = 0x7a4a24, trim = 0xc8a040, red = 0x8a2a2a, horse = 0x4a3020;
    add(body, box(3.2, 1.7, 2.1), red, -1.3, 2.0, 0);              // caixa
    add(body, box(3.4, 0.18, 2.3), trim, -1.3, 1.12, 0);
    add(body, box(3.5, 0.3, 2.4), wood, -1.3, 3.0, 0);             // teto
    add(body, box(2.6, 0.5, 1.8), wood, -1.3, 3.35, 0);
    for (const z of [1.06, -1.06]) add(body, box(1.0, 0.7, 0.05), 0x2a2018, -1.3, 2.25, z);   // janelas
    add(body, box(0.8, 0.9, 1.6), wood, 0.65, 1.5, 0);             // banco do cocheiro
    add(body, box(0.45, 0.8, 0.45), 0x3a5a8a, 0.6, 2.35, 0);        // cocheiro
    add(body, box(0.36, 0.36, 0.36), 0xd8a880, 0.6, 2.95, 0);
    add(body, box(0.5, 0.12, 0.5), 0x2a2018, 0.6, 3.2, 0);
    for (const z of [0.5, -0.5]) add(body, box(2.4, 0.1, 0.1), wood, 1.9, 1.2, z);   // varais
    add(body, box(1.7, 0.8, 0.7), horse, 2.7, 1.75, 0);             // cavalo
    add(body, box(0.4, 0.9, 0.36), horse, 3.55, 2.3, 0).rotation.z = -0.5;
    add(body, box(0.7, 0.34, 0.34), horse, 3.85, 2.7, 0);
    add(body, box(0.6, 0.12, 0.12), 0x1a120a, 3.4, 2.55, 0);        // crina
    add(body, box(0.5, 0.5, 0.16), 0x1a120a, 1.85, 1.75, 0);        // rabo
    const legs = [];
    for (const [x, z] of [[3.25, 0.22], [3.25, -0.22], [2.15, 0.22], [2.15, -0.22]]) {
      const leg = add(body, box(0.16, 1.2, 0.16), 0x2a1a10, x, 0.6, z);
      legs.push(leg);
    }
    const wheels = [];
    for (const x of [-0.2, -2.4]) for (const z of [1.2, -1.2]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.75, z);
      add(wheel, cylinder(0.75, 0.75, 0.14, 10), wood).rotation.x = Math.PI / 2;
      add(wheel, box(1.4, 0.1, 0.16), 0x3a2414);                   // raios
      add(wheel, box(0.1, 1.4, 0.16), 0x3a2414);
      body.add(wheel);
      wheels.push(wheel);
    }
    let travelled = 0;
    // As rodas giram e as patas do cavalo marcam o passo conforme a carroça anda.
    return {
      roll(step) {
        travelled += step;
        for (const wheel of wheels) wheel.rotation.z = -travelled / 0.75;
        legs.forEach((leg, i) => { leg.rotation.z = Math.sin(travelled * 2.2 + (i % 2) * Math.PI) * 0.35; });
      },
    };
  },
  minecart(body) {                                   // de frente para +x: duas vagonetas engatadas, cheias de carvão, sobre os trilhos
    const iron = 0x3c3c44, rust = 0x6a3a22, rim = 0x8a8a94, coal = 0x121214, wheels = [];
    for (const x of [-1.4, 1.4]) {
      add(body, box(2.3, 0.14, 1.5), iron, x, 0.55, 0);                          // fundo
      for (const z of [0.72, -0.72]) add(body, box(2.3, 0.75, 0.1), rust, x, 0.95, z);   // laterais
      for (const dx of [1.1, -1.1]) add(body, box(0.1, 0.75, 1.5), rust, x + dx, 0.95, 0);
      for (const z of [0.74, -0.74]) add(body, box(2.4, 0.1, 0.12), rim, x, 1.36, z);    // aro no alto
      for (const dx of [1.15, -1.15]) add(body, box(0.12, 0.1, 1.6), rim, x + dx, 1.36, 0);
      add(body, ball(0.75, 0), coal, x, 1.35, 0).scale.set(1.5, 0.55, 1);        // carga de carvão
      add(body, ball(0.3, 0), 0x5a5a68, x - 0.3, 1.62, 0.2);                     // um veio brilhante
      for (const dx of [0.75, -0.75]) for (const z of [0.62, -0.62]) {
        const wheel = new THREE.Group();
        wheel.position.set(x + dx, 0.3, z);
        add(wheel, cylinder(0.3, 0.3, 0.1, 8), 0x1e1e24).rotation.x = Math.PI / 2;
        add(wheel, box(0.5, 0.06, 0.12), rim);
        body.add(wheel);
        wheels.push(wheel);
      }
    }
    add(body, box(0.6, 0.08, 0.08), iron, 0, 0.62, 0);                           // engate
    let travelled = 0;
    return { roll(step) { travelled += step; for (const wheel of wheels) wheel.rotation.z = -travelled / 0.3; } };
  },
  coalPile(body) {                                   // monte baixo e largo de carvão, com uma pá espetada
    add(body, ball(1.5, 0), 0x16161a, 0, 0.7, 0).scale.set(1.15, 0.6, 1.0);
    add(body, ball(1.0, 0), 0x24242a, 0.8, 0.5, 0.5).scale.set(1, 0.7, 1);
    add(body, ball(0.9, 0), 0x1c1c20, -0.9, 0.45, -0.4).scale.set(1, 0.7, 1);
    add(body, ball(0.5, 0), 0x303038, 0.1, 1.15, -0.2);
    for (const [x, y, z] of [[0.5, 1.0, 0.5], [-0.6, 0.85, 0.3], [0.9, 0.75, -0.5]]) add(body, ball(0.14, 0), 0x6a6a7a, x, y, z);   // brilho do carvão
    add(body, cylinder(0.05, 0.05, 1.4, 5), 0x6a4a2a, -0.3, 1.45, 0.7).rotation.z = 0.35;   // pá
    add(body, box(0.4, 0.04, 0.34), 0x8a8a94, -0.65, 0.8, 0.7).rotation.z = 0.35;
  },
  caveRock(body) {                                   // pedra escura do teto, com veios de carvão
    add(body, new THREE.DodecahedronGeometry(1.5, 0), 0x4a4238, 0, 1.2, 0).scale.set(1, 0.85, 1.1);
    add(body, new THREE.DodecahedronGeometry(0.85, 0), 0x2e2822, 1.2, 0.7, 0.5);
    add(body, new THREE.DodecahedronGeometry(0.6, 0), 0x5a5044, -1.1, 0.5, -0.6);
    add(body, box(1.9, 0.12, 0.4), 0x121214, 0, 1.45, 0.9).rotation.set(0, 0.4, 0.15);   // veio de carvão
  },
  crates(body) {
    add(body, box(1.3, 1.3, 1.3), 0x8a6030, -0.7, 0.65, 0);
    add(body, box(1.1, 1.1, 1.1), 0x9a7038, 0.75, 0.55, 0.2);
    add(body, box(0.9, 0.9, 0.9), 0x7a5028, -0.7, 1.75, 0);
  },
  raptor(body) {                                     // de frente para +x: corpo deitado, rabo esticado, duas patas
    const skin = 0xc8642c, dark = 0x4a2a1a;
    add(body, box(1.6, 0.75, 0.7), skin, 0, 1.45, 0);
    add(body, box(0.4, 1.0, 0.4), skin, 0.85, 2.0, 0).rotation.z = -0.45;
    add(body, box(0.95, 0.42, 0.44), skin, 1.35, 2.5, 0);
    add(body, box(0.5, 0.1, 0.46), 0xf8f0e0, 1.55, 2.28, 0);       // dentes
    add(body, box(1.7, 0.32, 0.3), skin, -1.5, 1.6, 0).rotation.z = -0.12;
    for (const x of [-0.5, 0, 0.5]) add(body, box(0.2, 0.12, 0.74), dark, x, 1.82, 0);   // listras
    for (const z of [0.24, -0.24]) {
      add(body, box(0.12, 0.12, 0.06), 0xffe040, 1.4, 2.6, z);
      add(body, box(0.34, 0.8, 0.28), skin, -0.1, 0.95, z);
      add(body, box(0.18, 0.6, 0.18), dark, -0.25, 0.4, z);
      add(body, box(0.5, 0.12, 0.26), dark, -0.05, 0.06, z);
      add(body, box(0.4, 0.12, 0.12), skin, 0.8, 1.2, z * 1.2);
    }
  },
  triceratops(body) {                                // de frente para +x
    const skin = 0x5a8a7a, dark = 0x44695e, horn = 0xf0e8d0;
    add(body, ball(1.5), skin, -0.3, 1.8, 0).scale.set(1.35, 0.9, 0.9);
    add(body, box(1.7, 0.6, 0.6), skin, -2.5, 1.6, 0).rotation.z = 0.2;
    add(body, cylinder(1.5, 1.2, 0.3, 9).rotateZ(Math.PI / 2), 0xd87a40, 1.4, 2.4, 0);   // gola
    add(body, box(1.4, 1.0, 1.1), skin, 2.1, 1.8, 0);
    add(body, box(0.5, 0.6, 0.6), dark, 2.9, 1.6, 0);
    add(body, cone(0.18, 0.7), horn, 2.7, 2.4, 0).rotation.z = -0.5;
    for (const z of [0.42, -0.42]) {
      add(body, cone(0.2, 1.6), horn, 2.4, 2.8, z).rotation.z = -1;
      add(body, box(0.16, 0.16, 0.06), 0x1a1208, 2.4, 2.0, z * 1.34);
    }
    for (const [x, z] of [[0.8, 0.65], [0.8, -0.65], [-1.2, 0.65], [-1.2, -0.65]]) add(body, cylinder(0.36, 0.4, 1.3, 7), dark, x, 0.65, z);
  },
  lavaBomb(body) {
    add(body, new THREE.DodecahedronGeometry(1.3, 0), 0x3a2a24, 0, 1.2, 0);
    for (const [x, y, z] of [[0.8, 1.7, 0.5], [-0.7, 1.5, 0.7], [0.1, 2.1, -0.4], [-0.5, 1.0, -0.9], [0.9, 0.9, -0.6]]) add(body, ball(0.42, 0), 0xff7a28, x, y, z, { fog: false });
  },
  dinoEggs(body) {
    for (const [x, z, size] of [[-0.8, 0, 0.75], [0.7, 0.2, 0.85], [0, -0.7, 0.65]]) {
      add(body, ball(size), 0xf0e4c0, x, size * 1.25, z).scale.y = 1.35;
      for (const s of [-1, 1]) add(body, ball(size * 0.3, 0), 0x8aa870, x + s * size * 0.5, size * 1.5, z + s * size * 0.65);
    }
  },
  ghost(body) {                                      // flutua atravessando, com rosto para os dois sentidos da pista; aceso para ser visto de longe
    const sheet = 0xd8fff0, lit = { fog: false, transparent: true, opacity: 0.85 };
    add(body, ball(1.0), sheet, 0, 2.6, 0, lit);
    add(body, cylinder(0.98, 1.25, 1.7, 9), sheet, 0, 1.6, 0, lit);
    add(body, box(0.9, 0.3, 0.3), sheet, 1.2, 1.9, 0, lit);        // braço esticado para onde vai
    for (const side of [1, -1]) {
      for (const x of [-0.1, 0.5]) add(body, box(0.28, 0.42, 0.16), 0x1a1030, x, 2.7, side * 0.9, { fog: false });
      add(body, box(0.34, 0.4, 0.16), 0x1a1030, 0.2, 2.1, side * 0.98, { fog: false });
    }
  },
  pumpkin(body) {                                    // rola em volta do próprio centro
    body.position.y = 1.4;
    add(body, ball(1.4), 0xe8701c);
    for (const turn of [0, Math.PI / 3, Math.PI * 2 / 3]) add(body, new THREE.TorusGeometry(1.38, 0.1, 4, 14), 0xc05010).rotation.y = turn;   // gomos
    add(body, cylinder(0.14, 0.2, 0.5, 5), 0x4a6a2a, 0, 1.5, 0);
    for (const side of [1, -1]) {                    // cara acesa dos dois lados da pista
      for (const x of [-0.5, 0.5]) add(body, box(0.4, 0.4, 0.16), 0xffe060, x, 0.4, side * 1.22, { fog: false });
      add(body, box(1.1, 0.25, 0.16), 0xffe060, 0, -0.35, side * 1.28, { fog: false });
    }
  },
  tombstones(body) {
    for (const [x, z, h, tilt] of [[-1.1, 0, 1.7, 0.12], [0.15, 0.3, 2.1, -0.06], [1.2, -0.1, 1.5, -0.16]]) {
      add(body, box(0.95, h, 0.32), 0x8a849a, x, h / 2, z).rotation.z = tilt;
      add(body, cylinder(0.47, 0.47, 0.32, 10).rotateX(Math.PI / 2), 0x8a849a, x - tilt * h / 2, h, z);
      add(body, box(0.5, 0.1, 0.4), 0x4a4458, x, h * 0.72, z);
    }
  },
  deadTree(body) {                                   // base na origem, tronco para cima (tomba girando em z)
    add(body, cylinder(0.2, 0.55, 9, 6), 0x4a3c54, 0, 4.5, 0);
    for (const [y, side, depth] of [[4, 1, 0.4], [5.2, -1, -0.3], [6.4, 1, -0.5], [7.4, -1, 0.4]]) add(body, cylinder(0.05, 0.18, 2.6, 5), 0x3a2e44, side * 0.9, y + 0.8, depth).rotation.z = -side * 0.8;
  },
  donut(body) {                                      // em pé, girando em volta do furo (z)
    body.position.y = 1.6;
    add(body, new THREE.TorusGeometry(1.05, 0.55, 8, 16), 0xd89850);
    for (const side of [1, -1]) {
      add(body, new THREE.TorusGeometry(1.05, 0.46, 6, 16), 0xf0508c, 0, 0, side * 0.16);
      for (let i = 0; i < 8; i++) add(body, box(0.3, 0.1, 0.08), [0xffffff, 0xf8c830, 0x40b8f0][i % 3], Math.cos(i * 0.785) * 1.05, Math.sin(i * 0.785) * 1.05, side * 0.62).rotation.z = i * 1.3;
    }
  },
  gingerbread(body) {                                // homem-biscoito achatado, com a frente para os dois sentidos da pista
    const dough = 0xb87440, icing = 0xffffff;
    add(body, cylinder(0.65, 0.65, 0.36, 12).rotateX(Math.PI / 2), dough, 0, 2.6, 0);
    add(body, box(1.0, 1.3, 0.36), dough, 0, 1.5, 0);
    add(body, box(2.2, 0.4, 0.34), dough, 0, 1.8, 0);
    for (const x of [0.3, -0.3]) add(body, box(0.44, 0.95, 0.36), dough, x, 0.48, 0);
    for (const z of [0.2, -0.2]) {
      for (const x of [0.3, -0.3]) {
        add(body, box(0.14, 0.14, 0.08), 0x2a1408, x * 0.8, 2.75, z);
        add(body, box(0.46, 0.1, 0.08), icing, x, 0.3, z);
        add(body, box(0.1, 0.42, 0.08), icing, x * 2.9, 1.8, z);
      }
      add(body, box(0.5, 0.1, 0.08), icing, 0, 2.4, z);
      for (const y of [1.2, 1.7]) add(body, ball(0.12, 0), 0xe83048, 0, y, z);
    }
  },
  candyCane(body) {                                  // base na origem, para cima (tomba girando em z)
    for (let i = 0; i < 9; i++) add(body, cylinder(0.45, 0.45, 0.9, 8), i % 2 ? 0xfff4e4 : 0xe83048, 0, 0.45 + i * 0.9, 0);
    add(body, new THREE.TorusGeometry(0.95, 0.45, 6, 10, Math.PI).rotateY(Math.PI / 2), 0xe83048, 0, 8.1, 0.95);
  },
  gumdrops(body) {
    for (const [x, z, size, color] of [[-0.9, 0, 0.9, 0xf0508c], [0.8, 0.2, 1.0, 0x40b8f0], [0, -0.7, 0.75, 0xf8c830]]) {
      add(body, new THREE.SphereGeometry(size, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), color, x, 0, z).scale.y = 1.35;
      add(body, ball(size * 0.22, 0), 0xffffff, x - size * 0.35, size * 1.05, z + size * 0.35);
    }
  },
  kaiju(body) {                                      // de frente para +x
    add(body, box(2.0, 3.0, 1.6), 0x3a9a4a, 0, 2.1, 0);
    add(body, box(1.2, 1.8, 0.1), 0x8ad07a, 0.2, 1.9, 0.82);
    add(body, box(1.1, 1.0, 1.0), 0x3a9a4a, 1.1, 3.9, 0);
    add(body, box(0.12, 0.12, 0.12), 0xffee40, 1.68, 4.1, 0.3, { fog: false });
    add(body, box(0.12, 0.12, 0.12), 0xffee40, 1.68, 4.1, -0.3, { fog: false });
    for (let i = 0; i < 4; i++) add(body, cone(0.3, 0.9, 4), 0xc03030, -0.9 + i * 0.55, 3.8 - i * 0.25, 0);
    add(body, box(2.0, 0.6, 0.6), 0x2f8a3e, -1.9, 1.2, 0);
    for (const z of [0.5, -0.5]) {
      add(body, box(0.8, 1.2, 0.7), 0x2f8a3e, 0, 0.6, z);
      add(body, box(0.7, 0.3, 0.3), 0x3a9a4a, 0.8, 2.6, z * 1.8);
    }
  },
  // ---- Parque de Diversões ----
  bumperCar(body) {                                  // de frente para +x: para-choque de borracha, casco, banco e a antena de faísca
    add(body, cylinder(1.35, 1.35, 0.45, 14), 0x2a2a2e, 0, 0.35, 0).scale.set(1.05, 1, 0.75);
    add(body, box(2.2, 0.55, 1.45), 0xd8343a, 0, 0.82, 0);
    add(body, box(0.9, 0.35, 1.3), 0xd8343a, 0.75, 1.15, 0).rotation.z = -0.35;
    add(body, box(2.25, 0.12, 1.5), 0xf0d030, 0, 1.08, 0);
    add(body, box(0.3, 0.85, 1.2), 0x3a2a40, -0.65, 1.45, 0);
    add(body, cylinder(0.3, 0.3, 0.06, 10).rotateZ(Math.PI / 2 - 0.4), 0x1a1a1a, 0.2, 1.4, 0);
    add(body, cylinder(0.04, 0.04, 2.4, 4), 0x8a8a90, -0.95, 2.3, 0);
    add(body, box(0.25, 0.25, 0.25), 0x80d0ff, -0.95, 3.5, 0, { fog: false });
    for (const z of [-0.45, 0.45]) add(body, box(0.1, 0.22, 0.3), 0xfff0a0, 1.12, 0.85, z, { fog: false });
    add(body, box(0.05, 0.4, 0.4), 0xf4ecd8, 0.4, 0.9, 0.74);   // número na lateral
  },
  teacup(body) {                                     // a xícara gira sobre o pires enquanto atravessa
    add(body, cylinder(1.7, 1.7, 0.2, 16), 0xf4ecd8, 0, 0.1, 0);
    const cup = new THREE.Group();
    cup.position.y = 0.2;
    body.add(cup);
    add(cup, cylinder(1.4, 0.95, 1.3, 14), 0xe84a90, 0, 0.65, 0);
    add(cup, new THREE.TorusGeometry(1.4, 0.1, 5, 18).rotateX(Math.PI / 2), 0xf4ecd8, 0, 1.3, 0);
    add(cup, new THREE.TorusGeometry(0.4, 0.12, 5, 10, Math.PI).rotateZ(-Math.PI / 2), 0xe84a90, 1.45, 0.7, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(cup, ball(0.13, 0), 0xf4ecd8, Math.cos(a) * 1.18, 0.7, Math.sin(a) * 1.18); }
    add(cup, cylinder(0.08, 0.08, 0.9, 5), 0x8a8a90, 0, 1.4, 0);
    add(cup, cylinder(0.35, 0.35, 0.08, 10).rotateX(0.3), 0x3a3a40, 0, 1.85, 0);   // volante do meio
    return { roll(step) { cup.rotation.y += step * 0.9; } };
  },
  clownHead(body) {                                  // caiu da fachada de alguma atração e ficou de lado, sorrindo
    const head = new THREE.Group();
    head.rotation.z = 0.35;
    body.add(head);
    add(head, ball(1.35, 1), 0xf4ecd8, 0, 1.35, 0);
    for (const z of [-1, 1]) add(head, ball(0.75, 0), 0xf07a20, -0.2, 1.6, z * 1.1);   // cabelo
    for (const z of [-0.45, 0.45]) {
      add(head, box(0.12, 0.45, 0.25), 0x2a60c0, 1.28, 1.7, z).rotation.x = 0.7;
      add(head, box(0.14, 0.12, 0.12), 0x1a1020, 1.32, 1.65, z);
    }
    add(head, ball(0.32, 1), 0xe02020, 1.45, 1.35, 0);
    add(head, box(0.15, 0.22, 1.0), 0xe02020, 1.25, 0.85, 0);
    add(head, cone(0.8, 1.6, 6), 0x8a48c0, 0, 3.1, 0).rotation.z = -0.3;
    add(head, ball(0.25, 0), 0xf0d030, 0.25, 3.95, 0);
    add(body, box(1.6, 0.25, 1.6), 0x5a3a2a, -0.4, 0.12, 0.3);   // pedaço da placa em que estava presa
  },
  clown(body) {                                      // palhaço de frente para +x: sapatões, macacão de bolinhas, gola de babados, peruca
    return clownFigure(body, { suit: 0xe84a90, dots: 0xf0c030, wig: 0xf07a20, hat: 0x2a60c0, armsUp: true });
  },
  clownJuggler(body) {                               // parado numa faixa, jogando três bolas para o alto
    const figure = clownFigure(body, { suit: 0x38b060, dots: 0xf4ecd8, wig: 0x2aa0b0, hat: 0xd8343a, armsUp: false });
    const balls = [0xd8343a, 0xf0c030, 0x2aa0b0].map((color, i) => add(body, ball(0.2, 0), color, 0, 3.4 + i * 0.5, 0, { fog: false }));
    // As bolas seguem o relógio (repetir a conta no mesmo quadro não muda nada): giram num arco por cima da cabeça.
    const juggle = () => { const time = performance.now() / 1000; balls.forEach((mesh, i) => { const a = time * 6 + i * 2.1; mesh.position.set(0.55 + Math.cos(a) * 0.15, 3.3 + Math.abs(Math.sin(a)) * 1.4, Math.sin(a) * 0.55); }); };
    balls[0].onBeforeRender = juggle;
    return figure;
  },
  coasterCart(body) {                                // trem de dois carrinhos de frente para +x, engatados, com bancos e travas
    for (const [x, color] of [[1.6, 0xd8343a], [-1.6, 0xf0c030]]) {
      add(body, box(2.9, 0.7, 2.0), 0x2a2a2e, x, 0.45, 0);                          // chassi e rodas por baixo
      add(body, box(2.8, 0.9, 2.1), color, x, 1.15, 0);
      add(body, box(0.25, 0.9, 2.1), 0xf4ecd8, x + 1.3, 1.55, 0);                    // frente alta
      for (const seat of [-0.5, 0.5]) {
        add(body, box(0.25, 0.8, 1.8), 0x3a2a40, x + seat, 1.9, 0);                  // encosto
        add(body, new THREE.TorusGeometry(0.4, 0.07, 4, 8, Math.PI), 0xb8b8c0, x + seat + 0.45, 1.75, 0).rotation.y = Math.PI / 2;   // trava de segurança
      }
      for (const z of [-0.95, 0.95]) for (const dx of [-1, 1]) add(body, cylinder(0.28, 0.28, 0.2, 8).rotateX(Math.PI / 2), 0x8a8a90, x + dx, 0.35, z);
    }
    add(body, box(0.6, 0.25, 0.25), 0x5a5a60, 0, 0.6, 0);                            // engate
    add(body, box(0.15, 0.3, 0.5), 0xfff0a0, 3.1, 1.3, 0, { fog: false });           // farol do primeiro carrinho
    add(body, box(0.1, 0.5, 1.0), 0xff3040, -3.1, 1.1, 0, { fog: false });           // lanterna do último
    return { roll() {} };
  },
  // ---- Fim do Mundo ----
  slab(body) {                                       // pedaço de viaduto: laje de concreto, asfalto por cima e vergalhões
    const slab = new THREE.Group();
    slab.rotation.set(0.15, 0.4, -0.12);
    body.add(slab);
    add(slab, box(3.4, 0.9, 2.4), 0x7a746e, 0, 0.6, 0);
    add(slab, box(3.4, 0.2, 2.4), 0x3a3634, 0, 1.12, 0);
    add(slab, box(0.5, 0.05, 2.2), 0xc8a040, 0.2, 1.24, 0);
    for (let i = 0; i < 6; i++) add(slab, box(0.08, 1.4, 0.08), 0x5a2a1a, 1.7 + Math.random() * 0.3, 0.9, -1 + i * 0.4).rotation.z = -0.9 - Math.random() * 0.4;
    add(body, new THREE.DodecahedronGeometry(0.6, 0), 0x5a5450, -1.4, 0.4, 1.2);
    add(body, new THREE.DodecahedronGeometry(0.4, 0), 0x8a847e, 1.6, 0.3, -1.1);
  },
  wreck(body) {                                      // carro de capota para baixo, queimando
    add(body, box(3.8, 0.85, 1.75), 0x4a3a34, 0, 1.05, 0);
    add(body, box(1.9, 0.6, 1.5), 0x2a2224, -0.1, 0.32, 0);
    for (const x of [-1.25, 1.25]) for (const z of [-0.8, 0.8]) add(body, cylinder(0.38, 0.38, 0.3, 8).rotateX(Math.PI / 2), 0x161618, x, 1.65, z);
    add(body, box(0.1, 0.3, 1.2), 0x8a2a1a, 1.92, 1.05, 0);
    add(body, cone(0.7, 2.2, 5), 0xff7a20, 0.6, 2.3, 0.2, { fog: false });
    add(body, cone(0.5, 1.6, 5), 0xff4a10, -0.7, 2.1, -0.3, { fog: false });
    add(body, cone(0.35, 1.1, 5), 0xffe070, 0.3, 1.95, -0.2, { fog: false });
    add(body, ball(0.9, 0), 0x2a2624, 0.2, 3.8, 0).scale.set(1.3, 0.8, 1.3);   // fumaça
  },
  // ---- Inferno ----
  bonePillar(body) {                                 // base na origem, coluna de vértebras para cima (tomba girando em z)
    for (let i = 0; i < 7; i++) {
      add(body, cylinder(0.55, 0.65, 0.8, 7), 0xe8dcc0, 0, 0.4 + i * 1.12, 0);
      add(body, cylinder(0.32, 0.32, 0.32, 6), 0xc8b898, 0, 0.96 + i * 1.12, 0);
      add(body, box(1.9, 0.18, 0.25), 0xd8ccb0, 0, 0.5 + i * 1.12, 0).rotation.y = i * 0.6;   // processos laterais
    }
    add(body, ball(0.85, 1), 0xf0e8d0, 0, 8.6, 0);
    for (const z of [-0.3, 0.3]) add(body, ball(0.2, 0), 0xff3a10, 0.7, 8.7, z, { fog: false });
    add(body, box(0.4, 0.3, 0.6), 0xf0e8d0, 0.55, 8.1, 0);
    for (const z of [-1, 1]) add(body, cone(0.2, 1.1, 5), 0x3a2a24, 0, 9.5, z * 0.5).rotation.x = -z * 0.5;
  },
  cage(body) {                                       // jaula de ferro com um esqueleto dentro e o pedaço de corrente
    add(body, cylinder(1.35, 1.35, 0.25, 10), 0x3a3436, 0, 0.12, 0);
    add(body, cylinder(1.35, 1.35, 0.2, 10), 0x3a3436, 0, 2.6, 0);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; add(body, box(0.1, 2.5, 0.1), 0x4a4446, Math.cos(a) * 1.28, 1.35, Math.sin(a) * 1.28); }
    add(body, cone(1.35, 0.9, 10), 0x3a3436, 0, 3.15, 0);
    for (let k = 0; k < 4; k++) add(body, new THREE.TorusGeometry(0.25, 0.07, 4, 8).rotateY(k % 2 ? Math.PI / 2 : 0), 0x5a5456, 0, 3.8 + k * 0.42, 0);
    add(body, ball(0.36, 0), 0xe8dcc0, 0.2, 1.4, 0);
    add(body, box(0.18, 0.8, 0.5), 0xe8dcc0, 0.2, 0.75, 0);
    for (const z of [-0.12, 0.12]) add(body, box(0.06, 0.08, 0.08), 0xff3a10, 0.52, 1.45, z, { fog: false });
  },
  stakes(body) {                                     // estacas de obsidiana fincadas, com a ponta em brasa
    for (const [x, z, h, lean] of [[0, 0, 2.6, 0.12], [0.7, 0.6, 1.9, -0.25], [-0.6, -0.5, 2.2, 0.3], [0.4, -0.8, 1.5, -0.1]]) {
      const stake = new THREE.Group();
      stake.position.set(x, 0, z);
      stake.rotation.set(lean, 0, lean * 0.7);
      body.add(stake);
      add(stake, cone(0.32, h, 5), 0x1a1014, 0, h / 2, 0);
      add(stake, cone(0.14, h * 0.3, 5), 0xff5a10, 0, h * 0.86, 0, { fog: false });
    }
    add(body, cylinder(1.4, 1.6, 0.15, 10), 0x2a0a08, 0, 0.07, 0);
    add(body, cylinder(0.9, 0.9, 0.17, 10), 0xc02a10, 0, 0.08, 0, { fog: false });   // poça de brasa
  },
  // ---- Segunda Guerra ----
  landMines(body) {                                  // minas de disco meio enterradas, com o pino vermelho à mostra
    for (const [x, z] of [[0, 0], [1.1, 0.6], [-1.1, 0.5], [0.5, -0.9], [-0.7, -0.8]]) {
      add(body, cylinder(0.42, 0.5, 0.26, 10), 0x4a4a3a, x, 0.13, z);
      add(body, cylinder(0.2, 0.2, 0.12, 8), 0x2a2a22, x, 0.3, z);
      add(body, box(0.1, 0.14, 0.1), 0xff3020, x, 0.42, z, { fog: false });
    }
  },
  tank(body) {                                       // de frente para +x: esteiras, casco, torre e canhão
    tankHull(body, 0x8a7a4a, 0x6a5c36);
    add(body, box(0.5, 0.5, 0.06), 0xf0ece0, 0.1, 1.95, 0.92);
    add(body, box(0.5, 0.5, 0.06), 0xf0ece0, 0.1, 1.95, -0.92);
  },
  tankWreck(body) {                                  // atravessado ao longo da pista, queimado e com a torre tombada
    const hull = new THREE.Group();
    hull.rotation.y = Math.PI / 2;
    body.add(hull);
    tankHull(hull, 0x4a4034, 0x2e2822, true);
    add(body, cone(0.6, 2, 5), 0xff7a20, 0.2, 2.5, 0.9, { fog: false });
    add(body, cone(0.35, 1.2, 5), 0xffe070, 0.1, 2.3, 0.7, { fog: false });
    for (const [x, y, r] of [[0.1, 4, 0.7], [0.6, 5.4, 1], [1.3, 7.2, 1.4]]) add(body, ball(r, 0), 0x2a2622, x, y, 0.8);   // fumaça
  },
  hayBale(body) {                                    // rola ao atravessar: o corpo fica no centro
    body.position.y = 1.2;
    add(body, cylinder(1.2, 1.2, 2, 12).rotateX(Math.PI / 2), 0xd8b858);
    for (const z of [-1.02, 1.02]) { add(body, cylinder(0.85, 0.85, 0.06, 10).rotateX(Math.PI / 2), 0xb08c38, 0, 0, z); add(body, box(1.5, 0.2, 0.1), 0x8a6a28, 0, 0, z); }
  },
  hedgehog(body) {                                   // três vigas de aço cruzadas, enferrujadas
    for (const [y, z] of [[0, 0.75], [2.1, 0.75], [4.2, 0.75]]) {
      const beam = add(body, box(0.28, 3, 0.28), y > 3 ? 0x6a4a3a : 0x55483f, 0, 1.05, 0);
      beam.rotation.order = 'YXZ';
      beam.rotation.set(0, y, z);
    }
    add(body, box(0.6, 0.6, 0.6), 0x7a4a30, 0, 1.05, 0);
  },
  facade(body) {                                     // base na origem: parede de tijolo com janelas vazias, para cima (tomba girando em z)
    add(body, box(0.7, 8.8, 1.9), 0x8a5a48, 0, 4.4, 0);
    add(body, box(0.74, 0.3, 2.1), 0xa89a8c, 0, 5.8, 0);
    add(body, box(0.74, 0.3, 2.1), 0xa89a8c, 0, 3, 0);
    for (const y of [1.6, 4.4, 7.2]) for (const z of [-0.48, 0.48]) add(body, box(0.78, 1.3, 0.55), 0x1c1a1c, 0, y, z);
    add(body, box(0.8, 0.8, 0.8), 0x8a5a48, 0, 9, -0.4);
    add(body, box(0.9, 0.2, 1), 0xe6eef6, 0, 9.45, -0.4);   // neve no alto
  },
  palm(body) {                                       // base na origem, tronco para cima (tomba girando em z)
    for (let i = 0; i < 6; i++) add(body, cylinder(0.3 - i * 0.02, 0.4 - i * 0.02, 1.45, 6), i % 2 ? 0x7a5a38 : 0x8a6a44, 0, 0.7 + i * 1.42, 0);
    for (let i = 0; i < 7; i++) { const leaf = add(body, box(3, 0.12, 0.8), i % 2 ? 0x2f8a3a : 0x3aa048, Math.cos(i * 0.9) * 1.3, 8.5, -Math.sin(i * 0.9) * 1.3); leaf.rotation.order = 'YXZ'; leaf.rotation.set(0, i * 0.9, -0.35); }
    for (const z of [-0.35, 0.35]) add(body, ball(0.32, 0), 0x6a4a28, 0.2, 8.1, z);
  },
  sandbags(body) {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) add(body, box(0.92, 0.4, 0.95), (i + row) % 2 ? 0x9a8660 : 0xb09a70, -1.4 + row * 0.47 + i * 0.94, 0.2 + row * 0.38, 0);
  },
};

export function createObstacleVisual(id) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const extra = BUILDERS[id](body) ?? {};           // `roll(passo)`: o que anda pela pista anima rodas e patas
  return {
    group, body, ...extra,
    dispose() {
      group.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
    },
  };
}

// Cacos que voam e caem quando o obstáculo quebra.
const GRAVITY = 22, DEBRIS_LIFE = 0.9, DUST_LIFE = 1.4;
const shard = box(0.3, 0.3, 0.3);

// `dust`: em vez de estourar, os pedaços miúdos só caem do ponto (o aviso antes de algo despencar).
export function createDebris(scene, position, colors, count = 12, { dust = false } = {}) {
  const group = new THREE.Group();
  group.position.copy(position);
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const mesh = add(group, shard, colors[i % colors.length], (Math.random() - 0.5) * 2, dust ? Math.random() : 0.8, (Math.random() - 0.5) * 2);
    mesh.scale.setScalar(dust ? 0.25 + Math.random() * 0.4 : 0.6 + Math.random() * 1.2);
    pieces.push(dust ? { mesh, vx: (Math.random() - 0.5), vy: -Math.random() * 3, vz: (Math.random() - 0.5) } : { mesh, vx: (Math.random() - 0.5) * 9, vy: 4 + Math.random() * 7, vz: (Math.random() - 0.5) * 9 });
  }
  scene.add(group);
  let age = 0;
  return {
    update(dt) {
      age += dt;
      for (const p of pieces) {
        p.vy -= GRAVITY * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.vx * dt;
        p.mesh.rotation.z += p.vz * dt;
      }
      return age < (dust ? DUST_LIFE : DEBRIS_LIFE);
    },
    dispose() {
      scene.remove(group);
      for (const p of pieces) p.mesh.material.dispose();
    },
  };
}

// Sombra no chão de onde algo vai cair: cresce enquanto o objeto se aproxima, para dar tempo de desviar.
const shadowGeometry = new THREE.CircleGeometry(1, 16);
shadowGeometry.rotateX(-Math.PI / 2);
export function createShadow(radius) {
  const mesh = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  mesh.position.y = 0.05;
  mesh.userData.radius = radius;
  return mesh;
}
