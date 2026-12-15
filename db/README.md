# db

Postgres-databasen. Schemat ligger som Flyway-migreringar i `migrations/`, och `compose.yaml` startar Postgres och kör migreringarna lokalt.

## Kom igång

Från repots rot:

    docker compose -f db/compose.yaml up -d           # Postgres 17 + Flyway migrate
    docker compose -f db/compose.yaml wait flyway     # vänta tills migreringarna är klara
    cd etl
    pip install -r requirements.txt
    ./fetch_sdhk.sh                                   # valfritt: hela SDHK till tabellen sdhk_record
    python3 build_database.py                         # CSV -> SQLite
    python3 load_postgres.py                          # SQLite -> Postgres

Postgres lyssnar bara på `127.0.0.1`. Anslut med `psql postgresql://kungar:kungar@localhost:5432/resande_kungar`. Lösenordet gäller bara den lokala databasen. Riktiga uppgifter för servern läggs som hemligheter i steg 8.

Töm allt och börja om: `docker compose -f db/compose.yaml down -v`.

## Migreringar

- En ändring av schemat är en ny fil `V<n>__<beskrivning>.sql`. En migrering som redan har körts ändras aldrig. Flyway vägrar köra om innehållet skiljer sig.
- Så länge SQLite finns kvar (`etl/schema.sql`) ska samma ändring göras där, inklusive CHECK-villkor, så att `load_postgres.py` kan kopiera tabellerna rakt av och fel i CSV-filerna fångas redan i `build_database.py`.
- `V1` skapar grundschemat. `V2` kräver att ett brev med precision `month` eller `year` täcker hela månaden eller året, och lägger till platsbelägget `sdhk_place_field`. `V3` delar upp ortens nivå i ortstyp (`place_type`) och lägesprecision (`location_precision`). Befintliga rader fylls i från den gamla nivån, och `load_postgres.py` ersätter dem sedan med värdena från `places.csv`.
- Schemat upprätthåller grundprincipen med CHECK-villkor. Datum är `date`-intervall med `date_from <= date_to`, och ett brev med precision `day` måste ha samma från- och till-datum. Ortstyp, lägesprecision, identifiering och säkerhet är begränsade till de godkända värdena, och lägesprecisionen kan inte vara finare än ortstypen.

## PostGIS senare

Koordinaterna är vanliga kolumner (`latitude`, `longitude`, `uncertainty_radius_km`). PostGIS kan provas i en senare iteration genom en ny migrering, till exempel med en genererad `geography`-kolumn från `latitude`/`longitude` och byte av image till `postgis/postgis`. Befintliga kolumner behöver inte ändras.
