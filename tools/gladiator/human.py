"""Take a man or a woman out of MPFB, the MakeHuman add-on, as plain arrays the gladiators can be built on.

  BLENDER_USER_RESOURCES=$(mktemp -d) /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \\
    --python-exit-code 1 --python tools/gladiator/human.py -- FOLDER_HOLDING_MPFB [woman]

Writes tools/gladiator/human.npz, or woman.npz: the mesh at rest, the bones of MPFB's game rig and how each moves the skin.
MPFB is only needed for this step. It is loaded from its folder, not installed.
"""

import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
# A champion in his prime: all muscle, a little weight on him, heroic proportions.
BUILD = {'gender': 1.0, 'age': .52, 'muscle': 1.0, 'weight': .40, 'proportions': 1.0, 'height': .60, 'cupsize': .5, 'firmness': .5,
         'race': {'asian': 0., 'caucasian': 1., 'african': 0.}}

# MPFB's own shapes on top of that, some pushed past their usual range: he has to read at arena size.
SHAPES = {
    'torso/torso-muscle-pectoral-incr': 1.4, 'torso/torso-muscle-dorsi-incr': 1.3, 'torso/torso-vshape-incr': 1.0, 'stomach/stomach-tone-incr': 1.6,
    **{f'arms/{side}-{part}-incr': amount for side in 'lr' for part, amount in (
        ('upperarm-muscle', 1.3), ('upperarm-shoulder-muscle', 1.3), ('lowerarm-muscle', 1.3))},
    **{f'legs/{side}-{part}-incr': 1.2 for side in 'lr' for part in ('upperleg-muscle', 'lowerleg-muscle')},
    'chin/chin-width-incr': .7, 'chin/chin-prominent-incr': .4, 'head/head-square': .6, 'eyebrows/eyebrows-angle-down': .8, 'eyebrows/eyebrows-trans-down': .5
}

# A shieldmaiden as strong as they are: broad in the shoulder, solid in the leg, a jaw and a brow that read from far off.
SHE = {'gender': 0., 'age': .50, 'muscle': 1.0, 'weight': .46, 'proportions': .85, 'height': .60, 'cupsize': .34, 'firmness': .9,
       'race': {'asian': 0., 'caucasian': 1., 'african': 0.}}
HERS = {
    'torso/torso-muscle-dorsi-incr': .9, 'torso/torso-vshape-incr': .7, 'torso/measure-shoulder-dist-incr': .8, 'stomach/stomach-tone-incr': 1.2,
    **{f'arms/{side}-{part}-incr': amount for side in 'lr' for part, amount in (
        ('upperarm-muscle', 1.1), ('upperarm-shoulder-muscle', 1.1), ('lowerarm-muscle', 1.1))},
    **{f'legs/{side}-{part}-incr': 1.1 for side in 'lr' for part in ('upperleg-muscle', 'lowerleg-muscle')},
    **{f'eyes/{side}-eye-scale-incr': .7 for side in 'lr'}, **{f'cheek/{side}-cheek-bones-incr': .7 for side in 'lr'},
    'chin/chin-width-incr': .35, 'chin/chin-bones-incr': .5, 'eyebrows/eyebrows-angle-down': .7, 'mouth/mouth-lowerlip-volume-incr': .5
}
PEOPLE = {'human': (BUILD, SHAPES), 'woman': (SHE, HERS)}


def load(folder):
    sys.path.insert(0, str(Path(folder).resolve()))
    sys.dont_write_bytecode = True
    entry = bpy.context.preferences.addons.new()
    entry.module = 'mpfb'
    # MPFB 2.0.5 is from 2024 and some of its sidebar panels no longer register. Nothing here needs a panel.
    register = bpy.utils.register_class

    def tolerant(kind):
        try:
            register(kind)
        except RuntimeError:
            if not issubclass(kind, bpy.types.Panel):
                raise

    bpy.utils.register_class = tolerant
    import mpfb
    mpfb.register()
    bpy.utils.register_class = register
    from mpfb.services.humanservice import HumanService
    from mpfb.services.targetservice import TargetService
    return HumanService, TargetService


def extract(folder, who='human'):
    build, shapes = PEOPLE[who]
    humans, targets = load(folder)
    man = humans.create_human(macro_detail_dict=build, scale=.1)
    for name, amount in shapes.items():
        key = targets.load_target(man, str(Path(folder) / 'mpfb/data/targets' / f'{name}.target.gz'), weight=0)
        key.slider_max = 2
        key.value = amount
    rig = humans.add_builtin_rig(man, 'game_engine')
    count = len(man.data.vertices)
    # The figure as shaped: every target mixed in, before any pose.
    mix = man.shape_key_add(name='shaped', from_mix=True)
    verts = np.empty(count * 3, np.float32)
    mix.data.foreach_get('co', verts)
    verts = verts.reshape(-1, 3)
    groups = {g.index: g.name for g in man.vertex_groups}
    bones = [b for b in rig.data.bones if b.use_deform or b.name in groups.values()]
    index = {b.name: i for i, b in enumerate(bones)}
    weights = np.zeros((count, len(bones)), np.float32)
    body = np.zeros(count, bool)
    for v in man.data.vertices:
        for g in v.groups:
            name = groups[g.group]
            if name in index:
                weights[v.index, index[name]] = g.weight
            elif name == 'body' and g.weight > .5:
                body[v.index] = True
    # Joints and clothing helpers share the mesh; only the man himself is kept.
    faces = np.array([[*p.vertices, p.vertices[-1]][:4] for p in man.data.polygons if all(body[i] for i in p.vertices)], np.int32)
    keep = np.unique(faces)
    place = np.full(count, -1, np.int32)
    place[keep] = np.arange(len(keep))
    total = weights[keep].sum(1, keepdims=True)
    eyes = []
    for side in 'lr':
        marks = [v.index for v in man.data.vertices if any(groups[g.group] == f'joint-{side}-eye' for g in v.groups)]
        eyes.append(verts[marks].mean(0))
    print('HUMAN', len(keep), 'vertices', len(faces), 'faces', verts[keep].min(0), verts[keep].max(0), 'unweighted', int((total[:, 0] < .01).sum()))
    print('BONES', [b.name for b in bones])
    np.savez_compressed(HERE / f'{who}.npz', verts=verts[keep], faces=place[faces], weights=weights[keep] / np.maximum(total, 1e-6),
                        eyes=np.array(eyes, np.float32), bones=np.array([b.name for b in bones]), heads=np.array([b.head_local for b in bones], np.float32), tails=np.array([b.tail_local for b in bones], np.float32))


if __name__ == '__main__':
    extract(*sys.argv[sys.argv.index('--') + 1:])
