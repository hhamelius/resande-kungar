#!/usr/bin/env bash
# Downloads the SDHK raw data (Språkbanken) from the GitHub release into etl/data/sdhk/.
# The raw data is not in git. The release has a single zip file containing the xml.bz2 files,
# sdhk_brev.csv.bz2 and SHA256SUMS. Other version: SDHK_RELEASE=sdhk-YYYY-MM ./fetch_sdhk.sh
set -euo pipefail
RELEASE="${SDHK_RELEASE:-sdhk-2026-12}"
URL="https://github.com/hhamelius/resande-kungar/releases/download/$RELEASE/$RELEASE.zip"
TARGET_DIR="$(cd "$(dirname "$0")" && pwd)/data/sdhk"
mkdir -p "$TARGET_DIR"
echo "Downloading $URL"
curl -fsSL -o "$TARGET_DIR/$RELEASE.zip" "$URL"
unzip -oq "$TARGET_DIR/$RELEASE.zip" -d "$TARGET_DIR"
rm "$TARGET_DIR/$RELEASE.zip"
(cd "$TARGET_DIR" && sha256sum -c SHA256SUMS)
bunzip2 -kf "$TARGET_DIR/sdhk_brev.csv.bz2"
echo "Done: $TARGET_DIR"
