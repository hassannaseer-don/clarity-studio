"""Clarity Studio server: serves the web app and enhances videos with ffmpeg (faster than real time, MP4 output, audio kept)."""
import os, shutil, subprocess, tempfile, threading, webbrowser
from flask import Flask, jsonify, request, send_file, send_from_directory, after_this_request

HERE = os.path.dirname(os.path.abspath(__file__))
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024**3  # 2 GB upload limit


def num(name, default, lo, hi):
    """Read a numeric form field and clamp it to a safe range."""
    try:
        return max(lo, min(hi, float(request.form.get(name, default))))
    except ValueError:
        return default


STATIC_FILES = {"index.html", "style.css", "app.js", "sw.js", "manifest.webmanifest",
                "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png"}


@app.get("/")
def index():
    return send_from_directory(HERE, "index.html")


@app.get("/<path:f>")
def static_files(f):
    if f not in STATIC_FILES:
        return ("Not found", 404)
    return send_from_directory(HERE, f)


@app.get("/api/health")
def health():
    return jsonify(ffmpeg=shutil.which("ffmpeg") is not None)


@app.post("/api/enhance")
def enhance():
    if not shutil.which("ffmpeg"):
        return jsonify(error="ffmpeg is not installed on the server"), 500
    up = request.files.get("video")
    if not up:
        return jsonify(error="No video uploaded"), 400
    res = int(num("res", 720, 240, 2160))
    bright = num("bright", 100, 50, 150)
    contrast = num("contrast", 105, 50, 160)
    sat = num("sat", 110, 0, 180)
    sharp = num("sharp", 0.5, 0, 2)
    denoise = num("denoise", 0, 0, 10)

    tmp = tempfile.mkdtemp(prefix="clarity_")
    src, dst = os.path.join(tmp, "in"), os.path.join(tmp, "out.mp4")
    up.save(src)

    # Same sliders as the browser: brightness multiplies (like CSS brightness()), so it is not done with eq, which adds.
    b = bright / 100
    # hqdn3d is a spatial/temporal denoising filter; zero leaves the source untouched.
    denoise_filter = (f"hqdn3d={denoise * 0.8:.1f}:{denoise * 0.6:.1f}:"
                      f"{denoise * 0.4:.1f}:{denoise * 0.3:.1f},") if denoise > 0 else ""
    vf = (f"lutrgb=r='clip(val*{b:.3f},0,maxval)':g='clip(val*{b:.3f},0,maxval)':b='clip(val*{b:.3f},0,maxval)',"
          f"eq=contrast={contrast / 100:.2f}:saturation={sat / 100:.2f},"
          f"{denoise_filter}unsharp=5:5:{sharp:.2f},scale=-2:{res}:flags=lanczos,format=yuv420p")
    cmd = ["ffmpeg", "-y", "-i", src, "-vf", vf, "-c:v", "libx264", "-crf", "18", "-preset", "medium",
           "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", dst]

    @after_this_request
    def cleanup(resp):
        shutil.rmtree(tmp, ignore_errors=True)
        return resp

    try:
        done = subprocess.run(cmd, capture_output=True, text=True, timeout=3600)
    except subprocess.TimeoutExpired:
        return jsonify(error="Processing took too long"), 504
    if done.returncode != 0 or not os.path.exists(dst):
        return jsonify(error="ffmpeg could not process this file"), 422
    with open(dst, "rb") as fh:  # read before cleanup deletes the temp folder
        data = fh.read()
    from io import BytesIO
    return send_file(BytesIO(data), mimetype="video/mp4", download_name="enhanced.mp4")


def pick_port():
    """Use $PORT if set, else the first free port from 5000 (macOS AirPlay often holds 5000)."""
    import socket
    if os.environ.get("PORT", "").isdigit():
        return int(os.environ["PORT"])
    for p in range(5000, 5020):
        with socket.socket() as sock:
            try:
                sock.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    return 5000


if __name__ == "__main__":
    port = pick_port()
    url = f"http://localhost:{port}"
    print(f"Clarity Studio is running at {url}  (press Ctrl+C to stop)")
    if not shutil.which("ffmpeg"):
        print("Note: ffmpeg not found. Fast export (MP4) is disabled; browser export still works.")
    threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=port)
