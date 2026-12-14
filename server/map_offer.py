"""Escolha dos mapas da votação do multiplayer. Regras, na ordem em que valem:
1. Mapa já corrido na partida não volta nela.
2. Nenhum mapa é oferecido de novo antes de todos terem sido oferecidos.
3. Saem primeiro os menos corridos na season atual.
4. No empate, aquele em que o líder da partida tem o menor aproveitamento (sem corrida no mapa conta como zero).
O que sobrar de empate é sorteado."""
import random


def season_counts(races):
    """Quantas vezes cada mapa foi corrido nas corridas dadas."""
    counts = {}
    for race in races:
        counts[race.get("biome")] = counts.get(race.get("biome"), 0) + 1
    return counts


def map_ratings(races, name):
    """Aproveitamento (0 a 1) de `name` em cada mapa, com a mesma conta das estatísticas: 1 é vencer, 0 é chegar em último."""
    wanted, scores = str(name or "").casefold(), {}
    for race in races:
        racers = race.get("racers", [])
        me = next((r for r in racers if r.get("human") and str(r.get("name", "")).casefold() == wanted), None)
        if me and len(racers) > 1:
            scores.setdefault(race.get("biome"), []).append((len(racers) - me["position"]) / (len(racers) - 1))
    return {biome: sum(values) / len(values) for biome, values in scores.items()}


def choose_maps(biomes, offered, played, counts, ratings, count=3):
    """Devolve (opções, mapas já oferecidos na rodada). `offered`: os da rodada até aqui; `played`: os da partida."""
    available = [biome for biome in biomes if biome not in played] or list(biomes)

    def ordered(options):
        return sorted(options, key=lambda biome: (counts.get(biome, 0), ratings.get(biome, 0), random.random()))

    picked = ordered(biome for biome in available if biome not in offered)[:count]
    extra = ordered(biome for biome in available if biome not in picked)[:count - len(picked)]
    if extra and set(biomes) <= set(offered) | set(picked):      # todos já saíram: os que completam abrem a rodada nova
        return picked + extra, extra
    # Se o que falta oferecer já foi corrido nesta partida, completa sem fechar a rodada.
    return picked + extra, list(dict.fromkeys([*offered, *picked, *extra]))
