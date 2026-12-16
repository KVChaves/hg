// Torneios ocupam um número de season no servidor (ranking, histórico e campeão próprios), mas aparecem com nome próprio
// e não contam na numeração das seasons. A mesma lista, com as datas, está em server/server.py (EVENTS).
const EVENTS = { 3: 'TORNEIO DE NATAL' };

export const isEvent = number => number in EVENTS;
export const seasonName = number => EVENTS[number] ?? `SEASON ${number - Object.keys(EVENTS).filter(event => event < number).length}`;
