import { BOT_STYLES } from './botStyles.js';
import { OPPONENT_PROFILES } from './opponentProfiles.js';
import { savedLoadout } from './equipment.js';
import { WEAPON_TYPES } from './weaponTypes.js';

// Bots que jogam como os jogadores do ranking. O servidor manda, sem os nomes, o que cada um fez na season
// (`playstyles` em server/server.py): as montagens que levou (arma, peças da arma, bagageiro, melhorias e peças do carro,
// com quantas corridas cada uma) e o jeito de jogar (pontaria, tiros, abates e mortes por corrida, parte dos abates para
// trás e na pancada, armadilhas, tempo na liderança e o abate mais longo).
// Cada bot imita um deles: leva uma montagem que ele levou (sorteada pelo quanto ele a usa), segue o estilo de
// botStyles.js que mais combina com a arma e com o que ele faz, e ajusta esse estilo pelos números dele. Os de melhor
// desempenho (`priority`) são imitados com mais frequência.

// Retrato da season 2 para quando o servidor ainda não respondeu.
const SNAPSHOT = [
  {"weapons":{"deagle":63,"ak47":2},"builds":[{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"clear","height":"stock","tire":"street"},"trunk":{"dynamite":1,"oil":2,"spikes":1},"upgrades":{"ammo":5,"extinguisher":0,"life":5,"nitro":5},"weaponId":"deagle","weaponParts":{},"count":5},{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"clear","height":"stock","tire":"street"},"trunk":{"barrier":1,"dynamite":1,"oil":2,"shield":1,"spikes":1},"upgrades":{"ammo":5,"extinguisher":0,"life":5,"nitro":5},"weaponId":"deagle","weaponParts":{},"count":4},{"parts":{"bumper":"stock","core":"bastion","exhaust":"stock","glass":"clear","height":"stock","tire":"street"},"trunk":{"dynamite":1,"oil":1,"paint":1,"spikes":1},"upgrades":{"ammo":5,"extinguisher":0,"life":5,"nitro":5},"weaponId":"deagle","weaponParts":{},"count":4},{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"clear","height":"stock","tire":"street"},"trunk":{"dynamite":1,"oil":1,"spikes":1},"upgrades":{"ammo":5,"extinguisher":4,"life":5,"nitro":5},"weaponId":"deagle","weaponParts":{},"count":4}],"accuracy":0.53,"shots":38.6,"kills":2.45,"deaths":2.46,"back":0.428,"ram":0.013,"traps":8.43,"trapHit":0.568,"caught":5.78,"win":0.324,"lead":0.347,"reach":144,"score":0.673,"priority":true},
  {"weapons":{"deagle":10,"ak47":55},"builds":[{"parts":{"bumper":"hoodGuard","core":"thirst","exhaust":"armored","glass":"clear","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":0,"extinguisher":0,"life":5,"nitro":5},"weaponId":"ak47","weaponParts":{"barrel":"patrol","grip":"focus"},"count":21},{"parts":{"bumper":"hoodGuard","core":"none","exhaust":"armored","glass":"clear","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":0,"extinguisher":0,"life":5,"nitro":5},"weaponId":"ak47","weaponParts":{"barrel":"patrol","grip":"focus"},"count":5}],"accuracy":0.546,"shots":95.0,"kills":3.31,"deaths":2.17,"back":0.367,"ram":0.009,"traps":3.37,"trapHit":0.566,"caught":6.65,"win":0.309,"lead":0.252,"reach":161,"score":0.624,"priority":true},
  {"weapons":{"deagle":27,"p90":37,"ak47":2},"builds":[{"parts":{"bumper":"hoodGuard","core":"lastBreath","exhaust":"stock","glass":"impactGlass","height":"stock","tire":"street"},"trunk":{"dynamite":1,"oil":3},"upgrades":{"ammo":4,"extinguisher":0,"life":5,"nitro":0},"weaponId":"deagle","weaponParts":{"barrel":"hunt","magazine":"finalDrum"},"count":7},{"parts":{"bumper":"hoodGuard","core":"none","exhaust":"stock","glass":"clear","height":"stock","tire":"street"},"trunk":{"oil":3},"upgrades":{"ammo":5,"extinguisher":0,"life":5,"nitro":0},"weaponId":"m4a4","weaponParts":{"barrel":"patrol","grip":"focus"},"count":4},{"parts":{"bumper":"hoodGuard","core":"lastBreath","exhaust":"stock","glass":"impactGlass","height":"stock","tire":"street"},"trunk":{"dynamite":1,"shield":1},"upgrades":{"ammo":4,"extinguisher":0,"life":5,"nitro":0},"weaponId":"deagle","weaponParts":{"barrel":"hunt","magazine":"finalDrum"},"count":4},{"parts":{"bumper":"hoodGuard","core":"lastBreath","exhaust":"stock","glass":"impactGlass","height":"stock","tire":"street"},"trunk":{"dynamite":1,"oil":3},"upgrades":{"ammo":2,"extinguisher":0,"life":5,"nitro":2},"weaponId":"deagle","weaponParts":{"barrel":"hunt","magazine":"finalDrum"},"count":2}],"accuracy":0.547,"shots":113.9,"kills":3.27,"deaths":2.52,"back":0.454,"ram":0.019,"traps":7.89,"trapHit":0.545,"caught":6.91,"win":0.25,"lead":0.198,"reach":103,"score":0.585,"priority":true},
  {"weapons":{"aug":13,"awp":6,"r8":3,"p90":5,"ak47":1,"m4a4":1},"builds":[{"parts":{"bumper":"stock","core":"grudge","exhaust":"backfire","glass":"chase","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":5,"extinguisher":1,"life":5,"nitro":4},"weaponId":"p90","weaponParts":{},"count":5},{"parts":{"bumper":"stock","core":"grudge","exhaust":"backfire","glass":"chase","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":5,"extinguisher":1,"life":5,"nitro":3},"weaponId":"awp","weaponParts":{},"count":2},{"parts":{"bumper":"shove","core":"grudge","exhaust":"backfire","glass":"clear","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":4,"extinguisher":1,"life":5,"nitro":3},"weaponId":"awp","weaponParts":{},"count":1},{"parts":{"bumper":"stock","core":"grudge","exhaust":"backfire","glass":"chase","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":4,"extinguisher":1,"life":5,"nitro":3},"weaponId":"awp","weaponParts":{},"count":1}],"accuracy":0.492,"shots":99.6,"kills":2.45,"deaths":3.03,"back":0.169,"ram":0.056,"traps":2.72,"trapHit":0.532,"caught":9.31,"win":0.147,"lead":0.128,"reach":166,"score":0.502,"priority":false},
  {"weapons":{"aug":28,"deagle":1,"nova":1,"p90":1,"m249":7},"builds":[{"parts":{"bumper":"thorns","core":"martyr","exhaust":"afterburn","glass":"clear","height":"damper","tire":"blaze"},"trunk":{"cloak":2,"spikes":3},"upgrades":{"ammo":3,"extinguisher":0,"life":0,"nitro":1},"weaponId":"aug","weaponParts":{"grip":"focus"},"count":2},{"parts":{"bumper":"thorns","core":"martyr","exhaust":"afterburn","glass":"clear","height":"damper","tire":"blaze"},"trunk":{"cloak":1,"emp":1,"net":1,"spikes":1},"upgrades":{"ammo":2,"extinguisher":0,"life":0,"nitro":5},"weaponId":"m249","weaponParts":{},"count":2},{"parts":{"bumper":"stock","core":"grudge","exhaust":"afterburn","glass":"clear","height":"damper","tire":"blaze"},"trunk":{"cloak":1,"dynamite":4,"spikes":1},"upgrades":{"ammo":4,"extinguisher":0,"life":0,"nitro":0},"weaponId":"aug","weaponParts":{"grip":"focus","magazine":"mixed"},"count":2},{"parts":{"bumper":"thorns","core":"martyr","exhaust":"afterburn","glass":"clear","height":"damper","tire":"blaze"},"trunk":{"cloak":2,"net":1},"upgrades":{"ammo":5,"extinguisher":0,"life":0,"nitro":1},"weaponId":"m249","weaponParts":{},"count":1}],"accuracy":0.522,"shots":78.7,"kills":1.27,"deaths":2.48,"back":0.412,"ram":0.02,"traps":11.82,"trapHit":0.512,"caught":4.58,"win":0.061,"lead":0.07,"reach":74,"score":0.391,"priority":false},
  {"weapons":{"deagle":2,"nova":10,"ak47":12,"m4a4":1,"mag7":4},"builds":[{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"hunter","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":5,"extinguisher":3,"life":5,"nitro":5},"weaponId":"ak47","weaponParts":{},"count":5},{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"chase","height":"stock","tire":"street"},"trunk":{"dynamite":2,"oil":3,"spikes":3},"upgrades":{"ammo":1,"extinguisher":0,"life":3,"nitro":5},"weaponId":"ak47","weaponParts":{},"count":2},{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"chase","height":"stock","tire":"street"},"trunk":{"dynamite":1,"emp":1,"oil":2,"shield":1,"spikes":1},"upgrades":{"ammo":1,"extinguisher":1,"life":4,"nitro":5},"weaponId":"ak47","weaponParts":{},"count":2},{"parts":{"bumper":"stock","core":"none","exhaust":"stock","glass":"podium","height":"stock","tire":"street"},"trunk":{},"upgrades":{"ammo":5,"extinguisher":3,"life":5,"nitro":5},"weaponId":"ak47","weaponParts":{},"count":2}],"accuracy":0.387,"shots":40.4,"kills":0.76,"deaths":1.66,"back":0.182,"ram":0.045,"traps":2.17,"trapHit":0.302,"caught":13.14,"win":0.0,"lead":0.026,"reach":76,"score":0.065,"priority":false},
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
const TRAPPER_FROM = 6;                              // armadilhas por corrida a partir das quais o bot arma a pista como trapaceiro
const LEAD_BLOCK_SCALE = 2;                          // parte do tempo na liderança vira vontade de fechar quem vem atrás
const REACH_LIMITS = [95, 200];                      // até onde o bot troca tiro, pelo abate mais longo do jogador
const PRIORITY_RUN = 3;                              // a cada tantos bots imitando os melhores, um imita os outros

const clamp = (value, [low, high]) => Math.max(low, Math.min(high, value));

let live = null;
// Resposta do servidor (net/roomClient.js). Sem nenhuma montagem (lista vazia, ou servidor que ainda não foi reiniciado)
// fica o retrato.
export function setRankedPlaystyles(styles) {
  if (Array.isArray(styles) && styles.some(style => style.builds?.length)) live = styles;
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

function pickWeighted(entries, random) {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [value, weight] of entries) if ((roll -= weight) < 0) return value;
  return null;
}

// Montagem gravada, trazida para o jogo de hoje (ids que saíram viram o padrão).
function readBuild(build) {
  const weaponParts = { [build.weaponId]: build.weaponParts };
  const loadout = savedLoadout({ ...build, weaponParts });
  return { ...loadout, weapon: loadout.weaponId, weaponParts: loadout.weaponParts[loadout.weaponId] };
}

// Uma montagem do jogador; sem nenhuma gravada, a arma que ele mais usa com o resto do perfil do estilo.
function pickBuild(playstyle, random) {
  const build = pickWeighted((playstyle.builds ?? []).map(entry => [entry, entry.count ?? 1]), random);
  return build ? readBuild(build) : { weapon: pickWeighted([...weaponsOf(playstyle)], random) ?? 'deagle' };
}

// O estilo de botStyles.js que mais combina com a arma e com o que o jogador faz.
function styleFor(weaponId, playstyle) {
  const type = WEAPON_TYPES[weaponId];
  if (type.falloff) return 'brawler';
  if (weaponId === 'awp') return 'marksman';
  if (type.automatic && type.magazine >= 50) return 'tick';
  return playstyle.kills >= playstyle.deaths * 0.85 ? 'hunter' : 'vulture';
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
    block: clamp(Math.max(base.block, (playstyle.lead ?? 0) * LEAD_BLOCK_SCALE), [0, 1]),
    ...(playstyle.traps >= TRAPPER_FROM && { trapLane: true, curveTraps: true }),
    ...(playstyle.reach && { reach: clamp(playstyle.reach, REACH_LIMITS) }),
    ...(cautious && { shieldAt: Math.min(0.85, base.shieldAt + 0.1), escapeNitro: true }),
  };
}

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Um perfil de bot por vaga, cada um imitando um jogador do ranking: três dos melhores para cada um dos outros, em ordem
// embaralhada (com mais bots que jogadores, eles se repetem com outra montagem sorteada).
// `random`: no online, com semente, para todos chegarem ao mesmo resultado.
export function rankedProfiles(count, random = Math.random) {
  const list = playstyles();
  const best = shuffle(list.filter(entry => entry.priority), random), rest = shuffle(list.filter(entry => !entry.priority), random);
  let nextBest = 0, nextRest = 0;
  return Array.from({ length: count }, (_, i) => {
    const takeBest = !rest.length || (best.length > 0 && i % (PRIORITY_RUN + 1) < PRIORITY_RUN);
    const playstyle = takeBest ? best[nextBest++ % best.length] : rest[nextRest++ % rest.length];
    const build = pickBuild(playstyle, random);
    return profileFor(styleFor(build.weapon, playstyle), build, playstyle);
  });
}

// Perfil de um bot: a montagem `build` sobre o perfil de botStyles do mesmo estilo (que completa o que a montagem não
// traz), com o estilo ajustado pelo jogador imitado.
function profileFor(style, build, playstyle) {
  const base = OPPONENT_PROFILES.find(profile => profile.style === style) ?? OPPONENT_PROFILES[0];
  const weaponParts = build.weaponParts ?? (base.weapon === build.weapon ? base.weaponParts : {});
  return { ...base, ...build, style, weaponParts, playstyle, tweaks: playstyle ? tweaksFor(style, playstyle) : null };
}

// O mesmo bot com outra arma (sorteio de armas): usa a montagem que o jogador dele faz com essa arma; se não tem, troca
// só a arma e mantém o resto.
export function withWeapon(profile, weapon) {
  const playstyle = profile.playstyle;
  if (!playstyle) return { ...profile, weapon, weaponParts: {} };
  const own = playstyle.builds?.find(build => build.weaponId === weapon);
  const { trunk, upgrades, parts } = profile;
  return profileFor(styleFor(weapon, playstyle), own ? readBuild(own) : { trunk, upgrades, parts, weapon, weaponParts: {} }, playstyle);
}

// Arma que esse bot prefere numa mesa do sorteio: a dele, senão uma do mesmo tipo, senão qualquer uma.
export function preferredWeapon(profile, offer, random = Math.random) {
  if (offer.includes(profile.weapon)) return profile.weapon;
  const kind = id => (WEAPON_TYPES[id].falloff ? 'shotgun' : WEAPON_TYPES[id].automatic ? 'auto' : 'single');
  const alike = offer.filter(id => kind(id) === kind(profile.weapon));
  const pool = alike.length ? alike : offer;
  return pool[Math.floor(random() * pool.length)];
}
