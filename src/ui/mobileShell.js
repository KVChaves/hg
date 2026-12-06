import { TOUCH } from '../core/touchMode.js';

// Tela do celular: paisagem, tela cheia e pausa quando o jogo sai da vista. No iPhone o navegador não tem tela cheia:
// ela vem de "Adicionar à Tela de Início" (manifest.json e as metas de index.html).

export function setupMobileShell({ onHidden }) {
  if (!TOUCH) return;
  document.body.classList.add('touch');

  const portrait = matchMedia('(orientation: portrait)');
  const lockLandscape = () => screen.orientation?.lock?.('landscape').catch(() => {});
  // O navegador só aceita tela cheia dentro de um toque; se o jogador sair dela, o próximo toque num menu volta.
  addEventListener('touchend', () => {
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    root.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape).catch(() => {});
  });

  portrait.addEventListener('change', () => { if (portrait.matches) onHidden(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) onHidden(); });
}
