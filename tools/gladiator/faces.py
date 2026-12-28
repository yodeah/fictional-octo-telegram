"""The fighters as they stand on the cards of the showcase's team picker, cut out of their baked pictures. No Blender needed:

    /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/gladiator/faces.py

One sheet, idle/public/sprites/showcase/faces.webp: a column for each fighter in the order of `men` in showcase-lineup.js,
red looking right above, blue looking left below. Run it again after a fighter was baked.
"""
import json
import struct
import tempfile
from pathlib import Path

import numpy as np
import OpenImageIO as oiio

SHOWCASE = Path(__file__).resolve().parents[2] / 'idle/public/sprites/showcase'
FIGHTERS = ['arbalest', 'flail', 'maul', 'gladius', 'axe', 'blades']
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


def main():
    page = np.zeros((HIGH * len(ROWS), WIDE * len(FIGHTERS), 4), np.float32)
    for row, (team, side) in enumerate(ROWS):
        for column, fighter in enumerate(FIGHTERS):
            picture = standing(fighter, team, side)[:HIGH]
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
