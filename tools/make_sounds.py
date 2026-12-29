#!/usr/bin/env python3
"""Makes public/snd: guns, zombies, music and every spoken line. Nothing is sampled from anywhere: effects are synthesised
and the voices come from the open Kokoro speech model.
Needs: pip install sherpa-onnx==1.13.8 soundfile scipy, ffmpeg, node, and kokoro-multi-lang-v1_0 from
https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models .   Run: python3 tools/make_sounds.py MODEL_DIR [fx|voice|music]"""
import sys, os, json, hashlib, subprocess, tempfile, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR = 44100; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(ROOT, 'public/snd'); os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(4); want = sys.argv[2:] or ['fx', 'voice', 'music']
T = lambda d: np.arange(int(SR * d)) / SR
noise = lambda d: rng.standard_normal(int(SR * d))
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [max(20, lo), min(hi, SR * .47)], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR * .47), 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def mix(*l):
    y = np.zeros(max(int(o * SR) + len(x) for o, x in l))
    for o, x in l: i = int(o * SR); y[i:i + len(x)] += x
    return y
def norm(x, p=.9): m = np.abs(x).max(); return x * p / m if m > 0 else x
def sat(x, g): return np.tanh(x * g) / np.tanh(g)
def sweep(f0, f1, d, k=None): t = T(d); f = f1 + (f0 - f1) * np.exp(-t * (k or 5 / d)); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def room(d, bright, early, wet, seed=3):
    r = np.random.default_rng(seed); n = int(SR * d); ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / d); ir = lp(ir, bright, 1); ir /= np.sqrt((ir ** 2).sum()); e = np.zeros(n)
    for _ in range(early): e[int(r.uniform(.01, .12) * SR)] += r.uniform(.2, .6) * r.choice([-1, 1])
    return lambda x: np.concatenate([x, np.zeros(n - 1)]) + wet * fftconvolve(x, ir + e)
STREET = room(.9, 2400, 12, .36); HALL = room(2.2, 3000, 6, .5); SMALL = room(.3, 4200, 10, .3)
def save(name, x, br='80k', p=.9, fade=.01):
    x = norm(x, p); n = min(int(fade * SR), len(x)); x[-n:] *= np.linspace(1, 0, n) if fade else 1
    with tempfile.NamedTemporaryFile(suffix='.wav') as f: sf.write(f.name, x, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-b:a', br, os.path.join(OUT, name + '.mp3')], check=True)

def blast(size=1., bright=1., crack=1., body=1.):
    d = .5 * size ** .5 + .1; n = noise(d); t = T(d); snap = hp(noise(.012), 2500) * np.exp(-T(.012) * 420) * 1.6 * crack
    b = lp(n, 5400 * bright / size ** .4) * np.exp(-t * 32 / size ** .6) + .6 * lp(n, 900 / size ** .5) * np.exp(-t * 14 / size ** .7); th = sweep(190 / size ** .35, 44, d, 26) * np.exp(-t * 16 / size ** .5) * 1.15 * body
    return STREET(sat(mix((0, snap), (.0008, norm(b) * 1.1 + th)), 2.8))
def clack(f=2400, d=.03): return bp(noise(d), f * .7, f * 1.5) * np.exp(-T(d) * 130) + .4 * np.sin(2 * np.pi * f * .8 * T(d)) * np.exp(-T(d) * 160)
def ring(fs, d, k=9): t = T(d); return sum(a * np.sin(2 * np.pi * f * t + i) * np.exp(-t * k * (1 + i * .35)) for i, (f, a) in enumerate(fs))
def metal(f=620, d=.5, k=11): return ring([(f, 1), (f * 2.76, .6), (f * 5.4, .35), (f * 1.51, .3), (f * 8.9, .18)], d, k)
def whoosh(d=.22, lo=500, hi=3200): n = noise(d); t = T(d) / d; e = np.sin(np.pi * t ** .6) ** 2; return norm((bp(n, lo, lo * 2.4) * (1 - t) + bp(n, hi * .5, hi) * t) * e)
def thud(f=95, d=.24): return sat(mix((0, lp(noise(.05), 1500) * np.exp(-T(.05) * 90) * .8), (0, sweep(f * 1.9, f * .6, d) * np.exp(-T(d) * 20))), 2)
def crackle(d, dens=60, f=3500):
    y = np.zeros(int(SR * d))
    for _ in range(int(d * dens)): i = rng.integers(0, len(y) - 400); y[i:i + 400] += rng.uniform(.2, 1) * rng.standard_normal(400) * np.exp(-np.arange(400) / rng.uniform(15, 90))
    return bp(y, f * .4, f * 2.2)
def saw(f, d): p = np.cumsum(f if isinstance(f, np.ndarray) else np.full(int(SR * d), f)) / SR; return 2 * (p % 1) - 1
def wet(d=.25): t = T(d); return norm(sum(sweep(rng.uniform(300, 900), rng.uniform(90, 200), d) * np.exp(-t * 22) * rng.uniform(.3, 1) for _ in range(4)) + 1.4 * lp(noise(d), 1700) * np.exp(-t * 24))
def tone(f, d, k=5, h=(1, .4, .2)): t = T(d); return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * np.exp(-t * k) * np.minimum(1, t / .004)

TTS = None
def speak(text, voices, speed=1.):
    global TTS; import sherpa_onnx as so
    if TTS is None:
        D = sys.argv[1]; TTS = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=f'{D}/model.onnx', voices=f'{D}/voices.bin', tokens=f'{D}/tokens.txt', data_dir=f'{D}/espeak-ng-data', dict_dir=f'{D}/dict', lexicon=f'{D}/lexicon-us-en.txt'), num_threads=2)))
    a = TTS.generate(text, sid=voices, speed=speed); x = resample_poly(np.array(a.samples), 147, 80); i = np.where(np.abs(x) > .012)[0]; return x[max(0, i[0] - 400):i[-1] + 2500] if len(i) else x
CAST = dict(june=(9, 1.03, 1.0), dutch=(17, .95, .95), kit=(2, 1.1, 1.03), sully=(16, 1.04, .99), doc=(5, 1.0, .98), abel=(27, .88, .93), moose=(14, 1.0, .88), wren=(10, .95, .98), pip=(18, 1.15, 1.1), nan=(21, .92, .92), rook=(11, 1.0, .9), vera=(7, 1.08, 1.0), echo=(8, 1.05, 1.0), hattie=(20, 1.0, .93), quill=(25, 1.02, 1.03), lou=(13, 1.0, .86), basil=(26, 1.08, 1.02), ray=(15, 1.05, 1.0), sarge=(12, 1.05, .9), miko=(4, 1.18, 1.05), little=(29, .85, 1.14), theo=(14, 1.02, .95)) # voice, speed, size
def june(x): # a hand radio: squelch opens, a thin crushed voice over hiss, squelch closes
    x = norm(x); y = bp(x, 420, 3100, 3); y = sat(norm(y), 3.2); hold = 5; y = np.repeat(y[::hold], hold)[:len(y)]; y = np.round(y * 40) / 40; y = bp(y, 380, 3300, 2); t = np.arange(len(y)) / SR; e = lp(np.abs(x), 12); e /= e.max() + 1e-9
    fade = 1 - .28 * np.clip(np.interp(t, np.arange(0, t[-1] + 1, .35), rng.uniform(-1.2, 1, len(np.arange(0, t[-1] + 1, .35)))), 0, 1); hiss = bp(noise(len(y) / SR + .01)[:len(y)], 700, 3600); y = norm(y) * fade + hiss * (.045 + .05 * (1 - np.clip(e * 3, 0, 1))) + .35 * crackle(len(y) / SR + .02, 5, 2200)[:len(y)]
    open_ = mix((0, clack(1700, .03) * .7), (.01, bp(noise(.13), 600, 3800) * np.exp(-T(.13) * 14) * .5)); shut = mix((0, bp(noise(.2), 700, 4200) * np.exp(-T(.2) * 13) * .75), (0, clack(1300, .03) * .8), (.03, np.sin(2 * np.pi * 1180 * T(.07)) * .16)); return mix((0, open_), (.11, y), (.13 + len(y) / SR, shut))
def undead(text, sid, speed, r, grit=3.5, breath=.25, sub=.4):
    x = norm(rate(speak(text, sid, speed), r)); t = np.arange(len(x)) / SR; e = lp(np.abs(x), 18); e /= e.max() + 1e-9; growl = 1 - .55 * (.5 + .5 * np.sin(2 * np.pi * (27 + 6 * np.sin(t * 5)) * t)); y = sat(x * growl, grit) + breath * bp(noise(len(x) / SR + .01)[:len(x)], 500, 2600) * e + sub * rate(np.concatenate([x, np.zeros(len(x))]), .5)[:len(x)] * .8
    return STREET(lp(norm(y), 5200))

if 'fx' in want:
    G = dict(pistol=lambda: mix((0, blast(.5, 1.3, 1.3, .7)), (.05, clack(2600) * .2)), revolver=lambda: blast(1.25, 1, 1.4, 1.2), smg=lambda: mix((0, blast(.42, 1.35, 1.2, .7)), (.03, clack(3000) * .2)), smg2=lambda: mix((0, blast(.55, 1, 1.1, .95)), (.035, clack(2100) * .25)), rifle=lambda: mix((0, blast(.75, 1.3, 1.5, .9)), (.05, clack(2300) * .2)), lmg=lambda: mix((0, blast(.95, 1, 1.3, 1.2)), (.04, clack(1700) * .3)), sniper=lambda: mix((0, HALL(blast(1.5, 1.4, 1.8, 1))), (.38, clack(1700, .04) * .18), (.5, clack(2100, .04) * .2)), pump=lambda: mix((0, blast(1.7, .9, 1.1, 1.3)), (.3, clack(1200, .05) * .35), (.42, clack(1600, .05) * .4)), double=lambda: blast(2.2, .85, 1.2, 1.5),
        thump=lambda: STREET(mix((0, sat(sweep(260, 60, .3) * np.exp(-T(.3) * 12), 3)), (0, lp(noise(.12), 900) * np.exp(-T(.12) * 30) * .8))), arc=lambda: STREET(norm((bp(saw(72 * (1 + .3 * lp(noise(.45), 60) * 6), .45) * (rng.random(int(SR * .45)) > .25), 700, 7500) + 1.8 * crackle(.45, 160, 4200)) * np.exp(-T(.45) * 7))))
    for k, f in G.items():
        for v in range(3 if k in ('smg', 'smg2', 'rifle', 'lmg', 'pistol') else 2): save(f'{k}{v}', f(), p=.85)
    save('boom0', STREET(mix((0, blast(6, .6, 1, 1.8)), (.02, norm(lp(noise(1.3), 420) * np.exp(-T(1.3) * 3.5)) * 1.1), (.1, crackle(.9, 60, 1500) * np.exp(-T(.9) * 4) * .7)))); save('boom1', STREET(mix((0, blast(4.5, .7, 1.2, 1.6)), (.05, norm(lp(noise(1.1), 500) * np.exp(-T(1.1) * 4))), (.12, crackle(.7, 50, 1800) * np.exp(-T(.7) * 4) * .6)))); save('gas', STREET(mix((0, wet(.4) * 1.4), (0, thud(80, .4)), (.03, bp(noise(.7), 600, 3000) * np.exp(-T(.7) * 6) * .5))))
    save('reload', SMALL(mix((0, clack(1500, .05)), (.12, thud(300, .05) * .3), (.42, clack(1900, .05) * 1.1), (.6, clack(2600, .05))))); save('dry', clack(2800, .03)); save('swing', whoosh(.24, 400, 2200)); save('slash', mix((0, whoosh(.2, 900, 5600)), (.08, metal(1450, .5, 12) * .4), (.08, wet(.2) * .5)))
    for v in range(4): save(f'hit{v}', mix((0, wet(.2)), (0, thud(140, .1) * .5)), p=.7)
    for v in range(3): save(f'splat{v}', mix((0, wet(.35) * 1.2), (.03, wet(.3) * .8), (0, thud(85, .25) * .8), (.05, crackle(.2, 80, 900) * .5)))
    save('board', SMALL(mix((0, thud(210, .1)), (0, clack(900, .05) * .8), (.14, thud(230, .1) * .8), (.14, clack(1000, .05) * .7)))); save('rip', SMALL(mix((0, crackle(.35, 120, 1400) * 1.4), (.05, thud(180, .15)), (0, bp(saw(np.linspace(180, 90, int(SR * .3)), .3), 300, 1500) * .3)))); save('door', HALL(mix((0, metal(160, 1, 5) * .5), (0, bp(noise(1.1), 90, 700) * np.exp(-T(1.1) * 2) * .7), (.9, thud(60, .4)))))
    save('buy', mix((0, tone(1318, .5, 8)), (.07, tone(1760, .6, 7)), (0, clack(3000) * .4)), p=.5); save('no', mix((0, tone(170, .16, 6, (1, .7, .6))), (.17, tone(140, .22, 6, (1, .7, .6)))), p=.5); save('pick', mix((0, tone(880, .2, 14)), (.05, tone(1320, .25, 12))), p=.45); save('perk', HALL(mix(*[(i * .09, tone(f, .8, 4)) for i, f in enumerate([392, 494, 587, 784, 988])], (0, sweep(200, 900, .5) * np.linspace(0, .3, int(SR * .5))))), p=.6)
    save('upgrade', HALL(mix((0, crackle(.9, 90, 3000) * .7), (0, sweep(90, 700, .9, 1.2) * np.linspace(0, .6, int(SR * .9))), (.9, blast(2, 1, 1, 1.2) * .6), (.92, metal(880, 1.2, 4) * .5)))); save('power', HALL(mix((0, clack(700, .08) * 1.5), (.02, thud(70, .4)), (.1, bp(saw(60, 1.6), 50, 900) * np.minimum(1, T(1.6) / .8) * np.exp(-T(1.6) * .9) * .7), (.1, crackle(.5, 90, 3500) * .5)))); save('drop', HALL(mix(*[(i * .06, tone(f, .6, 5)) for i, f in enumerate([523, 659, 784, 1046])])), p=.6); save('chest', SMALL(mix((0, bp(saw(np.linspace(220, 340, int(SR * .3)), .3), 300, 2200) * .35), (.28, thud(140, .2)))))
    t = T(3.6); f = 230 + 330 * np.sin(np.pi * np.clip(t / 3.6, 0, 1)) ** .8; save('siren', HALL(lp(saw(f, 3.6) + .6 * saw(f * 1.335, 3.6), 1700) * np.minimum(1, t / .4) * np.minimum(1, (3.6 - t) / .5)), p=.6)
    save('gen', mix(*[(i * .085, mix((0, thud(75 + rng.uniform(-6, 6), .09)), (0, clack(500, .05) * .4))) for i in range(10)]), p=.6); save('clang', STREET(mix((0, metal(210, .5, 9)), (0, thud(120, .15)))), p=.7); save('bolt', HALL(mix((0, hp(noise(.08), 1500) * np.exp(-T(.08) * 50) * 1.5), (.02, crackle(.5, 150, 2600)), (.03, lp(noise(2), 260) * np.exp(-T(2) * 2.4) * 2.2)))); save('slam', HALL(mix((0, thud(48, .6) * 1.4), (0, lp(noise(.6), 380) * np.exp(-T(.6) * 7)), (.04, crackle(.5, 60, 900) * .7)))); save('spit', mix((0, whoosh(.2, 400, 1600)), (.05, wet(.25)))); save('zap', norm(bp(saw(60, .5) * (rng.random(int(SR * .5)) > .3), 600, 6000)) * .7, p=.6)
    save('tick', clack(1800, .02), p=.35); save('ui', mix((0, thud(320, .05) * .6), (0, clack(1500, .03) * .5)), p=.4); save('revive', HALL(mix((0, tone(440, .5, 5)), (.12, tone(554, .5, 5)), (.24, tone(660, .9, 3.5)))), p=.55); save('downfx', HALL(mix((0, thud(50, .7)), (.45, thud(46, .7) * .8), (0, sweep(400, 90, 1.1, 3) * np.exp(-T(1.1) * 2) * .4)))); save('step', mix((0, lp(noise(.06), 700) * np.exp(-T(.06) * 70)), (0, thud(90, .07) * .4)), p=.3)
    def sting(fs, d, k=1.4): t = T(d); return HALL(sum(lp(saw(f * (1 + .003 * np.sin(5 * t + i)), d) + saw(f * 1.006, d), 1200) for i, f in enumerate(fs)) * np.minimum(1, t / .02) * np.exp(-t * k))
    save('round', mix((0, thud(42, 1) * 2.5), (0, norm(sting([55, 82.4, 98, 116.5], 3.2)) * 1.1), (.8, norm(sting([51.9, 77.8, 92.5, 110], 3.2)))), br='96k'); save('roundend', norm(sting([65.4, 98, 130.8, 155.6, 196], 3, 1.2)), br='96k'); save('win', HALL(mix(*[(o, norm(sting(c, 2.2, 1)) * .8) for o, c in [(0, [98, 146.8, 196, 233]), (.7, [116.5, 174.6, 233, 293.7]), (1.4, [130.8, 196, 261.6, 329.6, 392])]])), br='96k'); save('lose', norm(sting([49, 58.3, 73.4, 77.8], 4, .8)), br='96k')
    # the dead: real voices, stretched until nobody is home
    for v, (tx, sid, sp, r) in enumerate([("Uuuuurgh.", 17, .6, .62), ("Aaaaaah, urrrgh.", 26, .6, .58), ("Hhhhuuuuuh.", 24, .6, .66), ("Ooooough.", 16, .6, .6), ("Eeeeurgh.", 21, .65, .6), ("Aaaaaaargh.", 9, .7, .62), ("Mmmmmmuuh.", 25, .6, .6), ("Uuuuuuh, haaah.", 11, .6, .64)]): save(f'groan{v}', undead(tx, sid, sp, r))
    for v, (tx, sid, r) in enumerate([("Raaaaaaah!", 14, .82), ("Aaaaaaaaah!", 9, .9), ("Hraaaaaagh!", 15, .8), ("Yaaaaaargh!", 2, .84)]): save(f'scream{v}', undead(tx, sid, .9, r, 6, .5, .3))
    for v, (tx, sid, r) in enumerate([("Uugh!", 16, .7), ("Hrgh!", 17, .72), ("Agh!", 21, .72), ("Aack!", 25, .7)]): save(f'die{v}', mix((0, undead(tx, sid, 1.1, r)), (.05, wet(.3) * .5), (.25, thud(90, .2) * .5)))
    for v in range(3): b = lambda: undead(['Rowf!', 'Raugh!', 'Wrah!'][v], 14, 1.6, .95, 7, .7, .5)[:int(SR * .3)]; save(f'hound{v}', mix((0, b()), (.24, b() * .9)))
    for v, (tx, r) in enumerate([("Rooooooaaaaar!", .42), ("Haaaaaaaaargh!", .4)]): save(f'roar{v}', HALL(undead(tx, 17, .7, r, 7, .5, .8)))
    for v, (tx, r) in enumerate([("Raaaaaaaaaaargh!", .32), ("Gooooooooaaaaah!", .34)]): save(f'boss{v}', HALL(mix((0, undead(tx, 17, .65, r, 9, .6, 1.1)), (0, thud(40, 1) * .6))))

if 'fx' in want or 'fx2' in want: # chapter two
    for v in range(3): save(f'hush{v}', mix((0, bp(noise(.09), 500, 2600) * np.exp(-T(.09) * 55)), (0, thud(170, .06) * .5), (.025, clack(2600) * .35)), p=.55); save(f'auto{v}', mix((0, blast(1.35, 1, 1.2, 1.2)), (.07, clack(1500, .04) * .4)), p=.85); save(f'battle{v}', mix((0, blast(1.15, 1.25, 1.6, 1.1)), (.06, clack(2000) * .25)), p=.85); save(f'flame{v}', STREET(norm((lp(noise(.3), 900) + .5 * bp(noise(.3), 900, 3800) + .5 * crackle(.3, 60, 1500)) * np.sin(np.pi * T(.3) / .3) ** .7)), p=.5)
    for v, (tx, sid, r2) in enumerate([("Aaaaaaaaaaaaaah!", 2, 1.02), ("Eeeeeaaaaaaaah!", 9, 1.06)]): x = undead(tx, sid, .55, r2, 7, .6, .15); save(f'shriek{v}', HALL(mix((0, norm(x)), (0, norm(sweep(900, 2300, len(x) / SR, 1.5) * np.sin(np.pi * np.linspace(0, 1, len(T(len(x) / SR))))) * .22))))
    bells = lambda n=5: mix(*[(i * .13, norm(sum(hp(np.sin(2 * np.pi * f * T(.25)), 2000) * np.exp(-T(.25) * 22) for f in rng.uniform(4200, 7800, 5))) * .4) for i in range(n)])
    for v, tx in enumerate(["Ho! Ho! Ho!", "Hoooo! Ho! Ho!"]): save(f'santa{v}', HALL(mix((0, norm(undead(tx, 17, .62, .5, 7, .4, 1.1))), (0, bells(8) * .55), (0, thud(40, 1) * .5))))

voices = {}
if 'fx' in want or 'fx3' in want: # the survival maps: things that move
    def air(fs, d, att=.05, rel=.25, buzz=2.2, wob=0): t = T(d); e = np.minimum(1, t / att) * np.minimum(1, (d - t) / rel); return sat(sum(np.sin(2 * np.pi * f * t * (1 + wob * np.sin(t * 5)) + i) + .5 * np.sin(4 * np.pi * f * t + i) + .3 * np.sin(6 * np.pi * f * t) for i, f in enumerate(fs)) * e, buzz) + .06 * bp(noise(d), 800, 3000) * e
    save('horn', STREET(mix((0, air([233, 294, 349], .28)), (.36, air([233, 294, 349], .8)))), p=.8); save('train', HALL(air([277, 330, 415, 494], 1.5, .08, .5, 1.8)), p=.85)
    save('bell', HALL(ring([(220, 1), (262, .5), (440, .6), (523, .4), (660, .35), (1108, .2)], 2.6, 1.7) + mix((0, thud(140, .1) * .3), (2.6 - 1 / SR, np.zeros(1)))), fade=.3)
    d = 2.6; t = T(d); e = np.sin(np.pi * t / d) ** 1.4; save('rush', HALL(sat((lp(noise(d), 260) * 3 + bp(noise(d), 500, 2600) * .7 + sum(np.where((t * 7 + k * .12) % 1 < .04, 1, 0) for k in (0, 1)) * bp(noise(d), 900, 3500) * 1.6) * e, 1.6)), fade=.3)
    save('fog', HALL(sat(air([73, 110, 147], 2.3, .18, .7, 2.6) + lp(noise(2.3), 200) * .4, 1.5)), fade=.3)
    d = 1.1; t = T(d); save('warp', HALL(norm(np.sin(2 * np.pi * np.cumsum(180 + 1500 * (t / d) ** 2 + 60 * np.sin(t * 70)) / SR) * np.exp(-((t - .6) / .3) ** 2) + .5 * bp(noise(d), 1500, 7000) * (t / d) ** 2 * np.exp(-t * 1.2))))
    d = 2.4; t = T(d); g = np.cumsum(np.where(rng.random(len(t)) < .0016, 1, 0) * rng.uniform(.3, 1, len(t))); save('creak', HALL(norm(bp(np.diff(g, prepend=0) * 40 + .004 * noise(d), 160, 1500, 1) * np.sin(np.pi * t / d)) + .35 * norm(np.sin(2 * np.pi * np.cumsum(95 + 40 * np.sin(t * 2.1)) / SR) * np.sin(np.pi * t / d) ** 2) + .25 * norm(lp(noise(d), 300)) * np.sin(np.pi * t / d)), fade=.2)
if 'voice' in want:
    ROOMY = lambda x: SMALL(sat(hp(x, 90), 1.3))
    for who, text in json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools/lines.mjs')])):
        sid, sp, size = CAST[who]; name = 'v_' + who[0] + hashlib.sha1((who + text).encode()).hexdigest()[:8]; voices[who + '|' + text] = name
        if not os.path.exists(os.path.join(OUT, name + '.mp3')): x = rate(speak(text.replace('...', ', ').replace('DOWN', 'down').replace('YEARS', 'years').replace('ENGINE', 'engine').replace('WARM', 'warm').replace('SEE', 'see').replace('LOT', 'lot'), sid, sp / size), size); save(name, june(x) if who == 'june' else ROOMY(norm(x)), br='56k', p=.88)

LOOPS = {}
if 'music' in want:
    # every track is two layers of the same 32 bars: "lo" is already moving, "hi" joins when the fight starts
    # 'music new' only makes the tracks that are missing
    LOOPS = json.load(open(os.path.join(OUT, 'index.json'))).get('loops', {}) if 'new' in want else {}
    if 'new' not in want:
        for f in os.listdir(OUT):
            if f.startswith('m_'): os.remove(os.path.join(OUT, f))
    kick = sat(sweep(165, 44, .3, 26) * np.exp(-T(.3) * 11), 2.8); snare = norm(mix((0, bp(noise(.24), 800, 8000) * np.exp(-T(.24) * 17)), (0, sweep(290, 175, .16) * np.exp(-T(.16) * 22) * .9))); hatc = hp(noise(.05), 7500) * np.exp(-T(.05) * 85); hato = hp(noise(.22), 6500) * np.exp(-T(.22) * 14); crash = hp(noise(1.8), 3500) * np.exp(-T(1.8) * 2.4); tomf = lambda f: sat(sweep(f * 1.9, f, .4, 15) * np.exp(-T(.4) * 8), 2); anvil = metal(410, .4, 14); sleigh = norm(sum(np.sin(2 * np.pi * f * T(.16)) for f in (4310, 5170, 6230, 7010, 7940)) * np.exp(-T(.16) * 26) + .3 * hp(noise(.16), 6000) * np.exp(-T(.16) * 40))
    def gtr(f, d, mute=0): # a distorted fifth through a speaker cabinet
        t = T(d); x = sum(saw(f * m * (1 + dt), d) for m in (1, 1.498, 2) for dt in (-.003, .003)); e = np.exp(-t * (16 if mute else 2.2)) * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .01); return norm(lp(hp(np.tanh(x * e * 2.6), 90), 3600, 3))
    def bass(f, d): t = T(d); return sat(lp(saw(f, d) + .6 * np.sin(2 * np.pi * f * t), 500) * np.exp(-t * 3) * np.minimum(1, t / .004), 2.2)
    def lead(f, d, br=2600): t = T(d); v = 1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 4); p = np.cumsum(f * v) / SR; return lp((2 * (p % 1) - 1) + .7 * (2 * ((p * 1.006) % 1) - 1), br) * np.minimum(1, t / .01) * np.exp(-t * 1.4) * np.minimum(1, (d - t) / .02)
    def stab(f, d=.18): t = T(d); return lp(sum(saw(f * m, d) for m in (1, 1.189, 1.498)), 2400) * np.exp(-t * 14)
    def pad2(f, d): t = T(d); return sum(lp(saw(f * m * (1 + .002 * np.sin(2 * np.pi * .17 * i * t)), d), 900) for i, m in enumerate((1, 1.189, 1.498, 2.003))) * np.minimum(1, t / .6) * np.minimum(1, (d - t) / .5)
    S = lambda n: 2 ** (n / 12) # semitones
    # name: bpm, root Hz, bass steps over 8 bars, riff (16ths: x chug, o open, . rest), drums, melody (16ths in 4 bars, semitones)
    TRACKS = {
        'road':  (126, 41.2, [0, 0, 3, 5, 0, 0, -2, 3], 'x.xxo.x.x.xxo.o.', 'rock', [(0, 12), (6, 15), (12, 17), (16, 19), (22, 17), (28, 15), (32, 12), (38, 10), (44, 12), (52, 7)]),
        'drive': (138, 36.7, [0, 0, 0, 3, 5, 5, 3, 7], 'o.xxx.xxo.xxx.x.', 'four', [(0, 19), (4, 17), (8, 15), (14, 12), (16, 15), (24, 17), (32, 19), (36, 22), (40, 19), (48, 17), (56, 15)]),
        'yard':  (112, 38.9, [0, 0, 1, 0, 0, 0, -4, -2], 'x..xx..xo..xx.xx', 'metal', [(0, 12), (3, 13), (8, 12), (16, 7), (24, 8), (32, 12), (35, 13), (40, 15), (48, 13)]),
        'chase': (172, 43.65, [0, 0, -4, -2, 0, 0, 3, 5], 'x.x.x.xxo...x.x.', 'break', [(0, 12), (8, 15), (16, 14), (24, 10), (32, 12), (40, 19), (48, 17), (56, 15)]),
        'dark':  (100, 34.6, [0, 0, 1, 1, 0, 0, 6, 5], '..xx..x...xx..o.', 'half', [(0, 12), (12, 13), (24, 18), (32, 17), (44, 13), (56, 12)]),
        'depot': (132, 41.2, [0, 3, 0, 5, 0, 3, 7, 6], 'x.xx.xx.o.xx.xo.', 'rock', [(0, 12), (6, 11), (12, 12), (18, 15), (32, 19), (38, 18), (44, 15), (50, 12)]),
        'mall':  (124, 36.7, [0, 0, 1, 0, 5, 5, 1, -1], 'x.x.o.xxx.x.o.x.', 'bells', [(0, 24), (3, 23), (6, 24), (10, 19), (16, 20), (22, 19), (28, 18), (32, 24), (35, 25), (38, 24), (42, 27), (48, 25), (56, 19)]),
        # the tune is Shchedryk (Mykola Leontovych, 1916), better known as Carol of the Bells
        'santa': (160, 34.65, [0, 0, 0, 0, -4, -4, -2, 1], 'xxxxo.xxxxo.xxo.', 'double', [n for b in range(5) for n in ((b * 12, 27), (b * 12 + 4, 26), (b * 12 + 6, 27), (b * 12 + 8, 24))] + [(60, 24)]),
        'boss':  (156, 32.7, [0, 0, 1, 0, 0, 0, 3, 1], 'xxxxo.xxxxxxo.o.', 'double', [(0, 24), (4, 25), (8, 24), (12, 19), (16, 20), (24, 19), (32, 24), (36, 27), (40, 25), (48, 24), (56, 20)]),
    }
    for name, (bpm, root, steps, riff, kit, mel) in TRACKS.items():
        if 'new' in want and name in LOOPS and os.path.exists(os.path.join(OUT, f'm_{name}_hi.mp3')): continue
        B = 60 / bpm; Q = B / 4; bars = 32; Ls = bars * 4 * B; N = int(SR * Ls); lo = np.zeros(N + SR * 5); hi = np.zeros(N + SR * 5); r2 = np.random.default_rng(len(name) * 7)
        def at(y, o, x, g=1.): i = int(o * SR); n = min(len(x), len(y) - i); y[i:i + n] += x[:n] * g
        chug = {n: (norm(gtr(root * 2 * S(n), Q * .95, 1)), norm(gtr(root * 2 * S(n), Q * 2.6))) for n in set(steps)}; bs = {n: norm(bass(root * 2 * S(n), Q * 1.9)) for n in set(steps)}
        for b in range(bars):
            s = b * 4 * B; n = steps[b % 8]; part = b // 8; full = part in (1, 3); half = part == 2 # verse, chorus, breakdown, chorus
            for k in range(8): at(lo, s + k * 2 * Q, bs[n], .42 if k % 2 == 0 else .3)
            for k in range(16): at(lo, s + k * Q, hatc, (.13 if k % 4 == 0 else .07) * (1 if not half or k % 2 == 0 else 0))
            if b % 2 == 0: at(lo, s, norm(pad2(root * 4 * S(n), 8 * B)), .1)
            if not half or b % 2 == 0: at(lo, s, kick, .55); at(lo, s + 2 * B, kick, .5)
            if part >= 1 and not half: at(lo, s + B, snare, .16); at(lo, s + 3 * B, snare, .16)
            for k, c in enumerate(riff): # guitars
                if c == '.' or (half and k > 7 and b % 2): continue
                x = chug[n][c == 'o']; at(hi, s + k * Q, x, .3 if c == 'x' else .36)
            K = {'rock': [0, 6, 8, 10], 'four': [0, 4, 8, 12], 'metal': [0, 3, 8, 11], 'break': [0, 5, 10], 'half': [0, 7, 10], 'bells': [0, 6, 8, 14], 'double': list(range(0, 16, 1 if full else 2))}[kit]; Sn = {'half': [8], 'break': [4, 12, 15] if b % 2 else [4, 12]}.get(kit, [4, 12])
            if half: K = [0, 8] if kit != 'double' else [0, 3, 6, 8, 11, 14]; Sn = [8]
            for k in K: at(hi, s + k * Q, kick, .62 if kit != 'double' else .46)
            for k in Sn: at(hi, s + k * Q, snare, .5)
            for k in range(0, 16, 2): at(hi, s + k * Q, hato if (full and k % 4 == 2) else hatc, .13 if full else .16)
            if kit == 'bells' or name == 'santa': # sleigh bells
                for k in range(0, 16, 2): at(lo, s + k * Q, sleigh, .13 if k % 4 == 0 else .07)
            if kit == 'metal' and not half: at(hi, s + 6 * Q, anvil, .16); at(hi, s + 14 * Q, anvil, .12)
            if b % 8 == 0: at(hi, s, crash, .26)
            if b % 4 == 3:
                for i, k in enumerate((8, 9, 10, 12, 13, 14, 15) if b % 8 == 7 else (12, 13, 14, 15)): at(hi, s + k * Q, tomf(150 - i * 13), .42)
            if kit in ('four', 'break') and full:
                for k in (3, 6, 11, 14): at(hi, s + k * Q, norm(stab(root * 8 * S(n))), .14)
        for sec in range(8): # the tune comes in for the choruses, an octave down and lonely in the breakdown
            if sec // 2 in (1, 3) or sec == 5:
                for i, (k, n) in enumerate(mel): d = ((mel[i + 1][0] if i + 1 < len(mel) else 64) - k) * Q; f = root * 4 * S(n); at(hi if sec != 5 else lo, sec * 16 * B + k * Q, norm(lead(f, min(d * .96, 1.6))), .2 if sec != 5 else .15); (sec // 2 == 3) and at(hi, sec * 16 * B + k * Q, norm(lead(f * 1.498, min(d * .96, 1.6))), .11)
        for tag, y, rm, br in (('lo', lo, SMALL, '80k'), ('hi', hi, SMALL, '112k')): y = rm(y)[:N + SR * 5]; z = y[:N].copy(); z[:len(y) - N] += y[N:]; z = hp(z, 34); z = norm(z, 1); z = z - .5 * lp(z, 130) + (2.6 if tag == 'hi' else 2.0) * bp(z, 650, 4200, 1) + (1.2 if tag == 'hi' else .8) * hp(z, 5000); save(f'm_{name}_{tag}', sat(norm(z, 1), 1.6 if tag == 'hi' else 1.1), br=br, p=.82 if tag == 'hi' else .7, fade=0)
        LOOPS[name] = Ls; print('track', name, round(Ls, 1), 's', flush=True)
p = os.path.join(OUT, 'index.json'); old = json.load(open(p)) if os.path.exists(p) else {}; v = voices or old.get('voices', {}); keep = set(v.values())
for f in os.listdir(OUT):
    if f.startswith('v_') and f[:-4] not in keep: os.remove(os.path.join(OUT, f))
json.dump({'files': sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3')), 'voices': v, 'loops': LOOPS or old.get('loops', {})}, open(p, 'w')); print(len(os.listdir(OUT)), 'files', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
