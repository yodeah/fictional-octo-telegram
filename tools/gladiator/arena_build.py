"""The showcase's arena in shapes: where everything stands, and its blocks, columns, spikes and rocks as meshes.

World units: x right, y away from the viewer, z up, the middle of the pit at 0. No Blender in here, so arena_paint.py can
share the layout.
"""

import numpy as np

from arena_noise import cells, fbm3, noise2, smoothstep

FLOOR, STONE, BRASS, IRON, ROCK, FALL, BONE, COAL, VOID = range(9)
LAKE = -3.             # how far below the floor the lava lies
PIT = (10.2, 6.9)      # a body stops here
RIM_IN, RIM_OUT = .14, 1.12     # the rim's stones, measured outward from the pit
RIM_TOP = .20

SLATE = np.array((.300, .262, .282))
PALE = np.array((.412, .348, .325))
DEEP = np.array((.215, .182, .205))
CLIFF = np.array((.250, .188, .186))
CLOTH = np.array((.400, .075, .070))
IVORY = np.array((.440, .385, .320))
GOLD = np.array((.560, .405, .190))
STEEL = np.array((.262, .245, .278))


def crags(u, v, seed):
    """How far split rock juts out, about -.5 to .5: tall slabs side by side, each with a face of its own."""
    bend = fbm3(np.stack([u * .7, v * .7, u * 0 + seed], -1), 2) - .5
    number, edge, ex, _ = cells(u * .95 + bend * .8, v * .48 + bend, .9, seed=seed)
    more, _, mx, _ = cells(u * 2.1 + bend, v * 1.2 + 9, .9, seed=seed + 1)
    lean = np.mod(number * 13.7, 1) - .5
    return (number - .5) * .85 + (more - .5) * .28 + lean * np.clip(edge, 0, .5) * .9 - .30 * smoothstep(.10, 0, edge)


class Ring:
    """An ellipse walked by its length, so that blocks along it come out equally long. `v` is outward, `w` up."""

    def __init__(self, a, b, cy=0.):
        self.a, self.b, self.cy = a, b, cy
        t = np.linspace(-np.pi, 3 * np.pi, 8001)
        step = np.hypot(np.diff(a * np.cos(t)), np.diff(b * np.sin(t)))
        self.t, self.s = t, np.r_[0, np.cumsum(step)]
        self.s -= np.interp(0, t, self.s)
        self.length = float(np.interp(2 * np.pi, t, self.s))

    def at(self, angle):
        return float(np.interp(angle, self.t, self.s))

    def angle(self, s):
        return np.interp(s, self.s, self.t)

    def map(self, s, v, w):
        t = np.interp(s, self.s, self.t)
        x, y = self.a * np.cos(t), self.b * np.sin(t)
        nx, ny = np.cos(t) / self.a, np.sin(t) / self.b
        long = np.hypot(nx, ny)
        return np.stack([x + nx / long * v, y + ny / long * v + self.cy, w * np.ones_like(x)], -1)

    def frame(self, s, v=0.):
        """A straight place on the ring: its own x runs along it, its y outward."""
        o = self.map(np.array([s]), np.array([v]), np.array([0.]))[0]
        n = self.map(np.array([s]), np.array([v + 1.]), np.array([0.]))[0] - o
        side = np.array((n[1], -n[0], 0))
        return lambda x, y, z: o + side * np.asarray(x)[..., None] + n * np.asarray(y)[..., None] + np.array((0, 0, 1.)) * np.asarray(z)[..., None]


PITRING, STANDS = Ring(*PIT), Ring(14.7, 11.5)
GATES = [np.radians(180 - 47.5), np.radians(47.5)]
# Fire bowls by their angle on the pit's edge (0 right, 90 at the back).
BOWLS = [np.radians(d) for d in (-64, -39.5, -17, 17.5, 66, 114, 162.5, 197, 219.5, 244)]
# Broken columns: angle, height, radius.
COLUMNS = [(np.radians(79), 2.1, .34), (np.radians(101), 3.1, .36), (np.radians(151), 2.3, .31), (np.radians(29), 1.5, .31), (np.radians(178), 1.35, .32), (np.radians(1), 2.4, .31)]
GRATES = [(0, 5.72, 2.3, 1.45, 0), (0, -5.72, 2.3, 1.45, 0), (-8.45, 0, 1.75, 2.15, 0), (8.45, 0, 1.75, 2.15, 0),
          (-6.15, 4.05, 1.85, 1.6, 36), (6.15, 4.05, 1.85, 1.6, -36), (-6.15, -4.05, 1.85, 1.6, -36), (6.15, -4.05, 1.85, 1.6, 36)]
GAP = 4.7              # half the opening between the stands, where the lava comes in


class Shapes:
    """Everything built so far. Each mesh carries paint, a tag that parts it from its neighbor by ink, a kind and the
    number of the cut-out it belongs to."""

    def __init__(self, seed=7):
        self.rng = np.random.default_rng(seed)
        self.verts, self.faces, self.smooth, self.paint, self.data = [], [], [], [], []
        self.count, self.piece, self.tags = 0, 0, 0

    def tag(self):
        self.tags += 1
        return (self.tags * .381966 + .05) % 1

    def add(self, verts, quads, kind, color, smooth=False, tag=None, line=1.):
        verts = np.asarray(verts, np.float32).reshape(-1, 3)
        color = np.broadcast_to(np.asarray(color, np.float32), (len(verts), 3))
        self.verts.append(verts)
        self.faces.append(np.asarray(quads, np.int32) + self.count)
        self.smooth.append(np.full(len(quads), smooth))
        self.paint.append(color)
        self.data.append(np.tile(np.array([self.tag() if tag is None else tag, kind / 16, self.piece / 128, line], np.float32), (len(verts), 1)))
        self.count += len(verts)

    def sheet(self, points, kind, color, closed=False, **more):
        """Quads over a grid of points (rows, columns, 3)."""
        n, m = points.shape[:2]
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m if closed else m - 1), indexing='ij')
        k = (j + 1) % m
        self.add(points, np.stack([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], -1).reshape(-1, 4), kind, color, **more)

    def block(self, place, lo, hi, kind=STONE, color=SLATE, c=.035, fine=.3, rough=.008, chip=.6, vary=.10, line=1.):
        """A hewn stone between two corners of the space that `place` maps from, its edges worn round and knocked off."""
        lo, hi = np.minimum(lo, hi).astype(float), np.maximum(lo, hi).astype(float)
        c = min(c, float((hi - lo).min()) * .45)
        rng = self.rng
        tag, tone = self.tag(), 1 + rng.uniform(-vary, vary)
        tint = np.asarray(color) * tone * (1 + rng.uniform(-.03, .03, 3))
        cuts = [np.r_[a, np.linspace(a + c, b - c, max(2, int(np.ceil((b - a) / fine)) + 1)), b] for a, b in zip(lo, hi)]
        offset = rng.uniform(0, 50, 3)
        for axis in range(3):
            i, j = [a for a in range(3) if a != axis]
            A, B = np.meshgrid(cuts[i], cuts[j], indexing='ij')
            for side in (0, 1):
                p = np.empty((*A.shape, 3))
                p[..., i], p[..., j], p[..., axis] = A, B, (hi if side else lo)[axis]
                core = np.clip(p, lo + c, hi - c)
                d = p - core
                long = np.linalg.norm(d, axis=-1, keepdims=True)
                p = core + d / np.maximum(long, 1e-9) * np.minimum(long, c)
                if chip:
                    # Knocked-off edges and corners, deeper where more sides meet.
                    n = fbm3(core * 2.6 + offset, 2)[..., None]
                    p -= d * smoothstep(.52, .74, n) * np.clip(long / c - .9, 0, 1) * chip * 5
                w = place(p[..., 0], p[..., 1], p[..., 2])
                if rough:
                    w = w + (np.stack([fbm3(w * 1.7 + offset + k * 9, 1) for k in range(3)], -1) - .5) * rough * 4
                self.sheet(w, kind, tint, tag=tag, line=line)

    def lathe(self, at, profile, kind=STONE, color=SLATE, sides=20, flutes=0, tag=None, line=1., lean=(0, 0)):
        """A turned shape; every band of its profile is an edge of its own."""
        a = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
        tag = self.tag() if tag is None else tag
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            rings = []
            for r, z in ((r0, z0), (r1, z1)):
                q = r * (1 - .10 * np.abs(np.cos(a * flutes / 2)) ** .6) if flutes else r
                rings.append(np.stack([at[0] + np.cos(a) * q + lean[0] * z, at[1] + np.sin(a) * q + lean[1] * z, np.full(sides, at[2] + z)], -1))
            self.sheet(np.stack(rings), kind, color, closed=True, smooth=not flutes, tag=tag, line=line)

    def column(self, x, y, z, height, radius, color=PALE, broken=True):
        frame = lambda u, v, w: np.stack([x + u, y + v, z + w], -1)
        r, rng = radius, self.rng
        self.block(frame, (-r * 1.45, -r * 1.45, 0), (r * 1.45, r * 1.45, .16), color=color * .9)
        self.lathe((x, y, z + .16), [(r * 1.3, 0), (r * 1.36, .05), (r * 1.3, .11), (r * 1.08, .13), (r * 1.08, .17)], color=color)
        at, top = .30, height
        while at < top - .05:
            tall = min(rng.uniform(.55, .85), top - at)
            if top - at - tall < .25:
                tall = top - at
            dx, dy = rng.uniform(-.025, .025, 2)
            last = at + tall >= top - .01
            a = np.linspace(0, 2 * np.pi, 49)[:-1]
            q = r * (1 - .10 * np.abs(np.cos(a * 6)) ** .5)
            tone, tag = color * rng.uniform(.9, 1.06), self.tag()
            end = np.full(48, at + tall)
            if last and broken:
                end = end + .28 * r / .3 * np.cos(a - rng.uniform(0, 6)) + (noise2(np.cos(a) * 2.5 + 7 * x, np.sin(a) * 2.5) - .5) * .5 - .2
            rows = [np.stack([x + dx + np.cos(a) * q * k, y + dy + np.sin(a) * q * k, z + h], -1) for h, k in ((np.full(48, at), .97), (np.full(48, at + .03), 1), (end - .03, 1), (end, .97))]
            self.sheet(np.stack(rows), STONE, tone, closed=True, tag=tag)
            inner = np.stack([rows[-1], np.array([x + dx, y + dy, 0]) + (rows[-1] - np.array([x + dx, y + dy, 0])) * np.array([.45, .45, 1]) + np.array([0, 0, .03]), np.tile(rows[-1].mean(0), (48, 1))])
            self.sheet(inner, STONE, tone * 1.05, closed=True, tag=tag)
            at += tall
        if not broken:
            self.lathe((x, y, z + height), [(r, 0), (r * 1.1, .06), (r * 1.45, .2)], color=color)
            self.block(frame, (-r * 1.6, -r * 1.6, height + .2), (r * 1.6, r * 1.6, height + .36), color=color)

    def spike(self, place, x, y, z, height, thick=.034):
        rng = self.rng
        lean = rng.normal(0, .025, 2)
        p = lambda u, v, w: place(x + u + lean[0] * w, y + v + lean[1] * w, z + w)
        tag = self.tag()
        a = np.linspace(0, 2 * np.pi, 7)[:-1]

        def ring(r, w, flat=1.):
            return p(np.cos(a) * r, np.sin(a) * r * flat, np.full(6, w))
        long = max(.34, height * .36)
        self.sheet(np.stack([ring(thick, 0), ring(thick, height - long)]), IRON, STEEL, closed=True, smooth=True, tag=tag)
        h = height - long
        self.sheet(np.stack([ring(thick * 1.9, h - .03), ring(thick * 1.9, h + .03)]), IRON, GOLD * .7, closed=True, smooth=True, tag=tag)
        self.sheet(np.stack([ring(thick * .9, h + .02, .6), ring(thick * 2.6, h + long * .30, .5), ring(thick * 1.5, h + long * .66, .5), ring(.001, height + .04)]), IRON, STEEL * 1.35, closed=True, tag=tag)

    def bowl(self, place, x, y, z, size=.42, tall=.62):
        """A fire bowl of bronze on a block of stone. Returns where its flame stands."""
        s = size
        self.block(lambda u, v, w: place(x + u, y + v, z + w), (-s * .95, -s * .95, 0), (s * .95, s * .95, .26), color=PALE * .82, c=.04)
        at = place(np.array(x), np.array(y), np.array(z + .26))
        t = tall - .26
        self.lathe(at, [(s * .62, 0), (s * .62, .05), (s * .34, .10), (s * .22, t * .42), (s * .34, t * .72), (s * .30, t * .74), (s * .66, t * .92), (s * .98, t * 1.28), (s * 1.08, t * 1.72), (s * 1.18, t * 1.76), (s * 1.18, t * 1.95), (s * 1.02, t * 1.97)], BRASS, GOLD * .86, 26)
        self.lathe(at, [(s * 1.02, t * 1.97), (s * .94, t * 1.70), (s * .5, t * 1.80), (.0, t * 1.86)], COAL, (.9, .3, .08), 26)
        return at + np.array((0, 0, t * 1.86))

    def lump(self, x, y, z, r, tall, color=CLIFF, kind=ROCK, seed=0, sides=11, rings=5):
        """A boulder of flat faces."""
        rng = np.random.default_rng(seed + int(abs(x) * 100) + int(abs(y) * 10))
        a = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
        rows = []
        for i in range(rings):
            k = i / (rings - 1)
            wide = r * np.sqrt(max(0, 1 - k ** 2.2)) * (1 + .1 * (i == 1))
            q = wide * (1 + rng.uniform(-.22, .22, sides))
            rows.append(np.stack([x + np.cos(a + i * .2) * q, y + np.sin(a + i * .2) * q, z + tall * k * (1 + rng.uniform(-.18, .10, sides) * (k > 0))], -1))
        self.sheet(np.stack(rows), kind, np.asarray(color) * rng.uniform(.88, 1.1), closed=True, line=.8)

    def chain(self, points, link=.17, kind=IRON, color=STEEL):
        points = np.asarray(points, float)
        far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
        s = np.arange(0, far[-1], link * 1.35)
        at = np.stack([np.interp(s, far, points[:, k]) for k in range(3)], -1)
        way = np.gradient(at, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        a, b = np.linspace(0, 2 * np.pi, 13)[:-1], np.linspace(0, 2 * np.pi, 6)[:-1]
        for i, (p, d) in enumerate(zip(at, way)):
            side = np.cross(d, (0, 0, 1.))
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            if i % 2:
                side, up = up * .9 + side * .43, side
            mid = d * np.cos(a)[:, None] * link + side * np.sin(a)[:, None] * link * .60
            out = mid / np.linalg.norm(mid, axis=1, keepdims=True)
            tube = p + mid[:, None] + (out[:, None] * np.cos(b)[None, :, None] + up * np.sin(b)[None, :, None]) * link * .23
            tube = np.concatenate([tube, tube[:1]])
            self.sheet(tube, kind, color, closed=True, smooth=True)


def swag(a, b, sag, n=60):
    t = np.linspace(0, 1, n)[:, None]
    p = np.asarray(a) * (1 - t) + np.asarray(b) * t
    p[:, 2] -= (4 * t * (1 - t))[:, 0] * sag
    return p


def rim(s, seats):
    """The pit's edge: coping stones, a carved course and rough rock down to the lava, and all that stands on it."""
    rng, ring = s.rng, PITRING
    at, end = 0., ring.length
    while at < end - .01:
        long = min(rng.uniform(1.0, 1.75), end - at)
        if end - at - long < .7:
            long = end - at
        up = RIM_TOP + rng.uniform(-.035, .03)
        s.block(ring.map, (at + .018, RIM_IN + rng.uniform(-.02, .03), -.3), (at + long - .018, RIM_OUT + rng.uniform(-.05, .05), up), color=SLATE * 1.12, c=.05, fine=.2, rough=.012, chip=.9)
        at += long
    # Below: a course of carved panels between piers, then the rock it was cut from. Only the near side is ever seen.
    lo, hi = ring.at(np.radians(-190)), ring.at(np.radians(10))
    count = 21
    for i in range(count):
        a, b = lo + (hi - lo) * i / count, lo + (hi - lo) * (i + 1) / count
        s.block(ring.map, (a, .5, -.95), (a + .42, 1.16, -.24), color=SLATE * 1.0, c=.04, chip=.8)
        s.block(ring.map, (a + .43, .5, -.95), (b - .01, 1.00, -.27), color=DEEP * 1.05, c=.03)
        s.block(ring.map, (a + .60, .9, -.80), (b - .18, 1.04, -.42), color=SLATE * .92, c=.03, chip=.5)
        s.block(ring.map, (a - .06, .5, -1.16), ((a + b) / 2 - .01, 1.22, -.96), color=SLATE * .95, c=.04, chip=.9)
        s.block(ring.map, ((a + b) / 2, .5, -1.16), (b - .07, 1.20, -.96), color=SLATE * .95, c=.04, chip=.9)
        # Bronze bosses that the chains hang from.
        if i % 2 == 0 and 1 < i < count - 1:
            f = ring.frame(a + .21)
            q = np.linspace(0, 2 * np.pi, 17)[:-1]
            s.sheet(np.stack([f(np.cos(q) * r, np.full(16, d), -.6 + np.sin(q) * r) for r, d in ((.15, 1.15), (.15, 1.21), (.10, 1.24), (.09, 1.20), (0, 1.21))]), BRASS, GOLD * .8, closed=True)
    u = np.linspace(lo, hi, 420)
    z = np.linspace(-1.15, LAKE - .3, 34)
    U, W = np.meshgrid(u, z)
    down = (-1.15 - W) / 2
    push = .80 + .28 * down + (fbm3(np.stack([U * .5, W * .5, W * 0 + 3], -1), 2) - .5) * (.3 + 1.6 * down) + crags(U, W, 3) * (.35 + .65 * down)
    s.sheet(ring.map(U, push, W), ROCK, CLIFF, line=.8, smooth=True)
    u = np.linspace(ring.at(np.radians(-10)), ring.at(np.radians(190)), 60)
    U, W = np.meshgrid(u, np.array([-.2, -1.6, LAKE - .2]))
    s.sheet(ring.map(U, 1. - .1 * W, W), ROCK, CLIFF, line=.8)

    bowls = []
    taken = []
    for angle in BOWLS:
        at = ring.at(angle)
        s.piece += 1
        tip = s.bowl(ring.frame(at), 0, .66, RIM_TOP - .02)
        bowls.append((tip, .66, s.piece))
        taken.append((at, .62))
    for angle, height, radius in COLUMNS:
        at = ring.at(angle)
        x, y, _ = ring.map(np.array([at]), np.array([.66]), np.array([0.]))[0]
        s.piece += 1
        s.column(x, y, RIM_TOP - .02, height, radius)
        for _ in range(4):
            a, b = rng.uniform(-.8, .8), rng.uniform(.30, .95)
            p = ring.map(np.array([at + a]), np.array([b]), np.array([0.]))[0]
            s.lump(p[0], p[1], RIM_TOP - .02, rng.uniform(.07, .16), rng.uniform(.08, .18), PALE * .9, STONE, seed=3, sides=7, rings=3)
        taken.append((at, .62))
    for angle in GATES:
        taken.append((ring.at(angle), 1.75))
    # Spikes in between, in short runs with some lost.
    marks = sorted(((a % ring.length), w) for a, w in taken)
    for (a, wa), (b, wb) in zip(marks, marks[1:] + [(marks[0][0] + ring.length, marks[0][1])]):
        start, stop = a + wa, b - wb
        if stop - start < .4:
            continue
        runs = max(1, round((stop - start) / 1.5))
        for r in range(runs):
            u0, u1 = start + (stop - start) * r / runs, start + (stop - start) * (r + 1) / runs
            s.piece += 1
            n = max(2, round((u1 - u0) / .30))
            near = np.sin(ring.angle(np.array([(u0 + u1) / 2]))[0]) < .1
            tall = .80 if near else 1.15
            for k in range(n):
                if rng.random() < .09:
                    continue
                s.spike(ring.map, u0 + (u1 - u0) * (k + .5) / n, .78, RIM_TOP - .02, tall * rng.uniform(.9, 1.08))
            s.block(ring.map, (u0 + .02, .755, RIM_TOP + tall * .30), (u1 - .02, .805, RIM_TOP + tall * .30 + .055), IRON, STEEL * .9, c=.012, chip=0, vary=.04)
            if not near and n > 3:
                x, y, z = ring.map(np.array([u0 + (u1 - u0) * (n // 2 + .5) / n]), np.array([.72]), np.array([RIM_TOP + tall * .86]))[0]
                skull(s, x, y, z, .19)
    s.piece = 0
    for degrees in (72, 108, 153.5, 26, 121, 58):
        x, y, z = ring.map(np.array([ring.at(np.radians(degrees))]), np.array([.42]), np.array([RIM_TOP]))[0]
        skull(s, x, y, z + .13, .16)
    return bowls


def gate(s, angle):
    ring = PITRING
    f = ring.frame(ring.at(angle), .74)
    c = PALE * 1.02
    s.block(f, (-1.62, -.50, -.3), (1.62, .8, RIM_TOP + .08), color=SLATE * 1.1, c=.05)
    z0 = RIM_TOP + .08
    for side in (-1, 1):
        s.block(f, (side * .92, -.40, z0), (side * 1.52, .4, z0 + .22), color=c)
        for k in range(3):
            s.block(f, (side * .98, -.32, z0 + .22 + k * .47), (side * 1.46, .36, z0 + .67 + k * .47), color=c, chip=.9)
        s.block(f, (side * .90, -.40, z0 + 1.63), (side * 1.54, .4, z0 + 1.80), color=c * 1.05)
        for q in (-.05, .1):
            s.block(f, (side * (1.22 + q) - .025, -.345, z0 + .35), (side * (1.22 + q) + .025, -.3, z0 + 1.5), color=c * .8, c=.012, chip=0)
    zc = z0 + 1.80
    # The arch: nine wedges round a half circle.
    for k in range(9):
        a0, a1 = np.pi * k / 9 + .012, np.pi * (k + 1) / 9 - .012
        key = k == 4
        s.block(lambda a, y, r: f(np.cos(a) * r, y, zc + np.sin(a) * r * .86), (a0, -.38 - .06 * key, .93), (a1, .36, 1.42 + .10 * key), color=(GOLD if key else c), kind=BRASS if key else STONE, fine=.12)
    for side in (-1, 1):
        s.block(f, (side * 1.0, -.26, zc), (side * 1.46, .3, zc + 1.18), color=c * .82)
    s.block(f, (-1.62, -.44, zc + 1.20), (1.62, .42, zc + 1.38), color=c, chip=.9)
    # A low gable of two slopes, its field carved, bronze scrolls on its peak and corners.
    for side in (-1, 1):
        slope = lambda x, y, z: f(x, y, zc + 1.38 + (1.62 - np.abs(x)) * .34 + z)
        s.block(slope, (side * .01, -.52, .0), (side * 1.70, .46, .17), color=DEEP * 1.25, chip=.9, fine=.25)
    q = np.array([(-1.5, 0), (0, .5), (1.5, 0)])
    s.sheet(np.stack([f(np.linspace(-1.5, 1.5, 13), np.full(13, -.34), np.full(13, zc + 1.36)), f(np.linspace(-1.5, 1.5, 13), np.full(13, -.34), zc + 1.40 + (1.5 - np.abs(np.linspace(-1.5, 1.5, 13))) * .34)]), STONE, c * .8)
    for x, z, r in ((0, zc + 2.02, .19), (-1.58, zc + 1.62, .13), (1.58, zc + 1.62, .13), (0, zc + 1.58, .12)):
        a = np.linspace(0, 2 * np.pi, 21)[:-1]
        d = -.46 if z > zc + 1.6 or x else -.42
        s.sheet(np.stack([f(x + np.cos(a) * r * k, np.full(20, d - h), z + np.sin(a) * r * k) for k, h in ((1, -.1), (1, 0), (.72, .05), (.62, .01), (.36, .02), (.2, .06), (0, .07))]), BRASS, GOLD, closed=True)
        for m in (-1, 1):
            a = np.linspace(0, 2 * np.pi, 13)[:-1]
            s.sheet(np.stack([f(x + m * r * 1.35 + np.cos(a) * r * .5 * k, np.full(12, d - h), z - r * .5 + np.sin(a) * r * .5 * k) for k, h in ((1, -.1), (1, 0), (.5, .03), (0, .0))]), BRASS, GOLD * .9, closed=True)
    # The way down behind bars.
    s.sheet(np.stack([f(np.array([-1.1, 1.1]), np.array([.25, .25]), np.array([z, z])) for z in (z0 - .1, zc + 1.0)]), VOID, (.10, .03, .035))
    for x in np.linspace(-.78, .78, 7):
        s.block(f, (x - .03, -.05, z0), (x + .03, .01, zc + .88), IRON, STEEL * 1.05, c=.014, chip=0)
    for z in (z0 + .35, z0 + .95, z0 + 1.55, z0 + 2.15):
        s.block(f, (-.92, -.075, z), (.92, -.03, z + .065), IRON, STEEL * 1.05, c=.014, chip=0)
    # A bridge of rock to the stands.
    s.block(f, (-1.5, .7, -.75), (1.5, 6., .05), color=DEEP, fine=.5)


def stands(s, gap=GAP):
    """Two wings of steps with a balustrade, over a wall that runs down into the lava. Returns the bowls on its piers and
    the seats of the dead."""
    rng, ring = s.rng, STANDS
    open_ = np.arccos(gap / ring.a)
    wings = [(ring.at(np.radians(-14)), ring.at(open_)), (ring.at(np.pi - open_), ring.at(np.pi + np.radians(14)))]
    bowls, seats = [], []
    base, tiers = .42, 9
    for side, (lo, hi) in zip((1, -1), wings):
        length = hi - lo
        bays = 7
        for i in range(bays + 1):
            u = lo + length * i / bays
            last = i == (bays if side == 1 else 0)
            w = .46 if last else .27
            s.block(ring.map, (u - w, -.30 - .1 * last, base - .1), (u + w, .34, base + 1.02 + .1 * last), color=PALE, c=.045, chip=.9)
            s.block(ring.map, (u - w - .08, -.38 - .1 * last, base + 1.02 + .1 * last), (u + w + .08, .42, base + 1.17 + .1 * last), color=PALE * 1.05, c=.04)
            s.block(ring.map, (u - w * .6, -.36 - .1 * last, base + .22), (u + w * .6, -.25, base + .82), color=PALE * .84, c=.03, chip=.4)
            s.block(ring.map, (u - w * 1.1, -.34, LAKE + .7), (u + w * 1.1, .3, base - .16), color=DEEP * 1.1, c=.05, chip=1.)
            if last:
                banner(s, u, .34, base - .10, 1.9)
            if last or i in ((3,) if side == 1 else (4,)):
                p = ring.frame(u)
                tip = s.bowl(p, 0, 0, base + 1.17 + .1 * last, .40 if last else .32)
                bowls.append((tip, .62 if last else .5, 0))
            if i == bays:
                break
            if i in ((1, 2, 4, 5) if side == 1 else (1, 2, 4, 5)):
                banner(s, u + length / bays / 2, .42, base - .12, 1.75)
            a, b = u + .27, lo + length * (i + 1) / bays - .27
            s.block(ring.map, (a, -.24, base - .02), (b, .24, base + .15), color=PALE * .92)
            s.block(ring.map, (a, -.26, base + .80), (b, .26, base + .98), color=PALE * 1.04, c=.045, chip=.9)
            n = round((b - a) / .30)
            for k in range(n):
                if rng.random() < .05:
                    continue
                p = ring.map(np.array([a + (b - a) * (k + .5) / n]), np.array([0.]), np.array([base + .15]))[0]
                s.lathe(p, [(.10, 0), (.10, .05), (.055, .08), (.105, .22), (.095, .32), (.045, .47), (.075, .52), (.10, .57), (.10, .65)], color=PALE * rng.uniform(.88, 1.02), sides=12)
            # The wall under it in three courses.
            for course, (z0, z1, d) in enumerate(((base - .22, base + .0, -.34), (base - .85, base - .22, -.12), (base - 1.5, base - .85, -.08))):
                x = u
                while x < u + length / bays - .02:
                    w = min(rng.uniform(.8, 1.4), u + length / bays - x)
                    s.block(ring.map, (x + .01, d, z0 + .01), (x + w - .01, .5, z1 - .01), color=(SLATE if course else PALE * .9) * .95, c=.04, chip=.9)
                    x += w
        U, W = np.meshgrid(np.linspace(lo, hi, 230), np.linspace(base - 1.45, LAKE - .3, 30))
        down = (base - 1.45 - W) / 2
        s.sheet(ring.map(U, -.05 - .5 * down - ((fbm3(np.stack([U * .5, W * .5, W * 0 + 9 * side], -1), 2) - .5) * 1.2 + crags(U, W, 6 + side)) * np.clip(down * 2, 0, 1), W), ROCK, CLIFF, line=.8, smooth=True)
        # The steps, with two stairs through them.
        aisles = [lo + length * k for k in (.30, .68)]
        for t in range(tiers):
            v0, v1, top = .30 + t * .98, .30 + (t + 1) * .98, base + .44 * t
            x = lo
            while x < hi - .02:
                w = min(rng.uniform(1.2, 2.2), hi - x)
                if hi - x - w < .6:
                    w = hi - x
                s.block(ring.map, (x + .008, v0, top - .5), (x + w - .008, v1 + .1, top), color=(DEEP * 1.12 if t % 2 else DEEP * 1.22), c=.03, fine=.5, chip=.9)
                # A worn lip along the front of the step.
                s.block(ring.map, (x + .012, v0 - .07, top - .10), (x + w - .012, v0 + .17, top + .025), color=PALE * rng.uniform(.86, 1.), c=.03, fine=.25, chip=1.)
                x += w
            for at in aisles:
                for k in range(3):
                    s.block(ring.map, (at - .42, v0 + k * .33 - .02, top - .4), (at + .42, v1, top + .035 + k * .147), color=SLATE * 1.05, c=.02, fine=.5)
            if t < 8:
                x = lo + rng.uniform(.4, .9)
                while x < hi - .5:
                    if all(abs(x - at) > .75 for at in aisles) and rng.random() > .16:
                        deep, high, tall = v0 + .52 + rng.uniform(-.1, .1), top, 1.32 * rng.uniform(.92, 1.06)
                        # The rail would hide the feet of the first row, so they perch on it, clear of the fire bowls.
                        if t == 0:
                            deep, high = .02, base + .98
                        p = ring.map(np.array([x]), np.array([deep]), np.array([high]))[0]
                        if t or all(np.hypot(*(p[:2] - tip[:2])) > 1. for tip, *_ in bowls):
                            seats.append((*p, tall))
                    x += rng.uniform(.95, 1.5)
        # Behind the last step a wall with columns, for whoever sees that high.
        v, top = .30 + tiers * .98, base + .44 * (tiers - 1)
        x = lo
        while x < hi - .3:
            w = min(2.4, hi - x)
            s.block(ring.map, (x + .02, v + .5, top - .6), (x + w - .02, v + 1.2, top + 2.6), color=DEEP * .9, fine=.6)
            s.block(ring.map, (x + .55, v + .42, top), (x + w - .55, v + .60, top + 1.7), color=(.10, .035, .04), kind=VOID, fine=.6)
            s.block(ring.map, (x, v + .2, top + 2.6), (x + w, v + 1.3, top + 3.0), color=SLATE, fine=.6, chip=.9)
            p = ring.map(np.array([x + .1]), np.array([v + .3]), np.array([top]))[0]
            s.column(*p, 2.25, .24, SLATE * 1.1, broken=False)
            x += w
    return bowls, seats


def valley(y):
    """Where the lava comes in: the river's middle, half its width and how high it lies."""
    middle = .55 * np.sin(y * .55 + .4)
    half = np.interp(y, [9, 11.5, 14, 16.5, 19, 22, 30], [6, 4.6, 2.9, 1.75, 2.2, 1.5, 1.2])
    height = LAKE + 4.4 * smoothstep(13.3, 16.8, y) + 5.0 * smoothstep(19.0, 22.6, y) + .10 * np.clip(y - 14, 0, 99)
    return middle, half, height


def cavern(s):
    rng = s.rng
    x, y = np.meshgrid(np.linspace(-9, 9, 121), np.linspace(10.4, 27, 111))
    x = x + (fbm3(np.stack([x, y, x * 0], -1) * 1.9, 1) - .5) * .16
    m, half, h = valley(y)
    off = np.abs(x - m) - half * (1 + .35 * (fbm3(np.stack([x * .2, y * .9, x * 0 + 4], -1), 2) - .5))
    n = fbm3(np.stack([x * .55, y * .55, x * 0], -1), 3)
    # Up from the river in ledges, as if the rock had split along its layers.
    rise = np.clip(off + .10, 0, 9) * (1.05 + 1.5 * n) + smoothstep(1.2, 2.6, off) * 1.2 * n
    ledge = 1.05 + .3 * fbm3(np.stack([x * .3, y * .3, x * 0 + 8], -1), 1)
    # The ridge falls away toward the seats, so that they end behind it and not under it.
    rise = np.minimum(rise, 5.6 - 1.35 * np.clip(np.abs(x) - 3.2, 0, 9) + 1.6 * (n - .5) + .16 * (y - 11))
    rise = rise + crags(x * 1.1 + y * .4, y * 1.1 - x * .3, 11) * np.clip(off, 0, 1) * 1.1
    k = rise / ledge
    rise = (np.floor(k) + smoothstep(.0, .34, k - np.floor(k)) * .86 + .14 * (k - np.floor(k))) * ledge
    s.sheet(np.stack([x, y, h - .35 + rise], -1)[::-1], ROCK, CLIFF * 1.05, line=.8)
    # The river itself, falling in two steps.
    v = np.linspace(10.3, 28, 180)
    m, half, h = valley(v)
    u = np.linspace(-1.4, 1.4, 9)
    s.sheet(np.stack([m[:, None] + half[:, None] * u, np.repeat(v[:, None], 9, 1), np.repeat(h[:, None], 9, 1)], -1), FALL, (1, .4, .1), smooth=True, tag=.5, line=0)
    for px, py, r, t in ((-1.1, 17.6, .5, .5), (1.3, 18.4, .4, .4), (1.0, 12.4, .75, .45), (-1.9, 11.6, .6, .34), (-.2, 14.0, .35, .5), (2.7, 11.0, .5, .3)):
        s.lump(px, py, valley(py)[2] - .1, r, t + .1)
    # The cave behind it all and what hangs from its roof.
    x, z = np.meshgrid(np.linspace(-17, 17, 80), np.linspace(-1, 22, 50))
    n = fbm3(np.stack([x * .35, z * .25, x * 0 + 2], -1), 3)
    s.sheet(np.stack([x + (n - .5), 27.5 + 5 * (n - .5) - np.clip(z - 8, 0, 20) * .35, z], -1), ROCK, CLIFF * .78, line=.6)
    for i in range(34):
        px, py = rng.uniform(-15, 15), rng.uniform(17, 24)
        tip = rng.uniform(6, 11) + .10 * abs(px) - (py - 17) * .5
        r = rng.uniform(.35, 1.0)
        a = np.linspace(0, 2 * np.pi, 8)[:-1]
        rows = [np.stack([px + np.cos(a) * r * k * (1 + rng.uniform(-.2, .2, 7)), py + np.sin(a) * r * k, np.full(7, tip + q)], -1) for k, q in ((.01, 0), (.22, .9), (.5, 2.4), (.8, 4.5), (1.3, 9), (1.6, 14))]
        s.sheet(np.stack(rows), ROCK, CLIFF * .85, closed=True, line=.7)


def lake(s):
    """Rocks, sunken ruins and chains in the lava round the pit."""
    rng = s.rng
    for x, y, r, t in ((-13.1, -4.4, .9, .5), (-12.2, -7.4, .7, .4), (13.0, -4.9, 1.0, .55), (12.0, -8.0, .55, .35), (-14.2, -1.2, .7, .4), (14.1, -.9, .6, .4), (-10.4, -10.9, 1.2, .7), (10.8, -11.4, 1.0, .5),
                       (-4.5, -13.4, .8, .45), (3.4, -13.1, .6, .35), (6.6, -14.9, 1.3, .7), (-7.8, -15.6, 1.0, .6), (0, -16.8, 1.1, .5), (-13, -16.6, 1.7, 1.3), (13.2, -17.4, 1.9, 1.5), (4, -20.5, 1.2, .6), (-4.6, -21.2, 1.7, 1.0),
                       (9.4, -23.6, 1.6, .9), (-11, -24.6, 2.1, 1.5), (0, -26.4, 1.6, .7), (13.6, -28, 2., 1.4), (-13.4, -30.5, 1.6, 1), (5.4, -29.6, 1.7, .9), (-5.2, -30.4, 1.5, .8)):
        s.lump(x, y, LAKE - .12, r, t, sides=13)
        for _ in range(3):
            a = rng.uniform(0, 6.3)
            s.lump(x + np.cos(a) * r * 1.5, y + np.sin(a) * r * 1.5, LAKE - .06, r * rng.uniform(.18, .34), t * .4, sides=8, rings=3)
    # Drowned columns, for tall phones.
    for x, y, h, r in ((-9.2, -17.8, 3.4, .55), (10.9, -20.4, 4.2, .6), (7.7, -26, 2.8, .55), (-7.4, -27.2, 3.8, .6), (2.4, -23.6, 1.6, .5)):
        s.lump(x, y, LAKE - .1, r * 2.3, .35)
        s.column(x, y, LAKE + .1, h, r, SLATE * 1.1)
    ring = PITRING
    for side in (-1, 1):
        for degrees, far in ((-33, (15.6, -8.4, -1.4)), (-19, (15.8, -4.6, -.8)), (-55, (12.6, -13.6, LAKE - .2))):
            a = np.radians(degrees if side == 1 else 180 - degrees)
            u = ring.at(a)
            p = ring.map(np.array([u]), np.array([1.2]), np.array([-.62]))[0]
            s.chain(swag(p, (far[0] * side, far[1], far[2]), 1.0 if far[2] > -2 else .5), link=.20)
    # Garlands of chain from boss to boss, and loose ends.
    lo, hi = ring.at(np.radians(-190)), ring.at(np.radians(10))
    boss = [lo + (hi - lo) * i / 21 + .21 for i in range(2, 20, 2)]
    hook = lambda u: ring.map(np.array([u]), np.array([1.24]), np.array([-.62]))[0]
    for k, (a, b) in enumerate(zip(boss, boss[1:])):
        if k in (2, 5):
            p = hook(a)
            s.chain(np.linspace(p, p + (0, -.05, -1.25 - .3 * (k == 5)), 20), link=.13)
        else:
            u = np.linspace(a, b, 40)
            p = ring.map(u, np.full(40, 1.27), -.62 - .62 * 4 * (u - a) * (b - u) / (b - a) ** 2)
            s.chain(p, link=.13)


def skull(s, x, y, z, r):
    """Looking at the viewer: a brow, sockets, cheekbones and teeth."""
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 29)[:-1], np.linspace(-np.pi / 2, np.pi / 2, 18))
    u, v, w = np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)
    front = np.clip(-v, 0, 1)
    low = smoothstep(-.05, -.75, w)
    q = np.stack([x + u * r * (.86 - .30 * low), y + v * r * (1 - .10 * low), z + w * r * np.where(w < 0, 1.18, 1.)], -1)
    socket = sum(np.exp(-(((u - m * .36) / .20) ** 2 + ((w + .02) / .20) ** 2)) for m in (-1, 1)) * front
    nose = np.exp(-((u / .09) ** 2 + ((w + .40) / .13) ** 2)) * front
    teeth = front * (np.abs(w + .74) < .13) * (np.abs(np.sin(a * 13)) < .4)
    q[..., 1] += (socket * .34 + nose * .2) * r
    dark = np.clip(socket * 1.7 + nose * 1.6 + teeth * .7, 0, 1)[..., None]
    s.sheet(q, STONE, (IVORY * (1 - dark) + np.array((.07, .035, .045)) * dark).reshape(-1, 3), closed=True, smooth=True, line=.7)


def banner(s, u, wide, top, long):
    """A torn cloth with an obol on it, hung on the wall under the seats."""
    rng = s.rng
    a, b = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 30))
    ragged = 1 - .16 * noise2(a * 5 + u, a * 0 + 3) - .10 * np.abs(a)
    away = -.42 - .07 * np.sin(a * 5 + b * 2 + u) * (b + .15)
    p = STANDS.map(u + a * wide * (1 - .06 * b), away, top - b * ragged * long)
    r = np.hypot(a * wide, (b * ragged - .42) * long)
    coin = (np.abs(r - wide * .56) < .045) | (r < wide * .22) | ((np.abs(a) > .80) & (np.abs(a) < .90))
    tone = CLOTH * (1 - .35 * b[..., None]) * (1 + .25 * np.sin(a * 5 + b * 2 + u + 1.3))[..., None]
    s.sheet(p[:, ::-1], STONE, np.where(coin[..., None], GOLD * .75, tone)[:, ::-1].reshape(-1, 3), smooth=True)
    s.block(STANDS.map, (u - wide * 1.12, -.50, top - .04), (u + wide * 1.12, -.42, top + .03), IRON, GOLD * .8, c=.02, chip=0)


def build(seed=7):
    s = Shapes(seed)
    ring = PITRING
    # The floor: a flat sheet that arena_paint.py paints. It reaches under the rim.
    t = np.linspace(0, 2 * np.pi, 97)[:-1]
    s.sheet(np.stack([np.stack([np.cos(t) * (PIT[0] + .3) * k, np.sin(t) * (PIT[1] + .3) * k, t * 0], -1) for k in (1, .5, .001)]), FLOOR, SLATE, closed=True, tag=0., line=1)
    bowls = rim(s, None)
    first = s.tags
    for angle in GATES:
        gate(s, angle)
    more, seats = stands(s)
    cavern(s)
    lake(s)
    return s, bowls + more, seats


def barred(x, y, gx, gy, w, h, turn, room=.22):
    """Whether a point lies in a grate or its frame."""
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    px, py = x - gx, y - gy
    return abs(px * c + py * s) < w / 2 + room and abs(-px * s + py * c) < h / 2 + room


def cracks(seed=5):
    """Glowing cracks: they run in from the rim, fork and thin out. Lists of (x0, y0, w0, x1, y1, w1)."""
    rng = np.random.default_rng(seed)
    lines, heads = [], []

    def walk(x, y, way, wide, steps):
        for i in range(steps):
            long = rng.uniform(.16, .36)
            way += rng.normal(0, .42)
            # Round the grates, not under them.
            for turn in (0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2., -2.):
                ahead = x + np.cos(way + turn) * (long + .12), y + np.sin(way + turn) * (long + .12)
                if not any(barred(*ahead, *spec) for spec in GRATES):
                    way += turn
                    break
            nx, ny, w = x + np.cos(way) * long, y + np.sin(way) * long, wide * (1 - (i + 1) / steps)
            if np.hypot(nx / 7.0, ny / 5.3) < 1:
                return
            lines.append((x, y, wide * (1 - i / steps), nx, ny, w))
            if i > 0 and rng.random() < .30 and steps - i > 3:
                walk(nx, ny, way + rng.choice((-1, 1)) * rng.uniform(.6, 1.2), w * .7, (steps - i) // 2 + 1)
            x, y = nx, ny

    for degrees in (-88 + 17, -48, -27, -9, 19, 36, 62, 108, 133, 158, 171, 201, 212, 231, 262):
        a = np.radians(degrees + rng.uniform(-3, 3))
        x, y = np.cos(a) * (PIT[0] + .25), np.sin(a) * (PIT[1] + .25)
        walk(x, y, np.arctan2(-y, -x) + rng.normal(0, .5), rng.uniform(.055, .10), int(rng.integers(6, 11)))
        heads.append((x * .955, y * .955))
    return np.array(lines), heads
