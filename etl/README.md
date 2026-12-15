# ETL: från CSV till resande_kungar.sqlite

Byggs om från grunden med `python3 build_database.py`. Skriptet läser alla `data/*_charters.csv`
och `rulers.csv` och ändrar aldrig CSV-filerna.
Nya regenter: lägg till en rad i `rulers.csv` (med `kallfil`) och kör skriptet igen.

CSV-filerna är handredigerad källdata. Filnamnen är engelska, men kolumnnamn och värden är svenska. Koden, tabellerna och kodvärdena i databasen är på engelska; `build_database.py` översätter (t.ex. `hög` → `high`, `socken` → `parish`). Ett okänt värde i `places.csv` stoppar bygget med ett felmeddelande.

Genererade filer (`resande_kungar.sqlite`) committas inte. Kartprototypen i `../prototype/map/` får sin data via `export_map_data.py` där.

## Till Postgres

`load_postgres.py` kopierar den färdiga SQLite-databasen till Postgres (schemat skapas av Flyway, se `../db/README.md`). All tolkning av CSV-filerna sker fortfarande i `build_database.py`. Laddningen tömmer och fyller alla tabeller i en transaktion. `DATABASE_URL` styr vilken databas som används; standard är den lokala från `../db/compose.yaml`. Pekar den någon annanstans krävs `--yes`.

    pip install -r requirements.txt
    python3 build_database.py && python3 load_postgres.py

Docker-imagen (`Dockerfile`) hämtar SDHK, bygger och laddar i ett svep, men kör `load_postgres.py` utan `--yes`. Den som startar imagen mot en annan databas än den lokala anger därför kommandot själv, som `../compose.yaml` gör med `command:`. Så töms ingen databas av misstag när imagen återanvänds, t.ex. på servern.

## Rådata från SDHK

Hela SDHK (Språkbanken, 12 326 brev) ligger inte i git. Hämta den från GitHub-releasen `sdhk-2026-12` innan du bygger, annars blir tabellen `sdhk_record` tom (övriga tabeller påverkas inte):

    ./fetch_sdhk.sh

Filerna hamnar i `data/sdhk/` (ignoreras av git). Källa: [Språkbanken, SDHK](https://sprakbanken.se/en/resources/sdhk) (CC BY 4.0), ursprungligen Riksarkivets Svenskt Diplomatariums huvudkartotek. `sdhk_charters.csv` (i releasen `sdhk_brev.csv.bz2`) är en platt sammanställning av XML-filerna (id, språk, datum, ort, text).

## Tabeller

| Tabell | Innehåll |
|---|---|
| `dynasty` | Ätter (Sverkerska, Erikska, Folkungaätten …) |
| `ruler` | Regent/makthavare: roll (`role`, som i källdatan: kung, drottning, jarl …), formell regent (`is_formal_ruler`), ätt, regeringsår (`reign_start`, `reign_end`) |
| `place` | Unika orter med visningspunkt (`latitude`/`longitude`), ortstyp (`place_type`: place, parish, hundred, province), lägesprecision (`location_precision`: place, parish, hundred, province, area, unknown), identifiering (`identification`: certain, probable, guess, unidentified) och osäkerhetsradie `uncertainty_radius_km`. Värdena kommer från `places.csv` |
| `charter` | Ett brev per rad (SDHK-nummer unikt). Datumintervall `date_from`–`date_to` + `date_precision` (day, month, year, range), ort, hur orten är belagd (`place_evidence`: in_charter, sdhk_place_field, inferred, book_only, missing), säkerhet för ort och koordinat var för sig (high, medium, low, missing) |
| `charter_issuer` | Kopplar brev till en eller flera utfärdare (gemensamma brev som Valdemar och Birger jarl blir *ett* brev) |
| `charter_source` | Källor per brev: SDHK och Strömberg (`status`: yes, no, unknown) och vilken CSV raden kom från |
| `sdhk_record` | Hela SDHK:s metadata (12 326 brev, utan text) för framtida koppling |
| vy `itinerary` | En rad per brev och utfärdare, med ätt, ort, koordinat, säkerhet och bokstatus |

Exempel: Valdemars dagdaterade brev med säker ort

    SELECT date_from, place_name FROM itinerary
    WHERE ruler_id='valdemar_birgersson' AND date_precision='day' AND place_certainty='high';

## Datering

Datum lagras alltid som intervall (`date_from`–`date_to`) plus `date_precision`. Ett brev daterat bara till 1264 lagras som 1264-01-01–1264-12-31 med precision `year`, aldrig som en enskild dag. Mittpunkten räknas fram i kartan enbart för att placera brevet i resvägen.

## Platsprecision

Samma princip som för datum. Koordinaten är en visningspunkt, inte en påstådd exakt plats. Hur säker den är står i fyra fält (Henrik 2026-12-15):

- **Ortstyp** (`place_type`, i `places.csv` kolumnen `ortstyp`): vad ortnamnet syftar på. `place` (gård, by, borg, sund …), `parish` (socken), `hundred` (härad) eller `province` (landskap).
- **Lägesprecision** (`location_precision`, kolumnen `lagesprecision`): det minsta område som orten säkert ligger i. Samma värden som ortstypen plus `area` (ett område som inte är en enhet, t.ex. en sträcka; storleken är radien) och `unknown` (okänd). Precisionen är aldrig finare än typen: en gård som bara vet ligger i ett visst härad har typ `place` och precision `hundred`, ett härad som nämns i texten har typ och precision `hundred`.
- **Identifiering** (`identification`): hur säker identifieringen av det området är.
- **Radie** (`uncertainty_radius_km`): ritar området på kartan.

`unknown` hör ihop med identifiering `unidentified`, och då har orten ingen punkt. Bygget och databasen stoppar andra kombinationer. "Öninge, troligen Västergötland" lagras till exempel som typ `place`, precision `province`, identifiering `guess`, radie 80 km (i `places.csv`: plats, landskap, gissning). Påtorp, som gissas ligga längs vägen Säm–Jönköping–Sommen, har precision `area` med radie 45 km. Kartan ritar ett område med den radien, och resvägar till sådana orter streckas.

Värdena sätts i `places.csv`, som är tänkt att redigeras för hand. Varje ort måste finnas där: saknas en ort stoppar bygget och listar den, eftersom ortstyp, lägesprecision, identifiering och radie är bedömningar som skriptet aldrig gissar. Radierna är uppskattningar och bör granskas.

Kolumnen `granska` i `places.csv` (i databasen `place.review_reason`) markerar orter som behöver ses över: skriv varför i fältet, lämna tomt när orten är klar. Kartan visar en orange ?-bricka vid sådana orter och listar dem under "Att se över".

## Antaganden (godkända av Henrik 2026-12-02)

- Ätter: Knut Långe räknas till Erikska ätten (omdiskuterat). Katarina Sunesdotter räknas till Erikska ätten genom gifte med Erik Eriksson.
- Regeringsår i `rulers.csv` är standarduppgifter; Erik Erikssons avbrott 1229–1234 är inte modellerat.
- Henrik 2026-12-15: när ett brevs koordinat kommer från `places.csv` (brevraden saknar koordinat) följer koordinatsäkerheten ortens identifiering: säker → high, trolig → medium, gissning → low. Hur osäkerheten visas avgörs senare i gränssnittet.
- Säkerhet tolkas ur fritextkolumnen: "hög (ort) / medel (koordinat)" → ort=hög, koordinat=medel. En enkel nivå gäller båda.
- Brev 870 (Öninge) har låg säkerhet och visas streckat. Resvägar ritas streckade när något av breven inte är dagdaterat eller har osäker ort.
- Resvägen dras mellan brev i tidsordning efter intervallets mittpunkt; årsdaterade brev får därför en gissad plats i ordningen.
- Kustlinjen är nutida (Natural Earth), inte 1200-talets.

## Fristående karta

`../prototype/map/resande_kungar.html` är en enda fil som fungerar offline (d3, kustlinje och brevdata inbakade). Bygg om efter datauppdateringar:

    cd etl && python3 build_database.py && cd ../prototype/map && python3 export_map_data.py && python3 build_standalone.py

## Ortbyte för enskilda brev

`additional_charters.csv` har samma kolumner som en regent-CSV (med `utfardare`) och lägger till brev som uttagen missat, utan att röra regent-CSV:erna. Den 3 december 2026 lades tio brev av Magnus Ladulås till där, bland annat Helgö 1283.

`charter_place_overrides.csv` (sdhk_id, ort, kommentar) flyttar ett enskilt brev till en annan ort i `places.csv`, utan att röra regent-CSV:n. Används när samma ortnamn avser olika platser, t.ex. SDHK 860 (Birger jarl 1266) → "Kalmar (osäker)".
