"""Cuts the recordings of the ult films and the pick lines: `python tools/audio/cut_film.py <folder of takes>`.

The folder holds the takes as they were delivered: `<sound>.mp3` for the effects below and `<fighter>.film|pick.t<n>.mp3` for the
lines. LINES and SOUNDS say which seconds of which take are used, so a new take only needs its numbers changed here. A line may be
put together from several parts, with the seconds of silence left between them. A take that is not in the folder keeps what is
already in the game. When a line is said: src/voice/script/film.ts. When a sound plays: src/battle/ult/."""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from cut_takes import LICENSE, OUT, RAW, SR, ff, loudness

AUDIO = os.path.join(OUT, "..")
SOURCE = "ElevenLabs eleven_text_to_sound_v3, cut by tools/audio/cut_film.py"
HALL = "aecho=0.85:0.75:130|260:0.28|0.15"   # one voice filling an empty hall

# clip -> take, parts in seconds, silence between them, loudness of the loud part (dBFS), extra filter
Q, N, L = -18, -16, -14
FILM = {
    "tomas-tagay.karaoke": [("t1", [(1.04, 1.62), (1.87, 2.92)], .15, Q, ""), ("t1", [(5.66, 7.68)], 0, L, HALL), ("t1", [(9.62, 11.1)], 0, L, "")],
    "promptita.master": [("t1", [(1.0, 1.66), (1.95, 2.74), (4.2, 4.75)], .06, N, ""), ("t1", [(6.33, 6.6), (6.86, 8.08)], .06, N, ""), ("t2", [(8.43, 10.27)], 0, L, "")],
    "hoardencia.avalanche": [("t1", [(.28, 3.45)], 0, N, ""), ("t1", [(4.14, 4.42), (4.69, 5.24)], .12, Q, ""), ("t1", [(5.87, 6.7), (7.79, 9.35)], .06, L, "")],
    "mayor-bulsa.approved": [("t1", [(.1, 1.25)], 0, N, ""), ("t1", [(2.4, 5.24)], 0, N, ""), ("t1", [(6.4, 7.3), (7.62, 8.9)], .1, L, "")],
    "marites.town": [("t1", [(.64, 1.45)], 0, N, ""), ("t1", [(2.83, 5.1)], 0, N, ""), ("t1", [(6.1, 7.57)], 0, L, ""), ("t1", [(9.51, 11.15)], 0, N, "")],
    "suga-roll.jackpot": [("t1", [(.1, 1.8)], 0, Q, ""), ("t2", [(3.12, 5.5)], 0, N, ""), ("t2", [(6.98, 8.57)], 0, L, "")],
    "boy-bakal.demo": [("t1", [(1.6, 2.98)], 0, N, ""), ("t1", [(4.93, 6.17), (6.7, 7.4)], .04, L, ""), ("t1", [(9.1, 10.95)], 0, N, "")],
    "lola-volta.mecha": [("t2", [(0, 2.32)], 0, Q, ""), ("t2", [(4.3, 5.9)], 0, L, ""), ("t2", [(6.97, 8.2)], 0, L, "")],
}
PICK = {
    "tomas-tagay": [(.2, 2.75), (4.4, 6.65), (8.58, 10.28)], "promptita": [(.05, 2.52), (3.48, 5.52), (6.69, 8.76)], "hoardencia": [(.03, 1.1), (2.66, 3.72), (5.24, 7.17)],
    "mayor-bulsa": [(.16, 2.65), (4.49, 6.36), (7.65, 9.8)], "marites": [(.73, 2.97), (4.07, 6.1), (7.49, 8.74)], "suga-roll": [(.84, 2.84), (3.89, 5.64), (6.92, 8.08)],
    "boy-bakal": [(1.24, 2.8), (4.03, 4.8), (6.07, 7.7)], "lola-volta": [(.01, 2.13), (3.92, 5.03), (6.74, 9.07)],
}
# sound -> parts (one file each), fade-out, loudness, manifest gain (dB), what it is
SOUNDS = {
    "super.film.boom": ([(.0, 2.9)], .9, -9, 0, "the moment a super lands"), "super.film.title": ([(.58, 1.35), (3.06, 3.95)], .35, -11, 0, "the name of the super hits the screen"),
    "super.film.rumble": ([(.2, 2.9)], .7, -14, 0, "the ground shakes"), "super.film.gasp": ([(.1, 2.1)], .5, -15, -2, "people gasp"), "super.film.cheer": ([(.4, 3.6)], .9, -14, -2, "people cheer"),
    "super.film.switch": ([(.26, .95)], .25, -14, -1, "big lights thrown on"), "super.film.steel": ([(.15, 1.6)], .5, -11, 0, "steel crashing down"), "super.film.glass": ([(.5, 2.1)], .6, -12, 0, "glass smashing"), "super.film.neon": ([(0, 1.9)], .4, -18, -6, "a tube light coming on"),
    "f.marites.film.murmur": ([(.02, 2.95)], .3, -15, 0, "gossip going round the street"), "f.marites.film.shutters": ([(.22, 1.7)], .2, -13, -1, "windows opening down the street"),
    "f.lola-volta.film.engine": ([(.18, 2.0)], .5, -14, 0, "the e-bike starts"), "f.lola-volta.film.horn": ([(.14, 1.45)], .3, -14, -1, "the horn"), "f.lola-volta.film.lightning": ([(.1, 2.6)], .9, -10, 0, "lightning strikes"),
    "f.lola-volta.film.armor": ([(2.86, 3.55)], .2, -12, 0, "a plate locks on"), "f.lola-volta.film.rise": ([(0, 2.3)], .6, -13, 0, "the robot stands up"), "f.lola-volta.film.stomp": ([(0, 1.6)], .5, -10, 0, "the robot's foot lands"),
    "f.promptita.film.typing": ([(.14, 1.4)], .1, -15, 0, "typing the prompt"), "f.promptita.film.enter": ([(1.72, 2.0)], .08, -13, 0, "the enter key"), "f.promptita.film.paint": ([(.08, 1.45)], .3, -16, 0, "the picture paints itself"),
    "f.promptita.film.jam": ([(0, 1.0)], .25, -14, 0, "the machine hangs"), "f.promptita.film.beast": ([(.28, 2.4)], .6, -10, 0, "the winged cat roars"),
    "f.tomas-tagay.film.gulp": ([(.2, 1.3)], .15, -15, 0, "one more drink"), "f.tomas-tagay.film.amps": ([(0, 2.0)], .3, -13, -1, "the speakers come on"), "f.tomas-tagay.film.blast": ([(0, 2.5)], .8, -12, 0, "the singing blows through the hall"), "f.tomas-tagay.film.roll": ([(1.25, 2.4)], .5, -13, 0, "drum roll and cymbal for the score"),
    "f.hoardencia.film.slide": ([(.15, 1.15)], .2, -13, 0, "the box comes off the shelf"), "f.hoardencia.film.creak": ([(.05, 2.4)], .4, -16, 0, "the shelf starts to give"), "f.hoardencia.film.avalanche": ([(0, 2.6)], .8, -10, 0, "everything falls"), "f.hoardencia.film.box": ([(.27, 1.0)], .25, -12, 0, "a box lands"),
    "f.mayor-bulsa.film.stamp": ([(.2, .6)], .15, -11, 0, "the stamp"), "f.mayor-bulsa.film.storm": ([(.15, 2.9)], .7, -14, 0, "something enormous comes over the city"), "f.mayor-bulsa.film.giant": ([(0, 2.5)], .9, -9, 0, "the giant stamp lands"), "f.mayor-bulsa.film.coins": ([(.36, 1.85)], .3, -15, 0, "coins fall out"),
    "f.suga-roll.film.coin": ([(.38, 1.3)], .15, -15, 0, "a coin goes in"), "f.suga-roll.film.lever": ([(0, .7)], .2, -11, 0, "the lever comes down"), "f.suga-roll.film.reels": ([(.04, 2.4)], .4, -16, 0, "the reels spin"), "f.suga-roll.film.stop": ([(1.08, 2.0)], .35, -11, 0, "a reel stops dead"), "f.suga-roll.film.pour": ([(.35, 3.6)], .9, -14, 0, "the machine pays out"), "f.suga-roll.film.heart": ([(.34, 1.6)], .15, -14, 0, "the heart before the last reel"),
    "f.boy-bakal.film.drag": ([(.4, 1.8)], .3, -15, 0, "the pipe dragged along the ground"), "f.boy-bakal.film.boots": ([(1.3, 1.62), (2.52, 2.84), (3.17, 3.5)], .1, -15, 0, "boots on gravel"), "f.boy-bakal.film.pipe": ([(.4, 1.5)], .5, -10, 0, "the pipe meets the pillar"),
    "f.boy-bakal.film.crack": ([(.12, 1.2)], .3, -13, 0, "the crack runs up the building"), "f.boy-bakal.film.collapse": ([(.55, 3.0)], .9, -10, 0, "the building comes down"), "f.boy-bakal.film.rebar": ([(.88, 1.6)], .3, -13, 0, "a steel bar stabs the ground"),
}


def finish(y, fade, want, hp, extra=""):
    y = y.copy(); n = min(int(fade * SR), len(y) // 2); y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; m = int(.004 * SR); y[:m] *= np.linspace(0, 1, m)
    if extra: y = ff([*RAW, "-i", "-", "-af", extra, *RAW, "-"], y).copy()
    g = 10 ** ((want - loudness(y)) / 20)
    for _ in range(4):   # the limiter takes a little back each time, so aim again
        z = ff([*RAW, "-i", "-", "-af", f"highpass=f={hp},volume={g:.4f},alimiter=limit=0.8:level=0:attack=1.5:release=60", *RAW, "-"], y); g *= 10 ** ((want - loudness(z)) / 20)
    z = z.copy(); k = int(.01 * SR); z[-k:] *= np.linspace(1, 0, k); pk = np.abs(z).max(); return z * min(.84 / pk, 1)


def save(z, path, rate):
    os.makedirs(os.path.dirname(path), exist_ok=True); ff([*RAW, "-i", "-", "-c:a", "libopus", "-b:a", rate, "-application", "audio", path], z); return round(len(z) / SR, 2)


def main(folder):
    cache = {}
    def take(name):
        p = os.path.join(folder, name + ".mp3")
        if name not in cache: cache[name] = ff(["-i", p, *RAW, "-"]) if os.path.exists(p) else None
        return cache[name]

    vp = os.path.join(AUDIO, "voices", "voices.manifest.json"); voices = json.load(open(vp)); clips = voices["clips"]; jobs = []
    for key, lines in FILM.items():
        who, move = key.split("."); jobs += [(f"{who}.film.{move}.{i + 1}", f"voices/{who}/film.{move}.{i + 1}.ogg", who, f"{who}.film.{l[0]}", *l[1:]) for i, l in enumerate(lines)]
    for who, parts in PICK.items(): jobs += [(f"{who}.pick.{i + 1}", f"voices/{who}/pick.{i + 1}.ogg", who, f"{who}.pick.t1", [p], 0, N, "") for i, p in enumerate(parts)]
    by = {c.split(".")[0]: t["by"] for c, t in clips.items()}
    lic = next(iter(clips.values()))["license"]
    for j in jobs: take(j[3])

    def line(j):
        id, file, who, src, parts, gap, want, extra = j; x = cache[src]
        if x is None: return None
        out = []
        for i, (a, b) in enumerate(parts):   # short fades so a join never clicks
            y = x[int(a * SR):int(b * SR)].copy(); n = int(.012 * SR); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n); out += [y] if i == len(parts) - 1 else [y, np.zeros(int(gap * SR), "f4")]
        z = finish(np.concatenate(out), .06, want, 70, extra); return id, file, who, save(z, os.path.join(AUDIO, file), "64k"), loudness(z)
    with ThreadPoolExecutor(8) as p: done = [d for d in p.map(line, jobs) if d]
    for id, file, who, dur, _ in done: clips[id] = dict(file=file, dur=dur, gainDb=0, status="TEMPORARY", license=lic, by=by[who])
    json.dump(voices, open(vp, "w"), indent=1, ensure_ascii=False)
    print("lines", len(done)); [print(f"  {d[0]:30s} {d[3]:.2f}s {d[4]:.0f}") for d in done]

    mp = os.path.join(OUT, "sfx.manifest.json"); man = json.load(open(mp)); raw = lambda id: id if id.startswith("super.") else id.replace("f.", "", 1).replace(".film", "")
    alias = {"promptita.enter": "promptita.typing"}
    for id in SOUNDS: take(alias.get(raw(id), raw(id)))

    def sound(id):
        parts, fade, want, gain, usage = SOUNDS[id]; x = cache[alias.get(raw(id), raw(id))]
        if x is None: return None
        out = []
        for n, (a, b) in enumerate(parts):
            z = finish(x[int(a * SR):int(b * SR)], fade, want, 35 if want >= -12 else 60)
            pk = np.abs(z).max(); z = z * min(.72 / pk, max(1, .5 / pk));   # the encoder can add a little on top
            f = f"{id}.{n + 1}.ogg"; out.append((f, save(z, os.path.join(OUT, f), "80k"), loudness(z), 20 * np.log10(np.abs(z).max())))
        return id, out
    with ThreadPoolExecutor(8) as p: made = [d for d in p.map(sound, SOUNDS) if d]
    for id, out in made:
        _, _, want, gain, usage = SOUNDS[id]
        man["sounds"][id] = dict(files=[f"sfx/{o[0]}" for o in out], bus="combat", priority=90 if want >= -12 else 80, voices=4, cooldownMs=30, gainDb=gain, pitchCents=[-25, 25], duration=max(o[1] for o in out), layers=["recording"],
                                 source=SOURCE, license=LICENSE, usage=f"film of a super: {usage}", replace="new take through tools/audio/cut_film.py, or a file with the same name")
        print(f"  {id:32s} " + "  ".join(f"{o[1]:.2f}s {o[2]:.0f}/{o[3]:.0f}" for o in out))
    man["sounds"] = dict(sorted(man["sounds"].items())); json.dump(man, open(mp, "w"), indent=1)


if __name__ == "__main__": main(sys.argv[1])
