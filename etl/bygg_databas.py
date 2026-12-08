#!/usr/bin/env python3
"""Bygger resande_kungar.sqlite från alla data/*_brev.csv + regenter.csv.

Kör om skriptet när nya regent-CSV:er läggs till: databasen byggs om från
grunden varje gång, CSV-filerna ändras aldrig.

    python3 bygg_databas.py
"""
import csv, json, re, sqlite3, sys
from pathlib import Path

HÄR = Path(__file__).resolve().parent
DATA = HÄR / "data"
DB = HÄR / "resande_kungar.sqlite"
JSON_UT = HÄR / "karta_data.json"
csv.field_size_limit(10**9)

NIVÅER = ("hög", "medel", "låg")


def tolka_sakerhet(text, har_ort, har_koord):
    """'hög (ort) / medel (koordinat)' -> ('hög','medel')."""
    t = (text or "").strip().lower()
    m = re.match(r"(hög|medel|låg) \(ort\) / (?:(hög|medel|låg) \(koordinat\)|koordinat saknas)", t)
    if m:
        ort, koord = m.group(1), m.group(2) or "saknas"
    else:
        niv = next((n for n in NIVÅER if t.startswith(n)), None)
        ort = koord = niv
    if not har_ort:
        ort = "saknas"
    if not har_koord:
        koord = "saknas"
    return ort, koord


def tolka_belagg(ort_kalla):
    k = (ort_kalla or "").lower()
    if k.startswith("i brevet"): return "i_brevet"
    if k.startswith("härledd"): return "harledd"
    if "strömberg" in k or "bok" in k: return "endast_bok"
    return "saknas"


def precision(fran, till):
    if fran == till: return "dag"
    if fran[:4] == till[:4] and fran[5:] == "01-01" and till[5:] == "12-31": return "ar"
    if fran[:7] == till[:7] and fran[8:] == "01" and till[8:] >= "28": return "manad"
    return "intervall"


def stromberg_status(t):
    t = (t or "").strip().lower()
    for s in ("ja", "nej", "okänt"):
        if t.startswith(s): return s
    return "okänt"


def main():
    regenter = list(csv.DictReader(open(HÄR / "regenter.csv", encoding="utf-8")))
    alias = {}
    for r in regenter:
        for a in {r["namn"], r["alias"], r["regent_id"]}:
            alias[a.strip().lower()] = r["regent_id"]
    fil_regent = {r["kallfil"]: r["regent_id"] for r in regenter if r["kallfil"]}

    if DB.exists(): DB.unlink()
    con = sqlite3.connect(DB)
    con.executescript((HÄR / "schema.sql").read_text(encoding="utf-8"))

    atter = sorted({r["att"] for r in regenter})
    for a in atter: con.execute("INSERT INTO att(namn) VALUES (?)", (a,))
    att_id = {n: i for i, n in con.execute("SELECT att_id, namn FROM att")}
    for r in regenter:
        con.execute("INSERT INTO regent VALUES (?,?,?,?,?,?,?,?)", (
            r["regent_id"], r["namn"], r["roll"], 1 if r["formellt_regent"] == "ja" else 0,
            att_id[r["att"]], int(r["regering_fran"]), int(r["regering_till"]), r["anmarkning"] or None))

    varningar = []
    ort_id = {}
    sdhk_till_brev = {}
    # tillagg_brev.csv: brev som regent-CSV:erna missat (de ändras aldrig)
    for f in sorted(DATA.glob("*_brev.csv")) + [HÄR / "tillagg_brev.csv"]:
        if not f.exists(): continue
        for rad in csv.DictReader(open(f, encoding="utf-8")):
            rad = {k: (v or "").strip() for k, v in rad.items()}
            # utfärdare: kolumn 'utfardare'/'regent', annars filens regent
            namn = rad.get("utfardare") or rad.get("regent")
            if namn:
                ids = []
                for del_ in re.split(r"\s+och\s+", namn):
                    rid = alias.get(del_.lower())
                    if not rid: varningar.append(f"{f.name}: okänd utfärdare '{del_}'")
                    else: ids.append(rid)
            elif f.name in fil_regent:
                ids = [fil_regent[f.name]]
            else:
                varningar.append(f"{f.name}: filen saknas i regenter.csv, hoppar över"); break

            har_koord = bool(rad["lat"] and rad["lon"])
            if rad["ort"] in ort_id and har_koord:
                # orten finns redan men utan koordinat (t.ex. från en fil som lästs tidigare): komplettera
                con.execute("UPDATE ort SET lat=?, lon=?, identifierad=1 WHERE ort_id=? AND lat IS NULL",
                            (float(rad["lat"]), float(rad["lon"]), ort_id[rad["ort"]]))
            if rad["ort"] and rad["ort"] not in ort_id:
                cur = con.execute("INSERT INTO ort(namn,lat,lon,identifierad) VALUES (?,?,?,?)", (
                    rad["ort"], float(rad["lat"]) if har_koord else None,
                    float(rad["lon"]) if har_koord else None, int(har_koord)))
                ort_id[rad["ort"]] = cur.lastrowid
            s_ort, s_koord = tolka_sakerhet(rad["sakerhet"], bool(rad["ort"]), har_koord)
            sdhk = int(rad["sdhk_id"]) if rad["sdhk_id"] else None

            if sdhk is not None and sdhk in sdhk_till_brev:   # gemensamt brev i flera filer
                bid = sdhk_till_brev[sdhk]
            else:
                cur = con.execute("""INSERT INTO brev(sdhk_id,datum_fran,datum_till,datum_precision,ort_id,
                    ort_kalla,ort_belagg,sakerhet_ort,sakerhet_koord,sakerhet_text,mottagare_innehall,anmarkning)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""", (
                    sdhk, rad["datum_fran"], rad["datum_till"], precision(rad["datum_fran"], rad["datum_till"]),
                    ort_id.get(rad["ort"]), rad["ort_kalla"] or None, tolka_belagg(rad["ort_kalla"]),
                    s_ort, s_koord, rad["sakerhet"], rad.get("mottagare_innehall") or None, rad["anmarkning"] or None))
                bid = cur.lastrowid
                if sdhk is not None: sdhk_till_brev[sdhk] = bid
            for rid in ids:
                con.execute("INSERT OR IGNORE INTO brev_utfardare VALUES (?,?)", (bid, rid))
            if sdhk is not None:
                con.execute("INSERT OR IGNORE INTO belagg VALUES (?,?,?,?,?)", (bid, "SDHK", "ja", f"SDHK {sdhk}", f.name))
            con.execute("INSERT OR IGNORE INTO belagg VALUES (?,?,?,?,?)", (
                bid, "Strömberg", stromberg_status(rad["stromberg_bok"]), rad["stromberg_bok"] or None, f.name))

    # Ortbyte för enskilda brev (brev_ort.csv): när samma ortnamn i CSV:n avser olika platser i olika brev
    if (HÄR / "brev_ort.csv").exists():
        for r in csv.DictReader(open(HÄR / "brev_ort.csv", encoding="utf-8")):
            namn = r["ort"].strip()
            if namn not in ort_id:
                ort_id[namn] = con.execute("INSERT INTO ort(namn, identifierad) VALUES (?, 0)", (namn,)).lastrowid
            n = con.execute("UPDATE brev SET ort_id=? WHERE sdhk_id=?", (ort_id[namn], int(r["sdhk_id"]))).rowcount
            if not n: varningar.append(f"brev_ort.csv: SDHK {r['sdhk_id']} finns inte")

    # Geografisk precision per ort (orter.csv), annars härledd från koordinatsäkerheten
    orter = {r["ort"]: r for r in csv.DictReader(open(HÄR / "orter.csv", encoding="utf-8"))} if (HÄR / "orter.csv").exists() else {}
    for oid, namn, lat in con.execute("SELECT ort_id, namn, lat FROM ort").fetchall():
        o = orter.get(namn)
        if o:
            v = (o["niva"], o["identifiering"], float(o["radie_km"]) if o["radie_km"] else None, o["kommentar"] or None)
        else:
            koord = con.execute("SELECT sakerhet_koord FROM brev WHERE ort_id=? LIMIT 1", (oid,)).fetchone()[0]
            v = ("oidentifierad", "ej identifierad", None, None) if lat is None else \
                ("plats", "säker", {"hög": 1, "medel": 5}.get(koord, 50), "Härledd automatiskt, ej granskad")
            varningar.append(f"ort '{namn}' saknas i orter.csv, antar {v[0]}/{v[2]} km")
        con.execute("UPDATE ort SET niva=?, identifiering=?, radie_km=? , kommentar=? WHERE ort_id=?", (*v, oid))
        if o: con.execute("UPDATE ort SET granska=? WHERE ort_id=?", (o.get("granska") or None, oid))
        # Koordinat i orter.csv ersätter/kompletterar regent-CSV:ns (som aldrig ändras)
        if o and o.get("lat") and o.get("lon"):
            con.execute("UPDATE ort SET lat=?, lon=?, identifierad=1 WHERE ort_id=?", (float(o["lat"]), float(o["lon"]), oid))
            koord = "medel" if o["identifiering"] != "säker" else "hög"
            con.execute("UPDATE brev SET sakerhet_koord=? WHERE ort_id=? AND sakerhet_koord='saknas'", (koord, oid))

    # SDHK-metadata
    sdhk_csv = DATA / "sdhk" / "sdhk_brev.csv"
    if sdhk_csv.exists():
        con.executemany("INSERT OR IGNORE INTO sdhk VALUES (?,?,?,?,?,?)", (
            (int(r["sdhk_id"]), r["sprak"], r["datum"], r["datum_fran"], r["datum_till"], r["ort"] or None)
            for r in csv.DictReader(open(sdhk_csv, encoding="utf-8"))))
    con.commit()

    # Export för kartan
    def q(sql): return [dict(zip([d[0] for d in c.description], row)) for c in [con.execute(sql)] for row in c.fetchall()]
    data = {
        "regenter": q("SELECT r.*, a.namn AS att FROM regent r LEFT JOIN att a USING(att_id) ORDER BY regering_fran"),
        "brev": q("""SELECT b.*, o.namn AS ort, o.lat, o.lon, o.niva AS ort_niva, o.identifiering AS ort_identifiering, o.radie_km, o.kommentar AS ort_kommentar, o.granska AS ort_granska,
                       (SELECT group_concat(regent_id) FROM brev_utfardare WHERE brev_id=b.brev_id) AS utfardare,
                       (SELECT status FROM belagg WHERE brev_id=b.brev_id AND kalla='Strömberg'
                          ORDER BY CASE status WHEN 'ja' THEN 0 WHEN 'nej' THEN 1 ELSE 2 END LIMIT 1) AS stromberg
                     FROM brev b LEFT JOIN ort o USING(ort_id) ORDER BY datum_fran"""),
    }
    for b in data["brev"]: b["utfardare"] = b["utfardare"].split(",")
    JSON_UT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    for t in ("regent", "ort", "brev", "brev_utfardare", "belagg", "sdhk"):
        print(f"{t:15} {con.execute(f'SELECT count(*) FROM {t}').fetchone()[0]}")
    for v in varningar: print("VARNING:", v, file=sys.stderr)


if __name__ == "__main__":
    main()
