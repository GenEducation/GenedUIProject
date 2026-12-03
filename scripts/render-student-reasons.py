"""Renders the Student portal's "reason" objects: one small floating object per recommendation reason, shown beside
its one-line reason on the Subject and Chapter cards, so the picture carries the feeling and the line the fact.

Same paper-and-ink look as the pop-up moments (render-student-moments.py, whose palette, primitives and render
passes this imports), but simpler: one object, one idea, no ground. Each object is in its real-world craft colours
with a single lime accent, rendered as <slot>-base.webp + <slot>-accent.webp so the page can animate the lime part:

    reason-mixup        a ball of yarn, one lime loose end               (a bit tangled, easy to undo)
    reason-slipping     a spinning top slowing and leaning, lime tip      (give it a spin to keep it going)
    reason-almost       a finish ribbon dipping between two posts, lime   (so close)
    reason-unlock       a key, lime bow                                   (something opens)
    reason-strength     a target, an arrow in the centre, lime fletching  (you nailed it, aim further)
    reason-together     a little tandem bicycle, lime front seat          (ride this one together)

    level-0 .. level-4  a jar of marbles filling up, one per skill level: empty with a lime marble waiting beside it,
                        1/4, 1/2, 3/4 (the newest marble lime), full with a lime lid

    moment-levelled-up  a party popper bursting paper confetti, some of it lime
    moment-medal        a silver paper medal on a lime ribbon
    moment-medal-gold   the gold one, for a chapter where every skill is strong

The six reasons also render a short hover move as a frame grid (<slot>-move-sprite.webp, first frame = rest).

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \\
        -P scripts/render-student-reasons.py -- [--only reason-key,level-2] [--samples 48] [--out DIR] [--no-moves]

Writes to public/student/reasons by default.
"""

import importlib.util
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("moments", os.path.join(HERE, "render-student-moments.py"))
M = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(M)

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def _arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


ONLY = set(filter(None, (_arg("--only", "") or "").split(",")))
OUT = os.path.abspath(_arg("--out", os.path.join(M.ROOT, "public", "student", "reasons")))
MOVES = "--no-moves" not in argv

# Extra real-world colours for these objects, beside the craft palette's terracotta (ember), periwinkle (dome),
# sky, gold, bark (log), tan (deck) and metal.
M.PALETTE.update({
    "glass": "#F2F7F9",
    "silver": "#C9CDD6",
    "steel": "#9AA3AE",
    "tyre": "#4A3F3A",
})
mat, accent, paper = M.mat, M.accent, M.paper
box, cyl, cone, ball, slab, rod, ring = M.box, M.cyl, M.cone, M.ball, M.slab, M.rod, M.ring
_empty, _bound, _key, _curve, _shown = M._empty, M._bound, M._key, M._curve, M._shown


def glass():
    """Clear-ish glass: the marbles show through; the jar keeps its ink outline."""
    if "glass_t" in M._MATS:
        return M._MATS["glass_t"]
    m = bpy.data.materials.new("glass_t")
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = M.hex_rgb(M.PALETTE["glass"]) + (1.0,)
    b.inputs["Roughness"].default_value = 0.2
    M._set(b, ["Alpha"], 0.1)
    M._set(b, ["Specular IOR Level", "Specular"], 0.35)
    M._MATS["glass_t"] = m
    return m


def _flat(o):
    for poly in o.data.polygons:
        poly.use_smooth = False
    return o


# ---------------------------------------------------------------- reasons
def build_mixup(c, p, move=False):
    """A ball of terracotta yarn wound every which way, one lime loose end trailing off in a lazy loop."""
    R = 0.55
    ball(c, p, mat("ember"), R * 0.97)
    for i, (rx, ry) in enumerate(((0, 0), (60, 20), (-50, 35), (90, -30), (25, 75), (-75, -60), (40, -80))):
        ring(c, p, mat("ember"), R * 0.98, 0.028, rot=(rx, ry, i * 23))
    tail = _empty(c, p, "tail", loc=(R * 0.72, -R * 0.55, -R * 0.2))
    m = accent()
    _curve(c, tail, m, lambda t: (0.75 * t + 0.12 * math.sin(t * 9), -0.35 * t - 0.18 * math.sin(t * 6.5),
                                   -0.35 * t + 0.22 * math.sin(t * math.pi * 1.6)), n=60, r=0.035)
    pass  # _bound(c, p, (1.3, -0.9, -0.9))
    if move:          # the loose end tugs out and springs back
        for f, a, k in ((1, 0, 1.0), (4, -26, 1.2), (7, 10, 0.94), (10, -4, 1.03), (12, 0, 1.0)):
            _key(tail, "rotation_euler", f, (0, 0, math.radians(a)))
            _key(tail, "scale", f, (k, k, k))


def build_slipping(c, p, move=False):
    """A periwinkle spinning top, slowing and leaning, its lime tip still on the point."""
    top = _empty(c, p, "top", loc=(0, 0, 0), rot=(0, 24, 0))
    _flat(cone(c, top, mat("dome"), 0.06, 0.62, 0.62, loc=(0, 0, 0.42), verts=12))           # the body, point down
    _flat(cyl(c, top, mat("ember"), 0.64, 0.08, loc=(0, 0, 0.77), verts=12, bevel=0.01))      # the rim band
    _flat(cone(c, top, mat("dome"), 0.62, 0.3, 0.2, loc=(0, 0, 0.91), verts=12))             # the shoulder
    _flat(cyl(c, top, mat("deck"), 0.07, 0.36, loc=(0, 0, 1.18), verts=10, bevel=0.01))        # the handle
    cone(c, top, accent(), 0.075, 0.0, 0.16, loc=(0, 0, 0.06), rot=(180, 0, 0), verts=10)    # the lime tip
    ring(c, p, mat("stone"), 0.55, 0.012, loc=(0.18, 0, 0.02), scale=(1, 0.42, 1))            # a faint motion swirl
    pass  # _bound(c, p, (-0.9, 0, 1.6))
    pass  # _bound(c, p, (0.9, 0, -0.1))
    if move:          # it straightens up and spins
        for f, lean, spin in ((1, 24, 0), (5, 6, 120), (9, 0, 260), (12, 0, 360)):
            top.rotation_euler = (0, math.radians(lean), math.radians(spin))
            top.keyframe_insert("rotation_euler", frame=f)


def build_almost(c, p, move=False):
    """Two short tan posts, a lime finish ribbon dipping between them: nearly at the line."""
    for x in (-0.8, 0.8):
        _flat(cyl(c, p, mat("deck"), 0.07, 0.9, loc=(x, 0, 0.45), verts=8, bevel=0.01))
        _flat(cone(c, p, mat("ember"), 0.1, 0.0, 0.14, loc=(x, 0, 0.97), verts=8))
    loose = M.sheet(c, p, accent(), lambda u, v: (-0.78 + 1.56 * u, 0.0, 0.78 + 0.1 * v - 0.32 * math.sin(math.pi * u)), nu=40, nv=1, thick=0.02)
    if move:          # the ribbon snaps tight, then relaxes
        tight = M.sheet(c, p, accent(), lambda u, v: (-0.78 + 1.56 * u, 0.0, 0.78 + 0.1 * v - 0.02 * math.sin(math.pi * u)), nu=40, nv=1, thick=0.02)
        _shown(loose, [(1, True), (5, False), (11, True)])
        _shown(tight, [(1, False), (5, True), (11, False)])
    pass  # _bound(c, p, (0, -0.4, -0.05))
    pass  # _bound(c, p, (0, 0.4, 1.1))


def build_unlock(c, p, move=False):
    """A gold key, its lime bow."""
    key = _empty(c, p, "key", rot=(0, 0, 0))
    ring(c, key, accent(), 0.3, 0.085, loc=(-0.72, 0, 0), rot=(90, 0, 0))                    # the bow
    _flat(cyl(c, key, mat("logo_gold"), 0.09, 0.18, loc=(-0.36, 0, 0), rot=(0, 90, 0), verts=10, bevel=0.01))  # collar
    _flat(cyl(c, key, mat("logo_gold"), 0.055, 1.0, loc=(0.18, 0, 0), rot=(0, 90, 0), verts=10, bevel=0.005))  # shaft
    for (x, h) in ((0.5, 0.22), (0.62, 0.14), (0.72, 0.2)):                                  # the bit's teeth
        box(c, key, mat("logo_gold"), (0.08, 0.06, h), loc=(x, 0, -h / 2 - 0.03), bevel=0.008)
    pass  # _bound(c, p, (-1.1, -0.3, 0.5))
    pass  # _bound(c, p, (0.85, 0.3, -0.5))
    p.rotation_euler = (0, math.radians(-14), math.radians(8))
    if move:          # a quarter turn, as in a lock
        for f, a in ((1, 0), (6, 90), (9, 84), (12, 90)):
            _key(key, "rotation_euler", f, (math.radians(a), 0, 0))


def build_strength(c, p, move=False):
    """A target, an arrow dead in the centre, lime fletching."""
    tgt = _empty(c, p, "target", rot=(90, 0, 0))
    for i, (r, key) in enumerate(((0.8, "ember"), (0.62, "paper"), (0.44, "ember"), (0.26, "paper"), (0.11, "logo_gold"))):
        _flat(cyl(c, tgt, mat(key), r, 0.12 + 0.012 * i, loc=(0, 0, 0.006 * i), verts=32, bevel=0.004))
    arrow = _empty(c, p, "arrow", loc=(0, -0.08, 0), rot=(0, 0, 0))
    a = _empty(c, arrow, "arrow_dir", rot=(72, 0, 22))
    rod(c, a, mat("log"), (0, 0, 0), (0, 0, 1.05), r=0.03, verts=8)
    for k in range(3):                                                                        # the fletching
        f = _empty(c, a, "fl", loc=(0, 0, 0.86), rot=(0, 0, k * 120))
        slab(c, f, accent(), [(0, 0), (0.15, 0.04), (0.15, 0.22), (0, 0.18)], 0.012, rot=(90, 0, 0), bevel=0.003)
    pass  # _bound(c, p, (0, -1.25, 0.6))
    if move:          # the arrow quivers where it landed
        for fr, w in ((1, 0), (3, 4), (5, -3), (7, 2), (9, -1), (12, 0)):
            _key(arrow, "rotation_euler", fr, (math.radians(w), 0, math.radians(-w * 0.6)))


def build_together(c, p, move=False):
    """A little tandem bicycle: periwinkle frame, two seats (the front one lime), two handlebars."""
    R = 0.36
    wheels = []
    for x in (-0.95, 0.95):
        w0 = _empty(c, p, "wheel", loc=(x, 0, R), rot=(90, 0, 0))
        w = _empty(c, w0, "spin")
        ring(c, w, mat("tyre"), R, 0.04)
        _flat(cyl(c, w, mat("steel"), 0.06, 0.08, verts=10))
        for k in range(6):
            a = math.radians(k * 60)
            rod(c, w, mat("steel"), (0, 0, 0), (math.cos(a) * R * 0.95, math.sin(a) * R * 0.95, 0), r=0.008, verts=6)
        wheels.append(w)
    fm = mat("dome")
    hub = lambda x: (x, 0, R)
    A, B = (-0.35, 0, 0.62), (0.35, 0, 0.62)          # the two seat posts' tops
    C, D = (-0.3, 0, R), (0.3, 0, R)                  # the two cranks
    for a, b in ((hub(-0.95), A), (hub(-0.95), C), (C, A), (C, D), (D, B), (A, B), (B, (0.82, 0, 0.75)), ((0.82, 0, 0.75), hub(0.95)),
                 (D, (0.82, 0, 0.75))):
        rod(c, p, fm, a, b, r=0.03, verts=8)
    rod(c, p, fm, A, (-0.62, 0, 0.78), r=0.026, verts=8)                                    # back handlebar stem
    for (x, z, m) in ((-0.36, 0.7, mat("ember")), (0.36, 0.7, accent())):                   # the seats
        box(c, p, m, (0.24, 0.13, 0.06), loc=(x, 0, z), bevel=0.025)
    for (x, z) in ((-0.62, 0.78), (0.82, 0.86)):                                            # handlebars
        rod(c, p, mat("steel"), (x, -0.16, z), (x, 0.16, z), r=0.022, verts=8)
    rod(c, p, fm, (0.82, 0, 0.75), (0.82, 0, 0.86), r=0.026, verts=8)
    for x in (-0.3, 0.3):
        cyl(c, p, mat("steel"), 0.07, 0.04, loc=(x, 0.05, R), rot=(90, 0, 0), verts=12)     # the chainrings
    pass  # _bound(c, p, (0, -0.45, 1.0))
    if move:          # the wheels roll a little
        for w in wheels:
            for f, a in ((1, 0), (12, -120)):
                _key(w, "rotation_euler", f, (0, 0, math.radians(a)))


# ---------------------------------------------------------------- the jar of marbles (skill level)
MARBLE_COLS = ["ember", "dome", "logo_gold", "sky", "book_d", "ember", "sky", "dome"]


def build_jar(level):
    """level 0..4: empty (a lime marble waiting beside it), 1/4, 1/2, 3/4 (the newest marble lime), full (lime lid)."""
    def b(c, p, move=False):
        Rj, Hj, r = 0.5, 1.1, 0.14
        _flat(cyl(c, p, glass(), Rj, Hj, loc=(0, 0, Hj / 2), verts=12))                    # the jar
        _flat(cyl(c, p, glass(), Rj * 0.86, 0.12, loc=(0, 0, Hj + 0.06), verts=12))        # its neck
        lid_m = accent() if level == 4 else mat("deck")
        _flat(cyl(c, p, lid_m, Rj * 0.94, 0.14, loc=(0, 0, Hj + 0.17), verts=12, bevel=0.02))
        n_layers = level                                                                    # 4 marbles a layer
        marbles = []
        for k in range(n_layers):
            for j in range(4):
                a = math.radians(j * 90 + (45 if k % 2 else 0))
                marbles.append((0.2 * math.cos(a), 0.2 * math.sin(a), r + 0.02 + k * 0.255))
        if level == 4:
            marbles.append((0.0, 0.0, r + 0.02 + 4 * 0.255 - 0.1))
        for i, loc in enumerate(marbles):
            newest = level in (1, 2, 3) and i == len(marbles) - 1
            ball(c, p, accent() if newest else mat(MARBLE_COLS[i % len(MARBLE_COLS)]), r, loc=loc)
        if level == 0:
            ball(c, p, accent(), r, loc=(0.78, -0.25, r))                                    # waiting beside it
        _bound(c, p, (1.0, -0.4, 0))
        _bound(c, p, (-0.6, 0.4, Hj + 0.3))
    return b


# ---------------------------------------------------------------- moments
def build_popper(c, p, move=False):
    """A party popper, its streamers and confetti bursting out (some of it lime)."""
    tilt = math.radians(35)
    pop = _empty(c, p, "popper", rot=(0, 35, 0))                                             # leaning right, mouth up-right
    _flat(cone(c, pop, mat("dome"), 0.07, 0.36, 0.95, loc=(0, 0, 0.47), verts=12))
    for z in (0.22, 0.5, 0.78):                                                              # paper bands
        ring(c, pop, mat("ember"), 0.08 + 0.29 * z / 0.95, 0.03, loc=(0, 0, z))
    mx, mz = 0.95 * math.sin(tilt), 0.95 * math.cos(tilt)                                    # the mouth, in world
    cols = ["logo_gold", "lime", "ember", "sky", "lime", "dome", "book_d", "logo_gold", "lime", "ember", "sky", "lime"]
    import random
    rnd = random.Random(11)
    for i in range(16):
        ang = tilt + math.radians(rnd.uniform(-48, 48))
        dist = 0.3 + 0.75 * (i / 15) ** 0.8
        x, z = mx + math.sin(ang) * dist, mz + math.cos(ang) * dist
        k = cols[i % len(cols)]
        m = accent() if k == "lime" else mat(k)
        if i % 3 == 0:
            ball(c, p, m, 0.06, loc=(x, rnd.uniform(-0.2, 0.2), z))
        else:
            box(c, p, m, (0.2, 0.11, 0.02), loc=(x, rnd.uniform(-0.2, 0.2), z),
                rot=(rnd.uniform(0, 180), rnd.uniform(0, 180), rnd.uniform(0, 180)), bevel=0.004)
    for s in range(3):                                                                       # curly streamers
        k = ("logo_gold", "ember", "sky")[s]
        a0 = tilt + math.radians((-25, 0, 25)[s])
        _curve(c, p, mat(k), lambda t, s=s, a0=a0: (mx + math.sin(a0) * 1.05 * t + 0.07 * math.sin(t * 13 + s),
                                                     0.09 * math.cos(t * 13 + s),
                                                     mz + math.cos(a0) * 1.05 * t + 0.07 * math.cos(t * 13 + s)), n=60, r=0.022)


def build_medal(gold):
    def b(c, p, move=False):
        """A paper medal on a lime ribbon: silver for a chapter earned, gold when every skill is strong."""
        for s in (-1, 1):                                                                    # the ribbon: two straps in a V
            slab(c, p, accent(), [(-0.11, 0), (0.11, 0), (0.11, 0.8), (-0.11, 0.8)],
                 0.03, loc=(0.06 * s, 0.08, 0.72), rot=(90, 24 * s, 0), bevel=0.006)
        m = mat("logo_gold" if gold else "silver")
        _flat(cyl(c, p, m, 0.5, 0.1, loc=(0, -0.05, 0.42), rot=(90, 0, 0), verts=14, bevel=0.015))
        _flat(cyl(c, p, m, 0.36, 0.13, loc=(0, -0.07, 0.42), rot=(90, 0, 0), verts=14, bevel=0.01))
        star = [(math.cos(math.radians(90 + 36 * i)) * (0.2 if i % 2 == 0 else 0.09),
                 math.sin(math.radians(90 + 36 * i)) * (0.2 if i % 2 == 0 else 0.09)) for i in range(10)]
        slab(c, p, mat("paper"), star, 0.03, loc=(0, -0.13, 0.42), rot=(90, 0, 0), bevel=0.004)
    return b


# slot -> (builder, frame size, elevation, margin, line weight, hover frames or 0)
JOBS = {
    "reason-mixup": (build_mixup, (384, 384), 22, 0.08, 1.7, 12),
    "reason-slipping": (build_slipping, (384, 384), 14, 0.08, 1.7, 12),
    "reason-almost": (build_almost, (384, 384), 16, 0.08, 1.7, 12),
    "reason-unlock": (build_unlock, (384, 384), 20, 0.08, 1.7, 12),
    "reason-strength": (build_strength, (384, 384), 14, 0.08, 1.7, 12),
    "reason-together": (build_together, (384, 384), 14, 0.08, 1.7, 12),
    "level-0": (build_jar(0), (384, 384), 18, 0.08, 1.7, 0),
    "level-1": (build_jar(1), (384, 384), 18, 0.08, 1.7, 0),
    "level-2": (build_jar(2), (384, 384), 18, 0.08, 1.7, 0),
    "level-3": (build_jar(3), (384, 384), 18, 0.08, 1.7, 0),
    "level-4": (build_jar(4), (384, 384), 18, 0.08, 1.7, 0),
    "moment-levelled-up": (build_popper, (512, 512), 16, 0.07, 1.4, 0),
    "moment-medal": (build_medal(False), (512, 512), 12, 0.08, 1.4, 0),
    "moment-medal-gold": (build_medal(True), (512, 512), 12, 0.08, 1.4, 0),
}


def _build(sc, slot, fn, move):
    name = f"{slot}{'-move' if move else ''}"
    coll = bpy.data.collections.new(name)
    sc.collection.children.link(coll)
    root = bpy.data.objects.new(f"{name}_root", None)
    coll.objects.link(root)
    fn(coll, root, move=move)
    bpy.context.scene.frame_set(1)
    M.normalise(coll, root)
    return coll


def _crop_box(alphas, pad=0.07):
    """One square round everything drawn in any of the images (so layers and frames stay aligned), padded."""
    import numpy as np
    a = np.maximum.reduce([x for x in alphas])
    ys, xs = np.nonzero(a > 0.01)
    h, w = a.shape
    side = int(max(xs.max() - xs.min(), ys.max() - ys.min()) * (1 + 2 * pad))
    cx, cy = (xs.max() + xs.min()) // 2, (ys.max() + ys.min()) // 2
    return cx - side // 2, cy - side // 2, side


def _cut(px, box_):
    import numpy as np
    x0, y0, side = box_
    h, w = px.shape[:2]
    out = np.zeros((side, side, 4), dtype=px.dtype)
    sx0, sy0, sx1, sy1 = max(x0, 0), max(y0, 0), min(x0 + side, w), min(y0 + side, h)
    out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = px[sy0:sy1, sx0:sx1]
    return out


def _resize(px, n):
    """Smooth downscale to n x n (Blender's own image scaler; colour premultiplied first so edges don't fringe)."""
    import numpy as np
    s = px.shape[0]
    if s == n:
        return px
    pre = px.copy()
    pre[..., :3] *= pre[..., 3:4]
    img = bpy.data.images.new("_rs", s, s, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(pre.ravel())
    img.scale(n, n)
    out = np.empty(n * n * 4, dtype=np.float32)
    img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    out = out.reshape(n, n, 4)
    a = out[..., 3:4]
    out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return np.clip(out, 0, 1)


def crop_split(folder, slot, out_size):
    files = [os.path.join(folder, f"{slot}-{k}.webp") for k in ("base", "accent") if os.path.exists(os.path.join(folder, f"{slot}-{k}.webp"))]
    imgs = [M._pixels(f)[0] for f in files]
    b = _crop_box([i[..., 3] for i in imgs])
    for f, px in zip(files, imgs):
        M._save_raw(_resize(_cut(px, b), out_size), out_size, out_size, f)


def render_move(sc, folder, slot, frames, cols, out_size):
    """Like render_sprite, but every frame is cut with one shared square round the whole move."""
    import numpy as np
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "16"
    strip = []
    for f in range(1, frames + 1):
        sc.frame_set(f)
        path = os.path.join(bpy.app.tempdir, f"{slot}_f{f:03d}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        strip.append(M._pixels(path)[0])
        os.remove(path)
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.color_depth = "8"
    b = _crop_box([px[..., 3] for px in strip])
    strip = [_resize(_cut(px, b), out_size) for px in strip]
    blank = np.zeros_like(strip[0])
    rows = [strip[i:i + cols] + [blank] * (cols - len(strip[i:i + cols])) for i in range(0, frames, cols)]
    sheet = np.concatenate([np.concatenate(r, axis=1) for r in rows][::-1], axis=0)
    M._save_raw(sheet, out_size * cols, out_size * len(rows), os.path.join(folder, f"{slot}-sprite.webp"), quality=82)
    sc.frame_set(1)
    print(f"[reasons] rendered {folder}/{slot}: {frames} frames")


def main():
    sc = M.reset_scene()
    os.makedirs(OUT, exist_ok=True)
    for slot, (fn, size, el, margin, weight, frames) in JOBS.items():
        if ONLY and slot not in ONLY:
            continue
        for move in ((False, True) if (frames and MOVES) else (False,)):
            for coll in list(sc.collection.children):
                coll.hide_render = True
            coll = _build(sc, slot, fn, move)
            sc.frame_set(1)
            M.frame(sc, coll, size, el, margin, weight)
            if move:
                render_move(sc, OUT, f"{slot}-move", frames, cols=6, out_size=192)
            else:
                M.render_split(sc, coll, OUT, slot)
                crop_split(OUT, slot, 256 if slot.startswith(("reason", "level")) else 384)
            coll.hide_render = True


if __name__ == "__main__":
    main()
