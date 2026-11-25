#!/usr/bin/env sh
cd "$(dirname "$0")"
command -v python3 >/dev/null || { echo "Python 3.9 or newer is required."; exit 1; }
command -v ffmpeg >/dev/null || echo "ffmpeg not found. Install it for Fast export (browser export still works)."
[ -d .venv ] || python3 -m venv .venv
. .venv/bin/activate
pip install -q -r requirements.txt
python server.py
