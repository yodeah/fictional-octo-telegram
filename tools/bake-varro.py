"""Bake the gladius and scutum Varro samples with Blender in background mode."""

import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = Path(__file__).resolve().parents[1]
samples = root / "idle/public/sprites/blender-varro"
idle_only = "--idle-only" in sys.argv
output = Path("/tmp/ash-obol-varro-idle") if idle_only else samples
output.mkdir(parents=True, exist_ok=True)


def material(name, hex_color, metallic=0, roughness=.65):
    rgba = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    rgba = [((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in rgba]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgba, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


bronze = material("Hammered bronze", "ad7436", .52, .38)
gold = material("Polished edges", "f4c361", .45, .32)
dark = material("Blackened bronze", "48302d", .25)
red = material("Oxblood linen", "ab2534")
scarlet = material("Dyed horsehair", "e64042")
leather = material("Leather", "4d2929")
skin = material("Skin", "d99769")
steel = material("Blade bevel", "e4f2fa", .28, .29)
iron = material("Blade fuller", "7794a5", .38, .34)
wood = material("Scutum inner face", "683f29")


def anchor(name, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = parent
    return obj


def finish(obj, name, mat, parent, bevel=0):
    obj.name = name
    obj.parent = parent
    obj.data.materials.append(mat)
    if bevel:
        rounded = obj.modifiers.new("Beveled edges", "BEVEL")
        rounded.width = bevel
        rounded.segments = 2
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def box(name, location, size, mat, parent, bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.location = location
    return finish(obj, name, mat, parent, bevel)


def oval(name, location, size, mat, parent):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8)
    obj = bpy.context.object
    obj.location = location
    obj.scale = size
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, name, mat, parent)


def mesh(name, vertices, faces, mat, parent, bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return finish(obj, name, mat, parent, bevel)


def limb(name, radius, taper, mat, parent):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius, radius2=taper, depth=1)
    return finish(bpy.context.object, name, mat, parent, .025)


def place_limb(obj, start, end):
    start, end = Vector(start), Vector(end)
    delta = end - start
    obj.location = (start + end) / 2
    obj.rotation_euler = delta.to_track_quat("Z", "Y").to_euler()
    obj.scale.z = delta.length


# Local +X is forward and -Y is the sword side. Feet are posed in the root frame.
projection = anchor("Arena height correction")
projection.scale.z = .80 / math.sqrt(1 - .64 ** 2)
varro = anchor("Varro ground origin", projection)
varro.scale = (1.24, 1.24, 1.27)
hips = anchor("Pelvis", varro)
torso = anchor("Chest", hips)
torso.location.z = .25
head = anchor("Helmet", torso)
head.location = (.025, 0, .62)

oval("Linen tunic", (0, 0, .06), (.22, .33, .42), red, hips)
box("Waist belt", (.015, 0, .08), (.43, .64, .16), leather, hips)
box("Belt clasp", (.25, 0, .08), (.06, .17, .13), gold, hips)
for side in (-1, 1):
    for row in range(3):
        tab = box("Skirt lappet", (.195 - row * .13, side * (.20 + row * .042), -.105),
                  (.15, .14, .32), red if row % 2 else leather, hips)
        tab.rotation_euler.x = side * .24

oval("Broad cuirass", (0, 0, .18), (.245, .43, .335), bronze, torso)
oval("Raised breastplate", (.17, 0, .23), (.12, .34, .235), gold, torso)
box("Chest band", (.22, 0, .14), (.13, .61, .07), bronze, torso)
oval("Collar", (0, 0, .445), (.18, .28, .09), dark, torso)
oval("Helmet bowl", (-.025, 0, .15), (.255, .282, .29), bronze, head)
oval("Broad helmet brim", (.025, 0, .07), (.36, .36, .074), gold, head)
box("Dark visor", (.239, 0, -.015), (.075, .43, .15), dark, head)
for side in (-1, 1):
    box("Cheek guard", (.13, side * .206, -.075), (.26, .11, .26), bronze, head)
    box("Visor slit", (.281, side * .102, .01), (.024, .128, .032), skin, head, .009)
box("Nasal guard", (.282, 0, -.046), (.055, .057, .165), gold, head, .015)
crest = oval("Crest socket", (-.06, 0, .362), (.247, .105, .089), dark, head)
crest.rotation_euler.y = -.17
for i in range(11):
    arc = i / 10
    plume = box("Crest tuft", (.187 - arc * .57, 0, .426 + .105 * math.sin(arc * math.pi)),
                (.115, .137, .153 + .09 * math.sin(arc * math.pi)),
                scarlet if i % 3 else red, head, .032)
    plume.rotation_euler.y = -.26 + .65 * arc

legs = []
arms = []
for side in (-1, 1):
    legs.append((
        limb("Thigh", .145, .113, skin, varro),
        limb("Shin", .115, .087, leather, varro),
        limb("Greave", .125, .096, bronze, varro),
        oval("Knee plate", (0, 0, 0), (.10, .12, .11), gold, varro),
        box("Sandaled foot", (.29 if side == 1 else -.29, side * .275, .077),
            (.36, .218, .154), leather, varro, .047),
    ))
    shoulder = anchor("Shield shoulder" if side == 1 else "Sword shoulder", torso)
    shoulder.location = (0, side * .365, .31)
    oval("Pauldron", (-.016, side * .035, .047), (.201, .214, .162), bronze, shoulder)
    oval("Pauldron rim", (.005, side * .058, .095), (.175, .194, .086), gold, shoulder)
    upper = limb("Upper arm", .13, .10, skin, varro)
    forearm = limb("Vambrace", .113, .085, bronze, varro)
    grip = anchor("Shield forearm grip" if side == 1 else "Sword hand", varro)
    oval("Closed hand", (0, 0, 0), (.103, .101, .11), skin, grip)
    arms.append((shoulder, upper, forearm, grip))

sword = anchor("Gladius", arms[0][3])
box("Leather grip", (0, 0, 0), (.30, .087, .084), leather, sword, .02)
oval("Pommel", (-.166, 0, 0), (.073, .073, .073), gold, sword)
box("Crossguard", (.13, 0, 0), (.086, .245, .108), gold, sword)
blade = [(x, y, z) for x, width in ((.162, .107), (.77, .081), (.989, .006))
         for y, z in ((-width, 0), (0, .038), (width, 0), (0, -.038))]
faces = [(0, 1, 2, 3), (8, 11, 10, 9)]
for segment in (0, 4):
    for i in range(4):
        a, b = segment + i, segment + (i + 1) % 4
        faces.append((a, a + 4, b + 4, b))
edge = mesh("Diamond-section blade", blade, faces, steel, sword, .005)
edge.data.materials.append(iron)
for i in (3, 4, 7, 8):
    edge.data.polygons[i].material_index = 1

shield = anchor("Curved scutum", arms[1][3])
# A bowed slab with clipped corners, thick rolled sides and a separate bronze boss.
profile = [(-.40, .53), (-.30, .65), (0, .68), (.30, .65), (.40, .53),
           (.40, -.55), (.30, -.66), (0, -.69), (-.30, -.66), (-.40, -.55)]
panels = [(0, 7, 8, 9), (0, 1, 2, 7), (2, 3, 4, 7), (4, 5, 6, 7)]


def scutum(name, depth, size, mat):
    points = [(depth - .67 * (y * size) ** 2, y * size, z * size) for y, z in profile]
    n = len(points)
    faces = panels + [tuple(i + n for i in reversed(face)) for face in panels]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    mesh(name, points + [(x - .055, y, z) for x, y, z in points], faces, mat, shield, .014)


scutum("Wood shell", .112, .99, wood)
scutum("Rolled bronze rim", .146, 1, gold)
scutum("Lacquered shield face", .162, .9, red)
oval("Boss mount", (.174, 0, 0), (.048, .163, .163), dark, shield)
oval("Shield boss", (.218, 0, 0), (.087, .114, .114), gold, shield)
for y in (-.22, .22):
    for z in (-.37, .37):
        strip = box("Scutum brass wing", (.133, y, z), (.036, .23, .044), gold, shield, .012)
        strip.rotation_euler.x = math.copysign(.47, y * z)
        strip.rotation_euler.z = -y


def pose(name):
    stride = {"step-a": 1, "step-b": -1}.get(name, 0)
    # Chest load, sword elbow/hand/direction and shield elbow/hand/yaw.
    shift, rise, lean, sword_elbow, sword_hand, point, shield_elbow, shield_hand, guard = {
        "idle": (.00, .00, .07, (-.16, -.52, 1.40), (.23, -.48, 1.55), (.12, -.40, .92),
                 (-.04, .57, 1.37), (.34, .47, 1.40), -.30),
        "windup": (-.08, -.09, -.20, (-.48, -.48, 1.68), (-.55, -.53, 1.94), (-.76, -.12, .65),
                   (-.12, .49, 1.25), (.18, .43, 1.40), -.53),
        "active": (.36, -.10, .28, (.69, -.37, 1.53), (1.04, -.29, 1.55), (1, .48, .24),
                   (.20, .57, 1.24), (.52, .50, 1.27), -.49),
        "recover": (.12, -.05, .11, (.00, -.56, 1.31), (.40, -.46, 1.29), (.72, .41, .39),
                    (.05, .54, 1.29), (.39, .43, 1.36), -.34),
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
        place_limb(greave, Vector(knee) + Vector((.041, 0, -.04)),
                   Vector(ankle) + Vector((.037, 0, .03)))
        plate.location = Vector(knee) + Vector((.083, 0, 0))
    for arm, elbow, hand in zip(arms, (sword_elbow, shield_elbow), (sword_hand, shield_hand)):
        shoulder, upper, forearm, grip = arm
        place_limb(upper, inverse @ shoulder.matrix_world.translation, elbow)
        place_limb(forearm, elbow, hand)
        grip.location = hand
    arms[0][3].rotation_euler = Vector(point).to_track_quat("X", "Z").to_euler()
    arms[1][3].rotation_euler = (.07, -.12, guard)


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


# Orthographic basis matches screen x and screen y = .64*arena_y - .80*z.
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

for name, location, color, power, size in (
    ("Warm arena key", (-3.0, -4.5, 6), (1, .82, .62), 680, 4),
    ("Temple bounce", (4, -1, 3), (.56, .77, 1), 230, 4),
    ("Warm rim", (-2, 3, 4), (1, .48, .27), 480, 3),
):
    light = bpy.data.lights.new(name, "AREA")
    light.color, light.energy, light.size = color, power, size
    source = bpy.data.objects.new(name, light)
    scene.collection.objects.link(source)
    source.location = location
    point_at(source, (0, 0, 1.3))

scene.world = bpy.data.worlds.new("Temple ambient")
scene.world.color = (.20, .20, .20)
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 6
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 192
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 85

manifest = {"pixelsPerUnit": 32, "frames": []}
for facing in ((2,) if idle_only else range(0, 16, 2)):
    varro.rotation_euler.z = -facing * math.tau / 16
    for name in (("idle",) if idle_only else ("idle", "windup", "active", "recover", "step-a", "step-b")):
        pose(name)
        filename = f"{facing}-{name}.png"
        scene.render.filepath = str(output / filename)
        bpy.ops.render.render(write_still=True)
        manifest["frames"].append({"facing": facing, "pose": name, "image": filename, "anchor": [96, 132]})

(output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
