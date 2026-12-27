"""Render the guard large from three sides for the comparison page, and optionally keep the .blend to look round in.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 \\
    --python tools/gladiator/closeup.py [-- --blend FILE.blend]
"""

import json
import math
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy
import numpy as np

import figure
import finish
from studio import Studio

WIDTH, HEIGHT, DENSITY = 1680, 760, 200
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).samples())', str(HERE / 'poses.cjs')]))['clips']
parts = figure.build(clips[0]['poses'][0], .009)
studio = Studio(samples=16)
studio.place(parts)
if '--blend' in args:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[args.index('--blend') + 1]).resolve()), compress=True)

# The temple's dark teal, lighter where he stands.
y, x = np.mgrid[0:HEIGHT, 0:WIDTH]
page = np.zeros((HEIGHT, WIDTH, 3))
glow = sum(np.exp(-(((x - cx) / 330) ** 2 + ((y - 470) / 330) ** 2)) for cx in (290, 840, 1390))[:, :, None]
page += np.array((14, 26, 36)) + np.array((38, 58, 66)) * glow
feet = 632
for cx, facing in ((270, 1.7), (790, 4), (1400, 10.5)):
    angle = facing * math.tau / 16
    shade = np.exp(-(((x - cx) / 170) ** 2 + ((y - feet) / 62) ** 2) * 1.6)[:, :, None]
    page *= 1 - .6 * shade
    box = figure.frame_of(parts, angle)
    image = finish.sprite(studio.shoot(angle, box, DENSITY * 2), DENSITY * 2).astype(float)
    left, top = cx + round(box[0] * DENSITY), feet + round(box[2] * DENSITY)
    h, w = image.shape[:2]
    y0, x0 = max(0, top), max(0, left)
    y1, x1 = min(HEIGHT, top + h), min(WIDTH, left + w)
    piece = image[y0 - top:y1 - top, x0 - left:x1 - left]
    alpha = piece[:, :, 3:] / 255
    page[y0:y1, x0:x1] = page[y0:y1, x0:x1] * (1 - alpha) + piece[:, :, :3] * alpha
finish.save(HERE.parents[1] / 'idle/public/sprites/sculpted-varro/closeup.webp', page.clip(0, 255).astype(np.uint8), 88)
