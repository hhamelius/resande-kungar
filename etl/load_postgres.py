#!/usr/bin/env python3
"""Loads resande_kungar.sqlite into Postgres.

build_database.py is still where the CSV files are interpreted. This script only copies
the result to Postgres, so both databases always have the same content. The Postgres
schema is created by Flyway (db/migrations/), not here.

All tables are emptied and refilled in a single transaction: either the whole load
succeeds or nothing changes.

    python3 build_database.py
    python3 load_postgres.py            # DATABASE_URL selects the target, see below

If DATABASE_URL points anywhere other than the local default database, --yes is
required so that another database is not emptied by mistake.

Requires psycopg (pip install -r requirements.txt).
"""
import os, sqlite3, sys
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

import psycopg
from psycopg import sql

HERE = Path(__file__).resolve().parent
SQLITE_PATH = HERE / "resande_kungar.sqlite"
DEFAULT_DATABASE_URL = "postgresql://kungar:kungar@localhost:5432/resande_kungar"

# Load order (foreign keys first) and columns that are 0/1 in SQLite but boolean in Postgres
TABLES = ["dynasty", "ruler", "place", "charter", "charter_issuer", "charter_source", "sdhk_record"]
BOOLEAN_COLUMNS = {"ruler": {"is_formal_ruler"}, "place": {"is_identified"}}


def main():
    if not SQLITE_PATH.exists():
        sys.exit(f"{SQLITE_PATH.name} is missing. Run build_database.py first.")
    database_url = os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)
    url_parts = urlsplit(database_url)
    target = (url_parts.hostname, url_parts.port or 5432, url_parts.path)
    print(f"Target: {target[0]}:{target[1]}{target[2]} (all tables are emptied and refilled)")
    is_local_default = target[0] in ("localhost", "127.0.0.1", "::1") and target[1:] == (5432, "/resande_kungar")
    if not is_local_default and "--yes" not in sys.argv[1:]:
        sys.exit("DATABASE_URL is not the local default database. Run again with --yes if you really want to empty it.")

    with closing(sqlite3.connect(SQLITE_PATH)) as sqlite_connection:
        load(sqlite_connection, database_url)
    print("Done.")


def load(sqlite_connection, database_url):
    if not sqlite_connection.execute("SELECT count(*) FROM charter").fetchone()[0]:
        sys.exit(f"{SQLITE_PATH.name} has no charters. Nothing was loaded and Postgres was not emptied.")
    with psycopg.connect(database_url) as postgres, postgres.cursor() as cursor:
        cursor.execute(sql.SQL("TRUNCATE {}").format(sql.SQL(", ").join(map(sql.Identifier, TABLES))))
        for table in TABLES:
            source_rows = sqlite_connection.execute(f'SELECT * FROM "{table}"')
            columns = [description[0] for description in source_rows.description]
            boolean_positions = [i for i, column in enumerate(columns) if column in BOOLEAN_COLUMNS.get(table, ())]
            copy_statement = sql.SQL("COPY {} ({}) FROM STDIN").format(
                sql.Identifier(table), sql.SQL(", ").join(map(sql.Identifier, columns)))
            row_count = 0
            with cursor.copy(copy_statement) as copy:
                for row in source_rows:
                    row = list(row)
                    for position in boolean_positions:
                        row[position] = None if row[position] is None else bool(row[position])
                    copy.write_row(row)
                    row_count += 1
            print(f"{table:15} {row_count}")


if __name__ == "__main__":
    main()
