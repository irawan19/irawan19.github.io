"""Builds app/public/assets/models/irawan.glb: a chibi avatar of the portfolio owner.

Features taken from the portfolio photo: off-centre parting with hair swept up and to the side, thick
straight brows, almond eyes with dark brown irises, light moustache and chin stubble, warm skin tone.
Every part is a signed distance field meshed with marching cubes, painted, skinned to a small
skeleton and exported with six animation clips. The hair is built lock by lock as tapered blades that
follow the skull, and the face is a drawn texture.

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
    d = ell(p, (0, 1.150, -.012), (.228, .228, .220))
    d = su(d, ell(p, (0, 1.062, .030), (.188, .134, .172)), .06)          # cheeks
    d = su(d, ell(p, (0, .958, .082), (.062, .042, .070)), .075)          # chin
    d = su(d, ell(p, (0, 1.040, .206), (.011, .010, .014)), .018)         # nose
    d = su(d, cone(p, (0, .800, -.010), (0, .95, -.010), .054, .054), .03)
    e = ell(rotx(m, (.222, 1.075, -.012), -.15), (.226, 1.075, -.012), (.026, .050, .034))
    e = ss(e, ell(m, (.248, 1.080, .000), (.016, .031, .020)), .010)
    return su(d, e, .016)

def hand(p):
    m = mir(p); at = lambda a, z, n=0: WRI + ARM * a + V(0, 0, 1) * z + np.cross(ARM, V(0, 0, 1)) * n
    d = cone(m, at(.026, .002), at(.056, .002), .042, .040)
    for z in (.026, .009, -.009, -.026): d = su(d, cone(m, at(.062, z), at(.088, z * .92, -.006), .0165, .0145), .006)
    return su(d, cone(m, at(.024, .030), at(.056, .052, -.006), .0165, .0150), .012)

def torso_sdf(p):
    d = ell(p, (0, .705, 0), (.142, .145, .108))
    d = su(d, ell(p, (0, .565, .002), (.146, .125, .116)), .08)
    return su(d, cone(mir(p), (.02, .800, -.004), (.112, .782, -.004), .050, .058), .05)
def arm_sdf(p):
    m = mir(p); s = (m - SHO) @ ARM
    d = su(cone(m, SHO, ELB, .058, .055), cone(m, ELB, WRI - ARM * .012, .055, .056), .02)
    return d - .0040 * np.sin(s * 150 + 1) * sm(.06, .12, s) * (1 - sm(.19, .23, s))
def hoodie(p):
    m = mir(p); y = p[..., 1]; d = su(torso_sdf(p), arm_sdf(p), .03)
    d = np.maximum(d, .462 - y)
    hem = np.maximum(ell(p, (0, .500, .002), (.146, .20, .116)), np.abs(y - .470) - .022); d = su(d, hem, .008)
    s = (m - SHO) @ ARM; w = L1 + L2
    d = su(np.maximum(d, s - w + .004), np.maximum(cone(m, WRI - ARM * .04, WRI, .050, .048), np.abs(s - w + .016) - .018), .008)
    pk = np.maximum(torso_sdf(p) - .012, box(p, (0, .572, .13), (.080, .050, .10), .022)); d = su(d, pk, .004)
    d = ss(d, cone(p, (0, .815, 0), (0, .95, .01), .066, .082), .012)
    h = p - V(0, .858, -.012); hy = h[..., 1] + h[..., 2] * .30
    rad = np.sqrt((h[..., 0] / 1.12) ** 2 + h[..., 2] ** 2); fat = .026 + .016 * sm(.02, -.10, h[..., 2])
    d = su(d, np.sqrt((rad - .104) ** 2 + (hy * .9) ** 2) - fat, .018)
    return su(d, ell(rotx(p, (0, .80, -.13), .35), (0, .796, -.134), (.112, .078, .044)), .022)

def _seam(p): return np.maximum(.026 - (mir(p) - SHO) @ ARM, arm_sdf(p) - torso_sdf(p) - .004)
def sleeves(p): return np.maximum(hoodie(p) - .0012, _seam(p))
def body(p): return np.maximum(hoodie(p), -_seam(p) - .010)
def _phones(p):
    """Headphones resting around the neck."""
    m = mir(p); q = rotx(p, V(0, .872, 0), .20) - V(0, .872, 0)
    tube = np.sqrt((np.sqrt((q[..., 0] / 1.10) ** 2 + (q[..., 2] / 1.10) ** 2) - .150) ** 2 + (q[..., 1] * .7) ** 2) - .0130
    return m, np.maximum(tube, q[..., 2] - .100)
CUP, CUPN = V(.112, .826, .126), V(.52, .10, .85) / np.linalg.norm(V(.52, .10, .85))
def phones(p):
    m, d = _phones(p); q = m - CUP; h = q @ CUPN; rad = np.linalg.norm(q - h[..., None] * CUPN, axis=-1)
    cx, cz = rad - .037, np.abs(h) - .012; cup = np.hypot(np.maximum(cx, 0), np.maximum(cz, 0)) + np.minimum(np.maximum(cx, cz), 0) - .009; cup = su(cup, cone(m, CUP, CUP + CUPN * .010, .040, .036), .010)
    return su(su(d, cone(m, (.134, .850, .092), CUP, .013, .016), .012), cup, .008)
def phones_glow(p):
    m = mir(p); q = m - CUP; h = q @ CUPN; rad = np.linalg.norm(q - h[..., None] * CUPN, axis=-1)
    return np.maximum(np.abs(rad - .030) - .0052, np.maximum(phones(p) - .0035, .012 - h))

def pants(p):
    m = mir(p); y = p[..., 1]
    d = su(cone(m, HIP, KNE, .074, .062), cone(m, KNE, ANK + V(0, .045, 0), .062, .052), .03)
    d = su(d, ell(p, (0, .465, 0), (.130, .070, .104)), .04) - .0045 * np.sin(y * 110 + m[..., 0] * 20) * sm(.12, .15, y) * (1 - sm(.24, .30, y))
    d = np.maximum(d, .130 - y)
    return np.maximum(su(d, np.maximum(cone(m, ANK, ANK + V(0, .1, 0), .050, .052), np.abs(y - .135) - .020), .006), y - .52)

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

HC = V(0, 1.150, -.012); HR = V(.228, .228, .220)
def hdir(az, el):
    az, el = np.radians(az), np.radians(el); return np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)])
def blade(ctrl, width, thick, seg=22, ring=14, root=.55, curl=0., shade=1.):
    """One lock of hair. ctrl: four (azimuth, elevation, lift) points on the skull, blended as a cubic curve."""
    u = np.linspace(0, 1, seg + 1)[:, None]; B = np.concatenate([(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3], 1)
    d = B @ np.array([hdir(a, e) for a, e, _ in ctrl]); d /= np.linalg.norm(d, axis=1, keepdims=True)
    lift = B @ np.array([c[2] for c in ctrl]); rad = 1 / np.linalg.norm(d / HR, axis=1)
    c = HC + d * (rad * (1 + lift))[:, None]
    t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    side = np.cross(t, d); side /= np.linalg.norm(side, axis=1, keepdims=True); up = np.cross(side, t)
    x = u[:, 0]; w = width * (root + (1 - root) * sm(0, .38, x)) * (1 - np.clip((x - .42) / .58, 0, 1) ** 1.9); h = thick * (.75 + .25 * sm(0, .3, x)) * (1 - np.clip((x - .35) / .65, 0, 1) ** 2.2)
    c = c + side * (curl * width * sm(.45, 1, x))[:, None]
    P, C = [], []
    for k in range(ring):
        a = k / ring * 2 * np.pi; ca, sa = np.cos(a), np.sin(a)
        top = max(sa, 0) ** .8 * (1 + .13 * np.cos(ca * 9.5)); low = min(sa, 0) * .45
        P.append(c + side * (ca * w)[:, None] + up * ((top + low) * h - .35 * h * ca * ca)[:, None])
        # dark in the grooves and at the roots, a soft sheen band where light catches the bend
        sheen = np.exp(-((x - .40 - .05 * np.cos(ca * 9.5)) / .085) ** 2) * max(sa, 0) ** .6 * (.65 + .35 * np.cos(ca * 9.5))
        base = (.50 + .50 * max(sa, 0)) * (.70 + .30 * x) * shade
        C.append(hexc('1d1a20')[None] * base[:, None] + hexc('6a6c92')[None] * (.72 * sheen)[:, None] + hexc('3a2c2a')[None] * (.35 * sm(.6, 1, x) * max(sa, 0))[:, None])
    P = np.stack(P, 1); n = P.shape[0]; P = P.reshape(-1, 3); C = np.stack(C, 1).reshape(-1, 3); I = []
    for i in range(n - 1):
        for k in range(ring):
            a, b = i * ring + k, i * ring + (k + 1) % ring; I += [[a, b, a + ring], [b, b + ring, a + ring]]
    I = np.array(I); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    if ((P - np.repeat(c, ring, 0)) * N).sum() < 0: N = -N; I = I[:, ::-1]
    return P, N, C, I
def _hair():
    L = []; add = lambda *a, **k: L.append(blade(*a, **k)); g = np.random.default_rng(4); j = lambda s: g.uniform(-s, s)
    # nape: short, tips flick outwards
    for i, az in enumerate(np.linspace(112, 248, 10)):
        add([(az, 26, .04), (az, 4, .10), (az + j(4), -22, .08), (az + (az - 180) * .06 + j(4), -46 + 5 * (i % 2), .17)], .052, .026, shade=.8, seg=14, ring=10)
    # back: long overlapping layers from the crown with uneven, slightly flicked tips
    for n, top, tip, lift, off, W in ((13, 60, -30, .085, 0, .050), (13, 74, -14, .135, 7, .052), (11, 84, 8, .175, 3, .052), (7, 88, 34, .215, 14, .046)):
        for i, az in enumerate(np.linspace(98 + off, 262 - off, n)):
            q, w = az + j(5), j(9) + (6 if i % 2 else -5)
            add([(q, top, lift * .7), (q, (top * 2 + tip) / 3, lift * 1.2), (q + w * .4, (top + tip * 2) / 3, lift * 1.15), (q + w, tip + j(9), lift * (1.15 + .35 * (i % 3 == 0)))], W * g.uniform(.85, 1.15), .030, shade=g.uniform(.88, 1.1), seg=15, ring=10)
    # sides, over the top half of the ears
    for s in (1, -1):
        for az, tip, lift, W in ((63, 2, .055, .030), (76, -6, .075, .040), (92, -13, .100, .046), (108, -24, .115, .050)):
            add([(s * (az + 2), 48, .06), (s * (az + 2), 30, lift * 1.4), (s * az, 10, lift * 1.3), (s * (az - 5), tip, lift)], W, .026, seg=15, ring=10)
    # sweep from the parting on his left, over the top, to his right temple
    add([(70, 78, 0.120), (-120, 86, 0.330), (-118, 48, 0.317), (-110, -4, 0.130)], .066, .038)
    add([(56, 77, 0.120), (-90, 88, 0.370), (-106, 54, 0.343), (-100, -8, 0.120)], .058, .038)
    add([(48, 74, 0.120), (-70, 88, 0.396), (-94, 54, 0.356), (-86, -4, 0.110)], .064, .040)
    add([(38, 68, 0.120), (-34, 87, 0.436), (-80, 58, 0.396), (-73, -4, 0.120)], .064, .042)
    add([(32, 61, 0.110), (-10, 80, 0.462), (-60, 57, 0.422), (-59, -2, 0.130)], .064, .042)
    add([(28, 55, 0.100), (2, 70, 0.449), (-42, 54, 0.436), (-46, 3, 0.150)], .058, .040)
    add([(25, 50, 0.090), (10, 63, 0.409), (-24, 50, 0.422), (-31, 5, 0.160)], .052, .038, curl=.25)
    add([(23, 47, 0.070), (15, 57, 0.343), (-6, 45, 0.383), (-14, 8, 0.150)], .042, .032, curl=.45)
    # his left of the parting: shorter, tucked back
    add([(74, 78, 0.120), (100, 76, 0.304), (110, 48, 0.290), (110, -6, 0.120)], .062, .036)
    add([(52, 74, 0.120), (78, 78, 0.343), (94, 52, 0.317), (92, -6, 0.110)], .060, .036)
    add([(40, 67, 0.120), (60, 75, 0.370), (78, 53, 0.343), (77, -4, 0.110)], .058, .036)
    add([(33, 59, 0.100), (46, 68, 0.370), (62, 49, 0.356), (62, 0, 0.130)], .054, .036)
    add([(28, 51, 0.080), (36, 60, 0.330), (49, 44, 0.330), (49, 6, 0.150)], .044, .032, curl=-.25)
    add([(26, 49, .08), (30, 58, .32), (35, 45, .36), (34, 11, .17)], .042, .032, curl=-.4)
    add([(30, 55, .10), (42, 65, .36), (54, 48, .37), (43, 3, .16)], .046, .034)
    # loose strands that break up the outline
    for c, W in (([(30, 60, 0.160), (0, 82, 0.568), (-52, 64, 0.528), (-68, 14, 0.200)], 0.023), ([(40, 70, 0.160), (-60, 90, 0.502), (-94, 62, 0.462), (-104, 8, 0.200)], 0.026), ([(26, 50, 0.120), (6, 64, 0.515), (-24, 50, 0.502), (-37, 14, 0.200)], 0.019),
                 ([(24, 48, 0.100), (18, 58, 0.396), (4, 44, 0.436), (0, 17, 0.190)], 0.019), ([(36, 64, 0.150), (54, 75, 0.462), (74, 54, 0.436), (72, 8, 0.190)], 0.023), ([(60, 78, 0.150), (96, 78, 0.422), (112, 54, 0.409), (120, 14, 0.240)], 0.026),
                 ([(170, 82, 0.180), (190, 88, 0.436), (216, 66, 0.475), (232, 44, 0.400)], 0.025), ([(150, 80, 0.180), (138, 76, 0.422), (126, 56, 0.436), (116, 32, 0.340)], 0.022), ([(200, 84, 0.180), (180, 88, 0.449), (170, 66, 0.475), (158, 46, 0.380)], 0.022)):
        add(c, W, .015, ring=8)
    off = np.cumsum([0] + [len(l[0]) for l in L[:-1]])
    return tuple(np.concatenate([l[i] for l in L]).astype(np.float32) for i in range(3)) + (np.concatenate([l[3] + o for l, o in zip(L, off)]).astype(np.uint32),)
def scalp(p):
    d = ell(p, (0, 1.153, -.018), (.236, .236, .230)); m = mir(p)
    d = ss(d, ell(p, (.004, 1.046, .190), (.206, .272, .175)), .008)
    d = ss(d, ell(m, (.250, 1.070, .012), (.050, .056, .060)), .010)
    return np.maximum(d, 1.012 - p[..., 1] - .10 * p[..., 2])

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
SKIN_HEX = 'e2aa84'; SKIN = hexc(SKIN_HEX)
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
        layer('#d9745c', .16, lambda poly, dot: dot(s * .124, 1.012, .032, .016), .013)                 # cheeks
        layer('#b06a45', .26, lambda poly, dot: dot(s * .086, 1.082, .054, .028), .012)                 # eye sockets
    layer('#6b4a3a', .27, lambda poly, dot: (dot(0, .952, .030, .011), dot(0, 1.004, .030, .005)), .008)     # light stubble
    for s in (1, -1):
        M = lambda pts: curve([(s * x, y) for x, y in pts])
        top = [(.036, 1.052), (.047, 1.084), (.080, 1.100), (.116, 1.095), (.140, 1.072)]
        low = [(.140, 1.072), (.131, 1.042), (.098, 1.022), (.060, 1.028), (.036, 1.052)]
        eye = M(top) + M(low); mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).polygon(eye, fill=255); keep = im.copy()
        layer('#fdfaf7', 1, lambda poly, dot: poly(eye))
        layer('#8d86a0', .55, lambda poly, dot: poly(M(top) + M([(.140, 1.062), (.114, 1.080), (.080, 1.084), (.050, 1.070), (.036, 1.046)])), .005)
        cx, cy = s * .088, 1.062
        for col, rx, ry in (('#1a0d0a', .0370, .0440), ('#4a2413', .0330, .0400), ('#6d3a1c', .0315, .0370)): layer(col, 1, lambda poly, dot: dot(cx, cy, rx, ry))
        layer('#c77a3c', .95, lambda poly, dot: dot(cx, cy - .022, .0215, .0140), .006)                 # warm glow at the bottom of the iris
        layer('#1c0d09', .85, lambda poly, dot: dot(cx, cy + .026, .034, .018), .006)                   # shade under the lid
        layer('#0c0506', 1, lambda poly, dot: dot(cx, cy + .001, .0150, .0190))
        im.paste(keep, mask=mask.point(lambda v: 255 - v))
        layer('#ffffff', 1, lambda poly, dot: (dot(cx - .0125, cy + .0125, .0105, .0118), dot(cx + .0135, cy - .0135, .0050, .0054)))
        layer('#8fe9ff', .55, lambda poly, dot: dot(cx + .006, cy - .0275, .0085, .0034), .0015)
        # upper lash line: thin at the inner corner, thick and winged outside
        layer('#150c0d', 1, lambda poly, dot: poly(M([(.033, 1.054), (.046, 1.090), (.080, 1.1065), (.118, 1.1015), (.149, 1.076)]) + M([(.149, 1.076), (.136, 1.075), (.114, 1.0905), (.080, 1.0945), (.050, 1.080), (.0375, 1.053)])))
        layer('#5a3021', .85, lambda poly, dot: poly(M([(.070, 1.0245), (.100, 1.0190), (.134, 1.045)]) + M([(.134, 1.048), (.100, 1.0220), (.070, 1.0262)])))
        layer('#a5613f', .75, lambda poly, dot: poly(M([(.056, 1.108), (.084, 1.119), (.120, 1.114)]) + M([(.120, 1.1125), (.084, 1.1172), (.056, 1.1068)])))
        layer('#19120f', 1, lambda poly, dot: poly(M([(.034, 1.150), (.074, 1.161), (.120, 1.164), (.163, 1.140)]) + M([(.163, 1.140), (.119, 1.1455), (.074, 1.1420), (.036, 1.1330)])))   # brow
    layer('#b56a4a', .6, lambda poly, dot: dot(.002, 1.025, .009, .003), .003)
    # half smile
    layer('#6f3329', 1, lambda poly, dot: poly(curve([(-.030, .984), (-.012, .9785), (.010, .9790), (.032, .9875), (.041, .9950)]) + curve([(.041, .9950), (.034, .9845), (.011, .9745), (-.012, .9745), (-.030, .984)])))
    layer('#c97a66', .7, lambda poly, dot: dot(.003, .9660, .013, .0036), .003)
    return np.asarray(im.resize((TN, TN), Image.LANCZOS))
def paint_skin(p, n):
    m = mir(p); a = 1 - .40 * sm(.950, .890, p[:, 1]) * (p[:, 2] < .12)
    a = a * (1 - .30 * np.exp(-((np.linalg.norm(m - V(.268, 1.088, .004), axis=1) / .026) ** 2)))
    return np.repeat(a[:, None], 3, 1)
def paint_flat(h, ao=None):
    k = hexc(h); return lambda p, n: np.tile(k, (len(p), 1)) * (1 if ao is None else ao(p, n)[:, None])
def ao_up(p, n): return .74 + .26 * (n[:, 1] * .5 + .5)
PARTS = [
    ('skin_head', head, (-.31, .78, -.27), (.31, 1.42, .27), .0050, 7000, paint_skin, 3, 'head'),
    ('skin_hands', hand, (-.42, .44, -.09), (.42, .66, .12), .0040, 3000, lambda p, n: np.tile(SKIN * .97, (len(p), 1)) * ao_up(p, n)[:, None], 0, 'arm'),
    ('hoodie', body, (-.30, .42, -.24), (.30, .95, .20), .0046, 9000, paint_flat('2a3146', ao_up), 0, 'torso'),
    ('sleeves', sleeves, (-.40, .44, -.12), (.40, .86, .12), .0042, 7000, paint_flat('566690', ao_up), 0, 'torso'),
    ('pants', pants, (-.23, .09, -.17), (.23, .54, .17), .0052, 4000, paint_flat('262d40', ao_up), 0, 'leg'),
    ('shoes', shoe_upper, (-.18, .01, -.13), (.18, .20, .19), .0042, 4000, paint_flat('c3cce0', ao_up), 0, 'foot'),
    ('soles', shoe_sole, (-.18, -.01, -.13), (.18, .07, .18), .0042, 1600, paint_flat('aeb9d0'), 0, 'foot'),
    ('scalp', scalp, (-.27, .98, -.28), (.27, 1.42, .24), .0050, 2600, paint_flat('141217'), 1, 'head'),
    ('phones', phones, (-.21, .74, -.20), (.21, .98, .20), .0029, 7000, paint_flat('c3cce0', ao_up), 0, 'neck'),
    ('phones_glow', phones_glow, (-.18, .75, .06), (.18, .90, .20), .0026, 900, paint_flat('4fe9ff'), 2, 'neck'),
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
    elif region == 'neck': W[:, BI['chest']] = 1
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
    hv, hn, hc, hi = _hair(); hw = np.zeros((len(hv), 4), np.float32); hw[:, 0] = 1; hx = np.zeros((len(hv), 4), np.uint8); hx[:, 0] = BI['head']
    groups[1].append((hv, hn, hc, hx, hw, hi.ravel())); print('hair', len(hi), 'tris')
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
