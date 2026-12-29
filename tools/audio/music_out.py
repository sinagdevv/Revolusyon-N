"""Stingers + encoding + manifest for render_music.py"""
import json, subprocess, pathlib
import numpy as np
from music_dsp import *

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'audio' / 'music'
SRC = 'original synthesis, tools/audio/render_music.py'
LIC = 'original work for REVOLUSYON (project-owned)'


def sw(n, f0, f1, bw=.5):
    """swept band-pass noise f0->f1 (exponential), overlap-add chunks"""
    out = np.zeros(n); h = 1024; z = noise(n + 2 * h)
    for i in range(0, n, h):
        fc = f0 * (f1 / f0) ** (i / max(n, 1)); seg = z[i:i + 2 * h]
        seg = bp(seg, fc * (1 - bw / 2), fc * (1 + bw / 2), 2) * np.hanning(len(seg))
        k = min(len(seg), n - i); out[i:i + k] += seg[:k]
    return out / (np.std(out) + 1e-9)


def crush(x, bits=5, hold=6):
    y = np.repeat(x[::hold], hold)[:len(x)]; q = 2 ** (bits - 1)
    return np.round(y * q) / q


def wobble_bass(f, dur, vel=1, rate=6, depth=.03):
    n = int(dur * SR); t = tt(n); fr = f * (1 + depth * np.sin(2 * np.pi * rate * t))
    y = lp(saw(fr, n) * .6 + sqr(fr, n, .4) * .4, 700) + .8 * np.sin(2 * np.pi * np.cumsum(fr) / SR)
    return fade(np.tanh(2 * y) * np.exp(-t / (dur * .8)) * vel * .6, .04)


def wah(f0, f1, dur, vel=1):
    n = int(dur * SR); t = tt(n); fr = np.linspace(f0, f1, n) if f1 else np.full(n, f0)
    s = saw(fr, n); u = np.sin(np.pi * np.clip(t / dur, 0, 1))
    y = lp(s, 450) * (1 - u * .7) + bp(s, 700, 1700) * u * .9
    return fade(y * np.minimum(1, t / .03) * np.exp(-t / (dur * 1.5)) * vel * .7, .05)


def S_(t): return int(t * SR)
def fz(m): return float(mtof(m))


def stinger(dur, build, rt=1.2, wet=.3, peak=-3.0, cut=None):
    m = Mix(S_(dur), wrap=False); build(m)
    d = reverb(m.d, rt, wet, seed=3, circular=False)
    if cut:
        c0 = S_(cut); d[:, c0 - 384:c0] *= np.linspace(1, 0, 384); d[:, c0:] = 0
    d = d * limiter_curve(d, peak, circular=False)
    d = fade(d, .05, .0)
    return d * (10 ** (peak / 20) / np.abs(d).max())


def st_victory(m):
    for t, mid, dd in ((0, 62, .2), (.25, 65, .2), (.5, 69, .2), (.75, 74, .45)): m.add(S_(t), brass(fz(mid), dd, 1.0, 2600), 0)
    m.add(0, kick(1.1), 0); m.add(0, crash(.7, .8), 0)
    for t, ch_ in ((1.0, [58, 62, 65, 70]), (1.5, [60, 64, 67, 72])):
        for mid in ch_: m.add(S_(t), brass(fz(mid), .42, .55, 2400), -.2 + .1 * (mid % 5))
        m.add(S_(t), kick(.9), 0)
    for k in range(6): m.add(S_(1.72 + k * .045), snare(.4 + .1 * k), 0)
    for mid in (50, 57, 62, 65, 69, 74): m.add(S_(2.0), brass(fz(mid), 1.4, .6, 2800), (mid % 7 - 3) / 5)
    m.add(S_(2.0), kick(1.2), 0); m.add(S_(2.0), crash(.9, 1.2), .1); m.add(S_(2.0), gong(fz(50), 1.0, 2.4), 0)
    n = S_(1.6); m.add(S_(2.0), np.sin(2 * np.pi * fz(26) * tt(n)) * np.exp(-tt(n) / .9) * .8, 0)
    for k, mid in enumerate((86, 89, 93, 98, 93)): m.add(S_(2.25 + k * .09), bell(fz(mid), .9, .35), -.5 + .25 * k)


def st_defeat(m):
    for t, f0, f1, dd in ((0, 440, 0, .38), (.45, 392, 0, .38), (.9, 349, 0, .38), (1.4, 294, 220, 1.1)):
        m.add(S_(t), wah(f0, f1, dd, .9), 0); m.add(S_(t), ks(f0 / 2, 1.0, .5, .5, .4), -.4)
    n = S_(1.6); t = tt(n); f = 73 * np.exp(-t * .4)
    y = np.tanh(2.5 * (lp(saw(f, n), 400) + np.sin(2 * np.pi * np.cumsum(f) / SR))) * np.exp(-t / .9) * .8
    m.add(S_(1.5), fade(y, .1), 0); m.add(S_(1.5), kick(.8, 40, 80, .3), 0)
    m.add(S_(3.0), bell(fz(86), .5, .35), .3); m.add(S_(3.0), rim(.5), .3)


def st_ko_break(m):
    m.add(0, kick(1.3, 36, 170, .38, .5, 2.5), 0)
    m.add(0, lp(noise(S_(.6)), 220, 2) * np.exp(-tt(S_(.6)) / .22) * 1.5, 0)
    m.add(0, gong(fz(38), .8, 1.0), 0)
    L = S_(.7); t = tt(L)
    x = (sw(L, 300, 9000, .8) * .7 + sum(lp(saw(fz(mid), L), 2000) for mid in (50, 57, 62, 65)) * .15) * np.exp(-t / .5)
    m.add(S_(.15), np.stack([x[::-1], np.roll(x[::-1], 40)]) * .7, 0)
    m.d[:, S_(.88):] = 0


def st_lock(m):
    n = S_(1.1); m.add(0, sw(n, 300, 7000, .7) * np.linspace(0, 1, n) ** 2 * .5, 0)
    for i, mid in enumerate((62, 65, 67, 69, 72, 74, 77, 81)):
        m.add(S_(1.05 * (1 - (1 - i / 8) ** 1.7)), ks(fz(mid), .35, .7, .3, .1), -.5 + .14 * i)
    m.add(S_(1.15), kick(.9, 52, 100, .1), 0)
    for mid in (50, 57, 62, 69): m.add(S_(1.15), brass(fz(mid), .15, .55, 2800, .06), 0)


def st_critical(m):
    m.add(0, kick(1.3, 38, 140, .3, .4, 2.5), 0); m.add(0, gong(fz(50), .8, 1.3), 0)
    for t, v in ((.42, .9), (.56, .7), (.88, .75), (1.02, .55)):
        n = S_(.22); m.add(S_(t), np.sin(2 * np.pi * fz(26) * tt(n)) * np.exp(-tt(n) / .07) * v * 1.2, 0)
    m.add(0, lp(noise(S_(1.2)), 120) * np.exp(-tt(S_(1.2)) / .6) * 1.2, 0)
    n = S_(1.1); m.add(S_(.02), np.sin(2 * np.pi * fz(57) * tt(n)) * np.exp(-tt(n) / .5) * .15, .2)


def st_return(m):
    for i, mid in enumerate((69, 65, 62)): m.add(S_(.05 + i * .13), ks(fz(mid), .6, .6, .4, .3), .3 - .3 * i)
    n = S_(.7); x = sw(n, 5000, 300, .8) * np.hanning(n) ** .5 * .5; m.add(0, np.stack([x, np.roll(x, 30)]), 0)
    m.add(S_(.1), gong(fz(62), .6, .9), 0); m.add(0, kick(.6, 44, 60, .22), 0)


def st_accent1(m):
    m.add(0, gong(fz(62), 1.0, .9), -.2); m.add(S_(.01), gong(fz(69), .8, .8), .2); m.add(0, rim(.5), 0)


def st_accent2(m):
    for i, mid in enumerate((65, 67, 69, 72, 74)): m.add(S_(i * .06), ks(fz(mid), .5, .75, .5, .2), -.4 + .2 * i)
    m.add(S_(.3), gong(fz(74), .6, .5), .3)


def st_accent3(m):
    m.add(0, conga(.9, 330), -.3); m.add(S_(.07), conga(.9, 235, True), .3); m.add(0, bass_pl(fz(38), .4, .9, 1, .9), 0)
    m.add(S_(.1), bell(fz(81), .5, .35), .2)


def st_suga(m):
    for i in range(7): m.add(S_(.34 * (1 - (1 - i / 7) ** .5)), rim(.5, 2200 + 150 * i), 0)
    for i, mid in enumerate((74, 77, 81, 84, 86)): m.add(S_(.3 + i * .06), bell(fz(mid), .35, .5, 3.5, 1.5), -.5 + .25 * i)
    for mid in (74, 81, 86): m.add(S_(.62), bell(fz(mid), .6, .5, 3.5, 1.8), 0)
    m.add(S_(.62), ks(fz(50), .5, .6, .4, .2), 0)


def st_boy(m):
    n = S_(.9); t = tt(n); y = 0
    for r, a, tau in ((1, 1, .35), (2.76, .7, .22), (5.4, .5, .12), (8.93, .3, .07), (11.34, .2, .04)): y = y + a * np.sin(2 * np.pi * 520 * r * t + RNG.uniform(0, 6)) * np.exp(-t / tau)
    y = np.tanh(1.5 * (y + hp(noise(n), 2000) * np.exp(-t / .006) * .7))
    m.add(0, y * .8, 0); m.add(S_(.01), kick(1.1, 40, 100, .25), 0)
    for k in range(2): m.add(S_(.12 + .06 * k), brass(fz(38), .9 - .06 * k, .9, 650), 0)
    m.add(S_(.12), brass(fz(45), .8, .6, 600), 0); m.add(S_(.45), y * .5, .2)


def st_marites(m):
    for t, a_ in ((0, .5), (.3, .4), (.62, .5)):
        n = S_(.2); m.add(S_(t), bp(noise(n), 3000, 9000) * np.hanning(n) * a_, .3 if t != .3 else -.3)
    for i, mid in enumerate((62, 65, 67, 69, 72)): m.add(S_(.1 + i * .1), ks(fz(mid + 12), .6, .75, .5, .2), -.4 + .2 * i)
    m.add(S_(.62), ks(fz(81), .6, .7, .5, .2), .2); m.add(S_(.64), ks(fz(74), .6, .6, .5, .2), -.1)


def st_lola(m):
    n = S_(.25); t = tt(n); z = hp(noise(n), 3000) * (RNG.random(n) > .5) * np.exp(-t / .08)
    zap = saw(300 + 5700 * np.exp(-t / .03), n) * np.exp(-t / .1) * (1 + sine(130, n) * .6)
    m.add(0, np.tanh(2 * (z * .6 + zap * .5)) * .8, 0)
    n = S_(.8); t = tt(n); f = 70 + 200 * (t / .8) ** 1.5
    mot = lp(saw(f, n), 900) * (1 + .3 * sine(9 + 25 * t, n)) * np.minimum(1, t / .05) * .6
    whine = np.sin(2 * np.pi * np.cumsum(500 + 1400 * (t / .8) ** 1.3) / SR) * .12
    m.add(S_(.15), fade((mot + whine) * np.linspace(.3, 1, n), .08), 0)
    for mid in (74, 81): m.add(S_(.85), bell(fz(mid), .4, .5), 0)


def st_prompt(m):
    seq = (74, 77, 81, 86, 81, 77, 86, 89, 81, 86)
    for i, mid in enumerate(seq):
        n = S_(.07); x = crush(sqr(fz(mid), n, .3) * .5, 4, 3) * np.exp(-tt(n) / .05); m.add(S_(i * .065), fade(x, .01), -.4 + .09 * i)
    g = np.concatenate([crush(sqr(fz(93), S_(.04), .5) * .4, 3, 8)] * 5); m.add(S_(.68), g, .2)
    for mid in (74, 77, 81, 86): m.add(S_(.9), crush(sqr(fz(mid), S_(.3), .4) * .3, 5, 2) * np.exp(-tt(S_(.3)) / .15), 0)


def st_tomas(m):
    for t, mid, dd in ((0.08, 38, .3), (.4, 38, .15), (.55, 41, .25), (.85, 33, .45)): m.add(S_(t), wobble_bass(fz(mid), dd, 1.0, 6.5, .035), 0)
    n = S_(.3)
    for f, v in ((3100, .5), (4500, .35)): m.add(0, np.sin(2 * np.pi * f * tt(n)) * np.exp(-tt(n) / .08) * v * .3, .4)
    t = tt(n); g = np.sin(2 * np.pi * np.cumsum(700 - 400 * t / .3) / SR) * (.5 + .5 * sine(22, n)) * np.hanning(n) * .35
    m.add(S_(.3), g, -.3)


def st_hoard(m):
    for i, mid in enumerate((81, 86, 89, 93)): m.add(S_(.03 + i * .08), ks(fz(mid), .6, .8, .35, .03), -.4 + .27 * i)
    for k in range(9):
        n = S_(.03); m.add(S_(.3 + k * .045 + RNG.uniform(0, .02)), bp(noise(n), 2000, 9000) * np.hanning(n) * RNG.uniform(.3, .6), RNG.uniform(-.7, .7))
    for mid in (93, 98): m.add(S_(.62), bell(fz(mid), .5, .35, 4.1, 1.2), 0)
    n = S_(.35); m.add(S_(.05), hp(noise(n), 5000) * (RNG.random(n) > .85) * np.hanning(n) * .25, .3)


def st_mayor(m):
    for t, mid, dd in ((0, 57, .14), (.17, 57, .14), (.34, 62, .55)): m.add(S_(t), brass(fz(mid), dd, 1.0, 2400), 0)
    for mid in (50, 57, 62, 65, 69): m.add(S_(.34), brass(fz(mid), .5, .45, 2200), (mid % 5 - 2) / 4)
    m.add(S_(.34), kick(1.0), 0); m.add(S_(.9), snare(1.0, 170, .1), 0); m.add(S_(.9), kick(1.1, 45, 90, .2), 0); m.add(S_(.9), rim(.9, 700), 0)
    for mid, t in ((89, .98), (93, 1.03)): m.add(S_(t), bell(fz(mid), .3, .5, 3.9, 1.5), .3)


# name: (duration, builder, usage, reverb rt60, reverb wet)
STINGERS = {
    'victory': (4.2, st_victory, 'win screen', 1.6, .3), 'defeat': (3.6, st_defeat, 'lose screen (wry)', 1.2, .25),
    'ko_break': (1.15, st_ko_break, 'right after the final blow: music breathes', 1.0, .25), 'lock_tension': (1.4, st_lock, 'both players locked in', .8, .2),
    'critical_in': (1.3, st_critical, 'a fighter enters critical health', 1.2, .25), 'return_plan': (1.0, st_return, 'back to planning phase', 1.0, .25),
    'menu_accent_1': (.85, st_accent1, 'mode selection interaction 1', 1.0, .3), 'menu_accent_2': (.8, st_accent2, 'mode selection interaction 2', 1.0, .3),
    'menu_accent_3': (.75, st_accent3, 'mode selection interaction 3', .9, .25),
    'confirm.suga-roll': (1.25, st_suga, 'Suga-Roll confirm: coin/slot-reel arp', .8, .2), 'confirm.boy-bakal': (1.3, st_boy, 'Boy Bakal confirm: anvil + low brass', .9, .2),
    'confirm.marites': (1.2, st_marites, 'Marites confirm: gossip pluck lick', .9, .25), 'confirm.lola-volta': (1.3, st_lola, 'Lola Volta confirm: zap + e-bike rise', .8, .2),
    'confirm.promptita': (1.2, st_prompt, 'Promptita confirm: digital arp + glitch', .7, .15), 'confirm.tomas-tagay': (1.3, st_tomas, 'Tomas Tagay confirm: wobbly bass + bottle', .8, .2),
    'confirm.hoardencia': (1.2, st_hoard, 'Hoardencia confirm: cake-box pluck + rattle', .9, .25), 'confirm.mayor-bulsa': (1.4, st_mayor, 'Mayor Bulsa confirm: pompous brass + stamp', .9, .2)}


def encode(x, path):
    pcm = np.ascontiguousarray(x.T.astype('<f4')).tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '96k',
                    '-application', 'audio', '-vbr', 'on', str(path)], input=pcm, check=True)


def run(TRACKS, which):
    OUT.mkdir(parents=True, exist_ok=True)
    mp = OUT / 'music.manifest.json'
    man = json.loads(mp.read_text()) if mp.exists() else {'version': 1, 'tracks': {}, 'stingers': {}}
    for name in [w for w in which if w in TRACKS]:
        if man['tracks'].get(name, {}).get('produced'): print(f'{name}: a produced song (cut_loop.py), left alone'); continue
        c, S, gains, roles = TRACKS[name]()
        st, gr, frac = master(S, gains)
        full = sum(st.values())
        print(f'{name}: loop {c.N / SR:.4f}s  LUFS {lufs(full):.1f}  peak {peak_db(full):.2f}  limiter max GR {gr:.3f} ({frac * 100:.1f}% of samples)', flush=True)
        stems = {}
        for k, v in st.items():
            encode(v, OUT / f'{name}.{k}.ogg'); stems[k] = {'file': f'music/{name}.{k}.ogg', 'role': roles[k][0], 'description': roles[k][1]}
        man['tracks'][name] = {'bpm': c.bpm, 'beatsPerBar': 4, 'bars': 16, 'key': 'D minor', 'loopSeconds': round(c.N / SR, 4), 'loopSamples': c.N,
                               'stems': stems, 'source': SRC, 'license': LIC,
                               'replace': 'drop files with the same names in public/audio/music; keep loopSeconds, bpm and the 16-bar grid, stems phase-aligned, seamless loop'}
    if 'stingers' in which:
        for k, (dur, fn, usage, rt, wet) in STINGERS.items():
            if man['stingers'].get(k, {}).get('produced'): continue
            x = stinger(dur, fn, rt + (.5 if dur > 2 else 0), wet, cut=.9 if k == 'ko_break' else None)
            encode(x, OUT / f'{k}.ogg'); print(f'{k}: {dur}s peak {peak_db(x):.1f}', flush=True)
            man['stingers'][k] = {'file': f'music/{k}.ogg', 'duration': dur, 'usage': usage, 'source': SRC, 'license': LIC,
                                  'replace': 'drop a file with the same name into public/audio/music; D minor compatible, same duration +-0.2s'}
    mp.write_text(json.dumps(man, indent=2))
