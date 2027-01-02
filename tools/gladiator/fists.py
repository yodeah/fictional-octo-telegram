"""Bare hands: nothing but linen wound round wrist and palm, which leaves the knuckles free. Who wears it is the creator's figure (creator.py), as with the bow."""

import numpy as np

from armor import mix, shell
from sdf import smoothstep, solid, unit, vec

LINEN, SHADOW, LIGHT = (.77, .63, .45), (.34, .23, .16), (.86, .72, .52)
BUILD = {}


def grips(s):
    """Where each fist is, the right one first: its thumb along x, the knuckles along y."""
    out = []
    for tag, thumb in (('R', s.aim), ('L', s.board[:, 1])):
        fore = unit(s.j['hand' + tag] - s.j['elbow' + tag])
        out.append((np.stack([thumb, fore, np.cross(thumb, fore)], axis=1), s.j['hand' + tag]))
    return out


def across(s, tag, want):
    """The thumb's way, square to the forearm in whatever stance."""
    fore = unit(s.j['hand' + tag] - s.j['elbow' + tag])
    return unit(want - fore * float(want @ fore))


def dress(s, fields, sway):
    return []


def carry(s, pose):
    parts = []
    for axes, at in grips(s):
        along = lambda x, y, z: (x - at[0]) * axes[0, 1] + (y - at[1]) * axes[1, 1] + (z - at[2]) * axes[2, 1]
        f = shell(s.fields['fists'], at, .24, .013, lambda x, y, z: np.abs(along(x, y, z) + .060) - .085)

        def linen(v, n, o, along=along, axes=axes, at=at):
            turns = np.sin(along(*v.T) * 150 + ((v - at) @ axes[:, 0]) * 26)
            return mix(mix(LINEN, SHADOW, smoothstep(.2, 1, turns) * .55 + smoothstep(.6, .15, o) * .35), LIGHT, smoothstep(-.5, -1, turns) * .5)

        parts.append(solid('Hand wrap', f, linen, 0, .035))
    return parts
