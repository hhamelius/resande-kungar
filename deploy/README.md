# deploy

Driftsättning på Hetzner-servern (steg 8): samma tjänster som `../compose.yaml`, men med färdiga images från GHCR, ett riktigt databaslösenord och Caddy framför frontenden. Caddy hämtar och förnyar HTTPS-certifikatet från Let's Encrypt själv. Sajten ska ligga på `kungar.hahamelius.se`.

| Fil | Gör |
|---|---|
| `compose.yaml` | Postgres, Flyway, etl, backend, frontend och Caddy. Bara Caddy (port 80 och 443) nås utifrån. |
| `Caddyfile` | Skickar allt för `SITE_ADDRESS` vidare till frontenden, som i sin tur skickar `/api` till backenden. |
| `.env.example` | Mall för `.env` med inställningarna. Den riktiga `.env` ligger bara på servern och aldrig i git. |

Skillnader mot den lokala `compose.yaml`:

- Inget byggs. `IMAGE_TAG` väljer vilka images som körs: `latest` eller en hel commit-sha från `main`, så att en tidigare version går att köra igen.
- Postgres och backenden har inga portar utåt.
- Databaslösenordet kommer från `.env`. Det måste gå att skriva i en url (det ingår i `DATABASE_URL` för etl), skapa det med `openssl rand -hex 32`.
- Flyway läser migreringarna från `../db/migrations`, så på servern ligger `deploy/` och `db/migrations/` i samma katalogstruktur som i repot.

## Prova på den egna datorn

Från repots rot (Docker krävs, port 80 och 443 måste vara lediga):

    cp deploy/.env.example deploy/.env
    # sätt SITE_ADDRESS=localhost och ett POSTGRES_PASSWORD i deploy/.env
    docker compose -f deploy/compose.yaml up -d

Kartan finns sedan på <https://localhost>. Caddy använder ett eget certifikat för `localhost`, så webbläsaren varnar första gången. Stoppa med `docker compose -f deploy/compose.yaml down` (lägg till `--volumes` för att också ta bort databasen och certifikaten).

GitHub Actions (`.github/workflows/deploy-stack.yml`) gör samma sak på varje PR som ändrar `deploy/` eller migreringarna och kontrollerar att kartan och API:t svarar via Caddy och att http skickas vidare till https.

## Första uppsättningen på servern (för hand)

Det här görs en gång. Den automatiska deployen vid merge till `main` kommer i #25 och bygger på samma katalog.

1. **DNS:** en A-post (och AAAA om servern har IPv6) för `kungar.hahamelius.se` som pekar på serverns adress. Caddy kan inte hämta något certifikat förrän posten finns.
2. **Brandvägg:** port 80 och 443 (tcp, och 443/udp för HTTP/3) öppna in till servern.
3. **Docker:** Docker Engine med Compose-tillägget (`docker compose version` ska fungera).
4. **Filerna:** lägg `deploy/` och `db/migrations/` från repot i en katalog på servern, till exempel `/srv/resande-kungar/`, med samma struktur.
5. **Inställningar:** `cp deploy/.env.example deploy/.env`, fyll i `POSTGRES_PASSWORD` (`openssl rand -hex 32`) och låt `SITE_ADDRESS=kungar.hahamelius.se` stå kvar. `chmod 600 deploy/.env`.
6. **Starta:** `docker compose -f deploy/compose.yaml up -d` i katalogen. Efter någon minut svarar <https://kungar.hahamelius.se>.

Lösenordet behöver inte finnas någon annanstans än i `.env` på servern. Byts det i efterhand måste det också bytas i Postgres, eftersom Postgres bara läser `POSTGRES_PASSWORD` när databasen skapas första gången.
