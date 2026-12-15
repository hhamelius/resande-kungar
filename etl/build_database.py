#!/usr/bin/env python3
"""Builds resande_kungar.sqlite from all data/*_charters.csv files and rulers.csv.

Run again whenever the CSV files change: the database is rebuilt from scratch every
time and the CSV files are never modified.

    python3 build_database.py

The CSV files are hand-edited source data and keep their Swedish column names and
values. This script translates them to the English codes used in the database.
"""
import calendar, csv, re, sqlite3, sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA_DIR = HERE / "data"
DATABASE_PATH = HERE / "resande_kungar.sqlite"
csv.field_size_limit(10**9)

# Swedish values in the CSV files -> English codes in the database
CERTAINTY = {"hög": "high", "medel": "medium", "låg": "low"}
PLACE_TYPE = {"plats": "place", "socken": "parish", "härad": "hundred", "landskap": "province"}
LOCATION_PRECISION = {**PLACE_TYPE, "område": "area", "okänd": "unknown"}
# From fine to coarse; 'area' and 'unknown' are not ranked
PRECISION_ORDER = ["place", "parish", "hundred", "province"]
# Coordinate certainty for charters whose coordinate comes from places.csv
COORDINATE_CERTAINTY_BY_IDENTIFICATION = {"certain": "high", "probable": "medium", "guess": "low", "unidentified": "low"}
IDENTIFICATION = {"säker": "certain", "trolig": "probable", "gissning": "guess",
                  "ej identifierad": "unidentified"}


def translate(mapping, value, context):
    """Looks up a Swedish CSV value; stops with a clear message if it is not a known value."""
    try:
        return mapping[value]
    except KeyError:
        sys.exit(f"{context}: unknown value '{value}', expected one of {sorted(mapping)}")


def parse_certainty(text, has_place, has_coordinates, context):
    """'hög (ort) / medel (koordinat)' -> ('high', 'medium'). A single level applies to both."""
    normalised = (text or "").strip().lower()
    match = re.match(r"(hög|medel|låg) \(ort\) / (?:(hög|medel|låg) \(koordinat\)|koordinat saknas)", normalised)
    if match:
        place = CERTAINTY[match.group(1)]
        coordinates = CERTAINTY[match.group(2)] if match.group(2) else "missing"
    else:
        level = next((CERTAINTY[word] for word in CERTAINTY if normalised.startswith(word)), None)
        if level is None:
            sys.exit(f"{context}: unknown certainty '{text}', expected it to start with hög, medel or låg")
        place = coordinates = level
    if not has_place:
        place = "missing"
    if not has_coordinates:
        coordinates = "missing"
    return place, coordinates


def parse_place_evidence(place_source_text, context):
    """Classifies the ort_kalla column by how it starts; unknown wordings stop the build."""
    text = (place_source_text or "").strip().lower()
    if text.startswith("i brevet"): return "in_charter"
    if text.startswith("sdhk"): return "sdhk_place_field"
    if text.startswith("härledd"): return "inferred"
    if text.startswith("endast strömberg"): return "book_only"
    if text in ("", "saknas"): return "missing"
    sys.exit(f"{context}: unknown ort_kalla '{place_source_text}', expected it to start with "
             "'i brevet', 'SDHK', 'härledd', 'endast Strömberg' or 'saknas'")


def date_precision(date_from_text, date_to_text, context):
    """Classifies a date range. 'month' and 'year' require the range to cover exactly that period."""
    try:
        date_from, date_to = date.fromisoformat(date_from_text), date.fromisoformat(date_to_text)
    except ValueError:
        sys.exit(f"{context}: invalid date range '{date_from_text}'–'{date_to_text}', expected YYYY-MM-DD")
    if date_from > date_to:
        sys.exit(f"{context}: date range ends before it starts ('{date_from_text}'–'{date_to_text}')")
    if date_from == date_to: return "day"
    if date_from.year == date_to.year and (date_from.month, date_from.day, date_to.month, date_to.day) == (1, 1, 12, 31):
        return "year"
    last_day_of_month = calendar.monthrange(date_from.year, date_from.month)[1]
    if (date_from.year, date_from.month) == (date_to.year, date_to.month) and date_from.day == 1 \
            and date_to.day == last_day_of_month:
        return "month"
    return "range"


def stromberg_status(text):
    """The stromberg_bok column starts with 'ja', 'nej' or 'okänt', optionally followed by details."""
    normalised = (text or "").strip().lower()
    for swedish, code in (("ja", "yes"), ("nej", "no"), ("okänt", "unknown")):
        if normalised.startswith(swedish): return code
    return "unknown"


def main():
    rulers = list(csv.DictReader(open(HERE / "rulers.csv", encoding="utf-8")))
    ruler_by_alias = {}
    for ruler in rulers:
        for alias in {ruler["namn"], ruler["alias"], ruler["regent_id"]}:
            ruler_by_alias[alias.strip().lower()] = ruler["regent_id"]
    ruler_by_source_file = {r["kallfil"]: r["regent_id"] for r in rulers if r["kallfil"]}

    if DATABASE_PATH.exists(): DATABASE_PATH.unlink()
    connection = sqlite3.connect(DATABASE_PATH)
    connection.executescript((HERE / "schema.sql").read_text(encoding="utf-8"))

    for dynasty in sorted({r["att"] for r in rulers}):
        connection.execute("INSERT INTO dynasty(name) VALUES (?)", (dynasty,))
    dynasty_ids = {name: dynasty_id for dynasty_id, name in connection.execute("SELECT dynasty_id, name FROM dynasty")}
    for ruler in rulers:
        connection.execute("INSERT INTO ruler VALUES (?,?,?,?,?,?,?,?)", (
            ruler["regent_id"], ruler["namn"], ruler["roll"], 1 if ruler["formellt_regent"] == "ja" else 0,
            dynasty_ids[ruler["att"]], int(ruler["regering_fran"]), int(ruler["regering_till"]),
            ruler["anmarkning"] or None))

    warnings = []
    place_ids = {}
    charter_id_by_sdhk = {}
    # additional_charters.csv: charters the per-ruler CSV files missed (those files are never changed)
    for source_file in sorted(DATA_DIR.glob("*_charters.csv")) + [HERE / "additional_charters.csv"]:
        if not source_file.exists(): continue
        for row in csv.DictReader(open(source_file, encoding="utf-8")):
            row = {key: (value or "").strip() for key, value in row.items()}
            # Issuers: column 'utfardare' or 'regent', otherwise the ruler the file belongs to
            issuer_names = row.get("utfardare") or row.get("regent")
            if issuer_names:
                ruler_ids = []
                for issuer_name in re.split(r"\s+och\s+", issuer_names):
                    ruler_id = ruler_by_alias.get(issuer_name.lower())
                    if not ruler_id:
                        sys.exit(f"{source_file.name}: unknown issuer '{issuer_name}' (add it as a name or alias in rulers.csv)")
                    ruler_ids.append(ruler_id)
            elif source_file.name in ruler_by_source_file:
                ruler_ids = [ruler_by_source_file[source_file.name]]
            else:
                warnings.append(f"{source_file.name}: file missing from rulers.csv, skipping"); break

            place_name = row["ort"]
            has_coordinates = bool(row["lat"] and row["lon"])
            if place_name in place_ids and has_coordinates:
                # The place exists but without coordinates (e.g. from a file read earlier): complete it
                connection.execute(
                    "UPDATE place SET latitude=?, longitude=?, is_identified=1 WHERE place_id=? AND latitude IS NULL",
                    (float(row["lat"]), float(row["lon"]), place_ids[place_name]))
            if place_name and place_name not in place_ids:
                cursor = connection.execute(
                    "INSERT INTO place(name, latitude, longitude, is_identified) VALUES (?,?,?,?)", (
                        place_name, float(row["lat"]) if has_coordinates else None,
                        float(row["lon"]) if has_coordinates else None, int(has_coordinates)))
                place_ids[place_name] = cursor.lastrowid
            sdhk_id = int(row["sdhk_id"]) if row["sdhk_id"] else None
            row_context = f"{source_file.name}, SDHK {sdhk_id or '-'}"
            place_certainty, coordinate_certainty = parse_certainty(
                row["sakerhet"], bool(place_name), has_coordinates, row_context)

            if sdhk_id is not None and sdhk_id in charter_id_by_sdhk:   # joint charter listed in several files
                charter_id = charter_id_by_sdhk[sdhk_id]
            else:
                cursor = connection.execute("""INSERT INTO charter(sdhk_id, date_from, date_to, date_precision,
                    place_id, place_source_text, place_evidence, place_certainty, coordinate_certainty,
                    certainty_source_text, recipient_and_content, note)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""", (
                    sdhk_id, row["datum_fran"], row["datum_till"], date_precision(row["datum_fran"], row["datum_till"], row_context),
                    place_ids.get(place_name), row["ort_kalla"] or None, parse_place_evidence(row["ort_kalla"], row_context),
                    place_certainty, coordinate_certainty, row["sakerhet"], row.get("mottagare_innehall") or None,
                    row["anmarkning"] or None))
                charter_id = cursor.lastrowid
                if sdhk_id is not None: charter_id_by_sdhk[sdhk_id] = charter_id
            for ruler_id in ruler_ids:
                connection.execute("INSERT OR IGNORE INTO charter_issuer VALUES (?,?)", (charter_id, ruler_id))
            if sdhk_id is not None:
                connection.execute("INSERT OR IGNORE INTO charter_source VALUES (?,?,?,?,?)",
                                   (charter_id, "SDHK", "yes", f"SDHK {sdhk_id}", source_file.name))
            connection.execute("INSERT OR IGNORE INTO charter_source VALUES (?,?,?,?,?)", (
                charter_id, "Strömberg", stromberg_status(row["stromberg_bok"]), row["stromberg_bok"] or None,
                source_file.name))

    # Place overrides for single charters (charter_place_overrides.csv): when the same place name refers to
    # different places in different charters
    overrides_file = HERE / "charter_place_overrides.csv"
    if overrides_file.exists():
        for override in csv.DictReader(open(overrides_file, encoding="utf-8")):
            place_name = override["ort"].strip()
            if place_name not in place_ids:
                place_ids[place_name] = connection.execute(
                    "INSERT INTO place(name, is_identified) VALUES (?, 0)", (place_name,)).lastrowid
            updated = connection.execute("UPDATE charter SET place_id=? WHERE sdhk_id=?",
                                         (place_ids[place_name], int(override["sdhk_id"]))).rowcount
            if not updated: warnings.append(f"{overrides_file.name}: SDHK {override['sdhk_id']} does not exist")

    # Geographic precision per place comes from places.csv. Every place must be listed there:
    # type, precision, identification and radius are judgements that are never guessed by the script.
    places_file = HERE / "places.csv"
    curated_places = {r["ort"]: r for r in csv.DictReader(open(places_file, encoding="utf-8"))}
    all_places = connection.execute("SELECT place_id, name FROM place ORDER BY name").fetchall()
    missing_places = [name for _, name in all_places if name not in curated_places]
    if missing_places:
        sys.exit("Places missing from places.csv (add them with ortstyp, lagesprecision, identifiering and radie_km):\n  "
                 + "\n  ".join(missing_places))
    for place_id, place_name in all_places:
        curated = curated_places[place_name]
        context = f"places.csv, '{place_name}'"
        place_type = translate(PLACE_TYPE, curated["ortstyp"], context)
        location_precision = translate(LOCATION_PRECISION, curated["lagesprecision"], context)
        identification = translate(IDENTIFICATION, curated["identifiering"], context)
        if (location_precision in PRECISION_ORDER
                and PRECISION_ORDER.index(location_precision) < PRECISION_ORDER.index(place_type)):
            sys.exit(f"{context}: lagesprecision '{curated['lagesprecision']}' is finer than ortstyp '{curated['ortstyp']}'")
        if (location_precision == "unknown") != (identification == "unidentified"):
            sys.exit(f"{context}: lagesprecision 'okänd' and identifiering 'ej identifierad' must be used together "
                     f"(got '{curated['lagesprecision']}' and '{curated['identifiering']}')")
        if location_precision == "area" and not curated["radie_km"]:
            sys.exit(f"{context}: lagesprecision 'område' needs radie_km, which gives the size of the area")
        if location_precision == "unknown" and curated.get("lat"):
            sys.exit(f"{context}: a place with lagesprecision 'okänd' has no coordinate")
        values = (place_type, location_precision, identification,
                  float(curated["radie_km"]) if curated["radie_km"] else None,
                  curated["kommentar"] or None)
        connection.execute(
            "UPDATE place SET place_type=?, location_precision=?, identification=?, uncertainty_radius_km=?, "
            "comment=? WHERE place_id=?",
            (*values, place_id))
        connection.execute("UPDATE place SET review_reason=? WHERE place_id=?",
                           (curated.get("granska") or None, place_id))
        # Coordinates in places.csv replace or complete those in the per-ruler CSV (which is never changed).
        # Charters that had no coordinate get a coordinate certainty that follows the place's identification
        # (decided by the owner 2026-12-15, see README "Antaganden").
        if curated.get("lat") and curated.get("lon"):
            connection.execute("UPDATE place SET latitude=?, longitude=?, is_identified=1 WHERE place_id=?",
                               (float(curated["lat"]), float(curated["lon"]), place_id))
            certainty = COORDINATE_CERTAINTY_BY_IDENTIFICATION[identification]
            connection.execute(
                "UPDATE charter SET coordinate_certainty=? WHERE place_id=? AND coordinate_certainty='missing'",
                (certainty, place_id))

    # SDHK metadata
    sdhk_file = DATA_DIR / "sdhk" / "sdhk_charters.csv"
    if sdhk_file.exists():
        connection.executemany("INSERT OR IGNORE INTO sdhk_record VALUES (?,?,?,?,?,?)", (
            (int(r["sdhk_id"]), r["sprak"], r["datum"], r["datum_fran"], r["datum_till"], r["ort"] or None)
            for r in csv.DictReader(open(sdhk_file, encoding="utf-8"))))
    connection.commit()

    for table in ("ruler", "place", "charter", "charter_issuer", "charter_source", "sdhk_record"):
        print(f"{table:15} {connection.execute(f'SELECT count(*) FROM {table}').fetchone()[0]}")
    for warning in warnings: print("WARNING:", warning, file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except BaseException as error:  # also KeyboardInterrupt
        # Never leave a half-built database behind that could be used by mistake
        if not (isinstance(error, SystemExit) and error.code in (0, None)) and DATABASE_PATH.exists():
            DATABASE_PATH.unlink()
        raise
