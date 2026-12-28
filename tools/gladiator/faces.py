"""The fighters as they stand on the cards of the showcase's team picker, cut out of their baked pictures. Who was never baked is
sculpted here, for which it takes Blender:

    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/gladiator/faces.py

One sheet, idle/public/sprites/showcase/faces.webp: a column for each fighter in the order of `men` in showcase-lineup.js,
red looking right above, blue looking left below. Run it again after a fighter was baked.
"""
import json
import math
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import OpenImageIO as oiio

HERE = Path(__file__).resolve().parent
SHOWCASE = HERE.parents[1] / 'idle/public/sprites/showcase'
FIGHTERS = ['arbalest', 'flail', 'maul', 'gladius', 'axe', 'blades', 'knight', 'wizard', 'demon']
# As fine as cast.py bakes, in pixels to an arena unit.
DENSITY = 100
ROWS = [('red', 2), ('blue', 6)]
WIDE, HIGH, SIZE = 352, 392, .7


def standing(fighter, team, side):
    """The first pose of `idle` from one side, as premultiplied RGBA."""
    frames = json.loads((SHOWCASE / fighter / 'index.json').read_text())['sheets'][f'{side}-stand']
    before = 0
    for clip, poses in frames.items():
        if clip == 'idle':
            break
        before += len(poses)
    packed = (SHOWCASE / fighter / f'{side}-stand-{team}.pack').read_bytes()
    count, *lengths = struct.unpack(f'<{struct.unpack("<I", packed[:4])[0] + 1}I', packed[:4 * (struct.unpack('<I', packed[:4])[0] + 1)])
    start = 4 * (count + 1) + sum(lengths[:before])
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder) / f'{fighter}-{team}.webp'
        file.write_bytes(packed[start:start + lengths[before]])
        return oiio.ImageBuf(str(file)).get_pixels(oiio.FLOAT)


def sculpted(fighter):
    """The same of somebody who exists as a 3D model only: a picture for each team."""
    sys.path.insert(0, str(HERE))
    import figure
    import finish
    from studio import Studio
    clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of(process.argv[2]))', str(HERE / 'clips.cjs'), fighter]))
    parts, studio, made = figure.build(next(c for c in clips if c['name'] == 'idle')['poses'][0], who='human'), Studio(samples=4), {}
    studio.place(parts)
    for team, side in ROWS:
        angle = side * math.tau / 16
        picture = finish.sprite(studio.shoot(angle, figure.frame_of(parts, angle), DENSITY * 2), DENSITY * 2, blue=team == 'blue') / np.float32(255)
        made[team] = np.dstack([picture[:, :, :3] * picture[:, :, 3:], picture[:, :, 3]])
    return made


def main():
    made = {fighter: sculpted(fighter) for fighter in FIGHTERS if not (SHOWCASE / fighter).exists()}
    page = np.zeros((HIGH * len(ROWS), WIDE * len(FIGHTERS), 4), np.float32)
    for row, (team, side) in enumerate(ROWS):
        for column, fighter in enumerate(FIGHTERS):
            picture = (made[fighter][team] if fighter in made else standing(fighter, team, side))[:HIGH]
            trim = max(0, picture.shape[1] - WIDE) // 2
            picture = picture[:, trim:trim + WIDE]
            high, wide = picture.shape[:2]
            top, left = (row + 1) * HIGH - high, column * WIDE + (WIDE - wide) // 2
            page[top:top + high, left:left + wide] = picture
    sheet = oiio.ImageBuf(oiio.ImageSpec(page.shape[1], page.shape[0], 4, 'float'))
    sheet.set_pixels(oiio.ROI(), page)
    small = oiio.ImageBufAlgo.resize(sheet, roi=oiio.ROI(0, round(page.shape[1] * SIZE), 0, round(page.shape[0] * SIZE), 0, 1, 0, 4))
    small.specmod().attribute('Compression', 'webp:84')
    small.write(str(SHOWCASE / 'faces.webp'), 'uint8')


main()
