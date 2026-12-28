"""One of the showcase's fighters as a real 3D model: a single light mesh on bones, and all his clips as motion of those bones.

Run from the repository root (about three minutes a fighter on an M1, shared by three Blenders; with --mesh, 15 seconds):
  python3 tools/gladiator/live.py gladius blades
Writes FIGHTER.json and FIGHTER.bin to idle/public/models/. The sculpture is made once, in an open stance. Body and armor
follow the skeleton person.py bends the man by. Cloth, plume and hair are shaped again for every pose by the code that
shapes them for the pictures, and the bones they hang on are fitted to that.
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
SHARE, LEAST = .10, 240
SLIM = .035
HEAD = ('Helmet bowl', 'Brim', 'Visor', 'Crest box', 'Shade', 'Eye', 'Eyeball', 'Hair')
SWORD, BOARD = ('Blade', 'Guard and pommel', 'Grip', 'Cross'), ('Shield face', 'Shield back', 'Shield rim', 'Boss', 'Grip bar', 'Dagger', 'Serpent', 'Dagger grip')
# Hard little pieces that must not bend, and those that lie on the trunk whatever the legs do.
STIFF = ('Buckle', 'Obol', 'Medallion', 'Knot', 'Knee plate', 'Greave')
TRUNK = ('Belt', 'Buckle', 'Baldric', 'Obol', 'Top', 'Leather', 'Sash strap', 'Medallion', 'Sash wound', 'Belt rope', 'Knot')
# Cloth is a net of rows and columns: how many threads across, whether it goes all round, and how many bones by how many carry it.
CLOTH = {'Loincloth': (None, True, 12, 4), 'Skirt teal': (27, False, 2, 4), 'Skirt orange': (31, False, 3, 2),
         'sash': (11, False, 1, 6), 'sashSmall': (11, False, 1, 5), 'sashTeal': (11, False, 1, 5)}


def options(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('fighters', nargs='+', choices=['gladius', 'blades'])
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
        if name[:4] not in ('foot', 'knee') and name not in ('aim', 'side', 'off', 'offSide', 'look'):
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
    return pose


# ---- Bones ----

def affine(axes, origin):
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = axes, origin
    return m


def skeleton(s, man):
    """Where each bone is in a pose, as person.posed() bends the body."""
    from body import frame, limb_axes, UP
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
        out['upper' + tag], out['lower' + tag] = affine(long(up, S, E), S), affine(long(limb_axes(E, H, up[:, 0]), E, H), E)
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


def in_hands(s, pose, weapon):
    """The sword, and what the left hand holds: shield or dagger. Whether each lies on the sand by itself."""
    import gear
    grip, axes = gear.held(s, pose)
    if weapon == 'gladius':
        return (affine(axes, grip), bool(pose.get('placed'))), (affine(s.board, s.j['handL'] - s.board[:, 0] * .05), False)
    fallen = pose.get('dagger')
    if fallen:
        at, turned = gear.held(s, {'placed': fallen})
        return (affine(axes, grip), bool(pose.get('placed'))), (affine(turned, at), True)
    return (affine(axes, grip), bool(pose.get('placed'))), (affine(np.stack([s.board[:, 1], s.board[:, 0], -s.board[:, 2]], axis=1), s.j['handL']), False)


def fallen(pose, solid, board, looks):
    """figure.tumbled(), told as a motion: what it does to all of him, and what it does to his shield besides."""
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

    def __init__(self, name, part, first):
        self.name, self.first = name, first
        count = len(part.verts)
        if name == 'Dreads':
            # Eighteen ropes of 26 rings, three to a strand; each strand has bones of its own.
            ropes, self.columns, self.rows = count // 208, count // 624, 5
            rope = np.repeat(np.arange(ropes), 208)
            across, down = (rope // 3).astype(float), np.tile(np.repeat(np.linspace(0, 1, 26), 8), ropes) * np.array((1, .86, .70))[rope % 3]
            around = False
        elif name == 'Pteruges':
            strips, self.columns, self.rows = count // 112, count // 112, 2
            across, down, around = np.repeat(np.arange(strips), 112).astype(float), np.tile(np.repeat(np.linspace(0, 1, 16), 7), strips), False
        elif name == 'Plume':
            # Rows of three locks from brow to nape.
            self.columns, self.rows, around = 6, 2, False
            lock = np.repeat(np.arange(90) // 3, 54) / 29
            across, down = lock * 5, np.tile(np.repeat(np.linspace(0, 1, 9), 6), 90)
        else:
            threads, around, self.columns, self.rows = CLOTH[name]
            threads = threads or {180 * 26: 180, 144 * 24: 144}[count]
            across = np.tile(np.arange(threads), count // threads) / (threads if around else max(1, threads - 1)) * (self.columns if around else self.columns - 1)
            down = np.repeat(np.linspace(0, 1, count // threads), threads)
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
        out = np.tile(np.eye(4), (self.size, 1, 1))
        middle = self.heavy.T @ verts
        for b in range(self.size):
            on = self.heavy[:, b] > 0
            u, _, v = np.linalg.svd(((self.rest[on] - self.middle[b]) * self.heavy[on, b, None]).T @ (verts[on] - middle[b]))
            m = v.T @ np.diag((1, 1, np.sign(np.linalg.det(v.T @ u.T)))) @ u.T
            out[b] = affine(m, middle[b] - m @ self.middle[b])
        return out


def hanging(weapon, s, fields, pose):
    """The cloth, hair and plume of a pose, in the order figure.build() makes them."""
    import gear
    import kalypso
    import legionary
    if weapon == 'gladius':
        plume = gear.plume(min(pose['sway'], 1.1), pose.get('drift', 0)).moved(s.head, s.j['head'] - np.array((0, 0, .02)))
        return [*legionary.kilt(s, fields, (pose['sway'], pose.get('drift', 0), pose.get('swirl', 0))), plume]
    s.fields = fields
    ribbons = [part for name, wide in (('sash', .21), ('sashSmall', .14), ('sashTeal', .13)) for part in kalypso.ribbon(s, fields, name, wide, kalypso.WHITE, None, {'sash': 0., 'sashSmall': 1.3, 'sashTeal': 2.1}[name])]
    return [*kalypso.skirt(s, fields), *ribbons, *kalypso.dreads(s, fields)]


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


def dyed(part):
    from studio import dyed
    return dyed(part)


# ---- Everything together ----

class Model:
    """The sculpture in its open stance, its bones, and the nets of cloth on it."""

    def __init__(self, weapon):
        import figure
        import person
        from studio import Studio
        Studio(samples=1)
        self.weapon = weapon
        self.clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of(process.argv[2]))', str(HERE / 'clips.cjs'), weapon]))
        pose = open_stance(next(clip for clip in self.clips if clip['name'] == 'idle')['poses'][0])
        self.s = s = figure.stand(pose)
        self.parts = [part for part in figure.build(pose, who='human', standing=s) if part.name != 'Wake']
        self.man = person.man
        rest = skeleton(s, self.man)
        self.names = list(rest)
        self.sword, self.board, self.bones = len(rest), len(rest) + 1, len(rest) + 2
        self.rest = [*rest.values(), *(m for m, _ in in_hands(s, pose, weapon))]
        self.nets, seen = [], {}
        for part in self.parts:
            if part.name in CLOTH or part.name in ('Pteruges', 'Plume', 'Dreads'):
                if part.name not in seen:
                    seen[part.name] = Net(part.name, part, self.bones)
                    self.nets.append(seen[part.name])
                    self.bones += seen[part.name].size
        self.hung = seen


def bind(model):
    """For every piece, the first of its bones and the weights of all of them for each vertex."""
    import person
    s, man, names = model.s, model.man, model.names
    # The body's weights, found where its limbs are farthest apart.
    fine, _, _ = person.rounded(man.verts, man.faces)
    index, share = near(fine, man.verts, 3)
    skin = (body_weights(man, s, names)[index] * share[:, :, None]).sum(1)
    legs = [names.index(k + tag) for k in ('thigh', 'calf', 'foot') for tag in 'LR']
    for part in model.parts:
        if part.name in model.hung:
            yield model.hung[part.name].first, model.hung[part.name].weights
            continue
        wide = np.zeros((len(part.verts), len(names) + 2))
        if part.name in HEAD:
            wide[:, names.index('head')] = 1
        elif part.name in SWORD:
            wide[:, model.sword] = 1
        elif part.name in BOARD:
            wide[:, model.board] = 1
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
            if part.name in STIFF:
                found = np.tile(found.mean(0), (len(found), 1))
            wide[:, :len(names)] = found / found.sum(1, keepdims=True)
        yield 0, wide


def slimmed(model, verts, normals):
    """Thighs a little thinner where a skirt hangs over them, or they would come through it in a deep stance."""
    from sdf import smoothstep
    out = verts.copy()
    for tag in 'LR':
        hip, knee = model.s.j['hip' + tag], model.s.j['knee' + tag]
        way = knee - hip
        t = (verts - hip) @ way / float(way @ way)
        close = np.linalg.norm(verts - hip - np.clip(t, 0, 1)[:, None] * way, axis=1) < .27
        out -= normals * (SLIM * close * smoothstep(-.15, .05, t) * (1 - smoothstep(.50, .78, t)))[:, None]
    return out


def lightened(model):
    """Every piece in few triangles, each vertex on at most four bones."""
    s, light, offset = model.s, [], 0
    for number, (part, (first, weights)) in enumerate(zip(model.parts, bind(model))):
        triangles = len(part.faces) * (part.faces.shape[1] - 2)
        verts, faces, own, normals = lighter(part, BUDGET.get(part.name, max(LEAST, int(triangles * SHARE))))
        w = weights[own]
        if part.name in ('Body', 'Hose'):
            verts = slimmed(model, verts, normals)
        top = np.argsort(-w, axis=1)[:, :4]
        value = np.take_along_axis(w, top, 1)
        value, top = (np.pad(a, ((0, 0), (0, 4 - a.shape[1]))) for a in (value, top))
        light.append({'part': part, 'number': number, 'verts': verts, 'faces': faces + offset, 'near': own, 'normals': normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9),
                      'bones': top + first, 'weights': value / value.sum(1, keepdims=True)})
        offset += len(verts)
    # Weapons lie on nobody's skin: what they shade is themselves.
    for held in (False, True):
        pile = [one for one in light if (one['part'].name in (*SWORD, *BOARD)) == held]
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
    names, weapon, parts = model.names, model.weapon, model.parts
    undo = [np.linalg.inv(m) for m in model.rest]
    helmet = [part.verts for part in parts if part.name == 'Helmet bowl']
    carried = np.concatenate([part.verts for part in parts if part.name in BOARD]) if weapon == 'gladius' else None
    out = {}
    for number, pose in enumerate(pose for clip in model.clips for pose in clip['poses']):
        if number % WORKERS != share:
            continue
        s = figure.stand(pose)
        hands = in_hands(s, pose, weapon)
        moves = [m @ back for m, back in zip([*skeleton(s, model.man).values(), *(m for m, _ in hands)], undo)]
        placed = lambda verts, m: verts @ m[:3, :3].T + m[:3, 3]
        solid = [s.man[0], *(placed(v, moves[names.index('head')]) for v in helmet)]
        whole, shed = fallen(pose, solid, None if carried is None else placed(carried, moves[model.board]), s.board[:, 0])
        # What he let go of lies by itself.
        free = {model.sword: hands[0][1], model.board: hands[1][1]}
        moves = [m if free.get(b) else (shed if b == model.board else np.eye(4)) @ whole @ m for b, m in enumerate(moves)]
        _, fields = person.sculpt(s, ROUGH)
        s.cloth = pose.get('cloth')
        shapes = {}
        for part in hanging(weapon, s, fields, pose):
            shapes.setdefault(part.name, part.verts.astype(float))
        for net in model.nets:
            moves += [whole @ m for m in net.fit(shapes[net.name])]
        out[str(number)] = np.array(moves)[:, :3, :]
    return out


def make(weapon, args):
    began, clock = time.time(), lambda: f'{time.time() - began:.0f}s'
    model = Model(weapon)
    light = None
    if args.share == 0:
        light = lightened(model)
        print('MODEL', weapon, 'vertices', sum(len(one['verts']) for one in light), 'triangles', sum(len(one['faces']) for one in light), 'bones', model.bones, clock(), flush=True)
    if args.mesh:
        write(weapon, args.output, light, *kept(args.output, weapon), (model.sword, model.board), model.rest)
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
                              'wakes': [[bool(one.get('wake')), bool(one.get('flick'))] for one in clip['poses']],
                              **{key: clip[key] for key in ('times', 'contact', 'again', 'seconds', 'impact') if key in clip}}
        first += len(clip['poses'])
    write(weapon, args.output, light, np.array([poses[str(i)] for i in range(first)]), told, (model.sword, model.board), model.rest)
    print('DONE', weapon, clock(), flush=True)


def kept(output, weapon):
    """The motion and the clips of the last run."""
    head = json.loads((output / f'{weapon}.json').read_text())
    shape = head['poses'], head['bones'], 3, 4
    motion = np.frombuffer((output / f'{weapon}.bin').read_bytes(), '<i2', offset=head['vertices'] * 28 + head['triangles'] * 6).reshape(shape)
    return motion / 32767 * np.array((head['turns'],) * 3 + (head['places'],)), head['clips']


def write(weapon, output, light, motion, clips, hands, rest):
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
    table['paint'] = byte(np.c_[of('paint'), of('metal')])
    table['surface'] = byte(np.c_[of('cavity'), of('glow'), np.concatenate([dyed(one['part'])[one['near']] for one in light]), each(lambda one: (one['number'] * .37 + .11) % 1)])
    weights = np.round(join('weights') * 255).astype(int)
    weights[:, 0] += 255 - weights.sum(1)
    table['bones'], table['weights'] = join('bones'), weights
    # A number for each of a bone's twelve, a scale for turns and one for places.
    turns, places = float(np.abs(motion[:, :, :, :3]).max()), float(np.abs(motion[:, :, :, 3]).max())
    poses = np.round(motion / np.array((turns, turns, turns, places)) * 32767).astype('<i2')
    # How far what hangs on a bone reaches, to know how large a picture must be.
    bones, spheres = join('bones'), []
    for b in range(motion.shape[1]):
        on = verts[((bones == b) & (join('weights') > .2)).any(1)]
        middle = (on.min(0) + on.max(0)) / 2 if len(on) else np.zeros(3)
        spheres.append([*np.round(middle, 3).tolist(), round(float(np.linalg.norm(on - middle, axis=1).max()), 3) if len(on) else 0])
    # Grip and point of each blade in the open stance, for the smear behind it.
    reach = {'gladius': [1.31, 0], 'blades': [1.14, .68]}[weapon]
    edges = [[np.round(m[:3, 3], 4).tolist(), np.round(m[:3, 3] + m[:3, 0] * far, 4).tolist()] if far else None for m, far in zip([rest[h] for h in hands], reach)]
    output.mkdir(parents=True, exist_ok=True)
    blob = table.tobytes() + faces.astype('<u2').tobytes() + poses.tobytes()
    (output / f'{weapon}.bin').write_bytes(blob)
    head = {'vertices': count, 'triangles': len(faces), 'bones': motion.shape[1], 'poses': len(motion), 'spread': spread, 'turns': turns, 'places': places,
            'hands': list(hands), 'edges': edges, 'spheres': spheres, 'clips': clips}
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
