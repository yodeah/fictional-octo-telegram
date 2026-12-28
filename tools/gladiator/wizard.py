"""Isidor, the wizard: a pale cloak over a buttoned waistcoat, black from the belt down, a long white braid, eyes that burn, and a
staff with a lantern at its head. The dagger on his belt is the crossbow man's."""

import numpy as np

import arbalest
import knight
import shieldmaiden
from armor import LEATHER, LEATHER_DEEP, RED, RED_DEEP, along, arm_line, grain, mix, rows, shell, worn
from gear import dropped, held, once, wake
from hanging import clear, cloak, combed, net, plait
from pieces import boot
from sdf import Field, box, cone, ellipsoid, smax, smoothstep, solid, tube, unit, vec

CREAM, CREAM_DEEP, CREAM_LIGHT = np.array((.80, .73, .62)), np.array((.42, .34, .29)), np.array((.97, .93, .84))
INK, INK_DEEP, INK_LIGHT = np.array((.165, .165, .215)), np.array((.060, .058, .090)), np.array((.36, .37, .45))
SILVER, SILVER_DEEP, SILVER_LIGHT = np.array((.58, .60, .66)), np.array((.15, .15, .20)), np.array((.96, .98, 1.))
WHITE = np.array((.52, .44, .37)), np.array((.88, .82, .71)), np.array((1., .98, .92))
FLAME, CORE = np.array((.42, .80, 1.)), np.array((.93, .99, 1.))


def leather(v, n, open_):
    return mix(worn(INK, INK_DEEP, INK_LIGHT)(v, n, open_), INK_DEEP, smoothstep(.2, .9, grain(v, 9, 3)) * .5)


# Lean beside the others; what makes him wide is the cloak.
BUILD = {'trunk': 1.42, 'arm': 1.26, 'leg': 1.22, 'head': 1.92, 'foot': 1.52, 'twin': True,
         'face': {'skin': np.array((1.02, 1.04, 1.08)), 'brow': (np.array((.70, .62, .50)), .0105), 'beard': 0., 'iris': (.55, .90, 1.), 'shade': np.array((.30, .30, .42)), 'glove': leather}}


# ---- Head ----

@once
def crown():
    """White hair combed straight back from a high brow."""
    f = Field((-.36, -.28, -.34), (.30, .28, .26), .0065)
    f.add(ellipsoid((-.018, 0, .012), (.230, .180, .208)))
    f.add(ellipsoid((-.110, 0, -.085), (.125, .130, .140)), .06)
    combed(f, (0, 0, -.02), 26, .004)
    f.cut(ellipsoid((.240, 0, -.080), (.185, .160, .208)), .012)
    f.cut(box((.12, 0, -.30), (.16, .40, .17)), .03)

    def paint(v, n, open_):
        q = np.arctan2(v[:, 1], v[:, 2] + .02)
        strand = np.sin(q * 26) * .6 + np.sin(q * 61 + v[:, 0] * 9) * .4
        color = mix(mix(WHITE[1], WHITE[0], smoothstep(.1, -.9, strand) * .55), WHITE[2], smoothstep(.30, 1, strand) * .6)
        return mix(color, WHITE[0], smoothstep(.5, .1, open_) * .6)

    return [solid('Hair', f, paint, 0, .04, line=.7)]


def braided(s, fields):
    """The line his braid lies along, from the back of his head, and which way it faces."""
    J, m = s.j['head'], s.head
    hung = net(s, 'braid')[:, 0]
    path = np.concatenate([[J + m @ vec(-.16, 0, .02), J + m @ vec(-.235, 0, -.05)], hung[1:]])
    path = np.concatenate([path[:2], clear(path[2:], fields['body'], .19)])
    ahead = s.chest[:, 0]
    return path, np.stack([unit(vec(0, 0, 1) - ahead * .9)] * len(path))


def eyes(s):
    """What burns in them: brighter than any paint, and a little of it over the lids."""
    parts = []
    for eye in s.eyes:
        at = eye + s.head[:, 0] * .018
        f = Field(at - .07, at + .07, .005)
        f.add(ellipsoid(at, (.013, .037, .019), s.head))
        parts.append(solid('Eye glow', f, lambda v, n, o, at=at: mix(CORE, FLAME, smoothstep(.008, .026, np.linalg.norm((v - at) @ s.head * vec(0, 1, 1.6), axis=1))), 0, .05, line=0, glow=1.))
    return parts


# ---- What he wears ----

def under(s, fields, v, color):
    """Black cloth wherever coat and boots give way; only his face is bare."""
    q = (v - s.j['head']) @ s.head
    bare = (np.abs(q[:, 1]) + np.abs(q[:, 0]) * .4 < .42) & (q[:, 2] > -.27)
    return np.where(bare[:, None], color, mix(INK, INK_DEEP, smoothstep(-.2, .9, grain(v, 11, 2)) * .6))


def waistcoat(s, fields):
    """Pale cloth cut close, seamed down the front, with two rows of dark buttons that draw together toward the belt."""
    c, m = s.trunk(.45), s.axes(.45)
    top, bottom = along(s.trunk(.90), s.axes(.90)[:, 2]), along(s.trunk(.06), s.axes(.06)[:, 2])
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .03, s.j['elbow' + k], s.j['hand' + k]], .245)[2] for k in 'LR']
    f = shell(fields['waist'], c, .74, .036, lambda x, y, z: np.maximum(np.maximum(top(x, y, z), -bottom(x, y, z)), -np.minimum(arms[0](x, y, z), arms[1](x, y, z))), .010)
    spread = lambda high: .055 + .085 * high
    high = lambda v: np.clip((rows(v, s.trunk(0), m[:, 2]) - .10) / .80, 0, 1)

    def paint(v, n, open_):
        aside, front = np.abs(rows(v, c, m[:, 1])), rows(v, c, m[:, 0]) > 0
        seam = front * smoothstep(.010, .004, np.abs(aside - spread(high(v)) - .055))
        fold = np.sin(rows(v, c, m[:, 2]) * 26 + aside * 22) * smoothstep(.05, .30, aside)
        color = mix(worn(CREAM, CREAM_DEEP, CREAM_LIGHT)(v, n, open_), CREAM_DEEP, smoothstep(.3, 1, fold) * .28)
        return mix(color, CREAM_DEEP * .7, seam * .85)

    g = Field(c - vec(.55, .45, .60), c + vec(.55, .45, .60), .0085)
    for i in range(6):
        h = .14 + i * .118
        k, at = s.axes(h), s.trunk(h)
        for side in (-1, 1):
            # Out from the spine until the cloth ends.
            line = at + k[:, 1] * side * spread(np.clip((h - .10) / .80, 0, 1)) + k[:, 0] * np.linspace(0, .5, 120)[:, None]
            spot = line[int(np.flatnonzero(fields['waist'].sample(line.astype(np.float32)) < .036)[-1])]
            g.add(ellipsoid(spot, (.016, .024, .024), k), .003)
    return [solid('Coat', f, paint, 0, .04), solid('Buttons', g, worn(SILVER * .42, SILVER_DEEP * .6, SILVER), .8, .02)]


def sleeve(s, fields, tag):
    """Loose black cloth to the wrist, gathered in a tall cuff with two silver studs."""
    reach, a, b = arm_line(s, tag)
    E, cuff = s.j['elbow' + tag], a + b - .22
    crease = lambda t: np.sin(t * 46) * .006
    f = shell(fields['arm' + tag], E, .74, lambda x, y, z: .034 + crease(reach(x, y, z)) + .018 * smoothstep(cuff - .01, cuff + .01, reach(x, y, z)), lambda x, y, z: np.maximum(-.05 - reach(x, y, z), reach(x, y, z) - (a + b - .055)), .010)

    def paint(v, n, open_):
        t = reach(*v.T)
        color = mix(worn(INK, INK_DEEP, INK_LIGHT)(v, n, open_), INK_DEEP, smoothstep(.2, 1, np.sin(t * 46 + 2.4)) * .5)
        return mix(color, SILVER * .8, (np.abs(t - cuff - .012) < .010) * .8)

    return [solid('Sleeve', f, paint, 0, .035)]


def breeches(s, fields):
    """Wide black breeches that bag over the tops of his boots."""
    parts = []
    for tag in 'LR':
        T, K, F = (s.j[k + tag] for k in ('hip', 'knee', 'foot'))
        way, long = unit(K - T), float(np.linalg.norm(K - T))
        up, t, low = along(s.trunk(.07), s.pelvis[:, 2]), along(T, way), along(K, unit(F + vec(0, 0, .115) - K))
        full = lambda x, y, z: .034 + .052 * smoothstep(.10, long * .72, t(x, y, z)) * smoothstep(.27, .10, low(x, y, z)) + .007 * np.sin(t(x, y, z) * 17 + y * 26 + x * 9)
        f = shell(fields['leg' + tag], (T + K) / 2, .86, full, lambda x, y, z: np.maximum(up(x, y, z), low(x, y, z) - .25), .02)
        fold = lambda v, T=T, way=way: np.sin(rows(v, T, way) * 17 + v[:, 1] * 26 + v[:, 0] * 9)
        parts.append(solid('Breeches', f, lambda v, n, o, fold=fold: mix(mix(INK * 1.05, INK_DEEP, smoothstep(.1, -.9, fold(v)) * .5), INK_LIGHT, smoothstep(.6, 1, fold(v)) * .14), 0, .035))
    return parts


def darkened(part, name=None):
    """Somebody else's leather, dyed black; what is iron on it turns to silver."""
    out = part.moved(np.eye(3), np.zeros(3))
    light = np.asarray(part.paint).mean(1)
    iron = np.asarray(part.metal) > .5
    out.paint = np.where(iron[:, None], mix(SILVER_DEEP, SILVER * 1.1, smoothstep(.12, .55, light)), mix(INK_DEEP, INK_LIGHT, smoothstep(.06, .62, light) * .75)).astype(np.float32)
    out.name = name or part.name
    return out


def book(s):
    """His book, shut, at his left hip under the belt."""
    m = s.pelvis
    y = unit(m[:, 0] * .84 - m[:, 1] * .55)
    turn = np.stack([unit(np.cross(y, m[:, 2])), y, m[:, 2]], axis=1)
    at = s.trunk(.0) + m[:, 1] * .33 + m[:, 0] * .13 - m[:, 2] * .07
    f = Field(at - .24, at + .24, .008)
    for side in (-1, 1):
        f.add(box(at + turn[:, 0] * side * .044, (.009, .108, .142), turn, .006))
    f.add(box(at - turn[:, 1] * .100, (.050, .010, .142), turn, .006))
    f.add(box(at, (.038, .096, .130), turn, .004))
    leaves = lambda v: (np.abs(rows(v, at, turn[:, 0])) < .034) & (rows(v, at, turn[:, 1]) > -.088)
    lines = lambda v: np.sin(rows(v, at, turn[:, 0]) * 420)
    return [solid('Pouch', f, lambda v, n, o: np.where(leaves(v)[:, None], mix(CREAM_LIGHT, CREAM_DEEP, smoothstep(0, 1, lines(v)) * .5), worn(LEATHER * .7, LEATHER_DEEP * .6, SILVER)(v, n, o)), 0, .03)]


def mantle(s, fields):
    """The cloak's shoulders: a short cape all round with a tall collar that stands open before his throat."""
    c, m = s.trunk(.95), s.axes(.95)
    ahead, aside, up = along(c, m[:, 0]), along(c, m[:, 1]), along(c, m[:, 2])
    round_ = lambda x, y, z: np.hypot(ahead(x, y, z) * 1.05, aside(x, y, z) * .78)
    # Open in front in a wedge that shows the buttons.
    wedge = lambda x, y, z: np.where(ahead(x, y, z) > 0, .105 - np.abs(aside(x, y, z)) + .62 * np.maximum(0, -up(x, y, z)), -.1)
    f = shell(knight.smoothed(fields['body'], 3, 6), c, (.50, .66, .52), lambda x, y, z: .074 + .016 * smoothstep(.36, .43, round_(x, y, z)), lambda x, y, z: np.maximum(np.maximum(round_(x, y, z) - .44, -.36 + 1.1 * np.maximum(0, np.abs(aside(x, y, z)) - .25) - up(x, y, z)), np.maximum(up(x, y, z) - .10, wedge(x, y, z))), .014)
    hem = lambda v: .44 - np.hypot(rows(v, c, m[:, 0]) * 1.05, rows(v, c, m[:, 1]) * .78)
    fold = lambda v: np.sin(np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0])) * 15)

    def paint(v, n, open_):
        color = mix(worn(CREAM, CREAM_DEEP, CREAM_LIGHT)(v, n, open_), CREAM_DEEP, smoothstep(.4, 1, fold(v)) * smoothstep(.15, .02, hem(v)) * .5)
        return mix(color, CREAM_DEEP * .8, (np.abs(hem(v) - .035) < .006) * .7)

    g = Field(c - .40, c + .42, .0095)
    x, y, z = g.axes()
    p, q, h = ahead(x, y, z), aside(x, y, z), up(x, y, z)
    front = smoothstep(.02, .20, p)
    wall = np.abs(np.hypot(p + .01, q * .94) - (.185 + .34 * np.maximum(h, 0) + .45 * np.maximum(-h, 0))) - .015
    g.d = smax(smax(wall, np.maximum(h - (.235 - .13 * front), -.09 - h), .012), .085 * front + .10 * np.maximum(h, 0) * front - np.abs(q) - .2 * (1 - front), .010).astype(np.float32)
    inside = lambda v: np.hypot(rows(v, c, m[:, 0]) + .01, rows(v, c, m[:, 1]) * .94) < .185 + .34 * np.maximum(rows(v, c, m[:, 2]), 0)
    collar = solid('Gorget', g, lambda v, n, o: np.where(inside(v)[:, None], mix(RED_DEEP, RED, smoothstep(.2, .8, o)), worn(CREAM, CREAM_DEEP, CREAM_LIGHT)(v, n, o)), 0, .04)
    # A black scarf fills the throat.
    k = Field(c - .30, c + .30, .0095)
    k.add(tube([c + m @ vec(np.cos(a) * .132 + .012, np.sin(a) * .132, .075 - .03 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 25)], .048))
    parts = [solid('Cape', f, paint, 0, .04), collar, solid('Scarf', k, lambda v, n, o: mix(INK, INK_DEEP, smoothstep(0, 1, np.sin(v[:, 2] * 120 + v[:, 1] * 25)) * .7), 0, .04)]
    for tag, side in (('L', 1), ('R', -1)):
        brooch = knight.disc(s, tag, .078, .205, (SILVER, SILVER_DEEP))
        # Nearer his throat than an armpit's plate.
        shift = s.chest[:, 1] * -side * .16 + s.chest[:, 2] * .045 + s.chest[:, 0] * .035
        brooch.verts, brooch.name = (brooch.verts + shift).astype(np.float32), 'Mantle clasp'
        parts.append(brooch)
    return parts


def wrapped(s, fields):
    """The cloak itself: pale outside, his side's color within."""
    return cloak(s, fields, torn=.05, folds=6, tones=(CREAM_DEEP, CREAM, CREAM_LIGHT), lining=RED * .72, seed=4.)


def dress(s, fields, sway):
    at, down = belted(s)
    belt = [darkened(part) for part in shieldmaiden.belt(s, fields) if part.name != 'Pouch']
    return [*breeches(s, fields), *waistcoat(s, fields), *belt, *book(s), *sleeve(s, fields, 'L'), *sleeve(s, fields, 'R'), *mantle(s, fields),
            *wrapped(s, fields), *eyes(s),
            *[darkened(p) for p in (part.moved(down, at) for part in arbalest.sheath())], *(darkened(p) for tag in 'LR' for p in boot(s, fields, tag, .10))]


# ---- In his hands ----

# From the right hand, when it holds the staff where he carries it, to its foot and to the light.
FOOT, LIGHT, TOP = -1.28, 1.20, 1.42


def flat_cone(a, b, wide, narrow):
    """A cone along the staff with flat ends instead of round ones."""
    low, high, round_ = cone((a, 0, 0), (b, 0, 0), wide, narrow)
    return low, high, lambda x, y, z: np.maximum(round_(x, y, z), np.maximum(a - x, x - b))


@once
def staff():
    """A dark shaft bound in cord, and at its head an iron lantern in which something blue burns."""
    f = Field((FOOT - .05, -.07, -.07), (1.10, .07, .07), .0085)
    f.add(tube([(FOOT, 0, 0), (-.60, .008, 0), (.10, -.004, 0), (1.06, 0, 0)], [.024, .029, .032, .036]))
    f.add(cone((FOOT - .01, 0, 0), (FOOT + .16, 0, 0), .030, .034), .004)
    for x in (-.78, -.70, .34, .74, .98):
        f.add(ellipsoid((x, 0, 0), (.018, .043, .043)), .006)
    iron = lambda v: (v[:, 0] < FOOT + .16) | (np.min(np.abs(v[:, :1] - np.array((-.78, -.70, .34, .74, .98))), axis=1) < .018)
    bound = lambda v: (v[:, 0] > -.22) & (v[:, 0] < .30) | (v[:, 0] > .76)
    winding = lambda v: np.sin(v[:, 0] * 150 + np.arctan2(v[:, 2], v[:, 1]))
    wood = lambda v: mix((.25, .19, .17), (.11, .085, .095), smoothstep(-.3, .8, grain(v * vec(.4, 3, 3), 12)))
    shaft = solid('Staff', f, lambda v, n, o: np.where(iron(v)[:, None], worn(SILVER * .8, SILVER_DEEP, SILVER_LIGHT)(v, n, o), np.where(bound(v)[:, None], mix(INK_LIGHT * .9, INK_DEEP, smoothstep(-.2, .8, winding(v))), wood(v))), lambda v, n, o: iron(v) * .9, .03)
    g = Field((.95, -.17, -.17), (TOP + .06, .17, .17), .0075)
    g.add(flat_cone(1.00, 1.065, .040, .080), .004)
    g.add(flat_cone(1.062, 1.084, .098, .098), .004)
    g.add(flat_cone(1.318, 1.336, .072, .072), .004)
    g.add(flat_cone(1.334, 1.410, .060, .030), .006)
    g.add(tube([(TOP, np.cos(a) * .036, np.sin(a) * .036) for a in np.linspace(0, 2 * np.pi, 17)], .012), .004)
    for a in np.arange(4) / 4 * 2 * np.pi:
        g.add(tube([(LIGHT - .13 * np.cos(b), np.cos(a) * (.030 + .115 * np.sin(b)), np.sin(a) * (.030 + .115 * np.sin(b))) for b in np.linspace(.3, np.pi - .3, 9)], .0095), .003)
    h = Field((1.04, -.16, -.16), (1.37, .16, .16), .0085)
    h.add(ellipsoid((LIGHT, 0, 0), (.130, .132, .132)), .006)
    fire = lambda v, n, o: mix(CORE, FLAME, smoothstep(.02, .12, np.abs(v[:, 0] - LIGHT)))
    return [shaft, solid('Lantern', g, worn(SILVER * .55, SILVER_DEEP * .8, SILVER_LIGHT), .9, .03), solid('Lantern light', h, fire, 0, .03, line=0, glow=1.)]


def holding(s, pose):
    """Where the staff is: it runs through his hands (`feed`), so that a blow has all of its length."""
    at, axes = held(s, pose)
    return at + axes[:, 0] * pose.get('feed', 0) * (0 if pose.get('placed') else 1), axes


def belted(s):
    """Where the dagger is on his belt: the crossbow man's place on the other side, for the left hand."""
    m, turn = s.pelvis, lambda a: m[:, 0] * np.cos(a) - m[:, 1] * np.sin(a)
    down = unit(turn(1.25) * np.cos(.45) - m[:, 2] * np.sin(.45))
    out = unit(turn(.60) - down * float(turn(.60) @ down))
    return s.hips + turn(.35) * .45 + m[:, 2] * .17, np.stack([down, np.cross(out, down), out], axis=1)


def knife(s, pose):
    """The dagger is on his belt until his left hand has it."""
    if pose.get('knife'):
        return s.j['handL'], np.stack([s.board[:, 1], s.board[:, 0], -s.board[:, 2]], axis=1)
    return belted(s)


def carry(s, pose):
    parts = [p.moved(s.head * (BUILD['head'] / 2.02), s.j['head']) for p in crown()]
    if net(s, 'braid') is not None:
        path, out = braided(s, s.fields)
        parts.append(plait('Braid', path, .098, out, WHITE, thin=.55, tie=SILVER))
    at, axes = holding(s, pose)
    parts += dropped([p.moved(axes, at) for p in staff()], pose)
    at, axes = knife(s, pose)
    parts += [p.moved(axes, at) for p in arbalest.dagger()]
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
