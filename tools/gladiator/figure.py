"""The whole fighter for one of the rig's poses."""

import numpy as np

import arbalest
import armor
import body
import bow
import brawler
import demon
import fists
import flail
import gear
import kalypso
import knight
import legionary
import shieldmaiden
import wizard
from sdf import unit, vec

# What each of them wears, carries and is built like: how thick his parts are drawn (person.py), and whose `body` it is.
OUTFITS = {'gladius': (legionary.dress, legionary.carry, legionary.BUILD, None), 'maul': (brawler.dress, brawler.carry, brawler.BUILD, brawler.marked),
           'flail': (flail.dress, flail.carry, flail.BUILD, None), 'arbalest': (arbalest.dress, arbalest.carry, arbalest.BUILD, arbalest.under),
           'axe': (shieldmaiden.dress, shieldmaiden.carry, shieldmaiden.BUILD, shieldmaiden.under),
           'blades': (kalypso.dress, kalypso.carry, kalypso.BUILD, kalypso.under),
           'knight': (knight.dress, knight.carry, knight.BUILD, knight.under),
           'wizard': (wizard.dress, wizard.carry, wizard.BUILD, wizard.under),
           'bow': (bow.dress, bow.carry, bow.BUILD, None),
           'fists': (fists.dress, fists.carry, fists.BUILD, None),
           'demon': (demon.dress, demon.carry, demon.BUILD, demon.under)}
SHIELD = ('Shield face', 'Shield back', 'Shield rim', 'Boss', 'Grip bar')


def toppled(part, angle):
    """Tipped over backward about the heels, resting on the sand."""
    c, s = np.cos(angle), np.sin(angle)
    return part.moved(np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]), vec(0, 0, 0))


def tumbled(parts, turn, pivot, limp=0, looks=None):
    """Thrown over backward, or forward when negative, about a line across him, and lying on the sand instead of in it.
    `limp` is how far he has come to rest, and `looks` which way his shield faced."""
    c, s = np.cos(turn), np.sin(turn)
    m = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    at = vec(pivot, 0, 0)
    turned = [part if getattr(part, 'free', False) else part.moved(m, at - m @ at) for part in parts]
    share = min(1, abs(turn) / .5)
    lift = max(-float(np.percentile(part.verts[:, 2], 3)) for part in turned if part.name in ('Body', 'Helmet bowl', 'Coat', 'Mail'))
    for part in turned:
        if not getattr(part, 'free', False):
            part.verts = part.verts + vec(0, 0, lift * share)
    if limp and looks is not None:
        shed([part for part in turned if part.name in SHIELD], m @ looks, limp)
    # What he let go of lies on the sand, not in it.
    loose = [part for part in turned if getattr(part, 'free', False)]
    under = min((float(part.verts[:, 2].min()) for part in loose), default=0)
    for part in turned:
        if under < 0 and getattr(part, 'free', False):
            part.verts = part.verts - vec(0, 0, under)
        part.verts[:, 2] = np.maximum(part.verts[:, 2], .0)
    return turned


def shed(shield, face, limp):
    """The shield tips off his arm and comes down flat beside him, whichever side is up, resting a little on his hand."""
    if not shield:
        return
    middle = np.mean([part.verts.mean(0) for part in shield], axis=0)
    # Face up it leans on the arm under it, its far edge in the sand.
    up = face[2] >= 0
    face, flat = unit(face), unit(vec(0, .30 * np.sign(middle[1]), 1) if up else vec(face[0] * .12, face[1] * .12, -1))
    axis, c = np.cross(face, flat), float(face @ flat)
    x, y, z = axis
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    full = np.eye(3) + k + k @ k / (1 + c)
    # The turn is shared out as the limbs' is.
    m = np.eye(3) * (1 - limp) + full * limp
    u, _, v = np.linalg.svd(m)
    m = u @ v
    for part in shield:
        part.verts = (part.verts - middle) @ m.T + middle
        part.normals = None if part.normals is None else part.normals @ m.T
    low = min(float(part.verts[:, 2].min()) for part in shield) - (.05 if up else 0) * limp
    for part in shield:
        part.verts = part.verts - vec(0, 0, low * limp if low > 0 else low)


# Which strap each worn piece hangs on (weights.cjs).
# Held in two hands.
BOTH = ('maul', 'arbalest')

STRAPS = {'Pauldron': 'pauldron', 'Manica': 'manica', 'Baldric': 'baldric', 'Obol': 'baldric', 'Belt': 'belt', 'Buckle': 'belt', 'Loincloth': 'belt', 'Pteruges': 'belt', 'Greave': 'greave', 'Knee plate': 'greave',
          'Helmet': 'helmet', 'Plume': 'helmet', 'Brim': 'helmet', 'Crest': 'helmet',
          'Visor': 'helmet', 'Shade': 'helmet', 'Eye': 'helmet', 'Horn': 'helmet', 'Mantle': 'mantle', 'Harness': 'harness', 'Coat': 'coat', 'Sleeve': 'coat', 'Coif': 'helmet',
          'Spaulder': 'spaulder', 'Quiver': 'quiver', 'Boot': 'greave',
          'Breastplate': 'harness', 'Emblem': 'harness', 'Gorget': 'harness', 'Besagew': 'spaulder',
          'Mail': 'mail', 'Collar': 'collar', 'Scarf': 'collar', 'Pouch': 'belt'}


def hung(parts, pose):
    """Worn pieces give a little on their straps: late to start, late to stop."""
    loose = pose.get('loose')
    if not loose:
        return parts
    shifts = {name: vec(x, -y, z) for name, (x, y, z) in loose.items()}
    strap = lambda part: next((s for word, s in STRAPS.items() if part.name.startswith(word) and s in shifts), None)
    return [part.moved(np.eye(3), shifts[strap(part)]) if strap(part) else part for part in parts]


def stand(pose):
    """The first step of build() for the man, for whoever builds the rest beside a render."""
    import person
    weapon = pose.get('weapon', 'gladius')
    # With both hands on the string the fists close round it, not round the stock.
    side = pose['joints']['side']
    grip = vec(side[0], -side[1], side[2]) if pose.get('bow', {}).get('span', 0) > .5 else None
    joints = {k: v for k, v in pose['joints'].items() if k != 'bow'}
    fallen = pose.get('tumble') or {}
    s = person.stand(joints, pose.get('board', (0, 0)), weapon in BOTH, OUTFITS[weapon][2], grip, (fallen.get('limp', 0), 1 if fallen.get('turn', 1) > 0 else -1))
    if pose.get('bow', {}).get('stave'):
        # The left fist is round the stave. The right one has the string across it, or the arrow or the dagger once it is off the string.
        up, along = (unit(vec(x, -y, z)) for x, y, z in (pose['bow']['side'], pose['bow']['fist']))
        s.aim, s.board = unit(up + (along - up) * pose['bow']['off']), np.stack([s.board[:, 0], up, s.board[:, 2]], axis=1)
    elif weapon == 'fists':
        # Each closes round its own thumb's way, as there is nothing in it.
        right, thumb = fists.across(s, 'R', s.aim), fists.across(s, 'L', unit(s.j['off']))
        s.aim, s.board = right, np.stack([s.board[:, 0], thumb, s.board[:, 2]], axis=1)
    elif pose.get('drawn'):
        # A dagger in the right hand: the left one alone is round the bow, where a shield's bar would lie.
        x, y, z = pose['bow']['aim']
        s.both, s.board = False, np.stack([s.board[:, 0], unit(vec(x, -y, z)), s.board[:, 2]], axis=1)
    return s


def build(pose, step=.012, who='sculpted', standing=None):
    weapon = pose.get('weapon', 'gladius')
    dress, carry, _, clad = OUTFITS[weapon]
    if who == 'human':
        import person
        s, fields = person.sculpt(standing or stand(pose), step)
        s.fields, s.cloth = fields, pose.get('cloth')
        # His own face is worth seeing, so his helmet has no visor.
        kit = [part for part in carry(s, pose) if part.name not in ('Visor', 'Shade', 'Eye')]
        skin = person.skin(s, fields, clad)
    else:
        s, fields = body.sculpt(pose['joints'], step, pose.get('board', (0, 0)), weapon in BOTH)
        kit, skin = gear.carry(s, pose), [body.skin(s, fields)]
    parts = [*skin, *hung(dress(s, fields, (pose['sway'], pose.get('drift', 0), pose.get('swirl', 0))), pose), *hung(kit, pose)]
    if pose.get('tumble'):
        parts = tumbled(parts, **pose['tumble'], looks=None if s.both else s.board[:, 0])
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
