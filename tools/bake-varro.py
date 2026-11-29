"""Bake the gladius and scutum Varro samples with Blender in background mode."""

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


bronze = material("Hammered bronze", "a46e3b", .55, .43)
gold = material("Polished edges", "e5b664", .48, .34)
dark = material("Blackened bronze", "302a2e", .35)
red = material("Oxblood linen", "912132")
lacquer = material("Crimson shield lacquer", "ad2036", .10, .50)
scarlet = material("Dyed horsehair", "de383c")
leather = material("Leather", "40252b")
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
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12)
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


def piping(name, points, radius, mat, parent):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 2
    data.use_fill_caps = True
    spline = data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, xyz in zip(spline.points, points):
        point.co = (*xyz, 1)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return finish(obj, name, mat, parent)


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
oval("Clasp inset", (.283, 0, .08), (.016, .046, .04), dark, hips)
for side in (-1, 1):
    for row in range(4):
        tab = anchor("Skirt lappet", hips)
        tab.location = (.195 - row * .125, side * (.18 + row * .043), -.11)
        tab.rotation_euler.x = side * .22
        box("Leather strip", (0, 0, 0), (.133, .127, .34), red if row % 2 else leather, tab, .023)
        oval("Lappet stud", (.068, 0, -.09), (.022, .035, .034), gold, tab)

oval("Padded cuirass lining", (0, 0, .17), (.249, .44, .337), leather, torso)
oval("Backplate", (-.10, 0, .22), (.18, .355, .268), bronze, torso)
for side in (-1, 1):
    oval("Hammered breastplate", (.151, side * .159, .25), (.13, .173, .205), bronze, torso)
    piping("Breastplate edging", [
        (.223, side * .045, .412), (.243, side * .18, .418), (.209, side * .29, .335),
        (.235, side * .288, .218), (.266, side * .17, .171),
    ], .023, gold, torso)
    for y in (.20, .30):
        oval("Chest rivet", (.245, side * y, .18), (.029, .028, .025), gold, torso)
    strap = box("Crossed back harness", (-.253, 0, .216), (.055, .66, .081), leather, torso, .019)
    strap.rotation_euler.x = side * .64
    oval("Rear harness clasp", (-.286, side * .18, .216 + .135 * side), (.032, .055, .044), gold, torso)
for row in range(3):
    x, z = .187 - row * .019, .119 - row * .067
    oval("Overlapping waist plate", (x, 0, z), (.083, .329 - row * .013, .073), bronze, torso)
oval("Collar", (0, 0, .445), (.18, .28, .09), dark, torso)

oval("Helmet bowl", (-.035, 0, .16), (.261, .278, .282), bronze, head)
oval("Blackened brim underside", (.025, 0, .054), (.375, .357, .067), dark, head)
oval("Flared bronze brim", (.025, 0, .082), (.369, .365, .060), gold, head)
oval("Neck guard", (-.16, 0, -.051), (.167, .29, .131), bronze, head)
box("Recessed faceplate", (.239, 0, -.035), (.086, .424, .178), dark, head, .026)
for side in (-1, 1):
    guard = box("Angled cheek guard", (.143, side * .209, -.09), (.262, .103, .249), bronze, head, .049)
    guard.rotation_euler.x = side * -.16
    for z in (-.099, -.047):
        pipe = box("Face grille bar", (.288, side * .099, z), (.032, .154, .025), gold, head, .009)
        pipe.rotation_euler.x = side * .11
    oval("Cheek guard hinge", (.103, side * .254, -.005), (.053, .025, .044), gold, head)
box("Nasal guard", (.287, 0, -.078), (.064, .055, .151), bronze, head, .014)
crest = oval("Crest socket", (-.07, 0, .368), (.266, .088, .072), gold, head)
crest.rotation_euler.y = -.12
for i in range(15):
    arc = i / 14
    plume = box("Raked crest tuft", (.184 - arc * .606, 0, .405 + .117 * math.sin(arc * math.pi)),
                (.091, .127 - .025 * arc, .112 + .14 * math.sin(arc * math.pi)),
                red if i % 4 == 3 else scarlet, head, .019)
    plume.rotation_euler.y = -.31 + .78 * arc

legs = []
arms = []
for side in (-1, 1):
    foot = anchor("Sandaled foot", varro)
    foot.location.y = side * .275
    box("Sandal sole", (.015, 0, -.045), (.362, .215, .064), leather, foot, .025)
    oval("Foot", (.035, 0, .007), (.156, .097, .052), skin, foot)
    for x in (-.055, .065):
        strap = box("Sandal strap", (x, 0, .031), (.048, .185, .052), leather, foot, .019)
        strap.rotation_euler.z = side * .19
    oval("Sandal buckle", (.044, side * .085, .058), (.033, .024, .022), gold, foot)
    shin = limb("Shin", .115, .087, leather, varro)
    greave = limb("Greave", .125, .096, bronze, varro)
    # The inset follows the greave's pose and length because it is part of its local frame.
    oval("Raised greave ridge", (.094, 0, 0), (.033, .041, .41), gold, greave)
    legs.append((limb("Thigh", .145, .113, skin, varro), shin, greave,
                 oval("Knee plate", (0, 0, 0), (.10, .12, .11), gold, varro), foot))
    shoulder = anchor("Shield shoulder" if side == 1 else "Sword shoulder", torso)
    shoulder.location = (0, side * .365, .31)
    for row in range(3):
        x, y, z = -.014, side * (.031 + row * .031), .105 - row * .061
        oval("Overlapping pauldron plate", (x, y, z), (.194, .188, .103), gold, shoulder)
        oval("Pauldron inlay", (x, y, z + .017), (.175, .173, .100), bronze, shoulder)
        oval("Pauldron stud", (.088, y + side * .151, z + .025), (.031, .027, .032), gold, shoulder)
    upper = limb("Upper arm", .13, .10, skin, varro)
    forearm = limb("Vambrace", .113, .085, bronze, varro)
    for z, cuff in ((-.34, .111), (.30, .097)):
        oval("Vambrace cuff", (0, 0, z), (cuff, cuff, .062), gold, forearm)
    grip = anchor("Shield forearm grip" if side == 1 else "Sword hand", varro)
    oval("Closed hand", (0, 0, 0), (.103, .101, .11), skin, grip)
    arms.append((shoulder, upper, forearm, grip))

sword = anchor("Gladius", arms[0][3])
box("Leather grip", (0, 0, 0), (.30, .087, .084), leather, sword, .02)
oval("Pommel", (-.166, 0, 0), (.073, .073, .073), gold, sword)
box("Crossguard", (.13, 0, 0), (.086, .263, .105), dark, sword)
oval("Bronze guard collar", (.148, 0, 0), (.037, .125, .050), gold, sword)
# Flat steel fuller framed by light cutting edges on both blade faces.
blade = []
for x, width in ((.162, .121), (.77, .092), (.989, .006)):
    blade.extend((x, y, z) for y, z in (
        (-width, 0), (-width * .51, .034), (width * .51, .034),
        (width, 0), (width * .51, -.034), (-width * .51, -.034),
    ))
faces = [tuple(range(6)), tuple(reversed(range(12, 18)))]
for segment in (0, 6):
    for i in range(6):
        a, b = segment + i, segment + (i + 1) % 6
        faces.append((a, a + 6, b + 6, b))
edge = mesh("Gladius with inset fuller", blade, faces, steel, sword, .004)
edge.data.materials.append(iron)
for i in (3, 6, 9, 12):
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


scutum("Wood shell", .098, .99, wood)
scutum("Blackened iron rim", .129, 1, dark)
scutum("Bronze edging", .149, .975, gold)
scutum("Lacquered shield face", .168, .91, lacquer)
oval("Iron boss mount", (.176, 0, 0), (.050, .172, .172), dark, shield)
oval("Bronze shield boss", (.215, 0, 0), (.088, .133, .133), gold, shield)
oval("Blackened boss cap", (.258, 0, 0), (.048, .094, .094), bronze, shield)
for y in (-.235, -.116, 0, .116, .235):
    box("Rear shield slat", (.029 - .57 * y ** 2, y, -.018), (.045, .037, 1.14), leather, shield, .012)
for z in (-.395, .395):
    piping("Rear brace", [(.015 - .53 * y ** 2, y, z) for y in (-.32, -.22, 0, .22, .32)],
           .032, bronze, shield)
for side in (-1, 1):
    for z in (-.53, -.30, .30, .53):
        y = side * (.279 if abs(z) > .4 else .336)
        oval("Shield rim stud", (.166 - .56 * y ** 2, y, z), (.025, .025, .025), gold, shield)
    # Broad bronze wings stay legible around the raised shield boss.
    for height in (-1, 1):
        motif = [(side * y, height * z) for y, z in (
            (.085, .186), (.307, .365), (.251, .202), (.295, .216),
            (.260, .128), (.151, .097),
        )]
        mesh("Embossed wing", [(.184 - .54 * y ** 2, y, z) for y, z in motif],
             [tuple(range(len(motif)))], gold, shield)
        piping("Shield wing spine", [(.19 - .54 * y ** 2, side * y, height * z)
               for y, z in ((.102, .155), (.204, .208), (.284, .321))], .012, gold, shield)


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
    ("Warm arena key", (-3.0, -4.5, 6), (1, .82, .62), 560, 3.1),
    ("Temple bounce", (4, -1, 3), (.63, .79, 1), 225, 3.5),
    ("Warm rim", (-2, 3, 4), (1, .68, .36), 560, 2.7),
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
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 6
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 384
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 85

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
