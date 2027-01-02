"""Paints the showcase's arena over Blender's passes: flagstones, brass, cracks, lava, warm light and ink."""

import numpy as np

import arena_build as at
from arena_noise import cells, fbm2, fbm3, noise2, smoothstep
from finish import shift, spread
from studio import K, Z

INK = np.array((.060, .028, .045), np.float32)
KEY = np.array((-.62, -.60, .78)) / np.linalg.norm((.62, .60, .78))     # toward the light
FIRE = np.array((1., .43, .13), np.float32)
LAVA_STOPS = (0, .08, .20, .34, .50, .66, .82, 1.)
LAVA_TONES = np.array(((.070, .028, .040), (.150, .052, .052), (.235, .066, .054), (.440, .078, .040), (.640, .142, .036), (.835, .270, .048), (.970, .480, .110), (1, .780, .340)), np.float32)
TILE = 10.             # floor units that lava.webp covers
CRACKS, HEADS = at.cracks()
GRATES = at.GRATES
gate = False
FALLS = []


def mix(a, b, t):
    t = np.asarray(t)
    return a + (np.asarray(b, np.float32) - a) * (t[..., None] if t.ndim == a.ndim - 1 else t)


def embers(u, v, period=5):
    """A bed of coals: small dark crusts between bright veins, how hot from 0 to 1."""
    wu, wv = u + (fbm2(u * 2, v * 2, 2, period * 2) - .5) * .85, v + (fbm2(u * 2 + 9, v * 2 + 4, 2, period * 2) - .5) * .85
    number, edge, *_ = cells(wu, wv, .95, period, 3)
    _, small, *_ = cells(wu * 3, wv * 3, .95, period * 3, 5)
    n = fbm2(u * 2 + 3, v * 2 + 7, 3, period * 2)
    # Now a thread between two crusts, now an open pool.
    vein = 1 - smoothstep(.0, .05 + .75 * np.clip(n - .28, 0, 1), edge)
    thin = (1 - smoothstep(0, .16, small)) * smoothstep(.46, .66, n) * .34
    pool = smoothstep(.55, .72, n + (number - .5) * .16)
    heat = np.maximum(np.maximum(vein * (.36 + .80 * n), thin), pool * (.52 + .40 * vein))
    # Crusts are not black: they glow dully, and are streaked.
    return np.clip(heat + .22 * smoothstep(.30, .62, n) * (1 - vein) + .05, 0, 1)


def lava(u, v, period=4):
    """How hot the lava is, 0 to 1: broad bodies of orange and red, long streaks along `u`, and a few crusts of very
    different sizes, outlined in ink and bright along one edge. Repeats after `period` in both directions."""
    a, b = fbm2(u + 3, v + 1, 2, period) - .5, fbm2(u + 1.5, v + 2.5, 2, period) - .5
    wu, wv = u + a * 1.5, v + b * 1.3
    fine = fbm2(u * 4, v * 4, 3, period * 4) - .5
    heat = .47 + (fbm2(wu + 5, wv * 2 + 3, 2, period) - .5) * .95
    # Streaks follow the level lines of a stretched pattern, so they run long, split and close.
    g = noise2(wu + 9 + a, wv * 4 + b * 3, period)
    some = smoothstep(.40, .62, noise2(wu + 13, wv * 2 + 5, period))
    heat = heat - .17 * smoothstep(.060, .020, np.abs(g - .42)) * some + .15 * smoothstep(.045, .012, np.abs(g - .60)) * (1 - some)

    def crust(heat, scale, share, slim, wide):
        number, edge, ex, ey = cells(wu * scale + fine * .10, wv * scale * 1. + fine * .10, .98, period * scale, 3 + scale)
        gap = slim + (wide - slim) * np.mod(number * 17.3, 1)
        d = (edge + fine * .16 - gap) / scale
        there = number > 1 - share
        top = .085 + .13 * smoothstep(-.10, .16, fine) + .05 * smoothstep(.02, .0, np.abs(noise2(u * 7, v * 7, period * 7) - .5))
        hot = np.where(ey * .8 + ex * .4 > .05, .92, .60)
        lip = smoothstep(-.055, -.030, d) * there
        heat = np.where(there, np.maximum(heat, heat + (hot - heat) * lip), heat)
        heat = np.where(there & (d > -.012), 0, heat)
        return np.where(there & (d > .012), top, heat)

    heat = crust(heat, 1, .44, .12, .36)
    return np.clip(crust(heat, 3, .09, .12, .28), 0, 1)


def lava_color(heat):
    # Soft-edged flat tones, as if laid on with a brush.
    steps = 9.
    s = heat * steps
    flat = (np.floor(s) + smoothstep(.30, .70, s - np.floor(s))) / steps
    return np.stack([np.interp(flat, LAVA_STOPS, LAVA_TONES[:, c]) for c in range(3)], -1).astype(np.float32)


def flow(x, sy):
    """Which way the lava runs on the screen: down from the falls and round the pit on both sides."""
    a, b = 12.2, 6.6
    px, py = x / a, (sy - 1.2) / b
    r2 = np.maximum(px * px + py * py, 1.)
    # A stream round a post.
    u, v = -2 * px * py / r2 ** 2, 1 - (py * py - px * px) / r2 ** 2
    fx, fy = u * a / b, v
    fx = fx + (noise2(x * .3 + 5, sy * .3) - .5) * .7
    fy = fy + (noise2(x * .3, sy * .3 + 40) - .5) * .5
    long = np.sqrt(fx * fx + fy * fy)
    speed = np.clip(long, .25, 1.) * .55
    return fx / np.maximum(long, 1e-4) * speed, fy / np.maximum(long, 1e-4) * speed


def lake(x, y, sy):
    """The lake's own heat at a place on its surface, `TILE` floor units to a repeat of the page's picture."""
    slide = (fbm2(x * .10 + 7, y * .10, 2) - .5) * 1.6
    heat = lava(x * 4 / TILE + slide + .4, y * 4 / TILE + .6 + slide * .5, 64)
    wide = fbm2(x * .13 + 30, y * .13, 2) - .5
    return np.where(heat > .24, np.clip(heat + wide * .22, .26, 1), heat)


def segments(x, y, lines, reach=.45):
    """Distance past the edge of the nearest line, negative inside."""
    out = np.full(x.shape, 9., np.float32)
    for x0, y0, w0, x1, y1, w1 in lines:
        lo, hi = min(x0, x1) - reach, max(x0, x1) + reach
        m = (x > lo) & (x < hi) & (y > min(y0, y1) - reach) & (y < max(y0, y1) + reach)
        if not m.any():
            continue
        px, py = x[m] - x0, y[m] - y0
        dx, dy = x1 - x0, y1 - y0
        t = np.clip((px * dx + py * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        d = np.hypot(px - t * dx, py - t * dy) - (w0 + (w1 - w0) * t)
        out[m] = np.minimum(out[m], d)
    return out


def ellipse(x, y, a, b):
    """Roughly the distance past an ellipse, and how far round it a point is, by length."""
    r = np.sqrt((x / a) ** 2 + (y / b) ** 2) + 1e-6
    slope = np.sqrt((x / a ** 2) ** 2 + (y / b ** 2) ** 2) + 1e-6
    ring = at.Ring(a, b)
    angle = np.mod(np.arctan2(y / b, x / a), 2 * np.pi)
    return (r - 1) * r / slope, np.interp(angle, ring.t, ring.s).astype(np.float32), ring.length


def strokes(u, v, path):
    d = np.full(u.shape, 9., np.float32)
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        dx, dy = max(x0 - 0, 0) * 0 + (x1 - x0), y1 - y0
        t = np.clip(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.minimum(d, np.maximum(np.abs(u - x0 - t * dx), np.abs(v - y0 - t * dy)))
    return d


MEDALS = [(sx * 4.22, sy * 3.09, k) for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1)))]


def gate_inlay(x, y):
    """Two crossed bands and the four nested diamonds of the seal."""
    u, v = np.maximum(abs(x), abs(y)), np.minimum(abs(x), abs(y))
    d = (abs(x) + abs(y)) * .7071
    seal = np.minimum.reduce([abs(d - k) for k in (1.25, 1.38, 1.88, 2.04)])
    key = strokes(np.mod(u, .85) / .85 * 6, (v - .81) * 11,
                  [(0, 0), (5, 0), (5, 4), (1, 4), (1, 1.55), (3.4, 1.55), (3.4, 2.6)])
    edging = np.minimum(abs(v - 1.27), key / 11)
    rune = strokes(np.mod(u, 1.85), v, [(.12, 0), (.48, .55), (.9, .55), (.9, .22),
                                         (.65, .22), (.65, 0), (1.22, 0), (1.22, .45), (1.7, 0)])
    # A bronze sun with four spear points in the central lozenge.
    sun = abs(np.hypot(u, v) - .48)
    point = strokes(u, v, [(.58, .22), (1.39, 0), (.58, 0)])
    centre = np.minimum.reduce([sun, point, abs(d - .19)])
    seal = np.minimum(seal, np.where(d < 1.12, centre, 9.))
    # A second set of steps around the outside of the diamond.
    knot = strokes(u, v, [(2.58, .12), (2.18, .52), (1.94, .28), (2.10, .12)])
    seal = np.minimum(seal, knot)
    distance = np.where(d < 2.04, seal, np.minimum(edging, rune))
    return .047 - distance


def inlay(x, y):
    """The brass let into the floor: how deep inside it a point is, in floor units, below 0 outside."""
    out = np.full(x.shape, -9., np.float32)

    def add(d):
        np.maximum(out, d, out=out)

    d, s, length = ellipse(x, y, 5.70, 4.18)
    add(.045 - np.abs(d - .52))
    add(.035 - np.abs(d + .52))
    count = round(length / 1.16)
    cell = length / count
    u, v = np.mod(s, cell) / cell * 6.4, (d + .36) / .72 * 4.4
    key = strokes(u, v, [(-1, 0), (7.4, 0)])
    key = np.minimum(key, strokes(u, v, [(.55, 0), (.55, 4.4), (5.2, 4.4), (5.2, 1.65), (2.4, 1.65), (2.4, 2.9), (3.6, 2.9)]))
    add(np.where(np.abs(d) < .46, (.36 - key) * .165, -9))
    d2, *_ = ellipse(x, y, 2.75, 2.02)
    add(.045 - np.abs(d2))
    add(.022 - np.abs(d2 - .15))
    # The star in the middle, eight points, long and short, only as outlines and one filled half of each point.
    a = np.arctan2(y / .735, x)
    r = np.hypot(x, y / .735)
    for turn, long, wide in ((0, 2.45, .30), (np.pi / 4, 1.55, .30)):
        q = np.mod(a - turn + np.pi / 4, np.pi / 2) - np.pi / 4
        along, across = r * np.cos(q), r * np.sin(q)
        inside = (long - along) / long * wide * 1.0 - np.abs(across)
        inside = np.where(along < 0, -9, np.minimum(inside, along - np.abs(across) * 1.0 + .02))
        add(np.minimum(.030 - np.abs(inside - .03), np.where(r < .52, -9, 9)))
        add(np.where((across > 0) & (r > .52), inside - .10, -9))
    add(.035 - np.abs(r - .46))
    add(.14 - r)
    # Points outward from the key ring, and medallions between them.
    for px, py, tx, ty in ((6.28, 0, 1, 0), (-6.28, 0, -1, 0), (0, 4.72, 0, 1), (0, -4.72, 0, -1)):
        along, across = (x - px) * tx + (y - py) * ty, (x - px) * ty - (y - py) * tx
        inside = np.minimum((.62 - along) * .52 - np.abs(across), along)
        add(np.minimum(.030 - np.abs(inside - .03), 9))
        add(np.minimum(inside - .13, 9))
    for px, py, k in MEDALS:
        qx, qy = x - px, y - py
        r = np.hypot(qx, qy / .92)
        out[r < .92] = -9
        add(.05 - np.abs(r - .80))
        add(.022 - np.abs(r - .66))
        t = np.arctan2(qy / .92, qx)
        if k in (1, 2):      # a rose of four petals
            add(np.where(r < .60, .034 - np.abs(r - .56 * np.abs(np.cos(2 * t))) * .55, -9))
            add(.07 - r)
        else:          # a wheel of flames
            add(np.where(r < .55, .034 - np.abs(np.abs(np.mod(t + r * 1.6, np.pi / 3) - np.pi / 6) * r - .05), -9))
    return out


def grate(x, y, spec):
    """One barred opening: distances inside its frame, and its own coordinates."""
    gx, gy, w, h, turn = spec
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    # Turned in the picture's flattened space, so that all of them look equally square.
    px, py = x - gx, y - gy
    u, v = px * c + py * s, -px * s + py * c
    return w / 2 - np.abs(u), h / 2 - np.abs(v), u, v


def floor(x, y, glow):
    """The pit's floor by world position: color in sRGB, and how much of it glows by itself."""
    warp = .10
    wx, wy = x + (fbm2(x * 1.3, y * 1.3, 2) - .5) * warp * 4, y + (fbm2(x * 1.3 + 40, y * 1.3, 2) - .5) * warp * 4
    n1, n2 = fbm2(x * .55 + 3, y * .55 + 8, 3), fbm2(x * 3.1, y * 4.4 + 20, 3)
    d_ring, s, _ = ellipse(x, y, 5.70, 4.18)
    band = np.abs(d_ring) < .64 if not gate else np.minimum(abs(x), abs(y)) < 1.36
    number, edge, ex, ey = cells(wx / 1.62, wy / 1.55, .86, seed=1)
    edge = edge * 1.58
    # Under the key ring the stones are cut to fit it.
    long = 1.9
    k = np.floor(s / long)
    along = np.mod(s, long)
    e2 = np.minimum(np.minimum(along, long - along), .64 - np.abs(d_ring))
    if gate:
        k = np.floor(np.maximum(abs(x), abs(y)) / long)
        along = np.mod(np.maximum(abs(x), abs(y)), long)
        e2 = np.minimum(np.minimum(along, long - along), 1.36 - np.minimum(abs(x), abs(y)))
        d_ring = np.minimum(abs(x), abs(y)) - .72
    number = np.where(band, np.mod(k * .381, 1), number)
    edge = np.where(band, e2, np.minimum(edge, np.abs(np.abs(d_ring) - .64)))
    chip = smoothstep(.56, .74, n2) * .085
    joint = edge - .012 - chip
    # Each stone lies a little differently, and is brushed in two or three flat tones.
    tilt = (np.mod(number * 7.3, 1) - .5) * (x * 0 + wx - np.floor(wx)) * .10
    tone = 1 + (number - .5) * .26 + (n1 - .5) * .34 + tilt
    brush = fbm2(x * 1.9 + number * 40, y * 3.4, 3)
    tone = tone + .085 * smoothstep(.54, .57, brush) - .095 * smoothstep(.45, .42, brush) + .05 * smoothstep(.64, .66, brush)
    base = np.array((.216, .184, .196), np.float32)
    cool = np.array((.182, .182, .214), np.float32)
    color = mix(np.broadcast_to(base, (*x.shape, 3)).astype(np.float32), cool, smoothstep(.35, .7, noise2(x * .8 + 70, y * .8)) * .75) * tone[..., None]
    # Bevels: the edge toward the light catches it, the far one falls into shade.
    side = ex * -.62 + ey * .55
    side = np.where(band, np.where(along < long / 2, .5, -.5) * (e2 < .2), side)
    rim_ = smoothstep(.085, .045, joint) * smoothstep(-.005, .012, joint)
    color = color * (1 + rim_ * np.clip(side, -1, 1) * .62)[..., None]
    pit = fbm2(x * 9, y * 12, 2)
    color = color * (1 - .30 * smoothstep(.70, .76, pit))[..., None] * (1 + .16 * smoothstep(.27, .23, pit))[..., None]
    # Dry cracks: long ones that come and go, and hair lines.
    hx, hy = x + (fbm2(x * 2.2, y * 2.2, 3) - .5) * 1.1, y + (fbm2(x * 2.2 + 9, y * 2.2, 3) - .5) * 1.1
    _, c1, *_ = cells(hx / 2.7, hy / 2.7, .95, seed=2)
    c1 = c1 * 2.7
    show = smoothstep(.48, .66, fbm2(x * .7 + 11, y * .7 + 5, 2))
    crack = smoothstep(.030 * show + .004, .030 * show - .008, c1) * (show > .02)
    lip = smoothstep(.075, .04, c1) * show * (1 - crack)
    color = color * (1 + .22 * lip)[..., None]
    _, c2, *_ = cells(hx / .95 + 7, hy / .95, .95, seed=4)
    fine = smoothstep(.016, .004, c2) * smoothstep(.56, .70, fbm2(x * 1.1 + 31, y * 1.1, 2)) * .55
    ink = np.maximum(np.maximum(smoothstep(.014, -.006, joint), crack), fine)
    color = mix(color, INK, ink * .93)

    # Brass, worn away in places down to its bed.
    b = gate_inlay(x, y) if gate else inlay(x, y)
    worn = fbm2(x * 1.5 + 60, y * 1.5 + 12, 4)
    b = b - .035 * smoothstep(.50, .66, worn) - .014 * smoothstep(.5, .7, n2)
    gone = smoothstep(.60, .70, worn) * .8
    bed = smoothstep(-.050, -.028, b)
    color = mix(color, color * .42 + INK * .4, bed * .85)
    patina = fbm2(x * 2.6 + 5, y * 2.6, 3)
    brass = mix(np.broadcast_to(np.array((.430, .318, .168), np.float32), (*x.shape, 3)), np.array((.268, .212, .150)), smoothstep(.42, .62, patina))
    brass = mix(brass, np.array((.590, .455, .250)), smoothstep(.40, .34, patina) * .7)
    brass = brass * (.90 + .22 * smoothstep(.52, .56, brush))[..., None]
    color = mix(color, brass, smoothstep(-.012, .004, b) * (1 - gone))
    color = mix(color, INK, ink * bed * .55)

    if gate:
        # Light the inscriptions along the long axis and leave the central seal in brass.
        light = smoothstep(2.6, 3.2, abs(x)) * smoothstep(1.42, 1.27, abs(y))
        color = mix(color, (1., .73, .37), light * smoothstep(-.02, .014, b))
        glow += light * .6 * np.exp(np.minimum(0, b * 6))
    # The grates in their bronze frames.
    hot = np.zeros(x.shape, np.float32)
    for g, spec in enumerate(GRATES):
        du, dv, u, v = grate(x, y, spec)
        inside = np.minimum(du, dv)
        m = inside > -.12
        if not m.any():
            continue
        q, U, V, X, Y, F = inside[m], u[m], v[m], x[m], y[m], n2[m]
        c = color[m]
        c = mix(c, INK, smoothstep(-.10, -.01, q) * .75)
        frame = np.array((.345, .268, .170), np.float32) * (.80 + .45 * F[:, None])
        # The side of the frame that faces the light is the brighter one.
        lift = np.where(du[m] < dv[m], np.where(U < 0, 1.16, .84), np.where(V > 0, 1.20, .80))
        frame = frame * lift[:, None]
        frame = mix(frame, INK, np.maximum(smoothstep(.022, .008, np.abs(q - .115)), smoothstep(.03, .012, np.hypot(np.abs(np.abs(du[m] - .16)), dv[m] - .16) - .03)) * .8)
        c = mix(c, frame, smoothstep(0, .012, q))
        hole = q > .245
        deep = np.clip((q - .245) / .5, 0, 1)
        h = embers(X * .9 + g * 1.7, Y * .9 + g)
        under = lava_color(np.clip(h * .62 + .10, 0, .74) * (.45 + .55 * deep))
        # Bars, with their thickness below them and light on one side.
        step = .235
        bu, bv = np.abs(np.mod(U, step) - step / 2), np.abs(np.mod(V, step * 1.18) - step * .59)
        bv2 = np.abs(np.mod(V + .055, step * 1.18) - step * .59)
        bar = np.minimum(bu - .036, bv - .040)
        low = np.minimum(bu - .036, bv2 - .040)
        inner = mix(under, INK, smoothstep(.02, .0, low) * .88)
        metal = np.array((.235, .198, .200), np.float32) * (.85 + .5 * F[:, None])
        inner = mix(inner, INK, smoothstep(.022, .010, bar))
        inner = mix(inner, metal, smoothstep(.004, -.008, bar))
        inner = mix(inner, INK, smoothstep(.10, .0, q - .245)[:, None][:, 0] * .8)
        c = np.where(hole[:, None], inner, mix(c, INK, smoothstep(.03, .0, np.abs(q - .245)) * .9))
        color[m] = c
        hot[m] = np.maximum(hot[m], np.where(hole, .55 * smoothstep(.0, .03, bar) * (1 - .8 * smoothstep(.02, 0, low)), 0))

    # Glowing cracks: a dark burst lip, then heat. They stop at the frames of the grates.
    if not CRACKS:
        return color, hot, ink
    d = segments(x + (n2 - .5) * .10, y + (fbm2(x * 3.1 + 77, y * 3.1, 2) - .5) * .10, CRACKS)
    for spec in GRATES:
        du, dv, *_ = grate(x, y, spec)
        d = np.maximum(d, np.minimum(du, dv) + .10)
    color = mix(color, INK, smoothstep(.055, .018, d) * .92)
    heat = smoothstep(.010, -.050, d)
    color = mix(color, lava_color(.40 + .38 * heat), smoothstep(.010, -.006, d))
    halo = np.exp(-np.clip(d, 0, 9) / .16) * .34
    glow += halo
    hot = np.maximum(hot, smoothstep(.015, -.02, d) * .9)
    return color, hot, ink


def stone(p, n, paint, tone, hatch_at, sx, sy):
    """Hewn stone and rock: two shades, brushed, with hatching where the light gives out."""
    grain = fbm3(p * np.array((2.2, 2.2, 3.0)), 3)
    spots = fbm3(p * 9 + 4, 1)
    c = paint * (1 + .16 * smoothstep(.53, .56, grain) - .17 * smoothstep(.45, .42, grain))[..., None]
    c = c * (1 - .26 * smoothstep(.76, .84, spots))[..., None] * (1 + .15 * smoothstep(.20, .14, spots))[..., None]
    # Cracks through the block.
    q = p + (np.stack([fbm3(p * 2.1 + k * 11, 2) for k in range(3)], -1) - .5) * 1.0
    a, b = noise2(q[..., 0] * 1.5 + q[..., 2] * .8, q[..., 1] * 1.5 + q[..., 2] * 1.3), smoothstep(.48, .62, fbm3(p * 1.1 + 30, 1))
    c = mix(c, INK, smoothstep(.018, .004, np.abs(a - .5)) * b * .85)
    shade = c * np.array((.60, .50, .60), np.float32)
    deep = c * np.array((.36, .27, .36), np.float32)
    wobble = (grain - .5) * .22
    lit = smoothstep(.27, .33, tone + wobble)
    c2 = mix(mix(deep, shade, smoothstep(.10, .16, tone + wobble)), c, lit)
    c2 = c2 * (1 + .24 * smoothstep(.70, .76, tone + wobble))[..., None]
    line = np.abs(np.mod((sx + sy * .75) * 8.5 + (grain - .5) * 2.5, 1) - .5)
    dark = smoothstep(.34, .20, tone + wobble) * smoothstep(.02, .12, tone + wobble)
    return mix(c2, INK, smoothstep(.13, .07, line) * dark * smoothstep(.40, .56, hatch_at) * .42)


def paint(g, sx, sy, density, bowls, wide=1.):
    """One tile. `g` holds the passes, `sx` and `sy` the place of each pixel on the screen (y down)."""
    alpha, depth, normal, lit, ao = g['alpha'], g['depth'], g['normal'], g['lit'], g['ao']
    tag, kind, albedo, line = g['tag'], g['kind'], g['paint'], g['line']
    p = g['at']
    shape = sx.shape
    solid = alpha > .5
    color, hot, red = np.zeros((*shape, 3), np.float32), np.zeros(shape, np.float32), np.zeros(shape, np.float32)
    glow = np.zeros(shape, np.float32)

    # The lake lies wherever nothing stands.
    ly = (-sy - at.LAKE * Z) / K
    m = ~solid
    if m.any():
        heat = lake(sx[m], ly[m], sy[m])
        if gate:
            heat = .39 + .61 * heat
        color[m] = lava_color(heat) * .90
        red[m] = 1
    m = solid & (kind == at.FALL)
    if m.any():
        x, y, z = p[m].T
        mid, half, _ = at.valley(y)
        if gate:
            centres, widths, _ = zip(*FALLS)
            which = np.argmin(abs(x[:, None] - np.array(centres)), axis=1)
            mid, half = np.array(centres)[which], np.array(widths)[which]
        u = (x - mid) / half
        run = y * .55 + z * .25
        drop = smoothstep(.75, .35, normal[m][:, 2])
        q = u * half + (fbm2(x * .8, run * .9, 2) - .5) * 1.1
        strands = noise2(q * 1.5 + 3, run * .55)
        h = .50 + (strands - .5) * .85 + .16 * drop + .22 * smoothstep(.05, .015, np.abs(noise2(q * 2.1 + 9, run * .5) - .5))
        h = h - .22 * np.abs(u) ** 3
        color[m] = lava_color(np.clip(h, 0, 1)) * np.clip(1.02 - .03 * np.clip(y - 13, 0, 99), .55, .92)[:, None]
        red[m] = 1
        if gate:
            # A bright centre, dark folds, a thread of fresh lava along the curled edges.
            seam = noise2(q * 7.5, run * 1.7)
            h = .79 + .38 * (strands - .5) + .22 * (seam - .5) - .23 * np.minimum(1, abs(u)**3)
            h += .19 * smoothstep(.10, .01, abs(abs(u) - .88))
            color[m] = lava_color(np.clip(h, 0, 1))
            hot[m] = 1

    soft = np.clip(ao * 1.15, 0, 1)
    tone = lit * (.30 + .70 * smoothstep(.25, .85, soft))
    m = solid & (kind == at.FLOOR)
    if m.any():
        extra = np.zeros(int(m.sum()), np.float32)
        c, h, _ = floor(p[m][:, 0], p[m][:, 1], extra)
        # The rim throws a soft shade inward, and the whole floor is quieter toward the middle.
        q = np.sqrt((p[m][:, 0] / at.PIT[0]) ** 2 + (p[m][:, 1] / at.PIT[1]) ** 2)
        if gate:
            px, py = np.abs(p[m][:, :2]).T
            q = np.maximum(np.maximum(px / 10.7, py / 7.4), (px + py) / 13.5)
        dark = smoothstep(.50, .30, lit[m] * smoothstep(.2, .7, soft[m]))
        c = np.where((h > .3)[:, None], c, mix(c, c * np.array((.56, .47, .58)), dark * .85))
        c = c * (1 - .30 * smoothstep(.96, 1.03, q))[:, None]
        color[m], hot[m], glow[m] = c, h, extra
    m = solid & ((kind == at.STONE) | (kind == at.ROCK) | (kind == at.BONE))
    if m.any():
        # Rock over the lava is lit from the sides less than from above.
        color[m] = stone(p[m], normal[m], albedo[m], tone[m], fbm2(sx[m] * .9, sy[m] * .9, 2), sx[m], sy[m])
    # The risers of the steps lie in shade, so that the rows read and the dead stand out before them.
    rise = (kind == at.STONE) & (p[..., 2] > .3) & (np.hypot(p[..., 0] / (at.STANDS.a + .2), p[..., 1] / (at.STANDS.b + .2)) > 1)
    color = color * np.where(rise, np.where(normal[..., 2] < .6, .50, .80), 1)[..., None]
    m = solid & ((kind == at.BRASS) | (kind == at.IRON))
    if m.any():
        n, base = normal[m], albedo[m]
        sweep = n @ np.array((-.50, -.42, .76), np.float32)
        rust = fbm3(p[m] * 5, 2)
        c = base * np.array((.40, .33, .42), np.float32) * (sweep < 9)[:, None]
        c = mix(c, base * .85, smoothstep(.02, .10, sweep) * smoothstep(.05, .2, tone[m]))
        c = mix(c, base * np.array((1.32, 1.28, 1.2)), smoothstep(.52, .58, sweep) * smoothstep(.2, .3, tone[m]))
        c = mix(c, base * np.array((1.9, 1.85, 1.7)) + .06, smoothstep(.90, .94, sweep) * smoothstep(.3, .4, tone[m]) * .9)
        color[m] = c * (1 - .22 * smoothstep(.55, .66, rust))[:, None]
    m = solid & (kind == at.COAL)
    if m.any():
        h = embers(p[m][:, 0] * 5, p[m][:, 1] * 5)
        color[m] = lava_color(.35 + .55 * h)
        hot[m] = .8
    m = solid & (kind == at.VOID)
    if m.any():
        color[m] = albedo[m] * (1.6 - .5 * smoothstep(0, 1.6, p[m][:, 2]))[:, None]

    # Warm light: from the lake on what stands low, from the bowls on what stands near them. In two brushed bands.
    x, y, z = np.moveaxis(p, 2, 0)
    stands_ = solid & (kind != at.FALL) & (kind != at.COAL)
    down = np.clip(.42 - normal[..., 2] * .75 - normal[..., 1] * .25, 0, 1)
    outside = np.sqrt((x / (at.PIT[0] + .9)) ** 2 + (y / (at.PIT[1] + .9)) ** 2) > .995
    warm = (smoothstep(-.3, -2.7, z) * (.42 + .50 * down) + .30 * smoothstep(.5, -1, z) * down) * outside
    # The falls light the cliffs and the backs of the nearest seats.
    fall = np.exp(-((x / 5.2) ** 2 + ((y - 15.5) / 5.5) ** 2)) * outside
    warm = warm + fall * (.16 + .42 * np.clip(np.where(x > 0, -normal[..., 0], normal[..., 0]) * .8 + .25, 0, 1))
    warm = warm + smoothstep(16, 28, y) * smoothstep(12, 0, z) * .22 * outside
    pools = np.zeros(shape, np.float32)
    for (bx, by, bz), size, _ in bowls:
        dx, dy, dz = bx - x, by - y, bz + .45 - z
        d2 = dx * dx + dy * dy + dz * dz
        if d2.min() > 30:
            continue
        lean = (dx * normal[..., 0] + dy * normal[..., 1] + dz * normal[..., 2]) / np.sqrt(d2 + .01)
        pools += (size / .66) ** 2 * np.clip(.18 + .9 * lean, 0, 1.1) * 1.25 / (1 + d2 / 1.05) ** 1.25
    if gate:
        # Undersides of the teeth and channel walls take the reflected light.
        for cx, width, path in FALLS:
            distance = np.hypot(x - cx, y - path[-2][0])
            warm += .78 * smoothstep(width + 1.5, width, distance) * smoothstep(path[0][1] + 1.1, path[0][1], z)
    warm = warm + pools + glow
    wob = (fbm2(sx * 1.7 + 8, sy * 2.3, 3) - .5)
    band = .55 * smoothstep(.16, .30, warm + wob * .20) + .45 * smoothstep(.46, .60, warm + wob * .26)
    band = (band * .62 + np.clip(warm, 0, 1.1) * .42) * stands_ * (hot < .2)
    lum = color.mean(2, keepdims=True)
    lit_up = np.concatenate([lum * 2.15 + .035, lum * 1.16 + .014, lum * .50], -1) * (.45 + .55 * color / np.maximum(color.max(2, keepdims=True), 1e-3))
    color = mix(color, np.maximum(lit_up, color * .8), np.clip(band, 0, 1) * .90)
    # Right over the lava the rock itself begins to glow.
    burn = smoothstep(-2.15, -3.0, z + (wob - .0) * .9) * stands_ * outside * (normal[..., 2] < .8)
    color = mix(color, np.array((.80, .25, .06), np.float32) * (.55 + 1.1 * lum), burn * .55)

    # Edges: the wear on what sticks out, ink where shapes part, meet or fold.
    far = np.where(solid, depth, 44.)
    lines, bold, wear = np.zeros(shape, np.float32), np.zeros(shape, np.float32), np.zeros(shape, np.float32)
    reach = max(1, round(density * .009))
    for ox, oy in ((1, 0), (0, 1), (1, 1), (1, -1)):
        a, b = shift(far, ox, oy), shift(far, -ox, -oy)
        step = np.maximum(np.maximum(a, b) - far, 0) - np.abs(np.minimum(a, b) - far) * 1.5
        lines = np.maximum(lines, np.clip((step - .04) / .05, 0, 1))
        bold = np.maximum(bold, np.clip((step - .45) / .3, 0, 1))
        other = np.abs(shift(tag, ox, oy) - tag)
        lines = np.maximum(lines, ((other > .004) & solid) * .85)
        turn = (normal * shift(normal, ox, oy)).sum(2)
        lines = np.maximum(lines, np.clip((.42 - turn) / .5, 0, 1) * .55 * solid)
        # Sticking out: the two sides turn away from each other.
        na, nb = shift(normal, -ox * reach, -oy * reach), shift(normal, ox * reach, oy * reach)
        apart = (na[..., 0] - nb[..., 0]) * ox + (nb[..., 1] - na[..., 1]) * 0 + (nb[..., 2] - na[..., 2]) * -oy * -1
        near = (np.abs(shift(far, -ox * reach, -oy * reach) - shift(far, ox * reach, oy * reach)) < .12)
        wear = np.maximum(wear, np.clip(apart * .8 - .22, 0, 1) * near)
    wear *= solid * np.isin(kind, (at.STONE, at.ROCK)) * smoothstep(.10, .35, tone)
    color = mix(color, np.clip(color * 1.55 + np.array((.05, .045, .04)), 0, 1), wear * (.35 + .65 * smoothstep(.40, .55, fbm2(sx * 5, sy * 5, 2))) * .80)
    weight = np.where(solid, line, 1.) * (1 - np.clip(red, 0, 1) * solid)
    lines, bold = lines * weight, bold * weight
    swell = .45 + .9 * smoothstep(.35, .65, noise2(sx * 2.1, sy * 2.1))
    fat = spread(lines, density * .012 * wide)
    lines = np.maximum(spread(lines, density * .005 * wide), fat * np.clip(swell - .45, 0, 1))
    # Where things stand in the lava, it burns along their foot.
    foot = np.zeros(shape, np.float32)
    wet = red > .5
    dry = (solid & ~wet).astype(np.float32)
    if wet.any() and dry.any():
        shore = spread(dry, density * .085)
        thin = spread(dry, density * .035)
        foot = np.clip(shore - thin, 0, 1) * wet * smoothstep(.36, .52, noise2(sx * 3, sy * 3))
        color = mix(color, lava_color(np.full(shape, .80, np.float32)), foot * .75)
        color = mix(color, INK, thin * wet * .9)
    if gate:
        # Keep the bright seam where the moving lava meets the masonry.
        red *= 1 - .87 * foot
        color = mix(color, (1., .78, .27), foot * .8)
    color = mix(color, INK, np.maximum(lines, spread(bold, density * .015 * wide)) * .94)
    # Toward the foot of a tall screen it all sinks into the dark.
    color = color * (1 - .78 * smoothstep(7.5, 19, sy))[..., None]
    warm_out = np.clip(warm * .75, 0, 1) * stands_
    return np.clip(color, 0, 1), {'red': red, 'hot': hot, 'warm': warm_out}

