# Clarity Studio

| Part | Language | Job |
|---|---|---|
| `index.html` | HTML | Page structure |
| `style.css` | CSS | Colors, layout, light/dark themes |
| `app.js` | JavaScript | Preview, sliders, AI assistant, in-browser export |
| `server.py` | Python (Flask + ffmpeg) | Fast MP4 export with audio, denoising, and resizing |
| `manifest.webmanifest`, `sw.js`, `icons/` | JSON, JavaScript, PNG | Makes it an installable web app (PWA) that also opens offline |
| `BatchEnhance.java` | Java 11+ | Enhance a whole folder of videos through the server |

## Quick start
Windows: double-click `start.bat`. Mac/Linux: run `./start.sh`. It sets everything up, starts the server and opens your browser. You need Python 3.9+ (and ffmpeg for Fast export).

## Manual run
1. Install [ffmpeg](https://ffmpeg.org/download.html) and Python 3.9+.
2. `pip install -r requirements.txt`
3. `python server.py`, then open the address it prints (usually http://localhost:5000; if that port is busy it picks the next free one, or set `PORT=5050`). A "Fast export (MP4)" button appears when the server is running.
4. Batch mode (optional): `java BatchEnhance.java ./videos ./enhanced http://localhost:5000 1080 100 105 110 0.5`

Opening `index.html` directly (without the server) still works: the in-browser WebM export and built-in assistant run as before. Noise reduction is applied only by Fast MP4 export through the local Python/FFmpeg server; it uses FFmpeg's `hqdn3d` filter, not an AI model. Higher noise-reduction values can soften fine details.
The server is meant for use on your own computer. Don't expose it to the internet without adding authentication.

## Run it on the web and on Android
Clarity Studio is a progressive web app, so the same files work in a browser, install to a phone's home screen, and can be packaged for Google Play.

**1. Put it on the web (GitHub Pages, free).** In the repository go to Settings > Pages, set the source to "Deploy from a branch", branch `main`, folder `/ (root)`, and save. The app appears at `https://<your-user>.github.io/clarity-studio/`. On the web the in-browser export (WebM) works; Fast export (MP4) needs `python server.py` on your own computer.

**2. Install on Android.** Open the site in Chrome on the phone and choose "Install app" / "Add to Home screen".

**3. Publish to Google Play.** Use [PWABuilder](https://www.pwabuilder.com) (enter the site address, choose Android) or [Bubblewrap](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start). Google requires the site to host `/.well-known/assetlinks.json` at the root of its address, which proves the app and the site belong together. A GitHub Pages project address (`user.github.io/clarity-studio/`) has no root of its own, so host the app at a root address instead: a repository named `<your-user>.github.io`, or a free Netlify or Cloudflare Pages site. A personal Play developer account needs a one-time US$25 fee, and (for accounts created after 13 Nov 2023) a closed test with at least 12 testers for 14 days before production.

On a phone, export records the video in real time, so keep the app open and on screen until it finishes.
