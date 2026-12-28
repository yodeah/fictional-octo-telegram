"""Corvin, the black knight: a man's own face with long brown hair and a beard, black plate from the neck to the toes, a white bird on
his chest and a sword for a hand and a half. Much of him is others' work in another color: Varro's greaves and body, Brutus' boots and
belt, Astrid's shoulder plates, Kalypso's blade."""

import numpy as np

import armor
import brawler
import kalypso
import shieldmaiden
from armor import LEATHER_DEEP, RED, RED_DEEP, along, arm_line, grain, grid, merged, mix, rows, shell, worn
from gear import dropped, held, once, wake
from hanging import clear, combed, net, rags, through
from pieces import locks
from sdf import Field, Part, box, cone, ellipsoid, smax, smoothstep, solid, tube, unit, vec

# Black that still shows against the dark floor of the arena.
BLACK, DEEP, PALE = np.array((.245, .262, .320)), np.array((.070, .074, .105)), np.array((.80, .82, .84))
GREY, BONE = np.array((.52, .545, .58)), np.array((.93, .91, .85))
TAN, TAN_DEEP, TAN_LIGHT = np.array((.74, .57, .33)), np.array((.36, .24, .13)), np.array((.93, .79, .54))
BROWN = np.array((.115, .066, .046)), np.array((.29, .172, .108)), np.array((.52, .335, .21))


def plated(v, n, open_):
    """Blackened steel: rubbed pale where it stands out, and here and there down to the metal."""
    color = worn(BLACK, DEEP, PALE)(v, n, open_)
    return mix(color, GREY, smoothstep(.72, 1.05, grain(v, 13, 4)) * .55)


BUILD = {'trunk': 1.62, 'arm': 1.50, 'leg': 1.42, 'head': 1.92, 'foot': 1.60, 'twin': True,
         'face': {'skin': np.array((.96, .94, .95)), 'brow': (np.array((.15, .09, .065)), .0125), 'beard': 1.25, 'iris': (.16, .34, .46), 'shade': np.array((.34, .17, .14)), 'glove': plated}}


def blackened(part, name=None):
    """Somebody else's piece as his armorer would have made it: gilding turns to bare steel, all else to black."""
    out = part.moved(np.eye(3), np.zeros(3))
    paint = np.asarray(part.paint)
    light, warm = paint.mean(1), paint[:, 0] > paint[:, 2] * 1.25
    dark = mix(mix(DEEP, BLACK, smoothstep(.15, .65, light)), PALE, smoothstep(.86, 1, light) * .30)
    out.paint = np.where(warm[:, None], mix(DEEP * 1.6, GREY * 1.15, smoothstep(.15, .62, light)), dark).astype(np.float32)
    out.name = name or part.name
    return out


# ---- Head: hair and beard ----

def lock(path, width, seed, flat=.42, wave=.030):
    """One thick wavy lock of hair, broad in the middle, its end a point."""
    path = through(path, 22)
    t = np.linspace(0, 1, 22)
    tangent = np.gradient(path, axis=0)
    tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-6)
    a = np.cross(tangent, vec(.93, .22, .31))
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-6)
    b = np.cross(tangent, a)
    path = path + a * (np.sin(t * 9.5 + seed * 1.7) * wave * t)[:, None]
    wide = width * (.62 + .52 * np.sin(np.pi * np.clip(t * .92 + .10, 0, 1))) * np.minimum(1, np.sqrt(np.maximum(0, (1.001 - t) * 5)))
    q = np.linspace(0, 2 * np.pi, 9)[:-1]
    points = path[:, None] + (a[:, None] * np.cos(q)[None, :, None] + b[:, None] * np.sin(q)[None, :, None] * flat) * wide[:, None, None]
    verts, faces = grid(points, closed=True)
    around, down = np.tile(q, 22), np.repeat(t, 8)
    strand = np.sin(around * 3 + seed * 2.3 + down * 5)
    color = mix(mix(BROWN[1], BROWN[0], smoothstep(.1, -.9, strand) * .75), BROWN[2], smoothstep(.45, 1, strand) * .60)
    return Part('Lock', verts, faces, None, mix(color, BROWN[0], smoothstep(.12, 0, down) * .4), 0, .6 + .4 * smoothstep(-1, .4, strand), 0)


@once
def crown():
    """Hair parted in the middle and combed back from the brow, and the locks that fall round his face: a heavy one over his right
    temple, and a thin one that always comes loose between the eyes."""
    f = Field((-.36, -.30, -.34), (.30, .30, .30), .0065)
    f.add(ellipsoid((-.022, 0, .020), (.236, .194, .218)))
    f.add(ellipsoid((-.110, 0, -.100), (.135, .158, .160)), .06)
    combed(f, (0, 0, -.04), 19, .004)
    f.cut(ellipsoid((.240, 0, -.095), (.180, .156, .214)), .012)
    f.cut(box((.12, 0, -.32), (.16, .40, .17)), .03)
    f.cut(tube([(.20, 0, .150), (.10, 0, .236), (-.04, 0, .246)], .010), .02)

    def paint(v, n, open_):
        q = np.arctan2(v[:, 1], v[:, 2] + .04)
        strand = np.sin(q * 19) * .6 + np.sin(q * 47 + v[:, 0] * 11) * .4
        color = mix(mix(BROWN[1], BROWN[0], smoothstep(.1, -.9, strand) * .7), BROWN[2], smoothstep(.40, 1, strand) * .5)
        return mix(color, BROWN[0], smoothstep(.5, .1, open_) * .6)

    parts = [solid('Hair', f, paint, 0, .04, line=.7)]
    falls = [([(.110, -.015, .225), (.185, -.085, .165), (.178, -.170, .040), (.120, -.215, -.090), (.105, -.225, -.215), (.125, -.215, -.300)], .062, 1),
             ([(.060, -.030, .240), (.110, -.145, .165), (.080, -.215, .020), (.030, -.240, -.120), (.020, -.250, -.270)], .060, 2),
             ([(.110, .015, .225), (.165, .100, .160), (.120, .188, .050), (.060, .215, -.070), (.045, .225, -.200), (.070, .220, -.285)], .054, 3),
             ([(.060, .030, .240), (.080, .150, .165), (.020, .220, .030), (-.020, .238, -.110), (-.025, .245, -.260)], .058, 4),
             ([(.150, .010, .200), (.222, .040, .120), (.238, .055, .010), (.228, .070, -.095), (.212, .078, -.170)], .015, 5)]
    for path, wide, seed in falls:
        one = lock([vec(p) for p in path], wide, seed)
        one.name, one.line = 'Hair lock', .55
        parts.append(one)
    return parts


def mane(s, fields):
    """What hangs from ear to ear behind: three locks to each simulated strand."""
    strands = net(s, 'mane')
    if strands is None:
        return Part('Mane', np.zeros((0, 3)), np.zeros((0, 4)), None, np.zeros((0, 3)))
    J, m, parts = s.j['head'], s.head, []
    for i in range(strands.shape[1]):
        line = strands[:, i]
        out = unit((line[0] - J) * vec(1, 1, 0))
        aside = vec(-out[1], out[0], 0)
        for k, (by, up, share) in enumerate(((-.034, 0, 1.), (.034, .02, .94), (0, .05, .84))):
            top = J + m @ vec(-.03, 0, .16 + up) + out * .13
            over = line[0] + out * (.030 + .016 * (k == 2)) + vec(0, 0, .09) + aside * by
            fall = through(line, np.linspace(0, share, 7))[1:] + aside * by * 1.3 + out * (.022 if k == 2 else 0)
            parts.append(lock(np.concatenate([[top, over], clear(fall, fields['body'], .075, 2)]), .050, i * 3 + k))
    return merged('Mane', parts, .55)


def beard(s):
    """Short and full, grown from the very skin of his jaw, with a moustache and the mouth left free."""
    q, eyes = (s.man[0] - s.j['head']) @ s.head, (s.eyes - s.j['head']) @ s.head
    low = float(eyes[0, 2])
    n = s.man[1] @ s.head
    side, down = np.abs(q[:, 1]), low - q[:, 2]
    # Up the cheek toward the ear, and under the chin to the throat.
    jaw = (down > .118 + .05 * smoothstep(.13, .04, side)) & (down < .26) & (q[:, 0] > -.02) & (n[:, 0] > -.35) & (np.hypot(q[:, 0], q[:, 1]) < .30)
    lip = (down > .092) & (down < .122) & (side < .070) & (q[:, 0] > .10) & (n[:, 0] > .2)
    mouth = np.hypot(q[:, 1] / .050, (down - .133) / .013) < 1
    wanted = np.flatnonzero((jaw | lip) & ~mouth)
    # As evenly spread as the skin allows.
    chosen = []
    for i in wanted:
        if all(np.linalg.norm(q[i] - q[j]) > .021 for j in chosen):
            chosen.append(i)
    roots = [s.j['head'] + s.head @ (q[i] - n[i] * .008) for i in chosen]
    ways = [s.head @ (n[i] * .75 + vec(-.05, np.sign(q[i, 1]) * (.5 if down[i] < .125 else .06), -.85)) for i in chosen]
    return [locks('Beard', roots, ways, [.046 if down[i] < .125 else .070 for i in chosen], .021, s.head @ vec(0, 0, -.35), (BROWN[0], BROWN[1] * .92, BROWN[2] * .85), seed=9, line=.3)]


def under(s, fields, v, color):
    """Fine black mail wherever the plates give way, and the old cut across his right cheek."""
    q = (v - s.j['head']) @ s.head
    bare = (np.abs(q[:, 1]) + np.abs(q[:, 0]) * .4 < .42) & (q[:, 2] > -.33)
    ring = np.sin(v[:, 0] * 150 + np.sin(v[:, 2] * 150)) * np.sin(v[:, 1] * 150 + np.cos(v[:, 2] * 150))
    mail = mix(DEEP * 1.2, GREY, smoothstep(.25, .8, ring) * .55)
    along_ = (q[:, 2] + .115) * .86 + (q[:, 1] + .105) * .5
    off = (q[:, 1] + .105) * .86 - (q[:, 2] + .115) * .5
    cut = bare * (q[:, 0] > .06) * smoothstep(.080, .066, np.abs(along_))
    color = mix(color, (.45, .17, .14), smoothstep(.013, .007, np.abs(off)) * cut * .75)
    return np.where(bare[:, None], color, mail)


# ---- Plate ----

def smoothed(field, rounds=3, wide=4):
    """The body without its muscles, for plate that is hammered over it."""
    out = field.copy()
    for _ in range(rounds):
        for axis in range(3):
            total = np.cumsum(np.pad(out.d, [(wide + 1, wide) if k == axis else (0, 0) for k in range(3)], mode='edge'), axis=axis, dtype=np.float64)
            size = total.shape[axis]
            out.d = ((np.take(total, range(2 * wide + 1, size), axis) - np.take(total, range(0, size - 2 * wide - 1), axis)) / (2 * wide + 1)).astype(np.float32)
    return out


def breastplate(s, fields):
    """One smooth black shell over chest and back with a keel down the front, its edges rolled and riveted, and the bird on it."""
    c, m = s.trunk(.52), s.axes(.52)
    top, low, left, front = along(s.trunk(.93), s.axes(.93)[:, 2]), along(s.trunk(.20), s.axes(.20)[:, 2]), along(c, m[:, 1]), along(c, m[:, 0])
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .05, s.j['elbow' + k], s.j['hand' + k]], .160)[2] for k in 'LR']
    free = lambda x, y, z: np.minimum(arms[0](x, y, z), arms[1](x, y, z))
    # No wider than he is without his arms, cut out round them and dipped a little at the throat.
    region = lambda x, y, z: np.maximum(np.maximum(top(x, y, z) + .05 * smoothstep(.16, 0, np.abs(left(x, y, z))) * (front(x, y, z) > 0), -low(x, y, z)), np.maximum(-free(x, y, z), np.abs(left(x, y, z)) - .42))
    keel = lambda x, y, z: .052 + .020 * np.exp(-(left(x, y, z) / .035) ** 2) * (front(x, y, z) > 0)
    source = smoothed(fields['waist'])
    source.d = np.minimum(source.d, fields['waist'].d + .012)
    f = shell(source, c, .80, keel, region, .010)
    # Not hollow: with his arms up one would look in at the armholes. There is mail inside.
    x, y, z = np.broadcast_arrays(*f.axes())
    lies = source.sample(np.stack([x, y, z], axis=-1).reshape(-1, 3)).reshape(f.shape)
    core = np.maximum(lies - .022, np.maximum(np.maximum(top(x, y, z) + .03, .03 - low(x, y, z)), np.abs(left(x, y, z)) - .285))
    f.d = np.minimum(f.d, core).astype(np.float32)

    def paint(v, n, open_):
        edge = -region(*v.T)
        ring = np.sin(v[:, 0] * 110) * np.sin(v[:, 2] * 110 + v[:, 1] * 60)
        inner = (source.sample(v) < .034) & (np.abs(left(*v.T)) > .16)
        color = np.where((edge < .030)[:, None], mix(plated(v, n, open_), GREY, .60), plated(v, n, open_))
        color = mix(color, DEEP, ((edge > .030) & (edge < .040)) * .8)
        return np.where(inner[:, None], mix(DEEP * 1.4, GREY, smoothstep(.2, .7, ring) * .5), color)

    plate = solid('Breastplate', f, paint, .85, .04)
    # The bird is a sheet of its own on the plate, finer than the plate could be painted.
    middle = s.trunk(.60) + m[:, 0] * .22
    g = Field(middle - .30, middle + .30, .0062)
    x, y, z = np.broadcast_arrays(*g.axes())
    points = np.stack([x, y, z], axis=-1).reshape(-1, 3)
    u, v = rows(points, s.trunk(.60), m[:, 1]), rows(points, s.trunk(.60), m[:, 2])
    skin = f.sample(points)
    ahead = rows(points, s.trunk(.60), m[:, 0]) > .05
    d = np.maximum(bird(u, v), np.maximum(skin - .011, -skin - .010))
    g.d = np.where(ahead, d, .05).reshape(g.shape).astype(np.float32)
    white = solid('Emblem', g, lambda p, n, o: mix(BONE, GREY, smoothstep(.75, 1.1, grain(p, 15, 2)) * .5), 0, .02, line=.25)
    return [plate, white]


def strokes(u, v, list_):
    """How far a point is from the nearest of some tapering strokes: (from, to, how thick at either end)."""
    best = np.full(u.shape, 9., np.float32)
    for a, b, ra, rb in list_:
        a, b = np.array(a), np.array(b)
        way = b - a
        t = np.clip(((u - a[0]) * way[0] + (v - a[1]) * way[1]) / (way @ way), 0, 1)
        best = np.minimum(best, np.hypot(u - a[0] - t * way[0], v - a[1] - t * way[1]) - (ra + (rb - ra) * t))
    return best


def bird(u, v):
    """A white bird with two necks, wings spread and claws out, flat: below 0 inside it. `u` to his left, `v` up."""
    out = []
    chain = lambda spots, wide: out.extend((a, b, ra, rb) for a, b, ra, rb in zip(spots, spots[1:], wide, wide[1:]))
    for side in (-1, 1):
        chain([(side * .018, .020), (side * .070, .078), (side * .118, .165)], (.018, .016, .008))
        for i in range(7):
            f = i / 6
            root, turn, long = (side * (.112 - .078 * f), .140 - .125 * f), 1.05 - 1.75 * f, .125 + .030 * np.sin(np.pi * f)
            out.append((root, (root[0] + side * np.cos(turn) * long, root[1] + np.sin(turn) * long), .0100, .0055))
        chain([(0, -.075), (side * .045, -.125), (side * .100, -.118), (side * .128, -.150)], (.018, .014, .010, .006))
        for claw in ((.100, -.160), (.150, -.128)):
            out.append(((side * .100, -.118), (side * claw[0], claw[1]), .008, .004))
        # Two necks that look away from each other, each with a beak.
        chain([(side * .006, .050), (side * .036, .105), (side * .026, .155), (side * .044, .186)], (.018, .014, .012, .014))
        chain([(side * .044, .186), (side * .082, .176)], (.013, .003))
    chain([(0, .06), (0, -.02), (0, -.085), (.022, -.140), (-.010, -.185)], (.026, .034, .024, .012, .004))
    return strokes(u, v, out)


def gorget(s, fields):
    """A high collar of black iron, open at the throat, and in it the cloth of his side, wound twice."""
    c, m = s.trunk(.93, .005), s.axes(.95)
    f = Field(c - .40, c + .40, .0095)
    x, y, z = f.axes()
    p, q, h = along(c, m[:, 0])(x, y, z), along(c, m[:, 1])(x, y, z), along(c, m[:, 2])(x, y, z)
    r, ahead = np.hypot(p, q * .96), smoothstep(-.05, .20, p)
    # Lower before the chin than at the nape, and flared.
    rim = .165 - .055 * ahead
    wall = np.abs(r - (.190 + .16 * np.maximum(h, 0) + .55 * np.maximum(-h, 0))) - .016
    f.d = smax(wall, np.maximum(h - rim, -.10 - h), .012).astype(np.float32)
    tall = lambda v: (.165 - .055 * smoothstep(-.05, .20, rows(v, c, m[:, 0]))) - rows(v, c, m[:, 2])
    collar = solid('Gorget', f, lambda v, n, o: np.where((tall(v) < .026)[:, None], mix(GREY, PALE, .45), plated(v, n, o)), .9, .04)
    g = Field(c - .30, c + .34, .0095)
    for high, wide, thick, lean in ((.120, .138, .046, .20), (.065, .150, .050, .10)):
        g.add(tube([c + m @ vec(np.cos(a) * wide + .012, np.sin(a) * wide, high - lean * wide * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 25)], thick), .012)
    crease = lambda v: np.sin(rows(v, c, m[:, 0]) * 24 + rows(v, c, m[:, 2]) * 90 + rows(v, c, m[:, 1]) * 17)
    x, y, z = g.axes()
    g.d += (.006 * np.sin(along(c, m[:, 0])(x, y, z) * 24 + along(c, m[:, 2])(x, y, z) * 90 + along(c, m[:, 1])(x, y, z) * 17)).astype(np.float32)
    return [collar, solid('Scarf', g, lambda v, n, o: mix(mix(RED, RED_DEEP, smoothstep(.75, .15, o) * .8), RED_DEEP, smoothstep(.2, 1, crease(v)) * .6), 0, .05)]


def disc(s, tag, far, fore, tones):
    """The round plate that hangs before an armpit: a rim with rivets and a boss."""
    side = 1 if tag == 'L' else -1
    out = unit(s.chest[:, 0] * .88 + s.chest[:, 1] * side * .50 + vec(0, 0, .16))
    at = s.j['shoulder' + tag] + s.chest[:, 0] * fore - s.chest[:, 1] * side * .030 - vec(0, 0, .050)
    y = unit(np.cross(vec(0, 0, 1), out))
    m = np.stack([out, y, np.cross(out, y)], axis=1)
    f = Field(at - far * 1.5, at + far * 1.5, .0075)
    f.add(ellipsoid(at, (.034, far, far), m))
    f.add(tube([at + m @ vec(.006, np.cos(a) * far, np.sin(a) * far) for a in np.linspace(0, 2 * np.pi, 33)], .018), .006)
    f.add(ellipsoid(at + out * .026, (.040, far * .42, far * .42), m), .006)
    for a in np.arange(9) / 9 * 2 * np.pi:
        f.add(ellipsoid(at + m @ vec(.026, np.cos(a) * far * .78, np.sin(a) * far * .78), (.012, .013, .013), m), .003)

    def paint(v, n, open_):
        r = np.hypot(rows(v, at, y), rows(v, at, m[:, 2])) / far
        color = mix(worn(tones[0], DEEP, PALE)(v, n, open_), tones[1], smoothstep(.35, .85, grain(v, 12, 1 + side)) * .7)
        return np.where((r < .42)[:, None], worn(tones[1], DEEP, PALE)(v, n, open_), np.where(((r > .42) & (r < .56))[:, None], DEEP * 1.3, color))

    return solid('Besagew', f, paint, .8, .03)


def shoulders(s, fields):
    """Astrid's lames in black, on the left under a second, larger shell of bare mottled steel with a standing plate that guards his neck."""
    parts = [blackened(part) for tag in 'LR' for part in shieldmaiden.plates(s, fields, tag)]
    S, E = s.j['shoulderL'], s.j['elbowL']
    down, out = unit(E - S), unit(s.chest[:, 1] + vec(0, 0, .75))
    t, side = along(S, down), along(S, out)
    region = lambda x, y, z: np.maximum(t(x, y, z) - .150, -.075 - side(x, y, z))
    f = shell(smoothed(fields['armL'], 2), S, .46, lambda x, y, z: .088 + .018 * smoothstep(.040, .024, -region(x, y, z)), region, .012)

    def paint(v, n, open_):
        edge = -region(*v.T)
        color = mix(worn(GREY, DEEP * 2, PALE)(v, n, open_), BONE * .92, smoothstep(.15, .55, grain(v, 9, 7)) * .8)
        color = mix(color, BLACK, smoothstep(.45, .9, grain(v, 7, 1)) * .75)
        return np.where((edge < .034)[:, None], mix(GREY, PALE, .4), mix(color, DEEP, (edge < .044) * .85))

    parts.append(solid('Spaulder', f, paint, .75, .04))
    # The neck guard: an upright rim from before the shoulder round to behind it.
    ahead, wide = s.chest[:, 0], s.chest[:, 1]
    spot = lambda a: S + ahead * np.cos(a) * .185 - wide * (.045 + np.sin(a) * .075) + vec(0, 0, .150)
    g = Field(S - .42, S + .42, .0095)
    turns = np.linspace(.15, np.pi - .15, 11)
    for a, b in zip(turns, turns[1:]):
        p, q = spot(a), spot(b)
        way = unit(q - p)
        thin = unit(np.cross(way, vec(0, 0, 1)))
        g.add(box((p + q) / 2 + vec(0, 0, .055 * np.sin((a + b) / 2)), (np.linalg.norm(q - p) * .62, .014, .090), np.stack([way, thin, np.cross(way, thin)], axis=1), .010), .012)
    parts.append(solid('Spaulder', g, plated, .9, .04))
    return [*parts, disc(s, 'L', .140, .275, (GREY, BONE * .9)), disc(s, 'R', .112, .235, (GREY * .8, BONE * .85))]


def arm(s, fields, tag):
    """A ringed plate round the upper arm, a winged cup on the elbow, a tube on the forearm and the flared cuff of the gauntlet."""
    reach, a, b = arm_line(s, tag)
    E, H = s.j['elbow' + tag], s.j['hand' + tag]
    band = lambda low, high: lambda x, y, z: np.maximum(low - reach(x, y, z), reach(x, y, z) - high)
    ridged = lambda x, y, z: .024 + .016 * np.mod((reach(x, y, z) - .20) / .085, 1)
    line = lambda v: np.mod((reach(*v.T) - .20) / .085, 1) > .84
    parts = [solid('Arm plate', shell(fields['arm' + tag], (s.j['shoulder' + tag] + E) / 2, .45, ridged, band(.20, a - .055)), lambda v, n, o: mix(plated(v, n, o), GREY, line(v) * .7), .9, .035)]
    cuff = a + b - .175
    fore = shell(fields['arm' + tag], E, .66, lambda x, y, z: .030 + .012 * smoothstep(a + .11, a + .08, reach(x, y, z)) + .050 * smoothstep(cuff + .05, cuff, reach(x, y, z)) * (reach(x, y, z) > cuff), band(a + .075, a + b - .060))
    edge = lambda v: (np.abs(reach(*v.T) - cuff - .012) < .014) | (reach(*v.T) < a + .098)
    parts.append(solid('Manica', fore, lambda v, n, o: np.where(edge(v)[:, None], mix(GREY, PALE, .35), plated(v, n, o)), .9, .035))
    # The cup sits on the point of the elbow, away from where the arm folds.
    S = s.j['shoulder' + tag]
    out = unit(unit(E - S) + unit(E - H) + s.chest[:, 1] * (.35 if tag == 'L' else -.35) + vec(.01, 0, 0))
    y = unit(np.cross(unit(H - S), out))
    m = np.stack([out, y, np.cross(out, y)], axis=1)
    f = Field(E - .24, E + .24, .008)
    f.add(ellipsoid(E + out * .030, (.098, .112, .118), m))
    f.add(ellipsoid(E + out * .020, (.022, .150, .092), m), .012)
    f.cut(ellipsoid(E - out * .075, (.105, .105, .20), m), .010)
    f.add(tube([E + m @ vec(.112 - .5 * abs(k) ** 2 * .09, 0, k * .085) for k in np.linspace(-1, 1, 7)], .014), .010)
    parts.append(solid('Arm plate', f, plated, .9, .035))
    return parts


def leg(s, fields, tag):
    """A black cuisse, Varro's greave and knee and Brutus' boot, both blackened, the foot in overlapping lames."""
    T, K = s.j['hip' + tag], s.j['knee' + tag]
    way = unit(K - T)
    t, long = along(T, way), float(np.linalg.norm(K - T))
    f = shell(fields['leg' + tag], (T + K) / 2, .50, lambda x, y, z: .026 + .014 * smoothstep(long - .13, long - .10, t(x, y, z)), lambda x, y, z: np.maximum(.32 - t(x, y, z), t(x, y, z) - long + .075))
    end = lambda v: long - .075 - rows(v, T, way)
    parts = [solid('Arm plate', f, lambda v, n, o: np.where((end(v) < .028)[:, None], mix(GREY, PALE, .35), plated(v, n, o)), .9, .035)]
    shoe = blackened(brawler.boot(s, fields, tag))
    F, fm = s.feet[1 if tag == 'L' else -1]
    ahead = rows(shoe.verts, F, fm[:, 0])
    foot = (rows(shoe.verts, F, fm[:, 2]) < .19) & (ahead > .02) & (np.linalg.norm(shoe.verts - F, axis=1) < .45)
    shoe.paint = mix(shoe.paint, GREY, foot * (np.mod(ahead / .062, 1) > .78) * .75).astype(np.float32)
    shoe.metal[:] = .7
    return [*parts, shoe, *(blackened(part) for part in armor.greave(s, fields, tag))]


# ---- Belt and what hangs from it ----

def belt(s, fields):
    """Broad pale leather with holes punched all round, its long end through the buckle and down over the plates."""
    c, m = s.trunk(.125), s.axes(.125)
    points, ways, verts, faces, t, a = brawler.girdle(fields['waist'], c, m[:, 0], m[:, 1], .062, lambda a: .40 + .06 * np.abs(np.sin(a)), (-.02, .066, .074, .076, .076, .076, .074, .066, -.02), .035)
    t = np.abs(t)
    hole = np.hypot((np.mod(a / .20, 1) - .5) * .20 * .36, t * .062) < .012
    color = mix(mix(TAN, TAN_LIGHT, smoothstep(.2, .9, grain(verts, 8, 3)) * .6), TAN_DEEP, np.maximum(hole * .95, (t > .82) * .7))
    parts = [Part('Belt', verts, faces, None, color, 0, np.where(t > .9, .5, 1.))]
    front, out = points[4, 0], unit(ways[0])
    f = Field(front - .20, front + .20, .0075)
    for y, z, h in ((.085, 0, (.018, .016, .088)), (-.085, 0, (.018, .016, .088)), (0, .078, (.018, .096, .016)), (0, -.078, (.018, .096, .016)), (.01, 0, (.016, .085, .010))):
        f.add(box(front + m @ vec(.020, y, z), h, m, .007), .007)
    parts.append(solid('Buckle', f, worn(GREY * 1.3, DEEP * 2, PALE), 1, .03))
    # The loose end hangs from beside the buckle.
    start = front - m[:, 1] * .13 + out * .012
    g = Field(start - vec(.24, .24, .52), start + vec(.26, .24, .12), .009)
    turn = unit(m[:, 1] + m[:, 2] * .10)
    for i, (z, ahead) in enumerate(((-.03, .0), (-.13, .035), (-.23, .060), (-.33, .070))):
        g.add(box(start + m[:, 2] * z + m[:, 0] * ahead, (.013, .050, .062), np.stack([np.cross(turn, vec(0, 0, 1)), turn, vec(0, 0, 1)], axis=1), .010), .012)
    dot = lambda v: np.hypot(rows(v, start, turn), np.mod(rows(v, start, vec(0, 0, 1)) / .085, 1) * .085 - .042) < .013
    parts.append(solid('Belt', g, lambda v, n, o: np.where(dot(v)[:, None], TAN_DEEP, worn(TAN, TAN_DEEP, TAN_LIGHT)(v, n, o)), 0, .03))
    return parts


def tassets(s, fields):
    """Eight broad plates from the belt, each with a riveted border, wide enough apart for the cloth to show."""
    strips = []
    for i in range(8):
        a = (i + .5) / 8 * 2 * np.pi - np.pi
        across = np.linspace(-1, 1, 7)
        points, v, _ = armor.drape(s, fields, a + across * .33, np.full(7, .47), .100, rows_=18, flare=.070, top=.075, taut=9)
        points -= (s.pelvis[:, 0] * np.cos(a) + s.pelvis[:, 1] * np.sin(a)) * (np.abs(across) > .9)[None, :, None] * .036
        points[-1, :, 2] += .050 * across ** 2
        points[-2, :, 2] += .022 * across ** 2
        verts, faces = grid(points)
        t, u = np.repeat(v, 7), np.tile(np.abs(across), len(v))
        color = mix(BLACK, DEEP, smoothstep(.6, 1, np.sin(t * 19) * .5 + .5) * .6)
        color = mix(color, GREY, smoothstep(.7, 1.0, grain(verts, 13, i)) * .6)
        color = np.where(((t > .88) | (u > .6) & (u < .9))[:, None], GREY * 1.05, color)
        strips.append(Part('Strip', verts, faces, None, color, .8, np.where(u > .9, .55, 1.)))
    return merged('Pteruges', strips)


def cloth(s, fields):
    """His side's color under the plates, to the knee and torn at the hem."""
    angles = np.linspace(-np.pi, np.pi, 169)[:-1]
    long = .54 + .035 * np.cos(angles * 2) + .020 * np.sin(angles * 9 + 1) + .028 * np.abs(np.mod(angles * 6.5, 2) - 1)
    return rags(s, fields, 'Loincloth', angles, long, .044, share=.55, pleats=13, pleat=.020, flare=.030)


def dress(s, fields, sway):
    parts = [cloth(s, fields), tassets(s, fields), *breastplate(s, fields), *gorget(s, fields), *shoulders(s, fields), *belt(s, fields), *beard(s)]
    for tag in 'LR':
        parts += [*arm(s, fields, tag), *leg(s, fields, tag)]
    return parts


# ---- In his hands ----

@once
def sword():
    """A long straight blade with a groove, a cross that bends toward the point, a grip for both hands and a globe of iron to weigh it."""
    x = np.linspace(.10, 1.52, 74)
    wide = np.interp(x, (.10, .30, 1.12, 1.40, 1.52), (.066, .063, .052, .036, .001))
    parts = [kalypso.blade('Blade', x, x * 0, wide, np.interp(x, (.10, 1.18, 1.42, 1.52), (.042, .034, .024, .001)), .25)]
    f = Field((-.42, -.24, -.08), (.20, .24, .08), .0075)
    f.add(tube([(.150, -.205, 0), (.098, -.120, 0), (.085, 0, 0), (.098, .120, 0), (.150, .205, 0)], [.016, .022, .028, .022, .016]))
    for side in (-1, 1):
        f.add(ellipsoid((.160, side * .212, 0), (.026, .024, .024)), .006)
    f.add(ellipsoid((.092, 0, 0), (.036, .052, .036)), .01)
    f.add(ellipsoid((-.355, 0, 0), (.054, .056, .054)), .004)
    f.add(cone((-.310, 0, 0), (-.290, 0, 0), .034), .006)
    parts.append(solid('Cross', f, lambda v, n, o: mix(worn(GREY * 1.15, DEEP * 2, PALE)(v, n, o), BONE * .9, smoothstep(.3, .8, grain(v, 16, 5)) * (v[:, 0] < -.29) * .6), 1, .03))
    g = Field((-.32, -.06, -.06), (.10, .06, .06), .006)
    g.add(tube([(-.29, 0, 0), (-.18, 0, 0), (-.08, 0, 0), (.07, 0, 0)], [.025, .030, .031, .029]))
    g.add(ellipsoid((-.100, 0, 0), (.012, .037, .037)), .004)
    winding = lambda v: np.sin(v[:, 0] * 170 + np.arctan2(v[:, 2], v[:, 1]))
    parts.append(solid('Grip', g, lambda v, n, o: mix(LEATHER_DEEP * .8, GREY, smoothstep(.75, 1, winding(v)) * .7), 0, .02))
    return parts


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [p.moved(s.head * (BUILD['head'] / 2.02), s.j['head']) for p in crown()]
    hair = mane(s, s.fields)
    parts += [hair] if len(hair.verts) else []
    parts += dropped([p.moved(axes, grip) for p in sword()], pose)
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
