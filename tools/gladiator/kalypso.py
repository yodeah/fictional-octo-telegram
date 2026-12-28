"""Kalypso, blade and dagger: white dreadlocks shaved at one side, a tattooed arm, leather and teal, and sashes that fly behind her."""

import numpy as np

from armor import BRONZE, GOLD_DEEP, LEATHER, LEATHER_DEEP, LEATHER_WORN, RED, RED_DEEP, RED_LIGHT, along, arm_line, grain, grid, merged, mix, rows, shell, worn
from gear import dropped, held, once, wake
from hanging import clear, net, rags, through
from pieces import IRON_DEEP, IRON_LIGHT, boot
from sdf import Field, Part, box, cone, ellipsoid, smoothstep, solid, tube, unit, vec

# The same woman as Astrid, lither, brown-skinned and dark of brow. `twin` says that the left hand holds a blade of its own.
BUILD = {'body': 'woman', 'trunk': 1.46, 'arm': 1.38, 'leg': 1.36, 'head': 1.86, 'foot': 1.52, 'twin': True,
         'face': {'skin': np.array((.80, .80, .82)), 'brow': (np.array((.17, .10, .08)), .0125), 'lips': np.array((.60, .25, .24)), 'iris': (.12, .42, .44), 'shade': np.array((.36, .18, .16))}}
WHITE = np.array((.52, .47, .50)), np.array((.88, .84, .80)), np.array((1., .99, .95))
TEAL, TEAL_DEEP, TEAL_LIGHT = np.array((.08, .53, .55)), np.array((.03, .25, .32)), np.array((.24, .74, .70))
ORANGE, ORANGE_DEEP, ORANGE_LIGHT = np.array((.93, .50, .16)), np.array((.55, .25, .10)), np.array((1., .72, .32))
WOOL, INK = np.array((.36, .25, .19)), np.array((.10, .13, .18))
PELT = np.array((.42, .33, .27)), np.array((.74, .64, .53)), np.array((.95, .90, .80))
BLADE = np.array((.74, .81, .87))


# ---- Hair, around the head joint ----

@once
def crown():
    """Matted hair over the top and her right side, and the shaved left with only its shadow."""
    f = Field((-.36, -.32, -.34), (.30, .28, .28), .0065)
    f.add(ellipsoid((-.022, -.030, .030), (.222, .182, .205)))
    f.add(ellipsoid((-.110, -.045, -.085), (.125, .140, .150)), .06)
    x, y, z = f.axes()
    # Locks lie side by side from the parting down.
    f.d += (.010 * np.abs(np.sin(np.arctan2(z + .05, -y + .02) * 1.2 + x * 26)) - .006).astype(np.float32)
    f.cut(ellipsoid((.245, .02, -.090), (.180, .165, .205)), .012)
    f.cut(box((.12, 0, -.30), (.16, .40, .17)), .03)
    # Shaved left of the parting.
    f.cut(box((.0, .285, -.06), (.5, .20, .5), None, .02), .015)

    def paint(v, n, open_):
        gap = np.abs(np.sin(np.arctan2(v[:, 2] + .05, -v[:, 1] + .02) * 1.2 + v[:, 0] * 26))
        color = mix(WHITE[0], WHITE[1], smoothstep(.95, .55, gap))
        return mix(mix(color, WHITE[2], smoothstep(.35, .05, gap) * .8), WHITE[0] * .8, smoothstep(.5, .1, open_) * .5)

    return [solid('Hair', f, paint, 0, .04, line=.7)]


def rope(path, width, seed, bead=None):
    """One dreadlock: thick, lumpy, thinner at its end, with or without a bead on it."""
    path = through(path, 26)
    t = np.linspace(0, 1, 26)
    tangent = np.gradient(path, axis=0)
    tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-6)
    a = np.cross(tangent, vec(.31, .22, .92))
    a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-6)
    b = np.cross(tangent, a)
    lump = np.sin(t * 34 + seed * 2.1)
    wide = width * (1 - .38 * t) * (1 + .13 * lump) * np.minimum(1, np.sqrt(np.maximum(0, (1.001 - t) * 14)))
    q = np.linspace(0, 2 * np.pi, 9)[:-1]
    points = path[:, None] + (a[:, None] * np.cos(q)[None, :, None] + b[:, None] * np.sin(q)[None, :, None]) * wide[:, None, None]
    verts, faces = grid(points, closed=True)
    shade, along_ = np.repeat(lump, 8), np.repeat(t, 8)
    color = mix(mix(WHITE[1], WHITE[0], smoothstep(-.2, -1, shade) * .75), WHITE[2], smoothstep(.2, 1, shade) * .7)
    if bead is not None:
        at, tone = bead
        near = np.abs(along_ - at) < .045
        color = np.where(near[:, None], tone, color)
        verts = verts + np.repeat((points - path[:, None]).reshape(-1, 3) * .30, 1, axis=0) * near[:, None]
    return Part('Dread', verts, faces, None, color, 0, .55 + .45 * smoothstep(-1, .2, shade), 0)


def dreads(s, fields):
    """Three ropes to each simulated strand: long on the right and behind, and two that fall past her brow."""
    strands = net(s, 'dreads')
    if strands is None:
        return []
    J, m = s.j['head'], s.head
    beads, parts = (ORANGE, TEAL_LIGHT, BRONZE * 1.1), []
    for i in range(strands.shape[1]):
        line = strands[:, i].copy()
        # Flung forward it passes beside her face, never across it.
        q = (line - J) @ m
        before = smoothstep(-.02, .10, q[:, 0]) * smoothstep(-.52, -.36, q[:, 2])
        q[:, 1] += (np.minimum(q[:, 1], -.20) - q[:, 1]) * before
        q[:, 0] += (np.minimum(q[:, 0], .045) - q[:, 0]) * before
        line = J + q @ m.T
        out = unit((line[0] - J) * vec(1, 1, 0))
        aside = vec(-out[1], out[0], 0)
        for k, (by, up, share, wide) in enumerate(((-.036, .0, 1., .031), (.034, .012, .86, .029), (.0, .045, .70, .027))):
            # From the parting over the skull, then along its strand.
            top = J + m @ vec(-.02 + .55 * float(out @ m[:, 0]) * .19, -.02 + .35 * float(out @ m[:, 1]) * .19, .205 + up * .3)
            over = line[0] + out * (.026 + .02 * (k == 2)) + vec(0, 0, .11) + aside * by
            fall = through(line, 9) if share == 1 else through(line, np.linspace(0, share, 9))
            fall = clear(fall[1:] + (aside * by * 1.25 + out * (.03 if k == 2 else 0)), fields['body'], .035, 2)
            fall[:, 2] = np.maximum(fall[:, 2], .03)
            parts.append(rope(np.concatenate([[top, over], fall]), wide, i * 3 + k, (.62 + .1 * (i % 3), beads[(i + k) % 3]) if (i + k) % 2 == 0 else None))
    return [merged('Dreads', parts, .55)]


# ---- What she wears ----

def ink(s, v, color):
    """Dark curls winding round her left arm from the shoulder to the wrist."""
    S, E, H = s.j['shoulderL'], s.j['elbowL'], s.j['handL']
    for a, b, start in ((S, E, 0.), (E, H, .51)):
        way = unit(b - a)
        long = float(np.linalg.norm(b - a))
        side = unit(np.cross(way, vec(.21, .1, 1)))
        front = np.cross(way, side)
        t = rows(v, a, way)
        q = np.arctan2(rows(v, a, front), rows(v, a, side))
        off = np.linalg.norm(v - a - t[:, None] * way, axis=1)
        on = (t > (-.08 if start == 0 else -.01)) & (t < long - (0 if start == 0 else .10)) & (off < .20)
        h = t + start
        # One broad band winds down and a thin one crosses it, with a ring above the elbow and at the wrist.
        band, cross = np.abs(np.sin(q * .5 + h * 9.5)), np.abs(np.sin(q * 1. - h * 15 + .6 * np.sin(h * 23)))
        ring = np.abs(np.mod(h + .06, .235) - .11) < .014
        dark = np.maximum(np.maximum(smoothstep(.34, .20, band), smoothstep(.24, .12, cross)), ring)
        color = mix(color, INK, on * dark * .78)
    return color


def under(s, fields, v, color):
    """Trousers under the skirt where they give way, and her tattoo."""
    arm = np.minimum(fields['armL'].sample(v), fields['armR'].sample(v)) < .012
    leg = (np.minimum(fields['legL'].sample(v), fields['legR'].sample(v)) < .012) & ~arm & (rows(v, s.trunk(.10), s.axes(0)[:, 2]) < 0)
    left = (fields['armL'].sample(v) < .012) & (np.linalg.norm(v - s.j['head'], axis=1) > .30)
    return np.where(leg[:, None], WOOL * .62, np.where(left[:, None], ink(s, v, color), color))


def trousers(s, fields):
    parts = []
    for tag in 'LR':
        T, K = s.j['hip' + tag], s.j['knee' + tag]
        up, down = along(s.trunk(.05), s.pelvis[:, 2]), along(K, unit(s.j['foot' + tag] + vec(0, 0, .115) - K))
        f = shell(fields['leg' + tag], (T + K) / 2, .82, .018, lambda x, y, z: np.maximum(up(x, y, z), down(x, y, z) - .30))
        crease = lambda v, K=K: np.sin(rows(v, K, unit(T - K)) * 34 + grain(v, 7) * 2)
        parts.append(solid('Hose', f, lambda v, n, o, crease=crease: mix(WOOL, WOOL * .52, smoothstep(.2, 1, crease(v)) * .45 + smoothstep(.7, .2, o) * .3), 0, .035))
    return parts


def top(s, fields):
    """Teal cloth bound over her chest, a leather half on her left with its strap, and the crimson band across both."""
    c, m = s.trunk(.62), s.axes(.62)
    low, high = along(s.trunk(.47), s.axes(.47)[:, 2]), along(s.trunk(.80), s.axes(.80)[:, 2])
    left = along(c, m[:, 1])
    parts = []
    # Nothing of it goes down an arm.
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .07, s.j['elbow' + k], s.j['hand' + k]], .175)[2] for k in 'LR']
    off = lambda x, y, z: np.maximum(np.abs(left(x, y, z)) - .33, -np.minimum(arms[0](x, y, z), arms[1](x, y, z)))
    # Cut lower between the breasts than under the arms.
    neck = lambda x, y, z: high(x, y, z) - .05 * smoothstep(.03, .16, np.abs(left(x, y, z)))
    f = shell(fields['waist'], c, .56, .020, lambda x, y, z: np.maximum(np.maximum(-low(x, y, z), neck(x, y, z)), off(x, y, z)))
    crease = lambda v: np.sin(rows(v, c, m[:, 2]) * 60 + rows(v, c, m[:, 1]) * 13)
    parts.append(solid('Top', f, lambda v, n, o: mix(mix(TEAL, TEAL_DEEP, smoothstep(.1, 1, crease(v)) * .55 + smoothstep(.6, .15, o) * .4), TEAL_LIGHT, smoothstep(-.6, -1, crease(v)) * .4), 0, .04))
    strap = along(c, unit(m[:, 1] * .95 - m[:, 2] * .10))
    g = shell(fields['waist'], c, .62, .036, lambda x, y, z: np.maximum(np.maximum(np.maximum(-low(x, y, z) - .012, off(x, y, z)), -left(x, y, z) + .035), np.minimum(neck(x, y, z) - .015, np.abs(strap(x, y, z) - .175) - .046)), .006)

    def hide(v, n, o):
        h = rows(v, s.trunk(.47), s.axes(.47)[:, 2])
        color = worn(LEATHER * 1.12, LEATHER_DEEP, LEATHER_WORN)(v, n, o)
        return mix(color, LEATHER_DEEP * .8, (np.abs(h - .035) < .006) * .8 + (np.abs(rows(v, c, m[:, 1]) - .062) < .006) * .8)

    parts.append(solid('Leather', g, hide, 0, .03))
    # From her right shoulder down to the left ribs, wide enough to be seen from afar.
    n = unit(m[:, 2] * .74 + m[:, 1] * .67)
    band = along(s.trunk(.66), n)
    f = shell(fields['waist'], c, .62, .050, lambda x, y, z: np.maximum(np.maximum(np.abs(band(x, y, z)) - .058, -low(x, y, z) - .02), off(x, y, z)), .012)
    fold = lambda v: np.sin(rows(v, s.trunk(.66), n) * 95 + grain(v, 6) * 1.3)
    parts.append(solid('Sash strap', f, lambda v, nrm, o: mix(mix(RED, RED_DEEP, smoothstep(.1, 1, fold(v)) * .7), RED_LIGHT, smoothstep(-.7, -1, fold(v)) * .4), 0, .03))
    front = s.trunk(.665) + m[:, 0] * .10
    # The medallion sits where the chest really is.
    d = np.linspace(0, .5, 60)
    ray = front + np.outer(d, m[:, 0])
    at = ray[int(np.argmax(fields['waist'].sample(ray) > .046))]
    b = Field(at - .11, at + .11, .006)
    b.add(ellipsoid(at, (.022, .068, .068), m))
    b.add(tube([at + m @ vec(.012, np.cos(a) * .060, np.sin(a) * .060) for a in np.linspace(0, 2 * np.pi, 21)], .012), .004)
    b.add(ellipsoid(at + m[:, 0] * .020, (.018, .026, .026), m), .004)
    parts.append(solid('Medallion', b, worn(BRONZE * 1.15, GOLD_DEEP, (1, .92, .62)), 1, .02))
    return parts


def girdle(s, fields):
    """A broad crimson sash wound over her hips, a twisted rope at the top of it and two leather belts that hang aslant."""
    c, m = s.trunk(.10), s.axes(.10)
    low, high = along(s.trunk(.0), s.pelvis[:, 2]), along(s.trunk(.21), s.axes(.21)[:, 2])
    f = shell(fields['waist'], c, (.52, .52, .36), .042, lambda x, y, z: np.maximum(high(x, y, z), -low(x, y, z) - .055), .012)
    wound = lambda v: np.sin(rows(v, c, m[:, 2]) * 70 + rows(v, c, m[:, 1]) * 9 + grain(v, 5))
    slant = unit(m[:, 2] + m[:, 1] * .22)

    def cloths(v, n, o):
        h, color = rows(v, c, slant), mix(mix(RED, RED_DEEP, smoothstep(.1, 1, wound(v)) * .7), RED_LIGHT, smoothstep(-.6, -1, wound(v)) * .4)
        return np.where((np.abs(h - .055) < .018)[:, None], ORANGE, np.where((np.abs(h - .012) < .016)[:, None], TEAL, color))

    parts = [solid('Sash wound', f, cloths, 0, .03)]
    h = .215
    c, m = s.trunk(h), s.axes(h)
    up = along(c, m[:, 2])
    f = shell(fields['waist'], c, (.50, .50, .30), lambda x, y, z: .022 + .052 * np.sqrt(np.clip(1 - (up(x, y, z) / .050) ** 2, 0, 1)), lambda x, y, z: np.abs(up(x, y, z)) - .046)
    turns = lambda v: np.sin(np.arctan2(rows(v, c, m[:, 1]), rows(v, c, m[:, 0])) * 17 + rows(v, c, m[:, 2]) * 50)
    parts.append(solid('Belt rope', f, lambda v, n, o: mix(mix(RED, RED_DEEP, smoothstep(.0, .9, turns(v)) * .85), RED_LIGHT, smoothstep(-.5, -1, turns(v)) * .5), 0, .03))
    for low, slant, wide, thick in ((.105, .26, .030, .062), (.050, -.30, .027, .070)):
        n = unit(m[:, 2] + m[:, 1] * slant)
        band = along(s.trunk(low), n)
        f = shell(fields['waist'], s.trunk(low), (.50, .50, .32), thick, lambda x, y, z, band=band, wide=wide: np.abs(band(x, y, z)) - wide)
        stud = lambda v, low=low, n=n: (np.abs(np.mod(np.arctan2(rows(v, s.trunk(low), m[:, 1]), rows(v, s.trunk(low), m[:, 0])) * 3.2, 1) - .5) < .09) & (np.abs(rows(v, s.trunk(low), n)) < .013)
        parts.append(solid('Belt', f, lambda v, nrm, o, stud=stud: np.where(stud(v)[:, None], BRONZE * 1.1, worn(LEATHER, LEATHER_DEEP, LEATHER_WORN)(v, nrm, o)), 0, .03))
    return parts


def trimmed(part, count, wide, tone, deep):
    """The hem of a cloth of `count` threads in another color."""
    down = np.repeat(np.linspace(0, 1, len(part.verts) // count), count)
    part.paint = np.where((down > 1 - wide)[:, None], mix(tone, deep, smoothstep(.7, .2, part.cavity) * .8), part.paint).astype(np.float32)
    return part


def skirt(s, fields):
    """Crimson all round, open over the thighs and long behind, on it a teal cloth before and a short orange one on the hip."""
    angles = np.linspace(-np.pi, np.pi, 145)[:-1]
    a = np.abs(angles)
    # Points at the hips and behind; high in front, where the teal hangs.
    long = .46 - .16 * np.exp(-(a / .42) ** 4) + .13 * np.exp(-((a - 1.05) / .34) ** 2) + .16 * np.exp(-((a - 2.5) / .45) ** 2) - .10 * np.exp(-((a - 1.75) / .22) ** 2) + .012 * np.sin(angles * 41)
    parts = [trimmed(rags(s, fields, 'Loincloth', angles, long, .046, pleats=11, pleat=.020, flare=.10, rows=24, taut=10), 144, .085, ORANGE, ORANGE_DEEP)]
    front = np.linspace(-.24, .24, 27)
    parts.append(trimmed(rags(s, fields, 'Skirt teal', front + .06, .58 - .10 * np.abs(front / .24) ** 1.5, .066, pleats=8, pleat=.012, flare=.10, tones=(TEAL_DEEP, TEAL, TEAL_LIGHT), rows=24), 27, .13, ORANGE, ORANGE_DEEP))
    hip = np.linspace(-1.75, -.75, 31)
    slope = np.linspace(1, 0, 31)
    parts.append(rags(s, fields, 'Skirt orange', hip, .20 + .15 * slope, .064, pleats=10, pleat=.012, flare=.06, tones=(ORANGE_DEEP, ORANGE, ORANGE_LIGHT), rows=12))
    return parts


def ribbon(s, fields, name, wide, tones, hem=None, seed=0.):
    """A sash end along its two hanging edges, creased lengthwise, its end torn. Both sides of it show."""
    edges = net(s, name)
    if edges is None:
        return []
    count = 11
    fine = through(edges, 44)
    u = np.linspace(-.5, .5, count)
    middle, across = fine.mean(1), fine[:, 1] - fine[:, 0]
    across /= np.maximum(np.linalg.norm(across, axis=1, keepdims=True), 1e-6)
    down = np.gradient(middle, axis=0)
    out = np.cross(down, across)
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-6)
    t = np.linspace(0, 1, 44)
    # Bunched at the knot, spread at its end.
    spread = wide * (.42 + .58 * smoothstep(0, .45, t))
    wave = np.sin(u[None] * 15 + seed + 1.2 * np.sin(t[:, None] * 5 + seed))
    points = middle[:, None] + across[:, None] * (u[None] * spread[:, None])[:, :, None] + out[:, None] * (wave * .016 * (1.4 - t[:, None]))[:, :, None]
    # The end is cut to a slant with a notch in it.
    cut = 1 - .13 * (u + .5) - .05 * np.abs(np.sin(u * 13 + seed))
    at = t[:, None] * cut[None] * 43
    i = np.clip(at.astype(int), 0, 42)
    k, share = np.arange(count)[None], (at - i)[:, :, None]
    points = points[i, k] * (1 - share) + points[i + 1, k] * share
    points = clear(points, fields['body'], .045, 2)
    points[:, :, 2] = np.maximum(points[:, :, 2], .02)
    shade, far = wave.ravel(), np.repeat(t, count)
    color = mix(mix(tones[1], tones[0], smoothstep(.1, -.9, shade) * .75), tones[2], smoothstep(.5, 1, shade) * .45)
    if hem is not None:
        color = np.where((far > .86)[:, None], hem, color)
    n = out[:, None] * np.ones((1, count, 1))
    n = n[i, k]
    parts = []
    for side in (1, -1):
        verts, faces = grid(points + n * side * .006)
        parts.append(Part(name, verts, faces if side > 0 else faces[:, ::-1], None, color, 0, .75 + .25 * smoothstep(-1, .3, shade), .10, .3))
    return parts


def knot(s, fields):
    """Where the long sash is tied, on her left hip."""
    m = s.axes(.10)
    at = s.trunk(.12) - m[:, 0] * .14 + m[:, 1] * .25
    d = np.linspace(-.1, .3, 60)
    ray = at + np.outer(d, unit(m[:, 1] * .8 - m[:, 0] * .5))
    at = ray[int(np.argmax(fields['waist'].sample(ray) > .05))]
    f = Field(at - .14, at + .14, .009)
    f.add(ellipsoid(at, (.062, .062, .052), m))
    f.add(ellipsoid(at + m[:, 2] * .045 - m[:, 0] * .05, (.066, .030, .036), m), .02)
    f.add(ellipsoid(at + m[:, 2] * .050 + m[:, 0] * .055, (.058, .030, .032), m), .02)
    return [solid('Knot', f, lambda v, n, o: mix(RED_DEEP, RED, smoothstep(.2, .7, o)), 0, .03)]


def wrapped(s, fields):
    """Crimson cloth wound up her right forearm between teal and orange cords, a band on that upper arm, and brass on the left wrist."""
    reach, a, b = arm_line(s, 'R')
    E, S, H = s.j['elbowR'], s.j['shoulderR'], s.j['handR']
    lo, hi = a + .06, a + b - .075
    f = shell(fields['armR'], E, .62, lambda x, y, z: .024 + .007 * np.sin(reach(x, y, z) * 95), lambda x, y, z: np.maximum(lo - reach(x, y, z), reach(x, y, z) - hi))

    def cloth(v, n, o):
        t = (reach(*v.T) - lo) / (hi - lo)
        color = mix(RED, RED_DEEP, smoothstep(.2, 1, -np.sin(reach(*v.T) * 95)) * .8)
        color = np.where((np.abs(t - .16) < .075)[:, None], TEAL, color)
        return np.where((np.abs(t - .86) < .075)[:, None], ORANGE, color)

    parts = [solid('Wraps', f, cloth, 0, .03)]
    line = along(S, unit(E - S))
    g = shell(fields['armR'], S, .5, .022, lambda x, y, z: np.abs(line(x, y, z) - .30) - .038)
    parts.append(solid('Arm band', g, lambda v, n, o: np.where((np.abs(rows(v, S, unit(E - S)) - .30) < .013)[:, None], BRONZE * 1.1, LEATHER), 0, .03))
    reach_, a, b = arm_line(s, 'L')
    g = shell(fields['armL'], s.j['elbowL'], .62, .026, lambda x, y, z: np.abs(reach_(x, y, z) - (a + b - .125)) - .030)
    parts.append(solid('Bangle', g, worn(BRONZE * 1.1, GOLD_DEEP, (1, .92, .62)), 1, .03))
    return parts


def dress(s, fields, sway):
    return [*trousers(s, fields), *skirt(s, fields), *top(s, fields), *girdle(s, fields), *knot(s, fields), *wrapped(s, fields),
            *ribbon(s, fields, 'sash', .21, (RED_DEEP, RED, RED_LIGHT), ORANGE), *ribbon(s, fields, 'sashSmall', .14, (ORANGE_DEEP, ORANGE, ORANGE_LIGHT), None, 1.3),
            *ribbon(s, fields, 'sashTeal', .13, (TEAL_DEEP, TEAL, TEAL_LIGHT), None, 2.1), *boot(s, fields, 'L', fur=PELT), *boot(s, fields, 'R', fur=PELT)]


# ---- In her hands ----

def blade(name, x, middle, wide, thick, stain=0., shine=.30, line=.35):
    """A two-edged blade along x: `middle` and `wide` say how its flat runs, ground from a ridge to both edges.
    Nearly as thick as it is wide, and painted bright instead of left to mirror the floor: seen edge on it would be a black line."""
    parts = []
    for face in (-1, 1):
        for side in (-1, 1):
            ridge = np.stack([x, middle, face * thick], 1)
            hone = np.stack([x, middle + side * wide * .62, face * thick * .55], 1)
            edge = np.stack([x, middle + side * wide, x * 0], 1)
            for a, b, tint in ((ridge, hone, .0 if side > 0 else .30), (hone, edge, .85)):
                verts, faces = grid(np.stack([a, b]))
                if face * side < 0:
                    faces = faces[:, ::-1]
                n = np.cross(np.gradient(a, axis=0), b - a)
                n *= np.where(n[:, 2:] * face > 0, 1, -1)
                n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
                color = np.tile(mix(BLADE, np.ones(3), tint), (len(verts), 1))
                parts.append(Part(name, verts, faces, np.tile(n, (2, 1)), mix(color, (.50, .07, .10), smoothstep(.75, 1.05, verts[:, 0] / x[-1] + .05 * np.sin(verts[:, 0] * 37)) * stain), shine, 1, .22))
    return merged(name, parts, line)


@once
def sword():
    """Long, straight and narrow, with a plain iron cross and a leather grip."""
    x = np.linspace(.10, 1.14, 60)
    wide = np.interp(x, (.10, .30, .85, 1.04, 1.14), (.064, .060, .054, .040, .001))
    parts = [blade('Blade', x, x * 0, wide, np.interp(x, (.10, .9, 1.06, 1.14), (.040, .034, .024, .001)), .35)]
    f = Field((-.24, -.20, -.07), (.16, .20, .07), .007)
    f.add(cone((.088, -.155, 0), (.088, .155, 0), .024))
    f.add(ellipsoid((.088, -.160, 0), (.030, .030, .028)), .006)
    f.add(ellipsoid((.088, .160, 0), (.030, .030, .028)), .006)
    f.add(ellipsoid((.095, 0, 0), (.034, .048, .034)), .01)
    f.add(ellipsoid((-.178, 0, 0), (.040, .046, .036)), .004)
    parts.append(solid('Cross', f, worn(BRONZE * .92, GOLD_DEEP, IRON_LIGHT), 1, .03))
    g = Field((-.17, -.06, -.06), (.10, .06, .06), .006)
    g.add(cone((-.15, 0, 0), (.08, 0, 0), .027, .030))
    parts.append(solid('Grip', g, lambda v, n, o: mix(LEATHER, LEATHER_DEEP, smoothstep(.2, .9, np.sin(v[:, 0] * 130 + np.arctan2(v[:, 2], v[:, 1])))), 0, .02))
    return parts


@once
def dagger():
    """A wavy blade out of a brass serpent's mouth, its tail curled for a pommel."""
    x = np.linspace(.09, .68, 70)
    t = (x - .09) / .59
    middle = .040 * np.sin(t * 5.2 * np.pi) * (1 - .55 * t)
    parts = [blade('Dagger', x, middle, .064 * (1 - t ** 2.6) + .001, .038 * (1 - t ** 3) + .001)]
    f = Field((-.26, -.17, -.08), (.17, .17, .08), .007)
    # Two coils for the cross, the head on one end of it.
    f.add(tube([(.075, -.120, 0), (.095, -.06, 0), (.070, 0, 0), (.090, .06, 0), (.072, .105, 0)], [.018, .024, .028, .024, .020]), .008)
    f.add(ellipsoid((.095, .128, 0), (.044, .028, .026)), .010)
    f.add(tube([(-.10, 0, 0), (-.155, .012, 0), (-.195, .055, 0), (-.165, .092, 0), (-.128, .070, 0)], [.024, .026, .024, .019, .011]), .008)
    parts.append(solid('Serpent', f, worn(BRONZE * 1.12, GOLD_DEEP, (1, .92, .62)), 1, .03))
    g = Field((-.14, -.05, -.05), (.09, .05, .05), .006)
    g.add(cone((-.12, 0, 0), (.07, 0, 0), .025, .028))
    parts.append(solid('Dagger grip', g, lambda v, n, o: mix(BRONZE * .75, GOLD_DEEP * .8, smoothstep(.1, .8, np.sin(v[:, 0] * 120 + v[:, 1] * 60))), 0, .02))
    return parts


def carry(s, pose):
    grip, axes = held(s, pose)
    parts = [p.moved(s.head * (BUILD['head'] / 2.02), s.j['head']) for p in crown()] + dreads(s, s.fields)
    parts += dropped([p.moved(axes, grip) for p in sword()], pose)
    fallen = pose.get('dagger')
    if fallen:
        at, axes = held(s, {'placed': fallen})
        parts += dropped([p.moved(axes, at) for p in dagger()], {'placed': fallen})
    else:
        # `board` has the dagger along its second axis, as a fist holds a shield's bar (person.py).
        parts += [p.moved(np.stack([s.board[:, 1], s.board[:, 0], -s.board[:, 2]], axis=1), s.j['handL']) for p in dagger()]
    for path in ('wake', 'flick'):
        if pose.get(path):
            parts.append(wake(pose[path]))
    return parts
