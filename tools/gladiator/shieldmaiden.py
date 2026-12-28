"""Astrid, the shieldmaiden: a blond braid, mail, one plated shoulder, a fur collar, a torn cloak, an axe and a round shield."""

import numpy as np

import armor
from armor import BRONZE, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, RED_LIGHT, along, arm_line, grain, grid, mix, rows, shell, worn
from gear import dropped, held, once, wake
from hanging import BLOND, clear, cloak, combed, lagged, net, plait, rags
from pieces import IRON, IRON_DEEP, IRON_LIGHT, boot, locks, rusted, strap
from sdf import Field, Part, box, cone, ellipsoid, smax, smoothstep, solid, tube, unit, vec

# A woman's body (person.py), strong in the leg. Across the bone she needs a little more than the men, being narrower at rest.
BUILD = {'body': 'woman', 'trunk': 1.60, 'arm': 1.60, 'leg': 1.50, 'head': 1.88, 'foot': 1.62}
WOOL, TEAL, TEAL_DEEP = np.array((.44, .30, .21)), np.array((.13, .47, .49)), np.array((.05, .20, .27))
PELT = np.array((.42, .33, .27)), np.array((.74, .64, .53)), np.array((.95, .90, .80))
STEEL = IRON * 1.18
RADIUS, DISH = .54, .10
HAFT, EYE = .78, .66


# ---- Hair, around the head joint ----

@once
def crown():
    """Hair combed back tight from the brow, with two plaits down either side of it."""
    f = Field((-.36, -.28, -.34), (.30, .28, .26), .0065)
    f.add(ellipsoid((-.018, 0, .012), (.232, .182, .212)))
    f.add(ellipsoid((-.105, 0, -.105), (.130, .138, .150)), .06)
    combed(f, (0, 0, -.02))
    # The face and the throat stay free; the hairline comes down in front of the ears.
    f.cut(ellipsoid((.235, 0, -.095), (.180, .158, .200)), .012)
    f.cut(box((.12, 0, -.30), (.16, .40, .17)), .03)

    def paint(v, n, open_):
        q = np.arctan2(v[:, 1], v[:, 2] + .02)
        strand = np.sin(q * 22) * .6 + np.sin(q * 57 + v[:, 0] * 9) * .4
        color = mix(BLOND[1], BLOND[0], smoothstep(.1, -.9, strand) * .62)
        color = mix(color, BLOND[2], smoothstep(.35, 1, strand) * .55)
        return mix(color, BLOND[0] * .8, smoothstep(.5, .1, open_) * .6)

    parts = [solid('Hair', f, paint, 0, .04, line=.7)]
    for side in (-1, 1):
        for path, wide in (([(.165, .070, .128), (.075, .118, .182), (-.06, .118, .195), (-.17, .080, .120), (-.225, .03, .02)], .030),
                           ([(.105, .142, .065), (.02, .182, .070), (-.10, .170, .040), (-.19, .10, -.02), (-.225, .03, -.08)], .034)):
            path = [vec(x, y * side, z) for x, y, z in path]
            parts.append(plait('Hair plait', path, wide, [p - vec(-.02, 0, 0) for p in path], thin=.8))
        # What came loose at the temple.
        parts.append(locks('Hair wisp', [vec(.115, side * .140, .03), vec(.075, side * .160, .0)], [vec(.25, side * .25, -1), vec(-.05, side * .30, -1)], [.17, .20], .022, (.1, 0, -.4), BLOND, seed=11 + side, line=.5))
    return parts


def braided(s, fields):
    """The line her braid lies along, and which way it faces."""
    J, m = s.j['head'], s.head
    path = np.concatenate([[J + m @ vec(-.10, -.120, -.03), J + m @ vec(-.03, -.175, -.10)], net(s, 'braid')[1:, 0]])
    path = np.concatenate([path[:2], clear(path[2:], fields['body'], .115)])
    return path, np.stack([unit(p - s.trunk(h, -.05)) for p, h in zip(path, np.linspace(1.2, .5, len(path)))])


def loose_hair(s, pose):
    J, m = s.j['head'], s.head
    sway, drift = pose['sway'], pose.get('drift', 0)
    ring = np.linspace(-1, 1, 11)
    roots = [J + m @ vec(-.19 + .05 * abs(q), q * .13, -.10 - .03 * (i % 2)) for i, q in enumerate(ring)]
    ways = [m @ vec(-.60 - .7 * sway, q * .45 - .5 * drift, -.75) for q in ring]
    return locks('Hair loose', roots, ways, [.34 + .06 * (i % 3) for i in range(11)], .046, (-.35 * sway, -.5 * drift, -.55), BLOND, seed=8, line=.5)


def braid(s, fields, pose):
    """The thick one, over the shoulder of her axe arm and down her chest, and the loose hair at her nape."""
    path, out = braided(s, fields) if net(s, 'braid') is not None else (None, None)
    return [*([] if path is None else [plait('Braid', path, .078, out, thin=.66, tie=BRONZE)]), loose_hair(s, pose)]


# ---- What she wears ----

def under(s, fields, v, color):
    """No skin shows where mail or wool gives way: only face, arms and hands are bare."""
    arm = np.minimum(fields['armL'].sample(v), fields['armR'].sample(v)) < .012
    leg = (np.minimum(fields['legL'].sample(v), fields['legR'].sample(v)) < .012) & ~arm
    m, high = s.axes(.45), rows(v, s.trunk(0), s.axes(0)[:, 2])
    trunk = (rows(v, s.trunk(.90), s.axes(.90)[:, 2]) < 0) & ~arm & ((high > 0) | ~leg)
    # Bent double, her back comes through the mail in places, so it is painted as mail.
    return np.where(trunk[:, None], scales(v, s.trunk(.45), m, rows(v, s.trunk(0), m[:, 2])), np.where(leg[:, None], WOOL * .62, color))


def scales(v, center, axes, h):
    """Small iron scales in rows, round at the foot: mail as it reads from far off."""
    tall, wide = .062, .17
    angle = np.arctan2(rows(v, center, axes[:, 1]), rows(v, center, axes[:, 0]))
    row = np.floor(h / tall)
    q = h / tall - row
    across = np.mod(angle / wide + .5 * np.mod(row, 2), 1) - .5
    edge = np.hypot(across * 1.9, np.minimum(q - .50, 0) * 1.9)
    color = mix(STEEL * .95, IRON_LIGHT * .92, smoothstep(.75, .15, q) * .65)
    return mix(color, IRON_DEEP * 1.25, np.maximum(smoothstep(.70, .95, edge), smoothstep(.78, 1, q)) * .72)


def mail(s, fields):
    """Short in the arm, belted, and down to the middle of her thighs."""
    c, m = s.trunk(.45), s.axes(.45)
    top, bottom = along(s.trunk(.94), s.axes(.94)[:, 2]), along(s.trunk(-.02), s.axes(0)[:, 2])
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .24, s.j['elbow' + k], s.j['hand' + k]], .22)[2] for k in 'LR']
    f = shell(fields['waist'], c, .74, .030, lambda x, y, z: np.maximum(np.maximum(top(x, y, z), -bottom(x, y, z)), -np.minimum(arms[0](x, y, z), arms[1](x, y, z))), .010)
    return [solid('Mail', f, lambda v, n, o: mix(scales(v, c, m, rows(v, s.trunk(0), m[:, 2])), IRON_DEEP, smoothstep(.5, .1, o) * .5), .75, .04), tassets(s, fields)]


def tassets(s, fields):
    """What of the mail hangs below the belt."""
    angles = np.linspace(-np.pi, np.pi, 121)[:-1]
    # Longer before and behind than at the hip, and split a hand wide over the axe-side leg.
    lengths = .50 + .05 * np.cos(angles * 2) + .012 * np.sign(np.sin(angles * 21))
    points, v, _ = armor.drape(s, fields, angles, lengths, .050, rows_=24, pleat=.010, pleats=9, flare=.045, taut=60, top=.12)
    points = lagged(s, fields, points, angles, v, lengths, .55, .050)
    verts, faces = grid(points, closed=True)
    h, a = np.repeat(v, len(angles)) * .46, np.tile(angles, len(v))
    row = np.floor(h / .058)
    q, across = 1 - (h / .058 - row), np.mod(a / .17 + .5 * np.mod(row, 2), 1) - .5
    edge = np.hypot(across * 1.9, np.minimum(q - .5, 0) * 1.9)
    color = mix(STEEL * .95, IRON_LIGHT * .92, smoothstep(.75, .15, q) * .6)
    color = mix(color, IRON_DEEP * 1.25, np.maximum(smoothstep(.70, .95, edge), smoothstep(.78, 1, q)) * .72)
    return Part('Pteruges', verts, faces, None, color, .7, .9, 0, .8)


def skirt(s, fields):
    """Red-brown strips to the knee under the mail, no two of a length."""
    angles = np.linspace(-np.pi, np.pi, 169)[:-1]
    strip = np.mod(angles / (2 * np.pi) * 14 + .5, 1) * 2 - 1
    which = np.floor(angles / (2 * np.pi) * 14 + .5).astype(int) % 14
    long = np.array((.70, .60, .73, .64, .70, .58, .68, .74, .62, .70, .60, .72, .63, .67))[which]
    return [rags(s, fields, 'Loincloth', angles, long + .07 - .13 * np.abs(strip) ** 1.6 + .018 * np.sin(angles * 47), .022, pleats=14, pleat=.018, flare=.07)]


def belt(s, fields):
    h, c, m = .145, s.trunk(.145), s.axes(.145)
    up = along(c, m[:, 2])
    f = shell(fields['waist'], c, (.50, .50, .30), .070, lambda x, y, z: np.abs(up(x, y, z)) - .060)

    def paint(v, n, open_):
        t = np.abs(rows(v, c, m[:, 2]))
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.1, .9, grain(v, 7)) * .35)
        return mix(color, LEATHER_DEEP, (np.abs(t - .040) < .007) * .8)

    front = c + m[:, 0] * .285
    g = Field(front - .14, front + .14, .0075)
    g.add(ellipsoid(front, (.030, .088, .088), m))
    g.add(tube([front + m @ vec(.020, np.cos(a) * .078, np.sin(a) * .078) for a in np.linspace(0, 2 * np.pi, 21)], .016), .004)
    g.add(ellipsoid(front + m[:, 0] * .024, (.026, .034, .034), m), .006)
    hip = s.trunk(.0) - m[:, 1] * .335 + m[:, 0] * .13
    turn = np.stack([unit(m[:, 0] * .55 - m[:, 1] * .84), unit(m[:, 0] * .84 + m[:, 1] * .55), m[:, 2]], axis=1)
    bag = Field(hip - .18, hip + .18, .009)
    bag.add(box(hip, (.055, .095, .088), turn, .035))
    bag.add(box(hip + turn[:, 0] * .020 + turn[:, 2] * .035, (.050, .102, .056), turn, .022), .004)
    bag.add(ellipsoid(hip + turn[:, 0] * .075 - turn[:, 2] * .012, (.016, .020, .020)), .004)
    flap = lambda v: rows(v, hip, turn[:, 2]) > -.018
    stud = lambda v: np.linalg.norm(v - (hip + turn[:, 0] * .075 - turn[:, 2] * .012), axis=1) < .027
    return [solid('Belt', f, paint, 0, .03), solid('Buckle', g, worn(IRON * 1.25, IRON_DEEP, IRON_LIGHT), 1, .03),
            solid('Pouch', bag, lambda v, n, o: np.where(stud(v)[:, None], BRONZE, np.where(flap(v)[:, None], worn(LEATHER * 1.15, LEATHER_DEEP, LEATHER_WORN)(v, n, o), LEATHER * .8)), 0, .04)]


def plates(s, fields, tag):
    """Three lames down the shoulder, the top one the largest."""
    S, E = s.j['shoulder' + tag], s.j['elbow' + tag]
    down, out = unit(E - S), unit(s.chest[:, 1] * (1 if tag == 'L' else -1) + vec(0, 0, .55))
    t, side = along(S, down), along(S, out)
    parts = []
    for start, end, lift in ((.16, .27, .040), (.07, .19, .054), (-.40, .10, .070)):
        f = shell(fields['arm' + tag], S, .48, lambda x, y, z, end=end, lift=lift: lift + .016 * smoothstep(.036, .020, end - t(x, y, z)), lambda x, y, z, start=start, end=end: np.maximum(np.maximum(start - t(x, y, z), t(x, y, z) - end), -.06 - side(x, y, z)), .010)
        rim = lambda v, end=end: end - rows(v, S, down) < .030
        parts.append(solid('Spaulder', f, lambda v, n, o, rim=rim: np.where(rim(v)[:, None], worn(IRON_LIGHT * .85, IRON, IRON_LIGHT)(v, n, o), worn(STEEL * .98, IRON_DEEP, IRON_LIGHT)(v, n, o)), 1, .04))
    return parts


def collar(s, fields):
    """A teal scarf wound twice, over it the pelt: round her neck behind and heaped on the shield shoulder."""
    m, c = s.axes(.95), s.trunk(.96, .01)
    f = Field(s.trunk(.95) - .36, s.trunk(.95) + .36, .010)
    for high, wide, thick, lean in ((.075, .170, .056, .10), (-.015, .215, .064, .26)):
        f.add(tube([c + m @ vec(np.cos(a) * wide + .02, np.sin(a) * wide * 1.05, high - lean * wide * (np.cos(a) + .2)) for a in np.linspace(0, 2 * np.pi, 25)], thick), .012)
    # One end hangs on her chest.
    f.add(tube([c + m @ vec(.225, .05, -.07), c + m @ vec(.262, .015, -.17), c + m @ vec(.262, -.01, -.26)], [.062, .066, .040]), .03)
    x, y, z = f.axes()
    f.d += (.007 * np.sin((x - c[0]) * 22 + (z - c[2]) * 74 + (y - c[1]) * 16)).astype(np.float32)
    crease = lambda v: np.sin((v[:, 0] - c[0]) * 22 + (v[:, 2] - c[2]) * 74 + (v[:, 1] - c[1]) * 16)
    scarf = solid('Scarf', f, lambda v, n, o: mix(mix(TEAL, TEAL_DEEP, smoothstep(.75, .15, o) * .8), TEAL_DEEP, smoothstep(.2, 1, crease(v)) * .55), 0, .05)
    roots, ways, lengths = [], [], []
    left = s.j['shoulderL'] - s.trunk(.95)
    for row, (reach, drop, long) in enumerate(((.17, .075, .16), (.27, .030, .19), (.36, -.045, .20))):
        count = 15 + row * 7
        for a in np.arange(count) / count * 2 * np.pi + row * .17:
            # Open in front, and short of the plates on the axe arm.
            if np.cos(a) > (.45 if np.sin(a) > 0 else -.05) or row == 2 and np.sin(a) < -.35:
                continue
            out = m[:, 0] * np.cos(a) * .72 + m[:, 1] * np.sin(a) * 1.12
            heap = max(0, np.sin(a))
            roots.append(s.trunk(.99, -.03) + out * reach + m[:, 2] * (drop + .03 * heap))
            ways.append(out * .95 + m[:, 2] * (.30 - row * .30))
            lengths.append(long * (1 + .25 * heap))
    # A second heap right on the shoulder, over the top plate's place.
    over = s.trunk(.95) + left * .86 + vec(0, 0, .13)
    for i, a in enumerate(np.linspace(0, 2 * np.pi, 15)[:-1]):
        way = s.chest[:, 0] * np.cos(a) + s.chest[:, 1] * np.sin(a)
        for far, long, rise in ((.03, .13, .55), (.10, .17, -.05)):
            roots.append(over + way * far - vec(0, 0, far * .5))
            ways.append(way + vec(0, 0, rise))
            lengths.append(long)
    return [scarf, locks('Collar', roots, ways, lengths, .056, (0, 0, -.45), PELT, seed=6, line=.45)]


def bracer(s, fields, tag):
    """Hard leather laced from wrist to elbow, with fur at the top of it."""
    reach, a, b = arm_line(s, tag)
    E, H = s.j['elbow' + tag], s.j['hand' + tag]
    lo, hi = a + .10, a + b - .085
    f = shell(fields['arm' + tag], E, .62, .030, lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))
    lace = lambda v: np.abs(np.mod((reach(*v.T) - lo) / .078, 1) - .5) < .13
    parts = [solid('Manica', f, lambda v, n, o: np.where(lace(v)[:, None], LEATHER_DEEP, worn(LEATHER * 1.1, LEATHER_DEEP, LEATHER_WORN)(v, n, o)), 0, .03)]
    way = unit(H - E)
    side = unit(np.cross(way, vec(.2, .3, 1)))
    ring = [side * np.cos(q) + np.cross(way, side) * np.sin(q) for q in np.linspace(0, 2 * np.pi, 15)[:-1]]
    parts.append(locks('Bracer fur', [E + way * .125 + o * .080 for o in ring], [o * .62 - way * .75 for o in ring], [.115] * 14, .036, (0, 0, -.1), PELT, seed=5))
    return parts


def hose(s, fields):
    parts = []
    for tag in 'LR':
        T, K = s.j['hip' + tag], s.j['knee' + tag]
        up, down = along(s.trunk(.05), s.pelvis[:, 2]), along(K, unit(s.j['foot' + tag] + vec(0, 0, .115) - K))
        f = shell(fields['leg' + tag], (T + K) / 2, .82, .016, lambda x, y, z: np.maximum(up(x, y, z), down(x, y, z) - .32))
        crease = lambda v, K=K: np.sin(rows(v, K, unit(T - K)) * 34 + grain(v, 7) * 2)
        parts.append(solid('Hose', f, lambda v, n, o, crease=crease: mix(WOOL, WOOL * .55, smoothstep(.2, 1, crease(v)) * .45 + smoothstep(.7, .2, o) * .3), 0, .035))
    return parts


def dress(s, fields, sway):
    return [*hose(s, fields), *skirt(s, fields), *mail(s, fields), strap(s, fields, -1), *belt(s, fields), *cloak(s, fields), *plates(s, fields, 'R'), *plates(s, fields, 'L')[:2],
            *collar(s, fields), *bracer(s, fields, 'R'), *bracer(s, fields, 'L'), *boot(s, fields, 'L', fur=PELT), *boot(s, fields, 'R', fur=PELT)]


# ---- In her hands ----

@once
def shield():
    """Planks painted in quarters, four iron bands from a round boss to an iron rim. Its face looks along x."""
    r, a = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 2 * np.pi, 181))
    y, z = r * RADIUS * np.cos(a), r * RADIUS * np.sin(a)
    dome = lambda q: DISH * (1 - q ** 2)
    noise = grain(np.stack([y, z, y * 0], axis=-1).reshape(-1, 3), 8, 4).reshape(y.shape)
    plank = np.abs(np.mod(y / .125 + .5, 1) - .5)
    wood = mix(mix((.60, .38, .22), (.44, .26, .15), smoothstep(-.2, .8, np.sin(z * 9 + np.floor(y / .125 + .5) * 2.4))), (.20, .11, .08), smoothstep(.09, .02, plank))
    paint = mix(mix(RED, RED_DEEP, smoothstep(.2, 1.1, noise) * .35), RED_DEEP * .8, smoothstep(.09, .02, plank) * .8)
    # Three quarters keep their paint and one has lost it to the axes of others.
    bare = (y < 0) & (z < 0)
    chipped = smoothstep(.72, .95, noise + r * .25)
    color = np.where(bare[..., None], wood, mix(paint, wood, chipped * .85))
    rng = np.random.default_rng(9)
    cuts = np.zeros_like(y)
    for _ in range(12):
        p, way, long = rng.uniform(-.38, .38, 2), rng.uniform(0, np.pi), rng.uniform(.08, .22)
        d, off = (y - p[0]) * np.cos(way) + (z - p[1]) * np.sin(way), np.abs(-(y - p[0]) * np.sin(way) + (z - p[1]) * np.cos(way))
        cuts = np.maximum(cuts, smoothstep(.009, .004, off) * (np.abs(d) < long / 2))
    color = mix(color, (.30, .17, .10), cuts * .9)
    verts, faces = grid(np.stack([dome(r) - cuts * .010, y, z], axis=-1))
    parts = [Part('Shield face', verts, faces, None, color.reshape(-1, 3), 0)]
    verts, faces = grid(np.stack([dome(r) - .040, y, z], axis=-1))
    parts.append(Part('Shield back', verts, faces[:, ::-1], None, wood.reshape(-1, 3) * .8))
    f = Field((-.08, -.64, -.64), (.17, .64, .64), .011)
    f.add(tube([(-.010, np.cos(q) * RADIUS, np.sin(q) * RADIUS) for q in np.linspace(0, 2 * np.pi, 49)], .036), .004)
    for k in range(4):
        q = k * np.pi / 2
        way, across = vec(0, np.cos(q), np.sin(q)), vec(0, -np.sin(q), np.cos(q))
        for t0, t1 in zip(np.linspace(.12, .88, 8), np.linspace(.22, .99, 8)):
            # Broad at both ends, narrow between.
            mid = (t0 + t1) / 2
            wide = .034 + .050 * abs(mid - .56) ** 1.4 * 2.2
            lies = unit(way * (t1 - t0) * RADIUS + vec(dome(t1) - dome(t0), 0, 0))
            f.add(box(way * mid * RADIUS + vec(dome(mid) + .004, 0, 0), (.055, wide, .014), np.stack([lies, across, np.cross(lies, across)], axis=1), .006), .008)
        for t in (.42, .88):
            f.add(ellipsoid(way * t * RADIUS + vec(dome(t) + .022, 0, 0), (.016, .020, .020)), .003)
        d = q + np.pi / 4
        for e in (d - .3, d, d + .3):
            f.add(ellipsoid((.024, np.cos(e) * RADIUS, np.sin(e) * RADIUS), (.016, .018, .018)), .003)
    parts.append(solid('Shield rim', f, rusted(IRON * 1.12), 1, .03))
    g = Field((.02, -.20, -.20), (.26, .20, .20), .008)
    g.add(ellipsoid((DISH - .01, 0, 0), (.030, .168, .168)))
    g.add(ellipsoid((DISH, 0, 0), (.115, .118, .118)), .02)
    parts.append(solid('Boss', g, worn(STEEL, IRON_DEEP, IRON_LIGHT), 1, .04))
    bar = Field((-.04, -.22, -.06), (.10, .22, .06), .010)
    bar.add(cone((.03, -.19, 0), (.03, .19, 0), .024))
    parts.append(solid('Grip bar', bar, LEATHER, 0, .03))
    return parts


def outline(x, y, corners):
    """Signed distance to a flat polygon."""
    p = np.asarray(corners, np.float32)
    best, inside = np.full(np.broadcast(x, y).shape, 9., np.float32), np.zeros(np.broadcast(x, y).shape, bool)
    for (ax, ay), (bx, by) in zip(p, np.roll(p, -1, 0)):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - t * ex, y - ay - t * ey))
        crosses = ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay if by != ay else 1e-9) + ax)
        inside ^= crosses
    return np.where(inside, -best, best)


@once
def axe():
    """A bearded axe. The haft runs along x from the hand, the edge looks along y and the beard hangs back toward the hand."""
    h = Field((-.26, -.07, -.07), (HAFT + .06, .07, .07), .0075)
    h.add(tube([(-.20, .012, 0), (-.05, 0, 0), (.25, .006, 0), (HAFT, 0, 0)], [.034, .029, .030, .034]))
    h.add(ellipsoid((-.215, .014, 0), (.040, .046, .042)), .01)

    def wood(v, n, open_):
        winding = np.abs(((v[:, 0] * 15 + np.arctan2(v[:, 2], v[:, 1]) / (2 * np.pi)) % 1) - .5)
        color = mix((.50, .31, .18), (.30, .17, .10), smoothstep(-.2, .9, grain(v * vec(.4, 3, 3), 12)))
        return np.where((v[:, 0] < .16)[:, None], mix(LEATHER, LEATHER_DEEP, smoothstep(.34, .5, winding)), color)

    arc = [(EYE - .03 + np.cos(q) * .255, .100 + np.sin(q) * .250) for q in np.linspace(.42, 2.42, 15)]
    corners = [(EYE + .070, -.055), (EYE + .062, .050), (EYE + .115, .120), *arc, (EYE - .150, .165), (EYE - .080, .095), (EYE - .060, .040), (EYE - .070, -.055)]
    f = Field((EYE - .30, -.14, -.09), (EYE + .30, .42, .09), .0075)
    x, y, z = f.axes()
    flat = outline(x[:, :, 0], y[:, :, 0], corners)[:, :, None]
    # Thick at the eye, thin along the cheek, ground to an edge.
    thick = .050 - .036 * smoothstep(.03, .20, y) - .010 * smoothstep(.045, .0, -flat) * (y > .16)
    f.d = smax(flat, np.abs(z) - thick, .008).astype(np.float32)
    f.add(box((EYE, -.055, 0), (.052, .050, .044), None, .012), .012)

    def iron(v, n, open_):
        d = -outline(v[:, 0], v[:, 1], corners)
        ground = (v[:, 1] > .17) & (d < .050)
        color = rusted(IRON * 1.05)(v, n, open_)
        # A line of knots cut into the cheek.
        knot = np.abs(d - .078) < .007
        color = mix(color, IRON_DEEP, (knot & (v[:, 1] > .07)) * .7)
        return np.where(ground[:, None], mix(IRON_LIGHT, IRON, smoothstep(.02, .05, d) * .5), color)

    return [solid('Haft', h, wood, 0, .03), solid('Axe head', f, iron, 1, .04)]


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [p.moved(s.head * (BUILD['head'] / 2.02), s.j['head']) for p in crown()]
    parts += braid(s, s.fields, pose)
    parts += dropped([p.moved(axes, grip) for p in axe()], pose)
    parts += [p.moved(s.board, s.j['handL'] - s.board[:, 0] * .03) for p in shield()]
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
