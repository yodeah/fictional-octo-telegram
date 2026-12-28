"""The gladiator's body: muscles laid over the game's own joints, sculpted again for every pose."""

import numpy as np
from sdf import Field, cone, ellipsoid, frame, smoothstep, solid, tube, unit, vec

SKIN, CREASE, FLUSH, PALE = (np.array(c) for c in ((.86, .615, .455), (.50, .235, .165), (.80, .44, .33), (.97, .78, .62)))
UP = vec(0, 0, 1)


class Skeleton:
    """The rig's joints in Blender axes (x forward, y to the left, z up), plus a frame for each bone."""

    def __init__(self, joints, board=(0, 0), both=False, chin=.16):
        j = {k: vec(v[0], -v[1], v[2]) for k, v in joints.items()}
        self.j = j
        self.feet, self.shins = {}, {}
        # The painted shoulders sit wide of the ribs; flesh needs them a little closer.
        middle = (j['shoulderL'] + j['shoulderR']) / 2
        for tag in 'LR':
            j['shoulder' + tag] = middle + (j['shoulder' + tag] - middle) * .90
        self.hips = (j['hipL'] + j['hipR']) / 2
        self.spine = [self.hips, j['waist'], j['chest'], j['neck'], j['head']]
        self.heights = np.cumsum([0] + [float(np.linalg.norm(b - a)) for a, b in zip(self.spine, self.spine[1:])])
        across = unit(j['shoulderL'] - j['shoulderR'])
        self.chest = frame(j['neck'] - j['chest'], np.cross(across, unit(j['neck'] - j['chest'])))[:, [2, 1, 0]]
        self.chest[:, 1] = np.cross(self.chest[:, 2], self.chest[:, 0])
        side = unit(j['hipL'] - j['hipR'])
        self.pelvis = np.stack([unit(np.cross(side, UP)), side, UP], axis=1)
        self.pelvis[:, 1] = np.cross(self.pelvis[:, 2], self.pelvis[:, 0])
        look = unit(j['head'] - j['neck'])
        fwd = unit(self.chest[:, 0] * .35 + j.get('look', vec(1, 0, 0)))
        self.head = np.stack([unit(fwd - look * float(fwd @ look) * .55), vec(0, 0, 0), vec(0, 0, 0)], axis=1)
        # Chin up: he looks at the other man, not at the sand.
        self.head[:, 0] = unit(self.head[:, 0] + vec(0, 0, chin))
        self.head[:, 1] = unit(np.cross(UP, self.head[:, 0]))
        self.head[:, 2] = np.cross(self.head[:, 0], self.head[:, 1])
        self.aim = unit(j['aim'])
        # The shield's normal, its left and its upright, turned as the painted board is.
        self.board = np.array([[.924, -.382, 0], [.382, .924, 0], [0, 0, 1]], dtype=np.float32)
        # An animated blow also swings and tips it.
        self.board = turned(self.board, *board)
        # With both hands on one haft there is no shield for the arm to keep behind.
        self.both = both
        self.grip = None
        # How far his feet have gone limp, and whether he lies on his back (1) or his face (-1).
        self.limp = (0, 1)
        if not both:
            self.clear_shield()

    def clear_shield(self):
        """The painter draws the shield over the arm behind it. In the round the arm has to be behind it."""
        j, n = self.j, self.board[:, 0]
        S, E, H = j['shoulderL'], j['elbowL'], j['handL']
        ahead = max(float((S - H) @ n) + .17, float((E - H) @ n) + .09)
        if ahead <= 0:
            return
        upper, lower = .51, .48
        H = H + n * ahead
        reach = H - S
        far = float(np.linalg.norm(reach))
        H = S + reach * min(1, .97 * (upper + lower) / far)
        far = float(np.linalg.norm(H - S))
        way = (H - S) / far
        # Two bones between shoulder and grip, the elbow hanging low and out, away from the board.
        t = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far)
        out = vec(-.35, .55, -.75)
        out = unit(out - way * float(out @ way))
        j['handL'], j['elbowL'] = H, S + way * t + out * np.sqrt(max(0, upper ** 2 - t ** 2))

    def on_spine(self, h):
        i = int(np.clip(np.searchsorted(self.heights, h) - 1, 0, 3))
        t = (h - self.heights[i]) / (self.heights[i + 1] - self.heights[i])
        return self.spine[i] + (self.spine[i + 1] - self.spine[i]) * t

    def axes(self, h):
        """The trunk twists from the pelvis's frame to the chest's between the belt and the ribs."""
        t = float(smoothstep(.10, .58, h))
        m = self.pelvis * (1 - t) + self.chest * t
        x = unit(m[:, 0])
        z = unit(m[:, 2] - x * float(m[:, 2] @ x))
        return np.stack([x, np.cross(z, x), z], axis=1)

    def trunk(self, h, fwd=0., left=0.):
        m = self.axes(h)
        return self.on_spine(h) + m[:, 0] * fwd + m[:, 1] * left


def turned(axes, yaw=0., pitch=0., roll=0.):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    z = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]])
    y = np.array([[cp, 0, sp], [0, 1, 0], [-sp, 0, cp]])
    x = np.array([[1, 0, 0], [0, cr, -sr], [0, sr, cr]])
    return (axes @ z @ y @ x).astype(np.float32)


def trunk(field, s):
    def blob(h, fwd, left, radii, k, yaw=0., pitch=0., roll=0.):
        field.add(ellipsoid(s.trunk(h, fwd, left), radii, turned(s.axes(h), yaw, pitch, roll)), k)

    blob(.62, -.01, 0, (.205, .325, .31), .06)                     # rib cage
    blob(.84, -.03, 0, (.15, .30, .14), .08)                       # shoulder girdle
    field.add(cone(s.trunk(.06, -.005), s.trunk(.46, .0), .205, .20), .10)
    blob(.02, -.01, 0, (.19, .255, .17), .08)                      # pelvis
    for side in (-1, 1):
        blob(-.06, -.115, side * .115, (.135, .135, .155), .05)    # glutes
        blob(.52, -.075, side * .235, (.115, .095, .27), .06, roll=side * -.22)   # lats
        blob(.80, -.125, side * .17, (.075, .15, .15), .05, roll=side * .25)      # shoulder blades
        blob(.36, -.135, side * .075, (.065, .06, .26), .04)       # the columns beside the spine
        blob(.73, .125, side * .150, (.095, .175, .125), .028, yaw=side * .30, roll=side * -.16)  # pectorals
        blob(.655, .150, side * .165, (.070, .135, .062), .03, yaw=side * .30)    # their heavy lower edge
        blob(.20, .035, side * .195, (.125, .068, .155), .045, roll=side * .10)   # obliques
        blob(.075, .06, side * .20, (.10, .07, .07), .04)          # the crest of the hip
        for i, (h, fwd, wide, tall) in enumerate(((.505, .150, .062, .050), (.395, .165, .064, .052), (.285, .168, .062, .052))):
            blob(h, fwd, side * .068, (.058, wide, tall), .016, yaw=side * .22)   # abdominals
        blob(.145, .135, side * .055, (.065, .062, .10), .02, yaw=side * .2)
        for i in range(4):                                          # serratus: fingers of muscle on the ribs
            h = .60 - i * .073
            blob(h, .095 - i * .012, side * (.262 - i * .014), (.060, .026, .030), .018, yaw=side * -.5, pitch=.55)
        S = s.j['shoulderL' if side > 0 else 'shoulderR']
        over = S + vec(0, 0, .055)
        neck = s.trunk(1.10, -.055, side * .045)
        field.add(tube([neck, s.trunk(.985, -.070, side * .14) * .75 + over * .25, over], [.075, .085, .070]), .07)      # trapezius
        field.add(tube([s.trunk(.70, .10, side * .20), S + s.chest[:, 0] * .055], [.105, .080]), .05)          # pectoral to the arm
        field.add(tube([s.trunk(.60, -.09, side * .24), S - s.chest[:, 0] * .055 - vec(0, 0, .03)], [.10, .075]), .06)   # back of the armpit
        field.add(tube([s.trunk(.875, .125, side * .035), s.trunk(.90, .105, side * .18), over + s.chest[:, 0] * .035], [.024, .022, .026]), .05)  # collarbone
        field.add(cone(s.trunk(.90, .11, side * .03), s.trunk(1.14, -.02, side * .10), .026, .032), .03)      # neck cords
    field.add(cone(s.trunk(.88, -.03), s.trunk(1.20, .01), .125, .115), .05)
    field.cut(tube([s.trunk(h, f) for h, f in ((.16, -.232), (.36, -.234), (.60, -.250), (.80, -.245))], .020), .055)   # spine
    field.cut(tube([s.trunk(h, f) for h, f in ((.60, .262), (.74, .262), (.86, .190))], .012), .045)                 # breastbone
    field.cut(ellipsoid(s.trunk(.225, .225), (.020, .014, .020)), .02)                                                # navel


def limb_axes(a, b, bend):
    """x toward the flexing side, y across, z down the bone."""
    z = unit(b - a)
    x = bend - z * float(bend @ z)
    x = unit(x) if np.linalg.norm(x) > 1e-3 else frame(z, UP)[:, 2]
    return np.stack([x, np.cross(z, x), z], axis=1)


def hinged(a, b, upper):
    """The lower half of a limb: it shares the axis across the joint with the `upper` half, however far it is bent."""
    return limb_axes(a, b, np.cross(upper[:, 1], unit(b - a)))


def arm(field, s, side):
    tag = 'L' if side > 0 else 'R'
    S, E, H = s.j['shoulder' + tag], s.j['elbow' + tag], s.j['hand' + tag]
    # The biceps faces the side the forearm folds to.
    fold = unit(H - E) + unit(S - E)
    if np.linalg.norm(fold) < .25:
        fold = fold + vec(.4, 0, .3)
    up = limb_axes(S, E, fold)
    long = float(np.linalg.norm(E - S))

    def at(t, x=0., y=0.):
        return S + up[:, 2] * long * t + up[:, 0] * x + up[:, 1] * y

    out = unit(vec(*(s.chest[:, 1] * side)) + vec(0, 0, .25))
    field.add(cone(at(.0), at(1), .085, .070), .05)
    # Deltoid: three heads that run together into the outside of the arm.
    root = S + out * .035
    tip = at(.50) + out * .055
    for way, r in ((0., .098), (.085, .088), (-.085, .088)):
        a = root + s.chest[:, 0] * way + vec(0, 0, .015)
        field.add(tube([a, a * .45 + tip * .55 + out * .02, tip], [r, r * .82, .035]), .022)
    field.add(ellipsoid(at(.60, .055), (.072, .070, .165), up), .022)                   # biceps
    for y, r in ((.045, .060), (-.045, .060)):
        field.add(ellipsoid(at(.48, -.052, y), (.062, r, .175), up), .024)              # triceps
    field.add(cone(at(.80, -.045), at(1.0, -.030), .040, .042), .03)
    field.add(ellipsoid(at(1.0, -.02), (.062, .068, .062), up), .03)                    # elbow
    low = hinged(E, H, up)
    reach = float(np.linalg.norm(H - E))

    def fore(t, x=0., y=0.):
        return E + low[:, 2] * reach * t + low[:, 0] * x + low[:, 1] * y

    field.add(cone(fore(0), fore(.86), .064, .048), .04)
    field.add(ellipsoid(fore(.28, .030, .034), (.062, .058, .175), low), .022)
    field.add(ellipsoid(fore(.28, .012, -.040), (.060, .056, .185), low), .022)
    field.add(ellipsoid(fore(.34, -.040), (.048, .058, .190), low), .024)
    field.add(ellipsoid(fore(.86), (.040, .054, .07), low), .03)                        # wrist


def fist(field, s, side):
    """Fingers closed around a grip: the sword's for the right hand, the shield's bar for the left."""
    tag = 'L' if side > 0 else 'R'
    E, H = s.j['elbow' + tag], s.j['hand' + tag]
    grip = s.grip if s.grip is not None else s.aim if side < 0 or s.both else s.board[:, 1]
    back = H - E
    back = back - grip * float(back @ grip)
    back = unit(back) if np.linalg.norm(back) > .05 else frame(grip, UP)[:, 2]
    turn = np.cross(grip, back) * side

    def ring(angle, r):
        return back * np.cos(angle) * r + turn * np.sin(angle) * r

    field.add(ellipsoid(H - back * .058, (.046, .060, .082), np.stack([back, np.cross(grip, back), grip], axis=1)), .03)
    field.add(cone(H - back * .055, H - unit(H - E) * .12, .050, .048), .04)
    for i in range(4):
        z = grip * (.062 - i * .041)
        r = .0265 - (.003 if i == 3 else 0)
        points = [H + z * 1.0 + ring(a, .060) for a in (2.6, 1.75, .9, .1, -.65)]
        field.add(tube(points, [r + .002, r + .002, r + .001, r, r - .003]), .010)
    thumb = [H + grip * .05 + ring(-2.5, .062), H + grip * .085 + ring(-1.6, .066), H + grip * .080 + ring(-.7, .066)]
    field.add(tube(thumb, [.034, .029, .024]), .014)


def leg(field, s, side):
    tag = 'L' if side > 0 else 'R'
    H, K, F = s.j['hip' + tag], s.j['knee' + tag], s.j['foot' + tag]
    A = F + vec(0, 0, .115)
    fold = -(unit(A - K) + unit(H - K))
    ahead = s.pelvis[:, 0]
    up = limb_axes(H, K, fold + ahead * .6)
    long = float(np.linalg.norm(K - H))
    top = H + s.pelvis[:, 1] * side * -.02

    def at(t, x=0., y=0.):
        return top + (K - top) * t + up[:, 0] * x + up[:, 1] * y

    lateral = side if float(up[:, 1] @ s.pelvis[:, 1]) > 0 else -side
    field.add(cone(at(.02), at(1), .150, .082), .06)
    field.add(ellipsoid(at(.42, .070), (.085, .078, .265), up), .024)                               # rectus femoris
    field.add(ellipsoid(at(.50, .030, lateral * .080), (.088, .066, .270), up), .024)               # vastus lateralis
    field.add(ellipsoid(at(.74, .040, -lateral * .062), (.066, .060, .125), up), .022)              # the teardrop over the knee
    field.add(ellipsoid(at(.30, .0, -lateral * .070), (.10, .070, .220), up), .035)                 # adductors
    for y in (-.045, .045):
        field.add(ellipsoid(at(.50, -.078, y), (.070, .058, .245), up), .024)                       # hamstrings
    knee = ellipsoid(K + up[:, 0] * .052, (.050, .058, .066), up)
    field.add(knee, .025)
    low = hinged(K, A, up)
    reach = float(np.linalg.norm(A - K))

    def shin(t, x=0., y=0.):
        return K + low[:, 2] * reach * t + low[:, 0] * x + low[:, 1] * y

    field.add(cone(shin(0), shin(1), .076, .050), .04)
    field.add(tube([shin(.10, .045), shin(.45, .046), shin(.85, .026)], [.036, .030, .026]), .02)    # shin bone
    field.add(ellipsoid(shin(.30, -.052, lateral * .040), (.082, .064, .180), low), .020)            # calf, outer head
    field.add(ellipsoid(shin(.33, -.048, -lateral * .042), (.084, .066, .200), low), .020)           # calf, inner head
    field.add(ellipsoid(shin(.42, .018, lateral * .046), (.045, .040, .200), low), .025)
    field.add(cone(shin(.55, -.045), shin(1.0, -.046), .036, .026), .03)                             # heel tendon
    foot(field, s, side, F, A, low)


def foot_frame(s, side, F, A, low):
    """Toes point square to the knee's axis, flat on the sand; a raised heel tips the foot down."""
    flat = np.cross(UP, low[:, 1])
    flat = unit(unit(flat) * .9 + s.pelvis[:, 0] * .6 + s.pelvis[:, 1] * side * (.10 if side > 0 else .30))
    # Off the ground it hangs square to the shin.
    lifted = float(smoothstep(.03, .22, F[2])) * .85
    ahead = unit(flat * (1 - lifted) + low[:, 0] * lifted)
    up = unit(UP - ahead * float(UP @ ahead))
    share, back = s.limp
    if share:
        # On his back they fall open; on his face the instep lies on the sand.
        out = s.pelvis[:, 1] * side
        want = unit(vec(.60, 0, -.30) + out * .75) if back > 0 else unit(low[:, 2] + out * .30 + vec(.12, 0, 0))
        ahead = unit(ahead * (1 - share) + want * share)
        up = unit(up * (1 - share) + (UP if back > 0 else vec(1, 0, 0)) * share)
        up = unit(up - ahead * float(up @ ahead))
    return np.stack([ahead, np.cross(up, ahead), up], axis=1)


def foot(field, s, side, F, A, low):
    m = foot_frame(s, side, F, A, low)
    s.feet[side] = (F, m)
    s.shins[side] = low

    def at(x, y, z):
        return F + m @ vec(x, y, z)

    for ankle in (-.052, .050):
        field.add(ellipsoid(at(-.01, ankle, .118), (.030, .022, .030), m), .02)
    field.add(cone(A, at(-.045, 0, .060), .055, .058), .04)
    field.add(tube([at(-.055, 0, .050), at(.09, 0, .070), at(.22, 0, .042)], [.052, .054, .042]), .05)
    field.add(ellipsoid(at(.20, 0, .038), (.090, .086, .036), m), .03)
    for i, y in enumerate((-.060, -.024, .006, .034, .060)):
        y = y * side
        reach = (.335, .342, .328, .308, .284)[i]
        field.add(tube([at(.21, y, .040), at(reach - .035, y * 1.12, .040), at(reach, y * 1.14, .026)],
                       [.022, .023 if i else .029, .019 if i else .025]), .008)


def sculpt(joints, step=.013, board=(0, 0), both=False):
    """Returns the skeleton, the whole body's field and one of each region for the armour to follow."""
    s = Skeleton(joints, board, both)
    points = np.array(list(k for name, k in s.j.items() if name not in ('aim', 'side')))
    low, high = points.min(0) - .36, points.max(0) + .36
    low[2] = min(low[2], -.05)
    make = lambda: Field(low, high, step)
    fields = {'trunk': make()}
    trunk(fields['trunk'], s)
    for side, tag in ((1, 'L'), (-1, 'R')):
        fields['arm' + tag] = make()
        arm(fields['arm' + tag], s, side)
        fields['leg' + tag] = make()
        leg(fields['leg' + tag], s, side)
        fields['fist' + tag] = make()
        fist(fields['fist' + tag], s, side)
    from sdf import smin
    body = fields['trunk'].copy()
    for name in ('legL', 'legR'):
        body.d = smin(body.d, fields[name].d, .05)
    # Belt and straps lie on the trunk with the thighs already joined to it.
    fields['waist'] = body.copy()
    for name in ('armL', 'armR'):
        body.d = smin(body.d, fields[name].d, .045)
    for name in ('fistL', 'fistR'):
        body.d = smin(body.d, fields[name].d, .02)
    fields['body'] = body
    return s, fields


def flesh(s, v, n, open_):
    """Warm flesh: red in the folds and at the joints, pale where the light has worn it, scars across it."""
    t = smoothstep(.30, .92, open_)[:, None]
    color = CREASE * (1 - t) + SKIN * t
    for joint in ('elbowL', 'elbowR', 'kneeL', 'kneeR', 'handL', 'handR', 'footL', 'footR', 'shoulderL', 'shoulderR'):
        near = np.exp(-((np.linalg.norm(v - s.j[joint], axis=1) / .12) ** 2))[:, None] * .38
        color = color * (1 - near) + FLUSH * t * near + CREASE * (1 - t) * near
    high = (smoothstep(.90, 1.0, open_) * smoothstep(.1, .8, n[:, 2]))[:, None] * .35
    color = color * (1 - high) + PALE * high
    for a, b, width in scars(s):
        a, b = vec(a), vec(b)
        along = np.clip((v - a) @ (b - a) / float((b - a) @ (b - a)), 0, 1)
        far = np.linalg.norm(v - (a + along[:, None] * (b - a)), axis=1)
        mark = (1 - smoothstep(width * .5, width, far))[:, None]
        color = color * (1 - mark * .75) + np.array((1, .80, .68)) * mark * .75
    return color * (.93 + .07 * smoothstep(0, 1.6, v[:, 2]))[:, None]


def skin(s, fields):
    return solid('Body', fields['body'], lambda v, n, open_: flesh(s, v, n, open_), 0, .065)


def scars(s):
    return [(s.trunk(.80, .24, .06), s.trunk(.60, .27, .25), .012), (s.trunk(.34, .25, -.14), s.trunk(.26, .26, -.02), .010),
            (s.trunk(.72, -.21, .20), s.trunk(.46, -.23, -.02), .013), (s.trunk(.62, -.24, -.05), s.trunk(.52, -.22, -.21), .010)]
