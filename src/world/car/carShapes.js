// Formatos de carroceria. Só mudam o visual: comprimento e largura são os mesmos em todos, então a
// colisão e o desempenho não mudam. As alturas ficam abaixo do topo coberto pela textura (1,5 m).
// Os carros de assinatura (SIGNATURE) têm estações próprias e volumes extras; os detalhes 3D deles estão em
// carSignature.js e os grafismos em carSignaturePaint.js.

const STATION_Z = [-2.2, -2.0, -1.2, -0.75, 1.2, 1.9, 2.2];
const FLOOR = [0.34, 0.26, 0.22, 0.22, 0.22, 0.26, 0.38];
const FLOOR_WIDTH = [0.8, 0.92, 0.95, 0.95, 0.95, 0.93, 0.84];
const BELT_WIDTH = [0.74, 0.86, 0.9, 0.91, 0.91, 0.88, 0.8];

// `belts` é a altura da linha de cintura em cada estação; `front` e `rear` são a base da cabine e
// `roofFront`/`roofRear` o teto, com z, altura (y, nos dois do teto) e meia-largura.
const SHAPES = {
  coupe: { belts: [0.64, 0.76, 0.9, 0.98, 0.98, 1.02, 0.98], front: { z: -0.75, width: 0.88 }, roofFront: { z: -0.05, y: 1.42, width: 0.66 }, roofRear: { z: 0.85, y: 1.42, width: 0.66 }, rear: { z: 1.65, width: 0.84 } },
  muscle: { belts: [0.7, 0.86, 1.0, 1.03, 1.02, 1.06, 1.02], front: { z: -0.3, width: 0.86 }, roofFront: { z: 0.2, y: 1.42, width: 0.64 }, roofRear: { z: 0.85, y: 1.42, width: 0.64 }, rear: { z: 1.85, width: 0.82 } },
  wedge: { belts: [0.5, 0.62, 0.8, 0.92, 1.0, 1.06, 1.04], front: { z: -0.95, width: 0.88 }, roofFront: { z: -0.25, y: 1.3, width: 0.66 }, roofRear: { z: 0.7, y: 1.3, width: 0.66 }, rear: { z: 1.6, width: 0.84 } },
  hatch: { belts: [0.66, 0.78, 0.92, 1.0, 1.0, 1.02, 1.0], front: { z: -0.85, width: 0.88 }, roofFront: { z: -0.15, y: 1.45, width: 0.7 }, roofRear: { z: 1.55, y: 1.45, width: 0.7 }, rear: { z: 2.12, width: 0.82 } },
  wagon: { belts: [0.64, 0.76, 0.9, 0.98, 0.98, 1.0, 1.0], front: { z: -0.85, width: 0.88 }, roofFront: { z: -0.15, y: 1.46, width: 0.7 }, roofRear: { z: 1.95, y: 1.44, width: 0.7 }, rear: { z: 2.18, width: 0.8 } },
};

// `stations`: [z, piso, cintura, meia-largura do piso, meia-largura da cintura].
// `pods`: volumes arredondados (paralamas, nariz) em [z, base, topo, meia-largura], centrados em ±x (x = 0 é um só).
// As barbatanas não são da carroceria: são aerofólios (SPOILER_FINS), que servem em qualquer carro.
// `open`: cockpit sem teto (a cabine de `front`..`rear` só serve de referência para as peças).
// `glassHalf`: meia-largura da cabine fechada, para o vidro não ser pintado nos paralamas.
// `dome`: pontos extras [z, y, meia-largura] no meio do teto, para tetos arredondados.
// `wheels`: tamanho das rodas da frente e de trás. `noArches`: sem caixa de roda pintada (rodas soltas da lataria).
const SIGNATURE = {
  mach5: {
    stations: [[-2.35, 0.36, 0.46, 0.05, 0.04], [-1.9, 0.28, 0.62, 0.34, 0.28], [-1.3, 0.22, 0.76, 0.56, 0.48], [-0.55, 0.22, 0.9, 0.92, 0.86], [0.85, 0.22, 0.92, 0.93, 0.86], [1.9, 0.26, 0.94, 0.92, 0.82], [2.2, 0.38, 0.86, 0.82, 0.72]],
    pods: [
      { x: 0.68, sections: [[-2.32, 0.38, 0.46, 0.02], [-1.9, 0.3, 0.76, 0.18], [-1.35, 0.4, 1.02, 0.25], [-0.85, 0.4, 0.97, 0.25], [-0.4, 0.3, 0.88, 0.19]] },
      { x: 0.7, sections: [[0.7, 0.45, 0.9, 0.16], [1.35, 0.55, 1.07, 0.23], [2.22, 0.42, 0.9, 0.19]] },
    ],
    open: { z0: -0.45, z1: 0.75, halfWidth: 0.62, floor: 0.42 },
    front: { z: -0.55, width: 0.66 }, roofFront: { z: -0.2, y: 1.22, width: 0.5 }, roofRear: { z: 0.7, y: 1.14, width: 0.5 }, rear: { z: 1.0, width: 0.62 },
  },
  bat89: {
    stations: [[-2.2, 0.3, 0.66, 0.5, 0.4], [-1.9, 0.24, 0.72, 0.55, 0.44], [-1.3, 0.2, 0.78, 0.6, 0.5], [-0.6, 0.2, 0.86, 0.94, 0.84], [0.9, 0.2, 0.9, 0.96, 0.86], [1.8, 0.26, 0.94, 0.94, 0.82], [2.2, 0.36, 0.9, 0.8, 0.68]],
    pods: [
      { x: 0, sections: [[-2.34, 0.38, 0.9, 0.29], [-1.9, 0.38, 0.94, 0.33], [-1.0, 0.5, 0.92, 0.3], [-0.45, 0.6, 0.88, 0.22]] },
      { x: 0.7, sections: [[-2.33, 0.34, 0.54, 0.08], [-1.95, 0.28, 0.82, 0.22], [-1.35, 0.42, 1.0, 0.25], [-0.75, 0.4, 0.9, 0.25], [-0.25, 0.26, 0.82, 0.18]] },
      { x: 0.72, sections: [[0.6, 0.42, 0.88, 0.17], [1.35, 0.55, 1.08, 0.23], [2.22, 0.4, 0.94, 0.19]] },
    ],
    glassHalf: 0.5,
    front: { z: -0.45, width: 0.5 }, roofFront: { z: 0.15, y: 1.32, width: 0.36 }, roofRear: { z: 0.75, y: 1.34, width: 0.36 }, rear: { z: 1.5, width: 0.52 },
  },
  bat66: {
    stations: [[-2.28, 0.38, 0.6, 0.6, 0.5], [-2.05, 0.26, 0.74, 0.92, 0.82], [-1.3, 0.22, 0.84, 0.95, 0.9], [-0.6, 0.22, 0.88, 0.95, 0.9], [0.9, 0.22, 0.88, 0.95, 0.9], [1.8, 0.24, 0.92, 0.95, 0.9], [2.2, 0.36, 0.88, 0.86, 0.84]],
    pods: [
      { x: 0, sections: [[-2.34, 0.5, 0.64, 0.03], [-1.9, 0.6, 0.9, 0.2], [-0.7, 0.7, 0.94, 0.24]] },
      { x: 0.7, sections: [[-2.32, 0.42, 0.76, 0.13], [-1.9, 0.36, 0.92, 0.22], [-1.2, 0.5, 0.98, 0.24], [-0.55, 0.45, 0.9, 0.2]] },
    ],
    open: { z0: -0.42, z1: 0.8, halfWidth: 0.68, floor: 0.42 },
    front: { z: -0.55, width: 0.72 }, roofFront: { z: -0.25, y: 1.22, width: 0.58 }, roofRear: { z: 0.75, y: 1.2, width: 0.5 }, rear: { z: 1.1, width: 0.62 },
  },
  interceptor: {
    stations: [[-2.24, 0.34, 0.84, 0.86, 0.82], [-2.05, 0.26, 0.88, 0.93, 0.88], [-1.2, 0.24, 0.94, 0.95, 0.9], [-0.35, 0.22, 0.98, 0.95, 0.91], [1.2, 0.22, 1.0, 0.95, 0.91], [1.9, 0.26, 1.06, 0.94, 0.88], [2.2, 0.36, 1.02, 0.86, 0.82]],
    front: { z: -0.35, width: 0.86 }, roofFront: { z: 0.2, y: 1.42, width: 0.66 }, roofRear: { z: 0.95, y: 1.42, width: 0.66 }, rear: { z: 1.98, width: 0.8 },
  },
};

// Carros de cinema (detalhes em carClassics.js e carClassicsPaint.js).
Object.assign(SIGNATURE, {
  herbie: {
    stations: [[-2.18, 0.36, 0.6, 0.45, 0.36], [-1.8, 0.3, 0.8, 0.6, 0.5], [-1.2, 0.26, 0.94, 0.7, 0.62], [-0.75, 0.26, 1.0, 0.78, 0.72], [0.8, 0.26, 1.0, 0.78, 0.72], [1.6, 0.28, 0.94, 0.72, 0.62], [2.18, 0.4, 0.64, 0.52, 0.42]],
    pods: [
      { x: 0.74, sections: [[-2.05, 0.5, 0.66, 0.08], [-1.75, 0.55, 0.9, 0.2], [-1.3, 0.66, 0.99, 0.22], [-0.9, 0.52, 0.86, 0.2], [-0.62, 0.3, 0.52, 0.14]] },
      { x: 0.74, sections: [[0.62, 0.3, 0.52, 0.14], [0.95, 0.55, 0.88, 0.2], [1.35, 0.68, 1.02, 0.22], [1.8, 0.55, 0.9, 0.2], [2.12, 0.45, 0.66, 0.1]] },
    ],
    glassHalf: 0.66, dome: [[0.2, 1.49, 0.6]],
    front: { z: -0.78, width: 0.7 }, roofFront: { z: -0.38, y: 1.38, width: 0.6 }, roofRear: { z: 0.85, y: 1.4, width: 0.58 }, rear: { z: 1.7, width: 0.5 },
  },
  delorean: {
    stations: [[-2.22, 0.34, 0.66, 0.9, 0.86], [-1.9, 0.26, 0.73, 0.94, 0.9], [-1.2, 0.22, 0.83, 0.95, 0.91], [-0.75, 0.22, 0.89, 0.95, 0.91], [1.2, 0.22, 0.96, 0.95, 0.91], [1.85, 0.26, 1.02, 0.94, 0.9], [2.2, 0.34, 1.0, 0.92, 0.88]],
    front: { z: -0.82, width: 0.86 }, roofFront: { z: 0.0, y: 1.32, width: 0.64 }, roofRear: { z: 0.75, y: 1.32, width: 0.64 }, rear: { z: 1.9, width: 0.8 },
  },
  db5: {
    stations: [[-2.2, 0.36, 0.66, 0.68, 0.6], [-1.85, 0.26, 0.8, 0.9, 0.8], [-1.2, 0.22, 0.9, 0.95, 0.86], [-0.55, 0.22, 0.96, 0.95, 0.88], [1.0, 0.22, 0.96, 0.95, 0.88], [1.75, 0.26, 0.92, 0.93, 0.82], [2.2, 0.38, 0.8, 0.8, 0.68]],
    pods: [
      { x: 0.72, sections: [[-2.18, 0.5, 0.77, 0.15], [-1.8, 0.6, 0.95, 0.2], [-1.2, 0.72, 0.98, 0.2], [-0.6, 0.72, 0.97, 0.18]] },
      { x: 0.72, sections: [[0.75, 0.72, 0.97, 0.16], [1.4, 0.74, 1.05, 0.2], [2.2, 0.55, 0.86, 0.14]] },
    ],
    glassHalf: 0.72, dome: [[0.3, 1.42, 0.6]],
    front: { z: -0.55, width: 0.78 }, roofFront: { z: -0.05, y: 1.37, width: 0.6 }, roofRear: { z: 0.75, y: 1.38, width: 0.58 }, rear: { z: 1.72, width: 0.62 },
  },
  f308: {
    stations: [[-2.22, 0.32, 0.56, 0.88, 0.82], [-1.9, 0.24, 0.66, 0.93, 0.88], [-1.2, 0.22, 0.82, 0.95, 0.9], [-0.7, 0.22, 0.88, 0.95, 0.9], [0.9, 0.22, 0.94, 0.955, 0.92], [1.6, 0.24, 1.0, 0.955, 0.92], [2.2, 0.34, 0.96, 0.9, 0.84]],
    pods: [{ x: 0.66, sections: [[0.6, 0.9, 1.24, 0.06], [1.2, 0.9, 1.18, 0.09], [1.95, 0.9, 1.02, 0.08]] }],   // pilares que descem até a traseira
    front: { z: -0.78, width: 0.82 }, roofFront: { z: -0.02, y: 1.28, width: 0.6 }, roofRear: { z: 0.62, y: 1.28, width: 0.6 }, rear: { z: 1.1, width: 0.7 },
  },
  deuce: {
    stations: [[-1.92, 0.5, 0.9, 0.26, 0.24], [-1.2, 0.42, 0.94, 0.34, 0.32], [-0.42, 0.3, 0.98, 0.58, 0.56], [0.9, 0.3, 0.98, 0.64, 0.62], [1.5, 0.34, 0.94, 0.62, 0.58], [2.2, 0.52, 0.72, 0.4, 0.34]],
    pods: [{ x: 0.76, sections: [[0.7, 0.34, 0.54, 0.1], [0.98, 0.74, 0.98, 0.17], [1.35, 0.86, 1.07, 0.18], [1.78, 0.72, 0.96, 0.17], [2.15, 0.46, 0.64, 0.1]] }],
    glassHalf: 0.54, wheels: { front: 0.94, rear: 1.18 }, noArches: true,
    front: { z: -0.4, width: 0.54 }, roofFront: { z: -0.26, y: 1.47, width: 0.52 }, roofRear: { z: 0.88, y: 1.47, width: 0.52 }, rear: { z: 1.25, width: 0.54 },
  },
  testarossa: {
    stations: [[-2.22, 0.3, 0.55, 0.86, 0.82], [-1.9, 0.22, 0.64, 0.9, 0.86], [-1.2, 0.2, 0.78, 0.93, 0.89], [-0.7, 0.2, 0.85, 0.94, 0.9], [0.5, 0.2, 0.9, 0.955, 0.95], [1.6, 0.22, 0.94, 0.955, 0.97], [2.2, 0.3, 0.92, 0.95, 0.96]],
    front: { z: -0.78, width: 0.82 }, roofFront: { z: 0.02, y: 1.22, width: 0.6 }, roofRear: { z: 0.68, y: 1.22, width: 0.62 }, rear: { z: 1.62, width: 0.78 },
  },
  supra: {
    stations: [[-2.22, 0.28, 0.6, 0.82, 0.72], [-1.9, 0.22, 0.76, 0.93, 0.85], [-1.2, 0.22, 0.88, 0.95, 0.9], [-0.65, 0.22, 0.96, 0.95, 0.9], [1.0, 0.22, 1.0, 0.95, 0.9], [1.7, 0.24, 1.06, 0.95, 0.88], [2.2, 0.34, 0.98, 0.86, 0.8]],
    dome: [[0.4, 1.41, 0.62], [0.95, 1.36, 0.62]],
    front: { z: -0.7, width: 0.84 }, roofFront: { z: -0.02, y: 1.34, width: 0.62 }, roofRear: { z: 1.2, y: 1.3, width: 0.62 }, rear: { z: 1.8, width: 0.78 },
  },
  mcqueen: {
    stations: [[-2.22, 0.34, 0.6, 0.8, 0.7], [-1.95, 0.24, 0.76, 0.93, 0.84], [-1.2, 0.22, 0.9, 0.95, 0.88], [-0.65, 0.22, 0.98, 0.95, 0.9], [1.0, 0.22, 1.0, 0.95, 0.9], [1.8, 0.24, 1.02, 0.95, 0.88], [2.2, 0.36, 0.96, 0.86, 0.8]],
    pods: [{ x: 0.74, sections: [[-2.1, 0.55, 0.74, 0.1], [-1.7, 0.7, 0.98, 0.2], [-1.2, 0.78, 1.06, 0.2], [-0.65, 0.72, 0.99, 0.16]] }],
    glassHalf: 0.74, dome: [[0.35, 1.46, 0.62]], wheels: { front: 1.12, rear: 1.12 }, tireLetters: true,
    front: { z: -0.65, width: 0.78 }, roofFront: { z: -0.05, y: 1.4, width: 0.62 }, roofRear: { z: 0.85, y: 1.42, width: 0.6 }, rear: { z: 1.8, width: 0.7 },
  },
});

const standardStations = belts => STATION_Z.map((z, i) => [z, FLOOR[i], belts[i], FLOOR_WIDTH[i], BELT_WIDTH[i]]);

function buildShape({ belts, stations: rows, front, roofFront, roofRear, rear, pods = [], open = null, glassHalf = null, dome = [], wheels = { front: 1, rear: 1 }, noArches = false, tireLetters = false }) {
  const stations = (rows ?? standardStations(belts)).map(([z, floor, belt, floorWidth, beltWidth]) => ({ z, floor, belt, floorWidth, beltWidth }));

  const beltAt = z => {
    const next = stations.findIndex(station => station.z >= z);
    if (next <= 0) return stations[Math.max(next, 0)].belt;
    const a = stations[next - 1], b = stations[next];
    return a.belt + (b.belt - a.belt) * (z - a.z) / (b.z - a.z);
  };

  return {
    stations,
    beltAt,
    greenhouse: { front: { ...front, y: beltAt(front.z) }, roofFront, roofRear, rear: { ...rear, y: beltAt(rear.z) } },
    pods, open, glassHalf, wheels, noArches, tireLetters,
    dome: dome.map(([z, y, width]) => ({ z, y, width })),
    signature: Boolean(rows),
  };
}

export const CAR_SHAPES = Object.fromEntries(Object.entries({ ...SHAPES, ...SIGNATURE }).map(([id, data]) => [id, buildShape(data)]));

// Barbatanas: perfil [z, altura sobre a cintura] em ±x; `lean` abre a ponta para fora e `edge` são os pontos da
// borda de cima que ganham filete.
const LONG_FIN = { x: 0.86, lean: 0.1, thickness: 0.06, edge: [0, 1, 2], profile: [[0.55, -0.02], [2.36, 0.46], [2.2, -0.04], [1.4, -0.05]] };
export const SPOILER_FINS = {
  finMach: { x: 0.72, lean: 0.14, thickness: 0.05, profile: [[0.85, 0.04], [2.3, 0.6], [2.22, -0.04], [1.4, -0.02]] },
  finBat: { x: 0.77, lean: 0.16, thickness: 0.07, edge: [0, 1, 2], profile: [[0.5, 0], [1.65, 0.28], [2.34, 0.56], [2.18, 0.27], [2.34, 0.13], [2.14, 0.05], [2.3, -0.08], [1.2, -0.04]] },
  finLong: LONG_FIN,
  finRockets: LONG_FIN,
};

// Barbatana assentada na traseira do modelo, em coordenadas do carro.
export function finOutline(model, fin) {
  const back = CAR_SHAPES[model].stations.at(-1).z;
  const profile = fin.profile.map(([z, h]) => [z, CAR_SHAPES[model].beltAt(Math.min(z, back)) + h]);
  return { profile, base: Math.min(...profile.map(([, y]) => y)) };
}

// Altura do que há no meio do carro em `z`: a lataria ou, se houver teto ali, a cabine.
export function surfaceAt(model, z) {
  const { open, beltAt, dome, greenhouse: { front, roofFront, roofRear, rear } } = CAR_SHAPES[model];
  const belt = beltAt(z);
  if (open || z <= front.z || z >= rear.z) return belt;
  const points = [front, roofFront, ...dome, roofRear, rear], next = points.findIndex(point => point.z >= z);
  const a = points[next - 1], b = points[next];
  return Math.max(belt, a.y + (b.y - a.y) * (z - a.z) / (b.z - a.z));
}

// Meia-largura da lateral em (z, y), contando os paralamas.
export function sideWidthAt(model, z, y) {
  const { stations, pods } = CAR_SHAPES[model];
  const along = (rows, zOf, valueOf) => {
    const next = rows.findIndex(row => zOf(row) >= z);
    if (next <= 0) return next === 0 && zOf(rows[0]) === z ? valueOf(rows[0]) : null;
    const a = rows[next - 1], b = rows[next];
    return valueOf(a) + (valueOf(b) - valueOf(a)) * (z - zOf(a)) / (zOf(b) - zOf(a));
  };
  const at = key => along(stations, s => s.z, s => s[key]) ?? stations.at(-1)[key];
  const floor = at('floor'), t = Math.min(1, Math.max(0, (y - floor) / (at('belt') - floor)));
  let width = at('floorWidth') + (at('beltWidth') - at('floorWidth')) * t;
  for (const { x, sections } of pods) {
    const half = along(sections, row => row[0], row => row[3]);
    if (half !== null) width = Math.max(width, x + half);
  }
  return width;
}
