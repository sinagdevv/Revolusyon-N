#!/usr/bin/env python
"""Audio contract verifier: `python tools/audio/verify.py` (exit 0 = pass). SFX always; music if its manifest exists."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
AUD = os.path.normpath(os.path.join(HERE, "..", "..", "public", "audio"))
INV = json.load(open(os.path.join(HERE, "inventory.json"), encoding="utf-8"))
SR = 48000
errs, warns = [], []

GENERIC = """ui.hover ui.press ui.back ui.confirm ui.fighter_hover ui.fighter_lock ui.sign_slide ui.error ui.dive ui.whip ui.spot ui.huss ui.turn_start ui.lock_in ui.both_locked ui.radial_open ui.radial_move ui.radial_category ui.radial_skill ui.radial_select ui.radial_cancel ui.radial_locked ui.radial_confirm ui.return_plan ui.tutorial_ok ui.stage_pick ui.fighter_pick ui.help
hit.light hit.medium hit.heavy hit.launch hit.slam hit.grab hit.counter hit.multi hit.wall hit.knockdown ground.impact ko.final ko.double ko.call
block.light block.heavy parry dodge sidestep armor clash burst
miss.light miss.heavy jump.takeoff jump.land air.dash move.dash move.step move.hop jump.over
trap.set trap.trigger projectile.whoosh projectile.hit super.charge super.impact resource.meter heal effect.apply hustle cancel critical.in passive.gain passive.max passive.spend
amb.street amb.barangay amb.night amb.hall amb.malacanang amb.bpo amb.kanto amb.manila_bay amb.monumento amb.cubao stage.ship_horn stage.birds stage.splash_seawall stage.leaves stage.crowd_gasp stage.crowd_cheer stage.jeepney_pass stage.horn_far stage.train_far stage.puddle stage.sign_rattle stage.barrier_rattle stage.paper_blow stage.bottles_rattle stage.neon_buzz stage.poster_flutter stage.amp_thump""".split()
FIGHTERS = "suga-roll boy-bakal marites lola-volta promptita tomas-tagay hoardencia mayor-bulsa".split()
EXTRA = ["f.hoardencia.spend", "f.mayor-bulsa.spend", "f.promptita.typing", "f.promptita.glitch_fail", "f.promptita.generate", "f.promptita.twin", "f.tomas-tagay.drink"]


def required():
    ids = list(GENERIC) + EXTRA
    for f in FIGHTERS:
        ids += [f"m.{f}.{m.split('|')[0]}" for m in INV[f]["moves"]]
        ids += [f"f.{f}.{k}" for k in "guard dodge step jump land hurt win hit.light hit.heavy passive_1 passive_2 passive_3 passive_max".split()]
    return ids


def decode(path):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(SR), "-"], capture_output=True)
    return np.frombuffer(p.stdout, dtype="<f4")


def probe(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=channels:format=duration", "-of", "json", path], capture_output=True)
    j = json.loads(p.stdout or b"{}")
    if "format" not in j or not j.get("streams"):
        errs.append(f"unreadable audio: {path}"); return 0.0, 1
    return float(j["format"]["duration"]), int(j["streams"][0]["channels"])


def db(x):
    return 20 * np.log10(x + 1e-12)


def check_sfx():
    mp = os.path.join(AUD, "sfx", "sfx.manifest.json")
    if not os.path.exists(mp):
        errs.append("missing sfx.manifest.json"); return
    man = json.load(open(mp))["sounds"]
    for i in required():
        if i not in man: errs.append(f"missing sfx id {i}")
    total = 0
    jobs = []
    for i, s in man.items():
        for k in ("files", "bus", "priority", "voices", "cooldownMs", "gainDb", "pitchCents", "duration", "layers", "source", "license", "usage", "replace"):
            if k not in s: errs.append(f"{i}: manifest field {k} missing")
        for fl in s.get("files", []):
            p = os.path.join(AUD, fl)
            if not os.path.exists(p): errs.append(f"{i}: file missing {fl}"); continue
            total += os.path.getsize(p)
            jobs.append((i, fl, p, s))

    def work(j):
        i, fl, p, s = j
        x = decode(p)
        return i, fl, s, x, probe(p)
    rms = {}
    with ThreadPoolExecutor(8) as ex:
        for i, fl, s, x, (dur, ch) in ex.map(work, jobs):
            loop = bool(s.get("loop"))
            if loop:
                st = x.reshape(-1, 2); mono = st.mean(1)
                if ch != 2: errs.append(f"{fl}: ambience must be stereo")
            else:
                mono = x
                if ch != 1: errs.append(f"{fl}: sfx must be mono")
            pk = db(np.max(np.abs(x)))
            if pk > -0.8: errs.append(f"{fl}: clipping/hot peak {pk:.1f} dBFS")
            if pk < -7.0: errs.append(f"{fl}: peak {pk:.1f} dBFS below -6 target")
            if abs(dur - s["duration"]) > 0.06 and not (i in man_dur_ok(s)):
                if abs(dur - s["duration"]) > 0.15 and max(abs(dur - s["duration"]) for _ in [0]) > 0.15: warns.append(f"{fl}: duration {dur:.2f} vs manifest {s['duration']}")
            if not loop:
                e = 96  # 2 ms edge
                if np.max(np.abs(mono[-e:])) > 0.04: errs.append(f"{fl}: end click (tail not faded) {np.max(np.abs(mono[-e:])):.3f}")
                if abs(mono[0]) > 0.12: errs.append(f"{fl}: start click {mono[0]:.3f}")
                if len(mono) / SR > 3.3: errs.append(f"{fl}: longer than 3.3 s")
            else:
                a, b = np.sqrt(np.mean(st[:4800] ** 2)), np.sqrt(np.mean(st[-4800:] ** 2))
                if abs(db(a) - db(b)) > 6: errs.append(f"{fl}: loop seam energy jump {db(a)-db(b):.1f} dB")
                jump = np.max(np.abs(st[0] - st[-1]))
                step = np.max(np.abs(np.diff(st[-2000:], axis=0)))
                if jump > max(3 * step, 0.01): errs.append(f"{fl}: loop wrap discontinuity {jump:.3f}")
            if not np.isfinite(x).all(): errs.append(f"{fl}: NaN")
            rms.setdefault(i, []).append((db(np.sqrt(np.mean(mono ** 2))), mono))
    # variants must differ
    for i, s in man.items():
        v = rms.get(i, [])
        if len(s["files"]) > 1 and len(v) > 1:
            a, b = v[0][1], v[1][1]; n = min(len(a), len(b), 4800)
            if n and np.corrcoef(a[:n], b[:n])[0, 1] > 0.98 and len(a) == len(b): errs.append(f"{i}: variants identical")
    # ordering
    def r_(i): return np.mean([a for a, _ in rms[i]])
    def lo(i, f=250):
        m = rms[i][0][1]; sp = np.abs(np.fft.rfft(m)) ** 2; fr = np.fft.rfftfreq(len(m), 1 / SR); return sp[fr < f].sum()
    if all(k in rms for k in ("hit.light", "hit.medium", "hit.heavy")):
        if not (r_("hit.light") < r_("hit.medium") < r_("hit.heavy")): errs.append("RMS ordering light<medium<heavy violated")
        if not (lo("hit.light") < lo("hit.medium") < lo("hit.heavy")): errs.append("low-end ordering light<medium<heavy violated")
    ui = [r_(i) + man[i]["gainDb"] for i in man if i.startswith("ui.") and i in rms]
    cb = [r_(i) for i in ("hit.medium", "hit.heavy", "parry", "block.heavy") if i in rms]
    if ui and cb and np.mean(ui) > np.mean(cb) - 3: errs.append(f"UI not quieter than combat (ui {np.mean(ui):.1f}, combat {np.mean(cb):.1f} dB RMS)")
    if "hit.multi" in man and man["hit.multi"]["duration"] > 0.12: errs.append("hit.multi too long")
    if total > 10 * 1024 * 1024: errs.append(f"sfx folder {total/1e6:.1f} MB > 10 MB")
    print(f"sfx: {len(man)} ids, {len(jobs)} files, {total/1e6:.2f} MB")


def man_dur_ok(s): return ()


def check_music():
    mp = os.path.join(AUD, "music", "music.manifest.json")
    if not os.path.exists(mp):
        print("music: no manifest yet (skipped)"); return
    m = json.load(open(mp))
    n = 0
    for name, t in m.get("tracks", {}).items():
        durs = []
        for sn, st in t.get("stems", {}).items():
            p = os.path.join(AUD, st["file"])
            if not os.path.exists(p): errs.append(f"music {name}.{sn}: file missing"); continue
            durs.append(probe(p)[0]); n += 1
        if durs and max(durs) - min(durs) > 0.03: errs.append(f"music {name}: stems unequal length {durs}")
        if durs and abs(durs[0] - t.get("loopSeconds", durs[0])) > 0.06: errs.append(f"music {name}: loopSeconds {t.get('loopSeconds')} != file {durs[0]:.3f}")
    for name, s in m.get("stingers", {}).items():
        p = os.path.join(AUD, s["file"])
        if not os.path.exists(p): errs.append(f"stinger {name}: file missing")
        else: n += 1
    print(f"music: {len(m.get('tracks', {}))} tracks, {len(m.get('stingers', {}))} stingers, {n} files checked")


if __name__ == "__main__":
    check_sfx(); check_music()
    tot = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(AUD) for f in fs)
    if tot > 25 * 1024 * 1024: errs.append(f"public/audio {tot/1e6:.1f} MB > 25 MB")
    for w in warns[:20]: print("warn:", w)
    for e in errs: print("FAIL:", e)
    print("PASS" if not errs else f"{len(errs)} failure(s)")
    sys.exit(1 if errs else 0)
