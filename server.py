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


@app.get("/")
def index():
    return send_from_directory(HERE, "index.html")


@app.get("/<path:f>")
def static_files(f):
    if f not in ("style.css", "app.js"):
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

    tmp = tempfile.mkdtemp(prefix="clarity_")
    src, dst = os.path.join(tmp, "in"), os.path.join(tmp, "out.mp4")
    up.save(src)

    # Same sliders as the browser: ffmpeg's eq brightness is additive, so map 100% -> 0.
    vf = (f"eq=brightness={(bright / 100 - 1) * 0.4:.3f}:contrast={contrast / 100:.2f}:saturation={sat / 100:.2f},"
          f"unsharp=5:5:{sharp:.2f},scale=-2:{res}:flags=lanczos,format=yuv420p")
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


if __name__ == "__main__":
    url = "http://localhost:5000"
    print(f"Clarity Studio is running at {url}  (press Ctrl+C to stop)")
    if not shutil.which("ffmpeg"):
        print("Note: ffmpeg not found. Fast export (MP4) is disabled; browser export still works.")
    threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=5000)
