"""The short musical hits of the game, cut from songs that are already in the game, so they belong to the same fight. Nothing to buy.

    python tools/audio/cut_stings.py

victory: the battle song's drum fill, its crash and riff, and one last hit. defeat: Boy Bakal's metal riff running down like a
tape that is switched off, and its own last chord. ko_break: the battle song's crash. confirm.<fighter>: the first blow of the drop
of that fighter's own cue. menu_accent_*: three blows of the menu song. Lengths come from the manifest. Needs ffmpeg and numpy."""
import json, os, subprocess
import numpy as np
from cut_loop import OUT, RAW, SR, hit, lufs, read

M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "masters"); BEAT = 60 / 142


def ring(x, at, tau): t = np.arange(len(x) - at)[:, None] / SR; x[at:] *= np.exp(-t / tau); return x


def victory(n):
    s = read(os.path.join(M, "battle.mp3")); c = hit(s.mean(1), int(13.45 * SR)); a = c - int(3 * BEAT * SR); y = np.zeros((n, 2)); body = s[a:c + int(4 * BEAT * SR)].copy(); k = int(.004 * SR); body[:k] *= np.linspace(0, 1, k)[:, None]; body[-600:] *= np.linspace(1, 0, 600)[:, None]
    y[:len(body)] += body[:n]; last = ring(s[c:c + n - len(body)].copy(), 0, .42); y[len(body):len(body) + len(last)] += last * 1.15; return y


def defeat(n):
    s = read(os.path.join(M, "film.boy-bakal.mp3")); end = 16 * BEAT; a = end - 5 * BEAT; t = np.arange(n) / SR; slow = 1.9   # the tape runs at full speed, then ever slower until the last chord, a sixth lower
    rate = np.interp(t, [0, .5, slow, 9], [1, .95, .6, .6]); pos = a + np.cumsum(rate) / SR; q = np.clip(pos * SR, 0, len(s) - 1); y = np.stack([np.interp(q, np.arange(len(s)), s[:, c]) for c in (0, 1)], 1); y[:200] *= np.linspace(0, 1, 200)[:, None]; return y


def blow(song, at, tau):
    """one hit of a song, dying away"""
    def make(n):
        x = read(os.path.join(M, song + ".mp3")); a = hit(x.mean(1), int((at - .05) * SR), int(.12 * SR)) - int(.002 * SR); y = np.zeros((n, 2)); b = x[a:a + n]; y[:len(b)] = b; y[:96] *= np.linspace(0, 1, 96)[:, None]; return ring(y, 0, tau)
    return make


DROPS = {"suga-roll": 6.76, "boy-bakal": 3.38, "marites": 6.74, "lola-volta": 6.76, "promptita": 3.79, "tomas-tagay": 7.91, "hoardencia": 6.75, "mayor-bulsa": 7.2}   # where each cue drops, as in cut_score.py


def main():
    mp = os.path.join(OUT, "music.manifest.json"); man = json.load(open(mp))
    for name, fn, want in [("victory", victory, -13.5), ("defeat", defeat, -15.5), ("ko_break", blow("battle", 13.45, .4), -12), *((f"menu_accent_{i + 1}", blow("menu", at, .2), -15) for i, at in enumerate((1.82, 4.27, 5.49))), *((f"confirm.{w}", blow("film." + w, at, .38), -14) for w, at in DROPS.items())]:
        d = man["stingers"][name]; n = int(d["duration"] * SR); y = fn(n); e = int(.5 * SR); y[-e:] *= np.linspace(1, 0, e)[:, None] ** 2; k = np.concatenate([y] * 4); y *= 10 ** ((want - (lufs(k) if n < 2 * SR else lufs(y))) / 20); y = np.tanh(y / .85) * .85 if np.abs(y).max() > .85 else y
        f = os.path.join(OUT, f"{name}.ogg"); subprocess.run(["ffmpeg", "-y", "-v", "error", *RAW, "-i", "-", "-c:a", "libopus", "-b:a", "128k", f], input=y.astype("<f4").tobytes(), check=True); z = read(f)
        print(name, f"{len(z) / SR:.2f} s, peak {np.abs(z).max():.2f}; every 0.3 s", [round(20 * np.log10(np.sqrt((z[i:i + 14400] ** 2).mean()) + 1e-5)) for i in range(0, len(z) - 14400, 14400)])
        d.update(produced=True, source="ElevenLabs Music (eleven_music_v2_5), cut by tools/audio/cut_stings.py", license=man["tracks"]["battle"]["license"], replace="python tools/audio/cut_stings.py")
    open(mp, "w").write(json.dumps(man, indent=2))


if __name__ == "__main__": main()
