"""The other body: a man or a woman made with MPFB (human.py), bent into the same poses for the same armor to grow on."""

from pathlib import Path

import bpy
import numpy as np
import openvdb

import body
from armor import grain, mix
from sdf import Field, Part, cavity, cone, ellipsoid, smax, smin, smoothstep, solid, tube, unit, vec

HERE = Path(__file__).resolve().parent
# How much bigger than life each part is drawn, across the bone. Along it, the rig decides.
BUILD = GIRTH = {'trunk': 1.55, 'arm': 1.42, 'leg': 1.20, 'head': 1.98, 'foot': 1.55}
LIP, BROW, STUBBLE = np.array((.66, .34, .27)), np.array((.20, .11, .08)), np.array((.62, .43, .34))
# How each body is colored: skin against the men's, brow and its thickness, lips, how much beard, iris, and how large the eyes are.
FACES = {'human': {'skin': 1, 'brow': (BROW, .011), 'lips': LIP, 'beard': 1., 'iris': (.20, .13, .09), 'eye': 1., 'chin': .16, 'shade': body.CREASE * .75},
         'woman': {'skin': np.array((1.07, 1.12, 1.18)), 'brow': (np.array((.30, .15, .08)), .0125), 'lips': np.array((.74, .30, .27)), 'beard': 0., 'iris': (.10, .36, .42), 'eye': 1.32, 'chin': .34,
                   'shade': np.array((.56, .27, .21))}}
# Halfway between the two, whose meshes are the same point for point.
FACES['between'] = {k: (FACES['human'][k] + FACES['woman'][k]) / 2 for k in ('lips', 'eye', 'chin', 'shade')} | {'skin': 1, 'brow': (BROW, .012), 'beard': 0., 'iris': (.20, .13, .09)}


class Man:
    """One body at rest, in the sculpture's axes: x forward, y to the left, z up."""

    def __init__(self, name='human'):
        bodies = [dict(np.load(HERE / f'{one}.npz')) for one in (('human', 'woman') if name == 'between' else (name,))]
        d = {k: bodies[0][k] if k in ('faces', 'bones', 'weights') else sum(body[k] for body in bodies) / len(bodies) for k in bodies[0]}
        turn = lambda p: np.stack([-p[:, 1], p[:, 0], p[:, 2]], axis=1).astype(np.float32)
        self.verts, self.faces, self.eyes = turn(d['verts']), d['faces'], turn(d['eyes'])
        self.names = {str(n): i for i, n in enumerate(d['bones'])}
        self.heads, self.tails, self.weights = turn(d['heads']), turn(d['tails']), d['weights']

        self.verts = self.verts + self.relief() * 1.0

    def relief(self):
        """What stands out from the smoothed figure: adding it again deepens every muscle. Head, hands and feet stay as they are."""
        pairs = np.concatenate([self.faces[:, [i, (i + 1) % 4]] for i in range(4)])
        pairs = np.concatenate([pairs, pairs[:, ::-1]])
        count = np.maximum(np.bincount(pairs[:, 0], minlength=len(self.verts)), 1)[:, None]
        smooth = self.verts
        for _ in range(22):
            smooth = np.stack([np.bincount(pairs[:, 0], smooth[pairs[:, 1], i], len(self.verts)) for i in range(3)], axis=1) / count
        ends = [n for n in self.names if n[:4] in ('head', 'hand', 'foot', 'ball', 'neck') or n[:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb')]
        return ((self.verts - smooth) * (1 - np.clip(self.weight(*ends) * 1.5, 0, 1))[:, None]).astype(np.float32)

    def head(self, bone):
        return self.heads[self.names[bone]]

    def weight(self, *bones):
        return sum(self.weights[:, self.names[b]] for b in bones)


man, known = None, {}
FINGERS = [f'{finger}_0{i}' for finger in ('index', 'middle', 'ring', 'pinky', 'thumb') for i in (1, 2, 3)]


def limb(points, source, target, girth):
    """Carry points from a bone at rest to the same bone in the pose. Each bone is (start, end, axes)."""
    (a, b, m), (c, d, n) = source, target
    long = float(np.linalg.norm(d - c) / np.linalg.norm(b - a))
    return c + ((points - a) @ m * vec(girth, girth, long)) @ n.T


def posed(s):
    """Every vertex moved to where the skeleton wants it. Also returns the eyes."""
    v, G = man.verts, GIRTH
    hips = (man.head('thigh_l') + man.head('thigh_r')) / 2
    rise = s.heights[3] / float(man.head('neck_01')[2] - hips[2])
    ahead = vec(1, 0, 0)

    def trunk(points):
        """The trunk bends and twists along the rig's spine instead of folding at three joints."""
        rel = points - hips
        h = np.clip(rel[:, 2] * rise, -.45, 1.30)
        steps = np.linspace(-.45, 1.30, 72)
        frames = np.stack([s.axes(q) for q in steps])
        middle = np.stack([s.on_spine(max(q, 0)) + min(q, 0) * s.pelvis[:, 2] for q in steps])
        i = np.clip(((h - steps[0]) / (steps[1] - steps[0])).astype(int), 0, len(steps) - 2)
        t = ((h - steps[i]) / (steps[1] - steps[0]))[:, None]
        at = middle[i] * (1 - t) + middle[i + 1] * t
        m = frames[i] * (1 - t[:, :, None]) + frames[i + 1] * t[:, :, None]
        return at + m[:, :, 0] * (rel[:, :1] - .012) * G['trunk'] + m[:, :, 1] * rel[:, 1:2] * G['trunk']

    core = trunk(v)
    out = core * man.weight('Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03')[:, None]

    skull = s.j['head'] - s.head[:, 2] * .055
    source = vec(0, 0, man.eyes[:, 2].mean() - .0013) + vec(man.eyes[:, 0].mean() - .095, 0, 0)
    face = lambda points: skull + ((points - source) * G['head']) @ s.head.T
    out += face(v) * man.weight('head')[:, None]
    # The neck runs from one to the other.
    out += (core * .5 + face(v) * .5) * man.weight('neck_01')[:, None]

    for tag, side in (('L', 1), ('R', -1)):
        t = tag.lower()
        S, E, H = (s.j[k + tag] for k in ('shoulder', 'elbow', 'hand'))
        s0, e0, h0 = man.head('upperarm_' + t), man.head('lowerarm_' + t), man.head('hand_' + t)
        shift = S - trunk(s0[None])[0]
        girdle = np.clip(np.abs(v[:, 1]) / abs(float(s0[1])), 0, 1)[:, None] ** 1.5
        out += (core + shift * girdle) * man.weight('clavicle_' + t)[:, None]
        fold = unit(H - E) + unit(S - E)
        if np.linalg.norm(fold) < .25:
            fold = fold + vec(.4, 0, .3)
        up = body.limb_axes(S, E, fold)
        out += limb(v, (s0, e0, body.limb_axes(s0, e0, ahead)), (S, E, up), G['arm']) * man.weight('upperarm_' + t)[:, None]
        wrist = H - unit(H - E) * .10
        low = ((e0, h0, body.limb_axes(e0, h0, ahead)), (E, wrist, body.hinged(E, wrist, up)))
        out += limb(v, *low, G['arm']) * man.weight('lowerarm_' + t)[:, None]
        # In the creator's empty-handed stance the fingers hang past the wrist.
        fingers = v if G.get('relaxed') else h0 + (v - h0) * .25
        hand = limb(fingers, *low, G['arm'])
        out += hand * man.weight('hand_' + t, *(f'{f}_{t}' for f in FINGERS))[:, None]

        T, K, F = (s.j[k + tag] for k in ('hip', 'knee', 'foot'))
        A = F + vec(0, 0, .115)
        t0, k0, a0 = man.head('thigh_' + t), man.head('calf_' + t), man.head('foot_' + t)
        bend = -(unit(A - K) + unit(T - K)) + s.pelvis[:, 0] * .6
        thigh = body.limb_axes(T, K, bend)
        out += limb(v, (t0, k0, body.limb_axes(t0, k0, ahead)), (T, K, thigh), G['leg']) * man.weight('thigh_' + t)[:, None]
        calf = body.hinged(K, A, thigh)
        out += limb(v, (k0, a0, body.limb_axes(k0, a0, ahead)), (K, A, calf), G['leg']) * man.weight('calf_' + t)[:, None]
        m = body.foot_frame(s, side, F, A, calf)
        # A foot that hangs loose turns about its ankle, not about the sand under it.
        F = A - m[:, 2] * .115 if s.limp[0] else F
        s.feet[side], s.shins[side] = (F, m), calf
        toes = unit((man.tails[man.names['ball_' + t]] - a0) * vec(1, 1, 0))
        flat = np.stack([toes, np.cross(body.UP, toes), body.UP], axis=1)
        out += (F + ((v - vec(a0[0], a0[1], 0)) @ flat * vec(G['foot'], G['foot'], G['foot'])) @ m.T) * man.weight('foot_' + t, 'ball_' + t)[:, None]
    return out.astype(np.float32), face(man.eyes)


def rounded(verts, faces):
    """One step of subdivision, by Blender."""
    mesh = bpy.data.meshes.new('Man')
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('Man', mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.modifiers.new('Rounder', 'SUBSURF').levels = 1
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    fine = done.to_mesh()
    v = np.empty(len(fine.vertices) * 3, np.float32)
    n = np.empty_like(v)
    f = np.empty(len(fine.loops), np.int32)
    fine.vertices.foreach_get('co', v)
    fine.vertices.foreach_get('normal', n)
    fine.loops.foreach_get('vertex_index', f)
    done.to_mesh_clear()
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    return v.reshape(-1, 3), n.reshape(-1, 3), f.reshape(-1, 4)


def field_of(verts, faces, low, high, step):
    """Distances to a closed mesh, exact near the skin, which is all the armor asks about."""
    f = Field(low, high, step)
    reach = .13 / step
    grid = openvdb.FloatGrid.createLevelSetFromPolygons((verts - f.low) / step, quads=faces.astype(np.uint32), halfWidth=reach)
    grid.copyToArray(f.d)
    f.d *= step
    return f


def stand(joints, board=(0, 0), both=False, girth=None, grip=None, limp=(0, 1)):
    """The body bent into a pose. `girth` is an outfit's build, and says whose body it is. The only part of a sculpture that needs Blender's own scene, so it stays on its main thread."""
    global man, GIRTH
    GIRTH = {**BUILD, **(girth or {})}
    who = GIRTH.get('body', 'human')
    man = known[who] = known.get(who) or Man(who)
    twin = 'twin' in GIRTH
    s = body.Skeleton(joints, board, both or twin, FACES[who]['chin'])
    s.grip, s.limp, s.face, s.legs = grip, limp, {**FACES[who], **GIRTH.get('face', {})}, GIRTH['leg']
    if twin:
        # A blade in the left hand too: it lies where a shield's upright would, its edge where the shield looks.
        s.both, off = False, unit(s.j['off'])
        edge = unit(s.j['offSide'] - off * float(s.j['offSide'] @ off))
        s.board = np.stack([edge, off, np.cross(edge, off)], axis=1)
    verts, s.eyes = posed(s)
    s.man = rounded(verts, man.faces)
    return s


def sculpt(s, step=.012):
    """The same fields body.sculpt gives, measured from the man instead."""
    points = np.array([k for name, k in s.j.items() if name not in ('aim', 'side', 'off', 'offSide', 'look')])
    low, high = points.min(0) - .42, points.max(0) + .42
    low[2] = min(low[2], -.06)
    whole = field_of(s.man[0], s.man[2], low, high, step)
    fields = {'man': whole}
    x, y, z = whole.axes()

    def near(shape):
        return shape[2](x, y, z)

    # Armor for one limb must not find another: each region is the man inside a generous sleeve.
    sleeves, thick = {}, max(1, s.legs / 1.24)
    for tag in 'LR':
        S, E, H = (s.j[k + tag] for k in ('shoulder', 'elbow', 'hand'))
        T, K, F = (s.j[k + tag] for k in ('hip', 'knee', 'foot'))
        sleeves['arm' + tag] = near(tube([S + unit(S - E) * .02, E, H], [.21, .17, .13]))
        toe = s.feet[1 if tag == 'L' else -1][0] + s.feet[1 if tag == 'L' else -1][1] @ vec(.24, 0, .05)
        sleeves['leg' + tag] = np.minimum(near(tube([T, K, F + vec(0, 0, .10)], [.25 * thick, .19 * thick, .17 * thick])), near(cone(F + vec(0, 0, .08), toe, .17, .15)))
    for name, sleeve in sleeves.items():
        fields[name] = whole.copy()
        fields[name].d = smax(whole.d, sleeve.astype(np.float32), .02)
    arms = np.minimum(sleeves['armL'], sleeves['armR'])
    middle = near(tube(s.spine[:4], [.40, .40, .46, .30]))
    trunk = whole.copy()
    trunk.d = smax(smax(whole.d, -(arms + .06), .03), middle, .03).astype(np.float32)
    fields['trunk'] = trunk
    waist = whole.copy()
    waist.d = smax(whole.d, -(arms + .06), .03).astype(np.float32)
    fields['waist'] = waist
    fists = Field(low, high, step)
    body.fist(fists, s, 1)
    body.fist(fists, s, -1)
    fields['fists'] = fists
    fields['body'] = whole.copy()
    fields['body'].d = smin(whole.d, fists.d, .02)
    return s, fields


def skin(s, fields, clad=None, details=None):
    """The man's own surface, not a remeshed one, so the face keeps its features. `clad` is the cloth that covers all of him but
    head and hands, for one so armored that no skin should show in the gaps, or a function that colors what is covered."""
    verts, normals, faces = s.man
    whole = fields['body']
    head = (verts - s.j['head']) @ s.head
    on_head = np.abs(head[:, 1]) + np.abs(head[:, 0]) * .4 < .42
    on_head &= (head[:, 2] > -.36)
    eyes = (s.eyes - s.j['head']) @ s.head

    def paint(v, n, open_, face=False):
        color = np.clip(body.flesh(s, v, n, open_) * s.face['skin'], 0, 1)
        if not face:
            # Hands in iron are painted like it.
            return s.face['glove'](v, n, open_) if 'glove' in s.face else color
        if callable(clad):
            color = clad(s, fields, v, color)
        elif clad is not None:
            color = np.where((on_head & (head[:, 2] > -.24) & (head[:, 0] > -.02))[:, None], color, mix(np.asarray(clad) * .55, clad, smoothstep(.2, .8, open_)))
        q = head
        front = smoothstep(.05, .14, q[:, 0]) * on_head
        low = eyes[0, 2]
        # Brows, the shade round the eyes, stubble on the jaw and a mouth.
        for eye in eyes:
            d = np.hypot((q[:, 1] - eye[1]) / .040, (q[:, 2] - low - .042 - np.abs(q[:, 1]) * .22) / s.face['brow'][1])
            brow = smoothstep(1.15, .75, d) * front
            color = mix(color, s.face['brow'][0], brow)
            if details is not None:
                np.maximum(details, brow, out=details)
            d = np.hypot((q[:, 1] - eye[1]) / .058, (q[:, 2] - low) / .034)
            shade = smoothstep(1.25, .6, d) * front * .75
            color = mix(color, s.face['shade'], shade)
            if details is not None:
                np.maximum(details, shade, out=details)
        jaw = smoothstep(low - .075, low - .125, q[:, 2]) * on_head * smoothstep(-.10, .02, q[:, 0])
        color = mix(color, STUBBLE, jaw * (.55 + .15 * grain(v, 60)) * s.face['beard'])
        lips = np.hypot(q[:, 1] / .048, (q[:, 2] - low + .132) / .014)
        mouth = smoothstep(1.2, .7, lips) * front * .85
        if details is not None:
            np.maximum(details, mouth, out=details)
        return mix(color, s.face['lips'], mouth)

    open_ = np.clip(1 - (1 - cavity(whole, verts, normals, .05)) * 1.7, 0, 1)
    parts = [Part('Body', verts, faces, normals, paint(verts, normals, open_, True), 0, open_),
             solid('Hands', fields['fists'], lambda v, n, o: paint(v, n, o), 0, .05)]
    for eye in s.eyes:
        ball, big = Field(eye - .05, eye + .05, .005), .0235 * s.face['eye']
        ball.add(ellipsoid(eye - s.head[:, 0] * .004, (big, big, big)))

        def white(v, n, o, eye=eye):
            q = (v - eye) @ s.head
            r = np.hypot(q[:, 1], q[:, 2] + .001)
            color = np.where((r < .0125 * s.face['eye'] ** .5)[:, None], s.face['iris'], np.tile((.95, .92, .86), (len(v), 1)))
            return color

        parts.append(solid('Eyeball', ball, white, 0, .05, line=.4))
    return parts
