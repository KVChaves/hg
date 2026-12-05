// Quem corre contra o jogador: arma, três itens e melhorias (níveis de 0 a 5, shop.js), tudo dentro do mesmo orçamento do jogador.
// Os ids vêm de weaponTypes.js e trapTypes.js; munição e cargas seguem as regras do jogador.
// `weaponParts`: peças de combate da arma (weaponParts.js), as que faltam ficam no original.
// `style` é a estratégia do piloto (botStyles.js), escolhida para combinar com o que ele leva.

export const OPPONENT_PROFILES = [
  // Caçadora: vai atrás de quem lidera, fecha com nitro e arpoa e prende na rede; o escudo segura a troca de tiros.
  { name: 'ShadowFox', style: 'hunter', weapon: 'deagle', weaponParts: { barrel: 'duel' }, traps: ['net', 'shield', 'harpoon'], upgrades: { life: 3, nitro: 2, ammo: 2, extinguisher: 1 } },
  // Carrapato: cola na traseira de quem está logo à frente e não solta o gatilho da M249; tinta cega quem vem
  // atrás, fumaça esconde a pista e EMP corta o revide.
  { name: 'Pwnz0r', style: 'tick', weapon: 'm249', weaponParts: { barrel: 'suppressor', magazine: 'armoredBox' }, traps: ['paint', 'emp', 'smoke'], upgrades: { life: 2, nitro: 2, ammo: 2, extinguisher: 2 } },
  // Brutamontes: encosta, joga o carro em cima e descarrega a Nova de perto; escudo aguenta a troca e arpão puxa quem tenta fugir.
  { name: 'xXReaperXx', style: 'brawler', weapon: 'nova', weaponParts: { ammo: 'buck' }, traps: ['dynamite', 'shield', 'harpoon'], upgrades: { life: 2, nitro: 3, ammo: 0, extinguisher: 2 } },
  // Atiradora: segura distância e mira com calma; óleo nas curvas, mina em quem foge, camuflagem se a caçarem.
  { name: 'NoScope', style: 'marksman', weapon: 'awp', weaponParts: { barrel: 'long' }, traps: ['oil', 'mine', 'cloak'], upgrades: { life: 3, nitro: 2, ammo: 0, extinguisher: 1 } },
  // Muralha: fecha a faixa de quem vem atrás, dinamite, espinhos e barreira inflável na cara dele, MAG-7 em quem emparelha.
  { name: 'TankMode', style: 'blocker', weapon: 'mag7', weaponParts: { ammo: 'ember' }, traps: ['dynamite', 'barrier', 'spikes'], upgrades: { life: 3, nitro: 0, ammo: 2, extinguisher: 2 } },
  // Abutre: escolhe quem está ferido, pegando fogo ou sem itens; mina e arpão para terminar o serviço.
  { name: 'Vulture99', style: 'vulture', weapon: 'p90', weaponParts: { barrel: 'assault' }, traps: ['mine', 'net', 'harpoon'], upgrades: { life: 2, nitro: 2, ammo: 0, extinguisher: 1 } },
  // Trapaceiro: arma a pista na entrada das curvas fechadas e na faixa de quem o segue; o R8 faz o resto.
  { name: 'TrapLord', style: 'trapper', weapon: 'r8', weaponParts: { ammo: 'heavyLoad' }, traps: ['oil', 'dynamite', 'harpoon'], upgrades: { life: 3, nitro: 2, ammo: 0, extinguisher: 1 } },
];

// Nomes dos bots: nicks comuns de jogo online em inglês, sorteados a cada partida, sem repetir e sem pegar nome de quem
// já está na pista. Só letras e números (a fonte não tem sublinhado) e no máximo 12 letras, como o nome dos jogadores.
const BOT_NAMES = [
  'ShadowFox', 'Pwnz0r', 'xXReaperXx', 'NoScope', 'TankMode', 'Vulture99', 'TrapLord',
  'NoobMaster', 'xXSlayerXx', 'GhostRider', 'DarkViper', 'FragMachine', 'TryHard99', 'KillJoy', 'Sn1per',
  'RageQuit', 'GGEZ', 'LagSwitch', 'OneTap', 'Headsh0t', 'L33tRacer', 'SpeedDemon', 'Phantom',
  'WarMachine', 'GodMode', 'KillStreak', 'HeadHunter', 'MadMax', 'IceCold', 'ApexWolf', 'Bl4ze',
  'BigBoss', 'Nitr0', 'Toxic', 'LowPing', 'Camper', 'RektYou', 'TurboNinja', 'DeathRow', 'Nightmare',
];

// Gerador com semente: no online todos sorteiam os mesmos nomes a partir do id da partida.
export function seededRandom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawBotNames(count, taken = new Set(), random = Math.random) {
  const pool = [...BOT_NAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // Filtra depois de embaralhar: com a mesma semente, quem entra no meio da partida não muda o nome dos bots.
  return pool.filter(name => !taken.has(name)).slice(0, count).concat(
    Array.from({ length: count }, (_, i) => `Bot ${i + 1}`)).slice(0, count);
}
