#!/usr/bin/env bash
# Hämtar SDHK-rådatan (Språkbanken) från GitHub-releasen till etl/data/sdhk/.
# Rådatan ligger inte i git. Releasen har en enda zip-fil med xml.bz2-filerna,
# sdhk_brev.csv.bz2 och SHA256SUMS. Annan version: SDHK_RELEASE=sdhk-ÅÅÅÅ-MM ./hamta_sdhk.sh
set -euo pipefail
RELEASE="${SDHK_RELEASE:-sdhk-2026-12}"
URL="https://github.com/hhamelius/resande-kungar/releases/download/$RELEASE/$RELEASE.zip"
MAL="$(cd "$(dirname "$0")" && pwd)/data/sdhk"
mkdir -p "$MAL"
echo "Hämtar $URL"
curl -fsSL -o "$MAL/$RELEASE.zip" "$URL"
unzip -oq "$MAL/$RELEASE.zip" -d "$MAL"
rm "$MAL/$RELEASE.zip"
(cd "$MAL" && sha256sum -c SHA256SUMS)
bunzip2 -kf "$MAL/sdhk_brev.csv.bz2"
echo "Klart: $MAL"
