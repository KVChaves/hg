import { LAPS } from '../config.js';
import { track } from '../world/track.js';

// Ao cruzar a linha de chegada (fim de uma volta que não é a última), cada piloto recebe de volta uma parte do que levou
// para a corrida: 50% ao fechar a primeira volta e 25% ao fechar a segunda. Vale para qualquer piloto; online, cada
// navegador cuida dos carros que simula.
// - Nitro: parte do tanque cheio. O líder não recebe nitro.
// - Extintor: parte do tanque cheio, para todos.
// - Munição: parte da capacidade de munição comprada (carregador e reserva).
// - Armadilhas: parte da capacidade de cada compartimento comprado, arredondada para cima e sem passar da capacidade.

const SHARE_BY_LAP = { 2: 0.5, 3: 0.25 };            // volta que acabou de começar -> fração devolvida (a 2 começa ao fechar a 1ª)

// Cargas a entregar em cada compartimento comprado (os abertos por presente não contam como compra).
function trapRefills(slots, share) {
  return slots.filter(slot => !slot.gifted).flatMap(slot => {
    const count = Math.min(Math.ceil(share * slot.capacity - 1e-6), Math.max(0, slot.capacity - slot.charges));
    return Array.from({ length: count }, () => ({ slot, type: slot.type }));
  });
}

export function createLapSupplies({ race, suppliesFor, onPlayerSupplied, onLeaderReward = () => {} }) {
  const lapOf = new Map();

  function contentsFor(racer, share, isLeader) {
    const supplies = suppliesFor(racer), space = supplies.ammoSpace();
    const nitro = isLeader ? 0 : share * (racer.nitroCapacity ?? 1);
    const ammo = share * space.total / space.standard;
    const extinguisher = share * (racer.extinguisherCapacity ?? 1);
    return { nitro, ammo, extinguisher, items: trapRefills(supplies.slots(), share) };
  }

  function deliver(racer, contents) {
    const { give } = suppliesFor(racer);
    if (contents.nitro > 0) give.nitro({ amount: contents.nitro });
    if (contents.extinguisher > 0) give.extinguisher({ amount: contents.extinguisher });
    if (contents.ammo > 0) give.ammo({ amount: contents.ammo });
    for (const item of contents.items) give.trap(item);
    return contents;
  }

  function updateRacer(racer) {
    const lap = Math.floor(racer.dist / track.length), previous = lapOf.get(racer);
    const crossed = previous !== undefined && lap > previous;   // maior volta já alcançada: voltar para trás da linha não conta de novo
    lapOf.set(racer, Math.max(lap, previous ?? lap));
    const share = SHARE_BY_LAP[lap];
    if (!crossed || !share || lap > LAPS || racer.dead > 0) return;
    const isLeader = race.order[0]?.name === racer.name;
    const contents = deliver(racer, contentsFor(racer, share, isLeader));
    if (!racer.isPlayer) return;
    const report = { nitro: contents.nitro / (racer.nitroCapacity ?? 1), ammo: share, extinguisher: share, items: contents.items.map(item => item.type.label) };
    if (isLeader) onLeaderReward(report);
    else onPlayerSupplied(report);
  }

  return {
    reset() { lapOf.clear(); },
    update() {
      if (!race.started || race.finished) return;
      for (const racer of race.field) if (!racer.remote) updateRacer(racer);
    },
  };
}
