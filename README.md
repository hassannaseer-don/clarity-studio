# Clarity Studio

| Part | Language | Job |
|---|---|---|
| `index.html` | HTML | Page structure |
| `style.css` | CSS | Colors, layout, light/dark themes |
| `app.js` | JavaScript | Preview, sliders, AI assistant, in-browser export |
| `server.py` | Python (Flask + ffmpeg) | Fast MP4 export with audio, faster than real time |
| `BatchEnhance.java` | Java 11+ | Enhance a whole folder of videos through the server |

## Quick start
Windows: double-click `start.bat`. Mac/Linux: run `./start.sh`. It sets everything up, starts the server and opens your browser. You need Python 3.9+ (and ffmpeg for Fast export).

## Manual run
1. Install [ffmpeg](https://ffmpeg.org/download.html) and Python 3.9+.
2. `pip install -r requirements.txt`
3. `python server.py`, then open http://localhost:5000. A "Fast export (MP4)" button appears when the server is running.
4. Batch mode (optional): `java BatchEnhance.java ./videos ./enhanced http://localhost:5000 1080 100 105 110 0.5`

Opening `index.html` directly (without the server) still works: the in-browser WebM export and AI assistant run as before.
The server is meant for use on your own computer. Don't expose it to the internet without adding authentication.
