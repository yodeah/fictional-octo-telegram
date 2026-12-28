"""Brutus, the brawler: a bare chest, a crest of hair in his team's color, a belt as wide as a hand and a block of stone on a pole."""

import numpy as np

import armor
from armor import GOLD, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, RED_LIGHT, along, arm_line, grain, grid, merged, mix, rows, shell, worn
from gear import dropped, held, once, wake
from pieces import IRON, IRON_DEEP, IRON_LIGHT, locks, rusted
from sdf import Field, Part, box, cone, ellipsoid, smoothstep, solid, tube, unit, vec

# The heaviest of them: a barrel of a trunk on legs that can carry it.
BUILD = {'trunk': 1.78, 'arm': 1.72, 'leg': 1.66, 'head': 1.90, 'foot': 1.62, 'face': {'brow': (np.array((.13, .075, .06)), .0165), 'beard': 1.35, 'chin': .16}}
HIDE, HIDE_DEEP, HIDE_WORN = LEATHER * .72, LEATHER_DEEP * .75, LEATHER_WORN * .82
STONE, STONE_DEEP, STONE_LIGHT = np.array((.49, .50, .55)), np.array((.24, .24, .31)), np.array((.80, .81, .83))
SCALP, SCAR, SCAR_EDGE = np.array((.50, .36, .31)), np.array((.93, .66, .58)), np.array((.52, .22, .18))


def marked(s, fields, v, color):
    """The shadow of shaved hair round the crest and on the jaw, and the scar that runs through his left brow."""
    q = (v - s.j['head']) @ s.head
    on = (np.abs(q[:, 1]) + np.abs(q[:, 0]) * .4 < .42) & (q[:, 2] > -.30)
    # The hairline comes down behind the temples to the nape.
    hair = smoothstep(-.02, .05, q[:, 2] - .10 * smoothstep(-.02, .16, q[:, 0]) - .06) + smoothstep(.02, -.06, q[:, 0]) * smoothstep(-.16, -.08, q[:, 2])
    color = mix(color, SCALP, np.clip(hair, 0, 1) * on * .58)
    along_, off = (q[:, 2] + .02), q[:, 1] - .085 - (q[:, 2] + .02) * .22
    line = on * (q[:, 0] > .02) * smoothstep(.135, .115, np.abs(along_))
    color = mix(color, SCAR_EDGE, smoothstep(.017, .009, np.abs(off)) * line * .8)
    return mix(color, SCAR, smoothstep(.007, .003, np.abs(off)) * line)


def crest(s, pose):
    """Hair stiff with fat from his brow to his nape, combed back; the ends come late when he turns or stops."""
    J, m, k = s.j['head'], s.head, BUILD['head'] / 2.02
    back, aside = min(pose['sway'], 1.1), pose.get('drift', 0)
    roots, ways, lengths = [], [], []
    for i, a in enumerate(np.linspace(.52, 3.30, 17)):
        out = vec(np.cos(a), 0, np.sin(a))
        tall = .275 * np.sin(np.clip((a - .25) / 3.25, 0, 1) * np.pi) ** .45
        for side in (-1, 0, 1):
            roots.append(J + (m @ (vec(-.018, side * .026, .012) + out * vec(.205, 0, .190))) * k)
            ways.append(m @ (out + vec(-.62 - .45 * back, side * .10 - .55 * aside, .10)))
            lengths.append(tall * (1.08 if side == 0 else .90) * (1 + .10 * (i % 2)))
    return locks('Crest', roots, ways, lengths, .066, m @ vec(-.55 - .5 * back, -.5 * aside, -.18), (RED_DEEP, RED, RED_LIGHT), seed=4, line=.6)


def girdle(field, c, u, w, half, most, lift, even=.05):
    """A band laid once round the trunk, by feeling outward from its middle `c`, so that it stays whole however arms and thighs
    push at it: points by width and angle, the angle from `u` toward `w`. `most` is how far out it may go, `lift` how thick it is
    over its width, and `even` how much its edges may differ from its middle."""
    around, across = np.linspace(0, 2 * np.pi, 121)[:-1], np.linspace(-1, 1, len(lift))
    ways = np.cos(around)[:, None] * u + np.sin(around)[:, None] * w
    n, r = np.cross(u, w), np.linspace(.12, .66, 91)
    far = np.empty((len(across), len(around)))
    for i, q in enumerate(across):
        points = c + n * q * half + ways[:, None] * r[None, :, None]
        outside = field.sample(points.reshape(-1, 3)).reshape(len(around), len(r)) > 0
        far[i] = np.minimum(np.where(outside.any(1), r[np.argmax(outside, axis=1)], .66), most(around))
    for _ in range(3):
        far = np.maximum(far, (np.roll(far, 1, 1) + np.roll(far, -1, 1)) / 2)
        far = (np.roll(far, 1, 1) + 2 * far + np.roll(far, -1, 1)) / 4
    middle = far[len(across) // 2]
    far = np.clip(far, middle - even, middle + even)
    points = c + n * (across * half)[:, None, None] + ways[None] * (far + np.asarray(lift)[:, None])[:, :, None]
    verts, faces = grid(points.astype(np.float32), closed=True)
    return points, ways, verts, faces, np.repeat(across, len(around)), np.tile(around, len(across))


def harness(s, fields):
    """One strap from his left shoulder to the right hip."""
    m = s.axes(.55)
    c, u, w = s.trunk(.52), m[:, 0], unit(m[:, 2] * .84 + m[:, 1] * .54)
    n = np.cross(u, w)
    points, ways, verts, faces, t, a = girdle(fields['man'], c, u, w, .052, lambda a: .44 + .12 * np.abs(np.sin(a)), (-.02, .022, .030, .030, .030, .022, -.02))
    t = np.abs(t)
    color = mix(HIDE * 1.15, HIDE_WORN, smoothstep(.1, .8, grain(verts, 7, 2)) * .45)
    stud = np.hypot((np.mod(a / .24, 1) - .5) * .24 * .36, t * .052) < .016
    color = np.where(stud[:, None], IRON_LIGHT * .85, mix(color, HIDE_DEEP, (t > .6) * .6))
    parts = [Part('Harness', verts, faces, None, color, stud * 1., np.where(t > .9, .5, 1.))]
    # The buckle over his heart.
    at = 14
    front, out = points[3, at], unit(ways[at])
    axes = np.stack([out, n, np.cross(out, n)], axis=1)
    f = Field(front - .13, front + .13, .0065)
    for y, z, h in ((.072, 0, (.016, .014, .078)), (-.072, 0, (.016, .014, .078)), (0, .068, (.016, .082, .014)), (0, -.068, (.016, .082, .014)), (0, 0, (.014, .012, .070))):
        f.add(box(front + axes @ vec(.012, y, z), h, axes, .006), .006)
    return [*parts, solid('Harness buckle', f, worn(IRON * 1.35, IRON_DEEP, IRON_LIGHT), 1, .03)]


def belt(s, fields):
    """Two fingers thick and a hand and a half wide, iron along both edges, with a plate like the boss of a shield."""
    c, m = s.trunk(.165), s.axes(.165)
    half = .100
    points, ways, verts, faces, t, a = girdle(fields['waist'], c, m[:, 0], m[:, 1], half, lambda a: .40 + .06 * np.abs(np.sin(a)),
                                              (-.02, .060, .072, .072, .056, .050, .050, .050, .056, .072, .072, .060, -.02), .035)
    t = np.abs(t)
    rim, stud = t > .60, np.hypot((np.mod(a / .27, 1) - .5) * .27 * .36, t * half) < .027
    color = np.where((rim | stud)[:, None], mix(IRON * 1.15, IRON_DEEP, (t > .9) * .6), mix(HIDE, HIDE_WORN, smoothstep(.1, .9, grain(verts, 7)) * .4))
    strap = Part('Belt', verts, faces, None, mix(color, HIDE_DEEP, ((t > .45) & (t < .60)) * .7), (rim | stud) * 1., np.where(t > .9, .5, np.where((t > .45) & (t < .60), .6, 1.)))

    front = points[6, 0]
    g = Field(front - .22, front + .22, .0085)
    g.add(ellipsoid(front, (.050, .150, .150), m))
    ring = lambda far, thick, out: tube([front + m @ vec(out, np.cos(a) * far, np.sin(a) * far) for a in np.linspace(0, 2 * np.pi, 33)], thick)
    g.add(ring(.140, .022, .022), .004)
    g.add(ring(.078, .012, .046), .004)
    g.add(ellipsoid(front + m[:, 0] * .046, (.040, .048, .048), m), .008)
    for k in range(8):
        a = (k + .5) * np.pi / 4
        g.add(ellipsoid(front + m @ vec(.044, np.cos(a) * .108, np.sin(a) * .108), (.016, .014, .014), m), .003)

    def plate(v, n, open_):
        q = np.hypot(rows(v, front, m[:, 1]), rows(v, front, m[:, 2]))
        return np.where(((q > .116) | (q < .052))[:, None], worn(GOLD, GOLD_DEEP, (1, .92, .62))(v, n, open_), worn(IRON * 1.1, IRON_DEEP, IRON_LIGHT)(v, n, open_))

    return [strap, solid('Buckle', g, plate, 1, .035)]


def kilt(s, fields, sway):
    """Torn cloth to the knee, and over it thick straps of hide with iron at their ends, apart enough for the cloth to show."""
    angles = np.linspace(-np.pi, np.pi, 169)[:-1]
    lengths = .54 + .06 * np.exp(-(angles / .5) ** 4) + .022 * np.sin(angles * 7 + 1) + .024 * np.abs(np.mod(angles * 5.5, 2) - 1)
    parts = [armor.cloth(s, fields, angles, lengths, sway, hem=2, offset=.024, pleat=.030, pleats=12, flare=.095)]
    strips = []
    for i in range(11):
        a = (i + .5) / 11 * 2 * np.pi - np.pi + np.linspace(-.185, .185, 7)
        points, v, _ = armor.drape(s, fields, a, np.full(7, .385 if i % 2 else .420), .062, rows_=20, sway=[x * .55 for x in sway], flare=.055, top=.045)
        across = np.linspace(-1, 1, 7)
        # Its edges turn in, so that it looks as thick as it is.
        points -= (s.pelvis[:, 0] * np.cos(a.mean()) + s.pelvis[:, 1] * np.sin(a.mean())) * (np.abs(across) > .9)[None, :, None] * .034
        points[-1, :, 2] += .034 * across ** 2
        points[-2, :, 2] += .012 * across ** 2
        verts, faces = grid(points)
        t, u = np.repeat(v, 7), np.tile(np.abs(across), len(v))
        color = mix(mix(HIDE * 1.1, HIDE_DEEP, smoothstep(.6, 1, np.sin(t * 22) * .5 + .5) * .5), HIDE_WORN, ((u > .6) & (u < .9)) * .6)
        iron = (t > .76) | ((t > .36) & (t < .46) & (u < .5))
        color = np.where(iron[:, None], mix(IRON * 1.2, IRON_DEEP, (t < .81) * (t > .7) * .7), color)
        strips.append(Part('Strip', verts, faces, None, color, iron * 1., np.where(u > .9, .55, 1.)))
    return [*parts, merged('Pteruges', strips)]


def bracer(s, fields, tag):
    """Dark hide from wrist to elbow, three rows of iron studs."""
    reach, a, b = arm_line(s, tag)
    E, H = s.j['elbow' + tag], s.j['hand' + tag]
    lo, hi = a + .075, a + b - .085
    way = unit(H - E)
    p = unit(np.cross(way, vec(.2, .3, 1)))
    q = np.cross(way, p)
    px, qx = along(E, p), along(E, q)

    def stud(x, y, z):
        t, r = (reach(x, y, z) - lo) / (hi - lo) * 3, np.arctan2(qx(x, y, z), px(x, y, z)) / (2 * np.pi) * 6
        return np.hypot((np.mod(t, 1) - .5) * (hi - lo) / 3, (np.mod(r + .5 * (np.floor(t) % 2), 1) - .5) * .13)

    edge = lambda x, y, z: np.minimum(np.abs(reach(x, y, z) - lo), np.abs(reach(x, y, z) - hi)) < .024
    f = shell(fields['arm' + tag], E, .62, lambda x, y, z: .028 + .020 * smoothstep(.026, .012, stud(x, y, z)) + .010 * edge(x, y, z), lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))
    iron = lambda v: (stud(*v.T) < .024) & ~edge(*v.T)

    def paint(v, n, open_):
        color = mix(HIDE, HIDE_WORN, smoothstep(.2, .9, grain(v, 9, 1)) * .35)
        color = np.where(edge(*v.T)[:, None], HIDE_DEEP, color)
        return np.where(iron(v)[:, None], IRON_LIGHT * .85, color)

    return [solid('Manica', f, paint, lambda v, n, o: iron(v) * 1., .03)]


def band(s, fields, tag):
    """A strip of his team's cloth tied round the upper arm."""
    reach, a, _ = arm_line(s, tag)
    f = shell(fields['arm' + tag], (s.j['shoulder' + tag] + s.j['elbow' + tag]) / 2, .3, .024, lambda x, y, z: np.abs(reach(x, y, z) - a * .66) - .044)
    return solid('Arm band', f, lambda v, n, o: mix(worn(RED, RED_DEEP, RED_LIGHT)(v, n, o), RED_DEEP, smoothstep(.4, 1, np.sin(reach(*v.T) * 190)) * .6), 0, .03)


def boot(s, fields, tag):
    """Hard leather to under the knee on a thick sole. The foot's own up and down count only close to the foot: on a leg kicked
    straight out, the whole of it would else lie under the sole."""
    K, F = s.j['knee' + tag], s.j['foot' + tag]
    A = F + vec(0, 0, .115)
    side = 1 if tag == 'L' else -1
    m, (_, fm) = s.shins[side], s.feet[side]
    long = float(np.linalg.norm(A - K))
    t, up = along(K, m[:, 2]), along(F, fm[:, 2])
    foot = lambda x, y, z: np.maximum(up(x, y, z) - .20, long * .45 - t(x, y, z))
    calf = lambda x, y, z: np.maximum(.10 - t(x, y, z), t(x, y, z) - long * 1.05)
    # Laid on the whole man, near this leg: his calf is too thick for the sleeve that sets one leg apart from the other.
    near = tube([K, A, F + fm @ vec(.30, 0, .06)], [.34, .30, .27])[2]
    f = shell(fields['man'], (K + F) / 2 + fm[:, 0] * .08, .62, lambda x, y, z: .022 + .014 * ((up(x, y, z) < .035) & (t(x, y, z) > long * .45)), lambda x, y, z: np.maximum(np.minimum(calf(x, y, z), foot(x, y, z)), near(x, y, z)), .006)

    def paint(v, n, open_):
        d = rows(v, K, m[:, 2])
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.1, .9, grain(v, 8, 6)) * .4)
        color = mix(color, LEATHER_DEEP, (np.abs(np.mod(d / .13, 1) - .5) < .10) * .75)
        return np.where(((rows(v, F, fm[:, 2]) < .03) & (d > long * .45))[:, None], LEATHER_DEEP * .7, color)

    return solid('Boot', f, paint, 0, .03)


def shin(s, fields, tag):
    """A bar of black iron strapped over the boot, and a cap for the knee."""
    K, A = s.j['knee' + tag], s.j['foot' + tag] + vec(0, 0, .115)
    m, long = s.shins[1 if tag == 'L' else -1], float(np.linalg.norm(A - s.j['knee' + tag]))
    t, front, side = along(K, m[:, 2]), along(K, m[:, 0]), along(K, m[:, 1])
    f = shell(fields['leg' + tag], (K + A) / 2, .5, lambda x, y, z: .046 + .022 * np.exp(-(side(x, y, z) / .024) ** 2), lambda x, y, z: np.maximum(np.maximum(.10 - t(x, y, z), t(x, y, z) - long * .86), .020 - front(x, y, z)))
    f.add(ellipsoid(K + m[:, 0] * .085, (.062, .092, .098), m), .012)
    f.cut(ellipsoid(K + m[:, 0] * .01, (.085, .088, .16), m), .008)
    f.add(ellipsoid(K + m[:, 0] * .150, (.022, .028, .028), m), .004)
    paint = rusted(IRON * .88)
    line = lambda v: np.abs(np.mod(rows(v, K, m[:, 2]) / .16, 1) - .5) < .07
    return solid('Greave', f, lambda v, n, o: mix(paint(v, n, o), IRON_DEEP, line(v) * .6), 1, .035)


def dress(s, fields, sway):
    parts = [*kilt(s, fields, sway), *harness(s, fields), *belt(s, fields), band(s, fields, 'L')]
    for tag in 'LR':
        parts += [*bracer(s, fields, tag), boot(s, fields, tag), shin(s, fields, tag)]
    return parts


@once
def hammer():
    """A block of quarried stone in two iron bands, on a dark pole as long as a man. x runs along the haft, y to a face."""
    h = Field((-.72, -.10, -.10), (1.90, .10, .10), .010)
    h.add(tube([(-.62, 0, 0), (-.2, .004, 0), (.6, -.004, 0), (1.80, 0, 0)], [.046, .042, .044, .052]))

    def wood(v, n, open_):
        streak = grain(v * vec(.5, 4, 4), 9)
        color = mix((.30, .175, .11), (.16, .085, .06), smoothstep(-.3, .8, streak))
        winding = np.abs(((v[:, 0] * 12 + np.arctan2(v[:, 2], v[:, 1]) / (2 * np.pi)) % 1) - .5)
        grip = ((v[:, 0] > -.56) & (v[:, 0] < -.26)) | ((v[:, 0] > -.14) & (v[:, 0] < .16))
        color = np.where(grip[:, None], mix(LEATHER * 1.1, LEATHER_DEEP, smoothstep(.34, .5, winding)), color)
        # A rag in his team's color under the head.
        rag = (v[:, 0] > 1.06) & (v[:, 0] < 1.26)
        return np.where(rag[:, None], mix(RED, RED_DEEP, smoothstep(.30, .5, winding) * .8), color)

    b = Field((-.80, -.12, -.12), (-.52, .12, .12), .008)
    b.add(cone((-.70, 0, 0), (-.56, 0, 0), .066, .058))
    b.add(cone((-.78, 0, 0), (-.68, 0, 0), .020, .056), .02)
    b.add(tube([vec(-.565, np.cos(a) * .056, np.sin(a) * .056) for a in np.linspace(0, 2 * np.pi, 17)], .016), .004)

    f = Field((1.26, -.50, -.30), (1.94, .50, .30), .012)
    f.add(box((1.573, 0, 0), (.212, .400, .212), None, .035))
    # The corners are knocked off, some more than others.
    rng = np.random.default_rng(5)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1):
                way = unit(vec(x, y * rng.uniform(.6, 1.1), z))
                spot = vec(1.573 + x * .212, y * .400, z * .212)
                axes = np.stack([way, unit(np.cross(way, vec(.3, 1, .2))), np.cross(way, unit(np.cross(way, vec(.3, 1, .2))))], axis=1)
                f.cut(box(spot + way * (.085 - rng.uniform(.030, .062)), (.085, .3, .3), axes, .004), .012)
    for _ in range(9):
        x, y = rng.uniform(-.2, .2), rng.uniform(-.36, .36)
        f.cut(ellipsoid((1.573 + x, y, rng.choice((-1, 1)) * .222), (rng.uniform(.03, .06), rng.uniform(.02, .05), .022)), .008)
    x, y, z = f.axes()
    f.d += (.0045 * np.sin(x * 41 + y * 23) * np.sin(y * 37 - z * 29)).astype(np.float32)

    def stone(v, n, open_):
        color = mix(STONE, STONE_DEEP, smoothstep(-.4, 1, grain(v, 5, 3)) * .26)
        color = mix(color, STONE_LIGHT, smoothstep(.93, 1, open_) * .55)
        crack = np.abs(v[:, 0] - 1.573 - .05 * np.sin(v[:, 1] * 17) - .10 * np.sign(v[:, 2])) < .007
        color = mix(color, STONE_DEEP * .8, (crack & (np.abs(v[:, 1]) > .25)) * .8)
        # Old blood on both faces that no scrubbing gets out.
        return mix(color, (.40, .07, .08), smoothstep(.375, .405, np.abs(v[:, 1])) * smoothstep(0, .6, grain(v, 7, 9)) * .55)

    g = Field((1.24, -.32, -.30), (1.96, .32, .30), .012)
    for side in (-1, 1):
        g.add(box((1.573, side * .205, 0), (.236, .040, .236), None, .014), 0)
    g.add(box((1.573, 0, 0), (.232, .085, .100), None, .012), .006)
    g.add(cone((1.28, 0, 0), (1.42, 0, 0), .066, .092), .012)
    g.add(cone((1.79, 0, 0), (1.88, 0, 0), .060, .026), .012)
    for side in (-1, 1):
        for q in range(4):
            a = q * np.pi / 2
            for t in (-.11, .11):
                g.add(ellipsoid((1.573 + np.cos(a) * .240 - np.sin(a) * t, side * .205, np.sin(a) * .240 + np.cos(a) * t), (.020, .020, .020)), .003)
    return [solid('Haft', h, wood, 0, .03), solid('Haft end', b, rusted(IRON * 1.1), 1, .03), solid('Maul head', f, stone, 0, .05), solid('Maul bands', g, rusted(IRON * .78), 1, .035)]


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [crest(s, pose), *dropped([p.moved(axes, grip) for p in hammer()], pose)]
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
