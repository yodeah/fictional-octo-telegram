"""A small sculpting kernel: smooth signed-distance shapes on a grid, meshed with surface nets."""

import numpy as np


def vec(*v):
    return np.array(v[0] if len(v) == 1 else v, dtype=np.float32)


def unit(v):
    v = np.asarray(v, dtype=np.float32)
    return v / max(1e-9, float(np.linalg.norm(v)))


def frame(x, z):
    """Orthonormal columns: x kept, z made perpendicular to it, y = z cross x."""
    x = unit(x)
    z = np.asarray(z, dtype=np.float32)
    z = z - x * float(z @ x)
    if np.linalg.norm(z) < 1e-4:
        z = np.cross(x, vec(0, 1, 0))
    z = unit(z)
    return np.stack([x, np.cross(z, x), z], axis=1)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k):
    return -smin(-a, -b, k)


# ---- Shapes: each returns (low corner, high corner, distance function of x, y, z) ----

def ellipsoid(center, radii, axes=None):
    c, r = vec(center), vec(radii)
    m = np.eye(3, dtype=np.float32) if axes is None else np.asarray(axes, dtype=np.float32)
    reach = np.sqrt((m ** 2) @ (r ** 2))

    def dist(x, y, z):
        x, y, z = x - c[0], y - c[1], z - c[2]
        u = [(x * m[0, i] + y * m[1, i] + z * m[2, i]) / r[i] for i in range(3)]
        k0 = np.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2)
        k1 = np.sqrt((u[0] / r[0]) ** 2 + (u[1] / r[1]) ** 2 + (u[2] / r[2]) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    return c - reach, c + reach, dist


def cone(a, b, ra, rb=None):
    """A capsule whose radius runs from ra to rb."""
    a, b, rb = vec(a), vec(b), ra if rb is None else rb
    ab = b - a
    size = max(1e-9, float(ab @ ab))
    r = max(ra, rb)

    def dist(x, y, z):
        px, py, pz = x - a[0], y - a[1], z - a[2]
        t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / size, 0, 1)
        return np.sqrt((px - t * ab[0]) ** 2 + (py - t * ab[1]) ** 2 + (pz - t * ab[2]) ** 2) - (ra + (rb - ra) * t)

    return np.minimum(a, b) - r, np.maximum(a, b) + r, dist


def box(center, half, axes=None, radius=.01):
    c, h = vec(center), vec(half)
    m = np.eye(3, dtype=np.float32) if axes is None else np.asarray(axes, dtype=np.float32)
    reach = np.abs(m) @ h

    def dist(x, y, z):
        x, y, z = x - c[0], y - c[1], z - c[2]
        q = [np.abs(x * m[0, i] + y * m[1, i] + z * m[2, i]) - h[i] + radius for i in range(3)]
        out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
        return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - radius

    return c - reach, c + reach, dist


def tube(points, radii):
    """Capsules along a polyline, as one shape."""
    points = [vec(p) for p in points]
    radii = [radii] * len(points) if np.isscalar(radii) else radii
    parts = [cone(a, b, ra, rb) for a, b, ra, rb in zip(points, points[1:], radii, radii[1:])]

    def dist(x, y, z):
        d = parts[0][2](x, y, z)
        for part in parts[1:]:
            d = np.minimum(d, part[2](x, y, z))
        return d

    return np.min([p[0] for p in parts], axis=0), np.max([p[1] for p in parts], axis=0), dist


class Field:
    """Distances on a regular grid. Shapes only touch the cells near them, so many small ones stay cheap."""

    def __init__(self, low, high, step):
        self.low, self.step = vec(low), float(step)
        self.shape = tuple(int(np.ceil((h - l) / step)) + 1 for l, h in zip(low, high))
        self.d = np.full(self.shape, 9.0, dtype=np.float32)

    def copy(self):
        other = object.__new__(Field)
        other.low, other.step, other.shape, other.d = self.low, self.step, self.shape, self.d.copy()
        return other

    def axes(self, area=None):
        area = area or tuple(slice(0, n) for n in self.shape)
        x, y, z = (self.low[i] + self.step * np.arange(s.start, s.stop, dtype=np.float32) for i, s in enumerate(area))
        return x[:, None, None], y[None, :, None], z[None, None, :]

    def area(self, low, high, margin):
        out = []
        for i in range(3):
            a = int(np.floor((low[i] - margin - self.low[i]) / self.step))
            b = int(np.ceil((high[i] + margin - self.low[i]) / self.step)) + 1
            a, b = max(0, a), min(self.shape[i], b)
            if a >= b:
                return None
            out.append(slice(a, b))
        return tuple(out)

    def add(self, shape, k=.0):
        area = self.area(shape[0], shape[1], k + 4 * self.step)
        if area:
            self.d[area] = smin(self.d[area], shape[2](*self.axes(area)), k)
        return self

    def cut(self, shape, k=.0):
        area = self.area(shape[0], shape[1], k + 2 * self.step)
        if area:
            self.d[area] = smax(self.d[area], -shape[2](*self.axes(area)), k)
        return self

    def sample(self, points):
        """Trilinear distance at each row of points."""
        g = (np.asarray(points, dtype=np.float32) - self.low) / self.step
        g = np.clip(g, 0, np.array(self.shape) - 1.001)
        i = g.astype(np.int32)
        f = g - i
        d = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    d = d + w * self.d[i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz]
        return d

    def normals(self, points):
        e = self.step
        out = np.stack([self.sample(points + e * np.eye(3, dtype=np.float32)[i]) - self.sample(points - e * np.eye(3, dtype=np.float32)[i])
                        for i in range(3)], axis=1)
        return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)

    def mesh(self):
        """Surface nets: a vertex in every crossed cell, a quad around every crossed edge."""
        full = self.d < 0
        if not full.any():
            return np.zeros((0, 3), np.float32), np.zeros((0, 4), np.int32)
        # Only the box the shape fills is worth walking.
        box, start = [], []
        for axis in range(3):
            on = np.flatnonzero(full.any(axis=tuple(i for i in range(3) if i != axis)))
            box.append(slice(max(0, on[0] - 2), min(self.shape[axis], on[-1] + 3)))
            start.append(box[-1].start)
        d, inside = self.d[tuple(box)], full[tuple(box)]
        low, shape = self.low + self.step * vec(start), d.shape
        corners = [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]
        n = [s - 1 for s in shape]

        def corner(a, c):
            return a[c[0]:c[0] + n[0], c[1]:c[1] + n[1], c[2]:c[2] + n[2]]

        count = sum(corner(inside, c).astype(np.int8) for c in corners)
        crossed = (count > 0) & (count < 8)
        cells = np.argwhere(crossed)
        index = np.full(crossed.shape, -1, np.int32)
        index[crossed] = np.arange(len(cells))
        value = {c: d[cells[:, 0] + c[0], cells[:, 1] + c[1], cells[:, 2] + c[2]] for c in corners}
        total, hits = np.zeros((len(cells), 3), np.float32), np.zeros(len(cells), np.float32)
        for a in corners:
            for axis in range(3):
                if a[axis]:
                    continue
                b = tuple(1 if i == axis else v for i, v in enumerate(a))
                va, vb = value[a], value[b]
                on = (va < 0) != (vb < 0)
                t = np.where(on, va / np.where(on, va - vb, 1), 0)
                point = np.tile(np.array(a, np.float32), (len(cells), 1))
                point[:, axis] = t
                total += point * on[:, None]
                hits += on
        verts = low + (cells + total / hits[:, None]) * self.step
        quads = []
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            a = [slice(None)] * 3
            b = [slice(None)] * 3
            a[axis], b[axis] = slice(0, -1), slice(1, None)
            sa, sb = inside[tuple(a)], inside[tuple(b)]
            edges = np.argwhere(sa != sb)
            ok = (edges[:, u] > 0) & (edges[:, v] > 0) & (edges[:, u] < shape[u] - 1) & (edges[:, v] < shape[v] - 1)
            edges = edges[ok]
            flip = ~sa[edges[:, 0], edges[:, 1], edges[:, 2]]
            ring = []
            for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                e = edges.copy()
                e[:, u] += du
                e[:, v] += dv
                ring.append(index[e[:, 0], e[:, 1], e[:, 2]])
            q = np.stack(ring, axis=1)
            q[flip] = q[flip][:, ::-1]
            quads.append(q)
        return verts.astype(np.float32), np.concatenate(quads)


class Part:
    """A finished piece: geometry, normals and the paint on each vertex."""

    def __init__(self, name, verts, faces, normals, paint, metal=0., cavity=1., glow=0., line=1.):
        count = len(verts)

        def fill(v, width=None):
            v = np.asarray(v, np.float32)
            return np.broadcast_to(v, (count, width) if width else (count,)).copy()

        self.name, self.verts, self.faces, self.normals = name, np.asarray(verts, np.float32), np.asarray(faces, np.int32), normals
        self.paint, self.metal, self.cavity, self.glow, self.line = fill(paint, 3), fill(metal), fill(cavity), fill(glow), line

    def moved(self, matrix, origin):
        """The same piece carried by a rotation (columns are its axes) and a translation."""
        part = object.__new__(Part)
        part.__dict__.update(self.__dict__)
        m = np.asarray(matrix, np.float32)
        part.verts = self.verts @ m.T + np.asarray(origin, np.float32)
        part.normals = None if self.normals is None else self.normals @ m.T
        return part


def cavity(field, verts, normals, reach=.07):
    """How open the surface is: 1 on a bump, toward 0 in a crease."""
    out = 0
    for share, h in ((.5, reach * .35), (.5, reach)):
        out = out + share * np.clip(field.sample(verts + normals * h) / h, 0, 1)
    return out


def solid(name, field, paint, metal=0., reach=.07, line=1., glow=0.):
    """Mesh a field and paint it. `paint` and `metal` may be functions of (verts, normals, cavity)."""
    verts, faces = field.mesh()
    normals = field.normals(verts)
    open_ = cavity(field, verts, normals, reach)
    color = paint(verts, normals, open_) if callable(paint) else paint
    shine = metal(verts, normals, open_) if callable(metal) else metal
    return Part(name, verts, faces, normals, color, shine, open_, glow, line)
