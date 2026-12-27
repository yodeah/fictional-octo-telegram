"""Bake the showcase's fighters: gladius, maul, flail and arbalest, each in a folder of his own.

Run from the repository root, one at a time on an 8 GB machine (15 to 25 minutes a fighter on an M1):
  python3 tools/gladiator/cast.py flail --teams red blue
Every sheet holds one facing of one kind of clip (clips.cjs says which) in one team's colors, and comes twice: at 100 pixels
per arena unit, and at 60 for phones. The picture places are the same for all of them, in one index per fighter.
Finished pictures stay in --stage, so a run that was stopped goes on where it was; --clips NAME bakes those again.
"""

import argparse
import json
import math
import multiprocessing
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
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
DENSITY, SMALL, DIRECTIONS, STEP, WIDTH, GAP, QUALITY = 100, .6, 16, 2, 2000, 4, 50


def options(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('fighter', choices=['gladius', 'maul', 'flail', 'arbalest'])
    p.add_argument('--teams', nargs='+', choices=['red', 'blue'], default=['red', 'blue'])
    p.add_argument('--clips', nargs='+', default=[])
    p.add_argument('--stage', type=Path, default=ROOT / 'work/stage')
    p.add_argument('--output', type=Path, default=ROOT / 'idle/public/sprites/showcase')
    p.add_argument('--pack', action='store_true')
    return p.parse_args(argv)


def picture(args, team, facing, clip, index):
    return args.stage / args.fighter / team / f'{facing}~{clip["name"].replace(":", "+")}~{index}.npz'


def bake(args, clips):
    """Inside Blender: sculpt each pose once and photograph it from every side, for every team."""
    import figure
    import finish
    from studio import Studio
    studio = Studio(samples=4)

    def keep(passes, box, path, blue):
        image = finish.sprite(passes, DENSITY * 2, blue=blue)
        ys, xs = np.nonzero(image[:, :, 3])
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        anchor = [round(-box[0] * DENSITY) - int(x0), round(-box[2] * DENSITY) - int(y0)]
        # Under its own name only when it is whole.
        part = path.with_suffix('.part.npz')
        np.savez(part, image=image[y0:y1, x0:x1], anchor=anchor)
        part.replace(path)

    for team in args.teams:
        (args.stage / args.fighter / team).mkdir(parents=True, exist_ok=True)
    todo = []
    for clip in clips:
        for index, pose in enumerate(clip['poses']):
            wanted = [(facing, team) for facing in range(0, DIRECTIONS, STEP) for team in args.teams
                      if clip['name'] in args.clips or not picture(args, team, facing, clip, index).exists()]
            if wanted:
                todo.append((clip, index, pose, wanted))
    # The next pose is sculpted while this one is photographed.
    with ThreadPoolExecutor(3) as pool, ThreadPoolExecutor(1) as ahead:
        begin = lambda n: ahead.submit(figure.build, todo[n][2], who='human', standing=figure.stand(todo[n][2])) if n < len(todo) else None
        coming = begin(0)
        for n, (clip, index, _, wanted) in enumerate(todo):
            parts, coming = coming.result(), begin(n + 1)
            studio.place(parts)
            jobs = []
            for facing in sorted({f for f, _ in wanted}):
                angle = facing * math.tau / DIRECTIONS
                box = figure.frame_of(parts, angle)
                passes = studio.shoot(angle, box, DENSITY * 2)
                jobs += [pool.submit(keep, passes, box, picture(args, team, facing, clip, index), team == 'blue') for f, team in wanted if f == facing]
            for job in jobs:
                job.result()
            print('BAKED', clip['name'], index, flush=True)


def save(path, sheet):
    import finish
    # The format keeps cover exactly, and smooth edges weighed more than the colors. Eight steps look the same.
    sheet[:, :, 3] = np.round(sheet[:, :, 3] / 255 * 8) * 255 / 8
    finish.save(path, sheet, QUALITY)


def write(args, facing, kind, team, tall, places):
    """One team's sheet, whole and shrunk. `places` are its clips' picture places."""
    import OpenImageIO as oiio
    out = args.output / args.fighter
    sheet = np.zeros((tall, WIDTH, 4), np.uint8)
    for name, frames in places.items():
        for i, (x, y, w, h, *_) in enumerate(frames):
            with np.load(picture(args, team, facing, {'name': name}, i)) as data:
                # A hot rim or a cool one can fade out a pixel sooner or later at the very edge.
                image = data['image'][:h, :w]
            sheet[y:y + image.shape[0], x:x + image.shape[1]] = image
    # Shrunk with the color weighed by its cover, so no dark comes in from the clear pixels.
    cover = sheet[:, :, 3:].astype(np.float32) / 255
    buffer = oiio.ImageBuf(np.dstack([sheet[:, :, :3] / 255. * cover, cover]).astype(np.float32))
    small = oiio.ImageBufAlgo.resize(buffer, roi=oiio.ROI(0, round(WIDTH * SMALL), 0, round(tall * SMALL), 0, 1, 0, 4)).get_pixels(oiio.FLOAT)
    alpha = np.clip(small[:, :, 3:], 0, 1)
    rgb = np.clip(small[:, :, :3] / np.maximum(alpha, 1e-3), 0, 1)
    save(out / f'{facing}-{kind}-{team}-small.webp', (np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8))
    save(out / f'{facing}-{kind}-{team}.webp', sheet)


def pack(args, clips):
    """Inside Blender, for its image writer: one sheet for each facing, kind and team, and the index they share."""
    out = args.output / args.fighter
    out.mkdir(parents=True, exist_ok=True)
    sheets, jobs = {}, []

    # The image writer is slow and runs on one core, so four of Blender's own Pythons share the sheets.
    multiprocessing.set_executable(str(next(Path(sys.prefix, 'bin').glob('python3.*'))))
    pool = ProcessPoolExecutor(4, multiprocessing.get_context('spawn'))
    for facing in range(0, DIRECTIONS, STEP):
        for kind in sorted({clip['sheet'] for clip in clips}):
            shots = [(clip['name'], i, picture(args, args.teams[0], facing, clip, i)) for clip in clips if clip['sheet'] == kind for i in range(len(clip['poses']))]
            sizes = {}
            for name, i, path in shots:
                with np.load(path) as data:
                    sizes[name, i] = (*data['image'].shape[:2], data['anchor'].tolist())
            x, y, tall, frames = 0, 0, 0, {}
            for (name, i), (h, w, anchor) in sorted(sizes.items(), key=lambda s: -s[1][0]):
                if x + w + GAP > WIDTH:
                    x, y, tall = 0, y + tall + GAP, 0
                frames.setdefault(name, {})[i] = [x, y, w, h, *anchor]
                x, tall = x + w + GAP, max(tall, h)
            sheets[f'{facing}-{kind}'] = {name: [by[i] for i in sorted(by)] for name, by in sorted(frames.items())}
            jobs += [pool.submit(write, args, facing, kind, team, y + tall, sheets[f'{facing}-{kind}']) for team in args.teams]
    for job in jobs:
        job.result()
    pool.shutdown()
    blows = {clip['name']: {key: clip[key] for key in ('times', 'contact', 'seconds', 'impact') if key in clip} for clip in clips if 'times' in clip}
    index = {'pixelsPerUnit': DENSITY, 'small': SMALL, 'width': WIDTH, 'directions': DIRECTIONS, 'step': STEP, 'teams': args.teams,
             'loops': [clip['name'] for clip in clips if clip['loop']], 'blows': blows, 'marks': {clip['name']: clip['marks'] for clip in clips}, 'sheets': sheets}
    (out / 'index.json').write_text(json.dumps(index, separators=(',', ':')) + '\n')


def main(args, argv):
    log = subprocess.Popen([BLENDER, '--background', '--factory-startup', '--python-exit-code', '1', '--python', __file__, '--', *argv], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    lines = []
    for line in log.stdout:
        lines.append(line)
        if line.startswith('BAKED'):
            print(line.strip(), flush=True)
    if log.wait():
        raise SystemExit(''.join(lines[-30:]))


if __name__ == '__main__':
    inside = '--' in sys.argv
    argv = sys.argv[sys.argv.index('--') + 1:] if inside else sys.argv[1:]
    args = options(argv)
    if not inside:
        main(args, argv)
    else:
        found = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of(process.argv[2]))', str(HERE / 'clips.cjs'), args.fighter]))
        if not args.pack:
            bake(args, found)
        pack(args, found)
