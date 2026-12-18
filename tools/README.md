# tools/

One-off asset scripts. Nothing here runs as part of the build — these exist so the
assets in `public/` can be re-cut later without re-deriving how they were made.

## The icon

The Unblended mark is a gold sun (Self) with three parts at different depths of
blending: a rose part mostly inside the sun, an orange part crossing its edge, and a
blue part that has stepped free. It is pure geometry — four circles and two overlap
tints — so `make-logo.py` *is* the master. There is no source image.

### Files

| File | What it is |
| --- | --- |
| `public/logo-96.png`, `logo-192.png` | Transparent mark, used in-app (`src/App.svelte`) |
| `public/favicon-16x16.png`, `favicon-32x32.png`, `icon-512.png` | Mark on the night-sky tile, corners rounded to transparency |
| `public/apple-touch-icon.png` | The same tile, opaque and square |

### Regenerating

```sh
python3 tools/make-logo.py     # from the repo root; needs pillow + numpy
```

It rewrites every file above, and running it twice gives the same bytes. To change
the mark, change the geometry or colours at the top of the script and re-run it;
never edit the PNGs.

### Why each choice is the way it is

- **The three part fills are `theme.ts`'s role accents,** so the parts in the mark
  and on the diagram cannot drift apart in colour. The sun's gold, `#F0D9A8`, is
  not a `theme.ts` value: it sits between Self's stroke and its glow highlight,
  because the diagram draws Self as a gold ring and the mark needs a filled disc.
  The overlap tints and the tile gradient also exist only in the mark. There is a
  tint for each role, but only the rose and orange parts cross the sun today.
- **An overlap is warmer and slightly deeper than the gold.** A lighter tint was tried
  first and read as an opaque disc sitting on the sun rather than a part blending into
  it; at near-equal lightness the overlap also vanishes for red-green colour-blind
  viewers.
- **No part sits wholly inside the sun.** A circle inside a circle reads as an olive.
  The most blended part still breaks the sun's edge.
- **The blue part keeps a clear gap** (5 units on the 120 grid). A smaller gap lands
  under half a pixel at tab-icon sizes and flickers between touching and not.
- **The orange part sits on the right rim, below the blue part's height.** Level with
  it, the two read as ears and the rose part as a tongue.
- **32 px and below use a second cut** in which the two small parts grow and the gap
  widens. At 16 px the full-size orange part is about one pixel across.
- **The frame is nudged 2.5 units** so the sun, which carries the visual weight, sits
  near the centre rather than the bounding box doing so.
- **Coverage is supersampled 4x and area-averaged, premultiplied.** Circle edges stay
  smooth with no ringing and no dark fringe.
- **`apple-touch-icon.png` is opaque and square.** iOS composites transparency to solid
  black and applies its own corner mask. The other tiles round their own corners,
  because browsers show them as-is.
