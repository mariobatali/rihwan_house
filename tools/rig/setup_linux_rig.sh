#!/usr/bin/env bash
# Headless Linux render rig for the Claude composers (Ubuntu 24.04 tested, SC 3.13).
# Windows uses the portable rig in vendor/sc instead: see docs/SUPERCOLLIDER_RIG.md.
# Usage: bash tools/rig/setup_linux_rig.sh [prefix]   (default prefix: ~/sc-rig)
#        SKIP_APT=1 bash tools/rig/setup_linux_rig.sh    (SuperCollider + sc3-plugins already installed)
# Then:  source <prefix>/env.sh && uv run tools/rig/doctor.py --smoke
set -euo pipefail
PREFIX="$(mkdir -p "${1:-$HOME/sc-rig}" && cd "${1:-$HOME/sc-rig}" && pwd)"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
if [ "${SKIP_APT:-0}" != "1" ]; then
  SUDO=""; [ "$(id -u)" = "0" ] || SUDO="sudo"
  $SUDO apt-get update
  $SUDO apt-get install -y supercollider-language supercollider-server sc3-plugins-language sc3-plugins-server \
    cmake g++ git python3-pip
fi
# Python deps live in pyproject.toml + uv.lock. uv goes in ~/.local (no root); deps go in the repo's .venv.
python3 -m pip install --user uv 2>/dev/null || python3 -m pip install --user --break-system-packages uv
(cd "$REPO" && python3 -m uv sync --locked)
# Mutable Instruments UGens (MiPlaits, MiRings, MiClouds ...) built against the matching SC headers
SCV="$(sclang -v 2>/dev/null | grep -o '3\.[0-9]*\.[0-9]*' | head -1 || echo 3.13.0)"
[ -d "$PREFIX/sc_src" ] || git clone --depth 1 --branch "Version-$SCV" https://github.com/supercollider/supercollider.git "$PREFIX/sc_src"
[ -d "$PREFIX/mi-UGens" ] || git clone --depth 1 --recurse-submodules --shallow-submodules https://github.com/v7b1/mi-UGens.git "$PREFIX/mi-UGens"
git -C "$PREFIX/mi-UGens" submodule update --init --depth 1   # MiBraids needs libsamplerate
cmake -S "$PREFIX/mi-UGens" -B "$PREFIX/mi-UGens/build" -DSC_PATH="$PREFIX/sc_src" -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$PREFIX/mi-install"
# parallel first; MiBraids doesn't declare its libsamplerate dependency, so finish serially if that races
cmake --build "$PREFIX/mi-UGens/build" -j"$(nproc)" || cmake --build "$PREFIX/mi-UGens/build" -j1
cmake --install "$PREFIX/mi-UGens/build"
cat > "$PREFIX/sclang_conf.yaml" <<YAML
includePaths:
    - /usr/share/SuperCollider/Extensions/SC3plugins
    - $PREFIX/mi-install/mi-UGens
excludePaths:
    []
postInlineWarnings: false
YAML
cat > "$PREFIX/env.sh" <<ENV
export PATH="\$HOME/.local/bin:\$PATH"   # uv
export RIHWAN_SCLANG=sclang RIHWAN_SCSYNTH=scsynth
export RIHWAN_SCLANG_CONF=$PREFIX/sclang_conf.yaml
export RIHWAN_UGEN_PATHS=/usr/lib/SuperCollider/plugins:$PREFIX/mi-install/mi-UGens
# export RIHWAN_VENDOR_SC=/path/to/rihwan_house/vendor/sc   # samples root if not in the repo
export QT_QPA_PLATFORM=offscreen QTWEBENGINE_DISABLE_SANDBOX=1 XDG_RUNTIME_DIR=/tmp/rt
mkdir -p /tmp/rt
ENV
echo "Rig ready. Before rendering:  source $PREFIX/env.sh   (then: uv run tools/rig/doctor.py --smoke)"
