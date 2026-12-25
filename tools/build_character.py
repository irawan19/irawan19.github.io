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
    P['armR'] = qm(qx(-(1.5 + 12 * k) * D), qz((34 - 70 * k) * D)); P['foreR'] = qm(qz(-(66 + 20 * w) * k * D), qa((np.cos(A), s * np.sin(A), 0), -(17 * (1 - k) + 8) * D))
    P['handR'] = qz(-10 * w * k * D); P['chest'] = qz(3 * D * k); P['head'] = qm(qz(-5 * D * k), qy(-6 * D * k))
    return P, (0, 0), 0
CLIPS = [('Idle', idle, 6.0, 49), ('Walk', walk, 1.0, 33), ('Run', run, .68, 33), ('Turn', turn, .7, 21), ('Interact', interact, 1.3, 27), ('Wave', wave, 2.4, 49)]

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
        base = J['hips'][1]; tr = np.array([[base[0] + p[1][0], base[1] - lowest(p[0]) + p[2], base[2]] for p in ps], np.float32)
        S.append({'input': ti, 'output': add(tr, 5126, 'VEC3')}); C.append({'sampler': len(S) - 1, 'target': {'node': 0, 'path': 'translation'}})
        anims.append({'name': name, 'samplers': S, 'channels': C})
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
main()
