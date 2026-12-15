# CLAUDE.md – regler för agenter i detta repo

Projektet visualiserar var medeltida svenska kungar befann sig, utifrån var de utfärdade brev. Läs `README.md` för mål och plan och `etl/README.md` för datamodellen och de antaganden som redan är godkända.

## Språk

- **All kod är på engelska**: fil- och katalognamn (även för CSV-filer), funktioner, variabler, tabeller, kolumner, kodvärden i databasen (t.ex. `high`, `parish`, `day`) och kommentarer i koden.
- **Undvik förkortningar** i namn. Skriv `coordinate_certainty`, `uncertainty_radius_km`, `connection`, inte `koord`, `radie`, `con`. Vedertagna förkortningar som `id`, `url`, `sdhk` och `km` går bra.
- **Svenska** gäller för dokumentation (README-filer), commit-meddelanden, PR-beskrivningar och text som visas för användaren.
- **Källdata** behåller sitt språk. De handredigerade CSV-filerna har engelska filnamn men svenska kolumnnamn och värden, och fritext från källorna (t.ex. roll, anmärkning, ortnamn) lagras som den står. ETL-koden översätter kodvärden till engelska.
- `prototype/map/index.html` är frusen som referens och undantas, liksom filnamnen den läser (`karta_data.json`). Filnamnen i SDHK-releasen (`sdhk_brev.csv.bz2`) ändras först vid nästa release.

## Grundprincip: spara aldrig påhittad precision

Detta är projektets viktigaste regel och gäller alla lager (CSV, databas, API, frontend).

- **Datum** lagras alltid som intervall (`date_from`–`date_to`) plus `date_precision` (`day`, `month`, `year`, `range`). Ett brev daterat bara till ett år lagras som hela året, aldrig som en enskild dag.
- **Platser** har ortstyp (`place_type`: vad namnet syftar på), lägesprecision (`location_precision`: det minsta område orten säkert ligger i, aldrig finare än typen), identifieringsgrad (`identification`: `certain`, `probable`, `guess`, `unidentified`) och osäkerhetsradie `uncertainty_radius_km`. En koordinat är en visningspunkt, inte en påstådd exakt plats.
- **Säkerhet** anges separat för ort och koordinat.
- **Mittpunkter** (av datumintervall eller områden) får räknas fram för visning, t.ex. för att ordna en resväg, men får aldrig sparas som om de vore data.
- Hitta aldrig på värden som saknas i källan. Lämna fältet tomt och låt osäkerheten synas, i data och i gränssnittet (streckade resvägar, osäkerhetsområden).
- Antaganden ska vara uttalade: skriv dem i en `anmarkning`/`kommentar` eller i README, och fråga ägaren innan nya antaganden görs om tolkning av källorna.

## Data

- De kurerade CSV-filerna i `etl/data/` och `etl/*.csv` är källdata som redigeras för hand. Skript får läsa dem men aldrig skriva om dem.
- Rådatan från SDHK ligger inte i git. Den hämtas från GitHub-releasen med `etl/fetch_sdhk.sh`. Lägg aldrig in stora rådatafiler eller genererade filer (`*.sqlite`, `karta_data.json`, `resande_kungar.html`) i git.
- Ny version av rådatan = ny release (`sdhk-ÅÅÅÅ-MM`) med en enda zip-fil `sdhk-ÅÅÅÅ-MM.zip` som innehåller filerna och `SHA256SUMS`. Skriptets standardversion och zip-filens kontrollsumma (`fetch_sdhk.sh`) uppdateras i en PR.
- Schemaändringar i Postgres görs som en ny Flyway-migrering i `db/migrations/`. Ändra aldrig en migrering som redan har mergats. Så länge SQLite finns kvar görs samma ändring i `etl/schema.sql`.
- Huvudkällan (Strömbergs bok) finns bara tryckt. Kolumnen `stromberg_bok` anger om brevet finns i boken.

## Arbetssätt

- Alla ändringar sker via pull request mot `main`. Pusha aldrig direkt till `main`.
- **En PR per underärende.** En PR gör en avgränsad sak och är så liten som möjligt, så att den går att granska. Dela upp större arbete i flera PR:er i stället för att samla det i en. Skriv `Closes #n` för ärendet den löser.
- **Läsguide först i varje PR-beskrivning.** Börja med en kort läsguide som pekar ut de få filer där den riktiga logiken finns och vad granskaren bör titta på där. Säg också vilka filer som är boilerplate, konfiguration eller genererad kod och kan skummas.
- Beskriv sedan vad och varför, och hur det är testat.
- Bygg om och kontrollera innan PR: `cd etl && python3 build_database.py` ska gå utan nya varningar, om inte varningen förklaras i PR:en.
- Ändringar i `backend/`, `api/openapi.yaml` eller `db/migrations/`: `cd backend && ./mvnw verify` ska gå grönt (kräver Docker). Testerna validerar varje svar mot kontraktet.
- Följ planen i README steg för steg. Börja inte på senare steg (t.ex. backend eller deploy) utan att ägaren bett om det.
- Hemligheter (API-nycklar, SSH-nycklar, serveradresser) läggs bara som GitHub Secrets, aldrig i repot.

## Ansvarsområden (kommande agenter)

- **Backend och databas:** `db/`, `backend/`, `etl/`.
- **Frontend:** `frontend/`.
- API-kontraktet (`api/openapi.yaml`) är gränsen mellan dem. Backenden implementerar det och frontenden genererar sina typer från det. Ändringar i kontraktet görs i en egen PR som båda sidor anpassar sig till.
- `prototype/` är referens och ska inte vidareutvecklas.
