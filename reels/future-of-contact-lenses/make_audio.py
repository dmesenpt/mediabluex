"""Builds the 45 s soundtrack: an original synthesized score plus the narration clips in audio/.
Needs numpy, scipy and ffmpeg. Any missing voN.mp3 is skipped, so a clip can be added later and the mix rebuilt.
Writes audio/mix.wav, audio/mix.mp3, audio/music.mp3 and audio/voice.mp3."""
import os, subprocess
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.ndimage import uniform_filter1d

SR, DUR = 48000, 45.0
N = int(SR * DUR); T = np.arange(N) / SR
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "audio")
rng = np.random.default_rng(2027)
CUTS = [0, 5, 11, 17, 23, 29, 35, 40, 45]
VO = [(0.70, 4.85), (5.30, 10.85), (11.20, 16.90), (17.20, 22.92), (23.20, 28.90), (29.15, 34.90), (35.20, 39.85), (40.35, 44.60)]
f = lambda m: 440 * 2 ** ((m - 69) / 12)
filt = lambda x, fc, kind: sosfilt(butter(2, fc, kind, fs=SR, output="sos"), x)
music = np.zeros((2, N)); wet = np.zeros((2, N))

def add(buf, x, t, pan=0.0, g=1.0):
    i = int(t * SR); a = max(0, -i); i = max(i, 0); n = min(len(x) - a, N - i)
    if n <= 0: return
    th = (pan + 1) * np.pi / 4
    buf[0, i:i+n] += x[a:a+n] * g * np.cos(th); buf[1, i:i+n] += x[a:a+n] * g * np.sin(th)

# one harmony per scene: D lydian colours, resolving home on the closing card
CH = [[38, 57, 61, 66, 69], [47, 54, 61, 66, 69], [43, 57, 62, 66, 71], [40, 55, 62, 66, 71],
      [42, 57, 61, 64, 69], [43, 54, 59, 62, 69], [45, 57, 59, 64, 71], [38, 57, 62, 66, 73]]
def pad(m, d, a, rel):
    n = int(d * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for det in (-.055, -.02, .024, .06):
        ph = rng.random() * 6.28; w = 2 * np.pi * f(m + det) * t + ph
        for h, amp in ((1, 1), (2, .34), (3, .16), (4, .07), (5, .035)): x += amp * np.sin(h * w + rng.random() * 6.28)
    return x * np.clip(t / a, 0, 1) ** 1.5 * np.clip((d - t) / rel, 0, 1) ** 1.5 * (1 + .12 * np.sin(2 * np.pi * .21 * t + rng.random() * 6))
for i, ch in enumerate(CH):
    s, d = CUTS[i] - .7, CUTS[i+1] - CUTS[i] + 2.2
    for j, m in enumerate(ch):
        x = pad(m, d, 1.5, 1.9); add(music, x, s, (j - 2) * .28, .028 if j else .055); add(wet, x, s, (2 - j) * .35, .030 if j else 0)
    add(music, np.sin(2 * np.pi * f(ch[0] - (12 if ch[0] > 41 else 0)) * np.arange(int(d * SR)) / SR) * np.hanning(int(d * SR)), s, 0, .085)

def bell(m, d=3.2, b=1.0):  # felt-piano / glass hybrid
    t = np.arange(int(d * SR)) / SR; w = 2 * np.pi * f(m) * t
    return (np.sin(w) * np.exp(-t * 1.7) + .38 * b * np.sin(2.002 * w) * np.exp(-t * 3) + .14 * b * np.sin(3.01 * w) * np.exp(-t * 5) + .05 * b * np.sin(5.43 * w) * np.exp(-t * 9)) * np.clip(t / .006, 0, 1)
beat = .625
for k in range(int((DUR - 1.8) / beat)):
    t = .6 + k * beat; i = max(j for j in range(8) if CUTS[j] <= t + .01); ch = CH[i][1:]
    if (k % 8) in (3, 6) and i < 5: continue
    m = ch[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + (12 if k % 4 != 1 else 0); g = .030 * (.7 + .3 * min(i / 5, 1)) * rng.uniform(.75, 1)
    add(music, bell(m), t, .5 * np.sin(k * 1.9), g); add(wet, bell(m), t, -.5 * np.sin(k * 1.9), g * 1.5)

def whoosh(t, up=1.1, dn=1.3, g=.05):  # air moving through the cut
    n = int((up + dn) * SR); q = np.arange(n) / SR - up; x = rng.standard_normal(n); env = np.where(q < 0, np.clip(1 + q / up, 0, 1) ** 2.6, np.exp(-q * 3.6))
    lo, mid = filt(x, [180, 700], "bandpass"), filt(x, [700, 3600], "bandpass"); k = np.clip(1 + q / up, 0, 1)
    y = (lo * (1 - .5 * k) + mid * k * .7) * env; add(music, y, t - up, -.35, g); add(wet, y, t - up, .45, g * 1.1)
def boom(t, g=.20):
    q = np.arange(int(2.2 * SR)) / SR; add(music, np.sin(2 * np.pi * (44 * q + 26 * (1 - np.exp(-q * 9)) / 9)) * np.exp(-q * 2.4) * np.clip(q / .008, 0, 1), t, 0, g)
for c in CUTS[1:-1]: whoosh(c, g=.050)
whoosh(2.75, 1.5, 1.2, .05)
for t, g in ((.12, .13), (5, .11), (17, .12), (29, .12), (35, .13), (40.95, .24)): boom(t, g)
def shimmer(t, ms, step, g):
    for j, m in enumerate(ms): b = bell(m, 2.6, .6); add(music, b, t + j * step, (-1) ** j * .6, g); add(wet, b, t + j * step, -(-1) ** j * .6, g * 2)
shimmer(7.0, [81, 85, 88, 93, 90, 97], .29, .010)                 # molecules settling
for t in (12.95, 14.75): shimmer(t, [86, 93], .09, .013)          # focus locks
shimmer(29.6, [78, 81, 85, 88, 90, 93, 97, 100], .15, .008)
shimmer(40.95, [74, 78, 81, 85, 90, 93], .075, .020)              # the ring closes

# hall
n = int(3.4 * SR); q = np.arange(n) / SR
for c in range(2):
    ir = rng.standard_normal(n) * np.exp(-q * 2.1) * np.clip(q / .018, 0, 1); ir = filt(ir, 5200, "low"); ir /= np.sqrt((ir ** 2).sum())
    music[c] += fftconvolve(filt(wet[c], 170, "high"), ir)[:N] * .85
music = np.stack([filt(m, 28, "high") for m in music]); music *= np.clip(T / .5, 0, 1) * np.clip((DUR - T) / 1.5, 0, 1) ** 1.4
music *= .38 / np.abs(music).max()

# narration, fitted to each scene's window without changing pitch
def decode(p, extra=""):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-af", "silenceremove=start_periods=1:start_threshold=-48dB" + extra, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.where(np.abs(x) > .006)[0]; return x[:min(on[-1] + int(.06 * SR), len(x))]
voice = np.zeros(N)
for i, (a, b) in enumerate(VO):
    p = os.path.join(here, f"vo{i+1}.mp3")
    if not os.path.exists(p): print(f"line {i+1}: no clip, left open"); continue
    x = decode(p); k = max(1.0, len(x) / SR / (b - a))
    if k > 1.001: x = decode(p, f",atempo={k:.4f}")
    x = filt(x, 75, "high"); act = np.abs(x) > .02; x *= .105 / np.sqrt((x[act] ** 2).mean())
    e = int(.04 * SR); x[-e:] *= np.linspace(1, 0, e); s = int(a * SR); voice[s:s+len(x)] += x[:N-s]
    print(f"line {i+1}: {a:.2f}-{a+len(x)/SR:.2f}s  tempo x{k:.3f}")
voice = np.tanh(voice * 1.25) / 1.25
env = uniform_filter1d((uniform_filter1d(np.abs(voice), int(.05 * SR)) > .008).astype(float), int(.45 * SR))
mix = music * (1 - .50 * env) + voice; peak = np.abs(mix).max()  # lands near -15 LUFS
mix *= .87 / peak

def save(name, x, wav=False):
    x = np.broadcast_to(x, (2, N)); raw = (np.clip(x, -1, 1).T * 32767).astype("<i2").tobytes()
    for ext, args in [("mp3", ["-c:a", "libmp3lame", "-b:a", "160k"])] + ([("wav", [])] if wav else []):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", *args, os.path.join(here, f"{name}.{ext}")], input=raw, check=True)
save("mix", mix, True); save("music", music); save("voice", voice)
print("peak", round(float(np.abs(mix).max()), 3))
