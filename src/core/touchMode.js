// Jogo por toque (celular e tablet): decidido uma vez, ao carregar a página. `?touch=1` força e `?touch=0` desliga.

const forced = new URLSearchParams(location.search).get('touch');

export const TOUCH = forced !== null ? forced !== '0' : navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
