#!/usr/bin/env python3
"""Servidor do CTI Racers: entrega os arquivos do jogo e cuida das salas do multiplayer.

Só usa a biblioteca padrão do Python. O servidor conhece salas e jogadores; a corrida em si é simulada
nos navegadores, e ele apenas repassa as mensagens entre quem está na mesma sala.

Uso: python3 server/server.py [porta] [--host ENDERECO]
"""
import asyncio
import collections
import calendar
import copy
import datetime
import math
import base64
import hashlib
import json
import mimetypes
import re
import secrets
import shutil
import socket
import struct
import sys
import time
import unicodedata
from pathlib import Path
from urllib.parse import unquote, urlsplit

from awards import LATE_TITLES, SINGLE_RACE, TITLE_IDS, RecordBook, career_records, race_records, season_titles, track_records
from map_offer import choose_maps, map_ratings, season_counts

ROOT = Path(__file__).resolve().parent.parent
RANKING_FILE = Path(__file__).resolve().parent / "ranking_v2.json"        # ranking da season 1: desempenho por corrida
SEASONS_FILE = Path(__file__).resolve().parent / "seasons.json"   # season atual, dias jogados, carros usados nela e os campeões
SEASON_DAYS = 7                                     # dias jogados (com corrida rankeada) que uma season dura
# Torneios: ocupam um número de season, mas têm datas fechadas em vez de dias jogados. Os nomes estão em src/game/seasonNames.js.
EVENTS = {3: {"start": "2026-12-16", "end": "2026-12-18"}}
MAX_CAR_BYTES = 2000
MAX_LOADOUT_BYTES = 8000
LEGACY_RANKING_FILE = Path(__file__).resolve().parent / "ranking.json"    # ranking antigo (medalhas): congelado, só leitura
OFFERS_FILE = Path(__file__).resolve().parent / "offered_maps.json"   # mapas já oferecidos em votação na rodada da season
HISTORY_FILE = Path(__file__).resolve().parent / "history.jsonl"   # uma linha por corrida disputada, só acrescenta
LOADOUTS_FILE = Path(__file__).resolve().parent / "loadouts.jsonl"   # o que cada piloto escolheu em cada corrida; os bots imitam
VOTES_FILE = LOADOUTS_FILE.with_name("votes.jsonl")                 # votações de mapa e sorteios de armas; o jogo não lê
LEADER_DAYS_FILE = Path(__file__).resolve().parent / "leader_days.json"   # contagem oculta: dia -> quem ficou em 1º do ranking
RECORDS_FILE = Path(__file__).resolve().parent / "records.json"   # melhores marcas numa única corrida
PROFILES_FILE = Path(__file__).resolve().parent / "profiles.json"   # carros, armas e compras de cada jogador, por nome (casefold)
PROFILE_KEYS = frozenset({"halfgrip.equipment", "halfgrip.car", "halfgrip.loadout", "halfgrip.weapons", "halfgrip.savedCars"})   # o que o navegador guarda e o servidor devolve
MAX_PROFILE_BYTES = 60_000                  # cabe no quadro de rede (MAX_FRAME_BYTES)
PROFILE_SAVE_WAIT = 1.5                  # segundos mínimos entre dois salvamentos do mesmo cliente
RANKING_LIMIT = 50
COMBAT_COUNTS = ("kills", "backKills", "deaths", "shots", "hits", "trapsPlaced", "trapsScored", "caught")   # contadores da mensagem `combat`
# Campos da página COMBATE no ranking; "kills" do combate vira "combatKills" e soma também no "kills" da aba GERAL.
COMBAT_FIELDS = {"combatRaces": 0, "combatKills": 0, "backKills": 0, "deaths": 0, "shots": 0, "hits": 0, "trapsPlaced": 0, "trapsScored": 0, "caught": 0,
                 "killStreak": 0, "longestKill": 0, "damage": 0, "damageRaces": 0, "qualityKills": 0.0, "victims": dict, "killers": dict, "causes": dict, "weapons": dict, "leadRaces": 0, "leadTime": 0.0, "leadLost": 0, "leadRaceTime": 0.0}
KILL_CAUSES = ("shot", "ram", "fire", "splash", "other")
COMBAT_RECORDS = ("killStreak", "longestKill")     # recordes de uma corrida: guardam o maior valor, não somam
QUALITY_MIN_MATCHES = 10                           # partidas na season para a nota de um jogador pesar o abate dele; antes disso o abate vale 1
QUALITY_WEIGHT_MIN, QUALITY_WEIGHT_SPAN = 0.5, 1.0   # peso do abate = 0,5 (nota 0) a 1,5 (nota 100); a nota média (50) pesa 1
RECORD_LOWER_WINS = ("finishHealth", "closest")   # recordes em que a menor marca é a melhor; nos outros vale a maior
# Recordes que valem um aviso: marcas feitas de uma vez (uma corrida, uma sequência, um dia, uma partida, uma chegada). Os da
# season (abates, vitórias, mira...), o MVP, o desempenho e as seasons vencidas são totais que andam a cada corrida (o líder
# "quebraria" a própria marca o tempo todo), então só aparecem na aba RECORDES.
RECORD_ANNOUNCED = frozenset(record for record, _ in SINGLE_RACE) | {"winStreak", "podiumStreak", "dayWins", "matchWins", "closest", "widest"}
RECORD_PRECISION = {"mvpScore": 1, "rating": 1, "seasonKd": 2, "drift": 2, "air": 2, "closest": 2, "widest": 2, "finishHealth": 2}   # casas que o jogo mostra: só passar disso não quebra recorde
MAX_KILL_DISTANCE = 500                            # metros; folga sobre o maior alcance de arma
RACE_MARKS = {"drift": 600, "air": 60, "topSpeed": 600, "finishHealth": 1}   # marcas só do livro dos recordes e o teto de cada
MAX_COMBAT_COUNT = 5000                            # teto de qualquer contador numa corrida
MAX_DAMAGE = 100_000                               # teto do dano causado numa corrida
MIN_MAP_RACES = 2                                  # corridas num mapa para ele valer como melhor/pior; se nenhum tiver, vale qualquer um
RIVALS_SHOWN = 6
COMBAT_TOP = 3                                     # vítimas e carrascos mostrados
MIN_RANKED_RACES = 5                                # corridas rankeadas para ganhar posição; antes disso o jogador aparece sem posição
MEDAL_POINTS = {"gold": 3, "silver": 1.5, "bronze": 1}   # só o ranking antigo (medalhas) usa
PUBLIC_ENTRIES = {"index.html", "manifest.json", "css", "src", "vendor", "assets"}   # o resto do projeto não é servido

WEBSOCKET_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_HEADER_BYTES = 8192
MAX_FRAME_BYTES = 64 * 1024
MAX_MESSAGES_PER_SECOND = 200
SEND_QUEUE_SIZE = 512
UNSENT_LIMIT = 4096             # bytes ainda não enviados que o sistema aceita segurar por conexão

MIN_RACERS, MAX_RACERS = 2, 8                      # MAX_RACERS é o número de vagas da sala
MIN_RACES, MAX_RACES = 1, 10
# Ajustes da sala do Coliseu (modo arena) e as opções de cada um (src/game/arenaRules.js). 0 = sem limite.
ARENA_OPTIONS = {"lives": (1, 2, 3, 5, 7, 10, 0), "killGoal": (3, 5, 10, 15, 20, 30, 0), "ammo": (50, 100, 200, 300, 0), "minutes": (2, 3, 5, 7, 10, 15)}
ARENA_DEFAULTS = {"lives": 3, "killGoal": 10, "ammo": 100, "minutes": 5}
MAX_ROOMS = 64
RESUME_GRACE = 20                                   # segundos que a vaga fica guardada depois de a conexão cair
CHAT_LENGTH = 60
CHAT_INTERVAL = 0.6                                 # segundos mínimos entre mensagens de chat de um jogador
CHAT_LOG = 30                                       # mensagens do chat global guardadas para quem entra depois
BACK_SHOT_COS = -0.15                               # tiro que aponta mais de ~99° do carro conta como tiro para trás
MIN_RANKED_PLAYERS = 3                             # com menos humanos que isso a partida não conta para ranking nem histórico
NAME_LENGTH = 12
ROOM_NAME_LENGTH = 20
DEFAULT_NAME = "Piloto"


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def clean_text(value, length):
    """Só letras sem acento, números e espaços, que é o que a fonte do jogo desenha."""
    text = unicodedata.normalize("NFKD", value if isinstance(value, str) else "")
    text = re.sub(r"[^A-Za-z0-9 ]", "", text).strip()
    return re.sub(r" +", " ", text)[:length].strip()


def clean_chat(value):
    """Texto de chat: o que a fonte do jogo desenha, com pontuação básica."""
    text = unicodedata.normalize("NFKD", value if isinstance(value, str) else "")
    text = re.sub(r"[^A-Za-z0-9 .,!?:()/+*%\-]", "", text).strip()
    return re.sub(r" +", " ", text)[:CHAT_LENGTH].strip()


def clean_name(value):
    return clean_text(value, NAME_LENGTH) or DEFAULT_NAME


def load_players(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    return data if isinstance(data, dict) else {}


def merged(*tables):
    """Nomes que só mudam em maiúsculas/minúsculas são o mesmo jogador: os registros são somados.
    Com várias tabelas (uma por season), soma todas sem alterar as originais."""
    result, keys = {}, {}
    for name, entry in (item for players in tables for item in players.items()):
        key = keys.setdefault(name.casefold(), name)
        if key not in result:
            result[key] = copy.deepcopy(entry)
            continue
        for field, value in entry.items():
            if isinstance(value, dict):          # tabelas (vítimas, carrascos...): soma por chave
                table = result[key].setdefault(field, {})
                for name, count in value.items():
                    table[name] = table.get(name, 0) + count
            elif field in COMBAT_RECORDS:
                result[key][field] = max(result[key].get(field, 0), value)
            else:
                result[key][field] = result[key].get(field, 0) + value
    return result


def week_of(at):
    """Segunda-feira ("AAAA-MM-DD", fuso do servidor) da semana de uma data do histórico (UTC); None se a data não presta."""
    try:
        day = datetime.date.fromtimestamp(calendar.timegm(time.strptime(at, "%Y-%m-%dT%H:%M:%SZ")))
    except (TypeError, ValueError, OverflowError, OSError):
        return None
    return (day - datetime.timedelta(days=day.weekday())).isoformat()


def week_table(races, week):
    """Ranking só com as corridas de uma semana, refeito a partir do histórico. O histórico não guarda abates (vão como None)."""
    ranking, matches = Ranking(), {}
    for race in races:
        racers = race.get("racers") or []
        if week_of(race.get("at")) != week or len(racers) < 2:
            continue
        for racer in racers:
            if racer.get("human") and racer.get("name"):
                ranking.record_race(racer["name"], racer["position"], len(racers))
                matches.setdefault(racer["name"].casefold(), set()).add(race.get("match"))
    return [{**row, "kills": None, "matches": len(matches[row["name"].casefold()])} for row in ranking.table()]


def ranking_file(season):
    """Cada season tem o próprio arquivo; o das anteriores fica guardado como terminou."""
    return RANKING_FILE if season == 1 else RANKING_FILE.with_name(f"ranking_season{season}.json")


def season_of(race):
    return race.get("season", 1)             # o histórico de antes das seasons é todo da primeira


def local_day(at):
    """"AAAA-MM-DD" (fuso do servidor) de uma data do histórico (UTC); None se a data não presta."""
    try:
        return datetime.date.fromtimestamp(calendar.timegm(time.strptime(at, "%Y-%m-%dT%H:%M:%SZ"))).isoformat()
    except (TypeError, ValueError, OverflowError, OSError):
        return None


MAP_BEST_MIN_RACES = 3          # corridas no mapa para o aproveitamento de alguém contar; se ninguém tiver, vale qualquer um


def map_best(races, biome):
    """Quem é o melhor num mapa, em todas as seasons: o dono de mais vitórias e o de maior % de vitória (empatados vão
    todos). Só humanos. Sem nenhuma vitória no mapa, os dois ficam None."""
    players = {}                             # nome (casefold) -> [nome, corridas, vitórias]
    for race in races:
        if race.get("biome") != biome:
            continue
        for racer in race.get("racers", []):
            if racer.get("human") and racer.get("name"):
                entry = players.setdefault(racer["name"].casefold(), [racer["name"], 0, 0])
                entry[0], entry[1], entry[2] = racer["name"], entry[1] + 1, entry[2] + (racer.get("position") == 1)

    def top(entries, score):
        if not entries:
            return None
        best = max(map(score, entries))
        return {"names": sorted((entry[0] for entry in entries if score(entry) == best), key=str.casefold), "value": best}

    winners = [entry for entry in players.values() if entry[2]]
    most = top(winners, lambda entry: entry[2])
    rate = top([entry for entry in winners if entry[1] >= MAP_BEST_MIN_RACES] or winners, lambda entry: entry[2] / entry[1])
    if rate:
        rate["value"] = round(100 * rate["value"])
    return {"wins": most, "rate": rate}


def valid_car(spec):
    """Aparência de um carro como o navegador a manda: só valores simples (ou um nível de tabela) e tamanho limitado."""
    simple = lambda value: value is None or isinstance(value, (str, bool)) or is_number(value)
    if not isinstance(spec, dict) or not isinstance(spec.get("model"), str):
        return None
    if not all(simple(value) or isinstance(value, dict) and all(map(simple, value.values())) for value in spec.values()):
        return None
    return spec if len(json.dumps(spec)) <= MAX_CAR_BYTES else None


PLAYSTYLE_MIN_RACES = 5                            # corridas com combate para o jeito de jogar de alguém virar modelo de bot


PLAYSTYLE_PRIORITY = 3                             # os melhores em desempenho: os bots imitam estes com mais frequência
PLAYSTYLE_BUILDS = 8                               # montagens diferentes guardadas por jogador, das mais usadas


def season_builds(path, season):
    """O que cada piloto levou nas corridas da season (loadouts.jsonl): nome (casefold) -> montagens com quantas corridas
    cada uma. Só o que muda o jogo (arma, peças da arma, bagageiro, melhorias e peças do carro); a aparência fica de fora."""
    builds = {}
    try:
        with path.open(encoding="utf-8") as file:
            for line in file:
                try:
                    row = json.loads(line)
                    if season_of(row) != season:
                        continue
                    loadout = row["loadout"]
                    build = {"weaponId": loadout["weaponId"], "weaponParts": loadout.get("weaponParts") or {},
                             "trunk": {item: count for item, count in (loadout.get("trunk") or {}).items() if count},
                             "upgrades": loadout.get("upgrades") or {}, "parts": loadout.get("parts") or {}}
                    counts = builds.setdefault(row["player"].casefold(), {})
                    key = json.dumps(build, sort_keys=True)
                    counts[key] = counts.get(key, 0) + 1
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
    except OSError:
        pass
    return {name: [{**json.loads(key), "count": count} for key, count in sorted(counts.items(), key=lambda item: -item[1])[:PLAYSTYLE_BUILDS]]
            for name, counts in builds.items()}


def playstyles(players, builds=None):
    """Como os jogadores do ranking jogam, sem os nomes: os bots imitam (src/game/rankedPlay.js). Um por jogador com
    corridas de combate suficientes, do de melhor desempenho ao pior; os primeiros levam `priority`."""
    styles = []
    for name, entry in merged(players).items():
        races = entry.get("combatRaces", 0)
        if races < PLAYSTYLE_MIN_RACES:
            continue
        kills, causes = max(1, entry.get("combatKills", 0)), entry.get("causes", {})
        styles.append({
            "weapons": entry.get("weapons", {}),
            "builds": (builds or {}).get(name.casefold(), []),
            "accuracy": round(entry.get("hits", 0) / max(1, entry.get("shots", 0)), 3),
            "shots": round(entry.get("shots", 0) / races, 1),
            "kills": round(entry.get("combatKills", 0) / races, 2),
            "deaths": round(entry.get("deaths", 0) / races, 2),
            "back": round(entry.get("backKills", 0) / kills, 3),
            "ram": round(causes.get("ram", 0) / kills, 3),
            "traps": round(entry.get("trapsPlaced", 0) / races, 2),
            "trapHit": round(entry.get("trapsScored", 0) / max(1, entry.get("trapsPlaced", 0)), 3),
            "caught": round(entry.get("caught", 0) / races, 2),
            "win": round(entry.get("wins", 0) / max(1, entry.get("races", 0)), 3),
            "lead": round(entry.get("leadTime", 0) / max(1, entry.get("leadRaceTime", 0)), 3),
            "reach": entry.get("longestKill", 0),
            "score": round(entry.get("score", 0) / max(1, entry.get("races", 0)), 3),
        })
    styles.sort(key=lambda style: -style["score"])
    for index, style in enumerate(styles):
        style["priority"] = index < PLAYSTYLE_PRIORITY
    return styles


def legacy_table(players):
    """Ranking antigo: soma de pontos de medalha. Só leitura, o arquivo não é mais gravado."""
    rows = [{"name": name, **{key: value for key, value in entry.items() if key not in ("positionSum", "races")}, "average": round(entry["positionSum"] / entry["matches"], 2)}
            for name, entry in merged(players).items() if entry.get("matches", 0) > 0]
    for row in rows:
        row["points"] = row["gold"] * MEDAL_POINTS["gold"] + row["silver"] * MEDAL_POINTS["silver"] + row["bronze"] * MEDAL_POINTS["bronze"]
    rows.sort(key=lambda row: (-row["points"], -row["gold"], -row["silver"], -row["bronze"], row["average"]))
    return rows[:RANKING_LIMIT]


class Ranking:
    """Desempenho por corrida de quem jogou de verdade. Cada corrida rende uma nota de 0 (último) a 1 (primeiro),
    igual para qualquer tamanho de grupo; o desempenho do jogador é a média das notas; sem as corridas mínimas ele fica sem classificação."""

    def __init__(self, path=None):          # sem arquivo: ranking só em memória (o de uma semana)
        self.path = path
        self.players = merged(load_players(path)) if path else {}
        if path and self.backfill_quality_kills():
            self.save()

    def entry(self, name):
        known = next((key for key in self.players if key.casefold() == name.casefold()), name)
        entry = self.players.setdefault(known, {"races": 0, "score": 0.0, "wins": 0, "podiums": 0, "positionSum": 0, "kills": 0, "matches": 0})
        for field, empty in COMBAT_FIELDS.items():   # registros de antes da página COMBATE não têm esses campos
            entry.setdefault(field, empty() if callable(empty) else empty)
        return entry

    def record_lead(self, name, seconds, lost, race_time):
        entry = self.entry(name)
        entry["leadRaces"] += 1
        entry["leadTime"] += seconds
        entry["leadLost"] += lost
        entry["leadRaceTime"] += race_time

    def quality_ratings(self):
        """Nota da season (0 a 100) de quem já jogou partidas suficientes para pesar o abate, por nome em minúsculas.
        O servidor tira essa foto ao gravar a corrida, antes de somar o resultado dela."""
        return {name.casefold(): 100 * entry["score"] / entry["races"] for name, entry in self.players.items()
                if entry.get("races", 0) > 0 and entry.get("matches", 0) >= QUALITY_MIN_MATCHES}

    def backfill_quality_kills(self):
        """Registros de antes do abate qualificado não têm o campo: calcula o total a partir das vítimas de cada um, com a
        nota que a season tem hoje (o ranking só guarda totais por vítima, não corrida a corrida). Roda uma vez por
        registro, ao carregar o arquivo; antes de gravar guarda uma cópia do original. Devolve se mudou alguma coisa."""
        missing = [entry for entry in self.players.values() if "qualityKills" not in entry]
        if not missing:
            return False
        ratings = self.quality_ratings()
        for entry in missing:
            entry["qualityKills"] = round(self.quality_kills({"victims": entry.get("victims", {}), "kills": entry.get("combatKills", 0)}, ratings), 3)
        backup = self.path.with_name(self.path.name + ".antes-do-qualificado")
        if self.path.exists() and not backup.exists():
            shutil.copy2(self.path, backup)
        return True

    @staticmethod
    def quality_kills(stats, ratings):
        """Abates ponderados pela nota da vítima. Vítima sem nota na foto (poucas partidas) e abate sem vítima nomeada valem 1."""
        named = 0
        total = 0.0
        for victim, count in stats["victims"].items():
            rating = ratings.get(victim.casefold())
            total += count * (1 if rating is None else QUALITY_WEIGHT_MIN + QUALITY_WEIGHT_SPAN * rating / 100)
            named += count
        return total + max(0, stats["kills"] - named)

    def record_combat(self, name, stats, ratings=None):
        entry = self.entry(name)
        entry["combatRaces"] += 1
        entry["qualityKills"] = round(entry["qualityKills"] + self.quality_kills(stats, ratings or {}), 3)
        entry["kills"] += stats["kills"]
        for field in COMBAT_COUNTS:
            entry["combatKills" if field == "kills" else field] += stats[field]
        if stats["damage"] is not None:               # páginas abertas antes da estatística não mandam
            entry["damage"] += stats["damage"]
            entry["damageRaces"] += 1
        for field in COMBAT_RECORDS:
            entry[field] = max(entry[field], stats[field])
        for field in ("victims", "killers", "causes"):
            for key, count in stats[field].items():
                entry[field][key] = entry[field].get(key, 0) + count
        if stats["weapon"] and stats["shots"] > 0:    # arma usada: uma vez por corrida em que atirou com ela
            entry["weapons"][stats["weapon"]] = entry["weapons"].get(stats["weapon"], 0) + 1

    def record_race(self, name, position, racers):
        entry = self.entry(name)
        entry["races"] += 1
        entry["score"] += (racers - position) / (racers - 1)
        entry["wins"] += 1 if position == 1 else 0
        entry["podiums"] += 1 if position <= 3 else 0
        entry["positionSum"] += position

    def record_match(self, name):
        self.entry(name)["matches"] += 1

    def save(self):
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.players, ensure_ascii=False), encoding="utf-8")
        temporary.replace(self.path)

    def table(self):
        rows = [{
            "name": name, "rating": round(100 * entry["score"] / entry["races"], 1),
            "races": entry["races"], "wins": entry["wins"], "podiumRate": round(100 * entry["podiums"] / entry["races"]),
            "average": round(entry["positionSum"] / entry["races"], 2), "kills": entry["kills"], "matches": entry["matches"],
            "ranked": entry["races"] >= MIN_RANKED_RACES, "minRaces": MIN_RANKED_RACES,
        } for name, entry in self.players.items() if entry["races"] > 0]
        rows.sort(key=lambda row: (not row["ranked"], -row["rating"], -row["wins"], -row["races"]))      # sem posição por último
        return rows[:RANKING_LIMIT]


class LeaderDays:
    """Contagem oculta (não vai para nenhum cliente): em cada dia com pelo menos uma corrida rankeada, quem está em 1º
    do ranking. Cada corrida do dia sobrescreve o registro, então vale quem terminou o dia na ponta."""

    def __init__(self, path):
        self.path = path
        self.days = load_players(path)       # "AAAA-MM-DD" (fuso do servidor) -> nome

    def record(self, table):
        leader = next((row["name"] for row in table if row["ranked"]), None)
        if leader is None:                    # ninguém com corridas suficientes para ter posição
            return
        self.days[time.strftime("%Y-%m-%d")] = leader
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.days, ensure_ascii=False), encoding="utf-8")
        temporary.replace(self.path)


def podium_of(table):
    """Os três primeiros classificados de uma season."""
    return [{key: row[key] for key in ("name", "rating", "races", "wins")}
            for row in [row for row in table if row["ranked"]][:3]]


def closed_titles(ranking):
    """Os títulos e os donos de uma season encerrada, tirados do ranking dela."""
    return season_titles(ranking.players, ranking.table())


class Seasons:
    """Uma season dura SEASON_DAYS dias jogados. Ela só é encerrada quando o último dia já passou, e o campeão é quem
    terminou em 1º do ranking dela, guardado com o último carro que usou numa corrida rankeada."""

    def __init__(self, path, history):
        self.path = path
        saved = load_players(path)
        self.number = saved.get("season", 1)
        self.days = saved.get("days")                 # dias já jogados na season atual
        if self.days is None:                         # primeira vez: os dias saem do histórico
            self.days = sorted({local_day(race.get("at")) for race in history if season_of(race) == self.number} - {None})
        self.cars = saved.get("cars", {})             # nome (casefold) -> último carro usado na season atual
        self.champions = saved.get("champions", [])
        for champion in self.champions:               # season encerrada antes de o pódio ou os títulos serem guardados: saem do ranking dela
            recorded = {title["id"] for title in champion.get("titles", [])}
            if "podium" not in champion or "titles" not in champion or not recorded.issuperset(LATE_TITLES):
                ranking = Ranking(ranking_file(champion["season"]))
                champion.setdefault("podium", podium_of(ranking.table()))
                added = [title for title in closed_titles(ranking)          # o que já estava gravado não é recalculado
                         if title["id"] not in recorded and ("titles" not in champion or title["id"] in LATE_TITLES)]
                champion["titles"] = sorted(champion.get("titles", []) + added, key=lambda title: TITLE_IDS.index(title["id"]))
                self.save()

    def record_day(self, day):
        if day not in self.days:
            self.days.append(day)
            self.save()

    def record_car(self, name, car):
        self.cars[name.casefold()] = car
        self.save()

    def length(self):
        """Dias que a season atual tem: nos torneios, os do calendário."""
        event = EVENTS.get(self.number)
        return (datetime.date.fromisoformat(event["end"]) - datetime.date.fromisoformat(event["start"])).days + 1 if event else SEASON_DAYS

    def is_over(self, today):
        if self.number in EVENTS:
            return today > EVENTS[self.number]["end"]
        return len(self.days) >= SEASON_DAYS and today > self.days[-1]

    def close(self, ranking):
        """Encerra a season atual com o ranking dela e abre a próxima."""
        table = ranking.table()
        podium = podium_of(table)
        if podium:                                    # sem ninguém classificado, a season passa sem campeão
            self.champions.append({
                "season": self.number, **podium[0], "car": self.cars.get(podium[0]["name"].casefold()), "podium": podium, "titles": closed_titles(ranking),
                "start": self.days[0] if self.days else None, "end": self.days[-1] if self.days else None, "days": len(self.days),
            })
        self.number, self.days, self.cars = self.number + 1, [], {}
        self.save()

    def claim_car(self, name, car):
        """Campeão sem carro guardado (season encerrada antes de o servidor guardar carros): vale o que ele mostrar."""
        missing = [champion for champion in self.champions if champion["car"] is None and champion["name"].casefold() == name.casefold()]
        for champion in missing:
            champion["car"] = car
        if missing:
            self.save()

    def save(self):
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps({"season": self.number, "days": self.days, "cars": self.cars, "champions": self.champions}, ensure_ascii=False), encoding="utf-8")
        temporary.replace(self.path)


class Profiles:
    """Os dados de garagem de cada jogador, guardados pelo nome (sem diferenciar maiúsculas) para o carro aparecer de
    qualquer computador que entrar com o mesmo nome. Cada valor é o texto JSON que o navegador tinha no localStorage."""

    def __init__(self, path):
        self.path = path
        self.table = load_players(path)

    def get(self, name):
        entry = self.table.get(name.casefold())
        return entry["data"] if isinstance(entry, dict) and isinstance(entry.get("data"), dict) else None

    @staticmethod
    def valid(data):
        """Só as chaves conhecidas, cada uma com um texto JSON válido, e o total dentro do limite."""
        if not isinstance(data, dict) or not data:
            return None
        clean, total = {}, 0
        for key, value in data.items():
            if key not in PROFILE_KEYS or not isinstance(value, str):
                return None
            try:
                json.loads(value)
            except ValueError:
                return None
            total += len(value)
            clean[key] = value
        return clean if total <= MAX_PROFILE_BYTES else None

    def put(self, name, data):
        self.table[name.casefold()] = {"name": name, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "data": data}
        temporary = self.path.with_suffix(".tmp")
        try:
            temporary.write_text(json.dumps(self.table, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            temporary.replace(self.path)
        except OSError:
            pass                              # falhar ao gravar não derruba a sala


class Client:
    def __init__(self, writer):
        self.id = secrets.token_hex(4)
        self.token = secrets.token_hex(8)       # só quem tem o token retoma a vaga depois de uma queda
        self.tab = None                         # identificação da aba; uma aba duplicada tem a mesma da original
        self.yaw = None                         # último rumo informado nos snapshots, para validar tiros
        self.last_chat = 0.0
        self.last_profile = -PROFILE_SAVE_WAIT   # quando este cliente salvou os dados de garagem pela última vez
        self.name = DEFAULT_NAME
        self.writer = writer
        self.queue = asyncio.Queue(SEND_QUEUE_SIZE)
        self.positions = {}                     # remetente -> retrato dos carros dele que ainda espera na fila
        self.room = None
        self.grace = None                       # prazo para retomar a vaga depois que a conexão cai
        self.watching = None                    # sala que está assistindo (quem assiste não é membro dela)
        self.window_start = 0.0
        self.window_count = 0

    def send(self, message):
        item = json.dumps(message, separators=(",", ":"))
        data = message.get("d")
        if message.get("t") == "g" and isinstance(data, dict) and data.get("k") == "s":
            # Posição velha não serve: se a anterior do mesmo remetente ainda não saiu, a nova toma o lugar dela.
            sender = message["from"]
            waiting = sender in self.positions
            self.positions[sender] = item
            if waiting:
                return
            item = (sender,)
        try:
            self.queue.put_nowait(item)
        except asyncio.QueueFull:
            self.writer.close()                  # conexão travada não pode segurar os outros

    def allows_message(self):
        now = time.monotonic()
        if now - self.window_start >= 1:
            self.window_start, self.window_count = now, 0
        self.window_count += 1
        return self.window_count <= MAX_MESSAGES_PER_SECOND


class Room:
    def __init__(self, host, name, mode="race"):
        self.mode = "arena" if mode == "arena" else "race"      # escolhido na criação da sala
        self.arena = dict(ARENA_DEFAULTS)
        self.id = secrets.token_hex(3)
        self.name = clean_text(name, ROOM_NAME_LENGTH) or f"Sala de {host.name}"
        self.host = host
        self.members = []
        self.spectators = []                # assistem à partida sem ocupar vaga e sem mandar nada para ela
        self.replay = None                  # corrida correndo agora: a largada e a aparência de cada um, para quem chega no meio
        self.score = None                   # último placar da partida que o admin mandou a todos
        self.bots = 0                       # a sala tem sempre MAX_RACERS vagas; bots só existem se o admin pedir
        self.races = 3
        self.match_id = ""
        self.race_no = 0
        self.back_shots = True              # liberar tiro com o olhar virado para trás (Q)
        self.weapon_draft = False           # sorteio de armas entre a votação do mapa e a garagem (o admin liga na sala)
        self.phase = "lobby"
        self.live = None                     # corrida rankeada em andamento: quem largou (id -> nome) e quem abandonou
        self.quality_ratings = {}            # foto das notas da season ao gravar a última corrida rankeada (peso do abate qualificado)
        self.combat_pending = set()          # quem correu a última corrida rankeada e ainda pode mandar as estatísticas de combate
        self.last_race = None                # quando, onde e em que season foi essa corrida, para o livro dos recordes
        self.last_winner = ""                # quem a venceu (casefold)
        self.counted = set()                 # nomes que já tiveram esta partida contada no ranking
        self.starts = 0                      # largadas desta partida, rankeadas ou não
        self.loadouts = None                 # corrida largada: os dados dela e quem ainda não mandou o que escolheu
        self.vote = None                     # votação de mapa em andamento, montada com o que passa pelo servidor
        self.offer = []                      # armas na mesa do último sorteio
        self.ranked_enabled = True          # o admin pode desligar a rankeada mesmo com humanos suficientes
        self.ranked = True                  # partida com bots ou com poucos humanos não conta para ranking nem histórico; decidido na largada
        self.banned = set()

    def public_info(self):
        return {"id": self.id, "name": self.name, "players": len(self.members), "cars": MAX_RACERS, "phase": self.phase, "mode": self.mode}

    def ranked_status(self):
        """Só conta para ranking e histórico quem joga sem bots e com humanos suficientes."""
        if self.mode == "arena":                 # o ranking é de corrida
            return {"ok": False, "reason": "arena"}
        if not self.ranked_enabled:
            return {"ok": False, "reason": "disabled"}
        if self.bots > 0:
            return {"ok": False, "reason": "bots"}
        if len(self.members) < MIN_RANKED_PLAYERS:
            return {"ok": False, "reason": "players", "min": MIN_RANKED_PLAYERS}
        return {"ok": True, "reason": ""}

    season_leader = ""                      # nome (casefold) de quem lidera o ranking da season atual (Lobby.refresh_leader)
    season_titles = {}                      # nome (casefold) -> seasons vencidas
    season_awards = {}                      # nome (casefold) -> títulos que tem na season atual

    def player_info(self, member):
        """`leader`: é o líder da season (ganha a coroa). `titles`: seasons que venceu, para conferir os itens de campeão.
        `awards`: os títulos da season que aparecem com o nome dele."""
        info = {"id": member.id, "name": member.name}
        if Room.season_leader and member.name.casefold() == Room.season_leader:
            info["leader"] = True
        titles = Room.season_titles.get(member.name.casefold())
        if titles:
            info["titles"] = titles
        awards = Room.season_awards.get(member.name.casefold())
        if awards:
            info["awards"] = awards
        return info

    def state(self):
        return {
            "id": self.id, "name": self.name, "hostId": self.host.id, "phase": self.phase, "matchId": self.match_id,
            "config": {"cars": MAX_RACERS, "bots": self.bots, "races": self.races, "backShots": self.back_shots, "weaponDraft": self.weapon_draft, "ranked": self.ranked_enabled, "mode": self.mode, **self.arena},
            "ranked": self.ranked_status(),
            "players": [self.player_info(member) for member in self.members],
        }

    def watch_replay(self):
        """O que quem começa a assistir precisa para montar a corrida em andamento."""
        replay = self.replay
        return {"go": replay and replay["go"], "elapsed": replay and round(time.monotonic() - replay["at"], 2),
                "specs": replay["specs"] if replay else {}, "match": self.score}

    def remember_for_spectators(self, client, data):
        """Guarda, das mensagens para a sala toda, o que um espectador novo precisa receber."""
        kind, host = data.get("k"), client is self.host
        if kind == "go" and host:
            self.replay = {"go": data, "at": time.monotonic(), "specs": {}}
        elif kind == "spec" and self.replay:
            self.replay["specs"][client.id] = data
        elif kind in ("end", "aend") and host:
            self.replay = None
        elif kind == "inter" and host and isinstance(data.get("m"), dict):
            self.score = data["m"]

    def unique_name(self, wanted, client):
        taken = {member.name for member in self.members if member is not client}
        if wanted not in taken:
            return wanted
        number = 2
        while True:
            suffix = f" {number}"
            candidate = wanted[:NAME_LENGTH - len(suffix)].rstrip() + suffix
            if candidate not in taken:
                return candidate
            number += 1


class Lobby:
    """Estado de todas as salas. Roda em uma só tarefa de cada vez, então não precisa de travas."""

    def __init__(self):
        self.clients = set()
        self.rooms = {}
        self.pending = {}                   # token -> cliente que caiu e ainda pode voltar
        self.seasons = Seasons(SEASONS_FILE, self.all_history())
        self.profiles = Profiles(PROFILES_FILE)
        self.ranking = Ranking(ranking_file(self.seasons.number))
        self.leader_days = LeaderDays(LEADER_DAYS_FILE)
        self.record_book = RecordBook(RECORDS_FILE)
        self.refresh_leader()
        self.legacy_rows = legacy_table(load_players(LEGACY_RANKING_FILE))
        self.record_snapshot = self.records_now()       # os recordes como estão: o próximo que passar deles é aviso para a sala
        self.chat = collections.deque(maxlen=CHAT_LOG)   # chat global: todos os conectados leem tudo, em sala ou fora dela

    def records_now(self):
        """Todos os recordes que têm dono agora, por id (os mesmos da aba RECORDES)."""
        history = self.all_history()
        seasons = {number: self.ranking_for(number).players for number in range(1, self.seasons.number + 1)}
        rows = race_records(self.record_book, seasons) + career_records(history, self.seasons.champions) + track_records(history)
        return {row["id"]: row for row in rows if row.get("name")}

    def announce_records(self, room):
        """Compara os recordes com os de antes e avisa a sala (jogadores e espectadores) de cada um que foi batido: quem
        bateu, a marca nova e quem era o dono antigo com a marca dele. A primeira marca de um recorde sem dono também conta."""
        now = self.records_now()
        before, self.record_snapshot = self.record_snapshot, now
        broken = []
        for record, row in now.items():
            if record not in RECORD_ANNOUNCED:
                continue
            old = before.get(record)
            sign = -1 if record in RECORD_LOWER_WINS else 1
            digits = RECORD_PRECISION.get(record, 3)
            if old is None or sign * round(row["value"], digits) > sign * round(old["value"], digits):
                broken.append({"id": record, "name": row["name"], "value": row["value"],
                               "old": {"name": old["name"], "value": old["value"]} if old else None})
        if broken:
            for member in room.members + room.spectators:
                member.send({"t": "records_broken", "items": broken})

    def refresh_leader(self):
        """Quem está em 1º (com posição) no ranking da season atual ganha a coroa; atualiza também os títulos de cada um."""
        table = self.ranking.table()
        Room.season_leader = next((row["name"].casefold() for row in table if row["ranked"]), "")
        Room.season_awards = {}
        for title in season_titles(self.ranking.players, table):
            Room.season_awards.setdefault(title["name"].casefold(), []).append(title["id"])
        Room.season_titles = {}
        for champion in self.seasons.champions:
            Room.season_titles.setdefault(champion["name"].casefold(), []).append(champion["season"])

    def refresh_and_publish(self):
        """Depois de o ranking mudar: as salas em que a coroa ou um título de alguém mudou recebem a sala de novo."""
        before = [(room, room.state()) for room in self.rooms.values()]
        self.refresh_leader()
        for room, state in before:
            if room.state() != state:
                self.publish_room(room)

    def close_season(self):
        self.seasons.close(self.ranking)
        self.ranking = Ranking(ranking_file(self.seasons.number))
        self.refresh_leader()
        for client in self.clients:
            client.send(self.champions_message())

    def champions_message(self):
        return {"t": "champions", "champions": [{"season": c["season"], "name": c["name"]} for c in self.seasons.champions]}

    def roll_season(self):
        """Passa para a próxima season se a atual já cumpriu os dias dela."""
        if self.seasons.is_over(time.strftime("%Y-%m-%d")):
            self.close_season()

    def season_scope(self, wanted):
        """O recorte pedido pelo cliente: "all" (todas as seasons somadas) ou o número de uma; o resto vira a atual."""
        if wanted == "all" or isinstance(wanted, int) and not isinstance(wanted, bool) and 1 <= wanted <= self.seasons.number:
            return wanted
        return self.seasons.number

    def ranking_for(self, scope):
        if scope == self.seasons.number:
            return self.ranking
        if scope != "all":
            return Ranking(ranking_file(scope))
        total = Ranking()
        total.players = merged(*(self.ranking_for(season).players for season in range(1, self.seasons.number + 1)))
        return total

    def history_for(self, scope):
        return [race for race in self.all_history() if scope == "all" or season_of(race) == scope]

    def room_list(self):
        return [room.public_info() for room in self.rooms.values()]

    def publish_rooms(self):
        rooms = self.room_list()
        for client in self.clients:
            if client.room is None:
                client.send({"t": "rooms", "rooms": rooms})

    def publish_online(self):
        """Quantos jogadores estão conectados agora; o menu inicial mostra o número."""
        message = {"t": "online", "count": len(self.clients)}
        for client in self.clients:
            client.send(message)

    def publish_room(self, room):
        state = room.state()
        for member in room.members + room.spectators:
            member.send({"t": "room", "room": state})

    def remove_from_room(self, client, reason=None):
        room = client.room
        if room is None:
            return
        if reason != "kicked":                # expulso não abandonou: senão o admin poderia jogar alguém para último
            self.mark_deserter(room, client)
        room.members.remove(client)
        client.room = None
        # Ninguém que largou continua na sala: não há mais quem encerre a corrida, então o servidor a registra.
        if room.live and not any(member.id in room.live["roster"] and member.id not in room.live["left"] for member in room.members):
            self.finish_race(room, [], room.live["biome"])
        if reason:
            client.send({"t": "left", "reason": reason})
        if not room.members:
            self.dismiss_spectators(room, "closed")
            self.rooms.pop(room.id, None)
        else:
            if client is room.host:
                room.host = room.members[0]      # o admin saiu: o jogador mais antigo da sala assume
            self.publish_room(room)

    def stop_watching(self, client, reason=None):
        room = client.watching
        if room is None:
            return
        room.spectators.remove(client)
        client.watching = None
        if reason:
            client.send({"t": "left", "reason": reason})

    def dismiss_spectators(self, room, reason):
        for spectator in list(room.spectators):
            self.stop_watching(spectator, reason)

    def on_watch(self, client, message):
        """Assistir a uma partida em andamento. Não ocupa vaga, então vale também para sala cheia."""
        room = self.rooms.get(message.get("room"))
        if client.room or client.watching:
            return
        if room is None:
            return client.send({"t": "error", "code": "no_room"})
        if client.id in room.banned:
            return client.send({"t": "error", "code": "banned"})
        if room.phase != "playing":
            return client.send({"t": "error", "code": "not_playing"})
        room.spectators.append(client)
        client.watching = room
        client.send({"t": "watching", "room": room.state(), **room.watch_replay()})

    def close_room(self, room):
        for member in list(room.members):
            member.room = None
            member.send({"t": "left", "reason": "closed"})
        room.members.clear()
        self.dismiss_spectators(room, "closed")
        self.rooms.pop(room.id, None)

    def join(self, client, room):
        client.name = room.unique_name(client.name, client)
        room.members.append(client)
        client.room = room

    def on_hello(self, client, message):
        tab = message.get("tab")
        client.tab = tab if isinstance(tab, str) else None

    def on_create(self, client, message):
        if client.room or client.watching or len(self.rooms) >= MAX_ROOMS:
            return client.send({"t": "error", "code": "cannot_create"})
        room = Room(client, message.get("name"), message.get("mode"))
        self.rooms[room.id] = room
        self.join(client, room)
        self.publish_room(room)

    def on_join(self, client, message):
        room = self.rooms.get(message.get("room"))
        if client.room or client.watching:
            return
        if room is None:
            return client.send({"t": "error", "code": "no_room"})
        if client.id in room.banned:
            return client.send({"t": "error", "code": "banned"})
        twin = next((member for member in room.members if client.tab and member.tab == client.tab), None)
        if twin is not None:
            if self.pending.pop(twin.token, None) is not twin:     # a original segue conectada: a cópia não entra
                return client.send({"t": "error", "code": "other_tab"})
            twin.grace.cancel()                                    # era a mesma aba antes de um F5: toma o lugar dela
            self.remove_from_room(twin)
            if room.id not in self.rooms:
                return client.send({"t": "error", "code": "no_room"})
        if len(room.members) >= MAX_RACERS:               # em partida, o jogador entra e espera a próxima corrida
            return client.send({"t": "error", "code": "full"})
        self.join(client, room)
        room.bots = min(room.bots, MAX_RACERS - len(room.members))   # quem entra toma o lugar de um bot, se a sala estava cheia
        self.publish_room(room)

    def on_name(self, client, message):
        room, name = client.room, clean_name(message.get("name"))
        if room is None:
            client.name = name
            return
        name = room.unique_name(name, client)            # dentro da sala os nomes continuam únicos
        if name != client.name:
            client.name = name
            self.publish_room(room)

    def on_leave(self, client, _message):
        self.stop_watching(client)
        self.remove_from_room(client)

    def admin_room(self, client):
        room = client.room
        return room if room is not None and room.host is client else None

    def on_kick(self, client, message):
        room = self.admin_room(client)
        target = next((member for member in room.members if member.id == message.get("id")), None) if room else None
        if target is None or target is client:
            return
        room.banned.add(target.id)
        self.remove_from_room(target, "kicked")

    def on_config(self, client, message):
        room = self.admin_room(client)
        if room is None or room.phase != "lobby":
            return
        bots, races = message.get("bots"), message.get("races")
        if isinstance(bots, int):
            room.bots = max(0, min(MAX_RACERS - len(room.members), bots))
        if isinstance(races, int):
            room.races = max(MIN_RACES, min(MAX_RACES, races))
        if isinstance(message.get("backShots"), bool):
            room.back_shots = message["backShots"]
        if isinstance(message.get("weaponDraft"), bool):
            room.weapon_draft = message["weaponDraft"]
        if isinstance(message.get("ranked"), bool):
            room.ranked_enabled = message["ranked"]
        for key, options in ARENA_OPTIONS.items():
            value = message.get(key)
            if isinstance(value, int) and not isinstance(value, bool) and value in options:
                room.arena[key] = value
        self.publish_room(room)

    def on_start(self, client, _message):
        room = self.admin_room(client)
        if room is None or room.phase != "lobby":
            return
        if len(room.members) + room.bots < MIN_RACERS:    # sozinho na sala, precisa de ao menos um bot
            return client.send({"t": "error", "code": "need_racers"})
        room.phase = "playing"
        room.starts, room.loadouts, room.vote, room.offer = 0, None, None, []
        room.match_id, room.race_no = secrets.token_hex(3), 0
        room.counted = set()
        room.live = None
        room.replay, room.score = None, None
        room.ranked = room.ranked_status()["ok"]
        state = room.state()
        for member in room.members:
            member.send({"t": "started", "room": state})

    @staticmethod
    def append_history(entry):
        try:
            with HISTORY_FILE.open("a", encoding="utf-8") as file:
                file.write(json.dumps(entry, ensure_ascii=False, separators=(",", ":")) + "\n")
        except OSError:
            pass                                  # histórico é extra: falhar ao gravar não derruba a sala

    def start_race(self, room, biome):
        """A largada (`go` do admin): quem está na sala e conectado passa a valer nesta corrida até ela ser encerrada."""
        self.roll_season()                       # antes da largada, para a corrida inteira cair na mesma season
        away = set(self.pending.values())
        room.live = {"biome": biome, "left": {},          # left: id -> nome, na ordem em que abandonaram
                     "roster": {member.id: member.name for member in room.members if member not in away}} if room.ranked else None
        room.starts += 1                          # "n" casa com o do history.jsonl; corrida não rankeada não tem
        room.loadouts = {"pending": {member.id for member in room.members},
                         "race": {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "room": room.name, "match": room.match_id, "start": room.starts,
                                  "n": room.race_no + 1 if room.ranked else None, "season": self.seasons.number, "biome": clean_text(biome, 20)}}

    def on_loadout(self, client, message):
        """O que o piloto escolheu para a corrida que largou: só é gravado, uma vez por corrida, e não vai para os outros."""
        room, loadout = client.room, message.get("loadout")
        if room is None or room.loadouts is None or client.id not in room.loadouts["pending"]:
            return
        if not isinstance(loadout, dict) or len(json.dumps(loadout)) > MAX_LOADOUT_BYTES:
            return
        room.loadouts["pending"].discard(client.id)
        self.append_line(LOADOUTS_FILE, {**room.loadouts["race"], "player": client.name, "loadout": loadout})

    def record_choices(self, room, client, data):
        """Acompanha a votação de mapa (vt, vv, vx, vr) e o sorteio de armas (wd, wr) pelas mensagens que o servidor repassa.
        Cada votação encerrada e cada rodada de sorteio vira uma linha; `start` é a largada que ela decide."""
        kind, host = data.get("k"), client is room.host
        names = {member.id: member.name for member in room.members}
        name_of = lambda key: names.get(key, key) if isinstance(key, str) else None
        map_of = lambda value: clean_text(value, 20) if isinstance(value, str) else None
        entry = None
        if kind == "vt" and host and isinstance(data.get("c"), list):
            room.vote = {"candidates": [map_of(value) for value in data["c"][:MAX_RACERS]], "votes": {},
                         "double": name_of(data.get("d")), "veto": name_of(data.get("x")), "vetoed": None}
        elif kind == "vv" and room.vote and "by" not in data:
            choice = map_of(data.get("b"))
            if choice in room.vote["candidates"] and choice != room.vote["vetoed"]:
                room.vote["votes"][client.name] = choice          # vale o último clique
        elif kind == "vx" and room.vote and room.vote["veto"] == client.name and not room.vote["vetoed"]:
            choice = map_of(data.get("b"))
            if choice in room.vote["candidates"]:
                room.vote["vetoed"] = choice                      # o veto anula os votos já dados no mapa
                room.vote["votes"] = {name: value for name, value in room.vote["votes"].items() if value != choice}
        elif kind == "vr" and host and room.vote:
            entry, room.vote = {"type": "map", **room.vote, "result": map_of(data.get("b"))}, None
        elif kind == "wd" and host and isinstance(data.get("o"), list):
            room.offer = [map_of(value) for value in data["o"][:2 * MAX_RACERS]]
        elif kind == "wr" and host and isinstance(data.get("a"), dict) and isinstance(data.get("p"), list):
            entry = {"type": "weapons", "offer": room.offer,
                     "picks": {name_of(pair[0]): map_of(pair[1]) for pair in data["p"][:MAX_RACERS]
                               if isinstance(pair, list) and len(pair) == 2 and isinstance(pair[0], str)},
                     "assigned": {name_of(key): map_of(value) for key, value in list(data["a"].items())[:MAX_RACERS]}}
        if entry:
            self.append_line(VOTES_FILE, {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "room": room.name,
                                          "match": room.match_id, "start": room.starts + 1, "season": self.seasons.number, **entry})

    @staticmethod
    def append_line(path, entry):
        try:
            with path.open("a", encoding="utf-8") as file:
                file.write(json.dumps(entry, ensure_ascii=False, separators=(",", ":")) + "\n")
        except OSError:
            pass                                  # como o histórico: falhar ao gravar não derruba a sala

    @staticmethod
    def mark_deserter(room, client):
        if room.live and client.id in room.live["roster"]:
            room.live["left"].setdefault(client.id, client.name)

    def on_offer(self, client, message):
        """O admin pede os mapas da votação: `biomes` são os do jogo, `played` os já corridos na partida e `leader` quem a
        lidera (ver map_offer.py). Só sala rankeada gasta a rodada de ofertas."""
        room, biomes, played = self.admin_room(client), message.get("biomes"), message.get("played")
        if room is None or room.phase != "playing" or not isinstance(biomes, list) or not isinstance(played, list):
            return
        names = lambda values: list(dict.fromkeys(clean_text(value, 20) for value in values[:64] if isinstance(value, str)))
        biomes = names(biomes)
        self.roll_season()
        season, leader = self.seasons.number, message.get("leader")
        try:
            saved = json.loads(OFFERS_FILE.read_text(encoding="utf-8"))
            offered = names(saved["offered"]) if saved["season"] == season else []      # season nova, rodada nova
        except (OSError, ValueError, KeyError, TypeError):
            offered = []
        races = self.history_for(season)
        candidates, offered = choose_maps(biomes, offered, names(played), season_counts(races),
                                          map_ratings(races, leader if isinstance(leader, str) else None))
        if room.ranked:
            try:
                OFFERS_FILE.write_text(json.dumps({"season": season, "offered": offered}), encoding="utf-8")
            except OSError:
                pass                                  # como o histórico: falhar ao gravar não derruba a sala
        client.send({"t": "offer", "candidates": candidates})

    def on_race(self, client, message):
        """O admin reporta cada corrida que termina: quem correu, em que posição e em que mapa."""
        room = self.admin_room(client)
        results = message.get("results")
        if room is None or room.phase != "playing" or not room.ranked or not isinstance(results, list) or not 0 < len(results) <= MAX_RACERS:
            return
        if sorted(result.get("position") if isinstance(result, dict) and isinstance(result.get("position"), int) else 0
                  for result in results) != list(range(1, len(results) + 1)):
            return                                # posições têm de ser 1..N sem repetir, senão a nota não faz sentido
        for member in room.members:               # quem está desconectado na hora do encerramento também abandonou
            if member in self.pending.values():
                self.mark_deserter(room, member)
        self.finish_race(room, sorted(results, key=lambda result: result["position"]), message.get("biome"))

    def finish_race(self, room, results, biome):
        """Grava uma corrida rankeada. `results` vem em ordem de chegada; quem abandonou sai de onde estiver e vai para o fim:
        o primeiro a sair fica em último, para que abandonar nunca renda uma posição melhor."""
        left = room.live["left"] if room.live else {}
        room.live = None
        members = {member.id: member for member in room.members}
        finishers = [result for result in results if result.get("id") not in left]
        deserters = [{"id": key, "name": name} for key, name in reversed(left.items())]
        field = finishers + deserters
        if not 2 <= len(field) <= MAX_RACERS:
            return
        racers, humans = [], []
        for position, result in enumerate(field, 1):
            gave_up = position > len(finishers)
            member = None if gave_up else members.get(result.get("id"))
            seconds = result.get("time")
            name = result["name"] if gave_up else member.name if member else clean_text(result.get("name"), NAME_LENGTH) or "Bot"
            racers.append({
                "name": name, "human": gave_up or member is not None, "position": position,
                "time": round(seconds, 2) if is_number(seconds) and 0 <= seconds < 36000 else None,
                **({"left": True} if gave_up else {}),
            })
            if gave_up or member:
                humans.append((name, position, result, racers[-1]["time"]))
        if not humans:
            return
        self.roll_season()                  # corrida de depois do fim do torneio ou da season já conta na próxima
        room.quality_ratings = self.ranking.quality_ratings()
        for name, position, result, seconds in humans:
            self.ranking.record_race(name, position, len(field))
            if name.casefold() not in room.counted:   # a partida conta já na primeira corrida do jogador nela
                room.counted.add(name.casefold())
                self.ranking.record_match(name)
            lead, lost = result.get("lead"), result.get("lost")
            if seconds and is_number(lead) and 0 <= lead <= seconds + 1 and isinstance(lost, int) and 0 <= lost <= MAX_COMBAT_COUNT:
                self.ranking.record_lead(name, min(lead, seconds), lost, seconds)
        room.combat_pending = {racer["name"].casefold() for racer in racers if racer["human"] and not racer.get("left")}
        self.ranking.save()
        self.leader_days.record(self.ranking.table())
        self.refresh_and_publish()
        self.seasons.record_day(time.strftime("%Y-%m-%d"))
        room.race_no += 1
        room.last_race = {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "biome": clean_text(biome, 20), "season": self.seasons.number}
        room.last_winner = racers[0]["name"].casefold()
        self.append_history({"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "room": room.name, "match": room.match_id, "n": room.race_no, "season": self.seasons.number,
                             "biome": clean_text(biome, 20), "racers": racers})
        self.announce_records(room)

    @staticmethod
    def find_history(player=None, match=None, season=None):
        """`season`: o número de uma season para só ver as corridas dela (nulo ou "all": todas)."""
        found = []
        wanted = player.casefold() if player else None
        try:
            with HISTORY_FILE.open(encoding="utf-8") as file:
                for line in file:
                    try:
                        entry = json.loads(line)
                    except ValueError:
                        continue                  # linha cortada por uma queda: ignora e segue
                    if match and entry.get("match") != match:
                        continue
                    if isinstance(season, int) and season_of(entry) != season:
                        continue
                    if wanted and not any(racer.get("name", "").casefold() == wanted for racer in entry.get("racers", [])):
                        continue
                    found.append(entry)
        except OSError:
            pass
        return found if match else found[::-1]    # a partida em ordem de corrida; o resto, a mais nova primeiro

    @staticmethod
    def all_history():
        races = []
        try:
            with HISTORY_FILE.open(encoding="utf-8") as file:
                for line in file:
                    try:
                        races.append(json.loads(line))
                    except ValueError:
                        continue
        except OSError:
            pass
        return races

    @staticmethod
    def history_players(races):
        """Todo humano que aparece no histórico, para o seletor de filtro."""
        names = {}
        for race in races:
            for racer in race.get("racers", []):
                if racer.get("human") and racer.get("name"):
                    names.setdefault(racer["name"].casefold(), racer["name"])
        return [names[key] for key in sorted(names)]

    # Estatísticas em que ter o maior (1) ou o menor (-1) valor é ser o melhor; as outras não entram na comparação.
    # Quantidades que se acumulam (abates, mortes, armadilhas...) são comparadas pela média por corrida, não pelo total.
    BEST_DIRECTION = {"rating": 1, "wins": 1, "podiumRate": 1, "average": -1, "winStreak": 1, "podiumStreak": 1, "gap": -1}
    BEST_COMBAT_DIRECTION = {"kills": 1, "killStreak": 1, "backKills": 1, "deaths": -1, "killDeath": 1, "accuracy": 1, "trapsPlaced": 1,
                             "trapsScored": 1, "caught": -1, "qualityKills": 1, "leadShare": 1, "leadAverage": 1, "leadLost": -1, "longestKill": 1, "damage": 1}

    @staticmethod
    def comparable(stats):
        """Números de um jogador que entram na comparação de melhor (None = sem dado)."""
        combat = stats["combat"]
        general = {key: stats.get(key) for key in Lobby.BEST_DIRECTION}
        general["wins"] = stats["wins"] / stats["races"] if stats["races"] else None
        if not combat["races"]:                      # sem dados de combate: nada a comparar (0 mortes não é ser o melhor)
            return {"general": general, "combat": dict.fromkeys(Lobby.BEST_COMBAT_DIRECTION)}
        mine = {key: combat.get(key) for key in Lobby.BEST_COMBAT_DIRECTION}
        for key in ("kills", "backKills", "deaths", "trapsPlaced", "trapsScored", "caught"):
            mine[key] = combat[key] / combat["races"]
        mine["qualityKills"] = combat["qualityKills"] / combat["races"] if combat["qualityKills"] else None   # corridas de antes da estatística não têm
        mine["leadLost"] = combat["leadLost"] / combat["races"] if combat["leadRaces"] else None
        mine["damage"] = combat["damageAverage"]
        mine["killDeath"] = combat["kills"] / combat["deaths"] if combat["deaths"] else None
        mine["accuracy"] = combat["hits"] / combat["shots"] if combat["shots"] else None
        return {"general": general, "combat": mine}

    def rank_flags(self, name, history, ranking):
        """Chaves das estatísticas em que `name` tem o melhor e o pior valor entre todos os jogadores (empates valem).
        Se todos empatam, ninguém é o pior."""
        table = {player: self.comparable(self.player_stats(player, history, ranking, with_best=False)) for player in ranking.players
                 if ranking.players[player]["races"] > 0}
        mine = table.get(next((player for player in table if player.casefold() == name.casefold()), None))
        if mine is None or len(table) < 2:
            return {"general": [], "combat": []}, {"general": [], "combat": []}
        best, worst = {}, {}
        for page, directions in (("general", self.BEST_DIRECTION), ("combat", self.BEST_COMBAT_DIRECTION)):
            best[page], worst[page] = [], []
            for key, direction in directions.items():
                values = [row[page][key] for row in table.values() if row[page][key] is not None]
                value = mine[page][key]
                if value is None:
                    continue
                top, bottom = (max(values), min(values)) if direction > 0 else (min(values), max(values))
                if value == top and not (direction > 0 and value <= 0):     # zero não é o melhor de nada que se soma
                    best[page].append(key)
                elif value == bottom and top != bottom:
                    worst[page].append(key)
        return best, worst

    def player_stats(self, name, history, ranking, with_best=True):
        """Estatísticas de um jogador tiradas do ranking e das corridas rankeadas do mesmo recorte (uma season ou todas)."""
        wanted = name.casefold()
        entry = next((value for key, value in ranking.players.items() if key.casefold() == wanted), None)
        maps, rivals = {}, {}
        win_run = podium_run = best_wins = best_podiums = 0
        gaps, last = [], None
        positions = [0] * MAX_RACERS             # quantas vezes chegou em 1º, 2º...
        for race in history:
            racers = race.get("racers") or []
            me = next((r for r in racers if r.get("human") and str(r.get("name", "")).casefold() == wanted), None)
            if me is None or len(racers) < 2:
                continue
            position, count, last = me["position"], len(racers), race.get("at")
            if 1 <= position <= MAX_RACERS:
                positions[position - 1] += 1
            score = (count - position) / (count - 1)
            biome = race.get("biome") or "-"
            stat = maps.setdefault(biome, {"races": 0, "score": 0.0, "wins": 0})
            stat["races"] += 1
            stat["score"] += score
            stat["wins"] += 1 if position == 1 else 0
            win_run = win_run + 1 if position == 1 else 0
            podium_run = podium_run + 1 if position <= 3 else 0
            best_wins, best_podiums = max(best_wins, win_run), max(best_podiums, podium_run)
            times = {r["position"]: r.get("time") for r in racers}
            mine, winner = times.get(position), times.get(1)
            if mine is not None and winner is not None:
                gaps.append(mine - winner)
            for other in racers:
                if other is me or not other.get("human"):
                    continue
                rival = rivals.setdefault(other["name"], {"name": other["name"], "races": 0, "ahead": 0})
                rival["races"] += 1
                rival["ahead"] += 1 if position < other["position"] else 0
        map_rows = [{"biome": biome, "races": m["races"], "wins": m["wins"], "rating": round(100 * m["score"] / m["races"], 1)} for biome, m in maps.items()]
        rated = [row for row in map_rows if row["races"] >= MIN_MAP_RACES] or map_rows
        races = entry["races"] if entry else 0
        result = {
            "name": name, "races": races, "last": last,
            "rating": round(100 * entry["score"] / races, 1) if races else None,
            "wins": entry["wins"] if entry else 0, "podiums": entry["podiums"] if entry else 0, "podiumRate": round(100 * entry["podiums"] / races) if races else None,
            "average": round(entry["positionSum"] / races, 2) if races else None,
            "winStreak": best_wins, "podiumStreak": best_podiums, "positions": positions,
            "gap": round(sum(gaps) / len(gaps), 1) if gaps else None,
            "bestMap": max(rated, key=lambda row: row["rating"]) if rated else None,
            "worstMap": min(rated, key=lambda row: row["rating"]) if rated else None,
            "mostPlayed": max(map_rows, key=lambda row: row["races"]) if map_rows else None,
            "rivals": sorted(rivals.values(), key=lambda rival: -rival["races"])[:RIVALS_SHOWN],
            "combat": self.combat_stats(entry or {}),
        }
        if with_best:
            result["best"], result["worst"] = self.rank_flags(name, history, ranking)
        return result

    @staticmethod
    def combat_stats(entry):
        """Página COMBATE. As médias são por corrida disputada (`races`); sem nenhum combate registrado, `races` é 0."""
        get = lambda field: entry.get(field, 0)
        top = lambda table: [{"name": name, "count": count} for name, count in sorted(table.items(), key=lambda item: -item[1])[:COMBAT_TOP]]
        lead_races = get("leadRaces")
        favorite = max(entry.get("weapons", {}).items(), key=lambda item: item[1], default=None)
        return {
            "races": get("races") if get("combatRaces") else 0, "killStreak": get("killStreak"), "longestKill": get("longestKill") or None, "kills": get("combatKills"), "qualityKills": round(get("qualityKills"), 1), "backKills": get("backKills"), "deaths": get("deaths"),
            "shots": get("shots"), "hits": get("hits"), "trapsPlaced": get("trapsPlaced"), "trapsScored": get("trapsScored"), "caught": get("caught"),
            "damage": get("damage") if get("damageRaces") else None, "damageAverage": round(get("damage") / get("damageRaces"), 1) if get("damageRaces") else None,
            "victims": top(entry.get("victims", {})), "killers": top(entry.get("killers", {})),
            "causes": {cause: entry.get("causes", {}).get(cause, 0) for cause in KILL_CAUSES},
            "favoriteWeapon": {"id": favorite[0], "races": favorite[1]} if favorite else None,
            "leadRaces": lead_races, "leadLost": get("leadLost"), "leadTime": round(get("leadTime")),
            "leadAverage": round(get("leadTime") / get("races"), 1) if lead_races else None,
            "leadShare": round(100 * get("leadTime") / get("leadRaceTime")) if get("leadRaceTime") else None,
        }

    @staticmethod
    def valid_combat(stats):
        if not isinstance(stats, dict):
            return None
        counts = {field: stats.get(field, 0 if field == "backKills" else None) for field in COMBAT_COUNTS}   # backKills: versões antigas não mandam
        if not all(isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= MAX_COMBAT_COUNT for value in counts.values()):
            return None
        if counts["hits"] > counts["shots"] or counts["trapsScored"] > counts["trapsPlaced"] or counts["backKills"] > counts["kills"]:
            return None
        tables = {}
        for field, keys in (("victims", None), ("killers", None), ("causes", KILL_CAUSES)):
            table = stats.get(field, {})
            if not isinstance(table, dict) or len(table) > MAX_RACERS + len(KILL_CAUSES):
                return None
            clean = {}
            for key, count in table.items():
                name = clean_text(key, NAME_LENGTH) if keys is None else (key if key in keys else None)
                if not name or not isinstance(count, int) or isinstance(count, bool) or not 0 < count <= MAX_COMBAT_COUNT:
                    return None
                clean[name] = clean.get(name, 0) + count
            tables[field] = clean
        streak = stats.get("killStreak", 0)   # versões antigas não mandam
        if not isinstance(streak, int) or isinstance(streak, bool) or not 0 <= streak <= counts["kills"]:
            return None
        distance = stats.get("longestKill", 0)   # versões antigas não mandam
        if not is_number(distance) or not 0 <= distance <= MAX_KILL_DISTANCE or (distance and not counts["kills"]):
            return None
        weapon = stats.get("weapon")          # versões antigas não mandam
        if weapon is not None and not (isinstance(weapon, str) and re.fullmatch(r"[a-z0-9]{1,16}", weapon)):
            return None
        marks = {field: stats.get(field) for field in RACE_MARKS}   # marca ausente ou absurda só não conta
        marks = {field: round(value, 3) if is_number(value) and 0 <= value <= RACE_MARKS[field] else 0 for field, value in marks.items()}
        damage = stats.get("damage")          # versões antigas não mandam
        if not is_number(damage) or not 0 <= damage <= MAX_DAMAGE:
            damage = None
        return {**counts, **tables, **marks, "damage": None if damage is None else round(damage), "killStreak": streak, "longestKill": round(distance), "weapon": weapon}

    def on_combat(self, client, message):
        """Cada humano manda as próprias estatísticas de combate no fim de uma corrida rankeada; vale uma vez por corrida."""
        room = client.room
        if room is None or not room.ranked or client.name.casefold() not in room.combat_pending:
            return
        stats = self.valid_combat(message.get("stats"))
        if stats is None:
            return
        room.combat_pending.discard(client.name.casefold())
        self.ranking.record_combat(client.name, stats, room.quality_ratings)
        self.ranking.save()
        if client.name.casefold() != room.last_winner:
            stats["finishHealth"] = 0                # "por um fio" é só de quem venceu
        self.record_book.update(client.name, stats, room.last_race)
        self.refresh_and_publish()
        self.announce_records(room)

    def on_stats(self, client, message):
        self.roll_season()
        scope = self.season_scope(message.get("season"))
        ranking = self.ranking_for(scope)
        players = sorted((name for name, entry in ranking.players.items() if entry["races"] > 0), key=str.casefold)
        name = clean_text(message.get("player"), NAME_LENGTH)
        known = next((player for player in players if player.casefold() == (name or "").casefold()), None) or (players[0] if players else None)
        stats = self.player_stats(known, self.history_for(scope), ranking) if known else None
        if stats:                                    # título é de uma season: no GERAL não há
            stats["titles"] = [] if scope == "all" else [title["id"] for title in season_titles(ranking.players, ranking.table())
                                                        if title["name"].casefold() == known.casefold()]
        client.send({"t": "stats", "players": players, "stats": stats})

    def titles_of(self, scope):
        """Os títulos e os donos da season pedida: a atual ao vivo, as encerradas como ficaram; no geral não há."""
        if scope == "all":
            return []
        if scope == self.seasons.number:
            return season_titles(self.ranking.players, self.ranking.table())
        champion = next((champion for champion in self.seasons.champions if champion["season"] == scope), None)
        if champion and "titles" in champion:
            return champion["titles"]
        ranking = self.ranking_for(scope)
        return season_titles(ranking.players, ranking.table())

    def on_records(self, client, message):
        """Os títulos da season pedida (a atual, sem `season`) e o livro dos recordes (todas as seasons)."""
        self.roll_season()
        history = self.all_history()
        scope = self.season_scope(message.get("season"))
        seasons = {number: self.ranking_for(number).players for number in range(1, self.seasons.number + 1)}
        client.send({"t": "records", "season": scope,
                     "titles": self.titles_of(scope),
                     "race": race_records(self.record_book, seasons), "track": track_records(history),
                     "career": career_records(history, self.seasons.champions)})

    def on_playstyles(self, client, _message):
        """Jeito de jogar de quem está no ranking (todas as seasons somadas), para os bots imitarem."""
        self.roll_season()
        season = self.seasons.number
        styles = playstyles(self.ranking_for(season).players, season_builds(LOADOUTS_FILE, season))
        if not styles:                            # season recém-aberta: vale a anterior até alguém ter corridas suficientes
            styles = playstyles(self.ranking_for("all").players, season_builds(LOADOUTS_FILE, season - 1))
        client.send({"t": "playstyles", "styles": styles})

    def on_history(self, client, message):
        player, match = clean_text(message.get("player"), NAME_LENGTH), clean_text(message.get("match"), 12)
        scope = self.season_scope(message.get("season"))   # sem season: a atual; a partida pedida pelo número não depende dela
        reply = {"t": "history", "races": self.find_history(player or None, match or None, None if match else scope)}
        if not match:
            reply["players"] = self.history_players(self.history_for(scope))
        if player:
            reply["player"] = player
        if match:
            reply["match"] = match
        client.send(reply)

    def on_chat(self, client, message):
        text = clean_chat(message.get("text"))
        now = time.monotonic()
        if not text or now - client.last_chat < CHAT_INTERVAL:
            return
        client.last_chat = now
        line = {"name": client.name, "text": text}
        self.chat.append(line)
        for member in self.clients:
            member.send({"t": "chat", **line})

    def on_car(self, client, message):
        car = valid_car(message.get("car"))
        if car:
            self.seasons.claim_car(client.name, car)

    def on_profile(self, client, message):
        """Quem entra com um nome recebe os dados de garagem que esse nome guardou (nulo se não há)."""
        name = clean_name(message.get("name"))
        client.send({"t": "profile", "name": name, "data": self.profiles.get(name)})

    def on_profile_save(self, client, message):
        name, data = clean_name(message.get("name")), Profiles.valid(message.get("data"))
        now = time.monotonic()
        if data is None or now - client.last_profile < PROFILE_SAVE_WAIT:
            return
        client.last_profile = now
        self.profiles.put(name, data)

    def on_map_best(self, client, message):
        biome = clean_text(message.get("biome"), 20)
        if biome:
            client.send({"t": "mapbest", "biome": biome, **map_best(self.all_history(), biome)})

    def on_legacy(self, client, _message):
        client.send({"t": "legacy", "players": self.legacy_rows})

    def on_ranking(self, client, message):
        """Sem `week`, o ranking do recorte pedido em `season` (ver season_scope); com a segunda-feira de uma semana, só as
        corridas dela. Vai junto a situação da season atual e os campeões das anteriores."""
        self.roll_season()
        history = self.all_history()
        weeks = sorted({week_of(race.get("at")) for race in history} - {None})
        week = message.get("week") if message.get("week") in weeks else None
        table = week_table(history, week) if week else self.ranking_for(self.season_scope(message.get("season"))).table()
        client.send({"t": "ranking", "players": table, "weeks": weeks, "week": week,
                     "season": {"number": self.seasons.number, "day": len(self.seasons.days), "days": self.seasons.length()}, "champions": self.seasons.champions,
                     "live": message.get("live") is True})

    def on_end_match(self, client, message):
        room = self.admin_room(client)               # o ranking já foi gravado corrida a corrida
        if room is None or room.phase != "playing":
            return
        room.phase = "lobby"
        room.live = None
        state = room.state()
        for member in room.members:
            member.send({"t": "ended", "room": state})
        room.replay, room.score = None, None
        self.dismiss_spectators(room, "match_over")

    @staticmethod
    def allow_game_message(client, room, data):
        """Guarda o rumo de cada carro (snapshots) e barra tiro para trás quando a sala proíbe."""
        if not isinstance(data, dict):
            return True
        if data.get("k") == "s":
            for entry in data.get("r") if isinstance(data.get("r"), list) else []:
                if isinstance(entry, list) and len(entry) > 6 and entry[0] == client.id and isinstance(entry[6], (int, float)):
                    client.yaw = entry[6]
            return True
        if data.get("k") != "shot" or room.back_shots or client.yaw is None:
            return True
        try:
            (fx, _, fz), (ex, _, ez) = data["f"], data["e"]
            dx, dz = ex - fx, ez - fz
            length = math.hypot(dx, dz)
            if length < 0.01:
                return True
            cosine = (dx * -math.sin(client.yaw) + dz * -math.cos(client.yaw)) / length
        except (KeyError, TypeError, ValueError):
            return True
        return cosine >= BACK_SHOT_COS

    def on_game(self, client, message):
        room = client.room
        if room is None or room.phase != "playing" or "d" not in message:
            return
        if not self.allow_game_message(client, room, message["d"]):
            return
        if client is room.host and isinstance(message["d"], dict) and message["d"].get("k") == "go":
            self.start_race(room, message["d"].get("b"))
        if isinstance(message["d"], dict) and message.get("to") is None:   # com destino é repasse a quem entrou no meio
            self.record_choices(room, client, message["d"])
        data = message["d"]                          # a aparência que cada um manda na largada: o carro usado na season
        if isinstance(data, dict) and data.get("k") == "spec" and room.live and client.id in room.live["roster"]:
            car = valid_car(data.get("s"))
            if car:
                self.seasons.record_car(client.name, car)
        outgoing = {"t": "g", "from": client.id, "d": message["d"]}
        target = message.get("to")
        if target is None and isinstance(data, dict):
            room.remember_for_spectators(client, data)
        for member in room.members + (room.spectators if target is None else []):   # o que tem destino é só dos pilotos
            if member is not client and (target is None or member.id == target):
                member.send(outgoing)

    def on_resume(self, client, message):
        token = message.get("token")
        old = self.pending.pop(token, None) if client.room is None else None
        if old is None and client.room is None:
            # Celular que troca de rede volta antes de o servidor perceber que a conexão antiga morreu.
            old = next((other for other in self.clients if other is not client and other.token == token), None)
            if old is not None:
                old.writer.close()
        room = old.room if old is not None else None
        if room is None or old not in room.members:
            return client.send({"t": "resume_failed"})
        if old.grace:
            old.grace.cancel()
        client.id, client.token, client.name, client.yaw = old.id, old.token, old.name, old.yaw
        room.members[room.members.index(old)] = client
        if room.host is old:
            room.host = client
        client.room, old.room = room, None
        client.send({"t": "resumed", "id": client.id, "room": room.state(), "chat": list(self.chat)})
        self.publish_room(room)

    def on_ping(self, client, message):
        client.send({"t": "pong", "s": message.get("s")})   # o cliente mede o tempo de ida e volta

    HANDLERS = {"ping": on_ping, "profile": on_profile, "profile_save": on_profile_save, "hello": on_hello, "create": on_create, "join": on_join, "watch": on_watch, "name": on_name, "leave": on_leave,
                "kick": on_kick, "config": on_config, "start": on_start, "race": on_race, "offer": on_offer, "end": on_end_match, "ranking": on_ranking, "history": on_history, "legacy": on_legacy, "stats": on_stats, "records": on_records, "playstyles": on_playstyles, "combat": on_combat, "car": on_car, "mapbest": on_map_best, "loadout": on_loadout, "chat": on_chat, "resume": on_resume, "g": on_game}

    def handle(self, client, text):
        try:
            message = json.loads(text)
        except ValueError:
            return
        if not isinstance(message, dict):
            return
        handler = self.HANDLERS.get(message.get("t"))
        if handler is None:
            return
        rooms_before = self.room_list()
        handler(self, client, message)
        if self.room_list() != rooms_before:
            self.publish_rooms()

    def connect(self, client):
        self.clients.add(client)
        client.send({"t": "welcome", "id": client.id, "token": client.token})
        client.send({"t": "chatlog", "lines": list(self.chat)})
        client.send(self.champions_message())
        client.send({"t": "rooms", "rooms": self.room_list()})
        self.publish_online()

    def disconnect(self, client):
        self.clients.discard(client)
        self.stop_watching(client)
        self.publish_online()
        if client.room is not None and client.room.members:
            # Quem estava numa sala guarda a vaga por alguns segundos: se voltar com o token, retoma de onde parou.
            self.pending[client.token] = client
            client.grace = asyncio.get_running_loop().call_later(RESUME_GRACE, self.expire, client)
            return
        self.remove_from_room(client)
        self.publish_rooms()

    def expire(self, client):
        if self.pending.pop(client.token, None) is client:
            self.remove_from_room(client)
            self.publish_rooms()



lobby = Lobby()


def encode_frame(text):
    payload = text.encode()
    size = len(payload)
    if size < 126:
        return bytes([0x81, size]) + payload
    if size < 65536:
        return bytes([0x81, 126]) + struct.pack(">H", size) + payload
    return bytes([0x81, 127]) + struct.pack(">Q", size) + payload


async def read_frame(reader):
    """Devolve (opcode, dados). Quadros fragmentados ou grandes demais encerram a conexão."""
    first, second = await reader.readexactly(2)
    finished, opcode, masked, size = first & 0x80, first & 0x0F, second & 0x80, second & 0x7F
    if not finished or not masked:
        raise ConnectionError("quadro inválido")
    if size == 126:
        size = struct.unpack(">H", await reader.readexactly(2))[0]
    elif size == 127:
        size = struct.unpack(">Q", await reader.readexactly(8))[0]
    if size > MAX_FRAME_BYTES:
        raise ConnectionError("quadro grande demais")
    mask = await reader.readexactly(4)
    data = bytearray(await reader.readexactly(size))
    for i in range(size):
        data[i] ^= mask[i % 4]
    return opcode, bytes(data)


async def pump_outgoing(client):
    while True:
        item = await client.queue.get()
        text = client.positions.pop(item[0]) if isinstance(item, tuple) else item
        client.writer.write(encode_frame(text))
        await client.writer.drain()


def keep_backlog_in_queue(writer):
    """Deixa pouco dado esperando no sistema: o atraso se acumula na fila do cliente, onde posições velhas são trocadas."""
    writer.transport.set_write_buffer_limits(0)
    if hasattr(socket, "TCP_NOTSENT_LOWAT"):
        writer.get_extra_info("socket").setsockopt(socket.IPPROTO_TCP, socket.TCP_NOTSENT_LOWAT, UNSENT_LIMIT)


async def serve_websocket(reader, writer, key):
    accept = base64.b64encode(hashlib.sha1((key + WEBSOCKET_GUID).encode()).digest()).decode()
    writer.write((
        "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
    ).encode())
    await writer.drain()

    keep_backlog_in_queue(writer)
    client = Client(writer)
    lobby.connect(client)
    sender = asyncio.create_task(pump_outgoing(client))
    try:
        while True:
            opcode, data = await read_frame(reader)
            if opcode == 8:
                break
            if opcode == 9:
                writer.write(bytes([0x8A, len(data)]) + data if len(data) < 126 else b"")
            elif opcode == 1 and client.allows_message():
                lobby.handle(client, data.decode(errors="ignore"))
    except (asyncio.IncompleteReadError, ConnectionError, OSError):
        pass
    finally:
        sender.cancel()
        lobby.disconnect(client)


def public_file(url_path):
    """Caminho do arquivo pedido, ou None se estiver fora do que o jogo publica."""
    relative = unquote(urlsplit(url_path).path).lstrip("/") or "index.html"
    parts = Path(relative).parts
    if not parts or parts[0] not in PUBLIC_ENTRIES or ".." in parts:
        return None
    # Symlinks de teste continuam dentro da entrada publicada; fora dela, não servem.
    path = (ROOT / relative)
    return path if path.is_file() and path.resolve().is_relative_to((ROOT / parts[0]).resolve()) else None


async def respond(writer, status, body, content_type="text/plain; charset=utf-8", send_body=True):
    head = (
        f"HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {len(body)}\r\n"
        "Cache-Control: no-store\r\nConnection: close\r\n\r\n"
    )
    writer.write(head.encode() + (body if send_body else b""))
    await writer.drain()


async def handle_connection(reader, writer):
    try:
        raw = await reader.readuntil(b"\r\n\r\n")
        if len(raw) > MAX_HEADER_BYTES:
            return await respond(writer, "431 Request Header Fields Too Large", b"")
        lines = raw.decode("latin-1").split("\r\n")
        method, target, _ = lines[0].split(" ", 2)
        headers = {}
        for line in lines[1:]:
            if ":" in line:
                name, value = line.split(":", 1)
                headers[name.strip().lower()] = value.strip()

        if urlsplit(target).path == "/ws" and headers.get("upgrade", "").lower() == "websocket" and "sec-websocket-key" in headers:
            return await serve_websocket(reader, writer, headers["sec-websocket-key"])
        if method not in ("GET", "HEAD"):
            return await respond(writer, "405 Method Not Allowed", b"")

        path = public_file(target)
        if path is None:
            return await respond(writer, "404 Not Found", b"nao encontrado")
        body = await asyncio.to_thread(path.read_bytes)
        content_type = {".js": "text/javascript; charset=utf-8", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8"}.get(
            path.suffix, mimetypes.guess_type(path.name)[0] or "application/octet-stream")
        await respond(writer, "200 OK", body, content_type, method == "GET")
    except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, ConnectionError, OSError, ValueError):
        pass
    finally:
        writer.close()


def local_address():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(("10.255.255.255", 1))     # não envia nada, só descobre a interface
            return probe.getsockname()[0]
    except OSError:
        return "127.0.0.1"


async def main():
    arguments = sys.argv[1:]
    host = "0.0.0.0"
    if "--host" in arguments:
        index = arguments.index("--host")
        host = arguments[index + 1]
        del arguments[index:index + 2]
    port = int(arguments[0]) if arguments else 8000
    server = await asyncio.start_server(handle_connection, host, port, limit=MAX_HEADER_BYTES)
    print(f"CTI Racers em http://localhost:{port}")
    if host == "0.0.0.0":
        print(f"Na mesma rede, os outros jogadores abrem http://{local_address()}:{port}")
    sys.stdout.flush()
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
