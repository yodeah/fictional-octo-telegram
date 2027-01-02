"""Skull Gate, in the same world units as the fire pit. Build with arena.py -- --skull."""

import numpy as np

from arena_build import (Shapes, FLOOR, STONE, ROCK, BRASS, BONE, VOID, FALL, COAL,
                         DEEP, SLATE, GOLD, CLIFF, LAKE, stands, swag)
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
        last_piece = s.piece
        s.piece = 0  # The wall below a rail never hides a fighter.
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
        s.piece = last_piece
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
        if abs(dx * dy) > .4:
            s.piece += 1
            u = length / 2
            s.block(place, (u - .36, -.18, .16), (u + .36, .52, .94), color=DEEP)
            post = place(u, .17, .94)
            s.lathe(post, [(.51, 0), (.51, .10), (.37, .16), (.29, .79), (0, 1.10)], color=SLATE, sides=4)
            for h, r in [(.09, .52), (.22, .39), (.69, .33)]:
                s.lathe(post, [(r, h), (r, h + .05)], BRASS, GOLD, sides=4)
            for sign in (-1, 1):
                s.lathe(place(u + sign * .15, .02, 1.19), [(.05, 0), (.035, .43)], COAL, GOLD, 6)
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


# x, half width, path from the lip down to the lake (y, z, width multiplier).
# One source for the spillways, their hot rims and the splash locations.
FALLS = [
    (-4.5, 1.23, [(19, 9.5, 1), (14.2, 9.4, 1), (13.8, 8, .97), (13.7, 1, .84),
                   (13.6, -2.35, .89), (13.45, -2.75, 1.1), (13.25, LAKE, 1.32)]),
    (-1.6, .46, [(19, 1.35, 1), (14.85, 1.25, 1.1), (14.47, 1, 1), (14.26, .45, .97),
                 (14, -2.45, .85), (13.87, -2.8, 1.12), (13.65, LAKE, 1.54)]),
    (3., .78, [(15, -1.05, 1.12), (14.06, -1.12, 1.07), (13.73, -1.35, 1),
               (13.54, -1.7, .96), (13.32, -2.51, .86), (13.15, -2.84, 1.12), (13, LAKE, 1.45)])
]


def guardian(s):
    """Tip the brow towards the seats so the sockets, fangs and open throat separate in projection."""
    x = FALLS[-1][0]
    bone = np.array([.355, .298, .263])

    def face(u, v, w):
        u, v, w = np.broadcast_arrays(u, v, w)
        return np.stack([x + u, 15.26 + .9 * v + .436 * w, -.20 - .436 * v + .9 * w], -1)

    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 160, endpoint=False), np.linspace(-1.56, 1.57, 91))
    u, v, w = np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)
    front = smoothstep(-.08, -.62, v)
    low = smoothstep(-.23, -.82, w)
    px = u * (2.68 - .94 * low)
    pz = w * np.where(w < 0, 1.55, 2.45)
    py = 2.03 * v - 1.35 * low
    dx = np.abs(px) - 1.06
    eye = np.hypot(dx / .79, (pz - .14 - .33 * dx) / .77)
    nose = np.hypot(px / (.14 + .26 * smoothstep(-.19, -.94, pz)), (pz + .67) / .49)
    socket = smoothstep(1.02, .72, eye) * front
    hollow = np.maximum(socket, smoothstep(1.03, .76, nose) * front)
    brow = np.exp(-((eye - 1.1) / .2) ** 2) * front
    py += .89 * hollow - (.13 + .36 * smoothstep(.1, .75, pz)) * brow
    py -= .55 * np.exp(-((pz + .72) / .32) ** 2 - ((np.abs(px) - 1.62) / .57) ** 2) * front
    py += .12 * (fbm2(px * 2, pz * 2, 3) - .5)
    tint = bone * (1 - .97 * hollow[..., None])
    s.sheet(face(px, py, pz), BONE, tint.reshape(-1, 3), closed=True, smooth=True)
    bowls = []
    t = np.linspace(0, 2 * np.pi, 32, endpoint=False)
    for sign in (-1, 1):
        cx = sign * 1.06
        s.sheet(np.stack([face(cx + r * np.cos(t), -1.43, .14 + r * np.sin(t))
                          for r in (.001, .29)]), COAL, GOLD, closed=True, line=0)
        bowls.append((face(cx, -1.43, -.045), .51, 0))
        s.column(x + sign * 3.13, 14.2, LAKE, 6.2, .48, color=SLATE, broken=False)
        # Separate roots, worn incisors and longer hooked canines.
        for k, length in enumerate((.39, .44, .47, .77, .44)):
            q = (k + .5) * .278
            base = -1.27 + .42 * (q / 1.25) ** 2
            tooth = [face(sign * (q - .065 * h) + .158 * r * np.cos(t), -2.07 + q * .39 - .18 * np.sin(h * 3) + .17 * r * np.sin(t),
                          base - h * length)
                     for h, r in [(1, .095), (.78, .68), (.23, 1), (-.36, .83)]]
            s.sheet(np.stack(tooth), BONE, bone * 1.18, closed=True, smooth=True)
        s.lump(x + sign * 1.56, 14.85, LAKE - .3, .71, 3.22, bone * .76, BONE)
        # A continuous jaw curves around the torrent beneath the lower teeth.
        rows = []
        for j in np.linspace(-.6, 6, 16):
            radius = .25 * smoothstep(-.62, .2, j)
            rows.append(np.stack([x + sign * (1.09 + .115 * j + radius * np.cos(t)),
                                  t * 0 + 13.45 + .22 * j, -2.72 + j * .167 + radius * 1.65 * np.sin(t)], -1))
        s.sheet(np.stack(rows), BONE, bone, closed=True, smooth=True)
        for k in range(5):
            q = .93 + .14 * k
            s.lathe((x + sign * q, 13.42 + k * .23, -2.73 + k * .15),
                    [(.16, 0), (.162, .21), (.08, .37 + .055 * k), (.01, .54 + .055 * k)], BONE,
                    bone * 1.22, 10, lean=(-sign * .12, -.16))
    return bowls


CHAINS = [((-11, 12, 6), (-6.2, 12, 3.1)), ((-3.1, 13, 3.8), (.2, 13, 3.55)),
          ((5.9, 12, 3.55), (11, 10, 4.1))]


def build():
    s = Shapes(17)
    bowls = platform(s)
    more, seats = stands(s, gap=8.1)
    for x in np.arange(-12, 13, 1.1):
        y = 18.5 + s.rng.uniform(-1, 1)
        s.lump(x, y, LAKE - 1, 2.35, s.rng.uniform(11, 19), CLIFF * .76, ROCK, sides=9)
    for x in (-7.7, -6.78, -2.8, -.36, 7.6):
        s.lump(x, 15.53, LAKE - .3, 1.05, s.rng.uniform(5, 9), CLIFF, ROCK)
    for fall in FALLS:
        waterfall(s, *fall)
    for a, b in CHAINS:
        s.chain(swag(a, b, 1.65), .23)
    for x, y in [(-12, -4), (12, -4), (-8, -9), (9, -10), (-5, -13), (4, -13), (1, -18), (6, -20)]:
        s.lump(x, y, LAKE - .1, 1.2, s.rng.uniform(.6, 1.8))
    return s, bowls + guardian(s) + more, seats
