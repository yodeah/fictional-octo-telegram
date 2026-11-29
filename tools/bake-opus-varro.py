"""Bake Opus Varro: a cel-shaded, ink-outlined gladius and scutum Varro, in Blender background mode.

Run from the repository root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python tools/bake-opus-varro.py
Add `-- --idle-only DIR` to render only the three-quarter idle pose into DIR.
"""

import bpy
import json
import math
import sys
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
idle_only = "--idle-only" in args
output = Path(args[args.index("--idle-only") + 1]) if idle_only else root / "idle/public/sprites/opus-varro"
output.mkdir(parents=True, exist_ok=True)


def linear(hex_color):
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in rgb]


def blend(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


SHADOW, HIGHLIGHT, RIM = linear("2a0c2a"), linear("fff0c4"), linear("ff9a3c")


def toon(name, hex_color, shine=.35):
    """Three flat bands from the fixed key light, plus a thin warm rim at grazing angles."""
    base = linear(hex_color)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    diffuse = nodes.new("ShaderNodeBsdfDiffuse")
    to_rgb = nodes.new("ShaderNodeShaderToRGB")
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    bands = ramp.color_ramp.elements
    bands[0].position, bands[0].color = 0, (*blend(base, SHADOW, .58), 1)
    bands[1].position, bands[1].color = .2, (*base, 1)
    top = bands.new(.8)
    top.color = (*blend(base, HIGHLIGHT, shine), 1)
    rim = nodes.new("ShaderNodeLayerWeight")
    rim.inputs["Blend"].default_value = .12
    cut = nodes.new("ShaderNodeMath")
    cut.operation, cut.inputs[1].default_value = "GREATER_THAN", .82
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["B"].default_value = (*blend(base, RIM, .6), 1)
    gate = nodes.new("ShaderNodeMath")
    gate.operation = "MULTIPLY"
    emit = nodes.new("ShaderNodeEmission")
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(diffuse.outputs[0], to_rgb.inputs[0])
    links.new(to_rgb.outputs["Color"], ramp.inputs["Fac"])
    links.new(rim.outputs["Facing"], cut.inputs[0])
    # The rim only lights the lit side, so the silhouette keeps a dark ink edge on the shadow side.
    links.new(cut.outputs[0], gate.inputs[0])
    links.new(to_rgb.outputs["Alpha"], gate.inputs[1])
    links.new(gate.outputs[0], mix.inputs["Factor"])
    links.new(ramp.outputs["Color"], mix.inputs["A"])
    links.new(mix.outputs["Result"], emit.inputs["Color"])
    links.new(emit.outputs[0], out.inputs["Surface"])
    return mat


ink = bpy.data.materials.new("Ink outline")
ink.use_nodes = True
ink.node_tree.nodes.clear()
ink_emit = ink.node_tree.nodes.new("ShaderNodeEmission")
ink_emit.inputs["Color"].default_value = (*linear("16070f"), 1)
ink.node_tree.links.new(ink_emit.outputs[0], ink.node_tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
ink.use_backface_culling = True

bronze = toon("Bronze", "a8662a", .35)
gold = toon("Gold trim", "e8b04a", .45)
dark = toon("Blackened iron", "3b2a36", .2)
red = toon("Crimson linen", "b8203a", .25)
lacquer = toon("Shield lacquer", "d02a3a", .3)
plume = toon("Crest plume", "ff3d3a", .3)
leather = toon("Leather", "5a2f2a", .2)
skin = toon("Skin", "e09a6c", .3)
steel = toon("Steel", "dff3ff", .5)


def anchor(name, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = parent
    return obj


def finish(obj, name, mat, parent, bevel=0, line=.03):
    obj.name = name
    obj.parent = parent
    obj.data.materials.append(mat)
    obj.data.materials.append(ink)
    for face in obj.data.polygons:
        face.use_smooth = True
    if bevel:
        edge = obj.modifiers.new("Beveled edges", "BEVEL")
        edge.width, edge.segments = bevel, 2
    # Inverted hull: a slightly larger back-face shell drawn in ink gives the hand-inked outline.
    hull = obj.modifiers.new("Ink hull", "SOLIDIFY")
    hull.thickness, hull.offset = line, 1
    hull.use_flip_normals, hull.use_rim = True, False
    hull.material_offset = 1
    hull.use_even_offset = True
    return obj


def box(name, location, size, mat, parent, bevel=.04, line=.03):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.location = location
    return finish(obj, name, mat, parent, bevel, line)


def oval(name, location, size, mat, parent, line=.03):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.location = location
    return finish(obj, name, mat, parent, 0, line)


def mesh(name, vertices, faces, mat, parent, line=.018):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return finish(obj, name, mat, parent, 0, line)


def limb(name, radius, taper, mat, parent):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius, radius2=taper, depth=1)
    return finish(bpy.context.object, name, mat, parent, .03)


def place_limb(obj, start, end):
    start, end = Vector(start), Vector(end)
    delta = end - start
    obj.location = (start + end) / 2
    obj.rotation_euler = delta.to_track_quat("Z", "Y").to_euler()
    obj.scale.z = delta.length


# Local +X is forward and -Y is the sword side. The skeleton and poses follow tools/bake-varro.py,
# so Opus Varro keeps the same stances, but with heroic proportions: wide shoulders, heavy
# forearms, a narrow waist and an oversized helmet brim and crest.
projection = anchor("Arena height correction")
projection.scale.z = .80 / math.sqrt(1 - .64 ** 2)
varro = anchor("Varro ground origin", projection)
varro.scale = (1.24, 1.24, 1.27)
hips = anchor("Pelvis", varro)
torso = anchor("Chest", hips)
torso.location.z = .25
head = anchor("Helmet", torso)
head.location = (.03, 0, .64)

oval("Tunic", (0, 0, .04), (.21, .30, .36), red, hips)
box("Belt", (.01, 0, .08), (.40, .58, .15), leather, hips)
box("Belt buckle", (.23, 0, .08), (.07, .19, .14), gold, hips)
for side in (-1, 1):
    for row in range(3):
        tab = anchor("Pteruges", hips)
        tab.location = (.17 - row * .15, side * (.16 + row * .05), -.13)
        tab.rotation_euler.x = side * .2
        box("Leather strap", (0, 0, 0), (.14, .14, .34), leather if row % 2 else red, tab, .03)

# A V-shaped muscled cuirass, broad at the chest and pinched at the belt.
oval("Cuirass", (.01, 0, .24), (.27, .47, .34), bronze, torso)
oval("Waist", (.0, 0, .0), (.21, .31, .16), bronze, torso)
for side in (-1, 1):
    oval("Pectoral", (.17, side * .15, .30), (.12, .17, .14), bronze, torso, .016)
box("Chest strap", (.20, 0, .26), (.08, .78, .09), leather, torso, .02).rotation_euler.x = .55
oval("Strap medallion", (.27, -.10, .32), (.04, .07, .07), gold, torso)
oval("Collar", (0, 0, .47), (.17, .26, .08), dark, torso)

oval("Helmet bowl", (-.03, 0, .17), (.25, .26, .27), bronze, head)
oval("Brim", (.03, 0, .07), (.42, .41, .055), gold, head, .026)
box("Visor", (.235, 0, -.04), (.09, .40, .19), dark, head, .03)
for z in (-.09, -.03, .03):
    box("Visor grille", (.285, 0, z), (.03, .34, .022), gold, head, .008, .01)
for side in (-1, 1):
    box("Cheek guard", (.14, side * .21, -.09), (.25, .10, .25), bronze, head, .05).rotation_euler.x = side * -.16
oval("Neck guard", (-.17, 0, -.04), (.16, .28, .12), bronze, head)
oval("Crest ridge", (-.06, 0, .37), (.28, .07, .07), gold, head)
for i in range(13):
    arc = i / 12
    tuft = box("Crest", (.26 - arc * .70, 0, .44 + .20 * math.sin(arc * math.pi)),
               (.13, .16 - .03 * arc, .17 + .22 * math.sin(arc * math.pi)), plume, head, .03, .022)
    tuft.rotation_euler.y = -.35 + .8 * arc

legs, arms = [], []
for side in (-1, 1):
    foot = anchor("Foot", varro)
    foot.location.y = side * .275
    box("Sandal", (.02, 0, -.045), (.36, .2, .07), leather, foot, .03)
    oval("Toes", (.06, 0, .01), (.15, .095, .05), skin, foot)
    shin = limb("Shin", .11, .085, leather, varro)
    greave = limb("Greave", .125, .10, bronze, varro)
    legs.append((limb("Thigh", .15, .115, skin, varro), shin, greave,
                 oval("Knee guard", (0, 0, 0), (.10, .12, .11), gold, varro), foot))
    shoulder = anchor("Shield shoulder" if side == 1 else "Sword shoulder", torso)
    shoulder.location = (0, side * .38, .31)
    # Big stacked pauldrons make the shoulder line the widest part of the silhouette.
    for row in range(3):
        oval("Pauldron", (-.01, side * (.05 + row * .035), .11 - row * .07),
             (.21 - row * .015, .20, .10), gold if row == 0 else bronze, shoulder)
    upper = limb("Upper arm", .135, .11, skin, varro)
    forearm = limb("Bracer", .125, .095, bronze, varro)
    oval("Bracer cuff", (0, 0, .30), (.11, .11, .06), gold, forearm)
    grip = anchor("Shield forearm grip" if side == 1 else "Sword hand", varro)
    oval("Fist", (0, 0, 0), (.115, .11, .12), skin, grip)
    arms.append((shoulder, upper, forearm, grip))

# Separate weapon objects parented to hand anchors; a spear or greatsword can hang off the same anchor.
sword = anchor("Gladius", arms[0][3])
box("Grip", (0, 0, 0), (.30, .09, .09), leather, sword, .02)
oval("Pommel", (-.17, 0, 0), (.08, .08, .08), gold, sword)
box("Guard", (.13, 0, 0), (.09, .28, .11), gold, sword, .02)
blade = []
for x, width in ((.16, .12), (.80, .10), (1.02, .006)):
    blade.extend((x, y, z) for y, z in ((-width, 0), (0, .04), (width, 0), (0, -.04)))
faces = [(0, 1, 2, 3)[::-1], (8, 9, 10, 11)]
for segment in (0, 4):
    for i in range(4):
        a, b = segment + i, segment + (i + 1) % 4
        faces.append((a, a + 4, b + 4, b))
mesh("Blade", blade, faces, steel, sword, .024)

shield = anchor("Scutum", arms[1][3])
profile = [(-.40, .55), (-.28, .68), (0, .71), (.28, .68), (.40, .55),
           (.40, -.57), (.28, -.69), (0, -.72), (-.28, -.69), (-.40, -.57)]
panels = [(0, 7, 8, 9), (0, 1, 2, 7), (2, 3, 4, 7), (4, 5, 6, 7)]


def scutum(name, depth, size, mat, line):
    points = [(depth - .7 * (y * size) ** 2, y * size, z * size) for y, z in profile]
    n = len(points)
    faces = panels + [tuple(i + n for i in reversed(face)) for face in panels]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    mesh(name, points + [(x - .06, y, z) for x, y, z in points], faces, mat, shield, line)


scutum("Shield rim", .13, 1, gold, .026)
scutum("Shield face", .16, .9, lacquer, .012)
oval("Boss", (.22, 0, 0), (.09, .15, .15), gold, shield)
for height in (-1, 1):
    # A gold lightning bolt per half, the emblem that reads at arena size.
    bolt = [(-.05, .14), (.12, .40), (.02, .38), (.10, .58), (-.10, .30), (.0, .32), (-.12, .14)]
    mesh("Lightning emblem", [(.185 - .7 * y ** 2, y, height * z) for y, z in bolt],
         [tuple(range(len(bolt)))[::height]], gold, shield, .01)


def pose(name):
    stride = {"step-a": 1, "step-b": -1}.get(name, 0)
    shift, rise, lean, sword_elbow, sword_hand, point, shield_elbow, shield_hand, guard = {
        "idle": (.00, .00, .07, (-.16, -.54, 1.40), (.23, -.50, 1.55), (.12, -.40, .92),
                 (-.04, .59, 1.37), (.34, .49, 1.40), -.30),
        "windup": (-.08, -.09, -.20, (-.48, -.50, 1.68), (-.55, -.55, 1.94), (-.76, -.12, .65),
                   (-.12, .51, 1.25), (.18, .45, 1.40), -.53),
        "active": (.36, -.10, .28, (.69, -.39, 1.53), (1.04, -.31, 1.55), (1, .48, .24),
                   (.20, .59, 1.24), (.52, .52, 1.27), -.49),
        "recover": (.12, -.05, .11, (.00, -.58, 1.31), (.40, -.48, 1.29), (.72, .41, .39),
                    (.05, .56, 1.29), (.39, .45, 1.36), -.34),
    }["idle" if stride else name]
    hips.location = (shift, 0, 1.01 + rise)
    torso.rotation_euler.y = lean
    head.rotation_euler.y = -lean * .7
    bpy.context.view_layer.update()
    inverse = varro.matrix_world.inverted()
    for i, side in enumerate((-1, 1)):
        thigh, shin, greave, plate, foot = legs[i]
        foot.location.x = side * .29 + stride * side * .33
        foot.location.z = .077 + (.15 if stride * side < 0 else 0)
        knee = (.23 + shift * .57 if side == 1 else -.18 + shift * .4, side * .27, .51)
        knee = (knee[0] + stride * side * .15, knee[1], knee[2])
        ankle = (foot.location.x - .07, foot.location.y, foot.location.z + .073)
        place_limb(thigh, hips.location + Vector((0, side * .205, 0)), knee)
        place_limb(shin, knee, ankle)
        place_limb(greave, Vector(knee) + Vector((.04, 0, -.05)), Vector(ankle) + Vector((.04, 0, .04)))
        plate.location = Vector(knee) + Vector((.085, 0, 0))
    for arm, elbow, hand in zip(arms, (sword_elbow, shield_elbow), (sword_hand, shield_hand)):
        shoulder, upper, forearm, grip = arm
        place_limb(upper, inverse @ shoulder.matrix_world.translation, elbow)
        place_limb(forearm, elbow, hand)
        grip.location = hand
    arms[0][3].rotation_euler = Vector(point).to_track_quat("X", "Z").to_euler()
    arms[1][3].rotation_euler = (.07, -.12, guard)


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


# The same orthographic arena camera as Blender Varro: screen y = .64*arena_y - .80*z.
elevation = .64
center = Vector((0, elevation * 1.125, math.sqrt(1 - elevation ** 2) * 1.125))
camera_data = bpy.data.cameras.new("Arena orthographic camera")
camera = bpy.data.objects.new("Arena orthographic camera", camera_data)
scene.collection.objects.link(camera)
camera.location = center + Vector((0, -math.sqrt(1 - elevation ** 2), elevation)) * 8
point_at(camera, center)
camera_data.type = "ORTHO"
camera_data.ortho_scale = 6
scene.camera = camera

# One key sun, fixed to the arena (Varro turns under it), drives the cel bands.
sun = bpy.data.objects.new("Arena key", bpy.data.lights.new("Arena key", "SUN"))
sun.data.energy, sun.data.angle = 3.4, 0
scene.collection.objects.link(sun)
sun.location = (-3.0, -4.5, 6)
point_at(sun, (0, 0, 0))

scene.world = bpy.data.worlds.new("No ambient")
scene.world.color = (0, 0, 0)
for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        pass
scene.eevee.taa_render_samples = 16
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 384
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 90

bpy.context.view_layer.update()
projected_origin = world_to_camera_view(scene, camera, Vector((0, 0, 0)))
resolution = scene.render.resolution_x
ground_anchor = [round(projected_origin.x * resolution), round((1 - projected_origin.y) * resolution)]
manifest = {"pixelsPerUnit": resolution / camera_data.ortho_scale, "frames": []}
for facing in ((2,) if idle_only else range(0, 16, 2)):
    varro.rotation_euler.z = -facing * math.tau / 16
    for name in (("idle",) if idle_only else ("idle", "windup", "active", "recover", "step-a", "step-b")):
        pose(name)
        filename = f"{facing}-{name}.png"
        scene.render.filepath = str(output / filename)
        bpy.ops.render.render(write_still=True)
        manifest["frames"].append({"facing": facing, "pose": name, "image": filename, "anchor": ground_anchor})

(output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
