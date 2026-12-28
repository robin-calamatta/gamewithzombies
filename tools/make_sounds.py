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
CAST = dict(dutch=(17, .93, .95), kit=(2, 1.08, 1.03), sully=(16, 1.04, .99), doc=(5, 1.0, .98), abel=(27, .84, .93)) # voice, speed, size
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

voices = {}
if 'voice' in want:
    RADIO = lambda x: SMALL(sat(bp(x, 160, 6500), 1.4))
    for who, text in json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools/lines.mjs')])):
        sid, sp, size = CAST[who]; name = 'v_' + who[0] + hashlib.sha1((who + text).encode()).hexdigest()[:8]; voices[who + '|' + text] = name
        if not os.path.exists(os.path.join(OUT, name + '.mp3')): x = rate(speak(text.replace('...', ', ').replace('DOWN', 'down').replace('YEARS', 'years').replace('ENGINE', 'engine').replace('WARM', 'warm').replace('SEE', 'see').replace('LOT', 'lot'), sid, sp / size), size); save(name, RADIO(norm(x)), br='56k', p=.88)

if 'music' in want:
    # two loops of the same 16 bars, so the game can slide between quiet and battle at any moment
    BPM = 92; B = 60 / BPM; L = 16 * 4 * B; N = int(SR * L); roots = [36.7, 36.7, 43.65, 41.2, 36.7, 36.7, 49, 46.25] * 2; r2 = np.random.default_rng(9)
    def loop(): return np.zeros(N + SR * 6)
    def at(y, o, x, g=1.): i = int(o * SR); n = min(len(x), len(y) - i); y[i:i + n] += x[:n] * g
    def wrap(y): z = y[:N].copy(); z[:len(y) - N] += y[N:]; return z
    def pad(f, d, br=600): t = T(d); return sum(lp(saw(f * m * (1 + .002 * np.sin(2 * np.pi * (.13 + i * .07) * t + i)), d), br) * g for i, (m, g) in enumerate([(1, 1), (1.003, 1), (2, .5), (2.997, .3)])) * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.2)
    def pluck(f, d=1.4): t = T(d); return (np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t * 9) * np.sin(2 * np.pi * f * 3.01 * t)) * np.exp(-t * 3.2)) * np.minimum(1, t / .003)
    calm = loop()
    for b, f in enumerate(roots): at(calm, b * 4 * B, pad(f * 2, 4 * B + 1.2), .16); at(calm, b * 4 * B, pad(f * 2 * [1.189, 1.189, 1.26, 1.189][b % 4], 4 * B + 1.2, 500), .08)
    mel = [(0, 293.7), (1.5, 349.2), (3, 329.6), (6, 261.6), (8, 293.7), (9.5, 440), (11, 392), (14, 349.2), (16, 349.2), (17.5, 329.6), (19, 293.7), (22, 246.9), (24, 220), (26, 261.6), (28, 277.2)]
    for o in (0, 32):
        for q, f in mel: at(calm, (o + q) * B, pluck(f, 2), .17)
    for k in range(9): at(calm, r2.uniform(0, L), norm(bp(r2.standard_normal(SR * 3), 200, 900) * np.sin(np.pi * T(3) / 3) ** 2), .05)
    calm = wrap(HALL(calm)[:N + SR * 6]); bat = loop(); kick = sat(sweep(150, 42, .35, 22) * np.exp(-T(.35) * 9), 2.5); tom = lambda f: sat(sweep(f * 1.8, f, .4, 14) * np.exp(-T(.4) * 8), 2); hat = lambda: hp(noise(.05), 7000) * np.exp(-T(.05) * 90); sn = mix((0, bp(noise(.22), 900, 7000) * np.exp(-T(.22) * 19)), (0, sweep(260, 170, .15) * np.exp(-T(.15) * 24)))
    for b, f in enumerate(roots):
        s = b * 4 * B
        for k in range(8):
            d = B * .46; t = T(d); at(bat, s + k * B / 2, sat(lp(saw(f * 2, d) + saw(f * 2.01, d), 260 + 900 * np.exp(-k % 2)) * np.exp(-t * 3.5) * np.minimum(1, t / .004), 2), .3); at(bat, s + k * B / 2, hat(), .09 if k % 2 else .15)
        for q in (0, 1.5, 2, 3.25): at(bat, s + q * B, kick, .55)
        for q in (1, 3): at(bat, s + q * B, sn, .34)
        if b % 4 == 3:
            for i, q in enumerate((2.5, 2.75, 3, 3.25, 3.5, 3.75)): at(bat, s + q * B, tom(130 - i * 11), .35)
        if b % 2: t = T(2 * B); at(bat, s + 2 * B, lp(saw(f * 8 * (1 + .01 * np.sin(2 * np.pi * 6 * t)), 2 * B), 1500) * np.sin(np.pi * t / (2 * B)), .07)
        if b >= 8:
            for q, m in ((0, 8), (.75, 9.51), (1.5, 11.99), (2.5, 10.68), (3.25, 9.51)): at(bat, s + q * B, sat(lp(saw(f * m, .4), 2200) * np.exp(-T(.4) * 7), 1.5), .1)
    bat = wrap(SMALL(bat)[:N + SR * 6]); g = .82 / max(np.abs(calm * 1.5 + bat).max(), 1e-9)
    save('m_calm', calm, br='112k', p=.8, fade=0); save('m_battle', bat, br='112k', p=.85, fade=0)
p = os.path.join(OUT, 'index.json'); old = json.load(open(p)) if os.path.exists(p) else {}; v = voices or old.get('voices', {}); keep = set(v.values())
for f in os.listdir(OUT):
    if f.startswith('v_') and f[:-4] not in keep: os.remove(os.path.join(OUT, f))
json.dump({'files': sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3')), 'voices': v, 'loop': 16 * 4 * 60 / 92}, open(p, 'w')); print(len(os.listdir(OUT)), 'files', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
