"""The fires of the showcase's arena: real flames, simulated once and coloured like the rest of the painting. No Blender window:

    /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/gladiator/flames.py

Hot gas rises from a bed of coals and is carried along step by step on a grid: up, in toward the middle, and round eddies that
rise with it (curl noise). It cools as it goes, at its edges first, which draws it out into tongues that end in a point and tear
off. How hot it is picks one of a few colors, with soft steps between them, so that it reads as paint and still moves as fire. Each flame's end is blended into its beginning, so it burns on without a jump.

Writes idle/public/sprites/arena/flames.webp and flames-small.webp: a row of pictures for every row of FLAMES, `COLUMNS` wide.
showcase-fire.js knows the same numbers. `--strip FILE` only saves some of the pictures side by side on a dark ground.
"""
import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import finish  # noqa: E402

ARENA = Path(__file__).resolve().parents[2] / 'idle/public/sprites/arena'
# A picture's size, where its foot is in it, and how many pixels the bed of coals is across.
WIDE, HIGH, FOOT, BED = 144, 240, 212, 84
COUNT, COLUMNS, RATE = 40, 20, 24
# How many of the pictures at the start still have something of the end in them.
SEAM = 10
FINE, STEPS, WARM = 2, 3, 110
SMALL = 2

# The bed's half width and half height in bed widths, how fast gas rises (bed widths a second) and how much heat it loses in one,
# how wide its eddies swing, how strongly it draws in, and how many tongues it burns in.
FLAMES = [
    dict(seed=17, bed=(.52, .17), rise=3.6, cool=.92, swing=.46, gather=1.75, tongues=2.2),
    dict(seed=31, bed=(.52, .17), rise=3.6, cool=.82, swing=.44, gather=1.8, tongues=2.2),
    dict(seed=7, bed=(.46, .14), rise=3.0, cool=1.10, swing=.42, gather=1.5, tongues=1.8),
]
# From the cool edge to the heart: how hot, the color, how much it hides.
RAMP = [
    (.09, (120, 14, 8), 0), (.14, (158, 24, 10), .66), (.25, (196, 40, 10), .86), (.29, (232, 74, 12), .97),
    (.45, (244, 106, 18), 1), (.49, (255, 150, 34), 1), (.66, (255, 178, 52), 1), (.70, (255, 214, 104), 1), (.86, (255, 230, 142), 1), (.90, (255, 247, 206), 1)
]


def sample(field, x, y):
    """The field at places between its cells. Round at the sides, still at top and bottom."""
    h, w = field.shape
    x, y = x % w, np.clip(y, 0, h - 1.001)
    x0, y0 = x.astype(np.int32), y.astype(np.int32)
    fx, fy = x - x0, y - y0
    x0 %= w
    x1 = (x0 + 1) % w
    row, below = y0 * w, (y0 + 1) * w
    flat = field.ravel()
    top = flat[row + x0] * (1 - fx) + flat[row + x1] * fx
    return top * (1 - fy) + (flat[below + x0] * (1 - fx) + flat[below + x1] * fx) * fy


def eddies(rng, how):
    """Waves of a stream function: which way and how tight each is, how strong, and where it begins."""
    out = []
    for tight, size, count in ((4.4, .34, 4), (8.5, .62, 6), (17, .50, 8)):
        for _ in range(count):
            way = rng.uniform(-1.1, 1.1) + rng.choice([0, np.pi])
            k = tight * rng.uniform(.8, 1.25)
            out.append((k * np.cos(way), k * np.sin(way), size / count ** .5, rng.uniform(0, 6.3), rng.uniform(.55, .95) * how['rise']))
    return out


def blurred(field):
    """A little of every cell's heat goes to its neighbors."""
    aside = (np.roll(field, 1, 1) + np.roll(field, -1, 1) + np.roll(field, 1, 0) + np.roll(field, -1, 0)) / 4
    return field * .3 + aside * .7


def burn(how):
    """How hot it is in every picture of one flame, 0 to 1."""
    rng = np.random.default_rng(how['seed'])
    w, h, bed = WIDE * FINE, HIGH * FINE, BED * FINE
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    across, up = (x - w / 2) / bed, (FOOT * FINE - y) / bed
    heat = np.zeros((h, w), np.float32)
    bedside = (across / how['bed'][0]) ** 2 + (up / how['bed'][1]) ** 2
    coals = np.clip((1 - bedside) * 1.6, 0, 1)
    # Hottest in the middle, so that it is highest there.
    full = 1 - .78 * np.clip(np.abs(across) / how['bed'][0], 0, 1) ** 1.5
    waves, beats = eddies(rng, how), rng.uniform(0, 6.3, 6)
    # The coals hold it still, and the higher the more it swings.
    loose = np.clip(up * 1.4 + .12, .04, 1.05)
    dt, out = 1 / (RATE * STEPS), []
    for step in range(WARM + (COUNT + SEAM) * STEPS):
        now = step * dt
        u, v = np.zeros_like(heat), np.zeros_like(heat)
        for kx, ky, size, at, pace in waves:
            turn = np.cos(kx * across + ky * (up - pace * now) + at) * size * how['swing']
            u += ky / np.hypot(kx, ky) * turn
            v -= kx / np.hypot(kx, ky) * turn
        u = u * loose * 2.1 - across * how['gather'] * np.clip(.25 + up * 1.5, 0, 1.3)
        v = how['rise'] * (.55 + .45 * np.clip(up, 0, 1)) + v * loose
        heat = blurred(heat)
        heat = sample(heat, x - u * dt * bed, y + v * dt * bed)
        # Tongues wander along the bed, and each breathes.
        ways = how['tongues'] * np.pi * 2 * across
        burst = .5 * np.sin(ways + beats[0] + 2.6 * np.sin(now * 2.1 + beats[1])) + .32 * np.sin(ways * 1.7 - now * 5.3 + beats[2]) + .22 * np.sin(now * 11 + beats[3] + across * 4)
        fuel = coals * full * np.clip(.74 + .42 * burst, 0, 1)
        heat = np.maximum(heat - how['cool'] * dt * (.75 + .5 * (1 - heat)) * (1 + .45 * np.clip(up, 0, 2)), fuel)
        heat[:8] = 0
        if step >= WARM and (step - WARM) % STEPS == 0:
            out.append(heat)
    return np.stack(out)


def bodied(heat, r=4):
    """Without its thinnest threads: only where a dot of that radius fits in does it stay as hot."""
    dot = [(i, j) for i in range(-r, r + 1) for j in range(-r, r + 1) if (r - 1) ** 2 < i * i + j * j <= r * r + 1]
    worn = np.min([np.roll(heat, one, (0, 1)) for one in [(0, 0), *dot]], 0)
    return np.minimum(heat, np.max([np.roll(worn, one, (0, 1)) for one in [(0, 0), *dot]], 0))


def paint(heat):
    """One picture from how hot it is, twice as fine as it will be. Straight alpha."""
    # Down among the coals it cools to nothing, lowest in front, in the middle.
    h, w = heat.shape
    y, x = np.mgrid[0:h, 0:w]
    across, up = (x - w / 2) / BED / FINE, (FOOT * FINE - y) / BED / FINE
    front = -.15 * np.sqrt(np.clip(1 - (across / .5) ** 2, 0, 1))
    root = np.clip((up - front) / .34, 0, 1)
    heat = bodied(heat) * (.35 + .65 * root)
    at = [one[0] for one in RAMP]
    rgb = np.dstack([np.interp(heat, at, [one[1][i] / 255 for one in RAMP]) for i in range(3)])
    alpha = np.interp(heat, at, [one[2] for one in RAMP]) * np.clip(root * 2.2, 0, 1) ** 1.2
    flat = np.dstack([rgb * alpha[..., None], alpha])
    flat = flat.reshape(h // FINE, FINE, w // FINE, FINE, 4).mean((1, 3))
    return flat


def flame(how):
    heat = burn(how)
    for i in range(SEAM):
        t = (i + .5) / SEAM
        heat[i] = heat[i] * t + heat[COUNT + i] * (1 - t)
    return np.stack([paint(one) for one in heat[:COUNT]])


def straight(flat):
    return (np.dstack([flat[..., :3] / np.maximum(flat[..., 3:], 1e-3), flat[..., 3]]).clip(0, 1) * 255 + .5).astype(np.uint8)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--strip')
    args = p.parse_args()
    with ProcessPoolExecutor(3) as pool:
        flames = list(pool.map(flame, FLAMES))
    if args.strip:
        rows = [np.concatenate(list(one[::5]), 1) for one in flames]
        page = np.concatenate(rows, 0)
        dark = np.array([.17, .13, .15])
        finish.save(args.strip, ((page[..., :3] + dark * (1 - page[..., 3:])).clip(0, 1) * 255).astype(np.uint8))
        return
    sheet = np.concatenate([np.concatenate(list(one[i:i + COLUMNS]), 1) for one in flames for i in range(0, COUNT, COLUMNS)], 0)
    finish.save(ARENA / 'flames.webp', straight(sheet), 82)
    h, w = sheet.shape[:2]
    finish.save(ARENA / 'flames-small.webp', straight(sheet.reshape(h // SMALL, SMALL, w // SMALL, SMALL, 4).mean((1, 3))), 80)


if __name__ == '__main__':
    main()
