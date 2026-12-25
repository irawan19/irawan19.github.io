"""Builds app/public/assets/models/irawan.glb: a chibi avatar of the portfolio owner.

Vinyl-figure look: very large head, small soft body, broad clay-like locks of hair growing from one
crown. Taken from the portfolio photo: off-centre parting, thick straight brows, dark brown eyes, skin
tone. Body parts are signed distance fields meshed with marching cubes, hair is built lock by lock,
the face is a drawn texture, and everything is skinned to a small skeleton with six animation clips.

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
L1, L2 = .100, .092
SHO = V(.098, .600, -.002)
ELB = SHO + ARM * L1
WRI = ELB + ARM * L2
HIP, KNE, ANK = V(.064, .335, 0), V(.069, .205, .004), V(.073, .080, -.008)
J = {
    'hips': (None, V(0, .360, 0)), 'spine': ('hips', V(0, .430, 0)), 'chest': ('spine', V(0, .515, 0)),
    'neck': ('chest', V(0, .640, 0)), 'head': ('neck', V(0, .690, 0)),
}
for s, k in ((1, 'L'), (-1, 'R')):
    m = V(s, 1, 1)
    J.update({
        f'clav{k}': ('chest', V(.035, .605, 0) * m), f'arm{k}': (f'clav{k}', SHO * m),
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
    d = ell(p, (0, .985, -.010), (.280, .280, .256))
    d = su(d, ell(p, (0, .880, .020), (.256, .172, .222)), .08)           # soft cheeks, no hard jaw
    d = su(d, ell(p, (0, .868, .246), (.010, .009, .010)), .016)          # button nose
    d = su(d, cone(p, (0, .600, -.005), (0, .74, -.005), .052, .060), .02)
    e = ell(rotx(m, (.278, .888, -.015), -.12), (.280, .888, -.015), (.036, .060, .046))
    e = ss(e, ell(m, (.310, .890, .004), (.020, .036, .027)), .014)
    return su(d, e, .016)

def hand(p):
    """Bare forearm with a soft mitten hand."""
    m = mir(p); at = lambda a, z, n=0: WRI + ARM * a + V(0, 0, 1) * z + np.cross(ARM, V(0, 0, 1)) * n
    d = su(cone(m, SHO + ARM * .04, ELB, .040, .038), cone(m, ELB, at(.006, 0), .038, .031), .02)
    d = su(d, cone(m, at(.026, 0), at(.046, 0), .035, .034), .012)
    for z in (.021, .007, -.007, -.021): d = su(d, cone(m, at(.052, z), at(.070, z * .92, -.004), .0135, .0120), .006)
    return su(d, cone(m, at(.018, .024), at(.044, .042, -.004), .0135, .0125), .010)

def torso_sdf(p):
    d = ell(p, (0, .545, 0), (.118, .112, .096))
    d = su(d, ell(p, (0, .420, .004), (.130, .105, .108)), .07)
    return su(d, cone(mir(p), (.02, .612, 0), (.082, .598, 0), .044, .046), .04)
def arm_sdf(p):
    m = mir(p); s = (m - SHO) @ ARM
    return np.maximum(cone(m, SHO, SHO + ARM * .085, .052, .061), s - .078)
def tee(p):
    d = su(torso_sdf(p), arm_sdf(p), .022); y = p[..., 1]
    d = np.maximum(d, .352 - y) - .0018 * np.sin(y * 70 + p[..., 0] * 18) * sm(.40, .44, y) * (1 - sm(.50, .54, y))
    d = ss(d, cone(p, (0, .628, .004), (0, .72, .012), .062, .080), .008)
    ring = np.sqrt((np.sqrt(p[..., 0] ** 2 + (p[..., 2] - .003) ** 2) - .066) ** 2 + ((y - .640 + p[..., 2] * .10) * .8) ** 2) - .0105
    return su(d, ring, .005)

def pants(p):
    m = mir(p); y = p[..., 1]
    d = su(cone(m, HIP, KNE, .070, .062), cone(m, KNE, ANK + V(0, .03, 0), .062, .058), .03)
    d = su(d, ell(p, (0, .365, 0), (.122, .062, .100)), .035) - .0028 * np.sin(y * 95 + m[..., 0] * 22) * sm(.13, .16, y) * (1 - sm(.23, .29, y))
    d = np.maximum(d, .118 - y)
    return np.maximum(d, y - .405)
def cuffs(p):
    y = p[..., 1]; q = mir(p) - ANK
    rad = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2); a, b = np.abs(rad - .054) - .006, np.abs(y - .120) - .013
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - .007

FX = .075
def _shoe(p):
    x = mir(p) - V(FX, 0, 0)
    d = ell(x, (.001, .058, .050), (.056, .048, .078)); d = su(d, ell(x, (0, .064, -.024), (.051, .056, .056)), .03)
    d = su(d, box(x, (0, .034, .020), (.050, .018, .094), .018), .016)
    return x, np.maximum(ss(d, cone(x, (0, .122, -.014), (0, .18, -.014), .040, .044), .006), .024 - p[..., 1])
def _cap(x): return np.maximum(.078 - x[..., 2] - .4 * (x[..., 1] - .03), -9)
def shoe_upper(p): x, d = _shoe(p); return d
def shoe_sole(p):
    x = mir(p) - V(FX, 0, 0); y = x[..., 1]
    q = (np.abs(x[..., 0] / .058) ** 2.6 + np.abs((x[..., 2] - .021) / .116) ** 2.6) ** (1 / 2.6)
    toe = np.maximum(_shoe(p)[1] - .0022, _cap(x))                                       # rubber toe cap
    return np.minimum(np.maximum(np.maximum((q - 1) * .058, y - .036), .002 + .010 * sm(.08, .14, x[..., 2]) - y), toe)
def laces(p):
    x = mir(p) - V(FX, 0, 0); d = np.full(p.shape[:-1], 9., np.float32)
    for i in range(3): z = .022 + i * .021; d = np.minimum(d, cone(x, (-.026, .1125 - i * .0085, z), (.026, .1125 - i * .0085, z), .0055, .0055))
    return d
def sole_glow(p):
    x = mir(p) - V(FX, 0, 0); y = x[..., 1]; q = (np.abs(x[..., 0] / .058) ** 2.6 + np.abs((x[..., 2] - .021) / .116) ** 2.6) ** (1 / 2.6)
    e = (q - 1) * .058; return np.maximum(np.maximum(e - .0020, np.abs(y - .024) - .0042), -(e + .006))

HC = V(0, .985, -.010); HR = V(.280, .280, .256)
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
    x = u[:, 0]; w = width * (root + (1 - root) * sm(0, .38, x)) * (1 - np.clip((x - .52) / .48, 0, 1) ** 2.1); h = thick * (.75 + .25 * sm(0, .3, x)) * (1 - np.clip((x - .55) / .45, 0, 1) ** 2.6)
    c = c + side * (curl * width * sm(.45, 1, x))[:, None]
    P, C = [], []
    for k in range(ring):
        a = k / ring * 2 * np.pi; ca, sa = np.cos(a), np.sin(a)
        top = max(sa, 0) ** .8 * 1.; low = min(sa, 0) * .45
        P.append(c + side * (ca * w)[:, None] + up * ((top + low) * h - .35 * h * ca * ca)[:, None])
        # dark in the grooves and at the roots, a soft sheen band where light catches the bend
        sheen = np.exp(-((x - .42) / .20) ** 2) * max(sa, 0) ** 1.5
        base = (.55 + .45 * max(sa, 0) ** .7) * (.80 + .20 * x) * shade
        C.append(hexc('3a2c26')[None] * base[:, None] + hexc('5d483e')[None] * (.30 * sheen)[:, None])
    P = np.stack(P, 1); n = P.shape[0]; P = P.reshape(-1, 3); C = np.stack(C, 1).reshape(-1, 3); I = []
    for i in range(n - 1):
        for k in range(ring):
            a, b = i * ring + k, i * ring + (k + 1) % ring; I += [[a, b, a + ring], [b, b + ring, a + ring]]
    I = np.array(I); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, I[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    if ((P - np.repeat(c, ring, 0)) * N).sum() < 0: N = -N; I = I[:, ::-1]
    return P, N, C, I
CROWN = (34, 78)
def _hair():
    L = []; g = np.random.default_rng(11)
    def lock(az, tip, W, lift=.13, end=.10, thick=.046, shade=1., curl=0., bend=.42, mid=0):
        """One broad lock from the crown to a tip at (azimuth, elevation)."""
        d = (CROWN[0] - az + 180) % 360 - 180
        L.append(blade([(CROWN[0], CROWN[1], .06), (az + d * bend, 66 + mid, lift * 1.7), (az + d * .10, 32, lift * 1.5), (az, tip, end)], W, thick, seg=26, ring=16, root=.40, curl=curl, shade=shade))
    # under layer fills the gaps and gives the nape its points
    for az, tip in ((-98, -6), (-116, -30), (-132, -47), (-148, -42), (-164, -52), (178, -45), (162, -53), (146, -43), (130, -48), (113, -28), (96, -6)): lock(az, tip, .062, .05, .055, .036, .72)
    # back and sides: uneven widths and lengths, some tips flicking out
    for az, tip, W, lift, end, cu in ((-112, -20, .090, .11, .15, .2), (-129, -36, .070, .13, .10, 0), (-147, -30, .096, .15, .18, -.2), (-168, -43, .078, .12, .10, .15), (174, -31, .098, .16, .17, .2), (153, -42, .076, .13, .10, -.1), (133, -28, .092, .15, .18, -.2), (113, -19, .086, .11, .14, -.2)): lock(az, tip, W, lift, end, shade=g.uniform(.92, 1.06), curl=cu)
    for s in (1, -1):
        lock(s * 92, 3, .080, .125, .14, curl=-.15 * s); lock(s * 72, -25, .042, .085, .070, .034, .92)
    # shorter top layer breaks up the long lines from the crown
    for az, tip, W in ((-120, 16, .060), (-160, 10, .066), (165, 14, .062), (125, 12, .062)): lock(az, tip, W, .20, .20, .040, 1.05, curl=g.uniform(-.3, .3))
    # fringe: parted on his left, swept across towards his right
    lock(-74, -14, .070, .15, .15, curl=.10, bend=.55); lock(-52, -7, .088, .17, .17, .052, curl=.22, bend=.60, mid=4)
    lock(-28, -2, .078, .185, .18, .054, curl=.34, bend=.66, mid=5); lock(-8, 1, .058, .19, .19, .050, curl=.45, bend=.60)
    lock(-40, 12, .040, .235, .23, .034, 1.06, curl=.30, bend=.62, mid=6)
    lock(74, -12, .070, .14, .14, curl=-.10); lock(54, -4, .074, .16, .16, .050, curl=-.22); lock(36, 5, .050, .17, .18, .044, curl=-.40)
    lock(62, 14, .036, .21, .21, .032, 1.06, curl=-.25)
    lock(14, 12, .040, .16, .17, .040, .94, curl=.5, bend=.5); lock(24, 16, .030, .15, .16, .036, .90, curl=-.5)
    # stray tuft on the crown
    L.append(blade([(34, 80, .08), (50, 84, .30), (-170, 86, .46), (-100, 78, .50)], .024, .020, seg=18, ring=10, root=.9))
    off = np.cumsum([0] + [len(l[0]) for l in L[:-1]])
    return tuple(np.concatenate([l[i] for l in L]).astype(np.float32) for i in range(3)) + (np.concatenate([l[3] + o for l, o in zip(L, off)]).astype(np.uint32),)
def scalp(p):
    m = mir(p); d = ell(p, (0, .990, -.018), (.291, .292, .268))
    d = ss(d, ell(p, (.03, .880, .210), (.256, .325, .200)), .010)
    d = ss(d, ell(m, (.313, .880, .010), (.075, .078, .080)), .012)
    return np.maximum(d, .842 - p[..., 1] - .10 * p[..., 2])

STROKES = [((-.036, .515), (-.060, .493)), ((-.060, .493), (-.036, .471)), ((.013, .522), (-.013, .464)), ((.036, .515), (.060, .493)), ((.060, .493), (.036, .471))]
def logo(p):
    q = np.stack([-p[..., 0], p[..., 1], np.zeros_like(p[..., 0])], -1); d = np.full(p.shape[:-1], 9., np.float32)
    for a, b in STROKES: d = np.minimum(d, cone(q, (*a, 0), (*b, 0), .0062, .0062))
    return np.maximum(np.maximum(d, np.abs(tee(p) - .001) - .004), p[..., 2] + .02)

# ---------------------------------------------------------------- colours (linear RGB) and face texture
def hexc(h): c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
SKIN_HEX = 'f0bd98'; SKIN = hexc(SKIN_HEX)
TX, TY, TN = (-.31, .31), (.68, 1.30), 1024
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
        layer('#f0745e', .42, lambda poly, dot: dot(s * .176, .812, .046, .028), .020)                 # blush
        layer('#d98a66', .22, lambda poly, dot: dot(s * .112, .885, .062, .058), .018)
    layer('#6b4a3a', .13, lambda poly, dot: dot(0, .752, .034, .010), .010)                             # hint of stubble
    for s in (1, -1):
        M = lambda pts: curve([(s * x, y) for x, y in pts]); cx = s * .113; cy = .882
        eye = M([(.062, .905), (.082, .934), (.113, .942), (.146, .934), (.166, .902)]) + M([(.166, .902), (.160, .852), (.138, .826), (.112, .821), (.086, .827), (.066, .856), (.062, .905)])
        mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).polygon(eye, fill=255); keep = im.copy()
        layer('#fffdfb', 1, lambda poly, dot: poly(eye))
        for col, rx, ry, dy in (('#20110d', .0465, .0605, 0), ('#3a2017', .0425, .0555, -.002)): layer(col, 1, lambda poly, dot: dot(cx, cy + dy, rx, ry))
        layer('#8a4e2c', .85, lambda poly, dot: dot(cx, cy - .030, .0270, .0185), .010)
        layer('#120908', 1, lambda poly, dot: dot(cx, cy + .004, .0225, .0300), .003)
        layer('#120908', .60, lambda poly, dot: dot(cx, cy + .052, .060, .020), .008)
        im.paste(keep, mask=mask.point(lambda v: 255 - v))
        layer('#ffffff', 1, lambda poly, dot: (dot(cx - .0140, cy + .0225, .0125, .0145), dot(cx + .0160, cy - .0215, .0058, .0064)))
        layer('#2a1712', 1, lambda poly, dot: poly(M([(.060, .904), (.079, .940), (.113, .9515), (.148, .942), (.167, .916)]) + M([(.167, .916), (.161, .911), (.145, .930), (.113, .9375), (.083, .928), (.0645, .902)])))   # lid
        layer('#2c1f1a', 1, lambda poly, dot: poly(M([(.056, .981), (.070, .996), (.114, 1.005), (.156, .996), (.174, .975)]) + M([(.174, .975), (.153, .975), (.114, .981), (.070, .973), (.056, .981)])))   # brow
    # small lopsided smile with round ends
    c = curve([(-.030, .7905), (-.016, .7795), (.002, .7755), (.020, .7795), (.036, .7930)], 40)
    def smile(poly, dot):
        for x, y in c: dot(TX[0] + x / n * (TX[1] - TX[0]), TY[1] - y / n * (TY[1] - TY[0]), .0042, .0042)
    layer('#5a2a20', 1, smile)
    return np.asarray(im.resize((TN, TN), Image.LANCZOS))
def paint_skin(p, n):
    m = mir(p); a = 1 - .30 * sm(.735, .690, p[:, 1])
    c = np.repeat(a[:, None], 3, 1)
    e = np.exp(-((np.linalg.norm(m - V(.310, .888, .004), axis=1) / .034) ** 2))[:, None]          # warm inner ear
    return c * (1 - e * np.array([.04, .42, .42]))
def paint_flat(h, ao=None):
    k = hexc(h); return lambda p, n: np.tile(k, (len(p), 1)) * (1 if ao is None else ao(p, n)[:, None])
def ao_up(p, n): return .74 + .26 * (n[:, 1] * .5 + .5)
PARTS = [
    ('head', head, (-.36, .58, -.30), (.36, 1.29, .30), .0056, 8000, paint_skin, 3, 'head'),
    ('arms', hand, (-.32, .34, -.07), (.32, .64, .09), .0036, 5000, lambda p, n: np.tile(SKIN, (len(p), 1)) * ao_up(p, n)[:, None], 0, 'arm'),
    ('tee', tee, (-.24, .33, -.14), (.24, .70, .14), .0036, 9000, paint_flat('eef1f7', ao_up), 0, 'torso'),
    ('jeans', pants, (-.17, .10, -.13), (.17, .42, .13), .0040, 5000, paint_flat('3f659c', ao_up), 0, 'leg'),
    ('cuffs', cuffs, (-.16, .08, -.09), (.16, .16, .08), .0032, 2600, paint_flat('86a8d6', ao_up), 0, 'cuff'),
    ('shoes', shoe_upper, (-.15, .01, -.11), (.15, .16, .15), .0034, 4500, paint_flat('2b3654', ao_up), 0, 'foot'),
    ('soles', shoe_sole, (-.15, -.01, -.11), (.15, .12, .15), .0034, 3200, paint_flat('f1f4fa', ao_up), 0, 'foot'),
    ('laces', laces, (-.12, .08, .0), (.12, .13, .08), .0020, 1500, paint_flat('f1f4fa'), 0, 'foot'),
    ('scalp', scalp, (-.33, .76, -.32), (.33, 1.30, .28), .0062, 3000, paint_flat('1f1714'), 1, 'head'),
    ('logo', logo, (-.08, .44, -.14), (.08, .54, -.05), .0018, 1600, paint_flat('22c4ff'), 2, 'torso'),
    ('glow_soles', sole_glow, (-.15, .0, -.11), (.15, .04, .15), .0026, 1800, paint_flat('4fe9ff'), 2, 'foot'),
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
        s = (m - SHO) @ ARM; e = sm(L1 - .028, L1 + .028, s); h = sm(L1 + L2 - .014, L1 + L2 + .014, s)
        side('arm', w * (1 - e)); side('fore', w * e * (1 - h)); side('hand', w * h)
    if region == 'head':
        k = sm(.655, .705, y); W[:, BI['head']] = k; W[:, BI['neck']] = 1 - k
    elif region == 'cuff': side('shin', one * .5); side('foot', one * .5)
    elif region == 'arm': armchain(one)
    elif region == 'torso':
        s = (m - SHO) @ ARM; a = sm(-.024, .020, torso_sdf(p) - arm_sdf(p)) * sm(-.02, .035, s)
        c = (1 - a) * sm(.04, .09, m[:, 0]) * sm(.53, .59, y) * .6; armchain(a); side('clav', c); w = 1 - a - c
        u, v, nk = sm(.375, .445, y), sm(.46, .54, y), sm(.64, .67, y) * .4
        for b, q in (('hips', 1 - u), ('spine', u * (1 - v)), ('chest', u * v * (1 - nk)), ('neck', u * v * nk)): W[:, BI[b]] += w * q
    elif region == 'leg':
        k = sm(.375, .295, y); r = sm(-.020, .020, p[:, 0]); kn = sm(.205 + .036, .205 - .036, y); an = sm(.13, .09, y) * .5; W[:, BI['hips']] = 1 - k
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
SOLE = [V(FX, .002, -.085), V(FX, .002, .08), V(FX, .013, .132)]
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
    return P, (.004 * np.sin(ph), 0), .038 * abs(np.sin(ph + .55)) ** 1.6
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
    P['armR'] = qm(qx(-(1.5 + 12 * k) * D), qz((24 - 78 * k) * D)); P['foreR'] = qm(qz(-(40 + 22 * w) * k * D), qa((np.cos(A), s * np.sin(A), 0), -(17 * (1 - k) + 8) * D))
    P['handR'] = qz(-10 * w * k * D); P['chest'] = qz(3 * D * k); P['head'] = qm(qz(-5 * D * k), qy(-6 * D * k))
    return P, (0, 0), 0
CLIPS = [('Idle', idle, 6.0, 49), ('Walk', walk, 1.0, 33), ('Run', run, .68, 33), ('Turn', turn, .7, 21), ('Interact', interact, 1.3, 27), ('Wave', wave, 2.4, 49)]

# ---------------------------------------------------------------- glb writer
SINK = .052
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
        if region == 'head': v = v - V(0, SINK, 0)
        groups[mat].append((v, n.astype(np.float32), c, idx, w, t.astype(np.uint32).ravel()))
        print(f'{name:11s} {full:7d} -> {len(t):6d} tris')
    hv, hn, hc, hi = _hair(); hw = np.zeros((len(hv), 4), np.float32); hw[:, 0] = 1; hx = np.zeros((len(hv), 4), np.uint8); hx[:, 0] = BI['head']
    hv = hv - V(0, SINK, 0)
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
            uv = np.stack([(cat(0)[:, 0] - TX[0]) / (TX[1] - TX[0]), (TY[1] - SINK - cat(0)[:, 1]) / (TY[1] - TY[0])], 1)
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
            'materials': [{'name': 'cloth', 'pbrMetallicRoughness': pbr(.72)}, {'name': 'hair', 'pbrMetallicRoughness': pbr(.74)}, {'name': 'glow', 'pbrMetallicRoughness': pbr(.5), 'emissiveFactor': [.08, .82, 1]},
                          {'name': 'face', 'pbrMetallicRoughness': {**pbr(.55), 'baseColorTexture': {'index': 0}}}],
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
