"""Música original: piano de fieltro, cuerdas suaves y aire. 60 bpm, re mayor, 22 s."""
import numpy as np, os, subprocess
from scipy.signal import fftconvolve, butter, sosfilt
SR, D = 48000, 22.0; N = int(SR * D); R = np.random.default_rng(102); dry = np.zeros((2, N + SR * 6)); wet = dry.copy()
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(x, t, pan, g, w):
    i = int(t * SR); a = (pan + 1) * np.pi / 4; n = min(len(x), dry.shape[1] - i)
    for c, k in ((0, np.cos(a)), (1, np.sin(a))): dry[c, i:i+n] += x[:n] * g * k; wet[c, i:i+n] += x[:n] * g * k * w
def piano(m, vel, d=5.0):
    t = np.arange(int(d * SR)) / SR; x = np.zeros(len(t)); F = f(m); B = 2.2e-4 * 2 ** ((m - 50) / 16)
    for h in range(1, 13):
        fr = h * F * np.sqrt(1 + B * h * h)
        if fr > 7000: break
        A = np.exp(-(h - 1) * (.92 - .30 * vel)) * (1 - .35 * (h == 7)); dec = (.42 + .012 * (m - 40)) * (1 + .36 * (h - 1))
        for s in (-.35, .4): x += .5 * A * np.sin(2 * np.pi * (fr + s * .28) * t + R.random() * 6.28) * (.7 * np.exp(-t * dec * 1.9) + .3 * np.exp(-t * dec * .55))
    k = sosfilt(butter(2, [180, 900], "bandpass", fs=SR, output="sos"), R.standard_normal(len(t))) * np.exp(-t * 55) * .22
    return (x + k * vel) * np.clip(t / .009, 0, 1) ** .7 * np.clip((d - t) / .8, 0, 1)
def strings(m, d):
    t = np.arange(int(d * SR)) / SR; x = np.zeros(len(t))
    for _ in range(5):
        det = R.normal(0, .045); vib = .07 * np.sin(2 * np.pi * (4.6 + R.random()) * t + R.random() * 6) * np.clip(t / 2, 0, 1)
        ph = 2 * np.pi * np.cumsum(f(m + det + vib * .5)) / SR + R.random() * 6.28
        for h in range(1, 9): x += np.sin(h * ph) / h ** 1.75 / 5
    return x * np.clip(t / 1.7, 0, 1) ** 1.4 * np.clip((d - t) / 2.2, 0, 1) ** 1.4
# acordes por escena: D add9 | Bm7 | Gmaj7 | A sus4 -> A | D
LH = [[38, 45, 54, 57, 52, 57, 54, 45], [35, 42, 50, 57, 54, 57, 50, 42], [43, 50, 54, 59, 57, 59, 54, 50], [45, 52, 57, 62, 59, 61, 57, 52], [38, 45, 54, 57, 62, 57, 54, 45]]
for b, arp in enumerate(LH):
    for i, m in enumerate(arp): put(piano(m, .30 if i else .42), b * 4 + i * .5 + R.normal(0, .010) + .02, -.25 + .05 * i, .085 if i else .12, .55)
ME = [(.5, 78, .5), (1.5, 76, .4), (2, 74, .45), (3, 69, .4), (4.5, 74, .5), (5.5, 73, .42), (6, 74, .45), (7, 78, .5), (8.5, 79, .55), (9.5, 78, .45), (10, 74, .45), (11, 71, .42),
      (12.5, 74, .5), (13.5, 76, .5), (14.25, 73, .42), (15, 76, .5), (16, 78, .58), (17.5, 76, .4), (18, 74, .45)]
for t, m, v in ME: put(piano(m, v), t + .02 + R.normal(0, .010), .22, .15 * (v + .45), .8)
for i, m in enumerate((38, 50, 57, 62, 66, 69, 78)): put(piano(m, .34), 20 + i * .055, -.3 + .1 * i, .10, .9)
for b, ch in enumerate([[50, 57, 64, 66], [47, 57, 62, 66], [43, 59, 62, 66], [45, 57, 62, 64], [50, 57, 62, 66]]):
    for j, m in enumerate(ch): put(strings(m, 6.0 if b < 4 else 7.5), max(0, b * 4 - .7), (j - 1.5) * .4, .030 + .004 * b, 1.1)
n = int(4.2 * SR); q = np.arange(n) / SR
ir = np.stack([sosfilt(butter(1, 4200, fs=SR, output="sos"), R.standard_normal(n)) * np.exp(-q * 1.75) * np.clip(q / .02, 0, 1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
rv = np.stack([fftconvolve(wet[c], ir[c])[:dry.shape[1]] for c in (0, 1)]); x = (dry + rv * .42)[:, :N]
x = sosfilt(butter(2, 32, "highpass", fs=SR, output="sos"), x); x = sosfilt(butter(1, 9000, fs=SR, output="sos"), x)
t = np.arange(N) / SR; x *= np.clip(t / .05, 0, 1) * np.clip((D - t) / 1.6, 0, 1) ** 1.3
x = np.tanh(x / np.abs(x).max() * .8); x *= .60 / np.abs(x).max()
h = os.path.dirname(os.path.abspath(__file__))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", h + "/musica.wav"], input=x.T.astype("<f4").tobytes(), check=True)
print("rms por escena dB", [round(20 * np.log10(np.sqrt((x[:, int(a*SR):int(b*SR)] ** 2).mean())), 1) for a, b in ((0,4),(4,8),(8,12),(12,16),(16,20),(20,22))])
