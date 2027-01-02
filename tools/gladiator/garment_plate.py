"""Plate: a rigid breastplate with a keel, a short fauld of two lames under its waist, a dome over two lames on each shoulder, and tubes on forearms and
shins. Nothing of it bends: every plate goes with one place of the body and slides over the next. Sculpted in bare steel: the page colors it by its tier."""

import numpy as np

import armor
from armor import arm_line, grid, shell
from garment import outside
from sdf import Part, smoothstep, solid, tube, unit, vec

TAKES = ('torso', 'arms', 'Binding')
BUDGET = {'Breastplate': 2600, 'Fauld': 900, 'Shoulder dome': 900, 'Shoulder lame': 900, 'Vambrace': 260, 'Greave': 380, 'Knee plate': 200}
BRIGHT = .76
# A dark padded coat, from the fauld to the collar. It ends at the armholes: the arms are bare.
UNDER_PAINT = (.15, .11, .12)
UNDER = [{'bones': ['spine'], 'from': 2.75, 'to': 7.2, 'sink': .040}, {'bones': ['spine'], 'from': 4.6, 'to': 7.2, 'sink': .060, 'bare': True},
         {'bones': ['clavicleL', 'clavicleR'], 'from': -9, 'to': 9, 'sink': .075},
         {'bones': ['upperL', 'upperR'], 'from': -9, 'to': .34, 'sink': .046, 'bare': True},
         {'bones': ['lowerL', 'lowerR'], 'from': .32, 'to': .74, 'sink': .016, 'bare': True}, {'bones': ['calfL', 'calfR'], 'from': .1, 'to': .9, 'sink': .010, 'bare': True}]
# How wide the rim of a plate is and how high it stands.
RIM, RAISED = .034, .014
# How square the trunk is across: 2 is an oval.
ROUND = 2.3


def lit(n):
    return .42 + .48 * smoothstep(-.65, .75, n[:, 2])


def steel(edge):
    """Light from above is painted in, as on the icon, so that a plate keeps a dark side in any pose. Rims are dark, with a bright line along them."""
    def paint(v, n, open_):
        value = lit(n) * smoothstep(-.6, .6, open_)
        far = edge(v)
        value = np.where(far < RIM, .34, value)
        value = np.where((far >= RIM) & (far < RIM + .016), 1., value)
        return np.repeat(value[:, None], 3, 1)
    return paint


def taut(along, out):
    """A string pulled round a side of the body: nothing hollow is left in it, neither under the chest nor in the small of the back."""
    tops = []
    for k in range(len(along)):
        while len(tops) > 1 and (out[tops[-1]] - out[tops[-2]]) * (along[k] - along[tops[-2]]) <= (out[k] - out[tops[-2]]) * (along[tops[-1]] - along[tops[-2]]):
            tops.pop()
        tops.append(k)
    return np.interp(along, along[tops], out[tops])


def split(spots, faces, far, level):
    """The same triangles, cut where `far` comes to `level`, so that an edge can run there."""
    spots, made, out = list(map(tuple, spots)), {}, []
    value = list(far(np.array(spots)) - level)

    def between(i, j):
        key = (min(i, j), max(i, j))
        if key not in made:
            a, b = np.array(spots[key[0]]), np.array(spots[key[1]])
            low, high = (0., 1.) if value[key[0]] < 0 else (1., 0.)
            for _ in range(18):
                t = (low + high) / 2
                low, high = (t, high) if far((a + (b - a) * t)[None])[0] < level else (low, t)
            made[key] = len(spots)
            spots.append(tuple(a + (b - a) * (low + high) / 2))
            value.append(0.)
        return made[key]

    for face in faces:
        signs = [0 if abs(value[i]) < 1e-3 else 1 if value[i] > 0 else -1 for i in face]
        if max(signs) * min(signs) >= 0:
            out.append(tuple(face))
            continue
        # The corner that is alone on its side comes first, or, where the cut goes through a corner, that one.
        k = signs.index(0) if 0 in signs else next(k for k in range(3) if signs[k] != signs[k - 1] and signs[k] != signs[k - 2])
        a, b, c = face[k], face[(k + 1) % 3], face[(k + 2) % 3]
        if 0 in signs:
            m = between(b, c)
            out += [(a, b, m), (a, m, c)]
        else:
            m, n = between(a, b), between(a, c)
            out += [(a, m, n), (m, b, c), (m, c, n)]
    return np.array(spots), np.array(out)


class Form:
    """The trunk as an armorer sees it, in the frame `m` at `c`: at each height no more than how wide it is, how far it goes ahead and how far back.
    `waist` is how straight its sides are, 1 for no waist at all."""

    def __init__(self, field, c, m, low, high, widest, waist=1.):
        self.c, self.m = c, m
        self.high = np.linspace(low - .1, high + .1, 60)
        x, y = np.meshgrid(np.arange(-.48, .48, .012), np.arange(-widest, widest + .001, .012), indexing='ij')
        rows = []
        for z in self.high:
            inside = field.sample(c + (np.stack([x, y, np.full(x.shape, z)], -1).reshape(-1, 3)) @ m.T).reshape(x.shape) < 0
            middle = inside & (np.abs(y) < .12)
            rows.append((x[middle].max(), x[middle].min(), y[inside].max(), y[inside].min()) if middle.any() else rows[-1])
        step = self.high[1] - self.high[0]
        kernel = np.exp(-(np.arange(-12, 13) * step / .065) ** 2 / 2)
        smooth = lambda v: np.convolve(np.pad(v, 12, mode='edge'), kernel / kernel.sum(), 'valid')
        self.front, self.back, self.left, self.right = (side * smooth(tight * taut(self.high, side * np.array(v)) + (1 - tight) * side * np.array(v)) for side, tight, v in zip((1, -1, 1, -1), (1, 1, waist, waist), zip(*rows)))

    def at(self, v):
        return (v - self.c) @ self.m

    def ring(self, a, z, more, keel=0.):
        """Points round it at the height `z`, `more` larger than it is and `keel` further ahead."""
        front, back, left, right = (np.interp(z, self.high, one) for one in (self.front, self.back, self.left, self.right))
        r = ((np.abs(np.cos(a)) / ((front - back) / 2 + more)) ** ROUND + (np.abs(np.sin(a)) / ((left - right) / 2 + more)) ** ROUND) ** (-1 / ROUND)
        return self.c + np.stack([(front + back) / 2 + r * np.cos(a) + keel, (left + right) / 2 + r * np.sin(a), z], -1) @ self.m.T


def breastplate(s, fields):
    """One shell round the trunk, with a keel down its front and a raised rim at neck, armholes and waist."""
    form = Form(fields['man'], s.trunk(.60), s.axes(.60), -.36, .42, .33, .35)
    # Straight out of the shoulders: the arms themselves are held before the chest in the pose at rest.
    arms = [tube([s.j['shoulder' + k] - s.chest[:, 1] * side * .05, s.j['shoulder' + k] + s.chest[:, 1] * side * .4], .105)[2] for k, side in (('L', 1), ('R', -1))]

    def at(spots, up=0.):
        a, z = spots.T
        # It stands off the waist, where the fauld goes under it, and closes toward the neck.
        more = .046 + .034 * smoothstep(-.20, -.33, z) - .040 * smoothstep(.10, .38, z) + up
        return form.ring(a, z, more, .066 * np.maximum(0, 1 - np.abs(a) / .70) * smoothstep(.36, .10, z))

    def inside(spots):
        v = at(spots)
        a, z = spots.T
        return np.minimum.reduce([.39 - .05 * smoothstep(.9, 0, np.abs(a)) - z, z + .33, *(arm(*v.T) for arm in arms)])

    half = np.array([.05, .36, *np.linspace(.70, np.pi, 9)])
    round_, high = np.array([*-half[::-1], 0, *half]), np.linspace(-.34, .40, 7)
    spots = np.stack(np.meshgrid(high, round_, indexing='ij')[::-1], -1).reshape(-1, 2)
    i = (np.arange(6)[:, None] * 23 + np.arange(22)).ravel()
    faces = np.concatenate([np.stack([i, i + 1, i + 24], 1), np.stack([i, i + 24, i + 23], 1)])
    for level in (0, RIM, RIM + .005, RIM + .020):
        spots, faces = split(spots, faces, inside, level)
        if not level:
            faces = faces[inside(spots[faces].mean(1)) > 0]
    used, faces = np.unique(faces, return_inverse=True)
    spots, faces = spots[used], faces.reshape(-1, 3)
    far = inside(spots)
    rim = far < RIM + .002
    value = np.where(rim, .34, np.where((far < RIM + .012) | (np.abs(spots[:, 0]) < 1e-3), 1., 0.))
    return net('Breastplate', at(spots, np.where(rim, RAISED, 0)), faces, value)


def net(name, verts, faces, value):
    """A plate as a net, `value` how bright it is, 0 for what the light from above makes of it. Corners in the same place are shaded as one."""
    corners = verts[faces]
    flat = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]) if faces.shape[1] == 3 else np.cross(corners[:, 2] - corners[:, 0], corners[:, 3] - corners[:, 1])
    if (flat * (corners.mean(1) - verts.mean(0))).sum() < 0:
        faces, flat = faces[:, ::-1], -flat
    _, same = np.unique(np.round(verts, 5), axis=0, return_inverse=True)
    normals = np.zeros_like(verts)
    for k in range(faces.shape[1]):
        np.add.at(normals, same.ravel()[faces[:, k]], flat)
    normals = normals[same.ravel()]
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
    paint = np.where(value > 0, value, lit(normals))
    return Part(name, verts, faces, normals, np.repeat(paint[:, None], 3, 1), 1, 1)


def sheet(name, points, value, closed=False):
    """The same from rows of points, (down, round, 3)."""
    return net(name, *grid(points, closed), value.ravel())


# From the edge of a plate inward: its rim, the bright line and the plate itself. Each is how far in, how high and how bright, 0 for the light alone.
BORDER = ((0, RAISED - .016, .30), (0, RAISED, .34), (RIM, RAISED, .34), (RIM + .004, 0, 1.), (RIM + .016, 0, 1.), (RIM + .022, 0, 0))


def fauld(s, fields):
    """Two lames that flare over the hips, the upper one over the lower, cut higher in front where the thighs come up. The upper one goes far up under the
    breastplate, so that no gap opens when he leans back."""
    form = Form(fields['man'], s.trunk(.14), s.axes(.14), -.14, .26, .34, .40)
    a = np.linspace(-np.pi, np.pi, 30, endpoint=False)
    out = []
    for low, high, tight, loose in ((.010, .235, -.022, .066), (-.060, .050, .034, .082)):
        edge = low + .030 * smoothstep(.3, .9, np.cos(a))
        rows = [(edge + far, up, bright) for far, up, bright in BORDER] + [(np.full(len(a), high), 0, 0)]
        points = [form.ring(a, z, tight + (loose - tight) * np.clip((high - z) / (high - low), 0, 1) + up) for z, up, _ in rows]
        out.append(sheet('Fauld', np.array(points), np.array([np.full(len(a), bright) for *_, bright in rows]), True))
    return out


def shoulder(s, fields, tag):
    """A dome, and under it two lames round the upper arm."""
    side = 1 if tag == 'L' else -1
    S, E = s.j['shoulder' + tag], s.j['elbow' + tag]
    down = unit(E - S)
    out = unit(s.chest[:, 1] * side + vec(0, 0, .65))
    out = unit(out - down * float(out @ down))
    m = np.stack([out, np.cross(down, out), down], axis=1)
    # How thick the arm is there, on the side that is covered.
    ways, far = np.linspace(-1.2, 1.2, 9), np.arange(.05, .30, .005)

    def thick(t):
        spots = S + down * t + (m[:, 0] * np.cos(ways)[:, None] + m[:, 1] * np.sin(ways)[:, None])[:, None] * far[None, :, None]
        inside = fields['arm' + tag].sample(spots.reshape(-1, 3)).reshape(len(ways), len(far)) < 0
        return float(np.mean([far[np.flatnonzero(row)[-1]] if row.any() else .1 for row in inside]))

    def bent(name, wide, a, rows, round_=()):
        """Rows of (how far down the arm, how high, how bright) round it, `wide` the plate's radius there. `round_` are the borders at either side."""
        t, up, value = (np.array([np.broadcast_to(row[k], a.shape) for row in rows]) for k in range(3))
        for i, (_, high, bright) in enumerate(round_):
            for k in (i, -1 - i):
                up[:, k] = np.maximum(up[:, k], high) if high > 0 else np.minimum(up[:, k], high) if high else up[:, k]
                value[:, k] = np.where(value[:, k] == 0, bright, np.minimum(value[:, k], bright) if bright else value[:, k])
        r = wide(t) + up
        points = S + (r * np.cos(a))[..., None] * m[:, 0] + (r * np.sin(a))[..., None] * m[:, 1] + t[..., None] * down
        return sheet(name, points, value)

    big = (thick(.03) + thick(.10)) / 2 + .070
    wide, top = 2.00, .03 - big / 1.10
    inward = [far / big for far, *_ in BORDER]
    a = np.array([*(-wide + v for v in inward), *np.linspace(-wide + .55, wide - .55, 7), *(wide - v for v in inward[::-1])])
    # The lower edge comes to a blunt point.
    blunt = lambda end, a: end - .05 * np.maximum(0, np.abs(a) - .15)
    edge = blunt(.120, a)
    rows = [(.03 - (.03 - top) * np.sqrt(1 - v ** 2), 0, 0) for v in (.02, .40, .70, .88, .98)] + [(edge - far, up, bright) for far, up, bright in BORDER[::-1]]
    dome = bent('Shoulder dome', lambda t: big * np.sqrt(np.maximum(1 - (np.minimum(t - .03, 0) / (.03 - top)) ** 2, 1e-4)) + .05 * np.maximum(t - .03, 0), a, rows, BORDER)
    parts = [dome]
    for low, high, tight, loose in ((.050, .190, .046, .062), (.130, .255, .030, .046)):
        here = (thick(low) + thick(high)) / 2
        a = np.linspace(-2.45, 2.45, 13)
        rows = [(np.full(len(a), low), 0, 0)] + [(blunt(high, a) - far, up, bright) for far, up, bright in BORDER[::-1]]
        parts.append(bent('Shoulder lame', lambda t, here=here, low=low, high=high, tight=tight, loose=loose: here + tight + (loose - tight) * (t - low) / (high - low), a, rows))
    return parts


def vambrace(s, fields, tag):
    reach, a, b = arm_line(s, tag)
    low, high = a + .085, a + b - .11
    region = lambda x, y, z: np.maximum(low - reach(x, y, z), reach(x, y, z) - high)
    sleeve = shell(fields['arm' + tag], s.j['elbow' + tag], .66, lambda x, y, z: .030 + .012 * smoothstep(-.036, -.026, region(x, y, z)) + .008 * smoothstep(.10, 0, reach(x, y, z) - low), region)
    return outside(solid('Vambrace', sleeve, steel(lambda v: -region(*v.T)), 1, .035), fields['arm' + tag])


def bare(part):
    """A piece of Varro's in plain steel: its gilding becomes the dark rim."""
    out = part.moved(np.eye(3), np.zeros(3))
    paint = np.asarray(part.paint)
    gilded = paint[:, 0] > paint[:, 2] * 1.3
    value = np.where(gilded & (part.name == 'Greave'), .36, .40 + .50 * smoothstep(.25, .9, paint.mean(1)) * smoothstep(-.5, .5, part.normals[:, 2] + part.normals[:, 0]))
    out.paint = np.repeat(value[:, None], 3, 1).astype(np.float32)
    return out


def parts(s, fields):
    upper, lower = fauld(s, fields)
    worn = [('torso', breastplate(s, fields), {'spine5': .5, 'spine6': .5}), ('torso', upper, {'spine3': .5, 'spine4': .5}), ('torso', lower, 'spine2')]
    for tag in 'LR':
        dome, *lames = shoulder(s, fields, tag)
        worn += [('torso', dome, {'upper' + tag: .7, 'clavicle' + tag: .3}), *(('torso', lame, 'upper' + tag) for lame in lames), ('arms', vambrace(s, fields, tag), 'lower' + tag)]
        greave, knee = armor.greave(s, fields, tag)
        worn += [('feet', outside(bare(greave), fields['leg' + tag]), 'calf' + tag), ('feet', bare(knee), 'calf' + tag)]
    return worn
