"""Títulos da season e o livro dos recordes. Só faz contas: quem lê e grava o ranking e o histórico é o server.py."""
import json

TITLE_MIN_RACES = 10            # corridas disputadas na season para disputar um título (o do líder segue a regra do ranking)

# Na ordem em que um jogador com vários mostra o primeiro: (id, valor do registro na season, 1 = maior é melhor, -1 = menor)
TITLE_STATS = (
    ("killer", lambda e: e.get("combatKills", 0) / e["races"], 1),
    ("diehard", lambda e: e.get("combatKills", 0) / max(1, e.get("deaths", 0)), 1),   # sem nenhuma morte, vale o total de abates
    ("hitman", lambda e: e.get("hits", 0) / e["shots"] if e.get("shots") else None, 1),
    ("jigsaw", lambda e: e.get("trapsScored", 0) / e["races"], 1),
    ("indestructible", lambda e: e.get("deaths", 0) / e["races"], -1),
    ("sniper", lambda e: e.get("longestKill", 0), 1),
)
TITLE_IDS = ("chosen", "mvp") + tuple(title for title, _, _ in TITLE_STATS)

LATE_TITLES = ("diehard", "mvp")      # criados depois da season 1: o servidor os acrescenta nas seasons já encerradas


MVP_MIN_RACES = 30             # corridas na season para entrar na disputa do MVP
# Fundamentos do MVP e o peso de cada um (soma 100). Dentro da season, cada medida vai de 0 (o pior jogador) a 100 (o melhor).
MVP_WEIGHTS = {"race": 40, "kills": 15, "efficiency": 15, "aim": 10, "traps": 10, "lead": 5, "defense": 5}


def all_around(players):
    """Pontuação geral (0 a 100) de quem disputa o MVP: {nome: pontos}. Mede todos os fundamentos, e a corrida pesa mais:
    corrida (nota do ranking e taxa de vitória), abates qualificados por corrida, abates por morte, mira, armadilhas que
    pegaram alguém por corrida, liderança (tempo na frente e pontas perdidas) e defesa (quedas em armadilha).
    Sem pelo menos dois disputando não há com quem comparar e o dicionário vem vazio."""
    pool = {name: entry for name, entry in players.items() if entry.get("races", 0) >= MVP_MIN_RACES and entry.get("combatRaces", 0)}
    if len(pool) < 2:
        return {}
    measures = {}
    for name, e in pool.items():
        races = e["races"]
        measures[name] = {
            "rating": 100 * e.get("score", 0) / races, "wins": 100 * e.get("wins", 0) / races,
            "kills": e.get("qualityKills", 0) / races, "kd": e.get("combatKills", 0) / max(1, e.get("deaths", 0)),
            "aim": e.get("hits", 0) / e["shots"] if e.get("shots") else 0, "traps": e.get("trapsScored", 0) / races,
            "front": 100 * e.get("leadTime", 0) / e["leadRaceTime"] if e.get("leadRaceTime") else 0,
            "lost": e.get("leadLost", 0) / races, "caught": e.get("caught", 0) / races,
        }

    def scaled(key, lower_is_better=False):
        values = [m[key] for m in measures.values()]
        low, high = min(values), max(values)
        if high == low:
            return dict.fromkeys(measures, 50.0)
        return {name: 100 * ((high - m[key]) if lower_is_better else (m[key] - low)) / (high - low) for name, m in measures.items()}

    rating, wins, kills, kd, aim, traps, front, lost, caught = (
        scaled("rating"), scaled("wins"), scaled("kills"), scaled("kd"), scaled("aim"), scaled("traps"), scaled("front"), scaled("lost", True), scaled("caught", True))
    parts = {name: {"race": 0.6 * rating[name] + 0.4 * wins[name], "kills": kills[name], "efficiency": kd[name], "aim": aim[name],
                    "traps": traps[name], "lead": 0.6 * front[name] + 0.4 * lost[name], "defense": caught[name]} for name in measures}
    return {name: sum(parts[name][key] * weight for key, weight in MVP_WEIGHTS.items()) / sum(MVP_WEIGHTS.values()) for name in measures}


def season_titles(players, table):
    """Os títulos de uma season, cada um com um único dono: [{"id", "name", "value"}]. `players` são os registros do
    ranking dela e `table` a classificação. Empate fica com quem tem mais corridas. Título que ninguém alcançou não vem."""
    titles = []
    leader = next((row for row in table if row["ranked"]), None)
    if leader:
        titles.append({"id": "chosen", "name": leader["name"], "value": leader["rating"]})
    # Sem nenhum combate registrado não há o que comparar (0 mortes não é ser o melhor).
    eligible = [(name, entry) for name, entry in players.items() if entry.get("races", 0) >= TITLE_MIN_RACES and entry.get("combatRaces", 0)]
    for title, value_of, direction in TITLE_STATS:
        ranked = [(value_of(entry), entry["races"], name) for name, entry in eligible]
        ranked = [row for row in ranked if row[0] is not None and (direction < 0 or row[0] > 0)]
        if ranked:
            value, _, name = min(ranked, key=lambda row: (-direction * row[0], -row[1], row[2].casefold()))
            titles.append({"id": title, "name": name, "value": round(value, 3)})
    scores = all_around(players)
    if scores:                                   # empate fica com quem tem mais corridas
        name = max(scores, key=lambda key: (round(scores[key], 6), players[key]["races"]))
        titles.append({"id": "mvp", "name": name, "value": round(scores[name], 1)})
    return sorted(titles, key=lambda title: TITLE_IDS.index(title["id"]))


# Recordes de uma única corrida: (id, valor tirado das estatísticas dela; 0 não conta, 1 = maior é melhor, -1 = menor)
SINGLE_RACE = (
    ("kills", 1), ("killStreak", 1), ("longestKill", 1), ("damage", 1), ("shots", 1), ("trapsScored", 1), ("deaths", 1), ("caught", 1),
    ("drift", 1), ("air", 1), ("topSpeed", 1), ("finishHealth", -1),
)
SEASON_KEPT = ("killStreak", "longestKill")     # o ranking de cada season já guardava esses dois antes do livro existir


class RecordBook:
    """Melhores marcas numa única corrida. O histórico não guarda o combate de cada uma, então elas são anotadas aqui
    à medida que chegam. Quem só empata não toma o recorde."""

    def __init__(self, path):
        self.path = path
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            data = {}
        self.records = data if isinstance(data, dict) else {}

    def update(self, name, stats, race):
        """`race`: {"at", "biome", "season"} da corrida de onde as estatísticas vieram."""
        broken = False
        for record, direction in SINGLE_RACE:
            value, best = stats.get(record), self.records.get(record)
            if value and (best is None or direction * value > direction * best["value"]):
                self.records[record] = {"name": name, "value": value, **race}
                broken = True
        if not broken:
            return
        try:
            temporary = self.path.with_suffix(".tmp")
            temporary.write_text(json.dumps(self.records, ensure_ascii=False), encoding="utf-8")
            temporary.replace(self.path)
        except OSError:
            pass


def race_records(book, seasons):
    """`seasons`: número -> registros do ranking daquela season."""
    rows = []
    for record, _ in SINGLE_RACE:
        best = book.records.get(record)
        if record in SEASON_KEPT:
            for season, players in sorted(seasons.items()):
                for name, entry in players.items():
                    if entry.get(record, 0) > (best["value"] if best else 0):
                        best = {"name": name, "value": entry[record], "season": season}
        rows.append({**(best or {}), "id": record})
    return rows + season_records(seasons)


def season_records(seasons):
    """Recordes de uma season inteira, tirados dos rankings (valem para as seasons já encerradas também). Os de taxa só contam
    com MVP_MIN_RACES corridas na season. `seasons`: número -> registros do ranking daquela season."""
    # id -> (valor de um jogador na season ou None, precisa das corridas mínimas)
    measures = {
        "seasonKills": (lambda e: e.get("combatKills", 0), False),
        "seasonKd": (lambda e: e.get("combatKills", 0) / max(1, e.get("deaths", 0)) if e.get("combatRaces") else None, True),
        "seasonAim": (lambda e: e.get("hits", 0) / e["shots"] if e.get("shots") else None, True),
        "seasonWins": (lambda e: e.get("wins", 0), False),
        "seasonLead": (lambda e: e["leadTime"] / e["leadRaceTime"] if e.get("leadRaceTime") else None, True),
    }
    rows = []
    for record, (value_of, needs_races) in measures.items():
        best = None
        for season, players in sorted(seasons.items()):
            for name, entry in sorted(players.items(), key=lambda item: item[0].casefold()):
                if needs_races and entry.get("races", 0) < MVP_MIN_RACES:
                    continue
                value = value_of(entry)
                if value and (best is None or value > best["value"]):
                    best = {"name": name, "value": round(value, 3), "season": season}
        rows.append({**(best or {}), "id": record})
    best = None                                  # a maior pontuação de MVP de todas as seasons (a nota vale dentro da season dela)
    for season, players in sorted(seasons.items()):
        for name, score in sorted(all_around(players).items(), key=lambda item: item[0].casefold()):
            if best is None or score > best["value"]:
                best = {"name": name, "value": round(score, 1), "season": season}
    rows.append({**(best or {}), "id": "mvpScore"})
    return rows


def track_records(history):
    """As chegadas mais apertada e mais folgada entre o 1º e o 2º."""
    closest, widest = None, None
    for race in history:
        finished = sorted((r for r in race.get("racers", []) if r.get("time") and not r.get("left")), key=lambda r: r["position"])
        if len(finished) < 2 or not finished[0].get("human") or finished[0]["position"] != 1 or finished[1]["position"] != 2:
            continue
        gap = {"name": finished[0]["name"], "other": finished[1]["name"], "value": round(finished[1]["time"] - finished[0]["time"], 2),
               "at": race.get("at"), "season": race.get("season", 1), "biome": race.get("biome")}
        if gap["value"] < 0:
            continue
        if closest is None or gap["value"] < closest["value"]:
            closest = {"id": "closest", **gap}
        if widest is None or gap["value"] > widest["value"]:
            widest = {"id": "widest", **gap}
    return [row for row in (closest, widest) if row]


def career_records(history, champions):
    """Sequências, melhor dia e marcas de campeão, de todas as seasons."""
    def top(record, values):
        name, value = max(values, key=lambda item: item[1], default=(None, 0))
        return {"id": record, "name": name, "value": value} if value else {"id": record}

    wins, podiums, day_wins = {}, {}, {}        # nome (casefold) -> [atual, melhor, nome]; (nome, dia) -> [vitórias, nome]
    match_wins = {}                              # (partida, nome) -> [vitórias, nome, season, quando]
    for race in history:
        for racer in race.get("racers", []):
            if not racer.get("human"):
                continue
            key = racer["name"].casefold()
            for streaks, counted in ((wins, racer["position"] == 1), (podiums, racer["position"] <= 3)):
                streak = streaks.setdefault(key, [0, 0, racer["name"]])
                streak[0] = streak[0] + 1 if counted else 0
                streak[1] = max(streak[1], streak[0])
            if racer["position"] == 1 and race.get("match"):
                in_match = match_wins.setdefault((race["match"], key), [0, racer["name"], race.get("season", 1), None])
                in_match[0] += 1
                in_match[3] = race.get("at")
            if racer["position"] == 1:
                day = day_wins.setdefault((key, str(race.get("at"))[:10]), [0, racer["name"]])
                day[0] += 1

    titles = {}
    for champion in champions:
        titles[champion["name"]] = titles.get(champion["name"], 0) + 1
    best_season = max(champions, key=lambda champion: champion.get("rating", 0), default=None)

    best_match = max(match_wins.values(), key=lambda item: item[0], default=None)
    return [
        {"id": "matchWins", "name": best_match[1], "value": best_match[0], "season": best_match[2], "at": best_match[3]} if best_match else {"id": "matchWins"},
        top("seasons", titles.items()),
        {"id": "rating", "name": best_season["name"], "value": best_season["rating"], "season": best_season["season"]} if best_season else {"id": "rating"},
        top("winStreak", ((name, best) for _, best, name in wins.values())),
        top("podiumStreak", ((name, best) for _, best, name in podiums.values())),
        top("dayWins", ((name, count) for count, name in day_wins.values())),
    ]
