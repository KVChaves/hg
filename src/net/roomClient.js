// Ligação com o servidor de salas. Guarda a lista de salas e a sala atual; o jogo se pendura nos callbacks.
// `?server=host:porta` na URL permite jogar em um servidor diferente do que entregou a página.

import { setChampions } from '../world/car/championItems.js';

const SERVER_ADDRESS = new URLSearchParams(location.search).get('server') ?? location.host;
const SERVER_ERRORS = {
  full: 'SALA CHEIA', in_progress: 'PARTIDA EM ANDAMENTO', banned: 'VOCE FOI EXPULSO DESTA SALA',
  no_room: 'SALA NAO ENCONTRADA', not_playing: 'A PARTIDA JA ACABOU', other_tab: 'VOCE JA ESTA NESTA SALA EM OUTRA ABA', need_racers: 'ADICIONE UM BOT PARA INICIAR', cannot_create: 'NAO FOI POSSIVEL CRIAR A SALA',
};
export const LEFT_REASONS = { kicked: 'VOCE FOI EXPULSO DA SALA', closed: 'O ADMIN ENCERROU A SALA', match_over: 'A PARTIDA QUE VOCE ASSISTIA ACABOU', lost: 'CONEXAO COM O SERVIDOR PERDIDA' };

export const ROOM_NAME_LENGTH = 20;

const CONFIG_KEY = 'halfgrip.roomConfig';            // a última configuração de sala do admin, para a próxima sala já nascer igual
const RESUME_ATTEMPTS = 20, RESUME_RETRY_MS = 1000, MAX_UNANSWERED_PINGS = 8, CHAT_KEEP = 30, PING_MS = 1000;
const readSavedConfig = () => {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY)) ?? {}; } catch { return {}; }
};
const saveConfig = config => {
  const kept = Object.fromEntries(Object.entries({ ...readSavedConfig(), ...config }).filter(([key]) => ['bots', 'races', 'backShots', 'weaponDraft', 'ranked', 'lives', 'killGoal', 'ammo', 'minutes'].includes(key)));
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(kept)); } catch { /* sem armazenamento: só não lembra */ }
};


// Duplicar a aba copia o `sessionStorage` (abrir uma aba nova, não), então a cópia tem a mesma identificação da original.
// O servidor usa isso para a cópia não entrar como um segundo piloto na sala em que a original está.
const TAB_KEY = 'halfgrip.tab';
function readTabId() {
  const fresh = Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('');   // `randomUUID` não existe em http na rede local
  try {
    const saved = sessionStorage.getItem(TAB_KEY);
    if (saved) return saved;
    sessionStorage.setItem(TAB_KEY, fresh);
  } catch { /* sem armazenamento: não há como reconhecer a cópia */ }
  return fresh;
}

export function createRoomClient() {
  const tabId = readTabId();
  let socket = null, resumeLeft = 0, unanswered = 0;   // tentativas que restam para retomar a vaga; pings sem resposta
  const waiting = [];                                // pedidos à espera da conexão (rodam no `welcome`)

  const client = {
    status: 'offline', id: null, rooms: [], room: null, watching: false, notice: '', ranking: null, liveRanking: null, rankingWeeks: [], season: null, champions: null, history: null, historyPlayers: [], matchRaces: null, stats: null, statsPlayers: null, records: null, token: null, chat: [],
    playstyles: null,                                // como jogam os jogadores do ranking, para os bots imitarem (game/rankedPlay.js)
    online: null,                                    // jogadores conectados ao servidor (contando este); nulo sem conexão
    ping: null,                                      // ida e volta até o servidor em ms; nulo sem conexão
    onStarted: () => {}, onEnded: () => {}, onGame: () => {}, onOffer: () => {}, onRecordsBroken: () => {}, onWatch: () => {}, onRoomChange: () => {}, onLeft: () => {},
    connect, setName, requestProfile, saveProfile, create, join, watch, leave, kick, configure, start, endRace, endMatch, requestRanking, requestLiveRanking, requestHistory, requestMatch, requestStats, requestRecords, requestPlaystyles, sendCombat, requestMapBest, sendCar, sendLoadout, sendChat, relay, requestOffer,
    get isAdmin() { return client.room?.hostId === client.id; },
  };

  const send = message => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

  const HANDLERS = {
    welcome(message) {
      if (resumeLeft) return;                        // reconectando: o servidor devolve o id antigo em `resumed`
      client.id = message.id;
      client.token = message.token;
      client.status = 'online';
      client.notice = '';
      waiting.splice(0).forEach(callback => callback());
    },
    rooms(message) { client.rooms = message.rooms; },
    online(message) { client.online = message.count; },
    pong(message) { client.ping = Math.round(performance.now() - message.s); },
    ranking(message) {
      if (message.live) {                            // o da tecla ': não mexe no filtro escolhido no menu
        client.liveRanking = message.players;
        client.season = message.season ?? null;
        return;
      }
      client.ranking = message.players;
      client.rankingWeeks = message.weeks ?? [];
      client.season = message.season ?? null;
      client.champions = message.champions ?? [];
      HANDLERS.champions(message);
    },
    champions(message) {                             // quem venceu cada season: libera os itens de campeão
      setChampions(message.champions ?? []);
      client.onChampions?.();
    },
    history(message) {
      if (message.match) client.matchRaces = message.races;
      else { client.history = message.races; client.historyPlayers = message.players ?? []; }
    },
    chat(message) {
      client.chat = [...client.chat, { name: message.name, text: message.text, at: performance.now() }].slice(-CHAT_KEEP);   // `at`: quando chegou, para a mensagem sumir da tela sozinha
      client.onChat?.(message);
    },
    chatlog(message) { client.chat = message.lines.slice(-CHAT_KEEP); },
    resumed(message) {
      resumeLeft = 0;
      client.id = message.id;
      client.status = 'online';
      client.room = message.room;
      client.chat = (message.chat ?? []).slice(-CHAT_KEEP);
      client.onRoomChange(message.room);
    },
    resume_failed() { giveUp(); },
    stats(message) { client.statsPlayers = message.players; client.stats = message.stats; },
    records(message) { client.records = message; },
    playstyles(message) { client.playstyles = message.styles; },
    profile(message) { client.onProfile?.(message); },     // dados de garagem do nome (net/profileSync.js)
    mapbest(message) { client.mapBest = message; },
    room(message) {
      const created = client.room === null && message.room.hostId === client.id;
      client.room = message.room;
      if (created) send({ t: 'config', ...readSavedConfig() });     // sala nova do admin nasce com a última configuração
      client.notice = '';
      client.onRoomChange(message.room);
    },
    watching(message) {                              // assistindo: a sala entra em `room`, mas não somos um dos pilotos
      client.room = message.room;
      client.watching = true;
      client.notice = '';
      client.onWatch(message.room, message);
    },
    started(message) {
      client.room = message.room;
      client.onStarted(message.room);
    },
    ended(message) {
      client.room = message.room;
      client.onEnded(message.room);
    },
    left(message) {
      client.room = null;
      client.notice = LEFT_REASONS[message.reason] ?? '';
      client.onLeft(message.reason);
    },
    error(message) { client.notice = SERVER_ERRORS[message.code] ?? 'ERRO NO SERVIDOR'; },
    offer(message) { client.onOffer(message.candidates); },
    records_broken(message) { client.onRecordsBroken(message.items ?? []); },
    g(message) { client.onGame(message.from, message.d); },
  };

  // Cada pedido feito antes da conexão abrir espera na fila: o menu pede ranking e histórico juntos.
  function connect(onWelcome) {
    if (client.status === 'online' && socket?.readyState === WebSocket.OPEN) { onWelcome?.(); return; }
    if (onWelcome) waiting.push(onWelcome);
    if (socket && socket.readyState <= WebSocket.OPEN) return;
    client.status = resumeLeft ? 'reconnecting' : 'connecting';
    socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${SERVER_ADDRESS}/ws`);
    socket.onopen = () => {
      send({ t: 'hello', tab: tabId });               // antes de qualquer pedido de sala
      if (resumeLeft) send({ t: 'resume', token: client.token });
    };
    socket.onmessage = event => {
      unanswered = 0;
      const message = JSON.parse(event.data);
      HANDLERS[message.t]?.(message);
    };
    socket.onclose = () => {
      if (resumeLeft) { retryResume(); return; }
      const wasInRoom = client.room !== null, everConnected = client.status === 'online' || client.status === 'reconnecting';
      if (wasInRoom && client.token) {                // a conexão caiu dentro de uma sala: o servidor guarda a vaga por alguns segundos
        resumeLeft = RESUME_ATTEMPTS + 1;
        client.status = 'reconnecting';
        retryResume();
        return;
      }
      client.status = 'offline';
      client.online = null;
      client.room = null;
      client.rooms = [];
      client.notice = everConnected ? LEFT_REASONS.lost : 'SERVIDOR NAO ENCONTRADO. ABRA O JOGO PELO RUN.SH';
      if (wasInRoom) client.onLeft('lost');
    };
  }

  setInterval(() => {
    if (client.status !== 'online') { client.ping = null; unanswered = 0; return; }
    // Conexão morta sem aviso (o celular trocou de rede): o `close` pode demorar minutos, então não se espera por ele.
    // Conta pings, e não tempo, porque a aba parada em segundo plano também para de mandá-los.
    if (unanswered >= MAX_UNANSWERED_PINGS) {
      const dead = socket, closed = dead.onclose;
      unanswered = 0;
      dead.onclose = dead.onmessage = null;
      dead.close();
      closed();
      return;
    }
    unanswered++;
    send({ t: 'ping', s: performance.now() });
  }, PING_MS);

  // Conta tentativas, e não o relógio: a página congelada pelo celular não gasta o prazo; se a vaga já caiu, o servidor avisa.
  function retryResume() {
    if (--resumeLeft <= 0) { giveUp(); return; }
    setTimeout(() => { if (resumeLeft) connect(); }, RESUME_RETRY_MS);
  }

  function giveUp() {
    resumeLeft = 0;
    const wasInRoom = client.room !== null;
    client.status = 'offline';
    client.online = null;
    client.room = null;
    client.rooms = [];
    client.notice = LEFT_REASONS.lost;
    socket?.close();
    if (wasInRoom) client.onLeft('lost');
  }

  function setName(name) { send({ t: 'name', name }); }
  function requestProfile(name) { send({ t: 'profile', name }); }
  function saveProfile(name, data) { send({ t: 'profile_save', name, data }); }
  // Sem nome, o servidor chama a sala de "Sala de <admin>".
  // `mode`: 'race' (corrida) ou 'arena' (Coliseu); não muda depois.
  function create(name = '', mode = 'race') { client.notice = ''; send({ t: 'create', name, mode }); }
  function join(room) { client.notice = ''; send({ t: 'join', room }); }
  function watch(room) { client.notice = ''; send({ t: 'watch', room }); }
  function leave() { send({ t: 'leave' }); client.room = null; }
  function kick(id) { send({ t: 'kick', id }); }
  function configure(config) { saveConfig(config); send({ t: 'config', ...config }); }
  function start() { send({ t: 'start' }); }
  // Uma corrida terminou: `results` lista todos os pilotos (humanos e bots) na ordem de chegada.
  function endRace(biome, results) { send({ t: 'race', biome, results }); }
  // Fim da partida: só devolve a sala ao lobby; o ranking é gravado ao fim de cada corrida.
  function endMatch() { send({ t: 'end' }); }
  // `week` é a segunda-feira ("AAAA-MM-DD") de uma semana. Sem ela vale `season`: um número, 'all' (geral) ou nada (a atual).
  function requestRanking(week = '', season = null) { client.ranking = null; connect(() => send({ t: 'ranking', week, season })); }
  // A season atual, para a tecla ': o retrato anterior fica na tela até o novo chegar.
  function requestLiveRanking() { connect(() => send({ t: 'ranking', live: true })); }
  function sendCombat(stats) { send({ t: 'combat', stats }); }
  // O carro atual do jogador: o servidor usa se ele for campeão de uma season que ficou sem a imagem do carro.
  // O melhor do mapa, mostrado na largada; sem servidor a corrida só começa sem o aviso.
  function requestMapBest(biome) { client.mapBest = null; send({ t: 'mapbest', biome }); }
  function sendCar(car) { send({ t: 'car', car }); }
  // Tudo o que o piloto escolheu para a corrida: o servidor só guarda (não repassa a ninguém).
  function sendLoadout(loadout) { send({ t: 'loadout', loadout }); }
  function requestStats(player = '', season = null) { client.stats = null; connect(() => send({ t: 'stats', player, season })); }
  function requestRecords(season = null) { client.records = null; connect(() => send({ t: 'records', season })); }
  function requestPlaystyles() { connect(() => send({ t: 'playstyles' })); }
  function requestHistory(player = '', season = null) { client.history = null; connect(() => send({ t: 'history', player, season })); }
  function requestMatch(match) { client.matchRaces = null; connect(() => send({ t: 'history', match })); }
  function sendChat(text) { send({ t: 'chat', text }); }
  // Admin: mapas da próxima votação; a resposta chega em `onOffer`.
  function requestOffer(biomes, played, leader) { send({ t: 'offer', biomes, played, leader }); }
  // Mensagem do jogo para a sala toda ou, com `to`, para um jogador só.
  function relay(data, to) { send({ t: 'g', d: data, ...(to ? { to } : {}) }); }

  return client;
}
