"""The demon lord: half a man, with ram's horns and a second pair that stands up, ash-violet skin and burning eyes, a long purple coat with
a crimson front clasped in gold, gold at wrists and shins, hooves, two clawed wings and a tail that burns at its tip."""

import numpy as np

import armor
import kalypso
import knight
from armor import GOLD, GOLD_DEEP, RED, RED_DEEP, RED_LIGHT, along, arm_line, grain, grid, merged, mix, rows, shell, worn
from gear import dropped, held, once, wake
from hanging import clear, combed, net, rags, through
from pieces import locks
from sdf import Field, Part, box, cone, ellipsoid, smax, smoothstep, solid, tube, unit, vec

PURPLE, PURPLE_DEEP, PURPLE_LIGHT = np.array((.40, .17, .56)), np.array((.15, .055, .245)), np.array((.66, .42, .84))
NIGHT, NIGHT_DEEP, NIGHT_LIGHT = np.array((.20, .155, .27)), np.array((.075, .055, .115)), np.array((.44, .38, .54))
GILT, GILT_LIGHT = GOLD * np.array((1., 1., .95)), np.array((1., .92, .62))
HORN, HORN_DEEP, HORN_LIGHT = np.array((.37, .29, .33)), np.array((.13, .09, .13)), np.array((.86, .77, .66))
HAIR = np.array((.050, .040, .070)), np.array((.135, .110, .175)), np.array((.36, .31, .45))
HIDE, HIDE_DEEP, HIDE_LIGHT = np.array((.36, .27, .44)), np.array((.14, .085, .20)), np.array((.62, .54, .70))
WEB, WEB_DEEP, WEB_LIGHT = np.array((.36, .095, .30)), np.array((.12, .035, .14)), np.array((.66, .22, .40))
EMBER, CORE = np.array((1., .46, .10)), np.array((1., .93, .62))
CLOTH = worn(PURPLE, PURPLE_DEEP, PURPLE_LIGHT)
GILDED = worn(GILT, GOLD_DEEP, GILT_LIGHT)

# Broader than a man of his height, and small feet, as hooves go over them.
BUILD = {'trunk': 1.64, 'arm': 1.50, 'leg': 1.32, 'head': 1.94, 'foot': .98, 'twin': True,
         'face': {'skin': np.array((.66, .80, 1.42)), 'brow': (HAIR[0], .0135), 'lips': np.array((.34, .20, .33)), 'beard': 0., 'iris': (1., .62, .16), 'shade': np.array((.17, .085, .20))}}


# ---- Head ----

def curled(spots, wide, thin, rings, step=.0085):
    """A horn along some points, ringed, from a thick root to a point."""
    path = through([vec(p) for p in spots], 34)
    t = np.linspace(0, 1, 34)
    radius = wide + (thin - wide) * t ** .85
    f = Field(path.min(0) - wide * 1.6, path.max(0) + wide * 1.6, step)
    f.add(tube(path, list(radius * (1 + .085 * np.sin(t * rings * 2 * np.pi)))))

    def paint(v, n, open_):
        far = np.linalg.norm(v[:, None] - path[None], axis=2)
        at = t[np.argmin(far, axis=1)]
        ring = np.sin(at * rings * 2 * np.pi)
        color = mix(mix(HORN, HORN_DEEP, smoothstep(.2, -.8, ring) * .85), HORN_LIGHT, smoothstep(.45, 1, at) * .55 + smoothstep(.7, 1, ring) * .16)
        return mix(color, HORN_DEEP, smoothstep(.10, 0, at) * .6)

    return solid('Horn', f, paint, .10, .03, line=.8)


@once
def crown():
    """Black hair combed back from the brow to the shoulders, and four horns out of it."""
    f = Field((-.42, -.32, -.52), (.30, .32, .28), .0068)
    f.add(ellipsoid((-.022, 0, .016), (.234, .190, .214)))
    f.add(ellipsoid((-.120, 0, -.110), (.140, .165, .170)), .06)
    f.add(tube([(-.150, 0, -.14), (-.185, 0, -.28), (-.215, 0, -.40)], [.150, .125, .060]), .05)
    for side in (-1, 1):
        f.add(tube([(-.09, side * .13, -.08), (-.125, side * .160, -.24), (-.120, side * .165, -.37)], [.070, .058, .016]), .03)
    combed(f, (0, 0, -.03), 24, .0055)
    f.cut(ellipsoid((.240, 0, -.092), (.184, .158, .214)), .012)
    f.cut(box((.14, 0, -.32), (.16, .40, .17)), .03)
    # A peak in the middle of the brow.
    f.add(tube([(.150, 0, .155), (.200, 0, .100)], [.034, .008]), .02)

    def paint(v, n, open_):
        q = np.arctan2(v[:, 1], v[:, 2] + .04)
        strand = np.sin(q * 24) * .6 + np.sin(q * 57 + v[:, 0] * 10 + v[:, 2] * 8) * .4
        color = mix(mix(HAIR[1], HAIR[0], smoothstep(.1, -.9, strand) * .7), HAIR[2], smoothstep(.35, 1, strand) * .55)
        return mix(color, HAIR[0], smoothstep(.5, .1, open_) * .6)

    parts = [solid('Hair', f, paint, 0, .04, line=.7)]
    for side in (-1, 1):
        out = lambda *spots: [(x, side * y, z) for x, y, z in spots]
        # The ram's: out of the temple, up and back, round behind the ear and forward again beside the jaw.
        parts.append(curled(out((.070, .110, .150), (.035, .205, .235), (-.070, .300, .245), (-.165, .355, .135), (-.160, .385, -.010), (-.060, .405, -.100), (.055, .425, -.085), (.125, .445, .005)), .070, .010, 13))
        parts.append(curled(out((.105, .060, .185), (.150, .085, .290), (.135, .125, .410), (.060, .150, .520), (-.030, .150, .590)), .046, .006, 8))
        g = Field((-.24, -.36, -.10), (.08, .36, .16), .0065)
        g.add(tube(out((-.010, .180, -.030), (-.050, .235, .010), (-.110, .300, .070)), [.034, .036, .005]))
        g.cut(tube(out((.020, .205, -.025), (-.035, .255, .015), (-.085, .290, .060)), [.018, .017, .002]), .008)
        parts.append(solid('Hair wisp', g, lambda v, n, o: mix(HIDE * 1.25, HIDE_DEEP, smoothstep(.7, .2, o)), 0, .04, line=.6))
    return parts


def goatee(s):
    """A short pointed beard and a thin moustache, grown from the skin."""
    q, eyes = (s.man[0] - s.j['head']) @ s.head, (s.eyes - s.j['head']) @ s.head
    n, low = s.man[1] @ s.head, float(eyes[0, 2])
    side, down = np.abs(q[:, 1]), low - q[:, 2]
    chin = (down > .158) & (down < .235) & (side < .050) & (q[:, 0] > .08) & (n[:, 0] > -.2)
    lip = (down > .100) & (down < .120) & (side < .062) & (side > .008) & (q[:, 0] > .10) & (n[:, 0] > .2)
    chosen = []
    for i in np.flatnonzero(chin | lip):
        if all(np.linalg.norm(q[i] - q[j]) > .015 for j in chosen):
            chosen.append(i)
    roots = [s.j['head'] + s.head @ (q[i] - n[i] * .006) for i in chosen]
    ways = [s.head @ (vec(.10, np.sign(q[i, 1]) * 1., -.75) if down[i] < .13 else vec(.38, -q[i, 1] * 9, -1.)) for i in chosen]
    return [locks('Beard', roots, ways, [.045 if down[i] < .13 else .115 for i in chosen], .017, s.head @ vec(.12, 0, -.2), (HAIR[0], HAIR[1], HAIR[2] * .8), seed=5, line=.3)]


def eyes(s):
    """Coals: brighter than any paint."""
    parts = []
    for eye in s.eyes:
        at = eye + s.head[:, 0] * .017
        f = Field(at - .07, at + .07, .005)
        f.add(ellipsoid(at, (.013, .037, .018), s.head))
        parts.append(solid('Eye glow', f, lambda v, n, o, at=at: mix(CORE, EMBER, smoothstep(.004, .020, np.linalg.norm((v - at) @ s.head * vec(0, 1, 1.6), axis=1))), 0, .05, line=0, glow=1.))
    return parts


# ---- What he wears ----

def under(s, fields, v, color):
    """Night-dark cloth wherever the coat gives way; only his face is bare."""
    q = (v - s.j['head']) @ s.head
    bare = (np.abs(q[:, 1]) + np.abs(q[:, 0]) * .4 < .42) & (q[:, 2] > -.33)
    return np.where(bare[:, None], color, mix(NIGHT, NIGHT_DEEP, smoothstep(-.2, .9, grain(v, 11, 2)) * .6))


def coat(s, fields):
    """Purple and cut close, with a crimson front between two gold borders, and six gold clasps across it."""
    c, m = s.trunk(.48), s.axes(.48)
    top, bottom = along(s.trunk(.94), s.axes(.94)[:, 2]), along(s.trunk(.02), s.axes(.02)[:, 2])
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .04, s.j['elbow' + k], s.j['hand' + k]], .215)[2] for k in 'LR']
    source = knight.smoothed(fields['waist'], 2)
    source.d = np.minimum(source.d, fields['waist'].d + .010)
    high = lambda v: np.clip((rows(v, s.trunk(0), m[:, 2])) / .95, 0, 1)
    # The front is a wedge that opens toward the collar.
    half = lambda h: .060 + .085 * h
    aside, ahead = along(c, m[:, 1]), along(c, m[:, 0])

    def thick(x, y, z):
        off = np.abs(aside(x, y, z)) - half(np.clip(along(s.trunk(0), m[:, 2])(x, y, z) / .95, 0, 1))
        return .040 + .014 * np.exp(-(off / .016) ** 2) * (ahead(x, y, z) > .02)

    f = shell(source, c, .82, thick, lambda x, y, z: np.maximum(np.maximum(top(x, y, z), -bottom(x, y, z)), -np.minimum(arms[0](x, y, z), arms[1](x, y, z))), .010)

    def bands(v):
        off, front = np.abs(aside(*v.T)) - half(high(v)), ahead(*v.T) > .02
        return front & (off < -.014), front & (np.abs(off) < .018)

    def paint(v, n, open_):
        panel, border = bands(v)
        fold = np.sin(rows(v, c, m[:, 2]) * 21 + aside(*v.T) * 17)
        color = mix(CLOTH(v, n, open_), PURPLE_DEEP, smoothstep(.3, 1, fold) * .30)
        # Woven into the crimson: lozenges, a shade darker.
        weave = np.abs(np.mod(rows(v, c, m[:, 2]) / .075, 1) - .5) + np.abs(np.mod(aside(*v.T) / .055, 1) - .5) < .30
        red = mix(worn(RED * .92, RED_DEEP, RED_LIGHT)(v, n, open_), RED_DEEP, weave * .55)
        color = np.where(panel[:, None], red, color)
        return np.where(border[:, None], GILDED(v, n, open_), color)

    parts = [solid('Coat', f, paint, lambda v, n, o: bands(v)[1] * .85, .04)]
    g = Field(c - vec(.60, .50, .62), c + vec(.60, .50, .62), .0085)
    for i in range(6):
        h = .14 + i * .135
        k, at = s.axes(h), s.trunk(h)
        spots = []
        for u in np.linspace(-1.12, 1.12, 9):
            line = at + k[:, 1] * u * half(h) + k[:, 0] * np.linspace(0, .5, 120)[:, None]
            spots.append(line[int(np.flatnonzero(source.sample(line.astype(np.float32)) < .050)[-1])])
        g.add(tube(spots, .0105), .003)
        for j in (0, 4, 8):
            g.add(ellipsoid(spots[j], (.020, .026, .026) if j == 4 else (.018, .021, .021), k), .005)
    return [*parts, solid('Buttons', g, GILDED, 1, .02)]


def collar(s, fields):
    """High and stiff behind his neck, crimson inside, its edge gold, and a short cape of the same purple over the shoulders."""
    c, m = s.trunk(.95), s.axes(.95)
    ahead, aside, up = along(c, m[:, 0]), along(c, m[:, 1]), along(c, m[:, 2])
    round_ = lambda x, y, z: np.hypot(ahead(x, y, z) * 1.02, aside(x, y, z) * .80)
    wedge = lambda x, y, z: np.where(ahead(x, y, z) > 0, .130 - np.abs(aside(x, y, z)) + .50 * np.maximum(0, -up(x, y, z)), -.1)
    source = knight.smoothed(fields['body'], 3, 6)
    f = shell(source, c, (.48, .66, .46), lambda x, y, z: .066 + .014 * smoothstep(.330, .350, round_(x, y, z)), lambda x, y, z: np.maximum(np.maximum(round_(x, y, z) - .375, -.32 - up(x, y, z)), wedge(x, y, z)), .012)
    hem = lambda v: .375 - round_(*v.T)
    edge = lambda v: (hem(v) < .034) | (wedge(*v.T) > -.030) & (ahead(*v.T) > .02)
    fold = lambda v: np.sin(np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0])) * 14)
    cape = solid('Cape', f, lambda v, n, o: np.where(edge(v)[:, None], GILDED(v, n, o), mix(CLOTH(v, n, o), PURPLE_DEEP, smoothstep(.3, 1, fold(v)) * .45)), lambda v, n, o: edge(v) * .85, .04)
    g = Field(c - .42, c + .46, .0095)
    x, y, z = g.axes()
    p, q, h = ahead(x, y, z), aside(x, y, z), up(x, y, z)
    front = smoothstep(.02, .20, p)
    rim = .290 - .200 * front
    wall = np.abs(np.hypot(p + .01, q * .94) - (.182 + .30 * np.maximum(h, 0) + .45 * np.maximum(-h, 0))) - .014
    g.d = smax(smax(wall, np.maximum(h - rim, -.09 - h), .010), .088 * front + .10 * np.maximum(h, 0) * front - np.abs(q) - .2 * (1 - front), .010).astype(np.float32)
    tall = lambda v: .290 - .200 * smoothstep(.02, .20, ahead(*v.T)) - up(*v.T)
    inside = lambda v: np.hypot(ahead(*v.T) + .01, aside(*v.T) * .94) < .182 + .30 * np.maximum(up(*v.T), 0)
    high = solid('Gorget', g, lambda v, n, o: np.where((tall(v) < .026)[:, None], GILDED(v, n, o), np.where(inside(v)[:, None], mix(RED_DEEP, RED, smoothstep(.2, .8, o)), CLOTH(v, n, o))), lambda v, n, o: (tall(v) < .026) * .85, .04)
    # A gold brooch at the throat with a coal in it.
    at = c + m @ vec(.205, 0, -.085)
    k = Field(at - .12, at + .12, .007)
    k.add(ellipsoid(at, (.026, .062, .062), m))
    k.add(tube([at + m @ vec(.012, np.cos(a) * .056, np.sin(a) * .056) for a in np.linspace(0, 2 * np.pi, 25)], .013), .005)
    gem = Field(at - .10, at + .12, .007)
    gem.add(ellipsoid(at + m[:, 0] * .020, (.026, .034, .034), m))
    return [cape, high, solid('Mantle clasp', k, GILDED, 1, .03), solid('Coal', gem, lambda v, n, o: mix(CORE, EMBER, smoothstep(.004, .030, np.linalg.norm(v - at - m[:, 0] * .040, axis=1))), 0, .03, line=0, glow=.9)]


def sleeve(s, fields, tag):
    """Full purple cloth to the elbow, and from there to the wrist gold: a bracer with ridges and a flared rim at either end."""
    reach, a, b = arm_line(s, tag)
    E = s.j['elbow' + tag]
    crease = lambda t: np.sin(t * 40) * .007
    f = shell(fields['arm' + tag], E, .76, lambda x, y, z: .040 + crease(reach(x, y, z)) + .022 * np.exp(-((reach(x, y, z) - a + .05) / .10) ** 2), lambda x, y, z: np.maximum(-.05 - reach(x, y, z), reach(x, y, z) - a - .16), .010)
    low, high = a + .115, a + b - .060
    rims = lambda t: np.exp(-((t - low - .020) / .018) ** 2) + np.exp(-((t - high + .022) / .018) ** 2)
    g = shell(fields['arm' + tag], E, .70, lambda x, y, z: .040 + .026 * rims(reach(x, y, z)) + .007 * np.sin((reach(x, y, z) - low) * 78) ** 2, lambda x, y, z: np.maximum(low - reach(x, y, z), reach(x, y, z) - high), .008)
    line = lambda v: np.sin((reach(*v.T) - low) * 78) ** 2
    return [solid('Sleeve', f, lambda v, n, o: mix(CLOTH(v, n, o), PURPLE_DEEP, smoothstep(.2, 1, np.sin(reach(*v.T) * 40 + 2.4)) * .5), 0, .035),
            solid('Manica', g, lambda v, n, o: mix(GILDED(v, n, o), GOLD_DEEP, smoothstep(.35, .05, line(v)) * .7), 1, .03)]


def leg(s, fields, tag):
    """Dark breeches, a gold greave with its knee, fetlocks, and a cloven hoof."""
    side = 1 if tag == 'L' else -1
    T, K, F = (s.j[k + tag] for k in ('hip', 'knee', 'foot'))
    way, long = unit(K - T), float(np.linalg.norm(K - T))
    up, t, low = along(s.trunk(.07), s.pelvis[:, 2]), along(T, way), along(K, unit(F + vec(0, 0, .115) - K))
    full = lambda x, y, z: .024 + .018 * smoothstep(.10, long * .6, t(x, y, z)) * smoothstep(.20, .06, low(x, y, z))
    f = shell(fields['leg' + tag], (T + K) / 2, .86, full, lambda x, y, z: np.maximum(up(x, y, z), low(x, y, z) - .14), .02)
    fold = lambda v: np.sin(rows(v, T, way) * 17 + v[:, 1] * 26 + v[:, 0] * 9)
    parts = [solid('Breeches', f, lambda v, n, o: mix(mix(NIGHT, NIGHT_DEEP, smoothstep(.1, -.9, fold(v)) * .6), NIGHT_LIGHT, smoothstep(.6, 1, fold(v)) * .14), 0, .035)]
    for part in armor.greave(s, fields, tag):
        light = np.asarray(part.paint).mean(1)
        part.paint = mix(mix(GOLD_DEEP * .8, GILT, smoothstep(.20, .70, light)), GILT_LIGHT, smoothstep(.80, 1, light) * .35).astype(np.float32)
        parts.append(part)
    _, m = s.feet[side]
    F = s.feet[side][0]
    spot = lambda x, y, z: F + m @ vec(x, y, z)
    g = Field(F - .34, F + .40, .0085)
    for toe in (-1, 1):
        g.add(tube([spot(.02, toe * .035, .150), spot(.095, toe * .050, .085), spot(.150, toe * .056, .045)], [.075, .078, .070]), .022)
    g.add(cone(spot(-.02, 0, .17), spot(-.035, 0, .07), .085, .070), .05)
    # Flat underneath, and cloven in front.
    g.cut(box(spot(.10, 0, -.10), (.40, .40, .10), m), .006)
    g.cut(tube([spot(.10, 0, .02), spot(.17, 0, .045), spot(.23, 0, .10)], [.006, .015, .024]), .014)
    ring = lambda v: np.sin(rows(v, F, m[:, 2]) * 95)
    parts.append(solid('Boot', g, lambda v, n, o: mix(worn(HORN * .62, HORN_DEEP * .7, HORN_LIGHT)(v, n, o), HORN_DEEP, smoothstep(.3, 1, ring(v)) * .5), .15, .03))
    a = np.linspace(0, 2 * np.pi, 17)[:-1]
    out = [m[:, 0] * np.cos(q) + m[:, 1] * np.sin(q) for q in a]
    parts.append(locks('Boot fur', [spot(-.010, 0, .215) + o * .070 for o in out], [o * .62 - m[:, 2] * .75 for o in out], [.150] * len(out), .036, (0, 0, -.35), HAIR, seed=7 + side))
    return parts


def belt(s, fields):
    """Black, edged with gold, a horned face on its buckle; at his left hip a small book that looks back."""
    parts = []
    for part in armor.belt(s, fields):
        if part.name == 'Belt':
            part.paint = np.where((part.metal > .5)[:, None], part.paint, mix(NIGHT_DEEP, NIGHT, smoothstep(.2, .6, np.asarray(part.paint).mean(1)))).astype(np.float32)
        parts.append(part)
    m = s.pelvis
    y = unit(m[:, 0] * .80 - m[:, 1] * .60)
    turn = np.stack([unit(np.cross(y, m[:, 2])), y, m[:, 2]], axis=1)
    at = s.trunk(-.03) + m[:, 1] * .36 + m[:, 0] * .10 - m[:, 2] * .06
    out = turn[:, 0] * (1 if float(turn[:, 0] @ m[:, 1]) > 0 else -1)
    f = Field(at - .24, at + .24, .008)
    f.add(box(at, (.050, .100, .132), turn, .010))
    f.add(ellipsoid(at + out * .046, (.030, .056, .040), turn), .010)
    lid = lambda v: np.hypot(rows(v, at, y) / .050, rows(v, at, m[:, 2]) / .034)
    seen = lambda v: rows(v, at, out) > .050

    def paint(v, n, o):
        color = mix(worn(NIGHT * 1.1, NIGHT_DEEP, GILT)(v, n, o), GILT, ((np.abs(rows(v, at, y)) > .082) & (np.abs(rows(v, at, m[:, 2])) > .108)) * .9)
        eye = np.where((lid(v) < .42)[:, None], np.array((.10, .04, .06)), mix(CORE, EMBER, .5))
        return np.where((seen(v) & (lid(v) < 1))[:, None], eye, color)

    return [*parts, solid('Pouch', f, paint, 0, .03)]


def skirts(s, fields):
    """The coat below the belt: purple to under the knee, open in front over a panel of his side's color with a gold hem."""
    angles = np.linspace(-np.pi, np.pi, 169)[:-1]
    front = np.abs(angles)
    long = .92 - .10 * np.cos(angles) - .16 * np.exp(-(front / .40) ** 2) + .024 * np.abs(np.mod(angles * 5.5, 2) - 1)
    cloth = rags(s, fields, 'Loincloth', angles, long, .050, share=.8, pleats=12, pleat=.026, flare=.10, taut=46, tones=(PURPLE_DEEP, PURPLE, PURPLE_LIGHT))
    t, a = np.repeat(np.linspace(0, 1, len(cloth.verts) // 168), 168), np.tile(front, len(cloth.verts) // 168)
    hem = (t > .945) | (np.abs(a - .36) < .035)
    panel = (a < .33) & (t < .945)
    shade = np.asarray(cloth.cavity)
    cloth.paint = np.where(hem[:, None], mix(GOLD_DEEP, GILT, smoothstep(.55, .95, shade)), np.where(panel[:, None], mix(RED_DEEP, RED, smoothstep(.50, .95, shade)), cloth.paint)).astype(np.float32)
    cloth.metal = (hem * .7).astype(np.float32)
    return cloth


# ---- Wings ----

# Upper arm, forearm and four fingers, and where on his flank the skin ends.
HUMERUS, FOREARM, FINGERS, FLANK = .30, .46, (1.20, 1.14, .96, .74), (.05, -.46)
FOLDED, SPREAD = np.radians((62, 84, -66, -77, -86, -95)), np.radians((24, 47, 13, -27, -62, -98))
ACROSS, DOWN = 9, 15


def bent(start, angle, long, bow, count):
    """A finger from the wrist: it curves down a little toward its point."""
    r = np.linspace(0, 1, count)
    way = angle - bow * r
    step = np.stack([np.cos(way), np.sin(way)], axis=1) * long / (count - 1)
    return start + np.concatenate([[(0, 0)], np.cumsum(step[:-1], axis=0)])


def along_line(points, count):
    """A line of straight stretches in even steps."""
    points = np.asarray(points, float)
    far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    at = np.linspace(0, far[-1], count)
    return np.stack([np.interp(at, far, points[:, k]) for k in range(2)], axis=1)


def spread_out(s, pose, side):
    """How a wing's own flat plane lies in the world: takes points as (outward, up, off the skin)."""
    w = pose['wings']
    c, open_ = s.chest, w['open']
    out, up, ahead = c[:, 1] * side, c[:, 2], c[:, 0]
    root = s.trunk(.78) - ahead * .165 + out * .105
    turn = np.array(w['lift']) * .85
    # Folded they lie back behind him, spread they stand out to the sides, and wrapped they come round before him.
    away, bend = 1.12 - .92 * smoothstep(.10, 1, open_) - .10 * w['wrap'], .15 + w['wrap'] * 1.95

    def place(p):
        u, v, off = p.T
        # The beat turns them about the shoulder.
        u, v = u * np.cos(turn) - v * np.sin(turn), u * np.sin(turn) + v * np.cos(turn)
        head = -away + bend * u
        across, forward = (np.sin(head) + np.sin(away)) / bend, (np.cos(away) - np.cos(head)) / bend
        # Off the skin is behind it.
        return root + np.outer(across + off * np.sin(head), out) + np.outer(forward - off * np.cos(head) - .10 * np.maximum(v, 0), ahead) + np.outer(v, up)
    return place


def wing(s, pose, side):
    """Skin between bones, all of it one piece: every point also says where in the fan it is, for the bones that carry it."""
    open_ = float(np.clip(pose['wings']['open'], 0, 1.05))
    angles = FOLDED + (SPREAD - FOLDED) * smoothstep(0, 1, open_) if open_ <= 1 else SPREAD
    elbow = HUMERUS * np.array((np.cos(angles[0]), np.sin(angles[0])))
    wrist = elbow + FOREARM * np.array((np.cos(angles[1]), np.sin(angles[1])))
    fine = 40
    lines = [bent(wrist, a, long, .20 + .28 * i / 3, fine) for i, (a, long) in enumerate(zip(angles[2:], FINGERS))]
    lines.append(along_line([wrist, elbow, (0, 0), FLANK], fine))
    lines, r = np.array(lines), np.linspace(0, 1, fine)
    at = lambda i, q: np.stack([np.interp(q, r, lines[i][:, k]) for k in range(2)], axis=-1)
    place = spread_out(s, pose, side)
    parts, tags = [], []

    # The skin: between two bones it hangs in and is cut out in a bow at its edge.
    columns = 4 * ACROSS + 1
    where = np.linspace(0, 4, columns)
    i = np.minimum(where.astype(int), 3)
    f = where - i
    hollow = 4 * f * (1 - f)
    down = np.linspace(0, 1, DOWN)[:, None] * (1 - hollow * .17)[None]
    flat = np.stack([at(k, down[:, n]) * (1 - f[n]) + at(k + 1, down[:, n]) * f[n] for n, k in enumerate(i)], axis=1)
    # Slack when it is folded, and full of air when it is open.
    slack = hollow[None] * down * (.045 + .060 * (1 - min(1, open_))) * np.where(open_ > .5, 1., np.where(i % 2, -1., 1.))[None]
    vein = np.sin(down * 21 + where[None] * 5) * np.sin(where[None] * 13 - down * 6)
    color = mix(mix(WEB, WEB_DEEP, smoothstep(.35, 0, hollow[None] * np.minimum(1, down * 2)) * .75), WEB_LIGHT, smoothstep(.25, 1, hollow[None] * down) * .55)
    color = mix(color, WEB_DEEP, smoothstep(.45, .9, vein) * .55).reshape(-1, 3)
    color = mix(color, WEB_DEEP * .8, smoothstep(.95, 1, np.repeat(np.linspace(0, 1, DOWN), columns)) * .7)
    for off, back in ((.007, False), (-.007, True)):
        points = np.concatenate([flat, (slack + off)[:, :, None]], axis=2).reshape(-1, 3)
        verts, faces = grid(place(points).reshape(DOWN, columns, 3))
        parts.append(Part('Wing', verts, faces[:, ::-1] if back == (side > 0) else faces, None, color * (.80 if back else 1.), 0, .9, 0, .8))
        tags.append((np.tile(where, DOWN), down.ravel()))

    def bone(line, wide, tone, across, far):
        """A round bone along a line in the wing's plane."""
        line, wide, ring = np.asarray(line), np.asarray(wide), np.linspace(0, 2 * np.pi, 8)[:-1]
        way = np.gradient(line, axis=0)
        way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
        aside = np.stack([-way[:, 1], way[:, 0]], axis=1)
        flat_ = line[:, None] + aside[:, None] * (np.cos(ring)[None] * wide[:, None])[:, :, None]
        points = np.concatenate([flat_, (np.sin(ring)[None] * wide[:, None])[:, :, None]], axis=2)
        verts, faces = grid(place(points.reshape(-1, 3)).reshape(len(line), 7, 3), closed=True)
        parts.append(Part('Wing', verts, faces, None, np.repeat(tone, 7, axis=0), 0, np.tile(.75 + .25 * np.sin(ring), len(line)), 0, 1))
        tags.append((np.full(len(line) * 7, across, float), np.repeat(far, 7)))

    for i in range(4):
        q = np.linspace(0, 1, 15)
        line = at(i, q)
        # Past the skin it goes on as a claw.
        line = np.concatenate([line, line[-1:] + (line[-1] - line[-2]) * .55, line[-1:] + (line[-1] - line[-2]) * 1.10])
        tone = mix(HIDE, HIDE_DEEP, np.r_[np.abs(np.sin(q * 9.5)) ** 6 * .7, 0, 0])
        tone[-3:] = HORN_LIGHT
        bone(line, np.r_[np.interp(q, (0, .06, .45, .5, .55, 1), (.030, .034, .019, .026, .018, .012)), .011, .001], tone, i, np.r_[q, 1, 1])
    q = np.linspace(0, (FOREARM + HUMERUS) / (FOREARM + HUMERUS + np.hypot(*FLANK)), 15)
    share = q / q[-1]
    bone(at(4, q), np.interp(share, (0, .08, .35, .60, .66, 1), (.040, .044, .040, .036, .050, .066)), mix(HIDE, HIDE_DEEP, smoothstep(.6, 1, share) * .5), 4, q)
    # The thumb: a hooked claw that stands up from the wrist.
    q = np.linspace(0, 1, 7)
    lean = angles[1] + .25
    thumb = wrist + np.stack([np.cos(lean + .9 * q), np.sin(lean + .9 * q)], axis=1) * (.19 * q)[:, None]
    bone(thumb, .032 * (1 - q) ** .7 + .001, mix(HORN, HORN_LIGHT, q), 0, np.zeros(7))
    whole = merged('Wing', parts, .8)
    whole.tags = tuple(np.concatenate(t) for t in zip(*tags))
    WHERE['wing'] = whole.tags
    return whole


# Where in the fan each point of a wing is: across its five lines, and how far down.
WHERE = {}


def fan(count):
    across, down = WHERE['wing']
    return across, down, 5, 4, False


# ---- Tail ----

def tailed(s, fields):
    """The line of his tail: it hangs from under the coat, is carried by the air, and its end always turns up again."""
    hung = net(s, 'tail')[:, 0].astype(float)
    back = -s.pelvis[:, 0]
    path = np.concatenate([[s.hips - back * .06 + vec(0, 0, .02)], hung])
    t = np.linspace(0, 1, len(path))
    path += np.outer(np.sin(np.pi * np.clip(t * .95, 0, 1)) * .10, back) + np.outer(smoothstep(.45, 1, t) ** 1.2 * .62, vec(0, 0, 1)) + np.outer(smoothstep(.55, 1, t) * .16, back)
    path = clear(path.astype(np.float32), fields['body'], .07)
    path[:, 2] = np.maximum(path[:, 2], .06)
    return path, np.stack([s.pelvis[:, 1]] * len(path))


def tail(s, fields):
    path, sides = tailed(s, fields)
    line = through(path, 46)
    t = np.linspace(0, 1, 46)
    way = np.gradient(line, axis=0)
    way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-6)
    a = sides[0] - way * (way @ sides[0])[:, None]
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-6)
    b = np.cross(way, a)
    ring = np.linspace(0, 2 * np.pi, 9)[:-1]

    def round_(points, wide, color, glow, line_):
        spots = points[:, None] + (a[-1:] if len(points) != 46 else a)[:, None] * (np.cos(ring)[None] * wide[:, None])[:, :, None] + (b[-1:] if len(points) != 46 else b)[:, None] * (np.sin(ring)[None] * wide[:, None])[:, :, None]
        verts, faces = grid(spots, closed=True)
        return Part('Tail', verts, faces, None, np.repeat(color, 8, axis=0), 0, .9, glow, line_)

    skin = mix(mix(HIDE, HIDE_DEEP, smoothstep(.2, .9, np.sin(t * 90)) * .45), HIDE_DEEP, smoothstep(.75, 1, t) * .5)
    parts = [round_(line, .062 * (1 - t) ** .75 + .017, skin, 0, .8)]
    # The flame: a drop of fire that leans the way the tail points, and a smaller, brighter one in it.
    q = np.linspace(0, 1, 13)
    lean = unit(way[-1] * .55 + vec(0, 0, .85))
    for long, wide, inner, outer in ((.44, .115, EMBER, np.array((.98, .40, .12))), (.27, .066, CORE, EMBER)):
        spine = line[-1] - way[-1] * .035 + np.outer(q * long, lean) + np.outer(np.sin(q * 5) * .014, a[-1])
        parts.append(round_(spine, wide * np.sin(np.pi * np.clip(q * .86 + .10, 0, 1) ** .72) * (1 - q ** 5) + .001, mix(inner, outer, q), 1., 0))
    return merged('Tail', parts, .8)


def limbs(s, fields, pose):
    """All of him that no man has."""
    return [wing(s, pose, 1), wing(s, pose, -1), *([] if net(s, 'tail') is None else [tail(s, fields)])]


def dress(s, fields, sway):
    parts = [skirts(s, fields), *coat(s, fields), *collar(s, fields), *belt(s, fields), *goatee(s), *eyes(s)]
    for tag in 'LR':
        parts += [*sleeve(s, fields, tag), *leg(s, fields, tag)]
    return parts


# ---- In his hand ----

@once
def sword():
    """As long as the knight's and for one hand: dark steel with a vein of fire in it, its cross two small wings of gold."""
    x = np.linspace(.10, 1.56, 76)
    wide = np.interp(x, (.10, .17, .24, .34, 1.16, 1.42, 1.56), (.056, .098, .070, .076, .066, .048, .001))
    blade = kalypso.blade('Blade', x, x * 0, wide, np.interp(x, (.10, 1.18, 1.46, 1.56), (.044, .036, .025, .001)), 0, .45)
    light = np.asarray(blade.paint).mean(1)
    blade.paint = mix(np.array((.34, .28, .44)), np.array((.97, .94, 1.)), smoothstep(.78, 1., light)).astype(np.float32)
    parts = [blade]
    vein = Field((.16, -.05, -.07), (1.18, .05, .07), .0065)
    for face in (-1, 1):
        vein.add(tube([(u, np.sin(u * 26) * .006, face * np.interp(u, (.10, 1.18), (.041, .034))) for u in np.linspace(.20, 1.10, 40)], list(np.linspace(.0115, .0065, 40))))
    parts.append(solid('Vein', vein, lambda v, n, o: mix(CORE, EMBER, smoothstep(.2, 1.1, v[:, 0])), 0, .02, line=0, glow=.95))
    f = Field((-.30, -.30, -.08), (.26, .30, .08), .0072)
    f.add(ellipsoid((.088, 0, 0), (.044, .058, .044)))
    for side in (-1, 1):
        f.add(tube([(.085, 0, 0), (.110, side * .100, 0), (.090, side * .190, 0), (.150, side * .245, 0)], [.028, .024, .019, .005]), .008)
        for far, up in ((.100, .175), (.155, .165)):
            f.add(tube([(.100, side * far, 0), (up, side * (far + .030), 0)], [.017, .004]), .008)
    f.add(ellipsoid((-.200, 0, 0), (.044, .050, .044)), .004)
    f.add(tube([(-.225, 0, 0), (-.285, 0, 0)], [.026, .004]), .010)
    parts.append(solid('Cross', f, GILDED, 1, .03))
    g = Field((-.20, -.06, -.06), (.10, .06, .06), .006)
    g.add(cone((-.17, 0, 0), (.07, 0, 0), .027, .031))
    winding = lambda v: np.sin(v[:, 0] * 150 + np.arctan2(v[:, 2], v[:, 1]))
    parts.append(solid('Grip', g, lambda v, n, o: mix(NIGHT_DEEP, GILT, smoothstep(.80, 1, winding(v)) * .8), 0, .02))
    return parts


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [p.moved(s.head * (BUILD['head'] / 2.02), s.j['head']) for p in crown()]
    parts += dropped([p.moved(axes, grip) for p in sword()], pose)
    parts += limbs(s, s.fields, pose)
    if pose.get('wake'):
        parts.append(wake(pose['wake']))
    return parts
