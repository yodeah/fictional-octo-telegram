"""Bake the showcase's fighters: gladius, maul, flail, arbalest, axe and blades, each in a folder of his own.

Run from the repository root, one at a time on an 8 GB machine (15 to 25 minutes a fighter on an M1):
  python3 tools/gladiator/cast.py flail --teams red blue
Every .pack file holds one side of one kind of clip (clips.cjs says which) in one team's colors, and comes twice: at 100
pixels per arena unit, and at 60 for phones. One index per fighter has the size and the foot of every picture.
Finished pictures stay in --stage, so a run that was stopped goes on where it was; --clips NAME bakes those again.
"""

import argparse
import json
import math
import multiprocessing
import subprocess
import sys
import tempfile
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
DENSITY, SMALL, DIRECTIONS, STEP, QUALITY = 100, .6, 16, 2, 50


def options(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('fighter', choices=['gladius', 'maul', 'flail', 'arbalest', 'axe', 'blades'])
    p.add_argument('--teams', nargs='+', choices=['red', 'blue'], default=['red', 'blue'])
    p.add_argument('--clips', nargs='+', default=[])
    p.add_argument('--stage', type=Path, default=ROOT / 'work/stage')
    p.add_argument('--output', type=Path, default=ROOT / 'idle/public/sprites/showcase')
    p.add_argument('--pack', action='store_true')
    return p.parse_args(argv)


def picture(args, team, facing, clip, index):
    return args.stage / args.fighter / team / f'{facing}~{clip["name"].replace(":", "+")}~{index}.npz'


def develop(passes, box, wanted):
    """The finished pictures of one render, one a team: `wanted` are (path, blue)."""
    import finish
    drawn = finish.inked(passes, DENSITY * 2)
    for path, blue in wanted:
        image = finish.sprite(passes, DENSITY * 2, blue=blue, drawn=drawn)
        ys, xs = np.nonzero(image[:, :, 3])
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        anchor = [round(-box[0] * DENSITY) - int(x0), round(-box[2] * DENSITY) - int(y0)]
        # Under its own name only when it is whole.
        part = path.with_suffix('.part.npz')
        np.savez(part, image=image[y0:y1, x0:x1], anchor=anchor)
        part.replace(path)


def helpers(count):
    """More of Blender's own Pythons: finishing and writing pictures would keep one core busy and leave the others idle."""
    multiprocessing.set_executable(str(next(Path(sys.prefix, 'bin').glob('python3.*'))))
    return ProcessPoolExecutor(count, multiprocessing.get_context('spawn'))


def bake(args, clips):
    """Inside Blender: sculpt each pose once and photograph it from every side, for every team."""
    import figure
    from studio import Studio
    studio = Studio(samples=4)

    for team in args.teams:
        (args.stage / args.fighter / team).mkdir(parents=True, exist_ok=True)
    todo = []
    for clip in clips:
        for index, pose in enumerate(clip['poses']):
            wanted = [(facing, team) for facing in range(0, DIRECTIONS, STEP) for team in args.teams
                      if clip['name'] in args.clips or not picture(args, team, facing, clip, index).exists()]
            if wanted:
                todo.append((clip, index, pose, wanted))
    # The next pose is sculpted while this one is photographed and the one before is finished.
    with helpers(3) as pool, ThreadPoolExecutor(1) as ahead:
        begin = lambda n: ahead.submit(figure.build, todo[n][2], who='human', standing=figure.stand(todo[n][2])) if n < len(todo) else None
        coming, before = begin(0), ([], '')
        for n, (clip, index, _, wanted) in enumerate(todo):
            parts, coming = coming.result(), begin(n + 1)
            studio.place(parts)
            jobs = []
            for facing in sorted({f for f, _ in wanted}):
                angle = facing * math.tau / DIRECTIONS
                box = figure.frame_of(parts, angle)
                passes = studio.shoot(angle, box, DENSITY * 2)
                jobs.append(pool.submit(develop, passes, box, [(picture(args, team, facing, clip, index), team == 'blue') for f, team in wanted if f == facing]))
            settle(*before)
            before = jobs, f'{clip["name"]} {index}'
        settle(*before)


def settle(jobs, name):
    """Waits for one pose's pictures, so that never more than two poses are in memory."""
    for job in jobs:
        job.result()
    if jobs:
        print('BAKED', name, flush=True)


def write(args, facing, kind, team, shots, small):
    """One team's pictures of one side and kind in one file, each compressed by itself: how many there are, how long each
    is, then all of them. The page unpacks a pose only when it is about to show it."""
    import OpenImageIO as oiio
    import finish
    out = args.output / args.fighter / f'{facing}-{kind}-{team}{"-small" if small else ""}.pack'
    parts = []
    with tempfile.TemporaryDirectory() as folder:
        one = Path(folder, 'one.webp')
        for name, i, (w, h) in shots:
            image = np.zeros((h, w, 4), np.uint8)
            with np.load(picture(args, team, facing, {'name': name}, i)) as data:
                # A hot rim or a cool one can fade out a pixel sooner or later at the very edge.
                found = data['image'][:h, :w]
            image[:found.shape[0], :found.shape[1]] = found
            if small:
                # Shrunk with the color weighed by its cover, so no dark comes in from the clear pixels.
                cover = image[:, :, 3:].astype(np.float32) / 255
                buffer = oiio.ImageBuf(np.dstack([image[:, :, :3] / 255. * cover, cover]).astype(np.float32))
                shrunk = oiio.ImageBufAlgo.resize(buffer, roi=oiio.ROI(0, round(w * SMALL), 0, round(h * SMALL), 0, 1, 0, 4)).get_pixels(oiio.FLOAT)
                alpha = np.clip(shrunk[:, :, 3:], 0, 1)
                image = (np.dstack([np.clip(shrunk[:, :, :3] / np.maximum(alpha, 1e-3), 0, 1), alpha]) * 255 + .5).astype(np.uint8)
            # The format keeps cover exactly, and smooth edges weighed more than the colors. Eight steps look the same.
            image[:, :, 3] = np.round(image[:, :, 3] / 255 * 8) * 255 / 8
            finish.save(one, np.ascontiguousarray(image), QUALITY)
            parts.append(one.read_bytes())
    out.write_bytes(np.array([len(parts), *map(len, parts)], '<u4').tobytes() + b''.join(parts))


def pack(args, clips):
    """Inside Blender, for its image writer: the pictures of each facing, kind and team, and the index they share."""
    (args.output / args.fighter).mkdir(parents=True, exist_ok=True)
    sheets, jobs = {}, []
    # The image writer is slow and runs on one core, so four of Blender's own Pythons share the work.
    pool = helpers(4)
    for facing in range(0, DIRECTIONS, STEP):
        for kind in sorted({clip['sheet'] for clip in clips}):
            shots, frames = [], {}
            for clip in sorted((clip for clip in clips if clip['sheet'] == kind), key=lambda clip: clip['name']):
                for i in range(len(clip['poses'])):
                    with np.load(picture(args, args.teams[0], facing, clip, i)) as data:
                        h, w = data['image'].shape[:2]
                        frames.setdefault(clip['name'], []).append([w, h, *data['anchor'].tolist()])
                    shots.append((clip['name'], i, (w, h)))
            sheets[f'{facing}-{kind}'] = frames
            jobs += [pool.submit(write, args, facing, kind, team, shots, small) for team in args.teams for small in (True, False)]
    for job in jobs:
        job.result()
    pool.shutdown()
    blows = {clip['name']: {key: clip[key] for key in ('times', 'contact', 'again', 'seconds', 'impact') if key in clip} for clip in clips if 'times' in clip}
    index = {'pixelsPerUnit': DENSITY, 'directions': DIRECTIONS, 'step': STEP, 'teams': args.teams,
             'loops': [clip['name'] for clip in clips if clip['loop']], 'blows': blows, 'marks': {clip['name']: clip['marks'] for clip in clips}, 'sheets': sheets}
    (args.output / args.fighter / 'index.json').write_text(json.dumps(index, separators=(',', ':')) + '\n')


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
