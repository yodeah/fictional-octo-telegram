"""Noise and cells for the arena, in plain numpy. `period` makes a pattern repeat after that many cells."""

import numpy as np

_rng = np.random.default_rng(20)
_T2 = _rng.random((256, 256), dtype=np.float32)
_T3 = _rng.random((64, 64, 64), dtype=np.float32)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise2(x, y, period=256):
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32)
    i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    i0, j0, i1, j1 = i % period, j % period, (i + 1) % period, (j + 1) % period
    i0, j0, i1, j1 = i0 & 255, j0 & 255, i1 & 255, j1 & 255
    a, b = _T2[i0, j0], _T2[i0, j1]
    return (a + (_T2[i1, j0] - a) * u) * (1 - v) + (b + (_T2[i1, j1] - b) * u) * v


def fbm2(x, y, octaves=3, period=256):
    out, size, total = 0, 1., 0
    for k in range(octaves):
        out = out + noise2(x * 2 ** k + k * 37, y * 2 ** k + k * 53, min(256, period * 2 ** k)) * size
        total += size
        size *= .5
    return out / total


def fbm3(p, octaves=2):
    p = np.asarray(p, np.float32)
    out, size, total = 0, 1., 0
    for k in range(octaves):
        q = p * 2 ** k + k * 17
        i = np.floor(q).astype(np.int32)
        f = q - i
        f = f * f * (3 - 2 * f)
        a, b = i & 63, (i + 1) & 63
        r = 0
        for c in range(8):
            ix = [(b if c >> d & 1 else a)[..., d] for d in range(3)]
            w = 1
            for d in range(3):
                w = w * (f[..., d] if c >> d & 1 else 1 - f[..., d])
            r = r + _T3[ix[0], ix[1], ix[2]] * w
        out = out + r * size
        total += size
        size *= .5
    return out / total


def cells(x, y, jitter=.8, period=256, seed=0):
    """Irregular stones: a number for each, how far a point is from the joint, and which way that joint lies."""
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32)
    i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)

    def spot(di, dj):
        a, b = ((i + di) % period + seed * 71) & 255, ((j + dj) % period + seed * 29) & 255
        return i + di + .5 + (_T2[a, b] - .5) * jitter - x, j + dj + .5 + (_T2[b ^ 129, a] - .5) * jitter - y, _T2[(a + 91) & 255, (b + 47) & 255]

    best = np.full(x.shape, 9, np.float32)
    bx, by, number = np.zeros_like(x), np.zeros_like(x), np.zeros_like(x)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            dx, dy, n = spot(di, dj)
            d = dx * dx + dy * dy
            m = d < best
            best, bx, by, number = np.where(m, d, best), np.where(m, dx, bx), np.where(m, dy, by), np.where(m, n, number)
    edge = np.full(x.shape, 9, np.float32)
    ex, ey = np.zeros_like(x), np.zeros_like(x)
    for di in (-2, -1, 0, 1, 2):
        for dj in (-2, -1, 0, 1, 2):
            if abs(di) + abs(dj) == 4:
                continue
            dx, dy, _ = spot(di, dj)
            qx, qy = dx - bx, dy - by
            long = np.sqrt(qx * qx + qy * qy)
            same = long < 1e-4
            d = np.where(same, 9, ((bx + dx) * qx + (by + dy) * qy) * .5 / np.maximum(long, 1e-4))
            m = d < edge
            edge, ex, ey = np.where(m, d, edge), np.where(m, qx / np.maximum(long, 1e-4), ex), np.where(m, qy / np.maximum(long, 1e-4), ey)
    return number, edge, ex, ey
