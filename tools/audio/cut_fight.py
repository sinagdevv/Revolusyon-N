"""Cuts the recordings of the fights, the menus and the places: `python tools/audio/cut_fight.py <folder of takes>`.

CUTS says which seconds of which take become which sound; several parts are variants. FILM lends a sound of the ult films to the
same move where no film plays (the real-time mode, replays, reduced motion). AIR makes the places: seamless stereo loops.
Every sound is as loud as LEVELS says (loudness of the loud part plus the gain in the manifest, dB), so a new take keeps the
balance of the fight. A take that is not in the folder keeps what is already in the game."""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from cut_takes import LICENSE, OUT, RAW, SR, ff, loudness
from cut_film import finish, save

SOURCE = "ElevenLabs eleven_text_to_sound_v3, cut by tools/audio/cut_fight.py"
FIST, STEP, TAP = [("hit.heavy", 1.26, 1.9), ("hit.heavy2", .13, .7), ("hit.heavy3", .04, .65)], [("scuff", 2.86, 3.1), ("scuff", 1.27, 1.5), ("scuff", 2.57, 2.75)], [("tap", .56, .7), ("tap", 1.86, 1.98), ("tap", 3.07, 3.2)]
CARD, DOOR = [("card1", .53, .68), ("card2", .67, .8)], [("door", .47, .8)]
# sound -> parts (take, from, to), fade-out in seconds, how loud it is heard, what it is
CUTS = {
    "block.light": ([("block.light", .31, .45), ("block.light", 1.13, 1.27), ("block.light", 1.88, 2.02), ("block.light", 2.82, 2.98)], .08, -17, "a blow stopped by a forearm"),
    "block.heavy": ([("block.heavy", 2.05, 2.45), ("block.heavy2", .28, .75), ("block.heavy3", .13, .6)], .2, -13, "a heavy blow stopped by a guard"),
    "parry": ([("parry", .79, 1.05), ("parry", 1.23, 1.5), ("parry", 1.77, 2.1)], .15, -15, "a blow slapped aside"),
    "clash": ([("clash", .92, 1.46)], .3, -14, "two blows meet"), "burst": ([("burst", .28, 1.5)], .5, -13, "a burst throws the other back"), "armor": ([("armor", 0, .45)], .2, -14, "a blow that does not move them"),
    "cancel": ([("stomp", .28, .7)], .2, -17, "a move cut short"), "hustle": ([("clap", .98, 1.3), ("clap", .36, .62)], .15, -19, "clapping to pump up"),
    "jump.takeoff": (STEP[1:], .08, -14, "feet leave the ground"), "move.dash": (STEP[:2], .08, -15, "a quick step"), "dodge": (STEP[::2], .08, -15, "stepping out of the way"),
    "hit.heavy": (FIST, .3, -10, "the weight under a big blow"), "hit.counter": (FIST[1:], .3, -15, "a blow that catches them mid-move"),
    "hit.knockdown": ([("hit.knockdown", .41, 1.2)], .3, -12, "a body on the street"), "ground.impact": ([("ground.impact", .45, 1.4)], .4, -13, "a body cracks the pavement"), "hit.wall": ([("hit.wall", .32, 1.3)], .35, -12, "a body against a roll-up gate"),
    "ko.final": ([("ko.final", 0, 2.6)], .9, -10, "the last blow"), "miss.light": ([("miss", .94, 1.08), ("miss", 1.79, 1.96), ("miss", 3.02, 3.2), ("miss", 3.95, 4.1)], .06, -17, "a quick swing that misses"),
    "miss.heavy": ([("miss", 1.78, 1.98, .8), ("miss", 3.01, 3.22, .8)], .08, -15, "a big swing that misses"), "critical.in": ([("heartbeat", .14, 2.2)], .3, -13, "their heart, near the end"),
    "super.charge": ([("fist", .8, 1.3)], .2, -16, "a fist closes before a heavy move"), "trap.trigger": ([("trap", .21, .7)], .2, -14, "a trap snaps shut"), "heal": ([("breath", 0, 1.5)], .3, -17, "a deep breath"),
    "fx.wail": ([("wail", .37, .78), ("wail", .87, 1.45), ("wail", 1.45, 2.05), ("wail", 2.05, 2.75)], .08, -16, "a bad karaoke note"),
    "m.suga-roll.bonus": ([("suga-roll.bonus", .34, 1.1)], .35, -12, "Bonus Round"), "m.suga-roll.allin": ([("suga-roll.allin", .38, 1.75)], .2, -12, "All In"), "m.suga-roll.reel": ([("suga-roll.reel", .26, 1.1)], .3, -14, "Reel Shot"),
    "m.suga-roll.coins": ([("suga-roll.coins", .4, 1.4)], .4, -17, "Coin Scatter"), "m.suga-roll.trap": ([("suga-roll.trap", 0, .5)], .2, -17, "Bonus Trap"), "m.suga-roll.boost": ([("suga-roll.boost", .29, 1.0)], .1, -14, "Power Bank Boost"),
    "m.marites.bonus": ([("marites.bonus", 0, 1.4)], .4, -14, "Hot Tea"), "m.marites.laundry": ([("marites.laundry", .06, 2.45)], .3, -13, "Laundry Day"), "m.marites.rumor": ([("marites.rumor", .39, 1.4)], .1, -15, "Spread Rumor"),
    "m.marites.gust": ([("marites.gust", .23, 1.1)], .2, -17, "Fan Gust"), "m.marites.trap": ([("marites.trap", 0, 1.0)], .3, -15, "Soap Spill"), "m.marites.boost": ([("marites.boost", .31, 1.35)], .2, -17, "Eavesdrop"),
    "m.boy-bakal.overtime": ([("boy-bakal.overtime", 0, 2.4)], .3, -13, "Overtime"), "m.boy-bakal.pipe": ([("boy-bakal.pipe", .19, 1.0)], .35, -14, "Pipe Toss"), "m.boy-bakal.splash": ([("boy-bakal.splash", .03, 1.3)], .4, -18, "Energy Splash"),
    "m.boy-bakal.smoke": ([("boy-bakal.smoke", .23, 1.6)], .4, -16, "Smoke Break"), "m.boy-bakal.ground": ([("boy-bakal.ground", .37, 1.5)], .5, -12, "Groundbreaker"),
    "m.lola-volta.bonus": ([("lola-volta.bonus", 0, 1.4)], .3, -14, "Wheelie"), "m.lola-volta.wheel": ([("lola-volta.wheel", 0, 2.3)], .4, -12, "High Voltage Wheel"), "m.lola-volta.market": ([("lola-volta.market", .32, 1.2)], .3, -15, "Market Day"),
    "m.lola-volta.beam": ([("lola-volta.beam", 0, .9)], .4, -14, "High Beam"), "m.lola-volta.trap": ([("lola-volta.trap", .26, 1.0)], .3, -15, "Live Wire"), "m.lola-volta.charge": ([("lola-volta.charge", .42, 1.1)], .3, -14, "Quick Charge"),
    "m.promptita.bonus": ([("promptita.bonus", 0, .7)], .3, -12, "Upscale"), "m.promptita.cat": ([("promptita.cat", .36, 1.3)], .2, -14, "Winged Cat"), "m.promptita.copy": ([("promptita.copy", .4, 1.3)], .2, -14, "Copy-Paste"),
    "m.promptita.twin": ([("rip", .33, 1.35)], .15, -15, "Duplicate"), "m.promptita.wall": ([("promptita.wall", .17, 1.1)], .4, -13, "Golden Wall"),
    "m.tomas-tagay.bonus": ([("tomas-tagay.bonus", .41, 1.2)], .4, -12, "One for the Road"), "m.tomas-tagay.buddy": ([("tomas-tagay.buddy", .37, .9)], .2, -14, "Drinking Buddy"), "m.tomas-tagay.chair": ([("tomas-tagay.chair", .25, 1.2)], .3, -15, "Flying Chair"),
    "m.tomas-tagay.lastround": ([("tomas-tagay.lastround", .4, 2.0)], .6, -13, "Last Round"), "m.tomas-tagay.spray": ([("tomas-tagay.spray", .7, 1.0)], .1, -17, "Beer Spray"),
    "m.hoardencia.bonus": ([("hoardencia.bonus", .18, .9)], .3, -12, "Bulk Discount"), "m.hoardencia.cake": ([("hoardencia.cake", .21, .7)], .2, -15, "Bundt Bomb"), "m.hoardencia.cart": ([("hoardencia.cart", .4, 1.4)], .3, -14, "Cart Shove"),
    "m.hoardencia.choco": ([("hoardencia.choco", .41, 1.4)], .3, -14, "Choco Roller"), "m.hoardencia.panic": ([("hoardencia.panic", .41, 2.2)], .5, -13, "Panic Buying"), "m.hoardencia.taste": ([("hoardencia.taste", .49, 1.3)], .2, -16, "Free Taste"),
    "m.mayor-bulsa.bodyguard": ([("mayor-bulsa.bodyguard", .32, 1.4)], .15, -14, "Bodyguard"), "m.mayor-bulsa.bonus": ([("mayor-bulsa.bonus", 0, 1.7)], .5, -12, "Landslide Win"), "m.mayor-bulsa.bribe": ([("mayor-bulsa.bribe", .19, 1.1)], .15, -15, "Bribe"),
    "m.mayor-bulsa.law": ([("mayor-bulsa.law", 0, .6)], .3, -13, "New Ordinance"), "m.mayor-bulsa.ribbon": ([("mayor-bulsa.ribbon", .27, .6)], .1, -14, "Ribbon Cutting"), "m.mayor-bulsa.tape": ([("mayor-bulsa.tape", .41, 1.1)], .1, -17, "Red Tape"),
    "ui.hover": (TAP, .05, -21, "something under the pointer"), "ui.radial_move": (TAP, .05, -22, "another slice of the wheel"), "ui.radial_skill": (TAP[::-1], .05, -21, "another skill on the wheel"),
    "ui.press": ([("press", 1.57, 1.67), ("press2", .19, .33), ("press3", .28, .42)], .05, -21, "a button"), "ui.radial_select": ([("press", 3.44, 3.57), ("press2", .19, .33)], .05, -19, "a skill picked"), "ui.radial_category": ([("press3", .28, .42), ("press", 3.44, 3.57)], .05, -20, "a kind of skill picked"),
    "ui.fighter_hover": (CARD, .04, -20, "a fighter under the pointer"), "ui.help": (CARD[::-1], .04, -21, "a hint opens"), "ui.confirm": ([("latch", 1.05, 1.4)], .15, -17, "a choice made"), "ui.radial_confirm": ([("latch3", .25, .55)], .12, -20, "the plan locked in"),
    "ui.lock_in": ([("latch2", .42, .62)], .1, -21, "a player is ready"), "ui.back": ([("page", 2.1, 2.6)], .15, -18, "one step back"), "ui.whip": ([("page", 2.1, 2.6, .85)], .2, -26, "a sign flies past"), "ui.radial_cancel": ([("page", 2.2, 2.4)], .08, -19, "a choice taken back"),
    "ui.error": (DOOR, .2, -17, "not possible"), "ui.radial_locked": (DOOR, .2, -18, "not enough meter"), "ui.spot": ([("spot", .13, .9)], .3, -20, "a spotlight comes on"), "ui.tutorial_ok": ([("clap", .98, 1.3)], .15, -18, "a lesson done"),
}
# sound -> the film sound it borrows, how loud it is heard, what it is
FILM = {
    "m.suga-roll.jackpot": ("f.suga-roll.film.pour", -14, "Jackpot 777"), "m.marites.town": ("f.marites.film.murmur", -14, "Talk of the Town"), "m.boy-bakal.demo": ("f.boy-bakal.film.collapse", -13, "Demolition Day"), "m.boy-bakal.bonus": ("f.boy-bakal.film.rebar", -14, "Rebar Rise"),
    "m.lola-volta.mecha": ("f.lola-volta.film.rise", -14, "Mecha Lola"), "m.promptita.master": ("f.promptita.film.beast", -13, "Masterpiece"), "m.tomas-tagay.karaoke": ("f.tomas-tagay.film.blast", -13, "Karaoke Night"), "m.tomas-tagay.drink": ("f.tomas-tagay.film.gulp", -14, "Bottoms Up"),
    "m.hoardencia.avalanche": ("f.hoardencia.film.avalanche", -13, "Warehouse Avalanche"), "m.mayor-bulsa.approved": ("f.mayor-bulsa.film.giant", -12, "APPROVED!"),
    "f.promptita.typing": ("f.promptita.film.typing", -21, "typing a prompt"), "f.promptita.generate": ("f.promptita.film.paint", -17, "the picture appears"), "f.promptita.glitch_fail": ("f.promptita.film.jam", -16, "the picture falls apart"),
    "ui.dive": ("super.film.switch", -20, "going in"), "ui.huss": ("super.film.title", -18, "HUSS!"),
}
# place -> stretches of the take put one after another, how loud it is heard
AIR = {"street": ([(.05, 19.9)], -31), "night": ([(13.95, 19.9), (.05, 10.3)], -31), "barangay": ([(.05, 19.9)], -32), "cubao": ([(.05, 19.9)], -31), "hall": ([(.05, 19.9)], -30), "manila_bay": ([(.05, 19.9)], -31), "monumento": ([(.05, 19.9)], -30)}
RANK = {"ko": 95, "critical": 88, "super": 80, "parry": 75, "burst": 75, "clash": 72, "hit": 65, "trap": 62, "block": 60, "armor": 60, "ground": 60, "m": 66, "f": 55, "fx": 55, "ui": 28}


def join(a, b, k):
    t = np.linspace(0, np.pi / 2, k)[:, None]; return np.concatenate([a[:-k], a[-k:] * np.cos(t) + b[:k] * np.sin(t), b[k:]])


def main(folder):
    mp = os.path.join(OUT, "sfx.manifest.json"); man = json.load(open(mp)); S = man["sounds"]; path = lambda n: os.path.join(folder, n + ".mp3"); cache = {}
    for n in {p[0] for c in CUTS.values() for p in c[0]}:
        if os.path.exists(path(n)): cache[n] = ff(["-i", path(n), *RAW, "-"])

    def piece(p, fade, level):
        x = cache[p[0]][int(p[1] * SR):int(p[2] * SR)]
        if len(p) > 3: x = ff([*RAW, "-i", "-", "-af", f"asetrate={int(SR * p[3])},aresample={SR}", *RAW, "-"], x)
        z = finish(x, fade, max(-19, min(-12, level)), 45 if level >= -13 else 70); pk = np.abs(z).max(); return z * min(.67 / pk, max(1, .52 / pk))   # the encoder can add a little on top

    def entry(id, files, dur, gain, usage, **more):
        old = S.get(id, {}); kind = id.split(".")[0]
        for f in old.get("files", []):
            if f not in files and ".film." not in f and os.path.exists(os.path.join(OUT, "..", f)): os.remove(os.path.join(OUT, "..", f))
        S[id] = dict(files=files, bus=old.get("bus", "ui" if kind == "ui" else "combat"), priority=old.get("priority", RANK.get(kind, 50)), voices=old.get("voices", 2), cooldownMs=old.get("cooldownMs", 60), gainDb=round(float(gain), 1), pitchCents=[-30, 30] if len(files) < 2 else [-45, 45],
                     duration=round(dur, 3), layers=["recording"], source=SOURCE, license=LICENSE, usage=usage, replace="new take through tools/audio/cut_fight.py, or a file with the same name", **more)

    def sound(id):
        parts, fade, level, _ = CUTS[id]
        if any(p[0] not in cache for p in parts): return None
        out = [piece(p, fade, level) for p in parts]; loud = np.mean([loudness(z) for z in out]); names = [f"{id}.{n + 1}.ogg" if len(out) > 1 else f"{id}.ogg" for n in range(len(out))]
        out = [z * min(10 ** ((loud - loudness(z)) / 20), .67 / np.abs(z).max()) for z in out]
        out = [z * max(1, .47 / np.abs(z).max()) for z in out]
        return id, names, max(save(z, os.path.join(OUT, f), "80k") for z, f in zip(out, names)), level - np.mean([loudness(z) for z in out]), [f"{loudness(z):.0f}/{20 * np.log10(np.abs(z).max()):.0f}" for z in out]
    with ThreadPoolExecutor(8) as p: made = [d for d in p.map(sound, CUTS) if d]
    for id, names, dur, gain, note in made: entry(id, ["sfx/" + n for n in names], dur, gain, CUTS[id][3]); print(f"  {id:26s} {dur:.2f}s gain {gain:+.0f}  {' '.join(note)}")

    if "ko.final" in cache and "hit.heavy2" in cache:   # both fall: a second blow right behind the first
        a, b = piece(("hit.heavy2", .13, .7), .3, -12), piece(("ko.final", 0, 2.2), .9, -11); z = np.zeros(int(2.45 * SR)); z[:len(a)] += a; k = int(.17 * SR); z[k:k + len(b)] += b; z = finish(z, .5, -11, 35); z *= min(1, .67 / np.abs(z).max())
        entry("ko.double", ["sfx/ko.double.ogg"], save(z, os.path.join(OUT, "ko.double.ogg"), "80k"), -10 - loudness(z), "both fall at once")
    for id, (film, level, usage) in FILM.items():
        f = S[film]; loud = np.mean([loudness(ff(["-i", os.path.join(OUT, "..", n), *RAW, "-"])) for n in f["files"]]); entry(id, list(f["files"]), f["duration"], level - loud, usage)

    for id, (parts, level) in AIR.items():
        p = path("amb." + id); st = ["-f", "f32le", "-ar", str(SR), "-ac", "2"]
        if not os.path.exists(p): continue
        x = ff(["-i", p, *st, "-"]).reshape(-1, 2); cut = [x[int(a * SR):int(b * SR)] for a, b in parts]; y = cut[0]; k = int(.9 * SR)
        for c in cut[1:]: y = join(y, c, k)
        t = np.linspace(0, np.pi / 2, k)[:, None]; y = np.concatenate([y[:k] * np.sin(t) + y[-k:] * np.cos(t), y[k:-k]])   # the end grows into the beginning
        y = ff([*st, "-i", "-", "-af", f"highpass=f=40,volume={.6 / np.abs(y).max():.4f}", *st, "-"], y.reshape(-1)).reshape(-1, 2); y = np.roll(y, -SR, axis=0); y = y * (.6 / np.abs(y).max()); f = f"amb.{id}.ogg"
        ff([*st, "-i", "-", "-c:a", "libopus", "-b:a", "72k", os.path.join(OUT, f)], y.reshape(-1)); g = level - loudness(y.mean(1)); entry("amb." + id, ["sfx/" + f], len(y) / SR, g, f"the air of a place: {id}", loop=True); S["amb." + id]["pitchCents"] = [0, 0]; print(f"  amb.{id:22s} {len(y) / SR:.1f}s gain {g:+.0f}")

    gone = [k for k, v in S.items() if v["layers"] != ["recording"]]
    if gone: print(len(gone), "sounds in the manifest are not recordings:", " ".join(gone))
    man["sounds"] = dict(sorted(S.items())); json.dump(man, open(mp, "w"), indent=1)


if __name__ == "__main__": main(sys.argv[1])
