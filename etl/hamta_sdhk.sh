#!/usr/bin/env bash
# Hämtar SDHK-rådatan (Språkbanken) från GitHub-releasen till etl/data/sdhk/.
# Rådatan ligger inte i git. Kör om skriptet för att byta version: SDHK_RELEASE=sdhk-ÅÅÅÅ-MM ./hamta_sdhk.sh
set -euo pipefail
RELEASE="${SDHK_RELEASE:-sdhk-2026-12}"
BAS="https://github.com/hhamelius/resande-kungar/releases/download/$RELEASE"
MAL="$(cd "$(dirname "$0")" && pwd)/data/sdhk"
mkdir -p "$MAL"
for f in sdhk-latin.xml.bz2 sdhk-svenska.xml.bz2 sdhk-tyska.xml.bz2 sdhk-norska.xml.bz2 sdhk-ovrigt.xml.bz2 sdhk_brev.csv.bz2 SHA256SUMS; do
  echo "Hämtar $f"
  curl -fsSL -o "$MAL/$f" "$BAS/$f"
done
(cd "$MAL" && sha256sum -c SHA256SUMS)
bunzip2 -kf "$MAL/sdhk_brev.csv.bz2"
echo "Klart: $MAL"
