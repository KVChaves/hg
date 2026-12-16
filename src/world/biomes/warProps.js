import { createModel, shapes } from '../meshKit.js';

// Cenário comum aos mapas da Segunda Guerra. Cada função devolve um modelo (`parts()` para espalhar, `group()` para pôr um).

// Tanque parado, de frente para +x. `broken`: queimado, com a torre arrancada.
export function tankModel({ color, dark, broken = false }) {
  const model = createModel();
  for (const z of [-1.3, 1.3]) {
    model.add(0x26241e, shapes.box(5.4, 0.95, 0.7), { y: 0.55, z });
    for (let x = -2.1; x <= 2.1; x += 1.05) model.add(dark, shapes.cyl(0.4, 0.4, 0.76), { x, y: 0.46, z, rx: Math.PI / 2 });
  }
  model.add(color, shapes.box(4.9, 0.8, 2.5), { y: 1.3 });
  if (broken) {
    model.add(color, shapes.box(2.2, 0.9, 1.9), { x: -1, y: 2, z: 1.2, rx: 0.5, ry: 0.6 });
    model.add(dark, shapes.cyl(0.13, 0.16, 3.2, 6), { x: 1.4, y: 1.9, z: 0.4, rz: 1.8 });
  } else {
    model.add(color, shapes.box(2.3, 0.9, 1.9), { x: -0.2, y: 2.1 });
    model.add(dark, shapes.cyl(0.13, 0.16, 3.4, 6), { x: 2.5, y: 2.15, rz: Math.PI / 2 });
    model.add(dark, shapes.cyl(0.45, 0.5, 0.35), { x: -0.6, y: 2.7 });
  }
  return model;
}

// Ninho de metralhadora: meia-lua de sacos de areia.
export function sandbagNest(color) {
  const model = createModel();
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const a = Math.PI * (i + (row % 2) * 0.5) / 6.5;
    model.add(i % 2 ? color : 0x86744e, shapes.box(1.1, 0.42, 0.6), { x: Math.cos(a) * 2, y: 0.22 + row * 0.4, z: Math.sin(a) * 2, ry: Math.PI / 2 - a });
  }
  model.add(0x2a2a28, shapes.cyl(0.07, 0.07, 1.8, 5), { y: 1.5, z: 1.5, rx: Math.PI / 2 });
  model.add(0x2a2a28, shapes.box(0.2, 1.3, 0.2), { y: 0.7, z: 0.9 });
  return model;
}

// Cerca de arame farpado em cavaletes.
export function barbedWire() {
  const model = createModel();
  for (const x of [-2.4, 0, 2.4]) for (const s of [-1, 1]) model.add(0x5a4630, shapes.box(0.12, 1.7, 0.12), { x, y: 0.7, rx: s * 0.6 });
  for (const [y, z] of [[1.25, 0.3], [1.25, -0.3], [0.7, 0.1], [0.35, 0.4], [0.35, -0.4]]) model.add(0x5c5c60, shapes.box(5.2, 0.05, 0.05), { y, z });
  return model;
}

// Coluna de fumaça com fogo no pé.
export function artillerySmoke() {
  const model = createModel();
  for (let i = 0; i < 6; i++) model.add(i < 2 ? 0x2a2420 : 0x4a423a, shapes.ball(1.6 + i * 0.9), { x: i * 1.5, y: 3 + i * 4.4, z: Math.sin(i * 2) });
  model.add(0xff7a20, shapes.cone(1.5, 3.4, 5), { y: 1.7 }, { glow: true });
  return model;
}

// Prédio em ruínas: paredes com janelas vazias, um canto desabado e entulho no pé. `snow`: cor da neve nos parapeitos (ou nada).
export function ruinedBuilding({ wall, trim, width = 12, depth = 9, floors = 4, snow = null }) {
  const model = createModel(), floorHeight = 3.4;
  for (let f = 0; f < floors; f++) {
    const y = f * floorHeight, w = width * (f === floors - 1 ? 0.55 : 1), x = (w - width) / 2;
    for (const z of [-depth / 2, depth / 2]) {
      model.add(wall, shapes.box(w, floorHeight, 0.5), { x, y: y + floorHeight / 2, z });
      for (let k = -w / 2 + 1.5; k < w / 2 - 0.8; k += 2.6) model.add(0x1a1a1e, shapes.box(1.2, 1.7, 0.56), { x: x + k, y: y + 1.8, z });
    }
    model.add(wall, shapes.box(0.5, floorHeight, depth), { x: -width / 2, y: y + floorHeight / 2 });
    if (f < floors - 2) model.add(wall, shapes.box(0.5, floorHeight, depth), { x: width / 2, y: y + floorHeight / 2 });
    model.add(trim, shapes.box(w + 0.4, 0.3, depth + 0.4), { x, y: y + floorHeight });
    if (snow && f > floors - 3) model.add(snow, shapes.box(w + 0.2, 0.2, depth + 0.2), { x, y: y + floorHeight + 0.25 });
  }
  for (let i = 0; i < 7; i++) model.add(i % 2 ? wall : trim, shapes.rock(0.7 + (i % 3) * 0.4), { x: width / 2 + (i % 3), y: 0.4, z: -depth / 2 + i * depth / 6 });
  return model;
}

// Balão de barragem: preso por um cabo, com as três barbatanas.
export function barrageBalloon() {
  const model = createModel();
  model.add(0x8a929a, shapes.ball(3.4, 1), { y: 34, sx: 1.9 });
  for (const a of [0.5, 2.6, 4.7]) model.add(0x757d86, shapes.box(3, 3.4, 0.4), { x: -6, y: 34 + Math.cos(a) * 2.2, z: Math.sin(a) * 2.2, rx: a });
  model.add(0x3a3c40, shapes.box(0.08, 32, 0.08), { y: 16 });
  model.add(0x4c5238, shapes.box(3.4, 1.4, 1.8), { y: 0.9 });
  return model;
}

// Lancha de desembarque com a rampa baixada, de proa para +x.
export function landingCraft() {
  const model = createModel();
  model.add(0x5c646a, shapes.box(9, 0.5, 3.4), { y: 0.5 });
  for (const z of [-1.7, 1.7]) model.add(0x6a7278, shapes.box(9, 1.8, 0.2), { y: 1.5, z });
  model.add(0x6a7278, shapes.box(0.2, 1.8, 3.4), { x: -4.5, y: 1.5 });
  model.add(0x4a5258, shapes.box(2.8, 0.2, 3.2), { x: 5.6, y: 0.4, rz: -0.22 });
  model.add(0x4a5258, shapes.box(1.4, 1.3, 1.4), { x: -3.6, y: 2.4 });
  model.add(0xe8e4d8, shapes.box(1.4, 0.7, 0.24), { x: 1, y: 1.6, z: 1.72 });
  return model;
}

// Navio de guerra cinza, visto de longe.
export function warship() {
  const model = createModel();
  model.add(0x5a646e, shapes.box(44, 5, 7), { y: 2 });
  model.add(0x5a646e, shapes.cyl(0.1, 4.6, 10, 4), { x: 26, y: 2, rz: -Math.PI / 2, rx: Math.PI / 4 });
  model.add(0x6a747e, shapes.box(14, 5, 5), { y: 7 });
  model.add(0x6a747e, shapes.box(6, 5, 4), { x: 3, y: 11.5 });
  model.add(0x4a545e, shapes.cyl(1.4, 1.6, 6), { x: -4, y: 12 });
  model.add(0x4a545e, shapes.box(0.3, 9, 0.3), { x: 3, y: 18 });
  for (const x of [13, 18, -14]) { model.add(0x4a545e, shapes.box(4, 1.8, 3.4), { x, y: 5.6 }); for (const z of [-0.8, 0.8]) model.add(0x3a424a, shapes.cyl(0.22, 0.28, 6, 6), { x: x + Math.sign(x) * 4, y: 6, z, rz: Math.PI / 2 }); }
  return model;
}

// Avião de hélice pousado (nariz para +x). `broken`: de bico no chão, sem uma asa.
export function parkedPlane({ color, mark, broken = false }) {
  const model = createModel(), tilt = broken ? -0.22 : 0.16, y = broken ? 1.2 : 1.5;
  model.add(color, shapes.cyl(0.35, 0.9, 8, 8), { y, rz: Math.PI / 2 * -1 + tilt + Math.PI });
  model.add(0x2a2c2c, shapes.cyl(0.95, 0.95, 0.7, 8), { x: 4, y: y + Math.sin(tilt) * 4, rz: Math.PI / 2 + tilt });
  model.add(0x8ab0c0, shapes.box(1.8, 0.7, 0.8), { x: 0.4, y: y + 1, rz: tilt });
  const wings = broken ? [1] : [-1, 1];
  for (const s of wings) { model.add(color, shapes.box(2, 0.22, 5.4), { x: 1.4, y: y - 0.1, z: s * 3.2, rx: -s * 0.06 }); model.add(mark, shapes.cyl(0.7, 0.7, 0.28, 10), { x: 1.4, y: y - 0.02, z: s * 4.2 }); }
  model.add(color, shapes.box(1.1, 1.7, 0.18), { x: -3.6, y: y + 0.6 - Math.sin(tilt) * 3 });
  model.add(color, shapes.box(1, 0.16, 3.4), { x: -3.6, y: y + 0.2 - Math.sin(tilt) * 3 });
  model.add(0x1c1c1c, shapes.box(0.12, 3, 0.3), { x: 4.5, y: y + Math.sin(tilt) * 4.4, rx: 0.5 });
  if (broken) model.add(color, shapes.box(2, 0.22, 4), { x: -1, y: 0.3, z: -4.6, ry: 0.7 });
  return model;
}
