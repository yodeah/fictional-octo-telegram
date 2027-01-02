"""Animated materials and lights for the editable Skull Gate scene. No external textures or scripts."""

import math

import bpy
import numpy as np

import arena_paint
from studio import linear


def drive(owner, prop, expression, index=-1):
    owner.driver_add(prop, index).driver.expression = expression


def node(tree, kind, x, y=0):
    item = tree.nodes.new('ShaderNode' + kind)
    item.location = x, y
    return item


def emissive(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    light = node(tree, 'Emission', 400)
    tree.links.new(light.outputs[0], node(tree, 'OutputMaterial', 610).inputs[0])
    return material, tree, light


def obsidian():
    """Pack the same worn seal as in play, mapped to the extents of the platform."""
    x, y = np.meshgrid(np.linspace(-10.7, 10.7, 1280, dtype=np.float32),
                       np.linspace(-7.4, 7.4, 886, dtype=np.float32))
    glow = np.zeros_like(x)
    color, heat, _ = arena_paint.floor(x, y, glow)
    tree = bpy.data.materials['Floor'].node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .86
    coords = node(tree, 'TexCoord', -880)
    for name, pixels, slot, height in [('Flagstones', color * 1.36, 'Base Color', 240),
                                       ('Inlay', (glow + heat)[..., None] * [1, .53, .15], 'Emission Color', -100)]:
        image = bpy.data.images.new(name, x.shape[1], x.shape[0])
        image.pixels.foreach_set(np.dstack((linear(np.clip(pixels, 0, 1)), np.ones_like(x))).astype('f').ravel())
        image.pack()
        texture = node(tree, 'TexImage', -540, height)
        texture.image = image
        tree.links.new(coords.outputs['Generated'], texture.inputs[0])
        tree.links.new(texture.outputs[0], shader.inputs[slot])
    shader.inputs['Emission Strength'].default_value = 1.6


def molten(obj, fall):
    material, tree, light = emissive('Torrent' if fall else 'Drifting crust')
    coords = node(tree, 'TexCoord', -920)
    move = node(tree, 'Mapping', -710)
    move.inputs['Scale'].default_value = (2.6, .5, .37) if fall else (.56, .86, 1)
    # Mapping translates the sampling point opposite the flow.
    drive(move.inputs['Location'], 'default_value', 'frame*.064' if fall else 'frame*.009', 2 if fall else 1)
    noise = node(tree, 'TexNoise', -490)
    noise.noise_dimensions = '4D'
    drive(noise.inputs['W'], 'default_value', 'frame*.007')
    noise.inputs['Scale'].default_value = 1.
    noise.inputs['Distortion'].default_value = .58
    noise.inputs['Detail'].default_value = 4.
    ramp = node(tree, 'ValToRGB', -180)
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = .28, ((.47, .038, .002, 1) if fall else (.036, .005, .006, 1))
    stops[1].position, stops[1].color = .71, (1, .75, .19, 1)
    stops.new(.44).color = (.87, .082, .004, 1)
    stops.new(.56).color = (1, .31, .013, 1)
    light.inputs['Strength'].default_value = 1.48 if fall else 1.1
    tree.links.new(coords.outputs['Object'], move.inputs['Vector'])
    tree.links.new(move.outputs[0], noise.inputs['Vector'])
    tree.links.new(noise.outputs[0], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], light.inputs[0])
    obj.data.materials[0] = material


def lamp(site, where, power, radius, phase):
    source = bpy.data.lights.new('Firelight', 'POINT')
    source.color = (1, .23, .046)
    source.shadow_soft_size = radius
    source.use_shadow = False
    drive(source, 'energy', f'{power}*(1+.14*sin(frame*.42+{phase})+.08*sin(frame*.79+{phase * 2}))')
    obj = bpy.data.objects.new('Firelight', source)
    obj.location, obj.parent = where, site.root
    site.scene.collection.objects.link(obj)


def torches(site, bowls):
    """Three tongues per bowl, graded from a white core to a red tip. Each bends around its own root."""
    material, tree, light = emissive('Living embers')
    source = node(tree, 'VertexColor', 80)
    source.layer_name = 'Heat'
    tree.links.new(source.outputs[0], light.inputs['Color'])
    light.inputs['Strength'].default_value = 2.4
    for i, (centre, size, _) in enumerate(bowls):
        lamp(site, centre + [0, 0, .35 * size], 185 * size, size * .5, i)
        for side in (-1, 0, 1):
            mesh = bpy.data.meshes.new('Tongue')
            points, faces, colors = [], [], []
            phase = i * 4.1 + side * 2
            for j, (h, radius, color) in enumerate([(0, .27, (1, .26, .01)), (.18, .45, (1, .77, .24)),
                                                 (.41, .4, (1, .4, .04)), (.68, .21, (1, .132, .01)),
                                                 (.84, .105, (1, .061, .003)), (1., .001, (.66, .018, .003))]):
                for k in range(10):
                    a = k * math.pi / 5
                    sway = .19 * h * math.sin(phase + 8 * h)
                    points.append((sway + radius * math.cos(a), radius * math.sin(a), h * 1.85))
                    colors.extend((*color, 1))
                    if j:
                        n, m = j * 10 + k, j * 10 + (k + 1) % 10
                        faces.append((n - 10, m - 10, m, n))
            mesh.from_pydata(points, [], faces)
            attr = mesh.color_attributes.new(name='Heat', type='FLOAT_COLOR', domain='POINT')
            attr.data.foreach_set('color', colors)
            mesh.materials.append(material)
            obj = bpy.data.objects.new('Flame', mesh)
            obj.parent = site.root
            site.scene.collection.objects.link(obj)
            obj.location = centre + [side * size * .34, -.075, 0]
            scale = size * (.56 if side else 1)
            obj.scale = (scale,) * 3
            drive(obj, 'rotation_euler', f'.22*sin(frame*.32+{phase})', 1)
            drive(obj, 'scale', f'{scale}*(1+.22*sin(frame*.49+{phase})+.15*cos(frame*.71+{phase}))', 2)


def galleries(site, seats):
    """Hooded shades in the Blender preview. The game places its own crowd in these seats."""
    material, tree, light = emissive('Lantern shades')
    dye = node(tree, 'VertexColor', 80)
    dye.layer_name = 'Veil'
    tree.links.new(dye.outputs[0], light.inputs['Color'])
    palette = [(.15, .55, .54), (.16, .32, .56), (.32, .19, .54), (.61, .095, .061)]
    rng = np.random.default_rng(42)
    for x, y, z, height in seats:
        # Gradually fade the hem into the stone and gather the folds into a hood.
        mesh = bpy.data.meshes.new('Veil')
        points, faces, colors = [], [], []
        tint = np.array(palette[rng.choice(4, p=[.52, .23, .18, .07])]) * rng.uniform(.53, 1.)
        for j, (h, radius) in enumerate([(0, .13), (.23, .2), (.52, .22), (.63, .18), (.70, .12),
                                         (.86, .136), (.97, .09), (1, .001)]):
            for k in range(20):
                a = k * math.pi / 10
                fold = 1 + .14 * math.sin(a * 6 + h * 2) * (1 - h)
                points.append((radius * math.sin(a) * fold, -.91 * radius * math.cos(a) * fold, h))
                shade = .035 + h * h * (1.2 - .39 * math.sin(a) - .16 * math.cos(5 * a))
                colors.extend((*(tint * shade + .006), 1))
                if j:
                    n, m = j * 20 + k, j * 20 + (k + 1) % 20
                    faces.append((n - 20, m - 20, m, n))
        # The dark opening of the hood faces the combatants.
        for k in range(12):
            a = k * math.pi / 6
            points.append((.082 * math.sin(a), -.131, .817 + .113 * math.cos(a)))
            colors.extend((.005, .012, .026, 1))
        faces.append(tuple(range(len(points) - 12, len(points))))
        mesh.from_pydata(points, [], faces)
        attr = mesh.color_attributes.new(name='Veil', type='FLOAT_COLOR', domain='POINT')
        attr.data.foreach_set('color', colors)
        mesh.materials.append(material)
        obj = bpy.data.objects.new('Watching shade', mesh)
        site.scene.collection.objects.link(obj)
        obj.parent = site.root
        obj.location = x, y, z
        obj.rotation_euler.z = math.atan2(-x, y)
        obj.scale = (height,) * 3
        drive(obj, 'location', f'{z}+.065+.06*sin(frame*.07+{rng.uniform(0, 6)})', 2)


def light_stage(site, lake, bowls, falls, seats):
    galleries(site, seats)
    obsidian()
    molten(lake, False)
    molten(bpy.data.objects['Lava falls'], True)
    torches(site, bowls)
    for x, width, path in falls:
        lamp(site, (x, path[-1][0] - .36, -1.6), width * 710, width, x)
    for i in range(12):
        a = i * math.pi / 6
        lamp(site, (12.6 * math.cos(a), 10 * math.sin(a), -1.95), 410, 1.6, i)
    site.scene.world.color = (.055, .043, .075)
    site.camera.data.ortho_scale = 34
    site.camera.data.shift_y = .036
    # Optional three-quarter view for inspecting the mesh, separate from the fight camera.
    overview = site.camera.copy()
    overview.data = site.camera.data.copy()
    overview.name = 'Gallery overlook'
    overview.location = (15, -56, 41)
    overview.rotation_euler = (-overview.location).to_track_quat('-Z', 'Y').to_euler()
    overview.data.ortho_scale = 35
    overview.data.shift_y = .028
    site.scene.collection.objects.link(overview)
    site.scene.frame_set(1)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.color_type = 'VERTEX'
            space.shading.type = 'RENDERED'
