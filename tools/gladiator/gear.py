"""The rigid kit: crested helmet, tower shield and gladius, modelled once and carried by the pose."""

import numpy as np
from armor import (BRONZE, GOLD, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, RED_LIGHT, STEEL, grain, grid,
                   merged, mix, worn)
from sdf import Field, Part, box, cone, ellipsoid, smax, smin, smoothstep, solid, tube, unit, vec

IRON, IRON_DEEP = np.array((.45, .51, .60)), np.array((.17, .18, .27))
BRONZE_DEEP = np.array((.36, .20, .09))
BLADE_REACH = .95       # weaponLength.gladius in sprites-kit.js, before the rig's own scale
made = {}


def once(make):
    """Rigid pieces are the same in every pose, so they are modelled the first time only."""
    # Two fighters may each have a helmet() of their own.
    key = make.__module__, make.__name__

    def get():
        if key not in made:
            made[key] = make()
        return made[key]
    return get


# ---- Helmet, around the head joint ----

def dome(rise, turn, out=0.):
    """A point on the bowl: `rise` from the brow over the crown to the nape, `turn` to either side."""
    c, r = vec(-.015, 0, .085), vec(.232, .212, .250) + out
    return c + r * vec(np.cos(rise) * np.cos(turn), np.sin(turn), np.sin(rise) * np.cos(turn))


def brim_edge(a):
    front, back = np.clip(np.cos(a), 0, 1), np.clip(-np.cos(a), 0, 1)
    reach = .350 - .030 * front ** 2 + .040 * back ** 2
    height = .055 + .125 * front ** 1.6 - .200 * back ** 1.5
    return reach, height


@once
def helmet():
    low, high, step = (-.50, -.45, -.36), (.46, .45, .60), .0075
    parts = []

    bowl = Field(low, high, step)
    bowl.add(ellipsoid((-.015, 0, .085), (.232, .212, .250)))
    bowl.cut(ellipsoid((-.015, 0, .060), (.212, .192, .235)))
    bowl.cut(box((.0, 0, -.22), (.5, .5, .24)), .006)
    for side in (-1, 1):
        for turn in (.42, .84):
            bowl.add(tube([dome(r, side * turn) for r in np.linspace(.25, 2.8, 14)], .010), .012)

    def iron(v, n, open_):
        color = worn(IRON, IRON_DEEP, (.93, .97, 1))(v, n, open_)
        return mix(color, IRON_DEEP, smoothstep(.45, 1.1, grain(v, 13, 3)) * .35)

    parts.append(solid('Helmet bowl', bowl, iron, 1, .05))

    # The brim sweeps up over the brow and down behind the neck.
    brim = Field(low, high, step)
    x, y, z = brim.axes()
    a = np.arctan2(y, x + .015)
    rho = np.hypot(x + .015, y)
    reach, height = brim_edge(a)
    t = np.clip((rho - .20) / (reach - .20), 0, 1.2)
    level = .072 + (height - .072) * t ** 1.3
    sheet = smax(np.abs(z - level) * .86 - .011, np.maximum(rho - reach, .195 - rho), .006)
    roll = np.hypot(rho - reach, (z - height) * .9) - .019
    band = smax(np.abs(rho - .222) - .016, np.abs(z - .082) - .030, .010)
    brim.d = smin(smin(sheet, roll, .012), band, .010).astype(np.float32)
    for i in range(22):
        b = (i + .5) / 22 * 2 * np.pi
        r, h = brim_edge(b)
        mid = .20 + (r - .20) * .56
        at = vec(np.cos(b) * mid - .015, np.sin(b) * mid, .072 + (h - .072) * .56 ** 1.3 + .012)
        brim.add(ellipsoid(at, (.013, .013, .010)), .003)

    def bronze(v, n, open_):
        r = np.hypot(v[:, 0] + .015, v[:, 1])
        edge, _ = brim_edge(np.arctan2(v[:, 1], v[:, 0] + .015))
        color = worn(BRONZE, BRONZE_DEEP, (1, .86, .55))(v, n, open_)
        color = mix(color, (.30, .42, .36), smoothstep(.65, .15, open_) * .35)      # verdigris in the folds
        return mix(color, GOLD, (r > edge - .024) * 1.)

    parts.append(solid('Brim', brim, bronze, 1, .05))

    # The visor: a pierced face with two grilles and a keel between them.
    visor = Field(low, high, step)
    visor.add(ellipsoid((.0, 0, -.045), (.262, .222, .285)))
    visor.cut(ellipsoid((-.005, 0, -.045), (.238, .198, .262)))
    visor.cut(box((0, 0, .33), (.6, .6, .26)), .006)
    visor.cut(box((0, 0, -.56), (.6, .6, .27)), .010)
    visor.cut(box((-.40, 0, 0), (.36, .6, .6)), .012)
    visor.add(tube([(.262, 0, .06), (.276, 0, -.05), (.250, 0, -.16), (.182, 0, -.262)], [.020, .024, .020, .016]), .022)
    visor.add(tube([(.176 * np.cos(q), .150 * np.sin(q), -.262) for q in np.linspace(-1.5, 1.5, 15)], .016), .012)
    for side in (-1, 1):
        eye = vec(.262 * np.cos(.62), side * .222 * np.sin(.62), -.028)
        out = unit(vec(np.cos(.66), side * np.sin(.66), 0))
        across = vec(-out[1], out[0], 0)
        m = np.stack([out, across, vec(0, 0, 1)], axis=1)
        ring = [eye + across * np.cos(q) * .084 + vec(0, 0, np.sin(q) * .070) for q in np.linspace(0, 2 * np.pi, 21)]
        visor.add(tube(ring, .0135), .008)
        visor.cut(ellipsoid(eye, (.10, .074, .060), m), .004)
        for i in (-1, 0, 1):
            visor.add(cone(eye + across * i * .036 - vec(0, 0, .066), eye + across * i * .036 + vec(0, 0, .066), .0072), .002)
        visor.add(cone(eye - across * .078, eye + across * .078, .0072), .002)
        for row in range(3):
            for i in range(4 - row):
                q = .30 + i * .26 + row * .10
                hole = vec(.262 * np.cos(q) * .93, side * .222 * np.sin(q) * .93, -.142 - row * .036)
                visor.cut(ellipsoid(hole, (.05, .0125, .0115), np.stack([unit(vec(np.cos(q), side * np.sin(q), 0)), unit(vec(-side * np.sin(q), np.cos(q), 0)), vec(0, 0, 1)], axis=1)), .002)
        visor.add(ellipsoid((.040, side * .216, -.030), (.030, .018, .030)), .008)
    parts.append(solid('Visor', visor, worn(GOLD, GOLD_DEEP, (1, .93, .66)), 1, .035))

    # The crest box, a fin over the crown with a griffin's scales cut into it.
    fin = Field(low, high, step)
    x, y, z = fin.axes()
    rise = np.arctan2(z - .085, x + .015)
    rho = np.hypot(x + .015, z - .085)
    rise = np.where(rise < -.7, rise + 2 * np.pi, rise)
    crest = .318 + .022 * np.sin(np.clip(rise, 0, 3.4) * .9)
    fin.d = (smax(np.maximum(np.maximum(rho - crest, .20 - rho), np.maximum(.42 - rise, rise - 3.25) * .3), np.abs(y) - .024, .010) * np.ones(fin.shape)).astype(np.float32)
    for r in np.linspace(.50, 3.18, 20):
        for side in (-1, 1):
            way = vec(np.cos(r), 0, np.sin(r))
            fin.add(ellipsoid(vec(-.015, side * .024, .085) + way * .278, (.020, .007, .020)), .004)
    fin.add(tube([vec(-.015, 0, .085) + vec(np.cos(r), 0, np.sin(r)) * (.318 + .022 * np.sin(min(r, 3.4) * .9)) for r in np.linspace(.42, 3.25, 26)], .027), .010)
    parts.append(solid('Crest box', fin, worn(GOLD, GOLD_DEEP, (1, .93, .66)), 1, .03))

    # Darkness behind the grilles, and what still burns there.
    face = Field(low, high, .012)
    face.add(ellipsoid((-.01, 0, -.03), (.205, .175, .235)))
    parts.append(solid('Shade', face, np.array((.085, .035, .06)), 0, .05))
    for side in (-1, 1):
        eye = Field((.10, -.19, -.10), (.27, .19, .06), .006)
        eye.add(ellipsoid((.208, side * .110, -.030), (.024, .046, .032)))
        parts.append(solid('Eye', eye, np.array((1, .86, .36)), 0, .05, glow=1.))
    return parts


def plume(sway, drift=0.):
    """Horsehair standing in the crest box: rows of tapering locks that trail when he moves."""
    rng = np.random.default_rng(7)
    locks = []
    for i in range(30):
        u = i / 29
        rise = .50 + u * 2.72
        for side in (-1, 0, 1):
            root = vec(-.015, side * .016, .085) + vec(np.cos(rise), 0, np.sin(rise)) * (.330 + .018 * np.sin(min(rise, 3.4) * .9))
            long = (.205 + .055 * np.sin(u * np.pi) + .10 * u ** 2) * (1 - .10 * abs(side)) * rng.uniform(.90, 1.08)
            way = unit(vec(np.cos(rise) - .30 - .35 * sway, side * .20 - .5 * drift + rng.uniform(-.04, .04), np.sin(rise)))
            droop = vec(-.42 - 1.0 * sway - .25 * u, -1.2 * drift, -.30 * u - .10)
            t = np.linspace(0, 1, 9)[:, None]
            path = root + way * long * t + droop * long * t ** 2 * .75
            width = (.052 * np.sin(np.pi * np.clip(t[:, 0] * .72 + .24, 0, 1)) ** .8) * (1 - t[:, 0] ** 5)
            around = np.linspace(0, 2 * np.pi, 7)[:-1]
            tangent = np.gradient(path, axis=0)
            tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
            flat = np.cross(tangent, vec(0, 1, 0))
            flat /= np.linalg.norm(flat, axis=1, keepdims=True)
            rings = path[:, None] + flat[:, None] * (np.cos(around)[None, :, None] * width[:, None, None]) + vec(0, 1, 0) * (np.sin(around)[None, :, None] * width[:, None, None] * .55)
            verts, faces = grid(rings, closed=True)
            shade = np.repeat(t[:, 0], 6)
            tint = (.34, 0, -.10)[i % 3] + rng.uniform(-.05, .05)
            color = mix(mix(RED_DEEP, RED, smoothstep(0, .40, shade)), RED_LIGHT, np.clip(smoothstep(.55, 1, shade) * .6 + tint, 0, 1))
            locks.append(Part('Lock', verts, faces, None, color, 0, .45 + .55 * smoothstep(0, .4, shade), 0))
    return merged('Plume', locks, .25)


# ---- The tower shield, around its middle: x out of the face, y to its left, z up ----

HALF_WIDE, HALF_TALL, BULGE = .600, .930, .175


def board(u, v, depth):
    """Net coordinates to the curved board, with its corners rounded off."""
    r = .10
    z = v * HALF_TALL
    over = np.clip(np.abs(z) - (HALF_TALL - r), 0, r)
    wide = HALF_WIDE - r + np.sqrt(r * r - over * over)
    y = u * wide
    slope = 2 * BULGE * y / HALF_WIDE ** 2
    n = 1 / np.sqrt(1 + slope ** 2)
    x = BULGE * (1 - (y / HALF_WIDE) ** 2)
    return np.stack([x + depth * n, y + depth * slope * n, z], axis=-1), y, z


def segment(y, z, a, b, ra, rb):
    """2D distance to a tapering stroke, and how far along it each point lies."""
    a, b = np.array(a), np.array(b)
    ab = b - a
    t = np.clip(((y - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab @ ab), 0, 1)
    return np.hypot(y - a[0] - t * ab[0], z - a[1] - t * ab[1]) - (ra + (rb - ra) * t), t


def emblem(y, z):
    """Height and gilding of the relief: spread wings, thunderbolts, a spine and the corner pieces."""
    ay = np.abs(y)
    height, gold = np.zeros_like(y), np.zeros_like(y)

    def raise_(d, tall, soft=.012):
        nonlocal height, gold
        h = tall * np.sqrt(np.clip(-d / soft, 0, 1))
        height = np.maximum(height, h)
        gold = np.maximum(gold, d < 0)

    # Each wing is a shoulder and seven feathers, long ones outside, laid over one another.
    for i in range(7):
        f = i / 6
        root = (.135 + .035 * f, .115 + .015 * i)
        tip = (.455 - .26 * f ** 1.6, .215 + .42 * f ** .85)
        middle = ((root[0] + tip[0]) / 2 + .055 * (1 - f * .4), (root[1] + tip[1]) / 2 - .012)
        d1, _ = segment(ay, z, root, middle, .024, .027)
        d2, t = segment(ay, z, middle, tip, .027, .009)
        d = np.minimum(d1, d2)
        h = (.016 + .0022 * i) * np.sqrt(np.clip(-d / .012, 0, 1))
        quill = np.exp(-((d + .024) / .004) ** 2) * .003
        height = np.where(d < 0, np.where(h > height * .6, h + quill, height), height)
        gold = np.maximum(gold, d < 0)
    d, _ = segment(ay, z, (.10, .10), (.20, .245), .034, .024)
    raise_(d, .032)
    # Thunderbolts below, with barbed heads.
    path = [(.105, -.155), (.245, -.300), (.165, -.335), (.330, -.540)]
    for a, b, ra, rb in zip(path, path[1:], (.022, .020, .017), (.020, .017, .014)):
        d, _ = segment(ay, z, a, b, ra, rb)
        raise_(d, .020, .010)
    for back in ((.255, -.540), (.345, -.450)):
        d, _ = segment(ay, z, (.385, -.610), back, .010, .016)
        raise_(d, .020, .010)
    # The spine from boss to rim, and an L in every corner.
    raise_(np.maximum(ay - .017, -(np.abs(z) - .20)), .017, .010)
    raise_(np.maximum(np.maximum(ay - .046, np.abs(np.abs(z) - .67) - .046), ay + np.abs(np.abs(z) - .67) - .060), .024, .016)
    az = np.abs(z)
    d = np.minimum(np.maximum(np.abs(ay - .500) - .012, np.abs(az - .755) - .062), np.maximum(np.abs(az - .805) - .012, np.abs(ay - .445) - .067))
    raise_(d, .012, .008)
    return height, gold


@once
def scutum():
    parts = []
    nu, nv = 170, 264
    u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv))
    flat, y, z = board(u, v, 0)
    height, gold = emblem(y, z)
    r = .10
    qy, qz = np.abs(y) - (HALF_WIDE - r), np.abs(z) - (HALF_TALL - r)
    edge = np.hypot(np.maximum(qy, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qy, qz), 0) - r
    line = np.abs(edge + .098) - .0065
    height = np.maximum(height, .008 * np.sqrt(np.clip(-line / .006, 0, 1)))
    gold = np.maximum(gold, line < 0)
    # Blows it has taken: cuts through the paint into the wood.
    rng = np.random.default_rng(11)
    cuts = np.zeros_like(y)
    for _ in range(15):
        a = np.array((rng.uniform(-.5, .5), rng.uniform(-.8, .8)))
        way = rng.uniform(.5, 1.2) * rng.choice((-1, 1))
        d, _ = segment(y, z, a, a + np.array((np.cos(way), np.sin(way))) * rng.uniform(.05, .19), .0055, .001)
        cuts = np.maximum(cuts, smoothstep(.003, -.003, d))
    height = height - cuts * .009
    points, _, _ = board(u, v, height)
    coat = grain(np.stack([y, z, y * 0], axis=-1).reshape(-1, 3), 7, 4).reshape(y.shape)
    base = mix(RED, RED_DEEP, smoothstep(.50, .95, np.abs(z)) * .62 + smoothstep(.2, 1.1, coat) * .20)
    base = np.where((np.abs(z) > .715)[..., None], mix(RED_DEEP, RED, .18), base)
    # Shadow painted round the gilding makes it stand off the board.
    base = mix(base, RED_DEEP * .7, smoothstep(.030, .0, np.abs(edge + .060)) * .55)
    paint = np.where(gold[..., None] > 0, GOLD, base)
    paint = mix(paint, GOLD_DEEP, (gold > 0) * smoothstep(.010, .003, height) * .75)
    paint = mix(paint, (.80, .58, .38), cuts * (gold == 0) * .9)
    paint = mix(paint, (.93, .50, .42), smoothstep(.75, 1.2, coat) * (gold == 0) * .30)
    verts, faces = grid(points)
    parts.append(Part('Shield face', verts, faces, None, paint.reshape(-1, 3), (gold > 0).ravel() * 1.))

    back, yb, zb = board(u[::6, ::5], v[::6, ::5], -.045)
    plank = np.abs(np.mod(yb / .15 + .5, 1) - .5)
    wood = mix((.42, .25, .15), (.20, .11, .08), smoothstep(.07, .02, plank))
    wood = mix(wood, (.55, .35, .21), smoothstep(.2, 1, np.sin(zb * 9 + np.sin(yb * 60) * 2)) * .35)
    verts, faces = grid(back)
    parts.append(Part('Shield back', verts, faces[:, ::-1], None, wood.reshape(-1, 3)))

    # The rolled rim, studded.
    t = np.linspace(0, 1, 90)
    ring = np.concatenate([np.stack([t * 2 - 1, t * 0 + 1], 1), np.stack([t * 0 + 1, 1 - t * 2], 1), np.stack([1 - t * 2, t * 0 - 1], 1), np.stack([t * 0 - 1, t * 2 - 1], 1)])
    # Follow the rounded corner, which the net squeezes toward its edge.
    line_, _, _ = board(ring[:, 0], ring[:, 1], -.012)
    keep = np.r_[True, np.linalg.norm(np.diff(line_, axis=0), axis=1) > .004]
    line_ = line_[keep]
    tangent = np.roll(line_, -1, 0) - np.roll(line_, 1, 0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    outward = np.cross(tangent, vec(1, 0, 0))
    outward /= np.linalg.norm(outward, axis=1, keepdims=True)
    ahead = np.cross(outward, tangent)
    around = np.linspace(0, 2 * np.pi, 13)[:-1]
    tubes = line_[None] + (ahead[None] * np.cos(around)[:, None, None] * .042 + outward[None] * np.sin(around)[:, None, None] * .030)
    tubes = np.concatenate([tubes, tubes[:1]])
    verts, faces = grid(tubes, closed=True)
    parts.append(Part('Shield rim', verts, faces, None, mix(GOLD, BRONZE, .35), 1))

    # The boss: a plate, a bowl, and the skull of someone who stood too close.
    x0 = BULGE
    f = Field((x0 - .06, -.20, -.23), (x0 + .20, .20, .23), .007)
    f.add(box((x0 + .010, 0, 0), (.020, .150, .175), radius=.015))
    f.add(ellipsoid((x0 + .010, 0, 0), (.070, .132, .140)), .012)
    for sy in (-1, 1):
        for sz in (-1, 1):
            f.add(ellipsoid((x0 + .030, sy * .122, sz * .146), (.014, .015, .015)), .003)
    f.add(ellipsoid((x0 + .070, 0, .022), (.066, .068, .070)), .012)
    f.add(ellipsoid((x0 + .080, 0, -.048), (.044, .040, .038)), .016)
    for side in (-1, 1):
        f.cut(ellipsoid((x0 + .128, side * .028, .008), (.030, .018, .019)), .006)
        f.add(ellipsoid((x0 + .098, side * .046, -.018), (.022, .016, .012)), .010)
        f.cut(cone((x0 + .122, side * .012, -.066), (x0 + .122, side * .012, -.084), .0032), .002)
    f.cut(ellipsoid((x0 + .136, 0, -.022), (.020, .009, .013)), .004)
    f.cut(cone((x0 + .122, 0, -.066), (x0 + .122, 0, -.084), .0032), .002)

    def paint_boss(v, n, open_):
        r = np.hypot(v[:, 1] / .076, (v[:, 2] - .002) / .096)
        bright = worn(np.array((.96, .80, .48)), GOLD_DEEP, (1, .95, .78))(v, n, open_)
        color = np.where(((r < 1) & (v[:, 0] > x0 + .066))[:, None], bright, worn(BRONZE, BRONZE_DEEP, (1, .86, .55))(v, n, open_))
        return color

    parts.append(solid('Boss', f, paint_boss, 1, .03))
    bar = Field((-.02, -.36, -.08), (.12, .36, .08), .010)
    bar.add(cone((.05, -.32, 0), (.05, .32, 0), .026))
    parts.append(solid('Grip bar', bar, LEATHER, 0, .03))
    return parts


# ---- The gladius: x along the blade, y across its width, z through it ----

@once
def gladius():
    parts = []
    reach = BLADE_REACH * 1.38
    x = np.array((.135, .20, .32, .50, .72, .90, 1.02, 1.12, 1.22, reach))
    wide = np.array((.082, .086, .080, .072, .072, .082, .084, .072, .042, .001))
    thick = np.array((.024, .024, .022, .021, .020, .019, .018, .015, .010, .001))
    # Facets keep hard edges: two hollow-ground flats and two honed bevels on each side.
    for face in (-1, 1):
        for side in (-1, 1):
            for (w0, t0), (w1, t1), tint in (((0, 1), (.66, .62), .0), ((.66, .62), (1, .0), .55)):
                rows_ = np.stack([np.stack([x, side * wide * w0, face * thick * t0], 1), np.stack([x, side * wide * w1, face * thick * t1], 1)])
                fine = np.stack([np.stack([np.interp(np.linspace(0, 1, 60), np.linspace(0, 1, len(x)), row[:, i]) for i in range(3)], 1) for row in rows_])
                verts, faces = grid(fine)
                if face * side < 0:
                    faces = faces[:, ::-1]
                a, b, c = fine[0, 20], fine[1, 20], fine[0, 21]
                n = unit(np.cross(b - a, c - a))
                n = n if n[2] * face > 0 else -n
                color = mix(STEEL, (1, 1, 1), tint)
                # A stain that never quite comes off near the point.
                stain = smoothstep(.80, 1.15, verts[:, 0] + .07 * np.sin(verts[:, 0] * 41 + side)) * (.5 if tint == 0 else .22)
                parts.append(Part('Blade', verts, faces, np.tile(n, (len(verts), 1)), mix(np.tile(color, (len(verts), 1)), (.50, .07, .10), stain), 1))
    blade = merged('Blade', parts)

    f = Field((-.27, -.17, -.09), (.17, .17, .09), .007)
    f.add(ellipsoid((.108, 0, 0), (.036, .128, .052)))
    f.cut(box((.165, 0, 0), (.030, .3, .3)), .008)
    f.add(ellipsoid((-.165, 0, 0), (.062, .070, .062)))
    f.add(ellipsoid((-.226, 0, 0), (.020, .022, .022)), .008)
    f.add(ellipsoid((-.108, 0, 0), (.014, .054, .046)), .006)
    hilt = solid('Guard and pommel', f, worn(GOLD, GOLD_DEEP, (1, .93, .66)), 1, .03)
    g = Field((-.13, -.07, -.07), (.11, .07, .07), .006)
    for i in range(4):
        g.add(ellipsoid((-.076 + i * .048, 0, 0), (.032, .036, .033)), .006)
    grip = solid('Grip', g, worn((.93, .86, .70), (.52, .36, .24), (1, .97, .88)), 0, .02)
    return [blade, hilt, grip]


@once
def maul():
    """The two-handed war maul: a hickory haft, and a forged block as big as his head. x along the haft, y to a face."""
    f = Field((-.52, -.11, -.11), (1.80, .11, .11), .011)
    f.add(tube([vec(-.47, 0, 0), vec(.5, 0, 0), vec(1.72, 0, 0)], [.048, .043, .047]))
    f.add(ellipsoid((-.49, 0, 0), (.055, .066, .066)), .01)

    def wood(v, n, open_):
        streak = .5 + .5 * np.sin(v[:, 0] * 3 + 9 * np.arctan2(v[:, 2], v[:, 1]))
        color = mix((.50, .29, .16), (.33, .17, .09), streak * .8)
        wrap = (v[:, 0] > -.40) & (v[:, 0] < .92)
        winding = np.abs(((v[:, 0] * 11 + np.arctan2(v[:, 2], v[:, 1]) / (2 * np.pi)) % 1) - .5)
        color = np.where(wrap[:, None], mix(LEATHER, LEATHER_DEEP, smoothstep(.36, .5, winding)), color)
        band = (v[:, 0] > .94) & (v[:, 0] < 1.08)
        return np.where(band[:, None], RED, np.where((v[:, 0] < -.44)[:, None], IRON_DEEP, color))

    haft = solid('Haft', f, wood, 0, .03)
    h = Field((1.26, -.50, -.27), (1.92, .50, .27), .013)
    h.add(box((1.573, 0, 0), (.165, .30, .165), None, .03))
    for side in (-1, 1):
        # Striking faces flare out past the block.
        h.add(box((1.573, side * .345, 0), (.215, .062, .215), None, .025), .03)
        h.cut(ellipsoid((1.573, side * .455, 0), (.17, .060, .17)), .01)
    h.add(box((1.573, 0, 0), (.200, .075, .200), None, .02), .01)
    h.add(cone(vec(1.76, 0, 0), vec(1.87, 0, 0), .055, .016), .02)
    for a in (-1, 1):
        for b in (-1, 1):
            h.add(ellipsoid((1.573 + a * .10, b * .19, .165), (.022, .022, .018)), .004)
            h.add(ellipsoid((1.573 + a * .10, b * .19, -.165), (.022, .022, .018)), .004)

    def iron(v, n, open_):
        y = np.abs(v[:, 1])
        color = mix(IRON_DEEP, STEEL, .30 + .22 * grain(v, 6, 2))
        color = np.where((y > .285)[:, None], mix(STEEL, IRON_DEEP, .15 + .25 * grain(v, 8, 5)), color)
        # Old blood on the faces that no scrubbing gets out.
        color = mix(color, (.42, .05, .07), smoothstep(.36, .41, y) * smoothstep(-.1, .5, grain(v, 7, 9)) * .7)
        return np.where((y < .082)[:, None], mix(GOLD, GOLD_DEEP, smoothstep(.8, .3, open_) * .8), color)

    return [haft, solid('Maul head', h, iron, 1, .05)]


def wake(path):
    """The smear a fast blade leaves: a crescent from where it is back to where it was, thinning to the tip's own path."""
    grips, tips = (np.array([[p[0], -p[1], p[2]] for p in side], np.float32) for side in zip(*path))
    t = np.linspace(0, 1, 40)
    old = np.linspace(0, 1, len(grips))
    grips, tips = (np.stack([np.interp(t, old, side[:, i]) for i in range(3)], 1) for side in (grips, tips))
    u = np.linspace(0, 1, 9)
    inner = .42 + .55 * t ** .7
    # Behind a hammer only the head leaves a mark; it is heavy, so the mark is wide.
    along_ = inner[:, None] + (1.02 - inner[:, None]) * u
    points = grips[:, None] + (tips - grips)[:, None] * along_[:, :, None]
    verts, faces = grid(points.astype(np.float32))
    age, out = np.repeat(t, 9), np.tile(u, 40)
    color = mix(mix(np.tile((1, .97, .88), (len(verts), 1)), (1, .74, .42), smoothstep(.1, .7, age)), (.86, .30, .18), smoothstep(.55, 1, age - .25 * out))
    return Part('Wake', verts, faces, None, color, 0, 1, .55, 0)


def dropped(parts, pose):
    """Pieces let go of lie by themselves: they do not fall with him."""
    if pose.get('placed'):
        for part in parts:
            part.free = True
    return parts


def held(s, pose):
    """Where the weapon's grip is and which way it points: his hand, or the sand."""
    placed = pose.get('placed')
    if not placed:
        across = unit(s.j['side'] - s.aim * float(s.j['side'] @ s.aim))
        return s.j['handR'], np.stack([s.aim, across, np.cross(s.aim, across)], axis=1)
    at, aim, side = (vec(p[0], -p[1], p[2]) for p in (placed['at'], placed['aim'], placed['side']))
    aim = unit(aim)
    across = unit(side - aim * float(side @ aim))
    return at, np.stack([aim, across, np.cross(aim, across)], axis=1)


def carry(s, pose):
    """Put everything in his hands and on his head."""
    j = s.j
    # Set low on the neck, as the painted helmet is.
    parts = [p.moved(s.head, j['head'] - vec(0, 0, .02)) for p in [*helmet(), plume(min(pose['sway'], 1.1), pose.get('drift', 0))]]
    grip, sword = held(s, pose)
    parts += dropped([p.moved(sword, grip) for p in (maul if s.both else gladius)()], pose)
    if not s.both:
        parts += [p.moved(s.board, j['handL'] - s.board[:, 0] * .05) for p in scutum()]
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
