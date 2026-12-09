#!/usr/bin/env bash
# Create the compute unit's Python virtual environment and install every
# dependency it needs.
#
# PURPOSE
#   Builds ./.venv from requirements.txt, installs the full package set, and
#   verifies that the ArUco, audition and pointer-link packages import. Run once
#   after cloning, and again whenever requirements.txt changes.
#
# INPUTS
#   None. Reads ./requirements.txt relative to this script's directory and
#   writes the environment to ./.venv beside it.
#
# OUTPUTS
#   ./.venv/                      the virtual environment
#   stdout/stderr                 progress, and the versions that were installed
#
# NOTES
#   On the compute unit this script lives in /home/user/Projects/system, so the
#   environment it manages is /home/user/Projects/system/.venv. It is scoped to
#   the code checkout, not to the repository root or the user's home.
#
#   Raspberry Pi OS marks its system Python as externally managed (PEP 668), so
#   pip refuses to install into it directly. A virtual environment is the
#   supported route rather than working around that with --break-system-packages,
#   which would let an upgrade of the base system break this application.
#
#   An existing environment that was created with sudo is root-owned, and pip
#   cannot write to it as the normal user. The script detects that and fixes the
#   ownership with one sudo prompt. Running the whole script with sudo is also
#   supported: it returns the environment to the invoking user afterwards, so the
#   next run does not need sudo again.
#
#   The headless OpenCV build is used because the preview streams MJPEG to a
#   browser rather than opening a window, so no GUI libraries are needed. If you
#   later want `--preview x11` on the Pi itself, replace opencv-python-headless
#   with opencv-python; the two cannot be installed together.

set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
venv="${here}/.venv"
python="${venv}/bin/python"

# When the whole script is run through sudo, give the environment back to the
# user who invoked it. Without this, `sudo ./setup.sh` would leave another
# root-owned venv and the next run would need sudo again.
owner=""
if [[ "${EUID}" -eq 0 && -n "${SUDO_USER:-}" ]]; then
    owner="${SUDO_USER}:$(id -gn "${SUDO_USER}")"
fi

if [[ -d "${venv}" && ! -w "${venv}" ]]; then
    if [[ "${EUID}" -eq 0 ]]; then
        echo "==> ${venv} is root-owned; running as root so it is writable"
    else
        echo "==> ${venv} exists but is not writable by $(id -un)"
        echo "    fixing ownership with sudo (one prompt, then the install runs as you)"
        sudo chown -R "$(id -u):$(id -g)" "${venv}"
    fi
fi

if [[ -d "${venv}" ]]; then
    echo "==> Virtual environment already exists at ${venv}"
else
    echo "==> Creating virtual environment at ${venv}"
    python3 -m venv "${venv}"
fi

if [[ ! -w "${venv}" ]]; then
    echo "error: ${venv} is still not writable by $(id -un)." >&2
    echo "       run: sudo chown -R $(id -un):$(id -gn) ${venv}" >&2
    exit 1
fi

echo "==> Upgrading pip"
"${python}" -m pip install --upgrade pip

echo "==> Installing dependencies from requirements.txt"
"${python}" -m pip install -r "${here}/requirements.txt"

echo "==> Verifying the packages import"
PYTHONPATH="${here}" "${python}" - <<'PY'
import sys

import cv2
import numpy
import smbus2

import aruco_pose
import audition
import pointer_link

print(f"    python       {'.'.join(map(str, sys.version_info[:3]))}")
print(f"    opencv       {cv2.__version__}")
print(f"    numpy        {numpy.__version__}")
print(f"    smbus2       {smbus2.__version__}")
print(f"    aruco_pose   {aruco_pose.__version__}")
print(f"    audition     {audition.__version__}")
print(f"    pointer_link {pointer_link.__version__}")
print(f"    dictionaries {len(aruco_pose.compat.dictionary_names())} available")
PY

if [[ -n "${owner}" ]]; then
    echo "==> Returning ${venv} to ${owner}"
    chown -R "${owner}" "${venv}"
fi

cat <<'EOF'

==> Done. Activate the environment with:

      source .venv/bin/activate

    Run the head-relative tone pipeline:

      python -m audition

    With the head IMU wired to the ESP-NOW bridge:

      python -m audition --head-source serial

    With the head IMU on the Pi's 40-pin header (I2C enabled):

      python -m audition --head-source i2c

    Check the geometry with no sound device first:

      python -m audition --audio null

    With no pointer or head IMU connected, both can be simulated:

      python -m audition --pointer-source synthetic --head-source synthetic \
          --no-camera --align none --audio null

    Watch the pointer bridge on its own:

      python -m pointer_link --baud 460800

    Generate the pointer marker and measure its black square:

      python -m aruco_pose --generate-marker 7 --marker-pixels 600 marker7.png
EOF
