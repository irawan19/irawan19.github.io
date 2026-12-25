"""Textures the avatar mesh from the concept art. Reads tools/avatar/{mesh.npz,art.webp}, writes tools/avatar/baked.npz.

Mesh units: the art is an orthographic front view, X(px) and Y(px) below map its pixels onto the mesh.
"""
import os
import cv2, numpy as np, xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'avatar'); K = 3; TEX = 2048
m = np.load(f'{D}/mesh.npz'); art = np.asarray(Image.open(f'{D}/art.webp').convert('RGBA')).astype(np.float32); rgb, alpha = art[..., :3], art[..., 3]
PX = lambda x: ((x + .0011) / .0025437 + 400.5) * K
PY = lambda y: (395 - (y + .001) / .0025437) * K
# pull colours from safely inside the outline
inside = cv2.erode((alpha > 200).astype(np.uint8), np.ones((11, 11), np.uint8)) > 0
_, (iy, ix) = distance_transform_edt(~inside, return_indices=True); rgb = rgb[iy, ix]
HAIR, JACKET, PANTS, SKIN, BLACK = [np.array(c, np.float32) for c in ((55, 44, 39), (44, 44, 46), (66, 66, 71), (214, 150, 112), (32, 32, 36))]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t[:, None]) + b * t[:, None]
def sample(p):
    u, v = PX(p[:, 0]).astype(np.float32), PY(p[:, 1]).astype(np.float32)
    return np.concatenate([cv2.remap(rgb, u[None, i:i + 30000], v[None, i:i + 30000], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0] for i in range(0, len(u), 30000)])
# front depth map for occlusion
def depth():
    S = 700; Z = np.full((S, S), -9., np.float32)
    for n in ('head', 'body'):
        v, f = m[n + '_v'], m[n + '_f']; t = v[f]; q = np.random.default_rng(1); ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)
        k = q.choice(len(f), 3_000_000, p=ar / ar.sum()); u = q.random((len(k), 2)); fl = u.sum(1) > 1; u[fl] = 1 - u[fl]
        p = t[k, 0] * (1 - u.sum(1))[:, None] + t[k, 1] * u[:, :1] + t[k, 2] * u[:, 1:]
        np.maximum.at(Z, (((1 - p[:, 1]) / 2 * S).astype(int).clip(0, S - 1), ((p[:, 0] + 1) / 2 * S).astype(int).clip(0, S - 1)), p[:, 2])
    return Z
Z = depth()
def visible(p):
    S = len(Z); return p[:, 2] > Z[((1 - p[:, 1]) / 2 * S).astype(int).clip(0, S - 1), ((p[:, 0] + 1) / 2 * S).astype(int).clip(0, S - 1)] - .018
def head(p, n, cav):
    x, y, z = p.T; ax = abs(x)
    c = np.tile(HAIR, (len(p), 1))
    c *= (.86 + .30 * ss(-.3, .9, n[:, 1]) + .12 * ss(.0, .8, n @ np.array([.4, .5, .77])))[:, None] * np.clip(1 - cav * 26, .52, 1.42)[:, None]
    # goggle strap: a line from the lens to the ear cup
    a, b = np.array([.235, .745]), np.array([-.127, .493]); d = b - a; q = np.stack([z, y], 1) - a; t = (q @ d) / (d @ d); off = np.linalg.norm(q - np.clip(t, 0, 1)[:, None] * d, axis=1)
    c = mix(c, np.tile(BLACK * 1.15, (len(p), 1)), ss(.034, .024, off) * (ax > .22) * ((t > -.05) & (t < 1.05)) * (abs(n[:, 0]) > .35))
    # ear cups
    r = np.hypot(y - .435, z + .004); cup = (ax > .292) & (r < .155) & (y < .585)
    cc = np.tile(BLACK, (len(p), 1)) * (.9 + .5 * ss(0, .9, n[:, 1]))[:, None]
    cc = mix(cc, np.tile(np.float32([30, 214, 236]), (len(p), 1)), ss(.008, .004, abs(r - .098)) * (abs(n[:, 0]) > .3))
    cc = mix(cc, np.tile(np.float32([52, 96, 226]), (len(p), 1)), ss(.052, .046, r) * (abs(n[:, 0]) > .5))
    c = np.where(cup[:, None], cc, c)
    # skin where the hair does not reach: jaw, neck and temples
    skin = ((y < .40) & (z > .05) & (ax < .235)) | ((y < .285) & (np.hypot(x, z - .055) < .10))
    c = np.where((skin & ~cup)[:, None], SKIN * (.80 + .24 * ss(-1, .4, n[:, 1]))[:, None], c)
    w = ss(.12, .42, n[:, 2]) * visible(p) * (y > .245)
    # around the jaw the art is trusted a little less steeply, so no hair or collar is smeared onto the skin
    w = np.where(cup, w * ss(.55, .8, n[:, 2]), w); w = np.where(np.hypot(x, z - .055) < .10, np.where(y < .29, 0, w), w)
    # near the outline the art also holds light background and gaps in the headset: keep those out of the hair
    a = sample(p); lum = a.mean(1); sat = a.max(1) - a.min(1); stray = (lum > 72) & (sat < 34) & (n[:, 2] < .75) & ((ax > .20) | (y > .84)); w = np.where(stray, 0, w)
    return mix(c, a, w)
WR = np.array([.500, -.128, .108]); AD = np.array([.34, -.255, .075]); AD /= np.linalg.norm(AD)
def body(p, n, cav):
    q = p.copy(); y = p[:, 1]
    c = sample(q); back = ss(.12, -.18, n[:, 2]); ax = abs(p[:, 0])
    put = lambda c, col, w: mix(c, col * (.93 + .28 * ss(-.3, .9, n[:, 1]))[:, None], w)
    # the back repeats the front design without the zip, collar opening and knee pads
    c = put(c, JACKET, back * ss(.10, .055, ax) * ss(-.135, -.12, y))
    c = put(c, JACKET, ss(.035, .02, ax) * ss(.03, .05, y) * (y < .2))
    c = put(c, PANTS, back * ss(-.28, -.33, y) * ss(-.712, -.70, y))
    c = put(c, BLACK, back * ss(-.70, -.712, y))
    c = put(c, JACKET, ss(.21, .24, ax) * ss(.10, .06, y) * ss(.55, .35, n[:, 2]) * (y > -.3))
    collar = (y > .130) & (np.hypot(p[:, 0], p[:, 2] - .052) < .152); c = put(c, JACKET * .82, collar.astype(np.float32))
    c = mix(c, np.tile(np.float32([30, 214, 236]), (len(p), 1)), collar * ss(.0075, .004, abs(y - .236)) * (np.hypot(n[:, 0], n[:, 2]) > .6))
    # gloves and bare fingertips
    a = p.copy(); a[:, 0] = abs(a[:, 0]); t = (a - WR) @ AD; hand = (t > -.008) & (a[:, 0] > .42)
    g = np.tile(BLACK * 1.05, (len(p), 1)) * (.9 + .4 * ss(-.2, .9, n[:, 1]))[:, None]; side = np.cross(AD, [0, 1, 0]); side *= np.sign(side[2]) / np.linalg.norm(side); thumb = ((a - WR) @ side) > .052
    g = mix(g, np.tile(SKIN, (len(p), 1)) * (.86 + .2 * ss(-.4, .8, n[:, 1]))[:, None], np.maximum(ss(.083, .087, t), ss(.044, .048, t) * thumb))
    g = mix(g, np.tile(np.float32([30, 214, 236]), (len(p), 1)), ss(.006, .003, abs(t - .012)))
    c = np.where(hand[:, None], g, c)
    return c * np.clip(1 - cav * 16, .66, 1.25)[:, None]
# ---------------------------------------------------------------- unwrap both parts into one texture
parts = []; at = xatlas.Atlas()
for name in ('head', 'body'): at.add_mesh(m[name + '_v'], m[name + '_f'].astype(np.uint32), m[name + '_n'])
co = xatlas.ChartOptions(); co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = TEX; po.padding = 5; po.bilinear = True; at.generate(co, po); print('atlas', at.width, at.height, at.chart_count, at.utilization)
W, H = at.width, at.height; img = np.zeros((H, W, 3), np.float32); have = np.zeros((H, W), bool); gloss = np.zeros((H, W), bool); save = {}
for i, (name, fn) in enumerate((('head', head), ('body', body))):
    vm, f, uv = at.get_mesh(i); v, n, cv = m[name + '_v'][vm], m[name + '_n'][vm], m[name + '_c'][vm]; T = uv[f] * [W, H]
    I, B = [], []
    for k, t in enumerate(T):
        x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); q = np.stack([xs, ys], -1).reshape(-1, 2)
        e1, e2 = t[1] - t[0], t[2] - t[0]; det = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(det) < 1e-9: continue
        d = q + .5 - t[0]; b = (d[:, 0] * e2[1] - d[:, 1] * e2[0]) / det; c = (e1[0] * d[:, 1] - e1[1] * d[:, 0]) / det; ok = (b >= -.02) & (c >= -.02) & (b + c <= 1.02)
        if ok.any(): I.append(np.c_[q[ok], np.full(ok.sum(), k)]); B.append(np.c_[1 - b[ok] - c[ok], b[ok], c[ok]])
    I = np.concatenate(I); B = np.concatenate(B)[..., None]; g = (I[:, 0] >= 0) & (I[:, 1] >= 0) & (I[:, 0] < W) & (I[:, 1] < H); I, B = I[g], B[g]; fi = f[I[:, 2]]
    P = (v[fi] * B).sum(1); N = (n[fi] * B).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; C = (cv[fi][..., None] * B).sum(1)[:, 0]
    img[I[:, 1], I[:, 0]] = fn(P, N, C); have[I[:, 1], I[:, 0]] = True
    if name == 'head': q = img[I[:, 1], I[:, 0]]; gloss[I[:, 1], I[:, 0]] = (P[:, 1] > .655) & (P[:, 2] > .18) & (q.max(1) - q.min(1) > 46) & (q[:, 2] > q[:, 1] * 1.25)
    save.update({name + '_v': v, name + '_n': n, name + '_uv': uv.astype(np.float32), name + '_f': f.astype(np.uint32)})
_, (iy, ix) = distance_transform_edt(~have, return_indices=True); img = img[iy, ix].clip(0, 255)
# light strips: saturated cyan or blue away from the lens and eyes
hsv = cv2.cvtColor((img / 255).astype(np.float32), cv2.COLOR_RGB2HSV); glow = ((hsv[..., 0] > 172) & (hsv[..., 0] < 232) & (hsv[..., 1] > .62) & (hsv[..., 2] > .5)).astype(np.float32)
# the goggle lens is glossy, everything else is cloth, hair or skin
save['rough'] = np.where(gloss[iy, ix], .16, .74).astype(np.float32)
glow[gloss[iy, ix]] = 0
save['img'] = img.round().astype(np.uint8); save['glow'] = glow; np.savez_compressed(f'{D}/baked.npz', **save); Image.fromarray(save['img']).save('/tmp/tex.png'); print('glow', glow.mean())
