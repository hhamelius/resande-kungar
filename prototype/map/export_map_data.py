#!/usr/bin/env python3
"""Writes karta_data.json for the prototype map from etl/resande_kungar.sqlite.

The prototype (index.html) is frozen as a reference and still reads the original
Swedish keys and values. This script translates the English database back to that
format, so the prototype keeps working without being changed.

    python3 ../../etl/build_database.py && python3 export_map_data.py
"""
import json, sqlite3
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATABASE_PATH = HERE.parent.parent / "etl" / "resande_kungar.sqlite"
OUTPUT_PATH = HERE / "karta_data.json"

# English codes in the database -> Swedish values the prototype expects
SWEDISH_VALUES = {
    "date_precision": {"day": "dag", "month": "manad", "year": "ar", "range": "intervall"},
    "place_evidence": {"in_charter": "i_brevet", "sdhk_place_field": "sdhk_ortfalt", "inferred": "harledd", "book_only": "endast_bok", "missing": "saknas"},
    "certainty": {"high": "hög", "medium": "medel", "low": "låg", "missing": "saknas"},
    # The frozen map has a single level (ort_niva). It gets the location precision; an 'area'
    # is shown like a province (an uncertain region), 'unknown' as unidentified.
    "location_precision": {"place": "plats", "parish": "socken", "hundred": "harad", "province": "landskap",
                           "area": "landskap", "unknown": "oidentifierad"},
    "identification": {"certain": "säker", "probable": "trolig", "guess": "gissning", "unidentified": "ej identifierad"},
    "status": {"yes": "ja", "no": "nej", "unknown": "okänt"},
}


def rows(connection, query):
    cursor = connection.execute(query)
    columns = [description[0] for description in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def swedish(kind, value):
    return None if value is None else SWEDISH_VALUES[kind][value]


def main():
    connection = sqlite3.connect(DATABASE_PATH)
    rulers = [{
        "regent_id": r["ruler_id"], "namn": r["name"], "roll": r["role"], "formellt_regent": r["is_formal_ruler"],
        "att_id": r["dynasty_id"], "regering_fran": r["reign_start"], "regering_till": r["reign_end"],
        "anmarkning": r["note"], "att": r["dynasty_name"],
    } for r in rows(connection, """SELECT r.*, d.name AS dynasty_name FROM ruler r
                                   LEFT JOIN dynasty d USING (dynasty_id) ORDER BY reign_start""")]
    charters = [{
        "brev_id": c["charter_id"], "sdhk_id": c["sdhk_id"], "datum_fran": c["date_from"], "datum_till": c["date_to"],
        "datum_precision": swedish("date_precision", c["date_precision"]), "ort_id": c["place_id"],
        "ort_kalla": c["place_source_text"], "ort_belagg": swedish("place_evidence", c["place_evidence"]),
        "sakerhet_ort": swedish("certainty", c["place_certainty"]),
        "sakerhet_koord": swedish("certainty", c["coordinate_certainty"]),
        "sakerhet_text": c["certainty_source_text"], "mottagare_innehall": c["recipient_and_content"],
        "anmarkning": c["note"], "ort": c["place_name"], "lat": c["latitude"], "lon": c["longitude"],
        "ort_niva": swedish("location_precision", c["location_precision"]), "ort_identifiering": swedish("identification", c["identification"]),
        "radie_km": c["uncertainty_radius_km"], "ort_kommentar": c["comment"], "ort_granska": c["review_reason"],
        "utfardare": c["issuers"].split(","), "stromberg": swedish("status", c["in_stromberg"]),
    } for c in rows(connection, """
        SELECT c.*, p.name AS place_name, p.latitude, p.longitude, p.location_precision, p.identification,
               p.uncertainty_radius_km, p.comment, p.review_reason,
               (SELECT group_concat(ruler_id) FROM charter_issuer WHERE charter_id = c.charter_id) AS issuers,
               (SELECT status FROM charter_source WHERE charter_id = c.charter_id AND source = 'Strömberg'
                  ORDER BY CASE status WHEN 'yes' THEN 0 WHEN 'no' THEN 1 ELSE 2 END LIMIT 1) AS in_stromberg
        FROM charter c LEFT JOIN place p USING (place_id) ORDER BY date_from""")]
    data = {"regenter": rulers, "brev": charters}
    OUTPUT_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{OUTPUT_PATH} ({len(charters)} charters)")


if __name__ == "__main__":
    main()
