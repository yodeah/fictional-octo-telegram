"""One of the showcase's fighters as a real 3D model: a single light mesh on bones, and all his clips as motion of those bones.

Run from the repository root (about three minutes a fighter on an M1, shared by three Blenders; with --mesh, 15 seconds):
  python3 tools/gladiator/live.py axe blades
Writes FIGHTER.json and FIGHTER.bin to idle/public/models/. The sculpture is made once, in an open stance. Body and armor
follow the skeleton person.py bends the man by. Cloth, plume and hair are shaped again for every pose by the code that
shapes them for the pictures, and the bones they hang on are fitted to that. What each fighter holds and wears is in live_kit.py.
"""

import argparse
import json
import math
import subprocess
import sys
import tempfile
import time
from pathlib import Path

try:
    import numpy as np
except ImportError:
    # Outside Blender this file only starts it.
    np = None

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender'
SPINE = 10
LOW, HIGH = -.45, 1.30
# How coarse the body is measured for the cloth to lie on.
ROUGH = .026
WORKERS = 3
# What a piece may cost, in triangles. Whatever is not named gets its share of the sculpture's.
BUDGET = {'Body': 16000, 'Shield face': 6500, 'Shield back': 300, 'Shield rim': 1100, 'Boss': 1500, 'Grip bar': 100, 'Hands': 2400, 'Eyeball': 120, 'Shade': 160, 'Eye': 100,
          'Blade': 500, 'Dagger': 500, 'Loincloth': 3400, 'Pteruges': 1600, 'Plume': 3000, 'Dreads': 5000, 'Hair': 2200, 'Boot fur': 1400,
          'Sash wound': 2000, 'Belt rope': 1400, 'Arm band': 700, 'Wraps': 1500, 'Belt': 1300, 'Manica': 2200}
BUDGET.update({'Mail': 7000, 'Cloak': 2600, 'Cloak lining': 1300, 'Collar': 3200, 'Scarf': 1500, 'Braid': 2600, 'Hair plait': 420, 'Mantle': 4600, 'Mantle hide': 1300, 'Horn': 460, 'Crest': 2800,
               'Coat': 7000, 'Coif': 2200, 'Sleeve': 1700, 'Helmet tail': 700, 'Hose': 2400, 'Harness': 900, 'Haft': 360, 'Axe head': 1100, 'Maul head': 1200, 'Maul bands': 1100, 'Handle': 420, 'Link': 90, 'Flail head': 1300,
               'Stock': 1300, 'Stirrup': 500, 'Limbs': 700, 'String': 120, 'Bolt': 220, 'Quiver bolts': 500,
               'Stave': 700, 'Bow horns': 420, 'Bow grip': 220, 'Arrow': 260, 'Arrow head': 120, 'Arrow case': 700, 'Case arrows': 420, 'Hand wrap': 520})
# The knight's: the bird on his chest is cut out of the sheet, so its outline is worth more than anything round it.
BUDGET.update({'Breastplate': 5200, 'Emblem': 4200, 'Gorget': 1500, 'Besagew': 1500, 'Arm plate': 1500, 'Mane': 5200, 'Hair lock': 340, 'Beard': 2000, 'Cross': 900})
# The wizard's.
BUDGET.update({'Breeches': 2600, 'Cape': 2600, 'Buttons': 900, 'Staff': 700, 'Lantern': 1100, 'Lantern light': 160, 'Eye glow': 60, 'Belt sheath': 500})
# The demon's.
BUDGET.update({'Wing': 2300, 'Tail': 900, 'Vein': 260, 'Coal': 90})
SHARE, LEAST = .10, 240
# How much thinner a thigh is under what hangs over it, and trousers under mail.
SLIM, SLIMMER = .035, .075
# Whose pattern is finer than the light mesh: it takes the middle of what is round each of its points.
FINE = {'axe': ('Mail', 'Pteruges'), 'arbalest': ('Coat', 'Coif')}
HEAD = ('Helmet bowl', 'Helmet cheeks', 'Horn', 'Brim', 'Visor', 'Crest box', 'Shade', 'Eye', 'Eyeball', 'Hair', 'Hair knot', 'Hair plait', 'Hair wisp', 'Hair lock', 'Beard', 'Eye glow')
# Hard little pieces that must not bend, those that lie on the trunk whatever the legs do, and those the arms do not move either.
STIFF = ('Buckle', 'Obol', 'Medallion', 'Knot', 'Knee plate', 'Greave', 'Harness buckle', 'Pouch', 'Mantle clasp', 'Spaulder guard')
CHEST = ('Breastplate', 'Emblem', 'Gorget', 'Collar', 'Scarf', 'Mantle hide', 'Mantle clasp', 'Spaulder guard', 'Coif', 'Harness', 'Harness buckle', 'Buttons', 'Coal')
TRUNK = ('Belt', 'Buckle', 'Baldric', 'Obol', 'Top', 'Leather', 'Sash strap', 'Medallion', 'Sash wound', 'Belt rope', 'Knot', 'Mail', 'Coat', 'Pouch', *CHEST)
# Plates on a shoulder go with the upper arm.
PLATES = {'axe': ('Spaulder',), 'flail': ('Pauldron',), 'arbalest': ('Spaulder',), 'knight': ('Spaulder', 'Besagew')}


def options(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('fighters', nargs='+', choices=['gladius', 'blades', 'axe', 'maul', 'flail', 'arbalest', 'knight', 'wizard', 'demon', 'bow', 'fists'])
    p.add_argument('--output', type=Path, default=ROOT / 'idle/public/models')
    p.add_argument('--mesh', action='store_true', help='make only the model again and keep the motion there is')
    p.add_argument('--share', type=int)
    p.add_argument('--stage', type=Path)
    return p.parse_args(argv)


# ---- The stance the model is made in ----

def two_bones(a, c, upper, lower, hint):
    """The joint between two bones of a limb from a to c, bent toward `hint`."""
    a, c, hint = (np.array(v, float) for v in (a, c, hint))
    way = c - a
    far = min(np.linalg.norm(way), (upper + lower) * .995)
    way = way / np.linalg.norm(way)
    t = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far)
    out = hint - way * (hint @ way)
    return list(a + way * t + out / np.linalg.norm(out) * math.sqrt(max(0, upper ** 2 - t ** 2)))


def open_stance(pose):
    """The guard with legs apart and arms off the body, so that no piece grows on another limb than its own."""
    pose = json.loads(json.dumps(pose))
    j, size = pose['joints'], lambda a, b: float(np.linalg.norm(np.subtract(j[a], j[b])))
    bones = {tag: (size('hip' + tag, 'knee' + tag), size('knee' + tag, 'foot' + tag), size('shoulder' + tag, 'elbow' + tag), size('elbow' + tag, 'hand' + tag)) for tag in 'LR'}
    rise = .20
    for name, spot in j.items():
        if name[:4] not in ('foot', 'knee') and name not in ('aim', 'side', 'off', 'offSide', 'look', 'bow'):
            spot[2] += rise
    for net in (pose.get('cloth') or {}).values():
        for row in net:
            for spot in row:
                spot[2] += rise
    for tag, side in (('L', -1), ('R', 1)):
        thigh, calf, upper, lower = bones[tag]
        j['foot' + tag] = [side * -.06, side * .40, 0]
        j['knee' + tag] = two_bones(j['hip' + tag], j['foot' + tag], thigh, calf, (1, side * .25, 0))
        x, y, z = j['shoulder' + tag]
        j['hand' + tag] = [x + .42, y + side * .56, z - .50]
        j['elbow' + tag] = two_bones(j['shoulder' + tag], j['hand' + tag], upper, lower, (-.6, side * .5, -.5))
    pose.update(loose={}, sway=0, drift=0, swirl=0, wake=None, flick=None)
    if 'wings' in pose:
        # Neither folded nor at full stretch, and off his back.
        pose['wings'] = {'open': .75, 'lift': .1, 'wrap': 0}
    if 'bow' in pose:
        # With everything to be seen that comes and goes.
        pose['bow']['bolt'] = pose['open'] = True
    return pose


# ---- Bones ----

def skeleton(s, man):
    """Where each bone is in a pose, as person.posed() bends the body."""
    from body import frame, hinged, limb_axes, UP
    from live_kit import affine
    from sdf import unit
    out = {}
    for i, q in enumerate(np.linspace(LOW, HIGH, SPINE)):
        out[f'spine{i}'] = affine(s.axes(q), s.on_spine(max(q, 0)) + min(q, 0) * s.pelvis[:, 2])
    out['head'] = affine(s.head, s.j['head'])
    high = s.heights[3] * .90
    for tag, side in (('L', 1), ('R', -1)):
        S, E, H, T, K, F = (s.j[k + tag] for k in ('shoulder', 'elbow', 'hand', 'hip', 'knee', 'foot'))
        out['clavicle' + tag] = affine(s.axes(high), S)
        fold = unit(H - E) + unit(S - E)
        if np.linalg.norm(fold) < .25:
            fold = fold + np.array((.4, 0, .3))
        up = limb_axes(S, E, fold)
        long = lambda axes, a, b: axes * np.array((1, 1, np.linalg.norm(b - a)))
        out['upper' + tag], out['lower' + tag] = affine(long(up, S, E), S), affine(long(hinged(E, H, up), E, H), E)
        grip = s.grip if s.grip is not None else s.aim if side < 0 or s.both else s.board[:, 1]
        back = H - E
        back = back - grip * float(back @ grip)
        back = unit(back) if np.linalg.norm(back) > .05 else frame(grip, UP)[:, 2]
        out['hand' + tag] = affine(np.stack([back, np.cross(grip, back), grip], axis=1), H)
        A = F + np.array((0, 0, .115))
        bend = -(unit(A - K) + unit(T - K)) + s.pelvis[:, 0] * .6
        thigh = limb_axes(T, K, bend)
        out['thigh' + tag], out['calf' + tag] = affine(long(thigh, T, K), T), affine(long(s.shins[side], K, A), K)
        out['foot' + tag] = affine(s.feet[side][1], s.feet[side][0])
    return out


def fallen(pose, solid, board, looks):
    """figure.tumbled(), told as a motion: what it does to all of him, and what it does to his shield besides."""
    from live_kit import affine
    from sdf import unit
    how = pose.get('tumble')
    if not how:
        return np.eye(4), np.eye(4)
    turn, limp = how['turn'], how.get('limp', 0)
    c, s = math.cos(turn), math.sin(turn)
    m, at = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]), np.array((how['pivot'], 0, 0))
    whole = affine(m, at - m @ at)
    lift = max(-float(np.percentile(v @ m[2] + whole[2, 3], 3)) for v in solid) * min(1, abs(turn) / .5)
    whole[2, 3] += lift
    if not limp or board is None:
        return whole, np.eye(4)
    spots, face = board @ m.T + whole[:3, 3], m @ looks
    middle, upward = spots.mean(0), face[2] >= 0
    flat = unit((0, .30 * np.sign(middle[1]), 1) if upward else (face[0] * .12, face[1] * .12, -1))
    x, y, z = np.cross(unit(face), flat)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    u, _, v = np.linalg.svd(np.eye(3) * (1 - limp) + (np.eye(3) + k + k @ k / (1 + float(unit(face) @ flat))) * limp)
    r = u @ v
    low = float(((spots - middle) @ r.T + middle)[:, 2].min()) - (.05 if upward else 0) * limp
    shed = affine(r, middle - r @ middle)
    shed[2, 3] -= low * limp if low > 0 else low
    return whole, shed


# ---- What hangs on which bone ----

def near(points, spots, count):
    """The `count` nearest of `spots` to each point, and how much each says."""
    from mathutils.kdtree import KDTree
    tree = KDTree(len(spots))
    for i, spot in enumerate(spots):
        tree.insert(spot, i)
    tree.balance()
    index, far = np.empty((len(points), count), int), np.empty((len(points), count))
    for n, point in enumerate(points):
        for k, (_, i, d) in enumerate(tree.find_n(point, count)):
            index[n, k], far[n, k] = i, d
    share = 1 / (far + 1e-4) ** 2
    return index, share / share.sum(1, keepdims=True)


def body_weights(man, s, names):
    """person.posed() as weights of the body's own vertices."""
    hips = (man.head('thigh_l') + man.head('thigh_r')) / 2
    rise = s.heights[3] / float(man.head('neck_01')[2] - hips[2])
    at = lambda name: names.index(name)
    h = (np.clip((man.verts[:, 2] - hips[2]) * rise, LOW, HIGH) - LOW) / (HIGH - LOW) * (SPINE - 1)
    i = np.clip(h.astype(int), 0, SPINE - 2)
    row, out, core = np.arange(len(h)), np.zeros((len(h), len(names))), man.weight('Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03').astype(float)
    neck = man.weight('neck_01')
    out[:, at('head')] = man.weight('head') + neck * .5
    core += neck * .5
    fingers = [n for n in man.names if n[:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb')]
    for tag in 'LR':
        t = tag.lower()
        girdle = np.clip(np.abs(man.verts[:, 1]) / abs(float(man.head('upperarm_' + t)[1])), 0, 1) ** 1.5
        collar = man.weight('clavicle_' + t)
        out[:, at('clavicle' + tag)] = collar * girdle
        core += collar * (1 - girdle)
        out[:, at('upper' + tag)] = man.weight('upperarm_' + t)
        out[:, at('lower' + tag)] = man.weight('lowerarm_' + t, 'hand_' + t, *(f for f in fingers if f.endswith('_' + t)))
        out[:, at('thigh' + tag)], out[:, at('calf' + tag)] = man.weight('thigh_' + t), man.weight('calf_' + t)
        out[:, at('foot' + tag)] = man.weight('foot_' + t, 'ball_' + t)
    out[row, i] += core * (1 - (h - i))
    out[row, i + 1] += core * (h - i)
    return out / np.maximum(out.sum(1, keepdims=True), 1e-9)


class Net:
    """One cloth and the bones that carry it: each takes the turn and the place of the threads round it."""

    def __init__(self, part, share, first):
        self.first = first
        count = len(part.verts)
        across, down, self.columns, self.rows, around = share(count)
        down = down * (self.rows - 1)
        a, d = np.floor(across + 1e-6).astype(int), np.minimum(np.floor(down).astype(int), self.rows - 2)
        fa, fd = np.clip(across - a, 0, 1), down - d
        self.size = self.columns * self.rows
        self.weights = np.zeros((count, self.size))
        n = np.arange(count)
        for ka, wa in ((a, 1 - fa), (a + 1, fa)):
            ka = ka % self.columns if around else np.minimum(ka, self.columns - 1)
            for kd, wd in ((d, 1 - fd), (d + 1, fd)):
                self.weights[n, kd * self.columns + ka] += wa * wd
        self.rest = part.verts.astype(float)
        heavy = self.weights ** 2
        self.heavy = heavy / np.maximum(heavy.sum(0), 1e-9)
        self.middle = self.heavy.T @ self.rest

    def fit(self, verts):
        """The best turn and place of every bone for this shape of the cloth."""
        from live_kit import affine
        out = np.tile(np.eye(4), (self.size, 1, 1))
        middle = self.heavy.T @ verts
        for b in range(self.size):
            on = self.heavy[:, b] > 0
            u, _, v = np.linalg.svd(((self.rest[on] - self.middle[b]) * self.heavy[on, b, None]).T @ (verts[on] - middle[b]))
            m = v.T @ np.diag((1, 1, np.sign(np.linalg.det(v.T @ u.T)))) @ u.T
            out[b] = affine(m, middle[b] - m @ self.middle[b])
        return out


class Line:
    """A rope, a braid or a bent limb, and the frames along it."""

    def __init__(self, part, rope, frames, first):
        self.first, self.size, self.undo = first, len(frames), np.linalg.inv(frames)
        at = np.clip(rope.along(part.verts, frames), 0, self.size - 1)
        i, n = np.minimum(at.astype(int), self.size - 2), np.arange(len(at))
        self.weights = np.zeros((len(at), self.size))
        self.weights[n, i], self.weights[n, i + 1] = 1 - (at - i), at - i

    def fit(self, frames):
        return frames @ self.undo


# ---- The light mesh ----

def lighter(part, budget):
    """The piece in fewer triangles: its vertices, its faces and which of the sculpture's vertices each is nearest to."""
    import bpy
    mesh = bpy.data.meshes.new(part.name)
    mesh.from_pydata(part.verts, [], part.faces)
    obj = bpy.data.objects.new(part.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    normals = np.empty(len(part.verts) * 3, np.float32)
    mesh.vertices.foreach_get('normal', normals)
    triangles = len(part.faces) * (part.faces.shape[1] - 2)
    if triangles > budget:
        cut = obj.modifiers.new('Lighter', 'DECIMATE')
        cut.ratio = budget / triangles
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    done.calc_loop_triangles()
    verts, faces = np.empty(len(done.vertices) * 3, np.float32), np.empty(len(done.loop_triangles) * 3, np.int32)
    done.vertices.foreach_get('co', verts)
    done.loop_triangles.foreach_get('vertices', faces)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    verts = verts.reshape(-1, 3)
    own, _ = near(verts, part.verts, 1)
    return verts, faces.reshape(-1, 3), own[:, 0], (normals.reshape(-1, 3) if part.normals is None else part.normals)[own[:, 0]]


def shaded(verts, normals, faces, reach=.30, rays=20, only=None):
    """How open to the air every vertex is, as the pictures' material asks Blender for each time."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([Vector(v) for v in verts], [tuple(int(i) for i in f) for f in faces])
    turn = np.arange(rays) * 2.399963
    up = np.sqrt(1 - (np.arange(rays) + .5) / rays)
    ring = np.sqrt(1 - up ** 2)
    out = np.ones(len(verts), np.float32)
    for i in range(len(verts)) if only is None else np.flatnonzero(only):
        v, n = verts[i], normals[i]
        a = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0))
        a /= np.linalg.norm(a)
        ways = np.outer(ring * np.cos(turn), a) + np.outer(ring * np.sin(turn), np.cross(n, a)) + np.outer(up, n)
        start = Vector(v + n * .006)
        out[i] = sum(tree.ray_cast(start, Vector(way), reach)[0] is None for way in ways) / rays
    return out


def spread_paint(part, verts):
    """For each point of the light mesh the middle of the paint of all that the sculpture has nearest to it."""
    own, _ = near(part.verts, verts, 1)
    count = np.bincount(own[:, 0], minlength=len(verts))
    paint = np.stack([np.bincount(own[:, 0], part.paint[:, k], len(verts)) for k in range(3)], axis=1)
    return paint / np.maximum(count, 1)[:, None], count > 0


def dyed(part):
    from studio import dyed
    return dyed(part)


# ---- Everything together ----

class Model:
    """The sculpture in its open stance, its bones, and the nets of cloth on it."""

    def __init__(self, weapon):
        import figure
        import person
        from live_kit import KITS, On, Rope, beside
        from studio import Studio
        Studio(samples=1)
        self.weapon, self.kit = weapon, KITS[weapon]
        self.clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of(process.argv[2]))', str(HERE / 'clips.cjs'), weapon]))
        pose = open_stance(next(clip for clip in self.clips if clip['name'] == 'idle')['poses'][0])
        self.s = s = figure.stand(pose)
        self.parts = [part for part in figure.build(pose, who='human', standing=s) if part.name != 'Wake']
        if weapon in ('arbalest', 'bow'):
            # It is in its sheath, and nothing of it is built.
            import arbalest
            at, axes = arbalest.belted(s)
            self.parts += [part.moved(axes, at) for part in arbalest.dagger() if part.name == 'Dagger']
        self.man = person.man
        rest = skeleton(s, self.man)
        self.names = list(rest)
        held = [m for m, _ in self.kit['held'](s, pose)]
        self.held, self.bones = len(rest), len(rest) + len(held)
        self.rest = [*rest.values(), *held]
        self.shield = None if self.kit['shield'] is None else self.held + self.kit['shield']
        # For each piece, which one of its name it is, what it hangs on if it hangs, and which stiff thing it is if it is held.
        seen, self.nets, self.hung, self.stiff = {}, {}, {}, {}
        lines = self.kit['hanging'](s, s.fields, pose) if any(isinstance(net, Rope) for net in self.kit['nets'].values()) else {}
        for number, part in enumerate(self.parts):
            name = part.name
            seen[name] = place = seen.get(name, -1) + 1
            if name in self.kit['pieces']:
                bone = self.kit['pieces'][name]
                self.stiff[number] = self.held + (bone[place] if isinstance(bone, list) else bone)
            net = self.kit['nets'].get(name)
            if net is None:
                continue
            if isinstance(net, str):
                self.hung[number] = self.nets[net, 0]
                continue
            if isinstance(net, On):
                on = Line(part, Rope(beside), lines[net.name][0], self.nets[net.name, 0].first)
                self.hung[number] = on
                continue
            key, net = (name, place if isinstance(net, list) else 0), net[place] if isinstance(net, list) else net
            if key not in self.nets:
                self.nets[key] = Line(part, net, lines[name][place], self.bones) if isinstance(net, Rope) else Net(part, net, self.bones)
                self.bones += self.nets[key].size
            self.hung[number] = self.nets[key]

    def bare(self):
        """Leaves only what is held and what hangs on that."""
        keep = [i for i, p in enumerate(self.parts) if i in self.stiff or p.name in self.kit.get('bow', ())]
        self.parts = [self.parts[i] for i in keep]
        self.stiff = {n: self.stiff[i] for n, i in enumerate(keep) if i in self.stiff}
        self.hung = {n: self.hung[i] for n, i in enumerate(keep) if i in self.hung}
        return self


def bind(model):
    """For every piece, the first of its bones and the weights of all of them for each vertex."""
    import person
    s, man, names = model.s, model.man, model.names
    # The body's weights, found where its limbs are farthest apart.
    fine, _, _ = person.rounded(man.verts, man.faces)
    index, share = near(fine, man.verts, 3)
    skin = (body_weights(man, s, names)[index] * share[:, :, None]).sum(1)
    legs = [names.index(k + tag) for k in ('thigh', 'calf', 'foot') for tag in 'LR']
    arms = [names.index(k + tag) for k in ('upper', 'lower', 'hand') for tag in 'LR']
    for number, part in enumerate(model.parts):
        if number in model.hung:
            yield model.hung[number].first, model.hung[number].weights
            continue
        wide = np.zeros((len(part.verts), model.bones))
        if part.name in HEAD:
            wide[:, names.index('head')] = 1
        elif number in model.stiff:
            wide[:, model.stiff[number]] = 1
        elif part.name in PLATES.get(model.weapon, ()):
            left, right = (float(np.linalg.norm(part.verts.mean(0) - s.j['shoulder' + tag])) for tag in 'LR')
            wide[:, names.index('upperL' if left < right else 'upperR')] = 1
        elif part.name == 'Hands':
            left = np.linalg.norm(part.verts - s.j['handL'], axis=1) < np.linalg.norm(part.verts - s.j['handR'], axis=1)
            wide[left, names.index('handL')] = 1
            wide[~left, names.index('handR')] = 1
        else:
            found = skin
            if part.name != 'Body':
                index, share = near(part.verts, s.man[0], 8)
                found = (skin[index] * share[:, :, None]).sum(1)
            if part.name in TRUNK:
                found[:, legs] = 0
                found[:, [0, 1]] += 1e-6
            if part.name in CHEST:
                found[:, arms] = 0
                found[:, SPINE - 2] += 1e-6
            if part.name in STIFF:
                found = np.tile(found.mean(0), (len(found), 1))
            wide[:, :len(names)] = found / found.sum(1, keepdims=True)
        yield 0, wide


def slimmed(model, verts, normals, much):
    """Thighs a little thinner where a skirt hangs over them, or they would come through it in a deep stance. Without `normals`
    it goes toward the bone, as trousers must: their inside looks the other way."""
    from sdf import smoothstep
    out = verts.copy()
    for tag in 'LR':
        hip, knee = model.s.j['hip' + tag], model.s.j['knee' + tag]
        way = knee - hip
        t = (verts - hip) @ way / float(way @ way)
        off = verts - hip - np.clip(t, 0, 1)[:, None] * way
        far = np.linalg.norm(off, axis=1)
        close = far < .27
        out -= (off / np.maximum(far, 1e-6)[:, None] if normals is None else normals) * (much * close * smoothstep(-.15, .05, t) * (1 - smoothstep(.50, .78, t)))[:, None]
    return out


def lightened(model, layers=None):
    """Every piece in few triangles, each vertex on at most four bones."""
    s, light, offset, worn = model.s, [], 0, {part.name for part in model.parts}
    for number, (part, (first, weights)) in enumerate(zip(model.parts, bind(model))):
        triangles = len(part.faces) * (part.faces.shape[1] - 2)
        verts, faces, own, normals = lighter(part, BUDGET.get(part.name, max(LEAST, int(triangles * SHARE))))
        w = weights[own]
        if part.name in ('Body', 'Hose'):
            verts = slimmed(model, verts, None if part.name == 'Hose' else normals, SLIMMER if 'Hose' in worn else SLIM)
        top = np.argsort(-w, axis=1)[:, :4]
        value = np.take_along_axis(w, top, 1)
        value, top = (np.pad(a, ((0, 0), (0, 4 - a.shape[1]))) for a in (value, top))
        paint = np.asarray(part.paint)[own].astype(float)
        if part.name in FINE.get(model.weapon, ()):
            middle, some = spread_paint(part, verts)
            paint[some] = middle[some]
        light.append({'paint': paint, 'part': part, 'number': number, 'verts': verts, 'faces': faces + offset, 'near': own, 'normals': normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9),
                      'bones': top + first, 'weights': value / value.sum(1, keepdims=True)})
        offset += len(verts)
    # Weapons lie on nobody's skin: what they shade is themselves.
    if layers is None:
        layers = [one['number'] in model.stiff and one['part'].name not in ('Belt sheath', 'Quiver', 'Quiver bolts', 'Arrow case', 'Case arrows')
                  or one['part'].name in model.kit.get('bow', ()) for one in light]
    for kind in dict.fromkeys(layers):
        pile = [one for one, layer in zip(light, layers) if layer == kind]
        shift, faces = 0, []
        for one in pile:
            faces.append(one['faces'] - one['faces'].min() + shift)
            shift += len(one['verts'])
        verts, normals, faces = np.concatenate([one['verts'] for one in pile]), np.concatenate([one['normals'] for one in pile]), np.concatenate(faces)
        air = shaded(verts, normals, faces)
        # A sheet has no inside, so nobody knows which way it looks: the lighter side is the one that is seen.
        sheets = np.concatenate([np.full(len(one['verts']), one['part'].normals is None) for one in pile])
        air[sheets] = np.maximum(air[sheets], shaded(verts, -normals, faces, only=sheets)[sheets])
        for one in pile:
            one['air'], air = air[:len(one['verts'])], air[len(one['verts']):]
    return light


def moved(model, share):
    """Of every third pose, where each bone went from the open stance."""
    import figure
    import person
    names, kit, parts = model.names, model.kit, model.parts
    undo = [np.linalg.inv(m) for m in model.rest]
    helmet = [part.verts for part in parts if part.name == 'Helmet bowl']
    carried = None if model.shield is None else np.concatenate([part.verts for number, part in enumerate(parts) if model.stiff.get(number) == model.shield])
    out = {}
    for number, pose in enumerate(pose for clip in model.clips for pose in clip['poses']):
        if number % WORKERS != share:
            continue
        s = figure.stand(pose)
        held = kit['held'](s, pose)
        moves = [m @ back for m, back in zip([*skeleton(s, model.man).values(), *(m for m, _ in held)], undo)]
        placed = lambda verts, m: verts @ m[:3, :3].T + m[:3, 3]
        solid = [s.man[0], *(placed(v, moves[names.index('head')]) for v in helmet)]
        whole, shed = fallen(pose, solid, None if carried is None else placed(carried, moves[model.shield]), s.board[:, 0])
        # What he let go of lies by itself.
        free = {model.held + i: away for i, (_, away) in enumerate(held)}
        moves = [m if free.get(b) else (shed if b == model.shield else np.eye(4)) @ whole @ m for b, m in enumerate(moves)]
        _, fields = person.sculpt(s, ROUGH)
        s.fields, s.cloth = fields, pose.get('cloth')
        shapes = kit['hanging'](s, fields, pose)
        for (name, place), net in model.nets.items():
            loose = name in kit.get('bow', ()) and pose.get('placed')
            moves += [m if loose else whole @ m for m in net.fit(shapes[name][place])]
        out[str(number)] = np.array(moves)[:, :3, :]
    return out


def make(weapon, args):
    began, clock = time.time(), lambda: f'{time.time() - began:.0f}s'
    model = Model(weapon)
    if model.kit.get('bare'):
        model.bare()
    light = None
    if args.share == 0:
        light = lightened(model)
        print('MODEL', weapon, 'vertices', sum(len(one['verts']) for one in light), 'triangles', sum(len(one['faces']) for one in light), 'bones', model.bones, clock(), flush=True)
    if args.mesh:
        grown(model, light)
        write(model, args.output, light, *kept(args.output, weapon))
        print('DONE', weapon, clock(), flush=True)
        return
    poses = moved(model, args.share)
    print('MOVED', weapon, 'share', args.share, clock(), flush=True)
    if args.share:
        # Under its own name only when it is whole.
        np.savez(args.stage / f'{weapon}-{args.share}.part.npz', **poses)
        (args.stage / f'{weapon}-{args.share}.part.npz').rename(args.stage / f'{weapon}-{args.share}.npz')
        return
    for other in range(1, WORKERS):
        while not (args.stage / f'{weapon}-{other}.npz').exists():
            time.sleep(.2)
        with np.load(args.stage / f'{weapon}-{other}.npz') as data:
            poses.update({key: data[key] for key in data.files})
    told, first = {}, 0
    for clip in model.clips:
        told[clip['name']] = {'first': first, 'count': len(clip['poses']), 'loop': bool(clip['loop']), 'marks': clip['marks'],
                              'wakes': [model.kit['wakes'](one) for one in clip['poses']],
                              **{key: clip[key] for key in ('times', 'contact', 'again', 'seconds', 'impact', 'travel') if key in clip}}
        first += len(clip['poses'])
    size, motion = grown(model, light), np.array([poses[str(i)] for i in range(first)])
    motion[:, :, :, 3] *= size
    if size != 1:
        told = {name: {**clip, 'marks': [[round(v * size, 2) for v in mark] for mark in clip['marks']]} for name, clip in told.items()}
    write(model, args.output, light, motion, told)
    print('DONE', weapon, clock(), flush=True)


def kept(output, weapon):
    """The motion and the clips of the last run."""
    head = json.loads((output / f'{weapon}.json').read_text())
    shape = head['poses'], head['bones'], 3, 4
    motion = np.frombuffer((output / f'{weapon}.bin').read_bytes(), '<i2', offset=head['vertices'] * 28 + head['triangles'] * 6).reshape(shape)
    return motion / 32767 * np.array((head['turns'],) * 3 + (head['places'],)), head['clips']


def joints(model):
    """What turns about a joint instead of being bent (live-limbs.js), those nearer the trunk first: the bone, the one it hangs on or -1, the
    joint, and whether it stands or holds on by itself, so that the limb goes where it is."""
    out, rest, at = [], model.rest, model.names.index
    add = lambda bone, on, spot, stands: out.append([bone, on, *np.round(spot, 4).tolist(), int(stands)])
    for tag in 'LR':
        for upper, lower, end in (('upper', 'lower', 'hand'), ('thigh', 'calf', 'foot')):
            a, b, c = (at(k + tag) for k in (upper, lower, end))
            add(a, -1, rest[a][:3, 3], False)
            add(b, a, rest[b][:3, 3], False)
            add(c, b, rest[b][:3, 3] + rest[b][:3, 2], end == 'foot' or tag in model.kit.get('both', ''))
    for i, hand in enumerate(model.kit['hands']):
        if hand is not None:
            on = at('hand' + hand) if hand else -1
            add(model.held + i, on, rest[on if hand else model.held + i][:3, 3], False)
    return out


def grown(model, light):
    """Whoever is bigger than the rest is sculpted like them and grows here: all of him and what he holds. Answers with how much."""
    size = model.kit.get('size', 1)
    for one in light:
        one['verts'] = one['verts'] * size
    # A bone's axes too: along a limb they are as long as the limb, and a blade's length is told along them.
    model.rest = [np.vstack((m[:3] * size, m[3:])) for m in model.rest]
    return size


def write(model, output, light, motion, clips, rig=None, pieces=None, details=None):
    """FIGHTER.bin: vertices (28 bytes each), triangles, then the poses; FIGHTER.json says how to read them."""
    join = lambda key: np.concatenate([one[key] for one in light])
    verts, faces, count = join('verts'), join('faces'), sum(len(one['verts']) for one in light)
    spread = float(np.abs(verts).max()) * 1.001
    of = lambda key: np.concatenate([np.asarray(getattr(one['part'], key))[one['near']] for one in light])
    byte = lambda v: np.clip(np.round(np.asarray(v) * 255), 0, 255).astype(np.uint8)
    each = lambda value: np.concatenate([np.full(len(one['verts']), value(one)) for one in light])
    table = np.zeros(count, np.dtype([('at', '<i2', 4), ('normal', 'i1', 4), ('paint', 'u1', 4), ('surface', 'u1', 4), ('bones', 'u1', 4), ('weights', 'u1', 4)]))
    table['at'][:, :3] = np.round(verts / spread * 32767)
    table['at'][:, 3] = np.round(join('air') * 32767)
    table['normal'][:, :3] = np.round(join('normals') * 127)
    table['normal'][:, 3] = np.round(each(lambda one: min(one['part'].line, 1.)) * 127)
    table['paint'] = byte(np.c_[join('paint'), of('metal')])
    table['surface'] = byte(np.c_[of('cavity'), of('glow'), np.concatenate([dyed(one['part'])[one['near']] for one in light]), each(lambda one: (one['number'] * .37 + .11) % 1)])
    weights = np.round(join('weights') * 255).astype(int)
    weights[:, 0] += 255 - weights.sum(1)
    table['bones'], table['weights'] = join('bones'), weights
    # A number for each of a bone's twelve, a scale for turns and one for places.
    turns, places = float(np.abs(motion[:, :, :, :3]).max()), float(np.abs(motion[:, :, :, 3]).max()) or 1.
    poses = np.round(motion / np.array((turns, turns, turns, places)) * 32767).astype('<i2')
    # How far what hangs on a bone reaches, to know how large a picture must be.
    bones, spheres = join('bones'), []
    for b in range(motion.shape[1]):
        on = verts[((bones == b) & (join('weights') > .2)).any(1)]
        middle = (on.min(0) + on.max(0)) / 2 if len(on) else np.zeros(3)
        spheres.append([*np.round(middle, 3).tolist(), round(float(np.linalg.norm(on - middle, axis=1).max()), 3) if len(on) else 0])
    # Grip and point of each blade in the open stance, for the smear behind it.
    weapon, hands, edges = model.weapon, [], []
    for edge in model.kit['edges']:
        hands.append(model.held + (edge[0] if edge else 0))
        m = model.rest[hands[-1]]
        edges.append([np.round(m[:3, 3] + m[:3, 0] * far, 4).tolist() for far in edge[1:]] if edge else None)
    output.mkdir(parents=True, exist_ok=True)
    blob = table.tobytes() + faces.astype('<u2').tobytes()
    head = {'vertices': count, 'triangles': len(faces), 'bones': motion.shape[1], 'poses': len(motion), 'spread': spread, 'turns': turns, 'places': places,
            'hands': hands, 'edges': edges, 'spheres': spheres, 'joints': joints(model), 'clips': clips}
    if rig:
        # A skin only needs the vertices, faces and bounds of its own sculpture.
        head = {key: head[key] for key in ('vertices', 'triangles', 'spread', 'spheres')}
        head['rig'] = rig
    else:
        blob += poses.tobytes()
    if pieces is not None:
        head['pieces'] = pieces
        head['details'] = details
        head['names'] = model.names
        head['rest'] = [m[:3].round(6).tolist() for m in model.rest]
        head['nets'] = [[name, net.first, net.size] for (name, _), net in model.nets.items()]
    (output / f'{weapon}.bin').write_bytes(blob)
    (output / f'{weapon}.json').write_text(json.dumps(head, separators=(',', ':')) + '\n')
    print('WROTE', weapon, len(blob), 'bytes', flush=True)


def main(args):
    with tempfile.TemporaryDirectory(prefix='ash-live-') as stage:
        for fighter in args.fighters:
            base = [BLENDER, '--background', '--factory-startup', '--python-exit-code', '1', '--python', __file__, '--', fighter, '--output', str(args.output.resolve()), '--stage', stage]
            base += ['--mesh'] if args.mesh else []
            logs = [Path(stage, f'{share}.log') for share in range(1 if args.mesh else WORKERS)]
            workers = [subprocess.Popen([*base, '--share', str(share)], stdout=log.open('w'), stderr=subprocess.STDOUT) for share, log in enumerate(logs)]
            while any(worker.poll() is None for worker in workers) and not any(worker.poll() for worker in workers):
                time.sleep(.3)
            for worker, log in zip(workers, logs):
                if worker.poll():
                    for other in workers:
                        other.kill()
                    raise SystemExit(log.read_text()[-3000:])
                print(*(line for line in log.read_text().splitlines() if line.startswith(('MODEL', 'MOVED', 'WROTE', 'DONE'))), sep='\n', flush=True)


if __name__ == '__main__':
    inside = '--' in sys.argv
    args = options(sys.argv[sys.argv.index('--') + 1:] if inside else sys.argv[1:])
    if inside:
        make(args.fighters[0], args)
    else:
        main(args)
