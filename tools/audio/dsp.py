"""Small offline DSP toolkit for REVOLUSYON SFX (numpy/scipy only). Mono float arrays @ 48 kHz."""
import numpy as np
from scipy import signal

SR = 48000


def N(d):
    return max(1, int(round(d * SR)))


def tt(d):
    return np.arange(N(d)) / SR


def noise(d, r):
    return r.standard_normal(N(d))


def _sos(kind, f, order, n=None):
    nyq = SR / 2 - 100
    if kind == "bp":
        lo, hi = max(20, f[0]), min(nyq, f[1])
        return signal.butter(order, [lo, max(lo * 1.05, hi)], "bandpass", fs=SR, output="sos")
    return signal.butter(order, min(max(f, 15), nyq), kind, fs=SR, output="sos")


def lp(x, f, o=2):
    return signal.sosfilt(_sos("lowpass", f, o), x)


def hp(x, f, o=2):
    return signal.sosfilt(_sos("highpass", f, o), x)


def bp(x, lo, hi, o=2):
    return signal.sosfilt(_sos("bp", (lo, hi), o), x)


def reson(x, f, q):
    """2-pole resonator (peaking bandpass) for formants / modes."""
    w = 2 * np.pi * f / SR
    bw = f / q
    rr = np.exp(-np.pi * bw / SR)
    a = [1, -2 * rr * np.cos(w), rr * rr]
    return signal.lfilter([1 - rr], a, x)


def env(d, a=0.001, tau=0.1, tail=0.003):
    """linear attack, exponential decay, sample-accurate end fade."""
    n = N(d)
    k = np.arange(n) / SR
    e = np.exp(-k / max(tau, 1e-4))
    na = min(n, max(1, int(a * SR)))
    e[:na] *= np.linspace(0, 1, na)
    nt = min(n, max(2, int(tail * SR)))
    e[-nt:] *= np.linspace(1, 0, nt)
    return e


def sweep(d, f0, f1, curve=3.0, amp_tau=None, a=0.0005):
    """sine with exponential-ish pitch glide f0->f1."""
    n = N(d)
    u = np.arange(n) / max(n - 1, 1)
    f = f1 + (f0 - f1) * np.exp(-curve * u)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(d, a, amp_tau or d / 3)


def ramp(d, f0, f1, shape=1.0):
    """phase-continuous frequency ramp -> phase array"""
    n = N(d)
    u = (np.arange(n) / max(n - 1, 1)) ** shape
    f = f0 + (f1 - f0) * u
    return 2 * np.pi * np.cumsum(f) / SR


def modal(freqs, taus, amps, d, r, strike=0.0005, jitter=0.0):
    """modal synthesis: sum of decaying inharmonic partials."""
    n = N(d)
    k = np.arange(n) / SR
    out = np.zeros(n)
    for f, ta, am in zip(freqs, taus, amps):
        f = f * (1 + jitter * r.standard_normal())
        out += am * np.sin(2 * np.pi * f * k + r.uniform(0, 6.28)) * np.exp(-k / ta)
    na = max(1, int(strike * SR))
    out[:na] *= np.linspace(0, 1, na)
    nt = min(n, 96)
    out[-nt:] *= np.linspace(1, 0, nt)
    return out


def karplus(f, d, r, damp=0.5, decay=0.996):
    n = N(d)
    L = max(2, int(SR / f))
    buf = r.uniform(-1, 1, L)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % L]
        buf[i % L] = decay * ((1 - damp) * buf[i % L] + damp * buf[(i + 1) % L])
    nt = min(n, 96)
    out[-nt:] *= np.linspace(1, 0, nt)
    return out


def fm(f, ratio, idx, d, idx_tau=0.1, amp_tau=0.2, a=0.0008):
    k = tt(d)
    m = idx * np.exp(-k / idx_tau) * np.sin(2 * np.pi * f * ratio * k)
    return np.sin(2 * np.pi * f * k + m) * env(d, a, amp_tau)


def sat(x, drive=2.0):
    return np.tanh(x * drive) / np.tanh(drive)


def crush(x, bits=6, down=4):
    y = np.repeat(x[::down], down)[: len(x)]
    q = 2.0 ** bits
    return np.round(y * q) / q


def fold(x, g):
    return np.sin(x * g)


def place(buf, x, at, gain=1.0):
    """mix x into buf starting at `at` seconds; grows buf if needed. returns buf."""
    i = int(at * SR)
    if i < 0:
        x = x[-i:]; i = 0
    end = i + len(x)
    if end > len(buf):
        buf = np.concatenate([buf, np.zeros(end - len(buf))])
    buf[i:end] += x * gain
    return buf


def pad(x, d):
    n = N(d)
    return np.concatenate([x, np.zeros(max(0, n - len(x)))]) if len(x) < n else x


def whoosh(d, lo, hi, r, peak=0.45, rev=False, q=3.0):
    """noise swept through bands lo->hi (log) with gaussian bump envelope."""
    n = N(d)
    x = r.standard_normal(n)
    cs = np.geomspace(lo, hi, 7)
    u = np.arange(n) / n
    out = np.zeros(n)
    for i, c in enumerate(cs):
        pos = (i + 0.5) / len(cs)
        pos = 1 - pos if rev else pos
        g = np.exp(-((u - (0.15 + 0.7 * pos)) ** 2) / (2 * 0.12 ** 2))
        out += g * bp(x, c / 1.4, c * 1.4, 2)
    e = np.sin(np.pi * np.clip((u - 0.0) / 1.0, 0, 1)) ** 1.5
    e = np.where(u < peak, (u / peak) ** 1.2, ((1 - u) / (1 - peak)) ** 1.6)
    out = out * e
    out[: 24] *= np.linspace(0, 1, 24)
    out[-96:] *= np.linspace(1, 0, 96)
    return out


def ir(rt, r, bright=0.5, pre=0.0, stereo=False):
    n = N(rt)
    k = np.arange(n) / SR
    h = r.standard_normal(n) * np.exp(-k * 6.9 / rt)
    h = lp(h, 2000 + 12000 * bright, 1)
    h = np.concatenate([np.zeros(int(pre * SR)), h])
    h[:] *= 1.0 / np.sqrt(np.sum(h ** 2) + 1e-9)
    return h


def reverb(x, rt, wet, r, bright=0.5, pre=0.005):
    h = ir(rt, r, bright, pre)
    y = signal.fftconvolve(x, h)
    xp = np.concatenate([x, np.zeros(len(y) - len(x))])
    rms = np.sqrt(np.mean(x ** 2) + 1e-12)
    yr = np.sqrt(np.mean(y ** 2) + 1e-12)
    return xp * (1 - wet) + y * (wet * rms / yr * 1.0)


def echo(x, delay, fb, n, detune=1.0, tone=6000):
    """delayed (optionally pitch-shifted by resampling) repeats."""
    out = np.concatenate([x, np.zeros(int(delay * SR * n) + 10)])
    cur = x
    for i in range(1, n + 1):
        cur = lp(cur, tone, 1) * fb
        if detune != 1.0:
            m = int(len(cur) / detune)
            cur = np.interp(np.linspace(0, len(cur) - 1, m), np.arange(len(cur)), cur)
        out = place(out, cur, delay * i)
    return out


def formant_voice(f0c, d, forms, r, breath=0.03, vib=5.5, vibd=0.012):
    """glottal-ish saw through parallel formant resonators. f0c: (f_start,f_end)."""
    n = N(d)
    u = np.arange(n) / SR
    f0 = np.linspace(f0c[0], f0c[1], n) * (1 + vibd * np.sin(2 * np.pi * vib * u) * np.minimum(1, u / 0.15))
    ph = np.cumsum(f0) / SR
    src = 2 * (ph % 1.0) - 1
    src = lp(src, 6000, 1) + breath * r.standard_normal(n)
    out = np.zeros(n)
    for f, q, g in forms:
        out += g * reson(src, f, q)
    return out


def crackle(d, density, r, tau=0.002, lo=1500):
    n = N(d)
    out = np.zeros(n)
    k = np.nonzero(r.random(n) < density / SR)[0]
    for i in k:
        L = min(n - i, int(tau * 6 * SR))
        out[i:i + L] += r.uniform(0.3, 1) * r.choice([-1, 1]) * np.exp(-np.arange(L) / SR / tau)
    return hp(out, lo, 1)


def peak_db(x):
    return 20 * np.log10(np.max(np.abs(x)) + 1e-12)


def finish(x, peak=-3.0, fi=0.0004, fo=0.008, drive=1.15, lowcut=25):
    """DC/rumble removal, soft-limit, normalise to peak dBFS, edge fades."""
    x = np.asarray(x, dtype=np.float64)
    x = hp(x, lowcut, 1)
    m = np.max(np.abs(x)) + 1e-12
    x = np.tanh(x / m * drive) / np.tanh(drive)
    nfi, nfo = max(2, int(fi * SR)), min(len(x), max(2, int(fo * SR)))
    x[:nfi] *= np.linspace(0, 1, nfi)
    x[-nfo:] *= np.linspace(1, 0, nfo) ** 1.5
    x = x / (np.max(np.abs(x)) + 1e-12) * 10 ** (peak / 20)
    return x.astype(np.float32)


def centroid(x):
    s = np.abs(np.fft.rfft(x)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return float((s * f).sum() / (s.sum() + 1e-12))


def band_energy(x, lo, hi):
    s = np.abs(np.fft.rfft(x)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return float(s[(f >= lo) & (f < hi)].sum() / (s.sum() + 1e-12))
