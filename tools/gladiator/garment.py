"""Bake a garment: a file of its own for each of the creator's three bodies, garment-NAME-BODY in idle/public/models/. It is made once, on the sword's rig,
and the page moves it into the pose of any other (live-garment.js), so a new weapon needs no new clothes and a new garment no other pack.
Run from the root with Blender, as for creator.py. Without a body after the name all three are made, half a minute each:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/gladiator/garment.py -- plate plate-woman

What garment NAME is stands in garment_NAME.py, which offers
  TAKES   what of the creator's own is not drawn with it: clothes by their group, torso, arms, feet, head, or anything by the name of its piece
  BUDGET  triangles by the name of a piece, 5,000 in all
  UNDER   what of the body lies under it, as bands of bones (below). There it is drawn in `UNDER_PAINT` and a little thinner, so no skin comes through
  BRIGHT  how bright its metal is painted, 0 to 1: the page colors what is metal by the tier of the item
  parts(s, fields)  its pieces as (where it is worn, Part, what it hangs on). That is `trunk`, for what bends with the spine alone, `skin`, for what goes
          with the body under it, or the name of the bone, or how much hangs on each of several bones
"""
import importlib
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import creator
import live
import person
from sdf import Part
from studio import Studio

RIG = 'gladius'
BODIES = tuple(creator.BUILDS)
# Over how many bones of the spine what hangs on the trunk is spread, and the one above which a chest does not bend at all.
STIFF, CHEST = 1.6, 6


def outside(part, source, deep=.004):
    """The piece without the side that lies on the body, which nobody sees: half its triangles."""
    far = source.sample(part.verts)
    faces = part.faces[(far[part.faces] > deep).any(1)]
    used = np.unique(faces)
    index = np.zeros(len(part.verts), int)
    index[used] = np.arange(len(used))
    return Part(part.name, part.verts[used], index[faces], part.normals[used], part.paint[used], part.metal[used], part.cavity[used], part.glow[used], part.line)


def hung(model, parts):
    """The weights of every vertex on the bones of the body."""
    s, names = model.s, model.names
    fine, _, _ = person.rounded(model.man.verts, model.man.faces)
    index, share = live.near(fine, model.man.verts, 3)
    skin = (live.body_weights(model.man, s, names)[index] * share[:, :, None]).sum(1)
    for part, on in parts:
        weights = np.zeros((len(part.verts), model.bones))
        if on in ('trunk', 'skin'):
            index, share = live.near(part.verts, s.man[0], 8)
            found = (skin[index] * share[:, :, None]).sum(1)
            if on == 'trunk':
                # Hard things bend less than a back does: each place goes with the bones round it too.
                found[:, CHEST] += found[:, CHEST + 1:live.SPINE].sum(1)
                found[:, CHEST + 1:live.SPINE] = 0
                near = np.exp(-(np.subtract.outer(np.arange(live.SPINE), np.arange(live.SPINE)) / STIFF) ** 2 / 2)
                found[:, :live.SPINE] = (found[:, :live.SPINE] + 1e-6) @ (near / near.sum(1, keepdims=True))
                found[:, live.SPINE:] = 0
            weights[:, :len(names)] = found / found.sum(1, keepdims=True)
        else:
            for bone, much in ({on: 1} if isinstance(on, str) else on).items():
                weights[:, names.index(bone)] = much
        yield SimpleNamespace(first=0, weights=weights)


def bake(name, who):
    shape = importlib.import_module(f'garment_{name}')
    model = creator.armed(RIG, creator.BUILDS[who])
    s, fields = person.sculpt(model.s)
    worn = shape.parts(s, fields)
    # The body is only there to throw its shadow on them.
    model.parts = [*(part for _, part, _ in worn), *person.skin(s, fields)]
    model.stiff, model.hung = {}, dict(enumerate(hung(model, [(part, on) for _, part, on in worn])))
    live.BUDGET.update(shape.BUDGET)
    light = live.lightened(model, ['worn'] * len(model.parts))[:len(worn)]
    pieces, first = [], 0
    for (slot, part, _), one in zip(worn, light):
        pieces.append([slot, part.name, first, len(one['verts']), len(one['faces'])])
        first += len(one['verts'])
    model.weapon = f'garment-{name}-{who}'
    live.write(model, creator.MODELS, light, np.tile(np.eye(4)[:3], (1, model.bones, 1, 1)), {}, rig=RIG, pieces=pieces, details=[])
    # Of the pose it was made in the page needs the bones of the body alone.
    file = creator.MODELS / f'{model.weapon}.json'
    head, count = json.loads(file.read_text()), len(model.names)
    head = {**{key: head[key] for key in ('vertices', 'triangles', 'spread', 'pieces', 'names')}, 'rest': head['rest'][:count], 'takes': list(shape.TAKES),
            'bright': round(shape.BRIGHT * 255), 'under': {'paint': [round(v * 255) for v in shape.UNDER_PAINT], 'bands': shape.UNDER}}
    file.write_text(json.dumps(head, separators=(',', ':')) + '\n')
    print('GARMENT', model.weapon, head['vertices'], 'vertices', head['triangles'], 'triangles', *(f'{piece[1]} {piece[4]}' for piece in pieces), flush=True)


if __name__ == '__main__':
    Studio(samples=1)
    for asked in sys.argv[sys.argv.index('--') + 1:]:
        name, _, body = asked.partition('-')
        for who in (body,) if body else BODIES:
            bake(name, who)
