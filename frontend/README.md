# frontend

Webbfrontend (steg 6) i [Svelte 5](https://svelte.dev) och TypeScript, byggd med Vite. Kartan i `../prototype/map/` portas hit och läser data från backendens API i stället för `karta_data.json`.

## Kom igång

Kräver Node 22 eller senare. Starta databasen och backenden först (se `../db/README.md` och `../backend/README.md`), sedan:

    cd frontend
    npm install
    npm run dev

Sidan finns på <http://localhost:5173>. Anrop till `/api` skickas vidare till backenden på `http://localhost:8080`. En annan adress anges med miljövariabeln `BACKEND_URL`, t.ex. `BACKEND_URL=http://localhost:9000 npm run dev`.

## Typer från kontraktet

API-typerna genereras från `../api/openapi.yaml` med [openapi-typescript](https://openapi-ts.dev):

    npm run generate:api

Skriptet skriver `src/lib/api/schema.d.ts`. Filen är genererad och ligger inte i git. `dev`, `build` och `test` kör skriptet först, så typerna följer alltid kontraktet. Ändras kontraktet så att frontenden inte längre stämmer, fallerar typkontrollen i `npm run build`.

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
| `npm run preview` | Visar det byggda resultatet i `dist/` |

## Uppbyggnad

| Mapp | Innehåll |
|---|---|
| `src/lib/api/` | Den typade klienten och typerna från kontraktet |
| `src/lib/data/` | Läser regenter, brev och orter från API:t |
| `src/lib/domain/` | Regler utan d3 eller DOM: datum, ortens säkerhet, filter, besök och resvägar |
| `src/lib/map/` | Kartan (Svelte + d3-geo och d3-zoom) |
| `public/coastline.json` | Kustlinje och sjöar från Natural Earth (nutida), samma som i prototypen |

Kartan ritas med Svelte. d3 används bara för projektion, geografiska former och zoom, så att det som ritas syns direkt i komponentens markup.
