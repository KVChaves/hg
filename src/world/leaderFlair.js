import * as THREE from 'three';

// Coroa do líder da season, presa ao carro dele. Quem decide quem lidera é o servidor (a sala manda `leader` no jogador);
// aqui só se desenha. É automática: não dá para desligar. Cores chapadas e sem luz, como o resto do jogo.
const GOLD = 0xf0c030, GOLD_LIGHT = 0xffe890, JEWEL = 0xe84a40;
const CROWN_HEIGHT = 2.35, CROWN_RADIUS = 0.42, SPIKES = 5;

const flat = (color, extra) => new THREE.MeshBasicMaterial({ color, fog: false, ...extra });

function buildCrown() {
  const crown = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(CROWN_RADIUS, CROWN_RADIUS * 0.9, 0.22, 10, 1, true), flat(GOLD, { side: THREE.DoubleSide }));
  crown.add(band);
  const spike = new THREE.ConeGeometry(0.1, 0.32, 4);
  for (let i = 0; i < SPIKES; i++) {
    const a = i / SPIKES * Math.PI * 2, tip = new THREE.Mesh(spike, flat(i % 2 ? GOLD_LIGHT : GOLD));
    tip.position.set(Math.cos(a) * CROWN_RADIUS * 0.92, 0.25, Math.sin(a) * CROWN_RADIUS * 0.92);
    crown.add(tip);
  }
  const jewel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), flat(JEWEL));
  jewel.position.set(CROWN_RADIUS * 0.92, 0, 0);
  crown.add(jewel);
  crown.position.y = CROWN_HEIGHT;
  return crown;
}

// Com a coroa do líder em cima, a comemorativa do carro (world/car/championItems.js) fica escondida.
const showChampionCrown = (racer, visible) => {
  const crown = racer.group.getObjectByName('champCrown');
  if (crown) crown.visible = visible;
};

export function createLeaderFlair() {
  const active = new Map();                          // piloto -> coroa

  function clear(racer) {
    const crown = active.get(racer);
    if (!crown) return;
    racer.group.remove(crown);
    crown.traverse(child => { child.geometry?.dispose(); child.material?.dispose(); });
    showChampionCrown(racer, true);
    active.delete(racer);
  }

  function apply(racer, leader) {
    clear(racer);
    if (!leader) return;
    const crown = buildCrown();
    racer.group.add(crown);
    active.set(racer, crown);
  }

  // A coroa gira e flutua.
  function update(seconds) {
    for (const [racer, crown] of active) {
      crown.rotation.y = seconds * 1.6;
      crown.position.y = CROWN_HEIGHT + Math.sin(seconds * 2.4) * 0.08;
      showChampionCrown(racer, false);
    }
  }

  return { apply, update, clear };
}
