# db

Postgres-databasen. Schemat ligger som Flyway-migreringar i `migrations/`, och `compose.yaml` startar Postgres och kör migreringarna lokalt.

## Kom igång

Från repots rot:

    docker compose -f db/compose.yaml up -d           # Postgres 17 + Flyway migrate
    cd etl
    pip install -r requirements.txt
    ./hamta_sdhk.sh                                   # valfritt: hela SDHK till tabellen sdhk
    python3 bygg_databas.py                           # CSV -> SQLite
    python3 ladda_postgres.py                         # SQLite -> Postgres

Postgres lyssnar bara på `127.0.0.1`. Anslut med `psql postgresql://kungar:kungar@localhost:5432/resande_kungar`. Lösenordet gäller bara den lokala databasen. Riktiga uppgifter för servern läggs som hemligheter i steg 8.

Töm allt och börja om: `docker compose -f db/compose.yaml down -v`.

## Migreringar

- En ändring av schemat är en ny fil `V<n>__<beskrivning>.sql`. En migrering som redan har körts ändras aldrig. Flyway vägrar köra om innehållet skiljer sig.
- Så länge SQLite finns kvar (`etl/schema.sql`) ska samma ändring göras där, inklusive CHECK-villkor, så att `ladda_postgres.py` kan kopiera tabellerna rakt av och fel i CSV-filerna fångas redan i `bygg_databas.py`.
- Schemat upprätthåller grundprincipen med CHECK-villkor. Datum är `date`-intervall med `datum_fran <= datum_till`, och ett brev med precision `dag` måste ha samma från- och till-datum. Platsnivå, identifiering och säkerhet är begränsade till de godkända värdena.

## PostGIS senare

Koordinaterna är vanliga kolumner (`lat`, `lon`, `radie_km`). PostGIS kan provas i en senare iteration genom en ny migrering, till exempel med en genererad `geography`-kolumn från `lat`/`lon` och byte av image till `postgis/postgis`. Befintliga kolumner behöver inte ändras.
