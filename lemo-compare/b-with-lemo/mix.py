"""Waiting Weather: score, foley and ambience from events.json → out/mix.wav (48 kHz stereo).
Score follows the cue map in TREATMENT.md §6 (80 bpm, a beat = 0.75 s); every foley hit comes from window.EV.
Run with the library's Python: "$LIB/.venv/bin/python" mix.py (LIB is read from the environment)."""
import json, os, sys
import numpy as np
import soundfile as sf
sys.path.insert(0, os.path.join(os.environ['LIB'], 'core', 'audio'))
from sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, brown, thump, compress, limit, add

HERE = os.path.dirname(os.path.abspath(__file__))
ev = json.load(open(os.path.join(HERE, 'events.json')))
DUR = ev['dur']; N = int(DUR * SR)
B = lambda n: n * .75
rng = np.random.default_rng(11)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
seg = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
tt = np.arange(N) / SR

amb, fol, mus = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2))

# ---- ambience: rain on glass (two decorrelated noise beds), plinks, warm room tone after the door ----
def bed(seed):
    g = np.random.default_rng(seed).standard_normal(N)
    return hp(lp(g, 5200), 380) * .55 + lp(g, 900) * .25
rain_k = 1 - .55 * seg(tt, 11.25, 13.4)                       # thins as the room warms, never stops (L-cut over the end)
rain_k *= np.minimum(1, tt / .6)
amb[:, 0] = norm(bed(1)) * .30 * rain_k; amb[:, 1] = norm(bed(2)) * .30 * rain_k
for k in range(140):                                          # drops on the glass: tiny high pings
    at = rng.uniform(.3, DUR - .1); f = rng.uniform(2400, 5200); d = .05
    ping = np.sin(2 * np.pi * f * t_(d)) * env_exp(d, .008) * rng.uniform(.03, .09) * (1 - .5 * (at > 11.25))
    add(amb, ping, at, 1, rng.uniform(-.7, .7))
room = lp(brown(DUR), 220) * .10 * seg(tt, 11.25, 12.6)      # a warm room, once the door is open
amb[:, 0] += room; amb[:, 1] += room

# ---- foley, one sound per visible action ----
def brush(d=.9):                                              # paper brush rustle: band-passed noise, light tremolo
    x = bp(noise(d), 1800, 6500) * (.7 + .3 * np.sin(2 * np.pi * 13 * t_(d)) ** 2)
    return norm(x * np.sin(np.pi * t_(d) / d) ** 1.5) * .22
def pencil(d=.9):                                             # graphite scratch in short words
    x = bp(noise(d), 2500, 7000); g = (np.sin(2 * np.pi * 7.5 * t_(d)) > -.2).astype(float)
    return norm(x * lp(g, 40) * np.minimum(1, t_(d) / .02) * np.minimum(1, (d - t_(d)) / .05)) * .16
def dab():
    d = .07; return norm(bp(noise(d), 900, 3500) * env_exp(d, .015)) * .12
def latch():                                                  # metal latch: two clicks and a small resonance
    d = .25; x = np.zeros(int(d * SR))
    for at, f in [(0, 2100), (.09, 1500)]:
        s = int(at * SR); c = hp(noise(.03), 1500) * env_exp(.03, .003) + .5 * np.sin(2 * np.pi * f * t_(.03)) * env_exp(.03, .01)
        x[s:s + len(c)] += c
    return norm(x) * .5
def keys():
    d = .5; x = sum(np.sin(2 * np.pi * f * t_(d) + rng.random() * 6) * env_exp(d, rng.uniform(.04, .12)) * (t_(d) > o)
                    for f, o in zip(rng.uniform(3000, 7500, 8), rng.uniform(0, .25, 8)))
    return norm(hp(x, 1500)) * .16
def cloth():
    d = .35; return norm(lp(noise(d), 1200) * np.sin(np.pi * t_(d) / d) ** 2) * .12

for e in ev['ev']:
    at, ty = e['t'], e['type']
    if ty == 'brush': add(fol, brush(e.get('d', .9)), at, 1, e.get('pan', 0))
    elif ty == 'dab':
        for i in range(e.get('n', 6)): add(fol, dab(), at + i * .07, 1, -.6 + i * .15)
    elif ty == 'pencil': add(fol, pencil(e.get('d', .9)), at + .25, 1, .45)
    elif ty == 'strike': add(fol, pencil(.4) * 1.3, at, 1, .45)
    elif ty == 'cloth': add(fol, cloth(), at, 1, .2)
    elif ty == 'paw': add(fol, thump(.35, 90) * .5, at, 1, .2)
    elif ty == 'latch': add(fol, latch(), at, 1, .7)
    elif ty == 'keys': add(fol, keys(), at, 1, .7)

# ---- score: kalimba, glockenspiel, soft pad (the style's palette; no piano and strings) ----
def kalimba(m, v=1.0, d=2.4):
    f = hz(m); x = np.sin(2 * np.pi * f * t_(d)) * env_exp(d, .55) + .35 * np.sin(2 * np.pi * f * 5.95 * t_(d)) * env_exp(d, .05)
    x[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR))
    return x * .16 * v
def glock(m, v=1.0, d=2.8):
    f = hz(m); x = sum(a * np.sin(2 * np.pi * f * r * t_(d)) * env_exp(d, tau) for r, a, tau in [(1, 1, .9), (2.76, .4, .3), (5.4, .2, .12)])
    return x * .12 * v
def pad(ms, t0, t1, att=.8, rel=.8, v=1.0):
    d = t1 - t0 + rel; tt_ = t_(d); x = np.zeros(len(tt_))
    for m in ms:
        for det in (-.07, .07):
            f = hz(m + det); x += np.sin(2 * np.pi * f * tt_) + .25 * np.sin(4 * np.pi * f * tt_)
    e = np.minimum(1, tt_ / att) * np.clip((t1 - t0 + rel - tt_) / rel, 0, 1)
    return lp(x * e, 2400) / len(ms) * .05 * v

for b, m, p in [(0, 62, -.3), (1, 65, -.1), (2, 69, .1), (3, 74, .3)]:      # one note per painted element
    add(mus, kalimba(m), B(b), 1, p)
for b, m in [(4, 69), (6, 65), (8, 64), (9, 62)]:
    add(mus, kalimba(m, .8), B(b), 1, .1)
add(mus, pad([57, 62, 65, 69], B(4), B(10) - .55, att=1.2, rel=.55), B(4), 1, 0)   # Dm, out by beat 10: silence 1
add(mus, glock(81, .7), B(12), 1, .3)                                               # the rise
F = [53, 57, 60, 64, 67]                                                            # F major add9 bloom, after silence 2
add(mus, pad(F, B(15), DUR - .2, att=1.0, rel=1.2, v=1.2), B(15) + .05, 1, 0)
for i, m in enumerate([65, 69, 72, 76, 79]): add(mus, kalimba(m, .85), B(15.5) + i * B(.5), 1, -.3 + i * .15)
add(mus, kalimba(77, 1.0, d=3.0), B(19), 1, .1)                                    # last note rings out

# silence 2: a breath before the door, music and foley dip (rain stays)
dip = 1 - .85 * seg(tt, 10.75, 10.85) * (1 - seg(tt, 11.2, 11.25))
mus *= dip[:, None]; fol *= (1 - .5 * (1 - dip))[:, None]

mix = amb * 1.0 + fol * 1.0 + mus * 1.1
mix = np.stack([compress(mix[:, 0], .35, 2.5), compress(mix[:, 1], .35, 2.5)], 1)
mix = np.stack([limit(mix[:, 0], .9), limit(mix[:, 1], .9)], 1)
fade = np.minimum(1, (DUR - tt) / .6)[:, None]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), (mix * fade).astype(np.float32), SR)
print('out/mix.wav', round(DUR, 2), 's')
