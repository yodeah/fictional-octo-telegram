"""The whole fighter for one of the rig's poses."""

import numpy as np

import armor
import body
import gear
from sdf import vec

SHIELD = ('Shield face', 'Shield back', 'Shield rim', 'Boss', 'Grip bar')


def toppled(part, angle):
    """Tipped over backward about the heels, resting on the sand."""
    c, s = np.cos(angle), np.sin(angle)
    return part.moved(np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]), vec(0, 0, 0))


def build(pose, step=.012):
    s, fields = body.sculpt(pose['joints'], step)
    parts = [body.skin(s, fields), *armor.dress(s, fields, pose['sway']), *gear.carry(s, pose)]
    fall = pose.get('fall', 0)
    if fall:
        # What burned behind the grille goes out as he lands.
        parts = [toppled(part, fall * np.pi / 2 * .97) for part in parts if fall < .9 or part.name != 'Eye']
        # What he lies on is flat: nothing sinks into it, and he settles as he lands.
        lift = -min(float(np.percentile(part.verts[:, 2], 2)) for part in parts if part.name in ('Body', 'Helmet bowl', 'Manica'))
        for part in parts:
            part.verts = part.verts + vec(0, 0, max(0, lift) * fall)
            part.verts[:, 2] = np.maximum(part.verts[:, 2], .0)
    return parts


def frame_of(parts, facing, pad=.07):
    """The picture's left, right, top and bottom around the feet, tight to this pose."""
    v = np.concatenate([part.verts[::7] for part in parts])
    c, s = np.cos(-facing), np.sin(-facing)
    x, y = v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c
    down = -y * .64 - v[:, 2] * .80
    # Whole hundredths, so the feet fall on the same spot of a pixel in every picture.
    return (np.floor((x.min() - pad) * 50) / 50, np.ceil((x.max() + pad) * 50) / 50,
            np.floor((down.min() - pad) * 50) / 50, np.ceil((down.max() + pad) * 50) / 50)


def bare(parts):
    """The same fighter once his shield is broken."""
    return [part for part in parts if part.name not in SHIELD]
