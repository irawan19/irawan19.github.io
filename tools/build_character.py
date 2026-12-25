"""Builds app/public/assets/models/irawan.glb: a chibi avatar of the portfolio owner.

Features taken from the portfolio photo: off-centre parting with hair swept up and to the side, thick
straight brows, almond eyes with dark brown irises, light moustache and chin stubble, warm skin tone.
Every part is a signed distance field meshed with marching cubes, painted, skinned to a small
skeleton and exported with six animation clips. The face is a drawn texture.

    pip install numpy scipy pillow scikit-image fast-simplification
    python tools/build_character.py
    npx @gltf-transform/cli optimize app/public/assets/models/irawan.glb app/public/assets/models/irawan.glb \\
        --compress meshopt --texture-compress false --simplify false --flatten false --join false --instance false --palette false
"""
import json, struct, os
from io import BytesIO
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from skimage.measure import marching_cubes
import fast_simplification

OUT = os.path.join(os.path.dirname(__file__), '..', 'app', 'public', 'assets', 'models', 'irawan.glb')
V = lambda *a: np.array(a, dtype=np.float32)

# ---------------------------------------------------------------- skeleton (rest pose: arms 35 deg)
A = np.radians(35)
ARM = V(np.sin(A), -np.cos(A), 0)
L1, L2 = .140, .128
SHO = V(.132, .790, -.004)
ELB = SHO + ARM * L1
WRI = ELB + ARM * L2
HIP, KNE, ANK = V(.080, .435, 0), V(.086, .255, .006), V(.090, .088, -.010)
J = {
    'hips': (None, V(0, .470, 0)), 'spine': ('hips', V(0, .560, 0)), 'chest': ('spine', V(0, .670, 0)),
    'neck': ('chest', V(0, .845, -.004)), 'head': ('neck', V(0, .900, 0)),
}
for s, k in ((1, 'L'), (-1, 'R')):
    m = V(s, 1, 1)
    J.update({
        f'clav{k}': ('chest', V(.045, .800, 0) * m), f'arm{k}': (f'clav{k}', SHO * m),
        f'fore{k}': (f'arm{k}', ELB * m), f'hand{k}': (f'fore{k}', WRI * m),
        f'leg{k}': ('hips', HIP * m), f'shin{k}': (f'leg{k}', KNE * m), f'foot{k}': (f'shin{k}', ANK * m),
    })
BONES = list(J)
BI = {b: i for i, b in enumerate(BONES)}

# ---------------------------------------------------------------- sdf helpers
def ell(p, c, r):
    q = (p - V(*c)) / V(*r); k = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / V(*r), axis=-1)
    return k * (k - 1) / np.maximum(g, 1e-6)
def cone(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def box(p, c, h, r):
    q = np.abs(p - V(*c)) - V(*h) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def su(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ss(a, b, k): return -su(-a, b, k)
def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mir(p): return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
def rotx(p, c, a):
    c = V(*c); q = p - c; ca, sa = np.cos(a), np.sin(a)
    return np.stack([q[..., 0], ca * q[..., 1] + sa * q[..., 2], -sa * q[..., 1] + ca * q[..., 2]], -1) + c

# ---------------------------------------------------------------- body parts
def head(p):
    m = mir(p)
    d = ell(p, (0, 1.150, -.010), (.246, .232, .226))
    d = su(d, ell(p, (0, 1.060, .030), (.196, .142, .180)), .07)          # cheeks
    d = su(d, ell(p, (0, .966, .072), (.088, .050, .082)), .075)          # chin
    d = su(d, ell(p, (0, 1.050, .218), (.017, .015, .020)), .022)         # nose
    d = su(d, cone(p, (0, .800, -.010), (0, .95, -.010), .062, .062), .03)
    e = ell(rotx(m, (.240, 1.085, -.010), -.15), (.244, 1.085, -.010), (.030, .055, .038))
    e = ss(e, ell(m, (.268, 1.090, .002), (.018, .034, .022)), .012)
    return su(d, e, .018)

def hand(p):
    m = mir(p); at = lambda a, z, n=0: WRI + ARM * a + V(0, 0, 1) * z + np.cross(ARM, V(0, 0, 1)) * n
    d = cone(m, at(.026, .002), at(.056, .002), .042, .040)
    for z in (.026, .009, -.009, -.026): d = su(d, cone(m, at(.062, z), at(.088, z * .92, -.006), .0165, .0145), .006)
    return su(d, cone(m, at(.024, .030), at(.056, .052, -.006), .0165, .0150), .012)

def torso_sdf(p):
    d = ell(p, (0, .700, 0), (.158, .150, .122))
    d = su(d, ell(p, (0, .565, .002), (.168, .125, .136)), .08)
    return su(d, cone(mir(p), (.02, .800, -.004), (.115, .782, -.004), .052, .062), .05)
def arm_sdf(p):
    m = mir(p); s = (m - SHO) @ ARM
    d = su(cone(m, SHO, ELB, .064, .060), cone(m, ELB, WRI - ARM * .012, .060, .058), .02)
    return d - .0040 * np.sin(s * 150 + 1) * sm(.06, .12, s) * (1 - sm(.19, .23, s))
def hoodie(p):
    m = mir(p); y = p[..., 1]; d = su(torso_sdf(p), arm_sdf(p), .03)
    d = np.maximum(d, .462 - y)
    hem = np.maximum(ell(p, (0, .500, .002), (.166, .20, .136)), np.abs(y - .470) - .022); d = su(d, hem, .008)
    s = (m - SHO) @ ARM; w = L1 + L2
    d = su(np.maximum(d, s - w + .004), np.maximum(cone(m, WRI - ARM * .04, WRI, .050, .048), np.abs(s - w + .016) - .018), .008)
    pk = np.maximum(torso_sdf(p) - .012, box(p, (0, .572, .15), (.088, .050, .10), .022)); d = su(d, pk, .004)
    d = ss(d, cone(p, (0, .815, 0), (0, .95, .01), .066, .082), .012)
    h = p - V(0, .858, -.012); hy = h[..., 1] + h[..., 2] * .30
    rad = np.sqrt((h[..., 0] / 1.12) ** 2 + h[..., 2] ** 2); fat = .026 + .016 * sm(.02, -.10, h[..., 2])
    d = su(d, np.sqrt((rad - .104) ** 2 + (hy * .9) ** 2) - fat, .018)
    return su(d, ell(rotx(p, (0, .80, -.13), .35), (0, .796, -.134), (.112, .078, .044)), .022)

def pants(p):
    m = mir(p); y = p[..., 1]
    d = su(cone(m, HIP, KNE, .086, .074), cone(m, KNE, ANK + V(0, .045, 0), .074, .062), .03)
    d = su(d, ell(p, (0, .465, 0), (.148, .070, .120)), .04) - .0045 * np.sin(y * 110 + m[..., 0] * 20) * sm(.12, .15, y) * (1 - sm(.24, .30, y))
    d = np.maximum(d, .130 - y)
    return np.maximum(su(d, np.maximum(cone(m, ANK, ANK + V(0, .1, 0), .058, .060), np.abs(y - .135) - .020), .006), y - .52)

FX = .092
def shoe_upper(p):
    x = mir(p) - V(FX, 0, 0)
    d = ell(x, (.002, .066, .062), (.066, .058, .092)); d = su(d, ell(x, (0, .080, -.028), (.060, .068, .066)), .035)
    d = su(d, box(x, (0, .040, .026), (.058, .022, .110), .022), .02)
    d = ss(d, cone(x, (0, .152, -.018), (0, .22, -.018), .048, .052), .008)
    for i in range(3):
        z, yy = .034 + i * .025, .129 - i * .009; d = su(d, cone(x, (-.030, yy, z), (.030, yy, z), .0062, .0062), .004)
    return np.maximum(d, .030 - p[..., 1])
def shoe_sole(p):
    x = mir(p) - V(FX, 0, 0); y = x[..., 1]
    q = (np.abs(x[..., 0] / .067) ** 2.6 + np.abs((x[..., 2] - .026) / .134) ** 2.6) ** (1 / 2.6)
    return np.maximum(np.maximum((q - 1) * .066, y - .046), .002 + .012 * sm(.09, .16, x[..., 2]) - y)
def sole_glow(p):
    s = shoe_sole(p); return np.maximum(np.maximum(s - .0024, np.abs(p[..., 1] - .026) - .0062), -(s + .006))

def _locks():
    """Hand-placed locks: cubic curves with a fat middle and a pointed end."""
    t = []
    def lock(a, b, c, e, r, tip=.10, n=8):
        a, b, c, e = V(*a), V(*b), V(*c), V(*e); u = np.linspace(0, 1, n + 1)
        P = [a * (1 - x) ** 3 + 3 * b * x * (1 - x) ** 2 + 3 * c * x * x * (1 - x) + e * x ** 3 for x in u]
        R = [r * max(tip, 1 - sm(.30, 1.05, np.array(x)) * (1 - tip)) for x in u]
        t.append([(P[i], P[i + 1], R[i], R[i + 1]) for i in range(n)])
    # fringe: starts at the parting on his left, rises, and sweeps across to his right temple
    lock((.080, 1.257, .185), (.030, 1.347, .262), (-.110, 1.337, .250), (-.232, 1.167, .150), .044)
    lock((.075, 1.320, .150), (.010, 1.430, .215), (-.150, 1.405, .195), (-.262, 1.200, .088), .050)
    lock((.085, 1.240, .195), (.050, 1.297, .262), (-.040, 1.302, .268), (-.150, 1.204, .222), .032)
    lock((.065, 1.355, .090), (-.02, 1.455, .130), (-.185, 1.410, .100), (-.276, 1.185, .020), .052)
    lock((.060, 1.365, .020), (-.02, 1.455, .035), (-.190, 1.405, .000), (-.278, 1.165, -.050), .054)
    # his left side of the parting: shorter, falls down and back
    lock((.095, 1.262, .182), (.140, 1.337, .232), (.205, 1.282, .205), (.246, 1.142, .128), .038)
    lock((.090, 1.325, .140), (.150, 1.405, .172), (.238, 1.345, .135), (.270, 1.172, .066), .044)
    lock((.085, 1.350, .070), (.155, 1.420, .085), (.246, 1.355, .045), (.278, 1.160, -.015), .048)
    # crown to the back
    for i, x in enumerate((-.19, -.115, -.04, .04, .115, .19)):
        k = 1 - (x / .30) ** 2
        lock((x * .7, 1.335 + .035 * k, .02), (x, 1.400 + .03 * k, -.09), (x * 1.18, 1.320, -.238), (x * 1.22, 1.130 + .025 * (i % 2), -.246), .050, .2)
    # over the top of the ears, then a short nape
    for s in (1, -1):
        lock((s * .238, 1.215, .095), (s * .256, 1.180, .092), (s * .252, 1.140, .080), (s * .236, 1.098, .082), .022)
        lock((s * .246, 1.225, .020), (s * .274, 1.180, .012), (s * .276, 1.145, -.012), (s * .270, 1.108, -.052), .034)
        lock((s * .238, 1.215, -.060), (s * .270, 1.150, -.080), (s * .254, 1.080, -.092), (s * .246, 1.022, -.078), .040)
        lock((s * .190, 1.190, -.140), (s * .222, 1.120, -.165), (s * .194, 1.045, -.165), (s * .190, .988, -.142), .044)
        lock((s * .110, 1.170, -.200), (s * .128, 1.090, -.228), (s * .108, 1.020, -.205), (s * .112, .962, -.170), .046)
    lock((0, 1.170, -.210), (0, 1.090, -.245), (.008, 1.020, -.218), (-.008, .955, -.180), .046)
    return t
LOCKS = _locks()
def hair(p):
    m = mir(p); d = ell(p, (0, 1.166, -.028), (.254, .234, .238))
    d = ss(d, ell(p, (.004, 1.045, .200), (.222, .205, .170)), .010)
    d = ss(d, ell(m, (.275, 1.075, .010), (.055, .060, .062)), .012)
    d = np.maximum(d, 1.000 - p[..., 1])
    lo, hi = p.reshape(-1, 3).min(0), p.reshape(-1, 3).max(0)
    for lock in LOCKS:
        one = np.full(p.shape[:-1], 9., np.float32)
        for a, b, ra, rb in lock:
            r = max(ra, rb) + .05
            if (np.maximum(a, b) + r < lo).any() or (np.minimum(a, b) - r > hi).any(): continue
            one = np.minimum(one, cone(p, a, b, ra, rb))
        d = su(d, one, .013)
    return d

STROKES = [((-.050, .690), (-.084, .660)), ((-.084, .660), (-.050, .630)), ((.018, .700), (-.018, .620)), ((.050, .690), (.084, .660)), ((.084, .660), (.050, .630))]
def logo(p):
    q = np.stack([-p[..., 0], p[..., 1], np.zeros_like(p[..., 0])], -1); d = np.full(p.shape[:-1], 9., np.float32)
    for a, b in STROKES: d = np.minimum(d, cone(q, (*a, 0), (*b, 0), .0085, .0085))
    return np.maximum(np.maximum(d, np.abs(hoodie(p) - .001) - .005), p[..., 2] + .02)
def trims(p):
    m = mir(p); s = hoodie(p); a = (m - SHO) @ ARM
    cords = np.minimum(cone(m, (.040, .812, .116), (.044, .752, .134), .0062, .0062), cone(m, (.044, .752, .134), (.045, .712, .134), .0062, .0085))
    band = np.maximum(np.maximum(np.abs(s) - .0045, np.abs(a - L1 - L2 + .040) - .0052), np.maximum(.10 - a, arm_sdf(p) - .012))
    return np.minimum(cords, band)

# ---------------------------------------------------------------- colours (linear RGB) and face texture
def hexc(h): c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
SKIN_HEX = 'd99f78'; SKIN = hexc(SKIN_HEX)
TX, TY, TN = (-.27, .27), (.86, 1.40), 1024
def face_texture():
    S = 4; n = TN * S; im = Image.new('RGB', (n, n), '#' + SKIN_HEX)
    P = lambda x, y: ((x - TX[0]) / (TX[1] - TX[0]) * n, (TY[1] - y) / (TY[1] - TY[0]) * n); K = n / (TX[1] - TX[0])
    def curve(pts, k=24):
        """Smooth closed or open curve through points (Catmull-Rom)."""
        q = [np.array(a, float) for a in pts]; q = [2 * q[0] - q[1]] + q + [2 * q[-1] - q[-2]]; o = []
        for i in range(1, len(q) - 2):
            for t in np.linspace(0, 1, k, endpoint=False):
                o.append(.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t ** 2 + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
        return [P(*a) for a in o + [q[-2]]]
    def layer(col, alpha, draw, blur=0):
        a = Image.new('L', (n // 4, n // 4) if blur else (n, n), 0); f = .25 if blur else 1
        d = ImageDraw.Draw(a); draw(lambda pts: d.polygon([(x * f, y * f) for x, y in pts], fill=255), lambda x, y, rx, ry: d.ellipse([(P(x, y)[0] - rx * K) * f, (P(x, y)[1] - ry * K) * f, (P(x, y)[0] + rx * K) * f, (P(x, y)[1] + ry * K) * f], fill=255))
        if blur: a = a.filter(ImageFilter.GaussianBlur(blur * K * f)).resize((n, n), Image.BICUBIC)
        im.paste(Image.new('RGB', (n, n), col), mask=a.point(lambda v: int(v * alpha)))
    for s in (1, -1):
        layer('#c97a5c', .38, lambda poly, dot: dot(s * .128, 1.022, .036, .020), .014)                 # cheeks
        layer('#a8663f', .30, lambda poly, dot: dot(s * .088, 1.098, .052, .026), .012)                 # eye sockets
    layer('#5f3f2e', .42, lambda poly, dot: (dot(0, .958, .040, .016), dot(0, 1.012, .040, .007)), .009)     # stubble
    layer('#3a251c', .50, lambda poly, dot: dot(0, .950, .022, .009), .006)
    for s in (1, -1):
        M = lambda pts: curve([(s * x, y) for x, y in pts])
        top = [(.040, 1.076), (.052, 1.106), (.082, 1.124), (.114, 1.120), (.139, 1.098)]
        low = [(.139, 1.098), (.128, 1.066), (.096, 1.050), (.062, 1.055), (.040, 1.076)]
        eye = M(top) + M(low); mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).polygon(eye, fill=255)
        keep = im.copy()
        layer('#fbf7f3', 1, lambda poly, dot: poly(eye))
        layer('#a99a98', .55, lambda poly, dot: poly(M(top) + M([(.139, 1.086), (.112, 1.106), (.082, 1.110), (.054, 1.094), (.040, 1.070)])), .004)
        cx, cy = s * .089, 1.086
        for col, r in (('#1d0f0a', .0335), ('#4b2917', .0300), ('#2a150c', .0235), ('#0b0504', .0165)): layer(col, 1, lambda poly, dot: dot(cx, cy, r, r * 1.06))
        layer('#9a5c34', .75, lambda poly, dot: dot(cx, cy - .018, .017, .008), .004)
        im.paste(keep, mask=mask.point(lambda v: 255 - v))
        layer('#ffffff', 1, lambda poly, dot: (dot(cx + .0105, cy + .013, .0088, .0092), dot(cx - .011, cy - .011, .0040, .0042)))
        layer('#1a0f0b', 1, lambda poly, dot: poly(M([(.036, 1.072), (.050, 1.108), (.082, 1.130), (.117, 1.126), (.149, 1.104)]) + M([(.149, 1.104), (.137, 1.103), (.113, 1.115), (.082, 1.119), (.054, 1.102), (.040, 1.076)])))
        layer('#7a4730', .8, lambda poly, dot: poly(M([(.056, 1.127), (.084, 1.142), (.116, 1.139)]) + M([(.116, 1.1365), (.084, 1.1390), (.056, 1.1245)])))   # lid crease
        layer('#8a5136', .7, lambda poly, dot: poly(M([(.064, 1.0515), (.096, 1.0455), (.126, 1.061)]) + M([(.126, 1.063), (.096, 1.0480), (.064, 1.0535)])))
        layer('#17100d', 1, lambda poly, dot: poly(M([(.034, 1.168), (.070, 1.179), (.114, 1.183), (.158, 1.161)]) + M([(.158, 1.161), (.114, 1.164), (.070, 1.159), (.036, 1.151)])))   # brow
    layer('#a8603f', .55, lambda poly, dot: dot(0, 1.031, .014, .004), .004)
    layer('#7c3d30', 1, lambda poly, dot: poly(curve([(-.040, .996), (-.020, .9885), (0, .9865), (.022, .990), (.044, 1.000)]) + curve([(.044, 1.000), (.022, .9860), (0, .9820), (-.020, .9845), (-.040, .996)])))
    layer('#c67762', .75, lambda poly, dot: dot(.001, .9755, .017, .0045), .003)
    return np.asarray(im.resize((TN, TN), Image.LANCZOS))
def paint_skin(p, n):
    m = mir(p); a = 1 - .40 * sm(.950, .890, p[:, 1]) * (p[:, 2] < .12)
    a = a * (1 - .30 * np.exp(-((np.linalg.norm(m - V(.268, 1.088, .004), axis=1) / .026) ** 2)))
    return np.repeat(a[:, None], 3, 1)
def paint_flat(h, ao=None):
    k = hexc(h); return lambda p, n: np.tile(k, (len(p), 1)) * (1 if ao is None else ao(p, n)[:, None])
def ao_up(p, n): return .74 + .26 * (n[:, 1] * .5 + .5)
def paint_hair(p, n):
    k = .72 + .55 * np.clip(n[:, 1], 0, 1) + .25 * np.sin(p[:, 0] * 160 + p[:, 1] * 120 + p[:, 2] * 60) * .5
    return np.tile(hexc('231a16'), (len(p), 1)) * k[:, None]

PARTS = [
    ('skin_head', head, (-.31, .78, -.27), (.31, 1.42, .27), .0050, 7000, paint_skin, 3, 'head'),
    ('skin_hands', hand, (-.42, .44, -.09), (.42, .66, .12), .0040, 3000, lambda p, n: np.tile(SKIN * .97, (len(p), 1)) * ao_up(p, n)[:, None], 0, 'arm'),
    ('hoodie', hoodie, (-.40, .42, -.24), (.40, .95, .20), .0052, 9000, paint_flat('20242f', ao_up), 0, 'torso'),
    ('pants', pants, (-.23, .09, -.17), (.23, .54, .17), .0052, 4000, paint_flat('171a22', ao_up), 0, 'leg'),
    ('shoes', shoe_upper, (-.18, .01, -.13), (.18, .20, .19), .0042, 4000, paint_flat('2b3140', ao_up), 0, 'foot'),
    ('soles', shoe_sole, (-.18, -.01, -.13), (.18, .07, .18), .0042, 1600, paint_flat('d7dde8'), 0, 'foot'),
    ('hair', hair, (-.37, .84, -.35), (.37, 1.52, .31), .0048, 15000, paint_hair, 1, 'head'),
    ('logo', logo, (-.11, .60, -.20), (.11, .72, -.05), .0024, 1400, paint_flat('4fe9ff'), 2, 'torso'),
    ('trims', trims, (-.38, .48, -.10), (.38, .84, .18), .0032, 2400, paint_flat('4fe9ff'), 2, 'torso'),
    ('glow_soles', sole_glow, (-.18, .0, -.13), (.18, .05, .18), .0030, 1800, paint_flat('4fe9ff'), 2, 'foot'),
]

def evalg(f, lo, hi, h):
    ax = [np.arange(l, u + h, h, dtype=np.float32) for l, u in zip(lo, hi)]
    out = np.empty([len(a) for a in ax], np.float32)
    yy, zz = np.meshgrid(ax[1], ax[2], indexing='ij')
    for i in range(0, len(ax[0]), 16):
        xs = ax[0][i:i + 16]
        g = np.empty((len(xs), *yy.shape, 3), np.float32); g[..., 0] = xs[:, None, None]; g[..., 1] = yy; g[..., 2] = zz
        out[i:i + 16] = f(g)
    return out
def grad(f, p, e=.0016):
    n = np.stack([f(p + V(*(e if i == k else 0 for k in range(3)))) - f(p - V(*(e if i == k else 0 for k in range(3)))) for i in range(3)], -1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-8)

# ---------------------------------------------------------------- skinning
def weights(p, region):
    m = mir(p); left = p[:, 0] >= 0; W = np.zeros((len(p), len(BONES)), np.float32); y = p[:, 1]; one = np.ones(len(p), np.float32)
    def side(name, w): W[left, BI[name + 'L']] += w[left]; W[~left, BI[name + 'R']] += w[~left]
    def armchain(w):
        s = (m - SHO) @ ARM; e = sm(L1 - .035, L1 + .035, s); h = sm(L1 + L2 - .014, L1 + L2 + .014, s)
        side('arm', w * (1 - e)); side('fore', w * e * (1 - h)); side('hand', w * h)
    if region == 'head':
        k = sm(.850, .915, y); W[:, BI['head']] = k; W[:, BI['neck']] = 1 - k
    elif region == 'arm': armchain(one)
    elif region == 'torso':
        s = (m - SHO) @ ARM; a = sm(-.030, .028, torso_sdf(p) - arm_sdf(p)) * sm(-.03, .045, s)
        c = (1 - a) * sm(.05, .12, m[:, 0]) * sm(.70, .77, y) * .6; armchain(a); side('clav', c); w = 1 - a - c
        u, v, nk = sm(.49, .58, y), sm(.60, .70, y), sm(.84, .88, y) * .4
        for b, q in (('hips', 1 - u), ('spine', u * (1 - v)), ('chest', u * v * (1 - nk)), ('neck', u * v * nk)): W[:, BI[b]] += w * q
    elif region == 'leg':
        k = sm(.485, .385, y); r = sm(-.020, .020, p[:, 0]); kn = sm(.255 + .045, .255 - .045, y); an = sm(.135, .10, y) * .5; W[:, BI['hips']] = 1 - k
        for K, q in (('L', r), ('R', 1 - r)): W[:, BI['leg' + K]] = k * q * (1 - kn); W[:, BI['shin' + K]] = k * q * kn * (1 - an); W[:, BI['foot' + K]] = k * q * kn * an
    else: side('foot', one)
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); w[w < .004] = 0; idx[w == 0] = 0
    return idx.astype(np.uint8), (w / w.sum(1, keepdims=True)).astype(np.float32)

# ---------------------------------------------------------------- animation
D = np.pi / 180
def qx(a): return np.array([np.sin(a / 2), 0, 0, np.cos(a / 2)])
def qy(a): return np.array([0, np.sin(a / 2), 0, np.cos(a / 2)])
def qz(a): return np.array([0, 0, np.sin(a / 2), np.cos(a / 2)])
def qa(ax, a): ax = np.asarray(ax, float) / np.linalg.norm(ax); return np.append(ax * np.sin(a / 2), np.cos(a / 2))
def qm(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2])
def qmat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def arm(P, k, swing=0, out=8, flex=12, twist=0, clav=0):
    """swing: degrees forward, out: degrees away from the body, flex: elbow."""
    s = 1 if k == 'L' else -1
    P['clav' + k] = qz(s * clav * D)
    P['arm' + k] = qm(qx(-swing * D), qm(qz(-s * (35 - out) * D), qa((s * ARM[0], ARM[1], 0), -s * twist * D)))
    P['fore' + k] = qa((np.cos(A), s * np.sin(A), 0), -flex * D)
    P['hand' + k] = qa((np.cos(A), s * np.sin(A), 0), -6 * D)
def leg(P, k, thigh, knee, foot, out=0):
    s = 1 if k == 'L' else -1
    P['leg' + k] = qm(qz(s * out * D), qx(-thigh * D)); P['shin' + k] = qx(knee * D); P['foot' + k] = qx((foot - knee + thigh) * D)
SOLE = [V(FX, .002, -.095), V(FX, .002, .09), V(FX, .016, .155)]
def lowest(P):
    lo = 9
    for k, s in (('L', 1), ('R', -1)):
        R = qmat(P.get('hips', (0, 0, 0, 1))); o = J['hips'][1].astype(float)
        for b in ('leg', 'shin', 'foot'):
            n = b + k; par = J[J[n][0]][1]; o = o + R @ (J[n][1] - par); R = R @ qmat(P.get(n, (0, 0, 0, 1)))
        for q in SOLE: lo = min(lo, (o + R @ (q * V(s, 1, 1) - J['foot' + k][1]))[1])
    return lo
def bump(p, c, w): d = (p - c + np.pi) % (2 * np.pi) - np.pi; return np.exp(-(d / w) ** 2)
pi = np.pi
def walk(u):
    P = {}; ph = u * 2 * pi
    for k, o in (('L', 0), ('R', pi)):
        p = (ph + o) % (2 * pi)
        leg(P, k, 4 + 27 * np.cos(p), 5 + 56 * bump(p, 1.42 * pi, .95) + 11 * bump(p, .32 * pi, .6),
            -16 * bump(p, 0, .38) + 34 * bump(p, 1.08 * pi, .62) - 4 * bump(p, 1.7 * pi, .5), out=.5)
        arm(P, k, swing=-20 * np.cos(p) + 2, out=20, flex=22 + 9 * -np.cos(p), twist=-10)
    P['hips'] = qm(qy(-6 * D * np.cos(ph)), qz(2.6 * D * np.sin(ph))); P['spine'] = qm(qy(5 * D * np.cos(ph)), qx(2.5 * D))
    P['chest'] = qm(qy(6 * D * np.cos(ph)), qz(-2.2 * D * np.sin(ph))); P['head'] = qm(qy(-4 * D * np.cos(ph)), qx(-1.5 * D))
    return P, (.010 * np.sin(ph), 0), 0
def run(u):
    P = {}; ph = u * 2 * pi
    for k, o in (('L', 0), ('R', pi)):
        p = (ph + o) % (2 * pi)
        leg(P, k, 14 + 41 * np.cos(p - .12), 16 + 92 * bump(p, 1.46 * pi, 1.05) + 20 * bump(p, .28 * pi, .6),
            -6 * bump(p, .05, .4) + 48 * bump(p, 1.02 * pi, .75) + 14 * bump(p, 1.5 * pi, .7), out=0)
        arm(P, k, swing=-42 * np.cos(p) - 2, out=24, flex=80 - 14 * np.cos(p), twist=-20)
    P['hips'] = qm(qy(-9 * D * np.cos(ph)), qx(7 * D)); P['spine'] = qm(qy(8 * D * np.cos(ph)), qx(6 * D))
    P['chest'] = qm(qy(10 * D * np.cos(ph)), qx(4 * D)); P['head'] = qm(qy(-9 * D * np.cos(ph)), qx(-14 * D))
    return P, (.004 * np.sin(ph), 0), .045 * abs(np.sin(ph + .55)) ** 1.6
def stand(P, b=0, sh=0):
    leg(P, 'L', 3 + sh, 6, 0, out=4.5); leg(P, 'R', -1 - sh, 4, 0, out=5.5)
    for k in 'LR': arm(P, k, swing=1.5 + 1.2 * b, out=20 + 1.5 * b, flex=17 + 2 * b, twist=-14, clav=1.0 * b)
def idle(u):
    P = {}; b = np.sin(u * 4 * pi); w = np.sin(u * 2 * pi); stand(P, b)
    P['hips'] = qz(1.4 * D * w); P['spine'] = qm(qx(1.2 * D + .8 * D * b), qz(-1.0 * D * w)); P['chest'] = qx(-1.4 * D * b)
    P['neck'] = qx(.6 * D * b); P['head'] = qm(qy(11 * D * np.sin(u * 2 * pi + .6) * abs(np.sin(u * 2 * pi + .6))), qx(1.5 * D * np.sin(u * 2 * pi)))
    return P, (.010 * w, 0), 0
def turn(u):
    P = {}; ph = u * 2 * pi
    for k, o in (('L', 0), ('R', pi)):
        p = (ph + o) % (2 * pi); l = max(0, np.sin(p)) ** 1.3
        leg(P, k, 3 + 17 * l, 7 + 34 * l, 6 * l, out=4); arm(P, k, swing=8 * np.sin(p), out=22, flex=24, twist=-12)
    P['hips'] = qz(2 * D * np.sin(ph)); P['chest'] = qy(4 * D * np.sin(ph)); P['head'] = qy(3 * D * np.sin(ph))
    return P, (0, 0), 0
def interact(u):
    P = {}; k = sm(0., .28, np.array(u)) * (1 - sm(.68, 1., np.array(u))); tap = np.sin(np.clip((u - .3) / .35, 0, 1) * 3 * pi) * .5
    stand(P); arm(P, 'R', swing=1.5 + 66 * k + 5 * tap * k, out=20 - 10 * k, flex=17 + 32 * k - 10 * tap * k, twist=-14 + 30 * k, clav=5 * k)
    P['hips'] = qy(5 * D * k); P['spine'] = qx((1 + 3 * k) * D); P['chest'] = qy(9 * D * k); P['head'] = qm(qy(-9 * D * k), qx(5 * D * k))
    return P, (0, 0), 0
def wave(u):
    P = {}; k = sm(0., .2, np.array(u)) * (1 - sm(.8, 1., np.array(u))); w = np.sin(u * 8 * pi)
    stand(P); s = -1
    P['armR'] = qm(qx(-(1.5 + 12 * k) * D), qz((24 - 118 * k) * D)); P['foreR'] = qm(qz(-(52 + 20 * w) * k * D), qa((np.cos(A), s * np.sin(A), 0), -(17 * (1 - k) + 8) * D))
    P['handR'] = qz(-10 * w * k * D); P['chest'] = qz(3 * D * k); P['head'] = qm(qz(-5 * D * k), qy(-6 * D * k))
    return P, (0, 0), 0
CLIPS = [('Idle', idle, 6.0, 49), ('Walk', walk, 1.0, 33), ('Run', run, .68, 33), ('Turn', turn, .7, 21), ('Interact', interact, 1.3, 27), ('Wave', wave, 2.4, 49)]

# ---------------------------------------------------------------- glb writer
def main():
    buf, views, acc = bytearray(), [], []
    def add(a, comp, typ, target=None, mm=False, norm=False):
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes}
        if target: v['target'] = target
        buf.extend(a.tobytes()); views.append(v)
        c = {'bufferView': len(views) - 1, 'componentType': comp, 'count': a.shape[0], 'type': typ}
        if norm: c['normalized'] = True
        if mm: c['min'] = np.atleast_1d(a.min(0)).astype(float).tolist(); c['max'] = np.atleast_1d(a.max(0)).astype(float).tolist()
        acc.append(c); return len(acc) - 1
    groups = {0: [], 1: [], 2: [], 3: []}
    for name, f, lo, hi, h, tris, paint, mat, region in PARTS:
        g = evalg(f, lo, hi, h); v, t, _, _ = marching_cubes(g, 0, spacing=(h,) * 3); v = (v + V(*lo)).astype(np.float32)
        full = len(t)
        if len(t) > tris: v, t = fast_simplification.simplify(v, t.astype(np.int32), target_reduction=1 - tris / len(t), agg=4)
        v = v.astype(np.float32); n = grad(f, v)
        fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
        if (fn * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
        idx, w = weights(v, region); c = np.asarray(paint(v, n), np.float32)
        groups[mat].append((v, n.astype(np.float32), c, idx, w, t.astype(np.uint32).ravel()))
        print(f'{name:11s} {full:7d} -> {len(t):6d} tris')
    prims = []
    for mat, ps in groups.items():
        off = np.cumsum([0] + [len(p[0]) for p in ps[:-1]]); cat = lambda i: np.concatenate([p[i] for p in ps])
        nn = np.clip(np.round(cat(1) * 127), -127, 127).astype(np.int8); nn = np.concatenate([nn, np.zeros((len(nn), 1), np.int8)], 1)
        col = np.clip(np.round(np.concatenate([cat(2), np.ones((len(nn), 1))], 1) * 65535), 0, 65535).astype(np.uint16)
        ww = np.round(cat(4) * 255).astype(np.int32); ww[:, 0] += 255 - ww.sum(1)
        ind = np.concatenate([p[5] + o for p, o in zip(ps, off)])
        ind = ind.astype(np.uint16) if ind.max() < 65535 else ind
        na = add(nn, 5120, 'VEC3', 34962, norm=True); views[-1]['byteStride'] = 4
        if mat == 3:
            uv = np.stack([(cat(0)[:, 0] - TX[0]) / (TX[1] - TX[0]), (TY[1] - cat(0)[:, 1]) / (TY[1] - TY[0])], 1)
            back = cat(0)[:, 2] < .020; uv[back, 0] = np.where(uv[back, 0] < .5, .02, .98); uv[cat(0)[:, 2] < -.060, 1] = .02; uv = uv.clip(0, 1).astype(np.float32); ua = add(uv, 5126, 'VEC2', 34962)
        prims.append({'attributes': {'POSITION': add(cat(0), 5126, 'VEC3', 34962, True), 'NORMAL': na, 'COLOR_0': add(col, 5123, 'VEC4', 34962, norm=True),
                      'JOINTS_0': add(cat(3), 5121, 'VEC4', 34962), 'WEIGHTS_0': add(ww.astype(np.uint8), 5121, 'VEC4', 34962, norm=True)},
                      'indices': add(ind, 5123 if ind.dtype == np.uint16 else 5125, 'SCALAR', 34963), 'material': mat})
    prims[-1]['attributes']['TEXCOORD_0'] = ua
    bio = BytesIO(); Image.fromarray(face_texture()).save(bio, 'WEBP', quality=90, method=6)
    add(np.frombuffer(bio.getvalue(), np.uint8), 5121, 'SCALAR'); acc.pop(); face_view = len(views) - 1
    nodes = []
    for b in BONES:
        par, pos = J[b]; loc = pos - (J[par][1] if par else 0)
        nd = {'name': b, 'translation': [round(float(x), 5) for x in loc]}; ch = [BI[k] for k in BONES if J[k][0] == b]
        if ch: nd['children'] = ch
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (len(BONES), 1, 1))
    for b in BONES: ibm[BI[b], 3, :3] = -J[b][1]
    nodes += [{'name': 'Irawan', 'mesh': 0, 'skin': 0}, {'name': 'Avatar', 'children': [BI['hips'], len(BONES)]}]
    anims = []
    for name, f, dur, k in CLIPS:
        ts = np.linspace(0, dur, k, dtype=np.float32); ti = add(ts, 5126, 'SCALAR', mm=True); ps = [f(i / (k - 1)) for i in range(k)]
        S, C = [], []
        for b in BONES:
            q = np.array([p[0].get(b, (0, 0, 0, 1)) for p in ps], np.float32)
            for i in range(1, k):
                if q[i] @ q[i - 1] < 0: q[i] *= -1
            if np.abs(q - V(0, 0, 0, 1)).max() < 1e-5: continue
            S.append({'input': ti, 'output': add(q, 5126, 'VEC4')}); C.append({'sampler': len(S) - 1, 'target': {'node': BI[b], 'path': 'rotation'}})
        base = J['hips'][1]; tr = np.array([[base[0] + p[1][0], base[1] - lowest(p[0]) + p[2], base[2]] for p in ps], np.float32)
        S.append({'input': ti, 'output': add(tr, 5126, 'VEC3')}); C.append({'sampler': len(S) - 1, 'target': {'node': 0, 'path': 'translation'}})
        anims.append({'name': name, 'samplers': S, 'channels': C})
    pbr = lambda r: {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': r}
    gltf = {'asset': {'version': '2.0', 'generator': 'tools/build_character.py'}, 'scene': 0, 'scenes': [{'nodes': [len(BONES) + 1]}], 'nodes': nodes,
            'meshes': [{'name': 'Irawan', 'primitives': prims}],
            'materials': [{'name': 'cloth', 'pbrMetallicRoughness': pbr(.78)}, {'name': 'hair', 'pbrMetallicRoughness': pbr(.66)}, {'name': 'glow', 'pbrMetallicRoughness': pbr(.5), 'emissiveFactor': [.08, .82, 1]},
                          {'name': 'face', 'pbrMetallicRoughness': {**pbr(.62), 'baseColorTexture': {'index': 0}}}],
            'images': [{'mimeType': 'image/webp', 'bufferView': face_view}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
            'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': 0}}}], 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
            'skins': [{'joints': list(range(len(BONES))), 'skeleton': 0, 'inverseBindMatrices': add(ibm, 5126, 'MAT4')}], 'animations': anims}
    while len(buf) % 4: buf.append(0)
    gltf.update(accessors=acc, bufferViews=views, buffers=[{'byteLength': len(buf)}])
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    print(os.path.getsize(OUT) // 1024, 'KB')
main()
