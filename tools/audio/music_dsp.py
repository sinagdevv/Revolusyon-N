"""REVOLUSYON music DSP toolkit: voices, circular mixing, sidechain, reverb, master-bus helpers.
All loop stems are built with *circular* event placement + circular FFT reverb, so loops wrap seamlessly."""
import numpy as np
from functools import lru_cache
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR = 48000
RNG = np.random.default_rng(20260101)


def mtof(m): return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
def tt(n): return np.arange(n) / SR
def noise(n): return RNG.standard_normal(n)


@lru_cache(None)
def _sos(kind, fc, order): return signal.butter(order, fc, btype=kind, fs=SR, output='sos')
@lru_cache(None)
def _sosb(lo, hi, order): return signal.butter(order, [lo, hi], btype='band', fs=SR, output='sos')
def lp(x, fc, o=2): return signal.sosfilt(_sos('low', float(min(fc, 23000)), o), x, axis=-1)
def hp(x, fc, o=2): return signal.sosfilt(_sos('high', float(fc), o), x, axis=-1)
def bp(x, lo, hi, o=2): return signal.sosfilt(_sosb(float(lo), float(min(hi, 23000)), o), x, axis=-1)


def fade(x, r=0.01, a=0.0005):
    n = x.shape[-1]; x = x.copy()
    k = min(int(r * SR), n // 2); j = min(int(a * SR), n // 2)
    if k: x[..., n - k:] *= np.linspace(1, 0, k)
    if j: x[..., :j] *= np.linspace(0, 1, j)
    return x


def saw(f, n, ph=0.0):
    f = np.broadcast_to(np.asarray(f, float), (n,)) if np.ndim(f) == 0 or np.size(f) == n else f
    p = ph + np.cumsum(f / SR)
    return 2 * (p % 1) - 1


def sqr(f, n, pw=0.5, ph=0.0):
    p = ph + np.cumsum(np.broadcast_to(np.asarray(f, float), (n,)) / SR)
    return np.where((p % 1) < pw, 1.0, -1.0)


def sine(f, n, ph=0.0):
    p = ph + np.cumsum(np.broadcast_to(np.asarray(f, float), (n,)) / SR)
    return np.sin(2 * np.pi * p)


# ---------------------------------------------------------------- mixer
class Mix:
    def __init__(s, n, wrap=True): s.n = n; s.d = np.zeros((2, n)); s.wrap = wrap

    def add(s, t, x, pan=0.0, g=1.0):
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)])
        x = x * g
        i = int(round(t)); L = x.shape[1]
        if s.wrap:
            i %= s.n
            while L > 0:
                seg = min(L, s.n - i); s.d[:, i:i + seg] += x[:, :seg]
                x = x[:, seg:]; L -= seg; i = 0
        else:
            seg = min(L, s.n - i)
            if seg > 0 and i >= 0: s.d[:, i:i + seg] += x[:, :seg]


class Clk:
    def __init__(s, bpm, swing=0.1, bars=16):
        s.beat = 60.0 / bpm * SR; s.sw = swing; s.bars = bars
        s.N = int(round(bars * 4 * s.beat)); s.bpm = bpm

    def st(s, bar, step, hum=3.0):
        t = (bar * 16 + step) * s.beat / 4
        if int(step) % 2 == 1: t += s.sw * s.beat / 2
        return t + RNG.normal(0, hum * SR / 1000)

    def bt(s, bar, beat, hum=3.0):
        return (bar * 4 + beat) * s.beat + RNG.normal(0, hum * SR / 1000)


def pat(s):
    """pattern string -> [(step, vel)]; X=1 x=.8 o=.55 g=.3"""
    v = {'X': 1.0, 'x': .8, 'o': .55, 'g': .3}
    return [(i, v[c]) for i, c in enumerate(s.replace('|', '').replace(' ', '')) if c in v]


def jit(v, a=0.08): return float(np.clip(v * (1 + RNG.uniform(-a, a)), 0, 1.3))


# ---------------------------------------------------------------- noise beds (circular)
def cnoise(N, lo, hi):
    X = np.fft.rfft(RNG.standard_normal(N)); f = np.fft.rfftfreq(N, 1 / SR).clip(1e-3)
    H = 1 / np.sqrt(1 + (f / hi) ** 4) / np.sqrt(1 + (lo / f) ** 4)
    y = np.fft.irfft(X * H, N); return y / np.std(y)


def lfo(N, cyc, ph=0.0): return 0.5 + 0.5 * np.sin(2 * np.pi * cyc * np.arange(N) / N + ph)


# ---------------------------------------------------------------- drums
def kick(vel=1, f0=46, sw=120, dec=.17, click=.25, drive=1.6):
    n = int(dec * 7 * SR); t = tt(n)
    ph = np.cumsum(f0 + sw * np.exp(-t / .028)) / SR
    y = np.sin(2 * np.pi * ph) * np.exp(-t / dec)
    y = np.tanh(drive * y) / np.tanh(drive)
    y = y + hp(noise(n), 1800) * np.exp(-t / .0035) * click
    return fade(y * vel, .02)


def snare(vel=1, tone=190, dec=.15, scoop=False):
    n = int(.5 * SR); t = tt(n)
    body = np.sin(2 * np.pi * np.cumsum(tone + 70 * np.exp(-t / .02)) / SR) * np.exp(-t / .06) * .7
    z = noise(n)
    nz = hp(z, 5500) * .75 + bp(z, 250, 1200) * .5 if scoop else bp(z, 600, 9000) * .8
    y = np.tanh(1.4 * (body + nz * np.exp(-t / dec)))
    return fade(y * vel * .8, .05)


def clap(vel=1):
    n = int(.4 * SR); t = tt(n); z = bp(noise(n), 900, 3200); e = np.zeros(n)
    for o in (0, .011, .022): e += np.exp(-np.clip(t - o, 0, None) / .004) * (t >= o)
    e += np.exp(-t / .1) * .5 * (t >= .03)
    return fade(z * e * vel * .6, .05)


@lru_cache(None)
def _metal():
    n = int(1.6 * SR); t = tt(n); y = 0
    for f in (205.3, 304.4, 369.6, 522.7, 540.0, 812.0): y = y + np.sign(np.sin(2 * np.pi * f * 2.6 * t))
    return hp(y, 7500, 3) / 3


def hat(vel=1, op=False, dec=None):
    d = dec or (.17 if op else .03); n = int((d * 5 + .01) * SR); t = tt(n)
    y = (_metal()[:n] * .7 + hp(noise(n), 8000) * .5) * np.exp(-t / d)
    return fade(y * vel * .55, .01)


def shaker(vel=1, dec=.045):
    n = int(.14 * SR); t = tt(n)
    return fade(bp(noise(n), 4500, 13000) * np.minimum(1, t / .007) * np.exp(-t / dec) * vel * .7, .02)


def tamb(vel=1):
    n = int(.25 * SR); t = tt(n)
    y = bp(noise(n), 6000, 15000) * np.exp(-t / .06)
    for f in (7100, 8300, 9600): y = y + .15 * np.sin(2 * np.pi * f * t + RNG.uniform(0, 6)) * np.exp(-t / .09)
    return fade(y * vel * .6, .03)


def rim(vel=1, f=1750):
    n = int(.12 * SR); t = tt(n)
    y = (np.sin(2 * np.pi * f * t) + .8 * np.sin(2 * np.pi * f * .27 * t)) * np.exp(-t / .012) + hp(noise(n), 3000) * np.exp(-t / .004) * .4
    return fade(y * vel * .5, .02)


def conga(vel=1, f=235, slap=False):
    n = int(.4 * SR); t = tt(n)
    y = np.sin(2 * np.pi * np.cumsum(f * (1 + .22 * np.exp(-t / .02))) / SR) * np.exp(-t / .11)
    y += .25 * np.sin(2 * np.pi * f * 1.9 * t) * np.exp(-t / .05)
    y += bp(noise(n), 900, 4000) * np.exp(-t / (.025 if slap else .008)) * (.9 if slap else .35)
    return fade(y * vel * .8, .05)


def tom(vel=1, f=120):
    n = int(.5 * SR); t = tt(n)
    y = np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .04))) / SR) * np.exp(-t / .14) + hp(noise(n), 2500) * np.exp(-t / .004) * .15
    return fade(np.tanh(1.5 * y) * vel * .8, .05)


def crash(vel=1, dec=1.1):
    n = int(dec * 4 * SR); t = tt(n)
    y = _metal()[:n] * .5; y = np.pad(y, (0, n - len(y)))
    y = y + hp(noise(n), 5000) * .6
    return fade(y * np.exp(-t / dec) * np.minimum(1, t / .004) * vel * .5, .1)


def gong(f, vel=1, dur=2.5):
    n = int(dur * SR); t = tt(n); y = 0
    for r, a, tau in ((1, 1, .9), (2.01, .55, .55), (2.97, .45, .4), (4.1, .28, .25), (5.43, .18, .15), (7.2, .1, .1)):
        y = y + a * np.sin(2 * np.pi * f * r * t + RNG.uniform(0, 6)) * np.exp(-t / (tau * dur * .55))
    y += bp(noise(n), f * 2, f * 9) * np.exp(-t / .012) * .5
    return fade(np.tanh(1.2 * y) * vel * .7, .1)


# ---------------------------------------------------------------- tonal voices
def ks(f, dur, vel=1, tau=.8, dark=.3):
    N = max(2, int(round(SR / f - .5))); n = int(dur * SR)
    ex = signal.lfilter([1 - dark], [1, -dark], RNG.standard_normal(N))
    x = np.zeros(n); x[:min(N, n)] = ex[:n]
    damp = min(.9999, np.exp(-1 / (f * tau)))
    a = np.zeros(N + 2); a[0] = 1; a[N] -= damp / 2; a[N + 1] -= damp / 2
    y = signal.lfilter([1], a, x)
    return fade(y / (np.abs(y).max() + 1e-9) * vel, min(.08, dur / 3))


def bass_pl(f, dur, vel=1, bright=1.0, sub=.8, drive=2.0):
    n = int(dur * SR); t = tt(n)
    s = saw(f, n) * .6 + sqr(f, n, .45) * .4
    dk, br = lp(s, 260), lp(s, 1500)
    y = dk + (br - dk) * np.exp(-t / .12) * bright
    y += sub * np.sin(2 * np.pi * f * t)
    y = np.tanh(drive * y) / np.tanh(drive)
    e = np.minimum(1, t / .004) * np.exp(-t / max(dur * .9, .08))
    return fade(y * e * vel, min(.03, dur / 3))


def pad_chord(freqs, dur, vel=1, cut=1200, att=.4, rel=.8, det=.004):
    n = int((dur + rel) * SR); t = tt(n); L = R = 0
    for f in freqs:
        L = L + saw(f * (1 - det), n, RNG.random()) + saw(f * (1 + det * .5), n, RNG.random()) * .6
        R = R + saw(f * (1 + det), n, RNG.random()) + saw(f * (1 - det * .5), n, RNG.random()) * .6
    e = np.minimum(1, (t / att)) ** 2 * np.where(t < dur, 1, np.exp(-(t - dur) / (rel * .3)))
    y = lp(np.stack([L, R]) / (len(freqs) * 1.6), cut, 2) * e * vel
    return fade(y, rel * .4)


def guitar(freqs, dur, vel=1, mute=False, gain=9.0, cab=2600):
    n = int(dur * SR); t = tt(n); ch = []
    for sgn in (-1, 1):
        y = 0
        for f in freqs: y = y + saw(f * (1 + sgn * .0025), n, RNG.random()) + saw(f * (1 - sgn * .0015), n, RNG.random()) * .5
        y = hp(y / (len(freqs) * 1.5), 90)
        if mute: y = lp(y, 1100)
        y = np.tanh(gain * y) * .5
        y = lp(hp(y, 100), cab, 4)
        ch.append(y)
    e = np.minimum(1, t / .003) * (np.exp(-t / .07) if mute else np.exp(-t / max(dur * .8, .1)))
    return fade(np.stack(ch) * e * vel, min(.04, dur / 3))


def brass(f, dur, vel=1, cut=2200, rel=.08):
    n = int((dur + rel) * SR); t = tt(n)
    vib = 1 + .004 * np.sin(2 * np.pi * 5.3 * t) * np.minimum(1, t / .3)
    y = sum(saw(f * vib * d, n, RNG.random()) for d in (.994, 1.0, 1.006)) / 3
    dk, br = lp(y, cut * .35), lp(y, cut)
    y = dk + (br - dk) * np.minimum(1, t / .08)
    e = np.minimum(1, t / .035) * np.where(t < dur, 1, np.exp(-(t - dur) / (rel * .3)))
    return fade(y * e * vel * .8, rel * .5)


def synth_lead(f, dur, vel=1, cut=2600, rel=.08):
    n = int((dur + rel) * SR); t = tt(n); ch = []
    for d in (.997, 1.003):
        y = saw(f * d, n, RNG.random()) * .6 + sqr(f * d, n, .4, RNG.random()) * .4
        ch.append(lp(y, cut))
    e = np.minimum(1, t / .006) * np.where(t < dur, 1, np.exp(-(t - dur) / (rel * .3))) * (.75 + .25 * np.exp(-t / .2))
    return fade(np.stack(ch) * e * vel * .7, rel * .5)


def arp_pl(f, dur, vel=1, cut=2000):
    n = int(dur * SR); t = tt(n)
    s = saw(f, n) * .6 + sqr(f * 1.004, n, .35) * .4
    dk, br = lp(s, 400), lp(s, cut)
    y = dk + (br - dk) * np.exp(-t / .06)
    return fade(y * np.minimum(1, t / .002) * np.exp(-t / max(dur * .7, .05)) * vel * .7, min(.02, dur / 3))


def clav(f, dur, vel=1):
    n = int(dur * SR); t = tt(n)
    s = sqr(f, n, .25) * .6 + saw(f * 2.0, n) * .3
    y = bp(s, f * 1.5, min(f * 8, 5200), 2) * 2.2 + lp(s, 900) * .4
    y = np.tanh(1.3 * y) * np.exp(-t / max(dur * .45, .04)) * np.minimum(1, t / .001)
    return fade(y * vel * .6, min(.015, dur / 3))


def bell(f, dur, vel=1, ratio=3.5, idx=2.0):  # FM bell for coin / chime
    n = int(dur * SR); t = tt(n)
    m = idx * np.exp(-t / (dur * .25)) * np.sin(2 * np.pi * f * ratio * t)
    y = np.sin(2 * np.pi * f * t + m) * np.exp(-t / (dur * .3))
    return fade(y * vel * .6, min(.03, dur / 3))


# ---------------------------------------------------------------- processing
@lru_cache(None)
def _ir(rt60, seed, pre, damp, n_max):
    r = np.random.default_rng(seed); n = min(int(rt60 * 1.25 * SR), n_max); t = tt(n)
    out = []
    for _ in range(2):
        z = r.standard_normal(n); z = lp(z, damp, 1) * 0.6 + z * 0.4 * np.exp(-t / (rt60 * .15))
        z = hp(z * np.exp(-6.9 * t / rt60), 180)
        out.append(np.concatenate([np.zeros(int(pre * SR)), z]))
    m = max(len(o) for o in out)
    ir = np.stack([np.pad(o, (0, m - len(o))) for o in out])
    return ir / np.sqrt((ir ** 2).sum() / 2)


def reverb(d, rt60=1.5, wet=.2, pre=.012, damp=5500, seed=1, circular=True):
    N = d.shape[1]; ir = _ir(rt60, seed, pre, damp, N - 1)
    if circular:
        w = np.fft.irfft(np.fft.rfft(d, axis=1) * np.fft.rfft(ir, n=N, axis=1), n=N, axis=1)
    else:
        w = np.stack([signal.fftconvolve(d[c], ir[c])[:N] for c in range(2)])
    return d + w * wet


def circ_sos(d, sos):
    x = np.tile(d, (1, 3)); n = d.shape[1]
    return signal.sosfilt(sos, x, axis=1)[:, n:2 * n]


def peq(d, f, q, gdb):
    A = 10 ** (gdb / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b = np.array([1 + al * A, -2 * c, 1 - al * A]); a = np.array([1 + al / A, -2 * c, 1 - al / A])
    return circ_sos(d, signal.tf2sos(b / a[0], a / a[0]))


def hpf_c(d, fc, o=2): return circ_sos(d, _sos('high', float(fc), o))
def lpf_c(d, fc, o=2): return circ_sos(d, _sos('low', float(fc), o))


def pingpong(d, delay_s, fb=.4, wet=.3, reps=5, lpf=4500):
    k = int(delay_s * SR); out = d.copy(); src = lpf_c(d, lpf, 1)
    for i in range(1, reps + 1):
        x = np.roll(src, k * i, axis=1)
        if i % 2: x = x[::-1]
        out += wet * fb ** (i - 1) * x
    return out


def sc_curve(N, times, depth=.4, rel=.18, att=.002):
    k = int(rel * SR); a = max(1, int(att * SR)); x = np.arange(k) / k
    sh = 1 - depth * (1 - x ** 1.6); sh[:a] = 1 - depth * np.linspace(0, 1, a)
    c = np.ones(N)
    for t in times:
        i = int(round(t)) % N; L = k; s = sh
        while L > 0:
            seg = min(L, N - i); c[i:i + seg] = np.minimum(c[i:i + seg], s[:seg]); s = s[seg:]; L -= seg; i = 0
    return c


def width(d, w):
    m = (d[0] + d[1]) / 2; s = (d[0] - d[1]) / 2 * w
    return np.stack([m + s, m - s])


def sat(d, a):
    return np.tanh(d * (1 + a)) / np.tanh(1 + a) if a else d


# ---------------------------------------------------------------- measurement / master
_KB1 = (np.array([1.53512485958697, -2.69169618940638, 1.19839281085285]), np.array([1, -1.69065929318241, 0.73248077421585]))
_KB2 = (np.array([1., -2., 1.]), np.array([1, -1.99004745483398, 0.99007225036621]))


def lufs(x):
    y = signal.lfilter(*_KB2, signal.lfilter(*_KB1, x, axis=1), axis=1)
    blk, hop = int(.4 * SR), int(.1 * SR)
    p = (y ** 2).sum(0).cumsum(); p = np.concatenate([[0], p])
    idx = np.arange(0, y.shape[1] - blk, hop)
    ms = (p[idx + blk] - p[idx]) / blk
    l = -.691 + 10 * np.log10(ms + 1e-12); ms = ms[l > -70]
    if not len(ms): return -99.0
    g = ms[(-.691 + 10 * np.log10(ms)) > (-.691 + 10 * np.log10(ms.mean()) - 10)]
    return float(-.691 + 10 * np.log10(g.mean()))


def peak_db(x): return float(20 * np.log10(np.abs(x).max() + 1e-12))


def glue_curve(s, thr_db=-20, ratio=1.8):
    pw = uniform_filter1d((s ** 2).mean(0), int(.05 * SR), mode='wrap')
    l = 10 * np.log10(pw + 1e-12); gr = -np.clip(l - thr_db, 0, None) * (1 - 1 / ratio)
    g = 10 ** (uniform_filter1d(gr, int(.03 * SR), mode='wrap') / 20)
    return g


def limiter_curve(s, ceil_db=-1.3, look=.004, circular=True):
    ceil = 10 ** (ceil_db / 20); a = np.abs(s).max(0)
    g = np.minimum(1, ceil / (a + 1e-9)); w = int(look * SR) | 1
    mode = 'wrap' if circular else 'nearest'
    g = minimum_filter1d(g, w, mode=mode); g = uniform_filter1d(g, w, mode=mode)
    return g


def master(stems, gains, target=-16.0, ceil=-1.3):
    """Glue-compress + loudness-normalise + brickwall-limit the SUM, applying identical gain curves to every stem."""
    st = {k: v * gains.get(k, 1.0) for k, v in stems.items()}
    s = sum(st.values()); g = glue_curve(s); st = {k: v * g for k, v in st.items()}
    for _ in range(3):
        s = sum(st.values()); lc = limiter_curve(s, ceil); sl = s * lc
        adj = 10 ** ((target - lufs(sl)) / 20)
        st = {k: v * adj for k, v in st.items()}
    s = sum(st.values()); lc = limiter_curve(s, ceil)
    st = {k: v * lc for k, v in st.items()}
    return st, float(1 - lc.min()), float(np.mean(lc < .98))
