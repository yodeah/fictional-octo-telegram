"""What live.py has to know of each fighter besides a body: what is held and never bends, and what hangs, sways or bends by itself.

A fighter's entry in KITS:
  held     where every stiff thing in hand or on the belt is in a pose: [(matrix, whether it lies on the sand by itself)]
  pieces   which of those a piece of the sculpture is. A list goes through pieces of the same name one by one
  shield   which of them is the shield, if there is one: it comes to rest flat beside whoever falls
  hanging  the pieces whose shape is worked out anew for a pose, by name
  nets     how each of those is carried by bones
  edges    which two of `held` leave a smear, and from where to where along their x
  wakes    for a pose, whether each of the two does
  size     how much bigger than he is sculpted he is in the end
"""

import numpy as np

import arbalest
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


def affine(axes, origin):
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = axes, origin
    return m


# ---- What carries cloth, hair and rope ----

def woven(threads, around, columns, rows):
    """A net of threads from belt to hem: how many, whether it goes all round, and how many bones by how many carry it."""
    def share(count):
        across = np.tile(np.arange(threads), count // threads) / (threads if around else max(1, threads - 1)) * (columns if around else columns - 1)
        return across, np.repeat(np.linspace(0, 1, count // threads), threads), columns, rows, around
    return share


def strips(rows_, columns, rows=2):
    """Straps side by side, seven points wide."""
    def share(count):
        each = rows_ * 7
        return np.repeat(np.arange(count // each), each) / max(1, count // each - 1) * (columns - 1), np.tile(np.repeat(np.linspace(0, 1, rows_), 7), count // each), columns, rows, False
    return share


def tufts(columns, rows=2, order=None):
    """Hair in locks of 35 points (pieces.py). Those beside each other share a bone; `order` says where each of them is, 0 to 1."""
    def share(count):
        many = count // 35
        where = np.arange(many) / max(1, many - 1) if order is None else order(many)
        return np.repeat(where, 35) * (columns - 1), np.tile(np.repeat(np.linspace(0, 1, 7), 5), many), columns, rows, False
    return share


class Rope:
    """Not a cloth but a line of frames along something: every point goes with the two frames it lies between."""

    def __init__(self, along):
        # Of the piece's points and the frames of the open stance, how far along each point is, counted in frames.
        self.along = along


class On:
    """Something fixed along the line of another piece: it goes with that one's frames."""

    def __init__(self, name):
        self.name = name


def beside(points, frames):
    """How far along a line of frames each point is."""
    at = frames[:, :3, 3]
    best, far = np.zeros(len(points)), np.full(len(points), np.inf)
    for i, (a, b) in enumerate(zip(at, at[1:])):
        t = np.clip((points - a) @ (b - a) / max(1e-9, float((b - a) @ (b - a))), 0, 1)
        d = np.linalg.norm(points - a - t[:, None] * (b - a), axis=1)
        nearer = d < far
        best[nearer], far[nearer] = i + t[nearer], d[nearer]
    return best


# ---- Each of them ----

def grip(s, pose):
    at, axes = gear.held(s, pose)
    return affine(axes, at), bool(pose.get('placed'))


def shield(s, off):
    return affine(s.board, s.j['handL'] - s.board[:, 0] * off), False


def dagger(s, pose):
    fallen = pose.get('dagger')
    if fallen:
        at, axes = gear.held(s, {'placed': fallen})
        return affine(axes, at), True
    return affine(np.stack([s.board[:, 1], s.board[:, 0], -s.board[:, 2]], axis=1), s.j['handL']), False


def swaying(pose):
    return pose['sway'], pose.get('drift', 0), pose.get('swirl', 0)


def named(parts):
    """By name, as lists. What has the same name twice is told apart by its place."""
    out = {}
    for part in parts:
        out.setdefault(part.name, []).append(part.verts.astype(float))
    return out


def legion(s, fields, pose):
    plume = gear.plume(min(pose['sway'], 1.1), pose.get('drift', 0)).moved(s.head, s.j['head'] - np.array((0, 0, .02)))
    return named([*legionary.kilt(s, fields, swaying(pose)), plume])


def dancer(s, fields, pose):
    ribbons = [part for name, wide, seed in (('sash', .21, 0.), ('sashSmall', .14, 1.3), ('sashTeal', .13, 2.1)) for part in kalypso.ribbon(s, fields, name, wide, kalypso.WHITE, None, seed)]
    return named([*kalypso.skirt(s, fields), *ribbons, *kalypso.dreads(s, fields)])


def along_path(path, out):
    """Seven frames along a braid, each looking the way it does there."""
    lines = []
    for q in np.linspace(0, len(path) - 1, 7):
        i = min(int(q), len(path) - 2)
        along, face = unit(path[i + 1] - path[i]), out[i] + (out[i + 1] - out[i]) * (q - i)
        face = unit(face - along * float(face @ along))
        lines.append(affine(np.stack([along, np.cross(face, along), face], axis=1), path[i] + (path[i + 1] - path[i]) * (q - i)))
    return np.array(lines)


def maiden(s, fields, pose):
    path, out = shieldmaiden.braided(s, fields)
    return {**named([*shieldmaiden.skirt(s, fields), shieldmaiden.tassets(s, fields), *shieldmaiden.cloak(s, fields), shieldmaiden.loose_hair(s, pose)]), 'Braid': [along_path(path, out)]}


def black(s, fields, pose):
    return named([knight.cloth(s, fields), knight.tassets(s, fields), knight.mane(s, fields)])


def robed(s, fields, pose):
    path, out = wizard.braided(s, fields)
    return {**named(wizard.wrapped(s, fields)), 'Braid': [along_path(path, out)]}


def winged(s, fields, pose):
    path, out = demon.tailed(s, fields)
    return {**named([demon.skirts(s, fields), demon.wing(s, pose, 1), demon.wing(s, pose, -1)]), 'Tail': [along_path(path, out)]}


def brute(s, fields, pose):
    return named([*brawler.kilt(s, fields, swaying(pose)), brawler.crest(s, pose)])


def reaver(s, fields, pose):
    return named([*flail.rags(s, fields, swaying(pose)), flail.pelt(s, swaying(pose))])


def archer(s, fields, pose):
    return {**named([*arbalest.tails(s, fields, swaying(pose)), arbalest.tail(min(pose['sway'], 1.1), pose.get('drift', 0)).moved(s.head, s.j['head'] - vec(0, 0, .02))]), **strung(pose)}


def stock(pose):
    placed, bow = pose.get('placed'), pose['bow']
    at, aim, side = (vec(p[0], -p[1], p[2]) for p in ((placed or bow)[key] for key in ('at', 'aim', 'side')))
    aim = unit(aim)
    left = -unit(side - aim * float(side @ aim))
    return affine(np.stack([aim, left, np.cross(aim, left)], axis=1), at)


def strung(pose):
    """The steel limbs from one tip to the other, and the string's two halves, stretched between tip and nock."""
    bow, m = pose['bow'], stock(pose)
    sides = {side: arbalest.limb(bow['draw'], side)[[0, 4, 8, 12]] for side in (1, -1)}
    line = [*sides[1][::-1], *sides[-1]]
    steel = []
    for i, at in enumerate(line):
        along = unit(line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)])
        steel.append(m @ affine(np.stack([along, np.cross((0, 0, 1), along), (0, 0, 1)], axis=1), at))
    ends, middle = arbalest.string(bow['draw'])
    halves = [m @ affine(np.stack([middle - end, np.cross((0, 0, 1), unit(middle - end)), (0, 0, 1)], axis=1), end) for end in ends]
    return {'Limbs': [np.array(steel)], 'String': [np.array(halves)]}


def bent_bow(s, fields, pose):
    """The wooden limbs from horn to horn through the grip, and the string's two halves, as they are for the crossbow."""
    axes, at = bow.frame(pose)
    m, draw = affine(axes, at), pose['bow']['draw']
    sides = {side: bow.limb(draw, side)[[0, 4, 8, 12]] for side in (1, -1)}
    line, wood = [*sides[1][::-1], *sides[-1]], []
    for i, spot in enumerate(line):
        along = unit(line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)])
        wood.append(m @ affine(np.stack([along, np.cross((0, 0, 1), along), (0, 0, 1)], axis=1), spot))
    ends, middle = bow.string(draw, bow.drawn(pose))
    # The fingers are not quite in the plane of the bow, and the string goes where they are.
    lines = []
    for end in ends:
        along = middle - end
        over = unit(np.cross(along, (0, 1, 0)) * -np.sign(along[0]))
        lines.append(m @ affine(np.stack([along, np.cross(over, unit(along)), over], axis=1), end))
    return {'Stave': [np.array(wood)], 'String': [np.array(lines)]}


def archery(s, pose):
    away, (grip, lies) = bool(pose.get('placed')), arbalest.belted(s)
    belt = affine(lies, grip)
    if pose.get('drawn'):
        grip, lies = gear.held(s, pose)
    knife = affine(lies, grip)
    (axes, at), (way, nock), (case, hip) = bow.frame(pose), bow.nocked(pose), bow.hip(s)
    # An arrow that has left is shrunk to nothing, and so is a blade in its sheath.
    gone = np.diag((1e-4, 1e-4, 1e-4, 1.))
    return [(affine(axes, at), away), (affine(way, nock) @ (np.eye(4) if pose['bow']['nocked'] else affine(np.eye(3), (.6, 0, 0)) @ gone), away), (affine(case, hip), False),
            (knife, False), (knife if pose.get('drawn') or pose.get('open') else knife @ gone, False), (belt, False)]


def halves(points, frames):
    """Each point of the string to the half it is on."""
    inside = [np.linalg.solve(m, np.c_[points, np.ones(len(points))].T)[0] for m in frames]
    return (inside[1] < inside[0]).astype(float)


def bow_and_dagger(s, pose):
    bow, away = stock(pose), bool(pose.get('placed'))
    at, axes = arbalest.belted(s)
    belt = affine(axes, at)
    if pose.get('drawn'):
        at, axes = gear.held(s, pose)
    knife = affine(axes, at)
    hip = s.trunk(-.02) - s.pelvis[:, 1] * .375 + s.pelvis[:, 0] * -.03
    # What is not to be seen just then is shrunk to nothing.
    gone = np.diag((1e-4, 1e-4, 1e-4, 1.))
    return [(knife, False), (bow, away), (knife if pose.get('drawn') or pose.get('open') else knife @ gone, False), (belt, False), (affine(arbalest.leaning(s.pelvis), hip), False),
            (bow if pose['bow']['bolt'] else bow @ affine(np.eye(3), (.75, 0, .074)) @ gone, away)]


def staff_and_dagger(s, pose):
    staff, blade, belt = wizard.holding(s, pose), wizard.knife(s, pose), wizard.belted(s)
    return [(affine(axes, at), away) for (at, axes), away in ((staff, bool(pose.get('placed'))), (blade, False), (belt, False))]


def chained(s, pose):
    handle, away = grip(s, pose)
    return [(handle, away), shield(s, .03), *((affine(axes, at), away) for axes, at in flail.strung(pose['chain']))]


SHIELD = {name: 1 for name in ('Shield face', 'Shield back', 'Shield rim', 'Boss', 'Grip bar')}
WAKES = lambda pose: [bool(pose.get('wake')), bool(pose.get('flick'))]
# Round the head and the shoulders the locks go in rings, so those that hang on one side share their bones.
RINGS = np.concatenate([[(np.sin(a) + 1) / 2 for a in np.arange(count) / count * 2 * np.pi + row * .13 if not (row >= 2 and max(0, np.cos(a)) > .80)] for row, count in enumerate((16, 21, 26, 31))])

# `hands`: which hand each of the held things turns with. '' goes by itself, and None stays on his belt. Of those with `both` hands on one
# weapon, a hand goes where the weapon is.
KITS = {
    'gladius': {
        'held': lambda s, pose: [grip(s, pose), shield(s, .05)], 'hands': 'RL', 'shield': 1, 'hanging': legion,
        'pieces': {**{name: 0 for name in ('Blade', 'Guard and pommel', 'Grip')}, **SHIELD},
        'nets': {'Loincloth': woven(180, True, 12, 4), 'Pteruges': strips(16, 14), 'Plume': lambda count: (np.repeat(np.arange(90) // 3, 54) / 29 * 5, np.tile(np.repeat(np.linspace(0, 1, 9), 6), 90), 6, 2, False)},
        'edges': [(0, 0, 1.31), None], 'wakes': WAKES
    },
    'blades': {
        'held': lambda s, pose: [grip(s, pose), dagger(s, pose)], 'hands': 'RL', 'shield': None, 'hanging': dancer,
        'pieces': {**{name: 0 for name in ('Blade', 'Guard and pommel', 'Grip', 'Cross')}, **{name: 1 for name in ('Dagger', 'Serpent', 'Dagger grip')}},
        'nets': {'Loincloth': woven(144, True, 12, 4), 'Skirt teal': woven(27, False, 2, 4), 'Skirt orange': woven(31, False, 3, 2), 'sash': woven(11, False, 1, 6), 'sashSmall': woven(11, False, 1, 5), 'sashTeal': woven(11, False, 1, 5),
                 # Eighteen ropes of 26 rings, three to a strand; each strand has bones of its own.
                 'Dreads': lambda count: ((np.repeat(np.arange(count // 208), 208) // 3).astype(float), np.tile(np.repeat(np.linspace(0, 1, 26), 8), count // 208) * np.array((1, .86, .70))[np.repeat(np.arange(count // 208), 208) % 3], count // 624, 5, False)},
        'edges': [(0, 0, 1.14), (1, 0, .68)], 'wakes': WAKES
    },
    'knight': {
        # The left hand comes to the grip and leaves it, so it always goes where the pose has it.
        'held': lambda s, pose: [grip(s, pose)], 'hands': 'R', 'both': 'L', 'shield': None, 'hanging': black,
        'pieces': {name: 0 for name in ('Blade', 'Cross', 'Grip')},
        'nets': {'Loincloth': woven(168, True, 12, 4), 'Pteruges': strips(18, 8),
                 # Three locks to a strand, each of 22 rings.
                 'Mane': lambda count: ((np.repeat(np.arange(count // 176), 176) // 3).astype(float), np.tile(np.repeat(np.linspace(0, 1, 22), 8), count // 176), count // 528, 4, False)},
        'edges': [(0, 0, 1.52), None], 'wakes': WAKES
    },
    'wizard': {
        # The staff runs through his hands and the dagger from belt to fist, so both go by themselves, and the hands go where the pose has them.
        'held': staff_and_dagger, 'hands': ['', '', None], 'both': 'LR', 'shield': None, 'hanging': robed,
        'pieces': {'Staff': 0, 'Lantern': 0, 'Lantern light': 0, 'Dagger': 1, 'Dagger hilt': 1, 'Dagger grip': 1, 'Belt sheath': 2},
        'nets': {'Cloak': woven(73, False, 6, 5), 'Cloak lining': 'Cloak', 'Braid': Rope(beside)},
        'edges': [(0, 0, 1.42), (1, 0, .74)], 'wakes': lambda pose: [bool(pose.get('wake') and not pose.get('knife')), bool(pose.get('wake') and pose.get('knife'))]
    },
    'bow': {
        # Nobody but the creator's figure is ever seen with it, so the rig is saved without a body (`bare`).
        'held': archery, 'hands': ['', '', None, '', None, None], 'both': 'LR', 'shield': None, 'hanging': bent_bow, 'bare': True,
        'pieces': {'Bow grip': 0, 'Arrow': 1, 'Arrow head': 1, 'Arrow case': 2, 'Case arrows': 2, 'Dagger hilt': 3, 'Dagger grip': 3, 'Dagger': 4, 'Belt sheath': 5},
        'nets': {'Stave': Rope(beside), 'Bow horns': On('Stave'), 'String': Rope(halves)}, 'bow': ('Stave', 'Bow horns', 'String'),
        # What he strikes with is the dagger or the upper limb.
        'edges': [(3, 0, .74), (0, .1, 1.17)], 'wakes': lambda pose: [bool(pose.get('wake') and pose.get('drawn')), bool(pose.get('wake') and not pose.get('drawn'))]
    },
    'fists': {
        # Nothing is held: what goes with each hand is the linen round it, and what cuts the air is as wide as the fist. Saved without a body, as the bow is.
        'held': lambda s, pose: [(affine(axes, at), False) for axes, at in fists.grips(s)], 'hands': 'RL', 'shield': None, 'hanging': lambda s, fields, pose: {}, 'bare': True,
        'pieces': {'Hand wrap': [0, 1]}, 'nets': {},
        'edges': [(0, -.10, .10), (1, -.10, .10)], 'wakes': lambda pose: [bool(pose.get('wake') and pose.get('by') == side) for side in ('right', 'left')]
    },
    'demon': {
        'held': lambda s, pose: [grip(s, pose)], 'hands': 'R', 'shield': None, 'hanging': winged, 'size': 1.15,
        'pieces': {name: 0 for name in ('Blade', 'Vein', 'Cross', 'Grip')},
        'nets': {'Loincloth': woven(168, True, 12, 4), 'Wing': [demon.fan, demon.fan], 'Tail': Rope(beside)},
        'edges': [(0, 0, 1.56), None], 'wakes': WAKES
    },
    'axe': {
        'held': lambda s, pose: [grip(s, pose), shield(s, .03)], 'hands': 'RL', 'shield': 1, 'hanging': maiden,
        'pieces': {'Haft': 0, 'Axe head': 0, **SHIELD},
        # The lining lies on the cloak and goes with it.
        'nets': {'Loincloth': woven(168, True, 12, 4), 'Pteruges': woven(120, True, 15, 4), 'Cloak': woven(73, False, 6, 5), 'Cloak lining': 'Cloak', 'Hair loose': tufts(3), 'Braid': Rope(beside)},
        'edges': [(0, 0, .92), None], 'wakes': WAKES
    },
    'maul': {
        'held': lambda s, pose: [grip(s, pose)], 'hands': 'R', 'both': 'L', 'shield': None, 'hanging': brute,
        'pieces': {'Haft': 0, 'Haft end': 0, 'Maul head': 0, 'Maul bands': 0},
        'nets': {'Loincloth': woven(168, True, 12, 4), 'Pteruges': strips(20, 11), 'Crest': tufts(6, order=lambda many: (np.arange(many) // 3) / (many // 3 - 1))},
        'edges': [(0, .5, 1.80), None], 'wakes': WAKES
    },
    'flail': {
        'held': chained, 'hands': ['R', 'L', *[''] * 8], 'shield': 1, 'hanging': reaver,
        'pieces': {'Handle': 0, **SHIELD, 'Link': list(range(2, 9)), 'Flail head': 9},
        'nets': {'Loincloth': woven(144, True, 12, 4), 'Pteruges': tufts(8), 'Mantle': tufts(7, order=lambda many: RINGS[:many])},
        # What cuts the air is the head at the end of the chain.
        'edges': [(9, -.55, .22), None], 'wakes': WAKES
    },
    'arbalest': {
        'held': bow_and_dagger, 'hands': ['', '', '', None, None, ''], 'both': 'LR', 'shield': None, 'hanging': archer,
        'pieces': {'Dagger hilt': 0, 'Dagger grip': 0, 'Stock': 1, 'Stirrup': 1, 'Dagger': 2, 'Belt sheath': 3, 'Quiver': 4, 'Quiver bolts': 4, 'Bolt': 5},
        'nets': {'Loincloth': [woven(60, False, 5, 4), woven(60, False, 5, 4)], 'Helmet tail': tufts(4), 'Limbs': Rope(beside), 'String': Rope(halves)},
        # The bow itself goes with whoever swings it by the stock: these lie on the sand with it.
        'bow': ('Limbs', 'String'),
        'edges': [(0, 0, .74), (1, .1, -.62)], 'wakes': lambda pose: [bool(pose.get('wake') and pose.get('drawn')), bool(pose.get('wake') and not pose.get('drawn'))]
    }
}
