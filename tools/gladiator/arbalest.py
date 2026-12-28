"""The crossbow man: a spiked helmet over mail, a coat of scales, plate on the shoulder he turns to the enemy, and the bow."""

import numpy as np

import armor
from armor import BRONZE, GOLD, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, RED_LIGHT, STEEL, along, grain, mix, rows, shell, worn
from gear import dropped, held, once, wake
from kalypso import blade
from pieces import BONE, IRON, IRON_DEEP, IRON_LIGHT, boot, locks, rusted
from sdf import Field, box, cone, ellipsoid, smax, smin, smoothstep, solid, tube, unit, vec

# Broad and heavy: the widest trunk of the four on the thickest legs.
BUILD = {'trunk': 1.72, 'arm': 1.46, 'leg': 1.34}
WOOL = np.array((.36, .30, .37))
WOOD, WOOD_DEEP = np.array((.46, .26, .15)), np.array((.24, .12, .08))


@once
def cap():
    """A tall iron cone drawn up to a spike, with a gilt brow, a nose guard and a brow ridge that frowns."""
    f = Field((-.30, -.28, -.16), (.34, .28, .80), .008)
    x, y, z = f.axes()
    t = np.clip((z - .06) / .50, 0, 1)
    # Straight at the brow, drawn in toward the point.
    wide = .238 * (1 - t) ** .72 * (1 - .10 * np.sin(np.pi * t)) + .012
    rho = np.hypot((x + .015) / 1.04, y / .94)
    skin = (rho - wide) * .80
    f.d = smax(smax(skin, -(skin + .022), 0), np.maximum(.045 - z, z - .56), .004).astype(np.float32) * np.ones(f.shape, np.float32)
    f.add(tube([(-.015, 0, .50), (-.015, 0, .60), (-.015, 0, .74)], [.034, .022, .005]), .02)
    f.add(ellipsoid((-.015, 0, .575), (.044, .044, .036)), .006)
    f.add(tube([(-.015 + .248 * np.cos(q), .224 * np.sin(q), .066 + .034 * np.exp(-(q / .55) ** 2)) for q in np.linspace(-np.pi, np.pi, 41)], .024), .006)
    f.add(tube([(.236, 0, .10), (.258, 0, .02), (.252, 0, -.075)], [.026, .028, .024]), .008)
    for q in np.linspace(0, 2 * np.pi, 9)[:-1] + .39:
        f.add(tube([(-.015 + np.cos(q) * w * 1.04, np.sin(q) * w * .94, h) for h, w in ((.10, .232), (.24, .180), (.38, .112), (.52, .030))], .011), .006)
    gilt = lambda v: (v[:, 2] < .108) & (np.hypot(v[:, 0], v[:, 1]) > .205) | (v[:, 2] > .535)

    def paint(v, n, open_):
        return np.where(gilt(v)[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .66))(v, n, open_), rusted(IRON * 1.10)(v, n, open_))

    return [solid('Helmet bowl', f, paint, 1, .05)]


def tail(sway, drift):
    """Crimson horsehair tied under the spike."""
    ring = np.linspace(0, 2 * np.pi, 15)[:-1]
    ways = [vec(np.cos(q) * .55 - .75 - .5 * sway, np.sin(q) * .55 - .5 * drift, .42 + .20 * (i % 2)) for i, q in enumerate(ring)]
    return locks('Helmet tail', [vec(-.015 + np.cos(q) * .03, np.sin(q) * .03, .60) for q in ring], ways, [.36 + .07 * (i % 3) for i in range(14)], .042,
                 (-.55 - .7 * sway, -.9 * drift, -.95), (RED_DEEP, RED, RED_LIGHT), seed=4)


def mail(v, n, open_):
    """Rings, as a fine weave of light and dark."""
    weave = np.sin(v[:, 0] * 150 + v[:, 2] * 60) * np.sin(v[:, 2] * 150 - v[:, 1] * 60) * np.sin(v[:, 1] * 150)
    return mix(worn(IRON * .92, IRON_DEEP, IRON_LIGHT)(v, n, open_), IRON_DEEP, smoothstep(-.05, .35, weave) * .55)


def coif(s, fields):
    """Mail round his head and throat, open at the face, spread over the collar."""
    J, m = s.j['head'], s.head
    ahead, up, side = along(J, m[:, 0]), along(J, m[:, 2]), along(J, m[:, 1])
    low = along(s.trunk(.90), s.axes(.90)[:, 2])
    face = lambda x, y, z: np.maximum(.04 - ahead(x, y, z), (np.hypot(side(x, y, z) / .130, (up(x, y, z) + .030) / .170) - 1) * .13)
    f = shell(fields['body'], (J + s.trunk(.95)) / 2, .60, .024, lambda x, y, z: np.maximum(np.maximum(-low(x, y, z) - .02, up(x, y, z) - .14), -face(x, y, z)), .006)
    return [solid('Coif', f, mail, .85, .03)]


def scaled(s):
    """The coat's paint: rows of iron scales edged with bronze."""
    c, m = s.trunk(.45), s.axes(.45)
    tall, wide = .092, .24

    def paint(v, n, open_):
        h, angle = rows(v, s.trunk(0), m[:, 2]), np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0]))
        row = np.floor(h / tall)
        q = h / tall - row
        across = np.mod(angle / wide + .5 * np.mod(row, 2), 1) - .5
        # Each scale hangs over the row below it: round at the foot, dark where it goes under the next.
        edge = np.hypot(across * 1.9, np.minimum(q - .50, 0) * 1.9)
        color = mix(IRON * .92, IRON_LIGHT * .80, smoothstep(.75, .15, q) * .55)
        color = mix(color, IRON_DEEP, np.maximum(smoothstep(.72, .92, edge), smoothstep(.80, 1, q)) * .85)
        return mix(color, BRONZE, ((edge > .62) & (edge < .78) & (q < .5)) * .55)

    return paint


def under(s, fields, v, color):
    """Wool from the neck down, and where an arm across his chest or a bent back comes through the coat, more of the coat."""
    head, arm = (v - s.j['head']) @ s.head, np.minimum(fields['armL'].sample(v), fields['armR'].sample(v)) < .012
    bare = (head[:, 2] > -.24) & (head[:, 0] > -.02) & (np.linalg.norm(head, axis=1) < .42)
    h = rows(v, s.trunk(0), s.axes(0)[:, 2])
    trunk = (h > 0) & (rows(v, s.trunk(.92), s.axes(.92)[:, 2]) < 0) & ~arm
    return np.where(bare[:, None], color, np.where(trunk[:, None], scaled(s)(v, v, 1), WOOL * .85))


def coat(s, fields):
    """Bronze-edged iron scales from the collar to the hips, laid like a fish's."""
    c, m = s.trunk(.45), s.axes(.45)
    top, bottom = along(s.trunk(.92), s.axes(.92)[:, 2]), along(s.trunk(-.06), s.axes(0)[:, 2])
    # Short in the arm, so that the crimson under it shows, but whole over the chest when an arm lies across it.
    aside = along(s.j['chest'], s.chest[:, 1])
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .20, s.j['elbow' + k], s.j['hand' + k]], .22)[2] for k in 'LR']
    f = shell(fields['waist'], c, .74, .042, lambda x, y, z: np.maximum(np.maximum(top(x, y, z), -bottom(x, y, z)), np.minimum(-np.minimum(arms[0](x, y, z), arms[1](x, y, z)), np.abs(aside(x, y, z)) - .27)), .012)
    return [solid('Coat', f, scaled(s), .8, .04)]


def sleeve(s, fields, tag):
    """Quilted crimson to the wrist, stitched in rings, under an iron forearm."""
    reach, a, b = armor.arm_line(s, tag)
    E, ring = s.j['elbow' + tag], .085
    phase = lambda t: np.mod(t / ring, 1)
    f = shell(fields['arm' + tag], E, .74, lambda x, y, z: .016 + .022 * np.sqrt(np.clip(1 - (phase(reach(x, y, z)) * 2 - 1) ** 2, 0, 1)), lambda x, y, z: np.maximum(-.04 - reach(x, y, z), reach(x, y, z) - (a + b - .085)), .012)

    def paint(v, n, open_):
        p = phase(reach(*v.T))
        return mix(worn(RED, RED_DEEP, RED_LIGHT)(v, n, open_), RED_DEEP, smoothstep(.28, .02, np.minimum(p, 1 - p)) * .85)

    lo, hi = a + .10, a + b - .10
    plate = shell(fields['arm' + tag], E, .62, .050, lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))
    trim = lambda v: np.minimum(np.abs(reach(*v.T) - lo), np.abs(reach(*v.T) - hi)) < .034
    return [solid('Sleeve', f, paint, 0, .035), solid('Sleeve plate', plate, lambda v, n, o: np.where(trim(v)[:, None], worn(BRONZE, GOLD_DEEP, (1, .86, .55))(v, n, o), rusted(STEEL * .85, IRON_DEEP)(v, n, o)), 1, .03)]


def spaulder(s, fields):
    """Three great plates down the shoulder that faces the enemy, and a standing guard for his neck."""
    S, E = s.j['shoulderL'], s.j['elbowL']
    down = unit(E - S)
    out = unit(s.chest[:, 1] + vec(0, 0, .55))
    t, side = along(S, down), along(S, out)
    parts = []
    for start, end, lift in ((.20, .33, .040), (.09, .24, .056), (-.42, .13, .074)):
        f = shell(fields['armL'], S, .48, lambda x, y, z, end=end, lift=lift: lift + .018 * smoothstep(.040, .024, end - t(x, y, z)), lambda x, y, z, start=start, end=end: np.maximum(np.maximum(start - t(x, y, z), t(x, y, z) - end), -.07 - side(x, y, z)), .010)
        parts.append(solid('Spaulder', f, lambda v, n, o, end=end: np.where((end - rows(v, S, down) < .034)[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .62))(v, n, o), rusted(STEEL * .80, IRON_DEEP)(v, n, o)), 1, .04))
    m = s.chest
    base = s.trunk(.93, 0, .20)
    f = Field(base - .32, base + .34, .010)
    arc = [base + m[:, 0] * np.cos(q) * .19 + m[:, 1] * (np.sin(q) * .10 + .04) + m[:, 2] * (.06 + .02 * np.sin(q)) for q in np.linspace(-.5, 3.4, 15)]
    for low, high in zip(arc, arc[1:]):
        mid = (low + high) / 2
        f.add(box(mid + m[:, 2] * .05, (.030, .016, .085), np.stack([unit(high - low), unit(np.cross(m[:, 2], high - low)), m[:, 2]], axis=1), .010), .010)
    f.add(tube([p + m[:, 2] * .135 for p in arc], .020), .008)
    parts.append(solid('Spaulder guard', f, lambda v, n, o: np.where((rows(v, base, m[:, 2]) > .165)[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .62))(v, n, o), rusted(STEEL * .80, IRON_DEEP)(v, n, o)), 1, .04))
    return parts


def hose(s, fields):
    """Dark wool under the skirts."""
    parts = []
    for tag in 'LR':
        T, K, F = (s.j[k + tag] for k in ('hip', 'knee', 'foot'))
        up = along(s.trunk(.05), s.pelvis[:, 2])
        f = shell(fields['leg' + tag], (T + K) / 2, .82, .012, lambda x, y, z: np.maximum(up(x, y, z), F[2] + .12 - z))
        parts.append(solid('Hose', f, lambda v, n, o: mix(WOOL, WOOL * .6, smoothstep(-.1, .9, grain(v, 10, 2)) * .6), 0, .035))
    return parts


def tails(s, fields, sway):
    """The coat's crimson skirts, split before and behind so that he can stride, to the knee."""
    parts = []
    for side in (-1, 1):
        angles = side * np.linspace(.10, np.pi - .10, 60)
        angles = np.sort(angles)
        lengths = .66 + .10 * np.cos(np.abs(angles) - np.pi) + .010 * np.sin(angles * 11)
        parts.append(armor.cloth(s, fields, angles, lengths, sway, hem=.91, offset=.030, pleats=8, flare=.10, pleat=.026))
    return parts


def skirts(s, fields, sway):
    """The skirts and the belt they hang from."""
    parts = tails(s, fields, sway)
    c, m = s.trunk(.10), s.axes(.10)
    up = along(c, m[:, 2])
    f = shell(fields['waist'], c, (.52, .52, .30), .066, lambda x, y, z: np.abs(up(x, y, z)) - .062)
    edge = lambda v: np.abs(rows(v, c, m[:, 2])) > .040
    parts.append(solid('Belt', f, lambda v, n, o: np.where(edge(v)[:, None], BRONZE, mix(LEATHER, LEATHER_DEEP, smoothstep(.2, -.6, grain(v, 6)) * .5)), lambda v, n, o: edge(v) * 1., .03))
    front = c + m[:, 0] * .275
    g = Field(front - .16, front + .16, .008)
    # The hook he used to span lighter bows with.
    g.add(box(front, (.026, .085, .070), m, .02))
    for side in (-1, 1):
        g.add(tube([front + m @ vec(.02, side * .045, .03), front + m @ vec(.065, side * .045, -.03), front + m @ vec(.085, side * .045, -.095), front + m @ vec(.115, side * .045, -.055)], [.020, .019, .016, .010]), .005)
    return [*parts, solid('Buckle', g, worn(GOLD, GOLD_DEEP, (1, .92, .66)), 1, .03)]


@once
def bolts():
    """The quiver: a hard case, open at the top, full of bolts with crimson vanes. Upright along z."""
    f = Field((-.16, -.12, -.34), (.16, .12, .26), .009)
    f.add(box((0, 0, -.06), (.120, .078, .22), None, .04))
    f.cut(box((0, 0, .20), (.096, .056, .12), None, .02), .004)
    f.add(box((0, 0, .135), (.128, .086, .024), None, .02), .004)
    f.add(box((0, 0, -.24), (.126, .084, .030), None, .02), .004)
    trim = lambda v: (np.abs(v[:, 2] - .135) < .028) | (v[:, 2] < -.205)
    parts = [solid('Quiver', f, lambda v, n, o: np.where(trim(v)[:, None], BRONZE, mix(LEATHER, LEATHER_WORN, smoothstep(0, .9, grain(v, 9)) * .5)), lambda v, n, o: trim(v) * 1., .04)]
    g = Field((-.14, -.10, .02), (.14, .10, .40), .008)
    spots = [(-.066, .02), (-.022, -.024), (.024, .024), (.068, -.016), (.0, .0)]
    for i, (x, y) in enumerate(spots):
        high = .30 + .02 * (i % 3)
        g.add(cone((x, y, .05), (x, y, high), .011), .0)
        g.add(box((x, y, high - .055), (.030, .005, .050), None, .003))
        g.add(box((x, y, high - .055), (.005, .030, .050), None, .003))
    parts.append(solid('Quiver bolts', g, lambda v, n, o: np.where((v[:, 2] > .19)[:, None], mix(RED, RED_LIGHT, smoothstep(.2, .34, v[:, 2]) * .5), WOOD * 1.3), 0, .02))
    return parts


def belted(s):
    """Where the dagger's grip is on his belt, left of the buckle, and how it hangs there: slanting across his belly, where all sides but his back show it."""
    m, turn = s.pelvis, lambda a: m[:, 0] * np.cos(a) + m[:, 1] * np.sin(a)
    down = unit(turn(1.25) * np.cos(.45) - m[:, 2] * np.sin(.45))
    out = unit(turn(.60) - down * float(turn(.60) @ down))
    return s.hips + turn(.35) * .47 + m[:, 2] * .17, np.stack([down, np.cross(out, down), out], axis=1)


@once
def sheath():
    """Dark leather with a brass mouth and a brass foot. Along x from the dagger's grip, as the blade is."""
    f = Field((.02, -.13, -.09), (.82, .13, .09), .007)
    f.add(box((.38, 0, 0), (.27, .070, .034), None, .02))
    f.add(cone((.60, 0, 0), (.73, 0, 0), .050, .022), .03)
    f.add(ellipsoid((.74, 0, 0), (.032, .032, .032)), .006)
    f.add(box((.125, 0, 0), (.036, .086, .050), None, .014), .004)
    f.add(box((.33, 0, 0), (.018, .075, .042), None, .01), .004)
    trim = lambda v: (v[:, 0] < .166) | (v[:, 0] > .64) | (np.abs(v[:, 0] - .33) < .021)
    return [solid('Belt sheath', f, lambda v, n, o: np.where(trim(v)[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .66))(v, n, o), mix(LEATHER, LEATHER_DEEP, smoothstep(.2, -.6, grain(v, 9)) * .6)), lambda v, n, o: trim(v) * 1., .035)]


@once
def dagger():
    """A broad soldier's dagger, waisted like a leaf: a gilt bar at each end of a crimson grip."""
    x = np.linspace(.09, .74, 50)
    t = (x - .09) / .65
    wide = (.066 + .024 * np.sin(np.clip(t * 1.5, 0, 1) * np.pi) - .010 * np.sin(np.pi * np.clip(t / .35, 0, 1))) * np.sqrt(np.clip(1 - t ** 3.4, 0, 1)) + .001
    f = Field((-.18, -.13, -.07), (.13, .13, .07), .007)
    f.add(box((.082, 0, 0), (.022, .098, .034), None, .012))
    f.add(ellipsoid((-.125, 0, 0), (.030, .062, .036)))
    g = Field((-.14, -.06, -.06), (.09, .06, .06), .006)
    g.add(cone((-.12, 0, 0), (.08, 0, 0), .030, .028))
    return [blade('Dagger', x, x * 0, wide, .036 * (1 - t ** 3) + .001), solid('Dagger hilt', f, worn(GOLD, GOLD_DEEP, (1, .92, .66)), 1, .035),
            solid('Dagger grip', g, lambda v, n, o: mix(RED, RED_DEEP, (np.mod(v[:, 0] / .040, 1) < .3) * .8), 0, .02)]


def dress(s, fields, sway):
    m = s.pelvis
    at, down = belted(s)
    hip = s.trunk(-.02) - m[:, 1] * .375 + m[:, 0] * -.03
    return [*coat(s, fields), *coif(s, fields), *hose(s, fields), *skirts(s, fields, sway), *sleeve(s, fields, 'R'), *sleeve(s, fields, 'L'), *spaulder(s, fields),
            *[p.moved(leaning(m), hip) for p in bolts()], *[p.moved(down, at) for p in sheath()], *armor.greave(s, fields, 'L'), *armor.greave(s, fields, 'R'), *boot(s, fields, 'L', .55), *boot(s, fields, 'R', .55)]


def leaning(m):
    """The case leans back along his thigh."""
    z = unit(m[:, 2] - m[:, 0] * .35 - m[:, 1] * .10)
    y = unit(m[:, 1] - z * float(m[:, 1] @ z))
    return np.stack([np.cross(y, z), y, z], axis=1)


# ---- The bow: x along the stock from the grip, y across to the left, z up out of the groove ----

BUTT, NUT, SLACK, PROD, STIRRUP = -.50, .20, .80, .98, 1.30


@once
def stock():
    f = Field((-.62, -.12, -.30), (1.12, .12, .14), .0085)
    f.add(box((.42, 0, 0), (.62, .048, .052), None, .018))
    f.add(tube([(-.16, 0, -.01), (-.34, 0, -.045), (BUTT, 0, -.075)], [.052, .062, .074]), .03)
    f.add(box((BUTT + .015, 0, -.085), (.045, .056, .115), None, .02), .02)
    f.cut(box((.66, 0, .058), (.50, .015, .016), None, .004))
    f.add(ellipsoid((NUT, 0, .055), (.042, .042, .036)), .004)
    # The long lever under it.
    f.add(tube([(.16, 0, -.05), (.06, 0, -.125), (-.12, 0, -.145), (-.26, 0, -.165)], [.016, .015, .014, .012]), .004)
    for x in (.36, .66, .90):
        f.add(box((x, 0, 0), (.024, .056, .060), None, .008), .003)
    iron = lambda v: (v[:, 2] < -.095) & (v[:, 0] > -.40) | (np.abs(v[:, 0] - NUT) < .045) & (v[:, 2] > .054) | (v[:, 0] < BUTT + .005)
    band = lambda v: np.minimum.reduce([np.abs(v[:, 0] - x) for x in (.36, .66, .90)]) < .026

    def paint(v, n, open_):
        streak = .5 + .5 * np.sin(v[:, 0] * 26 + np.sin(v[:, 1] * 90) * 2 + v[:, 2] * 40)
        color = mix(mix(WOOD, WOOD_DEEP, streak * .55), WOOD_DEEP, smoothstep(.6, .2, open_) * .6)
        color = np.where(band(v)[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .66))(v, n, open_), color)
        return np.where(iron(v)[:, None], rusted()(v, n, open_), color)

    g = Field((.94, -.22, -.12), (1.42, .22, .12), .009)
    g.add(tube([(1.00, .060, 0), (1.10, .135, 0), (1.24, .140, 0), (STIRRUP, .085, 0), (STIRRUP, -.085, 0), (1.24, -.140, 0), (1.10, -.135, 0), (1.00, -.060, 0)], .024))
    g.add(box((PROD, 0, 0), (.052, .075, .080), None, .015), .01)
    return [solid('Stock', f, paint, lambda v, n, o: (iron(v) | band(v)) * 1., .03), solid('Stirrup', g, rusted(IRON * 1.1), 1, .03)]


bent = {}


def tip(d):
    """Where the end of a limb is, ahead and aside, when the string is drawn by `d`."""
    return PROD - .15 - .24 * d, .88 - .10 * max(0, d)


def limb(d, side):
    """One limb from the stock to its tip: stiff in the middle and whippy at the ends, with the tips turned forward again."""
    x, y = tip(d)
    return np.array([vec(PROD + .035 - (PROD + .035 - x) * t ** 1.7 + .055 * smoothstep(.86, 1, t), side * (.04 + (y - .04) * t), 0) for t in np.linspace(0, 1, 13)])


def string(d):
    """Its two ends, the left one first, and its middle."""
    x, y = tip(d)
    return [vec(x + .055, side * y, .012) for side in (1, -1)], vec(SLACK + (NUT - SLACK) * d, 0, .058)


def limbs(draw, bolt):
    """The steel limbs bend with the string: `draw` 0 is loose and 1 is on the nut. Below 0 it has whipped past."""
    key = (round(draw * 12) / 12, bolt)
    if key not in bent:
        d = key[0]
        tip_x, _ = tip(d)
        parts = []
        f = Field((tip_x - .10, -1.0, -.09), (PROD + .12, 1.0, .09), .011)
        for side in (-1, 1):
            path = list(limb(d, side))
            f.add(tube(path, list(np.linspace(.058, .026, 13))), .01)
            f.add(ellipsoid(path[-1], (.034, .030, .040)), .006)
        wrap = lambda v: (np.abs(v[:, 1]) > .10) & (np.abs(v[:, 1]) < .27)
        parts.append(solid('Limbs', f, lambda v, n, o: np.where(wrap(v)[:, None], mix(RED, RED_DEEP, (np.mod(np.abs(v[:, 1]) / .040, 1) < .3) * .8), worn(STEEL * .92, IRON_DEEP, (1, 1, 1))(v, n, o)), lambda v, n, o: 1. - wrap(v), .04))
        ends, middle = string(d)
        g = Field((min(middle[0], tip_x) - .06, -1.0, -.04), (max(middle[0], tip_x) + .10, 1.0, .11), .010)
        g.add(tube([ends[0], middle, ends[1]], .0165))
        parts.append(solid('String', g, BONE, 0, .03, line=.5))
        if bolt:
            h = Field((NUT - .02, -.09, 0), (1.34, .09, .15), .008)
            h.add(cone((NUT + .02, 0, .074), (1.10, 0, .074), .022))
            h.add(cone((1.08, 0, .074), (1.31, 0, .074), .044, .004), .004)
            for turn in (.6, 2.54, 4.71):
                h.add(box((NUT + .13, np.cos(turn) * .036, .074 + np.sin(turn) * .036), (.080, .034, .006), np.array([[1, 0, 0], [0, np.cos(turn), -np.sin(turn)], [0, np.sin(turn), np.cos(turn)]]), .003))
            parts.append(solid('Bolt', h, lambda v, n, o: np.where((v[:, 0] > 1.07)[:, None], STEEL, np.where(((v[:, 0] < .44) & (np.hypot(v[:, 1], v[:, 2] - .074) > .026))[:, None], RED, WOOD * 1.35)), lambda v, n, o: (v[:, 0] > 1.07) * 1., .03))
        bent[key] = parts
    return bent[key]


def carry(s, pose):
    bow, placed = pose['bow'], pose.get('placed')
    at, aim, side = (vec(p[0], -p[1], p[2]) for p in ((placed['at'], placed['aim'], placed['side']) if placed else (bow['at'], bow['aim'], bow['side'])))
    aim = unit(aim)
    left = -unit(side - aim * float(side @ aim))
    axes = np.stack([aim, left, np.cross(aim, left)], axis=1)
    parts = [p.moved(s.head, s.j['head'] - vec(0, 0, .02)) for p in [*cap(), tail(min(pose['sway'], 1.1), pose.get('drift', 0))]]
    # On his belt until he draws it; there the sheath hides the blade.
    grip, blade_ = held(s, pose) if pose.get('drawn') else belted(s)
    parts += [p.moved(blade_, grip) for p in dagger() if pose.get('drawn') or p.name != 'Dagger']
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts + dropped([p.moved(axes, at) for p in [*stock(), *limbs(bow['draw'], bow['bolt'])]], pose)
