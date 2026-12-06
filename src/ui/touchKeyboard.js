import { TOUCH } from '../core/touchMode.js';

// Teclado virtual do celular: ele só abre para um campo HTML de verdade. O campo fica numa barra no alto da tela, porque o
// teclado cobre a metade de baixo do jogo; as telas continuam desenhando o texto e recebem cada mudança por aqui.

let bar = null, field = null, owner = null;

function build() {
  bar = document.createElement('div');
  bar.id = 'keyboard-bar';
  bar.hidden = true;
  field = document.createElement('input');
  Object.assign(field, { type: 'text', autocomplete: 'off', spellcheck: false, enterKeyHint: 'send' });
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('autocapitalize', 'off');
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';
  bar.append(field, ok);
  document.body.append(bar);

  field.addEventListener('input', () => owner?.onChange(field.value));
  field.addEventListener('keydown', e => {
    e.stopPropagation();                             // nada digitado aqui comanda o jogo
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    enter();
  });
  field.addEventListener('blur', () => {
    const current = owner;
    if (!current) return;
    hide();
    current.onDismiss?.();
  });
  ok.addEventListener('pointerdown', e => e.preventDefault());   // sem tirar o foco do campo antes do clique
  ok.addEventListener('click', e => { e.stopPropagation(); enter(); });
}

function enter() {
  const current = owner;
  if (!current) return;
  const next = current.onEnter();                    // texto para continuar digitando (chat), ou nada para fechar
  if (typeof next === 'string') field.value = next;
  else closeKeyboard(current.token);
}

function hide() {
  owner = null;
  bar.hidden = true;
}

// Precisa ser chamado dentro do toque do jogador, senão o navegador não abre o teclado.
// `token` identifica quem abriu; `isAlive` diz se o campo do jogo ainda está aberto.
export function openKeyboard({ token, value, maxLength, onChange, onEnter, onDismiss, isAlive = () => true }) {
  if (!TOUCH) return;
  if (!bar) build();
  owner = { token, onChange, onEnter, onDismiss, isAlive };
  field.maxLength = maxLength;
  field.value = value;
  bar.hidden = false;
  field.focus();
}

export function closeKeyboard(token) {
  if (!owner || owner.token !== token) return;
  hide();
  field.blur();
}

export const isFromKeyboard = event => field !== null && event.target === field;

// Uma vez por quadro: se a tela fechou o campo (tempo esgotado, partida começou), o teclado some junto.
export function updateKeyboard() {
  if (owner && !owner.isAlive()) closeKeyboard(owner.token);
}
