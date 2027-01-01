"""Skull Gate, in the same world units as the fire pit. Build with arena.py -- --skull."""

import numpy as np

from arena_build import (Shapes, FLOOR, STONE, ROCK, BRASS, IRON, BONE, VOID, FALL, COAL,
                         DEEP, SLATE, GOLD, STEEL, CLIFF, LAKE, stands, swag)
from arena_noise import fbm2, smoothstep

# The eight sides enclose the entire fighting ellipse, including its diagonal reaches.
CORNERS = np.array([(10.7, 2.8), (6.1, 7.4), (-6.1, 7.4), (-10.7, 2.8),
                    (-10.7, -2.8), (-6.1, -7.4), (6.1, -7.4), (10.7, -2.8)])
GRATES = [(x, y, 1.5, 1.5, 45) for x in (-5.35, 5.35) for y in (-3.65, 3.65)]


def platform(s):
    """A continuous slab, a recessed arcade and separate foreground cut-outs for each railing."""
    s.sheet(np.array([np.c_[CORNERS * k, np.zeros(8)] for k in (.001, 1)]), FLOOR, SLATE, closed=True, tag=0.)
    bowls = []
    for a, b in zip(CORNERS, np.roll(CORNERS, -1, axis=0)):
        length = np.linalg.norm(b - a)
        dx, dy = (b - a) / length

        def place(u, v, z):
            return np.stack([a[0] + dx * u + dy * v, a[1] + dy * u - dx * v, np.broadcast_to(z, np.shape(u))], -1)

        s.block(place, (-.1, -.4, LAKE - .1), (length + .1, .10, -.22), color=DEEP, fine=.6)
        for z, h, out in [(-2.95, .24, .33), (-.36, .14, .35), (-.22, .39, .44)]:
            s.block(place, (-.1, -.42, z), (length + .1, out, z + h), color=SLATE, fine=.45)
        n = round(length / 1.15)
        for i in range(n):
            u = (i + .5) * length / n
            s.block(place, (u - .42, .11, -2.7), (u + .42, .14, -1.15), VOID, (.055, .025, .04), fine=.5)
            s.block(place, (u - .42, .15, -2.67), (u + .42, .17, -2.38), COAL, GOLD, fine=.5)
            for sign in (-1, 1):
                s.block(place, (u + sign * .38, .12, -2.7), (u + sign * .52, .26, -1.16), color=SLATE, fine=.45)
                t = np.linspace(0, np.pi / 2, 10)
                s.sheet(np.stack([place(u + sign * r * np.cos(t), t * 0 + .26, -1.16 + r * np.sin(t) * 1.6)
                                  for r in (.38, .52)]), STONE, SLATE)
        # A low stone rail leaves room for the fighters' silhouettes.
        count = round(length / 2)
        for j in range(count):
            s.piece += 1
            lo, hi = j * length / count, (j + 1) * length / count
            s.block(place, (lo, .06, .69), (hi, .32, .82), color=SLATE, c=.025)
            s.block(place, (lo, .08, .82), (hi, .30, .87), BRASS, GOLD * .82, c=.012)
            for u in np.linspace(lo, hi, 7)[:-1]:
                s.lathe(place(u, .19, .16), [(.09, 0), (.09, .08), (.045, .12), (.085, .29),
                        (.045, .43), (.095, .54)], color=SLATE * 1.25, sides=10)
        s.piece += 1
        tip = s.bowl(place, 0, .20, .14, .48, .82)
        bowls.append((tip, .86, s.piece))
        if length > 8 and a[1] < 0:
            s.piece += 1
            u = length / 2
            s.block(place, (u - .36, -.18, .16), (u + .36, .52, 1.04), color=SLATE)
            s.lathe(place(u, .17, 1.04), [(.36, 0), (.36, .12), (.27, .15), (.22, .9), (0, 1.21)], color=DEEP, sides=4)
            s.lathe(place(u, .17, 1.13), [(.36, 0), (.36, .04)], BRASS, GOLD, sides=4)
    s.piece = 0
    return bowls


def waterfall(s, x, width, path):
    """A rippled curtain following the lip, the drop and the spreading foot of the fall."""
    u = np.linspace(-1, 1, 42)
    rows = []
    for y, z, spread in path:
        wave = fbm2(u * 5 + x, u * 0 + z * .7, 2) - .5
        rows.append(np.stack([x + u * width * spread + .22 * wave, y + .33 * wave + .35 * u ** 2,
                              z + .14 * wave], -1))
    s.sheet(np.stack(rows), FALL, (1, .4, .1), smooth=True, line=0)


def guardian(s):
    """The carved skull faces the arena. The eyes are hollowed out of the brow and the jaw cradles the flow."""
    x, y, z = 3.0, 14.0, -.05
    bone = np.array([.48, .405, .34])
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 96, endpoint=False), np.linspace(-1.48, 1.57, 55))
    u, v, w = np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)
    front = smoothstep(-.2, -.68, v)
    low = smoothstep(-.15, -.8, w)
    px = u * (3.15 - 1.3 * low)
    pz = w * np.where(w < 0, 1.87, 2.7)
    py = 2.25 * v - .65 * low
    eye = np.hypot((np.abs(px) - 1.22) / .95, (pz - .18 + .21 * (np.abs(px) - 1.2)) / 1.03)
    nose = np.hypot(px / (.22 + .26 * smoothstep(-.5, -1.4, pz)), (pz + .86) / .44)
    socket = smoothstep(1.05, .6, eye) * front
    hollow = np.maximum(socket, smoothstep(1.05, .75, nose) * front)
    py += 1.25 * hollow - .35 * np.exp(-((eye - 1.12) / .22) ** 2) * front
    py -= .55 * np.exp(-((pz + .98) / .42) ** 2 - ((np.abs(px) - 1.83) / .64) ** 2) * front
    py += .14 * (fbm2(px * 2, pz * 2, 3) - .5)
    tint = bone * (1 - .92 * hollow[..., None])
    s.sheet(np.stack([x + px, y + py, z + pz], -1), BONE, tint.reshape(-1, 3), closed=True, smooth=True)
    bowls = []
    for sign in (-1, 1):
        cx = x + sign * 1.22
        t = np.linspace(0, 2 * np.pi, 32, endpoint=False)
        s.sheet(np.stack([np.stack([cx + r * np.cos(t), t * 0 + y - 2.06, z + .16 + r * np.sin(t)], -1)
                          for r in (.01, .44)]), COAL, GOLD, closed=True, line=0)
        bowls.append((np.array([cx, y - 2.1, z - .06]), .84, 0))
        s.column(x + sign * 3.65, y + .75, LAKE, 6.5, .61, color=SLATE, broken=False)
        # Cheek struts and the teeth along both edges of the spillway.
        s.lump(x + sign * 1.85, y - 1.05, LAKE, .68, 2.7, bone, BONE)
        for k in range(5):
            q = (k + .5) * .34
            long = .65 if k == 3 else .35 + .10 * np.cos(k)
            s.lathe((x + sign * q, y - 2.43 + q * .27, z - 1.6),
                    [(.23, 0), (.19, -.3), (.035, -long)], BONE, bone * 1.28, 9)
        for k in range(4):
            s.lathe((x + sign * (1.07 + k * .19), y - 2.38 + k * .38, -2.85 + k * .11),
                    [(.21, 0), (.23, .14), (.02, .46 + .15 * k)], BONE, bone * 1.23, 9)
    waterfall(s, x, 1.07, [(13.5, -1.68, .96), (12.6, -1.82, 1), (12.15, -2.05, .96),
                            (11.93, -2.51, .92), (11.75, -3.1, 1.32)])
    return bowls


def build():
    s = Shapes(17)
    bowls = platform(s)
    more, seats = stands(s, gap=8.1)
    for x in np.arange(-12, 13, 1.1):
        y = 18.5 + s.rng.uniform(-1, 1)
        s.lump(x, y, LAKE - 1, 2.35, s.rng.uniform(11, 19), CLIFF * .76, ROCK, sides=9)
    for x in (-7.7, -6.4, -2.4, -.75, 7.6):
        s.lump(x, 14.9, LAKE - .3, 1.46, s.rng.uniform(5, 9), CLIFF, ROCK)
    for x, width, height in [(-4.5, 1.22, 9.5), (-1.25, .48, 3.8)]:
        waterfall(s, x, width, [(18, height, 1), (13.7, height - .1, 1), (13.45, height - .36, .97),
                                (13.33, 1, .88), (13.13, -2.65, 1), (12.7, -3.05, 1.35)])
    for a, b in [((-11, 12, 6), (-6.2, 12, 3.1)), ((-3.1, 13, 5), (1.4, 13, 4.65)),
                 ((5.5, 11, 4.9), (11, 10, 4.1))]:
        s.chain(swag(a, b, 1.45), .21)
    for x, y in [(-12, -4), (12, -4), (-8, -9), (9, -10), (-5, -13), (4, -13), (1, -18), (6, -20)]:
        s.lump(x, y, LAKE - .1, 1.2, s.rng.uniform(.6, 1.8))
    return s, bowls + guardian(s) + more, seats
