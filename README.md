# Resande kungar

En visualisering av hur medeltida svenska kungar reste, utifrån var och när de utfärdade brev.

Medeltidens kungar hade ingen fast huvudstad. De reste mellan kungsgårdar, städer och kloster, och breven de utfärdade (eller var närvarande vid) visar ungefär var de befann sig. Projektet börjar med Johan Sverkersson 1219 och går framåt i tiden. Alla regenter som finns i källorna tas med, även de som huvudkällan saknar (t.ex. Knut Långe), samt makthavare som Birger jarl, hertigarna och Torgils Knutsson med sina egna roller.

## Källor

- **J.B.L.D. Strömberg, *De svenska resande kungarna – och maktens centrum*** (Svenska fornskriftsällskapet, Serie 1:97, 2013, ISBN 978-91-979881-1-7). Finns bara tryckt och används för kontroll. Boken räknar även brev där kungen bara är närvarande.
- **SDHK, Svenskt Diplomatariums huvudkartotek** (Riksarkivet), via [Språkbanken](https://sprakbanken.se/en/resources/sdhk) under CC BY 4.0. 12 326 brev med datum och ort. Rådatan ligger inte i git utan som filer på GitHub-releasen [`sdhk-2026-12`](https://github.com/hhamelius/resande-kungar/releases/tag/sdhk-2026-12); se `etl/README.md`.
- Kustlinjen i kartan är nutida (Natural Earth), inte 1200-talets.

## Grundprincip: ingen påhittad precision

Data lagras aldrig mer exakt än källan medger. Datum lagras som intervall med precision (ett brev daterat bara till 1264 är 1264-01-01–1264-12-31, precision `year`). Platser har ortstyp (vad namnet syftar på), lägesprecision (det minsta område orten säkert ligger i), identifieringsgrad och osäkerhetsradie. Mittpunkter och visningskoordinater räknas fram bara för att rita kartan.

## Struktur

| Mapp | Innehåll | Status |
|---|---|---|
| `etl/` | Python-skript som bygger databasen från de kurerade CSV-filerna, plus datamodellen | Fungerar (SQLite) |
| `etl/data/` | Kurerade brevlistor per regent (`*_charters.csv`) | Fungerar |
| `prototype/` | Den första kartan (d3), referens för frontenden | Fungerar |
| `api/` | API-kontraktet (OpenAPI), gränsen mellan backend och frontend | Steg 4 |
| `db/` | Postgres-schema som Flyway-migreringar, Docker Compose för lokal databas | Fungerar |
| `backend/` | Java-backend i Quarkus med läsande API enligt kontraktet | Fungerar, se `backend/README.md` |
| `frontend/` | Svelte + TypeScript, kartan portad från prototypen | Fungerar, se `frontend/README.md` |
| `deploy/` | Docker Compose + Caddy för Hetzner-servern | Steg 8 |

Kom igång med prototypen:

    cd etl && ./fetch_sdhk.sh          # valfritt: hela SDHK till tabellen sdhk_record
    python3 build_database.py
    cd ../prototype/map && python3 export_map_data.py && python3 -m http.server 8000

## Plan

Projektet används också för att pröva en AI-stödd utvecklingspipeline. Arbetet sker i avgränsade steg:

1. **GitHub-repo.** Nuvarande filer, README, CLAUDE.md, rådata som release. *(klart)*
2. **AI-granskning av PR:er** med Claude Code GitHub Action (`.github/workflows/claude-review.yml`). Därefter går alla ändringar via granskade PR:er. *(klart)*
3. **Databas: SQLite till Postgres.** Migreringar (Flyway), Postgres lokalt i Docker Compose, ETL laddar in data. *(klart, se `db/README.md`)* PostGIS väntar till en senare iteration.
4. **API-kontrakt (OpenAPI).** Regenter, brev, orter och resvägar. Gränsen mellan backend och frontend. *(klart, se `api/README.md`)*
5. **Backend i Java** (Quarkus) som implementerar kontraktet, med kontraktstester mot en riktig Postgres. *(klart, se `backend/README.md`)*
6. **Frontend** i Svelte + TypeScript; d3-kartan portas. *(klart, se `frontend/README.md`)*
7. **CI.** GitHub Actions bygger och testar och publicerar Docker-images till GHCR.
8. **Deploy till Hetzner** med Docker Compose + Caddy, via SSH vid merge till `main`. Ett första skelett kan gå ut redan efter steg 3–4.
9. **Agenter.** En agent för backend och databas, en för frontend, med issues som arbetskö. Startas en i taget så att kostnaden kan följas.

Senare: läsa in ny data från rådatan, med AI-förslag på ortnamnstolkning som godkänns i gränssnittet.

## Bidrag

Repot är publikt men ändras bara av ägaren och de agenter ägaren sätter upp. `main` är skyddad: alla ändringar går via pull request.
