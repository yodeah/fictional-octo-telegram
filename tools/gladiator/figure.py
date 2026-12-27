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


# Which strap each worn piece hangs on (weights.cjs).
STRAPS = {'Pauldron': 'pauldron', 'Manica': 'manica', 'Baldric': 'baldric', 'Obol': 'baldric', 'Belt': 'belt', 'Buckle': 'belt', 'Loincloth': 'belt', 'Pteruges': 'belt', 'Greave': 'greave', 'Knee plate': 'greave',
          'Helmet': 'helmet', 'Plume': 'helmet', 'Brim': 'helmet', 'Crest': 'helmet',
          'Visor': 'helmet', 'Shade': 'helmet', 'Eye': 'helmet'}


def hung(parts, pose):
    """Worn pieces give a little on their straps: late to start, late to stop."""
    loose = pose.get('loose')
    if not loose:
        return parts
    shifts = {name: vec(x, -y, z) for name, (x, y, z) in loose.items()}
    strap = lambda part: next((s for word, s in STRAPS.items() if part.name.startswith(word)), None)
    return [part.moved(np.eye(3), shifts[strap(part)]) if strap(part) else part for part in parts]


def build(pose, step=.012, who='sculpted'):
    board, both = pose.get('board', (0, 0)), pose.get('weapon') == 'maul'
    if who == 'human':
        import person
        s, fields = person.sculpt(pose['joints'], step, board, both)
        # His own face is worth seeing, so his helmet has no visor.
        kit = [part for part in gear.carry(s, pose) if part.name not in ('Visor', 'Shade', 'Eye')]
        skin = person.skin(s, fields)
    else:
        s, fields = body.sculpt(pose['joints'], step, board, both)
        kit, skin = gear.carry(s, pose), [body.skin(s, fields)]
    parts = [*skin, *hung(armor.dress(s, fields, (pose['sway'], pose.get('drift', 0), pose.get('swirl', 0))), pose), *hung(kit, pose)]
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
