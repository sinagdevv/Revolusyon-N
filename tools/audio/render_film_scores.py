"""Scores for the films of the supers (src/battle/ult). `python tools/audio/render_film_scores.py [fighter ...]`
Each is one piece, written to the cuts of its film: every section is stretched so its beats land on the film's own hits. When a cut in a film
moves, change the matching time here and render again. Writes public/audio/music/film.<fighter>.ogg and `scores` in music.manifest.json."""
import json, sys
from multiprocessing import Pool
import numpy as np
import music_dsp as D
from music_dsp import *
from music_out import OUT, LIC, encode, sw, wobble_bass, fz

SRC = 'original synthesis, tools/audio/render_film_scores.py'
TAIL = 1.3  # rings on under the cut back to the fight
CHORD = {'Dm': (38, [62, 65, 69]), 'Bb': (34, [58, 62, 65]), 'C': (36, [60, 64, 67]), 'Gm': (43, [58, 62, 67]), 'F': (41, [60, 65, 69]), 'A': (33, [61, 64, 69]),
         'Edim': (40, [58, 64, 67]), 'Eb': (39, [58, 63, 67]), 'D5': (38, [62, 69, 74])}


# ---------------------------------------------------------------- players the soundtrack did not have yet
def shape(n, a, r):
    e = np.ones(n); na = max(1, min(n, int(a * SR))); nr = max(1, min(n, int(r * SR)))
    e[:na] = np.sin(np.linspace(0, np.pi / 2, na)); e[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)); return e


def strings(f, dur, vel=1, att=.12, rel=.25, cut=2600, trem=0.0, grow=0.0):
    n = int((dur + rel) * SR); t = tt(n); out = np.zeros((2, n))
    for k in range(6):
        vib = 1 + .0028 * np.sin(2 * np.pi * (5.1 + .13 * k) * t + k) * np.clip(t / .3, 0, 1)
        out[k % 2] += saw(f * (1 + (k - 2.5) * .0021) * vib, n, k * .17)
    e = shape(n, att, rel) * (1 if not grow else 1 - grow + grow * np.clip(t / dur, 0, 1) ** 1.5)
    if trem: e = e * (1 - .55 * (.5 + .5 * np.sin(2 * np.pi * trem * t)) ** 2)
    return hp(lp(out, cut), 110) * e * vel * .16


def spicc(f, vel=1, cut=3800):
    n = int(.32 * SR); t = tt(n); x = sum(saw(f * (1 + d), n, i * .3) for i, d in enumerate((-.003, 0, .0035))) / 3
    return fade(lp(x, cut) * np.exp(-t / .085) + bp(noise(n), 1500, 5000) * np.exp(-t / .008) * .25, .03) * vel * .55


def choir(f, dur, vel=1, att=.25, rel=.5, grow=0.0):
    n = int((dur + rel) * SR); t = tt(n); out = np.zeros((2, n))
    for k in range(6): out[k % 2] += saw(f * (1 + (k - 2.5) * .0032) * (1 + .004 * np.sin(2 * np.pi * (4.6 + .2 * k) * t + 2 * k)), n, k * .21)
    v = bp(out, 560, 860) + .55 * bp(out, 1000, 1350) + .16 * bp(out, 2500, 3100) + .25 * lp(out, 400)
    return v * shape(n, att, rel) * (1 if not grow else 1 - grow + grow * np.clip(t / dur, 0, 1) ** 1.6) * vel * .3


def taiko(vel=1, f=62):
    n = int(.9 * SR); t = tt(n); y = np.sin(2 * np.pi * np.cumsum(f + 55 * np.exp(-t / .03)) / SR) * np.exp(-t / .2) + lp(noise(n), 700) * np.exp(-t / .03) * .7
    return fade(np.tanh(1.5 * y) * vel * .8, .05)


def boom(vel=1, dur=1.5):
    n = int(dur * SR); t = tt(n); y = np.sin(2 * np.pi * np.cumsum(33 + 60 * np.exp(-t / .09)) / SR) * np.exp(-t / (dur * .3)) + lp(noise(n), 300) * np.exp(-t / .12) * .5
    return fade(np.tanh(1.8 * y) * vel * .85, .1)


def anvil(vel=1, f=523):
    n = int(.9 * SR); t = tt(n); y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for r, a, d in ((1, .5, .22), (2.76, .8, .16), (5.4, .5, .08), (8.93, .3, .04)))
    return fade((y + hp(noise(n), 4000) * np.exp(-t / .004) * .6) * vel * .35, .05)


def riser(dur, vel=1, f0=300, f1=7000):
    n = int(dur * SR); g = np.linspace(0, 1, n) ** 2.4; return fade(sw(n, f0, f1) * g * vel * .22, .006)


def whistle(notes, vel=1):
    """notes: (seconds, midi, seconds); one breath, sliding between them"""
    end = max(a + d for a, _, d in notes); n = int((end + .15) * SR); t = tt(n); m = np.interp(t, *zip(*[p for a, k, d in notes for p in ((a + .035, k), (a + d, k))]))
    y = np.sin(2 * np.pi * np.cumsum(mtof(m) * (1 + .006 * np.sin(2 * np.pi * 5.6 * t))) / SR) + .03 * bp(noise(n), 1500, 4000)
    return y * shape(n, .05, .16) * vel * .3


def organ(f, dur, vel=1):
    n = int((dur + .12) * SR); t = tt(n); y = sum(a * np.sin(2 * np.pi * f * h * t + h) for h, a in ((.5, .5), (1, 1), (2, .7), (3, .4), (4, .45), (6, .2), (8, .25)))
    return y * shape(n, .03, .12) * vel * .13


def epiano(f, dur, vel=1):
    n = int((dur + .3) * SR); t = tt(n); y = np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t / .25) * np.sin(2 * np.pi * f * t) + .5 * np.exp(-t / .05) * np.sin(2 * np.pi * f * 14 * t))
    return y * np.exp(-t / .9) * shape(n, .003, .25) * vel * .32


# ---------------------------------------------------------------- the page a score is written on
class Page:
    """anchors: (second in the film, beat). Between two of them the tempo is whatever makes both true."""
    def __init__(s, length, anchors):
        s.length = length; s.n = int((length + TAIL) * SR); s.sec, s.beat = map(np.array, zip(*anchors)); s.band, s.kit, s.dry = (Mix(s.n, wrap=False) for _ in range(3))

    def T(s, b):
        i = int(np.clip(np.searchsorted(s.beat, b, 'right') - 1, 0, len(s.beat) - 2)); return float(s.sec[i] + (b - s.beat[i]) * (s.sec[i + 1] - s.sec[i]) / (s.beat[i + 1] - s.beat[i]))

    def on(s, t, x, pan=0., g=1., to='band'): getattr(s, to).add(int(max(0, t) * SR), x, pan, g)
    def hit(s, t, x, pan=0., g=1.): s.on(t, x, pan, g, 'kit')
    def d(s, b, k): return s.T(b + k) - s.T(b)

    def chord(s, name, t, dur, vel=1, how='strings', up=0, **k):
        root, up3 = CHORD[name]
        if how in ('strings', 'full'):
            for i, m in enumerate(up3): s.on(t, strings(fz(m + up), dur, vel * .8, **k), g=1)
            s.on(t, strings(fz(root + 12), dur, vel, cut=1100, **{a: b for a, b in k.items() if a != 'cut'})); s.on(t, strings(fz(root), dur, vel * .9, cut=700, **{a: b for a, b in k.items() if a != 'cut'}))
        if how in ('choir', 'full'):
            for m in up3: s.on(t, choir(fz(m + up), dur, vel * .7, att=k.get('att', .2), grow=k.get('grow', 0)))
        if how == 'brass':
            for i, m in enumerate([root + 12, root + 19] + [m + up for m in up3]): s.on(t, brass(fz(m), dur, vel * (.75 if i < 2 else .5), 1900 if i < 2 else 2500), -.4 + .2 * i)

    def finale(s, hero, name, lead='brass', drums='rock', vel=1.0):
        """every score ends on the same few notes: Bb and C on the way in, D minor the moment the name of the move lands, then the theme climbs to A"""
        mid = (hero + name) / 2; q = (name - hero) / 2; b = (s.length - name) / 3.2
        for c, t, d, m in (('Bb', hero, q, 74), ('C', mid, q, 76)):
            s.chord(c, t, d * .92, .8 * vel, 'brass'); s.chord(c, t, d, .7 * vel, att=.03, rel=.1); s.hit(t, taiko(.9)); s.hit(t, kick(.9)); tune(s, lead, t, m, d * .9, .8 * vel)
        s.hit(name - .32, riser(.32, .8, 900, 9000)); s.hit(name, boom(1)); s.hit(name, crash(.9, 1.4), -.2); s.hit(name, taiko(1.1)); s.hit(name, gong(fz(50), .8, 2.5), .2)
        end = s.length + .25 - name; s.chord('Dm', name, end, .95 * vel, 'full', att=.03, rel=.8); s.chord('Dm', name, b * .7, .95 * vel, 'brass'); s.chord('Dm', name + 2 * b, end - 2 * b, .7 * vel, 'brass')
        for t, m, d in ((0, 74, .7), (.75, 77, .7), (1.5, 79, .45), (2, 81, 1.4)): tune(s, lead, name + t * b, m, d * b, vel)
        R = [38, 38, 41, 43, 45, 45, 38]
        for i in range(7): s.on(name + i * b / 2, bass_pl(fz(R[i] - (12 if R[i] > 43 else 0)), b * .45, .75 * vel, 1.2, .8, 2.5), g=.9, to='dry')
        if drums == 'march':
            for i in range(13):
                s.hit(name + i * b / 4, snare(.75 if i % 4 == 0 else .3 + .08 * (i % 4), 200, .09), .1, .7)
                if i % 4 == 0: s.hit(name + i * b / 4, taiko(.8), -.1)
        else:
            for i in range(13):
                t = name + i * b / 4
                if i in (0, 3, 8, 11): s.hit(t, kick(.95), 0, .9)
                if i in (4, 12): s.hit(t, snare(1, 195, .16)); s.hit(t, clap(.7), 0, .6)
                if i % 2 == 0: s.hit(t, hat(.5), .25, .7)
        s.hit(name + 2 * b, crash(.5, .9), .3); s.hit(s.length + .02, taiko(.7), 0, .8)

    def render(s, target=-15.5):
        band = reverb(peq(s.band.d, 2600, .8, -3.0), 2.4, .34, seed=5, circular=False); kit = reverb(s.kit.d, 1.5, .16, seed=6, circular=False)
        d = hpf_c(np.pad(band * .9 + kit * .8 + s.dry.d * .75, ((0, 0), (0, SR))), 28)[:, :s.n]; f = int(.9 * SR); d[:, -f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 1.5
        d = d * glue_curve(d); L = int(s.length * SR)
        for _ in range(3): d = d * 10 ** ((target - lufs(d[:, :L])) / 20); d = d * limiter_curve(d, -1.5, circular=False)
        return d


def tune(s, who, t, m, d, vel=1.0):
    if who == 'brass': s.on(t, brass(fz(m), d, vel, 3000), .1); s.on(t, brass(fz(m - 12), d, vel * .8, 2200), -.15)
    elif who == 'guitar': s.on(t, guitar([fz(m - 12), fz(m - 5)], d, vel * .8, False, 7, 3000), 0, .8); s.on(t, brass(fz(m - 12), d, vel * .6, 2200), .2)
    elif who == 'gongs': s.on(t, gong(fz(m), vel * .8, 1.4), .25); s.on(t, ks(fz(m), d + .5, vel, .8, .2), -.25); s.on(t, brass(fz(m - 12), d, vel * .8, 2400))
    elif who == 'synth': s.on(t, synth_lead(fz(m), d, vel * .8, 3400), 0, .9); s.on(t, brass(fz(m - 12), d, vel * .7, 2400), .15)
    elif who == 'choir': s.on(t, choir(fz(m), d, vel * 1.1, .05, .3)); s.on(t, organ(fz(m), d, vel)); s.on(t, brass(fz(m - 12), d, vel * .6, 2200))
    elif who == 'videoke': s.on(t, synth_lead(fz(m), d, vel * .7, 2800)); s.on(t, epiano(fz(m + 12), d, vel * .7), .3); s.on(t, brass(fz(m - 12), d, vel * .5, 2000))
    elif who == 'bells': s.on(t, bell(fz(m + 12), d + .6, vel * .5, 3.9, 1.3), .3); s.on(t, brass(fz(m), d, vel * .8, 2800)); s.on(t, ks(fz(m), d + .4, vel * .8, .6, .15), -.3)


# ---------------------------------------------------------------- the eight
def suga():
    """casino suspense: a low pulse, the machine as a cathedral, reels that climb by half steps, one breath, then the payout"""
    p = Page(7.2, [(0, 0), (1.3, 2.5), (3.4, 6.5), (5.47, 10.5), (7.2, 13.8)])
    p.on(0, strings(fz(38), 1.25, .8, .4, .1, 900, 9, .6)); p.on(0, strings(fz(69), 1.25, .3, .5, .1, 2600, 11, .7), .3)
    for b, m in ((0, 38), (.75, 38), (1, 41), (1.75, 44), (2, 45)): p.on(p.T(b), ks(fz(m), .5, .8, .25, .4), -.1, 1, 'dry')
    p.hit(.7, riser(.6, .9))
    p.hit(1.3, boom(1)); p.hit(1.3, gong(fz(38), 1, 3), 0, 1.1); p.chord('Dm', 1.3, p.d(2.5, 2), .8, 'full', att=.25, grow=.4); p.chord('Bb', p.T(4.5), p.d(4.5, 1), .9, 'full', att=.05, grow=.3); p.chord('A', p.T(5.5), p.d(5.5, 1) * .92, 1, 'full', att=.05, grow=.4)
    for b, m in ((2.5, 50), (3.5, 53), (4.5, 58), (5.5, 57)): p.on(p.T(b), brass(fz(m), p.d(b, .9), .9, 1700)); p.on(p.T(b), brass(fz(m - 12), p.d(b, .9), .9, 1200)); p.hit(p.T(b), taiko(.9))
    for i in range(8): p.on(p.T(4.5 + i / 4), bell(fz([74, 77, 81, 86, 73, 76, 81, 85][i]), .4, .22), .4 if i % 2 else -.4)
    step = 0
    for i in range(int((4.8 - 3.4) / (p.d(6.5, .25))) + 1):
        t = p.T(6.5 + i / 4); u = [62, 65, 69, 74][i % 4] + i // 4; p.on(t, spicc(fz(u), .7 + .03 * i), -.35 + .7 * (i % 2)); p.on(t, spicc(fz(u - 12), .7), 0)
        if i % 2 == 0: p.on(t, bass_pl(fz(38 + i // 4), .16, .8, 1.3, .8, 3), 0, 1, 'dry')
        p.hit(t, snare(.12 + .03 * i, 210, .06), .1, .7); p.hit(t, hat(.35), -.3, .8)
    p.hit(3.72, taiko(.9)); p.hit(4.06, taiko(1)); p.on(4.8, strings(fz(81), .62, .35, .02, .03, 3200, 13, .8)); p.on(4.8, strings(fz(82), .62, .3, .02, .03, 3200, 12, .8), .2); p.hit(4.95, riser(.5, 1.1))
    p.hit(5.47, boom(.9)); p.hit(5.47, crash(1, 1.2)); p.finale(5.47, 5.9, 'bells')
    for i in range(10): p.on(5.95 + i * .11, bell(fz([86, 89, 93, 98, 93][i % 5]), .3, .16, 4.1, 1.1), -.5 + .1 * i)
    return p


def boy():
    """a worksite: anvils and muted guitar walking in step with him, one bar of air after the blow, then the walk away"""
    p = Page(7.35, [(0, 0), (1.5, 3.5), (3.23, 7.5), (4.2, 9.5), (5.35, 12), (7.35, 16.4)])
    p.on(0, strings(fz(38), 1.4, .8, .5, .1, 800, 0, .6)); p.on(0, whistle([(.05, 69, .4), (.5, 74, .55), (1.1, 72, .3)], .9), .2)
    for b in (0, 1, 2, 3): p.hit(p.T(b), anvil(.5 + .1 * b, 392), .4); p.hit(p.T(b), taiko(.5 + .1 * b), -.1)
    for k, t in enumerate((1.6, 2.07, 2.5)): p.hit(t, taiko(1)); p.hit(t, anvil(.7), .3); p.on(t, guitar([fz(38), fz(45), fz(50)], .3, 1, False, 9), 0, .9)
    for i in range(1, 16):
        t = p.T(3.5 + i / 4)
        if 1.62 < t < 3.05: p.on(t, guitar([fz(38), fz(45)], .1, .5 + .02 * i, True, 8), 0, .75); p.hit(t, hat(.3), .3, .7)
    p.on(2.5, brass(fz(50), .3, .9, 1700)); p.on(2.85, brass(fz(51), .33, 1, 2000)); p.on(2.6, strings(fz(63), .6, .7, .1, .02, 3000, 12, .7)); p.hit(2.65, riser(.56, 1.2))
    p.hit(3.23, boom(1.1)); p.hit(3.23, anvil(1.1, 330)); p.hit(3.23, crash(.8, .8))
    for i in range(6): t = 3.5 + i * .1167; p.on(t, guitar([fz(38 + i), fz(45 + i)], .1, .7 + .05 * i, True, 8), 0, .8); p.hit(t, taiko(.4 + .1 * i), -.3 + .1 * i); p.on(t, spicc(fz(62 + i), .7), .3)
    p.hit(4.2, boom(1.1)); p.hit(4.2, crash(1, 1.4), .2); p.chord('Gm', 4.2, .55, 1, 'full', att=.02); p.chord('A', 4.78, .52, 1, 'full', att=.02); p.chord('Gm', 4.2, .5, .8, 'brass'); p.chord('A', 4.78, .5, .9, 'brass')
    for t in (4.2, 4.57, 4.83, 5.07, 5.2): p.hit(t, taiko(1), -.2); p.hit(t, tom(.7, 100), .3)
    p.on(4.2, guitar([fz(43), fz(50)], .5, 1, False, 9), 0, .8); p.on(4.78, guitar([fz(45), fz(52)], .5, 1, False, 9), 0, .8)
    p.finale(5.36, 5.87, 'guitar')
    for i in range(3): p.hit(5.87 + i * .46, anvil(.6), .4)
    return p


def marites():
    """gossip on tiptoe: one plucked rumour, then two voices of it, then the street; the whole town answers"""
    p = Page(7.45, [(0, 0), (1.6, 4), (2.87, 7), (4.05, 10), (5.47, 13.5), (7.45, 18.4)])
    RUM = [(0, 62), (.5, 65), (.75, 64), (1, 62), (1.5, 69), (2, 68), (2.5, 65), (3, 62), (3.5, 61)]
    for b, m in RUM: p.on(p.T(b), ks(fz(m), .4, .9, .16, .3), -.25)
    for b in (0, 1, 2, 3): p.on(p.T(b), ks(fz([38, 45, 38, 45][b]), .4, .8, .2, .5), 0, 1, 'dry')
    p.on(.72, whistle([(0, 81, .16), (.2, 80, .3)], .5), .4)
    for v, (go, up, pan, vel) in enumerate(((4, 0, -.4, .9), (4.5, 12, .4, .7), (7, 7, -.6, .8), (7.25, 12, .6, .8), (7, 0, 0, 1))):
        for b, m in RUM:
            q = go + b * (.75 if go >= 7 else .8)
            if q < (7 if go < 7 else 10): t = p.T(q); p.on(t, ks(fz(m + up), .35, vel, .15, .25), pan); go >= 7 and p.on(t, spicc(fz(m + up), vel * .7), -pan)
    for i in range(24):
        t = p.T(4 + i / 4)
        if i % 2 == 0: p.on(t, ks(fz([38, 45, 41, 45][i // 2 % 4]), .35, .8, .2, .45), 0, 1, 'dry')
        p.hit(t, shaker(.3 + .02 * i), .3); i % 4 == 2 and p.hit(t, rim(.5), -.3); i >= 12 and i % 2 == 0 and p.hit(t, conga(.6, 235 if i % 4 else 330), .35)
    p.chord('Gm', 2.87, .55, .5, att=.1, grow=.5); p.chord('A', 3.45, .55, .7, att=.05, grow=.6); p.hit(3.5, riser(.53, .9))
    p.hit(4.05, taiko(1)); p.hit(4.05, gong(fz(50), .9, 1.6)); p.chord('Edim', 4.05, .5, .7, 'full', att=.02, trem=11); p.chord('A', 4.6, .8, 1, 'full', att=.1, grow=.6)
    for i in range(12): t = 4.6 + .8 * (i / 12); p.on(t, spicc(fz([57, 61, 64, 67, 69, 73, 76, 79, 81, 85, 88, 91][i]), .5 + .05 * i), -.5 + .09 * i); p.hit(t, snare(.15 + .05 * i, 210, .06), 0, .8)
    p.hit(4.6, riser(.85, 1.3)); p.hit(5.47, boom(1)); p.hit(5.47, crash(1, 1.2)); p.finale(5.47, 5.97, 'gongs')
    for i, m in enumerate((74, 77, 81, 77, 79, 77, 74, 72, 74, 77, 81, 86)): p.on(5.97 + i * .115, gong(fz(m), .35, .8), -.5 + .09 * i)
    return p


def lola():
    """a little harana for guitar, struck by lightning; what gets up is a robot hymn"""
    p = Page(7.25, [(0, 0), (1.25, 3), (2.3, 5.5), (3.4, 8), (5.2, 12), (7.25, 16.7)])
    for b, m in ((0, 50), (.5, 57), (1, 62), (1.5, 65), (2, 69), (2.5, 65)): p.on(p.T(b), ks(fz(m), 1.2, .9, .9, .4), -.2 + .08 * b)
    p.on(p.T(1), ks(fz(77), 1, .7, .8, .3), .3); p.on(p.T(2), ks(fz(76), 1, .7, .8, .3), .3); p.on(0, strings(fz(62), 1.2, .35, .5, .2, 1600))
    p.on(1.25, strings(fz(37), 1.0, .9, .1, .02, 900, 8, .7)); p.on(1.25, strings(fz(58), 1.0, .6, .2, .02, 2400, 12, .8)); p.on(1.7, strings(fz(63), .58, .7, .1, .02, 3000, 13, .8)); p.hit(1.45, riser(.84, 1.3))
    for t in (1.25, 1.6, 1.88, 2.08, 2.2): p.hit(t, taiko(.5 + .4 * (t - 1.25)), .1)
    p.hit(2.3, boom(1.2)); p.hit(2.3, crash(1, 1.3)); p.chord('D5', 2.3, .3, 1, 'brass')
    for i, t in enumerate((2.98, 3.2)): p.hit(t, anvil(.8), .3 - .6 * i); p.hit(t, taiko(1)); p.on(t, brass(fz(38 + 3 * i), .16, 1, 1400))
    for i in range(16):
        t = p.T(8 + i / 4); c = ['Dm', 'Bb', 'Gm', 'A'][i // 4]; r, up = CHORD[c]; p.on(t, bass_pl(fz(r if r > 34 else r + 12), .1, .8, 1.5, .8, 3), 0, 1, 'dry'); p.on(t, arp_pl(fz((up + [up[0] + 12])[i % 4] + 12), .12, .6, 2600), .4 if i % 2 else -.4)
        if i % 4 == 0: p.chord(c, t, p.d(8 + i / 4, 1) * .95, .75, 'full', att=.03); p.hit(t, kick(1)); p.on(t, brass(fz([62, 65, 67, 69][i // 4]), p.d(8 + i / 4, .9), .9, 2600)); p.on(t, brass(fz([50, 53, 55, 57][i // 4]), p.d(8 + i / 4, .9), .8, 1800))
        if i % 4 == 2: p.hit(t, snare(.8, 195, .13))
        p.hit(t, hat(.4), .25, .7)
    for t in (3.72, 3.98, 4.2): p.hit(t, anvil(.7), .3); p.hit(t, taiko(.8), -.2)
    p.hit(4.6, riser(.6, 1.1)); p.hit(5.2, boom(1)); p.hit(5.2, crash(.8, 1)); p.finale(5.2, 5.7, 'synth')
    return p


def prompt():
    """keys, blips and a curious arpeggio that builds a cathedral, freezes on one frame, and then really builds it"""
    p = Page(7.35, [(0, 0), (1.37, 3), (3.53, 8), (4.7, 10.5), (7.35, 16.5)])
    ARP = [62, 69, 74, 77, 76, 72, 69, 65]
    for i in range(12): p.on(p.T(i / 4), arp_pl(fz(ARP[i % 8] + 12), .1, .4 + .02 * i, 1500 + 120 * i), .4 if i % 2 else -.4); i % 4 == 0 and p.on(p.T(i / 4), ks(fz(38), .4, .7, .3, .4), 0, 1, 'dry')
    p.on(0, strings(fz(74), 1.3, .25, .6, .1, 2400)); p.hit(.95, riser(.42, .8)); p.hit(1.37, taiko(.9)); p.hit(1.37, bell(fz(86), .8, .5))
    for i in range(20):
        t = p.T(3 + i / 4); c = ['Dm', 'F', 'Gm', 'C', 'A'][i // 4]; r, up = CHORD[c]; v = .5 + .025 * i
        p.on(t, arp_pl(fz((up + [up[0] + 12, up[2]])[i % 4] + 12), .11, v, 1800 + 150 * i), .45 if i % 2 else -.45); p.on(t, spicc(fz((up + [up[0] + 12])[i % 4]), v * .7), 0)
        i % 2 == 0 and p.on(t, bass_pl(fz(r if r > 34 else r + 12), .15, .7, 1, .8, 2), 0, 1, 'dry'); p.hit(t, hat(.3 + .01 * i), .25, .7); i % 4 == 0 and p.hit(t, kick(.8)); i % 4 == 2 and p.hit(t, rim(.7))
        if i % 4 == 0: p.chord(c, t, p.d(3 + i / 4, 1), .25 + .1 * (i // 4), 'full', att=.08, grow=.2)
    # the picture hangs: the last tenth of a second repeats, slower and slower, and dies
    a = int(3.42 * SR); g = int(.075 * SR); w = np.hanning(256)
    for m in (p.band, p.kit, p.dry):
        grain = m.d[:, a:a + g].copy(); grain[:, :128] *= w[:128]; grain[:, -128:] *= w[128:]; m.d[:, int(3.53 * SR):] = 0; t = 3.53
        for k in range(8): x = np.repeat(grain, 1 + k // 4, axis=1); m.add(int(t * SR), x, 0, .9 * .78 ** k); t += .078 * (1 + .12 * k)
    p.on(4.3, choir(fz(69), .38, .6, .2, .02, .8)); p.on(4.3, choir(fz(74), .38, .5, .2, .02, .8)); p.hit(4.3, riser(.4, 1.3, 500, 9000))
    p.hit(4.7, boom(1.1)); p.hit(4.7, crash(.9, 1.3)); p.chord('Gm', 4.7, .54, 1, 'full', att=.02)
    for m in (43, 50, 58, 62, 67, 74): p.on(4.7, organ(fz(m), .54, .9))
    for i, m in enumerate((67, 70, 74, 79, 82, 86)): p.on(4.75 + i * .08, bell(fz(m), .6, .25), -.5 + .2 * i)
    p.finale(5.26, 5.77, 'choir')
    for m in (38, 50, 57, 62, 65, 69): p.on(5.77, organ(fz(m), 1.75, .7))
    return p


def tomas():
    """a videoke bar: a tipsy waltz, a count-in, and the chorus of a power ballad with everything in it"""
    p = Page(8.0, [(0, 0), (1.35, 2.5), (3.4, 6.5), (4.83, 9.5), (5.6, 11), (5.95, 11.75), (8, 15.75)])
    for t, m, d in ((0, 38, .4), (.5, 45, .25), (.8, 44, .4)): p.on(t, wobble_bass(fz(m), d, .9, 5, .03), 0, 1, 'dry')
    for t, c in ((.2, (62, 65)), (.36, (62, 65)), (.68, (61, 67)), (.98, (61, 67)), (1.15, (61, 67))):
        for m in c: p.on(t, epiano(fz(m) * (1 + .006 * np.sin(t * 9)), .2, .7), .25)
    p.on(.95, whistle([(0, 69, .12), (.12, 74, .14), (.26, 70, .1)], .4), -.3)
    for i in range(16):
        t = p.T(2.5 + i / 4); c = ['Bb', 'C', 'F', 'A'][i // 4]; r, up = CHORD[c]
        if t < 2.58: p.on(t, bass_pl(fz(r), .14, .6, .7), 0, 1, 'dry')
        p.on(t, epiano(fz((up + [up[1]])[i % 4] + 12), .2, .5 + .02 * i), .35 if i % 2 else -.35)
        if i % 4 == 0: p.chord(c, t, p.d(2.5 + i / 4, 1), .3 + .12 * (i // 4), att=.1, grow=.2)
    for t in (1.6, 1.93, 2.2): p.hit(t, kick(.9)); p.hit(t, taiko(.7))
    for i, t in enumerate((2.6, 2.87, 3.1)): p.hit(t, rim(1, 1500), .2); p.hit(t, snare(.4 + .15 * i, 200, .08))
    for i, f in enumerate((170, 150, 125, 100)): p.hit(3.16 + i * .06, tom(.9, f), -.4 + .25 * i)
    p.hit(2.6, riser(.8, 1.1))
    p.hit(3.4, boom(1)); p.hit(3.4, crash(1, 1.4), -.2)
    for b, c, k in ((6.5, 'Dm', 1), (7.5, 'Bb', 1), (8.5, 'C', .95)):
        t, d = p.T(b), p.d(b, k); p.chord(c, t, d, .95, 'full', att=.03); p.chord(c, t, d * .9, .6, 'brass'); r = CHORD[c][0]
        for i in range(4): p.on(t + d * i / 4, bass_pl(fz(r if r > 34 else r + 12), .13, .85, 1.2, .8, 2.5), 0, 1, 'dry'); p.hit(t + d * i / 4, hat(.5, i == 2), .25, .7)
        p.hit(t, kick(1)); p.hit(t + d / 2, snare(1.1, 180, .22)); p.hit(t + d / 2, clap(.8), 0, .7)
    for b, m, d in ((6.5, 81, .95), (7.5, 82, .45), (8, 81, .45), (8.5, 79, .5), (9, 76, .45)): tune(p, 'videoke', p.T(b), m, p.d(b, d), .8)
    p.hit(4.83, taiko(1.1)); p.hit(4.83, crash(.6, .4)); p.on(4.83, wobble_bass(fz(40), .3, .9, 9, .09), 0, 1, 'dry')
    for i in range(14): u = i / 13; t = 5.12 + .46 * u; p.hit(t, snare(.2 + .5 * u, 205, .06), 0, .8); p.on(t, epiano(fz(69 + i), .06, .4 + .3 * u), -.4 + .8 * u)
    p.hit(5.6, bell(fz(93), 1, .8)); p.hit(5.6, bell(fz(98), 1, .6), .3); p.hit(5.6, kick(.9)); p.chord('A', 5.6, .32, .8, 'brass')
    p.finale(5.96, 6.47, 'videoke')
    return p


def hoard():
    """shopping music, a choir for the full shelf, two notes that know better, and then everything comes down"""
    p = Page(7.45, [(0, 0), (1.3, 3), (2.87, 6.5), (4.07, 9.5), (5.4, 12.5), (7.45, 17.3)])
    for b, m in ((0, 74), (.5, 77), (.75, 76), (1.25, 72), (1.75, 74), (2.25, 69), (2.5, 72)): p.on(p.T(b), epiano(fz(m), .25, .7), .25); p.on(p.T(b), ks(fz(m - 12), .4, .5, .3, .2), -.3)
    for i in range(12): i in (0, 3, 6, 8, 11) and p.on(p.T(i / 4), bass_pl(fz(38 if i % 6 else 45), .15, .6, .6), 0, 1, 'dry'); p.hit(p.T(i / 4), shaker(.4 if i % 2 == 0 else .2), .3); i in (2, 5, 9) and p.hit(p.T(i / 4), rim(.5), -.3)
    p.hit(.9, riser(.4, .7))
    p.hit(1.3, gong(fz(50), .7, 2)); p.chord('F', 1.3, .52, .5, 'full', att=.2, grow=.3); p.chord('Gm', 1.82, .52, .65, 'full', att=.05, grow=.3); p.chord('C', 2.34, .5, .85, 'full', att=.05, grow=.4)
    for i, t in enumerate((1.47, 1.67, 1.87, 2.03, 2.23, 2.4, 2.55, 2.68)): m = [77, 79, 81, 84, 86, 88, 89, 91][i]; p.on(t, bell(fz(m), .6, .4), -.5 + .14 * i); p.on(t, ks(fz(m), .6, .6, .5, .1), .5 - .14 * i); p.hit(t, taiko(.3 + .06 * i))
    for i, m in enumerate((74, 73, 72)): p.on(2.87 + i * .17, ks(fz(m), .3, .9, .14, .3), 0); p.on(2.87 + i * .17, ks(fz(m - 24), .3, .9, .16, .5), 0, 1, 'dry')
    p.on(3.4, strings(fz(87), .62, .28, .15, .02, 3600, 13, .8), .2); p.on(3.4, strings(fz(39), .62, .8, .15, .02, 800, 9, .8)); p.on(3.5, whistle([(0, 74, .14), (.16, 70, .2)], .4), -.2); p.hit(3.62, riser(.44, 1.2))
    p.hit(4.07, boom(1.2)); p.hit(4.07, crash(1, 1.3))
    for i in range(24):
        t = 4.07 + i * .0545; m = [86, 85, 82, 80][i % 4] - 2 * (i // 4); p.on(t, spicc(fz(m), .9), -.5 if i % 2 else .5); p.on(t, spicc(fz(m - 12), .8), 0)
        if i % 3 == 0: p.hit(t, taiko(.8 + .3 * (i % 6 == 0), 55 + 3 * (i % 5)), -.4 + .1 * (i % 9)); p.on(t, brass(fz(50 - i // 3), .14, .9, 1500))
        i % 2 == 0 and p.hit(t, tom(.6, 160 - 4 * i), .4 - .03 * i)
    p.chord('Edim', 4.07, .65, .8, att=.02, trem=12); p.chord('A', 4.74, .6, 1, att=.02, trem=12, grow=.4); p.hit(4.85, riser(.55, 1.1))
    p.hit(5.4, boom(.9)); p.hit(5.4, crash(.8, 1)); p.finale(5.4, 5.9, 'bells')
    for i, m in enumerate((86, 89, 88, 84, 86, 93)): p.on(5.95 + i * .2, epiano(fz(m), .2, .5), .4)
    return p


def mayor():
    """a parade that has gone bad: tiptoe bassoons, a snare, a choir under the stamp as it goes up, silence, and the band plays him out"""
    p = Page(7.6, [(0, 0), (1.3, 2.5), (2.45, 4.75), (4.73, 9.25), (5.55, 10.75), (7.6, 14.75)])
    for b, m in ((0, 38), (.5, 41), (1, 45), (1.5, 44), (2, 41), (2.25, 40)): p.on(p.T(b), brass(fz(m), .13, .8, 900), -.2, 1); p.on(p.T(b), ks(fz(m + 12), .3, .8, .16, .4), .2)
    p.on(0, strings(fz(62), 1.25, .3, .5, .1, 1800, 10, .6))
    for i in range(9): t = p.T(2.5 + i / 4); p.hit(t, snare(.45 if i % 4 == 0 else .2 + .06 * (i % 4 == 3), 205, .07), .1, .8); i % 2 == 0 and p.on(t, brass(fz([38, 45, 37, 45, 38][i // 2]), .12, .85, 1100), -.1)
    p.on(1.3, clav(fz(74), .1, .6), .3); p.hit(1.8, taiko(1.1)); p.hit(1.8, gong(fz(38), .7, 1.5)); p.on(1.8, brass(fz(57), .12, 1, 2400)); p.on(1.95, brass(fz(57), .12, .8, 2400)); p.on(2.1, brass(fz(62), .3, 1, 2600))
    CL = [('Dm', 2.45, .75), ('Bb', 3.2, .4), ('Gm', 3.6, .4), ('A', 4.0, .6)]
    for i, (c, t, d) in enumerate(CL): p.chord(c, t, d, .55 + .15 * i, 'full', att=.05, grow=.3, up=0 if i < 2 else 12 if i == 3 else 0); p.hit(t, taiko(.7 + .13 * i)); p.on(t, brass(fz([50, 53, 55, 57][i]), d * .9, .8 + .06 * i, 1700)); p.on(t, brass(fz([38, 41, 43, 45][i]), d * .9, .9, 1200))
    for i in range(18): t = 2.45 + 2.15 * (i / 18); p.hit(t, snare(.1 + .035 * i, 205, .05), 0, .8); i % 2 == 0 and p.on(t, spicc(fz(62 + i // 2), .3 + .03 * i), .3)
    p.hit(3.75, riser(.88, 1.4))  # and a breath of nothing before the stamp lands
    p.hit(4.73, boom(1.3, 1.8)); p.hit(4.73, taiko(1.2, 50)); p.hit(4.73, crash(1, 1)); p.chord('D5', 4.73, .3, 1.1, 'brass'); p.hit(4.73, gong(fz(38), 1, 3))
    for i in range(8): p.hit(5.07 + i * .06, snare(.2 + .07 * i, 205, .06), 0, .8)
    p.finale(5.55, 6.07, 'brass', 'march')
    for i, m in enumerate((86, 89, 93, 89)): p.on(6.1 + i * .2, bell(fz(m), .3, .3, 3.9, 1.5), .4)
    return p


FILMS = {'suga-roll': (suga, 101), 'boy-bakal': (boy, 102), 'marites': (marites, 103), 'lola-volta': (lola, 104), 'promptita': (prompt, 105), 'tomas-tagay': (tomas, 106), 'hoardencia': (hoard, 107), 'mayor-bulsa': (mayor, 108)}


def one(who):
    fn, seed = FILMS[who]; D.RNG = np.random.default_rng(seed); p = fn(); x = p.render(); encode(x, OUT / f'film.{who}.ogg'); L = int(p.length * SR)
    print(f'{who}: {p.length}s + {TAIL}  LUFS {lufs(x[:, :L]):.1f}  peak {peak_db(x):.1f}', flush=True)
    return who, {'file': f'music/film.{who}.ogg', 'duration': round(p.length + TAIL, 2), 'film': p.length, 'usage': ' '.join(fn.__doc__.split()), 'source': SRC, 'license': LIC,
                 'replace': 'drop a file with the same name into public/audio/music; it starts with the first frame of the film, D minor compatible, about 1.3 s longer than the film'}


if __name__ == '__main__':
    with Pool(4) as pool: done = dict(pool.map(one, sys.argv[1:] or list(FILMS), 1))
    mp = OUT / 'music.manifest.json'; man = json.loads(mp.read_text()); man['scores'] = {**man.get('scores', {}), **{k: v for k, v in done.items() if not man.get('scores', {}).get(k, {}).get('produced')}}; mp.write_text(json.dumps(man, indent=2))
