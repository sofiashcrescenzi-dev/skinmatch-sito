#!/bin/bash
# UN VIDEO NUOVO DI SKINMATCH COL KIT (Nanni, 20/12/2026). Solo strumenti di Skinmatch.
#   bash scripts/social/nuovo-video.sh <cartella>      crea scripts/social/video/<cartella> con package.json, hyperframes.json,
#                                                      caratteri, logo, kit.css e kit.js in assets/ (non tocca index.html se c'è)
#   bash scripts/social/nuovo-video.sh <cartella> --kit  ricopia solo kit.css e kit.js
set -e
R="$(cd "$(dirname "$0")/../.." && pwd)"
D="$R/scripts/social/video/$1"
M="$R/scripts/social/video/punti-neri"
mkdir -p "$D/assets"
cp "$R/scripts/social/hyperframes/kit/kit.css" "$R/scripts/social/hyperframes/kit/kit.js" "$D/assets/"
[ "$2" = "--kit" ] && exit 0
cp -n "$M/package.json" "$M/hyperframes.json" "$D/" 2>/dev/null || true
cp -Rn "$M/assets/fonts" "$D/assets/" 2>/dev/null || true
cp -n "$M/assets/logo.svg" "$M/assets/logo-chiaro.svg" "$D/assets/" 2>/dev/null || true
echo "pronto: $D"
