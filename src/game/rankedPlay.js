import { BOT_STYLES } from './botStyles.js';
import { OPPONENT_PROFILES } from './opponentProfiles.js';
import { WEAPON_TYPES } from './weaponTypes.js';

// Bots que jogam como os jogadores do ranking. O servidor manda, sem os nomes, o jeito de jogar de cada um
// (`playstyles` em server/server.py: armas usadas, pontaria, tiros, abates e mortes por corrida, parte dos abates
// para trás e na pancada, armadilhas soltas e acertadas, quantas vezes caiu nas dos outros e taxa de vitória).
// Cada bot imita um deles: usa uma das armas que ele usa (sorteada pelo quanto ele a usa), segue o estilo de
// botStyles.js que mais combina com essa arma e com o que ele faz, e ajusta pontaria, ritmo de tiro, tiro para trás,
// pancada, armadilhas e desvio pelos números dele.

// Retrato do ranking (todas as seasons somadas) para quando o servidor ainda não respondeu.
const SNAPSHOT = [
  { weapons: { rifle: 12, magnum: 16, sniper: 1, heavymg: 1, autoshotgun: 1, shotgun: 1, deagle: 63, nova: 2, awp: 1 }, accuracy: 0.492, shots: 43.6, kills: 2.64, deaths: 2.44, back: 0.382, ram: 0.024, traps: 6.15, trapHit: 0.54, caught: 2.36, win: 0.357 },
  { weapons: { rifle: 21, smg: 3, shotgun: 1, heavymg: 2, crossbow: 2, revolver: 1, sniper: 1, deagle: 10 }, accuracy: 0.558, shots: 32.5, kills: 2.56, deaths: 2.69, back: 0.241, ram: 0.035, traps: 0.96, trapHit: 0.679, caught: 3.15, win: 0.3 },
  { weapons: { smg: 28, magnum: 1, rifle: 2, heavymg: 1, grenade: 1, deagle: 14, nova: 11 }, accuracy: 0.551, shots: 77.7, kills: 2.94, deaths: 2.4, back: 0.349, ram: 0.033, traps: 4.17, trapHit: 0.533, caught: 3.01, win: 0.274 },
  { weapons: { crossbow: 13, heavymg: 12, magnum: 1, deagle: 6, nova: 2, awp: 3 }, accuracy: 0.564, shots: 58.9, kills: 2.14, deaths: 3.35, back: 0.101, ram: 0.013, traps: 4.3, trapHit: 0.522, caught: 3.81, win: 0.2 },
  { weapons: { smg: 13, rifle: 1, magnum: 1, sniper: 1, heavymg: 3, grenade: 1, crossbow: 2, aug: 10, awp: 1, deagle: 1, nova: 1 }, accuracy: 0.504, shots: 129.4, kills: 2.61, deaths: 3, back: 0.375, ram: 0.047, traps: 4.96, trapHit: 0.416, caught: 3.8, win: 0.054 },
];

// Armas que saíram do jogo e ainda aparecem nas estatísticas antigas: a atual mais parecida.
const LEGACY_WEAPONS = { rifle: 'ak47', smg: 'p90', magnum: 'r8', revolver: 'r8', heavymg: 'm249', sniper: 'awp', crossbow: 'awp', shotgun: 'nova', autoshotgun: 'mag7' };

// Conversão dos números do jogador para o bot.
const ACCURACY_SCALE = 0.4;                          // pontaria do jogador / isso = multiplicador da chance do bot (ver opponentCombat.js)
const ACCURACY_LIMITS = [0.9, 1.6];
// Ritmo de tiro: quem dispara mais que a média gasta a munição mais rápido (o `ammoTime` do estilo encurta), quem dispara
// menos guarda. Relativo, para não depender da arma: os tiros contam balas, e a metralhadora solta muito mais.
const AVERAGE_SHOTS = 50, AMMO_TIME_LIMITS = [0.6, 1.6];
const BACK_SCALE = 2.2, BACK_LIMITS = [0, 0.85];     // parte dos abates para trás vira vontade de olhar para trás
const RAM_SCALE = 3;                                 // parte dos abates na pancada soma na vontade de bater
const TRAP_SECONDS = 150, TRAP_PAUSE_LIMITS = [6, 45];   // segundos divididos pelas armadilhas soltas (a pausa conta da última)
const CAUGHT_DODGE = 10, DODGE_LIMITS = [0.55, 0.97];    // quem cai pouco nas armadilhas dos outros desvia mais
const TRAPPER_FROM = 6;                              // armadilhas por corrida a partir das quais o bot vira trapaceiro

const clamp = (value, [low, high]) => Math.max(low, Math.min(high, value));

let live = null;
// Resposta do servidor (net/roomClient.js). Lista vazia (ninguém com corridas suficientes) deixa o retrato.
export function setRankedPlaystyles(styles) {
  if (Array.isArray(styles) && styles.length) live = styles;
}
const playstyles = () => live ?? SNAPSHOT;

// Armas atuais que o jogador usou, com quantas corridas cada uma.
function weaponsOf(playstyle) {
  const counts = new Map();
  for (const [id, count] of Object.entries(playstyle.weapons ?? {})) {
    const current = WEAPON_TYPES[id] ? id : LEGACY_WEAPONS[id];
    if (current && count > 0) counts.set(current, (counts.get(current) ?? 0) + count);
  }
  return counts;
}

function pickWeapon(playstyle, random) {
  const counts = [...weaponsOf(playstyle)], total = counts.reduce((sum, [, count]) => sum + count, 0);
  let roll = random() * total;
  for (const [id, count] of counts) if ((roll -= count) < 0) return id;
  return 'deagle';
}

// O estilo de botStyles.js que mais combina com a arma e com o que o jogador faz.
function styleFor(weaponId, playstyle) {
  const type = WEAPON_TYPES[weaponId];
  if (playstyle.traps >= TRAPPER_FROM) return 'trapper';
  if (type.falloff) return 'brawler';
  if (weaponId === 'awp') return 'marksman';
  if (type.automatic && type.magazine >= 50) return 'tick';
  return playstyle.kills >= playstyle.deaths ? 'hunter' : 'vulture';
}

// Ajustes do estilo com os números do jogador.
function tweaksFor(style, playstyle) {
  const base = BOT_STYLES[style], trapPause = clamp(TRAP_SECONDS / Math.max(0.5, playstyle.traps), TRAP_PAUSE_LIMITS);
  const cautious = playstyle.deaths > playstyle.kills * 1.1;
  return {
    accuracy: clamp(playstyle.accuracy / ACCURACY_SCALE, ACCURACY_LIMITS),
    ammoTime: base.ammoTime * clamp(AVERAGE_SHOTS / Math.max(1, playstyle.shots), AMMO_TIME_LIMITS),
    backShots: clamp(playstyle.back * BACK_SCALE, BACK_LIMITS),
    ram: clamp(base.ram + playstyle.ram * RAM_SCALE, [0, 1]),
    trapPause: [trapPause * 0.7, trapPause * 1.3],
    dodge: clamp(1 - playstyle.caught / CAUGHT_DODGE, DODGE_LIMITS),
    ...(cautious && { shieldAt: Math.min(0.85, base.shieldAt + 0.1), escapeNitro: true }),
  };
}

// Um perfil de bot por vaga, cada um imitando um jogador do ranking (em ordem embaralhada; com mais bots que jogadores,
// eles se repetem com outra arma sorteada). `random`: no online, com semente, para todos chegarem ao mesmo resultado.
export function rankedProfiles(count, random = Math.random) {
  const list = [...playstyles()];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return Array.from({ length: count }, (_, i) => {
    const playstyle = list[i % list.length], weapon = pickWeapon(playstyle, random), style = styleFor(weapon, playstyle);
    return profileFor(style, weapon, playstyle);
  });
}

// Perfil com a arma `weapon` sobre o perfil de botStyles do mesmo estilo (itens e melhorias), ajustado pelo jogador
// imitado (`playstyle`). As peças da arma só valem se o perfil base usa essa mesma arma.
function profileFor(style, weapon, playstyle) {
  const base = OPPONENT_PROFILES.find(profile => profile.style === style) ?? OPPONENT_PROFILES[0];
  return { ...base, style, weapon, weaponParts: base.weapon === weapon ? base.weaponParts : {}, playstyle, tweaks: playstyle ? tweaksFor(style, playstyle) : null };
}

// O mesmo bot com outra arma (sorteio de armas): mantém o jeito de jogar e troca só o estilo se a arma pedir.
export function withWeapon(profile, weapon) {
  const type = WEAPON_TYPES[weapon];
  const style = profile.style === 'trapper' ? 'trapper' : type.falloff ? 'brawler' : weapon === 'awp' ? 'marksman' : type.automatic && type.magazine >= 50 ? 'tick' : profile.style === 'brawler' || profile.style === 'marksman' || profile.style === 'tick' ? 'hunter' : profile.style;
  return profileFor(style, weapon, profile.playstyle ?? null);
}

// Arma que esse bot prefere numa mesa do sorteio: a dele, senão uma do mesmo tipo, senão qualquer uma.
export function preferredWeapon(profile, offer, random = Math.random) {
  if (offer.includes(profile.weapon)) return profile.weapon;
  const kind = id => (WEAPON_TYPES[id].falloff ? 'shotgun' : WEAPON_TYPES[id].automatic ? 'auto' : 'single');
  const alike = offer.filter(id => kind(id) === kind(profile.weapon));
  const pool = alike.length ? alike : offer;
  return pool[Math.floor(random() * pool.length)];
}
