"""REVOLUSYON music renderer. `python tools/audio/render_music.py [track|stingers ...]`
Writes Ogg Opus stems/stingers + manifest to public/audio/music. See tools/audio/MUSIC_NOTES.md."""
import json, subprocess, sys, pathlib
import numpy as np
from music_dsp import *

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'audio' / 'music'
SRC = 'original synthesis, tools/audio/render_music.py'
LIC = 'original work for REVOLUSYON (project-owned)'

# name: (bass root midi, third, seventh|None, pad voicing)
CH = {'Dm': (38, 3, 10, [50, 57, 62, 65]), 'Bb': (34, 4, None, [46, 53, 58, 62]), 'F': (41, 4, None, [53, 57, 60, 65]),
      'C': (36, 4, 10, [48, 55, 60, 64]), 'Gm': (43, 3, 10, [55, 58, 62, 67])}


def F(ms): return [float(mtof(m)) for m in ms]


def secs(c, beats): return beats * c.beat / SR


def put(m, c, bar, step, sig, pan=0.0, g=1.0, hum=3.0):
    m.add(c.st(bar, step, hum), sig, pan, g)


def fx(d, sc=None, sat_=0, rt=None, wet=.2, w=1.0, hpf=30, seed=1, damp=5500):
    if sc is not None: d = d * sc
    d = sat(d, sat_)
    if rt: d = reverb(d, rt, wet, seed=seed, damp=damp)
    if w != 1: d = width(d, w)
    return hpf_c(d, hpf)


def parcomp(d, amt=.35): return d + amt * np.tanh(4 * hp(d, 60)) * .5


def notes_to_mix(m, c, bar, notes, mk, pan=0.0, shift=0, hum=6.0, vel=.85):
    """notes: (beat_in_bar, midi, dur_beats) or (step16, midi, dur16) when mk takes steps"""
    for b, mid, d in notes:
        m.add(c.bt(bar, b, hum), mk(float(mtof(mid + shift)), secs(c, d), jit(vel, .1)), pan)


# =============================================================== A. MENU
MENU_HOOK = [  # per bar of an 8-bar phrase: (beat, midi, beats)
    [(0, 69, .75), (1, 67, .5), (1.5, 65, .5), (2, 62, 1.5)],
    [(0, 65, .75), (1, 62, .5), (1.5, 65, .5), (2, 70, 1.5)],
    [(0, 69, .75), (1, 65, .5), (1.5, 69, .5), (2, 72, 1.5)],
    [(0, 67, 1), (1.5, 67, .5), (2, 69, 1), (3, 67, .75)],
    [(0, 74, .75), (1, 72, .5), (1.5, 69, .5), (2, 72, 1.5)],
    [(0, 70, .75), (1, 67, .5), (1.5, 70, .5), (2, 74, 1.5)],
    [(0, 72, .75), (1, 70, .5), (1.5, 69, .5), (2, 65, 1.5)],
    [(0, 67, .75), (1, 69, .5), (2, 72, 1), (3, 69, .5), (3.5, 62, .5)]]


def menu():
    c = Clk(98, .10); N = c.N; B = 16
    ch = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Gm', 'Bb', 'C'] * 2
    kp = lambda b: [(0, 1), (10, .8)] + ([(14, .5)] if b % 4 == 3 else [])
    sc = sc_curve(N, [c.st(b, s, 0) for b in range(B) for s, v in kp(b)], .3, .22)
    S = {}
    # atmos: neighbourhood night bed + pad
    m = Mix(N)
    for b in range(B): m.add(c.bt(b, 0, 0), pad_chord(F(CH[ch[b]][3]), secs(c, 4), .3, 800, .9, 1.4), 0)
    d = m.d * sc
    d += np.stack([cnoise(N, 25, 150), cnoise(N, 25, 150)]) * .22
    d += np.stack([cnoise(N, 400, 2600) * (.4 + .6 * lfo(N, 3, k)) for k in (0, 1.7)]) * .035
    d += np.stack([cnoise(N, 5000, 12000) * lfo(N, 5, k) for k in (.5, 2)]) * .006
    a = Mix(N)
    for _ in range(9):  # crickets
        t0 = RNG.uniform(0, N); p = RNG.uniform(-.9, .9)
        for k in range(RNG.integers(8, 16)):
            n = int(.013 * SR); a.add(t0 + k * .024 * SR, np.sin(2 * np.pi * 4300 * tt(n)) * np.hanning(n) * RNG.uniform(.5, 1) * .035, p)
    for pos, dirn in ((.18, 1), (.63, -1)):  # distant motorbike pass
        n = int(4.2 * SR); t = tt(n); x = lp(saw(120 - 35 * t / 4.2 * dirn, n), 500) * np.hanning(n) ** 1.5
        x = x + .5 * lp(sqr(60 - 18 * t / 4.2 * dirn, n), 300) * np.hanning(n)
        ang = (np.linspace(-.8, .8, n) * dirn + 1) * np.pi / 4
        a.add(pos * N, np.stack([x * np.cos(ang), x * np.sin(ang)]) * .09, 0)
    d += a.d
    S['atmos'] = fx(d, None, 0, 3.0, .5, 1.3, 25, 2)
    # bass
    m = Mix(N)
    for b in range(B):
        r = CH[ch[b]]; R = r[0]
        for st_, off, ln, v in [(0, 0, 5, 1), (6, 0, 2, .6), (10, 7, 2, .75), (13, r[1], 1, .5)] + ([(14, 12, 2, .7)] if b % 4 == 3 else []):
            put(m, c, b, st_, bass_pl(float(mtof(R + off)), secs(c, ln / 4), jit(v), .7, .85), 0, 1, 4)
    S['bass'] = fx(m.d, sc, .4, 1.0, .08)
    # drums (restrained)
    m = Mix(N)
    for b in range(B):
        for s_, v in kp(b): put(m, c, b, s_, kick(jit(v), 44, 90, .22, .12), 0, .8, 2)
        for s_ in (8,): put(m, c, b, s_, rim(jit(.8)), .15, .9, 2)
        for s_ in range(0, 16, 2): put(m, c, b, s_, shaker(jit(.45 if s_ % 4 == 0 else .3)), .25, .8, 3)
        if b % 2: put(m, c, b, 14, rim(.3, 1300), -.2, .6, 2)
    S['drums'] = fx(parcomp(m.d, .2), None, .3, 1.2, .15, 1, 30, 3)
    # hook
    m = Mix(N)
    for b in range(B):
        notes_to_mix(m, c, b, MENU_HOOK[b % 8], lambda f, d_, v: ks(f, d_ + .6, v, .9, .35), -.12)
        if b >= 8: notes_to_mix(m, c, b, MENU_HOOK[b % 8], lambda f, d_, v: ks(f, d_ + .5, v * .5, .7, .5), .2, -12, 9)
    d = pingpong(m.d, .75 * c.beat / SR, .4, .28)
    S['hook'] = fx(d, sc * .3 + .7, .3, 2.2, .4, 1.1, 120, 4)
    # perc: kulintang-style gongs + congas
    m = Mix(N)
    PA = {0: 62, 3: 65, 6: 69, 8: 67, 11: 65, 14: 62}; PB = {0: 69, 2: 72, 4: 69, 6: 67, 8: 65, 10: 67, 12: 69, 14: 65}
    for b in range(B):
        for s_, mid in (PA if b % 2 == 0 else PB).items():
            if ch[b] == 'Bb' and mid == 69: mid = 67
            put(m, c, b, s_, gong(float(mtof(mid)), jit(.75 if s_ % 4 == 0 else .5), 2.0), -.3 + .6 * (s_ % 3) / 2, 1, 5)
        for s_, f_, v in ((2, 330, .6), (6, 235, .7), (7, 330, .3), (10, 235, .6), (13, 330, .5)):
            put(m, c, b, s_, conga(jit(v), f_, s_ == 13), .35, .8, 4)
        if b % 4 == 0: m.add(c.bt(b, 0, 0), gong(float(mtof(50)), .9, 3.0), 0, .8)
    S['perc'] = fx(m.d, None, .2, 2.0, .35, 1.2, 60, 5)
    # build: rising pulses + riser, silent at both seam ends
    m = Mix(N)
    def ramp(pos):  # pos in bars
        return float(np.clip(pos / 13.5, 0, 1) ** 1.6 if pos < 13.5 else np.cos(np.clip((pos - 13.5) / 2.5, 0, 1) * np.pi / 2) ** 2)
    for b in range(B):
        for s_ in range(0, 16, 2):
            r_ = ramp(b + s_ / 16)
            if r_ < .04: continue
            f_ = float(mtof(CH[ch[b]][0] + 24 + (7 if s_ % 8 == 6 else 0)))
            put(m, c, b, s_, arp_pl(f_, secs(c, .4), r_ * (.5 if s_ % 4 else .8), 400 + 3000 * r_), 0, .8, 2)
    pos = np.arange(N) / (N / 16.0); rv = np.array([ramp(p) for p in pos[::480]]); rv = np.interp(np.arange(N), np.arange(0, N, 480)[:len(rv)], rv)
    d = m.d + np.stack([cnoise(N, 2500, 10000) * rv ** 2 * (.5 + .5 * lfo(N, 64 * 2, k)) for k in (0, 1)]) * .08
    d = d + np.stack([sine(float(mtof(81)) * (1 + .001 * k), N) * rv ** 2 * lfo(N, 24, k) for k in (0, 1)]) * .03
    S['build'] = fx(d, sc * .4 + .6, .2, 2.0, .3, 1.4, 150, 6)
    gains = dict(atmos=.9, bass=1.0, drums=1.2, hook=1.5, perc=.45, build=1.0)
    return c, S, gains, dict(
        atmos=('menu', 'distant neighbourhood night + pad'), bass=('menu', 'groovy sub bass'), drums=('menu', 'restrained soft kick/rim/shaker'),
        hook=('menu', 'bandurria-style plucked hook'), perc=('select', 'kulintang gongs + congas (mode selection)'), build=('build', 'slow rising energy layer'))


# =============================================================== B. SELECT
SEL_HOOK = [
    [(0, 74, 2), (3, 72, 1), (4, 69, 2), (6, 72, 1), (8, 74, 4)],
    [(0, 77, 2), (3, 74, 1), (4, 72, 2), (6, 69, 1), (8, 67, 4)],
    [(0, 70, 2), (3, 74, 1), (4, 70, 2), (6, 67, 1), (8, 74, 2), (10, 72, 1), (12, 70, 3)],
    [(0, 69, 3), (4, 72, 1), (5, 74, 1), (6, 69, 2), (10, 65, 2), (12, 62, 4)],
    [(0, 74, 2), (3, 70, 1), (4, 74, 2), (6, 77, 1), (8, 74, 4)],
    [(0, 72, 2), (3, 70, 1), (4, 67, 2), (6, 70, 1), (8, 74, 4)],
    [(0, 72, 2), (3, 76, 1), (4, 79, 2), (6, 76, 1), (8, 72, 4)],
    [(0, 67, 2), (3, 69, 1), (4, 72, 2), (6, 74, 2), (8, 69, 2), (12, 67, 2)]]


def select():
    c = Clk(118, .12); N = c.N; B = 16
    ch = ['Dm', 'Dm', 'Gm', 'Dm', 'Bb', 'Bb', 'C', 'C'] * 2
    kp = lambda b: [(0, 1), (7, .8), (10, .9)] + ([(14, .7), (15, .5)] if b % 4 == 3 else [])
    sc = sc_curve(N, [c.st(b, s, 0) for b in range(B) for s, v in kp(b)], .35, .16)
    S = {}
    m = Mix(N)
    for b in range(B):
        for s_, v in kp(b): put(m, c, b, s_, kick(jit(v), 48, 140, .16, .3, 1.8), 0, 1, 2)
        for s_ in (4, 12):
            put(m, c, b, s_, snare(jit(1), 195, .16), 0, 1, 2); put(m, c, b, s_, clap(jit(.8)), .1, .6, 3)
        for s_, v in ((9, .3), (15, .25)): put(m, c, b, s_, snare(v, 210, .08), 0, .6, 3)
        for s_ in range(16):
            v = .65 if s_ % 4 == 0 else .45 if s_ % 4 == 2 else .28
            put(m, c, b, s_, hat(jit(v)), .2, .8, 2)
        if b % 2: put(m, c, b, 14, hat(.6, True), .25, .7, 2)
        if b % 8 == 7:
            for s_ in range(12, 16): put(m, c, b, s_, snare(.4 + .15 * (s_ - 12), 200, .1), 0, .8, 1)
    S['drums'] = fx(parcomp(m.d, .35), None, .5, 1.0, .12, 1, 30, 3)
    m = Mix(N)
    for b in range(B):
        r = CH[ch[b]]; R = r[0]; sev = r[2] if r[2] else 12
        for st_, off, ln, v in [(0, 0, 3, 1), (3, 12, 1, .7), (6, 0, 1, .5), (8, 7, 2, .8), (10, 0, 2, .9), (13, r[1], 1, .6), (14, sev, 2, .8)]:
            put(m, c, b, st_, bass_pl(float(mtof(R + off)), secs(c, ln / 4) * .9, jit(v), 1.2, .8, 2.5), 0, 1, 3)
    S['bass'] = fx(m.d, sc, .6, 1.0, .06)
    m = Mix(N)
    A_ = pat('..x..x...x..x.x.'); B_ = pat('...x..x.x..x....')
    for b in range(B):
        vo = CH[ch[b]][3]
        for s_, v in (A_ if b % 2 == 0 else B_):
            for k, mid in enumerate(vo): put(m, c, b, s_, clav(float(mtof(mid + 12)), secs(c, .35), jit(v * (.9 + .05 * k))), -.3 + .15 * k, 1, 4)
    S['keys'] = fx(pingpong(m.d, .75 * c.beat / SR, .3, .2), sc * .4 + .6, .3, 1.2, .2, 1.3, 150, 7)
    m = Mix(N)
    for b in range(B):
        for s_ in range(16):
            if s_ % 2: put(m, c, b, s_, tamb(.3), .35, .7, 3)
            elif s_ % 4 == 2: put(m, c, b, s_, tamb(.7), .3, .7, 3)
        for s_, f_, v in ((3, 330, .6), (6, 235, .7), (11, 330, .5), (14, 235, .6), (15, 330, .3)):
            put(m, c, b, s_, conga(jit(v), f_, s_ in (6, 14)), -.35, .8, 4)
        if b % 4 == 0: m.add(c.bt(b, 2, 0), gong(float(mtof(69 if ch[b] != 'Bb' else 67)), .6, 1.6), .3, 1)
    S['perc'] = fx(m.d, None, .2, 1.4, .2, 1.2, 80, 8)
    m = Mix(N)
    for b in range(B):
        for s_, mid, ln in SEL_HOOK[b % 8]:
            f_ = float(mtof(mid)); d_ = secs(c, ln / 4)
            k_ = ks(f_, d_ + .4, jit(.8, .1), .5, .1) * .8; l_ = synth_lead(f_, d_ * .9, .35, 3200).mean(0) * .6; sig = k_ + np.pad(l_, (0, len(k_) - len(l_)))
            m.add(c.st(b, s_, 6), sig, -.1)
    S['hook'] = fx(pingpong(m.d, .75 * c.beat / SR, .35, .22), sc * .3 + .7, .3, 1.6, .3, 1.2, 150, 9)
    m = Mix(N)  # street gathering
    d = np.stack([cnoise(N, 350, 3200) * (.5 + .5 * lfo(N, 4, k)) for k in (0, 2)]) * .06
    for spk in range(7):
        f0 = RNG.uniform(105, 260); pan = RNG.uniform(-.8, .8); t = RNG.uniform(0, N)
        while t < N + 2 * SR:
            for _ in range(RNG.integers(3, 8)):
                ln = RNG.uniform(.09, .24); n = int(ln * SR); tx = tt(n)
                x = saw(f0 * (1 + .12 * np.sin(2 * np.pi * RNG.uniform(2, 5) * tx)), n)
                F1, F2 = RNG.choice([(700, 1200), (500, 1800), (400, 800), (350, 2200), (600, 1000)], 1)[0] if False else [(700, 1200), (500, 1800), (400, 800), (350, 2200), (600, 1000)][RNG.integers(5)]
                x = (bp(x, F1 * .85, F1 * 1.15) + .6 * bp(x, F2 * .85, F2 * 1.15)) * np.hanning(n) * .35
                m.add(t, x, pan); t += ln * RNG.uniform(.9, 1.3) * SR
            t += RNG.uniform(1.2, 4.0) * SR
    for _ in range(4):  # bottle clinks
        tx = tt(int(.3 * SR)); x = (np.sin(2 * np.pi * 3100 * tx) + .6 * np.sin(2 * np.pi * 4500 * tx)) * np.exp(-tx / .08) * .06
        m.add(RNG.uniform(0, N), x, RNG.uniform(-.8, .8))
    for pos, dirn in ((.3, 1), (.8, -1)):
        n = int(4 * SR); t = tt(n); x = lp(saw(130 - 40 * t / 4 * dirn, n), 600) * np.hanning(n) ** 1.5
        ang = (np.linspace(-.8, .8, n) * dirn + 1) * np.pi / 4
        m.add(pos * N, np.stack([x * np.cos(ang), x * np.sin(ang)]) * .1, 0)
    S['street'] = fx(m.d + d, None, 0, 1.8, .35, 1.4, 120, 10)
    gains = dict(drums=1.0, bass=1.0, keys=1.1, perc=.9, hook=1.4, street=.9)
    return c, S, gains, dict(
        drums=('core', 'hip-hop/funk kit'), bass=('core', 'funk bass'), keys=('select', 'clav funk stabs'), perc=('select', 'tambourine/congas/gong'),
        hook=('select', 'playful pentatonic hook'), street=('select', 'neighbourhood gathering ambience'))


# =============================================================== C. BATTLE
BAT_HOOK = [
    [(0, 74, 3), (4, 77, 2), (6, 74, 1), (8, 72, 3), (12, 69, 4)],
    [(0, 69, 2), (2, 72, 2), (4, 74, 4), (10, 72, 2), (12, 74, 2), (14, 77, 2)],
    [(0, 79, 3), (4, 77, 2), (6, 74, 2), (8, 77, 4), (14, 74, 2)],
    [(0, 76, 2), (2, 74, 2), (4, 72, 4), (8, 69, 2), (10, 67, 2), (12, 69, 4)],
    [(0, 74, 3), (4, 77, 2), (6, 74, 1), (8, 72, 3), (12, 74, 4)],
    [(0, 69, 2), (2, 72, 2), (4, 74, 4), (10, 77, 2), (12, 79, 4)],
    [(0, 74, 2), (2, 70, 2), (4, 74, 4), (8, 77, 2), (10, 79, 2), (12, 74, 4)],
    [(0, 72, 4), (4, 69, 2), (6, 67, 2), (8, 69, 8)]]


def battle():
    c = Clk(142, .08); N = c.N; B = 16
    ch = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'C'] * 2
    def kp(b):
        k = [(0, 1), (6, .85), (10, .9)]
        if b % 2: k.append((14, .7))
        if b % 4 == 3: k += [(3, .6), (15, .55)]
        return k
    kt = [c.st(b, s, 0) for b in range(B) for s, v in kp(b)]
    sc = sc_curve(N, kt, .45, .15); scl = sc * .4 + .6
    S = {}
    def dip(d): return peq(d, 2800, .8, -3.5)
    # groove
    m = Mix(N)
    for b in range(B):
        R = CH[ch[b]][0]
        for s_ in range(16): put(m, c, b, s_, shaker(jit(.55 if s_ % 4 == 0 else .35 if s_ % 2 == 0 else .22)), .3 if s_ % 2 else -.3, .8, 2)
        for s_ in range(0, 16, 2): put(m, c, b, s_, hat(jit(.3 if s_ % 4 == 2 else .2)), .2, .6, 2)
        for s_ in (4, 12): put(m, c, b, s_, rim(.35, 900), -.15, .7, 2)
        for beat in range(4):
            m.add(c.bt(b, beat, 0), fade(np.sin(2 * np.pi * float(mtof(R)) * tt(int(.3 * SR))) * np.exp(-tt(int(.3 * SR)) / .12), .03), 0, .5)
    S['groove'] = fx(m.d, sc, .2, 1.0, .1, 1, 30, 11)
    # pad
    m = Mix(N)
    for b in range(B): m.add(c.bt(b, 0, 0), pad_chord(F(CH[ch[b]][3]), secs(c, 4), .5, 900, .8, 1.2), 0)
    S['pad'] = fx(dip(m.d), sc, .1, 2.2, .35, 1.4, 90, 12)
    # bass
    m = Mix(N)
    for b in range(B):
        r = CH[ch[b]]; R = r[0]; sev = r[2] if r[2] else 12
        for st_, off, ln, v in [(0, 0, 2, 1), (3, 0, 1, .75), (6, 12, 1, .8), (7, 0, 1, .55), (10, 0, 2, .95), (12, 7, 1, .7), (14, sev, 2, .8)]:
            put(m, c, b, st_, bass_pl(float(mtof(R + off)), secs(c, ln / 4) * .85, jit(v), 1.4, .85, 3), 0, 1, 2)
    S['bass'] = fx(m.d, sc, .6, 1.0, .05)
    # drums
    m = Mix(N)
    for b in range(B):
        for s_, v in kp(b): put(m, c, b, s_, kick(jit(v), 50, 150, .15, .3, 2.0), 0, 1, 1.5)
        for s_ in (4, 12):
            put(m, c, b, s_, snare(jit(1), 200, .15, True), 0, 1, 1.5); put(m, c, b, s_, clap(.7), 0, .5, 2)
        for s_ in (2, 6, 14) if b % 2 else (6,): put(m, c, b, s_, hat(jit(.55), True, .1), .3, .8, 2)
        if b % 8 == 0: put(m, c, b, 0, crash(.8), -.2, .8, 1)
        if b % 8 == 7:
            for s_ in range(8, 16, 1): put(m, c, b, s_, snare(.35 + .08 * (s_ - 8), 200, .08, True), 0, .6, 1)
    S['drums'] = fx(parcomp(m.d, .4), None, .5, .9, .1, 1, 30, 13)
    # guitar
    m = Mix(N)
    RF = [(0, 'o', 6), (2, 'm', 1), (3, 'm', 1), (5, 'm', 1), (6, 'm', 1), (8, 'm', 1), (10, 'o', 4), (11, 'm', 1), (13, 'm', 1), (14, 'm', 1), (15, 'm', 1)]
    for b in range(B):
        r = CH[ch[b]][0] + 12
        for s_, k, ln in RF:
            if b % 8 == 7 and s_ >= 8 and k == 'm': continue
            fr = F([r, r + 7, r + 12]) if k == 'o' else F([r, r + 7])
            put(m, c, b, s_, guitar(fr, secs(c, ln / 4) * (1 if k == 'o' else .8), jit(.9 if k == 'o' else .6 + .15 * (s_ % 3 == 0)), k == 'm', 8), 0, .9, 4)
    d = fx(dip(m.d), scl, 0, 1.0, .12, 1.2, 100, 14)
    S['guitar'] = d
    # perc
    m = Mix(N)
    PA = {0: 62, 3: 69, 6: 65, 8: 67, 11: 72, 14: 69}; PB = {0: 74, 2: 72, 4: 69, 6: 67, 8: 65, 10: 67, 12: 69, 14: 72}
    for b in range(B):
        for s_, mid in (PA if b % 2 == 0 else PB).items():
            if ch[b] == 'Bb' and mid == 69: mid = 67
            put(m, c, b, s_, gong(float(mtof(mid)), jit(.6 if s_ % 4 == 0 else .4), 1.3), -.3 + .6 * (s_ % 3) / 2, 1, 4)
        for s_, f_, v in ((2, 330, .5), (5, 235, .6), (7, 330, .3), (11, 235, .5), (13, 330, .5)): put(m, c, b, s_, conga(jit(v), f_, s_ == 13), .35, .7, 3)
        for s_ in range(2, 16, 4): put(m, c, b, s_, tamb(.5), -.3, .6, 3)
        if b % 4 == 0: m.add(c.bt(b, 0, 0), gong(float(mtof(50)), .8, 2.5), 0, .8)
    S['perc'] = fx(dip(m.d), scl, .2, 1.4, .2, 1.2, 80, 15)
    # lead
    m = Mix(N)
    for b in range(B):
        for s_, mid, ln in BAT_HOOK[b % 8]:
            m.add(c.st(b, s_, 5), synth_lead(float(mtof(mid)), secs(c, ln / 4) * .92, jit(.85, .08), 2400), 0)
    d = pingpong(m.d, .75 * c.beat / SR, .35, .2, 4)
    S['lead'] = fx(dip(d), scl, .3, 1.5, .2, 1.1, 250, 16)
    # arp (critical)
    m = Mix(N); order = [0, 1, 2, 3, 2, 1, 2, 3]
    for b in range(B):
        vo = [x + 12 for x in CH[ch[b]][3]]
        for s_ in range(16):
            m.add(c.st(b, s_, 1), arp_pl(float(mtof(vo[order[s_ % 8]] + (12 if s_ % 8 == 3 else 0))), secs(c, .22), .7 if s_ % 4 == 0 else .45, 1800), (-.3 if s_ % 2 else .3))
    d = pingpong(m.d, .75 * c.beat / SR, .45, .3, 4)
    S['arp'] = fx(dip(d), sc, .2, 1.3, .15, 1.3, 200, 17)
    # drums2 (critical tension)
    m = Mix(N)
    for b in range(B):
        for s_ in range(16):
            put(m, c, b, s_, hat(jit(.3 + .25 * (s_ % 4 == 0)), False, .02), .35 if s_ % 2 else -.35, .8, 1.5)
            if b % 4 == 3 and s_ >= 12: put(m, c, b, s_ + .5, hat(.3 + .05 * (s_ - 12), False, .02), 0, .6, 1)
        for s_ in (3, 11, 15): put(m, c, b, s_, kick(.6, 50, 130, .1, .2), 0, .8, 1.5)
        if b % 4 == 3:
            for s_ in range(12, 16): put(m, c, b, s_, snare(.45 + .12 * (s_ - 12), 210, .09, True), 0, .8, 1)
        if b % 8 == 7:
            for s_, f_ in ((8, 160), (10, 130), (12, 105), (14, 85)): put(m, c, b, s_, tom(.7, f_), -.4 + .1 * (s_ - 8), .8, 1.5)
        for s_ in range(0, 16, 2): put(m, c, b, s_, rim(.25, 1000), .2, .5, 1)
    S['drums2'] = fx(parcomp(m.d, .3), None, .4, .9, .1, 1, 40, 18)
    gains = dict(groove=1.5, pad=1.2, bass=1.0, drums=1.0, guitar=1.3, perc=.7, lead=.8, arp=3.0, drums2=1.0)
    return c, S, gains, dict(
        groove=('core', 'shaker/hats/rim + sub pulse'), pad=('plan', 'planning pad bed'), bass=('act', 'aggressive bass'), drums=('act', 'full kit'),
        guitar=('act', 'distorted power-chord riffs'), perc=('act', 'kulintang gongs + hand percussion'), lead=('act', 'hook lead'),
        arp=('critical', 'synced synth arp'), drums2=('critical', 'double-time hats, fills'))


TRACKS = {'menu': menu, 'select': select, 'battle': battle}


if __name__ == "__main__":
    import music_out
    music_out.run(TRACKS, sys.argv[1:] or ["menu", "select", "battle", "stingers"])
