"""Build the showcase creator's neutral figure and the same figure on the ten weapon rigs, as a man (custom-SET), as a woman (woman-SET)
and with a build between the two (between-SET).
Run from the root with Blender, as for skeleton.py. Pass sets after -- to rebuild just these, `woman-axe` for hers.
"""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import armor
import hanging
import kalypso
import legionary
import live
import person
from sdf import Field, Part, ellipsoid, smoothstep, solid, tube, unit, vec
from studio import Studio

MODELS = HERE.parents[1] / 'idle/public/models'
SETS = ('gladius', 'maul', 'axe', 'blades', 'flail', 'arbalest', 'knight', 'wizard', 'bow', 'fists')
BUILD = {'trunk': 1.47, 'arm': 1.39, 'leg': 1.32, 'head': 1.96, 'foot': 1.55,
         'face': {'skin': np.array((.86, .79, .75)), 'beard': .16, 'brow': (np.array((.15, .08, .045)), .014),
                  'iris': (.29, .22, .09), 'chin': .12}}
# The woman of person.py, as broad as the same joints ask for. Her skin is painted like his, as the page tints both by the same tones.
SHE = {'body': 'woman', 'trunk': 1.55, 'arm': 1.48, 'leg': 1.42, 'head': 1.90, 'foot': 1.58,
       'face': {'skin': BUILD['face']['skin'], 'brow': (np.array((.20, .11, .065)), .018), 'lips': np.array((.62, .27, .22)), 'iris': (.20, .27, .15)}}


THEY = {'body': 'between', 'trunk': 1.51, 'arm': 1.43, 'leg': 1.37, 'head': 1.93, 'foot': 1.56,
        'face': {'skin': BUILD['face']['skin'], 'brow': (np.array((.18, .10, .06)), .018), 'iris': (.25, .24, .12)}}
BUILDS = {'custom': BUILD, 'woman': SHE, 'between': THEY}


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


def binding(s, fields):
    """Linen wound round the chest. It belongs to a body like the rag, under whatever else is worn."""
    c = s.trunk(.60)
    up, across = armor.along(c, s.axes(.60)[:, 2]), armor.along(c, s.axes(.60)[:, 1])
    turn = lambda v: up(*v.T) * 52 + across(*v.T) * 5 * np.sign(armor.along(c, s.axes(.60)[:, 0])(*v.T))
    # Nothing of it goes down an arm.
    arms = [tube([s.j['shoulder' + k] + unit(s.j['elbow' + k] - s.j['shoulder' + k]) * .07, s.j['elbow' + k], s.j['hand' + k]], .175)[2] for k in 'LR']
    off = lambda x, y, z: np.maximum(np.abs(across(x, y, z)) - .34, -np.minimum(arms[0](x, y, z), arms[1](x, y, z)))
    f = armor.shell(fields['waist'], c, .58, .026, lambda x, y, z: np.maximum(np.abs(up(x, y, z) - .020) - .178, off(x, y, z)))

    def linen(v, n, o):
        fold = np.sin(turn(v))
        color = armor.mix((.77, .63, .45), (.34, .23, .16), smoothstep(.1, 1, fold) * .55 + smoothstep(.6, .15, o) * .4)
        return armor.mix(color, (.86, .72, .52), smoothstep(-.6, -1, fold) * .5)

    return solid('Binding', f, linen, 0, .035)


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


def hair(s):
    """A cropped cap, swept-back locks and a plait tied at the nape, all built in head space."""
    origin, axes = s.j['head'], s.head
    fitted = lambda part: part.moved(axes, origin)
    dark, middle, pale = (np.full(3, value) for value in (.23, .62, .96))

    def cap(short):
        f = Field((-.32, -.28, -.32), (.30, .28, .34), .007)
        f.add(ellipsoid((-.029, 0, .035), (.218, .180, .227) if short else (.235, .195, .246)))
        # A low taper behind the ears and a hairline that clears the brows.
        x, y, z = f.axes()
        line = -.115 + .19 * smoothstep(-.13, .13, x) + .035 * smoothstep(.065, .14, np.abs(y))
        line -= .082 * smoothstep(.12, .17, np.abs(y)) * smoothstep(.035, .09, x)
        line += .016 * np.cos(y * 36) * smoothstep(.10, .17, x)
        f.d = np.maximum(f.d, line - z).astype(np.float32)
        if short:
            f.d += (.009 * np.sin(x * 108 + z * 92) * np.sin(y * 112 - z * 83)).astype(np.float32)
        else:
            hanging.combed(f, (0, 0, -.10), ridges=24, deep=.008)

        def paint(v, n, o):
            wave = armor.grain(v, 42) if short else np.sin(np.arctan2(v[:, 1], v[:, 2] + .10) * 24)
            shine = .16 * np.sin(v[:, 0] * 31 + v[:, 2] * 19) + .10 * armor.grain(v, 32)
            sheen = np.clip(.48 + .27 * wave + .12 * n[:, 2] + .12 * (o - .7) + shine, 0, 1)
            return armor.mix(dark, pale, sheen)

        return fitted(solid('Hair', f, paint, 0, .05, line=.72))

    root = vec(-.225, 0, -.045)
    bun = Field((-.48, -.19, -.22), (-.12, .19, .23), .007)
    bun.add(ellipsoid((-.29, 0, .015), (.113, .132, .128)))
    bun.add(tube([root, vec(-.255, 0, .02)], .077), .02)
    hanging.combed(bun, (-.29, 0, .015), ridges=12, deep=.009)
    knot = solid('Hair knot', bun, armor.worn(middle, dark, pale), 0, .05)
    path = [root, vec(-.305, 0, -.135), vec(-.36, 0, -.29), vec(-.385, 0, -.46),
            vec(-.385, .024, -.61), vec(-.38, .06, -.74)]
    braid = hanging.plait('Braid', path, .082, vec(-1, 0, .4), (dark, middle, pale), thin=.53)
    return {'cropped': [cap(True)], 'swept': [cap(False)], 'tied': [fitted(knot)], 'braided': [fitted(braid)]}


def bind_braid(model, number):
    """The root moves with the head. Lower strands trail down the back on the upper spine."""
    s = model.s
    part = model.parts[number]
    down = -((part.verts - s.j['head']) @ s.head[:, 2])
    back = smoothstep(.16, .64, down)
    weights = np.zeros((len(down), model.bones))
    weights[:, model.names.index('head')] = 1 - back
    weights[:, model.names.index('spine8')] = back * .64
    weights[:, model.names.index('spine7')] = back * .36
    for (name, _), net in model.nets.items():
        if name in ('Braid', 'Dreads'):
            # Take only the small swing of the last strands, leaving the plait behind the neck.
            swing = back * .12
            weights *= 1 - swing[:, None]
            weights[:, net.first + net.size - 1] = swing
    model.hung[number] = SimpleNamespace(first=0, weights=weights)


def armed(weapon, build):
    """Keep the original rest frame, held pieces and nets. Shape the new person on those joints."""
    model = live.Model(weapon).bare()
    s = model.s
    person.GIRTH, who = {**person.BUILD, **build}, build.get('body', 'human')
    model.man = person.man = person.known[who] = person.known.get(who) or person.Man(who)
    s.face = {**person.FACES[who], **build['face']}
    s.legs = build['leg']
    verts, s.eyes = person.posed(s)
    s.man = person.rounded(verts, model.man.faces)
    return model


def bind_rag(model, cloth, number):
    """Read the weights of the closest waist threads, including the archer's split skirt."""
    nets = [net for (name, _), net in model.nets.items() if name == 'Loincloth']
    mapped = None
    if nets:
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
    anchor = np.zeros((len(cloth.verts), model.bones))
    anchor[:, 2] = 1 - thigh
    anchor[:, model.names.index('thighL')] = thigh * left
    anchor[:, model.names.index('thighR')] = thigh * (1 - left)
    # Whoever wears mail or breeches has no such threads: there the wrap goes with hips and thighs alone.
    if mapped is not None:
        anchor = armor.mix(anchor, mapped, smoothstep(-.05, -.36, height) * .44)
    model.hung[number] = SimpleNamespace(first=0, weights=anchor)


def build(weapon, who='custom'):
    model = armed(weapon, BUILDS[who]) if weapon else neutral()
    s, fields = person.sculpt(model.s)
    detail = np.zeros(len(s.man[0]))
    skin = person.skin(s, fields, details=detail)
    if not weapon:
        skin = [p for p in skin if p.name != 'Hands']
    rag = [*wrap(s, fields), *([binding(s, fields)] if who != 'custom' else [])]
    groups = {'weapon': getattr(model, 'parts', []), 'skin': skin, 'rag': rag, **wardrobe(s, fields), **hair(s)}
    model.parts = [part for group in groups.values() for part in group]
    if weapon:
        bind_rag(model, rag[0], len(groups['weapon']) + len(skin))
    bind_braid(model, len(model.parts) - 1)
    # Removable clothes must never leave a shadow on the bare figure.
    layers = ['body' if group in ('skin', 'rag') else group for group, parts in groups.items() for _ in parts]
    light = live.lightened(model, layers)
    pieces, first, details = [], 0, []
    for group, parts in groups.items():
        for part in parts:
            one = light[len(pieces)]
            if part.name == 'Body':
                mask = np.round(detail[one['near']] * 255).astype(int)
                details = [[first + int(i), int(mask[i])] for i in np.flatnonzero(mask)]
            pieces.append([group, part.name, first, len(one['verts']), len(one['faces'])])
            first += len(one['verts'])
    model.weapon = f'{who}-{weapon}' if weapon else 'custom'
    if weapon:
        rig = json.loads((MODELS / f'{weapon}.json').read_text())
        assert model.bones == rig['bones']
        motion = np.tile(np.eye(4)[:3], (1, model.bones, 1, 1))
        live.write(model, MODELS, light, motion, {}, rig=weapon, pieces=pieces, details=details)
    else:
        motion = np.tile(np.eye(4)[:3], (1, model.bones, 1, 1))
        clips = {'idle': {'first': 0, 'count': 1, 'loop': True, 'marks': [[0, 0, 0, 2.75]], 'wakes': [[False, False]]}}
        live.write(model, MODELS, light, motion, clips, pieces=pieces, details=details)


if __name__ == '__main__':
    Studio(samples=1)
    for name in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ('custom', *SETS, *(f'{who}-{name}' for who in ('woman', 'between') for name in SETS))):
        who, _, weapon = name.rpartition('-')
        build(None if name == 'custom' else weapon, who or 'custom')
