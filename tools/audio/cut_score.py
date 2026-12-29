"""Fits a produced cue to the film of a super. All of them are at the battle song's tempo and in D minor.
A cue that builds runs up to the blow, the battle song takes over on it, and one last hit rings under the cut back to the fight:

    python tools/audio/cut_score.py tools/audio/masters/film.suga-roll.mp3 suga-roll --drop 6.76 --blow 5.47 --end 7.16

With --own the cue's own drop plays on to the last hit instead of the battle song (which only lends its first crash):

    python tools/audio/cut_score.py tools/audio/masters/film.marites.mp3 marites --own --drop 6.76 --blow 5.45 --end 7.14

A cue that is all force (--behind) is heard through a wall that opens as the blow comes, and carries on with its own ending:

    python tools/audio/cut_score.py tools/audio/masters/film.boy-bakal.mp3 boy-bakal --behind --drop 3.38 --blow 3.22

Both together: behind the wall first, then the cue's own drop up to the last hit.
--drop: second in the cue where its drop lands. --blow: second in the film it must land on. --end: second of the last hit.
--air: seconds of silence before the blow. Lengths come from the manifest. Needs ffmpeg and numpy."""
import argparse, json, os, subprocess
import numpy as np
from cut_loop import OUT, RAW, SR, hit, loop, lufs, read

HERE = os.path.dirname(os.path.abspath(__file__)); LEVEL = -15.5; BEAT = 60 / 142


def ramp(n, up): t = np.linspace(0, np.pi / 2, max(1, n))[:, None]; return np.sin(t) if up else np.cos(t)
def put(to, x, at, g=1.0):
    a = int(round(at * SR)); b = max(0, -a); n = min(len(x) - b, len(to) - max(a, 0))
    if n > 0: to[max(a, 0):max(a, 0) + n] += x[b:b + n] * g


def opening(x, start):
    """through a wall, which is gone by the end"""
    cut = [220, 450, 900, 1900, 4200, 16000]; f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x, axis=0); at = np.clip((np.arange(len(x)) / SR - start) / (len(x) / SR - start), 0, 1) ** 1.5 * (len(cut) - 1); y = np.zeros_like(x)
    for i, c in enumerate(cut): y += np.fft.irfft(X * (1 / np.sqrt(1 + (f / c) ** 6))[:, None], len(x), axis=0) * np.clip(1 - np.abs(at - i), 0, 1)[:, None]
    return y


def main():
    p = argparse.ArgumentParser(); p.add_argument("cue"); p.add_argument("who"); p.add_argument("--drop", type=float, required=True); p.add_argument("--blow", type=float, required=True); p.add_argument("--end", type=float); p.add_argument("--behind", action="store_true"); p.add_argument("--own", action="store_true"); p.add_argument("--air", type=float, default=.17); o = p.parse_args()
    mp = os.path.join(OUT, "music.manifest.json"); man = json.load(open(mp)); d = man["scores"][o.who]; n = int(round(d["duration"] * SR)); y = np.zeros((n, 2))
    cue, late = read(o.cue), o.drop
    while late < o.blow - .02:   # the drop comes too soon for the film: play the first bar once more
        w = int(4 * BEAT * SR); bar = cue[:w].copy(); q = int(.006 * SR); bar[-q:] *= ramp(q, False); cue = np.concatenate([bar, cue]); late += w / SR
    song = loop(read(os.path.join(HERE, "masters", "battle.mp3")), 0, man["tracks"]["battle"]["loopSamples"]); k = lufs(cue[:int(late * SR)]), lufs(song); drop = hit(cue.mean(1), int((late - .05) * SR), int(.12 * SR)) / SR
    # the build, a little under the blow, then a breath of nothing
    b = (opening(cue[:int(drop * SR)], max(0, drop - o.blow)) if o.behind else cue)[:int((drop - o.air) * SR)].copy(); q = int(.05 * SR); b[-q:] *= ramp(q, False); s = int(.02 * SR); first = max(0, int((drop - o.blow) * SR)); b = b[first:]; b[:s] *= ramp(s, True); put(y, b, max(0, o.blow - drop), 10 ** (min(15, -17 - k[0]) / 20))   # a whisper stays a whisper
    # the blow: the cue's own drop dies away over the battle song
    g = cue[int(drop * SR):]; t = np.arange(len(g))[:, None] / SR
    if o.behind and not o.own: put(y, g, o.blow, 10 ** ((-14 - k[0]) / 20)); r = song[:int(1.5 * SR)]; put(y, r * np.exp(-t[:len(r)] / .25), o.blow, 10 ** ((-13 - k[1]) / 20)); return finish(o, man, mp, d, y)
    if o.own:   # level the cue's second half by itself: some drops come out softer than their build
        need, c, bar = int((o.end - o.blow) * SR), int(.012 * SR), g[:int(4 * BEAT * SR)].copy()
        if len(g) < need - .3 * SR: bar[-c // 2:] *= ramp(len(bar[-c // 2:]), False); g = np.concatenate([bar] * int(np.ceil(need / len(bar))))   # the take stops too soon: its first bar again
        w = g[:need].copy(); w[-c:] *= ramp(c, False); put(y, w, o.blow, 10 ** ((-13.5 - lufs(w)) / 20)); r = song[:int(1.5 * SR)]; t = np.arange(len(r))[:, None] / SR
        put(y, r * np.exp(-t / .22), o.blow, 10 ** ((-14 - k[1]) / 20)); put(y, r * np.exp(-t / .3), o.end, 10 ** ((-13 - k[1]) / 20)); return finish(o, man, mp, d, y)
    put(y, g * np.exp(-t / .55), o.blow, 10 ** ((-15 - k[0]) / 20))
    m = song[:int((o.end - o.blow) * SR)].copy(); c = int(.012 * SR); m[-c:] *= ramp(c, False); put(y, m, o.blow, 10 ** ((-14 - k[1]) / 20))
    # the last hit rings out
    r = song[:int(1.6 * SR)].copy(); t = np.arange(len(r))[:, None] / SR; put(y, r * np.exp(-t / .3), o.end, 10 ** ((-13 - k[1]) / 20))
    finish(o, man, mp, d, y)


def finish(o, man, mp, d, y):
    e = int(.35 * SR); y[-e:] *= ramp(e, False); film = int(d["film"] * SR); y *= 10 ** ((LEVEL - lufs(y[:film])) / 20)
    pk = np.abs(y).max(); y = np.tanh(y / .8) * .8 if pk > .8 else y; f = f"film.{o.who}.ogg"
    subprocess.run(["ffmpeg", "-y", "-v", "error", *RAW, "-i", "-", "-c:a", "libopus", "-b:a", "128k", os.path.join(OUT, f)], input=y.astype("<f4").tobytes(), check=True)
    z = read(os.path.join(OUT, f)); on = np.abs(z).max(1); at = hit(z.mean(1), int((o.blow - .08) * SR), int(.16 * SR)) / SR
    print(f"{f}: {len(z) / SR:.2f} s, {lufs(z[:film]):.1f} LUFS, peak {on.max():.2f}, blow at {at:.3f} (wanted {o.blow})")
    d.update(usage="the cue behind a wall that opens, a breath, then all of it on the blow" if o.behind else "the cue's build, a breath, then its own drop on the blow" if o.own else "the cue's build, a breath, then the battle song on the blow", produced=True, source="ElevenLabs Music (eleven_music_v2_5), cut by tools/audio/cut_score.py", license=man["tracks"]["battle"]["license"], replace=f"python tools/audio/cut_score.py <cue> {o.who} --drop {o.drop} --blow {o.blow}" + (" --behind" if o.behind else "") + (" --own" if o.own else "") + (f" --end {o.end}" if o.end else ""))
    open(mp, "w").write(json.dumps(man, indent=2))


if __name__ == "__main__": main()
