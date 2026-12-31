"""Build the showcase creator's neutral figure and the same figure on the six weapon rigs.
Run from the root with Blender, as for skeleton.py. Pass a set after -- to rebuild just that one.
"""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import armor
import kalypso
import legionary
import live
import person
from sdf import Part, smoothstep, vec
from studio import Studio

MODELS = HERE.parents[1] / 'idle/public/models'
SETS = ('gladius', 'maul', 'axe', 'blades', 'flail', 'arbalest')
BUILD = {'trunk': 1.47, 'arm': 1.39, 'leg': 1.32, 'head': 1.96, 'foot': 1.55,
         'face': {'skin': np.array((.86, .79, .75)), 'beard': .16, 'brow': (np.array((.15, .08, .045)), .014),
                  'iris': (.29, .22, .09), 'chin': .12}}


def neutral():
    """Stand with the arms loose and the feet slightly staggered, without a shield pose."""
    j = {'waist': (0, 0, 1.55), 'chest': (.025, 0, 2.03), 'neck': (.035, 0, 2.42),
         'head': (.055, 0, 2.75), 'aim': (1, 0, 0)}
    for side, tag in ((-1, 'L'), (1, 'R')):
        j['hip' + tag] = (-.025 * side, .205 * side, 1.42)
        j['knee' + tag] = (.085 - .05 * side, .27 * side, .78)
        j['foot' + tag] = (-.084 * side, .31 * side, 0)
        j['shoulder' + tag] = (.02 * side, .46 * side, 2.12)
        j['elbow' + tag] = (-.075, .64 * side, 1.64)
        j['hand' + tag] = (.085, .65 * side, 1.19)
    s = person.stand(j, both=True, girth={**BUILD, 'relaxed': True})
    rest = live.skeleton(s, person.man)
    kit = {'edges': [], 'hands': [], 'both': 'LR'}
    return SimpleNamespace(s=s, man=person.man, rest=list(rest.values()), names=list(rest), kit=kit,
                           weapon='custom', bones=len(rest), nets={}, hung={}, stiff={})


def wrap(s, fields):
    """Washed linen, torn into uneven points, tied on the left. The front and back overlap the thighs."""
    a = np.linspace(-np.pi, np.pi, 144, endpoint=False)
    torn = .020 * np.sin(17 * a) + .014 * np.sin(29 * a + .6)
    lengths = .33 + .095 * np.cos(a) ** 4 + .04 * np.sin(a + .8) + torn
    points, t, fold = armor.drape(s, fields, a, lengths, .028, rows_=22, top=.105, pleat=.012,
                                  pleats=11, flare=.025, taut=7)
    # Turn the top back on itself, with a folded edge and a double ridge above the hem.
    ridge = .018 * np.sin(t * 14 * np.pi) * smoothstep(.19, .04, t)
    points += (np.cos(a)[:, None] * s.pelvis[:, 0] + np.sin(a)[:, None] * s.pelvis[:, 1])[None] * ridge[:, None, None]
    verts, faces = armor.grid(points, closed=True)
    grain = armor.grain(verts, 25, 4)
    hem = np.repeat(t, len(a))
    crease = fold.ravel() / .012
    color = armor.mix((.34, .23, .16), (.77, .63, .45), smoothstep(-1, .6, crease + grain * .45))
    color = armor.mix(color, (.40, .27, .16), smoothstep(.18, .11, hem) * .55)
    color = armor.mix(color, (.86, .72, .52), smoothstep(.91, 1, hem) * .56)
    cloth = Part('Rag', verts, faces, None, color, 0, .8)
    knot = kalypso.knot(s, fields)[0]
    knot.paint = armor.mix((.31, .19, .12), (.70, .52, .33), knot.cavity)
    return [cloth, knot]


def wardrobe(s, fields):
    """The same fitted pieces on every rig."""
    c = s.trunk(.47)
    up = armor.along(c, s.axes(.47)[:, 2])
    forward = armor.along(c, s.axes(.47)[:, 0])
    across = armor.along(c, s.axes(.47)[:, 1])

    def cut(x, y, z):
        h, f, side = up(x, y, z), forward(x, y, z), np.abs(across(x, y, z))
        neck = h - .24 - side * .97 + f * .55
        armhole = side - .37 + .065 * smoothstep(-.05, .18, h)
        return np.maximum.reduce([-.33 - h, h - .42, armhole, np.minimum(neck, .15 - side)])

    vest = armor.shell(fields['man'], c, (.55, .55, .55), .048, cut)

    def leather(v, n, o):
        color = armor.worn((.44, .17, .095), (.19, .075, .055), (.69, .36, .20))(v, n, o)
        seam = (np.abs(across(*v.T)) < .018) & (forward(*v.T) > 0)
        edge = cut(*v.T) > -.022
        color = armor.mix(color, (.78, .50, .26), (seam | edge) * .76)
        stud = seam & (np.abs((up(*v.T) + .04) % .11 - .055) < .016)
        return armor.mix(color, armor.GOLD, stud * .78)

    top = armor.solid('Leather', vest, leather, 0, .04)
    arms = [armor.bracer(s, fields, tag)[0] for tag in 'LR']
    helmet = [p.moved(s.head * 1.04, s.j['head'] - vec(0, 0, .02))
              for p in legionary.helmet() if p.name in ('Helmet bowl', 'Brim')]
    return {'torso': [top], 'arms': arms, 'feet': armor.sandals(s, fields), 'head': helmet}


def armed(weapon):
    """Keep the original rest frame, held pieces and nets. Shape the new person on those joints."""
    model = live.Model(weapon)
    keep = [i for i, p in enumerate(model.parts) if i in model.stiff or p.name in model.kit.get('bow', ())]
    model.parts = [model.parts[i] for i in keep]
    model.stiff = {n: model.stiff[i] for n, i in enumerate(keep) if i in model.stiff}
    model.hung = {n: model.hung[i] for n, i in enumerate(keep) if i in model.hung}
    s = model.s
    person.GIRTH = {**person.BUILD, **BUILD}
    if 'human' not in person.known:
        person.known['human'] = person.Man()
    model.man = person.man = person.known['human']
    s.face = {**person.FACES['human'], **BUILD['face']}
    s.legs = BUILD['leg']
    verts, s.eyes = person.posed(s)
    s.man = person.rounded(verts, model.man.faces)
    return model


def bind_rag(model, cloth, number):
    """Read the weights of the closest waist threads, including the archer's split skirt."""
    nets = [net for (name, _), net in model.nets.items() if name == 'Loincloth']
    points = np.concatenate([net.rest for net in nets])
    weights = np.zeros((len(points), model.bones))
    start = 0
    for net in nets:
        end = start + len(net.rest)
        weights[start:end, net.first:net.first + net.size] = net.weights
        start = end
    index, share = live.near(cloth.verts, points, 4)
    mapped = (weights[index] * share[:, :, None]).sum(1)
    # A long skirt can swing wide. This short wrap stays with the pelvis at the top
    # and follows each thigh through a lunge, with the loose hem riding the cloth.
    s = model.s
    height = (cloth.verts - s.trunk(.105)) @ s.pelvis[:, 2]
    side = (cloth.verts - s.hips) @ s.pelvis[:, 1]
    thigh = smoothstep(-.09, -.38, height) * .72
    left = smoothstep(-.20, .20, side)
    anchor = np.zeros_like(mapped)
    anchor[:, 2] = 1 - thigh
    anchor[:, model.names.index('thighL')] = thigh * left
    anchor[:, model.names.index('thighR')] = thigh * (1 - left)
    share = smoothstep(-.05, -.36, height) * .44
    mapped = armor.mix(anchor, mapped, share)
    model.hung[number] = SimpleNamespace(first=0, weights=mapped)


def build(weapon):
    model = armed(weapon) if weapon else neutral()
    s, fields = person.sculpt(model.s)
    skin = person.skin(s, fields)
    if not weapon:
        skin = [p for p in skin if p.name != 'Hands']
    rag = wrap(s, fields)
    groups = {'weapon': getattr(model, 'parts', []), 'skin': skin, 'rag': rag, **wardrobe(s, fields)}
    model.parts = [part for group in groups.values() for part in group]
    if weapon:
        bind_rag(model, rag[0], len(groups['weapon']) + len(skin))
    # Removable clothes must never leave a shadow on the bare figure.
    layers = ['body' if group in ('skin', 'rag') else group for group, parts in groups.items() for _ in parts]
    light = live.lightened(model, layers)
    pieces, first = [], 0
    for group, parts in groups.items():
        for part in parts:
            one = light[len(pieces)]
            pieces.append([group, part.name, first, len(one['verts']), len(one['faces'])])
            first += len(one['verts'])
    model.weapon = 'custom-' + weapon if weapon else 'custom'
    if weapon:
        rig = json.loads((MODELS / f'{weapon}.json').read_text())
        assert model.bones == rig['bones']
        motion = np.tile(np.eye(4)[:3], (1, model.bones, 1, 1))
        live.write(model, MODELS, light, motion, {}, rig=weapon, pieces=pieces)
    else:
        motion = np.tile(np.eye(4)[:3], (1, model.bones, 1, 1))
        clips = {'idle': {'first': 0, 'count': 1, 'loop': True, 'marks': [[0, 0, 0, 2.75]], 'wakes': [[False, False]]}}
        live.write(model, MODELS, light, motion, clips, pieces=pieces)


if __name__ == '__main__':
    Studio(samples=1)
    for name in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ('custom', *SETS)):
        build(None if name == 'custom' else name)
