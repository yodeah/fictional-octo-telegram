"""The archer's bow, his arrows and the quiver on his right hip. There is no body of his own: only the creator's figure uses him (creator.py)."""

import numpy as np

import gear

from arbalest import belted, dagger, sheath
from armor import BRONZE, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, grain, mix, worn
from gear import once
from pieces import BONE, IRON, IRON_DEEP, IRON_LIGHT
from sdf import Field, box, cone, ellipsoid, smoothstep, solid, tube, unit, vec

BUILD = {'trunk': 1.47, 'arm': 1.39, 'leg': 1.32, 'head': 1.96, 'foot': 1.55}
YEW, YEW_DEEP, YEW_PALE = np.array((.52, .27, .12)), np.array((.24, .11, .06)), np.array((.86, .62, .34))

# ---- The bow: x up the stave from the grip, y the way the arrow goes, z to the left of it ----

# As `STAVE` in blows.cjs has them.
BRACE, PULL, ARROW = .26, 1.0, 1.36


def tip(d):
    """Where a limb ends, up and ahead, when the string is drawn by `d`. The string stays as long as it is."""
    return 1.17 - .22 * d, -BRACE - .38 * d


def limb(d, side):
    """One limb from the grip to its horn: it bends most in the middle, and the end turns forward again."""
    x, y = tip(d)
    return np.array([vec(side * (.05 + (x - .05) * t), .02 + (y - .02) * t ** 1.55 + .075 * np.sin(np.pi * np.clip((t - .62) / .38, 0, 1)) * (1 - .5 * d), 0) for t in np.linspace(0, 1, 13)])


def string(d, middle=None):
    """Its two ends, the upper one first, and its middle, where the fingers have it if they do."""
    x, y = tip(d)
    return [vec(side * x, y, 0) for side in (1, -1)], vec(0, -BRACE - PULL * d, 0) if middle is None else middle


def stave(d, middle=None):
    """Yew, pale on the back and dark inside, bound with thread, with horns of metal at the ends."""
    f, horns = Field((-1.30, -.78, -.10), (1.30, .20, .10), .010), Field((-1.30, -.78, -.10), (1.30, .20, .10), .010)
    for side in (-1, 1):
        path = list(limb(d, side))
        f.add(tube(path, list(np.linspace(.056, .027, 13))), .01)
        end = unit(path[-1] - path[-2])
        horns.add(tube([path[-2], path[-1], path[-1] + end * .07 + vec(0, .035, 0)], [.031, .034, .012]), .006)
        for i in (2, 8):
            way = unit(path[i + 1] - path[i - 1]) * .022
            horns.add(tube([path[i] - way, path[i] + way], .056 if i == 2 else .043), .004)
    bound = lambda v: (np.abs(np.abs(v[:, 0]) - .30) < .05) | (np.abs(np.abs(v[:, 0]) - .80) < .035)

    def paint(v, n, open_):
        streak = .5 + .5 * np.sin(v[:, 0] * 31 + np.sin(v[:, 2] * 70) * 2)
        color = mix(mix(YEW, YEW_DEEP, streak * .45), YEW_PALE, smoothstep(.25, .85, n[:, 1]) * .75)
        return np.where(bound(v)[:, None], mix(RED, RED_DEEP, (np.mod(np.abs(v[:, 0]) / .022, 1) < .35) * .8), color)

    ends, middle = string(d, middle)
    g = Field((-1.24, min(middle[1], ends[0][1]) - .06, -.05), (1.24, .05, .05), .009)
    g.add(tube([ends[0], middle, ends[1]], .0145))
    return [solid('Stave', f, paint, 0, .035), solid('Bow horns', horns, worn(IRON_LIGHT, IRON, (1, 1, 1)), 1, .035), solid('String', g, BONE, 0, .03, line=.5)]


@once
def grip():
    """Leather round the middle, and the shelf the arrow lies on."""
    f = Field((-.20, -.11, -.11), (.20, .12, .13), .007)
    f.add(tube([(-.13, .018, 0), (0, .005, 0), (.13, .018, 0)], [.056, .064, .056]), .01)
    f.add(box((.085, .01, .055), (.014, .030, .034), None, .008), .008)
    return [solid('Bow grip', f, lambda v, n, o: mix(LEATHER, LEATHER_DEEP, (np.mod((v[:, 0] + v[:, 2] * .5) / .042, 1) < .28) * .8), 0, .03)]


@once
def arrow():
    """Along x from the nock, which is in his fingers."""
    f = Field((-.03, -.08, -.08), (ARROW + .03, .08, .08), .007)
    f.add(cone((0, 0, 0), (ARROW - .12, 0, 0), .0175))
    f.add(ellipsoid((.01, 0, 0), (.026, .024, .024)), .004)
    for turn in (.5, 2.6, 4.7):
        m = np.array([[1, 0, 0], [0, np.cos(turn), -np.sin(turn)], [0, np.sin(turn), np.cos(turn)]])
        f.add(box(m @ vec(.20, .036, 0), (.095, .034, .006), m, .004))
    point = Field((ARROW - .20, -.08, -.08), (ARROW + .05, .08, .08), .006)
    point.add(cone((ARROW - .13, 0, 0), (ARROW + .03, 0, 0), .046, .004), .003)
    point.add(cone((ARROW - .18, 0, 0), (ARROW - .11, 0, 0), .026, .030), .004)
    vane = lambda v: np.hypot(v[:, 1], v[:, 2]) > .026
    return [solid('Arrow', f, lambda v, n, o: np.where(vane(v)[:, None], np.where((v[:, 1] > .01)[:, None], RED, BONE * .96), YEW_PALE * .95), 0, .03), solid('Arrow head', point, worn(IRON_LIGHT, IRON_DEEP, (1, 1, 1)), 1, .03)]


@once
def quiver():
    """A long soft case with a bronze mouth, and the feathers of what is left in it. Upright along z."""
    f = Field((-.17, -.13, -.66), (.17, .13, .22), .010)
    f.add(tube([(0, 0, -.58), (0, 0, -.20), (0, 0, .10)], [.074, .098, .112]), .0)
    f.cut(cone((0, 0, .02), (0, 0, .30), .086), .004)
    f.add(tube([(.106 * np.cos(q), .106 * np.sin(q), .10) for q in np.linspace(0, 2 * np.pi, 25)], .021), .004)
    f.add(tube([(.094 * np.cos(q), .094 * np.sin(q), -.28) for q in np.linspace(0, 2 * np.pi, 25)], .017), .004)
    f.add(ellipsoid((0, 0, -.60), (.066, .066, .040)), .008)
    trim = lambda v: (np.abs(v[:, 2] - .10) < .026) | (v[:, 2] < -.565) | (np.abs(v[:, 2] + .28) < .018)
    case = solid('Arrow case', f, lambda v, n, o: np.where(trim(v)[:, None], BRONZE, mix(LEATHER, LEATHER_WORN, smoothstep(0, .9, grain(v, 9)) * .5)), lambda v, n, o: trim(v) * 1., .04)
    g = Field((-.14, -.14, .02), (.14, .14, .48), .008)
    for i, (x, y) in enumerate([(-.055, .03), (-.01, -.055), (.05, .025), (.0, .03), (.045, -.04)]):
        high = .36 + .035 * (i % 3)
        g.add(cone((x * .8, y * .8, .02), (x, y, high), .0135))
        g.add(box((x, y, high - .085), (.032, .006, .065), None, .003))
        g.add(box((x, y, high - .085), (.006, .032, .065), None, .003))
    return [case, solid('Case arrows', g, lambda v, n, o: np.where((v[:, 2] > .20)[:, None], np.where((np.sin(v[:, 0] * 60) > 0)[:, None], RED, BONE * .96), YEW_PALE * .9), 0, .02)]


# ---- Where each is in a pose ----

def point(p):
    return vec(p[0], -p[1], p[2])


def frame(pose):
    """The bow's axes and where its grip is, in his hand or where it has been dropped."""
    held = pose.get('placed') or pose['bow']
    aim = unit(point(held['aim']))
    up = point(held['side'])
    up = unit(up - aim * float(up @ aim))
    return np.stack([up, aim, np.cross(up, aim)], axis=1), point(held['at'])


def hip(s):
    """The case hangs behind his right hip, the mouth back and the foot of it ahead along the thigh."""
    m = s.pelvis
    z = unit(m[:, 2] - m[:, 0] * .42 - m[:, 1] * .16)
    y = unit(m[:, 1] - z * float(m[:, 1] @ z))
    return np.stack([np.cross(y, z), y, z], axis=1), s.trunk(-.02) - m[:, 1] * .385 - m[:, 0] * .08 + m[:, 2] * .16


def nocked(pose):
    """The arrow's axes and where its nock is. What was on the string of a bow that fell lies where it fell."""
    if pose.get('placed'):
        m, at = frame(pose)
        return np.stack([m[:, 1], m[:, 0], -m[:, 2]], axis=1), at + m @ vec(.10, -BRACE, .065)
    aim = unit(point(pose['bow']['arrow']['aim']))
    up, _ = frame(pose)
    side = unit(np.cross(up[:, 0], aim)) if abs(float(up[:, 0] @ aim)) < .97 else up[:, 2]
    return np.stack([aim, np.cross(side, aim), side], axis=1), point(pose['bow']['arrow']['at'])


def drawn(pose):
    """The middle of the string, in the bow's own axes."""
    if pose.get('placed'):
        return None
    m, at = frame(pose)
    return (point(pose['bow']['string']) - at) @ m


def dress(s, fields, sway):
    (m, at), (belt, down) = hip(s), belted(s)
    return [*(p.moved(m, at) for p in quiver()), *(p.moved(down, belt) for p in sheath())]


def carry(s, pose):
    m, at = frame(pose)
    way, nock = nocked(pose)
    knife, lies = gear.held(s, pose) if pose.get('drawn') else belted(s)
    return [*(p.moved(lies, knife) for p in dagger() if pose.get('drawn') or p.name != 'Dagger'), *(p.moved(m, at) for p in [*stave(pose['bow']['draw'], drawn(pose)), *grip()]), *(p.moved(way, nock) for p in arrow())]
