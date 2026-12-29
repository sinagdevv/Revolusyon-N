#!/usr/bin/env python
"""REVOLUSYON offline SFX renderer. `python tools/audio/render_sfx.py [id-prefix ...]`
Everything is synthesised (numpy/scipy), encoded with ffmpeg to mono Opus 64k (amb: stereo 96k)
and described in public/audio/sfx/sfx.manifest.json. Deterministic (seed = crc32(id)+variant)."""
import json, os, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "audio", "sfx"))
INV = json.load(open(os.path.join(HERE, "inventory.json"), encoding="utf-8"))
FIGHTERS = ["suga-roll", "boy-bakal", "marites", "lola-volta", "promptita", "tomas-tagay", "hoardencia", "mayor-bulsa"]
REG = {}

# D minor pentatonic (D F G A C) frequencies
P = {"D3": 146.83, "F3": 174.61, "G3": 196.0, "A3": 220.0, "C4": 261.63, "D4": 293.66, "F4": 349.23, "G4": 392.0,
     "A4": 440.0, "C5": 523.25, "D5": 587.33, "F5": 698.46, "G5": 783.99, "A5": 880.0, "C6": 1046.5, "D6": 1174.66,
     "F6": 1396.9, "A6": 1760.0}


def reg(id, fn, v=1, bus="combat", pri=50, voices=3, cd=0, gain=0, pitch=(-40, 40), layers=("transient", "body", "tail"),
        peak=-3.0, usage="", stereo=False):
    REG[id] = dict(fn=fn, v=v, bus=bus, pri=pri, voices=voices, cd=cd, gain=gain, pitch=list(pitch), layers=list(layers),
                   peak=peak, usage=usage, stereo=stereo)


def mix(*parts):
    buf = np.zeros(0)
    for p in parts:
        buf = place(buf, p[0], p[1], p[2] if len(p) > 2 else 1.0)
    return buf


def S(*xs):
    return mix(*[(x, 0) for x in xs])


def cl(x, a, b):
    return max(a, min(b, x))


# ----------------------------------------------------------------- generic building blocks
def impact(r, w, bright=1.0, bodyf=1.0, sub=True):
    """5-layer hit: transient / body (pitch drop) / noise thump / sub / tail. w 0..1 weight."""
    tr = hp(noise(0.012, r), 1500 + 3500 * bright) * env(0.012, 0.0001, 0.0015 + 0.001 * w)
    body = sweep(0.09 + 0.22 * w, (270 - 130 * w) * bodyf, (95 - 40 * w) * bodyf, 4, 0.03 + 0.07 * w)
    th = lp(noise(0.1, r), 500 + 700 * w) * env(0.1, 0.0004, 0.02 + 0.03 * w)
    tail = bp(noise(0.5, r), 250, 2200) * env(0.5, 0.004, 0.05 + 0.12 * w)
    parts = [(tr, 0, 0.7 + 0.3 * bright * (1 - w)), (body, 0, 0.95), (th, 0, 0.45), (tail, 0.004, 0.10 * w + 0.03)]
    if sub and w > 0.55:
        parts.append((sweep(0.3 + 0.5 * w, 66, 33, 3, 0.12 + 0.25 * w), 0.002, (w - 0.35) * 1.7))
    x = mix(*parts)
    return sat(x, 1.0 + 1.5 * w) if w > 0.5 else x


def debris(r, d=0.5, dens=900, lo=800):
    return crackle(d, dens, r, 0.004, lo) * env(d, 0.002, d / 3) * 0.9


def cloth(r, d=0.15, lo=300, hi=3000):
    return bp(noise(d, r), lo, hi) * env(d, d * 0.3, d * 0.3)


def coin(r, f=None, d=0.35, a=1.0):
    f = f or r.uniform(2300, 3400)
    return modal([f, f * 1.51, f * 2.31, f * 3.14], [d * .5, d * .4, d * .3, d * .2], [1, .6, .4, .25], d, r, 0.0002, 0.004) * a


def coins(r, n=8, span=0.4, lo=2300, hi=4200):
    b = np.zeros(0)
    for _ in range(n):
        b = place(b, coin(r, r.uniform(lo, hi), r.uniform(.12, .3)), r.uniform(0, span), r.uniform(.3, 1))
    return b


def bell(f, d=0.8, idx=2.0, r=None, ratio=3.5):
    return fm(f, ratio, idx, d, 0.15, d / 3)


def pluck(f, d=0.5, bright=0.5, r=None):
    k = tt(d)
    return (np.sin(2 * np.pi * f * k) + 0.4 * bright * np.sin(4 * np.pi * f * k) * np.exp(-k * 20)) * env(d, 0.0008, d / 4)


def ratchet(r, n=10, dur=0.4, f=2400, accel=1.0):
    b = np.zeros(0)
    ts = np.cumsum(np.linspace(1, 0.35 if accel > 0 else 1.6, n))
    ts = ts / ts[-1] * dur
    for i, t0 in enumerate(ts):
        c = S(bp(noise(0.012, r), f * .7, f * 1.6) * env(0.012, 0.0002, 0.003), .4 * sweep(0.02, 700 + 25 * i, 400, 3, .006))
        b = place(b, c, t0, .7 + .3 * i / n)
    return b


def metal(r, base=300, d=0.6, bright=1.0, mult=(1, 2.76, 5.4, 8.93, 13.3)):
    taus = [d, d * .7, d * .5, d * .3, d * .2]
    amps = [1, .7, .5 * bright, .35 * bright, .2 * bright]
    return modal([base * m for m in mult], taus, amps, d, r, 0.0003, 0.003)


def sizzle(r, d=0.6, lvl=1.0):
    return (hp(noise(d, r), 5000) * (0.4 + 0.6 * (r.random(N(d)) < 0.3))) * env(d, 0.05, d / 2) * lvl * 0.35 + crackle(d, 250, r, .002, 3000) * .5 * lvl


def zap(r, d=0.25, f=180):
    ph = ramp(d, f, f * 0.6)
    s = sat(np.sign(np.sin(ph)) * .5 + np.sin(ph * 3) * .2, 3)
    return (hp(s, 300) + crackle(d, 800, r, .0015, 2000) * 1.5) * env(d, 0.002, d / 2.5)


def whine(r, d, f0, f1, shape=1.5, harm=3):
    ph = ramp(d, f0, f1, shape)
    x = sum(np.sin(ph * (h + 1)) / (h + 1) ** 0.9 for h in range(harm))
    return bp(sat(x, 1.5), 300, 5000) * env(d, 0.05, d * 5)


def riser(r, d, f0=200, f1=2000, noise_amt=0.4):
    ph = ramp(d, f0, f1, 2.0)
    s = np.sin(ph) + 0.4 * np.sin(2 * ph)
    k = np.linspace(0, 1, N(d)) ** 2
    return (s * 0.5 + noise_amt * bp(noise(d, r), f0, f1 * 1.5)) * k


def whisper(r, d, lvl=1.0, vowel=0):
    vs = [[(500, 6, 1), (1500, 8, .8), (2800, 8, .5)], [(350, 6, 1), (2200, 8, .8), (3100, 8, .5)], [(700, 6, 1), (1100, 8, .8), (2600, 8, .5)]][vowel % 3]
    x = noise(d, r)
    am = lp(r.standard_normal(N(d)), 9, 1)
    am = np.clip(am / (np.std(am) + 1e-9) * 0.7 + 0.8, 0.1, 2)
    y = sum(g * reson(x, f, q * 2) for f, q, g in vs) + hp(x, 5500) * 0.25  # sibilant 'ssh', unintelligible
    return y * am * env(d, d * 0.25, d * 0.6) * lvl


def horn(r, d=0.6, f=392, rise=True):
    t = tt(d)
    a = np.sign(np.sin(2 * np.pi * f * t)) + np.sign(np.sin(2 * np.pi * f * 1.26 * t * (1.0 + 0.003)))
    return lp(sat(a * .4, 2), 2600, 2) * env(d, 0.01, d * 3) + 0.2 * np.sin(2 * np.pi * f * 2 * t) * env(d, .01, d)


def glitch(r, x, amt=1.0):
    """stutter + bitcrush corruption."""
    y = crush(x, int(7 - 3 * amt), int(2 + 4 * amt))
    n = len(y)
    for _ in range(int(3 * amt) + 1):
        i = r.integers(0, max(1, n - 800)); L = int(r.integers(200, 900))
        y[i:i + L] = np.tile(y[i:i + 100], L // 100 + 1)[:L]
    return y


# ----------------------------------------------------------------- per-fighter material (impact colour)
def m_tomas(r, w):  # hollow monoblock plastic + bottle clink
    s = 0.85 + 0.3 * (1 - w)
    pl = modal([310 * s, 690 * s, 1180 * s, 1900 * s, 2900 * s], [.06, .04, .028, .018, .011], [1, .7, .5, .35, .2], 0.2, r, .0003, .01)
    x = mix((pl, 0, 0.9), (lp(noise(0.06, r), 600) * env(0.06, 0.001, 0.015), 0, .5))
    if w > .55: x = mix((x, 0), (sweep(0.25, 900, 520, 2, .1) * .12 * hp(noise(.25, r), 200, 1) + 0, 0.03))
    return x


def m_promptita(r, w):
    c = crush(bp(noise(0.08, r), 2000, 9000) * env(0.08, 0.0003, 0.02), 4, 5)
    return mix((c, 0, .8), (fm(900 + 500 * (1 - w), 1.41, 4, 0.12, .03, .05), 0, .5), (zap(r, .08, 400), 0.01, .4 * w))


def m_hoard(r, w):  # cake container + grocery thud
    pl = modal([520, 1100, 1750, 2700], [.045, .03, .02, .015], [1, .7, .5, .3], 0.15, r, .0004, .012)
    rat = np.zeros(0)
    for i in range(3 + int(3 * w)):
        rat = place(rat, bp(noise(.015, r), 800, 4000) * env(.015, .0003, .004), .02 + .03 * i + r.uniform(0, .01), .5)
    return mix((pl, 0, .8), (rat, 0, .6), (lp(noise(.12, r), 380) * env(.12, .001, .04), 0, .9 * (.4 + w)))


def m_bulsa(r, w):  # rubber stamp / office thud + coin
    th = lp(noise(0.15, r), 350 + 200 * (1 - w)) * env(0.15, .0006, .04 + .03 * w)
    return mix((th, 0, 1.0), (coin(r, None, .3, 1), .01, .45 * (1.1 - w)), (hp(noise(.01, r), 2500) * env(.01, 0, .002), 0, .8))


def m_suga(r, w):  # slipper slap + coin
    sl = bp(noise(0.05, r), 900, 4500) * env(0.05, .0004, .012 + .01 * w)
    return mix((sl, 0, 1), (coin(r, None, .25), .005, .5), (sweep(.07, 300, 140, 3, .02), 0, .6))


def m_bakal(r, w):  # steel pipe + construction
    b = 150 + 120 * (1 - w) + r.uniform(-8, 8)
    return mix((metal(r, b, .35 + .8 * w, 1 - .3 * w), 0, .9), (hp(noise(.015, r), 3000) * env(.015, 0, .003), 0, .7), (lp(noise(.2, r), 700) * env(.2, .001, .05) , 0, .4 * w))


def m_marites(r, w):  # fan/towel snap + washboard rasp
    sn = hp(noise(0.02, r), 2500) * env(0.02, 0, 0.004)
    sm = bp(noise(0.08, r), 700, 3500) * env(0.08, 0.0005, 0.018)
    ras = np.zeros(0)
    for i in range(int(2 + 4 * w)):
        ras = place(ras, bp(noise(.008, r), 2500, 7000) * env(.008, 0, .002), .01 + .012 * i, .5)
    return mix((sn, 0, 1.0), (sm, 0, .7), (ras, .03, .6 * w))


def m_lola(r, w):  # rubber bumper + electric
    th = lp(noise(.1, r), 520) * env(.1, .0005, .025)
    return mix((th, 0, .9), (zap(r, .1 + .1 * w, 220), 0, .5 + .4 * w), (sweep(.1, 260, 110, 3, .03), 0, .6))


MAT = dict(zip(FIGHTERS, [m_suga, m_bakal, m_marites, m_lola, m_promptita, m_tomas, m_hoard, m_bulsa]))
# whoosh band (lo,hi) per fighter: how their swings sound
SWBAND = {"suga-roll": (500, 4500), "boy-bakal": (150, 2000), "marites": (900, 7000), "lola-volta": (300, 3500),
          "promptita": (1000, 8000), "tomas-tagay": (200, 2200), "hoardencia": (300, 3000), "mayor-bulsa": (250, 3500)}


def accent(f, r, d=0.25):
    """small windup/character flavour layer."""
    if f == "tomas-tagay": return bp(noise(d, r), 600, 1600) * env(d, d*.8, d*.3) * .35 * (0.5 + 0.5 * np.sin(np.linspace(0, 40, N(d))))
    if f == "promptita": return glitch(r, bp(noise(d, r), 1500, 6000) * env(d, .02, d / 2), .6) * .5
    if f == "hoardencia": return cloth(r, d, 1500, 7000) * .8
    if f == "mayor-bulsa": return hp(noise(d, r), 2500) * (r.random(N(d)) < .35) * env(d, .05, d / 2) * .3 + cloth(r, d, 2000, 8000) * .5
    if f == "suga-roll": return ratchet(r, 6, d, 2600) * .5
    if f == "boy-bakal": return bp(noise(d, r), 800, 3500) * env(d, d * .6, d * .3) * .35 * (0.6 + 0.4 * np.sin(np.linspace(0, 90, N(d))))
    if f == "marites": return whisper(r, d, .6) * .8 + cloth(r, d, 2500, 9000) * .4
    return whine(r, d, 300, 900, 1.2) * .22 + crackle(d, 200, r, .002, 2500) * .6


# ----------------------------------------------------------------- generic move texture ("prop")
def prop(name, f, r, d=0.7):
    if name in ("reel",): return mix((ratchet(r, 14, d * .6, 2800), 0), (coin(r, 3100, .4), d * .6, .6))
    if name in ("coins", "coin"): return coins(r, 12, d * .7)
    if name == "bubble": return mix(*[(sweep(.09, r.uniform(350, 600), r.uniform(1100, 1800), -2.5, .03) * .6 * 1 + 0, .12 * i) for i in range(5)])
    if name == "gust": return whoosh(d, 400, 5000, r, .4) * (0.7 + 0.3 * np.sin(np.linspace(0, 60, N(d))))
    if name == "soap": return mix((bp(noise(d, r), 300, 1400) * env(d, .05, d / 2) * (0.6 + 0.4 * np.sin(np.linspace(0, 25, N(d)))), 0), *[(sweep(.07, 300, 900, -3, .03) * .4, r.uniform(0, d)) for _ in range(4)])
    if name == "pipe": return mix((metal(r, 180, .5), 0, .7), (whoosh(.4, 300, 2500, r), 0, .6))
    if name in ("spray", "drink", "foam", "veg"):
        if name == "veg": return mix((whoosh(.4, 400, 3500, r), 0), *[(lp(noise(.1, r), 300) * env(.1, 0.001, .03), .1 + .08 * i, .8) for i in range(4)], (cloth(r, .3, 1500, 7000), .1, .6))
        return mix((hp(noise(d, r), 2500) * env(d, .03, d / 2), 0, .5), (sizzle(r, d, .6), 0), *[(sweep(.08, 250, 700, -3, .03) * .35, r.uniform(0, d)) for _ in range(5)])
    if name in ("wave", "quake"): return mix((sweep(d, 70, 38, 2, d / 2) * 1.0, 0), (lp(noise(d, r), 160) * env(d, .05, d / 2) * 2, 0), (debris(r, d), .05, .8))
    if name == "light": return mix((whine(r, d, 180, 1400, 2.0) * .7, 0), (zap(r, .2, 300), .1, .6))
    if name == "cat": return mix((formant_voice((900, 1500), .35, [(800, 8, 1), (1600, 8, .8), (3200, 10, .4)], r, .06) * env(.35, .02, .25), 0, .8), (glitch(r, fm(1300, 2.01, 3, .3, .1, .2), 1) * .4, .05), (bp(noise(.4, r), 500, 3000) * env(.4, .01, .15) * (0.5 + 0.5 * np.sin(np.linspace(0, 80, N(.4)))), 0, .5))
    if name == "ghost":
        s = glitch(r, fm(660, 1.5, 3, .25, .1, .15), 1)
        return echo(s, .09, .6, 3, 1.04)
    if name == "wall": return mix((bell(P["D5"], .8, 3, r), 0, .6), (bell(P["A5"], .7, 2, r), .05, .4), (riser(r, .35, 400, 3000, .3), 0, .6), (crush(hp(noise(.3, r), 4000) * env(.3, .1, .1), 5, 4), .1, .3))
    if name == "bigcat": return mix((sat(formant_voice((110, 70), 1.0, [(500, 6, 1), (900, 6, .7)], r, .15), 4) * env(1.0, .05, .5), 0, .8), (glitch(r, whine(r, .8, 100, 800), 1), 0, .3), (whoosh(.8, 200, 2500, r), 0, .6))
    if name == "notes": return mix(*[(bell(P[k], .6, 2, r), .1 * i, .45) for i, k in enumerate(["D5", "F5", "A5", "C6", "D6"])])
    if name == "boxes": return mix(*[(bp(noise(.12, r), 200, 3000) * env(.12, .001, .03) + sweep(.12, 160, 70, 3, .04), .07 * i + r.uniform(0, .03), .8) for i in range(8)])
    if name == "cake": return mix((m_hoard(r, .4), 0, .6), (whoosh(.6, 600, 3500, r) * (0.6 + 0.4 * np.sin(np.linspace(0, 120, N(.6)))), 0, .7))
    if name == "choco": return mix((bp(noise(d, r), 150, 900) * env(d, .1, d / 2) * (0.5 + 0.5 * np.sin(np.linspace(0, 40, N(d)))), 0, .9), *[(sweep(.08, 200, 500, -2, .03) * .4, r.uniform(0, d)) for _ in range(6)])
    if name == "cart": return mix((bp(noise(d, r), 700, 3000) * (0.4 + 0.6 * (np.sin(np.linspace(0, 2 * np.pi * 28 * d, N(d))) > 0)) * env(d, .05, d), 0, .8), (lp(noise(d, r), 200) * env(d, .1, d / 2), 0, 1), (metal(r, 900, .3, .5), .0, .4))
    if name == "tape": return mix((hp(noise(d, r), 1500) * (r.random(N(d)) < .5) * env(d, .1, d / 2) * .5, 0), (sweep(d, 300, 900, 1, d) * .15, 0))
    if name == "scissors": return mix(*[(S(metal(r, 1800, .08, .5), hp(noise(.02, r), 4000) * env(.02, 0, .004)), .1 * i, .8) for i in range(3)])
    if name == "cash": return mix(*[(hp(noise(.04, r), 3000) * env(.04, .002, .01), .02 * i, .6) for i in range(8)], (cloth(r, .4, 2000, 9000), 0, .6))
    if name == "stamp": return mix((m_bulsa(r, .9), 0, 1), (sweep(.3, 90, 40, 3, .1), 0, .8))
    if name == "beams": return mix(*[(metal(r, 250 + 70 * i, .8), .1 * i, .6) for i in range(4)], (debris(r, .7), 0, .7))
    if name == "wheel": return mix((whine(r, d, 200, 2200, 1.6) * .8, 0), (zap(r, .5, 220), .1, .6), (crackle(d, 600, r, .002, 2500), 0, .8))
    if name in ("chair",): return mix((whoosh(d * .8, 300, 2500, r), 0), (modal([310, 690, 1180], [.12, .08, .06], [1, .5, .3], .5, r) * (0.5 + 0.5 * np.sin(np.linspace(0, 140, N(.5)))) * env(.5, 0, .3), 0, .5))
    if name == "thrown": return whoosh(d * .6, 500, 3500, r) * 0.8
    if name == "spin": return whoosh(.5, 400, 4000, r)
    return whoosh(d * .6, 400, 3000, r) * .5


def swing(f, style, r, w):
    lo, hi = SWBAND[f]
    if style == "quick": return whoosh(0.16, lo * 1.3, hi, r, .35)
    if style == "spin": return whoosh(0.34, lo, hi, r, .5) + 0.5 * whoosh(0.34, lo * 1.5, hi * .8, r, .55)
    if style == "slam": return whoosh(0.36, lo * .5, hi * .6, r, .75) * 1.0
    if style == "late": return whoosh(0.5, lo * .6, hi * .7, r, .8) * 1.0
    return whoosh(0.25, lo, hi, r, .5)


def parse_moves(f):
    out = []
    for m in INV[f]["moves"]:
        p = (m.split("|") + [""] * 9)[:9]
        out.append(dict(id=p[0], name=p[1], cat=p[2], kind=p[3], style=p[4], prop=p[5], dmg=float(p[6] or 0), status=p[7], heavy=p[8] == "H"))
    return out


# ----------------------------------------------------------------- per-move synthesis
def move_sound(f, mv, r):
    mat = MAT[f]
    k, st, pr, dmg = mv["kind"], mv["style"], mv["prop"], mv["dmg"]
    w = cl(dmg / 26.0, 0.25, 0.98) if dmg else 0.4
    mid = mv["id"]
    ov = OVR.get((f, mid))
    if ov: return ov(r)
    if k == "parry": return parry(f, r)
    if k == "strike":
        sw = swing(f, st, r, w)
        ac = accent(f, r, .22)
        if st == "quick":
            hit = mix((mat(r, .35), 0, .7), (impact(r, .3, 1.2), 0))
            return mix((ac, 0, .4), (sw, 0, .6), (hit, .13))
        if st == "spin":
            hit = mix((mat(r, .55), 0, .8), (impact(r, .55, 1.0), 0))
            return reverb(mix((ac, 0, .4), (sw, 0, .7), (hit, .27)), .5, .12, r)
        if st == "slam":
            hit = mix((mat(r, .9), 0, .9), (impact(r, .92, .8), 0), (debris(r, .5), .01, .7))
            x = mix((riser(r, .3, 120, 700, .3) * .3, 0), (ac, 0, .5), (sw, 0, .6), (hit, .32), (sweep(.5, 55, 32, 2, .25) * .5, .33))
            return reverb(x, .7, .16, r)
        if st == "late":
            hit = mix((mat(r, .8), 0, .9), (impact(r, .8, .9), 0), (debris(r, .35), .01, .5))
            tick = bp(noise(.01, r), 1800, 5000) * env(.01, 0, .002)
            x = mix((tick, 0, .4), (accent(f, r, .5), .05, .5), (sw, .1, .6), (hit, .6))
            return reverb(x, .6, .13, r)
    if k == "grab":
        gr = mix((cloth(r, .18, 300, 4000), 0, .8), (impact(r, .45, .6), .17), (mat(r, .45), .17, .8), (accent(f, r, .2), .05, .4),
                 (sweep(.35, 160, 110, 1, .2) * .2 * (0.6 + 0.4 * np.sin(np.linspace(0, 50, N(.35)))), .2))
        return gr
    if k == "proj":
        sw = swing(f, "spin", r, w)
        launch = mix((sw, 0, .7), (accent(f, r, .2), 0, .4), (impact(r, .3, 1), 0.08, .3), (prop(pr or "thrown", f, r, .8), .1, .8))
        return reverb(launch, .5, .1, r)
    if k == "cone":
        base = mix((whoosh(.55, lo := SWBAND[f][0] * .5, 6000, r, .3), 0, .8), (impact(r, .5, .7, sub=False), .02, .6), (prop(pr or "gust", f, r, .7), .03, .9), (accent(f, r, .3), 0, .3))
        return reverb(base, .6, .14, r)
    if k == "trap":
        base = mix((impact(r, .35, .5), 0, .8), (mat(r, .35), 0, .6), (prop(pr or "coin", f, r, .45), .08, .7), (hp(noise(.05, r), 3000) * env(.05, 0, .01), .35, .7), (metal(r, 1500, .2, .5), .35, .35))
        return base
    if k == "boost":
        return buff(f, r)
    if k == "move":
        return mix((whoosh(.35, 300, 8000, r, .3, rev=True), 0, .7), (glitch(r, bell(P["A5"], .3, 3, r), .8), .25, .5), (hp(noise(.02, r), 4000) * env(.02, 0, .005), .33, .6))
    if k == "super":
        return super_move(f, mv, r, w)
    return whoosh(.3, 400, 4000, r)


def buff(f, r, d=0.9):
    """boost/self-buff: fighter-flavoured rising activation."""
    rs = riser(r, .5, 200, 1200, .2)
    if f == "tomas-tagay":
        g = mix(*[(lp(noise(.12, r), 700) * env(.12, .01, .04) + sweep(.12, 140, 90, 2, .05), .13 * i, .7) for i in range(3)])
        return mix((g, 0), (modal([2600, 4100, 6200], [.2, .15, .1], [1, .6, .3], .4, r), .45, .6), (cloth(r, .3, 800, 3000), .5, .5))
    if f == "promptita": return mix((glitch(r, rs, .6), 0, .6), (bell(P["D5"], .5, 3, r), .3, .5), (bell(P["A5"], .5, 3, r), .38, .5), (hp(noise(.03, r), 3000) * env(.03, 0, .005), .3))
    if f == "hoardencia": return mix((cloth(r, .5, 1000, 8000), 0, .9), (m_hoard(r, .3), .35, .6), (pluck(P["G4"], .3), .4, .3))
    if f == "mayor-bulsa": return mix((sweep(.7, 120, 60, 1, .5) * .6, 0), (coins(r, 6, .4), .2, .6), (m_bulsa(r, .7), .5, .8))
    if f == "suga-roll": return mix((ratchet(r, 8, .4, 2600), 0, .7), *[(coin(r, F * 4, .4), .35 + .09 * i, .6) for i, F in enumerate([P["D5"] / 4, P["F5"] / 4, P["A5"] / 4])])
    if f == "boy-bakal": return mix((sizzle(r, .8, 1), 0, .7), (metal(r, 170, 1.0), .1, .6), (sweep(.7, 80, 45, 1, .4) * .7, .1))
    if f == "marites": return mix((whisper(r, .7, 1), 0, .9), (whisper(r, .6, .7, 1), .15, .7), (sweep(.15, 1200, 2400, -2, .08) * .3, .6))
    return mix((whine(r, .7, 250, 1800, 1.8) * .8, 0), (crackle(.7, 500, r, .002, 2500) * .8, 0), (zap(r, .2, 300), .65, .6))


def super_move(f, mv, r, w):
    st, pr = mv["style"], mv["prop"]
    mat = MAT[f]
    lo, hi = SWBAND[f]
    if st == "drop":
        ris = riser(r, .7, 150, 3000, .5)
        hit = mix((impact(r, 1.0, .7), 0), (mat(r, 1.0), 0, .9), (debris(r, .9, 1500), 0, .9), (sweep(1.2, 60, 28, 2, .5), 0, .9), (prop(pr, f, r, .8), .02, .6))
        x = mix((ris, 0, .7), (accent(f, r, .5), 0, .5), (hit, .8))
        return reverb(x, 1.4, .22, r, .4)
    if st == "rush":
        parts = []
        for i in range(8):
            t0 = .15 + .13 * i
            parts += [(whoosh(.12, lo * 1.5, hi, r, .3), t0 - .1, .5), (mat(r, .35 + .03 * i), t0, .6), (impact(r, .3 + .02 * i, 1.1), t0, .6)]
        parts += [(impact(r, .95, .9), 1.35), (mat(r, .95), 1.35, .9), (sweep(.7, 60, 30, 2, .3), 1.36, .8), (debris(r, .5), 1.36, .6)]
        return reverb(mix((riser(r, .25, 300, 1500, .2), 0, .3), *parts), .9, .16, r)
    # default strike-like super (spin)
    return reverb(mix((swing(f, "spin", r, w), 0, .8), (accent(f, r, .3), 0, .5), (impact(r, .8, .8), .3), (mat(r, .8), .3, .9), (sweep(.5, 60, 32, 2, .2), .3, .6)), .6, .14, r)


def parry(f, r):
    ring = dict(zip(FIGHTERS, [
        [2600, 3920, 5450, 7300],      # suga: coin
        [900, 2480, 4850, 7900],       # bakal: dull steel
        [1900, 4100, 6100, 8200],      # marites: fan blade
        [1500, 3200, 5200, 6900],      # lola: horn+tin
        [1760, 3520, 5300, 7050],      # promptita: digital bell
        [2300, 3700, 5600, 7400],      # tomas: glass
        [1300, 2900, 4400, 6600],      # hoardencia: plastic/ steel cart
        [1100, 2410, 3900, 5800]]))[f]  # bulsa: brass
    crack = hp(noise(.01, r), 3500) * env(.01, 0, .0018)
    rg = modal(ring, [.45, .35, .25, .18], [1, .8, .5, .3], .8, r, .0002, .002)
    x = mix((crack, 0, 1.2), (rg, 0, .8), (impact(r, .3, 1.3, sub=False), 0, .5))
    if f == "lola-volta": x = mix((x, 0, .7), (horn(r, .55, 392), .0, .9))
    if f == "promptita": x = mix((x, 0), (glitch(r, bell(1760, .4, 4, r), .6), .02, .5))
    if f == "tomas-tagay": x = mix((x, 0), (cloth(r, .06, 1500, 9000) * 3, 0))
    if f == "mayor-bulsa": x = mix((x, 0), (m_bulsa(r, .8), 0, .6))
    return reverb(x, .5, .14, r, .8)


# ----------------------------------------------------------------- special-case move overrides
def ov_approved(r):
    paper = cloth(r, .4, 2500, 9000) * 1.0 + hp(noise(.4, r), 3500) * (r.random(N(.4)) < .3) * env(.4, .2, .2) * .4
    ris = riser(r, .45, 100, 900, .15) * .5
    boom = sweep(1.4, 72, 24, 2.2, .55) * 1.3
    thud = lp(noise(.3, r), 300) * env(.3, .0005, .08) * 1.4
    crack = hp(noise(.03, r), 1800) * env(.03, 0, .006) * 2.0
    desk = modal([95, 190, 410, 880], [.25, .18, .1, .06], [1, .6, .4, .3], .5, r)
    t0 = .55
    dry = mix((paper, 0, .6), (ris, 0, .7), (boom, t0), (thud, t0, 1), (crack, t0, 1), (desk, t0, .5), (coins(r, 12, .6, 2000, 5000), t0 + .15, .25),
              (debris(r, .8, 700), t0 + .02, .5))
    dry = sat(dry, 1.6)
    return reverb(dry, 2.2, .3, r, .35)


def ov_jackpot(r):
    parts = []
    for i, t0 in enumerate([.1, .45, .8]):
        parts += [(impact(r, .55 + .1 * i, .9), t0), (ratchet(r, 10, .2, 2200), t0 - .2, .5), (metal(r, 400 + 60 * i, .3, .7), t0, .5)]
    parts += [(bell(P["D5"] * 1.0, .9, 3, r), 1.2, .6), (bell(P["F5"], .9, 3, r), 1.2, .6), (bell(P["A5"], 1.1, 3, r), 1.2, .6), (bell(P["D6"], 1.4, 3, r), 1.2, .5)]
    parts += [(impact(r, 1.0, 1), 1.2), (sweep(1.2, 58, 28, 2, .5), 1.2), (coins(r, 60, 1.2, 2000, 6500), 1.25, .5), (whoosh(.9, 500, 9000, r, .3), 1.2, .6)]
    return reverb(mix(*parts), 1.2, .2, r)


def ov_karaoke(r):
    squeal = formant_voice((620, 1900), 1.2, [(300, 7, 1), (2300, 9, .9), (3000, 10, .5)], r, .02, 6.5, .02) * env(1.2, .08, 2.5)
    squeal2 = formant_voice((1900, 2100), .7, [(330, 7, 1), (2400, 9, 1), (3100, 10, .5)], r, .02, 7.5, .035) * env(.7, .05, .6)
    mic = sat(np.sin(2 * np.pi * 2400 * tt(.5)) , 5) * env(.5, .1, .15) * .12
    wave = mix((whoosh(.8, 200, 8000, r, .3), 0, .9), (sweep(.8, 140, 50, 2, .4), 0, 1.0), (impact(r, .9, 1), 0))
    x = mix((riser(r, .3, 200, 1000, .1), 0, .3), (squeal, .3, .8), (squeal2, 1.5, .8), (mic, 1.9), (wave, 1.5, .9), (bell(P["D6"], .8, 2, r), 1.6, .2))
    return reverb(sat(x, 1.4), 1.2, .22, r)


def ov_mecha(r):
    servo = whine(r, .5, 160, 700, 1.3, 4) * .8
    st = mix(*[(S(metal(r, 220, .15, .7), hp(noise(.02, r), 3000) * env(.02, 0, .004)), .12 * i + .08, .6) for i in range(4)])
    return reverb(mix((servo, 0), (st, 0), (impact(r, .8, .6), .6), (zap(r, .4, 120), .55, .6), (sweep(.6, 80, 40, 2, .25), .6, .6), (horn(r, .35, 261), .65, .4)), .6, .14, r)


def ov_twin(r):
    s = mix((glitch(r, bell(P["A5"], .35, 4, r), .7), 0), (hp(noise(.1, r), 3000) * env(.1, 0, .03), 0, .5), (whoosh(.3, 500, 8000, r, .5), 0, .6))
    return mix((s, 0), (s, 0.11, .6), (s, 0.22, .4))  # duplicated copies, shifted


def ov_overtime(r):
    return mix((sizzle(r, .8, 1), 0, .6), (metal(r, 130, 1.2), 0, .8), (sweep(.9, 90, 45, 1.5, .5) * .9, 0), (zap(r, .2, 150) * .7, .6, .6), (m_bakal(r, 1), .3, .6))


def ov_law(r):
    return mix((sweep(.8, 100, 52, 1.5, .5) * .9, 0), (m_bulsa(r, .9), .3, 1), (coins(r, 8, .5), .45, .5), (hp(noise(.3, r), 3000) * (r.random(N(.3)) < .25) * env(.3, .05, .1) * .4, .1))


def ov_town(r):
    w = [(whisper(r, .5 + .2 * i, .7, i), .12 * i) for i in range(6)]
    return reverb(mix(*w, (riser(r, .6, 400, 4000, .5) * .5, 0), (impact(r, .85, .9), .75), (m_marites(r, .9), .75), (sweep(.6, 60, 30, 2, .3), .76, .7)), .9, .2, r)


def ov_laundry(r):
    parts = [(riser(r, .2, 300, 1000, .3) * .3, 0)]
    for i in range(8):
        t0 = .15 + .12 * i
        parts += [(whoosh(.1, 1500, 7000, r, .3), t0 - .08, .6), (m_marites(r, .4 + .05 * i), t0, .9)]
    parts += [(impact(r, .95, .9), 1.25), (m_marites(r, 1), 1.25), (sweep(.7, 60, 30, 2, .3), 1.26, .8), (cloth(r, .5, 400, 3000), 1.3, .8)]
    return reverb(mix(*parts), .9, .15, r)


def ov_allin(r):
    parts = [(ratchet(r, 20, .8, 2400), 0, .7), (riser(r, .8, 200, 1500, .2) * .4, 0)]
    parts += [(impact(r, 1.0, 1), .85), (m_suga(r, 1), .85), (sweep(.9, 62, 30, 2, .4), .85), (coins(r, 40, .8, 2200, 6000), .9, .5)]
    return reverb(mix(*parts), 1.1, .2, r)


def ov_buddy(r):
    return mix((cloth(r, .2, 300, 3000), 0, .8), (modal([2500, 3900, 6000], [.25, .2, .1], [1, .6, .3], .5, r), .18, .7), (impact(r, .5, .6), .18), (sweep(.4, 300, 200, 1, .2) * .25, .22))


def ov_lastround(r):
    parts = []
    for i in range(7):
        t0 = .2 + .15 * i
        parts += [(whoosh(.13, 300, 2500, r, .3), t0 - .1, .6), (m_tomas(r, .45 + .07 * i), t0, .9), (impact(r, .35 + .06 * i, .9), t0, .6)]
        if i % 2: parts.append((modal([2600, 4000, 6100], [.12, .1, .07], [1, .6, .3], .3, r), t0 + .03, .35))
    parts += [(impact(r, 1.0, .8), 1.5), (m_tomas(r, 1), 1.5), (sweep(.9, 62, 30, 2, .35), 1.5, .9), (debris(r, .6), 1.5, .7), (coins(r, 0), 0)]
    return reverb(mix(*parts), 1.0, .18, r)


def ov_panic(r):
    parts = []
    for i in range(8):
        t0 = .1 + .12 * i
        parts += [(whoosh(.11, 500, 4000, r, .3), t0 - .08, .5), (m_hoard(r, .4 + .05 * i), t0, .9), (cloth(r, .1, 1500, 8000), t0, .5)]
    parts += [(impact(r, .95, .9), 1.15), (prop("cart", "hoardencia", r, .6), 1.0, .6), (m_hoard(r, 1), 1.15), (sweep(.7, 60, 30, 2, .3), 1.16, .8)]
    return reverb(mix(*parts), .9, .15, r)


def ov_wheel(r):
    t = mix((whine(r, 1.0, 180, 2600, 1.8) * .9, 0), (zap(r, .8, 200), .3, .6), (crackle(1.0, 800, r, .002, 2500), 0, .7), (impact(r, 1.0, 1), 1.0), (zap(r, .6, 110), 1.0, .9), (sweep(1.0, 60, 28, 2, .4), 1.0, .9), (debris(r, .7), 1.0, .6))
    return reverb(sat(t, 1.3), 1.2, .2, r)


def ov_wheelie(r):
    return mix((whine(r, .5, 200, 1500, 1.6) * .8, 0), (sweep(.2, 150, 100, 1, .1) * .6, .45), (impact(r, .6, .8), .5), (m_lola(r, .6), .5, .8), (metal(r, 1000, .2, .5), .5, .3))


def ov_demo(r):
    ris = mix(*[(metal(r, 120 + 35 * i, .7, .8), .08 * i, .5) for i in range(6)], (riser(r, .8, 100, 1200, .3), 0, .3))
    hit = mix((impact(r, 1, .7), 0), (m_bakal(r, 1), 0, 1), (debris(r, 1.2, 1500, 500), 0, 1), (sweep(1.4, 55, 24, 2, .6) * 1.2, 0), (prop("beams", "boy-bakal", r, 1), .05, .8))
    return reverb(sat(mix((ris, 0, .8), (hit, .85)), 1.4), 1.5, .22, r, .35)


def ov_master(r):
    ris = mix((glitch(r, riser(r, .8, 100, 2500, .6), 1), 0), (prop("bigcat", "promptita", r, .8), 0, .6))
    hit = mix((impact(r, 1, .9), 0), (m_promptita(r, 1), 0), (sweep(1.2, 62, 26, 2, .5), 0, 1.1), (glitch(r, debris(r, .8, 1500), 1), 0, .7), (bell(P["D5"], 1.2, 5, r), .02, .4))
    return reverb(mix((ris, 0), (hit, .85)), 1.3, .2, r)


def ov_avalanche(r):
    parts = [(riser(r, .5, 100, 800, .2) * .3, 0)]
    for i in range(18):
        parts.append((S(bp(noise(.2, r), 150, 2500) * env(.2, .001, .05), sweep(.15, r.uniform(120, 200), 60, 3, .05)), .4 + .05 * i + r.uniform(0, .03), r.uniform(.5, 1)))
    parts += [(impact(r, 1, .7), .85), (m_hoard(r, 1), .85), (sweep(1.2, 58, 26, 2, .5), .85), (debris(r, 1, 1500), .85, .9)]
    return reverb(mix(*parts), 1.4, .22, r)


def ov_bonus_lola(r): return ov_wheelie(r)


OVR = {("mayor-bulsa", "approved"): ov_approved, ("suga-roll", "jackpot"): ov_jackpot, ("tomas-tagay", "karaoke"): ov_karaoke,
       ("lola-volta", "mecha"): ov_mecha, ("promptita", "twin"): ov_twin, ("boy-bakal", "overtime"): ov_overtime,
       ("mayor-bulsa", "law"): ov_law, ("marites", "town"): ov_town, ("marites", "laundry"): ov_laundry,
       ("suga-roll", "allin"): ov_allin, ("tomas-tagay", "buddy"): ov_buddy, ("tomas-tagay", "lastround"): ov_lastround,
       ("hoardencia", "panic"): ov_panic, ("lola-volta", "wheel"): ov_wheel, ("lola-volta", "bonus"): ov_wheelie,
       ("boy-bakal", "demo"): ov_demo, ("promptita", "master"): ov_master, ("hoardencia", "avalanche"): ov_avalanche}


# ----------------------------------------------------------------- generic ids
def ui_tone(notes, r, kind="bell", gap=0.07, d=0.4):
    b = np.zeros(0)
    for i, f in enumerate(notes):
        s = bell(f, d, 1.6, r, 2.0) if kind == "bell" else pluck(f, d, .6)
        b = place(b, s, gap * i, .7)
    return b


def reg_generic():
    U = dict(bus="ui", voices=2, peak=-6.0, gain=-3, pitch=(0, 0))
    reg("ui.hover", lambda r, v: mix((fm(P["A5"] * (1 + .06 * v), 2.0, 1.5, .07, .02, .03), 0, .6), (hp(noise(.004, r), 4000) * env(.004, 0, .001), 0, .3)), 2, pri=20, cd=40, layers=("transient", "tone"), usage="menu hover tick", **U)
    reg("ui.press", lambda r, v: mix((hp(noise(.01, r), 1800) * env(.01, 0, .002), 0, .8), (sweep(.09, 520, 300, 3, .03), 0, .7), (fm(P["D5"], 2, 2, .15, .03, .06), .005, .35)), 2, pri=25, cd=30, layers=("transient", "body", "tone"), usage="button press", **U)
    reg("ui.back", lambda r, v: ui_tone([P["A4"], P["D4"]], r, "pluck", .08, .3) * 1.0, pri=25, layers=("tone",), usage="back/cancel (descending)", **U)
    reg("ui.confirm", lambda r, v: mix((ui_tone([P["D5"], P["A5"], P["D6"]], r, "bell", .075, .5), 0), (hp(noise(.01, r), 2500) * env(.01, 0, .002), 0, .5)), pri=30, layers=("transient", "tone", "tail"), usage="confirm (ascending)", **U)
    reg("ui.fighter_hover", lambda r, v: mix((modal([880, 1320 + 40 * v, 2210], [.12, .09, .05], [1, .6, .3], .25, r), 0), (lp(noise(.03, r), 800) * env(.03, 0, .008), 0, .6)), 2, pri=22, cd=50, layers=("transient", "tone"), usage="fighter card hover", **U)
    reg("ui.fighter_lock", lambda r, v: reverb(mix((impact(r, .5, .6, sub=False), 0, .9), (ui_tone([P["D4"], P["A4"], P["D5"], P["F5"]], r, "bell", .03, 1.0), .02, .8), (whoosh(.25, 600, 6000, r, .2, rev=True), 0, .5)), .6, .15, r), pri=35, layers=("transient", "body", "tone", "tail"), usage="fighter locked in", **U)
    reg("ui.sign_slide", lambda r, v: mix((whoosh(.35, 300, 3500, r, .3), 0, .7), (modal([220, 540, 1150], [.1, .07, .04], [1, .6, .4], .25, r), .33, .8), (lp(noise(.08, r), 700) * env(.08, 0, .02), .33)), pri=28, layers=("transient", "body", "air"), usage="stage/menu sign sliding in", **U)
    reg("ui.error", lambda r, v: lp(mix(*[(np.sign(np.sin(ramp(.09, 150, 140))) * env(.09, .002, .06) * .5 + np.sign(np.sin(ramp(.09, 159, 148))) * env(.09, .002, .06) * .4, .12 * i) for i in range(2)]), 1400), pri=30, layers=("tone",), usage="invalid action", **U)
    reg("ui.dive", lambda r, v: reverb(mix((whoosh(.6, 6000, 300, r, .3), 0, .8), (sweep(.5, 900, 120, 2, .3) * .3, 0), (impact(r, .5, .5), .55, .6)), .5, .1, r), pri=30, layers=("air", "body"), usage="camera dive transition", **U)
    reg("ui.whip", lambda r, v: mix((whoosh(.22, 800, 9000, r, .4), 0, .6), (hp(noise(.012, r), 3000) * env(.012, 0, .002), .13, 1.0)), pri=28, layers=("air", "transient"), usage="whip transition", **U)
    reg("ui.spot", lambda r, v: mix((riser(r, .4, 500, 3000, .1) * .4, 0), (bell(P["A5"], .5, 2, r), .38, .5), (hp(noise(.01, r), 3000) * env(.01, 0, .002), .38, .5)), pri=28, layers=("tone", "air"), usage="spotlight", **U)
    reg("ui.huss", lambda r, v: mix((whisper(r, .35, 1.2, 0), 0, 1.4), (hp(noise(.3, r), 4000) * env(.3, .1, .1), 0, .3)), pri=28, layers=("air",), usage="huss / hush cue", **U)
    reg("ui.turn_start", lambda r, v: reverb(mix((bell(P["D5"], 1.0, 2.5, r, 1.41), 0, .7), (bell(P["A4"], 1.0, 2, r, 1.41), 0, .5), (impact(r, .35, .6, sub=False), 0, .5)), .8, .15, r), pri=32, layers=("transient", "tone", "tail"), usage="turn begins", **U)
    reg("ui.lock_in", lambda r, v: mix((hp(noise(.012, r), 2200) * env(.012, 0, .002), 0, .8), (modal([1200, 2700], [.04, .03], [1, .5], .1, r), 0, .6), (sweep(.07, 300, 180, 3, .02), 0, .7)), pri=30, layers=("transient", "body"), usage="one player locked: neutral latch", **U)
    reg("ui.both_locked", lambda r, v: mix((hp(noise(.012, r), 2200) * env(.012, 0, .002), 0, .8), (sweep(.08, 300, 180, 3, .02), 0, .7), (hp(noise(.012, r), 2200) * env(.012, 0, .002), .09, .8), (sweep(.08, 340, 200, 3, .02), .09, .7), (ui_tone([P["D5"], P["A5"]], r, "bell", .07, .5), .18, .6)), pri=34, layers=("transient", "body", "tone"), usage="both locked: fight resolves", **U)

    C = dict(bus="combat")
    reg("hit.light", lambda r, v: impact(r, .22 + .03 * v, 1.2 - .1 * v), 3, pri=40, voices=3, cd=35, pitch=(-80, 80), peak=-5.0, layers=("transient", "body", "tail"), usage="light hit confirmed", **C)
    reg("hit.medium", lambda r, v: mix((impact(r, .52 + .03 * v, 1.0), 0), (debris(r, .1, 600, 1500), .005, .3)), 3, pri=48, voices=3, cd=40, pitch=(-60, 60), peak=-3.5, layers=("transient", "body", "material", "tail"), usage="medium hit", **C)
    reg("hit.heavy", lambda r, v: reverb(mix((impact(r, .92, .8), 0), (debris(r, .35, 900, 800), .01, .5)), .45, .1, r), 2, pri=70, voices=2, cd=60, pitch=(-30, 30), peak=-1.5, layers=("transient", "body", "material", "low", "tail"), usage="heavy hit", **C)
    reg("hit.launch", lambda r, v: reverb(mix((impact(r, .85, .9), 0), (whoosh(.5, 300, 6000, r, .2, rev=True), .05, .6), (sweep(.4, 200, 700, -2, .2) * .15, .05)), .6, .12, r), pri=70, cd=80, peak=-2.0, layers=("transient", "body", "low", "air", "tail"), usage="launcher hit", **C)
    reg("hit.slam", lambda r, v: reverb(mix((impact(r, 1.0, .7), 0), (debris(r, .8, 1400, 600), .01, .9), (sweep(.9, 58, 28, 2, .35), 0, .9)), .9, .16, r), pri=72, voices=2, cd=100, peak=-1.2, layers=("transient", "body", "low", "debris", "tail"), usage="slam hit", **C)
    reg("hit.grab", lambda r, v: mix((cloth(r, .15, 300, 4000), 0, .9), (impact(r, .4, .5), .13), (sweep(.3, 180, 120, 1, .15) * .3, .15)), pri=55, cd=80, peak=-4, layers=("cloth", "body"), usage="grab connects", **C)
    reg("hit.counter", lambda r, v: reverb(mix((impact(r, .8, 1.5), 0), (metal(r, 1800, .4, 1), 0, .45), (hp(noise(.01, r), 4000) * env(.01, 0, .002), 0, 1.2), (sweep(.35, 80, 36, 2, .15), 0, .8)), .5, .12, r, .8), pri=68, cd=80, peak=-1.8, layers=("transient", "body", "metal", "low", "tail"), usage="counter hit", **C)
    reg("hit.multi", lambda r, v: lp(impact(r, .12 + .05 * v, .8, .85 + .2 * v, sub=False)[:N(.06)], 5000) * np.linspace(1, 0, N(.06)), 3, pri=38, voices=2, cd=75, pitch=(-100, 100), peak=-5.0, layers=("transient", "body"), usage="soft tick for 2nd+ hit of a sequence", **C)
    reg("hit.wall", lambda r, v: reverb(mix((impact(r, .8, .7), 0), (debris(r, .6, 1200, 400), .01, .9), (metal(r, 400, .35, .5), .02, .2)), .5, .1, r), pri=60, cd=100, peak=-2.5, layers=("transient", "body", "debris", "tail"), usage="wall bounce", **C)
    reg("hit.knockdown", lambda r, v: mix((impact(r, .65, .5), 0), (cloth(r, .3, 200, 3000), 0, .8), (debris(r, .3, 400, 500), .05, .5), (lp(noise(.25, r), 400) * env(.25, .01, .08), .12, .6)), pri=60, cd=100, peak=-2.8, layers=("body", "cloth", "debris"), usage="body hits floor", **C)
    reg("ground.impact", lambda r, v: reverb(mix((impact(r, .7, .5), 0), (debris(r, .6, 900, 400), .01, 1), (lp(noise(.4, r), 300) * env(.4, .01, .15), 0, .6)), .6, .1, r), pri=60, cd=100, peak=-2.5, layers=("body", "dust", "debris", "low"), usage="ground impact w/ dust", **C)

    def ko_final(r, v):
        boom = sweep(1.6, 58, 22, 2.0, .6) * 1.4
        crack = hp(noise(.05, r), 1500) * env(.05, 0, .008) * 2.2
        body = impact(r, 1.0, 1.0)
        burst = lp(noise(1.0, r), 400) * env(1.0, .001, .25) * 1.2
        x = mix((boom, 0), (crack, 0), (body, 0), (burst, 0, .8), (metal(r, 90, 1.4, .3), .0, .3))
        x = sat(x, 1.7)
        y = reverb(x, 2.4, .35, r, .3)
        y = y[:N(2.6)] * np.concatenate([np.ones(N(.4)), np.exp(-np.arange(N(2.6) - N(.4)) / SR * 2.2)])[: min(len(y), N(2.6))]
        return y
    reg("ko.final", ko_final, pri=95, voices=1, cd=800, pitch=(0, 0), peak=-1.0, layers=("transient", "body", "low", "tail"), usage="final KO blow: boom + crack + tail, leaves a gap for music", **C)

    def ko_double(r, v):
        a = mix((impact(r, .95, .9), 0), (sweep(1.0, 60, 28, 2, .4), 0, .9))
        b = mix((impact(r, .95, .7, .8), .17), (sweep(1.0, 66, 30, 2, .4), .17, .9))
        dis = sum(bell(f, 1.4, 3, r, 1.0) * .25 for f in [P["D5"] * 0 + 311.1, 440.0, 466.2]) * 1.0
        x = mix((a, 0), (b, 0), (dis, .17, .5), (hp(noise(.03, r), 2000) * env(.03, 0, .006), .17, 1.2))
        return reverb(sat(x, 1.5), 2.0, .3, r, .3)[: N(2.4)]
    reg("ko.double", ko_double, pri=94, voices=1, cd=800, pitch=(0, 0), peak=-1.2, layers=("transient", "body", "low", "tail"), usage="double KO: two impacts + dissonance", **C)
    reg("ko.call", lambda r, v: reverb(mix((metal(r, 440, 1.0, .6, (1, 2.0, 3.0, 4.2, 5.4)), 0, .8), (impact(r, .6, .8, sub=False), 0, .8), (riser(r, .15, 400, 2000, .2) * .3, 0)), 1.0, .2, r), pri=90, voices=1, cd=500, pitch=(0, 0), peak=-2.0, layers=("transient", "metal", "tail"), usage="KO call-out stinger", **C)

    reg("block.light", lambda r, v: mix((lp(noise(.06, r), 800 + 200 * v) * env(.06, .0004, .014), 0, .9), (hp(noise(.008, r), 2500) * env(.008, 0, .0015), 0, .6), (sweep(.06, 240, 140, 3, .02), 0, .7), (modal([1100, 2200], [.04, .03], [1, .4], .1, r), 0, .3)), 3, pri=55, cd=40, pitch=(-60, 60), peak=-4.5, layers=("transient", "body"), usage="light block (tight)", **C)
    reg("block.heavy", lambda r, v: reverb(mix((impact(r, .6, .6, sub=False), 0), (modal([300, 800, 1900], [.12, .08, .04], [1, .6, .3], .3, r), 0, .6), (sweep(.2, 120, 55, 3, .08), 0, .8)), .3, .08, r), pri=62, cd=60, peak=-3, layers=("transient", "body", "low"), usage="heavy block", **C)
    reg("parry", lambda r, v: reverb(mix((hp(noise(.012, r), 3500) * env(.012, 0, .002), 0, 1.3), (modal([2200, 3300, 4800, 7100], [.6, .5, .35, .2], [1, .8, .5, .3], 1.0, r), 0, .8), (metal(r, 980, .5, .5), 0, .4), (impact(r, .35, 1.3, sub=False), 0, .5)), .7, .18, r, .8), 2, pri=75, voices=2, cd=100, pitch=(-20, 20), peak=-2.0, layers=("transient", "metal", "glass", "tail"), usage="parry ring", **C)
    reg("dodge", lambda r, v: mix((cloth(r, .22, 400, 6000), 0, .9), (whoosh(.25, 500, 5000, r, .4), 0, .5)), pri=45, cd=60, peak=-5, layers=("cloth", "air"), usage="dodge", **C)
    reg("sidestep", lambda r, v: mix((lp(noise(.05, r), 900) * env(.05, .001, .012), 0, .7), (cloth(r, .18, 500, 5000), .02), (whoosh(.2, 400, 3000, r, .4), 0, .3)), pri=42, cd=60, peak=-5.5, layers=("cloth", "foot"), usage="sidestep", **C)
    reg("armor", lambda r, v: mix((metal(r, 600, .35, .7), 0, .8), (impact(r, .6, .5, sub=False), 0, .9), (hp(noise(.01, r), 3000) * env(.01, 0, .002), 0, .7)), pri=60, cd=60, peak=-3, layers=("transient", "metal", "body"), usage="armour absorbs hit", **C)
    reg("clash", lambda r, v: reverb(mix((metal(r, 800, .6, 1), 0, .7), (metal(r, 1130, .5, .8), .03, .6), (hp(noise(.02, r), 3000) * env(.02, 0, .004), 0, 1.0), (crackle(.2, 1500, r, .0015, 3000), 0, .8), (impact(r, .6, 1.1), 0, .7)), .5, .12, r), pri=72, cd=100, peak=-2, layers=("transient", "metal", "spark", "body"), usage="attack clash", **C)
    reg("burst", lambda r, v: reverb(mix((impact(r, .8, .9), 0), (whoosh(.5, 300, 9000, r, .15), 0, .8), (zap(r, .3, 300), .02, .5), (sweep(.6, 90, 40, 2, .25), 0, .8)), .8, .18, r), pri=75, voices=2, cd=150, peak=-2, layers=("transient", "body", "low", "air", "tail"), usage="burst / psychic shockwave", **C)

    reg("miss.light", lambda r, v: whoosh(.16 + .02 * v, 900 + 300 * v, 7000, r, .4), 3, pri=40, cd=40, pitch=(-100, 100), peak=-5.0, layers=("air",), usage="whiff light", **C)
    reg("miss.heavy", lambda r, v: mix((whoosh(.45, 150, 3500, r, .55), 0), (sweep(.35, 120, 55, 1.5, .2) * .3, .1)), 2, pri=48, cd=80, peak=-4.0, layers=("air", "low"), usage="whiff heavy", **C)
    reg("jump.takeoff", lambda r, v: mix((lp(noise(.08, r), 700) * env(.08, .002, .02), 0, .8), (sweep(.15, 200, 130, 2, .06), 0, .6), (whoosh(.3, 300, 4000, r, .4, rev=True), .02, .5), (cloth(r, .15, 400, 4000), 0, .5)), pri=40, cd=60, peak=-5, layers=("body", "air"), usage="jump", **C)
    reg("jump.land", lambda r, v: mix((impact(r, .45, .4, sub=False), 0), (debris(r, .25, 600, 500), 0, .5), (cloth(r, .12, 300, 3000), 0, .5)), pri=45, cd=60, peak=-4, layers=("body", "dust"), usage="landing", **C)
    reg("air.dash", lambda r, v: mix((whoosh(.28, 700, 9000, r, .3), 0, .9), (hp(noise(.03, r), 3000) * env(.03, 0, .01), 0, .3)), pri=42, cd=60, peak=-5, layers=("air",), usage="air dash", **C)
    reg("move.dash", lambda r, v: mix((whoosh(.3, 300, 6000, r, .35), 0, .8), (lp(noise(.25, r), 600) * env(.25, .01, .08), 0, .5), (cloth(r, .25, 600, 3500), 0, .5)), pri=42, cd=60, peak=-5, layers=("air", "foot"), usage="ground dash", **C)
    reg("move.step", lambda r, v: mix((lp(noise(.06, r), 500 + 150 * v) * env(.06, .0005, .015), 0, 1), (sweep(.07, 140 + 20 * v, 80, 3, .02), 0, .6), (cloth(r, .06, 1000, 4500), 0, .3)), 3, pri=40, voices=2, cd=120, pitch=(-120, 120), peak=-5.0, layers=("body", "foot"), usage="footstep", **C)
    reg("move.hop", lambda r, v: mix((lp(noise(.05, r), 700) * env(.05, .001, .012), 0, .8), (sweep(.1, 300, 190, 2, .04), 0, .5), (whoosh(.15, 400, 3000, r, .4), 0, .3), (lp(noise(.05, r), 600) * env(.05, .001, .012), .18, .7)), pri=40, cd=80, peak=-5.5, layers=("body", "air"), usage="hop", **C)
    reg("jump.over", lambda r, v: mix((whoosh(.4, 300, 5000, r, .45, rev=True), 0, .8), (cloth(r, .3, 500, 4000), .02, .6), (lp(noise(.06, r), 600) * env(.06, 0, .012), .4, .5)), pri=42, cd=80, peak=-5, layers=("air", "cloth"), usage="jump over", **C)

    reg("trap.set", lambda r, v: mix((impact(r, .4, .5, sub=False), 0), (metal(r, 1500, .25, .5), .02, .4), (hp(noise(.01, r), 3000) * env(.01, 0, .002), .1, .7)), pri=50, cd=80, peak=-4, layers=("transient", "body", "metal"), usage="trap placed", **C)
    reg("trap.trigger", lambda r, v: mix((hp(noise(.02, r), 2500) * env(.02, 0, .004), 0, 1), (zap(r, .25, 260), 0, .7), (impact(r, .55, 1), 0, .7), (metal(r, 1200, .3, .7), 0, .3)), pri=65, cd=100, peak=-2.5, layers=("transient", "zap", "body"), usage="trap snaps", **C)
    reg("projectile.whoosh", lambda r, v: whoosh(.5, 400, 5000, r, .5) * (0.7 + 0.3 * np.sin(np.linspace(0, 100, N(.5)))), pri=48, cd=80, peak=-5, layers=("air",), usage="projectile in flight", **C)
    reg("projectile.hit", lambda r, v: reverb(mix((impact(r, .6, .9), 0), (zap(r, .15, 400), 0, .3), (debris(r, .2, 700, 1500), 0, .4)), .4, .1, r), pri=58, cd=60, peak=-3, layers=("transient", "body", "tail"), usage="projectile impact", **C)
    reg("super.charge", lambda r, v: reverb(mix((riser(r, 1.2, 120, 2400, .4), 0, .9), (crackle(1.2, 400, r, .002, 2500) * np.linspace(0, 1, N(1.2)), 0, .8), (sweep(1.2, 60, 120, -1, 1.2) * .6 * np.linspace(0, 1, N(1.2)), 0)), .5, .1, r), pri=90, voices=1, cd=500, pitch=(0, 0), peak=-2.5, layers=("riser", "crackle", "low"), usage="super windup", **C)
    reg("super.impact", lambda r, v: reverb(sat(mix((impact(r, 1.0, 1), 0), (sweep(1.4, 60, 26, 2, .55) * 1.2, 0), (debris(r, .9, 1500, 600), 0, .8), (whoosh(.8, 200, 9000, r, .1), 0, .7), (metal(r, 120, 1.0, .5), 0, .3)), 1.5), 1.6, .25, r), pri=92, voices=1, cd=400, pitch=(0, 0), peak=-1.0, layers=("transient", "body", "low", "debris", "tail"), usage="super lands", **C)
    reg("resource.meter", lambda r, v: mix((fm(P["A5"], 2, 1.2, .1, .03, .04), 0, .6), (fm(P["D6"], 2, 1.2, .14, .03, .06), .06, .5)), pri=35, cd=60, peak=-6, gain=-2, layers=("tone",), usage="resource meter tick", **C)
    reg("heal", lambda r, v: reverb(mix(*[(bell(P[k], .7, 1.5, r, 2.0), .07 * i, .5) for i, k in enumerate(["D5", "F5", "A5", "D6", "F6"])], (hp(noise(.6, r), 6000) * env(.6, .1, .2) * .1, 0)), .8, .22, r), pri=50, cd=100, peak=-4.5, layers=("tone", "shimmer", "tail"), usage="heal", **C)
    reg("effect.apply", lambda r, v: mix((sweep(.18, 900, 280, 2, .08) * .7, 0), (sizzle(r, .3, .6), 0, .6), (fm(P["G4"] * 1.06, 1.41, 3, .3, .08, .15), .04, .4)), pri=50, cd=80, peak=-4.5, layers=("tone", "texture"), usage="status effect applied", **C)
    reg("hustle", lambda r, v: mix((whoosh(.25, 400, 8000, r, .6, rev=True), 0, .7), (hp(noise(.012, r), 3500) * env(.012, 0, .002), .2, .9), (sweep(.2, 400, 1000, -1, .1) * .2, 0)), pri=52, cd=100, peak=-4, layers=("air", "transient"), usage="hustle burst", **C)
    reg("cancel", lambda r, v: mix((whoosh(.25, 7000, 400, r, .3), 0, .8), (hp(noise(.01, r), 2500) * env(.01, 0, .002), .18, .8), (sweep(.2, 700, 200, 2, .08) * .4, .1)), pri=52, cd=100, peak=-4, layers=("air", "transient"), usage="cancel", **C)
    reg("critical.in", lambda r, v: mix(*[(sweep(.28, 85, 45, 2, .12) * 1.1, .55 * i, 1) for i in range(3)], (riser(r, 1.4, 200, 1800, .1) * .35, 0), *[(fm(P["A5"] * (1.0 + .5 * (i % 2)) * .5, 1.41, 2, .22, .06, .1), .55 * i + .02, .35) for i in range(3)]), pri=88, voices=1, cd=500, pitch=(0, 0), peak=-2.0, layers=("low", "alarm", "riser"), usage="critical health warning", **C)
    reg("passive.gain", lambda r, v: mix((pluck(P["D5"], .35), 0, .6), (pluck(P["A5"], .35), .05, .5), (hp(noise(.01, r), 4000) * env(.01, 0, .002), 0, .5)), pri=45, cd=60, peak=-5, layers=("tone", "transient"), usage="generic passive stack gained", **C)
    reg("passive.max", lambda r, v: reverb(mix(*[(bell(P[k], .9, 2.2, r), .06 * i, .5) for i, k in enumerate(["D5", "A5", "D6", "F6"])], (impact(r, .6, .8), .18, .8), (whoosh(.4, 300, 9000, r, .3, rev=True), 0, .5)), .9, .2, r), pri=70, voices=1, cd=300, peak=-2.5, layers=("tone", "body", "air", "tail"), usage="generic passive maxed", **C)
    reg("passive.spend", lambda r, v: mix((pluck(P["A5"], .3), 0, .5), (pluck(P["D5"], .35), .06, .5), (pluck(P["A4"], .4), .12, .5), (whoosh(.3, 5000, 500, r, .3), 0, .4)), pri=45, cd=60, peak=-5, layers=("tone", "air"), usage="generic passive spent", **C)



def tick(r, f, d=.05, bright=1.0):
    return S(hp(noise(.006, r), 2500 * bright) * env(.006, 0, .0012) * .7, sweep(d, f, f * .6, 3, d / 4) * .6)


def reg_radial():
    U = dict(bus="ui", voices=2, peak=-6.0, gain=-3, pitch=(0, 0))
    reg("ui.radial_open", lambda r, v: mix((whoosh(.2, 600, 4500, r, .6), 0, .5), (bp(noise(.18, r), 1500, 6000) * env(.18, .05, .08) * (0.5 + 0.5 * np.sin(np.linspace(0, 60, N(.18)))), 0, .3), (sweep(.12, 130, 70, 3, .04), .1, .9), (lp(noise(.05, r), 500) * env(.05, 0, .012), .1, .6)), pri=30, layers=("air", "body"), usage="radial menu unfurls", **U)
    reg("ui.radial_move", lambda r, v: tick(r, 1500 + 160 * v, .035, 1.2)[:N(.05)], 3, pri=20, cd=45, layers=("transient",), usage="radial segment sweep tick", **{**U, "peak": -6.0})
    reg("ui.radial_category", lambda r, v: mix((tick(r, 900, .06), 0, .9), (sweep(.15, 500 + 40 * v, 900 + 60 * v, -1, .07) * .35, 0), (modal([1200 + 50 * v, 2500], [.05, .03], [1, .4], .12, r), .01, .4)), 2, pri=26, cd=60, layers=("transient", "tone"), usage="category opens (rising)", **{**U, "peak": -4.5})
    reg("ui.radial_skill", lambda r, v: mix((tick(r, 1900 + 200 * v, .03, 1.4), 0, .8), (modal([2800 + 100 * v], [.03], [.4], .06, r), 0)), 2, pri=22, cd=45, layers=("transient",), usage="skill highlight tick", **U)
    reg("ui.radial_select", lambda r, v: mix((sweep(.1, 260, 120, 3, .04), 0, .9), (lp(noise(.08, r), 900) * env(.08, 0, .02), 0, .7), (hp(noise(.01, r), 2500) * env(.01, 0, .002), 0, .8), (modal([1400, 2900], [.05, .03], [1, .4], .12, r), .01, .4)), 2, pri=30, cd=60, layers=("transient", "body"), usage="skill prepared stamp-click", **U)
    reg("ui.radial_cancel", lambda r, v: mix((whoosh(.14, 4500, 500, r, .3), 0, .7), (sweep(.06, 200, 130, 3, .02), .09, .8)), pri=26, layers=("air", "body"), usage="radial cancel", **U)
    reg("ui.radial_locked", lambda r, v: mix((lp(noise(.08, r), 400) * env(.08, 0, .02), 0, .9), (sweep(.1, 150, 95, 3, .04), 0, .9), (lp(np.sign(np.sin(ramp(.1, 110, 105))) * env(.1, .005, .05), 700), .06, .22)), pri=28, layers=("body", "buzz"), usage="denied / unavailable (soft)", **U)
    reg("ui.radial_confirm", lambda r, v: reverb(mix((hp(noise(.012, r), 2500) * env(.012, 0, .002), 0, .9), (sweep(.12, 280, 110, 3, .05), 0, 1), (lp(noise(.08, r), 800) * env(.08, 0, .02), 0, .6), (bell(P["A5"], .3, 1.8, r, 2.0), .02, .5), (bell(P["D6"], .25, 1.5, r, 2.0), .04, .3)), .3, .1, r), pri=35, cd=100, layers=("transient", "body", "ring"), usage="LOCK IN stamp + bright ring (reveals nothing)", **U)
    reg("ui.return_plan", lambda r, v: mix((whoosh(.25, 2500, 400, r, .3), 0, .5), (sweep(.2, 220, 150, 1.5, .1) * .5, .05), (pluck(P["A4"], .25, .3), .1, .35)), pri=24, layers=("air", "tone"), usage="planning resumes (gentle settle)", **U)
    reg("ui.tutorial_ok", lambda r, v: reverb(S(bell(P["D5"], .35, 1.2, r, 2.0) * .6, np.zeros(N(.5))) + mix((bell(P["A5"], .4, 1.2, r, 2.0), .13, .6))[:N(.5)] * 0 if False else mix((bell(P["D5"], .4, 1.2, r, 2.0), 0, .6), (bell(P["A5"], .4, 1.2, r, 2.0), .13, .6), (pluck(P["D4"], .4, .2), 0, .3)), .5, .15, r), pri=30, layers=("tone", "tail"), usage="tutorial step done: warm D-A chime", **U)
    reg("ui.stage_pick", lambda r, v: mix((whoosh(.3, 400, 5000, r, .35), 0, .5), (sweep(.14, 220, 90, 3, .06), .12, 1), (lp(noise(.1, r), 700) * env(.1, 0, .03), .12, .7), (hp(noise(.01, r), 2500) * env(.01, 0, .002), .12, .6)), pri=32, layers=("air", "body"), usage="arena chosen", **U)
    reg("ui.fighter_pick", lambda r, v: reverb(mix((sweep(.1, 240, 120, 3, .04), 0, .9), (hp(noise(.01, r), 2000) * env(.01, 0, .002), 0, .7), (pluck(P["F5"], .3), .02, .4), (pluck(P["A5"], .3), .08, .35), (cloth(r, .12, 1500, 6000), 0, .3)), .3, .08, r), pri=33, layers=("transient", "body", "tone"), usage="fighter chosen (distinct from fighter_lock)", **U)
    reg("ui.help", lambda r, v: mix((cloth(r, .14, 2500, 9000), 0, .8), (hp(noise(.1, r), 5000) * (r.random(N(.1)) < .3) * env(.1, .01, .04), .04, .3)), 2, pri=20, cd=80, layers=("paper",), usage="paper flip", **U)


# ----------------------------------------------------------------- per fighter generic family
STEP = {  # (body lp, pitch, texture)
    "tomas-tagay": lambda r, v: mix((lp(noise(.05, r), 1800) * env(.05, 0, .01), 0, .9), (bp(noise(.04, r), 1500, 5000) * env(.04, 0, .01), .02, .6), (sweep(.09, 130 + 15 * v, 70, 3, .03), 0, 1.0)),  # flip-flop slap + heavy
    "suga-roll": lambda r, v: mix((bp(noise(.04, r), 900, 4000) * env(.04, 0, .008), 0, 1), (bp(noise(.03, r), 1500, 5000) * env(.03, 0, .008), .06, .6), (sweep(.06, 180, 100, 3, .02), 0, .5)),
    "marites": lambda r, v: mix((bp(noise(.05, r), 700, 3500) * env(.05, 0, .01), 0, .9), (sweep(.06, 200, 110, 3, .02), 0, .5), (cloth(r, .08, 2000, 7000), 0, .3)),
    "boy-bakal": lambda r, v: mix((sweep(.12, 110 + 10 * v, 55, 3, .04), 0, 1.2), (lp(noise(.1, r), 500) * env(.1, 0, .025), 0, .8), (metal(r, 800 + 90 * v, .12, .5), 0, .35), (debris(r, .06, 500, 2000), 0, .3)),
    "lola-volta": lambda r, v: mix((lp(noise(.05, r), 900) * env(.05, 0, .012), 0, .9), (sweep(.07, 220, 120, 3, .02), 0, .5), (bp(noise(.03, r), 3000, 7000) * env(.03, 0, .006), .0, .4), (whine(r, .12, 400 + 40 * v, 700, 1, 2), 0, .12)),
    "promptita": lambda r, v: mix((hp(noise(.01, r), 2500) * env(.01, 0, .002), 0, .8), (sweep(.05, 400, 220, 3, .015), 0, .5), (fm(2100 + 200 * v, 1.5, 1, .03, .01, .01), .0, .25)),
    "hoardencia": lambda r, v: mix((lp(noise(.08, r), 600) * env(.08, 0, .02), 0, 1), (sweep(.1, 150 + 10 * v, 80, 3, .03), 0, .9), (cloth(r, .15, 1500, 8000), .02, .35)),
    "mayor-bulsa": lambda r, v: mix((bp(noise(.03, r), 1500, 6000) * env(.03, 0, .006), 0, .8), (lp(noise(.06, r), 700) * env(.06, 0, .014), 0, .8), (sweep(.06, 170, 100, 3, .02), 0, .5)),
}
VOICE = {"suga-roll": (330, [(600, 8, 1), (1400, 10, .6), (2600, 12, .3)]), "boy-bakal": (110, [(550, 8, 1), (1000, 10, .7), (2300, 12, .3)]),
         "marites": (280, [(700, 8, 1), (1200, 10, .7), (2600, 12, .3)]), "lola-volta": (240, [(500, 8, 1), (1800, 10, .6), (2700, 12, .3)]),
         "promptita": (360, [(450, 8, 1), (2000, 10, .7), (3000, 12, .3)]), "tomas-tagay": (140, [(650, 8, 1), (1100, 10, .7), (2400, 12, .3)]),
         "hoardencia": (200, [(700, 8, 1), (1300, 10, .6), (2500, 12, .3)]), "mayor-bulsa": (125, [(500, 8, 1), (900, 10, .7), (2300, 12, .3)])}


def passive_snd(f, lvl, r):
    """lvl 1..3 escalating, 4 = max."""
    L = lvl
    if f == "tomas-tagay":
        if L < 4:
            k = tt(.45)
            wob = 1 + (.01 + .02 * L) * np.sin(2 * np.pi * (3 + 2 * L) * k) * (L + 0)
            notes = [P["D4"], P["F4"], P["A4"]][:L]
            b = np.zeros(0)
            for i, fq in enumerate(notes):
                ph = np.cumsum(fq * wob[:N(.4)]) * 2 * np.pi / SR * (1 if True else 0)
                s = (np.sin(ph) + .3 * np.sin(2 * ph)) * env(.4, .002, .1) * .4
                b = place(b, s, .1 * i)
            gl = m_tomas(r, .15 * L)
            return mix((b, 0, .5), (modal([2500 - 120 * L, 3900, 5800], [.25, .2, .1], [1, .6, .3], .45, r), 0, .7), (gl * 0.0 + gl, .02 * L, .4), (lp(noise(.2, r), 500 + 200 * L) * env(.2, .05, .06) * (0.6 + 0.4 * np.sin(np.linspace(0, 8 * L * 2, N(.2)))), .06, .5 * L / 3))
        return reverb(mix((impact(r, .6, .6), 0), (m_tomas(r, .8), 0), (modal([2500, 3900, 5800], [.4, .3, .2], [1, .6, .3], .8, r), .02, .8), (sweep(.5, 400, 1700, -1.5, .3) * .4, .1), (formant_voice((500, 900), .35, [(600, 8, 1), (1100, 8, .6)], r) * env(.35, .05, .15) * .5, .4)), .6, .15, r)
    if f == "promptita":
        if L < 4:
            ns = [P["D5"], P["F5"], P["A5"]][:L]
            x = mix(*[(bell(fq, .5, 2.5, r, 1.41), .09 * i, .6) for i, fq in enumerate(ns)])
            return S(glitch(r, x, .25 * L) * .8, hp(noise(.05, r), 4000) * env(.05, 0, .01) * .3)
        return reverb(mix(*[(glitch(r, bell(P[k], .8, 4, r, 1.41), .8), .0, .4) for k in ["D5", "F5", "A5", "D6"]], (impact(r, .6, 1), .25), (riser(r, .25, 300, 3000, .2) * .3, 0), (bell(P["D6"], 1.0, 2, r), .25, .6)), .7, .15, r)
    if f == "hoardencia":
        if L < 4:
            return mix((cloth(r, .25, 1200, 7000), 0, .6), *[(S(modal([520 + 30 * i, 1100, 1750], [.05, .03, .02], [1, .6, .4], .15, r), hp(noise(.01, r), 3000) * env(.01, 0, .002) * .5), .1 + .09 * i, .7) for i in range(L)], (lp(noise(.1, r), 400) * env(.1, 0, .03), .1 + .09 * L, .6))
        return mix((cloth(r, .4, 1000, 8000), 0), *[(m_hoard(r, .3), .05 * i, .5) for i in range(5)], (metal(r, 1900, .6, .5), .3, .5), (bell(P["D6"], .6, 1.5, r), .3, .3), (impact(r, .7, .5), .3))
    if f == "mayor-bulsa":
        if L < 4:
            return mix((m_bulsa(r, .3 + .15 * L), 0, .8), *[(coin(r, None, .3), .08 + .07 * i, .6) for i in range(L + 1)], (sweep(.3, 90, 55, 1, .15) * .25 * L, 0))
        return reverb(mix((hp(noise(.015, r), 2500) * env(.015, 0, .003), 0, .8), (metal(r, 1600, .1, .5), 0), (hp(noise(.015, r), 2500) * env(.015, 0, .003), .12, .8), (metal(r, 1900, .1, .5), .12), (sweep(.9, 90, 38, 1.5, .45) * 1.1, .25), (m_bulsa(r, .9), .25), (coins(r, 14, .6), .3, .5)), .8, .15, r)
    if f == "suga-roll":
        arps = [[P["D5"]], [P["D5"], P["F5"]], [P["D5"], P["F5"], P["A5"]]]
        if L < 4:
            return mix((ratchet(r, 4 + 2 * L, .12 * L + .1, 2400), 0, .5), *[(S(coin(r, fq * 4, .4 + .1 * L) * .5, bell(fq, .5, 1.6, r, 2.0) * .4), .12 + .09 * i, .7) for i, fq in enumerate(arps[L - 1])])
        parts = [(ratchet(r, 16, .5, 2400), 0, .6)] + [(bell(P[k], .9, 2.2, r), .5 + .08 * i, .5) for i, k in enumerate(["D5", "F5", "A5", "C6", "D6"])]
        parts += [(coins(r, 40, .7, 2200, 6500), .55, .5), (impact(r, .7, .9), .5), (sweep(.6, 70, 38, 2, .25), .5, .7)]
        return reverb(mix(*parts), 1.0, .2, r)
    if f == "boy-bakal":
        if L < 4:
            return mix((metal(r, 160 * (1 + .12 * L), .5 + .35 * L, .4 + .3 * L), 0, .8), (hp(noise(.01, r), 2500) * env(.01, 0, .002), 0, .6), (sizzle(r, .3 + .25 * L, .3 * L), .03, .8), (sweep(.3, 80, 50, 1, .15) * .3 * L, 0))
        return reverb(mix((sizzle(r, 1.0, 1.4), 0, .8), (hp(noise(1.0, r), 4000) * env(1.0, .02, .5) * .3, 0), (metal(r, 220, 1.6, 1.2), .05, .8), (sweep(1.0, 70, 34, 1.5, .5) * 1.0, .05), (impact(r, .7, .9), .05)), .8, .14, r)
    if f == "marites":
        if L < 4: return mix(*[(whisper(r, .5 + .08 * i, .6, i), .06 * i, .7) for i in range(L)], (np.zeros(10), 0))
        return mix((whisper(r, .5, .7, 1), 0, .6), (S(sweep(.15, 1700, 1700, 0, .08) * .5, bell(P["A5"] * 2, .5, 1.2, r, 2.0) * .6), .45, .8), (hp(noise(.012, r), 4000) * env(.012, 0, .002), .45, .6), (sweep(.35, 2400, 2300, 0, .3) * .15, .6))
    # lola-volta
    if L < 4:
        return mix((whine(r, .5, 200 + 80 * L, 500 + 300 * L, 1.5) * .6, 0), (crackle(.45, 120 * L, r, .002, 2500) * (.5 + .3 * L), 0, .9), (zap(r, .12, 250), .3 + .05 * L, .2 * L))
    return reverb(mix((whine(r, .5, 400, 1800, 1.0, 4) * .5, 0), (zap(r, .3, 200), .45, .8), (bell(P["A5"], .6, 2, r), .5, .5), (sweep(.5, 120, 60, 1, .25) * .6, .45), (crackle(.6, 700, r, .002, 2500), .5, .6)), .6, .12, r)


def spend_snd(f, r):
    if f == "hoardencia": return mix((cloth(r, .3, 1200, 7000), 0, .8), (S(hp(noise(.012, r), 2500) * env(.012, 0, .002), modal([700, 1400, 2300], [.05, .04, .02], [1, .6, .3], .15, r)), .12, .9), (whoosh(.3, 2000, 400, r, .3), .15, .5), (impact(r, .3, .5), .35, .5))
    return mix(*[(hp(noise(.03, r), 3500) * env(.03, .004, .008), .025 * i, .5) for i in range(7)], (cloth(r, .25, 2500, 9000), 0, .4), (coin(r, 3300, .5), .22, .8))


def reg_fighters():
    C = dict(bus="combat")
    for f in FIGHTERS:
        mat = MAT[f]
        # moves
        for mv in parse_moves(f):
            cat, kind = mv["cat"], mv["kind"]
            if cat == "Super": pri, pk, voices = 88, -1.5 if mv["dmg"] > 30 else -2.5, 1
            elif kind == "parry": pri, pk, voices = 55, -2.5, 2
            elif cat == "Special": pri, pk, voices = 58, -3.0, 2
            else: pri, pk, voices = (62 if mv["heavy"] else 50), (-2.0 if mv["heavy"] else -3.5 if mv["style"] != "quick" else -4.5), 2
            if mv["id"] == "approved": pk = -1.0
            pk = -1.0 if mv["id"] == "approved" else pk
            reg(f"m.{f}.{mv['id']}", (lambda r, v, f=f, mv=mv: move_sound(f, mv, r)), 2 if (cat == "Attack" and mv["style"] == "quick") else 1,
                pri=pri, voices=voices, cd=60, pitch=(-30, 30) if cat != "Super" else (0, 0), peak=pk,
                layers=("transient", "body", "material", "tail") + (("low",) if mv["dmg"] > 14 or cat == "Super" else ()),
                usage=f"{INV[f]['name']} - {mv['name']} ({cat})", **C)
        reg(f"f.{f}.guard", lambda r, v, mat=mat, f=f: mix((mat(r, .3), 0, .7), (lp(noise(.06, r), 900) * env(.06, 0, .014), 0, .7), (sweep(.07, 220, 120, 3, .02), 0, .6), (hp(noise(.008, r), 2500) * env(.008, 0, .0015), 0, .4)), pri=52, cd=60, peak=-4.5, layers=("transient", "material"), usage="guard raised/blocked (fighter material)", **C)
        reg(f"f.{f}.dodge", lambda r, v, f=f: mix((cloth(r, .25, 400, 7000), 0, .9), (whoosh(.25, *SWBAND[f], r, .4), 0, .4), (accent(f, r, .12), .02, .3)), pri=45, cd=60, peak=-5.5, layers=("cloth", "air"), usage="fighter dodge", **C)
        reg(f"f.{f}.step", lambda r, v, f=f: STEP[f](r, v), 3, pri=40, voices=2, cd=120, pitch=(-120, 120), peak=-5.0, layers=("body", "foot"), usage="fighter footstep", **C)
        reg(f"f.{f}.jump", lambda r, v, f=f: mix((STEP[f](r, 0), 0, .8), (whoosh(.25, 300, 4000, r, .4, rev=True), .02, .45), (accent(f, r, .1), 0, .3)), pri=40, cd=60, peak=-5.5, layers=("body", "air"), usage="fighter jump", **C)
        reg(f"f.{f}.land", lambda r, v, f=f, mat=mat: mix((STEP[f](r, 0), 0, .9), (impact(r, .45, .5, sub=False), 0, .7), (mat(r, .3), 0, .3), (debris(r, .15, 500, 800), 0, .4)), pri=45, cd=60, peak=-4.5, layers=("body", "dust", "material"), usage="fighter landing", **C)
        f0, forms = VOICE[f]
        reg(f"f.{f}.hurt", lambda r, v, f0=f0, forms=forms: (formant_voice((f0 * 1.5 * (1 + .13 * v), f0 * .85 * (1 + .13 * v)), .24, forms, r, .05) * env(.24, .01, .1) * 1.0 + 0 * 1), 2, pri=50, cd=100, peak=-5.0, pitch=(-60, 60), layers=("voice",), usage="hurt grunt (synthetic vocal-like, not words)", **C)
        reg(f"f.{f}.win", lambda r, v, f=f: win_snd(f, r), pri=60, voices=1, cd=500, pitch=(0, 0), peak=-3.5, layers=("tone", "material", "tail"), usage="fighter win flourish", **C)
        reg(f"f.{f}.hit.light", lambda r, v, mat=mat: mat(r, .25 + .05 * v) * 1.0, 3, pri=42, cd=40, pitch=(-80, 80), peak=-4.5, layers=("material",), usage="material layer of light blows", **C)
        reg(f"f.{f}.hit.heavy", lambda r, v, mat=mat: mix((mat(r, .9), 0), (sweep(.2, 140, 60, 3, .08), 0, .5), (debris(r, .15, 500, 800), 0, .3)), 2, pri=62, cd=60, pitch=(-30, 30), peak=-3.0, layers=("material", "body"), usage="material layer of heavy blows", **C)
        for L in (1, 2, 3, 4):
            nm = f"passive_{L}" if L < 4 else "passive_max"
            reg(f"f.{f}.{nm}", lambda r, v, f=f, L=L: passive_snd(f, L, r), pri=50 + 5 * L, voices=1, cd=80, pitch=(0, 0) if L == 4 else (-20, 20), peak=-5.0 + 1.0 * L if L < 4 else -2.0, layers=("tone", "material", "tail"), usage=f"{INV[f]['stack']} stack level {L if L < 4 else 'MAX'}", **C)
    reg("f.hoardencia.spend", lambda r, v: spend_snd("hoardencia", r), pri=55, cd=80, peak=-4, layers=("cloth", "material"), usage="Stock spent (cake taken out of bag)", **C)
    reg("f.mayor-bulsa.spend", lambda r, v: spend_snd("mayor-bulsa", r), pri=55, cd=80, peak=-4, layers=("paper", "coin"), usage="Funds spent (cash count flick + coin)", **C)
    reg("f.promptita.typing", lambda r, v: mix(*[(S(hp(noise(.012, r), 2000 + 500 * (i % 3)) * env(.012, 0, .003) * .7, sweep(.02, 900 + 80 * (i % 4), 500, 3, .006) * .4), .065 * i + r.uniform(0, .015), r.uniform(.5, 1)) for i in range(7)]), pri=45, cd=100, peak=-6, layers=("transient", "tone"), usage="typing taps", **C)
    reg("f.promptita.glitch_fail", lambda r, v: mix((glitch(r, fm(P["A4"], 1.41, 4, .4, .1, .2), 1.0), 0, .8), (glitch(r, sweep(.45, 900, 90, 1.5, .3), 1.0), .15, .8), (zap(r, .2, 150), .4, .6), (crush(noise(.2, r) * env(.2, 0, .06), 3, 12), .5, .4)), pri=60, cd=100, peak=-3, layers=("glitch", "tone"), usage="generation interrupted", **C)
    reg("f.promptita.generate", lambda r, v: reverb(mix((glitch(r, riser(r, .45, 300, 4000, .6), .6), 0, .7), (bell(P["D6"], .8, 3, r, 1.41), .42, .5), (bell(P["A5"], .8, 3, r, 1.41), .46, .5), (impact(r, .5, 1.1), .44, .6), (crackle(.3, 1500, r, .001, 4000), .4, .6)), .6, .15, r), pri=60, cd=100, peak=-3, layers=("glitch", "tone", "body", "tail"), usage="skill appears", **C)
    reg("f.promptita.twin", lambda r, v: ov_twin(r), pri=60, cd=100, peak=-3, layers=("tone", "echo"), usage="duplicated attack: delayed detuned echo", **C)
    reg("f.tomas-tagay.drink", lambda r, v: mix(*[(sweep(.12, 200, 90, 2, .05) * .6 + bp(noise(.12, r), 200, 900) * env(.12, .02, .05) * .5, .17 * i, 1) for i in range(3)], (modal([2500, 3900, 6000], [.25, .2, .1], [1, .6, .3], .45, r), .02, .5), (hp(noise(.25, r), 4000) * env(.25, .01, .1) * .2, .5), (formant_voice((300, 220), .3, [(700, 8, 1), (1100, 8, .6)], r, .1) * env(.3, .05, .12) * .4, .6)), pri=50, cd=100, peak=-4, layers=("liquid", "glass", "voice"), usage="drink: gulps + bottle clink + 'ahh'", **C)


def win_snd(f, r):
    def seq(keys, fn, gap=.1):
        return mix(*[(fn(P[k]), gap * i, .6) for i, k in enumerate(keys)])
    if f == "suga-roll": return reverb(mix((seq(["D5", "F5", "A5", "D6"], lambda q: S(coin(r, q * 4, .5) * .5, bell(q, .7, 1.6, r, 2.0) * .6), .1), 0), (coins(r, 24, .5, 2200, 6000), .3, .4)), .8, .2, r)
    if f == "boy-bakal": return reverb(mix((metal(r, 196, 1.2), 0, .9), (metal(r, 294, 1.0), .15, .6), (impact(r, .6, .8), 0), (sizzle(r, .6, .5), .1, .5)), .7, .15, r)
    if f == "marites": return reverb(mix((whisper(r, .5, .8), 0), (seq(["A5", "D6", "F6"], lambda q: bell(q, .5, 1.5, r, 2.0), .1), 0), (hp(noise(.012, r), 4000) * env(.012, 0, .002), .45, .7)), .6, .15, r)
    if f == "lola-volta": return reverb(mix((whine(r, .5, 250, 1600, 1.5) * .7, 0), (horn(r, .35, 392), .45, .8), (horn(r, .45, 523), .75, .7)), .6, .12, r)
    if f == "promptita": return reverb(mix((seq(["D5", "A5", "D6", "F6"], lambda q: glitch(r, bell(q, .5, 3, r, 1.41), .3), .09), 0), (crackle(.3, 1000, r, .001, 4000), .3, .4)), .6, .15, r)
    if f == "tomas-tagay": return reverb(mix((formant_voice((600, 1600), .5, [(300, 7, 1), (2300, 9, .9), (3000, 10, .5)], r) * env(.5, .05, .8) * .7, 0), (modal([2500, 3900, 6000], [.3, .2, .1], [1, .6, .3], .6, r), .35, .8), (m_tomas(r, .6), .0, .6)), .6, .15, r)
    if f == "hoardencia": return reverb(mix((cloth(r, .3, 1200, 7000), 0, .6), (seq(["D5", "F5", "A5"], lambda q: pluck(q, .4), .12), 0), (m_hoard(r, .6), .35, .8)), .6, .15, r)
    return reverb(mix((impact(r, .75, .7), 0), (sweep(.7, 80, 45, 1, .3) * .8, 0), (coins(r, 20, .6), .1, .4), (m_bulsa(r, .9), .0, .9), (seq(["D5", "A5"], lambda q: bell(q, .7, 1.5, r), .12), 0)), .8, .15, r)


# ----------------------------------------------------------------- ambience (stereo, seamless 10 s)
AL = 10.0


def wrapfold(x, L):
    """fold tail onto head with equal-power crossfade => seamless loop (for noise beds)."""
    n = N(L)
    X = len(x) - n
    out = x[:n].copy()
    fi = np.sin(np.linspace(0, np.pi / 2, X)); fo = np.cos(np.linspace(0, np.pi / 2, X))
    out[:X] = out[:X] * fi + x[n:n + X] * fo
    return out


def bed(r, lo, hi, tau_lfo=0.15, depth=0.3, o=2):
    n = N(AL + 1.5)
    x = bp(r.standard_normal(n), lo, hi, o)
    m = lp(r.standard_normal(n), tau_lfo, 1); m = m / (np.std(m) + 1e-9)
    return wrapfold(x * (1 + depth * m), AL)


def hum(f, harm, amps, r):
    k = tt(AL)
    f = round(f * AL) / AL  # integer cycles => seamless
    return sum(a * np.sin(2 * np.pi * f * (h + 1) * k + r.uniform(0, 6)) for h, a in zip(range(harm), amps))


def event_wrap(buf, ev, at, g):
    """add event at `at` seconds, wrapping tail past the loop end."""
    i = int(at * SR)
    n = len(buf)
    for j in range(0, len(ev), n):
        pass
    idx = (i + np.arange(len(ev))) % n
    np.add.at(buf, idx, ev * g)


def pan(m, p):
    a = (p + 1) * np.pi / 4
    return np.stack([m * np.cos(a), m * np.sin(a)], 1)


def distant(ev, dist):
    return lp(ev, 4000 - 2500 * dist, 1) * (1 - .6 * dist)


def car_horn(r, f=420, d=.35):
    t = tt(d)
    return lp(np.sign(np.sin(2 * np.pi * f * t)) + np.sign(np.sin(2 * np.pi * f * 1.19 * t)), 1500, 2) * env(d, .02, d, .05) * .3


def tricycle(r, d=2.0):
    ph = ramp(d, 90, 70)
    e = np.sin(np.pi * np.arange(N(d)) / N(d)) ** 2
    pops = (np.sin(2 * np.pi * 22 * tt(d)) > .6) * 1.0
    return (lp(sat(np.sin(ph) + .5 * np.sin(2 * ph), 2), 700, 1) * (0.6 + 0.4 * pops) + bp(noise(d, r), 200, 1000) * .2) * e * .35


def dog(r, d=.35):
    return (formant_voice((420, 300), d, [(700, 8, 1), (1200, 8, .7)], r, .1, 0, 0) * env(d, .01, .1) * 1.0)


def jeep_horn(r):
    return car_horn(r, 330, .6) * .8


def radio(r, n=None):
    """sari-sari radio murmur: syllabic noise-modulated formants (no words)."""
    x = noise(AL + 1.5, r)
    mod = lp(r.standard_normal(len(x)), 5, 1); mod = np.clip(mod / np.std(mod) * .8 + .5, 0, 2)
    y = (reson(x, 500, 5) + reson(x, 1400, 6) * .7 + reson(x, 2400, 6) * .3) * mod
    return wrapfold(bp(y, 300, 3200), AL) * .8


def fan(r):
    k = tt(AL)
    return (hum(60, 3, [.5, .25, .15], r) * (1 + .08 * np.sin(2 * np.pi * 2 * k)) + bed(r, 200, 1500, .3, .1) * .6) * .5


def ship(r):
    t = tt(2.4)
    x = np.sign(np.sin(2 * np.pi * 98 * t)) + np.sign(np.sin(2 * np.pi * 123 * t)) * .8 + np.sin(2 * np.pi * 196 * t) * .5
    return lp(x, 700, 2) * np.minimum(1, t / .25) * np.exp(-np.maximum(0, t - 1.2) * 1.8) * .35


def gull(r):
    a = formant_voice((1500, 2100), .3, [(900, 8, 1), (2200, 10, .8), (3300, 10, .4)], r, .02, 9, .04) * env(.3, .04, .2)
    b = formant_voice((2100, 1300), .4, [(800, 8, 1), (2000, 10, .8)], r, .02, 7, .03) * env(.4, .05, .25)
    return mix((a, 0), (b, .28, .8)) * .5


def idle(r, f):
    k = tt(AL); f = round(f * AL) / AL
    pulse = 1 + .5 * np.sin(2 * np.pi * round(f / 2 * AL) / AL * k)
    x = (np.sin(2 * np.pi * f * k) + .6 * np.sin(4 * np.pi * f * k + 1) + .3 * np.sin(6 * np.pi * f * k + 2)) * pulse
    return lp(sat(x * .6, 2), 500, 2) * .4


def drip(r):
    if r.random() < .5:
        return S(hp(noise(.004, r), 3000) * env(.004, 0, .001) * .5, sweep(.08, 1200, 2600, -2, .03) * .35)
    return S(hp(noise(.01, r), 2000) * env(.01, 0, .002) * .4, metal(r, 1100, .08, .4) * .4)


def rattle(r, n, base, d):
    return mix(*[(metal(r, base * r.uniform(.9, 1.15), d, .5), .05 * i + r.uniform(0, .03), (1 - i / n) * .8) for i in range(n)])


def trainrum(r):
    k = tt(AL)
    sw = np.exp(-((k - 6.5) ** 2) / (2 * 1.2 ** 2))
    x = lp(r.standard_normal(len(k)), 90, 2) * 3 * sw
    cl = (np.sin(2 * np.pi * 7 * k) > .92) * sw
    x += lp(cl.astype(float), 300, 1) * .8
    return x * .5


def band(r):
    n = N(AL); out = np.zeros(n)
    kick = sweep(.2, 95, 45, 3, .07); sn = bp(noise(.15, r), 300, 1800) * env(.15, .001, .04)
    for i in range(20):
        t0 = i * .5
        event_wrap(out, kick, t0, 1.0)
        if i % 2: event_wrap(out, sn, t0, .6)
        nt = [73.4, 73.4, 87.3, 98.0][i % 4] * (1 if i % 8 < 4 else .89)
        event_wrap(out, sat(pluck(nt, .45, .3), 2), t0 + .25, .5)
    return lp(out, 330, 2) * .5


def glassclink(r):
    f = r.uniform(2500, 4200)
    return modal([f, f * 1.6, f * 2.7], [.15, .1, .06], [1, .5, .3], .3, r) * .5


def moto(r):
    d = 2.2; ph = ramp(d, 70, 150, 1)
    e = np.sin(np.pi * np.arange(N(d)) / N(d)) ** 2
    return lp(sat(np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph), 2), 1500, 1) * e * .3


def ambience(id, r):
    L = N(AL)
    S = np.zeros((L, 2))
    def add(mono, p=0.0, g=1.0):
        S[:] += pan(mono[:L] if len(mono) >= L else pad(mono, AL)[:L], p) * g
    def ev(fn, times, pans, g, dist=0.5):
        for t0, p in zip(times, pans):
            b = np.zeros(L); e = distant(fn(), dist); event_wrap(b, e, t0, g * r.uniform(.7, 1)); add(b, p)
    rnd = lambda n: np.sort(r.uniform(0, AL, n))
    if id == "amb.street":
        add(bed(r, 80, 600, .2, .4), -.3, 1.0); add(bed(r, 800, 4000, .3, .5), .3, .12)
        ev(lambda: tricycle(r, 2.2), [1.5, 6.8], [-.7, .6], .9, .5)
        ev(lambda: jeep_horn(r), [4.2], [.5], .6, .7); ev(lambda: car_horn(r, 520, .2), [8.6], [-.4], .5, .8)
        ev(lambda: dog(r), [2.9, 3.4, 7.6], [.8, .8, -.8], .35, .9)
        add(fan(r), -.8, .25)
    elif id == "amb.barangay":
        add(bed(r, 100, 500, .2, .3), 0, .7)
        add(hp(crackle(AL, 120, r, .003, 800), 600) * .6, .4, .6)
        add(bed(r, 4000, 9000, .5, .8) * .25, -.3, .6)  # barbecue sizzle
        add(radio(r), -.6, .22); add(fan(r), .8, .2)
        ev(lambda: tricycle(r, 2.0), [5.5], [-.8], .7, .6); ev(lambda: dog(r), [1.7, 8.1], [.7, -.5], .35, .9)
        ev(lambda: coin(r, 3000, .2) * .15, [3.2], [.2], 1, .2)
    elif id == "amb.night":
        k = tt(AL); cr = np.zeros(L)
        for fq, g, p in [(4200, .5, -.6), (4600, .4, .5), (3900, .35, 0)]:
            fq2 = round(fq / 20) * 20
            rate = round(r.uniform(14, 18) * AL) / AL
            pulses = (np.sin(2 * np.pi * rate * k) > .4) * (np.sin(2 * np.pi * (rate / 5) * k) > -.2)
            ch = np.sin(2 * np.pi * (round(fq2 * AL) / AL) * k) * lp(pulses.astype(float), 150, 1) * g * .35
            add(ch, p)
        add(bed(r, 60, 400, .1, .3), 0, .35); ev(lambda: dog(r), [3.0, 3.5], [.8, .8], .3, .95); ev(lambda: tricycle(r, 2.0), [7], [-.8], .4, .8)
    elif id in ("amb.hall", "amb.bpo"):
        add(hum(120 if id == "amb.hall" else 100, 6, [.5, .3, .2, .1, .08, .05], r), 0, .5 if id == "amb.hall" else .35)
        add(hum(60, 4, [.4, .2, .1, .05], r), -.2, .3)
        add(bed(r, 150, 900, .1, .15), 0, .6); add(bed(r, 2500, 8000, .1, .15), 0, .06)
        if id == "amb.bpo":
            for t0 in rnd(18):
                e = hp(noise(.008, r), 2000) * env(.008, 0, .002); b = np.zeros(L); event_wrap(b, e, t0, r.uniform(.05, .2)); add(b, r.uniform(-.8, .8))
            ev(lambda: fm(P["A5"], 2, 1.5, .25, .05, .1) * .2, [3.3, 7.9], [-.5, .6], .3, .7)
        else:
            ev(lambda: lp(impact(r, .3, .3), 600) * .4, [6.0], [.5], .4, .8)
    elif id == "amb.malacanang":
        add(bed(r, 300, 2500, .1, .5), 0, .35); add(bed(r, 3000, 9000, .2, .6), -.4, .12); add(bed(r, 60, 300, .08, .3), 0, .3)
        for t0, p in [(1.8, -.6), (4.6, .7), (7.5, -.2)]:
            e = (whoosh(1.2, 2000, 7000, r, .5) * .3); b = np.zeros(L); event_wrap(b, e, t0, 1); add(b, p)  # leaf gust
        ev(lambda: pluck(P["A5"], 1.2, .3) * .12, [2.5, 6.2], [.4, -.4], 1, .7)  # distant chime-ish
        ev(lambda: np.array(fm(P["D5"], 2.0, 1.2, 1.0, .2, .4)) * .05, [8.2], [0], 1, .8)
    elif id == "amb.kanto":
        add(bed(r, 80, 700, .25, .5), 0, 1.0); add(bed(r, 900, 4500, .4, .5), .2, .12)
        add(radio(r), .7, .22)
        for t0, p, f in [(1.0, -.7, 380), (3.7, .6, 480), (5.6, -.4, 330), (8.3, .7, 520)]:
            b = np.zeros(L); event_wrap(b, distant(car_horn(r, f, .3 if f > 400 else .5), .5), t0, .8); add(b, p)
        ev(lambda: tricycle(r, 2.4), [2.2, 6.4], [-.8, .8], .9, .4); ev(lambda: dog(r), [4.4, 9.0], [.7, -.7], .3, .8)
        ev(lambda: coin(r, 3100, .25) * .2, [7.2], [.1], 1, .3)
    elif id == "amb.manila_bay":
        k = tt(AL)
        for n_, ph_, p_, g_ in [(2, 0, -.5, 1.0), (2, 1.7, .5, .8), (3, .6, 0, .5)]:
            sw = (0.5 + 0.5 * np.sin(2 * np.pi * n_ * k / AL + ph_)) ** 2.5
            wv = (bed(r, 150, 1800, .1, .2) * .8 + bed(r, 3000, 9000, .1, .2) * .25 * sw) * sw * g_ * 1.4
            add(wv, p_, .8)
        add(bed(r, 400, 2500, .25, .6), 0, .18)
        add(bed(r, 60, 400, .15, .3), .3, .5)
        add(radio(r), -.7, .1)
        b = np.zeros(L); event_wrap(b, distant(ship(r), .8), 3.2, .9); add(b, -.6)
        for t0, p in [(1.4, .7), (6.8, -.4), (7.2, -.4)]:
            b = np.zeros(L); event_wrap(b, distant(gull(r), .6), t0, .8); add(b, p)
        ev(lambda: car_horn(r, 480, .2), [8.8], [.5], .4, .8)
    elif id == "amb.monumento":
        add(bed(r, 60, 450, .2, .35), 0, .9)
        for p_, f_ in [(-.6, 38), (.5, 44)]:
            add(idle(r, f_), p_, .7)
        ev(lambda: tricycle(r, 2.4), [2.0, 7.4], [-.8, .8], 1.0, .35)
        ev(lambda: jeep_horn(r), [4.6], [.3], .6, .7); ev(lambda: car_horn(r, 400, .25), [9.0], [-.5], .4, .8)
        add(radio(r), .2, .14)
        add(bed(r, 3500, 9000, .3, .8), 0, .05)
        for t0 in rnd(14):
            p_ = r.uniform(-.9, .9); b = np.zeros(L); event_wrap(b, drip(r), t0, r.uniform(.15, .5)); add(b, p_)
        for t0 in [3.1, 8.0]:
            b = np.zeros(L); event_wrap(b, rattle(r, 5, 400, .6) * .5, t0, .5); add(b, r.uniform(-.7, .7))
        add(trainrum(r), 0, .6)
    elif id == "amb.cubao":
        add(bed(r, 100, 600, .2, .3), 0, .5)
        add(radio(r), -.5, .35); add(radio(r), .6, .3)
        add(bed(r, 800, 3500, .4, .6), .3, .07)
        add(band(r), 0, 1.0)
        for t0 in rnd(7):
            b = np.zeros(L); event_wrap(b, glassclink(r), t0, r.uniform(.15, .45)); add(b, r.uniform(-.8, .8))
        ev(lambda: moto(r), [2.6, 7.7], [-.8, .8], .8, .5)
        ev(lambda: lp(impact(r, .2, .3, sub=False), 900) * .4, [5.0], [.5], .5, .6)
    return S


for _id in ["street", "barangay", "night", "hall", "malacanang", "bpo", "kanto", "manila_bay", "monumento", "cubao"]:
    reg(f"amb.{_id}", None, bus="ambience", pri=5, voices=1, cd=0, gain=-10, pitch=(0, 0), peak=-6.0,
        layers=("bed", "events"), usage=f"{_id} ambience loop (seamless {int(AL)} s, stereo)", stereo=True)


def reg_stage():
    A = dict(bus="ambience", voices=2, pri=20, cd=400, gain=-4, pitch=(-50, 50), peak=-5.0)
    def sp(name, fn, v=1, usage="", pri=20):
        reg("stage." + name, fn, v, usage=usage, layers=("texture",), **{**A, "pri": pri})
    ev_ = lambda d: np.sin(np.pi * np.arange(N(d)) / N(d))
    sp("ship_horn", lambda r, v: reverb(ship(r)[:N(1.4)] * (1 + .1 * v), .8, .25, r, .3), 2, "distant ship horn")
    sp("birds", lambda r, v: mix(*[(formant_voice((2600 + 400 * i + 150 * v, 3400), .08, [(2800, 10, 1), (4200, 10, .5)], r, .01, 0, 0) * env(.08, .005, .03), .1 * i, .8) for i in range(5)]), 2, "birds scatter")
    sp("splash_seawall", lambda r, v: mix((lp(noise(.7, r), 3500) * env(.7, .01, .2), 0, 1), (sweep(.25, 120, 60, 2, .08), 0, .7), (hp(noise(.8, r), 4500) * env(.8, .03, .25), .02, .4), *[(drip(r), .15 + .09 * i + .03 * v, .5) for i in range(7)]), 2, "wave slaps seawall")
    sp("leaves", lambda r, v: mix((whoosh(.9, 1500, 7000, r, .35), 0, .6), (crackle(.9, 700, r, .002, 2500) * env(.9, .1, .35), 0, .9)), 2, "leaf rustle burst")
    sp("crowd_gasp", lambda r, v: mix(*[(whisper(r, .6 + .1 * i, .6, i), .03 * i, .7) for i in range(6)]), 2, "crowd gasp (inhale)")
    sp("crowd_cheer", lambda r, v: reverb(mix(*[(formant_voice((r.uniform(260, 480), r.uniform(300, 520)), 1.2, [(700, 8, 1), (1100, 9, .7), (2500, 12, .3)], r, .08) * env(1.2, .15, .5), r.uniform(0, .25), .35) for _ in range(12)], *[(hp(noise(.01, r), 2000) * env(.01, 0, .003), r.uniform(.2, 1.1), .3) for _ in range(14)]), .6, .2, r), 2, "crowd cheer")
    sp("jeepney_pass", lambda r, v: mix((lp(sat(sum(np.sin(ramp(1.4, 110 + 15 * v, 70 + 6 * v) * h) / h for h in (1, 2, 3)), 2), 700) * ev_(1.4) ** 1.5 * .8, 0), (bp(noise(1.4, r), 400, 2500) * ev_(1.4) ** 2 * .15, 0), (jeep_horn(r)[:N(.4)] * .35, .5)), 2, "jeepney passes by", 22)
    sp("horn_far", lambda r, v: reverb(distant(car_horn(r, 430 + 60 * v, .4), .8), .7, .3, r), 2, "distant car horn")
    sp("train_far", lambda r, v: mix((lp(noise(1.5, r), 100, 2) * 3 * ev_(1.5) ** 1.3, 0), *[(lp(impact(r, .1, .3, sub=False), 400), .2 * i + .1, .3) for i in range(6)]), 1, "distant train rumble")
    sp("puddle", lambda r, v: mix((lp(noise(.3, r), 2500) * env(.3, .004, .06), 0, .8), (sweep(.12, 400, 1400, -2, .04), .03, .5), *[(drip(r), .1 + .08 * i, .5) for i in range(4)]), 2, "puddle splash")
    sp("sign_rattle", lambda r, v: rattle(r, 8, 900 + 100 * v, .25), 2, "metal sign rattles")
    sp("barrier_rattle", lambda r, v: rattle(r, 10, 450 + 60 * v, .35), 2, "barrier rattles")
    sp("paper_blow", lambda r, v: mix((whoosh(.8, 1200, 7000, r, .3), 0, .4), (cloth(r, .5, 3000, 9000) * (0.4 + 0.6 * (np.sin(np.linspace(0, 2 * np.pi * 14, N(.5))) > 0)), .05, .8)), 2, "loose paper blown")
    sp("bottles_rattle", lambda r, v: mix(*[(glassclink(r), .06 * i + r.uniform(0, .03), 1 - .08 * i) for i in range(9)]), 2, "bottles rattle")
    sp("neon_buzz", lambda r, v: S(sat(np.sin(2 * np.pi * 100 * tt(1.1)) + .5 * np.sin(2 * np.pi * 200 * tt(1.1)) + .3 * np.sin(2 * np.pi * 300 * tt(1.1)), 3) * (0.6 + 0.4 * (r.random(N(1.1) // 800 + 1).repeat(800)[:N(1.1)] > .3)) * env(1.1, .02, 1.2) * .5, crackle(1.1, 300, r, .001, 3000) * .6), 1, "neon sign buzz")
    sp("poster_flutter", lambda r, v: cloth(r, .8, 1500, 8000) * (0.4 + 0.6 * (np.sin(np.linspace(0, 2 * np.pi * 24, N(.8))) > 0)) * env(.8, .1, .4) * 2, 2, "poster flutters")
    sp("amp_thump", lambda r, v: mix((sweep(.4, 85 + 14 * v, 45 + 5 * v, 2, .15), 0), (lp(noise(.2, r), 300) * env(.2, .001, .04), 0, .7), (sweep(.5, 50, 50, 0, .3), 0, .2)), 2, "amp thump through wall")


# ----------------------------------------------------------------- render pipeline
MAXD = {}


def seed(id, v):
    return zlib.crc32(id.encode()) + v * 7919


def encode(arr, path, stereo):
    ch = 2 if stereo else 1
    p = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-",
                        "-c:a", "libopus", "-b:a", "96k" if stereo else "64k", "-application", "audio", path],
                       input=np.ascontiguousarray(arr, dtype="<f4").tobytes(), capture_output=True)
    if p.returncode:
        raise RuntimeError(p.stderr.decode())


def render_one(id, v, spec):
    r = np.random.default_rng(seed(id, v))
    if spec["stereo"]:
        S = ambience(id, r)
        # per-channel finish (shared gain so stereo image stays intact)
        m = max(np.max(np.abs(S)), 1e-9)
        S = S / m * 10 ** (spec["peak"] / 20)
        x = S.astype(np.float32)  # loop: no edge fades (must be seamless)
        dur = len(x) / SR
    else:
        x = np.asarray(spec["fn"](r, v), dtype=np.float64)
        if np.isnan(x).any(): raise ValueError(f"NaN in {id}")
        cap = 3.0 if (id.startswith("m.") and MAXD.get(id) == "super") or id in ("ko.final", "ko.double", "super.impact") else 1.6 if id.startswith("m.") else 1.5 if id.startswith("stage.") else 2.0
        if len(x) > N(cap):  # contract length caps; long fade so the cut is inaudible
            x = x[:N(cap)]; nf = N(.25); x[-nf:] *= np.linspace(1, 0, nf) ** 2
        x = finish(x, min(spec["peak"], -2.3))
        dur = len(x) / SR
    nm = f"{id}.{v + 1}.ogg" if spec["v"] > 1 else f"{id}.ogg"
    path = os.path.join(OUT, nm)
    for _ in range(3):  # codec overshoot guard: decode, and trim gain if decoded peak > -1.2 dBFS
        encode(x, path, spec["stereo"])
        d = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(SR), "-"], capture_output=True).stdout, "<f4")
        pk = peak_db(d)
        if pk <= -1.2: break
        x = (x * 10 ** ((-1.5 - pk) / 20)).astype(np.float32)
    return id, v, nm, dur, x


def main():
    reg_generic(); reg_fighters(); reg_radial(); reg_stage()
    for f in FIGHTERS:
        for mv in parse_moves(f):
            if mv['cat'] == 'Super': MAXD[f"m.{f}.{mv['id']}"] = 'super'
    prefixes = sys.argv[1:]
    os.makedirs(OUT, exist_ok=True)
    jobs = [(i, v, s) for i, s in REG.items() if not prefixes or any(i.startswith(p) for p in prefixes) for v in range(s["v"])]
    stats = {}
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
        def safe(j):
            try: return render_one(*j)
            except Exception as e:
                import traceback; return (j[0], j[1], None, repr(e) + traceback.format_exc().splitlines()[-3], None)
        errs = []
        for id, v, nm, dur, x in ex.map(safe, jobs):
            if nm is None: errs.append((id, dur)); continue
            stats.setdefault(id, []).append((nm, dur, x))
        for e in errs: print("ERR", e[0], e[1][:300])
    mp = os.path.join(OUT, "sfx.manifest.json")
    man = json.load(open(mp)) if os.path.exists(mp) else {"version": 1, "sounds": {}}
    if not prefixes: man["sounds"] = {k: s for k, s in man["sounds"].items() if "recording" in s["layers"]}   # recorded sounds are not ours to rebuild
    for id, lst in sorted(stats.items()):
        s = REG[id]
        lst.sort()
        man["sounds"][id] = dict(files=[f"sfx/{n}" for n, _, _ in lst], bus=s["bus"], priority=s["pri"], voices=s["voices"], cooldownMs=s["cd"],
                                 gainDb=s["gain"], pitchCents=s["pitch"], duration=round(max(d for _, d, _ in lst), 3), layers=s["layers"],
                                 source="original synthesis, tools/audio/render_sfx.py", license="original work for REVOLUSYON (project-owned)",
                                 usage=s["usage"], replace="drop a file with the same name into public/audio/sfx",
                                 **({"loop": True} if s["stereo"] else {}))
    man["sounds"] = dict(sorted(man["sounds"].items()))
    json.dump(man, open(mp, "w"), indent=1)
    if os.environ.get("SFX_STATS"):
        for id, lst in sorted(stats.items()):
            x = lst[0][2]
            if x.ndim > 1: x = x.mean(1)
            print(f"{id:34s} n={len(lst)} dur={lst[0][1]:.2f} pk={peak_db(x):6.1f} rms={20*np.log10(np.sqrt(np.mean(x**2))+1e-9):6.1f} cen={centroid(x):6.0f} lo={band_energy(x,20,200):.2f}")
    print(f"rendered {len(jobs)} files / {len(stats)} ids")


if __name__ == "__main__":
    main()
