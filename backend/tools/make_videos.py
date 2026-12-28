"""Generate one short explainer video (< 1 minute) per lesson.
The on-screen text is typed at the speed of speech; the website speaks the same script aloud while the video plays
(browser voice), so lessons have narration. Needs Pillow, numpy and ffmpeg.   Usage: python tools/make_videos.py"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from seed_data import ALL_COURSES, slug, make_script  # noqa: E402

W, H, FPS = 960, 540, 10
WPS = 2.3                                   # words per second used for timing (matches narration speed)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "static", "videos")
FONT_DIRS = ["/usr/share/fonts/truetype/dejavu", "C:/Windows/Fonts", "/Library/Fonts", "/System/Library/Fonts/Supplemental"]
BOLD, REG = ["DejaVuSans-Bold.ttf", "arialbd.ttf"], ["DejaVuSans.ttf", "arial.ttf"]


def font(names, size):
    for d in FONT_DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def gradient():
    y, x = np.mgrid[0:H, 0:W]
    t = ((x / W) * 0.55 + (y / H) * 0.45)[..., None]
    a, b = np.array([139, 92, 246]), np.array([59, 7, 100])
    img = Image.fromarray((a + (b - a) * t).astype("uint8")).convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.ellipse((700, -140, 1100, 260), fill=(255, 255, 255, 28)); d.ellipse((-120, 380, 260, 760), fill=(255, 255, 255, 22))
    return Image.alpha_composite(img, ov).convert("RGB")


BG = gradient()


def wrap(text, fnt, width):
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if fnt.getlength(trial) <= width:
            cur = trial
        else:
            lines.append(cur); cur = word
    return lines + ([cur] if cur else [])


def make(course, idx, total, topic, script, path):
    words = len(script.split())
    speech = words / WPS
    end = min(speech + 6.0, 58.0)                 # intro 1.5s + speech + hold
    size = 28
    while True:
        f = font(REG, size)
        lines = wrap(script, f, 800)
        h = len(lines) * (size + 9) + 40
        if 140 + h <= H - 34 or size <= 17:
            break
        size -= 1
    y1 = 140
    base0 = BG.copy(); d = ImageDraw.Draw(base0)
    d.rounded_rectangle((40, 26, 190, 64), 19, fill=(255, 255, 255)); d.text((58, 34), "SkillPath AI", font=font(BOLD, 18), fill=(91, 33, 182))
    lab = f"Lesson {idx} of {total}  |  {course}"
    d.text((W - 40 - font(REG, 16).getlength(lab), 36), lab, font=font(REG, 16), fill=(237, 233, 254))
    d.text((50, 76), topic, font=font(BOLD, 38), fill=(255, 255, 255))
    base1 = base0.copy(); d = ImageDraw.Draw(base1)
    d.rounded_rectangle((50, y1, W - 50, y1 + h), 22, fill=(255, 255, 255)); d.rounded_rectangle((50, y1, 62, y1 + h), 6, fill=(124, 58, 237))
    d.text((W - 190, y1 + h + 4), "Narrated lesson", font=font(REG, 13), fill=(237, 233, 254)) if y1 + h + 22 < H else None
    n, start = len(script), 1.5
    cps = n / speech
    frames = int(end * FPS)
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "31", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path], stdin=subprocess.PIPE)
    last, raw = None, b""
    for fr in range(frames):
        t = fr / FPS
        shown = 0 if t < start else min(n, int((t - start) * cps))
        if shown != last:
            img = (base0 if t < start else base1).copy(); dr = ImageDraw.Draw(img)
            pos = 0
            for i, line in enumerate(lines):
                seg = script[pos:pos + len(line)][: max(0, shown - pos)] if shown > pos else ""
                if seg:
                    dr.text((84, y1 + 20 + i * (size + 9)), seg, font=f, fill=(31, 21, 54))
                pos += len(line) + 1
            dr.rectangle((0, H - 8, int(W * t / end), H), fill=(253, 224, 71))
            raw = img.tobytes(); last = shown
        else:                                      # only the progress bar changed
            img = Image.frombytes("RGB", (W, H), raw); dr = ImageDraw.Draw(img)
            dr.rectangle((0, H - 8, int(W * t / end), H), fill=(253, 224, 71)); raw2 = img.tobytes()
            p.stdin.write(raw2); continue
        p.stdin.write(raw)
    p.stdin.close(); p.wait()
    return end


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1] if len(sys.argv) > 1 else None
    for c in ALL_COURSES:
        for i, ((topic, text), (details, _tip)) in enumerate(zip(c["notes"], c["more"]), 1):
            name = f"{slug(c['title'])}-{i}.mp4"
            if only and only not in name:
                continue
            dur = make(c["title"], i, len(c["notes"]), topic, make_script(text, details), os.path.join(OUT, name))
            print(f"{name}  {dur:.0f}s", flush=True)
