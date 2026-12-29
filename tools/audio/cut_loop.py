"""Turns a produced song into a track of the game: a seamless loop at full strength, and the same loop heard through a wall
for the quiet parts (planning a turn, a menu behind a poster). Both start together, so the game fades between them without losing the beat.

    python tools/audio/cut_loop.py tools/audio/masters/battle.mp3 battle

The song must hold one tempo (the `bpm` in the manifest) and be a little longer than `bars`; `--from` is the second of the bar
the loop starts with. Set SOURCE and LICENSE in the environment for anything not made with ElevenLabs. Needs ffmpeg and numpy."""
import argparse, json, os, re, subprocess
import numpy as np

SR = 48000; OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "audio", "music")
FULL, CALM = -17.9, -21.5   # LUFS: a fight, and thinking about the next move
RAW = ["-f", "f32le", "-ar", str(SR), "-ac", "2"]


def read(p):
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", p, *RAW, "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, "<f4").reshape(-1, 2).astype(float)


def lufs(x):
    r = subprocess.run(["ffmpeg", "-hide_banner", *RAW, "-i", "-", "-af", "ebur128", "-f", "null", "-"], input=x.astype("<f4").tobytes(), capture_output=True)
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr.decode())[-1])


def hit(m, a, w=3000):
    """where the blow near sample `a` begins"""
    s = np.convolve(np.abs(np.diff(m[a:a + w])), np.ones(48) / 48, "same"); return a + int(np.argmax(s > s.max() * .35))


def loop(x, a, n):
    """bar 1 grows out of what followed the last bar, then the loop is turned so that it begins on the blow"""
    if len(x) < a + n + int(.05 * SR): raise SystemExit(f"the song is too short: {len(x) / SR:.1f} s, needs {(a + n) / SR + .05:.1f} s")
    k = int(.02 * SR); t = np.linspace(0, np.pi / 2, k)[:, None]; y = x[a:a + n].copy(); y[:k] = x[a:a + k] * np.sin(t) + x[a + n:a + n + k] * np.cos(t)
    first = hit(x.mean(1), a + n - 1500) - int(.003 * SR); return np.roll(y, -((first - a) % n), axis=0)


def calm(x):
    """no treble, a little less bass. Done on the whole loop at once: it stays seamless and in step with the full one"""
    f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / np.sqrt(1 + (f / 420) ** 4) + .03; g *= 1 - .45 * np.exp(-(f / 75) ** 2); g[f < 25] = 0
    return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], len(x), axis=0)


def seam(x):
    """the change of sound across the join, and across the liveliest bar lines (99 of 100 are smaller)"""
    z = np.concatenate([x, x]).mean(1); F = lambda i: np.log1p(20 * np.abs(np.fft.rfft(z[i:i + 2048] * np.hanning(2048)))); J = lambda i: np.abs(F(i) - F(i - 2048)).mean()
    return max(J(len(x) + i) for i in range(-1024, 2049, 256)), np.percentile([J(i) for i in range(4096, len(x) - 4096, 1200)], 99)


def main():
    p = argparse.ArgumentParser(); p.add_argument("song"); p.add_argument("track"); p.add_argument("--from", dest="at", type=float, default=0); p.add_argument("--full", type=float, default=FULL, help="LUFS"); p.add_argument("--calm", type=float, default=CALM); o = p.parse_args()
    mp = os.path.join(OUT, "music.manifest.json"); man = json.load(open(mp)); t = man["tracks"][o.track]; n = t["loopSamples"]
    y = loop(read(o.song), int(o.at * SR), n); a, b = seam(y); print(f"join {a:.2f}, liveliest moments of the song {b:.2f}")
    if a > b * 1.15: raise SystemExit("the join can be heard: try another --from")
    stems = {}
    for name, z, want, role, text in (("full", y, o.full, "act", "the whole band"), ("calm", calm(y), o.calm, "plan", "the same band through a wall")):
        z = z * 10 ** ((want - lufs(z)) / 20); pk = np.abs(z).max()
        if pk > .87: z *= .87 / pk
        f = f"{o.track}.{name}.ogg"; subprocess.run(["ffmpeg", "-y", "-v", "error", *RAW, "-i", "-", "-c:a", "libopus", "-b:a", "128k" if name == "full" else "80k", os.path.join(OUT, f)], input=z.astype("<f4").tobytes(), check=True)
        d = read(os.path.join(OUT, f)); print(f"{f}: {lufs(d):.1f} LUFS, peak {np.abs(d).max():.2f}, {len(d)} of {n} samples, join after encoding {seam(d[:n])[0]:.2f}")
        stems[name] = dict(file=f"music/{f}", role=role, description=text)
    t.update(stems=stems, produced=True, source=os.environ.get("SOURCE", "ElevenLabs Music (eleven_music_v2_5), cut by tools/audio/cut_loop.py"),
             license=os.environ.get("LICENSE", "made with ElevenLabs on the project account: check that the plan covers use in a game before release"),
             replace=f"python tools/audio/cut_loop.py <song> {o.track}")
    open(mp, "w").write(json.dumps(man, indent=2))


if __name__ == "__main__": main()
