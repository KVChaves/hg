import { drawOffer, draftResultTime, resolveDraft } from './weaponDraft.js';
import { preferredWeapon } from './rankedPlay.js';
import { BIOMES, voteCandidates } from '../world/biomes/index.js';

// Votação do próximo mapa e sorteio de armas no singleplayer, com as mesmas regras e telas do multiplayer
// (net/onlineMatch.js), só que tudo decidido aqui.
// - Votação: três mapas ainda não oferecidos (voteCandidates); quem vota é o jogador (bot não vota, como online). Da segunda corrida em
//   diante ele é o humano mais bem colocado, então também pode excluir um mapa. Sem voto no fim do tempo, sorteia.
// - Sorteio: a mesa tem uma arma por piloto e os bots também disputam (online eles ficam com a arma deles porque a
//   mesa é só dos humanos; aqui, sozinho, o jogador não teria com quem disputar). Cada bot aponta para a arma que
//   combina com o jeito dele (rankedPlay.js), com uma pausa curta, e as disputas vão para o pedra, papel e tesoura.

export const ME = 'me';                              // id do jogador nas telas de votação e sorteio
const VOTE_TIME = 10, VETO_TIME = 4, VOTE_RESULT_TIME = 1.8, VOTE_CHOICES = 3;
const DRAFT_SETTLE = 1.5, BOT_PICK_DELAY = [0.6, 2.6];

const between = ([low, high]) => low + Math.random() * (high - low);

// `bots()`: os bots da partida, cada um com `netId`, `name` e `profile`. `names()`: Map id -> nome de todos.
export function createSoloRounds({ voteScreen, draftScreen, bots, names }) {
  let vote = null, draft = null;
  const rounds = { castVote, castVeto, pickWeapon, update, get isBusy() { return Boolean(vote || draft); } };

  // `played`: mapas já jogados. `veto`: o jogador pode excluir um mapa. Devolve o escolhido em `onDone(id)`.
  function startVote({ played, number, total, veto, onDone }) {
    const candidates = voteCandidates(played, VOTE_CHOICES);
    if (candidates.length <= 1) { onDone(candidates[0]?.id ?? null); return; }
    const canVeto = veto && candidates.length >= VOTE_CHOICES;
    const seconds = VOTE_TIME + (canVeto ? VETO_TIME : 0);
    vote = { candidates: candidates.map(biome => biome.id), choice: null, excluded: null, timeLeft: seconds, result: null, resultLeft: 0, onDone };
    voteScreen.open({ candidates, played, number, total, seconds, myId: ME, veto: canVeto ? ME : null, vetoName: names().get(ME) ?? '' });
    voteScreen.setTime(seconds);
    showVotes();
  }

  const showVotes = () => voteScreen.setVotes(new Map(vote.choice ? [[ME, vote.choice]] : []), names());

  function castVote(biomeId) {
    if (!vote || vote.result || biomeId === vote.excluded || !vote.candidates.includes(biomeId)) return;
    vote.choice = biomeId;
    showVotes();
    resolveVote();                                   // o único humano já votou: como online, a votação fecha na hora
  }

  function castVeto(biomeId) {
    if (!vote || vote.result || vote.excluded || !vote.candidates.includes(biomeId)) return;
    vote.excluded = biomeId;
    if (vote.choice === biomeId) vote.choice = null;
    voteScreen.setExcluded(biomeId);
    showVotes();
  }

  function resolveVote() {
    const open = vote.candidates.filter(id => id !== vote.excluded);
    vote.result = vote.choice ?? open[Math.floor(Math.random() * open.length)];
    vote.resultLeft = VOTE_RESULT_TIME;
    voteScreen.showResult(vote.result);
  }

  function tickVote(dt) {
    if (!vote) return;
    if (!vote.result) {
      vote.timeLeft = Math.max(0, vote.timeLeft - dt);
      voteScreen.setTime(vote.timeLeft);
      if (vote.timeLeft <= 0) resolveVote();
      return;
    }
    if ((vote.resultLeft -= dt) > 0) return;
    const { result, onDone } = vote;
    vote = null;
    voteScreen.close();
    onDone(result);
  }

  // `cycle`: { seen, last } do ciclo de armas da partida (atualizado aqui). `priority`: { leader, killer }, ids de quem
  // passa direto no mata-mata. Devolve em `onDone(assigned)` a arma de cada id.
  function startDraft({ number, total, cycle, priority = {}, onDone }) {
    const players = [ME, ...bots().map(bot => bot.netId)];
    const { offer, seen } = drawOffer(cycle.seen, players.length, cycle.last);
    Object.assign(cycle, { seen, last: [...offer] });
    draft = { offer, players, priority, round: 1, taken: {}, picks: new Map(), botTimers: new Map(), settle: null, result: null, resultLeft: 0, onDone };
    draftScreen.open({ offer, players, names: names(), myId: ME, number, total, priority });
    beginDraftRound();
  }

  const freeWeapons = () => draft.offer.filter(id => !Object.values(draft.taken).includes(id));
  const stillChoosing = () => draft.players.filter(id => !(id in draft.taken));
  const showPicks = () => draftScreen.setPicks(draft.picks, names());

  function beginDraftRound() {
    draft.picks = new Map();
    draft.settle = null;
    draft.result = null;
    draft.botTimers = new Map(stillChoosing().filter(id => id !== ME).map(id => [id, between(BOT_PICK_DELAY)]));
    draftScreen.nextRound(draft.round, draft.taken);
    showPicks();
  }

  function pickWeapon(weaponId) {
    if (!draft || draft.result || ME in draft.taken || !freeWeapons().includes(weaponId)) return;
    draft.picks.set(ME, weaponId);
    draft.settle = null;                             // mudou de ideia: a espera recomeça
    showPicks();
  }

  function tickDraft(dt) {
    if (!draft) return;
    if (!draft.result) {
      for (const [id, left] of draft.botTimers) {
        if (left - dt > 0) { draft.botTimers.set(id, left - dt); continue; }
        draft.botTimers.delete(id);
        const bot = bots().find(candidate => candidate.netId === id);
        if (bot) draft.picks.set(id, preferredWeapon(bot.profile, freeWeapons()));
        showPicks();
      }
      const everyone = stillChoosing().every(id => draft.picks.has(id));
      draft.settle = everyone ? (draft.settle ?? DRAFT_SETTLE) - dt : null;
      if (everyone && draft.settle <= 0) revealDraft();
      return;
    }
    draft.resultLeft -= dt;
    draftScreen.setElapsed(draft.resultTime - Math.max(0, draft.resultLeft));
    if (draft.resultLeft > 0) return;
    draft.taken = { ...draft.taken, ...draft.result.assigned };
    if (stillChoosing().length) {                    // quem perdeu aponta de novo entre as que sobraram
      draft.round++;
      beginDraftRound();
      return;
    }
    const { taken, onDone } = draft;
    draft = null;
    draftScreen.close();
    onDone(taken);
  }

  function revealDraft() {
    const players = stillChoosing(), result = resolveDraft({ offer: freeWeapons(), players, picks: draft.picks, priority: draft.priority });
    draft.result = result;
    draft.resultTime = draft.resultLeft = draftResultTime(result.duels);
    draftScreen.setNames(names());
    draftScreen.showResult({ assigned: result.assigned, duels: result.duels, picks: new Map([...draft.picks].filter(([id]) => players.includes(id))) });
    draftScreen.setElapsed(0);
  }

  function update(dt) {
    tickVote(dt);
    tickDraft(dt);
  }

  rounds.startVote = startVote;
  rounds.startDraft = startDraft;
  return rounds;
}

export const biomeById = id => BIOMES.find(biome => biome.id === id) ?? null;
