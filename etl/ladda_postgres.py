#!/usr/bin/env python3
"""Laddar resande_kungar.sqlite till Postgres.

bygg_databas.py är fortfarande stället där CSV-filerna tolkas. Det här skriptet
kopierar bara resultatet till Postgres, så att båda databaserna alltid har samma
innehåll. Schemat i Postgres skapas av Flyway (db/migrations/), inte här.

Alla tabeller töms och fylls i en enda transaktion: antingen lyckas hela
laddningen eller så ändras ingenting.

    python3 bygg_databas.py
    python3 ladda_postgres.py            # DATABASE_URL styr vart, se nedan

Pekar DATABASE_URL på något annat än den lokala standarddatabasen måste
--ja anges, så att en annan databas inte töms av misstag.

Kräver psycopg (pip install -r requirements.txt).
"""
import os, sqlite3, sys
from urllib.parse import urlsplit
from pathlib import Path

import psycopg

HÄR = Path(__file__).resolve().parent
SQLITE = HÄR / "resande_kungar.sqlite"
STANDARD_URL = "postgresql://kungar:kungar@localhost:5432/resande_kungar"

# Laddningsordning (främmande nycklar) och kolumner som är 0/1 i SQLite men boolean i Postgres
TABELLER = ["att", "regent", "ort", "brev", "brev_utfardare", "belagg", "sdhk"]
BOOLEANS = {"regent": {"formellt_regent"}, "ort": {"identifierad"}}


def main():
    if not SQLITE.exists():
        sys.exit(f"{SQLITE.name} saknas. Kör bygg_databas.py först.")
    url = os.environ.get("DATABASE_URL", STANDARD_URL)
    delar = urlsplit(url)
    mal = f"{delar.hostname}:{delar.port or 5432}{delar.path}"
    print(f"Mål: {mal} (alla tabeller töms och fylls på nytt)")
    if url != STANDARD_URL and "--ja" not in sys.argv[1:]:
        sys.exit("DATABASE_URL är inte den lokala standarddatabasen. Kör igen med --ja om du verkligen vill tömma den.")
    lite = sqlite3.connect(SQLITE)
    with psycopg.connect(url) as pg, pg.cursor() as cur:
        cur.execute("TRUNCATE " + ", ".join(TABELLER))
        for tabell in TABELLER:
            rader = lite.execute(f"SELECT * FROM {tabell}")
            kolumner = [d[0] for d in rader.description]
            bool_index = [i for i, k in enumerate(kolumner) if k in BOOLEANS.get(tabell, ())]
            antal = 0
            with cur.copy(f"COPY {tabell} ({', '.join(kolumner)}) FROM STDIN") as copy:
                for rad in rader:
                    rad = list(rad)
                    for i in bool_index:
                        rad[i] = None if rad[i] is None else bool(rad[i])
                    copy.write_row(rad)
                    antal += 1
            print(f"{tabell:15} {antal}")
    print("Klart.")


if __name__ == "__main__":
    main()
