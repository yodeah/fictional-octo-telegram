"""What he wears against the skin. Each piece is a shell grown from the body's own surface, so it fits every pose."""

import numpy as np
from sdf import Field, Part, box, cone, ellipsoid, smax, smoothstep, solid, tube, unit, vec

GOLD, GOLD_DEEP = np.array((.93, .66, .24)), np.array((.50, .27, .09))
BRONZE, STEEL = np.array((.80, .55, .24)), np.array((.78, .85, .90))
LEATHER, LEATHER_DEEP, LEATHER_WORN = np.array((.40, .235, .15)), np.array((.20, .10, .075)), np.array((.62, .40, .25))
LINEN, LINEN_SHADE = np.array((.93, .87, .74)), np.array((.60, .49, .37))
RED, RED_DEEP, RED_LIGHT = np.array((.765, .157, .227)), np.array((.40, .055, .16)), np.array((.95, .33, .27))


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def worn(base, deep, light):
    """Paint that darkens in the creases and is rubbed bright on the edges."""
    def paint(v, n, open_):
        return mix(mix(deep, base, smoothstep(.25, .85, open_)), light, smoothstep(.95, 1, open_) * .18)
    return paint


def grain(v, scale=9., seed=0.):
    """Cheap smooth noise from a few crossed waves."""
    x, y, z = (v * scale).T
    return (np.sin(x * 1.7 + y * 2.3 + seed) * np.sin(y * 1.9 - z * 2.1 + seed * 2) + np.sin(z * 3.7 + x * 2.9 + seed * 3) * .5) / 1.5


def shell(source, center, reach, outer, region, round_=.008):
    """The layer up to `outer` over a body field, kept where `region` is negative. Both may vary in space."""
    c, r = vec(center), vec(reach) if np.ndim(reach) else vec(reach, reach, reach)
    area = source.area(c - r, c + r, 0)
    # A field of its own, no bigger than the piece, on the same grid as the body.
    f = object.__new__(Field)
    f.step, f.low = source.step, source.low + source.step * vec([a.start for a in area])
    x, y, z = source.axes(area)
    skin = source.d[area]
    over = outer(x, y, z) if callable(outer) else outer
    f.d = (smax(smax(skin - over, -skin - .012, .0), region(x, y, z), round_) * np.ones(skin.shape)).astype(np.float32)
    f.shape = f.d.shape
    # Close the layer where the working box ends.
    for axis in range(3):
        for i in (0, -1):
            edge = [slice(None)] * 3
            edge[axis] = i
            f.d[tuple(edge)] = np.maximum(f.d[tuple(edge)], .01)
    return f


def along(origin, axis):
    o, a = vec(origin), vec(axis)
    return lambda x, y, z: (x - o[0]) * a[0] + (y - o[1]) * a[1] + (z - o[2]) * a[2]


def rows(v, origin, axis):
    return (v - vec(origin)) @ vec(axis)


def grid(points, closed=False):
    """Vertices and quads of a net of points, shaped (rows, columns, 3)."""
    n, m = points.shape[:2]
    index = np.arange(n * m).reshape(n, m)
    right = np.roll(index, -1, 1) if closed else index[:, 1:]
    left = index if closed else index[:, :-1]
    return points.reshape(-1, 3).astype(np.float32), np.stack([left[:-1], right[:-1], right[1:], left[1:]], axis=-1).reshape(-1, 4)


def merged(name, parts, line=1.):
    faces, offset = [], 0
    for p in parts:
        faces.append(p.faces + offset)
        offset += len(p.verts)
    normals = np.concatenate([p.normals for p in parts]) if all(p.normals is not None for p in parts) else None
    return Part(name, np.concatenate([p.verts for p in parts]), np.concatenate(faces), normals, np.concatenate([p.paint for p in parts]),
                np.concatenate([p.metal for p in parts]), np.concatenate([p.cavity for p in parts]), np.concatenate([p.glow for p in parts]), line)


# ---- The trunk ----

def belt(s, fields):
    h = .085
    c, m = s.trunk(h), s.axes(h)
    up = along(c, m[:, 2])
    leather = shell(fields['waist'], c, (.45, .45, .28), .034, lambda x, y, z: np.abs(up(x, y, z)) - .070)

    def paint(v, n, open_):
        t = np.abs(rows(v, c, m[:, 2]))
        color = mix(LEATHER, LEATHER_DEEP, smoothstep(.2, -.6, grain(v, 6)) * .5)
        angle = np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0]))
        stud = np.hypot((np.mod(angle / .24, 1) - .5) * .24 * .27, t - .0) < .017
        return np.where((t > .047)[:, None] | stud[:, None], GOLD, color)

    def metal(v, n, open_):
        t = np.abs(rows(v, c, m[:, 2]))
        angle = np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0]))
        return ((t > .047) | (np.hypot((np.mod(angle / .24, 1) - .5) * .24 * .27, t) < .017)).astype(float)

    front = c + m[:, 0] * .235
    f = Field(front - .22, front + .22, .008)
    f.add(ellipsoid(front, (.040, .105, .092), m))
    f.cut(ellipsoid(front + m[:, 0] * .050, (.032, .078, .066), m), .008)
    # A bull's head in the round: skull, muzzle and two horns.
    f.add(ellipsoid(front + m[:, 0] * .026 + m[:, 2] * .010, (.030, .030, .034), m), .01)
    f.add(ellipsoid(front + m[:, 0] * .034 - m[:, 2] * .030, (.024, .019, .024), m), .012)
    for side in (-1, 1):
        f.add(tube([front + m @ vec(.030, side * .022, .030), front + m @ vec(.038, side * .055, .034), front + m @ vec(.040, side * .060, .062)], [.012, .010, .005]), .004)
    buckle = solid('Buckle', f, worn(GOLD, GOLD_DEEP, (1, .9, .6)), 1, .03)
    return [solid('Belt', leather, paint, metal, .03), buckle]


def baldric(s, fields):
    c, m = s.trunk(.50), s.axes(.56)
    n = unit(m[:, 2] * .60 - m[:, 1] * .80)
    band, high = along(c + m[:, 1] * .03, n), along(s.trunk(.13), s.axes(.13)[:, 2])
    strap = shell(fields['waist'], c, .62, .020, lambda x, y, z: np.maximum(np.abs(band(x, y, z)) - .043, -high(x, y, z)))

    def paint(v, nrm, open_):
        t = np.abs(rows(v, c + m[:, 1] * .03, n))
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.1, .8, grain(v, 7, 2)) * .45)
        stitch = (np.abs(t - .032) < .0045) & (np.sin(rows(v, c, np.cross(n, m[:, 0])) * 170) > -.2)
        return np.where(stitch[:, None], LINEN, color)

    # The coin for the ferryman, worn over the heart.
    at = s.trunk(.60, .5, .02)
    ray = np.linspace(0, .5, 120)[:, None]
    points = at - m[:, 0] * ray
    hit = points[int(np.argmax(fields['waist'].sample(points) < .028))]
    f = Field(hit - .13, hit + .13, .006)
    f.add(ellipsoid(hit, (.024, .074, .074), m))
    f.cut(ellipsoid(hit + m[:, 0] * .032, (.022, .056, .056), m), .006)
    f.add(ellipsoid(hit + m[:, 0] * .010 + m[:, 2] * .008, (.022, .026, .030), m), .006)
    f.add(ellipsoid(hit + m[:, 0] * .010 - m[:, 2] * .024, (.018, .015, .016), m), .006)
    for side in (-1, 1):
        f.cut(ellipsoid(hit + m @ vec(.034, side * .012, .006), (.012, .008, .009), m), .003)
    return [solid('Baldric', strap, paint, 0, .03), solid('Obol', f, worn(GOLD, GOLD_DEEP, (1, .92, .66)), 1, .024)]


# ---- Cloth ----

def drape(s, fields, angles, lengths, offset, rows_=26, pleat=0., pleats=9, sway=(0., 0., 0.), top=.055, flare=.0, taut=5):
    """Hang cloth from the belt: it falls straight, pushed out wherever the thighs are in its way."""
    c, m = s.trunk(top), s.pelvis
    low = np.minimum(np.minimum(fields['legL'].d, fields['legR'].d), fields['trunk'].d)
    f = fields['legL'].copy()
    f.d = low
    angles, lengths = np.asarray(angles, np.float32), np.asarray(lengths, np.float32)
    ways = np.cos(angles)[:, None] * m[:, 0] + np.sin(angles)[:, None] * m[:, 1]
    v = np.linspace(0, 1, rows_, dtype=np.float32)
    r = np.linspace(.12, .50, 48, dtype=np.float32)
    points = c + ways[None, :, None] * r[None, None, :, None] - vec(0, 0, 1) * (v[:, None] * lengths[None])[:, :, None, None]
    inside = f.sample(points.reshape(-1, 3)).reshape(rows_, len(angles), len(r)) < offset
    # The outermost place the body still touches.
    touch = np.where(inside.any(2), r[len(r) - 1 - np.argmax(inside[:, :, ::-1], axis=2)], .12)
    for i in range(1, rows_):
        touch[i] = np.maximum(touch[i], touch[i - 1] - .35 / rows_ * lengths)
    kernel = np.array((.25, .5, .25))
    pad = lambda a, axis: np.pad(a, [(1, 1) if k == axis else (0, 0) for k in range(2)], mode='edge')
    # The stiffer the cloth, the wider it spans the gap between the legs.
    for _ in range(taut):
        if len(angles) > 4:
            wide = pad(touch, 1)
            touch = np.maximum(touch, wide[:, :-2] * kernel[0] + wide[:, 1:-1] * kernel[1] + wide[:, 2:] * kernel[2])
        tall = pad(touch, 0)
        touch[1:] = (tall[:-2] * kernel[0] + tall[1:-1] * kernel[1] + tall[2:] * kernel[2])[1:]
    fold = np.sin(angles[None] * pleats + np.sin(v[:, None] * 3) * .5) * pleat * (.25 + v[:, None])
    radius = touch + fold + flare * v[:, None] ** 1.5
    points = c + ways[None] * radius[:, :, None] - vec(0, 0, 1) * (v[:, None] * lengths[None])[:, :, None]
    # It trails the hips: behind him, to the side, and round him when he turns.
    back, aside, swirl = sway
    slack = v[:, None] ** 2
    points = points - (s.pelvis[:, 0] * back + s.pelvis[:, 1] * aside) * (.16 * slack[:, :, None])
    a = swirl * slack
    rel = points - c
    points = c + np.stack([rel[:, :, 0] * np.cos(a) - rel[:, :, 1] * np.sin(a), rel[:, :, 0] * np.sin(a) + rel[:, :, 1] * np.cos(a), rel[:, :, 2]], axis=2)
    points[:, :, 2] = np.maximum(points[:, :, 2], .03)
    return points.astype(np.float32), v, fold


def cloth(s, fields, angles, lengths, sway, hem=.90, **how):
    """A crimson cloth hung from the belt, creased, with a gold hem."""
    pleat = how.setdefault('pleat', .020)
    points, v, fold = drape(s, fields, angles, lengths, sway=sway, **how)
    verts, faces = grid(points, closed=float(np.ptp(angles)) > 6)
    t = np.repeat(v, len(angles))
    crease = (fold / pleat / (.25 + v[:, None])).ravel()
    color = mix(mix(RED, RED_DEEP, smoothstep(.1, -.9, crease) * .75), RED_LIGHT, smoothstep(.55, 1, crease) * .35)
    color = np.where(((t > hem) & (t < hem + .065))[:, None], GOLD, color)
    return Part('Loincloth', verts, faces, None, color, 0, .55 + .45 * smoothstep(-1, .4, crease))


def skirt(s, fields, sway):
    parts = []
    # A crimson cloth, long before and behind, cut high at the hips.
    angles = np.linspace(-np.pi, np.pi, 145)[:-1]
    front, back = np.exp(-(angles / .50) ** 4), np.exp(-((np.abs(angles) - np.pi) / .75) ** 4)
    lengths = .33 + .30 * front + .20 * back + .012 * np.sin(angles * 11)
    parts.append(cloth(s, fields, angles, lengths, sway, offset=.018, pleats=13, flare=.03))

    strips = []
    for i in range(12):
        middle = (i + .5) / 12 * 2 * np.pi - np.pi
        if abs(middle) < .4:
            continue
        a = middle + np.linspace(-.185, .185, 7)
        points, v, _ = drape(s, fields, a, np.full(7, .30), .040, rows_=22, sway=[x * .6 for x in sway], flare=.035)
        # Square to its own face, with a rounded end.
        across = np.linspace(-1, 1, 7)
        points[-1, :, 2] += .035 * across ** 2
        points[-2, :, 2] += .012 * across ** 2
        verts, faces = grid(points)
        t, u = np.repeat(v, 7), np.tile(np.abs(across), len(v))
        color = mix(LEATHER, LEATHER_DEEP, smoothstep(.5, 1, np.sin(t * 34) * .5 + .5) * .35)
        color = mix(color, LEATHER_WORN, (u > .9) * .7)
        plate = (t > .72) | ((t > .30) & (t < .40))
        color = np.where(plate[:, None], GOLD, color)
        strips.append(Part('Strip', verts, faces, None, color, plate * 1., np.where(u > .9, 1., .8)))
    parts.append(merged('Pteruges', strips))
    return parts


# ---- Arms ----

def arm_line(s, tag):
    S, E, H = (s.j[k + tag] for k in ('shoulder', 'elbow', 'hand'))
    a, b = float(np.linalg.norm(E - S)), float(np.linalg.norm(H - E))
    ua, ub = unit(E - S), unit(H - E)

    def reach(x, y, z):
        """How far down the arm a point lies, over the elbow and on to the wrist."""
        t1 = np.clip((x - S[0]) * ua[0] + (y - S[1]) * ua[1] + (z - S[2]) * ua[2], -.3, a)
        t2 = np.clip((x - E[0]) * ub[0] + (y - E[1]) * ub[1] + (z - E[2]) * ub[2], 0, b + .2)
        d1 = (x - S[0] - ua[0] * t1) ** 2 + (y - S[1] - ua[1] * t1) ** 2 + (z - S[2] - ua[2] * t1) ** 2
        d2 = (x - E[0] - ub[0] * t2) ** 2 + (y - E[1] - ub[1] * t2) ** 2 + (z - E[2] - ub[2] * t2) ** 2
        return np.where(d1 < d2, t1, a + t2)

    return reach, a, b


def manica(s, fields):
    """Quilted linen from the shoulder to the wrist, ringed and laced with leather."""
    reach, a, b = arm_line(s, 'R')
    ring = .066
    middle, size = s.j['elbowR'], .72
    phase = lambda t: np.mod(t / ring, 1)

    def outer(x, y, z):
        p = phase(reach(x, y, z))
        return .012 + .024 * np.sqrt(np.clip(1 - (p * 2 - 1) ** 2, 0, 1))

    sleeve = shell(fields['armR'], middle, size, outer, lambda x, y, z: np.maximum(.10 - reach(x, y, z), reach(x, y, z) - (a + b - .085)), .012)

    def paint(v, n, open_):
        t = reach(*v.T)
        p = phase(t)
        color = mix(LINEN, LINEN_SHADE, smoothstep(.30, .02, np.minimum(p, 1 - p)) * .9)
        color = mix(color, LINEN_SHADE, smoothstep(.2, .9, grain(v, 10, 5)) * .30)
        cuff = t > a + b - .125
        lace = (np.abs(np.mod(t / (ring * 3), 1) - .5) < .075) & (t > .1)
        return np.where((cuff | lace)[:, None], LEATHER, color)

    return [solid('Manica', sleeve, paint, 0, .035)]


def pauldron(s, fields):
    """Three gilded plates over the sword shoulder, the top one fluted like a shell under a raised border."""
    S, E = s.j['shoulderR'], s.j['elbowR']
    down = unit(E - S)
    out = unit(-s.chest[:, 1] + vec(0, 0, .55))
    ahead = unit(np.cross(out, down))
    parts = []
    t, side, way = along(S, down), along(S, out), along(S, ahead)
    hinge = S - down * .16
    fan = lambda x, y, z: np.arctan2(way(x, y, z), np.maximum(t(x, y, z) + .16, .02))
    for i, (start, end, lift) in enumerate(((.155, .255, .030), (.075, .190, .044), (-.40, .110, .060))):
        top = i == 2

        def outer(x, y, z, lift=lift, end=end, top=top):
            d = end - t(x, y, z)
            rim = .016 * smoothstep(.034, .024, d)
            flute = .020 * np.abs(np.cos(fan(x, y, z) * 5.5)) * smoothstep(.030, .050, d) * smoothstep(-.02, .06, t(x, y, z) + .14) if top else 0
            return lift + rim + flute

        plate = shell(fields['armR'], S, .42, outer,
                      lambda x, y, z, start=start, end=end: np.maximum(np.maximum(start - t(x, y, z), t(x, y, z) - end), -.050 - side(x, y, z)), .010)

        def paint(v, n, open_, end=end, top=top):
            d = end - rows(v, S, down)
            color = worn(GOLD, GOLD_DEEP, (1, .92, .62))(v, n, open_)
            color = mix(color, GOLD_DEEP, ((d > .030) & (d < .042)) * .85)
            if top:
                color = mix(color, GOLD_DEEP, smoothstep(.34, .06, np.abs(np.cos(fan(*v.T) * 5.5))) * (d > .042) * smoothstep(.02, .08, rows(v, hinge, down)) * .8)
            return color

        parts.append(solid('Pauldron', plate, paint, 1, .04))
    return parts


def bracer(s, fields, tag='L'):
    """Hard leather with bronze ends on the shield arm, and a red band above the elbow."""
    reach, a, b = arm_line(s, tag)
    E = s.j['elbow' + tag]
    lo, hi = a + .085, a + b - .11
    cuff = shell(fields['arm' + tag], E, .62, lambda x, y, z: .024 + .010 * smoothstep(.030, .012, np.minimum(np.abs(reach(x, y, z) - lo), np.abs(reach(x, y, z) - hi))),
                 lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))
    rim = lambda v: np.minimum(np.abs(reach(*v.T) - lo), np.abs(reach(*v.T) - hi)) < .036

    def paint(v, n, open_):
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.2, .9, grain(v, 9, 1)) * .4)
        t = reach(*v.T)
        color = mix(color, LEATHER_DEEP, (np.abs(np.mod((t - lo) / .085, 1) - .5) < .07) * .8)
        return np.where(rim(v)[:, None], BRONZE, color)

    band = shell(fields['arm' + tag], (s.j['shoulder' + tag] + E) / 2, .3, .020, lambda x, y, z: np.abs(reach(x, y, z) - a * .74) - .034)
    return [solid('Bracer', cuff, paint, lambda v, n, o: rim(v) * 1., .03), solid('Arm band', band, worn(RED, RED_DEEP, RED_LIGHT), 0, .03)]


# ---- Legs ----

def greave(s, fields, tag='L'):
    """Polished steel on the leading shin, gilt at the edges, with a sun at the knee."""
    K, F = s.j['knee' + tag], s.j['foot' + tag]
    A = F + vec(0, 0, .115)
    m = s.shins[1 if tag == 'L' else -1]
    long = float(np.linalg.norm(A - K))
    t, front = along(K, m[:, 2]), along(K, m[:, 0])
    side = along(K, m[:, 1])
    region = lambda x, y, z: np.maximum(np.maximum(.045 - t(x, y, z), t(x, y, z) - long * .97), -front(x, y, z) - .030)
    ridge = lambda x, y, z: .024 + .030 * np.exp(-(side(x, y, z) / .022) ** 2) * (front(x, y, z) > 0)
    plate = shell(fields['leg' + tag], (K + A) / 2, .5, ridge, region)

    def trim(v):
        x, y, z = v.T
        return region(x, y, z) > -.026

    def paint(v, n, open_):
        color = worn(STEEL, (.36, .42, .50), (1, 1, 1))(v, n, open_)
        u, d = rows(v, K, m[:, 1]), rows(v, K, m[:, 2])
        # Engraved scrolls either side of the ridge.
        scroll = np.abs(np.hypot(np.abs(u) - .040, np.mod(d, .15) - .075) - .024) < .005
        return np.where(trim(v)[:, None], GOLD, mix(color, (.34, .36, .46), scroll * .8))

    cop = K + m[:, 0] * .085
    f = Field(cop - .20, cop + .20, .008)
    f.add(ellipsoid(K + m[:, 0] * .045, (.092, .108, .118), m))
    f.cut(ellipsoid(K + m[:, 0] * -.02, (.090, .100, .20), m), .01)
    f.add(ellipsoid(K + m[:, 0] * .135, (.022, .036, .036), m), .006)
    for i in range(10):
        a = i / 10 * 2 * np.pi
        way = m[:, 1] * np.cos(a) + m[:, 2] * np.sin(a)
        f.add(cone(K + m[:, 0] * .132 + way * .036, K + m[:, 0] * .108 + way * .078, .010, .004), .006)
    return [solid('Greave', plate, paint, 1, .035), solid('Knee plate', f, worn(GOLD, GOLD_DEEP, (1, .92, .62)), 1, .03)]


def wraps(s, fields):
    """Linen wound up the other shin, crossed by a leather tie."""
    K, F = s.j['kneeR'], s.j['footR']
    A = F + vec(0, 0, .115)
    m = s.shins[-1]
    long = float(np.linalg.norm(A - K))
    t, x_, y_ = along(K, m[:, 2]), along(K, m[:, 0]), along(K, m[:, 1])
    wound = lambda x, y, z: np.mod((t(x, y, z) + np.arctan2(y_(x, y, z), x_(x, y, z)) / (2 * np.pi) * .080) / .080, 1)
    foot, fm = s.feet[-1]
    over = along(foot + fm[:, 2] * .105, unit(fm[:, 2] - fm[:, 0] * .5))
    layer = shell(fields['legR'], (K + A) / 2, .5, lambda x, y, z: .010 + .018 * wound(x, y, z),
                  lambda x, y, z: np.maximum(np.maximum(.115 - t(x, y, z), t(x, y, z) - long * .98), -over(x, y, z)), .010)

    def paint(v, n, open_):
        p = wound(*v.T)
        color = mix(LINEN, LINEN_SHADE, np.maximum(smoothstep(.22, .0, p), smoothstep(.95, 1, p)) * .9)
        color = mix(color, (.55, .42, .33), smoothstep(.45, 1.0, rows(v, K, m[:, 2]) / long) * .35)
        top = rows(v, K, m[:, 2]) < .150
        return np.where(top[:, None], LEATHER, color)

    return [solid('Leg wraps', layer, paint, 0, .03)]


def sandals(s, fields):
    parts = []
    for side, tag in ((1, 'L'), (-1, 'R')):
        F, m = s.feet[side]
        fwd, up = along(F, m[:, 0]), along(F, m[:, 2])
        center = F + m @ vec(.12, 0, .08)
        straps = ((.045, .0), (.115, .0), (.185, .0))

        def region(x, y, z):
            a, b = fwd(x, y, z), up(x, y, z)
            d = np.minimum.reduce([np.abs(a + b * .35 - at) - .017 for at, _ in straps])
            d = np.minimum(d, np.abs(b - .118 - a * .25) - .020)
            d = np.minimum(d, np.maximum(np.abs(a + .02) - .020, b - .12))
            sole = b - .016
            return np.minimum(np.maximum(d, a - .27), sole)

        f = shell(fields['leg' + tag], center, .33, lambda x, y, z: np.where(up(x, y, z) < .02, .022, .014), region, .005)
        parts.append(solid('Sandal', f, worn(LEATHER, LEATHER_DEEP, LEATHER_WORN), 0, .02))
    return parts


def dress(s, fields, sway):
    return [*belt(s, fields), *baldric(s, fields), *skirt(s, fields, sway), *manica(s, fields), *pauldron(s, fields),
            *bracer(s, fields), *greave(s, fields), *wraps(s, fields), *sandals(s, fields)]
