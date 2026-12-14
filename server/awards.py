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
TITLE_IDS = ("chosen",) + tuple(title for title, _, _ in TITLE_STATS)

LATE_TITLES = ("diehard",)      # criados depois da season 1: o servidor os acrescenta nas seasons já encerradas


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
    return titles


# Recordes de uma única corrida: (id, valor tirado das estatísticas dela; 0 não conta, 1 = maior é melhor, -1 = menor)
SINGLE_RACE = (
    ("kills", 1), ("killStreak", 1), ("longestKill", 1), ("shots", 1), ("trapsScored", 1), ("deaths", 1), ("caught", 1),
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
    for race in history:
        for racer in race.get("racers", []):
            if not racer.get("human"):
                continue
            key = racer["name"].casefold()
            for streaks, counted in ((wins, racer["position"] == 1), (podiums, racer["position"] <= 3)):
                streak = streaks.setdefault(key, [0, 0, racer["name"]])
                streak[0] = streak[0] + 1 if counted else 0
                streak[1] = max(streak[1], streak[0])
            if racer["position"] == 1:
                day = day_wins.setdefault((key, str(race.get("at"))[:10]), [0, racer["name"]])
                day[0] += 1

    titles = {}
    for champion in champions:
        titles[champion["name"]] = titles.get(champion["name"], 0) + 1
    best_season = max(champions, key=lambda champion: champion.get("rating", 0), default=None)

    return [
        top("seasons", titles.items()),
        {"id": "rating", "name": best_season["name"], "value": best_season["rating"], "season": best_season["season"]} if best_season else {"id": "rating"},
        top("winStreak", ((name, best) for _, best, name in wins.values())),
        top("podiumStreak", ((name, best) for _, best, name in podiums.values())),
        top("dayWins", ((name, count) for count, name in day_wins.values())),
    ]
