"""Cuts recorded takes into game sounds: `python tools/audio/cut_takes.py <folder of takes>`.

A take is one recording with several short sounds and a pause between them. File names say what they are:
  <fighter>.light.mp3   quick attack effort     -> f.<fighter>.grunt.light
  <fighter>.heavy.mp3   big attack yell         -> f.<fighter>.grunt.heavy
  <fighter>.hurt.mp3    taking a blow           -> f.<fighter>.grunt.hurt
  <fighter>.fall.mp3    knocked down or out     -> f.<fighter>.grunt.fall
  impact.light|medium|heavy.mp3   a blow landing -> hit.flesh.*
Each sound is trimmed, levelled, faded and encoded, and its entry in sfx.manifest.json is written. Takes that are not in the
folder keep what they already have, so one fighter can be re-recorded alone. Set SOURCE and LICENSE to say who made them."""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "audio", "sfx")
SOURCE = os.environ.get("SOURCE", "TEMPORARY AI placeholder: ElevenLabs eleven_text_to_sound_v3, cut by tools/audio/cut_takes.py")
LICENSE = os.environ.get("LICENSE", "made with ElevenLabs on the project account: check the plan's terms before release, or replace with a recording")
# longest seconds, fade-out seconds, loudness of the loud part (dBFS), most variants, manifest: priority, voices, cooldown ms, pitch cents
KIND = {
    "light": (.34, .10, -13.5, 6, 58, 2, 170, 70, "effort on a quick attack"),
    "heavy": (.85, .28, -12.0, 4, 66, 2, 350, 50, "effort on a heavy attack, a special or a super"),
    "hurt": (.50, .16, -13.5, 5, 60, 2, 200, 70, "taking a blow"),
    "fall": (1.60, .75, -13.0, 2, 80, 2, 900, 30, "knocked down or out"),
    "impact.light": (.24, .14, -16.5, 5, 62, 3, 45, 90, "a light blow landing on a body"),
    "impact.medium": (.36, .20, -14.5, 4, 64, 3, 45, 70, "a solid blow landing on a body"),
    "impact.heavy": (.55, .32, -13.0, 4, 72, 2, 60, 50, "a finishing-weight blow landing on a body"),
}
DEEPER = {"boy-bakal": .85, "mayor-bulsa": .92}   # the takes came out higher than these two should sound
RAW = ["-f", "f32le", "-ar", str(SR), "-ac", "1"]


def ff(args, x=None):
    r = subprocess.run(["ffmpeg", "-v", "error", *([] if x is not None else ["-nostdin"]), "-y", *args], input=None if x is None else x.astype("<f4").tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, "<f4")


def envelope(x):
    return np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")[::240] + 1e-12)


def sounds(x, gap):
    """start and end of every sound in a take: louder than 1/20 of the loudest, joined over short dips"""
    e = envelope(x); on = np.flatnonzero(e > e.max() * .05); out = []
    for i in on:
        if out and i - out[-1][1] <= gap * SR / 240: out[-1][1] = i
        else: out.append([i, i])
    loud = [(a * 240, b * 240) for a, b in out if e[a:b + 1].max() > e.max() * .16 and b - a >= 3]
    return loud


def loudness(x):
    """level of the loud part only, so a tail does not make a sound seem quiet"""
    e = envelope(x); return 20 * np.log10(np.sqrt(np.mean(e[e > e.max() * .3] ** 2)))


def cut(x, a, b, kind, rate):
    longest, fade, want = KIND[kind][:3]
    y = x[max(0, a - int(.008 * SR)):min(len(x), b + int(.05 * SR))].copy()
    if rate != 1: y = ff([*RAW, "-i", "-", "-af", f"asetrate={int(SR * rate)},aresample={SR}", *RAW, "-"], y).copy()
    y = y[:int(longest * SR)]; n = min(int(fade * SR), len(y) // 2); y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; m = int(.004 * SR); y[:m] *= np.linspace(0, 1, m)
    hp = 45 if kind.startswith("impact") else 85
    g = 1.0
    for _ in range(4):   # the limiter takes a little back each time, so aim again
        z = ff([*RAW, "-i", "-", "-af", f"highpass=f={hp},volume={g:.4f},alimiter=limit=0.8:level=0:attack=1.5:release=50", *RAW, "-"], y)
        g *= 10 ** ((want - loudness(z)) / 20)
    z = z.copy(); k = int(.01 * SR); z[-k:] *= np.linspace(1, 0, k)
    pk = np.abs(z).max(); return z * min(.84 / pk, max(1, .5 / pk))   # peaks stay between -6 and -1.5 dBFS


def main(folder):
    os.makedirs(OUT, exist_ok=True); mp = os.path.join(OUT, "sfx.manifest.json"); man = json.load(open(mp)); jobs = []
    for f in sorted(os.listdir(folder)):
        m = re.fullmatch(r"(impact|[a-z-]+)\.(light|medium|heavy|hurt|fall)\.(mp3|wav|m4a|ogg)", f)
        if not m: continue
        who, k = m[1], m[2]; kind = f"impact.{k}" if who == "impact" else k; id = f"hit.flesh.{k}" if who == "impact" else f"f.{who}.grunt.{k}"
        x = ff(["-i", os.path.join(folder, f), *RAW, "-"]); S = sounds(x, .05 if who == "impact" else .09)
        if k == "fall": S = S[:KIND[kind][3]]
        S = sorted(sorted(S, key=lambda s: -np.abs(x[s[0]:s[1] + 1]).max())[:KIND[kind][3]])
        jobs += [(id, kind, n + 1, x, a, b, DEEPER.get(who, 1)) for n, (a, b) in enumerate(S)]

    def work(j):
        id, kind, n, x, a, b, rate = j; z = cut(x, a, b, kind, rate); f = f"{id}.{n}.ogg"
        ff([*RAW, "-i", "-", "-c:a", "libopus", "-b:a", "80k", "-application", "audio", os.path.join(OUT, f)], z)
        return id, kind, f, len(z) / SR, loudness(z), 20 * np.log10(np.abs(z).max())
    with ThreadPoolExecutor(6) as p: done = list(p.map(work, jobs))
    for id in dict.fromkeys(d[0] for d in done):
        mine = [d for d in done if d[0] == id]; kind = mine[0][1]; _, _, _, _, pri, voices, cd, cents, usage = KIND[kind]
        for old in man["sounds"].get(id, {}).get("files", []):   # a re-recording may have fewer variants
            if os.path.basename(old) not in [d[2] for d in mine] and os.path.exists(os.path.join(OUT, os.path.basename(old))): os.remove(os.path.join(OUT, os.path.basename(old)))
        man["sounds"][id] = dict(files=[f"sfx/{d[2]}" for d in mine], bus="combat" if kind.startswith("impact") else "voice", priority=pri, voices=voices, cooldownMs=cd, gainDb=0, pitchCents=[-cents, cents],
                                 duration=round(max(d[3] for d in mine), 3), layers=["recording"], source=SOURCE, license=LICENSE, usage=usage, replace="new take through tools/audio/cut_takes.py, or a file with the same name")
        print(f"{id:32s} {len(mine)}  " + "  ".join(f"{d[3]:.2f}s {d[4]:.0f}/{d[5]:.0f}" for d in mine))
    man["sounds"] = dict(sorted(man["sounds"].items())); json.dump(man, open(mp, "w"), indent=1)


if __name__ == "__main__": main(sys.argv[1])
