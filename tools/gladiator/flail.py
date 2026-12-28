"""The flail man: bull's horns, a wolf's pelt, bare arms, a round shield with a spike in it, and the iron head on its chain."""

import numpy as np

import armor
from armor import BRONZE, GOLD, GOLD_DEEP, LEATHER, LEATHER_DEEP, RED, RED_DEEP, RED_LIGHT, along, grain, grid, mix, rows, shell, worn
from gear import dropped, held, once, wake
from pieces import BONE, BONE_DEEP, FUR, FUR_DEEP, IRON, IRON_DEEP, IRON_LIGHT, boot, locks, rusted, strap
from sdf import Field, Part, box, cone, ellipsoid, smoothstep, solid, tube, unit, vec

# Long arms and a thick neck, lighter in the leg than the others.
BUILD = {'trunk': 1.60, 'arm': 1.54, 'leg': 1.34}
RADIUS, DISH = .52, .13
HANDLE, BALL = .60, .15


@once
def helmet():
    """An iron cap with a nose guard and cheek plates, and two horns that make him as wide as he is angry."""
    low, high, step = (-.34, -.34, -.30), (.36, .34, .46), .0075
    bowl = Field(low, high, step)
    bowl.add(ellipsoid((-.015, 0, .080), (.236, .214, .236)))
    bowl.cut(ellipsoid((-.015, 0, .055), (.214, .192, .224)))
    bowl.cut(box((.0, 0, -.20), (.5, .5, .245)), .006)
    # Neck and cheeks come down either side of the open face.
    guard = Field(low, high, step)
    guard.add(ellipsoid((-.015, 0, -.01), (.246, .222, .300)))
    guard.cut(ellipsoid((-.015, 0, -.01), (.222, .200, .280)))
    guard.cut(box((.0, 0, .33), (.5, .5, .27)), .004)
    guard.cut(box((.0, 0, -.42), (.5, .5, .22)), .010)
    guard.cut(ellipsoid((.26, 0, -.06), (.20, .148, .30)), .008)
    bowl.add(tube([(-.015 + .240 * np.cos(a), .218 * np.sin(a), .062) for a in np.linspace(0, 2 * np.pi, 33)], .021), .006)
    bowl.add(tube([(.232, 0, .100), (.252, 0, .02), (.250, 0, -.055)], [.024, .026, .020]), .008)
    bowl.add(tube([vec(-.015, 0, .080) + vec(np.cos(r) * .236, 0, np.sin(r) * .236) for r in np.linspace(.2, 2.95, 16)], .020), .010)
    for a in np.linspace(0, 2 * np.pi, 15)[:-1]:
        bowl.add(ellipsoid((-.015 + .262 * np.cos(a), .240 * np.sin(a), .062), (.012, .012, .012)), .002)

    def iron(v, n, open_):
        band = np.abs(v[:, 2] - .062) < .026
        ridge = (np.abs(v[:, 1]) < .024) & (v[:, 2] > .09)
        return np.where((band | ridge)[:, None], worn(BRONZE, GOLD_DEEP, (1, .86, .55))(v, n, open_), rusted()(v, n, open_))

    parts = [solid('Helmet bowl', bowl, iron, 1, .04), solid('Helmet cheeks', guard, rusted(IRON * .88), 1, .04)]
    for side in (-1, 1):
        f = Field((-.20, -.72, .02), (.34, .72, .66), .010)
        path = [vec(-.02, side * .17, .13), vec(-.02, side * .31, .17), vec(.02, side * .44, .26), vec(.09, side * .51, .40), vec(.19, side * .50, .55)]
        t = np.linspace(0, 4, 15)
        fine = [vec(*(np.interp(t_, range(5), [p[k] for p in path]) for k in range(3))) for t_ in t]
        f.add(tube(fine, list(np.linspace(.080, .010, 15))), .02)
        f.add(tube([vec(-.02, side * .20, .14), vec(-.02, side * .245, .150)], .094), .006)

        def horn(v, n, open_, side=side):
            out = np.linalg.norm(v - vec(-.02, side * .17, .13), axis=1)
            color = mix(BONE, BONE_DEEP, smoothstep(.36, .60, out))
            color = mix(color, BONE_DEEP, smoothstep(.2, .9, np.sin(out * 62)) * .30 * smoothstep(.55, .3, out))
            return np.where((out < .115)[:, None], worn(BRONZE, GOLD_DEEP, (1, .86, .55))(v, n, open_), color)

        parts.append(solid('Horn', f, horn, lambda v, n, o, side=side: (np.linalg.norm(v - vec(-.02, side * .17, .13), axis=1) < .115) * 1., .05))
    return parts


def pelt(s, sway):
    """Rows of coarse hair over his shoulders, longest at the back, that swing after him."""
    back, aside, swirl = sway
    m = s.axes(.86)
    roots, ways, lengths = [], [], []
    center = s.trunk(.98, -.03)
    for row, (reach, drop, long) in enumerate(((.17, .10, .24), (.27, .035, .27), (.37, -.06, .30), (.42, -.16, .27))):
        count = 16 + row * 5
        for a in np.arange(count) / count * 2 * np.pi + row * .13:
            front = max(0, np.cos(a))
            if row >= 2 and front > .80:
                continue
            out = m[:, 0] * np.cos(a) * .66 + m[:, 1] * np.sin(a) * 1.10
            roots.append(center + out * reach + m[:, 2] * (drop - .05 * front))
            ways.append(out * .85 + m[:, 2] * (.12 - row * .16) - s.pelvis[:, 0] * back * .35 - s.pelvis[:, 1] * aside * .35)
            lengths.append(long * (1.35 if np.cos(a) < -.3 else 1))
    return locks('Mantle', roots, ways, lengths, .066, (-.25 * back, -.6 * aside, -.75))


def mantle(s, fields, sway):
    m = s.axes(.86)
    # Under the hair, the hide itself, so no skin shows between the tufts.
    up = along(s.trunk(.80), m[:, 2])
    hide = shell(fields['body'], s.trunk(.90), .62, .030, lambda x, y, z: np.maximum(-up(x, y, z), up(x, y, z) - .27))
    f = Field(s.trunk(.80, .24, .02) - .14, s.trunk(.80, .24, .02) + .14, .008)
    clasp = s.trunk(.76, .265, 0)
    f.add(ellipsoid(clasp, (.030, .070, .070), m))
    f.add(ellipsoid(clasp + m[:, 0] * .020, (.022, .034, .040), m), .006)
    return [solid('Mantle hide', hide, mix(FUR_DEEP, FUR, .4), 0, .04), pelt(s, sway), solid('Mantle clasp', f, worn(GOLD, GOLD_DEEP, (1, .92, .66)), 1, .03)]


def vambrace(s, fields, tag):
    """Iron strips over leather on the forearm; the flail arm has spikes on the shoulder too."""
    reach, a, b = armor.arm_line(s, tag)
    E, lo, hi = s.j['elbow' + tag], armor.arm_line(s, tag)[1] + .06, armor.arm_line(s, tag)[1] + armor.arm_line(s, tag)[2] - .10
    f = shell(fields['arm' + tag], E, .62, lambda x, y, z: .022 + .012 * (np.abs(np.mod((reach(x, y, z) - lo) / .10, 1) - .5) < .30), lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))
    plate = lambda v: np.abs(np.mod((reach(*v.T) - lo) / .10, 1) - .5) < .31
    parts = [solid('Manica', f, lambda v, n, o: np.where(plate(v)[:, None], rusted()(v, n, o), LEATHER_DEEP), lambda v, n, o: plate(v) * 1., .03)]
    cloth = shell(fields['arm' + tag], (s.j['shoulder' + tag] + E) / 2, .32, .020, lambda x, y, z: np.abs(reach(x, y, z) - a * .72) - .045)
    return [*parts, solid('Arm band', cloth, worn(RED, RED_DEEP, RED_LIGHT), 0, .03)]


def spikes(s, fields):
    S, E = s.j['shoulderR'], s.j['elbowR']
    down = unit(E - S)
    out = unit(-s.chest[:, 1] + vec(0, 0, .7))
    t, side = along(S, down), along(S, out)
    cap = shell(fields['armR'], S, .46, .085, lambda x, y, z: np.maximum(np.maximum(-.34 - t(x, y, z), t(x, y, z) - .15), -.03 - side(x, y, z)), .010)
    ahead = unit(np.cross(out, down))
    for turn, long in ((-.8, .25), (0, .34), (.8, .25)):
        way = unit(out * np.cos(turn) + ahead * np.sin(turn) - down * .15)
        cap.add(cone(S + way * .13, S + way * (.17 + long), .036, .004), .012)
    return [solid('Pauldron', cap, rusted(), 1, .04)]


def belt(s, fields):
    """A hand-wide belt with an iron ring in front and a length of chain looped at the hip."""
    h, c, m = .095, s.trunk(.095), s.axes(.095)
    up = along(c, m[:, 2])
    f = shell(fields['waist'], c, (.46, .46, .30), .036, lambda x, y, z: np.abs(up(x, y, z)) - .090)

    def paint(v, n, open_):
        t = np.abs(rows(v, c, m[:, 2]))
        angle = np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0]))
        stud = np.hypot((np.mod(angle / .30, 1) - .5) * .30 * .27, t - .045) < .015
        return np.where((stud | (t > .078))[:, None], IRON_LIGHT * .75, mix(LEATHER, LEATHER_DEEP, smoothstep(.2, -.6, grain(v, 6)) * .5))

    front = c + m[:, 0] * .245
    g = Field(front - .18, front + .18, .008)
    g.add(tube([front + m[:, 1] * np.cos(a) * .088 + m[:, 2] * np.sin(a) * .088 for a in np.linspace(0, 2 * np.pi, 21)], .022), .004)
    g.add(ellipsoid(front, (.026, .050, .050), m), .01)
    return [solid('Belt', f, paint, 0, .03), solid('Buckle', g, rusted(IRON * 1.1), 1, .03)]


def rags(s, fields, sway):
    """Torn crimson, long down one leg and behind, over a short hide kilt."""
    angles = np.linspace(-np.pi, np.pi, 145)[:-1]
    side = np.exp(-((angles - .75) / .75) ** 4)
    back = np.exp(-((np.abs(angles) - np.pi) / .9) ** 4)
    torn = .045 * np.sign(np.sin(angles * 14)) * np.abs(np.sin(angles * 14)) ** .5 + .035 * np.sin(angles * 23 + 1)
    kilt = armor.cloth(s, fields, angles, .40 + .34 * side + .30 * back + torn, sway, hem=2, offset=.022, pleats=11, flare=.05)
    ring = [a for a in np.linspace(-np.pi, np.pi, 17)[:-1]]
    m, c = s.pelvis, s.trunk(.02)
    out = [m[:, 0] * np.cos(a) * .86 + m[:, 1] * np.sin(a) for a in ring]
    fur = locks('Pteruges', [c + o * .25 for o in out], [o * .50 - vec(0, 0, 1) for o in out], [.27] * len(out), .062, (-.3 * sway[0], -.4 * sway[1], -.2), seed=9)
    return [kilt, fur]


def dress(s, fields, sway):
    return [*belt(s, fields), strap(s, fields, 1), strap(s, fields, -1), *rags(s, fields, sway), *mantle(s, fields, sway), *vambrace(s, fields, 'R'),
            *vambrace(s, fields, 'L'), *spikes(s, fields), *boot(s, fields, 'L', fur=True), *boot(s, fields, 'R', fur=True)]


# ---- In his hands ----

@once
def shield():
    """Planks under crimson and bone, bound in iron, dented, with a spike where the boss should be. Its face looks along x."""
    r, a = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 2 * np.pi, 181))
    y, z = r * RADIUS * np.cos(a), r * RADIUS * np.sin(a)
    dome = lambda q: DISH * (1 - q ** 2)
    wedge = np.mod((a + .30 * r) / (2 * np.pi) * 8, 2) < 1
    coat = grain(np.stack([y, z, y * 0], axis=-1).reshape(-1, 3), 8, 4).reshape(y.shape)
    seam = np.abs(np.mod((a + .30 * r) / (2 * np.pi) * 8, 1) - .5) > .5 - .012 / np.maximum(r * .55, .02)
    paint = np.where(wedge[..., None], mix(RED, RED_DEEP, smoothstep(.2, 1.1, coat) * .35), mix(BONE, (.62, .50, .38), smoothstep(.1, 1.0, coat) * .6))
    paint = np.where(seam[..., None], GOLD_DEEP * .55, paint)
    rng = np.random.default_rng(5)
    cuts = np.zeros_like(y)
    for _ in range(13):
        p, way, long = rng.uniform(-.34, .34, 2), rng.uniform(0, np.pi), rng.uniform(.08, .24)
        d = (y - p[0]) * np.cos(way) + (z - p[1]) * np.sin(way)
        off = np.abs(-(y - p[0]) * np.sin(way) + (z - p[1]) * np.cos(way))
        cuts = np.maximum(cuts, smoothstep(.009, .004, off) * (np.abs(d) < long / 2))
    paint = mix(paint, (.36, .21, .13), cuts * .9)
    verts, faces = grid(np.stack([dome(r) - cuts * .010, y, z], axis=-1))
    parts = [Part('Shield face', verts, faces, None, paint.reshape(-1, 3), 0)]
    plank = np.abs(np.mod(y / .13 + .5, 1) - .5)
    wood = mix((.42, .25, .15), (.20, .11, .08), smoothstep(.07, .02, plank))
    verts, faces = grid(np.stack([dome(r) - .040, y, z], axis=-1))
    parts.append(Part('Shield back', verts, faces[:, ::-1], None, wood.reshape(-1, 3)))
    f = Field((-.08, -.60, -.60), (.10, .60, .60), .011)
    f.add(tube([(-.010, np.cos(q) * RADIUS, np.sin(q) * RADIUS) for q in np.linspace(0, 2 * np.pi, 49)], .034), .004)
    for q in np.linspace(0, 2 * np.pi, 13)[:-1]:
        f.add(ellipsoid((.024, np.cos(q) * RADIUS, np.sin(q) * RADIUS), (.018, .022, .022)), .004)
    parts.append(solid('Shield rim', f, rusted(), 1, .03))
    g = Field((.02, -.19, -.19), (.46, .19, .19), .008)
    g.add(ellipsoid((DISH - .01, 0, 0), (.090, .155, .155)))
    g.add(cone((DISH + .05, 0, 0), (DISH + .29, 0, 0), .050, .004), .02)
    for q in np.linspace(0, 2 * np.pi, 7)[:-1]:
        g.add(ellipsoid((DISH + .012, np.cos(q) * .134, np.sin(q) * .134), (.018, .018, .018)), .003)
    parts.append(solid('Boss', g, worn(np.array((.88, .66, .34)), GOLD_DEEP, (1, .95, .78)), 1, .03))
    bar = Field((-.04, -.22, -.06), (.10, .22, .06), .010)
    bar.add(cone((.03, -.19, 0), (.03, .19, 0), .024))
    parts.append(solid('Grip bar', bar, LEATHER, 0, .03))
    return parts


@once
def handle():
    f = Field((-.24, -.08, -.08), (HANDLE + .06, .08, .08), .0075)
    f.add(tube([(-.19, 0, 0), (.20, 0, 0), (HANDLE - .04, 0, 0)], [.036, .034, .040]))
    f.add(ellipsoid((-.205, 0, 0), (.036, .052, .052)), .008)
    for x in (.24, .34, HANDLE - .10):
        f.add(cone((x, 0, 0), (x + .035, 0, 0), .050), .004)
    f.add(tube([vec(HANDLE - .005 + np.cos(q) * .034, 0, np.sin(q) * .034) for q in np.linspace(0, 2 * np.pi, 13)], .013), .003)
    iron = lambda v: (v[:, 0] < -.17) | (v[:, 0] > HANDLE - .12) | (np.abs(v[:, 0] - .2575) < .026) | (np.abs(v[:, 0] - .3575) < .026)

    def paint(v, n, open_):
        winding = np.abs(((v[:, 0] * 13 + np.arctan2(v[:, 2], v[:, 1]) / (2 * np.pi)) % 1) - .5)
        return np.where(iron(v)[:, None], rusted()(v, n, open_), mix(LEATHER, LEATHER_DEEP, smoothstep(.34, .5, winding)))

    return [solid('Handle', f, paint, lambda v, n, o: iron(v) * 1., .03)]


@once
def link():
    """One link, long along x."""
    f = Field((-.10, -.07, -.04), (.10, .07, .04), .007)
    f.add(tube([(np.cos(q) * .062, np.sin(q) * .036, 0) for q in np.linspace(0, 2 * np.pi, 17)], .0185))
    return [solid('Link', f, rusted(IRON * 1.12), 1, .03, line=.5)]


@once
def ball():
    """An iron head with a spike for every way it might arrive."""
    f = Field((-.30, -.30, -.30), (.30, .30, .30), .009)
    f.add(ellipsoid((0, 0, 0), (BALL, BALL, BALL)))
    golden = np.pi * (3 - 5 ** .5)
    for i in range(15):
        z = 1 - (i + .5) / 15 * 2
        q = i * golden
        way = vec(np.cos(q) * (1 - z * z) ** .5, np.sin(q) * (1 - z * z) ** .5, z)
        f.add(cone(way * BALL * .9, way * (BALL + .115), .034, .004), .010)
    f.add(tube([(np.cos(q) * BALL * 1.02, np.sin(q) * BALL * 1.02, 0) for q in np.linspace(0, 2 * np.pi, 25)], .016), .006)

    def paint(v, n, open_):
        far = np.linalg.norm(v, axis=1)
        return mix(rusted()(v, n, open_), (.42, .05, .07), smoothstep(BALL + .03, BALL + .10, far) * smoothstep(-.5, .3, grain(v, 5, 9)) * .85)

    return [solid('Flail head', f, paint, 1, .04)]


def strung(points):
    """How every link lies and where, along the chain's own curve, every other one on edge, and last the head at the end of it."""
    p = np.array([[x, -y, z] for x, y, z in points], np.float32)
    far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    spot = lambda d: vec(*(np.interp(d, far, p[:, k]) for k in range(3)))
    out, count = [], 7
    end = far[-1] - BALL * .9
    for i in range(count):
        at = (i + .5) / count * end
        aim = unit(spot(at + .04) - spot(at - .04))
        across = unit(np.cross(aim, vec(.13, .31, .94)))
        if i % 2:
            across = np.cross(aim, across)
        out.append((np.stack([aim, across, np.cross(aim, across)], axis=1), spot(at)))
    aim = unit(p[-1] - p[-2])
    across = unit(np.cross(aim, vec(.13, .31, .94)))
    return [*out, (np.stack([aim, across, np.cross(aim, across)], axis=1), p[-1])]


def chained(points):
    *links, head = strung(points)
    return [*(q.moved(*lies) for lies in links for q in link()), *(q.moved(*head) for q in ball())]


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [p.moved(s.head, s.j['head'] - vec(0, 0, .02)) for p in helmet()]
    parts += dropped([*(p.moved(axes, grip) for p in handle()), *chained(pose['chain'])], pose)
    parts += [p.moved(s.board, s.j['handL'] - s.board[:, 0] * .03) for p in shield()]
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
