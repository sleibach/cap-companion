#!/usr/bin/env bash
# Overlay mirror-only Help4 trees with wpb/i18n + wpb/files so CMP4 can activate.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BOOKSHOP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ROOT="${UI5_SOURCE_MIRROR:-$HOME/Projects/ui5-source-mirror}"
SRC="$ROOT/enable-now-src/sap/dfa/help"
OUT="${CAP_COMPANION_FRAMEWORK_PREPARED:-$BOOKSHOP_DIR/.framework-runtime}"
STUBS="$BOOKSHOP_DIR/framework-stubs"

if [[ ! -f "$SRC/library.js" ]]; then
  echo "Help4 runtime not found at: $SRC" >&2
  echo "Set UI5_SOURCE_MIRROR or CAP_COMPANION_FRAMEWORK_PATH to a complete sap/dfa/help tree." >&2
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$OUT"

for item in "$SRC"/*; do
  name="$(basename "$item")"
  if [[ "$name" == "wpb" ]]; then
    continue
  fi
  ln -s "$item" "$OUT/$name"
done

mkdir -p "$OUT/wpb"
for item in "$SRC/wpb"/*; do
  ln -s "$item" "$OUT/wpb/$(basename "$item")"
done

# Mirror stubs need generated IconFont when CDN is offline
if [[ ! -f "$STUBS/wpb/files/IconFont.woff" ]]; then
  node "$SCRIPT_DIR/generate-icon-font.mjs" >&2
fi
cp -R "$STUBS/wpb/i18n" "$OUT/wpb/"
cp -R "$STUBS/wpb/files" "$OUT/wpb/"

CDN_BASE="https://webassistant.enable-now.cloud.sap/web_assistant/framework/wpb/files"
FILES_DIR="$OUT/wpb/files"

download_icon_font() {
  local name="$1"
  if curl -fsSL --connect-timeout 10 --max-time 60 \
    "$CDN_BASE/$name" -o "$FILES_DIR/$name.tmp" \
    && [[ -s "$FILES_DIR/$name.tmp" ]]; then
    mv "$FILES_DIR/$name.tmp" "$FILES_DIR/$name"
    echo "Icon font from Enable Now CDN: $name" >&2
    return 0
  fi
  rm -f "$FILES_DIR/$name.tmp"
  return 1
}

if download_icon_font IconFont.woff; then
  download_icon_font IconFont.ttf || true
else
  echo "Enable Now CDN unreachable — using stub IconFont (square glyphs)" >&2
fi

echo "$OUT"
