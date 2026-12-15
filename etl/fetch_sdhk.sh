#!/usr/bin/env bash
# Downloads the SDHK raw data (Språkbanken) from the GitHub release into etl/data/sdhk/.
# The raw data is not in git. The release has a single zip file containing the xml.bz2 files,
# sdhk_brev.csv.bz2 (unpacked as sdhk_charters.csv) and SHA256SUMS. Other version:
#   SDHK_RELEASE=sdhk-YYYY-MM SDHK_ZIP_SHA256=<sha256 of the zip> ./fetch_sdhk.sh
set -euo pipefail
RELEASE="${SDHK_RELEASE:-sdhk-2026-12}"
URL="https://github.com/hhamelius/resande-kungar/releases/download/$RELEASE/$RELEASE.zip"
TARGET_DIR="$(cd "$(dirname "$0")" && pwd)/data/sdhk"
# Expected checksum of the zip itself, so that a changed release is detected
EXPECTED_ZIP_SHA256="${SDHK_ZIP_SHA256:-2a651fb92dd8e4edb8180958d4f63bce69c68601c2e0895b40afc1fba9ebe434}"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

echo "Downloading $URL"
curl -fsSL -o "$WORK_DIR/$RELEASE.zip" "$URL"
echo "$EXPECTED_ZIP_SHA256  $WORK_DIR/$RELEASE.zip" | sha256sum -c --quiet
# Unpack and verify in a temporary directory; only verified files are moved into place
unzip -q "$WORK_DIR/$RELEASE.zip" -d "$WORK_DIR/files"
(cd "$WORK_DIR/files" && sha256sum -c --quiet SHA256SUMS)
bunzip2 -c "$WORK_DIR/files/sdhk_brev.csv.bz2" > "$WORK_DIR/files/sdhk_charters.csv"
mkdir -p "$TARGET_DIR"
mv -f "$WORK_DIR"/files/* "$TARGET_DIR"/
echo "Done: $TARGET_DIR"
