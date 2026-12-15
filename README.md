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
| `compose.yaml` | Hela stacken lokalt i Docker, se nedan | Fungerar |
| `deploy/` | Docker Compose + Caddy för Hetzner-servern | Steg 8 |

## Kör hela stacken lokalt

Kräver Docker (på Mac: Docker Desktop, fungerar på både Apple Silicon och Intel). Från repots rot:

    docker compose up --build -d

Kartan finns sedan på <http://localhost:8000>. Första gången tar bygget några minuter, sedan går det fort.

`compose.yaml` startar fem tjänster:

| Tjänst | Gör |
|---|---|
| `postgres` | Postgres 17, lyssnar bara på `127.0.0.1:5432` (från `db/compose.yaml`) |
| `flyway` | Kör migreringarna i `db/migrations/` och avslutar |
| `etl` | Hämtar SDHK från releasen, bygger databasen från CSV-filerna och laddar Postgres, sedan avslutar den |
| `backend` | Quarkus-API:t, på `127.0.0.1:8080` och via frontenden på `/api` |
| `frontend` | Den byggda Svelte-sidan i nginx, som skickar `/api` vidare till backenden |

Vanliga kommandon:

    docker compose ps -a                      # status; flyway och etl ska ha "Exited (0)"
    docker compose logs -f etl backend        # loggar
    docker compose up --build -d etl          # ladda om data efter ändrade CSV-filer
    docker compose up --build -d              # bygg om efter ändrad kod
    docker compose down                       # stoppa (databasen sparas)
    docker compose down -v                    # stoppa och töm databasen

`etl` körs vid varje `up` och tömmer och fyller alla tabeller, så databasen följer alltid CSV-filerna. Lösenorden i filen gäller bara lokalt. Servern (steg 8) återanvänder images och tjänster men får egna hemligheter och Caddy framför frontenden.

Vid allra första starten är kartan tom några sekunder, tills `etl` har laddat data. Därefter byts data i en enda transaktion, så API:t ser antingen de gamla eller de nya data.

Bygget bygger inte om allt vid varje ändring. Docker sparar varje steg, så efter en ändring i frontendens kod görs bara `npm run build` om, och beroendena (`npm ci`, Maven) hämtas bara om när `package-lock.json` eller `pom.xml` ändras.

### Färdiga images från GitHub

GitHub Actions (`.github/workflows/images.yml`) bygger images för backend, frontend och etl för både amd64 och arm64 vid varje merge till `main` och publicerar dem i GHCR som `ghcr.io/hhamelius/resande-kungar/<tjänst>`, taggade med commitens sha och `latest`. Då behöver inget byggas på datorn eller servern:

    docker compose pull                       # hämtar de senaste images från main
    docker compose up -d

Paketen i GHCR måste vara publika för att `pull` ska fungera utan inloggning. Nya paket blir privata, så första gången ändras det under paketets Package settings → Change visibility på GitHub, en gång per paket. Alternativet är `docker login ghcr.io` med en token som har `read:packages`.

`IMAGE_TAG=<sha> docker compose pull` hämtar en viss commit i stället för `latest`. `docker compose up --build -d` bygger som förut från koden i den egna katalogen, t.ex. en gren som inte är mergad, och ersätter då de hämtade images lokalt tills nästa `pull`. Bara de lager som ändrats laddas ner.

### Utveckla med omladdning

För att prova ändringar i koden snabbt körs den del man ändrar direkt på datorn, och resten i Docker. Då syns en ändring direkt utan att någon image byggs.

**Bara frontenden** (kräver Node 22.12 eller senare, t.ex. `brew install node`). Backenden i Docker svarar på `127.0.0.1:8080`, dit utvecklingsservern skickar `/api`:

    docker compose up --build -d              # hela stacken, om den inte redan körs
    cd frontend && npm install && npm run dev # sidan på http://localhost:5173

**Backenden också** (kräver dessutom Java 21, t.ex. `brew install --cask temurin@21`). Stoppa backenden i Docker så att port 8080 blir ledig:

    docker compose stop backend
    cd backend && ./mvnw quarkus:dev          # API:t på http://localhost:8080

Backenden laddar om ändrad Java-kod vid nästa anrop, och frontenden uppdaterar sidan i webbläsaren direkt när en fil sparas. Se `backend/README.md` och `frontend/README.md`. Tillbaka till allt i Docker: avsluta processerna och kör `docker compose up --build -d`.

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
7. **CI.** GitHub Actions bygger och testar och publicerar Docker-images till GHCR. *(klart: `backend.yml` och `frontend.yml` kör testerna på varje PR som rör koden, `images.yml` bygger images på PR:er och publicerar dem vid merge, se "Färdiga images från GitHub")*
8. **Deploy till Hetzner** med Docker Compose + Caddy, via SSH vid merge till `main`. Ett första skelett kan gå ut redan efter steg 3–4.
9. **Agenter.** En agent för backend och databas, en för frontend, med issues som arbetskö. Startas en i taget så att kostnaden kan följas.

Senare: läsa in ny data från rådatan, med AI-förslag på ortnamnstolkning som godkänns i gränssnittet.

## Bidrag

Repot är publikt men ändras bara av ägaren och de agenter ägaren sätter upp. `main` är skyddad: alla ändringar går via pull request.
