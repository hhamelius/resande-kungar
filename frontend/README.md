# frontend

Webbfrontend (steg 6) i [Svelte 5](https://svelte.dev) och TypeScript, byggd med Vite. Kartan i `../prototype/map/` portas hit och läser data från backendens API i stället för `karta_data.json`.

## Kom igång

Kräver Node 22.12 eller senare. Starta databasen och backenden först (se `../db/README.md` och `../backend/README.md`), sedan:

    cd frontend
    npm install
    npm run dev

Sidan finns på <http://localhost:5173>. Anrop till `/api` skickas vidare till backenden på `http://localhost:8080`. En annan adress anges med miljövariabeln `BACKEND_URL`, t.ex. `BACKEND_URL=http://localhost:9000 npm run dev`.

## Typer från kontraktet

API-typerna genereras från `../api/openapi.yaml` med [openapi-typescript](https://openapi-ts.dev):

    npm run generate:api

Skriptet skriver `src/lib/api/schema.d.ts`. Filen är genererad och ligger inte i git. `dev`, `build` och `test` kör skriptet först, så typerna följer alltid kontraktet. Ändras `openapi.yaml` medan `npm run dev` körs, kör `npm run generate:api` igen (eller starta om). Ändras kontraktet så att frontenden inte längre stämmer, fallerar typkontrollen i `npm run build`.

Anropen görs med den typade klienten i `src/lib/api/client.ts` ([openapi-fetch](https://openapi-ts.dev/openapi-fetch/)). Sökvägar, parametrar och svar kontrolleras mot kontraktet när koden typkontrolleras:

    const { data } = await apiClient.GET("/rulers/{rulerId}/itinerary", {
      params: { path: { rulerId: "magnus_ladulas" } },
    });

## Skript

| Skript | Gör |
|---|---|
| `npm run dev` | Utvecklingsserver med omladdning |
| `npm run build` | Genererar typerna, typkontrollerar (`svelte-check`) och bygger till `dist/` |
| `npm run check` | Bara typkontroll |
| `npm test` | Enhetstester med Vitest |
| `npm run test:e2e` | Webbläsartester med Playwright i `e2e/` (tidsreglagen). Startar Vite själv och låtsas vara API:t, så backenden behövs inte. Första gången: `npx playwright install chromium` |
| `npm run preview` | Visar det byggda resultatet i `dist/` |

## Uppbyggnad

| Mapp | Innehåll |
|---|---|
| `src/lib/api/` | Den typade klienten och typerna från kontraktet |
| `src/lib/data/` | Läser regenter, brev och orter från API:t |
| `src/lib/domain/` | Regler utan d3 eller DOM: datum, ortens säkerhet, filter, besök och resvägar |
| `src/lib/map/` | Kartan (Svelte + d3-geo och d3-zoom) och teckenförklaringen |
| `src/lib/panels/` | Sidopanelen: regenter, filter, info om vald ort, brevlistan och orter att se över |
| `src/lib/time/` | Tidsremsan, tidsreglaget och uppspelningen av resorna |
| `public/coastline.json` | Kustlinje och sjöar från Natural Earth (nutida), samma som i prototypen |

Kartan ritas med Svelte. d3 används bara för projektion, geografiska former och zoom, så att det som ritas syns direkt i komponentens markup.

## Hur säkerheten visas

Reglerna finns i `src/lib/domain/` och är desamma som i prototypen, uttryckta i kontraktets fält:

- **Osäker ort** (streckad ring, döljs med "Visa gissade orter"): lägesprecision `province` eller `area`, identifiering `guess`, eller brevets `placeCertainty` är `low`. *Antagande:* ett `area` räknas som osäkert oavsett radie, eftersom prototypen visade det som landskap.
- **Ungefärlig ort** (ofylld ring): socken, härad, trolig identifiering, radie över 2 km eller saknad radie, eller `coordinateCertainty` under `high`.
- **Säker ort** (fylld punkt): resten.
- **Resvägens sträcka** är streckad när något av breven inte är dagdaterat eller orten inte är säker (alltså även socken, härad och radie över 2 km). Henrik 2026-12-15; prototypen streckade bara osäkra orter och härad.
- **Mittpunkten** av ett datumintervall räknas fram bara för att ordna resvägen och placera spelhuvudet. Den sparas och visas aldrig som datum.
- **Tidsremsan** ritar ett dagdaterat brev som ett streck och andra brev som en ruta över hela intervallet (prototypen ritade alla vid mittpunkten).
- **Uppspelningen** visar varje besök en stund som växer med vistelsens längd (`visitDurationMs` i `journey.ts`), och spelhuvudet glider mellan besökets första och sista mittpunkt. Båda är bara visning.
- Ligger de valda regenternas regeringstid helt utanför datats år visas **hela perioden**.
- **Perioden** när regenter väljs är deras regeringstid med ett års marginal åt båda hållen (som i prototypen). Är början eller slutet okänt för någon vald regent lämnas perioden öppen åt det hållet.
- **Uppspelningen** visar samma urval som kartan: valda regenter, perioden och filtren. Ändras urvalet medan en resa spelas stoppas uppspelningen. (Prototypen spelade hela regeringstiden oavsett period.)
- **Besök** i uppspelningen: dagdaterade brev från samma ort i följd, högst 14 dagar isär, slås ihop (prototypen hade 60 dagar). *Antagande (Henrik):* under äldre tid räckte nog inte matförsörjningen till hela hovet för längre besök, och det är inte troligt att regenten hann byta ort och komma tillbaka på en vecka. Under senare tid varade besöken nog längre, särskilt i större städer, så gränsen kan behöva bero på period eller ort (#48). Brev daterade till månad, år eller intervall blir alltid egna besök, så att en vistelse aldrig ser längre eller mer exakt ut än källorna.
