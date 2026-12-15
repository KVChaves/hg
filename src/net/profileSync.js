import { DEFAULT_NAME } from '../game/playerProfile.js';

// Dados de garagem guardados no servidor pelo nome do piloto: quem entra com o mesmo nome em outro computador recebe de
// volta o carro, a arma, as peças e as compras. O que o navegador guarda no localStorage vai e volta como texto, sem o
// jogo precisar saber de cada módulo.
//
// Ao conectar (e a cada troca de nome) o jogo pede os dados do nome. Se o servidor tem dados diferentes dos deste
// navegador, os dele vencem: são gravados no localStorage e a página recarrega uma vez para o jogo ler tudo de novo.
// Se não tem nenhum, vale o que este navegador tem. Dali em diante, cada mudança é enviada ao servidor.
// Com o nome padrão não há sincronia: muita gente usa o mesmo e os dados se misturariam.

const KEYS = ['halfgrip.equipment', 'halfgrip.car', 'halfgrip.loadout', 'halfgrip.weapons', 'halfgrip.savedCars'];
const ADOPTED_KEY = 'halfgrip.profileAdopted';       // sessionStorage: o nome cujos dados já foram trazidos nesta aba (evita recarregar em laço)
const POLL_MS = 1000, PUSH_MS = 4000, MAX_BYTES = 58000;   // o servidor recusa quadros acima de 64 KB

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };

function snapshot() {
  const data = {};
  for (const key of KEYS) {
    const value = read(key);
    if (value !== null) data[key] = value;
  }
  return data;
}
const sameData = (a, b) => KEYS.every(key => (a[key] ?? null) === (b[key] ?? null));

export function createProfileSync({ net, getName }) {
  let asked = null, ready = false, lastSent = null, nextPush = 0;
  const pulled = new Set();                          // nomes cujos dados já foram pedidos nesta sessão: só o primeiro pedido pode trazer dados para cá

  function adopt(data, nameKey) {
    try {
      for (const key of KEYS) {
        if (typeof data[key] === 'string') localStorage.setItem(key, data[key]);
        else localStorage.removeItem(key);
      }
      sessionStorage.setItem(ADOPTED_KEY, nameKey);
    } catch { return false; }
    location.reload();
    return true;
  }

  function onProfile(message) {
    const name = getName();
    if (typeof message.name !== 'string' || message.name.toLowerCase() !== name.toLowerCase()) return;   // resposta de um nome que já mudou
    const nameKey = name.toLowerCase(), local = snapshot(), first = !pulled.has(nameKey);
    pulled.add(nameKey);
    ready = true;
    const server = message.data && typeof message.data === 'object' ? message.data : null;
    if (server && !sameData(server, local)) {
      let adoptedBefore = null;
      try { adoptedBefore = sessionStorage.getItem(ADOPTED_KEY); } catch { /* sem armazenamento: arrisca recarregar uma vez */ }
      if (first && adoptedBefore !== nameKey) adopt(server, nameKey);   // recarrega a página; no resto, o que está aqui é o mais novo e segue para o servidor
      return;                                        // já sincronizado nesta sessão: o que está aqui é o mais novo e segue para o servidor
    }
    if (server) lastSent = JSON.stringify(local);    // iguais: não precisa reenviar
  }

  setInterval(() => {
    const name = getName();
    if (net.status !== 'online' || name === DEFAULT_NAME) { asked = null; ready = false; return; }
    const key = `${net.id}:${name}`;
    if (asked !== key) {                             // conexão nova ou nome novo: busca os dados deste nome
      asked = key;
      ready = false;
      lastSent = null;
      net.requestProfile(name);
      return;
    }
    if (!ready || performance.now() < nextPush) return;
    nextPush = performance.now() + PUSH_MS;
    const data = snapshot(), text = JSON.stringify(data);
    if (text === lastSent || !Object.keys(data).length || text.length > MAX_BYTES) return;
    lastSent = text;
    net.saveProfile(name, data);
  }, POLL_MS);

  return { onProfile };
}
