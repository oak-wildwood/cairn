"""Draw the Unblended mark and emit every raster the app and the OS use.

Run from the repo root:  python3 tools/make-logo.py     (needs pillow + numpy)

The mark is geometry, so this script is its master: one gold sun (Self) and
three parts at different depths of blending. There is no source image to key.

Writes public/logo-192.png, public/logo-96.png  transparent, the in-app mark
       public/icon-512.png, favicon-32x32.png, favicon-16x16.png
                                                night-sky tile, rounded corners
       public/apple-touch-icon.png              the same tile, opaque and square

See tools/README.md for why each choice is the way it is.
"""
import math

import numpy as np
from PIL import Image

# Colours. The three part fills are theme.ts's role accents. GOLD is not a
# theme.ts value: it sits between Self's stroke (#E8C98C) and its glow
# highlight (#F6E7C4), chosen so a filled disc reads as a sun rather than a
# ring. The overlap tints and the tile gradient also exist only in the mark.
# TINT has an entry per role so any part can cross the sun; in the current
# geometry the manager part is clear of it, so only two tints show.
GOLD = (0xF0, 0xD9, 0xA8)
MANAGER = (0x8F, 0xA3, 0xE3)
FIREFIGHTER = (0xE3, 0x8F, 0x6B)
EXILE = (0xD9, 0xA0, 0xC9)
TINT = {FIREFIGHTER: (0xED, 0xA7, 0x7F), EXILE: (0xE8, 0xAF, 0xC0), MANAGER: (0xCB, 0xD5, 0xF7)}
TILE_STOPS = [(0.0, (0x26, 0x2C, 0x42)), (0.6, (0x17, 0x1A, 0x28)), (1.0, (0x0E, 0x10, 0x19))]

SUN = (60.0, 60.0, 30.0)  # cx, cy, r on a 120-unit grid


def polar(bearing, dist):
    """0 degrees = north, clockwise, like the diagram's own bearings."""
    a = math.radians(bearing)
    return SUN[0] + dist * math.sin(a), SUN[1] - dist * math.cos(a)


def parts(small):
    """(colour, cx, cy, r). `small` is the cut for 32px and below: the two
    little parts grow and the free part's gap widens, or they vanish."""
    if small:
        return [(MANAGER, *polar(300, 52), 15.0), (FIREFIGHTER, *polar(78, 30), 12.0),
                (EXILE, *polar(205, 23), 14.0)]
    return [(MANAGER, *polar(300, 50), 15.0), (FIREFIGHTER, *polar(78, 30), 10.0),
            (EXILE, *polar(205, 23), 13.0)]


def frame(small):
    """Square window on the grid: the artwork's bounds plus 4% each side,
    nudged 2.5 units so the sun, not the bounding box, sits near centre."""
    cs = [SUN] + [(x, y, r) for _, x, y, r in parts(small)]
    x0 = min(x - r for x, y, r in cs); x1 = max(x + r for x, y, r in cs)
    y0 = min(y - r for x, y, r in cs); y1 = max(y + r for x, y, r in cs)
    side = max(x1 - x0, y1 - y0) * 1.08
    return (x0 + x1) / 2 + 2.5 - side / 2, (y0 + y1) / 2 - side / 2, side


SS = 4  # supersampling factor; coverage is averaged down with BOX


def draw_mark(px, small):
    """RGBA float array, px by px, straight alpha, mark filling the frame."""
    n = px * SS
    fx, fy, side = frame(small)
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    gx = fx + (xs + 0.5) * side / n
    gy = fy + (ys + 0.5) * side / n

    def inside(cx, cy, r):
        return (gx - cx) ** 2 + (gy - cy) ** 2 <= r * r

    rgb = np.zeros((n, n, 3), dtype=np.float32)
    alpha = np.zeros((n, n), dtype=np.float32)
    sun = inside(*SUN)
    for colour, cx, cy, r in parts(small):
        m = inside(cx, cy, r)
        rgb[m] = colour; alpha[m] = 1.0
    rgb[sun] = GOLD; alpha[sun] = 1.0
    for colour, cx, cy, r in parts(small):
        rgb[inside(cx, cy, r) & sun] = TINT[colour]

    # Premultiply, then area-average: no fringe, and no ringing on hard edges.
    pre = np.dstack([rgb * alpha[..., None], alpha * 255.0])
    pre = pre.reshape(px, SS, px, SS, 4).mean(axis=(1, 3))
    a = pre[..., 3:4] / 255.0
    out = np.divide(pre[..., :3], a, out=np.zeros_like(pre[..., :3]), where=a > 0.003)
    return np.dstack([out, pre[..., 3]])


def draw_tile(px):
    """Opaque RGB float array: the night-sky tile, square."""
    ys, xs = np.mgrid[0:px, 0:px].astype(np.float32)
    d = np.hypot((xs + 0.5) / px - 0.5, (ys + 0.5) / px - 0.35) / 0.9
    out = np.zeros((px, px, 3), dtype=np.float32)
    for (o0, c0), (o1, c1) in zip(TILE_STOPS, TILE_STOPS[1:]):
        t = np.clip((d - o0) / (o1 - o0), 0, 1)[..., None]
        seg = (d >= o0)[..., None]
        out = np.where(seg, np.array(c0) * (1 - t) + np.array(c1) * t, out)
    return out


def save(arr, path):
    Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8)).save(path, optimize=True)
    print(f"  {path} {arr.shape[1]}x{arr.shape[0]}")


def emit_mark(px, path):
    save(draw_mark(px, small=px <= 32), path)


def corner_alpha(px, radius=0.225):
    """Coverage of a rounded square, supersampled like the mark."""
    n = px * SS
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    r = radius * n
    dx = np.maximum(np.abs(xs + 0.5 - n / 2) - (n / 2 - r), 0)
    dy = np.maximum(np.abs(ys + 0.5 - n / 2) - (n / 2 - r), 0)
    inside = (dx * dx + dy * dy <= r * r).astype(np.float32)
    return inside.reshape(px, SS, px, SS).mean(axis=(1, 3)) * 255.0


def emit_tile(px, path, fill=0.74, rounded=True):
    """Mark composited on the tile at `fill` of its width. `rounded` cuts the
    corners to transparency; the Apple icon must stay a full opaque square."""
    tile = draw_tile(px)
    m = max(1, round(px * fill))
    mark = draw_mark(m, small=px <= 32)
    o = (px - m) // 2
    a = mark[..., 3:4] / 255.0
    tile[o:o + m, o:o + m] = mark[..., :3] * a + tile[o:o + m, o:o + m] * (1 - a)
    save(np.dstack([tile, corner_alpha(px)]) if rounded else tile, path)


emit_mark(192, "public/logo-192.png")
emit_mark(96, "public/logo-96.png")
emit_tile(512, "public/icon-512.png")
emit_tile(180, "public/apple-touch-icon.png", rounded=False)
emit_tile(32, "public/favicon-32x32.png", fill=0.86)
emit_tile(16, "public/favicon-16x16.png", fill=0.9)

chk = np.asarray(Image.open("public/logo-96.png"), dtype=np.float32)
edge = np.concatenate([chk[0, :, 3], chk[-1, :, 3], chk[:, 0, 3], chk[:, -1, 3]])
print(f"96px border alpha max={edge.max():.0f} (0 = artwork clears the frame)")
