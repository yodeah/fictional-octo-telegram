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
BONE = (.94, .86, .68)
DARK = (.12, .068, .045)
RUST = (.61, .24, .085)
IRON = (.37, .36, .34)
BRASS = (.82, .56, .26)
LEATHER = (.39, .19, .105)
CLOTH = (.68, .105, .055)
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
            noise = np.sin(24*x + 7*y) * np.cos(27*z - 15*y) + .5*np.sin(89*x + 53*y + 39*z)
            oxide = np.clip(.52 + noise, 0, 1)[:, None]
            color = oxide * RUST + (1 - oxide) * IRON
            metal = .65 - .56 * oxide[:, 0]
        elif color is BONE:
            x, y, z = points.T
            stain = .08 + .08*np.sin(19*x - 13*y + 7*z) + .04*np.cos(39*x + 21*y + 28*z)
            color = BONE - stain[:, None] * np.array([.56, .73, .84])
        part = Part('Bone', points, triangles, normals, color, metal, .9, glow, .5)
        self.parts.append((self.bone, part.moved(self.axes, self.origin)))

    def oval(self, at, size, color=BONE, metal=0, glow=0, turn=None):
        mesh = bmesh.new()
        segments = 16 if max(size) > .065 else 10
        bmesh.ops.create_uvsphere(mesh, u_segments=segments, v_segments=segments//2, radius=1)
        axes = np.diag(size) if turn is None else turn @ np.diag(size)
        mesh.verts.index_update()
        vertices = [axes @ v.co[:] + at for v in mesh.verts]
        faces = [[v.index for v in f.verts] for f in mesh.faces]
        mesh.free()
        self.piece(vertices, faces, color, metal, glow)

    def rings(self, rows, color, metal=0, caps=True):
        n = len(rows[0])
        faces = [list(range(n)), list(range((len(rows)-1)*n, len(rows)*n))] if caps else []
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
        # Carry the cross section around bends without twisting it at a vertical tangent.
        first = None
        for point, way, r in zip(path, np.gradient(path, axis=0), np.broadcast_to(width, len(path))):
            way = unit(way)
            first = frame(way)[:, 0] if first is None else unit(first - way * (first @ way))
            rows.append(point + r * circle @ np.stack([first, np.cross(way, first)]))
        self.rings(rows, color, metal)

    def rod(self, a, b, r):
        a, b = np.array(a), np.array(b)
        self.tube([a, a*.84+b*.16, (a+b)/2, a*.16+b*.84, b], np.array([1.28, 1, .85, 1, 1.28])*r)

    def skull(self):
        # The cheekbones bridge the hollow temples. Leave a dark gap behind the teeth.
        self.oval((-.016, 0, .051), (.215, .185, .224))
        self.oval((.103, 0, -.076), (.134, .137, .083))
        self.oval((.129, 0, -.198), (.101, .112, .046))
        self.oval((.2, 0, -.137), (.034, .109, .047), DARK)
        self.oval((.231, 0, -.068), (.016, .026, .035), DARK)
        for side in (-1, 1):
            self.oval((.177, side*.092, .019), (.054, .077, .081), DARK)
            self.oval((.227, side*.091, .019), (.014, .025, .026), (1, .41, .025), glow=1)
            self.tube([(.203, side*.019, .067), (.198, side*.085, .099),
                       (.155, side*.159, .086)], [.032, .04, .025])
            self.tube([(.207, side*.057, -.043), (.173, side*.139, -.059),
                       (.099, side*.158, -.031), (.034, side*.152, -.039)], [.021, .034, .021, .017])
            self.tube([(.054, side*.13, -.04), (.057, side*.124, -.142),
                       (.092, side*.102, -.197), (.185, side*.061, -.201)], [.033, .031, .035, .031])
            for i in range(4):
                y = side*(.014+i*.028)
                x = .235 - .004*i*i
                self.oval((x, y, -.12), (.016, .013, .028))
                self.oval((x-.005, y, -.164), (.014, .012, .018))
        self.helmet()

    def helmet(self):
        # A low iron dome with a battered brass rim and a flared guard over the nape.
        a = np.arange(64)*math.tau/64
        x, y = np.cos(a), np.sin(a)
        dent = .011*np.sin(7*a) + .006*np.cos(13*a)
        def ring(r, z):
            return np.stack([1.13*r*x-.02, r*y, z + dent - .048*(1-x)], 1)
        self.rings([ring(r, z) for r, z in [(.218,.131), (.225,.184), (.192,.26),
                    (.14,.309), (.073,.342), (.015,.352)]], RUST)
        self.rings([ring(.221,.134), ring(.25,.126), ring(.258,.144), ring(.225,.163)], BRASS, .66)
        self.rings([ring(.224,.164), ring(.229,.178), ring(.223,.201)], IRON, .65)
        self.oval((-.02, 0, .314), (.052,.05,.024), BRASS, .65)
        self.tube([(.22,0,.175), (.24,0,.11), (.248,0,.043), (.247,0,-.021)], [.039,.03,.021,.014], RUST)
        for side in (-1, 1):
            self.rings([[(x, side*y, z) for x, z in [(-.1,.082), (.087,.088), (.079,-.054),
                        (.018,-.154), (-.087,-.092)]] for y in (.16,.193)], RUST)
            self.oval((.049,side*.195,.058), (.029,.016,.03), BRASS, .6)
            self.oval((.121,side*.177,.145), (.018,.018,.02), BRASS, .6)
        self.tube(ring(.23,.092)[17:48], .022, RUST)

    def shield(self):
        # The battered round shield is built around the left hand, x out from the grip.
        a = np.arange(96)*math.tau/96
        rim = .54 - .06*np.maximum(0, 1-abs(a-1.11)/.11) - .05*np.maximum(0, 1-abs(a-4.9)/.09)
        rim -= .04*np.maximum(0, 1-abs(a-3.49)/.077)
        def ring(x, r):
            return np.stack([np.full_like(a, x), r*np.cos(a), r*np.sin(a)], 1)
        self.rings([ring(.006, rim), ring(.05, rim), ring(.05, rim-.065),
                    *[ring(.05, r) for r in np.linspace(.41,.14,7)]], RUST)
        self.rings([ring(.03, rim), ring(.07, rim), ring(.07, rim-.062), ring(.05, rim-.068)], RUST, caps=False)
        self.rings([ring(.068, rim-.012), ring(.072, rim-.024), ring(.07, rim-.036)], BRASS, .54, caps=False)
        self.rings([ring(.05,.178), ring(.065,.17), ring(.065,.158)], BRASS, .6, caps=False)
        self.rings([ring(.051,.16), ring(.082,.15), ring(.128,.093), ring(.143,.012)], RUST)
        self.oval((.14,0,0), (.014,.03,.03), BRASS, .65)
        self.tube([(-.05,-.28,0), (-.05,.28,0)], .032, DARK)
        for t in a[3::12]:
            self.oval((.069, .45*np.cos(t), .45*np.sin(t)), (.015,.021,.021), BRASS, .6)
        self.shield_mark()

    def shield_mark(self):
        for side in (-1, 1):
            self.tube([(.055, -.26, side*.17), (.055, -.14, side*.275), (.055, 0, side*.32),
                       (.055,.14,side*.275), (.055,.26,side*.17)], [.012,.029,.035,.029,.012], CLOTH)

    def pelvis(self):
        # The hip sockets sit on the thigh pivots, below the flaring wings of the pelvis.
        self.oval((-.037, 0, -.024), (.092, .137, .134))
        for side in (-1, 1):
            self.tube([(-.036,side*.174,-.108), (-.043,side*.181,-.036), (-.044,side*.196,.043),
                       (-.013,side*.207,.11)], [.079,.099,.103,.071])
            self.oval((.007, side*.206, -.115), (.085,.087,.086))
            self.tube([(.025, side*.19, -.12), (.086, side*.142, -.192),
                       (.082, side*.047, -.231), (.064, 0, -.228)], [.046,.034,.031,.034])
            self.tube([(-.068, side*.186, -.118), (-.087, side*.144, -.204),
                       (.043, side*.058, -.224)], .032)
        self.belt()

    def belt(self):
        angle = np.arange(32)*math.tau/32
        def belt(z, size):
            return np.stack([.178*size*np.cos(angle), .327*size*np.sin(angle), z+.015*np.cos(2*angle)], 1)
        self.rings([belt(.062, 1), belt(.155, 1)], LEATHER, caps=False)
        self.rings([belt(.052, 1.016), belt(.072, 1.016)], DARK, caps=False)
        self.rings([belt(.137, 1.016), belt(.156, 1.016)], DARK, caps=False)
        self.oval((.177,0,.112), (.036,.075,.069), BRASS, .65)
        self.oval((.206,0,.112), (.015,.039,.037), RUST)
        for t in angle[2::4]:
            self.oval((.18*np.cos(t), .33*np.sin(t), .108), (.017,.017,.018), BRASS, .6)
        # A few broken leather strips hang from the belt with room for the thighs.
        for i, t in enumerate([-2.61, -2.05, -.68, -.23, .23, .68, 2.05, 2.61]):
            length = .20 + .047*(i % 3)
            def strip(scale, z, width):
                a = np.array([t-width, t+width])
                return np.stack([.186*scale*np.cos(a), .331*scale*np.sin(a), z+.015*np.cos(a)], 1)
            top = strip(1, .075, .19)
            edge = strip(1.24, -length, .16)
            edge[i%2, 2] += .072
            self.piece(np.vstack([top, strip(1.14, -.082,.18), edge]), [[0,1,3,2],[2,3,5,4]], LEATHER, 0, 0)
            self.oval(top.mean(axis=0), (.02,.02,.02), BRASS, .55)
        # A torn sash falls between the thighs. The binding is tucked behind the buckle.
        self.piece([(.177,-.081,.099), (.177,.082,.099), (.205,-.077,-.111), (.214,.088,-.111),
                    (.242,-.084,-.346), (.229,-.019,-.282), (.244,.053,-.399), (.215,.085,-.247)],
                   [[0,1,3,2],[2,3,5],[2,5,4],[3,7,6,5]], CLOTH, 0, 0)

    def chest(self, rest):
        # The upper ribs are narrower. Each arch slopes down from the spine to the sternum.
        for i, (depth, width) in enumerate([(.143,.213), (.18,.274), (.205,.322),
                                             (.209,.35), (.205,.342), (.184,.292)]):
            self.use(27+i, rest[5+i//2])
            height = -.053 if i%2 == 0 else .046
            for side in (-1, 1):
                a = np.linspace(0, math.pi-.16, 16)
                x = -.008 - depth*np.cos(a)
                y = side*width*np.sin(a)
                z = height + .052*np.cos(a) + .014*np.sin(2*a)
                path = np.stack([x,y,z], 1)
                path[0] = [-.046,side*.018,height+.052]
                path[1] = [-.108,side*.077,height+.058]
                if i == 0:
                    path = path[:11]
                elif i == 1:
                    path[-1] = [.163,side*.037,height-.04]
                else:
                    path[-1] = [.175,side*.032,height-.047]
                self.tube(path, .025 + .006*np.sin(a[:len(path)]))
        self.use(6, rest[6])
        self.tube([(.154,0,-.263), (.172,0,-.209), (.187,0,-.07), (.182,0,.036), (.162,0,.133)],
                  [.019,.033,.043,.049,.052])
        self.oval((.162,0,.133), (.045,.079,.052))
        for tag, side in [('L', 1), ('R', -1)]:
            # Follow the shoulder in the open pose, including its slight tilt.
            bone = 11 if tag == 'L' else 18
            self.use(bone, rest[bone])
            inner = (np.linalg.inv(rest[bone]) @ rest[6] @ [.16, side*.043,.128,1])[:3]
            self.tube([inner, inner*.72 + [.019,0,.026], inner*.37 + [-.016,0,.021],
                       [-.015,0,.024], [0,0,0]], [.035,.029,.028,.043,.045])
            self.oval((-.114,-side*.092,-.069), (.057,.13,.142))
            self.oval((-.047,-side*.045,.015), (.075,.074,.061))
        self.use(7, rest[7])
        # A twist of faded red cloth covers the joins at the base of the neck.
        for z, r in [(.116,.144), (.161,.128)]:
            a = np.arange(32)*math.tau/32
            self.tube(np.stack([r*np.cos(a), 1.22*r*np.sin(a), z + .032*np.sin(a+.7)], 1), .047, CLOTH)
        self.oval((-.116, -.097, .12), (.061,.058,.056), CLOTH)
        self.piece([(-.14,-.138,.118),(-.13,-.049,.14),(-.31,-.125,-.025),(-.24,-.01,-.01),
                    (-.49,-.144,-.264),(-.35,-.087,-.139),(-.419,-.013,-.35)],
                   [[0,1,3,2],[2,3,5],[2,5,4],[3,6,5]], CLOTH, 0, 0)

    def limb(self, kind, bone, side, rest):
        # Build along the actual joint axis. The other axes are already unit length.
        matrix = rest[bone].copy()
        length = np.linalg.norm(matrix[:3,2])
        matrix[:3,2] /= length
        self.use(bone, matrix)
        width = .033 if kind == 'lower' else .045
        if kind == 'thigh':
            self.oval((0,0,0), (.081,.081,.082))
            self.tube([(0,0,0), (-.018,side*.063,.054), (-.006,side*.037,.134),
                       (0,0,length*.55), (0,0,length-.088), (0,0,length-.023)],
                      [.051,.079,.057,.048,.064,.082])
            for offset in (-1, 1):
                self.oval((0,offset*.042,length-.022), (.069,.055,.067))
            self.oval((.059,0,length-.012), (.03,.058,.057))
        elif kind == 'upper':
            self.oval((0,0,0), (.075,.075,.078))
            self.tube([(0,0,0),(.009,0,.075),(0,0,length*.45),(.01,0,length-.068),
                       (0,0,length)], [.062,.054,.038,.045,.055])
            self.oval((0,0,length), (.054,.064,.052))
        else:
            # The smaller of the two bones curves away from the shaft and meets it at the wrist or ankle.
            self.tube([(0,0,0), (0,0,.087), (.008,0,length*.5), (.006,0,length-.056), (0,0,length)],
                      [width*1.52,width*1.18,width*.83,width*.95,width*1.16])
            self.oval((0,0,0), (width*1.31,width*1.65,width*1.14))
            self.tube([(0,0,.018), (-width,side*width*1.48,.088),
                       (-width,side*width*1.65,length*.5), (0,side*width*1.3,length-.049),
                       (0,side*width*.85,length)], width*.49)
            self.oval((0,0,length), (width*1.14,width*1.44,width*1.07))
        if kind in ('lower', 'calf'):
            for z in (length-.1, length-.051):
                self.tube([(0,0,z),(0,0,z+.029)], width*1.57, LEATHER)
            self.tube([(0,0,length-.072),(0,0,length-.053)], width*1.64, BRASS, .5)

    def foot(self, side):
        self.oval((-.015,0,.079), (.084,.067,.068))
        self.oval((.07,0,.076), (.073,.069,.061))
        for i in range(-2,3):
            start = (.104,i*.023,.061)
            end = (.285-.018*abs(i+side*2),i*.036,.024)
            self.rod(start, end, .018)
            self.oval(end, (.031,.019,.02))
        self.oval((.096,0,.016), (.209,.093,.017), LEATHER)
        self.tube([(.136,-.082,.04),(.13,0,.104),(.136,.082,.04)], .017, LEATHER)

    def hand(self):
        self.oval((-.019,.034,0), (.067,.064,.089))
        for i in range(4):
            z = (i-1.5)*.043
            self.tube([(-.04,.061,z),(.024,.077,z),(.067,.041,z),
                       (.067,-.023,z),(.028,-.057,z)], [.017,.021,.017,.017,.014])
        self.tube([(-.057,.04,.06),(-.037,-.039,.061),(.004,-.063,.022)], [.028,.024,.016])

    def body(self, rig, rest):
        self.use(10, rest[10])
        self.skull()
        self.trunk(rest)
        for tag, side in [('L', 1), ('R', -1)]:
            for kind in ('upper', 'lower', 'thigh', 'calf'):
                self.limb(kind, list(rig).index(kind+tag), side, rest)
            bone = list(rig).index('foot'+tag)
            self.use(bone, rest[bone])
            self.foot(side)
            bone = list(rig).index('hand'+tag)
            self.use(bone, rest[26 if tag == 'L' else 25])
            if tag == 'R':
                self.axes = self.axes[:,[1,2,0]]
            self.hand()
        self.use(26, rest[26])
        self.shield()
        self.use(25, rest[25])
        self.sword()

    def trunk(self, rest):
        self.use(3, rest[3])
        self.pelvis()
        for i in range(3, 10):
            self.use(i, rest[i])
            self.tube([(0,0,-.116),(0,0,.116)], .046)
            for height in (-.048,.048):
                self.oval((0,0,height), (.067,.069,.04))
                self.rod((-.029,0,height), (-.091,0,height-.024), .017)
        self.chest(rest)

    def sword(self):
        self.tube([(-.19,0,0),(.12,0,0)], .043, DARK)
        self.oval((-.19,0,0), (.065,.062,.059), RUST)
        self.oval((.105,0,0), (.042,.16,.052), RUST)
        self.oval((.121,0,0), (.017,.131,.042), BRASS, .65)
        # The two bright bevels meet along a darker central ridge.
        blade = [(.135,.09,.033),(.93,.079,.03),(1.13,.061,.022),(1.31,.001,.001)]
        self.rings([[(x,y,z) for y,z in [(w,0),(0,h),(-w,0),(0,-h)]] for x,w,h in blade], (.74,.77,.81), .94)
        self.rings([[(x,y,z) for y,z in [(w*.5,0),(0,h*1.18),(-w*.5,0),(0,-h*1.18)]] for x,w,h in blade], IRON, .75)


def build(skins=None):
    Studio(samples=1)
    clips = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).of("skeleton"))', str(HERE/'clips.cjs')]))
    pose = live.open_stance(next(c for c in clips if c['name']=='idle')['poses'][0])
    s = figure.stand(pose)
    rig = live.skeleton(s, person.man)
    kit = KITS['gladius']
    rest = [*rig.values(), *(m for m, _ in kit['held'](s, pose))]
    if skins:
        motion, clips = live.kept(MODELS, 'skeleton')
        for name, sculpt in skins.items():
            export(name, sculpt(), rig, rest, kit, motion, clips, 'skeleton')
        return
    motion, source = live.kept(MODELS, 'gladius')
    told = {}
    for clip in clips:
        name = clip['name']
        old = source[name]
        assert old['count'] == len(clip['poses'])
        told[name] = {**old, **{k: clip[k] for k in ('times','contact','seconds','impact') if k in clip}}
    # Each pair of ribs follows its section of spine until the blow that breaks it loose.
    bones = [*range(len(rest)), 5, 5, 6, 6, 7, 7]
    export('skeleton', Sculpture(), rig, rest, kit, motion[:,bones], told)


def export(name, sculpture, rig, rest, kit, motion, clips, parent=None):
    sculpture.body(rig, rest)
    model = SimpleNamespace(weapon=name, kit=kit, rest=rest, names=list(rig), held=len(rig))
    light, offset = [], 0
    for number, (bone, part) in enumerate(sculpture.parts):
        count = len(part.verts)
        light.append(dict(number=number, part=part, verts=part.verts, paint=part.paint, normals=part.normals, faces=part.faces+offset,
                          near=np.arange(count), bones=np.tile([bone,0,0,0],(count,1)), weights=np.tile([1,0,0,0],(count,1))))
        offset += count
    air = live.shaded(np.vstack([p['verts'] for p in light]), np.vstack([p['normals'] for p in light]), np.vstack([p['faces'] for p in light]), rays=10)
    for p in light:
        p['air'], air = air[:len(p['verts'])], air[len(p['verts']):]
    live.write(model, MODELS, light, motion, clips, parent)


if __name__ == '__main__':
    build()
