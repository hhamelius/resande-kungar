# backend

Java-backend i [Quarkus](https://quarkus.io) (Java 21, Maven) som implementerar det läsande API:t i `../api/openapi.yaml` mot Postgres. Steg 5 i planen.

## Kom igång

Starta den lokala databasen och ladda data (se `../db/README.md`), sedan:

    cd backend
    ./mvnw quarkus:dev

API:t svarar på <http://localhost:8080/api/v1>, t.ex. `/api/v1/rulers/magnus_ladulas/itinerary`. Hälsokontroll: `/q/health` (`/q/health/ready` är grön först när databasen svarar).

I utvecklingsläget ansluter backenden till databasen från `../db/compose.yaml`. Annars anges anslutningen med miljövariablerna `QUARKUS_DATASOURCE_JDBC_URL`, `QUARKUS_DATASOURCE_USERNAME` och `QUARKUS_DATASOURCE_PASSWORD`:

    ./mvnw package
    QUARKUS_DATASOURCE_JDBC_URL=jdbc:postgresql://localhost:5432/resande_kungar \
    QUARKUS_DATASOURCE_USERNAME=kungar QUARKUS_DATASOURCE_PASSWORD=kungar \
    java -jar target/quarkus-app/quarkus-run.jar

## Tester

    ./mvnw verify

Kräver Docker. Testerna startar en riktig Postgres 17 i en container (Testcontainers), kör Flyway-migreringarna i `../db/migrations` och laddar den lilla testdatan i `src/test/resources/test-data.sql`. Testdatan är handgjord för att täcka kantfallen: svensk sorteringsordning, alla datumprecisioner, gemensamma brev, brev utan ort, lika mittpunkter i resvägen och alla varianter av `inStromberg`.

Varje svar i testerna valideras mot `../api/openapi.yaml` (`ContractValidator`): statuskoden måste finnas i kontraktet för anropet, innehållstypen måste stämma och kroppen måste validera mot schemat, med format som `date` kontrollerade. `ContractTest` anropar alla anrop med alla dokumenterade statuskoder och fallerar om något i kontraktet inte har provats. En ändring i kontraktet som backenden inte följer får alltså testerna att fallera.

## Uppbyggnad

| Paket | Innehåll |
|---|---|
| `api` | REST-resurserna och tolkningen av frågeparametrar |
| `model` | Svarstyperna, samma namn och fält som schemana i kontraktet |
| `repository` | SQL mot Postgres med vanlig JDBC |
| `problem` | Fel som Problem Details (RFC 9457) |

- **Bara läsning.** Schemat ägs av Flyway-migreringarna i `../db/`, och backenden kör dem inte. Alla anslutningar är skrivskyddade (`readOnly` i JDBC-drivrutinen).
- **Effektiva frågor.** En lista med brev läses med ett fast antal frågor oavsett längd (brev, utfärdare, källor, orter), så att API:t klarar en datamängd som är ~100 gånger större. Orterna följer med en gång var i listan `places`.
- **Ingen påhittad precision.** Datum lämnas ut som intervall med precision. Resvägen ordnas efter intervallens mittpunkt (räknat som summan av från- och till-datumets dagnummer, vilket ger samma ordning utan halva dagar), sedan `date.from`, sedan id. Mittpunkten lämnas aldrig ut. Värden som saknas är `null`. `inStromberg` är `unknown` när brevet saknar Strömberg-rad.
- **Samma ögonblicksbild.** I brev- och resvägssvar läses antal, brev, utfärdare, källor och orter i en transaktion med `REPEATABLE READ`, så att de stämmer överens även om ETL:en laddar om data samtidigt.
- **Resvägen har ingen sidindelning** (kontraktet har ingen). Med ~100 gånger mer data kan en regent få några tusen stopp i ett svar. Frontenden kan begränsa med `from`/`to`; blir det ett problem görs en kontraktsändring.
- **Felaktiga parametrar ger 400.** Frågeparametrarna tolkas i `QueryParameters` i stället för av JAX-RS, som annars svarar 404 på ett felaktigt tal och läser alla ord utom `true` som `false`.
- **Svensk sortering.** Ätter och orter sorteras med ICU-sorteringen `sv-SE-x-icu`, så att Å, Ä och Ö kommer sist. Den ingår i de officiella Postgres-imagen.
