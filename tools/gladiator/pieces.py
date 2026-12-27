"""Pieces more than one of the new fighters is made of: hair and fur in locks, straps, boots and rivets."""

import numpy as np

from armor import LEATHER, LEATHER_DEEP, LEATHER_WORN, along, grain, grid, merged, mix, rows, shell, worn
from sdf import Part, smoothstep, solid, unit, vec

IRON, IRON_DEEP, IRON_LIGHT = np.array((.40, .45, .54)), np.array((.15, .16, .24)), np.array((.93, .97, 1))
BONE, BONE_DEEP = np.array((.92, .86, .72)), np.array((.34, .22, .17))
FUR, FUR_DEEP, FUR_LIGHT = np.array((.36, .27, .24)), np.array((.15, .095, .11)), np.array((.66, .55, .46))


def rusted(base=IRON, deep=IRON_DEEP):
    def paint(v, n, open_):
        color = worn(base, deep, IRON_LIGHT)(v, n, open_)
        return mix(color, deep, smoothstep(.45, 1.1, grain(v, 13, 3)) * .35)
    return paint


def locks(name, roots, ways, lengths, width=.05, droop=(0, 0, -.6), tones=(FUR_DEEP, FUR, FUR_LIGHT), seed=3, line=.35):
    """Tapering tufts, each from its root along its way and then down by its own weight."""
    rng = np.random.default_rng(seed)
    parts = []
    t = np.linspace(0, 1, 7)[:, None]
    around = np.linspace(0, 2 * np.pi, 6)[:-1]
    for root, way, long in zip(roots, ways, lengths):
        long = long * rng.uniform(.82, 1.16)
        way = unit(vec(way) + rng.normal(0, .10, 3))
        path = vec(root) + way * long * t + vec(droop) * long * t ** 2 * .75
        wide = width * np.sin(np.pi * np.clip(t[:, 0] * .70 + .28, 0, 1)) ** .8 * (1 - t[:, 0] ** 4)
        tangent = np.gradient(path, axis=0)
        tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
        flat = np.cross(tangent, way + vec(.01, .02, 1))
        flat /= np.maximum(np.linalg.norm(flat, axis=1, keepdims=True), 1e-6)
        thick = np.cross(tangent, flat)
        rings = path[:, None] + flat[:, None] * (np.cos(around)[None, :, None] * wide[:, None, None]) + thick[:, None] * (np.sin(around)[None, :, None] * wide[:, None, None] * .5)
        verts, faces = grid(rings, closed=True)
        shade = np.repeat(t[:, 0], 5)
        color = mix(mix(tones[0], tones[1], smoothstep(0, .45, shade)), tones[2], np.clip(smoothstep(.5, 1, shade) * .7 + rng.uniform(-.12, .12), 0, 1))
        parts.append(Part('Lock', verts, faces, None, color, 0, .40 + .60 * smoothstep(0, .4, shade), 0))
    return merged(name, parts, line)


def boot(s, fields, tag, top=.16, fur=False):
    """Hard leather to under the knee, strapped across, on a thick sole. `fur` round its top, in tones of its own if it names them."""
    K, F = s.j['knee' + tag], s.j['foot' + tag]
    A = F + vec(0, 0, .115)
    side = 1 if tag == 'L' else -1
    m, (_, fm) = s.shins[side], s.feet[side]
    long = float(np.linalg.norm(A - K))
    t, up = along(K, m[:, 2]), along(F, fm[:, 2])
    leg = shell(fields['leg' + tag], (K + F) / 2 + fm[:, 0] * .08, .62, lambda x, y, z: .020 + .012 * (up(x, y, z) < .035), lambda x, y, z: np.minimum(np.maximum(top - t(x, y, z), t(x, y, z) - long * 1.05), up(x, y, z) - .20), .006)

    def paint(v, n, open_):
        d = rows(v, K, m[:, 2])
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.1, .9, grain(v, 8, 6)) * .4)
        color = mix(color, LEATHER_DEEP, (np.abs(np.mod(d / .13, 1) - .5) < .10) * .75)
        return np.where((rows(v, F, fm[:, 2]) < .03)[:, None], LEATHER_DEEP * .7, color)

    parts = [solid('Boot', leg, paint, 0, .03)]
    if fur:
        ring = np.linspace(0, 2 * np.pi, 19)[:-1]
        out = [m[:, 0] * np.cos(a) + m[:, 1] * np.sin(a) for a in ring]
        parts.append(locks('Boot fur', [K + m[:, 2] * (top + .02) + o * .115 for o in out], [o * .55 + m[:, 2] * .9 for o in out], [.17] * len(out), .042 if fur is True else .056, (0, 0, -.2), (FUR_DEEP, FUR, FUR_LIGHT) if fur is True else fur, seed=5 + side))
    return parts


def strap(s, fields, lean, low=.13, name='Harness', wide=.040):
    """A belt across the trunk from one shoulder to the other hip; `lean` 1 or -1 says which."""
    c, m = s.trunk(.50), s.axes(.56)
    n = unit(m[:, 2] * .60 - m[:, 1] * .80 * lean)
    band, high = along(c, n), along(s.trunk(low), s.axes(low)[:, 2])
    f = shell(fields['waist'], c, .62, .022, lambda x, y, z: np.maximum(np.abs(band(x, y, z)) - wide, -high(x, y, z)))

    def paint(v, nrm, open_):
        t = np.abs(rows(v, c, n))
        color = mix(LEATHER, LEATHER_WORN, smoothstep(.1, .8, grain(v, 7, 2)) * .45)
        stud = (np.abs(np.mod(rows(v, c, np.cross(n, m[:, 0])) / .11, 1) - .5) < .14) & (t < .015)
        return np.where(stud[:, None], IRON_LIGHT * .8, color)

    return solid(name, f, paint, 0, .03)
