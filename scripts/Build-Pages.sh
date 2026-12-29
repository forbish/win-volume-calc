#!/usr/bin/env bash
set -euo pipefail
exec node "${BASH_SOURCE[0]%/*}/Build-Pages.mjs" "${1:?Usage: Build-Pages.sh OUTPUT_DIRECTORY}"
