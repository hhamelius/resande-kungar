# deploy

Driftsättning på Hetzner-servern (steg 8): Docker Compose och Caddy (automatisk HTTPS) under en subdomän till hahamelius.se. GitHub Actions deployar vid merge till `main`.

Tomt än så länge. Grunden finns i `../compose.yaml`, som startar hela stacken lokalt med images som fungerar på både amd64 (servern) och arm64. Compose-filen för servern ska bygga vidare på den med Caddy, riktiga lösenord som hemligheter och färdiga images från GHCR.
