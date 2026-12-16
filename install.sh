#!/usr/bin/env bash
# Install or update Muse Auto Approve on macOS / Linux.
# Downloads the latest GitHub release into ~/muse-auto-approve, opens the
# extensions page, and copies the folder path to the clipboard.
# Browsers do not let scripts install extensions, so the last step is manual:
# enable Developer mode, click "Load unpacked", and paste the folder path.
set -euo pipefail

REPO="thang1834/muse-auto-approve"
ASSET="muse-auto-approve.zip"
URL="https://github.com/${REPO}/releases/latest/download/${ASSET}"
DEST="${HOME}/muse-auto-approve"

fail() {
  echo "Error: $1" >&2
  exit 1
}

command -v curl >/dev/null 2>&1 || fail "curl is required but was not found."
command -v unzip >/dev/null 2>&1 || fail "unzip is required but was not found."

TMP_ZIP="$(mktemp -t muse-auto-approve.XXXXXX.zip)"
trap 'rm -f "$TMP_ZIP"' EXIT

echo "Downloading the latest release from https://github.com/${REPO} ..."
if ! curl -fSL --retry 2 -o "$TMP_ZIP" "$URL"; then
  fail "download failed. Check your connection, or download ${ASSET} manually from https://github.com/${REPO}/releases"
fi

mkdir -p "$DEST"
if ! unzip -oq "$TMP_ZIP" -d "$DEST"; then
  fail "could not unpack the downloaded zip into ${DEST}."
fi
[ -f "${DEST}/manifest.json" ] || fail "the unpacked folder has no manifest.json; the download may be incomplete."

echo "Installed to ${DEST}"

# Copy the folder path to the clipboard when a tool for it is available.
if command -v pbcopy >/dev/null 2>&1; then
  printf '%s' "$DEST" | pbcopy && echo "Folder path copied to the clipboard."
elif command -v wl-copy >/dev/null 2>&1; then
  printf '%s' "$DEST" | wl-copy && echo "Folder path copied to the clipboard."
elif command -v xclip >/dev/null 2>&1; then
  printf '%s' "$DEST" | xclip -selection clipboard && echo "Folder path copied to the clipboard."
elif command -v xsel >/dev/null 2>&1; then
  printf '%s' "$DEST" | xsel --clipboard --input && echo "Folder path copied to the clipboard."
else
  echo "No clipboard tool found; copy this path yourself: ${DEST}"
fi

# Open the extensions page, best effort.
if command -v open >/dev/null 2>&1; then
  open "chrome://extensions" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "chrome://extensions" >/dev/null 2>&1 || true
fi

cat <<EOF

Next steps in your browser:
  1. Open chrome://extensions (Coc Coc: coccoc://extensions) if it did not open.
  2. Turn on Developer mode.
  3. Click "Load unpacked" and paste this folder path: ${DEST}
  4. Reload any open muse.ai tabs, then pin the extension icon.

Updating later: run this script again, then click the reload icon on the
extension card. Your settings are kept.
EOF
