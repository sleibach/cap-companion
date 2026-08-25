#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export CAP_COMPANION_FRAMEWORK_PATH="$("$SCRIPT_DIR/prepare-framework.sh")"
exec cds watch "$@"
