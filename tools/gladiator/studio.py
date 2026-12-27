"""The Blender side: meshes from sculpted parts, one cel material that reads their paint, the arena camera."""

import math
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

K, Z = .64, .80     # the engine's floor foreshortening and apparent height of one unit (sprites-kit.js)


def linear(color):
    color = np.asarray(color, dtype=np.float32)
    return np.where(color > .04045, ((color + .055) / 1.055) ** 2.4, color / 12.92)


def dyed(part):
    """Where a piece wears the red team's crimson, which finish.py turns blue for the other side. Blood on steel is no dye."""
    r, g, b = part.paint.T
    return ((r > g * 2.6) & (r > b * 1.5) & (part.metal < .5)).astype(np.float32)


class Studio:
    def __init__(self, samples=8):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = scene = bpy.context.scene
        scene.render.engine = 'BLENDER_EEVEE'
        scene.eevee.taa_render_samples = samples
        scene.view_settings.view_transform = 'Standard'
        scene.render.film_transparent = True
        scene.render.resolution_percentage = 100
        world = scene.world = bpy.data.worlds.new('Underworld')
        world.color = (0, 0, 0)
        layer = scene.view_layers[0]
        layer.use_pass_z = layer.use_pass_normal = True
        for name in ('ink',):
            aov = layer.aovs.add()
            aov.name, aov.type = name, 'COLOR'
        # The painted height of one unit is a little more than the camera's angle gives.
        self.root = bpy.data.objects.new('Arena height', None)
        self.root.scale.z = Z / math.sqrt(1 - K * K)
        scene.collection.objects.link(self.root)
        self.turn = bpy.data.objects.new('Facing', None)
        self.turn.parent = self.root
        scene.collection.objects.link(self.turn)
        self.camera = bpy.data.objects.new('Arena camera', bpy.data.cameras.new('Arena camera'))
        self.camera.data.type = 'ORTHO'
        self.camera.data.clip_end = 60
        scene.collection.objects.link(self.camera)
        scene.camera = self.camera
        self.elevation = math.asin(K)
        sun = bpy.data.lights.new('Key', 'SUN')
        sun.energy, sun.angle = math.pi, .02
        self.sun = bpy.data.objects.new('Key', sun)
        scene.collection.objects.link(self.sun)
        # High over the left shoulder of the viewer, as the painted fighters are lit.
        self.sun.rotation_euler = Vector((.62, .60, -.78)).to_track_quat('-Z', 'Y').to_euler()
        self.material = cel_material()
        self.objects = []
        # Each process keeps its own, so several can bake at once.
        self.folder = tempfile.TemporaryDirectory(prefix='ash-gladiator-')

    def clear(self):
        for obj in self.objects:
            data = obj.data
            bpy.data.objects.remove(obj)
            bpy.data.meshes.remove(data)
        self.objects = []

    def place(self, parts):
        self.clear()
        for number, part in enumerate(parts):
            self.objects.append(self.build(part, number))

    def build(self, part, number):
        mesh = bpy.data.meshes.new(part.name)
        faces = part.faces
        sides = faces.shape[1]
        mesh.vertices.add(len(part.verts))
        mesh.vertices.foreach_set('co', part.verts.ravel())
        mesh.loops.add(faces.size)
        mesh.loops.foreach_set('vertex_index', faces.ravel())
        mesh.polygons.add(len(faces))
        mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, sides, dtype=np.int32))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=bool))
        paint = mesh.attributes.new('paint', 'FLOAT_COLOR', 'POINT')
        paint.data.foreach_set('color', np.c_[linear(part.paint), np.ones(len(part.verts))].astype(np.float32).ravel())
        surface = mesh.attributes.new('surface', 'FLOAT_COLOR', 'POINT')
        tag = np.full(len(part.verts), (number * .37 + .11) % 1)
        surface.data.foreach_set('color', np.c_[part.metal, part.cavity, part.glow, tag].astype(np.float32).ravel())
        if part.normals is not None:
            mesh.normals_split_custom_set_from_vertices(part.normals)
        cloth = mesh.attributes.new('cloth', 'FLOAT', 'POINT')
        cloth.data.foreach_set('value', dyed(part))
        weight = mesh.attributes.new('line', 'FLOAT', 'POINT')
        weight.data.foreach_set('value', np.full(len(part.verts), part.line, np.float32))
        mesh.materials.append(self.material)
        obj = bpy.data.objects.new(part.name, mesh)
        obj.parent = self.turn
        self.scene.collection.objects.link(obj)
        return obj

    def shoot(self, facing, box, density):
        """Render `box` (left, right, top, bottom in screen units from the feet) as numpy passes."""
        import OpenImageIO as oiio
        left, right, top, bottom = box
        scene = self.scene
        scene.render.resolution_x, scene.render.resolution_y = round((right - left) * density), round((bottom - top) * density)
        self.turn.rotation_euler.z = -facing
        self.camera.data.ortho_scale = max(right - left, bottom - top)
        # Screen up in world space, at the camera's angle.
        up = Vector((0, math.sin(self.elevation), math.cos(self.elevation)))
        back = Vector((0, -math.cos(self.elevation), math.sin(self.elevation)))
        self.camera.location = Vector(((left + right) / 2, 0, 0)) - up * ((top + bottom) / 2) + back * 20
        self.camera.rotation_euler = (math.pi / 2 - self.elevation, 0, 0)
        scene.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
        scene.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
        scene.render.image_settings.color_depth = '16'
        scene.render.image_settings.exr_codec = 'NONE'
        path = Path(self.folder.name) / 'passes.exr'
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        image = oiio.ImageInput.open(str(path))
        # Blender writes one sub-image per pass.
        names, layers, index = [], [], 0
        while image.seek_subimage(index, 0):
            names += image.spec().channelnames
            layers.append(image.read_image(index, 0, 0, image.spec().nchannels, 'float'))
            index += 1
        image.close()
        data = np.concatenate(layers, axis=2)

        def channels(layer, letters):
            return np.stack([data[:, :, next(i for i, n in enumerate(names) if n.endswith(f'{layer}.{c}'))] for c in letters], axis=2)

        return {'color': channels('Combined', 'RGBA'), 'normal': channels('Normal', 'XYZ'),
                'depth': channels('Depth', 'Z' if any(n.endswith('Depth.Z') for n in names) else 'V')[:, :, 0],
                'ink': channels('ink', 'RGBA')}


def cel_material():
    """Three soft-edged tones from the key light, painted metal, and a warm light from the lava below."""
    mat = bpy.data.materials.new('Ash cel paint')
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    link = tree.links.new

    def node(kind, **props):
        n = tree.nodes.new(kind)
        for key, value in props.items():
            setattr(n, key, value)
        return n

    def math_(op, a, b=0., c=None):
        n = node('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if hasattr(v, 'links'):
                link(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def step(a, b, x):
        n = node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        link(x, n.inputs['Value'])
        n.inputs['From Min'].default_value, n.inputs['From Max'].default_value = a, b
        return n.outputs['Result']

    def mix(f, a, b, kind='MIX'):
        n = node('ShaderNodeMix', data_type='RGBA', blend_type=kind)
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'links'):
                link(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[2]

    def rgb(*c):
        return (*[float(v) for v in linear(c)], 1)

    paint = node('ShaderNodeAttribute', attribute_name='paint').outputs['Color']
    surface = node('ShaderNodeAttribute', attribute_name='surface')
    split = node('ShaderNodeSeparateColor')
    link(surface.outputs['Color'], split.inputs[0])
    metal, open_, glow = split.outputs[0], split.outputs[1], split.outputs[2]

    diffuse = node('ShaderNodeBsdfDiffuse')
    diffuse.inputs['Color'].default_value = (1, 1, 1, 1)
    to_rgb = node('ShaderNodeShaderToRGB')
    link(diffuse.outputs[0], to_rgb.inputs[0])
    lit = node('ShaderNodeRGBToBW')
    link(to_rgb.outputs[0], lit.inputs[0])
    occlusion = node('ShaderNodeAmbientOcclusion', samples=8)
    occlusion.inputs['Distance'].default_value = .30
    shut = math_('MULTIPLY', step(.15, .85, occlusion.outputs['AO']), step(.02, .72, open_))
    tone = math_('MULTIPLY', lit.outputs[0], math_('MULTIPLY_ADD', shut, .72, .28))

    # Skin, cloth, leather and wood.
    shadow = mix(1, paint, rgb(.69, .50, .57), 'MULTIPLY')
    deep = mix(1, paint, rgb(.43, .27, .37), 'MULTIPLY')
    dark = mix(step(.18, .62, shut), deep, shadow)
    body = mix(step(.17, .25, tone), dark, paint)
    lift = mix(1, paint, (1.34, 1.24, 1.02, 1), 'MULTIPLY')
    body = mix(math_('MULTIPLY', step(.66, .78, tone), .85), body, lift)

    # Metal mirrors a painted room: dark floor, a bright horizon, dim vault, hard light above.
    geometry = node('ShaderNodeNewGeometry')
    view = node('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='CAMERA')
    link(geometry.outputs['Normal'], view.inputs[0])
    axes = node('ShaderNodeSeparateXYZ')
    link(view.outputs[0], axes.inputs[0])
    sweep = math_('ADD', math_('MULTIPLY', axes.outputs[1], .80), math_('MULTIPLY', axes.outputs[0], -.52))
    ramp = node('ShaderNodeValToRGB')
    link(math_('MULTIPLY_ADD', sweep, .5, .5), ramp.inputs[0])
    stops = [(0, .20), (.18, .28), (.26, .60), (.34, .72), (.39, .34), (.50, .46), (.58, .80), (.70, .90), (.75, .58), (.80, .78), (.855, .95), (.875, 1.62), (.925, 1.72), (.945, .92)]
    elements = ramp.color_ramp.elements
    while len(elements) < len(stops):
        elements.new(.5)
    for e, (at, v) in zip(elements, stops):
        e.position, e.color = at, (v / 2, v / 2, v / 2, 1)
    mirror = node('ShaderNodeRGBToBW')
    link(ramp.outputs[0], mirror.inputs[0])
    shade = math_('MULTIPLY', math_('MULTIPLY', mirror.outputs[0], 2.), math_('MULTIPLY_ADD', step(.12, .30, tone), .42, .58))
    shade = math_('MULTIPLY', shade, math_('MULTIPLY_ADD', step(.1, .7, shut), .55, .45))
    grey = node('ShaderNodeCombineColor')
    for i in range(3):
        link(shade, grey.inputs[i])
    # Reflections in the shade take on the metal's own color.
    rich = mix(1, paint, paint, 'MULTIPLY')
    plate = mix(1, mix(step(.80, .30, shade), paint, mix(.55, paint, rich)), grey.outputs[0], 'MULTIPLY')
    plate = mix(math_('MULTIPLY', step(1.15, 1.5, shade), .75), plate, rgb(1, .97, .84))
    plate = mix(math_('MULTIPLY', step(.42, .20, shade), .35), plate, rgb(.25, .10, .17))
    color = mix(metal, body, plate)

    # The lava's glow on edges turned down and away from the key: hot on metal and dark cloth, less so on skin, which is
    # nearly its color already.
    facing = node('ShaderNodeLayerWeight')
    facing.inputs['Blend'].default_value = .35
    below = math_('MULTIPLY', step(.45, .80, facing.outputs['Facing']), step(.15, .75, math_('SUBTRACT', math_('MULTIPLY', axes.outputs[0], .85), math_('MULTIPLY', axes.outputs[1], .45))))
    color = mix(math_('MULTIPLY', below, .50), color, rgb(1, .43, .13))
    color = mix(glow, color, paint)
    emit = node('ShaderNodeEmission')
    link(color, emit.inputs[0])
    link(math_('MULTIPLY_ADD', glow, .6, 1.), emit.inputs[1])
    link(emit.outputs[0], node('ShaderNodeOutputMaterial').inputs[0])

    ink = node('ShaderNodeOutputAOV', aov_name='ink')
    tag = node('ShaderNodeCombineColor')
    link(surface.outputs['Alpha'], tag.inputs[0])
    # How much ink the piece takes along its own folds; what glows takes none.
    line = node('ShaderNodeAttribute', attribute_name='line')
    link(math_('SUBTRACT', line.outputs['Fac'], glow), tag.inputs[1])
    link(node('ShaderNodeAttribute', attribute_name='cloth').outputs['Fac'], tag.inputs[2])
    link(tag.outputs[0], ink.inputs[0])
    return mat
