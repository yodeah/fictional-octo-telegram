"""Two skins for the skeleton's sword and shield rig. Run after skeleton.py.
Blender -b --factory-startup --python-exit-code 1 -P tools/gladiator/warriors.py
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from skeleton import Sculpture, build, BONE, BRASS, CLOTH, DARK, LEATHER

HORN = (.21, .14, .16)
EMBER = (1, .48, .045)


class Warrior(Sculpture):
    """The same joints and grips for all skins. The head and shield emblem belong to each fighter."""
    def trunk(self, rest):
        self.use(3, rest[3])
        self.oval((0,0,-.055), (.163,.282,.19), self.skin)
        self.oval((0,0,-.086), (.185,.307,.142), self.hide)
        self.belt()
        self.use(4, rest[4])
        self.oval((.003,0,.063), (.163,.218,.221), self.skin)
        self.use(5, rest[5])
        self.oval((0,0,.044), (.189,.277,.243), self.skin)
        self.use(6, rest[6])
        self.oval((0,0,.019), (.19,.345,.188), self.skin)
        for side in (-1, 1):
            self.oval((.084,side*.148,.02), (.141,.174,.132), self.skin)
        self.use(7, rest[7])
        self.oval((0,0,-.116), (.148,.237,.153), self.skin)
        self.tube([(0,0,-.087), (0,0,.083), (0,0,.225)], [.146,.12,.099], self.skin)
        self.use(8, rest[8])
        self.tube([(0,0,-.064), (0,0,.14)], [.103,.116], self.skin)
        self.use(6, rest[6])
        self.armour()
        for bone, side in [(11,1), (18,-1)]:
            self.use(bone, rest[bone])
            self.oval((-.025,-side*.096,.008), (.142,.186,.121), self.skin)
            self.oval((.014,0,.022), (.118,.136,.129), self.plate, .57)
            self.tube([(.064,-side*.105,.086),(.106,0,.061),(.07,side*.094,.013)], .019, BRASS, .55)
        self.use(7, rest[7])
        self.tube([(-.07,-.123,.067),(.064,-.127,.049),(.138,0,-.006),
                   (.054,.128,.045),(-.116,.079,.095)], .039, CLOTH)

    def armour(self):
        # A broad bandolier follows the chest from the high shoulder to the opposite hip.
        self.tube([(-.133,-.207,.069), (-.025,-.256,.145), (.14,-.207,.104),
                   (.213,-.11,.03), (.219,.019,-.059), (.192,.157,-.168),
                   (.135,.209,-.296), (.1,.206,-.405)], .047, self.hide)
        self.oval((.231,-.083,.028), (.037,.065,.065), BRASS, .66)
        self.oval((.25,-.083,.028), (.026,.041,.041), self.plate, .55)
        for side in (-1, 1):
            self.oval((.209,-.083+side*.061,.028), (.022,.017,.017), BRASS, .6)

    def limb(self, kind, bone, side, rest):
        matrix = rest[bone].copy()
        length = np.linalg.norm(matrix[:3,2])
        matrix[:3,2] /= length
        self.use(bone, matrix)
        radius = {'upper':.092, 'lower':.078, 'thigh':.127, 'calf':.097}[kind]
        self.oval((0,0,0), (radius, radius, radius), self.skin)
        self.tube([(0,0,length*f) for f in (0,.18,.38,.72,.92,1)],
                  radius*np.array([.88,1,.97,.78,.62,.65]), self.skin)
        self.oval((0,0,length), (radius*.72,)*3, self.skin)
        if kind in ('lower', 'calf'):
            self.tube([(0,0,length*.34),(0,0,length*.68),(0,0,length*.92)],
                      radius*np.array([1.08,.91,.76]), self.hide)
            for t, w in [(.36,1.1),(.85,.85)]:
                self.tube([(0,0,length*t),(0,0,length*t+.035)], w*radius, self.plate, .51)
        elif kind == 'upper':
            self.tube([(0,0,.15),(0,0,.2)], radius*1.1, CLOTH)

    def hand(self):
        self.oval((-.017,.018,0), (.077,.08,.102), self.skin)
        for i in range(4):
            z = (i-1.5)*.043
            self.tube([(-.04,.061,z),(.024,.077,z),(.067,.041,z),
                       (.067,-.023,z),(.028,-.057,z)], .023, self.skin)
        self.tube([(-.057,.04,.06),(-.037,-.039,.061),(.004,-.063,.022)], .028, self.skin)

    def foot(self, side):
        self.oval((.035,0,.079), (.151,.092,.084), self.hide)
        self.oval((.149,0,.061), (.159,.102,.056), self.hide)
        self.oval((.104,0,.023), (.217,.101,.024), DARK)
        self.tube([(.124,-.086,.034),(.114,0,.12),(.124,.086,.034)], .021, BRASS, .47)

    def face(self, eyes):
        self.oval((-.018,0,.023), (.211,.189,.221), self.skin)
        self.oval((.105,0,-.085), (.139,.143,.121), self.skin)
        self.oval((.126,0,-.175), (.135,.127,.072), self.skin)
        self.oval((.22,0,-.127), (.045,.116,.032), DARK)
        for side in (-1,1):
            self.oval((.166,side*.089,.026), (.056,.073,.064), DARK)
            self.oval((.213,side*.09,.024), (.023,.049,.03), eyes, glow=.85)
            self.tube([(.201,side*.022,.06),(.179,side*.078,.093),
                       (.13,side*.164,.093)], [.036,.038,.023], self.brow)
            self.oval((.139,side*.121,-.057), (.068,.053,.065), self.skin)
            self.tube([(.245,side*.081,-.147),(.26,side*.088,-.111),
                       (.269,side*.095,-.058)], [.025,.018,.002], BONE)
            for i in range(2):
                self.oval((.257,side*(.018+i*.034),-.119), (.014,.014,.017), BONE)


class Goblin(Warrior):
    skin = (.48,.69,.26)
    brow = (.21,.28,.13)
    hide = (.36,.18,.08)
    plate = (.58,.38,.19)

    def skull(self):
        self.face((1,.81,.19))
        self.oval((.212,0,-.035), (.077,.049,.063), self.skin)
        self.oval((.269,0,-.067), (.049,.062,.047), self.skin)
        for side in (-1,1):
            self.oval((.303,side*.029,-.083), (.014,.015,.013), DARK)
            self.oval((.233,side*.091,.025), (.009,.014,.022), DARK)
            self.tube([(.012,side*.156,.019), (-.018,side*.23,.044),
                       (-.088,side*.344,.089), (-.177,side*.458,.172)],
                      [.063,.082,.054,.004], self.skin)
            self.tube([(.021,side*.192,.023),(-.007,side*.24,.046),
                       (-.052,side*.315,.076)], [.034,.042,.016], (.61,.38,.19))
        self.oval((-.043,0,.171), (.17,.16,.09), self.brow)
        self.tube([(.142,-.124,.127),(.184,0,.139),(.142,.124,.127)], .024, LEATHER)
        self.oval((.203,0,.136), (.023,.038,.03), BRASS, .55)
        self.tube([(.109,0,.193),(.073,0,.253),(-.038,0,.306),
                   (-.147,0,.296),(-.233,0,.207)], [.038,.068,.071,.053,.005], DARK)
        self.tube([(.075,0,.232),(.113,0,.3),(.068,0,.356)], [.045,.042,.003], DARK)
        self.oval((.004,-.251,.006), (.018,.033,.039), BRASS, .61)
        self.oval((.018,-.255,.008), (.018,.016,.018), DARK)

    def shield_mark(self):
        for side in (-1,1):
            self.tube([(.054,side*.29,.16),(.054,side*.22,.24),(.054,side*.06,.308)],
                      [.012,.029,.041], CLOTH)
            self.tube([(.054,side*.18,-.21),(.054,side*.145,-.299),(.054,side*.119,-.374)],
                      [.039,.024,.004], BONE)


class LesserDemon(Warrior):
    skin = (.71,.3,.16)
    brow = HORN
    hide = (.22,.126,.159)
    plate = (.28,.256,.31)

    def armour(self):
        # Two overlapping plates frame a hot seam down the breastbone.
        for side in (-1, 1):
            self.oval((.103,side*.143,.011), (.151,.183,.154), self.plate, .68)
            self.tube([(.158,side*.011,.083),(.229,side*.082,.074),
                       (.202,side*.194,.076),(.136,side*.291,.083)], .021, BRASS, .65)
            self.tube([(.198,side*.01,-.194),(.228,side*.078,-.127),
                       (.174,side*.217,-.082)], [.012,.029,.028], self.hide)
            self.oval((.23,side*.107,.093), (.022,.022,.021), BRASS, .55)
        self.tube([(.177,0,.09),(.22,0,-.054),(.196,0,-.154),(.175,0,-.215)],
                  [.017,.034,.025,.004], HORN)
        self.oval((.246,0,-.029), (.026,.041,.046), EMBER, glow=.92)

    def skull(self):
        self.face(EMBER)
        self.oval((.207,0,-.049), (.064,.041,.061), self.skin)
        self.oval((.258,0,-.069), (.021,.04,.022), DARK)
        self.oval((-.035,0,.158), (.193,.18,.105), HORN)
        for side in (-1,1):
            self.tube([(.098,side*.14,.128),(.038,side*.216,.212),
                       (-.066,side*.25,.296),(-.192,side*.224,.386),
                       (-.244,side*.146,.501)], [.088,.082,.067,.042,.003], HORN)
            self.tube([(.054,side*.19,.178),(.008,side*.232,.234)], .084, BRASS, .52)
            self.tube([(.051,side*.152,-.041),(-.013,side*.233,-.016),
                       (-.113,side*.29,.03)], [.055,.041,.003], self.skin)
            self.tube([(.14,side*.12,.07),(.099,side*.156,.139),(.002,side*.17,.187)],
                      [.017,.022,.005], HORN)
        self.tube([(.17,0,.094),(.144,0,.167),(.08,0,.234),(-.032,0,.262)],
                  [.025,.054,.047,.013], HORN)
        self.tube([(.215,0,-.182),(.197,0,-.238),(.124,0,-.295)], [.05,.039,.005], HORN)
        self.oval((.19,0,.148), (.024,.03,.046), EMBER, glow=.9)

    def shield_mark(self):
        for side in (-1,1):
            self.tube([(.054,side*.148,.21),(.054,side*.245,.119),
                       (.054,side*.314,0),(.054,side*.22,-.13),(.054,0,-.337)],
                      [.005,.028,.043,.022,.013], CLOTH)
        self.oval((.142,0,0), (.015,.043,.043), EMBER, glow=.75)


if __name__ == '__main__':
    build({'goblin': Goblin, 'lesser': LesserDemon})
