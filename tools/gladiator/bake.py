"""Bake the sculpted gladiator into one atlas per facing.

Run from the repository root (about 15 minutes on an M1; a second worker only helps with more than 8 GB):
  python3 tools/gladiator/bake.py
Options: --clips idle run, --facings 0 2, --output DIR, --workers N, --density PIXELS_PER_UNIT.
Poses come from tools/gladiator/poses.cjs, which reads them out of the game's own rig.

The hand-animated blows (tools/gladiator/blows.cjs), on the man MPFB made (about 8 minutes):
  python3 tools/gladiator/bake.py --who human --blows --facings 0 2 4 6 8 10 12 14 --gears scutum --output idle/public/sprites/weighty-varro
and with --moves instead of --blows, into weighty-moves, what a whole bout needs besides (about 18 minutes).
"""

import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender'


def options(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--clips', nargs='+')
    p.add_argument('--facings', nargs='+', type=int)
    p.add_argument('--output', type=Path, default=ROOT / 'idle/public/sprites/sculpted-varro')
    p.add_argument('--workers', type=int, default=1)
    p.add_argument('--density', type=int, default=100)
    p.add_argument('--gears', nargs='+', default=['scutum', 'bare'])
    p.add_argument('--who', choices=['sculpted', 'human'], default='sculpted')
    p.add_argument('--blows', action='store_true')
    p.add_argument('--moves', action='store_true')
    p.add_argument('--stage', type=Path)
    p.add_argument('--share', type=int)
    p.add_argument('--pack', action='store_true')
    return p.parse_args(argv)


def facings_of(jobs, gear):
    """A broken shield is rare, so the fighter without one turns in half as many steps."""
    return [f for f in jobs['facings'] if gear == 'scutum' or f % 2 == 0]


def work(args):
    """Inside Blender: sculpt this worker's poses and leave their cropped pictures in the stage folder."""
    sys.path.insert(0, str(HERE))
    import numpy as np
    import figure
    import finish
    from studio import Studio
    studio = Studio(samples=4)
    jobs = json.loads((args.stage / 'jobs.json').read_text())
    for number, (clip, index, pose) in enumerate(jobs['poses']):
        if number % args.workers != args.share:
            continue
        parts = figure.build(pose, who=args.who)
        for gear in args.gears:
            held = parts if gear == 'scutum' else figure.bare(parts)
            studio.place(held)
            for facing in facings_of(jobs, gear):
                angle = facing * math.tau / jobs['directions']
                box = figure.frame_of(held, angle)
                passes = studio.shoot(angle, box, args.density * 2)
                image = finish.sprite(passes, args.density * 2)
                ys, xs = np.nonzero(image[:, :, 3])
                x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
                anchor = [round(-box[0] * args.density) - int(x0), round(-box[2] * args.density) - int(y0)]
                np.savez(args.stage / f'{facing}~{gear}~{clip.replace(":", "+")}~{index}.npz', image=image[y0:y1, x0:x1], anchor=anchor)
        print('BAKED', clip, index, flush=True)


def pack(args):
    """Inside Blender, for its image writer: lay each facing's pictures out on shelves in one sheet."""
    sys.path.insert(0, str(HERE))
    import numpy as np
    import finish
    jobs = json.loads((args.stage / 'jobs.json').read_text())
    args.output.mkdir(parents=True, exist_ok=True)
    for gear in args.gears:
        for facing in facings_of(jobs, gear):
            shots = []
            for clip, index, _ in jobs['poses']:
                with np.load(args.stage / f'{facing}~{gear}~{clip.replace(":", "+")}~{index}.npz') as data:
                    shots.append((clip, index, data['image'], data['anchor'].tolist()))
            width, x, y, tall, clips, places = 2400, 0, 0, 0, {}, []
            for clip, index, image, anchor in sorted(shots, key=lambda s: -s[2].shape[0]):
                h, w = image.shape[:2]
                if x + w + 2 > width:
                    x, y, tall = 0, y + tall + 2, 0
                places.append((x, y, image))
                clips.setdefault(clip, {})[index] = [x, y, w, h, *anchor]
                x, tall = x + w + 2, max(tall, h)
            sheet = np.zeros((y + tall, width, 4), np.uint8)
            for px, py, image in places:
                sheet[py:py + image.shape[0], px:px + image.shape[1]] = image
            finish.save(args.output / f'{facing}-{gear}.webp', sheet, 76)
            ordered = {clip: [frames[i] for i in sorted(frames)] for clip, frames in sorted(clips.items())}
            (args.output / f'{facing}-{gear}.json').write_text(json.dumps(ordered, separators=(',', ':')) + '\n')
    step = jobs['directions'] // len(jobs['facings'])
    manifest = {'pixelsPerUnit': args.density, 'directions': jobs['directions'], 'step': step, 'gears': args.gears, 'loops': jobs['loops'], **({'blows': jobs['blows']} if jobs['blows'] else {})}
    (args.output / 'manifest.json').write_text(json.dumps(manifest) + '\n')


def main(args):
    data = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).samples())', str(HERE / 'poses.cjs')]))
    clips, blows = data['clips'], []
    if args.blows:
        blows = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).samples())', str(HERE / 'blows.cjs')]))
        clips = [c for c in clips if c['name'] == 'idle'] + blows
    if args.moves:
        clips = blows = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).samples())', str(HERE / 'moves.cjs')]))
    clips = [c for c in clips if not args.clips or c['name'] in args.clips]
    with tempfile.TemporaryDirectory(prefix='ash-gladiator-') as stage:
        jobs = {'directions': data['directions'], 'facings': args.facings or list(range(data['directions'])),
                'loops': [c['name'] for c in clips if c['loop']],
                'blows': {c['name']: {key: c[key] for key in ('times', 'contact', 'seconds', 'impact')} for c in blows if 'times' in c},
                'poses': [[c['name'], i, pose] for c in clips for i, pose in enumerate(c['poses'])]}
        (Path(stage) / 'jobs.json').write_text(json.dumps(jobs))
        base = [BLENDER, '--background', '--factory-startup', '--python-exit-code', '1', '--python', __file__, '--',
                '--stage', stage, '--workers', str(args.workers), '--density', str(args.density), '--output', str(args.output.resolve()), '--who', args.who, '--gears', *args.gears]
        workers = [subprocess.Popen([*base, '--share', str(i)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(args.workers)]
        # Read every worker as it goes, so none stalls on a full pipe.
        import threading
        logs = [[] for _ in workers]

        def follow(worker, log):
            for line in worker.stdout:
                log.append(line)
                if line.startswith('BAKED'):
                    print(line.strip(), flush=True)

        threads = [threading.Thread(target=follow, args=pair) for pair in zip(workers, logs)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        for worker, log in zip(workers, logs):
            if worker.wait():
                raise SystemExit(''.join(log[-30:]))
        subprocess.run([*base, '--pack'], check=True, stdout=subprocess.DEVNULL)


if __name__ == '__main__':
    inside = '--' in sys.argv
    chosen = options(sys.argv[sys.argv.index('--') + 1:] if inside else sys.argv[1:])
    if not inside:
        main(chosen)
    elif chosen.pack:
        pack(chosen)
    else:
        work(chosen)
