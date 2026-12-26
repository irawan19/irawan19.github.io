"""Builds app/public/assets/models/irawan.glb: the chibi avatar of the portfolio owner.

The sculpt was generated from an original concept image (tools/avatar/art.webp) with TripoSG (MIT licence), then
cleaned by hand: new hands and collar, smooth face, calmer back hair. This script skins it to a small
skeleton and adds six animation clips.

    pip install numpy scipy pillow opencv-python xatlas
    python tools/bake_avatar.py       # tools/avatar/{mesh.npz,art.webp} -> baked.npz (texture)
    python tools/build_character.py
    npx @gltf-transform/cli optimize app/public/assets/models/irawan.glb app/public/assets/models/irawan.glb \\
        --compress meshopt --texture-compress false --simplify false --flatten false --join false --instance false --palette false
Then raise ?v= in app/src/game/character/Player.tsx.
"""
import json, struct, os
from io import BytesIO
import cv2, numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', 'app', 'public', 'assets', 'models', 'irawan.glb')
V = lambda *a: np.array(a, dtype=np.float32)
SCALE, FLOOR, DEPTH = .585, -.9525, .055  # sculpt units to model units, feet on the ground
at = lambda x, y, z: V(x * SCALE, (y - FLOOR) * SCALE, (z - DEPTH) * SCALE)
def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- skeleton (rest pose: arms and legs apart)
sho, elb, wri = V(.165, .115, .050), V(.335, -.008, .066), V(.505, -.131, .105)
A = np.arctan2(wri[0] - sho[0], sho[1] - wri[1]); ARM = V(np.sin(A), -np.cos(A), 0)
SPLAY = 9
J = {'hips': (None, at(0, -.300, .075)), 'spine': ('hips', at(0, -.170, .07)), 'chest': ('spine', at(0, -.020, .06)),
     'neck': ('chest', at(0, .180, .05)), 'head': ('neck', at(0, .265, .05))}
for s, k in ((1, 'L'), (-1, 'R')):
    m = V(s, 1, 1)
    J.update({f'clav{k}': ('chest', at(.05, .13, .05) * m), f'arm{k}': (f'clav{k}', at(*sho) * m), f'fore{k}': (f'arm{k}', at(*elb) * m), f'hand{k}': (f'fore{k}', at(*wri) * m),
              f'leg{k}': ('hips', at(.100, -.360, .080) * m), f'shin{k}': (f'leg{k}', at(.175, -.600, .085) * m), f'foot{k}': (f'shin{k}', at(.225, -.855, .02) * m)})
BONES = list(J)
BI = {b: i for i, b in enumerate(BONES)}

# ---------------------------------------------------------------- skinning, in sculpt units
def weights(p, region):
    m = np.abs(p * V(1, 0, 0)) + p * V(0, 1, 1); left = p[:, 0] >= 0; W = np.zeros((len(p), len(BONES)), np.float32); y = p[:, 1]
    def side(name, w): W[left, BI[name + 'L']] += w[left]; W[~left, BI[name + 'R']] += w[~left]
    if region == 'head':
        k = sm(.17, .27, y); W[:, BI['head']] = k; W[:, BI['neck']] = 1 - k
    else:
        d = wri - sho; L = np.linalg.norm(d); d = d / L; t = (m - sho) @ d; off = np.linalg.norm(m - sho - np.clip(t, 0, 1)[:, None] * d, axis=1)
        a = sm(.125, .225, m[:, 0]) * sm(.165, .125, off) * (y > -.32); a = np.where(m[:, 0] > .27, a > 0, a) * (y > -.32)
        e = sm(L / 2 - .045, L / 2 + .045, t); h = sm(L - .022, L + .022, t)
        side('arm', a * (1 - e)); side('fore', a * e * (1 - h)); side('hand', a * h)
        c = (1 - a) * sm(.07, .15, m[:, 0]) * sm(.02, .12, y) * .6; side('clav', c); r = 1 - a - c
        g = r * sm(-.25, -.37, y); lr = sm(-.035, .035, p[:, 0]); kn = sm(-.545, -.655, y); an = sm(-.79, -.87, y)
        for K, q in (('L', lr), ('R', 1 - lr)): W[:, BI['leg' + K]] += g * q * (1 - kn); W[:, BI['shin' + K]] += g * q * kn * (1 - an); W[:, BI['foot' + K]] += g * q * kn * an
        r = r - g; u, v, nk = sm(-.19, -.07, y), sm(-.06, .06, y), sm(.15, .25, y) * .4
        for b, q in (('hips', 1 - u), ('spine', u * (1 - v)), ('chest', u * v * (1 - nk)), ('neck', u * v * nk)): W[:, BI[b]] += r * q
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
    P['arm' + k] = qm(qx(-swing * D), qm(qz(-s * (np.degrees(A) - out) * D), qa((s * ARM[0], ARM[1], 0), -s * twist * D)))
    P['fore' + k] = qa((np.cos(A), s * np.sin(A), 0), -flex * D)
    P['hand' + k] = qa((np.cos(A), s * np.sin(A), 0), -6 * D)
def leg(P, k, thigh, knee, foot, out=0):
    s = 1 if k == 'L' else -1
    o = s * (out - SPLAY) * D; P['leg' + k] = qm(qz(o), qx(-thigh * D)); P['shin' + k] = qx(knee * D); P['foot' + k] = qm(qx((foot - knee + thigh) * D), qz(-o))
SOLE = [at(.24, -.950, -.09), at(.26, -.950, .10), at(.28, -.945, .20)]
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
# Gait: the foot path is authored on the ground and the leg follows by inverse kinematics, so a planted foot stays planted.
# Strides are metres in the scene (the model is drawn at WORLD scale) and must match Player.tsx.
WORLD, WALK_STRIDE, RUN_STRIDE = 1.5, 1.18, 2.50
HEEL, BALL, ANK = at(0, -.950, -.080)[1:], at(0, -.950, .125)[1:], at(0, -.855, .02)[1:]
def keys(p, ks):
    """periodic smooth curve through (phase, value) pairs"""
    from scipy.interpolate import PchipInterpolator
    x = np.array([k[0] for k in ks]); y = np.array([k[1] for k in ks], float); x = np.r_[x[-2:] - 1, x, x[:2] + 1]; y = np.r_[y[-2:], y, y[:2]]
    return float(PchipInterpolator(x, y)(p))
def planted(pitch):
    """ankle (height, forward) of a foot on the ground, rolling over the heel (toe up, pitch < 0) or the ball (toe down)"""
    c = HEEL if pitch < 0 else BALL; a = pitch * D; d = ANK - c
    return np.array([c[0] + d[0] * np.cos(a) - d[1] * np.sin(a), c[1] + d[0] * np.sin(a) + d[1] * np.cos(a)])
def ankle(p, duty, stride, pitch, lift, front, soft):
    L = stride / WORLD
    if p <= duty: q = planted(pitch(p)); q[1] += front - L * p; return q
    a, b = ankle(duty, duty, stride, pitch, lift, front, soft), ankle(0, duty, stride, pitch, lift, front, soft); t = (p - duty) / (1 - duty); m = -L * (1 - duty) * soft
    z = (2*t**3 - 3*t*t + 1) * a[1] + (t**3 - 2*t*t + t) * m + (3*t*t - 2*t**3) * b[1] + (t**3 - t*t) * m
    return np.array([a[0] + (b[0] - a[0]) * sm(0, 1, np.array(t)) + lift(t), z])
def solve(P, k, target, pitch, hip, track, knee_min):
    """hip and knee angles that bring the ankle to the target; the sole keeps its own angle to the ground, whatever the hips do"""
    from scipy.optimize import least_squares
    s = 1 if k == 'L' else -1; target = np.r_[s * track, target]
    def fk(v):
        Q = {}; leg(Q, k, v[0], v[1], 0, v[2]); R, o = qmat(P['hips']), hip
        for b in ('leg', 'shin', 'foot'): o = o + R @ (J[b + k][1] - J[J[b + k][0]][1]).astype(float); R = R @ qmat(Q[b + k])
        return o
    r = least_squares(lambda v: np.r_[(fk(v) - target) * 100, .02 * (v[1] - 20) / 60], [10, 30, 0], bounds=([-75, knee_min, -30], [100, 140, 30]))
    leg(P, k, *r.x[:2], 0, r.x[2]); q = qm(P['hips'], qm(P['leg' + k], P['shin' + k])); P['foot' + k] = qm(q * [-1, -1, -1, 1], qx(pitch * D))
    return np.linalg.norm(fk(r.x) - target)
MISS = {}
def gait(name, u, duty, stride, pitch, lift, front, soft, P, hip, track, knee_min):
    for k, o in (('L', 0), ('R', .5)):
        p = (u + o) % 1; e = solve(P, k, ankle(p, duty, stride, pitch, lift, front, soft), pitch(p), hip, track, knee_min); MISS[name] = max(MISS.get(name, 0), e if p <= duty else 0)
    b = J['hips'][1]; return P, (hip[0] - b[0], hip[2] - b[2]), 0, hip[1] - b[1]
def walk(u):
    P = {}; ph = u * 2 * pi; c = np.cos(ph); st = np.cos(ph - .3 * 2 * pi)  # st: +1 when the left leg carries the weight
    P['hips'] = qm(qy(-7 * D * c), qm(qz(2.6 * D * st), qx(2 * D)))
    P['spine'] = qm(qy(6 * D * c), qm(qz(-2.2 * D * st), qx(1.5 * D))); P['chest'] = qm(qy(8 * D * np.cos(ph - .15)), qz(-1.4 * D * st))
    P['neck'] = qy(-3 * D * c); P['head'] = qm(qy(-4 * D * c), qm(qz(.8 * D * st), qx((-3 + .9 * np.cos(2 * ph)) * D)))
    for k, o in (('L', 0), ('R', pi)):
        q = np.cos(ph + o - .22); arm(P, k, swing=3 - 27 * q, out=15, flex=24 - 13 * np.cos(ph + o - .5), twist=-12, clav=0)
    pitch = lambda p: keys(p, [(0, -20), (.09, 0), (.32, 0), (.46, 12), (.58, 42), (.66, 52), (.82, 12), (.93, -18)])
    lift = lambda t: .034 * np.sin(pi * t) ** 1.2 * (1 - .35 * t)
    b = J['hips'][1].astype(float); hip = b + [.016 * st, -.034 - .011 * np.cos(4 * pi * (u - .05)), 0]
    return gait('Walk', u, .58, WALK_STRIDE, pitch, lift, .58 * WALK_STRIDE / WORLD * .5 + .012, .75, P, hip, .092, 3)
def run(u):
    P = {}; ph = u * 2 * pi; c = np.cos(ph - .15); st = np.cos(ph - .15 * 2 * pi)
    P['hips'] = qm(qy(-10 * D * c), qm(qz(2.5 * D * st), qx(8 * D)))
    P['spine'] = qm(qy(9 * D * c), qx(6 * D)); P['chest'] = qm(qy(13 * D * c), qm(qz(-2 * D * st), qx(3 * D)))
    P['neck'] = qm(qy(-6 * D * c), qx(-4 * D)); P['head'] = qm(qy(-6 * D * c), qx((-10 + 1.5 * np.cos(2 * ph - 1.9)) * D))
    for k, o in (('L', 0), ('R', pi)):
        q = np.cos(ph + o - .3); arm(P, k, swing=-4 - 44 * q, out=20, flex=88 - 16 * q, twist=-2, clav=0)
    pitch = lambda p: keys(p, [(0, -5), (.05, 0), (.11, 3), (.19, 24), (.27, 52), (.42, 88), (.55, 78), (.72, 24), (.90, -8)])
    lift = lambda t: .150 * np.sin(pi * t ** .80) ** 1.5
    b = J['hips'][1].astype(float); hip = b + [.007 * st, -.046 - .022 * np.cos(4 * pi * (u - .125)), 0]
    return gait('Run', u, .27, RUN_STRIDE, pitch, lift, .27 * RUN_STRIDE / WORLD * .5 + .004, .42, P, hip, .080, 8)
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
    P['armR'] = qm(qx(-(1.5 + 12 * k) * D), qz((34 - 70 * k) * D)); P['foreR'] = qm(qz(-(66 + 20 * w) * k * D), qa((np.cos(A), s * np.sin(A), 0), -(17 * (1 - k) + 8) * D))
    P['handR'] = qz(-10 * w * k * D); P['chest'] = qz(3 * D * k); P['head'] = qm(qz(-5 * D * k), qy(-6 * D * k))
    return P, (0, 0), 0
CLIPS = [('Idle', idle, 6.0, 49), ('Walk', walk, 1.0, 41), ('Run', run, 1.0, 41), ('Turn', turn, .7, 21), ('Interact', interact, 1.3, 27), ('Wave', wave, 2.4, 49)]

# ---------------------------------------------------------------- glb writer
def webp(a, size, q):
    b = BytesIO(); Image.fromarray(a).resize((size, size), Image.LANCZOS).save(b, 'WEBP', quality=q, method=6); return np.frombuffer(b.getvalue(), np.uint8)
def main():
    baked = np.load(os.path.join(ROOT, 'avatar', 'baked.npz'))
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
    prims = []
    for name in ('head', 'body'):
        v, n, uv, f = (baked[f'{name}_{k}'] for k in ('v', 'n', 'uv', 'f')); idx, w = weights(v, name)
        pos = ((v - V(0, FLOOR, DEPTH)) * SCALE).astype(np.float32); nn = np.clip(np.round(n * 127), -127, 127).astype(np.int8); nn = np.concatenate([nn, np.zeros((len(nn), 1), np.int8)], 1)
        ww = np.round(w * 255).astype(np.int32); ww[:, 0] += 255 - ww.sum(1); ind = f.ravel().astype(np.uint16)
        na = add(nn, 5120, 'VEC3', 34962, norm=True); views[-1]['byteStride'] = 4
        prims.append({'attributes': {'POSITION': add(pos, 5126, 'VEC3', 34962, True), 'NORMAL': na, 'TEXCOORD_0': add(uv.astype(np.float32), 5126, 'VEC2', 34962), 'JOINTS_0': add(idx, 5121, 'VEC4', 34962),
                      'WEIGHTS_0': add(ww.astype(np.uint8), 5121, 'VEC4', 34962, norm=True)}, 'indices': add(ind, 5123, 'SCALAR', 34963), 'material': 0})
        print(name, len(v), 'vertices', len(f), 'triangles')
    img, glow, rough = baked['img'], baked['glow'], baked['rough']
    # self-light: a little of the base colour, so the avatar reads at night, plus the light strips
    glow = cv2.GaussianBlur(glow, (0, 0), 1.2)[..., None]; em = (img * .30 * (1 - glow) + img * glow).clip(0, 255).astype(np.uint8)
    orm = np.stack([np.full(rough.shape, 255.), rough * 255, np.zeros(rough.shape)], -1).astype(np.uint8)
    images = []
    for a, size, q in ((img, 2048, 90), (em, 1024, 82), (orm, 512, 80)):
        add(webp(a, size, q), 5121, 'SCALAR'); acc.pop(); images.append({'mimeType': 'image/webp', 'bufferView': len(views) - 1})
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
        base = J['hips'][1]; tr = np.array([[base[0] + p[1][0], base[1] + (p[3] if len(p) > 3 else p[2] - lowest(p[0])), base[2] + (p[1][1] if len(p) > 3 else 0)] for p in ps], np.float32)
        S.append({'input': ti, 'output': add(tr, 5126, 'VEC3')}); C.append({'sampler': len(S) - 1, 'target': {'node': 0, 'path': 'translation'}})
        anims.append({'name': name, 'samplers': S, 'channels': C})
    print('worst foot miss, model units', {k: round(v, 4) for k, v in MISS.items()})
    gltf = {'asset': {'version': '2.0', 'generator': 'tools/build_character.py'}, 'scene': 0, 'scenes': [{'nodes': [len(BONES) + 1]}], 'nodes': nodes,
            'meshes': [{'name': 'Irawan', 'primitives': prims}],
            'materials': [{'name': 'avatar', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}, 'metallicFactor': 0, 'roughnessFactor': 1}, 'emissiveTexture': {'index': 1}, 'emissiveFactor': [1, 1, 1]}],
            'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
            'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)], 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
            'skins': [{'joints': list(range(len(BONES))), 'skeleton': 0, 'inverseBindMatrices': add(ibm, 5126, 'MAT4')}], 'animations': anims}
    while len(buf) % 4: buf.append(0)
    gltf.update(accessors=acc, bufferViews=views, buffers=[{'byteLength': len(buf)}])
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    print(os.path.getsize(OUT) // 1024, 'KB')
if __name__ == '__main__': main()
