"""Renders the Student portal's badge emblems: four families, three tiers each, in the live paper-and-ink craft style.

Each family has its own silhouette and emblem, so a badge reads at a glance even greyed out:

    mastery    round medallion, a star            (skills and chapters taken to Got it / Strong)
    grit       shield, a lightning bolt           (mix-ups cleared, faded skills brought back, not giving up)
    habit      hexagon, a flame                   (streaks, weekly rhythm, next moves finished)
    explorer   octagon, a compass rose            (new subjects, reading along, asking good questions)

The tier is the metal of the body (bronze, silver, gold) and the number of studs above the emblem (1, 2, 3). The
lime accent is the ribbon hanging below. Output: public/student/badges/badge-<family>-<tier>-{base,accent}.webp,
cropped square to 320px, transparent. Imports the palette, primitives and render passes from
render-student-moments.py (via render-student-reasons.py, for its crop helpers); neither file is changed.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \\
        -P scripts/render-student-badges.py -- [--only badge-grit-gold] [--samples 48] [--out DIR]
"""

import importlib.util
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("reasons", os.path.join(HERE, "render-student-reasons.py"))
R = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(R)
M = R.M

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def _arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


ONLY = set(filter(None, (_arg("--only", "") or "").split(",")))
OUT = os.path.abspath(_arg("--out", os.path.join(M.ROOT, "public", "student", "badges")))

M.PALETTE.update({
    "bronze": "#C98A4B",
    "silver_b": "#C9CDD6",
    "teal_b": "#3BA99C",
    "cream_b": "#FBF6EA",
})
TIERS = {"bronze": ("bronze", 1), "silver": ("silver_b", 2), "gold": ("logo_gold", 3)}
FAMILY_INNER = {"mastery": "dome", "grit": "ember", "habit": "sky", "explorer": "teal_b"}
mat, accent, slab, ball = M.mat, M.accent, M.slab, M.ball


def _circle(r, n=48, rot=90):
    return [(r * math.cos(math.radians(rot + 360 * i / n)), r * math.sin(math.radians(rot + 360 * i / n))) for i in range(n)]


def _shield(s=1.0):
    pts = [(-0.86 * s, 0.78 * s), (0.86 * s, 0.78 * s), (0.86 * s, 0.05 * s)]
    for i in range(1, 13):                                   # right side curving down to the point
        t = i / 12
        pts.append(((0.86 * (1 - t) ** 1.3) * s, (0.05 - 1.08 * math.sin(t * math.pi / 2)) * s))
    for i in range(11, 0, -1):                               # and back up the left
        t = i / 12
        pts.append((-(0.86 * (1 - t) ** 1.3) * s, (0.05 - 1.08 * math.sin(t * math.pi / 2)) * s))
    pts.append((-0.86 * s, 0.05 * s))
    return pts


SHAPES = {
    "mastery": lambda s: _circle(s),
    "grit": _shield,
    "habit": lambda s: _circle(s, 6, 90),
    "explorer": lambda s: _circle(s, 8, 22.5),
}


def _star(n, r_out, r_in, rot=90):
    return [((r_out if i % 2 == 0 else r_in) * math.cos(math.radians(rot + 180 * i / n)),
             (r_out if i % 2 == 0 else r_in) * math.sin(math.radians(rot + 180 * i / n))) for i in range(2 * n)]


def _flame():
    """A flame with a side tongue, tip leaning left."""
    return [(0.0, -0.5), (0.18, -0.47), (0.31, -0.36), (0.38, -0.18), (0.37, 0.02), (0.31, 0.17), (0.36, 0.36),
            (0.22, 0.25), (0.12, 0.35), (0.03, 0.64), (-0.13, 0.41), (-0.27, 0.21), (-0.36, 0.0), (-0.37, -0.2),
            (-0.3, -0.37), (-0.17, -0.47)]


def _core():
    return [(x * 0.48, y * 0.48 - 0.24) for x, y in _flame()]


EMBLEMS = {
    "mastery": [_star(5, 0.48, 0.21)],
    "grit": [[(0.1, 0.52), (-0.26, -0.02), (0.0, -0.02), (-0.12, -0.56), (0.28, 0.06), (0.02, 0.06)]],
    "habit": [_flame()],  # the core is added in build_badge
    "explorer": [_star(4, 0.6, 0.14, 90), _star(4, 0.36, 0.09, 45)],
}


def build_badge(family, tier):
    metal, studs = TIERS[tier]

    def b(c, p, move=False):
        tilt = M._empty(c, p, "tilt", rot=(0, 0, -26))
        # the ribbon: two lime tails hanging behind and below the body
        for s in (-1, 1):
            slab(c, tilt, accent(), [(-0.21, 0.0), (0.21, 0.0), (0.21, -1.2), (0.0, -1.02), (-0.21, -1.2)], 0.04,
                 loc=(0.24 * s, 0.13, -0.2), rot=(90, 22 * s, 0), bevel=0.008)
        # the body in the tier's metal, a family-colour field set into it, the paper emblem raised on that
        slab(c, tilt, mat(metal, rough=0.45), SHAPES[family](1.0), 0.18, loc=(0, 0.09, 0), rot=(90, 0, 0), bevel=0.035)
        slab(c, tilt, mat(FAMILY_INNER[family]), SHAPES[family](0.8), 0.05, loc=(0, -0.08, 0), rot=(90, 0, 0), bevel=0.012)
        for k, pts in enumerate(EMBLEMS[family]):           # a second shape sits just behind the first
            slab(c, tilt, mat("cream_b"), [(x * 1.05, y * 1.05 - 0.04) for x, y in pts], 0.06, loc=(0, -0.13 + 0.03 * k, 0), rot=(90, 0, 0), bevel=0.01)
        if family == "habit":                                # the flame's warm core
            slab(c, tilt, mat("ember"), [(x * 1.05, y * 1.05 - 0.04) for x, y in _core()], 0.05, loc=(0, -0.19, 0), rot=(90, 0, 0), bevel=0.008)
        # the tier: 1 to 3 metal studs above the emblem
        for i in range(studs):
            x = (i - (studs - 1) / 2) * 0.17
            ball(c, tilt, mat(metal, rough=0.45), 0.055, loc=(x, -0.11, 0.6), scale=(1, 0.6, 1))
    return b


JOBS = {f"badge-{f}-{t}": build_badge(f, t) for f in SHAPES for t in TIERS}


def main():
    sc = M.reset_scene()
    os.makedirs(OUT, exist_ok=True)
    for slot, fn in JOBS.items():
        if ONLY and slot not in ONLY:
            continue
        for coll in list(sc.collection.children):
            coll.hide_render = True
        coll = R._build(sc, slot, fn, False)
        sc.frame_set(1)
        M.frame(sc, coll, (512, 512), 16, 0.08, 1.5)
        M.render_split(sc, coll, OUT, slot)
        R.crop_split(OUT, slot, 320)
        coll.hide_render = True


if __name__ == "__main__":
    main()
