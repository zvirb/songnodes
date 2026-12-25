#!/usr/bin/env bash
# Puts a headless Chromium where Playwright looks for it, so page rows can be claimed and rendered in the device VM.
# The VM cannot download one: the archive is kept in .runtime/browsers. Safe to run twice.
set -euo pipefail
queue="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
store="${SN_BROWSER_STORE:-$queue/.runtime/browsers}"
list="${SN_BROWSER_LIST:-$queue/../../frontend/node_modules/playwright-core/browsers.json}"
revision="$(python3 -c "import json,sys; print(next(b['revision'] for b in json.load(open(sys.argv[1]))['browsers'] if b['name'] == 'chromium-headless-shell'))" "$list")"
target="$HOME/.cache/ms-playwright/chromium_headless_shell-$revision/chrome-headless-shell-linux64"
if [ -x "$target/chrome-headless-shell" ] && "$target/chrome-headless-shell" --version; then exit 0; fi
work="$(mktemp -d "$HOME/browser.XXXXXX")"
trap 'rm -rf "$work"' EXIT
cat "$store"/chromium-headless-shell.tar.xz.part* > "$work/a.tar.xz"
(cd "$work" && sha256sum a.tar.xz | cut -d' ' -f1 | grep -qxF "$(cut -d' ' -f1 "$store/SHA256")") || { echo "Browser archive in $store is damaged" >&2; exit 1; }
mkdir -p "$work/out" "$(dirname "$target")"
tar -C "$work/out" --strip-components=1 -xJf "$work/a.tar.xz"
rm -rf "$target"
mv "$work/out" "$target"
"$target/chrome-headless-shell" --version
