"""Builds and renders the scenes for the sign-in, password and invite pages (AuthLayout), in Blender.

Same paper-and-ink kit as the Student portal's moments (render-student-moments.py, imported for its primitives and
builders), composed for a page rather than a card:

  * Wide, not square: each scene spans the text column above the headline and reads left to right. A lead-in
    starts at the left edge (where the text starts) and arrives at the scene's one idea on the right (next to
    the form), so the eye runs scene -> headline -> form.
  * Grounded on the page: no paper tile under the scene. An invisible shadow catcher takes the objects' soft
    shadows, which are tinted ink-green and composited straight onto the page's paper, so the scene stands on
    the page instead of floating over it.
  * The page's colours: the paper is warmed to sit on the page canvas (#F7F4EA) rather than the Student portal's
    cooler sage (made to stand off white cards), and the lime is the headline highlighter's #A6CF08.

    login         stepping stones lead up to a paper gate; it swings open, its lime sign swaying
    invite        stepping stones lead up to an open envelope; the lime invitation rises out of it
    educator      paper posts rise left to right like classes; a lime marble hops up onto them
    forgot        a winding path runs in from the left; the lime pin drops onto where you left off
    reset         a cable runs in from the left; the plug pushes home and a lime glow pops at the join
    paused        the jigsaw: the last lime piece drops in and clicks into place

Each renders as an animated strip (<name>-sprite.webp, played once by SceneArt), its first frame (<name>-start.webp,
shown while the strip loads) and its last (<name>.webp, the resting state) into public/auth. Consumed by
src/features/auth/authArt.ts.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \\
        -P scripts/render-auth-scenes.py -- --only login,invite
    # options after `--`: --only a,b  --samples 48  --still (last frame only, for composing)  --out DIR
"""

import importlib.util
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("moments", os.path.join(HERE, "render-student-moments.py"))
M = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(M)

argv = M.argv
ONLY = M.ONLY
STILL = "--still" in argv
OUT = os.path.abspath(M._arg("--out", os.path.join(M.ROOT, "public", "auth")))

# The page's paper: warm, so the lit faces sit just above the canvas and the shaded ones fold into it.
M.PALETTE.update({"paper": "#ECE7D6", "lime": "#A6CF08"})
SHADOW = (0x1D / 255, 0x3B / 255, 0x16 / 255)      # shadows in deep ink-green, never grey, on the warm page
SIZE = (800, 360)                                 # 20 frames side by side stay under WebP's 16k-pixel width
FRAMES = 20                                       # played at 24fps: under a second

mat, paper, accent, ink = M.mat, M.paper, M.accent, M.ink
box, cyl, cone, ball, slab, mesh, sheet, rod, ring = M.box, M.cyl, M.cone, M.ball, M.slab, M.mesh, M.sheet, M.rod, M.ring
_empty, _bound, _key, _curve = M._empty, M._bound, M._key, M._curve


# ---------------------------------------------------------------- the page as the ground
def _no_tile(*_a, **_k):
    """The moments' builders lay a paper tile under their scene; here the page itself is the ground."""


M._ground = _no_tile

_orig_points = M._points


def _points(coll):
    """Framing ignores the shadow catcher (it is far bigger than the scene)."""
    hidden = [o for o in coll.all_objects if o.name.startswith("catcher")]
    for o in hidden:
        o.hide_render = True
    try:
        return _orig_points(coll)
    finally:
        for o in hidden:
            o.hide_render = False


M._points = _points


def catcher(c, p):
    o = box(c, p, paper(), (40, 40, 0.01), loc=(0, 0, -0.006), bevel=0)
    o.name = "catcher"
    o.is_shadow_catcher = True
    o.visible_diffuse = False          # it catches shadows, it doesn't bounce paper light back up
    return o


# ---------------------------------------------------------------- small parts
def stone(c, p, x, y, r=0.17, yaw=0.0, k=1.0):
    """A flat stepping stone, low and a little irregular (a 9-sided puck, squashed)."""
    o = cyl(c, p, paper(), r, 0.045, loc=(x, y, 0.0225), rot=(0, 0, yaw), verts=9, bevel=0.012)
    o.scale = (1.0, 0.78 * k, 1.0)
    return o


def stones(c, p, pts, r=0.16):
    for i, (x, y) in enumerate(pts):
        stone(c, p, x, y, r=r * (0.92 + 0.12 * ((i * 37) % 5) / 4), yaw=(i * 53) % 90)


def tuft(c, p, x, y, n=3, h=0.15, seed=0):
    """A few paper blades of grass."""
    for j in range(n):
        cone(c, p, paper(), 0.024, 0.0, h + 0.035 * ((j + seed) % 3), loc=(x + 0.03 * j, y + 0.01 * (j % 2), h / 2),
             rot=(10 - 10 * j, -12 + 12 * j, 0), verts=4)


def arc(pts_from, pts_to, n, bend=0.25):
    """Points along a gentle S from one (x, y) to another, for a path of stones."""
    (x0, y0), (x1, y1) = pts_from, pts_to
    out = []
    for i in range(n):
        t = i / (n - 1)
        out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + bend * math.sin(t * math.pi * 1.6)))
    return out


# ---------------------------------------------------------------- scenes
def scene_login(c, p):
    """Stepping stones lead up to a paper gate; it swings open, its lime sign swaying."""
    catcher(c, p)
    W, H = 1.1, 1.0
    gate = _empty(c, p, "gate", loc=(1.45, 0.35, 0))
    gate.scale = (1.35, 1.35, 1.35)
    M._gate_frame(c, gate, W, H)
    sign = _empty(c, gate, "sign", loc=(0, -0.06, H - 0.1))
    for x in (-0.18, 0.18):
        rod(c, sign, ink(), (x, 0, 0), (x, 0, -0.1), r=0.008, verts=6)
    box(c, sign, accent(), (0.52, 0.04, 0.2), loc=(0, 0, -0.2), bevel=0.01)
    leaves = []
    for s in (-1, 1):
        h = _empty(c, gate, "hinge", loc=(s * (W / 2 - 0.07), 0, 0))
        M._gate_leaf(c, h, W / 2 - 0.08, 0.6, -s)
        leaves.append((h, s))
    # the way in: stones from the left edge, curving up to the gate and on through it
    stones(c, p, arc((-2.3, -0.55), (1.45, 0.0), 9, bend=0.2) + [(1.45, 0.62), (1.4, 1.05)], r=0.2)
    tuft(c, p, 0.95, 0.15, seed=1)
    tuft(c, p, 2.2, 0.45, seed=2)
    tuft(c, p, -1.6, -0.15, seed=0)
    _bound(c, p, (-2.5, -0.8, 0))
    _bound(c, p, (2.3, 1.3, H + 0.2))
    for h, s in leaves:
        lag = 1 if s > 0 else 0
        for f, ang in ((1, 0), (3 + lag, 0), (11 + lag, 86), (15 + lag, 74), (18, 79), (20, 78)):
            _key(h, "rotation_euler", f, (0, 0, math.radians(-s * ang)), index=2)
    for f, ang in ((1, 0), (5, 0), (9, 9), (13, -6), (17, 3), (20, 0)):
        _key(sign, "rotation_euler", f, (math.radians(ang), 0, 0), index=0)


def _envelope(c, p, W=1.5, H=0.95):
    """An open paper envelope leaning back; returns the card's empty (it rises along the envelope's y)."""
    env = _empty(c, p, "env", loc=(0, 0, 0.02), rot=(62, 0, 0))
    box(c, env, paper(), (W, H, 0.04), loc=(0, H / 2, 0), bevel=0.008)
    mesh(c, env, paper(), [(-W / 2, H, -0.01), (W / 2, H, -0.01), (0, H + 0.5, -0.2)], [[0, 1, 2]], thick=0.012)
    card = _empty(c, env, "card", loc=(0, 0, 0))
    box(c, card, accent(), (W - 0.18, H * 0.95, 0.02), loc=(0, H * 0.82, 0.035), bevel=0.006)
    for y in (0.95, 1.07):
        box(c, card, paper(), (W * 0.5, 0.025, 0.006), loc=(-0.1, y, 0.047), bevel=0)
    for tri in ([(-W / 2, 0, 0.06), (W / 2, 0, 0.06), (0, H * 0.5, 0.06)],
                [(-W / 2, 0, 0.06), (-W / 2, H, 0.06), (0, H * 0.5, 0.06)],
                [(W / 2, 0, 0.06), (W / 2, H, 0.06), (0, H * 0.5, 0.06)]):
        mesh(c, env, paper(), tri, [[0, 1, 2]], thick=0.012)
    return card


def scene_invite(c, p):
    """Stepping stones lead up to an open envelope; the lime invitation rises out of it."""
    catcher(c, p)
    holder = _empty(c, p, "envelope", loc=(1.45, 0.25, 0), rot=(0, 0, -8))
    card = _envelope(c, holder)
    stones(c, p, arc((-2.3, -0.5), (0.55, -0.05), 7, bend=0.2))
    tuft(c, p, 2.35, 0.4, seed=1)
    tuft(c, p, -1.5, -0.12, seed=2)
    _bound(c, p, (-2.5, -0.8, 0))
    _bound(c, p, (2.5, 1.2, 1.5))
    # the card starts tucked in and rises, overshoots a touch, settles half out
    for f, y in ((1, -0.62), (4, -0.62), (13, 0.06), (16, -0.03), (20, 0.0)):
        _key(card, "location", f, (0, y, 0))


POSTS = [(-0.9, 0.0, 0.32), (-0.2, 0.08, 0.55), (0.5, 0.16, 0.78), (1.2, 0.24, 1.01), (1.9, 0.32, 1.24)]


def scene_educator(c, p):
    """Paper posts rise left to right like classes; a lime marble hops up onto them."""
    catcher(c, p)
    for x, y, h in POSTS:
        box(c, p, paper(), (0.5, 0.5, 0.06), loc=(x, y, h), bevel=0.01)
        cyl(c, p, paper(), 0.035, h - 0.03, loc=(x, y, (h - 0.03) / 2), verts=16)
    stones(c, p, [(-2.3, -0.3), (-1.75, -0.12)])
    tuft(c, p, 2.5, 0.6, seed=1)
    tuft(c, p, -2.0, 0.35, seed=2)
    r = 0.15
    marble = ball(c, p, accent(), r, loc=(-1.75, -0.12, 0.045 + r))
    _bound(c, p, (-2.5, -0.55, 0))
    _bound(c, p, (2.3, 0.7, 1.5))
    # rolls off its stone and hops up two posts: ground -> post 1 -> post 2, a little squash on each landing
    top = lambda i: (POSTS[i][0], POSTS[i][1], POSTS[i][2] + 0.03 + r)
    keys = [(1, (-1.75, -0.12, 0.045 + r)), (3, (-1.75, -0.12, 0.045 + r)),
            (6, (-1.3, -0.05, 0.78)), (9, top(0)),
            (12, (-0.55, 0.05, 0.98)), (15, top(1)), (20, top(1))]
    for f, xyz in keys:
        _key(marble, "location", f, xyz)
    for f, k in ((8, (1, 1, 1)), (9, (1.12, 1.12, 0.84)), (11, (1, 1, 1)), (14, (1, 1, 1)), (15, (1.12, 1.12, 0.84)), (17, (1, 1, 1))):
        _key(marble, "scale", f, k)


def scene_forgot(c, p):
    """A winding path runs in from the left; the lime pin drops onto where you left off."""
    catcher(c, p)
    L = 4.6

    def centre(u):
        return Vector((-2.3 + u * L, 0.32 * math.sin(u * 2.2 * math.pi), 0))

    def path(u, v):
        a = centre(u)
        t = (centre(min(u + 0.01, 1)) - centre(max(u - 0.01, 0))).normalized()
        nrm = Vector((-t.y, t.x, 0))
        q = a + nrm * (v - 0.5) * 0.34
        return (q.x, q.y, 0.02)

    sheet(c, p, paper(), path, nu=140, nv=2, thick=0.04)
    for i in range(9):                                  # the dashed line on the stretch already walked
        u = 0.03 + i * 0.075
        a, b = centre(u), centre(u + 0.035)
        rod(c, p, ink(), (a.x, a.y, 0.045), (b.x, b.y, 0.045), r=0.012, verts=6)
    at = centre(0.76)
    pin = _empty(c, p, "pin", loc=(at.x, at.y, 0.04))
    cone(c, pin, accent(), 0.0, 0.2, 0.5, loc=(0, 0, 0.25), verts=40)
    ball(c, pin, accent(), 0.2, loc=(0, 0, 0.52))
    cyl(c, pin, paper(), 0.075, 0.42, loc=(0, 0, 0.54), rot=(90, 0, 30), verts=32)
    cyl(c, p, paper(), 0.16, 0.012, loc=(at.x, at.y, 0.046), verts=40)          # its footprint on the path
    tuft(c, p, -1.2, 0.55, seed=1)
    tuft(c, p, 1.5, -0.55, seed=2)
    _bound(c, p, (-2.5, -0.7, 0))
    _bound(c, p, (2.5, 0.7, 1.4))
    for f, z in ((1, 1.1), (4, 1.1), (10, 0.04), (13, 0.16), (16, 0.04), (18, 0.07), (20, 0.04)):
        _key(pin, "location", f, (at.x, at.y, z))


def scene_reset(c, p):
    """A cable runs in from the left; the plug pushes home and a lime glow pops at the join."""
    catcher(c, p)
    sock = _empty(c, p, "socket", loc=(1.5, 0.35, 0), rot=(0, 0, -78))
    sock.scale = (1.3, 1.3, 1.3)
    M._socket(c, sock)
    dp = _empty(c, sock, "dplug", loc=(0, 0.08, 0.58))
    box(c, dp, paper(), (0.42, 0.38, 0.42), loc=(0, 0, 0), bevel=0.06)
    # the cable: drops from the plug to the ground, then runs away to the left along the page (it slides with the plug)
    _curve(c, dp, paper(), lambda t: (0.12 * math.sin(t * 2.0), -0.19 - 0.55 * t, -0.53 * t), r=0.05)
    _curve(c, dp, paper(), lambda t: (0.12 * math.sin(2.0) + 0.35 * math.sin(t * 4.2) * (1 - t),
                                      -0.74 - 3.4 * t, -0.53), r=0.05)
    glow = ring(c, sock, accent(), 0.33, 0.035, loc=(0, 0.27, 0.58), rot=(90, 0, 0))
    tuft(c, p, 2.4, 0.7, seed=1)
    _bound(c, p, (-2.5, -0.8, 0))
    _bound(c, p, (2.4, 1.0, 1.2))
    for f, y in ((1, -0.7), (10, 0.11), (12, 0.08)):
        _key(dp, "location", f, (0, y, 0.58))
    for f, k in ((1, 0.001), (11, 0.001), (15, 1.25), (18, 1.0)):
        _key(glow, "scale", f, (k, k, k))


def scene_paused(c, p):
    """The jigsaw: the last lime piece drops in and clicks into place."""
    catcher(c, p)
    holder = _empty(c, p, "jigsaw", loc=(1.05, 0.2, 0))
    holder.scale = (1.15, 1.15, 1.15)
    M.build_chapter_complete(c, holder)
    stones(c, p, arc((-2.3, -0.45), (-0.6, -0.1), 4, bend=0.16), r=0.2)
    tuft(c, p, -1.5, 0.2, seed=1)
    _bound(c, p, (-2.5, -0.8, 0))
    _bound(c, p, (2.95, 0.9, 1.0))                     # room on the right for the lime piece's fall


# slot -> (builder, elevation, azimuth, keyframe span to sample FRAMES from)
SCENES = {
    "login": (scene_login, 22, -18, 20),
    "invite": (scene_invite, 22, -18, 20),
    "educator": (scene_educator, 18, -16, 20),
    "forgot": (scene_forgot, 30, -14, 20),
    "reset": (scene_reset, 20, -18, 18),
    "paused": (scene_paused, 34, -16, 19),
}


# ---------------------------------------------------------------- render
def _tint_shadows(px):
    """The shadow catcher writes black at partial alpha; recolour it ink-green so it sits warmly on the page.
    Object pixels are light paper/lime and ink lines are green, so only near-black pixels are shadow."""
    import numpy as np
    rgb = px[..., :3]
    dark = rgb.max(axis=2) < 0.06
    for i, v in enumerate(SHADOW):
        rgb[..., i] = np.where(dark, v, rgb[..., i])
    return px


def render_scene(sc, folder, slot, span):
    import numpy as np
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_depth = "16"
    picks = [span] if STILL else [round(1 + i * (span - 1) / (FRAMES - 1)) for i in range(FRAMES)]
    strip = []
    for f in picks:
        sc.frame_set(f)
        path = os.path.join(bpy.app.tempdir, f"auth_{slot}_{f:03d}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        px, w, h = M._pixels(path)
        strip.append(_tint_shadows(px))
        os.remove(path)
    if not STILL:
        # a grid, not a strip: phones' GPUs cap one image at 4096 px a side (cols in authArt.ts; check-render-budget.mjs)
        n = len(strip)
        rows_n = -(-n // (4096 // w))
        cols = -(-n // rows_n)
        blank = np.zeros_like(strip[0])
        rows = [strip[i:i + cols] + [blank] * (cols - len(strip[i:i + cols])) for i in range(0, n, cols)]
        # Blender's pixels run bottom-up, so the first row of frames goes last
        sheet = np.concatenate([np.concatenate(r, axis=1) for r in rows][::-1], axis=0)
        M._save_raw(sheet, w * cols, h * len(rows), os.path.join(folder, f"{slot}-sprite.webp"), quality=82)
        print(f"[auth] {slot}-sprite: {n} frames, cols {cols}")
        # the first frame on its own: the page shows it at once (it is small) while the strip loads, then plays on
        M._save_raw(strip[0], w, h, os.path.join(folder, f"{slot}-start.webp"))
    M._save_raw(strip[-1], w, h, os.path.join(folder, f"{slot}.webp"))
    print(f"[auth] rendered {folder}/{slot} ({len(strip)} frame{'s' if len(strip) > 1 else ''})")


def main():
    sc = M.reset_scene()
    sc.cycles.samples = M.SAMPLES
    key = bpy.data.objects["key"].data
    key.size, key.energy = 2.6, 1350
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.62
    os.makedirs(OUT, exist_ok=True)
    for slot, (fn, el, az, span) in SCENES.items():
        if ONLY and slot not in ONLY:
            continue
        for coll in list(bpy.data.collections):
            coll.hide_render = True
        coll = bpy.data.collections.new(f"auth:{slot}")
        sc.collection.children.link(coll)
        root = bpy.data.objects.new(f"{slot}_root", None)
        coll.objects.link(root)
        fn(coll, root)
        M.normalise(coll, root)
        M.AZIMUTH = az
        sc.frame_set(span)                       # frame the settled scene (where everything ends up)
        M.frame(sc, coll, SIZE, el, 0.04, 1.25)
        render_scene(sc, OUT, slot, span)


if __name__ == "__main__":
    main()
