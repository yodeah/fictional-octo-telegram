"""Hair and cloth shaped round the points cloth.cjs let hang: braids, cloaks and skirts. For any fighter who wears them."""

import numpy as np

import armor
from armor import LEATHER, RED, RED_DEEP, RED_LIGHT, grain, grid, merged, mix, worn
from sdf import Part, ellipsoid, smoothstep, unit, vec

BLOND = np.array((.55, .30, .10)), np.array((.90, .62, .25)), np.array((1., .86, .50))


def net(s, name):
    """What hangs as `name`, rows by columns, in the sculpture's axes. None for a pose nobody hung anything on."""
    hung = (s.cloth or {}).get(name)
    return None if hung is None else np.array(hung, np.float32) * vec(1, -1, 1)


def through(points, count):
    """A smooth curve through the first axis of `points`, in `count` even steps."""
    p = np.asarray(points, np.float32)
    n = len(p)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    at = np.linspace(0, n - 1, count) if np.isscalar(count) else np.asarray(count) * (n - 1)
    i = np.clip(at.astype(int), 0, n - 2)
    t = (at - i).reshape(-1, *[1] * (p.ndim - 1)).astype(np.float32)
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - 3 * c + d - a) * t ** 3)


def clear(points, field, gap, rounds=3):
    """Points pressed out of a body until they are `gap` from it."""
    flat = points.reshape(-1, 3)
    for _ in range(rounds):
        d = field.sample(flat)
        near = d < gap
        if not near.any():
            break
        flat[near] += field.normals(flat[near]) * (gap - d[near])[:, None]
    return flat.reshape(points.shape)


def ball(center, radii, axes, tones, share=.7):
    """One lobe of a braid: dark where it goes under the next, light along its back."""
    a, b = np.meshgrid(np.linspace(0, np.pi, 7), np.linspace(0, 2 * np.pi, 11)[:-1], indexing='ij')
    q = np.stack([np.cos(a), np.sin(a) * np.cos(b), np.sin(a) * np.sin(b)], axis=-1)
    verts, faces = grid((q * vec(radii)) @ np.asarray(axes, np.float32).T + vec(center), closed=True)
    q = q.reshape(-1, 3)
    normals = (q / vec(radii)) @ np.asarray(axes, np.float32).T
    strand = np.sin(q[:, 1] * 9) * .5 + .5
    light = smoothstep(-.2, 1, q[:, 2]) * (1 - np.abs(q[:, 0]) ** 2 * .8)
    color = mix(mix(tones[0], tones[1], smoothstep(-.15, .30, light)), tones[2], smoothstep(.15, 1, light) * (.35 + .65 * strand) * share)
    return Part('Lobe', verts, faces[:, ::-1], normals / np.linalg.norm(normals, axis=1, keepdims=True), color, 0, .35 + .65 * smoothstep(0, .6, light))


def plait(name, path, width, out, tones=BLOND, thin=.6, tie=None, line=.8):
    """A braid along a path, lying on what is behind it: `out` is the way it faces, one for all of it or one for each point. It
    ends at `thin` of its width; `tie` binds it a little before the end and lets a tuft hang out."""
    path = through(path, 60)
    long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    faces = through(np.broadcast_to(vec(out), (2, 3)) if np.ndim(out) == 1 else out, 60)
    end, at, i, parts = long[-1] * (1 if tie is None else .88), 0., 0, []
    while at < end:
        t = at / long[-1]
        w = width * (1 + (thin - 1) * t)
        spot = lambda v: vec(*(np.interp(v, long, path[:, k]) for k in range(3)))
        tangent = unit(spot(at + .02) - spot(at - .02))
        face = vec(*(np.interp(at, long, faces[:, k]) for k in range(3)))
        face = unit(face - tangent * float(face @ tangent))
        across, side = np.cross(face, tangent), 1 if i % 2 else -1
        lies = unit(tangent * .80 - across * side * .62)
        parts.append(ball(spot(at) + across * side * w * .40, (w * .95, w * .56, w * .60), np.stack([lies, np.cross(face, lies), face], axis=1), tones))
        at, i = at + w * .62, i + 1
    if tie is not None:
        tangent = unit(path[-1] - path[-6])
        face = unit(faces[-1] - tangent * float(faces[-1] @ tangent))
        m = np.stack([tangent, np.cross(face, tangent), face], axis=1)
        w = width * thin
        ring = ball(path[-7], (w * .55, w * .78, w * .78), m, (np.asarray(tie) * .5, tie, np.asarray(tie) * 1.3))
        parts += [ring, ball(path[-1] - tangent * w * .1, (w * 1.35, w * .72, w * .60), m, tones)]
    return merged(name, parts, line)


def combed(field, center, ridges=22, deep=.006):
    """Hair pulled straight back: ridges that run from the brow to the nape."""
    x, y, z = field.axes()
    field.d += (deep * np.sin(np.arctan2(y - center[1], z - center[2]) * ridges)).astype(np.float32)
    return field


def cloak(s, fields, torn=.17, gap=.075, folds=7, tones=(RED_DEEP, RED, RED_LIGHT), lining=None, seed=2.):
    """The cloak round its net: creased, longer in some places than others, its hem in rags. Two sheets, outside and lining."""
    points = net(s, 'cloak')
    if points is None:
        return []
    wide, tall = 73, 40
    u, v = np.linspace(-1, 1, wide), np.linspace(0, 1, tall)
    rags = .5 + .5 * np.sin(u * 17 + seed) * np.sin(u * 31 + seed * 2)
    cut = 1 - torn * (.35 * (.5 + .5 * np.sin(u * 4.4 + seed)) + .65 * np.abs(np.mod(u * 5.5 + .3 * np.sin(u * 9), 1) * 2 - 1) ** .8 * (.45 + .55 * rags))
    fine = np.swapaxes(through(np.swapaxes(through(points, 80), 0, 1), wide), 0, 1)
    # Each thread down to where it is torn off.
    at = v[:, None] * cut[None] * 79
    i = np.clip(at.astype(int), 0, 78)
    t = (at - i)[:, :, None]
    col = np.arange(wide)[None]
    fine = fine[i, col] * (1 - t) + fine[i + 1, col] * t
    down, over = np.gradient(fine, axis=0), np.gradient(fine, axis=1)
    normal = np.cross(down, over)
    normal /= np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-6)
    away = fine[2:12] - s.trunk(.6)
    normal *= 1 if float((normal[2:12] * away).sum()) > 0 else -1
    wave = np.sin(u[None] * np.pi * folds + .8 * np.sin(v[:, None] * 2.6 + seed)) * (.30 + .70 * v[:, None])
    fine = clear(fine + normal * (wave * .030)[:, :, None], fields['body'], gap)
    fine[:, :, 2] = np.maximum(fine[:, :, 2], .02)
    shade, t = wave.ravel(), np.repeat(v, wide)
    color = mix(mix(tones[1], tones[0], smoothstep(.0, -.9, shade) * .85), tones[2], smoothstep(.45, 1, shade) * .40)
    wear = smoothstep(.0, .9, grain(fine.reshape(-1, 3), 6, seed)) * .25
    color = mix(mix(color, tones[0], wear), tones[0] * .8, smoothstep(.93, .97, t) * .8)
    open_ = .50 + .50 * smoothstep(-1, .3, shade)
    verts, faces = grid(fine + normal * .008)
    inner, _ = grid(fine - normal * .008)
    lining = tones[0] * 1.05 if lining is None else np.asarray(lining)
    return [Part('Cloak', verts, faces, None, color, 0, open_, 0, .8),
            Part('Cloak lining', inner, faces[:, ::-1], None, mix(lining, lining * .62, smoothstep(-.1, .9, shade) * .8), 0, .9, 0, .5)]


def lagged(s, fields, points, angles, v, lengths, share=1., gap=.02, reach=.48):
    """A skirt's points moved as far as its strands lag behind, and pressed off the legs again. `reach` is how long the strands are."""
    lag = net(s, 'skirt')
    if lag is None:
        return points
    rows, columns = lag.shape[:2]
    # Strands go once round, the first straight behind.
    a = (np.asarray(angles) / np.pi + 1) / 2 * columns % columns
    i, h = np.floor(a).astype(int) % columns, np.clip(v[:, None] * np.asarray(lengths)[None] / reach, 0, 1) * (rows - 1)
    j = np.clip(h.astype(int), 0, rows - 2)
    ta, th = (a - np.floor(a))[None, :, None], (h - j)[:, :, None]
    at = lambda row, column: lag[row, column % columns]
    moved = (at(j, i[None]) * (1 - ta) + at(j, i[None] + 1) * ta) * (1 - th) + (at(j + 1, i[None]) * (1 - ta) + at(j + 1, i[None] + 1) * ta) * th
    legs = fields['legL'].copy()
    legs.d = np.minimum(np.minimum(fields['legL'].d, fields['legR'].d), fields['trunk'].d)
    points = clear(points + moved * share, legs, gap)
    points[:, :, 2] = np.maximum(points[:, :, 2], .03)
    return points.astype(np.float32)


def rags(s, fields, name, angles, lengths, offset, share=1., pleats=9, pleat=.022, flare=.05, tones=(RED_DEEP, RED, RED_LIGHT), rows=22, taut=14):
    """Cloth from the belt that follows its strands. `lengths` for every angle, so its hem may be as torn as you like."""
    points, v, fold = armor.drape(s, fields, angles, lengths, offset, rows_=rows, pleat=pleat, pleats=pleats, flare=flare, taut=taut)
    points = lagged(s, fields, points, angles, v, lengths, share, offset)
    verts, faces = grid(points, closed=float(np.ptp(angles)) > 6)
    crease, t = (fold / pleat / (.25 + v[:, None])).ravel(), np.repeat(v, len(angles))
    color = mix(mix(tones[1], tones[0], smoothstep(.1, -.9, crease) * .8), tones[2], smoothstep(.5, 1, crease) * .4)
    return Part(name, verts, faces, None, mix(color, tones[0], smoothstep(.86, 1, t) * .6), 0, .55 + .45 * smoothstep(-1, .4, crease))
