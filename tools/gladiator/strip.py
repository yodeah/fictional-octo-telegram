"""Film strips: chosen moments of chosen clips side by side in one picture, to judge poses before a full bake.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 \\
    --python tools/gladiator/strip.py -- OUT.png flail:strike flail:run@2 [--facing 0] [--every 2] [--density 60] [--across 10] [--draft]
A clip may name its own facing (sixteenths of a turn) after an @, and after a # its own frames: flail:dead@2#3,11. --draft sculpts coarser, about twice as fast.
"""

import argparse
import json
import math
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import numpy as np

import figure
import finish
from studio import Studio

p = argparse.ArgumentParser()
p.add_argument('out')
p.add_argument('clips', nargs='+')
p.add_argument('--facing', type=int, default=0)
p.add_argument('--every', type=int, default=1)
p.add_argument('--frames', nargs='+', type=int)
p.add_argument('--density', type=int, default=60)
p.add_argument('--across', type=int, default=10)
p.add_argument('--blue', action='store_true')
p.add_argument('--both', action='store_true', help='every picture in red and then in blue')
p.add_argument('--draft', action='store_true')
args = p.parse_args(sys.argv[sys.argv.index('--') + 1:])

clips = {c['name']: c for c in json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).all())', str(HERE / 'clips.cjs')]))}
studio = Studio(samples=4)
shots, made = [], {}
for wanted in args.clips:
    wanted, _, only = wanted.partition('#')
    name, _, at = wanted.partition('@')
    facing = int(at) if at else args.facing
    poses = clips[name]['poses']
    for i in [int(n) for n in only.split(',')] if only else args.frames or range(0, len(poses), args.every):
        start = time.time()
        # One pose seen from several sides is sculpted once.
        parts = made[name, i] = made.get((name, i)) or figure.build(poses[i], *([.018] if args.draft else []), who='human')
        built = time.time()
        studio.place(parts)
        angle = facing * math.tau / 16
        box = figure.frame_of(parts, angle)
        passes = studio.shoot(angle, box, args.density * 2)
        for blue in (False, True) if args.both else (args.blue,):
            image = finish.sprite(passes, args.density * 2, blue=blue)
            shots.append((image, round(-box[0] * args.density), round(-box[2] * args.density)))
        print(f'STRIP {name} {i} sculpt {built - start:.1f}s shoot {time.time() - built:.1f}s', flush=True)

# Every picture stands on the same line, on the arena's dark stone.
left, up = max(s[1] for s in shots), max(s[2] for s in shots)
wide, tall = left + max(s[0].shape[1] - s[1] for s in shots) + 4, up + max(s[0].shape[0] - s[2] for s in shots) + 4
rows = math.ceil(len(shots) / args.across)
page = np.zeros((rows * tall, min(len(shots), args.across) * wide, 3)) + np.array((46, 42, 48))
for n, (image, fx, fy) in enumerate(shots):
    y, x = n // args.across * tall + up - fy, n % args.across * wide + left - fx
    page[n // args.across * tall + up, n % args.across * wide:(n % args.across + 1) * wide - 4] = (112, 92, 70)
    h, w = image.shape[:2]
    alpha = image[:, :, 3:] / 255.
    page[y:y + h, x:x + w] = page[y:y + h, x:x + w] * (1 - alpha) + image[:, :, :3] * alpha
finish.save(Path(args.out), page.clip(0, 255).astype(np.uint8))
