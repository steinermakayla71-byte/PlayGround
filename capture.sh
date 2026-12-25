#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname -- "${BASH_SOURCE[0]}")"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory.}"
[[ "$CAPTURE_URL" == http://* || "$CAPTURE_URL" == https://* ]] || { echo 'CAPTURE_URL must be an http(s) URL.' >&2; exit 1; }
[[ -n "${RUNTIME_DIR:-}" ]] || { echo 'RUNTIME_DIR must point to the preview runtime.' >&2; exit 1; }
[[ -f "$RUNTIME_DIR/scripts/default-capture.mjs" ]] || { echo 'The runtime browser capture script is missing.' >&2; exit 1; }

# The runtime capture opens the supplied URL, waits for loaded/rendered content, writes both
# viewport screenshots, and closes only the browser it launched. Evidence stays out of source.
CAPTURE_READY_SELECTOR="${CAPTURE_READY_SELECTOR:-body}" \
CAPTURE_STRICT="${CAPTURE_STRICT:-1}" \
  /usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"

for image in final-desktop.png final-mobile.png; do
  [[ -s "$CAPTURE_DIR/$image" ]] || { echo "Capture did not produce $CAPTURE_DIR/$image" >&2; exit 1; }
done
