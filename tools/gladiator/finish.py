"""From render passes to a sprite: ink between and around the shapes, the team's hot rim, clean edges."""

import numpy as np

INK = np.array((.082, .031, .055))


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c > .0031308, 1.055 * c ** (1 / 2.4) - .055, c * 12.92)


def shift(a, dx, dy):
    out = np.zeros_like(a)
    h, w = a.shape[:2]
    out[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = a[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    return out


def spread(mask, radius):
    """Grow a mask by a round brush. Rings of stamps are enough, as the masks are wider than the gaps."""
    out = mask.copy()
    r = radius
    while r > .4:
        count = 8 if r < 3 else 16
        for i in range(count):
            a = i / count * 2 * np.pi
            out = np.maximum(out, shift(mask, round(np.cos(a) * r), round(np.sin(a) * r)))
        r *= .5
    return out


def inked(passes, density, line=1.):
    """What a picture has whatever the team: its cover, ink, shaded and lit edges. Most of the work, so do it once for both."""
    color, depth, normal, tag = passes['color'], passes['depth'], passes['normal'], passes['ink']
    alpha = np.clip(color[:, :, 3], 0, 1)
    solid = alpha > .5
    depth = np.where(solid, depth, 40)

    # Ink where one shape passes in front of another, where pieces meet, and in hard creases.
    lines = np.zeros_like(alpha)
    for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1)):
        a, b = shift(depth, dx, dy), shift(depth, -dx, -dy)
        # The nearer surface keeps its edge; a steep plain slope is not a step.
        step = np.maximum(np.maximum(a, b) - depth, 0) - np.abs(np.minimum(a, b) - depth) * 1.5
        lines = np.maximum(lines, np.clip((step - .045) / .05, 0, 1))
        other = shift(tag[:, :, 0], dx, dy)
        lines = np.maximum(lines, ((np.abs(other - tag[:, :, 0]) > .02) & solid) * .55)
        turn = (normal * shift(normal, dx, dy)).sum(2)
        lines = np.maximum(lines, np.clip((.35 - turn) / .5, 0, 1) * .6 * solid)
    lines *= np.clip(tag[:, :, 1], 0, 1)
    lines = spread(lines, density * .0055 * line) * solid
    d = max(1, round(density * .030))
    edge = np.clip(alpha - shift(alpha, d, round(d * .55)), 0, 1) * solid
    d = max(1, round(density * .06))
    away = np.clip(alpha - shift(alpha, -d, -d), 0, 1) * solid
    paint = srgb(color[:, :, :3] / np.maximum(alpha, 1e-4)[:, :, None])
    return paint, alpha, lines, edge, away, spread(alpha, density * .028)


def sprite(passes, density, scale=2, line=1., blue=False, drawn=None):
    """`density` is pixels per unit in the passes; the picture comes back `scale` times smaller, as sRGB with alpha.
    `drawn` is what inked() gave for the same passes, for whoever needs both teams."""
    rim = (.42, .74, 1) if blue else (1, .604, .353)
    paint, alpha, lines, edge, away, around = drawn or inked(passes, density, line)
    if blue:
        r, g, b = np.moveaxis(paint, 2, 0)
        paint = paint + (np.dstack([b * .7, g + (r - g) * .38, r]) - paint) * np.clip(passes['ink'][:, :, 2:3], 0, 1)
    paint = paint * (1 - lines[:, :, None]) + INK * lines[:, :, None]

    # Heavy shade on the lower right, a hot rim on the lit edge, as the painted fighters have.
    lum = .55 + .45 * paint.max(2)
    paint = paint * (1 - .80 * edge[:, :, None]) + np.array(rim) * lum[:, :, None] * .80 * edge[:, :, None]
    paint = paint * (1 - away[:, :, None] * np.array((.42, .50, .34)))

    out = np.dstack([paint * alpha[:, :, None] + INK * (around - alpha).clip(0)[:, :, None], np.maximum(alpha, around)])
    # A glow spills over the ink round it.
    h, w = (n // scale * scale for n in out.shape[:2])
    out = out[:h, :w].reshape(h // scale, scale, w // scale, scale, 4).mean((1, 3))
    rgb = out[:, :, :3] / np.maximum(out[:, :, 3:], 1e-4)
    return (np.dstack([np.clip(rgb, 0, 1), out[:, :, 3]]) * 255 + .5).astype(np.uint8)


def save(path, pixels, quality=None):
    import OpenImageIO as oiio
    h, w, c = pixels.shape
    spec = oiio.ImageSpec(w, h, c, 'uint8')
    # Straight alpha in, straight alpha out.
    spec.attribute('oiio:UnassociatedAlpha', 1)
    if quality:
        spec.attribute('compression', f'webp:{quality}')
        # Its usual setting takes sixty times as long to save one part in sixteen.
        spec.attribute('webp:method', 4)
    out = oiio.ImageOutput.create(str(path))
    if not out or not out.open(str(path), spec) or not out.write_image(pixels) or not out.close():
        raise RuntimeError(f'{path} could not be written: {oiio.geterror()}')
