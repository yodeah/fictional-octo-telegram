"""The skeleton warrior. Build the rigid pieces in Blender over the legionary's open stance.
Run after live.py gladius:
  /Applications/Blender.app/Contents/MacOS/Blender -b -t 3 --factory-startup --python-exit-code 1 -P tools/gladiator/skeleton.py
"""
import json
import math
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import bmesh
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import figure
import live
import person
from live_kit import KITS
from sdf import Part, unit
from studio import Studio

MODELS = HERE.parents[1] / 'idle/public/models'
BONE = (.94, .84, .64)
DARK = (.11, .073, .06)
RUST = (.64, .26, .09)
IRON = (.36, .34, .31)
CLOTH = (.66, .13, .09)
UP = np.array([0, 0, 1])


def frame(z):
    x = unit(np.cross(z, UP if abs(z[2]) < .95 else [0, 1, 0]))
    return np.stack([x, np.cross(z, x), z], axis=1)


class Sculpture:
    def __init__(self):
        self.parts = []
        self.bone = 10
        self.axes = np.eye(3)
        self.origin = np.zeros(3)

    def use(self, bone, matrix):
        self.bone = bone
        self.axes, self.origin = matrix[:3, :3], matrix[:3, 3]

    def piece(self, vertices, faces, color, metal, glow):
        mesh = bmesh.new()
        for v in vertices:
            mesh.verts.new(v)
        mesh.verts.ensure_lookup_table()
        for face in faces:
            mesh.faces.new([mesh.verts[i] for i in face])
        bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
        bmesh.ops.triangulate(mesh, faces=list(mesh.faces))
        mesh.normal_update()
        points = np.array([tuple(v.co) for v in mesh.verts])
        normals = np.array([tuple(v.normal) for v in mesh.verts])
        triangles = [[v.index for v in f.verts] for f in mesh.faces]
        mesh.free()
        if color is RUST:
            x, y, z = points.T
            noise = np.sin(28*x + 7*y) * np.cos(31*z - 15*y) + .5*np.sin(79*x + 53*y + 39*z)
            oxide = np.clip(.64 + noise, 0, 1)[:, None]
            color = oxide * RUST + (1 - oxide) * IRON
            metal = .65 - .56 * oxide[:, 0]
        part = Part('Bone', points, triangles, normals, color, metal, .9, glow, .5)
        self.parts.append((self.bone, part.moved(self.axes, self.origin)))

    def oval(self, at, size, color=BONE, metal=0, glow=0, turn=None):
        mesh = bmesh.new()
        bmesh.ops.create_uvsphere(mesh, u_segments=16, v_segments=10, radius=1)
        axes = np.diag(size) if turn is None else turn @ np.diag(size)
        mesh.verts.index_update()
        vertices = [axes @ v.co[:] + at for v in mesh.verts]
        faces = [[v.index for v in f.verts] for f in mesh.faces]
        mesh.free()
        self.piece(vertices, faces, color, metal, glow)

    def rings(self, rows, color, metal=0):
        n = len(rows[0])
        faces = [list(range(n)), list(range((len(rows)-1)*n, len(rows)*n))]
        for i in range(len(rows)-1):
            for j in range(n):
                a, b = i*n+j, i*n+(j+1)%n
                faces.append([a, b, b+n, a+n])
        self.piece(np.vstack(rows), faces, color, metal, 0)

    def tube(self, path, width, color=BONE, metal=0):
        path = np.asarray(path)
        sides = np.arange(10)*math.tau/10
        circle = np.stack([np.cos(sides), np.sin(sides)], 1)
        rows = []
        for point, way, r in zip(path, np.gradient(path, axis=0), np.broadcast_to(width, len(path))):
            rows.append(point + r * circle @ frame(unit(way))[:, :2].T)
        self.rings(rows, color, metal)

    def rod(self, a, b, r):
        a, b = np.array(a), np.array(b)
        self.tube([a, a*.84+b*.16, (a+b)/2, a*.16+b*.84, b], np.array([1.5, 1, .84, 1, 1.5])*r)

    def skull(self):
        self.oval((0, 0, .04), (.211, .179, .22))
        self.oval((.105, 0, -.093), (.134, .143, .095))
        self.oval((.13, 0, -.198), (.101, .117, .045))
        self.oval((.219, 0, -.137), (.031, .114, .044), DARK)
        self.oval((.231, 0, -.074), (.018, .029, .042), DARK)
        for side in (-1, 1):
            self.oval((.173, side*.085, .017), (.047, .067, .071), DARK)
            self.oval((.218, side*.083, .014), (.015, .023, .027), (1, .51, .05), glow=1)
            self.rod((.17, side*.149, -.05), (.117, side*.107, -.192), .028)
            self.rod((.19, side*.025, .078), (.119, side*.148, .105), .032)
            for i in range(3):
                self.oval((.243-i*.008, side*(.017+i*.034), -.125), (.017, .014, .029))
                self.oval((.239-i*.008, side*(.017+i*.034), -.165), (.016, .014, .021))
        # Pitted iron cap, rolled brim, broken nasal and two cheek guards.
        a = np.arange(56)*math.tau/56
        x, y = np.cos(a), np.sin(a)
        def ring(r, z):
            return np.stack([r*1.1*x, r*y, z + .009*np.sin(6*a)], 1)
        self.rings([ring(r, z) for r, z in [(.218,.088),(.227,.14),(.196,.229),(.134,.29),(.072,.326),(.016,.338)]], RUST)
        self.rings([ring(.25, .079), ring(.26, .095), ring(.222, .117)], IRON, .6)
        self.rings([ring(.23,.115), ring(.231,.151)], RUST)
        self.oval((.242, 0, .019), (.024, .033, .101), RUST)
        for side in (-1, 1):
            self.oval((.038, side*.17, -.029), (.102, .035, .141), RUST)
            self.oval((.068, side*.202, .05), (.031, .017, .031), IRON, .65)
        self.oval((0, 0, .342), (.053, .053, .035), IRON, .6)

    def shield(self):
        # The battered round shield is built around the left hand, x out from the grip.
        a = np.arange(64)*math.tau/64
        rim = .54 - .069*(np.cos(a*7) > .975) - .045*(np.cos(a*3+1) > .98)
        def ring(x, r):
            return np.stack([np.full_like(a, x), r*np.cos(a), r*np.sin(a)], 1)
        self.rings([ring(.006, rim), ring(.05, rim)], RUST)
        self.rings([ring(.03, rim), ring(.07, rim), ring(.07, rim-.062), ring(.05, rim-.068)], IRON, .55)
        self.rings([ring(.051,.16), ring(.082,.15), ring(.128,.093), ring(.143,.012)], RUST)
        self.tube([(-.05,-.28,0), (-.05,.28,0)], .032, DARK)
        for t in a[::8]:
            self.oval((.071, .435*np.cos(t), .435*np.sin(t)), (.019,.029,.029), IRON, .6)
        for side in (-1, 1):
            self.tube([(.056, -.19, side*.22), (.056, 0, side*.32), (.056,.19,side*.22)], .025, CLOTH)

    def body(self, rig, rest):
        self.use(10, rest[10])
        self.skull()
        self.use(3, rest[3])
        self.oval((0, 0, .02), (.122, .192, .096))
        for side in (-1, 1):
            self.oval((-.015, side*.19, .071), (.118,.14,.151))
            self.oval((.055, side*.12, .076), (.105,.095,.082), DARK)
            self.rod((.05, side*.19, -.049), (.064, side*.07, -.144), .039)
        self.rings([np.array([[.15*math.cos(t), .305*math.sin(t), z] for t in np.arange(28)*math.tau/28]) for z in (.14,.21)], DARK)
        self.oval((.16,0,.165), (.03,.077,.055), RUST)
        for i in range(3, 9):
            self.use(i, rest[i])
            self.tube([(0,0,-.116),(0,0,.116)], .059)
            self.oval((0,0,0), (.077,.085,.044))
        for i in range(6):
            self.use(27 + i, rest[5+i//2])
            height = -.052 if i%2 == 0 else .052
            for side in (-1, 1):
                self.tube([(x, y*side, z+height) for x,y,z in [(-.06,.02,.045),(-.155,.17,.025),(-.094,.275,0),(.07,.276,-.035),(.188,.164,-.055),(.19,.035,-.054)]], .026)
        self.use(7, rest[7])
        self.tube([(.188,0,-.54),(.188,0,.055)], .041)
        for tag, side in [('L', 1), ('R', -1)]:
            self.use(7, rest[7])
            self.rod((.13,side*.023,.068), (.016,side*.355,.171), .043)
            for kind, width in [('upper', .048), ('lower', .034), ('thigh', .071), ('calf', .052)]:
                bone = list(rig).index(kind+tag)
                self.use(bone, np.eye(4))
                a, b = rest[bone][:3,3], rest[bone][:3,3]+rest[bone][:3,2]
                self.rod(a,b,width)
                self.oval(a, (width*1.57,)*3)
                if kind in ('lower', 'calf'):
                    self.rod(a + rest[bone][:3,0]*width*1.6, b + rest[bone][:3,0]*width*.9, width*.49)
                if kind == 'upper':
                    self.oval(a, (.115,.115,.115))
            self.use(list(rig).index('foot'+tag), rest[list(rig).index('foot'+tag)])
            self.oval((.05,0,.096), (.128,.095,.085))
            for i in range(-2,3):
                self.rod((.095,i*.026,.057),(.293-.017*abs(i),i*.041,.043),.02)
            self.use(list(rig).index('hand'+tag), np.eye(4))
            grip = rest[26 if tag == 'L' else 25]
            self.origin = rest[self.bone][:3,3]
            self.axes = grip[:3,:3]
            self.oval((0,0,0), (.092,.091,.092))
            for i in range(4):
                z = (i-1.5)*.045
                self.tube([(-.06,.07,z),(.025,.083,z),(.079,0,z),(.047,-.07,z)], .019)
        self.use(26, rest[26])
        self.shield()
        self.use(25, rest[25])
        self.tube([(-.19,0,0),(.12,0,0)], .048, DARK)
        self.oval((-.19,0,0), (.063,.063,.063), RUST)
        self.oval((.105,0,0), (.042,.16,.052), RUST)
        self.rings([[(x,y,z) for y,z in [(w,0),(0,h),(-w,0),(0,-h)]] for x,w,h in [(.135,.09,.033),(.93,.079,.03),(1.13,.061,.022),(1.31,.001,.001)]], (.74,.77,.81), .94)


def build():
    Studio(samples=1)
    clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of("skeleton"))', str(HERE/'clips.cjs')]))
    pose = live.open_stance(next(c for c in clips if c['name']=='idle')['poses'][0])
    s = figure.stand(pose)
    rig = live.skeleton(s, person.man)
    kit = KITS['gladius']
    rest = [*rig.values(), *(m for m, _ in kit['held'](s, pose))]
    sculpture = Sculpture()
    sculpture.body(rig, rest)
    motion, source = live.kept(MODELS, 'gladius')
    told = {}
    for clip in clips:
        name = clip['name']
        old = source[name]
        assert old['count'] == len(clip['poses'])
        told[name] = {**old, **{k: clip[k] for k in ('times','contact','seconds','impact') if k in clip}}
    model = SimpleNamespace(weapon='skeleton', kit=kit, rest=rest, names=list(rig), held=len(rig))
    light, offset = [], 0
    for number, (bone, part) in enumerate(sculpture.parts):
        count = len(part.verts)
        light.append(dict(number=number, part=part, verts=part.verts, paint=part.paint, normals=part.normals, faces=part.faces+offset,
                          near=np.arange(count), bones=np.tile([bone,0,0,0],(count,1)), weights=np.tile([1,0,0,0],(count,1))))
        offset += count
    air = live.shaded(np.vstack([p['verts'] for p in light]), np.vstack([p['normals'] for p in light]), np.vstack([p['faces'] for p in light]), rays=10)
    for p in light:
        p['air'], air = air[:len(p['verts'])], air[len(p['verts']):]
    # Each pair of ribs follows its section of spine until the blow that breaks it loose.
    bones = [*range(len(rest)), 5, 5, 6, 6, 7, 7]
    live.write(model, MODELS, light, motion[:,bones], told)
    print('SHIELD', rest[26], flush=True)


if __name__ == '__main__':
    build()
