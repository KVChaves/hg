import * as THREE from 'three';

// Enfeites do líder da season (coroa e aura), presos ao carro dele. Quem decide se o enfeite existe é o servidor (a sala
// manda `leader` e `flair` de cada jogador); aqui só se desenha. Cores chapadas e sem luz, como o resto do jogo.
const GOLD = 0xf0c030, GOLD_LIGHT = 0xffe890, JEWEL = 0xe84a40;
const CROWN_HEIGHT = 2.35, CROWN_RADIUS = 0.42, SPIKES = 5;
const AURA_RING = [2.5, 2.9], SPARKS = 6, SPARK_RADIUS = 2.7;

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

function buildAura() {
  const aura = new THREE.Group();
  const rings = [0, 1].map(n => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(AURA_RING[0] + n * 0.5, AURA_RING[1] + n * 0.5, 24), flat(n ? GOLD_LIGHT : GOLD, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12 + n * 0.02;
    aura.add(ring);
    return ring;
  });
  const sparks = [];
  const spark = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  for (let i = 0; i < SPARKS; i++) {
    const mesh = new THREE.Mesh(spark, flat(i % 2 ? GOLD_LIGHT : GOLD));
    aura.add(mesh);
    sparks.push({ mesh, phase: i / SPARKS });
  }
  return { group: aura, rings, sparks };
}

export function createLeaderFlair() {
  const active = new Map();                          // piloto -> { crown, aura }

  function clear(racer) {
    const entry = active.get(racer);
    if (!entry) return;
    for (const part of [entry.crown, entry.aura?.group]) if (part) { racer.group.remove(part); part.traverse(child => { child.geometry?.dispose(); child.material?.dispose(); }); }
    active.delete(racer);
  }

  // `flair`: { crown, aura } do jogador na sala, ou nulo (não é o líder).
  function apply(racer, flair) {
    clear(racer);
    if (!flair || (flair.crown === false && flair.aura === false)) return;
    const entry = { crown: flair.crown === false ? null : buildCrown(), aura: flair.aura === false ? null : buildAura() };
    if (entry.crown) racer.group.add(entry.crown);
    if (entry.aura) racer.group.add(entry.aura.group);
    active.set(racer, entry);
  }

  // A coroa gira e flutua; os anéis pulsam e as faíscas sobem em volta do carro.
  function update(seconds) {
    for (const { crown, aura } of active.values()) {
      if (crown) { crown.rotation.y = seconds * 1.6; crown.position.y = CROWN_HEIGHT + Math.sin(seconds * 2.4) * 0.08; }
      if (!aura) continue;
      aura.rings.forEach((ring, n) => { ring.material.opacity = 0.35 + 0.25 * Math.sin(seconds * 3 + n * 1.7); ring.scale.setScalar(1 + 0.05 * Math.sin(seconds * 2 + n)); });
      for (const { mesh, phase } of aura.sparks) {
        const t = (seconds * 0.5 + phase) % 1, a = phase * Math.PI * 2 + seconds * 1.2;
        mesh.position.set(Math.cos(a) * SPARK_RADIUS, 0.2 + t * 2.4, Math.sin(a) * SPARK_RADIUS);
        mesh.scale.setScalar(1 - t * 0.7);
      }
    }
  }

  return { apply, update, clear };
}
