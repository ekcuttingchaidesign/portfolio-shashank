"""Renders the robot's winter hat: public/img/beanie.png and beanie.webp.

    python3 -m venv /tmp/hat && /tmp/hat/bin/pip install bpy pillow numpy
    /tmp/hat/bin/python tools/render-beanie.py

bpy is Blender as a Python module (about 430 MB; it wants the Python version its
wheel was built for). Everything is modelled here, so a new colour is a change
to the four yarns below. Where the hat sits on each robot is not decided here:
see hat() in assets/js/holiday.js, in fractions of the robot's own picture.
"""
import math, os, tempfile
import bpy, numpy as np
from PIL import Image

IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'img')
TILT = -4             # degrees; below zero looks down on the crown a little
SIZE, SAMPLES = 1000, 128
WIDTH = 360           # of the .webp
out = os.path.join(tempfile.mkdtemp(), 'beanie.png')
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

H, DEPTH = .98, .94
def prof(v):                      # rim to crown
    t = v * math.pi / 2
    return math.cos(t) ** .62, math.sin(t) ** .95 * H

def ball(nu=12, nv=8):
    V, F = [], []
    for i in range(nv + 1):
        a = math.pi * i / nv
        for j in range(nu):
            b = 2 * math.pi * j / nu
            V.append((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
    for i in range(nv):
        for j in range(nu):
            F.append((i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j))
    return np.array(V), np.array(F)

def mesh(name, parts, mat, smooth=True):
    V, F, n = [], [], 0
    for v, f in parts:
        V.append(v); F.append(f + n); n += len(v)
    m = bpy.data.meshes.new(name)
    m.from_pydata(np.concatenate(V).tolist(), [], np.concatenate(F).tolist())
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    m.update(); o = bpy.data.objects.new(name, m); o.data.materials.append(mat)
    sc.collection.objects.link(o); return o

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]

def yarn(name, hexc, rough=.78, sheen=.35):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(hexc); p.inputs['Roughness'].default_value = rough
    p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Sheen Roughness'].default_value = .4
    nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 34; n.inputs['Detail'].default_value = 3
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .02
    nt.links.new(n.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], p.inputs['Normal'])
    return m
green, deep = yarn('green', '#1FA35C'), yarn('deep', '#0C5C38', .9, 0)
cream, creamin = yarn('cream', '#F6EEE0'), yarn('creamin', '#CDBFA9', .9, 0)
B, BF = ball()

def frame(ang, v, grow=1.0):
    def P(a, w):
        r, z = prof(min(max(w, 0), .9999)); return np.array([r * math.cos(a) * grow, r * math.sin(a) * DEPTH * grow, z])
    p = P(ang, v); e = 1e-3
    u = P(ang + e, v) - P(ang - e, v); w = P(ang, min(v + e, .999)) - P(ang, max(v - e, 0))
    u /= np.linalg.norm(u); w -= u * w.dot(u); w /= np.linalg.norm(w)
    return p, u, w, np.cross(u, w)

# the knit: rows of V stitches, chunky enough to read at 90 pixels
C, R = 30, 11; parts = []
for i in range(R):
    v = .06 + i / R * .92
    r, _ = prof(v); cw = 2 * math.pi * r / C; rh = 1.35 / R
    for j in range(C):
        p, u, w, n = frame(2 * math.pi * j / C, v)
        for s in (-1, 1):
            a = math.radians(24) * s; ax = w * math.cos(a) + u * math.sin(a); sd = np.cross(n, ax)
            S = np.stack([sd * cw * .27, n * min(.062, cw * .34), ax * rh * .74])
            parts.append((B @ S + p + u * s * cw * .25 + n * .012, BF))
mesh('knit', parts, green)

def shell(grow, v0, v1, mat, name, z0=0, nu=72, nv=24):
    V, F = [], []
    for i in range(nv + 1):
        r, z = prof(v0 + (v1 - v0) * i / nv * .9999)
        for j in range(nu):
            a = 2 * math.pi * j / nu; V.append((r * math.cos(a) * grow, r * math.sin(a) * DEPTH * grow, z + z0))
    for i in range(nv):
        for j in range(nu): F.append((i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j))
    return mesh(name, [(np.array(V), np.array(F))], mat)
shell(.985, 0, 1, deep, 'lining')

# the turned-up cuff: fat ribs on a band
K = 38; parts = []
for j in range(K):
    a = 2 * math.pi * j / K
    d = np.array([math.cos(a), math.sin(a) * DEPTH, 0]); n = np.array([math.cos(a) * DEPTH, math.sin(a), 0]); n /= np.linalg.norm(n)
    u = np.array([-n[1], n[0], 0]); wd = 2 * math.pi / K
    # superellipsoid, so the ribs have flat backs and round ends
    q = np.sign(B) * np.abs(B) ** np.array([1, 1, .62])
    S = np.stack([u * wd * .54, n * .085, np.array([0, 0, .205])])
    parts.append((q @ S + d * 1.055 + np.array([0, 0, .045]), BF))
mesh('cuff', parts, cream)
V, F = [], []
for i, (g, z) in enumerate([(1.0, -.14), (1.065, -.14), (1.08, .04), (1.065, .22), (1.0, .23)]):
    for j in range(96):
        a = 2 * math.pi * j / 96; V.append((math.cos(a) * g, math.sin(a) * DEPTH * g, z))
for i in range(4):
    for j in range(96): F.append((i * 96 + j, i * 96 + (j + 1) % 96, (i + 1) * 96 + (j + 1) % 96, (i + 1) * 96 + j))
mesh('band', [(np.array(V), np.array(F))], creamin)

# the pompom: cut yarn, every strand its own length
c = np.array([0, 0, H + .24]); parts = []
N = 2600; ga = math.pi * (3 - math.sqrt(5))
for k in range(N):
    z = 1 - 2 * (k + .5) / N; r = math.sqrt(1 - z * z); d = np.array([r * math.cos(ga * k), r * math.sin(ga * k), z])
    d = d + rng.normal(0, .12, 3); d /= np.linalg.norm(d)
    L = .335 * rng.uniform(.86, 1.06); t = np.cross(d, [0, 0, 1.0]); t = t / np.linalg.norm(t) if np.linalg.norm(t) > 1e-6 else np.array([1., 0, 0]); b = np.cross(d, t)
    bend = rng.normal(0, .025, 3); ring = []
    for s, w in ((.35, .010), (.75, .0165), (.96, .0145), (1.0, .006)):
        o = c + d * L * s + bend * s * s
        for q in range(5):
            A = 2 * math.pi * q / 5; ring.append(o + (t * math.cos(A) + b * math.sin(A)) * w)
    f = [(i * 5 + q, i * 5 + (q + 1) % 5, (i + 1) * 5 + (q + 1) % 5, (i + 1) * 5 + q) for i in range(3) for q in range(5)] + [(15, 16, 17, 18), (15, 18, 19, 15)]
    parts.append((np.array(ring), np.array([x for x in f[:-1]])))
mesh('pom', parts, cream)
mesh('pomcore', [(B * .26 + c, BF)], creamin)

# the head it is on: seen only as the hole it leaves
hold = bpy.data.materials.new('hold'); hold.use_nodes = True
nt = hold.node_tree; nt.nodes.clear(); h = nt.nodes.new('ShaderNodeHoldout'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(h.outputs[0], o.inputs[0])
hv, hf = ball(48, 32); mesh('head', [(hv * np.array([.97, .97 * DEPTH, .9]) + np.array([0, 0, -.12]), hf)], hold)

root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
for ob in list(sc.objects):
    if ob is not root: ob.parent = root
root.rotation_euler = (math.radians(-TILT), 0, math.radians(4))   # pushed back on the head

def area(loc, energy, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = energy; l.size = size; l.color = col
    ob = bpy.data.objects.new('l', l); ob.location = loc; sc.collection.objects.link(ob)
    import mathutils
    ob.rotation_euler = (mathutils.Vector((0, 0, .5)) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-2.6, -4.2, 4.4), 330, 2.2, (1, .97, .93)); area((4.2, -3.2, 1.2), 70, 3.5, (.86, .92, 1)); area((1.5, 3.8, 3.8), 190, 2, (1, .95, .9))
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
wd.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .9, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .32
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.6
co = bpy.data.objects.new('c', cam); co.location = (0, -8, .62); co.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out
bpy.ops.render.render(write_still=True)

im = Image.open(out).convert('RGBA')
im = im.crop(im.split()[3].point(lambda v: 255 if v > 6 else 0).getbbox())
im.save(os.path.join(IMG, 'beanie.png'), optimize=True)
im.resize((WIDTH, round(WIDTH * im.height / im.width)), Image.LANCZOS).save(
    os.path.join(IMG, 'beanie.webp'), quality=86, method=6, alpha_quality=100)
print('beanie', im.size)
