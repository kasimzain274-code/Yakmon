# Mixes the voiceover with ElevenLabs SFX at the picture's transitions. Usage: python3 mix.py [music]
import json, subprocess, sys, numpy as np
SR = 48000; DUR = 50.9
def load(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
W = [w[1] for w in json.load(open('audio/words2.json'))['words']]; END = json.load(open('audio/words2.json'))['end']
PEAK = {'whoosh1': .2, 'whoosh2': .3, 'whoosh3': .4, 'stamp1': .1, 'stamp2': .2, 'impact1': .25, 'impact2': 0, 'type1': 0, 'type2': 0}
mix = np.zeros((int(SR * DUR), 2), np.float32)
def put(name, t, db=0, maxdur=None, fade=.08):
    a = load(f'audio/{name}.mp3') * 10 ** (db / 20)
    if maxdur: n = int(maxdur * SR); a = a[:n]; f = int(fade * SR); a[-f:] *= np.linspace(1, 0, f)[:, None]
    s = int((t - PEAK[name]) * SR); s0 = max(0, s); a = a[s0 - s:]; e = min(len(mix), s0 + len(a)); mix[s0:e] += a[:e - s0]
wh = ['whoosh1', 'whoosh2', 'whoosh3']; k = 0
def whoosh(t, db=-9):
    global k; put(wh[k % 3], t, db); k += 1
# scene transitions (push-throughs / whips)
for t in [W[7] - .05, W[12] - .08, W[29] - .1, W[34] - .1, W[41] - .1, W[50] - .1, W[61] - .15, W[66] - .1, W[77] - .1, W[102] - .15, W[107] - .15, W[111] - .15, W[117] - .15]: whoosh(t)
for t in [W[22] - .05, W[81] - .1, W[86] - .1, W[93] - .1, W[103] - .05, W[104] - .05, W[105] - .05, W[113] - .1]: whoosh(t, -15)
put('type1', W[27] - .05, 6, maxdur=.8)              # typing "Wrong question."
put('stamp2', W[28] + .62, -8)                         # bubble shatters
put('stamp1', W[31] + .22, -7)                         # shortcut hits the wall
put('impact1', W[40] - .02, -6, maxdur=1.6, fade=.6)   # NOISE. slam
put('stamp1', W[40] - .02, -6)
put('stamp2', W[73], -12); put('stamp2', W[75], -12)   # LED BY / MUSTAFA KASIM
put('type2', W[122] - .05, 6, maxdur=1.05)             # yakmon.com in the address bar
T_END = END + .35
put('impact2', T_END, -4, maxdur=2.6, fade=1.0)        # end card
put('type1', T_END + 1.4, 4, maxdur=.75)               # end-card search typing
vo = load('audio/vo2.wav'); mix[:len(vo)] += vo
if len(sys.argv) > 1:
    m = load('audio/music3.mp3')[:len(mix)] * 10 ** (-24 / 20); m[-SR * 2:] *= np.linspace(1, 0, SR * 2)[:, None]; mix[:len(m)] += m
mix[-int(SR * .3):] *= np.linspace(1, 0, int(SR * .3))[:, None]
out = 'audio/mix_music.wav' if len(sys.argv) > 1 else 'audio/mix.wav'
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-ar', str(SR), out], input=mix.tobytes())
print('wrote', out)
