"""Re-lays a shipped sprite (a strip or a grid of frames) into a grid no wider or taller than --max px (default 4096),
in place. Frames, their order and their size stay the same; only the layout changes, so the page needs the new
`cols` (and `rows`) this prints. Empty cells at the end stay transparent.

Why: phones' GPUs cap a single image at 4096-8192 px a side, and a 16000 px strip falls back to slow paths there
(see scripts/check-render-budget.mjs, which fails the tests on any WebP over the limit). Needs Pillow:

    python3 scripts/repack-sprite.py --in public/auth/login-sprite.webp --frames 20 [--cols 20] [--max 4096] \\
        [--quality 86] [--alpha 100] [--out other.webp]

--cols is the layout it has now (default: --frames, a single strip).
"""

import math
import os
import sys

from PIL import Image

argv = sys.argv[1:]


def _arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


SRC = _arg("--in")
OUT = _arg("--out", SRC)
FRAMES = int(_arg("--frames"))
COLS_IN = int(_arg("--cols", str(FRAMES)))
MAX = int(_arg("--max", "4096"))
QUALITY = int(_arg("--quality", "86"))
ALPHA = int(_arg("--alpha", "100"))

sheet = Image.open(SRC).convert("RGBA")
rows_in = math.ceil(FRAMES / COLS_IN)
if sheet.width % COLS_IN or sheet.height % rows_in:
    sys.exit(f"[repack] {SRC}: {sheet.width}x{sheet.height} doesn't split into {COLS_IN}x{rows_in} cells")
w, h = sheet.width // COLS_IN, sheet.height // rows_in
frames = [sheet.crop(((i % COLS_IN) * w, (i // COLS_IN) * h, (i % COLS_IN + 1) * w, (i // COLS_IN + 1) * h))
          for i in range(FRAMES)]

# As many columns as fit, then as few as still give that many rows (fewest empty cells).
cols = max(1, min(FRAMES, MAX // w))
rows = math.ceil(FRAMES / cols)
cols = math.ceil(FRAMES / rows)
if rows * h > MAX:
    sys.exit(f"[repack] {SRC}: {FRAMES} frames of {w}x{h} don't fit in {MAX}x{MAX}; scale the frames down first")

grid = Image.new("RGBA", (w * cols, h * rows), (0, 0, 0, 0))
for i, f in enumerate(frames):
    grid.paste(f, ((i % cols) * w, (i // cols) * h))
before = os.path.getsize(SRC)
grid.save(OUT, "WEBP", quality=QUALITY, alpha_quality=ALPHA, method=6)
print(f"[repack] {OUT}: {FRAMES} frames {w}x{h}, {COLS_IN}x{rows_in} -> cols {cols} rows {rows} "
      f"({grid.width}x{grid.height})  {before / 1e3:.0f} KB -> {os.path.getsize(OUT) / 1e3:.0f} KB")
