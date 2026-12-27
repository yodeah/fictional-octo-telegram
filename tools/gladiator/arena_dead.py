"""The dead who watch from the arena's stands: eight kinds, each still, stirred and cheering, on one sheet.

Run by arena.py (`--only dead`). A figure is built facing the viewer, x to the right, `f` toward the viewer, z up, its feet
at 0, a little under 1.6 units tall. Shapes are simple and heads and hands large, as they are drawn 35 to 100 pixels tall.
"""

import numpy as np

import finish
from sdf import Field, box, cone, ellipsoid, smoothstep, solid, tube, vec

STILL, STIRRED, CHEERING = range(3)
TURN = np.radians(24)       # to the right of the viewer; the page mirrors them
FINE = 100                  # pixels a unit in the large sheet

DARK = np.array((.075, .035, .055))
IVORY, IVORY_DEEP = np.array((.86, .80, .64)), np.array((.52, .40, .31))
TAN, TAN_DEEP = np.array((.74, .62, .45)), np.array((.42, .29, .22))
GHOST, GHOST_DEEP = np.array((.60, .90, .86)), np.array((.24, .54, .57))
VIOLET, VIOLET_DEEP = np.array((.35, .23, .47)), np.array((.17, .10, .26))
CORPSE, CORPSE_DEEP = np.array((.56, .60, .52)), np.array((.33, .33, .31))
TOGA, TOGA_DEEP = np.array((.80, .74, .63)), np.array((.50, .40, .38))
WINE = np.array((.46, .13, .15))
RUST = np.array((.44, .23, .16))
BRONZE, STEEL = np.array((.66, .46, .22)), np.array((.42, .45, .50))


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def at(x, f, z):
    return vec(x, -f, z)


def bones(pose, seated=True, wide=1., reach=1.):
    """Where the joints are: `L` is the viewer's left. One figure sits, one leans out and points, one throws up its arms."""
    if pose == STILL and seated:
        j = dict(hip=(0, -.36, .54), chest=(0, -.27, .97), head=(.02, -.17, 1.27), shoulderL=(-.21, -.27, 1.08), shoulderR=(.21, -.27, 1.08),
                 elbowL=(-.31, -.10, .84), elbowR=(.31, -.10, .84), handL=(-.17, .10, .64), handR=(.17, .10, .64),
                 kneeL=(-.17, .06, .55), kneeR=(.17, .06, .55), footL=(-.15, .02, .05), footR=(.15, .02, .05))
    elif pose == STILL:
        j = dict(hip=(0, 0, .74), chest=(0, .0, 1.12), head=(.01, .05, 1.42), shoulderL=(-.20, 0, 1.20), shoulderR=(.20, 0, 1.20),
                 elbowL=(-.29, .06, .96), elbowR=(.29, .06, .96), handL=(-.08, .23, .92), handR=(.08, .23, .92),
                 kneeL=(-.12, .04, .40), kneeR=(.12, .04, .40), footL=(-.13, 0, .05), footR=(.13, 0, .05))
    elif pose == STIRRED:
        j = dict(hip=(-.12, -.16, .70), chest=(.06, .06, 1.00), head=(.17, .22, 1.24), shoulderL=(-.14, .08, 1.12), shoulderR=(.24, .02, 1.06),
                 elbowL=(-.38, .16, .92), elbowR=(.50, .16, 1.08), handL=(-.24, .30, .66), handR=(.80, .28, 1.20),
                 kneeL=(-.24, .06, .42), kneeR=(.16, .14, .42), footL=(-.24, -.10, .05), footR=(.20, .08, .05))
    else:
        j = dict(hip=(0, 0, .78), chest=(0, -.02, 1.17), head=(.02, .0, 1.46), shoulderL=(-.21, -.02, 1.25), shoulderR=(.21, -.02, 1.25),
                 elbowL=(-.44, .02, 1.42), elbowR=(.44, .02, 1.42), handL=(-.50, .06, 1.80), handR=(.52, .06, 1.84),
                 kneeL=(-.18, .06, .41), kneeR=(.18, .06, .41), footL=(-.22, 0, .05), footR=(.22, 0, .05))
    for name, (x, f, z) in j.items():
        if name[-1] in 'LR' and name[:4] in ('shou', 'elbo', 'hand'):
            side = -1 if name[-1] == 'L' else 1
            j[name] = (x + side * .21 * (wide - 1) + (x - j['chest'][0]) * (reach - 1) * (name[:4] != 'shou'), f, z)
        elif name[-1] in 'LR':
            j[name] = (x * wide, f, z)
    return {k: at(*v) for k, v in j.items()}


def field(step=.0125):
    return Field((-1.05, -.75, -.03), (1.10, .80, 2.12), step)


def tone(light, deep, low=.0, high=1.5, streak=0.):
    """Cloth or flesh, darker in its folds and toward the ground."""
    def paint(v, n, open_):
        t = np.clip(.75 * smoothstep(.25, .85, open_) + .35 * smoothstep(low, high, v[:, 2]), 0, 1)
        if streak:
            t = t - streak * (np.sin(v[:, 0] * 41 + v[:, 2] * 3) * np.sin(v[:, 2] * 9 + v[:, 0] * 14) > .45)
        return mix(deep, light, np.clip(t, 0, 1))
    return paint


def face_of(j, pose, size, light, deep, eyes=.30, mouth=0., glow=None, jaw=.62):
    """A head: `eyes` and `mouth` are how large the holes are, in heads."""
    c = j['head']
    f = Field(c - .42, c + .42, .009)
    f.add(ellipsoid(c + vec(0, .01, .03), (size * .96, size, size)))
    f.add(ellipsoid(c + vec(0, -size * .22, -size * .66), (size * jaw, size * .60, size * .52)), .05)
    up = .14 if pose == CHEERING else 0
    dark = []
    for side in (-1, 1):
        p = c + vec(side * size * .40, -size * .86, size * (.06 + up))
        dark.append((p, size * eyes))
        f.cut(ellipsoid(p, (size * eyes, size * .36, size * eyes * 1.05)), .02)
    if mouth:
        wide = mouth * (1.5 if pose == CHEERING else 1.)
        p = c + vec(0, -size * .80, -size * (.72 - up * .4))
        dark.append((p, size * wide))
        f.cut(ellipsoid(p, (size * .26, size * .34, size * wide)), .02)

    def paint(v, n, open_):
        color = mix(deep, light, smoothstep(.2, .8, open_))
        for p, r in dark:
            color = mix(color, DARK, smoothstep(1.22, .95, np.linalg.norm((v - p) * (1, .55, 1), axis=1) / r))
            if glow is not None and p is not dark[-1][0]:
                color = mix(color, glow, smoothstep(.55, .35, np.linalg.norm((v - p) * (1, .2, 1), axis=1) / r))
        return color
    return solid('Head', f, paint, 0, .05, line=.7)


def fist(f, p, r):
    f.add(ellipsoid(p, (r, r, r * 1.12)), .02)


def skeleton(pose, sturdy):
    j = bones(pose, wide=1.22 if sturdy else 1., reach=1.05)
    light, deep = (TAN, TAN_DEEP) if sturdy else (IVORY, IVORY_DEEP)
    thick = .050 if sturdy else .040
    f = field(.0115)
    f.add(tube([j['hip'], (j['hip'] + j['chest']) / 2 + vec(0, .05, 0), j['chest'] + vec(0, .08, 0), j['head']], thick * 1.05))
    f.add(ellipsoid(j['hip'], (.15 if sturdy else .13, .09, .075)), .03)
    # Ribs, as hoops open at the front, wide apart so that they still read when small.
    way = j['chest'] - j['hip']
    broad = .235 if sturdy else .19
    for k in range(4):
        c = j['hip'] + way * (.52 + .235 * k)
        w = broad * (.74, .95, 1., .80)[k]
        a = np.linspace(-1.25, np.pi + 1.25, 15)
        f.add(tube([c + vec(np.cos(q) * w, np.sin(q) * w * .72, -.05 * np.sin(q - .3) * 0 + .06 * np.sin(q)) for q in a], .023 if sturdy else .020))
    f.add(tube([j['hip'] + way * .72 + vec(0, -broad * .62, 0), j['chest'] + way * .28 + vec(0, -broad * .55, 0)], .026))
    f.add(tube([j['shoulderL'], j['chest'] + way * .30 + vec(0, -.03, 0), j['shoulderR']], thick * .85))
    for s in 'LR':
        for a, b in (('shoulder', 'elbow'), ('elbow', 'hand'), ('hip', 'knee'), ('knee', 'foot')):
            p = j[a + s] if a != 'hip' else j['hip'] + vec((-.10 if s == 'L' else .10), 0, -.02)
            f.add(cone(p, j[b + s], thick * .86))
            f.add(ellipsoid(j[b + s], (thick * 1.45,) * 3), .015)
        f.add(ellipsoid(j['shoulder' + s], (thick * 1.5,) * 3), .015)
        fist(f, j['hand' + s], .075)
        if pose != STILL:
            way_ = j['hand' + s] - j['elbow' + s]
            way_ = way_ / np.linalg.norm(way_)
            for k in (-1, 0, 1):
                f.add(cone(j['hand' + s], j['hand' + s] + way_ * .15 + vec(k * .055, 0, 0), .024, .014), .01)
        f.add(ellipsoid(j['foot' + s] + vec(0, -.07, -.01), (.055, .11, .035)), .02)
    parts = [solid('Bones', f, tone(light, deep), 0, .05, line=.8), face_of(j, pose, .185 if sturdy else .175, light, deep, .34, .20, jaw=.56)]
    if sturdy:
        # A rag about the hips and a rusty scarf, all he kept.
        g = field()
        g.add(tube([j['chest'] + vec(np.cos(a) * .19, np.sin(a) * .15, .12 + .03 * np.sin(a * 3)) for a in np.linspace(0, 2 * np.pi, 15)], .060), .03)
        g.add(cone(j['chest'] + vec(.10, -.16, .08), j['chest'] + vec(.13, -.24, -.24), .06, .035), .03)
        parts.append(solid('Scarf', g, tone(RUST * 1.15, RUST * .55), 0, .05))
        g = field()
        skirt(g, j, .17, .36)
        parts.append(solid('Rag', g, tone(RUST * .95, RUST * .45), 0, .05))
    return parts


def skirt(f, j, wide, long, folds=9):
    """Cloth from the hips: over the thighs of one who sits, straight down on one who stands."""
    c = j['hip']
    seated = j['kneeL'][2] > c[2] - .12
    f.add(ellipsoid(c, (wide * 1.05, wide * .85, .10)), .03)
    if seated:
        for s in 'LR':
            f.add(cone(c + vec(-.09 if s == 'L' else .09, 0, 0), j['knee' + s], wide * .62, wide * .60), .05)
            f.add(cone(j['knee' + s], j['knee' + s] + vec(0, -.03, -long * .55), wide * .58, wide * .46), .03)
        return
    knees = (j['kneeL'] + j['kneeR']) / 2
    for k in range(folds):
        a = 2 * np.pi * k / folds
        end = c + (knees - c) * (long / .36) + vec(np.cos(a) * wide * 1.35, np.sin(a) * wide * 1.0, .03 * (k % 2))
        f.add(cone(c + vec(np.cos(a) * wide * .6, np.sin(a) * wide * .5, 0), end, .075, .060), .035)
    f.add(cone(c, c + (knees - c) * (long / .36) * .9, wide * .8, wide * 1.05), .03)


def robed(pose, light, deep, hole, seated=False, size=1., hem=.05, wisp=False, eyes=None):
    """A hooded figure whose robe falls to the ground, or, for a ghost, ends in wisps above it."""
    j = bones(pose, seated=seated, reach=1.0)
    f = field()
    c, h = j['chest'], j['hip']
    f.add(ellipsoid(c + vec(0, 0, -.02), (.215 * size, .165, .22)), .05)
    f.add(cone(c, h, .19 * size, .20 * size), .06)
    foot = vec((j['footL'][0] + j['footR'][0]) / 2, .0 if not seated else -.04, hem)
    folds = 10
    for k in range(folds):
        a = 2 * np.pi * (k + .5) / folds
        far = .30 * size if not wisp else .20 * size
        drop = 0 if not wisp else (.0, .20, .07, .26)[k % 4]
        end = foot + vec(np.cos(a) * far + (.10 if wisp else 0), np.sin(a) * far * .72, drop)
        f.add(tube([c + vec(np.cos(a) * .10, np.sin(a) * .08, -.10), h + vec(np.cos(a) * .17 * size, np.sin(a) * .15, -.05), end], [.10, .095, .025 if wisp else .070]), .045)
    f.add(cone(h, foot + vec(0, 0, .14), .19 * size, .20 * size), .05)
    if seated and pose == STILL:
        for s in 'LR':
            f.add(cone(h, j['knee' + s], .15, .15), .06)
    for s in 'LR':
        f.add(tube([j['shoulder' + s], j['elbow' + s], j['hand' + s]], [.085, .095, .085]), .05)
        # Sleeves hang open below the wrist.
        f.add(cone(j['elbow' + s] * .35 + j['hand' + s] * .65, (j['elbow' + s] + j['hand' + s]) / 2 + vec(0, .02, -.20 if pose != STILL else -.10), .080, .045), .05)
    p, r = j['head'], .195 * size
    f.add(ellipsoid(p + vec(0, .03, .02), (r * .98, r * 1.06, r * 1.12)), .06)
    f.add(cone(p + vec(0, .10, .10), p + vec(-.02, .22, .24), r * .55, .03), .06)
    f.add(cone(p, c, r * .8, .17), .05)
    front = p + vec(0, -r * .92, -.005)
    f.cut(ellipsoid(front, (r * .62, r * .62, r * .84)), .03)

    def paint(v, n, open_):
        color = tone(light, deep, .1, 1.5, .10)(v, n, open_)
        d = np.linalg.norm((v - front) / (r * .62, r * .62, r * .84), axis=1)
        return mix(color, hole, smoothstep(1.20, 1.0, d))
    parts = [solid('Robe', f, paint, 0, .06, glow=.30 if wisp else 0.)]
    for s, side in (('L', -1), ('R', 1)):
        g = Field(j['hand' + s] - .2, j['hand' + s] + .2, .010)
        way = j['hand' + s] - j['elbow' + s]
        way = way / np.linalg.norm(way)
        tip = j['hand' + s] + way * .07
        fist(g, tip, .060)
        if pose != STILL:
            for k in (-1, 0, 1):
                g.add(cone(tip, tip + way * .13 + vec(k * .055, 0, 0), .026, .014), .01)
        parts.append(solid('Hand', g, tone(GHOST if wisp else CORPSE * .9, GHOST_DEEP if wisp else CORPSE_DEEP), 0, .04, glow=.3 if wisp else 0.))
        if eyes is not None:
            e = p + vec(side * r * .27, -r * .52, .02)
            parts.append(solid('Eye', Field(e - .06, e + .06, .006).add(ellipsoid(e, (.028, .02, .022))), eyes, glow=1.))
    return parts


def bald_ghost(pose):
    """The small round one: all head and mouth, on a tail of smoke."""
    j = bones(pose, seated=False, wide=1.05, reach=.92)
    f = field()
    c, h = j['chest'], j['hip']
    f.add(ellipsoid(c + vec(0, 0, -.06), (.25, .19, .25)), .05)
    f.add(tube([c, h, h * .5 + vec(.02, 0, .16), vec(.16, 0, .13), vec(.32, .02, .20)], [.22, .22, .15, .075, .015]), .08)
    f.add(tube([h, h * .5 + vec(-.10, 0, .14), vec(-.16, 0, .16)], [.16, .09, .015]), .06)
    for s in 'LR':
        f.add(tube([j['shoulder' + s], j['elbow' + s], j['hand' + s]], [.085, .070, .055]), .05)
        fist(f, j['hand' + s], .085)
    body = solid('Ghost', f, tone(GHOST * .95, GHOST_DEEP, .1, 1.3), 0, .06, glow=.30)
    head = face_of(j, pose, .235, GHOST, GHOST_DEEP, .27, .26, jaw=.70)
    head.glow[:] = .3
    return [body, head]


def man(pose, light, deep, seated=True, wide=1., limbs=.062, belly=.18, reach=1., mouth=.16, bare=True, head=.178, eyes=.24):
    """A dead man's own flesh: trunk, limbs and head."""
    j = bones(pose, seated=seated, wide=wide, reach=reach)
    f = field()
    f.add(ellipsoid(j['chest'] + vec(0, .01, .0), (.20 * wide, .135, .19)), .05)
    f.add(cone(j['chest'], j['hip'], belly * .8, belly), .05)
    f.add(cone(j['chest'], j['head'], .075), .03)
    for s in 'LR':
        f.add(ellipsoid(j['shoulder' + s], (limbs * 1.35,) * 3), .03)
        f.add(tube([j['shoulder' + s], j['elbow' + s], j['hand' + s]], [limbs * 1.1, limbs, limbs * .8]), .02)
        fist(f, j['hand' + s], .080)
        if pose == CHEERING:
            f.add(cone(j['hand' + s], j['hand' + s] + vec(.03 if s == 'L' else -.03, 0, .13), .050, .025), .02)
        side = -.10 if s == 'L' else .10
        f.add(tube([j['hip'] + vec(side * wide, 0, 0), j['knee' + s], j['foot' + s]], [limbs * 1.5, limbs * 1.2, limbs * .85]), .03)
        f.add(ellipsoid(j['foot' + s] + vec(0, -.06, -.005), (.060, .115, .045)), .02)
    return j, [solid('Flesh', f, tone(light, deep, streak=.35), 0, .05), face_of(j, pose, head, light, deep, eyes, mouth)]


def corpse(pose):
    j, parts = man(pose, CORPSE, CORPSE_DEEP, wide=.96, limbs=.056, belly=.125, reach=1.04, mouth=.24, eyes=.30)
    g = field()
    skirt(g, j, .165, .42)
    parts.append(solid('Rags', g, tone(np.array((.36, .27, .22)), np.array((.17, .12, .12)), streak=.3), 0, .05))
    # What is left of his hair, and a strip of shroud round his chest.
    p = j['head']
    g = Field(p - .4, p + .4, .010)
    for x, y, z, dx, dz in ((-.15, .02, .07, -.06, -.30), (.15, .04, .07, .06, -.32), (-.11, .10, .10, -.05, -.34), (.11, .11, .10, .05, -.30), (0, .16, .05, .02, -.3)):
        g.add(cone(p + vec(x, y, z), p + vec(x + dx, y + .03, z + dz), .055, .012), .03)
    parts.append(solid('Hair', g, tone(np.array((.24, .20, .21)), DARK), 0, .04))
    g = field()
    c = j['chest']
    g.add(tube([c + vec(np.cos(a) * .205, np.sin(a) * .15, .10 - .16 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 17)], .034), .02)
    parts.append(solid('Shroud', g, tone(TOGA * .9, TOGA_DEEP * .9), 0, .04))
    return parts


def senator(pose):
    """As fat as he died: a belly in a toga with a wine-red border, and a wreath."""
    pale, dim = np.array((.62, .62, .66)), np.array((.38, .35, .42))
    j, parts = man(pose, pale, dim, wide=1.32, limbs=.082, belly=.27, reach=.92, mouth=.17, head=.188, eyes=.20)
    g = field()
    c, h = j['chest'], j['hip']
    g.add(ellipsoid((c + h) / 2 + vec(0, -.05, -.03), (.345, .285, .32)), .04)
    g.add(ellipsoid(c + vec(.0, .02, .0), (.27, .185, .20)), .06)
    if pose == STILL:
        for s in 'LR':
            g.add(cone(h, j['knee' + s] + vec(0, 0, -.01), .21, .165), .05)
            g.add(cone(j['knee' + s], j['foot' + s] + vec(0, 0, .16), .15, .12), .04)
    else:
        low = vec((j['footL'][0] + j['footR'][0]) / 2, .02, .20)
        for k in range(10):
            a = 2 * np.pi * k / 10
            g.add(cone(h + vec(np.cos(a) * .22, np.sin(a) * .18, 0), low + vec(np.cos(a) * .30, np.sin(a) * .22, .03 * (k % 2)), .09, .065), .04)
        g.add(cone(h, low + vec(0, 0, .1), .24, .24), .04)
    # The free end over one shoulder and arm.
    g.add(tube([j['shoulderL'] + vec(.03, 0, .03), j['elbowL'], j['elbowL'] + vec(-.02, .02, -.30)], [.125, .115, .060]), .05)
    across = (j['shoulderL'] - (h + vec(.30, 0, .05)))
    across = across / np.linalg.norm(across)
    normal = np.cross(across, vec(0, -1, 0))

    def paint(v, n, open_):
        color = tone(TOGA, TOGA_DEEP, streak=.0)(v, n, open_)
        d = (v - (c + h) / 2) @ normal
        fold = np.abs(np.mod(d * 9, 1) - .5) < .10
        color = mix(color, TOGA_DEEP * .8, fold * .8)
        return mix(color, WINE, (np.abs(d - .02) < .062) * (v[:, 1] < c[1] + .10))
    parts.append(solid('Toga', g, paint, 0, .07))
    p = j['head']
    w = Field(p - .35, p + .35, .009)
    for k, a in enumerate(np.linspace(0, 2 * np.pi, 15)[:-1]):
        q = p + vec(np.cos(a) * .185, np.sin(a) * .19 + .01, .105)
        w.add(cone(q, q + vec(np.cos(a) * .05 - np.sin(a) * .05, np.sin(a) * .05 + np.cos(a) * .05, .065), .036, .012), .01)
    parts.append(solid('Wreath', w, tone(BRONZE * 1.1, BRONZE * .45), 0, .03))
    return parts


def soldier(pose):
    """In what he fell in: a dented helmet with half its crest, a cuirass, a leather skirt."""
    j, parts = man(pose, CORPSE * np.array((1.02, .92, .92)), CORPSE_DEEP, wide=1.12, limbs=.066, belly=.165, mouth=.14, eyes=.26)
    c, h, p = j['chest'], j['hip'], j['head']
    g = field()
    g.add(ellipsoid(c + vec(0, .0, .0), (.255, .185, .215)), .03)
    g.add(cone(c, h + vec(0, 0, .10), .19, .185), .04)
    g.cut(ellipsoid(c + vec(.09, -.24, -.05), (.05, .12, .075)), .01)
    way = (c - h) / np.linalg.norm(c - h)

    def plate(v, n, open_):
        d = (v - h) @ way
        color = mix(STEEL * .55, STEEL, smoothstep(.2, .7, open_))
        color = mix(color, BRONZE, np.abs(d - .13) < .035)
        rust = np.sin(v[:, 0] * 23 + v[:, 2] * 11) * np.sin(v[:, 2] * 27 - v[:, 0] * 9) > .62
        color = mix(color, RUST * .8, rust * .8)
        return mix(color, DARK, np.linalg.norm((v - (c + vec(.09, -.20, -.05))) / (.045, .09, .07), axis=1) < 1)
    parts.append(solid('Cuirass', g, plate, 0, .05))
    g = field()
    skirt(g, j, .185, .30, 11)
    parts.append(solid('Skirt', g, tone(np.array((.46, .20, .17)), np.array((.20, .09, .10)), .3, .9), 0, .05))
    f = Field(p - .5, p + .55, .010)
    f.add(ellipsoid(p + vec(0, .015, .045), (.222, .236, .226)))
    f.cut(box(p + vec(0, -.17, -.12), (.135, .25, .185)), .02)
    f.cut(ellipsoid(p + vec(.19, -.10, .19), (.10, .11, .09)), .02)
    f.add(tube([p + vec(np.cos(a) * .225, np.sin(a) * .24 + .01, .045) for a in np.linspace(0, 2 * np.pi, 21)], .026), .01)
    f.add(cone(p + vec(0, -.225, .06), p + vec(0, -.235, -.09), .026, .018), .01)
    parts.append(solid('Helmet', f, tone(BRONZE * 1.05, BRONZE * .42), 0, .05))
    f = Field(p - .5, p + .7, .012)
    for k, a in enumerate(np.linspace(.55, 2.7, 13)):
        long = .17 if k % 5 != 3 else .06
        way_ = vec(0, -np.cos(a), np.sin(a))
        f.add(cone(p + vec(0, .015, .045) + way_ * .21, p + vec(0, .015, .045) + way_ * (.25 + long), .050, .030), .02)
    parts.append(solid('Crest', f, tone(WINE * 1.15, WINE * .5), 0, .04))
    for s in 'LR':
        if pose == CHEERING and s == 'R':
            # What is left of his sword.
            q = j['handR']
            b = field()
            b.add(cone(q + vec(-.12, 0, .05), q + vec(.12, 0, .05), .026))
            b.add(box(q + vec(.01, 0, .20), (.042, .018, .16)), .005)
            parts.append(solid('Stump', b, tone(STEEL * 1.3, STEEL * .7), 0, .04))
    return parts


KINDS = [
    lambda pose: skeleton(pose, False),
    lambda pose: robed(pose, GHOST, GHOST_DEEP, np.array((.06, .20, .24)), size=1., wisp=True, hem=.10),
    lambda pose: robed(pose, VIOLET, VIOLET_DEEP, DARK, size=1.08, eyes=(1., .52, .16)),
    corpse,
    lambda pose: skeleton(pose, True),
    bald_ghost,
    senator,
    soldier,
]
GHOSTS = (1, 5)
DIM = {0: .84, 1: .98, 2: .86, 3: .86, 4: .84, 5: .94, 6: .72, 7: .82}


def picture(studio, kind, pose):
    """One figure as sRGB with alpha, and where its feet are in it."""
    parts = KINDS[kind](pose)
    studio.place(parts)
    c, s = np.cos(TURN), np.sin(TURN)
    v = np.concatenate([p.verts for p in parts])
    x, y = v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c
    down = -y * .64 - v[:, 2] * .80
    left, right, top, bottom = (np.floor(x.min() * 50) / 50 - .08, np.ceil(x.max() * 50) / 50 + .08, np.floor(down.min() * 50) / 50 - .08, np.ceil(down.max() * 50) / 50 + .08)
    passes = studio.shoot(-TURN, (left, right, top, bottom), FINE * 2)
    # Told that the picture is finer than it is, the ink comes out thicker, for figures this small.
    image = finish.sprite(passes, FINE * 2 * 1.55, line=1.25, blue=kind in GHOSTS) / 255.
    rgb, alpha = image[..., :3], image[..., 3:]
    h, w = alpha.shape[:2]
    low = np.clip(1 - (bottom - .08 - (top + (np.arange(h) + .5) / FINE)) / 1.4, 0, 1)[:, None, None]
    rgb = rgb * DIM[kind]
    if kind in GHOSTS:
        # Seen through, thinner toward the ground, their lines teal instead of black.
        lum = rgb.mean(2, keepdims=True)
        rgb = rgb + np.array((.03, .20, .23)) * np.clip(1 - lum * 3.2, 0, 1)
        alpha = alpha * (.86 - .62 * smoothstep(.45, .98, low))
    else:
        # The lava's light climbs up from below.
        rgb = rgb * (1 + (np.array((1.10, .72, .56)) - 1) * low ** 1.4 * .9)
    return np.dstack([np.clip(rgb, 0, 1), alpha]).astype(np.float32), (-left * FINE, -top * FINE)


def sheet(studio, packed, say):
    """All of them on one sheet. Returns it and `[x, y, w, h, footX, footY]` for every pose of every kind."""
    shots = {}
    for kind in range(len(KINDS)):
        for pose in range(3):
            shots[kind, pose] = picture(studio, kind, pose)
        say(f'the dead, kind {kind}')
    spots, wide, tall = packed({k: (image.shape[1], image.shape[0]) for k, (image, _) in shots.items()})
    wide, tall = (wide + 9) // 10 * 10, (tall + 9) // 10 * 10
    page = np.zeros((tall, wide, 4), np.float32)
    places = [[None] * 3 for _ in KINDS]
    for (kind, pose), (image, foot) in shots.items():
        x, y = spots[kind, pose]
        h, w = image.shape[:2]
        page[y:y + h, x:x + w] = image
        places[kind][pose] = [x, y, w, h, round(float(foot[0])), round(float(foot[1]))]
    return page, places
