#!/usr/bin/env bash
# Package the extension into dist/ as a release zip.
# The zip contains only what the extension needs at runtime:
# manifest.json, src/, ui/, and icons/.
set -euo pipefail

cd "$(dirname "$0")/.."

version="$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")"
out="dist/muse-auto-approve-${version}.zip"

mkdir -p dist
rm -f "$out" dist/muse-auto-approve.zip
zip -qr "$out" manifest.json src ui icons
# The install scripts always fetch the unversioned asset name.
cp "$out" dist/muse-auto-approve.zip

echo "$out"
echo "dist/muse-auto-approve.zip"
