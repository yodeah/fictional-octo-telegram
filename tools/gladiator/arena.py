"""The showcase's arena: a pit of cracked stone over a lava lake, as pictures for idle/public/sprites/arena/.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 \\
    --python tools/gladiator/arena.py -- [--draft] [--keep] [--only floor beyond flow lava pieces json dead]
It takes about five minutes; `--only lava` or `--only dead` (arena_dead.py) a few seconds. Shapes and layout are in arena_build.py, the painting in
arena_paint.py. --draft renders at a third of the size and writes nothing but looks, to work/strips/. --draft --keep paints
again over the last draft's passes (work/arena/), for a change of paint alone.
"""

import argparse
import json
import math
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy
import numpy as np
from mathutils import Vector

import arena_build
import arena_dead
import arena_paint
import finish
from studio import K, Studio, Z, linear

ROOT = HERE.parents[1]
OUT, WORK, LOOKS = ROOT / 'idle/public/sprites/arena', ROOT / 'work/arena', ROOT / 'work/strips'
BOUNDS, BEYOND = (-15, -10, 30, 20), (-15, -20, 30, 40)     # as in render-kit.js
MARGIN = .30

p = argparse.ArgumentParser()
p.add_argument('--skull', action='store_true', help='Build Skull Gate with the shared fire, lava and crowd sheets')
p.add_argument('--blend', nargs='?', const=True, type=Path, help='Save the editable meshes and camera in work/ and exit')
p.add_argument('--draft', action='store_true')
p.add_argument('--keep', action='store_true')
p.add_argument('--only', nargs='+', default=['floor', 'beyond', 'flow', 'lava', 'pieces', 'json', 'dead'])
p.add_argument('--quality', type=int, default=80)
args = p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def say(text):
    print(f'ARENA {time.time() - started:.0f}s {text}', flush=True)


class Site(Studio):
    """The fighters' studio with one large model in it, and passes instead of a picture."""

    def __init__(self):
        super().__init__(samples=4)
        layer = self.scene.view_layers[0]
        for name in ('paint', 'what'):
            aov = layer.aovs.add()
            aov.name, aov.type = name, 'COLOR'
        self.material = passes_material()
        self.camera.data.clip_end = 160
        # No smoothing between pixels: numbers for stones and pieces must not blend. The picture is twice as large instead.
        self.scene.render.filter_size = .01

    def load(self, s):
        verts, faces = np.concatenate(s.verts), np.concatenate(s.faces)
        mesh = bpy.data.meshes.new('Arena')
        mesh.vertices.add(len(verts))
        mesh.vertices.foreach_set('co', verts.ravel())
        mesh.loops.add(faces.size)
        mesh.loops.foreach_set('vertex_index', faces.ravel())
        mesh.polygons.add(len(faces))
        mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype=np.int32))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set('use_smooth', np.concatenate(s.smooth))
        for name, values in (('paint', np.concatenate(s.paint)), ('what', np.concatenate(s.data))):
            if values.shape[1] == 3:
                values = np.c_[values, np.ones(len(values), np.float32)]
            mesh.attributes.new(name, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', values.astype(np.float32).ravel())
        mesh.materials.append(self.material)
        obj = bpy.data.objects.new('Arena', mesh)
        obj.parent = self.root
        self.scene.collection.objects.link(obj)
        say(f'{len(verts)} points, {s.piece} pieces, {s.tags} stones')

    def save_model(self, shapes, path, bowls, seats):
        """Keep the original coordinates and vertex paint, with a separate object per material."""
        groups = {}
        for i, data in enumerate(shapes.data):
            groups.setdefault(round(float(data[0, 1]) * 16), []).append(i)
        names = ('Floor', 'Masonry', 'Bronze', 'Iron', 'Rock', 'Lava falls', 'Skull', 'Coals', 'Recesses')
        for kind, indices in groups.items():
            name = names[kind]
            mesh = bpy.data.meshes.new(name)
            points, faces, offset = [], [], 0
            for i in indices:
                points.append(shapes.verts[i])
                faces.append(shapes.faces[i] - shapes.faces[i].min() + offset)
                offset += len(points[-1])
            mesh.from_pydata(np.concatenate(points).tolist(), [], np.concatenate(faces).tolist())
            mesh.polygons.foreach_set('use_smooth', np.concatenate([shapes.smooth[i] for i in indices]))
            color = np.concatenate([shapes.paint[i] for i in indices])
            attr = mesh.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
            attr.data.foreach_set('color_srgb', np.c_[color, np.ones(len(color))].astype(np.float32).ravel())
            material = bpy.data.materials.new(name)
            material.use_nodes = True
            tree = material.node_tree
            source = tree.nodes.new('ShaderNodeVertexColor')
            source.layer_name = 'Paint'
            shader = tree.nodes.get('Principled BSDF')
            tree.links.new(source.outputs[0], shader.inputs['Base Color'])
            if kind in (arena_build.FALL, arena_build.COAL):
                tree.links.new(source.outputs[0], shader.inputs['Emission Color'])
                shader.inputs['Emission Strength'].default_value = 2.
            mesh.materials.append(material)
            obj = bpy.data.objects.new(name, mesh)
            obj.parent = self.root
            self.scene.collection.objects.link(obj)
        # The lake is implicit in the paint passes. Give it a surface in the editable model.
        bpy.ops.mesh.primitive_plane_add(size=70, location=(0, 0, arena_build.LAKE))
        lake = bpy.context.object
        lake.name = 'Lava lake'
        lake.parent = self.root
        lake.data.materials.append(bpy.data.materials['Lava falls'])
        attr = lake.data.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
        for vertex in attr.data:
            vertex.color_srgb = (.98, .32, .04, 1)
        self.camera.data.ortho_scale = 30
        self.camera.location = (0, -70 * math.cos(self.elevation), 70 * K)
        self.camera.rotation_euler = (math.pi / 2 - self.elevation, 0, 0)
        self.scene.render.resolution_x, self.scene.render.resolution_y = 1500, 1000
        self.scene.render.film_transparent = False
        if args.skull:
            import skull_studio
            skull_studio.light_stage(self, lake, bowls, skull_gate.FALLS, seats)
        bpy.ops.wm.save_as_mainfile(filepath=str(path))

    def passes(self, box, density):
        """The passes over `box` (left, right, top, bottom on the screen, y down)."""
        import OpenImageIO as oiio
        left, right, top, bottom = box
        scene = self.scene
        w, h = round((right - left) * density), round((bottom - top) * density)
        scene.render.resolution_x, scene.render.resolution_y = w, h
        self.camera.data.ortho_scale = max(right - left, bottom - top)
        up = Vector((0, math.sin(self.elevation), math.cos(self.elevation)))
        back = Vector((0, -math.cos(self.elevation), math.sin(self.elevation)))
        middle = Vector(((left + right) / 2, 0, 0)) - up * ((top + bottom) / 2) + back * 70
        self.camera.location = middle
        self.camera.rotation_euler = (math.pi / 2 - self.elevation, 0, 0)
        settings = scene.render.image_settings
        settings.media_type = 'MULTI_LAYER_IMAGE'
        settings.file_format, settings.color_depth, settings.exr_codec = 'OPEN_EXR_MULTILAYER', '32', 'NONE'
        path = Path(self.folder.name) / 'passes.exr'
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        image = oiio.ImageInput.open(str(path))
        found, index = {}, 0
        while image.seek_subimage(index, 0):
            spec = image.spec()
            data = image.read_image(index, 0, 0, spec.nchannels, 'float')
            for i, name in enumerate(spec.channelnames):
                found[name.split('.', 1)[-1] if name.count('.') > 1 else name] = data[:, :, i]
            index += 1
        image.close()
        path.unlink()

        def pick(layer, letters):
            return [next(v for k, v in found.items() if k.endswith(f'{layer}.{c}')) for c in letters]

        color, what = pick('Combined', 'RGBA'), pick('what', 'RGBA')
        depth = next(v for k, v in found.items() if k.endswith(('Depth.Z', 'Depth.V')))
        g = {'alpha': color[3], 'lit': color[0], 'ao': color[1], 'depth': depth, 'normal': np.stack(pick('Normal', 'XYZ'), -1),
             'paint': np.stack(pick('paint', 'RGB'), -1), 'tag': what[0], 'line': what[3],
             'kind': np.round(what[1] * 16).astype(np.uint8), 'piece': np.round(what[2] * 128).astype(np.uint8)}
        for name in ('alpha', 'lit', 'ao', 'line', 'normal', 'paint'):
            g[name] = np.nan_to_num(np.clip(g[name], -9, 9)).astype(np.float16)
        g['depth'] = np.nan_to_num(np.clip(g['depth'], 0, 200))
        return g


def passes_material():
    mat = bpy.data.materials.new('Arena passes')
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    link = tree.links.new
    node = lambda kind: tree.nodes.new(kind)
    diffuse, to_rgb, grey = node('ShaderNodeBsdfDiffuse'), node('ShaderNodeShaderToRGB'), node('ShaderNodeRGBToBW')
    diffuse.inputs['Color'].default_value = (1, 1, 1, 1)
    link(diffuse.outputs[0], to_rgb.inputs[0])
    link(to_rgb.outputs[0], grey.inputs[0])
    shut = node('ShaderNodeAmbientOcclusion')
    shut.samples = 8
    shut.inputs['Distance'].default_value = .55
    both = node('ShaderNodeCombineColor')
    link(grey.outputs[0], both.inputs[0])
    link(shut.outputs['AO'], both.inputs[1])
    emit = node('ShaderNodeEmission')
    link(both.outputs[0], emit.inputs[0])
    link(emit.outputs[0], node('ShaderNodeOutputMaterial').inputs[0])
    for name in ('paint', 'what'):
        source, out = node('ShaderNodeAttribute'), node('ShaderNodeOutputAOV')
        source.attribute_name, out.aov_name = name, name
        link(source.outputs['Color'], out.inputs[0])
        link(source.outputs['Alpha'], out.inputs[1])
    return mat


def where(g, box, density):
    """Screen and world place of every pixel."""
    h, w = g['alpha'].shape
    sx, sy = np.meshgrid(box[0] + (np.arange(w, dtype=np.float32) + .5) / density, box[2] + (np.arange(h, dtype=np.float32) + .5) / density)
    c, s = math.cos(math.asin(K)), K
    far = 70 - np.where(g['alpha'] > .5, g['depth'], 70)
    # Along the view from the camera's plane; the model is stretched a little in height.
    y = -sy * s - c * far
    z = (-sy * c + s * far) / (Z / c)
    return sx, sy, np.stack([sx, y, z], -1).astype(np.float32)


def half(a, k=2):
    h, w = a.shape[0] // k * k, a.shape[1] // k * k
    return a[:h, :w].reshape(h // k, k, w // k, k, *a.shape[2:]).mean((1, 3))


def save(name, pixels, quality=args.quality, folder=None):
    folder = OUT if folder is None else folder
    folder.mkdir(parents=True, exist_ok=True)
    pixels = (np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8)
    if str(quality) == 'lossless':
        import OpenImageIO as oiio
        spec = oiio.ImageSpec(pixels.shape[1], pixels.shape[0], pixels.shape[2], 'uint8')
        spec.attribute('compression', 'lossless:100')
        out = oiio.ImageOutput.create(str(folder / name))
        if not out.open(str(folder / name), spec) or not out.write_image(pixels) or not out.close():
            raise RuntimeError(oiio.geterror())
    else:
        finish.save(folder / name, pixels, quality)
    say(f'{name} {pixels.shape[1]} x {pixels.shape[0]}, {(folder / name).stat().st_size // 1000} KB')


def shrink(a, w, h):
    import OpenImageIO as oiio
    a = np.ascontiguousarray(a, np.float32)
    out = oiio.ImageBufAlgo.resize(oiio.ImageBuf(a), filtername='lanczos3', roi=oiio.ROI(0, w, 0, h, 0, 1, 0, a.shape[2]))
    return out.get_pixels('float').reshape(h, w, -1)


def packed(boxes, wide=1000):
    """Shelves of cut-outs, tallest first."""
    spots, x, y, tall = {}, 0, 0, 0
    for key, (w, h) in sorted(boxes.items(), key=lambda item: -item[1][1]):
        if x + w > wide:
            x, y, tall = 0, y + tall + 2, 0
        spots[key] = (x, y)
        x, tall = x + w + 2, max(tall, h)
    return spots, max(spots[k][0] + boxes[k][0] for k in boxes), y + tall


def save_cutouts(name, sheet):
    """A sheet with alpha at both sizes. Colors are weighed by alpha when shrunk, so that no dark edge creeps in."""
    save(f'{name}.webp', sheet, 84)
    h, w = sheet.shape[0] * 6 // 10, sheet.shape[1] * 6 // 10
    flat = shrink(np.dstack([sheet[..., :3] * sheet[..., 3:], sheet[..., 3]]), w, h)
    save(f'{name}-small.webp', np.dstack([flat[..., :3] / np.maximum(flat[..., 3:], 1e-3), flat[..., 3]]), 80)


def note(**keys):
    """Change some keys of arena.json and keep the rest."""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / 'arena.json'
    known = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps({**known, **keys}, separators=(',', ':'), default=lambda number: number.item()))


started = time.time()
if args.skull:
    import skull_gate
    OUT = OUT / 'skull'
    WORK = WORK / 'skull'
    shapes, bowls, seats = skull_gate.build()
    arena_paint.GRATES = skull_gate.GRATES
    arena_paint.FALLS = skull_gate.FALLS
    arena_paint.CRACKS, arena_paint.HEADS = [], []
    arena_paint.gate = True
    args.only = [item for item in args.only if item not in ('lava', 'dead')]
else:
    shapes, bowls, seats = arena_build.build()
FULL = 66 if args.draft else 200
WIDE = FULL if args.draft else 100
FINE = FULL // 2                    # pixels a unit in the finished floor picture
WORK.mkdir(parents=True, exist_ok=True)
if args.blend:
    default = ROOT / 'work' / ('skull-gate.blend' if args.skull else 'arena.blend')
    if args.skull:
        # Rigging that disappears overhead in the game camera stays visible from the gallery.
        for span in skull_gate.CHAINS:
            for x, y, z in span:
                shapes.chain([(x, y, z), (x, y + 3, z + 6)], .23)
    Site().save_model(shapes, default if args.blend is True else args.blend.resolve(), bowls, seats)
    sys.exit()
site = None
floor = np.zeros((BOUNDS[3] * FINE, BOUNDS[2] * FINE, 3), np.float32)
number = np.zeros(floor.shape[:2], np.uint8)
cover = np.zeros(floor.shape[:2], np.float32)
SMALL = 25
beyond = np.zeros((BEYOND[3] * SMALL, BEYOND[2] * SMALL, 3), np.float32)
maps = np.zeros((BEYOND[3] * SMALL, BEYOND[2] * SMALL, 3), np.float32)

if 'lava' in args.only and not args.draft:
    u, v = np.meshgrid((np.arange(1024) + .5) / 1024 * 4, (np.arange(1024) + .5) / 1024 * 4)
    save('lava.webp', half(arena_paint.lava_color(arena_paint.lava(u, v))), 84)
if 'dead' in args.only and not args.draft:
    dead, places = arena_dead.sheet(Studio(samples=4), packed, say)
    save_cutouts('dead', dead)
    note(dead=places)
if set(args.only) <= {'lava', 'dead'}:
    sys.exit()

# Tiles over the floor picture, then coarser ones above and below it. Small ones, for the sake of an 8 GB Mac.
size = 10 if args.draft else 5
tiles = [(x, y, size, size, FULL) for y in range(-10, 10, size) for x in range(-15, 15, size)] + [(x, y, 10, 5, WIDE) for y in (-20, -15, 10, 15) for x in (-15, -5, 5)]
for x, y, w, h, density in tiles:
    box = (x - MARGIN, x + w + MARGIN, y - MARGIN, y + h + MARGIN)
    cache = WORK / f'{"draft" if args.draft else "full"}~{x}~{y}.npz'
    if args.keep and cache.exists():
        g = dict(np.load(cache))
    else:
        if not site:
            site = Site()
            site.load(shapes)
        g = site.passes(box, density)
        if args.draft:
            np.savez(cache, **g)
    for name in ('alpha', 'lit', 'ao', 'line', 'normal', 'paint'):
        g[name] = g[name].astype(np.float32)
    sx, sy, g['at'] = where(g, box, density)
    g['kind'] = np.where(g['alpha'] > .5, g['kind'], 99)
    color, more = arena_paint.paint(g, sx, sy, density, bowls)
    m = round(MARGIN * density)
    cut = lambda a: a[m:m + h * density, m:m + w * density]
    color = cut(color)
    coarse = np.stack([cut(more['red']), cut(more['hot']), cut(more['warm'])], -1)
    X, Y = round((x + 15) * SMALL), round((y + 20) * SMALL)
    beyond[Y:Y + h * SMALL, X:X + w * SMALL] = shrink(color, w * SMALL, h * SMALL)
    maps[Y:Y + h * SMALL, X:X + w * SMALL] = shrink(coarse, w * SMALL, h * SMALL)
    if density == FULL and -10 <= y < 10:
        X, Y = (x + 15) * FINE, (y + 10) * FINE
        floor[Y:Y + h * FINE, X:X + w * FINE] = half(color)
        piece = cut(np.where(g['alpha'] > .5, g['piece'], 0))
        # Its ink belongs to a cut-out too.
        ids = piece
        for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2)):
            ids = np.where(ids == 0, finish.shift(piece, ox, oy), ids)
        cover[Y:Y + h * FINE, X:X + w * FINE] = half((ids > 0).astype(np.float32))
        number[Y:Y + h * FINE, X:X + w * FINE] = ids.reshape(h * FINE, 2, w * FINE, 2).max((1, 3))
    say(f'tile {x} {y}')
    del g, color, more, coarse

LOOKS.mkdir(parents=True, exist_ok=True)
name = ('skull' if args.skull else 'arena') + ('-draft' if args.draft else '')
save(f'{name}-desktop.png', shrink(floor, 1600, 1067), None, LOOKS)
save(f'{name}-phone.png', beyond[:, 180:570], None, LOOKS)
if args.draft:
    save(f'{name}-beyond.png', beyond, None, LOOKS)
    save(f'{name}-maps.png', maps, None, LOOKS)
    sys.exit()


info = {'pieces': [], 'bowls': [], 'seats': [], 'cracks': [], 'grates': []}
places = {}
depths = {}
around = {}
for verts, data in zip(shapes.verts, shapes.data):
    key = round(float(data[0, 2]) * 128)
    if key:
        sy = -verts[:, 1] * K - verts[:, 2] * Z
        a = around.get(key, (99, 99, -99, -99))
        around[key] = min(a[0], verts[:, 0].min()), min(a[1], sy.min()), max(a[2], verts[:, 0].max()), max(a[3], sy.max())
        depths[key] = max(depths.get(key, -99), float(-verts[verts[:, 2] < .6][:, 1].max())) if (verts[:, 2] < .6).any() else depths.get(key, -99)
for key in np.unique(number[number > 0]):
    # Whatever stands on the far half is never in front of anyone.
    if depths[int(key)] < 0:
        continue
    # Only where the piece itself can be seen: a smoothed edge elsewhere may carry its number by chance.
    x0, y0, x1, y1 = (round((v + o) * FINE) for v, o in zip(around[int(key)], (14.96, 9.96, 15.04, 10.04)))
    strays = number == key
    strays[max(y0, 0):y1, max(x0, 0):x1] = False
    number[strays] = 0
    rows, columns = np.nonzero((number == key) & (cover > 0))
    if len(rows) < 200:
        continue
    places[int(key)] = (columns.min(), rows.min(), columns.max() + 1, rows.max() + 1)
spots, wide, tall = packed({k: (b[2] - b[0], b[3] - b[1]) for k, b in places.items()})
wide, tall = (wide + 9) // 10 * 10, (tall + 9) // 10 * 10
atlas = np.zeros((tall, wide, 4), np.float32)
for key, (x0, y0, x1, y1) in places.items():
    X, Y = spots[key]
    mask = np.where(number[y0:y1, x0:x1] == key, cover[y0:y1, x0:x1], 0)
    atlas[Y:Y + y1 - y0, X:X + x1 - x0] = np.dstack([floor[y0:y1, x0:x1], mask])
    info['pieces'].append([X, Y, int(x1 - x0), int(y1 - y0), round(float(x0) / FINE - 15, 2), round(float(y0) / FINE - 10, 2), round(depths[key], 2)])
info['pieces'].sort(key=lambda piece: piece[6])
info['atlas'] = [wide, tall]
for (x, y, z), size, _ in bowls:
    # The third number is the flame's size, the fourth its floor depth.
    info['bowls'].append([round(float(x), 2), round(float(-y * K - z * Z), 2), size, round(float(-y), 2)])
for x, y, z, size in seats:
    sy = -y * K - z * Z
    if sy > -19.6 and abs(x) < 15:
        info['seats'].append([round(float(x), 2), round(float(sy), 2), round(float(size), 2), round(float(-x / 15), 2)])
info['seats'].sort(key=lambda seat: seat[1])
info['cracks'] = [[round(float(x), 2), round(float(-y), 2)] for x, y in arena_paint.HEADS]
info['grates'] = [[round(float(g[0]), 2), round(float(-g[1]), 2)] for g in arena_paint.GRATES]

if 'floor' in args.only:
    save('floor.webp', floor)
    save('floor-small.webp', shrink(floor, 1800, 1200), args.quality - 6)
if 'beyond' in args.only:
    save('beyond.webp', beyond)
if 'pieces' in args.only:
    save_cutouts('pieces', atlas)
if args.skull:
    info['plunges'] = [[x, round(-path[-1][0] * K - arena_build.LAKE * Z, 3), width]
                       for x, width, path in skull_gate.FALLS]
if 'json' in args.only:
    if args.skull:
        info['dead'] = json.loads((OUT.parent / 'arena.json').read_text())['dead']
    note(**info)
    say(f"{len(info['pieces'])} pieces, {len(info['bowls'])} bowls, {len(info['seats'])} seats")
if 'flow' in args.only:
    w, h = 480, 640
    sx, sy = np.meshgrid(-15 + (np.arange(w) + .5) / 16, -20 + (np.arange(h) + .5) / 16)
    fx, fy = arena_paint.flow(sx, sy)
    m = np.clip(shrink(maps, w, h), 0, 1)
    # The falls run straight down and fast.
    drop = (sy < -5.6) & (np.abs(sx) < 5)
    if args.skull:
        drop = m[..., 1] * m[..., 0] > .45
        # On lava the blue channel is free. Pack distance from the nearest
        # plunge there for expanding ripples and the churn at the foot.
        for x, y, width in info['plunges']:
            dist = np.hypot(np.maximum(abs(sx - x) - width * .74, 0), (sy - y) / K)
            m[..., 2] = np.where(m[..., 0] > .5, np.maximum(m[..., 2], 1 - dist / 1.65), m[..., 2])
    fx, fy = np.where(drop, fx * .25, fx), np.where(drop, .5 + .45 * arena_paint.smoothstep(-6.2, -7.5, sy), fy)
    # Neighbors of the lava keep its direction, so that a page may blend across the edge.
    phase = arena_paint.noise2(sx * .9 + 3, sy * .9 + 8)
    left = np.dstack([.5 + fx / 2, .5 + fy / 2, phase])
    save('flow.webp', np.concatenate([left, m], 1), 'lossless')
say('done')
