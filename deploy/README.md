# deploy

Driftsättning på Hetzner-servern (steg 8): samma tjänster som `../compose.yaml`, men med färdiga images från GHCR, ett riktigt databaslösenord och Caddy framför frontenden. Caddy hämtar och förnyar HTTPS-certifikatet från Let's Encrypt själv. Sajten ska ligga på `kungar.hahamelius.se`.

| Fil | Gör |
|---|---|
| `compose.yaml` | Postgres, Flyway, etl, backend, frontend och Caddy. Bara Caddy (port 80 och 443) nås utifrån. |
| `Caddyfile` | Skickar allt för `SITE_ADDRESS` vidare till frontenden, som i sin tur skickar `/api` till backenden. |
| `.env.example` | Mall för `.env` med inställningarna. Den riktiga `.env` ligger bara på servern och aldrig i git. |
| `deploy.sh` | Byter till en viss version (`IMAGE_TAG`), startar om stacken och väntar på att data laddats. Körs på servern av deployjobbet. |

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

Det här görs en gång. Därefter sköter den automatiska deployen resten (nästa avsnitt).

1. **DNS:** en A-post (och AAAA om servern har IPv6) för `kungar.hahamelius.se` som pekar på serverns adress. Caddy kan inte hämta något certifikat förrän posten finns.
2. **Brandvägg:** port 80 och 443 (tcp, och 443/udp för HTTP/3) öppna in till servern.
3. **Docker:** Docker Engine med Compose-tillägget (`docker compose version` ska fungera).
4. **Katalog och inställningar:** deployjobbet kopierar själv `deploy/` och `db/migrations/` till `/srv/resande-kungar/`, så på servern behövs bara katalogen och `.env`:

   ```bash
   # db/ must exist too: rsync creates db/migrations/ but not its parent
   sudo mkdir -p /srv/resande-kungar/deploy /srv/resande-kungar/db
   cd /srv/resande-kungar/deploy
   # The password is generated here and written straight into .env; it is never shown
   sudo tee .env >/dev/null <<EOF
   SITE_ADDRESS=kungar.hahamelius.se
   POSTGRES_PASSWORD=$(openssl rand -hex 32)
   IMAGE_TAG=latest
   EOF
   sudo chmod 600 .env
   ```

   Katalogen och `.env` ägs nu av root. De ges till användaren `deploy` (`chown`) i första steget under "Det här behöver Henrik göra", annars kan deployjobbet inte skriva i katalogen eller läsa `.env`.

5. **Starta:** gör stegen i "Det här behöver Henrik göra" nedan och kör sedan Deploy → Run workflow i Actions. Efter någon minut svarar <https://kungar.hahamelius.se>.

   Vill du starta för hand innan GitHub är klart: `git clone https://github.com/hhamelius/resande-kungar.git /srv/resande-kungar`, lägg `.env` som ovan och kör `deploy/deploy.sh latest` i `/srv/resande-kungar`.

Lösenordet behöver inte finnas någon annanstans än i `.env` på servern. Byts det i efterhand måste det också bytas i Postgres, eftersom Postgres bara läser `POSTGRES_PASSWORD` när databasen skapas första gången.

## Automatisk deploy

`.github/workflows/deploy.yml` körs när `images.yml` har publicerat images för en commit på `main`. Det loggar in på servern med SSH, kopierar `deploy/` och `db/migrations/` till `/srv/resande-kungar/` (utan att röra `.env`), kör `deploy/deploy.sh <commitens sha>` och kontrollerar sedan att kartan och API:t svarar på <https://kungar.hahamelius.se>. Går något fel blir körningen röd. Misslyckas dataladdningen körs den nya versionen ändå, men med föregående data, eftersom laddningen byter data i en enda transaktion.

Samma deploy kan köras för hand från fliken Actions (Deploy → Run workflow), och en tidigare version körs med `deploy/deploy.sh <äldre sha>` på servern.

### Det här behöver Henrik göra (en gång)

På servern (efter stegen ovan, med `/srv/resande-kungar` som katalog):

1. Skapa en användare för deployen och ge den Docker och katalogen. Gruppen `docker` ger i praktiken root-rättigheter, så nyckeln ska bara användas till detta.

       sudo adduser --disabled-password --gecos "" deploy
       sudo usermod -aG docker deploy
       sudo chown -R deploy:deploy /srv/resande-kungar

2. Se till att `rsync` finns: `sudo apt install rsync`.

På din egen dator:

3. Skapa ett nyckelpar bara för deployen och lägg den publika nyckeln hos `deploy` på servern:

       ssh-keygen -t ed25519 -N "" -C "github-deploy resande-kungar" -f deploy_key
       ssh-copy-id -i deploy_key.pub deploy@<serverns adress>

4. Hämta serverns värdnyckel (kontrollera att fingeravtrycket stämmer med det servern visar för `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`):

       ssh-keyscan -t ed25519 <serverns adress>

I GitHub (Settings → Environments):

5. Skapa miljön `production`. Under "Deployment branches and tags" väljer du bara `main`. Vill du godkänna varje deploy kryssar du i "Required reviewers" och lägger till dig själv.
6. Lägg in fyra hemligheter i miljön `production`:

   | Hemlighet | Värde |
   |---|---|
   | `DEPLOY_HOST` | serverns adress (ip eller värdnamn) |
   | `DEPLOY_USER` | `deploy` |
   | `DEPLOY_SSH_KEY` | innehållet i `deploy_key` (den privata nyckeln) |
   | `DEPLOY_KNOWN_HOSTS` | raden från `ssh-keyscan` |

   Radera sedan `deploy_key` från datorn, eller spara den i en lösenordshanterare.

Till sist: kör Deploy → Run workflow i Actions en gång och kontrollera att den blir grön.
