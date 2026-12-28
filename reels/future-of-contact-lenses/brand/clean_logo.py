"""Removes cut-out residue from the supplied logo (white fringe in the gold line, a white sliver under the eye). Shapes and alpha are untouched."""
from PIL import Image, ImageDraw
import numpy as np, os
d = os.path.dirname(os.path.abspath(__file__)); im = Image.open(d + "/logo-original.png").convert("RGBA"); a = np.array(im).astype(float); H, W = a.shape[:2]
src = a.copy(); a[a[..., 3] < 6] = 0
ivory = np.array([248, 246, 241.]); K = 4
# antialiased mask of the letters that touch the eye: both stems and the dot of the i
big = Image.new("L", (400 * K, 60 * K)); g = ImageDraw.Draw(big); P = lambda x, y: ((x - 680) * K, (y - 480) * K)
for x in (748, 812): g.polygon([P(x, 512), P(x + 48, 500), P(x + 48, 540), P(x, 540)], fill=255)
g.ellipse([P(943, 510), P(983, 550)], fill=255)
L = np.zeros((H, W)); L[480:540, 680:1080] = np.array(big.resize((400, 60), Image.BOX)) / 255.
name = (np.arange(H) >= 490) & (np.arange(H) < 682)
gold = np.zeros((H, W), bool); fill = np.zeros((H, W, 3)); refs = {}
for x in range(690, 1070):  # continue each gold column downwards from its last clean row
    ys = [y for y in range(488, 500) if src[y, x, 2] > 150 and src[y, x, 3] > 6]
    if ys: refs[x] = (ys[0], src[ys[0] - 5:ys[0] - 1, x, :3].mean(0))
xs = sorted(refs); col = np.array([refs[x][1] for x in xs]); pad = np.pad(col, ((6, 6), (0, 0)), mode="edge")
col = np.stack([np.convolve(pad[:, c], np.ones(13) / 13, "valid") for c in range(3)], 1)
for x, c in zip(xs, col):
    y0 = refs[x][0] - 1
    for y in range(y0, 519): gold[y, x] = True; fill[y, x] = c * max(.35, .95 - .024 * (y - y0))
keep = src[..., 2] < 150
for y in range(490, 682):
    for x in range(W):
        if gold[y, x]: a[y, x, :3] = fill[y, x] * (1 - L[y, x]) + ivory * L[y, x]
        elif y >= 500 or not keep[y, x]: a[y, x, :3] = ivory
a[782:, :, :3] = ivory
t = ((np.arange(682, 782) - 695) / 75).clip(0, 1)[:, None, None]
a[682:782, :, :3] = np.array([226, 160, 48]) * (1 - t) + np.array([164, 106, 20]) * t
out = Image.fromarray(a.clip(0, 255).astype("uint8")); out.save(d + "/logo.png")
f = out.crop((108, 4, 1668, 862)); f.resize((1300, round(1300 * f.height / f.width)), Image.LANCZOS).save(d + "/logo-full.webp", quality=92)
m = out.crop((132, 4, 1668, 676)); m.resize((640, round(640 * m.height / m.width)), Image.LANCZOS).save(d + "/logo-mark.webp", quality=92)
