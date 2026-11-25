@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3.9 or newer is required. Install it from python.org, then run this file again.
  pause
  exit /b 1
)
where ffmpeg >nul 2>nul
if errorlevel 1 echo ffmpeg not found. For Fast export install it with: winget install ffmpeg
if not exist .venv python -m venv .venv
call .venv\Scripts\activate.bat
pip install -q -r requirements.txt
python server.py
pause
