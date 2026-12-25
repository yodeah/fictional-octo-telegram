// Sprite baking, the way Hades does it: each pose is built once from a rig, painted with flat color,
// heavy shadow shapes, rim light and an ink outline, and kept as a 2D image. In a bout a fighter is
// a single drawImage. Frames are baked the first time they are needed and the least recent are dropped.
(function (root) {
  const { weapons, shields } = root.HadesData;

  const K = .64;          // floor depth foreshortening, matching the camera
  const Z = .80;          // apparent height of one unit
  const SIZE = 1.38;      // fighters are painted a little larger than their collision circle
  const DIRECTIONS = 16;
  const strideLength = 2.1;
  const LIMIT = 1400;     // cached frames
  // Champions get extra in-between frames for smoother motion.
  const extraFrames = { idle: 2, windup: 2, active: 2, recover: 2, stun: 2, dead: 2, dash: 4 };
  const frames = { idle: 4, run: 32, dash: 9, windup: 4, active: 3, recover: 3, hurt: 6, brace: 1, stun: 6, dead: 6 };
  const ink = '#0a0710';
  const looks = [
    { main: '#c3283a', deep: '#6d1230', light: '#ff6a52', trim: '#ffc54d', skin: '#f0b186', shade: '#a8604f',
      hair: '#231022', rim: '#ff9a5a', eye: '#ffe45c', glow: '255,120,80' },
    { main: '#2275d6', deep: '#15306e', light: '#55c2ff', trim: '#e9f6ff', skin: '#d39a78', shade: '#85505a',
      hair: '#f4ecd6', rim: '#7ff0ff', eye: '#a9fbff', glow: '110,190,255' }
  ];
  const metal = { steel: '#d3e2ea', edge: '#ffffff', dark: '#5c7080', iron: '#8497a8', gold: '#e0a93f', goldDeep: '#8a5a22', wood: '#7a432c' };

  const cache = new Map();
  let sized = false;
  let res = 80;           // pixels per world unit
  let baked = 0, bakeTime = 0;
  // Set while a fallen body is baked, so blades, bow limbs and cords lie on the sand instead of
  // turning toward the camera or hanging.
  let lying = false;
  // Set, with lying, while a staggered fighter's weapon is drawn, so its chain or sling drapes on the sand.
  let resting = false;
  const SAND = .07;       // how high a tip resting on the sand lies, in world units

  const makeCanvas = () => document.createElement('canvas');
  const work = makeCanvas(), mask = makeCanvas(), solid = makeCanvas();
  const m = mask.getContext('2d'), s = solid.getContext('2d');
  const paint = work.getContext('2d');
  let g = paint;
  // Thin gear (the bow) is drawn a second time, as a bare silhouette, into a mask that keeps the
  // shadow crescent off it and softens the rim there, so its own light and dark faces survive.
  const keep = makeCanvas(), kp = keep.getContext('2d');
  let keptAny = false, masking = false;
  function kept(draw) {
    draw();
    if (!keptAny) {
      // The mask only grows, so most bakes neither resize nor clear it.
      const w = work.width, h = work.height;
      if (keep.width < w || keep.height < h) { keep.width = Math.max(keep.width, w); keep.height = Math.max(keep.height, h); }
      else kp.clearRect(0, 0, w, h);
    }
    const queued = lights.length;
    g = kp;
    masking = true;
    draw();
    masking = false;
    g = paint;
    lights.length = queued;
    keptAny = true;
  }

  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  // Loose bits (keys, tufts, ribbons) lie on the sand rather than hang through it.
  const aboveSand = v => v[2] < SAND / 2 ? [v[0], v[1], SAND / 2] : v;
  const handBow = key => key === 'recurve' || key === 'longbow';
  const hasFinish = key => ['rapier', 'longbow', 'heavycrossbow'].includes(key);

  // ---- Poses ----

  // A slash goes up over the weapon shoulder, down across the opponent and ends low. Each family has
  // its own, as [turn, lift of the point, hand height, reach] at the top of the windup, at contact and
  // at the end, then how far the body [coils, goes through] in lunge, lean and crouch. `tip` turns
  // the point away from the hand at the top, so a raised weapon trails back over the shoulder.
  // Light blades flick from the shoulder.
  const lightCut = { coil: [1.3, 1.8, 1.42, .14], tip: .7, hit: [.6, .05, 1.24, .5], end: [-.3, -.85, .94, .52],
    lunge: [-.12, .32], lean: [-.1, .32], crouch: [.07, .19] };
  const swordCut = { coil: [1.4, 1.85, 1.56, .12], tip: .15, hit: [.55, .05, 1.22, .56], end: [-.45, -.98, .86, .66],
    lunge: [-.2, .4], lean: [-.2, .46], crouch: [.05, .24] };
  // Axe and mace chop steeper, and the body drops in behind the head.
  const chopCut = { coil: [1.2, 2.15, 1.62, .08], tip: -.1, hit: [.55, .05, 1.2, .56], end: [-.25, -1.15, .76, .64],
    lunge: [-.22, .42], lean: [-.26, .56], crouch: [.01, .38] };
  // Two hands bring the weapon from behind the back, right round and down.
  const greatCut = { coil: [2.0, 2.45, 1.62, .06], tip: -.35, hit: [.45, .08, 1.2, .56], end: [-.75, -.92, .84, .64],
    lunge: [-.24, .44], lean: [-.24, .52], crouch: [.03, .32] };
  const cuts = { gladius: lightCut, sica: lightCut, sword: swordCut, khopesh: swordCut, axe: chopCut, mace: chopCut,
    greatsword: greatCut, glaive: greatCut,
    // The falx's forward hook reads best when it lands nearer the middle line.
    falx: { ...greatCut, hit: [0, .04, 1.2, .56] } };
  // The backhand partner of a cut: from the off shoulder down across to the weapon side.
  const backCut = { coil: [-1.45, 1.25, 1.46, .2], hit: [.1, .08, 1.18, .54], end: [1.8, -.55, .9, .52],
    lunge: [-.1, .3], lean: [-.1, .34], crouch: [.06, .22], turn: [-.4, .08, .45] };
  // Where the hit falls on the way from the top of the windup to the end of the cut.
  const CUT_HIT = .54;

  // The other blows, as the same three key poses: [turn, lift of the point, hand height (null: the
  // weapon's own), reach] wound up, at contact and followed through, then [wound up, contact, followed
  // through] for the body. `turn` twists shoulders and hips, positive with the weapon side drawn back.
  const slamBlow = { coil: [.12, 2.35, 1.66, .06], hit: [.1, -.1, 1.22, .56], end: [.24, -.85, .78, .58],
    lunge: [-.2, .24, .44], lean: [-.32, .26, .62], crouch: [0, .14, .36], turn: [.3, -.05, -.2] };
  const sweepBlow = { coil: [2.2, .5, null, .3], hit: [.05, .12, null, .52], end: [-.85, -.4, .9, .56],
    lunge: [-.16, .2, .32], lean: [-.12, .24, .4], crouch: [.08, .14, .24], turn: [.45, -.1, -.4] };
  const backSweep = { coil: [-1.45, .4, null, .22], hit: [.1, .04, null, .52], end: [1.65, -.36, .92, .52],
    lunge: [-.1, .18, .3], lean: [-.1, .22, .34], crouch: [.06, .12, .22], turn: [-.4, .1, .45] };
  // A whirlwind holds the blade flat out while the body goes round and drops it as the turn ends.
  const spinBlow = { coil: [2.3, .42, null, .3], hit: [.8, .06, 1.12, .62], end: [-.6, -.46, .84, .56],
    lunge: [-.12, .12, .2], lean: [-.1, .18, .3], crouch: [.06, .18, .34], turn: [.45, 0, -.35] };
  // A thrust draws the hand back past the chest, holds the point there and drives it straight out.
  // reach is how much of the arm and body go through (render.js thrustReach). A jab is choked: the
  // hand stays near the chest and the head is turned off the line, past the body.
  function thrustBlow(reach, jab) {
    const body = Math.max(.3, reach);
    return { coil: [.2, .12, 1.2, -.34], hit: [jab ? .6 : .03, jab ? .25 : .08, 1.18, .62 * reach],
      end: [jab ? .66 : -.08, jab ? -.04 : -.18, 1.04, .98 * reach],
      lunge: [-.3, .32 * reach, .62 * reach], lean: [-.18, .22 * body, .52 * body], crouch: [.1, .14, .32],
      sway: [.1, .1 + .3 * body, .1 + .52 * body], turn: [.45, -.12, -.42] };
  }
  // The rapier's straight extension, its low point dipped under the guard and its sweeping riposte.
  function rapierBlow(shape, reach, jab) {
    if (shape === 'hook') return { coil: [-1.32, .95, 1.46, .12], hit: [0, .24, 1.26, .5], end: [.95, -.42, 1.0, .52],
      lunge: [-.12, .12, .22], lean: [-.09, .18, .32], crouch: [.04, .1, .18], turn: [-.4, .1, .45] };
    if (shape === 'disengage') return { coil: [.78, -.64, .84, .08], hit: [.14, -.16, 1.0, .58], end: [-.02, .3, 1.16, .82],
      lunge: [-.14, .2, .4], lean: [-.1, .2, .34], crouch: [.24, .22, .18], turn: [.4, -.12, -.4] };
    const body = Math.max(.3, reach);
    return { coil: [.24, .14, 1.14, -.24], hit: jab ? [.66, .42, 1.26, .08] : [.06, .1, 1.14, .54 * reach],
      // Too close for the point: a short punch with the guard high, the blade turned past the body.
      end: jab ? [.76, .56, 1.34, .14] : [0, -.04, 1.18, .86 * reach],
      lunge: [-.16, .28 * reach, .54 * reach], lean: [-.1, .16 * body, .36 * body], crouch: [.06, .1, .22], turn: [.45, -.12, -.42] };
  }
  // How much of a thrust's reach each of its looks uses.
  const reaches = { 'thrust-mid': .55, 'thrust-jab': .16 };
  function blowOf(weapon, shape) {
    const reach = reaches[shape] ?? 1, jab = shape === 'thrust-jab';
    if (reach < 1) shape = 'thrust';
    if (weapon === 'rapier' && ['thrust', 'disengage', 'hook'].includes(shape)) return rapierBlow(shape, reach, jab);
    if (cuts[weapon] && (shape === 'arc' || shape === 'hook')) return shape === 'arc' ? cuts[weapon] : backCut;
    if (shape === 'thrust') return thrustBlow(reach, jab);
    return { arc: sweepBlow, hook: backSweep, slam: slamBlow, spin: spinBlow }[shape] || null;
  }

  // Weapons with weight behind them snap up sooner and hang longer at both ends of a blow.
  const heavyArms = new Set(['maul', 'greatsword', 'axe', 'hammer', 'mace', 'glaive', 'falx']);
  // A windup is all but there in its first quarter and only creeps from then on.
  const raise = (weapon, t) => .9 * ease(Math.min(1, t / (heavyArms.has(weapon) ? .2 : .25))) + .1 * t;
  // How far back to guard a blow has come: it holds where it ended for half of the recovery or more.
  const gather = (weapon, t) => {
    const held = heavyArms.has(weapon) ? .62 : .5;
    return ease(Math.max(0, (t - held) / (1 - held)));
  };

  // Weapon and body parameters for one frame. yaw turns around the body (positive to the right),
  // pitch lifts the weapon, out is the hand's distance in front.
  function posture(weapon, anim, shape, t, fine = false) {
    const p = { yaw: .62, pitch: .42, out: .28, high: 1.0, lunge: 0, charge: 0, lean: .06, crouch: 0, stride: 0, bob: 0, sway: .06, fall: 0, kneel: 0, loll: 0, droop: 0, chamber: 0, kick: 0, choke: 0, breath: 0, swing: 0, tip: 0, bank: 0, nod: 0, knock: 0, go: 0, pump: 0, force: 0 };
    if (['spear', 'trident', 'tidelance'].includes(weapon)) { p.yaw = .3; p.pitch = .16; }
    if (weapon === 'pilum') { p.yaw = .38; p.pitch = .22; p.high = 1.08; }
    if (weapon === 'sling') { p.yaw = .5; p.pitch = 0; p.high = .9; }
    if (['glaive', 'maul', 'greatsword', 'mace', 'axe', 'flail', 'falx', 'hammer'].includes(weapon)) { p.yaw = .5; p.pitch = .7; p.high = 1.05; }
    // A war maul is too heavy to hold up: its head rests low in front, the haft across the body.
    if (weapon === 'maul') { p.yaw = .28; p.pitch = -.12; p.high = .98; }
    if (weapon === 'staff') { p.yaw = .75; p.pitch = 1.38; }
    if (weapon === 'rapier') { p.yaw = .25; p.pitch = .18; p.high = 1.14; }
    if (weapon === 'crossbow' || weapon === 'heavycrossbow' || weapon === 'bow' || handBow(weapon)) { p.yaw = .16; p.pitch = 0; p.out = .32; p.high = 1.14; }
    const wave = Math.sin(t * Math.PI * 2);
    if (anim === 'idle') {
      p.bob = wave * .025; p.sway = .06 + wave * .04; p.crouch = .04;
      // Breathing: the chest and shoulders rise, the guard drifts a little.
      if (fine) {
        p.breath = wave; p.crouch = .06 - wave * .015;
        // A melee weapon moves by its own habit (takeGuard) instead of this drift.
        if (weapons[weapon]?.style !== 'melee') { p.pitch += wave * .05; p.yaw += Math.cos(t * Math.PI * 2) * .04; }
      }
    }
    else if (anim === 'run') {
      const travel = (shape || 0) * Math.PI * 2 / DIRECTIONS, ahead = Math.cos(travel), aside = Math.sin(travel);
      p.stride = wave * ahead;
      p.bob = Math.abs(wave) * .06;
      // Leans into the way it is going. Only the body above the hips tilts, so the feet stay planted.
      p.lean = .08 + .24 * ahead; p.tip = .34 * ahead; p.bank = .22 * aside;
      p.side = .055 * aside;
      p.sway = .42 + Math.sin(t * Math.PI * 4) * .1;
      // Arms against the legs: 1 as the left foot reaches furthest ahead (t = .5), with the right hand forward.
      p.pump = (1 - 4 * Math.abs(t - .5)) * (Math.abs(ahead) < .3 ? .45 : ahead);
    } else if (anim === 'dash') {
      // Thrown out of the stance for most of the dash, one line from the back foot to the head, and
      // gathered again as it lands. A roll dives lower.
      const roll = shape === 'roll';
      p.go = ease(Math.min(1, Math.sin(Math.PI * t) * 1.5));
      p.lean = .06 + p.go * (roll ? .4 : .32);
      p.tip = p.go * (roll ? .66 : .48); p.bank = p.go * -.18;
      p.crouch = .06 + p.go * (roll ? .36 : .2);
      p.stride = p.go * .4;
      p.sway = .24 + p.go * .6;
      p.twist = p.go * .3; p.hips = 0;
    }
    else if (anim === 'hurt') {
      // Sectors 1–8 are normal impacts, 9–16 heavy. Unspecified hits recoil backwards.
      const angle = ((shape || 5) - 1) * Math.PI / 4, ahead = Math.cos(angle), aside = Math.sin(angle);
      const blow = u => u < 0 ? 0 : (shape > 8 ? 1.3 : 1) * (u < .2 ? .6 + u * 2 : 1 - ease((u - .2) / .8));
      // The head feels the blow a moment after the body.
      const force = blow(t), late = blow(t - .25);
      const catchStep = Math.sin(Math.PI * t);
      // The chest is driven along the blow and the body folds round where it landed.
      p.lean += ahead * .34 * force;
      p.tip = -ahead * .62 * force;
      p.side = aside * .17 * force;
      p.bank = -aside * .24 * force;
      p.nod = -ahead * .26 * (force - late);
      p.loll = -aside * 2 * (force - late);
      p.crouch = .1 * force + .1 * catchStep;
      p.stride = ahead * .42 * catchStep;
      p.sway += .25 * force;
      p.force = force;
    }
    // Braced behind a block or parry: weight forward and down, guard pushed out into the blow.
    else if (anim === 'brace') { p.lean = .22; p.crouch = .16; p.out += .1; p.pitch += .12; p.sway = .02; }
    else if (anim === 'stun') {
      // Stance broken: upright and open to the next blow, chest out and head back, knees caving in,
      // the body reeling in a slow circle as it fights for balance.
      const reel = Math.cos(t * Math.PI * 2);
      p.lean = -.02 + wave * .08; p.tip = -.11 - reel * .05; p.bank = wave * .16; p.nod = -.17 - reel * .04; p.loll = reel;
      p.crouch = .02 + reel * .04; p.kneel = .25 + wave * .1; p.knock = 1;
      p.pitch = -1.05; p.yaw = .9 + reel * .12; p.out = .06; p.high = .58; p.droop = 1; p.sway = .16 + wave * .08; p.bob = -.02;
    }
    else if (anim === 'dead') { p.fall = ease(t); p.pitch = mix(p.pitch, -.2, t); p.yaw += t; p.sway = .2; }
    else {
      const cut = shape === 'arc' ? cuts[weapon] : shape === 'hook' && cuts[weapon] ? backCut : null;
      // Champions coil deeper, snap through faster and settle back with a small overshoot.
      const settle = fine ? u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : ease;
      // Contact is possible on the very first active tick. Bring the strike forward
      // during the last windup pose, then carry it through the impact.
      const contact = { arc: .54, hook: .43, slam: .74, spin: .54, kick: 1, bash: .94, thrust: .8,
        'thrust-mid': .8, 'thrust-jab': .8, disengage: .8 }[shape];
      // 'sweep' is any point along a blow, for the trail that follows the blade (cutPath).
      const drive = anim === 'sweep' ? Math.max(t, 1e-6)
        : contact && anim === 'windup' && t === 1 ? contact * .35
        : contact && anim === 'active' ? mix(contact, 1, shape === 'spin' ? t * t * t : ease(t)) : 0;
      const key = (rest, coil, follow) => drive ? mix(coil, follow, drive)
        : anim === 'windup' ? mix(rest, coil, ease(contact ? Math.min(1, t * 1.35) : t))
        : anim === 'active' ? mix(coil, follow, ease(Math.min(1, t * (fine ? 1.6 : 1.3)))) : mix(follow, rest, settle(t));
      p.crouch = key(.04, fine ? .17 : .12, .16);
      const blow = blowOf(weapon, shape);
      if (blow) {
        // Three key poses: wound up, contact and followed through.
        const hitAt = shape === 'hook' ? CUT_HIT : contact;
        const along = (rest, coil, hit, end) => drive ? drive < hitAt ? mix(coil, hit, drive / hitAt) : mix(hit, end, (drive - hitAt) / (1 - hitAt))
          : anim === 'windup' ? mix(rest, coil, raise(weapon, t)) : mix(end, rest, gather(weapon, t));
        ['yaw', 'pitch', 'high', 'out'].forEach((name, i) => {
          const own = p[name];
          p[name] = along(own, blow.coil[i] ?? own, blow.hit[i] ?? own, blow.end[i] ?? own);
        });
        // The weight gathers back with the weapon, then drops through the hit and is all there at the end.
        for (const [name, rest] of [['lunge', 0], ['lean', .06], ['crouch', .04]]) {
          const [coil, second, third] = blow[name];
          p[name] = along(rest, coil, third === undefined ? mix(coil, second, .7) : second, third ?? second);
        }
        const sway = blow.sway || [.1, .4, .58];
        p.sway = along(.06, ...sway);
        p.slant = along(0, blow.tip === undefined ? 0 : blow.tip - blow.coil[0], 0, 0);
        // Hips and shoulders turn back to load; the front foot is drawn up and lands at contact,
        // and the rear heel comes off the sand as the weight goes through.
        p.twist = along(0, ...blow.turn || [blow === greatCut || blow === cuts.falx ? .55 : .36, -.1, -.38]);
        if (shape !== 'spin') p.step = along(0, 1, 0, 0);
        p.heel = along(0, 0, .6, 1);
        // A spear or trident up close slides back through the hands, the butt out behind.
        if (shape.startsWith('thrust') && ['spear', 'trident', 'tidelance'].includes(weapon)) {
          const choke = (1 - (reaches[shape] ?? 1)) * 1.1;
          p.choke = along(0, 0, choke, choke);
        }
        p.blow = blow;
        if (cuts[weapon] && (shape === 'arc' || shape === 'hook')) p.cut = blow;
      } else if (shape === 'nova' || shape === 'self') {
        p.pitch = key(p.pitch, 1.57, 1.45); p.high = key(p.high, 1.75, 1.2); p.lean = key(.06, -.16, .12);
        p.charge = anim === 'windup' ? t : anim === 'active' ? 1 : 1 - t;
      } else if (shape === 'kick') {
        // Knee chambers up, the heel drives out, the body leans back over the standing leg.
        p.chamber = key(0, 1, .4);
        p.kick = anim === 'recover' ? 1 - ease(t) : drive;
        p.lean = key(.06, -.1, -.26); p.lunge = key(0, -.06, .18); p.out = key(p.out, .16, .1); p.high = key(p.high, 1.12, 1.18);
        p.yaw = key(p.yaw, .9, 1.1); p.sway = key(.06, .12, .3); p.crouch = key(.04, .02, 0);
      } else if (shape === 'bash') {
        p.lunge = key(0, -.2, .55); p.lean = key(.06, -.14, .4);
      } else {
        // A negative charge tells the bow the arrow has just been loosed.
        p.charge = anim === 'windup' ? t : handBow(weapon) && anim === 'active' ? -.01 : 0;
        if (weapon === 'pilum') {
          // An overhand throw: the javelin goes back past the ear, then whips forward.
          p.yaw = key(.4, .55, -.05); p.pitch = key(.12, .3, -.05); p.out = key(.28, -.38, .72); p.high = key(1.15, 1.8, 1.25);
          p.lean = key(.06, -.22, .42); p.lunge = key(0, -.12, .3); p.sway = key(.06, .1, .5);
        } else if (weapon === 'staff') {
          // The spell leaves on the first active frame, so the cast and the step are already most of
          // the way through by then. The head stops high, clear of whoever stands in front.
          const cast = (rest, coil, follow) => anim === 'active' ? mix(coil, follow, .75 + .25 * ease(t)) : key(rest, coil, follow);
          p.yaw = cast(p.yaw, .4, .06); p.pitch = cast(p.pitch, 1.3, .84); p.out = cast(p.out, .22, .48); p.high = cast(p.high, 1.3, 1.42);
          p.lean = cast(.06, -.16, .3); p.lunge = cast(0, -.06, .22); p.crouch = cast(.04, p.crouch, .2);
          p.tread = cast(0, .06, .34);
          p.raised = anim === 'windup' ? .16 * ease(t) : 0;
        } else { p.yaw = key(p.yaw, 0, 0); p.out = key(p.out, .42, .2); p.lean = key(.06, .1, -.18); }
      }
    }
    // A flail's chain hangs at rest, starts to swing in the windup and flies straight out in the blow.
    if (weapon === 'flail') {
      p.fling = anim === 'windup' ? .25 + .45 * ease(t) : anim === 'active' ? 1 : anim === 'recover' ? 1 - .85 * gather(weapon, t)
        : anim === 'run' ? .15 + Math.abs(wave) * .1 : anim === 'dead' ? ease(t) : 0;
    }
    return p;
  }

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = v => { const size = Math.hypot(...v) || 1; return v.map(x => x / size); };

  // Builds the joints for one frame in world space around the fighter's feet.
  // Two-bone limb: places the middle joint so both bones keep their length, bending toward the
  // hint the pose gives for that joint.
  function bend(a, b, hint, l1, l2) {
    const span = sub(b, a);
    const full = Math.hypot(...span) || 1;
    const dir = span.map(v => v / full);
    const d = Math.min(full, (l1 + l2) * .999);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let pole = sub(hint, lerp(a, b, .5));
    const along = pole.reduce((sum, v, i) => sum + v * dir[i], 0);
    pole = pole.map((v, i) => v - dir[i] * along);
    const size = Math.hypot(...pole) || 1;
    return a.map((v, i) => v + dir[i] * x + pole[i] / size * h);
  }

  // Tilts a weapon up about the hand until a tip `reach` along it rests on the sand, keeping its length.
  function onSand(hand, aim, reach) {
    if (hand[2] + aim[2] * reach >= SAND) return aim;
    const up = (SAND - hand[2]) / reach;
    const flat = Math.sqrt(Math.max(0, Math.hypot(...aim) ** 2 - up * up)) / (Math.hypot(aim[0], aim[1]) || 1);
    return [aim[0] * flat, aim[1] * flat, up];
  }

  // Where the end of a slack chain or cord comes to rest: down on the sand and out along the weapon,
  // or hanging straight if it is too short to reach.
  function slack(from, aim, length, height = SAND) {
    const drop = Math.min(length, Math.max(0, from[2] - height));
    const out = Math.sqrt(length * length - drop * drop) / (Math.hypot(aim[0], aim[1]) || 1);
    return [from[0] + aim[0] * out, from[1] + aim[1] * out, from[2] - drop];
  }

  // A staggered back drops low, so a strung bow on it is carried nearer level to keep its lower limb up.
  function slungBow(spec, vector, at, look) {
    const aim = vector(0, .55, .84);
    kept(() => weapon(spec.spare, add(at, aim.map(v => -v * BRACE)), aim, vector(-1, 0, 0), look,
      { draw: BRACE, charge: -1, stowed: true }, spec.spareTier, spec.spareLook));
  }

  // Draws or measures a held weapon. Staggered, it rests on the sand the way a dropped one lies,
  // blades and bow limbs flat.
  function atRest(p, draw) {
    const was = [lying, resting];
    if (p.droop) lying = resting = true;
    const out = draw();
    [lying, resting] = was;
    return out;
  }

  // ---- The fighting stance ----

  // Everyone with a blade, haft or point fights low, feet apart and shoulders turned into the blow.
  const wideStance = spec => weapons[spec.weapon]?.style === 'melee';
  // How each weapon is held on guard, on top of its pose: [turn of the hand toward the shield side,
  // lift of the point, turn of the point back out past the hand, hand further forward, hand higher].
  // Blades aim at the face, heavy heads ride high and ready to fall, long points aim at the chest.
  const guards = {
    gladius: [-.64, .72, .36, .12, -.05], sword: [-.66, .72, .37, .13, -.05], khopesh: [-.58, .5, .44, .1, -.09],
    sica: [-.5, .9, .5, .12, -.07], katar: [-.55, .8, .55, .2, -.06], rapier: [-.45, .2, .26, .12, -.06],
    spear: [-.32, .18, .24, .05, -.02], trident: [-.32, .18, .24, .05, -.02], tidelance: [-.32, .18, .24, .05, -.02],
    axe: [-.62, .24, .66, .1, -.08], mace: [-.57, .22, .55, .1, -.08], hammer: [-.56, .22, .55, .1, -.08],
    flail: [-.2, .25, .3, .12, .04],
    greatsword: [-1.34, .18, -.1, 0, -.1], falx: [-.9, .2, 0, 0, 0], glaive: [-.86, -.24, 0, 0, 0], maul: [-.5, .4, 0, 0, 0]
  };

  // The small habit of each weapon family while it waits. Whole turns only, so the loop has no seam.
  const habits = {
    // Blades: the point draws a small circle.
    point: (p, s, c) => { p.slant += c * .09; p.pitch += s * .07; p.out += c * .012; },
    // Long points: the weight rocks onto the front foot and the point feels forward.
    pole: (p, s, c) => { p.out += s * .05; p.lean += s * .025; p.pitch += c * .03; },
    // Heavy heads: hefted up and let settle, the head lagging behind the hand.
    heft: (p, s, c) => { p.high += s * .04; p.pitch += (s * .36 - c * .93) * .07; },
    // Two hands: the shoulders roll.
    roll: (p, s, c) => { p.swing = s * .12; p.high += c * .022; p.lean += c * .02; p.pitch += c * .03; }
  };
  const habitOf = {
    gladius: 'point', sword: 'point', khopesh: 'point', sica: 'point', katar: 'point', rapier: 'point',
    spear: 'pole', trident: 'pole', tidelance: 'pole', axe: 'heft', mace: 'heft', hammer: 'heft', flail: 'heft',
    greatsword: 'roll', falx: 'roll', glaive: 'roll', maul: 'roll'
  };

  // Settles into guard at rest and on the move, lets it go into the blow and gathers it back after.
  function takeGuard(p, weapon, anim, t) {
    p.crouch += .07 + Math.max(0, p.lunge) * .14;
    p.high += .17 * (1 - p.droop);
    p.lean += .01;
    const hold = anim === 'windup' ? 1 - (p.blow ? raise(weapon, t) : ease(t)) : anim === 'recover' ? (p.blow ? gather(weapon, t) : ease(t)) : anim === 'dead' ? 1 - ease(t)
      : anim === 'dash' ? 1 - p.go : anim === 'active' || anim === 'stun' || anim === 'sweep' ? 0 : 1;
    const [turn, lift, back, ahead, up] = guards[weapon] || [0, 0, 0, 0, 0];
    p.yaw += turn * hold;
    p.pitch += lift * hold;
    p.slant = (p.slant || 0) + back * hold;
    p.out += ahead * hold;
    p.high += up * hold;
    p.hold = hold;
    if (anim === 'idle') habits[habitOf[weapon]]?.(p, Math.sin(t * Math.PI * 2), Math.cos(t * Math.PI * 2));
  }

  // Out of guard: where the weapon arm goes on the run, in a dash, when hit and when staggered, as
  // [turn of the point, its lift, hand forward, hand out to the weapon side, hand above the hips].
  const shouldered = new Set(['greatsword', 'maul', 'glaive', 'falx']);
  const poled = new Set(['spear', 'trident', 'tidelance', 'staff', 'pilum']);
  function offGuard(weapon, anim, p) {
    if (anim === 'run') {
      // Two-handers ride on the shoulder, long shafts trail level at the hip and the rest hang low
      // behind, the arm pumping with what it carries.
      const [turn, lift, ahead, right, up] = shouldered.has(weapon) ? [2.72, .82, .18, .4, .66]
        : poled.has(weapon) ? [.08, -.1, .02, .48, .06] : [2.8, -.45, -.04, .5, .08];
      const swing = p.pump * (shouldered.has(weapon) ? .08 : .34);
      return { w: 1, to: [turn, lift, ahead + swing, right, up + swing * .45] };
    }
    if (anim === 'dash') return { w: p.go, to: [poled.has(weapon) ? 2.6 : 2.25, .2, -.46, .56, .24] };
    // A blow knocks the weapon arm up, back and out.
    if (anim === 'hurt') return { w: clamp01(p.force), to: shouldered.has(weapon) ? [2.15, -.45, -.4, .74, .56] : [2.45, .75, -.55, .72, .62] };
    if (anim === 'stun') return { w: 1, to: [2.3 + p.loll * .15, -1.0, -.26, .76, .14] };
    return null;
  }
  // The other hand, free or with a shield, as [forward, right, above the hips].
  function offArm(shield, anim, p) {
    if (anim === 'run') {
      const swing = -p.pump;
      return shield ? [.12 + swing * .24, -.54, .12 + swing * .1] : [.06 + swing * .46, -.44, .26 + swing * .26];
    }
    if (anim === 'dash') return shield ? [.66, -.32, .22] : [.72, -.44, .36];
    if (anim === 'hurt') return shield ? [.24, -.6, .24] : [.22, -.2, .16];
    return shield ? [-.04, -.76, .26] : [-.12 + p.loll * .08, -.78, .56 + p.loll * .12];
  }

  // Split the stance and turn the shoulders around the spine as weight moves forward.
  function splitStance(j, p, P, vector, lean, shift, chestZ, spread) {
    const step = (p.step || 0) * spread, heel = (p.heel || 0) * spread, twist = p.twist || 0;
    j.footL = add(j.footL, vector(.24 * spread - .16 * step, -.14 * spread, .13 * step));
    j.footR = add(j.footR, vector(-.23 * spread + .09 * heel, .14 * spread, .14 * heel));
    // The hips follow the shoulders part of the way.
    const hips = (p.hips ?? twist) * .65, lead = Math.sin(hips) * .15, narrow = (Math.cos(hips) - 1) * .15;
    j.hipL = add(j.hipL, vector(lead, -narrow, 0));
    j.hipR = add(j.hipR, vector(-lead, narrow, 0));
    const turn = .28 - p.lunge * .9 + p.swing * .18 + twist;
    const depth = Math.sin(turn) * .36, width = Math.cos(turn) * .36;
    const chest = shift + lean * .76;
    j.shoulderL = P(chest + depth, -width, chestZ + .08);
    j.shoulderR = P(chest - depth, width, chestZ + .08);
  }

  // ---- Shots ----

  // Where each crossbow sits, as [forward, right, height over the chest, pitch]: carried, aimed and
  // being loaded, and how hard it kicks.
  const crossbows = {
    heavycrossbow: { low: [.25, .13, -.42, -.22], up: [.25, .13, -.1, .03], load: [.34, .12, -.3, -1.0], kick: 1 },
    crossbow: { low: [.2, .2, -.4, -.72], up: [.3, .1, -.02, 0], load: [.16, .2, -.34, .68], kick: .8 },
    bow: { low: [.26, .2, -.5, -.3], up: [.3, .16, -.22, .02], load: [.24, .18, -.4, .1], kick: .6 }
  };
  // A shot kicks hardest on the frame it leaves and has died away a third into the recovery.
  const shotKick = (anim, t) => anim === 'active' ? 1 - .2 * ease(t) : anim === 'recover' ? .8 * (1 - ease(Math.min(1, t / .35))) : 0;

  // The shoulders and head take the kick: the trigger shoulder is driven back, the chest gives and
  // the head snaps away from the sight. A negative kick hunches over the weapon instead.
  function takeKick(j, vector, k) {
    if (!k) return;
    j.shoulderR = add(j.shoulderR, vector(-.16 * k, .02 * k, .04 * k));
    j.shoulderL = add(j.shoulderL, vector(-.05 * k, 0, .02 * k));
    j.chest = add(j.chest, vector(-.08 * k, 0, 0));
    j.neck = add(j.neck, vector(-.12 * k, 0, 0));
    j.head = add(j.head, vector(-.18 * k, 0, .02 * k));
  }

  // The string hand after the release: it flies wide past the ear, reaches back to the quiver and
  // brings the next arrow to the string. The bow stays in the other hand, so the weapon is told how
  // far the hand has left it.
  function stringHand(j, p, anim, t, P, vector, back, chestZ) {
    const nock = j.handR, wide = add(nock, vector(-.16, .26, .03));
    const quiver = P(back - .46, .36, chestZ + .56);
    j.handR = anim === 'active' ? lerp(nock, wide, .8 + .2 * ease(Math.min(1, t * 2.5)))
      : t <= .5 ? lerp(wide, quiver, ease(t * 2)) : lerp(quiver, nock, ease((t - .5) * 4));
    const ammo = anim === 'recover' && t >= .4 ? j.handR : null;
    p.charge = { flung: sub(j.handR, nock), ammo, up: vector(.3, -.2, .93) };
  }

  const newVarro = spec => spec.kit === 'murmillo' && spec.rig === 'new';
  const sameWeaponArt = spec => spec.spare === spec.weapon && spec.spareLook === spec.weaponLook;

  function rig(spec, facing, anim, shape, t) {
    const fine = isChampion(spec.kit);
    const p = posture(spec.weapon, anim, shape, t, fine);
    if (spec.enemyLook === 'tollkeeper') {
      p.lean += .14;
      p.crouch += .1;
    }
    const wide = wideStance(spec);
    if (wide) takeGuard(p, spec.weapon, anim, t);
    // Champions stand on longer legs with a longer torso: human proportions, not a squat doll.
    const tall = fine ? .18 : 0, chestUp = fine ? .08 : 0;
    if (fine) p.high += .1;
    const c = Math.cos(facing), sn = Math.sin(facing);
    const Q = (forward, right, up) => {
      if (p.side) right += p.side * up;
      let x = (forward * c - right * sn) * SIZE, y = (forward * sn + right * c) * SIZE, z = up * SIZE;
      if (p.fall) {
        // Topple backward, away from the blow.
        const angle = p.fall * 1.46;
        const along = x * -c + y * -sn;
        const turned = along * Math.cos(angle) + z * Math.sin(angle);
        z = Math.max(.05, z * Math.cos(angle) - along * Math.sin(angle) * .35);
        x += -c * (turned - along); y += -sn * (turned - along);
      }
      return [x, y, z];
    };
    // The body above the hips bows, arches and banks about them; the legs stay where they stand.
    const P = (forward, right, up) => {
      const height = up - hipZ;
      if (height <= 0 || !p.tip && !p.bank) return Q(forward, right, up);
      const angle = p.tip * Math.min(1, height / .3), f = forward - shift;
      return Q(shift + f * Math.cos(angle) + height * Math.sin(angle), right + p.bank * height,
        hipZ + height * Math.cos(angle) - f * Math.sin(angle));
    };
    const vector = (forward, right, up) => sub(Q(forward, right, up), Q(0, 0, 0));
    const hipZ = .78 + tall - p.crouch + p.bob * .6, chestZ = 1.36 + chestUp - p.crouch * 1.2 + p.bob + p.breath * .018;
    const lean = p.lean + p.lunge * .4;
    const shift = p.lunge * .22;
    const st = p.stride;
    const j = {
      hipL: P(shift, -.15, hipZ), hipR: P(shift, .15, hipZ),
      footL: P(.12 + st * .52 + p.lunge * .5 + p.chamber * .12 + p.kick * .8 + (p.tread || 0), -.2, Math.max(0, st) * .2 + p.chamber * .4 + p.kick * .32 + (p.raised || 0)),
      footR: P(-.16 - st * .52 - p.lunge * .2 - p.kneel * .34, .24, Math.max(0, -st) * .2),
      kneeL: P(.2 + st * .28 + p.crouch * .5 + p.chamber * .3 + p.kick * .4, -.22, hipZ * .52 + Math.max(0, st) * .1 + p.chamber * .42 + p.kick * .16),
      kneeR: P(.04 - st * .22 + p.crouch * .4 - p.kneel * .1, .24, hipZ * .52 + Math.max(0, -st) * .1 - p.kneel * .36),
      waist: P(shift + lean * .3, 0, hipZ + .1),
      chest: P(shift + lean * .72, 0, chestZ),
      neck: P(shift + lean * .84 + p.nod * .4, 0, chestZ + .29),
      // The head stands clear above the shoulders: seen from above, a level back needs the extra height.
      head: P(shift + lean * .9 + .03 + p.kneel * .05 + p.nod, p.loll * .09, chestZ + .53 - p.kneel * .08 - Math.abs(p.loll) * .03 - Math.max(0, p.nod) * .2),
      // Shoulders counter-rotate against the stride.
      shoulderL: P(shift + lean * .76 - p.swing * .06, fine ? -.33 : -.35, chestZ + .08 + p.breath * .012), shoulderR: P(shift + lean * .76 + p.swing * .06, fine ? .33 : .35, chestZ + .08 + p.breath * .012)
    };
    if (anim === 'run') {
      // Move the supporting foot backwards by the distance the root travels.
      // The other foot swings forward and clears the floor until the next plant.
      const travel = (shape || 0) * Math.PI * 2 / DIRECTIONS;
      const step = (.25 - Math.abs(t - .5)) * strideLength / SIZE;
      const forward = step * Math.cos(travel), lateral = step * Math.sin(travel);
      const stance = .19 + .24 * Math.abs(Math.sin(travel));
      const lift = .18 * Math.sin(t * Math.PI * 2);
      j.footL = P(.09 + forward, -stance + lateral, Math.max(0, lift));
      j.footR = P(-.09 - forward, stance - lateral, Math.max(0, -lift));
    }
    // Running brings the feet closer under the body, so the stride stays readable.
    if (wide) splitStance(j, p, P, vector, lean, shift, chestZ, (anim === 'run' ? .5 : 1) * (1 - p.kick));
    // On the run the shoulders turn against the hips, following the arms.
    if (anim === 'run') {
      j.shoulderL = P(shift + lean * .76 - p.pump * .18, fine ? -.33 : -.35, chestZ + .08);
      j.shoulderR = P(shift + lean * .76 + p.pump * .18, fine ? .33 : .35, chestZ + .08);
    }
    // A dash is pushed off the back foot, with the front one reaching under the chest.
    if (p.go) {
      j.footL = lerp(j.footL, P(.44, -.24, .06), p.go);
      j.footR = lerp(j.footR, P(-.8, .36, 0), p.go);
    }
    // Staggered, the knees cave in toward each other.
    if (p.knock) {
      j.kneeL = add(j.kneeL, vector(.16, .3, -.08));
      j.kneeR = add(j.kneeR, vector(.3, -.3, -.04));
    }
    if (wide || p.go) {
      // Keep each foot within the leg's reach, so a deep lunge bends the knee and never stretches the shin.
      for (const [hip, foot] of [['hipL', 'footL'], ['hipR', 'footR']]) {
        const [x, y, z] = j[foot], dx = x - j[hip][0], dy = y - j[hip][1];
        const rise = Math.max(0, j[hip][2] - z - .09);
        const most = Math.sqrt(Math.max(0, (.95 * SIZE) ** 2 - rise * rise)), far = Math.hypot(dx, dy);
        if (far > most && !p.fall) j[foot] = [j[hip][0] + dx * most / far, j[hip][1] + dy * most / far, z];
      }
    }
    const reach = .22 + p.out + p.lunge * .4;
    const handZ = p.high - p.crouch + p.bob;
    j.handR = P(shift + Math.cos(p.yaw) * reach - p.swing * .14, Math.sin(p.yaw) * reach + (wide ? .23 : .08), handZ + Math.abs(p.swing) * .03);
    const move = offGuard(spec.weapon, anim, p), away = move?.w || 0;
    if (move) j.handR = lerp(j.handR, P(shift + move.to[2], move.to[3], hipZ + move.to[4]), away);
    const point = move ? mix(p.yaw + (p.slant || 0), move.to[0], away) : p.yaw + (p.slant || 0);
    const pitch = move ? mix(p.pitch, move.to[1], away) : p.pitch;
    j.aim = vector(Math.cos(point) * Math.cos(pitch), Math.sin(point) * Math.cos(pitch), Math.sin(pitch));
    j.side = vector(-Math.sin(point), Math.cos(point), 0);
    // On guard and through a blow the flat of the blade turns to the viewer, so it never goes by
    // edge-on.
    const flat = p.cut ? 1 : wide ? p.blow ? 1 : Math.max(p.hold, away) : 0;
    if (flat) {
      const A = unit(j.aim), S = unit(j.side);
      // Which way round the flat lies: for a cutting weapon it is settled by the contact pose, on
      // guard too, so a curved blade never flips over on the way there.
      const cut = p.cut || cuts[spec.weapon];
      let flip;
      if (cut) {
        const [yaw, lift] = cut.hit;
        const hitAim = vector(Math.cos(yaw) * Math.cos(lift), Math.sin(yaw) * Math.cos(lift), Math.sin(lift));
        const hitSide = vector(-Math.sin(yaw), Math.cos(yaw), 0);
        flip = dot(cross(hitAim, CAM), hitSide) < 0 ? -1 : 1;
      } else flip = dot(cross(j.aim, CAM), j.side) < 0 ? -1 : 1;
      const F = unit(cross(j.aim, CAM).map(v => v * flip));
      // Roll the blade about its own length toward the viewer's flat. Pointed straight at the viewer
      // it has no flat to show, so the roll eases off.
      const seen = Math.min(1, Math.hypot(...cross(A, CAM)) / .5);
      const roll = Math.atan2(dot(cross(S, F), A), dot(S, F)) * flat * seen;
      const size = Math.hypot(...j.side), T = cross(A, S);
      j.side = S.map((v, i) => (v * Math.cos(roll) + T[i] * Math.sin(roll)) * size);
    }
    const support = supportGrips[spec.weapon];
    // Out of guard the off hand lets go of a two-handed weapon; a bow is still held.
    const gripping = !spec.shield && support !== undefined && anim !== 'dead' && (away <= .5 || handBow(spec.weapon));
    // At full extension the forward shoulder carries the hand. The weapon is drawn in until both
    // hands are within arm's reach, so no forearm stretches and no hand leaves its grip.
    const within = (hand, shoulder) => {
      const span = sub(hand, shoulder), far = Math.hypot(...span), most = .71 * SIZE;
      return far > most ? add(shoulder, span.map(v => v * most / far)) : hand;
    };
    if (wide) for (let i = 0; i < 4; i++) {
      j.handR = within(j.handR, j.shoulderR);
      if (!gripping) break;
      const second = add(j.handR, j.aim.map(v => v * support));
      j.handR = add(j.handR, sub(within(second, j.shoulderL), second));
    }
    // Staggered, the weapon arm hangs and the point drags on the sand, never through it. From the
    // low stance a smashed-down head stops on the sand too.
    if (p.droop || wide && !p.fall) j.aim = onSand(j.handR, j.aim, weaponLength[spec.weapon]);
    // A fallen hand lets its weapon down: the hand drops to the floor beside the body and the weapon
    // lies flat, its point splayed out past the feet. A shield arm drops on the other side.
    function dropGear() {
      const fall = p.fall;
      // A point on the floor: toward the killer and to the right of them, in world units.
      const floor = (ahead, right, up) => [ahead * c - right * sn, ahead * sn + right * c, up];
      const settle = (v, to) => {
        const size = mix(Math.hypot(...v), SIZE, fall), turned = lerp(v, to, fall);
        return turned.map(x => x * size / (Math.hypot(...turned) || 1));
      };
      j.handR = lerp(j.handR, floor(-1.25, .85, .07), fall);
      if (spec.shield) j.handL = lerp(j.handL, floor(-1.5, -.8, .1), fall);
      const splay = .45;
      j.aim = settle(j.aim, floor(Math.cos(splay) * SIZE, Math.sin(splay) * SIZE, 0));
      j.side = settle(j.side, floor(-Math.sin(splay) * SIZE, Math.cos(splay) * SIZE, 0));
    }
    if (spec.shield) {
      const forward = (wide ? .52 : .4) - p.droop * .14 + (shape === 'bash' ? p.lunge : 0);
      j.handL = P(shift + forward + lean * .4, (wide ? -.43 : -.3) - p.droop * .08,
        1.04 + chestUp - p.crouch + p.bob - p.droop * .3);
      if (wide) j.handL = within(j.handL, j.shoulderL);
    } else if (gripping) {
      j.handL = add(j.handR, j.aim.map(v => v * support));
    } else if (wide && !p.droop) {
      // A free hand leads, open in front of the chest, and swings back and out to balance a lunge.
      const bare = spec.appearance?.unarmed;
      j.handL = within(bare ? P(shift + .5 + lean * .4 - st * .2, -.2, chestZ + .14)
        : P(shift + .48 + lean * .4 - st * .2 - p.lunge * 1.1, -.24 - Math.max(0, p.lunge) * .45, chestZ - .29), j.shoulderL);
      p.open = !bare;
    } else {
      j.handL = P(shift + .12 - st * .3 + p.swing * .1, fine ? -.42 : -.48, .9 + tall * .6 + p.bob + (anim === 'run' ? .1 : 0));
    }
    // Bare hands come up into a brawler's guard, both fists in front of the chest.
    if (wide && spec.appearance?.unarmed && !p.droop) j.handR = lerp(j.handR, within(P(shift + .36 + lean * .4, .24, chestZ + .08), j.shoulderR), p.hold * (1 - away));
    if (move) {
      j.handR = within(j.handR, j.shoulderR);
      if (!gripping) {
        const [ahead, right, above] = offArm(spec.shield, anim, p);
        j.handL = within(lerp(j.handL, P(shift + ahead, right, hipZ + above), away), j.shoulderL);
        if (away > .5) p.open = anim === 'stun' && !spec.shield && !spec.appearance?.unarmed;
      }
    }
    if (p.fall) dropGear();
    // Champions keep their elbows in and down, close to the ribs, instead of flaring them out.
    j.elbowL = add(lerp(j.shoulderL, j.handL, .5), fine ? vector(-.12, -.09, -.22) : vector(-.14, -.2, -.1));
    j.elbowR = add(lerp(j.shoulderR, j.handR, .5), fine ? vector(-.12, .09, -.22) : vector(-.14, .2, -.1));
    let drawHint = null;
    if (handBow(spec.weapon) && !['dead', 'stun', 'dash', 'hurt'].includes(anim)) {
      // At rest the archer holds the bow low in front, arrow nocked and string hand on it. A shot
      // raises the bow to the target in the first part of the windup, turns the shoulders side-on
      // and draws the string back to the cheek. On the release the string hand flies back past the
      // ear; in the first half of the recovery it comes back to the string, then a fresh arrow is
      // nocked as the bow settles low again.
      const running = anim === 'run', shooting = shape === 'bolt';
      const raise = !shooting ? 0 : anim === 'windup' ? ease(Math.min(1, t / .45)) : anim === 'active' ? 1 : 1 - ease(t);
      const twist = running ? -p.pump * .5 : mix(.7, 1.05, raise), sideways = Math.sin(twist) * .34, across = Math.cos(twist) * .34;
      const shoulderZ = chestZ + .1;
      j.shoulderL = P(shift + lean * .76 + sideways, -across, shoulderZ);
      j.shoulderR = P(shift + lean * .76 - sideways, across, shoulderZ);
      const low = running ? -.75 : (spec.weapon === 'longbow' ? -.32 : -.62) + p.breath * .03;
      const pitch = mix(low, p.pitch * .3, raise);
      j.aim = vector(Math.cos(pitch), 0, Math.sin(pitch));
      j.side = vector(0, 1, 0);
      let draw = BRACE;
      if (shooting && anim === 'windup') draw = mix(BRACE, .32 + p.charge * (FULL_DRAW - .32), raise);
      else if (shooting && anim === 'active') draw = FULL_DRAW + .14 * ease(Math.min(1, t * 2.5));
      else if (shooting && anim === 'recover' && t < .75) { draw = mix(FULL_DRAW + .14, BRACE, ease(Math.min(1, t / .5))); p.charge = -.01; }
      p.draw = draw;
      // Aimed, the arrow runs from the cheek to the bow hand, so full draw brings the string to the jaw.
      const cheek = P(shift + lean * 1.02 + .13, .07, chestZ + .3);
      j.handL = lerp(add(j.shoulderL, j.aim.map(v => v * .5)), add(cheek, j.aim.map(v => v * FULL_DRAW)), raise);
      j.handR = add(j.handL, j.aim.map(v => -v * draw));
      // Only the champions draw the bow from the bow hand, so only theirs can leave the string.
      const loose = fine && shooting && (anim === 'active' || anim === 'recover' && t < .75);
      if (loose) stringHand(j, p, anim, t, P, vector, shift + lean * .7, chestZ);
      j.elbowL = add(lerp(j.shoulderL, j.handL, .5), vector(-.05, -.14, -.06));
      drawHint = add(lerp(j.shoulderR, j.handR, .5), loose ? vector(-.34, .46, .1) : raise > .3 ? vector(-.25, .3, .06) : vector(-.05, .25, -.12));
      if (shooting) takeKick(j, vector, .6 * shotKick(anim, t));
    }
    if (handBow(spec.weapon) && fine && move) {
      // The bow stays in the left hand, as for a shot, and the string hand is free to pump, reach
      // or flail.
      const [, , ahead, right, above] = move.to, [front, side, up] = offArm(null, anim, p);
      const bow = lerp(add(j.handR, j.aim.map(v => v * BRACE)), P(shift + ahead, -right - .16, hipZ + above), away);
      const pitch = -.6 * away;
      j.aim = vector(Math.cos(pitch), 0, Math.sin(pitch));
      j.side = vector(0, 1, 0);
      j.handL = within(bow, j.shoulderL);
      const nock = add(j.handL, j.aim.map(v => -v * BRACE));
      j.handR = within(lerp(nock, P(shift + front, -side, hipZ + up), away), j.shoulderR);
      p.draw = BRACE;
      p.charge = { flung: sub(j.handR, nock), ammo: null, up: vector(.3, -.2, .93) };
      j.elbowL = add(lerp(j.shoulderL, j.handL, .5), vector(-.12, -.12, -.16));
      j.elbowR = add(lerp(j.shoulderR, j.handR, .5), vector(-.12, .12, -.16));
      p.open = anim === 'stun';
    }
    const stock = crossbows[spec.weapon];
    if (stock && !['dead', 'stun', 'dash', 'hurt'].includes(anim)) {
      // Carried low, raised to the eye, kicked up and back by the shot, then reloaded: a crossbow
      // takes a new bolt from the hip, the heavy one spanned muzzle down, and the repeating bow
      // is worked by its lever.
      const shot = shape === 'bolt', reloading = shot && anim === 'recover';
      const repeater = spec.weapon === 'bow';
      const lift = !shot ? 0 : anim === 'windup' ? ease(Math.min(1, t * 1.8)) : anim === 'active' ? 1 : 1 - ease(clamp01((t - .75) * 4));
      const kick = shot ? shotKick(anim, t) : 0;
      // How far into the reload the weapon is.
      const load = reloading ? ease(clamp01(t / .3)) * (1 - ease(clamp01((t - .75) * 4))) : 0;
      const mixed = stock.low.map((v, i) => mix(mix(v, stock.up[i], lift), stock.load[i], load));
      const [ahead, right, height, tilt] = mixed;
      const pitch = tilt + stock.kick * .5 * kick;
      // On the run it is carried at port, muzzle up across the chest.
      const port = anim === 'run', turn = port ? -.62 : 0, lifted = port ? .66 : pitch;
      j.aim = vector(Math.cos(lifted) * Math.cos(turn), Math.cos(lifted) * Math.sin(turn), Math.sin(lifted));
      j.side = vector(-Math.sin(turn), Math.cos(turn), 0);
      j.handR = within(P(shift + lean * .7 + ahead - stock.kick * .22 * kick + (port ? p.pump * .1 : 0), port ? .3 : right,
        chestZ + height + stock.kick * .06 * kick + (port ? Math.abs(p.pump) * .08 : 0)), j.shoulderR);
      const grip = add(add(j.handR, j.aim.map(v => v * supportGrips[spec.weapon])), vector(0, -.04, -.04));
      const rest = spec.shield ? j.handL : grip;
      let hand = rest, ammo = null, lever = 0;
      if (repeater) {
        // The lever goes up and back, then forward again, dropping the next bolt into the groove.
        const on = reloading ? ease(clamp01(t / .25)) * (1 - ease(clamp01((t - .75) * 4))) : 0;
        lever = reloading ? Math.sin(Math.PI * clamp01(t / .9)) : 0;
        hand = lerp(rest, leverEnd(j.handR, j.aim, j.side, lever), on);
      } else if (reloading && t < 1) {
        // Down to the hip for a bolt, up with it where it can be seen, then down into the groove.
        const hip = P(shift - .3, -.46, hipZ + .02);
        const groove = add(add(j.handR, j.aim.map(v => v * .34)), [0, 0, .12 * SIZE]);
        const shown = add(groove, [0, 0, .34 * SIZE]);
        hand = t <= .25 ? lerp(rest, hip, ease(t * 4)) : t <= .5 ? lerp(hip, shown, ease((t - .25) * 4))
          : t <= .75 ? lerp(shown, groove, ease((t - .5) * 4)) : lerp(groove, rest, ease((t - .75) * 4));
        if (t > .25 && t < .9) ammo = hand;
      }
      j.handL = within(hand, j.shoulderL);
      takeKick(j, vector, kick * (.45 + .75 * stock.kick) - (spec.weapon === 'heavycrossbow' ? .7 * load : 0));
      j.elbowL = add(lerp(j.shoulderL, j.handL, .5), fine ? vector(-.12, -.14, -.2) : vector(-.14, -.2, -.1));
      j.elbowR = add(lerp(j.shoulderR, j.handR, .5), fine ? vector(-.16, .14, -.18) : vector(-.14, .2, -.1));
      const charge = shot && (anim === 'active' || anim === 'recover' && t < .9) ? -1 : shot && anim === 'windup' ? t : 0;
      p.charge = lever || ammo ? { charge, lever, ammo } : charge;
    }
    if (fine && spec.weapon === 'pilum' && ['idle', 'windup', 'active', 'recover'].includes(anim)) {
      // An overhand javelin throw. Carried level at the shoulder, cocked high behind the head with
      // the shoulders turned back, then whipped forward over the shoulder. The javelin leaves the
      // hand on the throw and the next one is drawn during the recovery.
      const throwing = shape === 'bolt';
      // The first frame after the release is already well into the throw.
      const snap = ease(Math.min(1, .55 + t * 1.4));
      const cock = throwing && anim === 'windup' ? ease(t) : throwing && anim === 'active' ? 1 - snap : 0;
      const whip = throwing && anim === 'active' ? snap : throwing && anim === 'recover' ? 1 - ease(t) : 0;
      const twist = -.55 * cock + .5 * whip;
      const shoulderZ = chestZ + .1;
      j.shoulderR = P(shift + lean * .76 + Math.sin(twist) * .34, Math.cos(twist) * .34, shoulderZ);
      j.shoulderL = P(shift + lean * .76 - Math.sin(twist) * .34, -Math.cos(twist) * .34, shoulderZ);
      const carry = [.1, .34, chestZ + .16], cocked = [-.36, .32, chestZ + .48], thrown = [.62, .16, chestZ + .02];
      const at = carry.map((v, i) => mix(mix(v, cocked[i], cock), thrown[i], whip));
      j.handR = P(shift + lean * .6 + at[0], at[1], at[2] + p.bob * .5);
      const pitch = .06 + cock * .24 - whip * .2;
      j.aim = vector(Math.cos(pitch), 0, Math.sin(pitch));
      j.side = vector(0, 1, 0);
      j.elbowR = add(lerp(j.shoulderR, j.handR, .5), vector(-.12, .28, cock * .12 - .06));
      p.thrown = throwing && (anim === 'active' || anim === 'recover' && t < .55);
    }
    if (fine && spec.weapon === 'sling' && ['idle', 'run', 'windup', 'active', 'recover'].includes(anim)) {
      // The sling hangs from the hand at rest, is raised and whirled flat over the head through
      // the windup, and loosed with a forward snap of the arm.
      const slinging = shape === 'bolt';
      const snap = ease(Math.min(1, .55 + t * 1.4));
      const raise = slinging && anim === 'windup' ? ease(Math.min(1, t / .3)) : slinging && anim === 'active' ? 1 - snap : 0;
      const whip = slinging && anim === 'active' ? snap : slinging && anim === 'recover' ? 1 - ease(t) : 0;
      const carry = [.14, .38, hipZ + .2], overhead = [.04, .2, chestZ + .66], thrown = [.6, .14, chestZ + .12];
      const at = carry.map((v, i) => mix(mix(v, overhead[i], raise), thrown[i], whip));
      j.handR = P(shift + lean * .6 + at[0] + p.pump * .3, at[1], at[2] + p.bob * .5 + p.pump * .12);
      j.aim = vector(1, 0, 0);
      j.side = vector(0, 1, 0);
      j.elbowR = add(lerp(j.shoulderR, j.handR, .5), vector(-.1, .3, raise * .12 - .08));
      p.sling = { whirl: slinging && anim === 'windup' ? t : -1, raise, whip,
        loaded: !(slinging && (anim === 'active' || anim === 'recover' && t < .5)) };
    }
    if (fine || wide) {
      if (drawHint) j.elbowR = drawHint;
      // In the stance the knees ride out over the toes.
      const out = wide ? .1 : 0;
      j.elbowL = bend(j.shoulderL, j.handL, j.elbowL, .37 * SIZE, .35 * SIZE);
      j.elbowR = bend(j.shoulderR, j.handR, j.elbowR, .37 * SIZE, .35 * SIZE);
      j.kneeL = bend(j.hipL, add(j.footL, [0, 0, .09]), add(j.kneeL, vector(.12, -out, 0)), .5 * SIZE, .47 * SIZE);
      j.kneeR = bend(j.hipR, add(j.footR, [0, 0, .09]), add(j.kneeR, vector(.12, out, 0)), .5 * SIZE, .47 * SIZE);
    }
    // The rear foot turns out to brace.
    return { j, p, P, vector, lean: shift + lean, chestZ, hipZ, gripping, wide, splay: wide ? .14 : 0 };
  }

  // ---- Painting ----

  let ox = 0, oy = 0;
  const px = v => (v[0]) * res + ox;
  const py = v => (v[1] * K - v[2] * Z) * res + oy;

  // Ink widths in world units. Champions are inked finer so their smaller shapes stay readable.
  let lw = .028, fw = .06;

  function poly(points, color, line = true) {
    g.beginPath();
    points.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](px(v), py(v)));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = ink;
    g.lineWidth = res * (line === true ? lw : line);
    g.lineJoin = 'round';
    g.stroke();
  }

  function disc(v, r, color, line = true) {
    g.beginPath();
    g.arc(px(v), py(v), r * res, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = ink;
    g.lineWidth = res * lw;
    g.stroke();
  }

  // fresh = false adds the shape to the current path, for building a clip from several shapes.
  function taperPath(a, b, wa, wb, fresh = true) {
    const ax = px(a), ay = py(a), bx = px(b), by = py(b);
    const angle = Math.atan2(by - ay, bx - ax);
    if (fresh) g.beginPath();
    else g.moveTo(ax + Math.cos(angle + Math.PI / 2) * wa * res / 2, ay + Math.sin(angle + Math.PI / 2) * wa * res / 2);
    g.arc(ax, ay, wa * res / 2, angle + Math.PI / 2, angle - Math.PI / 2);
    g.arc(bx, by, wb * res / 2, angle - Math.PI / 2, angle + Math.PI / 2);
    g.closePath();
  }

  // Several segments inked as one body part: every outline first, then every fill, so the joints
  // melt together instead of showing a ring. Each segment is [from, to, fromWidth, toWidth, color].
  function fused(segments) {
    g.strokeStyle = ink;
    g.lineWidth = res * fw;
    for (const [a, b, wa, wb] of segments) { taperPath(a, b, wa, wb); g.stroke(); }
    for (const [a, b, wa, wb, color] of segments) { taperPath(a, b, wa, wb); g.fillStyle = color; g.fill(); }
  }

  // A tapered, round-ended shape from a to b: the basic brush stroke of a limb.
  function taper(a, b, wa, wb, color, line = true) {
    taperPath(a, b, wa, wb);
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = ink;
    g.lineWidth = res * lw;
    g.stroke();
  }

  function stroke(points, width, color) {
    g.beginPath();
    points.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](px(v), py(v)));
    g.strokeStyle = color;
    g.lineWidth = width * res;
    g.lineCap = g.lineJoin = 'round';
    g.stroke();
  }

  // A pool of light, for eyes and magic. Queued and added after the outline so it stays pure light.
  let lights = [];
  // Motion trails, drawn after the ink outline so they stay pale.
  let late = [];
  const shine = (v, r, color) => lights.push([px(v), py(v), r * res, color]);

  function addLights(context) {
    context.globalCompositeOperation = 'lighter';
    for (const [x, y, r, color] of lights) {
      const gradient = context.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  const weaponLength = { khopesh: 1.32, tidelance: 1.87, rapier: 1.59, longbow: 1.2, heavycrossbow: 1.0, katar: .75, glaive: 1.95, sling: .7, hammer: 1.15, falx: 1.4, flail: 1.05, trident: 2.0, gladius: .95, pilum: 1.25, recurve: .9, sica: .95, sword: 1.2, greatsword: 1.75, spear: 1.85, axe: 1.15, mace: 1.3, maul: 1.4, staff: 1.25, crossbow: 1.0, bow: 1.0 };

  // The links of a slack chain from the haft to where its end lies, sagging onto the sand between.
  function draped(from, ahead, length, height, links) {
    const end = slack(from, sub(ahead, from), length, height);
    return Array.from({ length: links }, (_, i) => {
      const t = i / (links - 1), at = lerp(from, end, t);
      at[2] = mix(at[2], SAND, Math.sin(t * Math.PI) * .8);
      return at;
    });
  }

  // A slung weapon's broad head hangs below its line, the falx's hooked blade most of all.
  const slungReach = key => weaponLength[key] + (key === 'falx' ? .8 : .3);

  // A flail for questGear: a grip, a chain that swings out with the fling, and its own head at the end.
  function flailOf(al, side, charge, wood, chain, head) {
    const fling = typeof charge === 'object' ? charge.fling : 0;
    taper(al(-.2), al(.3), .074, .063, wood);
    disc(al(-.22), .06, chain);
    const path = resting ? draped(al(.28), al(1.28), .6, .23, 7) : Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      return add(al(.28 + t * (.1 + fling * .7), .12 * Math.sin(t * Math.PI)), [0, 0, -.55 * t * (1 - fling)]);
    });
    stroke(path, .07, ink);
    stroke(path, .035, chain);
    head(path[6]);
  }

  // along(d, w): d from the hand toward the point, w across.
  const questGear = {
    cleaver(al) {
      taper(al(-.22), al(.19), .084, .074, '#6d4933');
      poly([al(.16, -.1), al(.32, -.21), al(1.05, -.24), al(1.1, .05), al(.92, .23), al(.27, .16)], '#8f8275');
      stroke([al(.27, .16), al(.92, .23), al(1.1, .05)], .042, '#dfc6a9');
      disc(al(.9, -.115), .05, ink);
    },
    widow(al) {
      taper(al(-.22), al(.15), .075, .07, '#332830');
      poly([al(.16, -.115), al(.86, -.095), al(1.23, 0), al(.9, .075), al(.16, .115), al(.28, 0)], '#76899a');
      stroke([al(.29, -.071), al(.84, -.062), al(1.12, -.014)], .024, '#d7e1d9');
      stroke([al(.02, -.22), al(.145, 0), al(.02, .22)], .068, '#ae8451');
      disc(al(-.25), .065, '#ae8451');
      poly([al(.04, .18), al(-.16, .32), al(-.35, .29), al(-.27, .39), al(-.46, .42),
        al(-.19, .40), al(.08, .23)], '#73515e');
    },
    gaff(al) {
      taper(al(-.78), al(1.47), .055, .052, '#735849');
      taper(al(1.26), al(1.51), .08, .069, '#9b7c55');
      poly([al(1.4, -.05), al(1.73, -.065), al(1.99, .07), al(1.91, .25), al(1.69, .286), al(1.81, .14), al(1.66, .05), al(1.4, .055)], '#9eaeb1');
      stroke([al(1.49, -.039), al(1.72, -.033), al(1.93, .081)], .028, '#dce4d1');
    },
    gravepike(al) {
      taper(al(-.81), al(1.25), .058, .047, '#464047');
      poly([al(1.1), al(1.31, -.21), al(1.52, -.093), al(1.88, 0), al(1.56, .10), al(1.31, .19)], '#708497');
      stroke([al(1.22), al(1.8)], .029, '#cbdbdc');
      for (const w of [-.14, .14]) disc(al(1.33, w), .04, '#554450');
    },
    seamhammer(al) {
      taper(al(-.27), al(.89), .082, .063, '#604454');
      poly([al(.75, -.46), al(.94, -.28), al(1.10, -.10), al(1.13, .22), al(.94, .35), al(.61, .26), al(.69, .08), al(.73, -.18)], '#5c4b60');
      stroke([al(.59, -.25), al(.74, -.14), al(.7, .07), al(.86, .16), al(.85, .32)], .045, '#d77b43');
      stroke([al(.89, -.34), al(1.1, -.26), al(1.08, .24)], .026, '#bd9eaa');
    },
    emberfang(al) {
      taper(al(-.13), al(.19), .112, .09, '#3e2e29');
      poly([al(.08, -.18), al(.26, -.21), al(.3, -.10), al(.32, .14), al(.14, .21)], '#7d5039');
      poly([al(.25, -.13), al(.58, -.10), al(.76, .07), al(.78, .23), al(.63, .11), al(.35, .033), al(.27, .13)], '#c0824f');
      stroke([al(.3, -.095), al(.58, -.063), al(.735, .065)], .038, '#ffd296');
    },
    lash(al, aim, side, look, charge) {
      const fling = typeof charge === 'object' ? charge.fling : 0;
      taper(al(-.2), al(.3), .074, .063, '#6d4837');
      disc(al(-.22), .062, '#b39568');
      disc(al(-.22), .034, ink, false);
      const path = resting ? draped(al(.26), al(1.26), .66, SAND, 8) : Array.from({ length: 8 }, (_, i) => {
        const t = i / 7;
        return add(al(.26 + t * (.1 + fling * .75), .16 * Math.sin(t * Math.PI)), [0, 0, -.62 * t * (1 - fling)]);
      });
      stroke(path, .095, ink);
      stroke(path, .053, '#a08c78');
      path.slice(2).forEach((p, i) => {
        const barb = add(p, side.map(v => v * (i % 2 ? .11 : -.11)));
        stroke([p, add(barb, [0, 0, -.04])], .032, '#d6c3a9');
      });
    },
    mourning(al, aim, side, look, charge) {
      taper(al(-.2), al(.57), .086, .081, '#362e42');
      const limbs = [al(.29, -.7), al(.46, -.58), al(.54, -.37), al(.4, 0), al(.54, .37), al(.46, .58), al(.29, .7)];
      stroke(limbs, .12, ink);
      stroke(limbs, .071, '#a48162');
      for (const w of [-.15, -.075, .075, .15]) stroke([al(.33, w), al(.47, w)], .024, '#bca27b');
      stroke([limbs[0], al(charge < 0 ? .29 : .13), limbs[6]], .026, '#ded5bd');
      if (charge < 0) return;
      stroke([al(.12), al(.82)], .031, '#7b6662');
      poly([al(.8, -.06), al(.98, 0), al(.8, .06)], '#bdafc2');
    },
    // Named uniques (rules/uniques.ts). Each keeps its base weapon's length and grip.
    bonesaw(al) {
      taper(al(-.22), al(.2), .084, .074, '#5a3a2a');
      poly([al(.14, -.08), al(.3, -.2), al(1.0, -.22), al(1.12, 0), al(.98, .2), al(.3, .14)], '#b8ad98');
      // Bone teeth along the edge.
      for (let k = 0; k < 6; k++) poly([al(.34 + k * .13, .14 + k * .01), al(.4 + k * .13, .26), al(.46 + k * .13, .15 + k * .01)], '#efe3c6');
      stroke([al(.3, -.18), al(.98, -.2)], .03, '#7d6a58');
      disc(al(.86, -.08), .05, ink);
    },
    ribbow(al, aim, side, look, charge) {
      taper(al(-.2), al(.6), .1, .085, '#d9cdb0');
      // Curved ribs for limbs, each tipped in black.
      const limbs = [al(.3, -.62), al(.5, -.5), al(.6, -.26), al(.48, 0), al(.6, .26), al(.5, .5), al(.3, .62)];
      stroke(limbs, .12, ink);
      stroke(limbs, .07, '#efe3c6');
      for (const w of [-.42, -.22, .22, .42]) stroke([al(.42, w), al(.6, w * 1.05)], .03, '#b8a888');
      stroke([limbs[0], al(charge < 0 ? .3 : .12), limbs[6]], .024, '#f2e7cf');
      if (charge < 0) return;
      stroke([al(.12), al(.84)], .03, '#7b6662');
      poly([al(.8, -.06), al(.98, 0), al(.8, .06)], '#e0d6c2');
    },
    tidecaller(al) {
      taper(al(-.8), al(1.5), .058, .05, '#3d5a5a');
      for (const d of [-.5, -.1, .3, .7, 1.1]) taper(al(d), al(d + .06), .075, .075, '#9bc9c0', false);
      taper(al(1.38), al(1.55), .085, .075, '#7a8f86');
      // A barbed harpoon head with a trailing line.
      poly([al(1.5, -.08), al(1.62, -.2), al(1.66, -.06), al(2.02, 0), al(1.66, .06), al(1.62, .2), al(1.5, .08)], '#b4d4d0');
      stroke([al(1.6, -.03), al(1.96, 0)], .026, '#ecfff8');
      stroke([al(1.45, .06), al(1.1, .22), al(.7, .18), al(.4, .26)], .02, '#d8c9a0');
    },
    eagle(al) {
      taper(al(-.82), al(1.28), .07, .06, '#5a2c22');
      taper(al(1.06), al(1.22), .13, .1, '#d39a3e');
      poly([al(1.18, -.04), al(1.3, -.19), al(1.88, 0), al(1.3, .19), al(1.18, .04)], '#d3e2ea');
      stroke([al(1.3, -.12), al(1.78, 0)], .025, '#ffffff');
      // The legion's bronze eagle, wings spread just below the head.
      poly([al(.96, 0), al(1.02, -.34), al(.9, -.3), al(.84, -.12), al(.84, .12), al(.9, .3), al(1.02, .34)], '#e0a93f');
      disc(al(1.02), .06, '#ffd88a');
      poly([al(.72, -.05), al(.52, -.22), al(.36, -.18), al(.56, -.03)], '#a8282c');
    },
    vitis(al) {
      // A knotted vine staff, thicker toward the head, with a bronze ferrule.
      taper(al(-.18), al(.92), .07, .1, '#6a4a2a');
      for (const d of [.1, .32, .54, .76]) disc(al(d, d % .2 > .1 ? .04 : -.04), .055, '#4a321c');
      taper(al(.86), al(1.02), .12, .11, '#d39a3e');
      stroke([al(-.1, -.03), al(.8, -.05)], .02, '#a07c52');
    },
    censer(al) {
      taper(al(-.85), al(.7), .07, .06, '#3e2622');
      taper(al(.62), al(.74), .1, .1, '#cf963c');
      // A swinging brass censer on chains, smoke and embers inside.
      stroke([al(.74, -.06), al(.98, -.08)], .02, '#b89060');
      stroke([al(.74, .06), al(.98, .08)], .02, '#b89060');
      disc(al(1.06), .14, '#a0682c');
      disc(al(1.06), .1, '#3a1810', false);
      disc(al(1.06), .06, '#ff8a3a', false);
      shine(al(1.06), .32, 'rgba(255,140,60,.55)');
    },
    needle(al) {
      taper(al(-.2), al(.06), .06, .055, '#2c2430');
      stroke([al(.05, -.18), al(.0, 0), al(.05, .18)], .04, '#9aa4b0');
      disc(al(-.24), .05, '#9aa4b0');
      // A long, thin, hollow blade: two edges and a dark core.
      taper(al(.08), al(1.6), .05, .008, '#c8d4dc');
      stroke([al(.12), al(1.45)], .014, '#3a3044');
      for (const d of [.4, .8, 1.2]) disc(al(d), .012, '#0a0710', false);
    },
    slagmaul(al) {
      taper(al(-.4), al(1.08), .08, .07, '#4a3a34');
      // A lump of cooled slag for a head, cracked and glowing.
      poly([al(.96, -.32), al(1.18, -.36), al(1.42, -.22), al(1.46, .2), al(1.3, .36), al(1.02, .32), al(.94, .1)], '#3c3034');
      stroke([al(1.0, -.2), al(1.16, -.06), al(1.12, .12), al(1.3, .22)], .04, '#ff7a2a');
      stroke([al(1.24, -.28), al(1.32, -.08)], .03, '#ffb050');
      shine(al(1.18), .4, 'rgba(255,110,40,.4)');
    },
    bellows(al, aim, side, look, charge) {
      championGear.heavycrossbow(al, aim, side, look, charge, true);
      // The bellows under the stock and a white-hot bolt groove.
      poly([al(-.4, -.16), al(-.06, -.2), al(-.06, .2), al(-.4, .16)], '#6a3a26');
      for (const d of [-.32, -.22, -.12]) stroke([al(d, -.18), al(d, .18)], .02, '#3a1e12');
      shine(al(.7), .3, 'rgba(255,150,60,.5)');
    },
    slagsight(al, aim, side, look, charge) {
      // A crossbow with a soot-black stock and a glowing obsidian sight.
      taper(al(-.22), al(.82), .1, .08, '#2e2630');
      for (const sign of [-1, 1]) stroke([al(.66, 0), al(.7, .24 * sign), al(.56, .5 * sign)], .07, '#5a5560');
      stroke([al(.56, -.5), al(charge < 0 ? .56 : .1), al(.56, .5)], .02, '#ffe8c9');
      disc(al(.3, -.1), .045, '#7a2ab0');
      shine(al(.3, -.1), .14, 'rgba(190,120,255,.6)');
      if (!(charge < 0)) poly([al(.78, -.05), al(.98, 0), al(.78, .05)], '#d3e2ea');
    },
    rimeheart(al) {
      taper(al(-.85), al(.82), .075, .065, '#2a3a5a');
      // A heart of blue ice held in frozen prongs.
      for (const sign of [-1, 1]) poly([al(.74, .04 * sign), al(.9, .24 * sign), al(1.18, .14 * sign), al(.98, .1 * sign)], '#cfeaff');
      poly([al(.88, 0), al(.98, -.1), al(1.12, 0), al(.98, .1)], '#7ac8ff');
      shine(al(1.0), .3, 'rgba(150,210,255,.6)');
    },
    headsman(al, aim, side, look) {
      taper(al(-.76), al(1.13), .062, .048, '#2a1e22');
      taper(al(-.16), al(.13), .077, .073, '#5a1a1e');
      taper(al(1.02), al(1.19), .085, .08, '#8a8a96');
      // A broad executioner's crescent, notched and stained.
      poly([al(1.1, -.1), al(1.5, -.14), al(1.98, -.3), al(1.86, .08), al(1.56, .28), al(1.2, .18)], '#a6b4be');
      stroke([al(1.2, .18), al(1.56, .28), al(1.86, .08), al(1.98, -.3)], .026, '#ffffff');
      poly([al(1.5, .22), al(1.62, .28), al(1.58, .14)], '#7a1418');
      disc(al(1.4, -.04), .045, ink);
    },
    stormrod(al) {
      taper(al(-.85), al(.8), .07, .06, '#3a3550');
      for (const d of [-.4, 0, .4]) taper(al(d), al(d + .05), .085, .085, '#c0c8e8', false);
      // A copper rod splitting into a forked lightning head.
      stroke([al(.78), al(.98, -.12), al(1.08, .02), al(1.24, -.08)], .05, '#e0a060');
      stroke([al(.98, -.12), al(1.12, -.26)], .035, '#e0a060');
      shine(al(1.16, -.06), .3, 'rgba(200,210,255,.65)');
    },
    harvest(al) {
      taper(al(-.42), al(.5), .075, .065, '#3a2a1e');
      disc(al(-.44), .065, '#c0b090');
      // A long inward-curving falx, bone-pale, with olive leaves at the grip.
      const back = [], edge = [];
      for (let i = 0; i <= 8; i++) {
        const d = .45 + i * .12, bend = -.32 * ((i / 8) ** 2), w = .09 * (1 - i / 10);
        back.push(al(d, bend - w));
        edge.unshift(al(d, bend + w));
      }
      poly([...back, al(1.5, -.36), ...edge], '#d8d0bc');
      stroke(edge.slice().reverse(), .02, '#ffffff');
      for (const sign of [-1, 1]) poly([al(.42, 0), al(.3, .14 * sign), al(.2, .06 * sign)], '#6a8a3a');
    },
    charonsdue(al, aim, side, look, charge) {
      championGear.longbow(al, aim, side, look, charge, false);
      // A silver obol tied at the grip with mooring rope.
      stroke([al(.02, .12), al(-.06, .2), al(-.16, .24)], .026, '#c8b888');
      disc(al(-.18, .26), .055, '#dfe6ea');
      disc(al(-.18, .26), .028, '#8a9aa0', false);
    },
    lanternblade(al, aim, side, look) {
      taper(al(-.39), al(.08), .085, .08, '#3a2a1e');
      disc(al(-.42), .07, '#ffd86a');
      poly([al(.12, -.14), al(1.07, -.17), al(1.74, 0), al(1.07, .17), al(.12, .14)], '#f2e2b0');
      poly([al(.14, 0), al(1.74, 0), al(1.07, .17), al(.14, .14)], '#d0b070', false);
      // A flame of lantern-gold along the fuller.
      stroke([al(.2), al(1.5)], .05, '#ffb030');
      stroke([al(.2), al(1.45)], .022, '#fff2b0');
      poly([al(.06, -.3), al(.18, -.08), al(.18, .08), al(.06, .3), al(.02, .08), al(.02, -.08)], '#ffd86a');
      shine(al(.9), .4, 'rgba(255,200,90,.45)');
    },
    // The hundred (docs/items-100.md).
    flotsam(al, aim, side) {
      // A broken ship's spar, fat at the head and splintered at the end, rope-bound, nail-studded,
      // with weed trailing off it. Laid flat to the camera so the club reads from every side.
      const W = flatAcross(aim, side), at = (d, w) => add(al(d), W.map(v => v * w));
      taper(al(-.18), al(.52), .07, .1, '#6a5a44');
      poly([at(.46, -.07), at(.98, -.12), at(1.03, -.06), at(1.0, -.01), at(1.08, .03), at(1.0, .07), at(1.04, .12), at(.46, .07)], '#7e6646');
      stroke([at(.52, -.035), at(.96, -.07)], .022, '#a88e66');
      for (const d of [.54, .6]) stroke([at(d, -.085), at(d + .02, .085)], .03, '#d2ba8c');
      for (const [d, w] of [[.72, -.06], [.82, .06], [.92, -.06]]) disc(at(d, w), .03, '#cdd2d4');
      stroke([at(.96, .1), at(.88, .2), at(.76, .24), at(.64, .2)], .04, '#4e8a4a');
    },
    spatha(al) {
      taper(al(-.22), al(.08), .08, .08, '#3e3230');
      disc(al(-.25), .06, '#7a8a80');
      poly([al(.12, -.1), al(.9, -.1), al(1.22, 0), al(.9, .1), al(.12, .1)], '#8a9a94');
      // Salt pitting along the blade, and a bite eaten out of the edge.
      for (const [d, w] of [[.3, .04], [.52, -.05], [.74, .03], [.96, -.02]]) disc(al(d, w), .022, '#e8f0ea', false);
      poly([al(.6, .1), al(.68, .04), al(.76, .1)], ink);
      poly([al(.04, -.24), al(.14, -.06), al(.14, .06), al(.04, .24)], '#6a7a72');
    },
    knucklebone(al, aim, side, look, charge) {
      championGear.sling(al, aim, side, look, charge);
      // Bones knotted along the finger loop.
      for (const w of [-.05, .05]) disc(al(-.04, w), .03, '#efe3c6');
    },
    leister(al) {
      taper(al(-.8), al(1.5), .055, .05, '#5a4a36');
      taper(al(1.42), al(1.56), .09, .08, '#6a6250');
      // Three barbed tines, splayed like a fish spear.
      for (const w of [-.17, 0, .17]) {
        stroke([al(1.52, w * .4), al(1.98, w)], .04, '#a8b4ac');
        poly([al(1.84, w), al(1.8, w + .07), al(1.92, w)], '#d8e0d4');
      }
      stroke([al(1.5, -.07), al(1.5, .07)], .03, '#3a2a1a');
    },
    barnacle(al, aim, side) {
      taper(al(-.27), al(.89), .08, .065, '#4a3a2e');
      // A sea-worn block crusted with barnacles: little white cones, each with a dark slit, and weed.
      const W = flatAcross(aim, side), at = (d, w) => add(al(d), W.map(v => v * w));
      poly([at(.74, -.28), at(.86, -.33), at(1.05, -.3), at(1.1, -.04), at(1.08, .26), at(.94, .31), at(.76, .27), at(.72, 0)], '#4e5e5a');
      poly([at(1.03, -.27), at(1.09, -.25), at(1.09, .23), at(1.03, .25)], '#7e8e88', false);
      for (const [d, w, r] of [[.82, -.2, .06], [.97, -.13, .05], [.85, .03, .045], [1.0, .15, .055], [.8, .19, .04]])
        poly([at(d - r, w - r), at(d - r * .45, w + r * .1), at(d - r * .45, w + r * .5), at(d + r * .45, w + r * .5), at(d + r * .45, w + r * .1), at(d + r, w - r)], '#e2d8be', .012);
      stroke([at(.74, .22), at(.66, .32), at(.56, .3)], .035, '#4e7a4a');
    },
    tribune(al) {
      taper(al(-.22), al(.08), .08, .08, '#5a1e22');
      disc(al(-.25), .07, '#e0b050');
      poly([al(.12, -.11), al(.95, -.12), al(1.24, 0), al(.95, .12), al(.12, .11)], '#d6dee4');
      stroke([al(.16), al(1.12)], .03, '#9aa6b0');
      stroke([al(.18, -.07), al(.9, -.08), al(1.18, 0)], .02, '#ffffff');
      poly([al(.04, -.26), al(.15, -.07), al(.15, .07), al(.04, .26), al(0, 0)], '#e0b050');
      disc(al(.08), .045, '#b0302c');
    },
    scourge(al, aim, side, look, charge) {
      flailOf(al, side, charge, '#3a4a4e', '#7a8a88', (tip) => {
        // A drowned man's ball: verdigris-green, spiked, weed-hung.
        const W = flatAcross(aim, side);
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * Math.PI * 2, dir = add(aim.map(v => v * Math.cos(a)), W.map(v => v * Math.sin(a)));
          const n = add(aim.map(v => v * Math.cos(a + 1.57)), W.map(v => v * Math.sin(a + 1.57)));
          poly([add(tip, add(dir.map(v => v * .1), n.map(v => v * .05))), add(tip, dir.map(v => v * .2)), add(tip, add(dir.map(v => v * .1), n.map(v => v * -.05)))], '#a8c8c0');
        }
        disc(tip, .12, '#4a6a66');
        disc(add(tip, [-.03, 0, .03]), .04, '#b0d8d0', false);
        stroke([tip, add(tip, [.02, 0, -.14]), add(tip, [-.03, 0, -.22])], .035, '#4e7a4a');
      });
    },
    pyretongue(al) {
      taper(al(-.85), al(.82), .075, .065, '#3a1e18');
      for (const d of [-.3, .2]) taper(al(d), al(d + .05), .09, .09, '#cf963c', false);
      // A carved tongue of flame curling off the head.
      poly([al(.78, -.08), al(.98, -.16), al(1.12, -.04), al(1.24, -.12), al(1.2, .06), al(.98, .1), al(.8, .08)], '#e0602a');
      poly([al(.88, -.04), al(1.04, -.06), al(1.12, .02), al(.96, .05)], '#ffd070', false);
      shine(al(1.04), .32, 'rgba(255,130,50,.55)');
    },
    huskbreaker(al) {
      taper(al(-.27), al(.89), .085, .065, '#3a2e2a');
      poly([al(.7, -.42), al(.96, -.42), al(1.06, -.1), al(1.06, .1), al(.96, .3), al(.7, .3)], '#4a3e3a');
      // A spike for prying the crust, and cracks that still glow.
      poly([al(.78, -.42), al(.84, -.62), al(.9, -.42)], '#6a5e5a');
      stroke([al(.78, -.2), al(.9, -.04), al(.84, .14)], .03, '#ff8a3a');
      shine(al(.88), .26, 'rgba(255,120,50,.4)');
    },
    kilnaxe(al, aim, side) {
      taper(al(-.22), al(.95), .08, .07, '#5a3a24');
      // A kiln-blackened blade with a freshly ground bright edge and an ember still in the eye.
      // Laid flat to the camera like the base axe, the edge leading toward -side.
      const W = flatAcross(aim, side).map(v => -v), at = (d, w) => add(al(d), W.map(v => v * w));
      taper(al(.8), al(.98), .1, .09, '#2a2228');
      poly([at(.82, .04), at(.7, .2), at(.66, .38), at(.86, .46), at(1.08, .48), at(1.04, .14), at(.96, .04)], '#2a2430');
      stroke([at(.66, .38), at(.86, .46), at(1.08, .48)], .045, '#d6e0ea');
      disc(at(.88, .24), .055, '#ff9a4a', false);
      shine(at(.88, .24), .2, 'rgba(255,140,60,.6)');
      poly([at(.84, -.04), at(.86, -.16), at(.96, -.16), at(.96, -.04)], '#3a3438', .014);
    },
    chainhook(al, aim, side, look, charge) {
      flailOf(al, side, charge, '#3a3434', '#8a8478', (tip) => {
        // A big butcher's hook on the chain's end, its point turned back.
        const W = flatAcross(aim, side), P = (f, w) => add(tip, add(aim.map(v => v * f), W.map(v => v * w)));
        const hook = [P(0, 0), P(.1, 0), P(.22, .03), P(.28, .13), P(.24, .24), P(.13, .27), P(.05, .2)];
        stroke(hook, .1, ink);
        stroke(hook, .055, '#b8b0a2');
        stroke(hook.slice(1, 5), .02, '#f0e8d8');
        poly([P(.08, .23), P(-.02, .13), P(.11, .17)], '#e8e0d0');
        disc(tip, .05, '#8a8478');
      });
    },
    anviltongue(al) {
      taper(al(-.39), al(.08), .085, .08, '#2a2420');
      disc(al(-.42), .07, '#5a5450');
      poly([al(.12, -.18), al(1.0, -.2), al(1.76, -.04), al(1.7, .08), al(1.0, .18), al(.12, .16)], '#5c5458');
      stroke([al(.2, -.15), al(1.0, -.16), al(1.66, -.03)], .022, '#8a8288');
      // Still hot along the edge from the anvil: a white-orange line that glows.
      stroke([al(.18, .12), al(1.0, .14), al(1.7, .06)], .055, '#ff8a3a');
      stroke([al(.24, .125), al(1.0, .14), al(1.6, .07)], .022, '#ffe2a8');
      poly([al(.06, -.32), al(.2, -.1), al(.2, .1), al(.06, .3)], '#3a3438');
      for (const d of [.6, 1.3]) shine(al(d, .12), .3, 'rgba(255,150,60,.45)');
    },
    wisp(al) {
      taper(al(-.22), al(.1), .056, .064, '#2a2a30');
      disc(al(-.24), .06, '#8a8a94');
      taper(al(.11), al(1.59), .06, .01, '#c4c8d4');
      stroke([al(.2), al(1.4)], .014, '#f0f2f8');
      // A cup guard, and a ribbon of smoke curling up off the blade, drawn after the outline so it stays soft.
      disc(al(.1), .13, '#5a5a64');
      disc(al(.07, -.03), .05, '#9a9aa6', false);
      const curl = Array.from({ length: 16 }, (_, i) => add(al(.35 + i * .08, .07 * Math.sin(i * .55)), [0, 0, .05 + i * .02 + .03 * Math.sin(i * .4)]));
      if (!masking) late.push(() => { stroke(curl, .09, 'rgba(200,204,216,.22)'); stroke(curl, .04, 'rgba(232,236,246,.45)'); });
    },
    twinfang(al) {
      taper(al(-.13), al(.19), .11, .09, '#3a2220');
      for (const w of [-.12, .12]) {
        poly([al(.2, w - .05), al(.74, w * 1.4), al(.2, w + .05)], '#c8b8a8');
        stroke([al(.24, w), al(.68, w * 1.35)], .016, '#ffffff');
      }
      disc(al(.17), .05, '#c0302c');
    },
    sootbow(al, aim, side, look, charge) {
      // Soot-black limbs with ember-red tips, and a tuft of black fletching hanging from each.
      championGear.longbow(al, aim, side, look, charge, false, { timber: '#241c20', edge: '#ff7a3a', tip(end, near) {
        const hang = add(near, [0, 0, -.2]);
        const off = (x, z) => aboveSand([hang[0] + x, hang[1], hang[2] + z]);
        stroke([near, off(0, 0)], .03, '#6a5a50');
        poly([off(0, 0), off(-.05, -.06), off(0, -.18), off(.05, -.06)], '#1a1418', .014);
        disc(end, .04, '#ff9a4a', false);
        shine(end, .18, 'rgba(255,120,50,.75)');
      } });
    },
    cindersling(al, aim, side, look, charge) {
      championGear.sling(al, aim, side, look, charge);
      shine(al(0), .16, 'rgba(255,130,50,.5)');
      disc(al(.02), .03, '#ff8a3a', false);
    },
    keening(al) {
      taper(al(-.7), al(.85), .06, .05, '#e8e2d4');
      for (const d of [-.4, -.1, .2, .5]) stroke([al(d, -.05), al(d + .03, .05)], .02, '#3a3430');
      // A pale birch wand ending in an open mouth of lace.
      poly([al(.82, -.08), al(1.06, -.2), al(1.16, 0), al(1.06, .2), al(.82, .08)], 'rgba(230,236,248,.85)');
      disc(al(1.02), .05, '#0d0810');
      shine(al(1.02), .3, 'rgba(200,225,255,.55)');
    },
    wintergrove(al) {
      taper(al(-.82), al(1.28), .07, .06, '#7a8a8a');
      for (const d of [-.4, .2, .8]) stroke([al(d, .03), al(d + .14, .12)], .03, '#d8eef4');
      poly([al(1.18, -.04), al(1.3, -.17), al(1.86, 0), al(1.3, .17), al(1.18, .04)], '#cfeaff');
      stroke([al(1.3, -.1), al(1.78, 0)], .024, '#ffffff');
      shine(al(1.5), .26, 'rgba(160,215,255,.45)');
    },
    hoarfrost(al, aim, side, look, charge) {
      const ch = typeof charge === 'number' ? Math.max(0, charge) : 0;
      taper(al(-.2), al(.6), .1, .085, '#e4ecf0');
      const limbs = [al(.3, -.6), al(.5, -.5), al(.6, -.26), al(.48, 0), al(.6, .26), al(.5, .5), al(.3, .6)];
      stroke(limbs, .11, ink);
      stroke(limbs, .066, '#dfe8ee');
      for (const w of [-.5, -.3, .3, .5]) poly([al(.5, w), al(.62, w * 1.08), al(.52, w * 1.14)], '#a8d8f8');
      stroke([limbs[0], al(.3 - ch * .3), limbs[6]], .022, '#f4fbff');
      if (!(charge < 0)) stroke([al(.3 - ch * .3), al(.84)], .035, '#9ac8e8');
      if (!(charge < 0)) poly([al(.8, -.06), al(.98, 0), al(.8, .06)], '#cfeaff');
    },
    mattock(al) {
      taper(al(-.27), al(.96), .08, .065, '#4a3a2a');
      // A grave mattock: a broad adze blade one side, a pick the other.
      poly([al(.84, -.08), al(.8, -.48), al(.98, -.54), al(.96, -.08)], '#7a7a80');
      stroke([al(.82, -.5), al(.98, -.54)], .03, '#d0d4d8');
      poly([al(.84, .08), al(.92, .5), al(.96, .08)], '#6a6a70');
      disc(al(.9, 0), .07, '#3a3a40');
      stroke([al(.5, .02), al(.7, .04)], .03, '#5a4a32');
    },
    lychgate(al) {
      taper(al(-.39), al(.08), .085, .08, '#2a2a24');
      disc(al(-.42), .07, '#8a9a7a');
      poly([al(.12, -.15), al(1.07, -.17), al(1.74, 0), al(1.07, .17), al(.12, .15)], '#b8c0b4');
      stroke([al(.2), al(1.5)], .04, '#6a7a6a');
      // A gate's iron cross for a guard, and a green grave-light along the fuller.
      poly([al(.04, -.34), al(.16, -.34), al(.16, .34), al(.04, .34)], '#4a4a44');
      for (const w of [-.24, 0, .24]) disc(al(.1, w), .03, '#9aa090', false);
      shine(al(.9), .32, 'rgba(170,255,190,.35)');
    },
    turnkey(al, aim, side, look, charge) {
      flailOf(al, side, charge, '#3a3030', '#8a8070', (tip) => {
        // The turnkey's iron ring, three heavy keys swinging from it.
        const W = flatAcross(aim, side), P = (f, w) => add(tip, add(aim.map(v => v * f), W.map(v => v * w)));
        const ring = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return P(.11 * Math.cos(a), .11 * Math.sin(a)); });
        stroke(ring, .07, ink);
        stroke(ring, .04, '#9a8e78');
        for (const [a, len] of [[-.9, .2], [0, .24], [.9, .18]]) {
          const top = P(.11 * Math.cos(a + Math.PI), .11 * Math.sin(a + Math.PI)), end = add(top, [Math.sin(a) * .05, 0, -len]);
          end[2] = aboveSand(end)[2];
          stroke([top, end], .06, ink);
          stroke([top, end], .032, '#d0a850');
          poly([add(end, [-.01, 0, .04]), add(end, [.06, 0, .04]), add(end, [.06, 0, 0]), add(end, [-.01, 0, 0])], '#d0a850', .012);
          disc(top, .035, '#e0c070', .01);
        }
      });
    },
    shackle(al, aim, side, look, charge) {
      taper(al(-.22), al(.82), .1, .08, '#3a3630');
      for (const sign of [-1, 1]) stroke([al(.66, 0), al(.7, .24 * sign), al(.56, .5 * sign)], .07, '#6a6458');
      stroke([al(.56, -.5), al(charge < 0 ? .56 : .1), al(.56, .5)], .02, '#e8dcc0');
      if (!(charge < 0)) poly([al(.78, -.05), al(.98, 0), al(.78, .05)], '#b8c0c4');
      // A short chain and an open cuff hanging under the stock.
      stroke([al(.3, .1), al(.22, .2), al(.12, .26)], .025, '#8a8478');
      disc(al(.06, .3), .07, '#6a6458');
      disc(al(.06, .3), .04, ink, false);
    },
    thunderhead(al) {
      taper(al(-.85), al(.8), .07, .06, '#2a2a30');
      // A black olive staff with a cloud of storm about the head.
      for (const [d, w, r] of [[.9, -.1, .12], [1.04, .06, .14], [.92, .14, .1], [1.12, -.08, .1]]) disc(al(d, w), r, '#5a6070');
      stroke([al(.94, -.02), al(1.02, .06), al(.98, .14), al(1.08, .2)], .03, '#e8f0ff');
      shine(al(1.0), .36, 'rgba(200,215,255,.6)');
    },
    squall(al, aim, side, look, charge) {
      // Storm-grey limbs edged in pale blue, a wind-ribbon streaming back from each tip.
      championGear.longbow(al, aim, side, look, charge, false, { timber: '#566276', edge: '#cfe0f4', tip(end, near, sign) {
        const back = aim.map(v => -v);
        const ribbon = [end, add(add(end, back.map(v => v * .14)), [0, 0, .05 * sign]), add(add(end, back.map(v => v * .3)), [0, 0, -.02]), add(add(end, back.map(v => v * .44)), [0, 0, .04 * sign])].map(aboveSand);
        stroke(ribbon, .07, ink);
        stroke(ribbon, .04, '#a8c4e8');
        shine(end, .12, 'rgba(200,220,255,.55)');
      } });
    },
    gleaner(al) {
      taper(al(-.13), al(.19), .1, .09, '#5a4a2a');
      // A small hooked sickle, curved inward like a new moon.
      const back = [], edge = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6, d = .2 + t * .52, bend = -.34 * t * t; back.push(al(d, bend - .05 * (1 - t))); edge.unshift(al(d, bend + .05 * (1 - t))); }
      poly([...back, al(.7, -.42), ...edge], '#d8d4c4');
      stroke(edge.slice().reverse(), .016, '#ffffff');
      stroke([al(-.1, .02), al(.16, .03)], .02, '#c0a050');
    },
    orchard(al) {
      taper(al(-.76), al(1.13), .062, .05, '#5a4a30');
      taper(al(1.02), al(1.19), .085, .08, '#6a8a3a');
      poly([al(1.1, -.06), al(1.6, -.1), al(1.96, -.32), al(1.86, .06), al(1.5, .2), al(1.16, .14)], '#c8ccc0');
      stroke([al(1.16, .14), al(1.5, .2), al(1.86, .06), al(1.96, -.32)], .024, '#ffffff');
      for (const sign of [-1, 1]) poly([al(1.0, 0), al(.88, .14 * sign), al(.8, .05 * sign)], '#6a8a3a');
    },
    sanddrinker(al) {
      taper(al(-.22), al(.08), .08, .08, '#4a2a1a');
      disc(al(-.25), .07, '#ffd86a');
      poly([al(.12, -.12), al(.8, -.13), al(1.22, 0), al(.8, .13), al(.12, .12)], '#d8c8a0');
      // Sand still caught in the grain, and a dark stain that never washes out.
      for (const [d, w] of [[.3, -.05], [.46, .06], [.62, -.03], [.84, .04], [1.0, -.01]]) disc(al(d, w), .018, '#a88a50', false);
      poly([al(.7, .02), al(1.0, .06), al(1.2, 0), al(.9, .12)], '#7a2018', false);
      poly([al(.04, -.26), al(.15, -.07), al(.15, .07), al(.04, .26)], '#ffd86a');
      shine(al(.6), .3, 'rgba(255,215,120,.35)');
    },
    dawnstring(al, aim, side, look, charge) {
      const ch = typeof charge === 'number' ? Math.max(0, charge) : 0;
      taper(al(-.2), al(.6), .1, .085, '#7a4a24');
      const limbs = [al(.3, -.6), al(.52, -.48), al(.62, -.24), al(.5, 0), al(.62, .24), al(.52, .48), al(.3, .6)];
      stroke(limbs, .12, ink);
      stroke(limbs, .07, '#e0b050');
      for (const w of [-.36, .36]) disc(al(.6, w), .035, '#fff2b0');
      // A string of morning light.
      stroke([limbs[0], al(.3 - ch * .3), limbs[6]], .03, '#fff6c8');
      shine(al(.3 - ch * .3), .2, 'rgba(255,230,150,.55)');
      if (!(charge < 0)) stroke([al(.3 - ch * .3), al(.84)], .035, '#d8a848');
      if (!(charge < 0)) poly([al(.8, -.06), al(.98, 0), al(.8, .06)], '#ffe8a0');
    },
    brokenstair(al) {
      taper(al(-.4), al(1.0), .08, .07, '#4a3a2a');
      // A block of pale marble stair, broken on one face, steps still cut into it.
      poly([al(.92, -.34), al(1.42, -.34), al(1.42, .3), al(1.2, .3), al(1.2, .1), al(1.04, .1), al(1.04, -.1), al(.92, -.1)], '#e4dccc');
      stroke([al(.92, -.1), al(1.04, -.1), al(1.04, .1), al(1.2, .1), al(1.2, .3)], .03, '#a89a88');
      poly([al(1.3, -.34), al(1.42, -.2), al(1.42, -.34)], '#b8ae9e');
      shine(al(1.2, -.1), .36, 'rgba(255,230,170,.4)');
    }
  };

  // Where the hand holds the repeating bow's lever: 0 lies along the top, 1 is pulled up and back.
  function leverEnd(hand, aim, side, lever) {
    const up = upOf(aim, side), size = Math.hypot(...aim), angle = .2 + 1.15 * lever;
    return hand.map((v, i) => v + aim[i] * (.56 - .52 * Math.cos(angle)) + up[i] * size * (.14 + .52 * Math.sin(angle)));
  }

  // The repeating bow's magazine on top of the stock and the lever hinged at its front.
  function repeaterLever(hand, aim, side, lever) {
    const up = upOf(aim, side), size = Math.hypot(...aim);
    const at = (d, h) => hand.map((v, i) => v + aim[i] * d + up[i] * size * h);
    poly([at(.16, .04), at(.56, .04), at(.54, .22), at(.18, .22)], '#8a5a34');
    stroke([at(.18, .2), at(.54, .2)], .035, metal.gold);
    const end = leverEnd(hand, aim, side, lever);
    stroke([at(.56, .14), end], .11, ink);
    stroke([at(.56, .14), end], .06, '#b9c7d0');
    disc(end, .06, metal.gold);
    disc(at(.56, .14), .045, metal.iron);
  }

  // A bolt or arrow carried in the free hand, pointing along dir.
  function carried(at, dir, long) {
    const size = Math.hypot(...dir) || 1, u = dir.map(v => v / size * SIZE);
    const to = d => at.map((v, i) => v + u[i] * d);
    const tail = to(-.14 - long), tip = to(.34);
    stroke([tail, tip], .09, ink);
    stroke([tail, tip], .045, '#ead3a6');
    const W = flatAcross(u, [-u[1], u[0], 0]);
    poly([add(to(.31), W.map(v => v * .075)), to(.47), add(to(.31), W.map(v => -v * .075))], metal.edge);
    poly([add(tail, W.map(v => v * .07)), to(-long), add(tail, W.map(v => -v * .07))], '#c83b3b', .012);
  }

  // What the hands add to a weapon during a shot: a bolt or arrow on its way back and, on a
  // repeating bow, the magazine and lever, whatever its stock.
  function weapon(kind, hand, aim, side, look, charge, tier = 1, model) {
    const worked = charge?.lever !== undefined ? charge : null;
    heldWeapon(kind, hand, aim, side, look, worked ? worked.charge : charge, tier, model);
    if (kind === 'bow') repeaterLever(hand, aim, side, worked?.lever ?? 0);
    if (worked?.ammo) carried(worked.ammo, aim, 0);
    const nocking = charge?.charge?.ammo ? charge.charge : null;
    if (nocking) carried(nocking.ammo, nocking.up, .24);
  }

  function heldWeapon(kind, hand, aim, side, look, charge, tier, model) {
    const al = (d, w = 0) => hand.map((v, i) => v + aim[i] * d + side[i] * w);
    if (model && Object.hasOwn(questGear, model)) return questGear[model](al, aim, side, look, charge);
    if (championGear[kind]) return championGear[kind](al, aim, side, look, charge, tier >= 4);
    if (kind === 'sword' || kind === 'greatsword') {
      const big = kind === 'greatsword';
      const long = big ? 1.72 : 1.18, w = big ? .17 : .115;
      taper(al(big ? -.39 : -.22), al(.08), .08, .08, metal.wood);
      disc(al(big ? -.42 : -.25), .065, metal.gold);
      poly([al(.12, -w * .8), al(long * .62, -w), al(long, 0), al(long * .62, w), al(.12, w * .8)], metal.steel);
      poly([al(.14, 0), al(long, 0), al(long * .62, w), al(.14, w * .8)], metal.iron, false);
      stroke([al(.18, -w * .5), al(long * .68, -w * .62), al(long * .93, 0)], .028, metal.edge);
      poly([al(.06, -.27), al(.17, -.07), al(.17, .07), al(.06, .27), al(.02, .07), al(.02, -.07)], metal.gold);
      disc(al(.1), .05, look.light);
    } else if (kind === 'spear') {
      taper(al(-.82), al(1.3), .075, .065, metal.wood);
      poly([al(1.18, -.04), al(1.3, -.19), al(1.85, 0), al(1.3, .19), al(1.18, .04)], metal.steel);
      stroke([al(1.3, -.12), al(1.76, 0)], .025, metal.edge);
      taper(al(1.08), al(1.22), .13, .1, metal.gold);
      poly([al(1.08, .02), al(.7, .3), al(.82, .08), al(.62, .12), al(1.0, -.02)], look.main);
    } else if (kind === 'mace') {
      taper(al(-.18), al(.76), .085, .08, metal.wood);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047;
        poly([al(.88 + Math.cos(a - .35) * .16, Math.sin(a - .35) * .16), al(.88 + Math.cos(a) * .34, Math.sin(a) * .34),
          al(.88 + Math.cos(a + .35) * .16, Math.sin(a + .35) * .16)], metal.steel);
      }
      disc(al(.88), .2, metal.iron);
      disc(al(.9, -.04), .08, metal.steel, false);
    } else if (kind === 'staff') {
      taper(al(-.85), al(.85), .08, .07, '#3b2350');
      poly([al(.74, -.05), al(.86, -.28), al(1.14, -.2), al(.98, -.13), al(.9, -.02)], metal.gold);
      poly([al(.74, .05), al(.86, .28), al(1.14, .2), al(.98, .13), al(.9, .02)], metal.gold);
      const gem = al(1.02);
      shine(gem, .42 + charge * .55, `rgba(${look.glow},${.55 + charge * .45})`);
      disc(gem, .11 + charge * .08, look.light);
      disc(al(1.05, -.03), .05 + charge * .04, '#ffffff', false);
    } else {
      taper(al(-.2), al(.6), .12, .09, metal.wood);
      const wing = kind === 'bow' ? '#79d49a' : metal.iron;
      poly([al(.3, -.58), al(.55, -.34), al(.66, 0), al(.55, .34), al(.3, .58), al(.46, .3), al(.52, 0), al(.46, -.3)], wing);
      const nock = al(charge < 0 ? .3 : .3 - charge * .32);
      stroke([al(.3, -.58), nock, al(.3, .58)], .022, '#fff4d6');
      // A negative charge is a shot just loosed: nothing lies in the groove.
      if (!(charge < 0)) {
        stroke([nock, al(.84)], .04, metal.wood);
        poly([al(.8, -.07), al(1.0, 0), al(.8, .07)], metal.steel);
      }
      if (charge > .5) shine(al(.9), .3, `rgba(${look.glow},.8)`);
      disc(al(.5), .06, metal.gold);
    }
  }

  function offhand(r, spec, look, facing, championColors) {
    const { handL } = r.j;
    if (spec.shield === 'codex') {
      // The book rests on the open palm. Both leaves slope down from their outer edges to the binding.
      const pt = (u, v, h = 0) => add(handL, r.vector(v * .26, u * .34, .09 + Math.abs(u) * .12 + v * .12 + h));
      for (const side of [-1, 1]) {
        poly([pt(0,-1.12,-.045),pt(side * 1.1,-1.12,-.045),pt(side * 1.1,1.12,-.045),pt(0,1.12,-.045)], '#673d79');
        poly([pt(0,-.96),pt(side,-.96),pt(side,.96),pt(0,.96)], side < 0 ? '#e5c28c' : '#fff0bd');
        for (const v of [-.53, -.16, .21, .56]) fine([pt(side * .18,v),pt(side * .76,v)], '#927055', .018);
      }
      fine([pt(.26,.12,.02),pt(.53,.55,.02),pt(.81,.12,.02),pt(.53,-.30,.02),pt(.26,.12,.02)], '#188b88', .043);
      fine([pt(0,-.66),pt(0,-1.18),pt(.15,-1.34,-.16)], '#b1334f', .045);
    } else if (spec.shield === 'kite') {
      kite(r, spec);
    } else if (spec.shield === 'scutum' || spec.shield === 'tower') {
      scutum(r, spec, look, facing, championColors ?? champ.murmillo);
    } else shield(r, spec, look, facing);
  }

  // How squarely a face looks into the high camera: 0 edge-on, negative from behind.
  const towardCamera = n => (n[1] * Z + n[2] * K) / (Math.hypot(...n) || 1);

  // The outline around a set of points as the camera sees them: the body of a solid from any side.
  function hull(points, color) {
    const flat = points.map(v => [px(v), py(v), v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = list => list.reduce((out, p) => {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
      return out;
    }, []).slice(0, -1);
    poly([...half(flat), ...half(flat.reverse())].map(p => p[2]), color);
  }

  // Round shields and bucklers: a thick rim, a domed face and the boss at its crown.
  function shield(r, spec, look, facing) {
    const { j, vector } = r;
    const info = shields[spec.shield];
    const wide = info.radius * 1.08, tall = wide;
    // u runs across and v up, both as shares of the radius.
    const at = (forward, u, v) => add(j.handL, vector(forward, u * wide, v * tall));
    const ring = (scale, forward) => Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * Math.PI * 2;
      return at(forward, Math.cos(a) * scale, Math.sin(a) * scale);
    });
    const back = .02, rim = .12, crown = .23;
    // The dome's profile from the rim to the crown: [share of the radius, how far forward].
    const profile = [[.84, rim], [.66, .18], [.42, .215], [0, crown]];
    const bulge = rho => {
      for (let i = 1; i < profile.length; i++) {
        const [outer, low] = profile[i - 1], [inner, high] = profile[i];
        if (rho >= inner) return mix(low, high, Math.min(1, (outer - rho) / (outer - inner)));
      }
      return crown;
    };
    const onFace = (u, v) => at(bulge(Math.hypot(u, v)) + .006, u, v);
    const toward = towardCamera(vector(1, 0, 0));
    const front = r.p.fall > .5 || toward > -.05;
    const round = spec.shield === 'round';
    const dome = () => hull([...profile.slice(0, -1).flatMap(([scale, forward]) => ring(scale, forward)), at(crown, 0, 0)],
      round ? '#4c2f2a' : look.main);
    const boss = () => disc(at(crown + .015, 0, 0), info.radius * .22, metal.gold);
    const board = () => hull([...ring(1.05, back), ...ring(1.05, rim)], metal.goldDeep);
    if (front) {
      board();
      poly(ring(1.05, rim), metal.gold);
      dome();
      // Flat decoration closes up into stray lines as the face turns edge-on, so it is left off there.
      if (toward > .4) {
        if (round) {
          for (const u of [-.54, -.27, .27, .54]) {
            const reach = Math.sqrt(.75 ** 2 - u ** 2) * .94;
            fine(Array.from({ length: 7 }, (_, i) => onFace(u, (i / 3 - 1) * reach)), '#261a1a', .015);
          }
        } else poly([onFace(0, .6), onFace(.22, 0), onFace(0, -.6), onFace(-.22, 0)], metal.gold);
      }
      boss();
    } else {
      // From behind only what reaches past the rim of the dome and boss shows.
      dome();
      boss();
      board();
      poly(ring(1.05, back), metal.gold);
      poly(ring(.84, back), '#4c2f2a');
    }
    for (let i = 0; i < spec.cracks; i++) {
      const side = i % 2 ? 1 : -1;
      const line = [[0, 0], [side * .35, .3], [side * .8, i > 1 ? -.6 : .55]];
      stroke(line.map(([u, v]) => front ? onFace(u, v) : at(back - .01, u, v)), .03, ink);
    }
  }

  // The kite shield: a thick rim and a face that swells to a ridge, turned a little off the body.
  function kite(r, spec) {
    const { handL } = r.j;
    const pt = (u, v, k = 1, depth = 0) => add(handL, r.vector(.12 + u * k * .16 + depth, u * k * .43, v * k * .66));
    const outline = [[0,1], [.68,.91], [1,.60], [.87,-.05], [.43,-.73], [0,-1.24], [-.43,-.73], [-.87,-.05], [-1,.60], [-.68,.91]];
    const edge = (k, depth) => outline.map(([u, v]) => pt(u, v, k, depth));
    const back = -.04, rim = .06, ridge = .14;
    const toward = towardCamera(r.vector(.43, -.16, 0));
    const front = r.p.fall > .5 || toward > -.05;
    const dome = () => hull([...edge(.9, rim), ...edge(.55, .115), pt(0, .66, 1, ridge), pt(0, -.8, 1, ridge)], '#9a303e');
    const boss = () => disc(pt(0, .20, 1, ridge + .02), .079, '#f5d894');
    const board = () => hull([...edge(1, back), ...edge(1, rim)], metal.goldDeep);
    if (front) {
      board();
      poly(edge(1, rim), '#e3b65f');
      dome();
      if (toward > .4) poly([pt(0, .84, 1, rim + .02), pt(.16, .18, 1, ridge), pt(0, -1.0, 1, rim + .02), pt(-.13, .18, 1, ridge)], '#ffcc76');
      boss();
    } else {
      dome();
      boss();
      board();
      poly(edge(1, back), '#e3b65f');
      poly(edge(.9, back), '#643e31');
      // The grip stands off the back, where the fist closes on it.
      taper(pt(-.5, 0, 1, -.09), pt(.5, 0, 1, -.09), .063, .063, '#352522');
    }
    for (let i = 0; i < spec.cracks; i++) {
      const line = [[i*.23-.5,.7], [i*.23-.35,.4], [i*.23-.45,.11]];
      fine(line.map(([u, v]) => pt(u, v, 1, front ? mix(ridge, rim, Math.min(1, Math.abs(u) / .9)) + .006 : back - .01)), ink, .029);
    }
  }

  // ---- Heads of the shared body ----
  // A head is a solid that has to read from every side. Offsets are (forward, right, up) from its
  // centre in world units, turned with the body and its fall. A patch of it is named by its angle round
  // the head (0 the nose, positive the right side) and its height, both in degrees.
  const SKULL = .215, RAD = Math.PI / 180;
  function headFrame(r, facing, skull = SKULL) {
    const { j, p } = r;
    const turn = (forward, right, up) => helmetNormal(facing, p.fall, forward, right, up);
    const at = (forward, right, up) => add(j.head, turn(forward, right, up));
    const normal = (round, height) => turn(Math.cos(height * RAD) * Math.cos(round * RAD),
      Math.cos(height * RAD) * Math.sin(round * RAD), Math.sin(height * RAD));
    const on = (round, height, out = skull) => add(j.head, normal(round, height).map(v => v * out));
    // How squarely a patch, or a way out from the centre, faces the camera; negative when turned away.
    const seen = (round, height) => dot(normal(round, height), CAM);
    const toward = (forward, right, up) => dot(turn(forward, right, up), CAM);
    // A point turned away is drawn out to the edge of the head, so a shape laid over it stops there.
    const rim = (round, height, out) => {
      const n = normal(round, height), d = dot(n, CAM);
      return add(j.head, (d < 0 ? unit(sub(n, CAM.map(v => v * d))) : n).map(v => v * out));
    };
    // A shape laid on the head, through [round, height] corners. Only the near part of it shows, and
    // none of it once its middle is well round the back.
    const patch = (corners, color, out = skull, line = false) => {
      const points = corners.flatMap(([round, height], i) => {
        const [nextRound, nextHeight] = corners[(i + 1) % corners.length];
        return [0, .25, .5, .75].map(k => [mix(round, nextRound, k), mix(height, nextHeight, k)]);
      });
      const middle = [0, 1].map(i => points.reduce((sum, point) => sum + point[i], 0) / points.length);
      if (seen(...middle) > -.25) poly(points.map(([round, height]) => rim(round, height, out)), color, line);
    };
    // A line over the head through [round, height] points, broken where it passes out of sight.
    const trace = (points, width, color, out = skull, least = .08) => {
      let run = [];
      const flush = () => { if (run.length > 1) stroke(run, width, color); run = []; };
      points.slice(1).forEach(([round, height], i) => {
        const [fromRound, fromHeight] = points[i];
        for (let k = i ? 1 : 0; k <= 4; k++) {
          const at = [mix(fromRound, round, k / 4), mix(fromHeight, height, k / 4)];
          if (seen(...at) > least) run.push(on(...at, out)); else flush();
        }
      });
      flush();
    };
    // Hair, or a pelt, from its hairline to the crown, filled in one go from small patches.
    const cap = (hairline, out, color) => {
      const reach = typeof out === 'function' ? out : () => out;
      g.beginPath();
      for (let i = 0; i < 32; i++) {
        const left = i * 11.25 - 180, right = left + 11.25, low = hairline(left), high = hairline(right);
        for (let k = 0; k < 6; k++) {
          const up = (from, n) => from + (90 - from) * n / 6;
          if (seen(left + 5.625, up((low + high) / 2, k + .5)) < -.08) continue;
          const patch = [[left, up(low, k)], [right, up(high, k)], [right, up(high, k + 1)], [left, up(low, k + 1)]]
            .map(([round, height]) => on(round, height, reach(round, height))).map(v => [px(v), py(v)]);
          // Wound one way, so patches that overlap at the edge of the head never cancel.
          if (patch.reduce((sum, [x, y], n) => sum + x * patch[(n + 1) % 4][1] - patch[(n + 1) % 4][0] * y, 0) < 0) patch.reverse();
          patch.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x, y));
          g.closePath();
        }
      }
      g.fillStyle = color;
      g.fill();
    };
    // A hairline running from its height at the brow, past the ears, to the nape.
    const hairline = (brow, ears, nape) => round => {
      const u = Math.cos(round * RAD);
      return u > 0 ? mix(ears, brow, u ** 1.5) : mix(ears, nape, -u);
    };
    return { at, turn, on, seen, toward, patch, trace, cap, hairline };
  }

  // Side-on a face turns this many degrees toward the camera, out of at most `most`, so it isn't lost
  // on the edge of the head.
  const faceTurn = (r, facing, most) => most * Math.cos(facing) * (1 - r.p.fall);

  // Both eyes sit on the curve of the face. Turned more than 60 degrees from the camera only the near
  // one is left, and its glow shrinks with it.
  function headEyes(h, r, facing, look, out = SKULL, height = 2, turned = faceTurn(r, facing, 16)) {
    if (r.p.fall > .5) return;
    const near = Math.cos(facing) < 0 ? -1 : 1;
    for (const side of Math.sin(facing) < .5 ? [near] : [-1, 1]) {
      const round = turned + side * 24, seen = h.seen(round, height);
      if (seen < .15) continue;
      const size = Math.min(1, .45 + seen * .75);
      shine(h.on(round, height, out), .095 * size, `rgba(${look.glow},.9)`);
      taper(h.on(turned + side * 15, height - 2, out), h.on(turned + side * 34, height + 5, out), .056 * size, .034 * size, look.eye, false);
    }
  }

  // Horns, ears, feathers: the far one first and in a darker tone. draw() places its points with
  // at(forward, right, up), `right` counted toward its own side. Side-on the two stand up more, spread
  // less and part fore and aft by `shift`, so two of them read as two.
  function headPair(h, facing, draw) {
    const turn = Math.abs(Math.cos(facing)), near = Math.cos(facing) < 0 ? -1 : 1;
    for (const side of [-near, near]) {
      const at = (forward, right, up) => h.at(forward, side * right * (1 - .36 * turn), up + .12 * turn * clamp01((up - .2) / .3));
      draw(at, (side === near ? -.1 : .1) * turn, side !== near, side);
    }
  }

  // A hood all round the head, its point trailing behind and its cloth down the back, with the face in
  // an opening at the front.
  function headHood(h, r, facing, look, { cloth, lining, trim, face }) {
    const { j, p } = r;
    const sway = p.sway, size = .25;
    // Side-on the face turns a little to the camera and pushes out, or the hood would swallow it.
    const turned = faceTurn(r, facing, 24), jut = .03 * Math.abs(Math.cos(facing)) * (1 - p.fall);
    const round = corners => corners.map(([a, height]) => [a + turned, height]);
    const behind = h.toward(-1, 0, 0) < .05;
    // Seen from behind, the cloth lies over the head, so only its hanging edges are inked.
    const drape = () => {
      taper(h.at(-.12, 0, .13), h.at(-.4 - sway * .16, 0, -.02), .26, .02, cloth, behind);
      const edge = [h.on(105, 8, size), h.at(-.22 - sway * .1, .29, -.25), h.at(-.33 - sway * .18, 0, -.37),
        h.at(-.22 - sway * .1, -.29, -.25), h.on(-105, 8, size)];
      poly([h.on(-180, 45, size), ...edge], cloth, behind);
      if (!behind) stroke(edge, .028, ink);
      stroke(edge.slice(1, 4), .03, trim);
    };
    if (behind) drape();
    disc(j.head, size, cloth);
    if (!behind) {
      drape();
      h.trace([[180, 75], [180, -5]], .028, trim, size + .01);
    }
    const opening = round([[0, 36], [38, 30], [66, 10], [62, -20], [36, -42], [0, -48], [-36, -42], [-62, -20], [-66, 10], [-38, 30]]);
    h.patch(opening, lining, size + .004);
    if (h.seen(turned, 0) > -.3) {
      h.patch(round([[0, 18], [28, 13], [46, -6], [26, -32], [0, -40], [-26, -32], [-46, -6], [-28, 13]]), face, size + .008 + jut, .012);
      // The nose stands out of the shadow, and gives the profile a face.
      poly([h.on(turned, 8, size + jut - .01), h.on(turned, -10, size + jut + .036), h.on(turned, -16, size + jut - .01)], face, .014);
      h.trace(round([[-15, -27], [0, -29], [15, -27]]), .02, ink, size + jut + .012);
    }
    h.trace([...opening, opening[0]], .036, trim, size + .014, .02);
    // The peak of the hood over the brow, inked only along its lip.
    if (h.seen(0, 20) > -.3) {
      const lip = [h.on(-62, 22, size), h.at(.28, -.11, .16), h.at(.31, 0, .17), h.at(.28, .11, .16), h.on(62, 22, size)];
      poly([...lip, h.on(34, 48, size), h.on(0, 56, size), h.on(-34, 48, size)], cloth, false);
      stroke(lip, .028, ink);
    }
    headEyes(h, r, facing, look, size + jut + .012, 1, turned);
  }

  // A closed iron helm: a round bowl, a slot to see through and a flared neck guard. A low comb tops it
  // where no crest or horns will.
  function headHelm(h, r, facing, look, crest) {
    const { j } = r;
    const size = .232;
    const guard = near => {
      const rounds = [100, 120, 140, 160, 180, 200, 220, 240, 260]
        .filter(round => !near || h.seen(round, 0) > -.15);
      if (rounds.length < 2) return;
      const lip = round => h.at(Math.cos(round * RAD) * .31, Math.sin(round * RAD) * .29, -.17);
      poly([...rounds.map(round => h.on(round, -12, size)), ...rounds.map(lip).reverse()], metal.dark);
      stroke(rounds.map(lip), .022, metal.gold);
    };
    guard(false);
    disc(j.head, size, metal.iron);
    disc(add(j.head, [-.075, -.02, .1]), .095, '#a9bccb', false);
    h.patch([[-64, 18], [0, 20], [64, 18], [50, -46], [0, -60], [-50, -46]], metal.steel, size + .012, .016);
    h.patch([[-54, 11], [0, 11], [54, 11], [52, -10], [10, -9], [8, -44], [-8, -44], [-10, -9], [-52, -10]], '#1a1220', size + .016);
    h.trace([[-105, 17], [-55, 21], [0, 20], [55, 21], [105, 17]], .048, metal.gold, size + .016, 0);
    guard(true);
    if (crest) {
      const comb = (radius, from) => Array.from({ length: 9 }, (_, i) => {
        const a = mix(from, 165, i / 8) * RAD;
        return h.at(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      });
      poly([...comb(size + .13, 45), ...comb(size - .015, 36).reverse()], look.main);
      stroke(comb(size + .085, 58), .032, look.light);
    }
    headEyes(h, r, facing, look, size + .022, 1);
  }

  // A bare head with windblown hair: locks swept back, and a tail that reaches down to the back.
  function headBare(h, r, facing, look, locks) {
    const { j, p } = r;
    const wind = .1 + p.sway * .45;
    const behind = h.toward(-1, 0, 0) < .05;
    // The hair behind: one ragged fall from the back of the head to between the shoulders.
    const tail = () => {
      poly([h.on(-148, 4, .2), h.on(180, 28, .21), h.on(148, 4, .2), h.at(-.23 - wind * .25, .1, -.2),
        h.at(-.24 - wind * .3, .045, -.14), h.at(-.27 - wind * .35, 0, -.3), h.at(-.24 - wind * .3, -.045, -.16),
        h.at(-.23 - wind * .25, -.1, -.24), h.at(-.18 - wind * .2, -.12, -.11)], look.hair);
      for (const [right, drop] of [[-.05, -.2], [.035, -.23]]) {
        stroke([h.at(-.2, right * .6, .02), h.at(-.23 - wind * .2, right, -.09), h.at(-.25 - wind * .3, right * 1.1, drop)], .018, 'rgba(70,35,45,.45)');
      }
    };
    // Broad locks that lift off the skull and sweep back.
    const strands = !locks ? [] : [[-115, 18, -.27, -.23, .07], [115, 18, -.27, .23, .07], [-160, 46, -.33, -.08, .17],
      [160, 46, -.33, .08, .17], [30, 70, -.14, .08, .31]];
    const lock = ([round, height, forward, right, up]) => poly([h.on(round - 34, height + 10, .2),
      h.at(forward - wind * .16, right, up), h.on(round + 34, height - 10, .2)], look.hair);
    const hidden = ([round, height]) => h.seen(round, height) < 0;
    strands.filter(hidden).forEach(lock);
    if (locks && behind) tail();
    disc(j.head, SKULL, look.skin);
    strands.filter(strand => !hidden(strand)).forEach(lock);
    h.cap(h.hairline(42, 8, -34), SKULL + .016, look.hair);
    if (locks && !behind) tail();
    if (h.seen(0, 0) > -.3) {
      // Nose and chin break the round of the skull, so the profile has a front.
      poly([h.on(0, -30, .2), h.on(0, -46, SKULL + .022), h.on(0, -68, .2)], look.skin, .016);
      poly([h.on(0, 10, .2), h.on(0, -10, SKULL + .048), h.on(0, -16, .2)], look.skin, .016);
      h.trace([[-15, -27], [0, -29], [15, -27]], .022, ink);
      const turned = faceTurn(r, facing, 16);
      for (const side of [-1, 1]) h.trace([[turned + side * 8, 13], [turned + side * 40, 21]], .032, ink);
    }
    headEyes(h, r, facing, look);
  }

  function head(r, spec, look, facing) {
    const h = headFrame(r, facing);
    // The executioner's own hood (headgear) takes the place of the helm.
    if (spec.armor === 'plate') {
      if (spec.kit !== 'executioner') headHelm(h, r, facing, look, spec.kit !== 'hoplite' && spec.kit !== 'breaker');
    } else if (spec.armor === 'robes') headHood(h, r, facing, look, { cloth: look.main, lining: '#150c1e', trim: look.trim, face: '#33202f' });
    else if (spec.kit === 'huntress') headHood(h, r, facing, look, { cloth: '#2f7a58', lining: '#163026', trim: '#46a377', face: look.skin });
    else {
      // The wolf pelt takes the place of the loose locks.
      headBare(h, r, facing, look, spec.kit !== 'raider');
      if (spec.kit !== 'duelist') return;
      // A gilded laurel.
      h.trace([[-150, 36], [-90, 34], [-40, 38], [0, 40], [40, 38], [90, 34], [150, 36]], .032, metal.gold, SKULL + .022);
      for (const side of [-1, 1]) for (const round of [34, 64, 94, 124]) {
        if (h.seen(side * round, 40) > 0) taper(h.on(side * round, 36, .24), h.on(side * (round + 22), 52, .26), .055, .01, metal.gold, .006);
      }
    }
  }

  // What sets each class apart at a glance, drawn over the head. The team color stays the base.
  // pass 'back' draws what sits behind the head, before the head is painted.
  function headgear(r, spec, look, facing, pass = 'front') {
    const h = headFrame(r, facing);
    const { at, on, seen, toward } = h;
    const behind = toward(-1, 0, 0) < .05;
    if (spec.kit === 'emberpriest') {
      // A halo of flame, turned to the camera so it stays a ring from every side.
      if (behind !== (pass === 'back')) return;
      const centre = at(-.16, 0, .15);
      const ring = (a, reach) => add(centre, [Math.cos(a) * reach, 0, Math.sin(a) * reach]);
      stroke(Array.from({ length: 21 }, (_, i) => ring(i / 20 * Math.PI * 2, .39)), .048, '#ffb445');
      for (let i = 0; i < 7; i++) {
        const a = i / 6 * Math.PI;
        poly([ring(a - .15, .41), ring(a, .56), ring(a + .15, .41)], '#ffd268', false);
      }
      shine(centre, .55, 'rgba(255,170,60,.45)');
      return;
    }
    if (pass === 'back') return;
    switch (spec.kit) {
      case 'hoplite': { // a sideways horsehair crest, deep enough to sweep back over the helm
        const arc = (radius, lag) => Array.from({ length: 11 }, (_, i) => {
          const a = mix(-68, 68, i / 10) * RAD;
          return at(-Math.cos(a) * lag, Math.sin(a) * radius, Math.cos(a) * radius + .02);
        });
        const sheets = [[arc(.46, .25), arc(.22, .09), look.deep], [arc(.46, .14), arc(.22, -.04), look.main]];
        if (toward(1, 0, 0) < 0) sheets.reverse();
        const sheet = ([outer, inner, color]) => poly([...outer, ...inner.slice().reverse()], color);
        sheet(sheets[0]);
        poly([...arc(.46, .25), ...arc(.46, .14).reverse()], look.main);
        sheet(sheets[1]);
        stroke(arc(.38, .15), .032, look.light);
        break;
      }
      case 'raider': { // a wolf's head pulled over the brow
        const fur = '#a6a1b2';
        const flap = -.29 - r.p.sway * .15;
        const tail = () => poly([on(-120, 4), on(180, 40), on(120, 4), at(flap + .05, .21, -.22), at(flap - .04, .11, -.17),
          at(flap, .03, -.33), at(flap - .05, -.08, -.2), at(flap + .05, -.2, -.25)], '#8b8698');
        if (behind) tail();
        const ears = front => headPair(h, facing, (ear, shift, far) => {
          if (far === front) return;
          poly([ear(.05, .1, .25), ear(-.14 + shift, .3, .6), ear(-.15, .24, .18)], far ? '#57526a' : '#8b8698');
          if (!far && toward(1, 0, 0) > 0) poly([ear(0, .15, .28), ear(-.1 + shift, .26, .49), ear(-.11, .21, .27)], '#d8d2de', false);
        });
        ears(false);
        const brow = h.hairline(36, 14, -36);
        h.cap(brow, SKULL + .026, fur);
        h.trace(Array.from({ length: 13 }, (_, i) => [i * 30 - 180, brow(i * 30 - 180)]), .02, ink, SKULL + .026);
        if (!behind) tail();
        // The near ear stands in front of the pelt, the far one behind it.
        ears(true);
        // The muzzle juts out over the brow, its fangs hanging from the end.
        const jaws = toward(1, 0, 0) > -.45;
        if (jaws) for (const side of [-.065, .065]) poly([at(.26, side - .03, .14), at(.3, side, .04), at(.31, side + .03, .14)], '#fff6e0', .012);
        fused([[at(.15, 0, .2), at(.32, 0, .17), .18, .11, '#c4c0ce']]);
        disc(at(.36, 0, .185), .042, ink, false);
        if (jaws) for (const side of [-1, 1]) if (seen(side * 36, 42) > .15) disc(on(side * 36, 42, SKULL + .045), .032, '#ffd34a', .012);
        break;
      }
      case 'breaker':
      case 'bloodmage': {
        const [near, dim] = spec.kit === 'breaker' ? ['#e9dcc0', '#a2947c'] : ['#c22a45', '#801a30'];
        const long = spec.kit === 'breaker' ? 1.08 : 1;
        headPair(h, facing, (horn, shift, far) => {
          const color = far ? dim : near;
          const path = [horn(0, .17, .12), horn(shift * .3, .35 * long, .22), horn(.08 + shift * .7, .43 * long, .41 * long),
            horn(.23 + shift, .39 * long, .66 * long)];
          fused([[path[0], path[1], .14, .11, color], [path[1], path[2], .11, .075, color], [path[2], path[3], .075, .022, color]]);
        });
        if (spec.kit === 'bloodmage' && seen(0, 40) > 0) disc(on(0, 40, .27), .042, '#ff5a6e');
        break;
      }
      case 'executioner': { // a black hood, eyes burning in its shadow
        headHood(h, r, facing, look, { cloth: '#251a2c', lining: '#0d0812', trim: look.main, face: '#1c1224' });
        break;
      }
      case 'marksman': { // a brimmed cap with a long feather
        const brim = Array.from({ length: 16 }, (_, i) => {
          const a = i / 16 * Math.PI * 2;
          return at(Math.cos(a) * .26 - .02, Math.sin(a) * .29, .15);
        });
        poly(brim, look.deep);
        disc(at(-.03, 0, .21), .165, look.main);
        const band = Array.from({ length: 13 }, (_, i) => (i - 6) * Math.PI / 12 + Math.PI / 2 - facing)
          .map(a => at(Math.cos(a) * .165 - .03, Math.sin(a) * .165, .17));
        stroke(band, .032, look.trim);
        poly([at(-.06, .17, .2), at(-.4, .29, .52), at(-.6, .26, .49), at(-.3, .2, .3)], look.trim);
        break;
      }
      case 'huntress': // two tall feathers in her hood
        headPair(h, facing, (feather, shift, far, side) => {
          const color = far ? '#9fb6c6' : side < 0 ? look.trim : look.light;
          poly([feather(-.04, .17, .18), feather(-.08 + shift * .4, .38, .36), feather(-.24 + shift, .56, .54),
            feather(-.36 + shift, .52, .5), feather(-.34 + shift * .7, .42, .34), feather(-.28 + shift * .5, .38, .33),
            feather(-.29 + shift * .4, .31, .23), feather(-.18, .17, .15)], color);
          stroke([feather(-.11, .18, .17), feather(-.21 + shift * .5, .39, .36), feather(-.29 + shift, .52, .5)], .016, ink);
        });
        break;
      case 'frostmage': // a crown of ice all round the head
        [[0, .53], [52, .46], [-52, .46], [104, .41], [-104, .41], [156, .39], [-156, .39]]
          .sort((a, b) => seen(a[0], 45) - seen(b[0], 45))
          .forEach(([round, tall]) => poly([on(round - 17, 46, .262), at(Math.cos(round * RAD) * .26, Math.sin(round * RAD) * .26, tall),
            on(round + 17, 46, .262)], '#c9f2ff'));
        break;
      case 'stormmage': // forked antennae with a spark between them
        headPair(h, facing, (fork, shift, far) => {
          const path = [fork(-.02, .17, .18), fork(-.08 + shift, .38, .37), fork(.02 + shift * 1.5, .3, .48),
            fork(-.08 + shift * 2.2, .45, .7)];
          stroke(path, .078, ink);
          stroke(path, .042, far ? '#a797c8' : '#e2d2ff');
        });
        shine(at(-.04, 0, .57), .3, 'rgba(190,160,255,.8)');
        break;
    }
  }

  const quarryPalettes = {
    tollkeeper: { main: '#534941', deep: '#2b2226', trim: '#a28c71', skin: '#9e9387', shade: '#62534d' },
    lurker: { main: '#405148', deep: '#222f2d', trim: '#9ea05a', skin: '#889784', shade: '#4b5e55' },
    husk: { main: '#4e382f', deep: '#282127', trim: '#e68e50', skin: '#75686b', shade: '#443941' },
    banshee: { main: '#858190', deep: '#464659', trim: '#d8d7e6', skin: '#bbb5c3', shade: '#7d788e' },
    gaoler: { main: '#413944', deep: '#27232b', trim: '#918184', skin: '#8b766b', shade: '#54404a' }
  };

  function quarryHead(spec, facing, r, look) {
    const { j, p } = r;
    const h = headFrame(r, facing);
    const { at, on, seen, toward } = h;
    const behind = toward(-1, 0, 0) < .05;
    const hood = spec.enemyLook === 'tollkeeper' || spec.enemyLook === 'banshee';
    if (hood) {
      headHood(h, r, facing, look, { cloth: look.main, lining: look.deep, trim: look.trim, face: look.skin });
      return;
    }
    if (spec.enemyLook === 'lurker') {
      // Weeds grow out of his crown and hang down his back and past his ears.
      const weeds = [[-.27, -.13], [-.11, -.05], [.12, .06], [.29, .15]];
      const weed = ([right, root]) => {
        const path = [at(-.02, root, .22), at(-.2, (root + right) / 2, .2), at(-.3 - p.sway * .08, right, 0),
          at(-.36 - p.sway * .2, right * 1.05, -.32 - Math.abs(right) * .3)];
        stroke(path, .09, ink);
        stroke(path, .064, look.deep);
        stroke(path, .022, look.trim);
      };
      if (behind) weeds.forEach(weed);
      // Side-on his face turns a little to the camera, out from under the weeds.
      const turned = faceTurn(r, facing, 20), jut = .025 * Math.abs(Math.cos(facing)) * (1 - p.fall);
      const round = corners => corners.map(([a, height]) => [a + turned, height]);
      disc(j.head, SKULL, look.skin);
      if (seen(turned, 0) > -.3) {
        h.patch(round([[0, 20], [30, 14], [44, -10], [22, -38], [0, -46], [-22, -38], [-44, -10], [-30, 14]]), look.skin, SKULL + jut, .014);
        poly([on(turned, 8, .2 + jut), on(turned, -12, SKULL + jut + .045), on(turned, -18, .2 + jut)], look.skin, .016);
        h.trace(round([[-16, -28], [0, -31], [16, -28]]), .026, ink, SKULL + jut + .004);
      }
      const brow = h.hairline(42, -2, -46);
      h.cap(brow, .234, look.deep);
      h.trace(Array.from({ length: 17 }, (_, i) => [i * 22.5 - 180, brow(i * 22.5 - 180)]), .022, ink, .234);
      headEyes(h, r, facing, look, SKULL + jut + .004, 2, turned);
      for (const side of [-1, 1]) if (seen(side * 100, 0) > 0) {
        const lock = [on(side * 82, 38, .24), on(side * 104, 2, .25), at(-.07, side * .24, -.27)];
        stroke(lock, .07, ink);
        stroke(lock, .044, look.deep);
      }
      if (!behind) weeds.forEach(weed);
      return;
    }
    if (spec.enemyLook === 'husk') {
      // A head of cracked, cooled slag with the fire still inside it.
      const lump = ([round, height, out]) => poly([on(round - 30, height - 8, .2), on(round, height + 6, out), on(round + 30, height - 8, .2)], look.skin);
      const lumps = [[180, 20, .34], [125, 46, .32], [-125, 46, .32], [30, 68, .29], [-70, 58, .31]];
      lumps.filter(([round, height]) => seen(round, height) < 0).forEach(lump);
      disc(j.head, .225, look.skin);
      lumps.filter(([round, height]) => seen(round, height) >= 0).forEach(lump);
      h.patch([[-66, 20], [-24, 25], [0, 16], [24, 25], [66, 20], [54, -40], [18, -56], [-18, -56], [-54, -40]], '#493638', .232, .016);
      h.trace([[-48, 8], [-12, -1], [0, 2], [12, -1], [48, 8]], .044, '#f59657', .236);
      for (const crack of [[[8, 80], [-10, 44], [8, 24], [0, 6]], [[0, -4], [12, -26], [2, -46]], [[64, 52], [92, 22], [80, -4], [100, -26]],
        [[-66, 46], [-98, 14], [-84, -14]], [[150, 62], [178, 30], [160, 4], [188, -20]]]) h.trace(crack, .03, '#ffb269', .236);
      headEyes(h, r, facing, { ...look, glow: '255,150,80', eye: '#ffe0b0' }, .24, 3);
      return;
    }
    // The gaoler: a leather cowl, and an iron mask bolted over the face.
    const tail = () => taper(at(-.15, 0, .02), at(-.26 - p.sway * .12, 0, -.3), .3, .14, look.deep);
    if (behind) tail();
    disc(j.head, .228, look.deep);
    if (!behind) tail();
    // The straps that hold the mask: round the back, and over the crown.
    h.trace([[62, 2], [120, 0], [180, -2], [240, 0], [298, 2]], .056, '#686172', .234);
    h.trace([[0, 28], [0, 90], [180, 8]], .056, '#686172', .234);
    if (seen(180, 0) > 0) disc(on(180, -2, .246), .042, look.trim);
    h.patch([[-66, 26], [0, 32], [66, 26], [58, -38], [22, -54], [-22, -54], [-58, -38]], '#686172', .25, .018);
    h.trace([[-58, 6], [0, 3], [58, 6]], .072, ink, .256, .02);
    for (const round of [-30, -15, 0, 15, 30]) h.trace([[round, -18], [round, -42]], .024, ink, .256, .05);
    for (const side of [-1, 1]) if (seen(side * 50, 20) > .1) disc(on(side * 50, 20, .256), .022, look.trim, false);
    headEyes(h, r, facing, { ...look, glow: '255,185,110', eye: '#ffd59a' }, .262, 4);
  }

  function figure(spec, facing, r) {
    const look = spec.enemyLook ? { ...looks[spec.team], ...quarryPalettes[spec.enemyLook] } : looks[spec.team];
    const { j, p, P, vector, lean, chestZ, hipZ } = r;
    const plate = spec.armor === 'plate';
    const robes = spec.armor === 'robes' || spec.enemyLook === 'banshee' || spec.enemyLook === 'tollkeeper';
    // The other armors are the champions' own (armorLooks). Plate and robes keep this body's drawing,
    // leather is its plain form, and the Tollkeeper wears nothing but his own gown.
    const worn = plate || spec.armor === 'robes' || spec.enemyLook === 'tollkeeper' ? undefined : armorLooks[spec.armor];
    const parts = [];
    const part = (at, draw, bias = 0) => parts.push({ depth: at[1] * K + at[2] * .55 + bias, draw });

    // Legs.
    for (const [hip, knee, foot, splay] of [[j.hipL, j.kneeL, j.footL, 0], [j.hipR, j.kneeR, j.footR, r.splay]]) {
      part(lerp(hip, foot, .5), () => {
        const ankle = add(foot, [0, 0, .07]);
        const toe = add(foot, add(vector(.2 - splay * .4, splay, 0), [0, 0, .02]));
        const thigh = robes ? look.deep : plate ? '#2c2236' : look.skin;
        const shin = plate ? metal.iron : '#4a2a36';
        const calf = lerp(knee, ankle, .35);
        fused([[hip, knee, .27, .16, thigh], [knee, calf, .16, .2, shin], [calf, ankle, .2, .11, shin],
          [ankle, toe, .17, .09, plate ? metal.dark : '#2a1820']]);
        // Boot cuff, shin guard and thigh muscle.
        taper(lerp(knee, ankle, .08), lerp(knee, ankle, .18), .19, .2, plate ? metal.gold : look.deep);
        stroke([lerp(knee, ankle, .28), lerp(knee, ankle, .8)], .045, plate ? metal.steel : look.trim);
        if (!plate && !robes) stroke([lerp(hip, knee, .45), lerp(hip, knee, .86)], .022, look.shade);
        if (plate) poly([add(knee, [0, 0, .12]), add(knee, vector(.1, .09, 0)), add(knee, [0, 0, -.1]), add(knee, vector(.1, -.09, 0))], metal.gold);
      });
    }

    // A robe: the armor's own, or the shared body's in its own colors.
    const robe = worn?.gown || (robes ? { cloth: [look.main, look.deep], hem: look.trim, stripe: look.trim, drop: .56,
      ragged: spec.enemyLook === 'banshee' } : null);
    if (robe) gown(r, robe, facing, parts, parts.slice());

    // Cape: broad at the shoulders, ending in torn tails that stream with movement.
    const sway = p.sway;
    const drop = .32 + sway * .62;
    const c = (forward, right, up) => P(forward, right, Math.max(.04, up));
    // The cape hangs from the shoulders, so it leans and lunges with the back.
    const hang = (forward, right, up) => c(forward * .66 + lean * (.2 + .5 * clamp01((up - hipZ) / (chestZ - hipZ))), right * .9, up);
    // Over armor it is pinned below the shoulder blades, so the back of the armor shows.
    const pin = worn ? chestZ - .16 : chestZ + .12;
    const capeShape = [
      c(lean * (worn ? .5 : .76) - .1, worn ? -.26 : -.33, pin), c(lean * (worn ? .5 : .76) - .1, worn ? .26 : .33, pin),
      hang(-.3 - sway * .45, .48, .75 + sway * .25), hang(-.46 - sway * .9, .46, drop - .1), hang(-.38 - sway * .62, .22, drop + .22),
      hang(-.55 - sway * 1.15, .04, drop - .14), hang(-.38 - sway * .6, -.18, drop + .2), hang(-.46 - sway * .92, -.46, drop - .06),
      hang(-.3 - sway * .45, -.48, .75 + sway * .25)
    ];
    part(P(-.24, 0, .95), () => {
      poly(capeShape, robes ? look.deep : look.main);
      poly([capeShape[0], hang(-.3 - sway * .5, -.12, .8 + sway * .2), capeShape[5], capeShape[6], capeShape[7], capeShape[8]], look.deep, false);
      stroke([capeShape[3], capeShape[4], capeShape[5], capeShape[6], capeShape[7]], .035, look.trim);
      if (worn) stroke([capeShape[0], capeShape[1]], .05, look.trim);
    });

    // The spare weapon rides across the back.
    part(P(-.34, 0, 1.1), () => {
      if (spec.enemyLook && sameWeaponArt(spec)) return;
      const grip = P(lean * .7 - .25, .24, chestZ);
      let down = vector(-.12, -.68, -.7).map(v => v * .72);
      if (p.droop && handBow(spec.spare)) return slungBow(spec, vector, grip, look);
      if (p.droop) down = onSand(grip, down, slungReach(spec.spare));
      weapon(spec.spare, grip, down, vector(0, .7, -.7), look, 0, spec.spareTier, spec.spareLook);
    });

    // Torso: wide shoulders, narrow waist.
    part(lerp(j.waist, j.chest, .6), () => {
      const body = worn?.body || (plate ? metal.iron : robes ? look.main : look.skin);
      const under = worn?.under?.(look) || (robes ? look.main : '#2c1c28');
      // In the stance the shoulders are turned, and the yoke turns with them.
      const yokeL = r.wide ? add(lerp(j.shoulderL, j.shoulderR, .18), [0, 0, -.07]) : P(lean * .76, -.24, chestZ + .07);
      const yokeR = r.wide ? add(lerp(j.shoulderL, j.shoulderR, .82), [0, 0, -.07]) : P(lean * .76, .24, chestZ + .07);
      // Over armor the neck starts above the collar, so bare skin doesn't run down the breastplate.
      const torso = [[P(lean * .3, 0, hipZ), j.waist, .36, .3, under], [j.waist, j.chest, .3, .58, body],
        [yokeL, yokeR, .34, .34, body], [worn ? lerp(j.chest, j.neck, .7) : j.chest, lerp(j.neck, j.head, .55), worn ? .19 : .22, .16, plate ? metal.dark : robes ? look.deep : look.skin]];
      // The shoulders slope up into the neck, so the head is seated on them.
      const slopes = [.22, .78].map(k => [lerp(yokeL, yokeR, k), lerp(j.neck, j.head, .24), .24, .17, body]);
      fused([...slopes, ...torso]);
      const front = Math.sin(facing) > -.35;
      // Points on the front of the chest.
      const on = (right, up, out = .24) => P(lean * (.3 + .46 * Math.min(1, (up - hipZ) / (chestZ - hipZ))) + out, right, up);
      // What an armor's torso needs: the front or back surface, clipped to the body without the neck.
      const spine = (forward, right, up) => P(lean * (.3 + .46 * clamp01((up - hipZ) / (chestZ - hipZ))) + forward, right, up);
      const surface = (right, up) => spine((front ? 1 : -1) * (.25 - Math.abs(right) * .3), right, up);
      const clipToTorso = () => {
        g.save();
        g.beginPath();
        for (const [a, b, wa, wb] of torso.slice(0, 3)) taperPath(a, b, wa, wb, false);
        g.clip();
      };
      // The pelt leaves this bare chest showing, as it does Varro's.
      const custom = worn?.torso && worn.torso({ surface, spine, P, vector, lean, chestZ, hipZ, front, look, clipToTorso, varro: true, facing }) !== 'native';
      if (custom) { /* drawn by the armor */ }
      else if (front) {
        if (plate) {
          poly([on(-.27, chestZ + .12, .17), on(0, chestZ + .16), on(.27, chestZ + .12, .17), on(.2, chestZ - .16, .2),
            on(0, chestZ - .27, .27), on(-.2, chestZ - .16, .2)], metal.steel);
          poly([on(0, chestZ + .16), on(.27, chestZ + .12, .17), on(.2, chestZ - .16, .2), on(0, chestZ - .27, .27)], metal.iron, false);
          stroke([on(-.26, chestZ + .13, .18), on(0, chestZ + .04, .27), on(.26, chestZ + .13, .18)], .04, metal.gold);
          stroke([on(0, chestZ + .04, .28), on(0, chestZ - .27, .28)], .022, ink);
          for (const drop of [.34, .43]) stroke([on(-.15, chestZ - drop, .19), on(0, chestZ - drop - .03, .23), on(.15, chestZ - drop, .19)], .045, metal.dark);
          poly([on(0, chestZ + .1, .29), on(.07, chestZ + .02, .3), on(0, chestZ - .07, .3), on(-.07, chestZ + .02, .3)], look.light);
        } else if (!robes) {
          // Chest and stomach muscle, then a studded leather strap.
          for (const side of [-1, 1]) stroke([on(side * .25, chestZ + .03, .17), on(side * .13, chestZ - .08), on(side * .02, chestZ - .05)], .028, look.shade);
          stroke([on(0, chestZ + .02), on(0, hipZ + .2, .2)], .02, look.shade);
          for (const drop of [.17, .26]) stroke([on(-.09, chestZ - drop, .22), on(.09, chestZ - drop, .22)], .016, look.shade);
          stroke([on(-.27, chestZ + .17, .14), on(0, chestZ - .13, .27), on(.18, hipZ + .15, .19)], .12, ink);
          stroke([on(-.27, chestZ + .17, .14), on(0, chestZ - .13, .27), on(.18, hipZ + .15, .19)], .085, look.deep);
          disc(on(-.01, chestZ - .13, .29), .065, metal.gold);
          disc(on(-.01, chestZ - .13, .31), .028, look.light, false);
        } else {
          poly([on(-.22, chestZ + .16, .18), on(0, chestZ - .3, .28), on(.22, chestZ + .16, .18), on(0, chestZ + .06, .27)], look.deep);
          stroke([on(-.22, chestZ + .16, .19), on(0, chestZ - .3, .29), on(.22, chestZ + .16, .19)], .055, look.trim);
          disc(on(0, chestZ - .08, .3), .062, look.light);
          shine(on(0, chestZ - .08, .32), .18, `rgba(${look.glow},.6)`);
        }
      } else {
        stroke([P(lean * .76 - .24, 0, chestZ + .12), P(lean * .45 - .2, 0, hipZ + .2)], .025, plate ? metal.dark : robes ? look.deep : look.shade);
      }
      taper(P(lean * .32, -.17, hipZ + .1), P(lean * .32, .17, hipZ + .1), .13, .13, metal.goldDeep);
      if (front) disc(P(lean * .32 + .18, 0, hipZ + .1), .085, metal.gold);
      if (!robe) {
        // Pleated war skirt.
        for (const [forward, right] of [[.14, -.2], [.18, 0], [.14, .2]]) {
          poly([P(lean * .3 + forward, right - .09, hipZ + .05), P(lean * .3 + forward, right + .09, hipZ + .05),
            P(forward + .06 - p.stride * right * .5, right * 1.2 + .06, hipZ - .32), P(forward + .06 - p.stride * right * .5, right * 1.2 - .06, hipZ - .32)],
          right ? look.deep : look.main);
        }
      }
      if (worn?.hips) worn.hips({ P, vector, lean, hipZ, p, look, front });
    }, .06);

    // Arms and shoulders.
    for (const [shoulder, elbow, hand, left] of [[j.shoulderL, j.elbowL, j.handL, true], [j.shoulderR, j.elbowR, j.handR, false]]) {
      part(lerp(shoulder, hand, .55), () => {
        const upper = robes ? look.main : look.skin;
        const lower = plate ? metal.iron : upper;
        const bicep = lerp(shoulder, elbow, .45), forearm = lerp(elbow, hand, .3);
        fused([[shoulder, bicep, .22, .2, upper], [bicep, elbow, .2, .13, upper], [elbow, forearm, .13, robes ? .19 : .17, lower],
          [forearm, hand, robes ? .19 : .17, robes ? .26 : .1, lower]]);
        if (!robes) {
          // Bracer with gilded bands.
          taper(lerp(elbow, hand, .34), lerp(elbow, hand, .82), .17, .12, plate ? metal.steel : '#4a2630');
          for (const at of [.4, .76]) stroke([lerp(elbow, hand, at), lerp(elbow, hand, at + .05)], .15 - at * .03, metal.gold);
          stroke([lerp(shoulder, elbow, .3), lerp(shoulder, elbow, .74)], .02, look.shade);
        } else stroke([lerp(elbow, hand, .86), lerp(elbow, hand, .95)], .22, look.trim);
        if (left && p.open) return openHand(lerp(hand, elbow, .08), hand, left, plate ? metal.dark : look.skin, look.shade);
        // A closed fist.
        const knuckle = lerp(hand, add(hand, sub(hand, elbow)), .13);
        fused([[lerp(hand, elbow, .06), knuckle, .15, .13, plate ? metal.dark : look.skin]]);
        stroke([hand, knuckle], .018, plate ? metal.steel : look.shade);
      }, .07);
      part(shoulder, () => {
        const big = worn ? .62 : plate ? 1.25 : left && !robes ? 1.1 : robes ? .8 : .62;
        const at = (forward, right, up) => add(shoulder, vector(forward, right * (left ? -1 : 1), up));
        if (big > .75) {
          poly([at(.2, -.1, .06), at(0, 0, .2 * big), at(-.1, .2 * big, .22 * big), at(0, .3 * big, -.04), at(.04, .18, -.14), at(.18, .02, -.08)],
            plate ? metal.iron : robes ? look.deep : '#5b2d38');
          stroke([at(.2, -.1, .06), at(0, 0, .2 * big), at(-.1, .2 * big, .22 * big), at(0, .3 * big, -.04)], .045, metal.gold);
          if (plate) poly([at(-.02, .12, .22), at(-.14, .34, .46), at(.04, .24, .16)], metal.gold);
          disc(at(.08, .08, .03), .052, look.light);
        } else disc(shoulder, .105, robes ? look.main : look.skin, false);
        if (worn?.shoulder) {
          const S = limbSamples([shoulder, elbow, hand], armProfile(shoulder, elbow, hand, .8));
          worn.shoulder(S, S.elbow, shadowSide(S), left, null, look);
        }
      }, .12);
    }
    // A fallen body's mantle lies with the torso, or the torso would be painted over it.
    if (worn?.mantle) part(p.fall ? lerp(j.waist, j.chest, .6) : P(lean * .74, 0, chestZ + .1),
      () => worn.mantle({ P, vector, lean, chestZ, front: Math.sin(facing) > -.3, look }), p.fall ? .065 : .1);

    if (spec.enemyLook === 'husk' || spec.enemyLook === 'gaoler') {
      part(j.chest, () => {
        const front = Math.sin(facing) > -.3 ? .23 : -.21;
        if (spec.enemyLook === 'husk') {
          const crack = [[front, -.25, chestZ + .06], [front + .04, -.04, chestZ - .11],
            [front + .04, -.12, chestZ - .21], [front, .13, hipZ + .22]].map(point => P(...point));
          stroke(crack, .088, '#543333');
          stroke(crack, .046, '#e78f56');
        } else {
          for (let i = 0; i < 7; i++) {
            const t = i / 6, up = chestZ + .13 - t * .48;
            const side = -.33 + t * .65;
            const a = P(front, side - .042, up + .043);
            const b = P(front, side + .042, up - .043);
            stroke([a, b], .117, ink);
            stroke([a, b], .068, i % 2 ? '#a9999a' : '#706777');
          }
        }
      }, .21);
    }
    part(j.head, () => {
      if (spec.enemyLook) quarryHead(spec, facing, r, look);
      else {
        headgear(r, spec, look, facing, 'back');
        head(r, spec, look, facing);
        headgear(r, spec, look, facing);
      }
    }, .16);
    part(lerp(j.handR, add(j.handR, j.aim), .45), () => atRest(p, () => weapon(spec.weapon, p.choke ? add(j.handR, j.aim.map(v => -v * p.choke)) : j.handR, j.aim, j.side, look, spec.weapon === 'flail' ? { fling: p.fling } : p.charge, spec.weaponTier, spec.weaponLook)), .13);
    if (spec.shield) part(j.handL, () => offhand(r, spec, look, facing), .18);

    parts.sort((a, b) => a.depth - b.depth);
    for (const item of parts) item.draw();
    return capeShape;
  }

  // ---- Champions ----
  // Varro the murmillo and Cassian the archer are fixed characters with their own, finer drawing:
  // thinner ink, smaller armor pieces, faces and gear that read at the arena camera distance.

  const champ = {
    murmillo: {
      skin: '#dca077', shade: '#a2603f', deep: '#6e3a26', glint: 'rgba(255,226,190,.55)', scar: '#f3cdb0',
      bronze: '#d39a3e', bronzeDeep: '#7d5020', bronzeLight: '#ffdc8c', linen: '#efe2c4', linenShade: '#b9a684', leather: '#5b3322'
    },
    sagittarius: {
      skin: '#c8906a', shade: '#8f5840', deep: '#5e3524', glint: 'rgba(255,220,190,.45)', beard: '#2a1a14',
      leather: '#7a4a2c', leatherDeep: '#43271a', leatherLight: '#b47c4c', cloth: '#352f42', clothShade: '#211c2b',
      scale: '#c2cfd5', scaleDeep: '#6b7c86', bronze: '#cf963c', bronzeLight: '#ffd88a', fletch: '#f2ead8'
    }
  };
  const isChampion = kit => !!champ[kit];
  // Short blades ride sheathed at the hip; other spares go on the back.
  const stowedAtHip = ['gladius', 'sica'];

  const fine = (points, color, width = .014) => stroke(points, width, color);
  const inked = (points, width, color) => { stroke(points, width + .03, ink); stroke(points, width, color); };

  // A point a fraction t of the way along a polyline.
  function along(points, t) {
    const lengths = [];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const l = Math.hypot(...sub(points[i], points[i - 1]));
      lengths.push(l);
      total += l;
    }
    let d = clamp01(t) * total;
    for (let i = 0; i < lengths.length; i++) {
      if (d <= lengths[i] || i === lengths.length - 1) return lerp(points[i], points[i + 1], Math.min(1, d / (lengths[i] || 1)));
      d -= lengths[i];
    }
    return points[points.length - 1];
  }
  const clamp01 = t => Math.min(1, Math.max(0, t));

  // Up along the weapon's own plane, for bows held upright.
  function upOf(aim, side) {
    const u = [aim[1] * side[2] - aim[2] * side[1], aim[2] * side[0] - aim[0] * side[2], aim[0] * side[1] - aim[1] * side[0]];
    const size = Math.hypot(...u) || 1;
    return u.map(v => v / size * (u[2] < 0 ? -1 : 1));
  }

  // The bow's own frame: A along the shot, U along the limbs, L across them. The bow is rolled
  // around the arrow so its plane turns toward the high camera: canted when the shot runs toward
  // or away from the camera, leaning back a little when it crosses the screen, and never edge-on.
  // Lengths in bow units (the aim vector's length): brace height, full draw to the cheek, arrow.
  const CANT = .75, BRACE = .2, FULL_DRAW = .7, ARROW = .82;
  // Position of the support hand along the held weapon, measured from the main hand.
  const supportGrips = { tidelance: .26, glaive: .26, maul: .34, greatsword: -.24, spear: .26, trident: .26,
    falx: .26, longbow: BRACE, heavycrossbow: .44, crossbow: .42, bow: .42, recurve: BRACE };
  const CAM = [0, Z / Math.hypot(Z, K), K / Math.hypot(Z, K)];   // toward the camera
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function bowAxes(aim, side, cant = CANT) {
    const s = Math.hypot(...aim) || 1;
    const A = aim.map(v => v / s);
    const up = upOf(aim, side);
    const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // Limbs at right angles to both the arrow and the line of sight show the bow's full face.
    let face = cross(A, CAM);
    const size = Math.hypot(...face);
    let U = up;
    if (lying) {
      // A dropped bow lies on its side, limbs along the floor.
      const k = Math.hypot(...side) || 1;
      U = side.map(v => v / k);
    } else if (cant && size > 1e-3) {
      face = face.map(v => v / size);
      // Keep the top limb up; if that's a tie, cant it toward the drawing hand.
      if (d(face, up) + .3 * d(face, side) / (Math.hypot(...side) || 1) < 0) face = face.map(v => -v);
      const k = cant * Math.min(1, size / .35);
      U = up.map((v, i) => v + face[i] * k);
      const l = Math.hypot(...U);
      U = U.map(v => v / l);
    }
    return { A, s, U, L: cross(A, U) };
  }

  // Armor a champion can wear over their own outfit, and the shared bodies in figure() too. Each look
  // recolors the torso and adds its own torso, shoulder, hip and mantle details; a champion in their
  // own outfit has none.
  const steelLight = '#b9c7d0';
  const bronze = { base: '#d39a3e', deep: '#7d5020', light: '#ffdc8c', shade: 'rgba(110,60,18,.55)' };
  // A hanging leather strip (pteryx) from top to bottom, d across, ending in a bronze stud.
  function strip(top, bottom, d, color) {
    poly([sub(top, d), add(top, d), add(bottom, d), sub(bottom, d)], color, .012);
    disc(bottom, .022, bronze.base, false);
  }
  const fur = { base: '#6e5640', deep: '#47362a', light: '#a68b6a', tip: '#d2b892' };
  // Cloth or mail hanging from the waist, drop below the hips, in panels that swing with the stride.
  function skirt({ P, vector, lean, hipZ, p }, [one, two], drop, hem) {
    const bottoms = [];
    for (let i = -3; i <= 3; i++) {
      const right = i * .085, forward = .2 - Math.abs(i) * .03, swing = -p.stride * right * .5;
      const top = P(lean * .3 + forward, right, hipZ + .1);
      const bottom = P(forward + .05 + swing, right * 1.15, hipZ - drop);
      const d = vector(0, .05, 0), w = 1.1;
      poly([sub(top, d), add(top, d), add(bottom, d.map(v => v * w)), sub(bottom, d.map(v => v * w))], i % 2 ? two : one, .012);
      bottoms.push(bottom);
    }
    fine(bottoms, hem, .02);
  }
  // A robe all the way round: twelve panels from a ring at the waist to a hem at mid-calf. The side
  // turned away shows only its dark inside, behind the legs; the near side hangs in front of them.
  // The hem is pushed out round the legs, so a leading knee lifts the front and a trailing leg pulls
  // the back, and a slit at the front left opens on a long step. style: cloth [panel, fold], the
  // border (hem), drop below the hips, ragged for torn cloth, stripe down the front.
  // legs are the leg parts, which are painted under the near side.
  function gown(r, style, facing, parts, legs) {
    const { j, p, P, vector, anim, t } = r;
    const { cloth, hem, drop = .62, ragged, stripe } = style;
    const F = vector(1, 0, 0), R = vector(0, 1, 0), hip = lerp(j.hipL, j.hipR, .5);
    const depth = v => v[1] * K + v[2] * .55;
    const push = (d, draw) => parts.push({ depth: d, draw });
    // Fallen, the cloth lies flat along the legs.
    if (lying) {
      const out = sub(j.hipL, j.hipR), size = Math.hypot(out[0], out[1]) || 1;
      const beside = (v, side, w) => aboveSand([v[0] + out[0] / size * w * side, v[1] + out[1] / size * w * side, v[2] - .04]);
      // It starts above the hips, so the tops of the thighs stay covered.
      const rise = sub(j.waist, hip).map(v => v * 1.4);
      const edge = (side, top, knee, foot) => [beside(add(top, rise), side, .1), beside(top, side, .19), beside(knee, side, .22), beside(lerp(knee, foot, .55), side, .28)];
      const left = edge(1, j.hipL, j.kneeL, j.footL), right = edge(-1, j.hipR, j.kneeR, j.footR);
      const end = lerp(left[3], right[3], .5);
      push(Math.max(...legs.map(part => part.depth)) + .002, () => {
        poly([...left, ...right.slice().reverse()], cloth[0]);
        poly([beside(hip, 1, .02), lerp(end, left[3], .1), lerp(end, left[3], .6)], cloth[1], false);
        fine([beside(hip, 1, .02), end], cloth[1], .02);
        fine([left[3], end, right[3]], hem, .035);
      });
      return;
    }
    // Where the cloth streams to: back while moving, a slow sway at rest, and after a dash it
    // trails behind and then swings on past the legs.
    let ahead = -p.sway * .1, across = 0;
    if (anim === 'idle') { across = Math.sin(t * Math.PI * 2) * .035; ahead += Math.cos(t * Math.PI * 2) * .012; }
    else if (anim === 'run') across = Math.sin(t * Math.PI * 4) * .025;
    else if (anim === 'dash') ahead += -Math.sin(Math.PI * t) * .1 + (t > .5 ? Math.sin(Math.PI * (t - .5) * 2) * .24 : 0);
    const top = add(j.waist, [0, 0, .05]);
    const hemZ = Math.max(SAND + .03, hip[2] - drop * SIZE);
    const centre = [hip[0] + F[0] * ahead + R[0] * across, hip[1] + F[1] * ahead + R[1] * across, hemZ];
    const body = v => [dot(sub(v, centre), F) / (SIZE * SIZE), dot(sub(v, centre), R) / (SIZE * SIZE)];
    // Where each leg crosses the hem, and its knee, which the cloth drapes over.
    const needs = [];
    const lift = [0, 0];
    for (const [from, knee, foot, side] of [[j.hipL, j.kneeL, j.footL, -1], [j.hipR, j.kneeR, j.footR, 1]]) {
      const ankle = add(foot, [0, 0, .09]);
      const low = hemZ >= knee[2] ? lerp(from, knee, clamp01((from[2] - hemZ) / (from[2] - knee[2] || 1)))
        : lerp(knee, ankle, clamp01((knee[2] - hemZ) / (knee[2] - ankle[2] || 1)));
      needs.push([...body(low), .15]);
      const u = clamp01((top[2] - knee[2]) / (top[2] - hemZ || 1));
      if (u > .2) { const [f, q] = body(knee); needs.push([f / u, q / u, .12]); }
      // A knee raised high and forward lifts the panels in front of it.
      lift[side < 0 ? 0 : 1] = Math.max(0, body(knee)[0] - .22) * .5 + Math.max(0, knee[2] - hip[2] * .58) * .45;
    }
    const radius = a => {
      const c = Math.cos(a), s = Math.sin(a);
      const own = 1 / Math.hypot(c / .25, s / .29);
      return Math.min(.6, Math.max(own, ...needs.map(([f, q, w]) => f * c + q * s + w)));
    };
    const ring = (v, f, q) => [v[0] + F[0] * f + R[0] * q, v[1] + F[1] * f + R[1] * q, v[2] + F[2] * f + R[2] * q];
    const waist = a => ring(top, Math.cos(a) * .17, Math.sin(a) * .21);
    const bottom = a => {
      const rad = radius(a), c = Math.cos(a), s = Math.sin(a);
      const up = Math.max(0, c) * (s < 0 ? lift[0] * Math.min(1, -s + .5) : lift[1] * Math.min(1, s + .5));
      const at = ring(centre, c * rad, s * rad);
      // Alternate tips of torn cloth hang lower.
      at[2] = Math.max(SAND, at[2] + up - (ragged && Math.round(a / (Math.PI / 12)) % 2 ? .1 : 0));
      return at;
    };
    const N = 12, step = Math.PI * 2 / N;
    const near = Array.from({ length: N }, (_, k) => {
      const a = (k + .5) * step, f = Math.cos(a) / .25, q = Math.sin(a) / .29, size = Math.hypot(f, q) * SIZE;
      // The cloth flares toward the hem, so its face tips a little upward.
      return towardCamera([(F[0] * f + R[0] * q) / size, (F[1] * f + R[1] * q) / size, .22]) > 0;
    });
    // The panels of one side run on round the ring, so each side is a single shape.
    const arc = want => {
      const first = near.findIndex((n, k) => n === want && near[(k + N - 1) % N] !== want);
      if (first < 0) return near[0] === want ? [0, N] : null;
      let count = 0;
      while (count < N && near[(first + count) % N] === want) count++;
      return [first, count];
    };
    // The points of the hem from one angle to another, finer than the panels where the cloth is torn.
    const rim = (from, count) => Array.from({ length: count * (ragged ? 2 : 1) + 1 }, (_, i) => bottom(from * step + i * step / (ragged ? 2 : 1)));
    // A long step opens the slit, a notch cut from the hem.
    const stride = Math.abs(dot(sub(j.footL, j.footR), F)) / (SIZE * SIZE);
    const gap = clamp01((stride - .48) / .3) * .5, slit = -Math.PI / 3;
    const hemLine = (first, count) => {
      const points = rim(first, count);
      const from = first * step, to = from + count * step;
      const at = [slit, slit + Math.PI * 2].find(a => a > from + gap && a < to - gap);
      if (!gap || at === undefined) return [points];
      const angle = i => from + i * step / (ragged ? 2 : 1);
      const before = points.filter((_, i) => angle(i) < at - gap), after = points.filter((_, i) => angle(i) > at + gap);
      return [[...before, bottom(at - gap)], [bottom(at + gap), ...after]];
    };
    const shut = slit + Math.PI * 2;
    const far = arc(false), front = arc(true);
    const nearDepth = Math.min(depth(j.waist) + .045, Math.max(...legs.map(part => part.depth),
      // Seen from the front, the cape and the spare weapon are behind the robe.
      ...(Math.sin(facing) > .3 ? [depth(P(-.24, 0, .95)), depth(P(-.34, 0, 1.1))] : [])) + .004);
    // A kicking leg comes out through the slit, in front of the cloth.
    if (p.kick < .4) for (const part of legs) part.depth = Math.min(part.depth, nearDepth - .002);
    if (far) push(Math.min(...legs.map(part => part.depth)) - .002, () => {
      const [first, count] = far;
      const mids = Array.from({ length: count + 1 }, (_, i) => lerp(waist((first + i) * step), bottom((first + i) * step), .4));
      poly([...mids, ...rim(first, count).reverse()], cloth[1]);
      poly([...mids, ...rim(first, count).reverse()], 'rgba(8,4,18,.45)', false);
      fine(rim(first, count), hem, .018);
    });
    push(nearDepth, () => {
      const [first, count] = front;
      const tops = Array.from({ length: count + 1 }, (_, i) => waist((first + i) * step));
      const lines = hemLine(first, count);
      const notch = lines.length > 1
        ? [lerp(waist(slit), bottom(slit), .34)] : [];
      poly([...tops, ...[...lines].reverse().flatMap((line, i) => [...[...line].reverse(), ...(i ? [] : notch)])], cloth[0]);
      // Folds: every other panel falls into shadow.
      for (let i = 0; i < count; i++) {
        const k = (first + i) % N;
        if (k % 2) continue;
        const a = k * step, b = a + step;
        // The panel the slit is cut from stays plain.
        if (gap && [slit, shut].some(at => at > a - gap && at < b + gap)) continue;
        poly([lerp(waist(a), waist(b), .5), bottom(b), bottom(a + step / 2), bottom(a)], cloth[1], false);
      }
      if (stripe && near[0] && near[N - 1]) poly([waist(-.2), waist(.2), bottom(.14), bottom(-.14)], stripe, .012);
      for (const line of lines) fine(line, hem, .04);
      if (notch.length) fine([lines[0][lines[0].length - 1], notch[0], lines[1][0]], hem, .022);
    });
  }
  const armorLooks = {
    sunscale: {
      body: '#8e3223',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .18; z < chestZ + .16; z += .13) {
          for (const x of [-.28, -.14, 0, .14, .28]) {
            poly([surface(x-.07,z+.13), surface(x+.07,z+.13), surface(x+.07,z), surface(x,z-.065),
              surface(x-.07,z)], x === 0 ? '#ffdb68' : '#da7629', .015);
          }
        }
        for (const s of [-1, 1]) fine([surface(s*.34,chestZ+.16), surface(0,chestZ-.06)], '#ffe198', .055);
        disc(surface(0,chestZ-.06), .105, '#f8b13b');
        disc(surface(0,chestZ-.06), .057, '#b32b1d', false);
        g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE*.54, 1.52, 1.16, '#ab3922', .017);
        limbShell(S, tE*.36, 1.58, 1.4, '#ffc454', .016);
      }
    },
    tideguard: {
      body: '#123453',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .17; z < chestZ + .18; z += .16) {
          const chevron = [surface(-.38,z+.17), surface(0,z), surface(.38,z+.17)];
          fine(chevron, '#188589', .105);
          fine(chevron, '#aaffef', .029);
        }
        poly([surface(0,chestZ+.16), surface(.115,chestZ), surface(0,chestZ-.2), surface(-.115,chestZ)], '#d2f6ff', .02);
        g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE*.78, 1.53, 1.17, '#176671', .02);
        limbShell(S, tE*.52, 1.64, 1.36, '#a2e8e7', .018);
        limbShell(S, tE*.38, 1.66, 1.44, '#227989', .014);
      },
      hips({ P, lean, hipZ }) {
        for (const s of [-1,1]) {
          const at = (x,z) => P(lean*.3, s*x, hipZ+z);
          poly([at(.1,.09), at(.31,.09), at(.42,-.49), at(.19,-.64)], '#145164', .018);
          fine([at(.4,-.42), at(.19,-.56)], '#6bede2', .043);
        }
      }
    },
    plate: {
      body: '#71808d',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        poly([surface(-.36, chestZ + .12), surface(0, chestZ + .2), surface(.36, chestZ + .12),
          surface(.24, hipZ + .22), surface(0, hipZ + .13), surface(-.24, hipZ + .22)], '#9eb4c4', .018);
        fine([surface(0, chestZ + .17), surface(0, hipZ + .18)], '#d6e1dd', .026);
        g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .45, 1.44, 1.25, '#9eb4c4', .018);
      }
    },
    robes: {
      body: '#493960', fold: '#2f2442', trim: '#c1a178', looseSleeve: true,
      under: () => '#3b2c4c',
      gown: { cloth: ['#493960', '#382b4b'], hem: '#c1a178' },
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        fine([surface(-.2, chestZ + .2), surface(.12, chestZ - .19), surface(.09, hipZ + .13)], '#be92ce', .05);
        fine([surface(-.28, hipZ + .23), surface(.28, hipZ + .23)], '#c1a178', .06);
        g.restore();
      },
    },
    scale: {
      body: '#476867',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let row = 0; row < 4; row++) {
          const z = hipZ + .16 + row * (chestZ - hipZ) / 4;
          for (let col = -2; col <= 2; col++) {
            const x = col * .15 + (row % 2) * .075;
            poly([surface(x - .075, z), surface(x, z - .08), surface(x + .075, z), surface(x + .07, z + .075), surface(x - .07, z + .075)], row % 2 ? '#78a79a' : '#68938e', .01);
          }
        }
        g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .33, 1.26, 1.15, '#78a79a', .014);
      }
    },
    mantle: {
      body: '#633747',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (const s of [-1, 1]) {
          poly([surface(s * .33, chestZ + .20), surface(s * .16, chestZ + .2), surface(0, chestZ - .13), surface(s * .13, chestZ - .09)], '#ae5642', .012);
          fine([surface(s * .16, chestZ + .2), surface(0, chestZ - .13), surface(s * .07, hipZ + .13)], '#efad60', .024);
        }
        disc(surface(0, chestZ - .12), .046, '#ffbf71');
        g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .52, 1.35, 1.22, '#923e43', .014);
      }
    },
    pelt: {
      // Varro keeps his bare chest under the mantle; Cassian trades his scales for a laced jerkin.
      torso({ surface, chestZ, hipZ, front, clipToTorso, varro, c }) {
        if (varro) return 'native';
        clipToTorso();
        if (front) {
          for (let k = 0; k < 5; k++) {
            const z = chestZ + .1 - k * .085;
            fine([surface(-.05, z), surface(.05, z - .05)], c.leatherLight, .014);
            fine([surface(.05, z), surface(-.05, z - .05)], c.leatherLight, .014);
          }
          fine([surface(-.04, chestZ + .14), surface(-.03, hipZ + .2)], c.leatherDeep, .02);
          fine([surface(.04, chestZ + .14), surface(.03, hipZ + .2)], c.leatherDeep, .02);
          for (const s of [-1, 1]) fine([surface(s * .24, chestZ + .1), surface(s * .2, hipZ + .22)], c.leatherDeep, .014);
        } else fine([surface(0, chestZ + .12), surface(0, hipZ + .2)], c.leatherDeep, .025);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .42, 1.42, 1.3, fur.base, .014);
        for (const [t, side] of [[.08, .5], [.18, -.3], [.28, .4], [.36, -.5]]) limbLine(S, tE * t, tE * (t + .07), side, fur.light, .014);
        limbLine(S, tE * .04, tE * .3, -away * .6, fur.tip, .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // A shaggy ring of fur round the shoulders with a ragged lower edge, and the wolf's
        // forepaws hanging over the chest.
        const centre = P(lean * .74, 0, chestZ + .16);
        const ring = [];
        for (let k = 0; k < 22; k++) {
          const a = k / 22 * Math.PI * 2, tuft = k % 2 ? .05 : -.02;
          ring.push(add(centre, vector(Math.cos(a) * (.3 + tuft), Math.sin(a) * (.42 + tuft), -.1 - (k % 2 ? .1 : 0) - Math.max(0, -Math.cos(a)) * .08)));
        }
        poly(ring, fur.base);
        for (let k = 1; k < 22; k += 2) fine([lerp(centre, ring[k], .55), lerp(centre, ring[k], .95)], fur.light, .016);
        fine(ring.filter((_, k) => k % 2).map(v => add(v, [0, 0, .03])), fur.deep, .012);
        poly(Array.from({ length: 10 }, (_, k) => add(centre, vector(Math.cos(k / 10 * Math.PI * 2) * .14, Math.sin(k / 10 * Math.PI * 2) * .17, .03))), fur.deep, false);
        if (!front) return;
        for (const s of [-1, 1]) {
          const top = add(centre, vector(.24, s * .15, -.12)), paw = add(centre, vector(.3, s * .12, -.42));
          taper(top, paw, .09, .07, fur.base);
          fine([lerp(top, paw, .2), lerp(top, paw, .8)], fur.light, .012);
          for (const w of [-.03, 0, .03]) disc(add(paw, vector(.02, w, -.03)), .012, '#f2ead8', false);
        }
      }
    },
    cuirass: {
      body: bronze.base,
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        if (front) {
          // A muscle cuirass: pectorals, a ribbed stomach and a navel hammered into the bronze.
          for (const s of [-1, 1]) {
            poly([surface(s * .03, chestZ + .13), surface(s * .25, chestZ + .14), surface(s * .27, chestZ), surface(s * .04, chestZ - .05)], 'rgba(255,226,150,.35)', false);
            fine([surface(s * .27, chestZ - .01), surface(s * .14, chestZ - .09), surface(s * .02, chestZ - .06)], bronze.shade, .032);
            for (let row = 0; row < 3; row++) {
              const z = chestZ - .16 - row * .085;
              fine([surface(s * .025, z), surface(s * .11, z - .014)], bronze.shade, .02);
              poly([surface(s * .03, z + .07), surface(s * .1, z + .065), surface(s * .1, z + .015), surface(s * .03, z + .015)], 'rgba(255,230,160,.3)', false);
            }
            fine([surface(s * .23, chestZ - .1), surface(s * .2, hipZ + .26)], bronze.shade, .022);
          }
          fine([surface(0, chestZ + .02), surface(0, hipZ + .2)], bronze.shade, .02);
          disc(surface(0, hipZ + .21), .016, bronze.deep, false);
        } else {
          fine([surface(0, chestZ + .14), surface(0, hipZ + .2)], bronze.shade, .026);
          for (const s of [-1, 1]) fine([surface(s * .06, chestZ + .06), surface(s * .2, chestZ - .02), surface(s * .16, chestZ - .16)], bronze.shade, .022);
        }
        // Rolled rims at the neck and the bottom edge.
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .14 + Math.abs(r) * .1)), bronze.light, .03);
        fine([-.2, -.1, 0, .1, .2].map(r => surface(r, chestZ + .2 - Math.abs(r) * .12)), bronze.light, .022);
        g.restore();
      },
      shoulder(S, tE, away, left, c, look) {
        // Pteruges over the upper arm under a small bronze cap.
        limbBand(S, tE * .1, tE * .55, 1.16, look.main, .012);
        for (const side of [-.5, 0, .5]) limbLine(S, tE * .12, tE * .53, side, look.deep, .012);
        limbLine(S, tE * .55, tE * .55, 0, metal.gold, 0, 1.16, .02);
        limbShell(S, tE * .22, 1.26, 1.14, bronze.base, .014);
        limbLine(S, tE * .03, tE * .18, -away * .55, bronze.light, .016);
      },
      hips({ P, vector, lean, hipZ, p, look }) {
        // A skirt of team-colored strips hanging from under the cuirass to mid-thigh.
        for (let i = -4; i <= 4; i++) {
          const right = i * .07, forward = .2 - Math.abs(i) * .026;
          const swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .3), vector(0, .03, 0), i % 2 ? look.main : look.deep);
        }
      }
    },
    segmentata: {
      body: steelLight,
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // Girth hoops from the waist up, each lapping over the one below, with a lit top edge.
        const across = [-.4, -.26, -.13, 0, .13, .26, .4];
        const row = z => across.map(r => surface(r, z));
        const bands = 5, low = hipZ + .1, high = chestZ - .02, step = (high - low) / bands;
        for (let k = 0; k < bands; k++) {
          const z0 = low + k * step, z1 = z0 + step + .015;
          poly([...row(z1), ...row(z0).reverse()], k % 2 ? metal.iron : steelLight, .012);
          fine(row(z1 - .014), metal.edge, .012);
        }
        // Two upper plates over the chest, hinged with brass, and the fastenings down the middle.
        for (const s of [-1, 1]) {
          const plate = [surface(s * .03, chestZ + .21), surface(s * .3, chestZ + .17), surface(s * .32, chestZ - .02), surface(s * .03, chestZ - .02)];
          poly(plate, s > 0 ? steelLight : metal.iron, .012);
          fine([surface(s * .05, chestZ + .19), surface(s * .28, chestZ + .15)], metal.edge, .012);
          for (const z of [chestZ + .08, low + step * 1.5, low + step * 3.5]) disc(surface(s * .06, z), .018, '#d39a3e', .008);
        }
        fine([surface(0, chestZ + .2), surface(0, low)], front ? '#8a5a22' : metal.dark, .016);
        g.restore();
      },
      shoulder(S, tE, away) {
        // Three overlapping lames over the deltoid, the top one smallest.
        limbShell(S, tE * .5, 1.38, 1.28, metal.iron, .014);
        limbShell(S, tE * .37, 1.32, 1.22, steelLight, .014);
        limbShell(S, tE * .24, 1.24, 1.14, metal.iron, .014);
        limbShell(S, tE * .12, 1.14, 1.06, steelLight, false);
        limbLine(S, tE * .03, tE * .44, -away * .6, metal.edge, .016);
        limbDot(S, tE * .08, .018, '#ffdc8c');
      }
    },
    mail: {
      body: '#7b858d',
      under: () => '#4f575d',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Rows of rings: short alternating ticks read as mail at arena size.
        for (let row = 0; row < 7; row++) {
          const z = hipZ + .14 + row * (chestZ + .14 - hipZ) / 7;
          for (let col = -4; col <= 4; col++) {
            const x = col * .085 + (row % 2) * .042;
            fine([surface(x - .025, z), surface(x + .025, z - .03)], row % 2 ? '#a7b1b8' : '#5d666c', .014);
          }
        }
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#4a3322', .045);
        disc(surface(0, hipZ + .2), .028, '#c7a35a', .008);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .62, 1.28, 1.18, '#7b858d', .014);
        for (const t of [.15, .3, .45]) limbLine(S, tE * t, tE * t, 0, '#a7b1b8', 0, 1.1, .012);
        limbLine(S, tE * .04, tE * .5, -away * .55, '#b9c3c9', .014);
      },
      hips(args) {
        skirt(args, ['#7b858d', '#69727a'], .3, '#a7b1b8');
      }
    },
    linothorax: {
      body: '#e3d7b8',
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, look, clipToTorso }) {
        clipToTorso();
        // The shoulder flaps laced down onto the chest, and a painted band round the belly.
        for (const s of [-1, 1]) {
          poly([surface(s * .1, chestZ + .21), surface(s * .3, chestZ + .19), surface(s * .27, chestZ + .02), surface(s * .12, chestZ + .03)], '#d2c39d', .012);
          if (front) disc(surface(s * .2, chestZ + .05), .02, bronze.base, false);
        }
        poly([surface(-.36, hipZ + .32), surface(.36, hipZ + .32), surface(.36, hipZ + .24), surface(-.36, hipZ + .24)], look.main, false);
        fine([surface(-.36, hipZ + .33), surface(.36, hipZ + .33)], look.deep, .012);
        if (front) fine([surface(-.08, chestZ - .08), surface(0, chestZ - .02), surface(.08, chestZ - .08)], look.deep, .016);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .34, 1.24, 1.14, '#d2c39d', .014);
        limbLine(S, tE * .04, tE * .28, -away * .5, '#f6eedb', .014);
      },
      hips({ P, vector, lean, hipZ, p, look }) {
        for (let i = -4; i <= 4; i++) {
          const right = i * .07, forward = .2 - Math.abs(i) * .026, swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .26), vector(0, .03, 0), i % 2 ? '#e3d7b8' : look.main);
        }
      }
    },
    bonemail: {
      body: '#3a332f',
      under: () => '#2a2421',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // Lamellae of old bone laced in rows, a rib cage of longer bones across the chest.
        for (let row = 0; row < 3; row++) {
          const z = hipZ + .14 + row * .1;
          for (let col = -3; col <= 3; col++) {
            const x = col * .1 + (row % 2) * .05;
            poly([surface(x - .035, z + .085), surface(x + .035, z + .085), surface(x + .03, z), surface(x - .03, z)], row % 2 ? '#cdbf9e' : '#b9aa86', .01);
          }
        }
        if (front) for (let k = 0; k < 3; k++) {
          const z = chestZ + .08 - k * .08;
          for (const s of [-1, 1]) fine([surface(s * .03, z), surface(s * .17, z + .02), surface(s * .3, z - .05)], '#e3d8bd', .026);
        }
        fine([surface(0, chestZ + .16), surface(0, hipZ + .42)], front ? '#e3d8bd' : '#8d7f63', .03);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .46, 1.4, 1.26, '#cdbf9e', .014);
        limbShell(S, tE * .26, 1.22, 1.12, '#e3d8bd', .014);
        limbLine(S, tE * .1, tE * .42, away * .4, '#3a332f', .012);
      },
      hips({ P, vector, lean, hipZ, p }) {
        for (let i = -3; i <= 3; i++) {
          const right = i * .09, forward = .2 - Math.abs(i) * .03, swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .28), vector(0, .035, 0), i % 2 ? '#cdbf9e' : '#3a332f');
        }
      }
    },
    hide: {
      body: '#7a5534',
      under: () => '#4c321e',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A bristled hide, stitched up the front, with a belt.
        for (let k = 0; k < 14; k++) {
          const x = ((k * 37) % 13 - 6) * .05, z = hipZ + .3 + ((k * 17) % 9) * (chestZ - hipZ - .2) / 9;
          fine([surface(x, z), surface(x + .02, z + .05)], '#3f2b19', .012);
        }
        if (front) for (let k = 0; k < 6; k++) fine([surface(-.025, chestZ + .1 - k * .08), surface(.025, chestZ + .06 - k * .08)], '#d9b98c', .012);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#3b2414', .04);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .4, 1.36, 1.24, '#5e4027', .014);
        for (const [t, side] of [[.1, .5], [.2, -.3], [.3, .4]]) limbLine(S, tE * t, tE * (t + .06), side, '#2e2015', .014);
        limbLine(S, tE * .04, tE * .3, -away * .6, '#a98157', .014);
      }
    },
    cloak: {
      body: '#55555b',
      under: () => '#3a3a3f',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        fine([surface(-.3, chestZ + .1), surface(.25, hipZ + .25)], '#3a3a3f', .05);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#2f2f33', .035);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .55, 1.5, 1.4, '#6a6a71', .014);
        limbLine(S, tE * .05, tE * .5, -away * .6, '#8c8c94', .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // The hood thrown back round the neck, a clasp at the throat, and from behind the cloak
        // falling to the knees with a ragged hem.
        const centre = P(lean * .74, 0, chestZ + .16);
        if (front) {
          for (const s of [-1, 1]) fine([add(centre, vector(.05, s * .34, .02)), add(centre, vector(.22, s * .13, -.06))], '#6a6a71', .06);
          disc(add(centre, vector(.24, 0, -.08)), .035, '#b9b9c2');
          return;
        }
        const hem = [];
        for (let k = 0; k <= 8; k++) hem.push(add(centre, vector(-.22 - (k % 2) * .04, -.4 + k * .1, -1.05 - (k % 2) * .08)));
        poly([add(centre, vector(-.14, -.36, 0)), add(centre, vector(-.18, 0, .08)), add(centre, vector(-.14, .36, 0)), ...hem.reverse()], '#55555b', .012);
        fine([add(centre, vector(-.18, -.1, 0)), add(centre, vector(-.26, -.14, -.9))], '#3a3a3f', .016);
        fine([add(centre, vector(-.18, .12, 0)), add(centre, vector(-.26, .16, -.9))], '#3a3a3f', .016);
      }
    },
    gambeson: {
      body: '#c6b088',
      under: () => '#8f7a55',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Diamond quilting from waist to collar.
        for (let k = -5; k <= 5; k++) {
          fine([surface(k * .09 - .25, hipZ + .1), surface(k * .09 + .25, chestZ + .2)], '#957f58', .012);
          fine([surface(k * .09 + .25, hipZ + .1), surface(k * .09 - .25, chestZ + .2)], '#957f58', .012);
        }
        fine([-.2, -.1, 0, .1, .2].map(r => surface(r, chestZ + .2 - Math.abs(r) * .12)), '#e6d6b4', .03);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .5, 1.34, 1.24, '#c6b088', .014);
        for (const t of [.18, .34]) limbLine(S, tE * t, tE * t, 0, '#957f58', 0, 1.2, .014);
        limbLine(S, tE * .04, tE * .44, -away * .55, '#e6d6b4', .014);
      },
      hips(args) {
        skirt(args, ['#c6b088', '#b39c73'], .26, '#957f58');
      }
    },
    shroud: {
      body: '#d8d2c3',
      under: () => '#a49c8a',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Grave wrappings wound round the body, smudged with ash.
        for (let k = 0; k < 7; k++) {
          const z = hipZ + .14 + k * (chestZ - hipZ) / 7;
          fine([surface(-.38, z), surface(0, z + .06), surface(.38, z + .12)], '#aaa291', .016);
        }
        for (const [x, z] of [[-.15, .2], [.18, .45], [-.05, .65]]) disc(surface(x, hipZ + z * (chestZ - hipZ)), .05, 'rgba(70,64,58,.28)', false);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .7, 1.3, 1.2, '#d8d2c3', .014);
        for (const t of [.2, .4, .6]) limbLine(S, tE * t, tE * (t + .08), .6, '#aaa291', .012);
        limbLine(S, tE * .04, tE * .6, -away * .55, '#f0ebde', .012);
      },
      gown: { cloth: ['#d8d2c3', '#bdb6a5'], hem: '#8e8676', ragged: true }
    },
    vestment: {
      body: '#8a2a20',
      under: () => '#5d1913',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A gold stole down both sides of the front, and an ember embroidered on the chest.
        for (const s of [-1, 1]) {
          poly([surface(s * .1, chestZ + .21), surface(s * .2, chestZ + .2), surface(s * .17, hipZ + .1), surface(s * .08, hipZ + .1)], '#e2ac48', .01);
          fine([surface(s * .14, chestZ + .1), surface(s * .13, hipZ + .2)], '#8a2a20', .012);
        }
        if (front) {
          disc(surface(0, chestZ - .02), .055, '#ff9d4a');
          disc(surface(0, chestZ - .02), .026, '#ffe1a0', false);
        }
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .6, 1.36, 1.26, '#a23a2a', .014);
        limbLine(S, tE * .6, tE * .6, 0, '#e2ac48', 0, 1.26, .024);
        limbLine(S, tE * .05, tE * .5, -away * .55, '#c9584a', .014);
      },
      gown: { cloth: ['#8a2a20', '#6c1e16'], hem: '#e2ac48' }
    },
    rimerobe: {
      body: '#5a7c96',
      under: () => '#3b5568',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Frost spreading through the weave from the collar, and a silver sash.
        for (const s of [-1, 1]) {
          fine([surface(s * .05, chestZ + .2), surface(s * .14, chestZ + .02), surface(s * .1, chestZ - .12)], '#e2f3ff', .016);
          fine([surface(s * .14, chestZ + .02), surface(s * .27, chestZ - .04)], '#e2f3ff', .012);
          fine([surface(s * .1, chestZ - .12), surface(s * .2, chestZ - .22)], '#bfe2f6', .012);
        }
        fine([surface(-.32, hipZ + .26), surface(.32, hipZ + .2)], '#c8d6e0', .05);
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .62, 1.34, 1.24, '#6a8da8', .014);
        limbLine(S, tE * .62, tE * .62, 0, '#e2f3ff', 0, 1.24, .02);
        limbLine(S, tE * .05, tE * .5, -away * .55, '#bfe2f6', .014);
      },
      gown: { cloth: ['#5a7c96', '#476378'], hem: '#e2f3ff' }
    },
    habit: {
      body: '#2d2b33',
      under: () => '#1d1c22',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A rope belt, and the ferryman's obol hung at the throat.
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .22)), '#a48a5a', .03);
        if (front) {
          fine([surface(.04, hipZ + .22), surface(.07, hipZ + .02)], '#a48a5a', .022);
          fine([surface(-.08, chestZ + .2), surface(0, chestZ + .06), surface(.08, chestZ + .2)], '#a48a5a', .01);
          disc(surface(0, chestZ + .05), .036, '#d8b04a');
          disc(surface(0, chestZ + .05), .012, '#2d2b33', false);
        }
        g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .75, 1.5, 1.4, '#2d2b33', .014);
        limbLine(S, tE * .05, tE * .65, -away * .55, '#4a4752', .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // The cowl lies back on the shoulders.
        const centre = P(lean * .74, 0, chestZ + .16);
        if (front) {
          for (const s of [-1, 1]) fine([add(centre, vector(-.02, s * .3, .02)), add(centre, vector(.12, s * .18, .04))], '#3c3944', .07);
          return;
        }
        poly([add(centre, vector(-.12, -.24, .06)), add(centre, vector(-.16, 0, .12)), add(centre, vector(-.12, .24, .06)), add(centre, vector(-.22, 0, -.28))], '#3c3944', .012);
      },
      gown: { cloth: ['#2d2b33', '#222027'], hem: '#4a4752', drop: .68 }
    }
  };

  // The direction across a blade that lies flat to the camera, on the same side as side: a broad
  // blade then shows its full shape instead of turning edge-on.
  function flatAcross(aim, side) {
    const s = Math.hypot(...aim) || 1, k = Math.hypot(...side) || 1;
    const F = cross(aim.map(v => v / s), CAM), n = Math.hypot(...F);
    if (lying || n < .25) return side;
    const sign = F[0] * side[0] + F[1] * side[1] + F[2] * side[2] < 0 ? -1 : 1;
    return F.map(v => v / n * k * sign);
  }

  const championGear = {
    khopesh(al, aim, side) {
      const W = flatAcross(aim, side);
      const at = (x, y) => add(al(x), W.map(v => -v * y));
      taper(al(-.22), al(.19), .075, .065, '#87352a');
      disc(al(-.22), .077, '#ffc45a');
      poly([at(.14,-.07), at(.64,-.07), at(.78,.1), at(1,.15), at(1.19,.1), at(1.32,-.06),
        at(1.3,.14), at(1.17,.29), at(.95,.36), at(.73,.32), at(.51,.09), at(.14,.07)], '#ed992d', .021);
      fine([at(.19,.035), at(.57,.04), at(.76,.24), at(.96,.28), at(1.16,.22), at(1.29,.06)], '#994427', .044);
      fine([at(.54,.09), at(.74,.31), at(.95,.35), at(1.17,.28), at(1.29,.14), at(1.32,-.05)], '#fff7b2', .038);
      taper(at(.12,-.17), at(.16,.17), .052, .042, '#ffdb75');
      disc(at(.14,0), .097, '#ffce55');
      disc(at(.14,0), .052, '#c2351d', false);
    },
    tidelance(al, aim, side) {
      const W = flatAcross(aim, side);
      const at = (x, y) => add(al(x), W.map(v => v * y));
      taper(al(-.62), al(1.44), .066, .053, '#164858');
      fine([al(-.55), al(1.34)], '#66c4bc', .017);
      for (const x of [-.6, -.15, .41, 1.16]) taper(al(x), al(x+.08), .08, .08, '#ffce73');
      for (const s of [-1, 1]) {
        poly([at(1.37,0), at(1.13,s*.23), at(1.44,s*.12), at(1.87,0)], s < 0 ? '#dfffff' : '#38bfb9', .017);
        fine([at(1.26,s*.16), at(1.44,s*.09), at(1.77,0)], '#187c92', .023);
      }
      disc(al(1.36), .078, '#facc74');
      disc(al(1.36), .042, '#dfffff', false);
    },
    rapier(al, aim, side, look, charge, ornate) {
      const brass = ornate ? '#ffd777' : '#bc874e';
      const up = upOf(aim, side);
      const at = (d, w, h = 0) => add(al(d, w), up.map(v => v * h));
      taper(al(-.22), al(.10), .056, .064, ornate ? '#18242e' : '#684630');
      disc(al(-.24), ornate ? .081 : .059, brass);
      if (ornate) disc(al(-.24), .044, '#44efdf', false);
      taper(al(.11), al(1.59), .060, .010, '#d8eaf5', .012);
      fine([al(.16), al(1.55)], '#fffef0', .018);
      taper(al(.12, -.18), al(.095, .19), .037, .033, brass);
      for (const sign of [-1, 1]) {
        const loop = [at(.12, .14 * sign), at(.03, .17 * sign, .09), at(-.12, .12 * sign, .12), at(-.20, 0, .04)];
        fine(loop, '#512f22', .059); fine(loop, brass, .036);
        if (ornate) fine([at(.16, 0), at(.10, .19 * sign, -.10), at(-.05, .13 * sign, -.12), at(-.18, 0)], '#fff0a5', .034);
      }
    },
    // tint (questGear) recolours the timber and edge and may add to each limb tip: { timber, edge, tip(at, sign) }.
    longbow(al, aim, side, look, charge, ornate, tint) {
      const state = typeof charge === 'object' ? charge : { draw: BRACE, charge };
      const { A, U, s } = bowAxes(aim, side, state.stowed ? 0 : CANT);
      const flung = state.charge?.flung;
      const draw = state.draw ?? BRACE, grip = flung ? sub(al(draw), flung) : al(draw);
      const at = (x, y) => grip.map((v, i) => v + s * (A[i] * x + U[i] * y));
      const loaded = state.charge >= 0 && !state.stowed;
      const pull = loaded ? clamp01((draw - BRACE) / (FULL_DRAW - BRACE)) : 0;
      const timber = tint?.timber ?? (ornate ? '#493243' : '#be925b'), edge = tint?.edge ?? (ornate ? '#efc560' : '#f6d69a');
      const limb = (u, sign) => at(-(.24 + .18 * pull) * u ** 1.8, sign * (1.13 - .08 * pull) * u);
      const nock = loaded ? al(0) : at(-.24, 0);
      const string = [limb(1, -1), nock, limb(1, 1)];
      stroke(string, .038, ink); stroke(string, .018, '#fff2d6');
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
          const u = i / 7, v = (i + 1) / 7;
          taper(limb(u, sign), limb(v, sign), .054 - .029 * u, .054 - .029 * v, timber, false);
        }
        fine([limb(.17, sign), limb(.52, sign), limb(.78, sign)], edge, .014);
        taper(limb(.88, sign), limb(1, sign), .039, .017, edge, false);
        if (ornate) for (const u of [.25, .48, .72]) taper(limb(u, sign), limb(u + .055, sign), .056, .052, '#fce398', false);
        tint?.tip?.(limb(1, sign), limb(.9, sign), sign);
      }
      taper(at(0, -.13), at(0, .13), .065, .065, ornate ? '#226d77' : '#6a432f');
      if (ornate) disc(at(.036, .17), .050, '#58e6dc', false);
      if (loaded) {
        const tip = al(.95);
        stroke([nock, tip], .03, '#ead3a6');
        poly([al(.8, -.045), tip, al(.8, .045)], '#ecfaff', .01);
        fine([al(.02, -.04), al(.17)], '#dc7661', .045);
      }
    },
    heavycrossbow(al, aim, side, look, charge, ornate) {
      const wood = ornate ? '#39323e' : '#9a6241', band = ornate ? '#ffc863' : '#b59672';
      const up = upOf(aim, side), at = (d, w, h = 0) => add(al(d, w), up.map(v => v * h));
      // Deep butt, raised rail, broad bow and a short stirrup at the muzzle.
      taper(at(-.48, 0, -.10), at(.10, 0), .163, .118, wood);
      taper(at(-.06, 0), at(.77, 0), .114, .089, wood);
      fine([at(-.19, 0, .11), at(.76, 0, .08)], '#b7c8ce', .055);
      for (const sign of [-1, 1]) {
        const arc = [at(.63, 0), at(.68, .25 * sign), at(.51, .58 * sign), at(.32, .78 * sign)];
        stroke(arc, .13, '#31333d'); stroke(arc, .074, ornate ? '#9a8196' : '#9aaab0');
        taper(arc[2], arc[3], .062, .037, band, false);
      }
      const nock = charge < 0 ? .31 : -.09;
      stroke([at(.32, -.78), at(nock, 0, .1), at(.32, .78)], .026, '#ffe8c9');
      fine([at(.69, -.08), at(.92, -.10), at(.96, .10), at(.69, .08)], '#bbbdaf', .041);
      for (const d of [-.32, .43]) taper(al(d), al(d + .07), .13, .13, band, false);
      if (ornate) { taper(at(.05, 0, .06), at(.36, 0, .07), .068, .06, '#48cabb'); disc(at(-.28, 0, .09), .06, '#7df5e5'); }
      if (charge >= 0) {
        stroke([at(-.10, 0, .13), at(.89, 0, .13)], .039, '#edd9a4');
        poly([at(.75, -.065, .13), at(.95, 0, .13), at(.75, .065, .13)], metal.edge, .01);
      }
    },
    katar(al, aim, side, look) {
      for (const w of [-.10, .10]) taper(al(-.30, w), al(.12, w), .04, .055, '#be8941');
      taper(al(-.08, -.10), al(-.08, .10), .055, .055, look.main);
      poly([al(.07, -.14), al(.73), al(.07, .14)], metal.steel);
      poly([al(.07), al(.73), al(.07, .14)], metal.iron, false);
    },
    glaive(al, aim, side, look) {
      taper(al(-.76), al(1.13), .062, .048, '#80492e');
      taper(al(-.16), al(.13), .077, .073, look.main);
      taper(al(1.02), al(1.19), .085, .08, '#bc8a47');
      poly([al(1.13, -.06), al(1.55, -.07), al(1.94, -.16), al(1.72, .08), al(1.46, .18), al(1.20, .12)], metal.steel);
      fine([al(1.20, .12), al(1.46, .18), al(1.72, .08), al(1.94, -.16)], metal.edge, .024);
    },
    gladius(al, aim, side, look) {
      // A short, broad stabbing blade with a ball pommel and an oval guard.
      taper(al(-.2), al(.05), .075, .07, '#5b3322');
      for (const d of [-.15, -.08, -.01]) fine([al(d, -.035), al(d + .02, .035)], '#2a160e', .012);
      disc(al(-.24), .07, '#d39a3e');
      disc(al(-.25, -.02), .03, '#ffdc8c', false);
      poly([al(.04, -.13), al(.09, -.13), al(.11, 0), al(.09, .13), al(.04, .13), al(.02, 0)], '#d39a3e');
      poly([al(.1, -.085), al(.55, -.08), al(.72, -.06), al(.86, 0), al(.72, .06), al(.55, .08), al(.1, .085)], metal.steel);
      poly([al(.11, 0), al(.86, 0), al(.72, .06), al(.55, .08), al(.11, .085)], metal.iron, false);
      fine([al(.14, 0), al(.66, 0)], metal.dark, .022);
      fine([al(.14, -.06), al(.62, -.058), al(.82, -.01)], metal.edge, .014);
    },
    sica(al, aim, side) {
      // A curved Thracian blade, edge on the inside of the bend.
      taper(al(-.2), al(.06), .07, .065, '#43271a');
      for (const d of [-.14, -.06]) fine([al(d, -.03), al(d + .02, .03)], '#1d100a', .012);
      disc(al(-.23), .05, '#cf963c');
      taper(al(.05, -.1), al(.05, .1), .06, .06, '#cf963c');
      const bend = d => .2 * (d - .1) * (d - .1);
      const back = [], edge = [];
      for (let i = 0; i <= 8; i++) {
        const d = .1 + i * .1, w = .06 * (1 - i / 9);
        back.push(al(d, bend(d) + w));
        edge.unshift(al(d, bend(d) - w));
      }
      poly([...back, al(.98, bend(.98) + .02), ...edge], metal.steel);
      fine(edge.slice().reverse().slice(1), metal.edge, .014);
      fine(back.slice(0, 7).map(v => add(v, side.map(x => x * -.025))), metal.dark, .012);
    },
    trident(al, aim, side, look) {
      // A retiarius' fishing spear: an ash shaft, a team-colored grip, a bronze collar and three
      // barbed iron prongs on a crossbar.
      taper(al(-.8), al(1.42), .058, .052, '#7a432c');
      fine([al(-.78, .012), al(1.4, .012)], '#a8693f', .012);
      taper(al(-.12), al(.1), .072, .072, look.main);
      fine([al(-.1), al(.08)], look.light, .018);
      taper(al(1.34), al(1.46), .1, .082, '#d39a3e');
      fine([al(1.36, -.02), al(1.44, -.02)], '#ffdc8c', .012);
      taper(al(1.47, -.17), al(1.47, .17), .055, .055, metal.iron);
      for (const w of [-.165, 0, .165]) {
        const tip = w ? 1.86 : 1.97, out = Math.sign(w);
        taper(al(1.47, w), al(tip - .12, w), .042, .034, metal.iron);
        fine([al(1.5, w - .008), al(tip - .14, w - .008)], metal.edge, .009);
        poly([al(tip - .15, w - .048), al(tip, w), al(tip - .15, w + .048), al(tip - .12, w)], metal.steel);
        // Side prongs carry a barb on the outside, the middle one on both sides.
        for (const s of out ? [out] : [-1, 1]) {
          poly([al(tip - .15, w + s * .046), al(tip - .27, w + s * .09), al(tip - .2, w + s * .02)], metal.steel, .012);
        }
      }
    },
    flail(al, aim, side, look, charge) {
      // A short haft with an iron ferrule, a chain of links and a spiked ball. The chain hangs
      // under its own weight unless the swing flings it out along the haft.
      const fling = charge && typeof charge === 'object' ? charge.fling : 0;
      taper(al(-.2), al(.3), .07, .064, '#5b3322');
      for (const d of [-.14, -.06, .02]) fine([al(d, -.032), al(d + .02, .032)], '#2a160e', .012);
      taper(al(.24), al(.34), .085, .075, metal.iron);
      disc(al(-.23), .05, '#d39a3e');
      const top = al(.35), length = .62 * SIZE, s = Math.hypot(...aim) || 1;
      const out = aim.map(v => v / s * (.25 + fling)), dir = add(out, [0, 0, -(1 - fling) * 1.1]);
      const size = Math.hypot(...dir) || 1;
      // Staggered, the ball rests on its spikes and the chain drapes down to it.
      const ball = resting ? slack(top, aim, length, .2) : add(top, dir.map(v => v / size * length));
      // A little sag in the middle of the chain while it hangs slack.
      const mid = add(lerp(top, ball, .5), [0, 0, -(1 - fling) * .04]);
      if (resting) mid[2] = SAND / 2;
      for (let i = 1; i <= 7; i++) {
        const u = i / 8, at = lerp(lerp(top, mid, u), lerp(mid, ball, u), u);
        disc(at, i % 2 ? .026 : .02, i % 2 ? metal.iron : metal.dark, .01);
      }
      const across = side.map(v => v / (Math.hypot(...side) || 1)), up = [0, 0, 1];
      const ring = (a, r) => add(ball, add(across.map(v => v * Math.cos(a) * r), up.map(v => v * Math.sin(a) * r)));
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2 + .2;
        poly([ring(a - .3, .1), ring(a, .2), ring(a + .3, .1)], metal.steel, .012);
      }
      disc(ball, .12, metal.iron);
      disc(add(ball, [0, 0, .035]), .045, metal.steel, false);
      disc(add(ball, [0, 0, .05]), .018, metal.edge, false);
    },
    falx(al, aim, side, look) {
      // A long two-handed grip bound in team-colored leather, a bronze collar, and a short heavy
      // blade that bends forward into a hook, the edge on the inside of the curve. The blade is
      // laid flat to the camera so its shape reads from every side.
      taper(al(-.42), al(.4), .07, .066, '#5b3322');
      for (const d of [-.3, .02]) taper(al(d), al(d + .14), .078, .078, look.main);
      for (const d of [-.26, -.2, .06, .12]) fine([al(d, -.035), al(d + .02, .035)], look.deep, .01);
      disc(al(-.45), .055, '#d39a3e');
      taper(al(.36), al(.44), .1, .09, '#d39a3e');
      fine([al(.38, -.02), al(.42, -.02)], '#ffdc8c', .012);
      const W = flatAcross(aim, side);
      const at = (d, w) => add(al(d), W.map(v => v * w));
      const bend = d => .62 * (d - .44) * (d - .44);
      const back = [], edge = [];
      for (let i = 0; i <= 10; i++) {
        const d = .44 + i * .08, w = .1 * (1 - i / 13);
        back.push(at(d, bend(d) - w));
        edge.unshift(at(d, bend(d) + w * .7));
      }
      const tip = at(1.3, bend(1.3) + .1);
      poly([...back, tip, ...edge], metal.steel);
      poly([...back.slice(1, 10).map((v, i) => lerp(v, edge[9 - i], .55)), ...edge.slice(1)], metal.iron, false);
      fine([...edge.slice().reverse().slice(1), tip], metal.edge, .018);
      fine(back.slice(1, 9).map((v, i) => lerp(v, edge[9 - i], .2)), metal.dark, .014);
    },
    hammer(al, aim, side, look) {
      // An ash haft with a leather grip and iron langets, and a forged head: a square striking face
      // on one side, a down-curved spike on the other and a short point on top.
      taper(al(-.22), al(.86), .062, .056, '#7a432c');
      fine([al(-.2, .012), al(.84, .012)], '#a8693f', .012);
      taper(al(-.18), al(.12), .074, .074, '#5b3322');
      for (const d of [-.12, -.04, .04]) fine([al(d, -.035), al(d + .02, .035)], '#2a160e', .012);
      disc(al(-.25), .05, metal.iron);
      for (const w of [-.03, .03]) fine([al(.56, w), al(.82, w)], metal.dark, .016);
      const W = flatAcross(aim, side);
      const at = (d, w) => add(al(d), W.map(v => v * w));
      poly([at(.8, -.06), at(.8, .17), at(.77, .17), at(.77, .25), at(1.01, .25), at(1.01, .17), at(.98, .17), at(.98, -.06)], metal.iron);
      poly([at(.77, .19), at(.77, .25), at(1.01, .25), at(1.01, .19)], metal.steel, .012);
      fine([at(.79, .24), at(.99, .24)], metal.edge, .012);
      poly([at(.82, -.06), at(.8, -.2), at(.72, -.34), at(.86, -.22), at(.96, -.06)], metal.steel);
      fine([at(.86, -.08), at(.76, -.3)], metal.edge, .01);
      poly([at(.98, -.04), at(1.14, 0), at(.98, .04)], metal.steel, .012);
      disc(at(.89, .05), .03, '#d39a3e', .01);
    },
    axe(al, aim, side, look) {
      // A bearded battle axe: an ash haft with a leather grip, an iron butt cap and a team-colored
      // cord under the head. The head is forged thin: a socket, a short square poll at the back
      // and a blade whose edge sweeps down into a hooked beard. Laid flat to the camera.
      taper(al(-.24), al(1.0), .06, .054, '#7a432c');
      fine([al(-.22, .012), al(.98, .012)], '#a8693f', .012);
      taper(al(-.2), al(.12), .072, .072, '#5b3322');
      for (const d of [-.14, -.06, .02, .1]) fine([al(d, -.034), al(d + .02, .034)], '#2a160e', .012);
      disc(al(-.26), .045, metal.iron);
      taper(al(.62), al(.7), .07, .07, look.main);
      fine([al(.63), al(.69)], look.light, .016);
      // A cut swings the head toward -side, so the edge goes there and leads the blow.
      const W = flatAcross(aim, side).map(v => -v);
      const at = (d, w) => add(al(d), W.map(v => v * w));
      taper(al(.8), al(1.0), .1, .09, metal.dark);
      // The blade: neck, toe, the curved edge and the beard hooking back to the haft.
      const edge = [at(1.1, .3), at(1.05, .34), at(.97, .36), at(.86, .35), at(.75, .31), at(.66, .24)];
      poly([at(.97, .04), at(1.0, .1), ...edge, at(.7, .17), at(.79, .12), at(.83, .04)], metal.steel);
      poly([at(.95, .05), at(.97, .12), at(1.0, .26), at(.84, .27), at(.76, .2), at(.81, .1), at(.84, .05)], metal.iron, false);
      fine(edge, metal.edge, .02);
      fine([at(1.02, .22), at(.94, .28), at(.82, .27), at(.73, .22)], metal.dark, .012);
      // The poll behind the socket.
      poly([at(.83, -.04), at(.85, -.12), at(.95, -.12), at(.97, -.04)], metal.iron, .014);
      fine([at(.86, -.11), at(.94, -.11)], metal.steel, .012);
      disc(at(.9, 0), .026, '#d39a3e', .01);
    },
    maul(al, aim, side, look) {
      // A two-handed war maul: a long hickory haft with a leather grip for both hands and a team-
      // colored band between them, iron langets riveted up to a heavy forged head with flared
      // striking faces at both ends and a bronze band round the socket. Laid flat to the camera.
      taper(al(-.34), al(1.08), .068, .062, '#6b3a24');
      fine([al(-.32, .013), al(1.06, .013)], '#9a5f38', .013);
      taper(al(-.16), al(.44), .078, .078, '#5b3322');
      for (const d of [-.1, -.02, .06, .24, .32, .4]) fine([al(d, -.036), al(d + .022, .036)], '#2a160e', .012);
      taper(al(.11), al(.19), .084, .084, look.main);
      fine([al(.12), al(.18)], look.light, .016);
      disc(al(-.36), .052, metal.iron);
      disc(al(-.37, -.01), .02, metal.steel, false);
      for (const w of [-.034, .034]) fine([al(.74, w), al(1.04, w)], metal.dark, .018);
      for (const d of [.8, .92]) disc(al(d), .018, metal.steel, .008);
      const W = flatAcross(aim, side);
      const at = (d, w) => add(al(d), W.map(v => v * w));
      // The block, then a flared face at each end, the far rim catching the light.
      poly([at(1.03, -.23), at(1.25, -.23), at(1.25, .23), at(1.03, .23)], metal.iron);
      poly([at(1.21, -.22), at(1.25, -.22), at(1.25, .22), at(1.21, .22)], metal.dark, false);
      for (const s of [-1, 1]) {
        poly([at(1.04, s * .22), at(.99, s * .25), at(.99, s * .3), at(1.29, s * .3), at(1.29, s * .25), at(1.24, s * .22)], metal.steel);
        fine([at(1.0, s * .295), at(1.28, s * .295)], metal.edge, .014);
        fine([at(1.06, s * .24), at(1.22, s * .24)], metal.dark, .01);
      }
      poly([at(1.02, -.06), at(1.26, -.06), at(1.26, .06), at(1.02, .06)], '#b98a3a', .014);
      fine([at(1.04, -.03), at(1.24, -.03)], '#ffdc8c', .012);
      disc(at(1.14, 0), .036, look.trim, .01);
      for (const s of [-1, 1]) disc(at(1.14, s * .14), .016, metal.steel, .008);
    },
    sling(al, aim, side, look, charge) {
      // Two braided cords from a finger loop to a leather pouch that cradles a stone. On the
      // release one cord lets go and the empty pouch snaps out along the throw.
      const c = charge && typeof charge === 'object' ? charge : { whirl: -1, raise: 0, whip: 0, loaded: true };
      const hand = al(0), R = .46 * SIZE;
      const A = aim.map(v => v / (Math.hypot(...aim) || 1)), S = side.map(v => v / (Math.hypot(...side) || 1));
      const scale = (v, k) => v.map(x => x * k);
      let pouch;
      if (c.whirl >= 0 && c.raise > .5) {
        // Three turns over the windup, flat over the head.
        const a = c.whirl * Math.PI * 2 * 3;
        pouch = add(hand, add(add(scale(A, Math.cos(a) * R), scale(S, Math.sin(a) * R)), [0, 0, .04]));
      } else if (resting) pouch = slack(hand, aim, R, .16);
      else if (lying) pouch = add(hand, scale(A, R * .95));
      else if (c.whip > 0) pouch = add(hand, add(scale(A, R * .95), [0, 0, -R * .3 * (1 - c.whip)]));
      else pouch = add(hand, add(scale(A, R * .18 * (1 + c.raise)), [0, 0, -R * (1 - c.raise * .5)]));
      if (c.whirl >= 0 && c.raise > .5 && !masking) {
        // A pale motion trail along the circle behind the pouch sells the spin.
        const a = c.whirl * Math.PI * 2 * 3, trail = [];
        for (let i = 0; i <= 12; i++) {
          const b = a - i * .32;
          trail.push(add(hand, add(add(scale(A, Math.cos(b) * R), scale(S, Math.sin(b) * R)), [0, 0, .04])));
        }
        late.push(() => {
          stroke(trail, .09, 'rgba(255,238,205,.2)');
          stroke(trail.slice(0, 7), .045, 'rgba(255,246,226,.45)');
        });
      }
      const mid = lerp(hand, pouch, .5), off = scale(S, .03);
      const cord = (points, color) => { stroke(points, .036, ink); stroke(points, .018, color); };
      cord([hand, add(mid, off), add(pouch, scale(off, .6))], '#e3cf9f');
      if (c.loaded) cord([hand, sub(mid, off), sub(pouch, scale(off, .6))], '#c2a874');
      else cord([hand, add(sub(mid, off), [0, 0, -.06]), add(pouch, add(scale(A, .16), [0, 0, -.1]))], '#c2a874');
      const along = sub(pouch, mid), size = Math.hypot(...along) || 1;
      taper(sub(pouch, scale(along, .08 / size)), add(pouch, scale(along, .08 / size)), .13, .11, '#7a4a2c');
      if (c.loaded) {
        disc(add(pouch, [0, 0, .04]), .062, '#a8a196');
        disc(add(pouch, [0, 0, .06]), .022, '#efe9dc', false);
      }
      disc(hand, .028, '#d8c49a', .01);
    },
    pilum(al, aim, side, look) {
      // Wooden shaft, a lead weight, a long iron shank and a small pyramid point, a little taller
      // than the man who throws it.
      taper(al(-.5), al(.7), .058, .052, '#7a432c');
      fine([al(-.48, .012), al(.68, .012)], '#a8693f', .012);
      taper(al(.4), al(.53), .115, .095, metal.dark);
      fine([al(.42), al(.51)], metal.iron, .03);
      taper(al(.68), al(1.08), .034, .028, metal.iron);
      fine([al(.7, .008), al(1.04, .006)], metal.edge, .008);
      poly([al(1.06, -.05), al(1.24, 0), al(1.06, .05), al(1.03, 0)], metal.steel);
      taper(al(-.1), al(.06), .075, .075, look.main);
      fine([al(-.08), al(.04)], look.light, .02);
    },
    recurve(al, aim, side, look, charge) {
      // A horn-and-sinew composite recurve, designed as a side profile first: a thick wrapped grip,
      // working limbs that sweep back toward the archer to the string bridges, and stiff bone ears
      // that flick forward again. The profile is mapped onto the bow plane, canted, and each limb is
      // drawn as a solid strip with faces: dark sinew back, pale horn belly, laminated sides.
      // The string hand is at the nock (this weapon's hand) and the grip is `draw` ahead of it.
      const state = typeof charge === 'object' ? charge : { draw: BRACE, charge };
      const flung = state.charge?.flung;
      const loosed = flung || state.charge < 0 || state.stowed;
      const { A, U, L, s } = bowAxes(aim, side, state.stowed ? 0 : CANT);
      const draw = state.draw, brace = BRACE * s;
      const f = loosed ? 0 : clamp01((draw - BRACE) / (FULL_DRAW - BRACE));
      const grip = flung ? sub(al(draw), flung) : al(draw);
      const at = (x, y) => grip.map((v, i) => v + A[i] * x + U[i] * y);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const scaled = (v, k) => v.map(x => x * k);
      const toward = (a, ...terms) => terms.reduce((p, [v, k]) => p.map((x, i) => x + v[i] * k), a);
      const minPx = (w, px) => Math.max(w, px / res);

      // Side profile of the upper limb in world units: x toward the target, y along the limb axis.
      const gh = .1, ear = .25;
      const bridge = [mix(.03 - brace, -.1 - brace, f), mix(.66, .55, f)];
      const back = mix(.72, 1.1, f), flick = mix(.5, .06, f);
      const T3 = [-Math.sin(back), Math.cos(back)], E = [Math.sin(flick), Math.cos(flick)];
      const P1 = [0, gh + (bridge[1] - gh) * .38], P2 = [bridge[0] - T3[0] * .16, bridge[1] - T3[1] * .16];
      const bez = (u, a, b, c, d) => [0, 1].map(k => (1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * b[k] + 3 * (1 - u) * u * u * c[k] + u ** 3 * d[k]);
      const profile = [{ p: [0, 0], t: .11, w: .078, kind: 'grip' }, { p: [0, gh], t: .11, w: .078, kind: 'grip' }];
      for (let i = 1; i <= 8; i++) {
        const u = i / 8;
        profile.push({ p: bez(u, [0, gh], P1, P2, bridge), t: mix(.086, .05, u), w: mix(.076, .048, u), kind: 'limb' });
      }
      const knee = [bridge[0] + T3[0] * .045, bridge[1] + T3[1] * .045];
      const end = [knee[0] + E[0] * (ear - .045), knee[1] + E[1] * (ear - .045)];
      for (let i = 1; i <= 4; i++) {
        const u = i / 4;
        const q = [0, 1].map(k => (1 - u) ** 2 * bridge[k] + 2 * (1 - u) * u * knee[k] + u * u * end[k]);
        profile.push({ p: q, t: mix(.054, .044, u), w: mix(.044, .036, u), kind: 'ear' });
      }
      const n = profile.length - 1, bridgeAt = n - 4;

      const colors = {
        grip: { back: '#3f2417', belly: '#3f2417', side: '#2e1a10', sideBack: '#2e1a10' },
        limb: { back: '#4b2416', belly: '#e9c992', side: '#d6ac72', sideBack: '#3a1c11' },
        ear: { back: '#d9c59b', belly: '#f1e4c6', side: '#e4d3ad', sideBack: '#e4d3ad' }
      };
      const limbs = [1, -1].map(sign => {
        const C = [], N = [], T = [], wide = [], deep = [];
        profile.forEach((sample, i) => {
          const a = profile[Math.max(0, i - 1)].p, b = profile[Math.min(n, i + 1)].p;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
          C.push(at(sample.p[0], sample.p[1] * sign));
          T.push(toward([0, 0, 0], [A, tx], [U, ty * sign]));
          N.push(toward([0, 0, 0], [A, ty], [U, -tx * sign]));
          deep.push(minPx(sample.t, 3.2) / 2);
          wide.push(minPx(sample.w, 2.6) / 2);
        });
        // Each face is a strip: [normal at sample i, edge point at sample i on side a = -1 or 1].
        const faces = [
          { key: 'back', normal: i => N[i], edge: (i, a) => toward(C[i], [N[i], deep[i]], [L, a * wide[i]]) },
          { key: 'belly', normal: i => scaled(N[i], -1), edge: (i, a) => toward(C[i], [N[i], -deep[i]], [L, a * wide[i]]) },
          { key: 'side', normal: () => L, edge: (i, a) => toward(C[i], [L, wide[i]], [N[i], a * deep[i]]), split: 1 },
          { key: 'side', normal: () => scaled(L, -1), edge: (i, a) => toward(C[i], [L, -wide[i]], [N[i], a * deep[i]]), split: -1 }
        ];
        const runs = [];
        for (const face of faces) {
          let from = null;
          for (let i = 0; i <= n; i++) {
            const open = i < n && dot(add(face.normal(i), face.normal(i + 1)), CAM) > 0;
            const kind = i < n ? profile[i + 1].kind : null;
            if (from !== null && (!open || kind !== profile[from + 1].kind)) {
              runs.push({ face, from, to: i, kind: profile[from + 1].kind });
              from = null;
            }
            if (open && from === null) from = i;
          }
        }
        return { sign, C, N, T, wide, deep, runs, faces };
      });
      const strip = (face, from, to, a0 = -1, a1 = 1) => {
        const points = [];
        for (let i = from; i <= to; i++) points.push(face.edge(i, a0));
        for (let i = to; i >= from; i--) points.push(face.edge(i, a1));
        return points;
      };
      const path = points => { g.beginPath(); points.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](px(v), py(v))); g.closePath(); };
      // Where the limb's silhouette reaches across the screen at sample i: a band from edge to edge.
      const across = (limb, i) => {
        const tx = px(limb.T[i]) - px([0, 0, 0]), ty = py(limb.T[i]) - py([0, 0, 0]);
        const l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
        let lo = null, hi = null;
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const v = toward(limb.C[i], [limb.N[i], a * limb.deep[i]], [L, b * limb.wide[i]]);
          const d = (px(v) - px(limb.C[i])) * nx + (py(v) - py(limb.C[i])) * ny;
          if (!lo || d < lo.d) lo = { d, v };
          if (!hi || d > hi.d) hi = { d, v };
        }
        return [lo.v, hi.v];
      };

      const drawLimbs = () => {
        if (masking) {
          g.fillStyle = '#000';
          for (const limb of limbs) for (const run of limb.runs) { path(strip(run.face, run.from, run.to)); g.fill(); }
          return;
        }
        // Ink under every face first, then the faces, so the strip reads as one solid piece.
        g.strokeStyle = ink;
        g.lineWidth = res * (lw + .012);
        g.lineJoin = 'round';
        for (const limb of limbs) for (const run of limb.runs) { path(strip(run.face, run.from, run.to)); g.stroke(); }
        for (const limb of limbs) for (const run of limb.runs) {
          const palette = colors[run.kind];
          path(strip(run.face, run.from, run.to));
          g.fillStyle = palette[run.face.key];
          g.fill();
          if (run.face.split && run.kind === 'limb') {
            // The laminate seen from the side: horn toward the string, sinew toward the target.
            path(strip(run.face, run.from, run.to, .1, 1));
            g.fillStyle = palette.sideBack;
            g.fill();
          }
        }
        for (const limb of limbs) {
          // Gold inlay down the sinew back, a shine down the horn belly.
          for (const run of limb.runs) {
            if (run.kind !== 'limb') continue;
            const centre = [];
            for (let i = run.from; i <= run.to; i++) {
              if (run.face.key === 'back') centre.push(toward(limb.C[i], [limb.N[i], limb.deep[i]]));
              else if (run.face.key === 'belly') centre.push(toward(limb.C[i], [limb.N[i], -limb.deep[i]], [L, limb.wide[i] * .25]));
              else centre.push(toward(limb.C[i], [L, run.face.split * limb.wide[i]], [limb.N[i], -limb.deep[i] * .5]));
            }
            stroke(centre, minPx(.013, 1), run.face.key === 'back' ? '#d6a04a' : '#fff1d2');
          }
          // Bronze collars where the grip fades into the limbs, a bone string bridge at the knee,
          // a dark sinew binding where the ear is set into the limb, and a nock knob at the tip.
          const [c0, c1] = across(limb, 1);
          taper(c0, c1, minPx(.034, 1.6), minPx(.034, 1.6), '#cf963c', .01);
          const [b0, b1] = across(limb, bridgeAt + 1);
          taper(b0, b1, minPx(.026, 1.3), minPx(.026, 1.3), '#24120b', false);
          disc(toward(limb.C[bridgeAt], [limb.N[bridgeAt], -limb.deep[bridgeAt] * .8]), minPx(.018, 1.2), '#f4ead2', .01);
          disc(toward(limb.C[n], [limb.T[n], -.006]), minPx(.025, 1.5), '#f4ead2', .01);
        }
        // Leather wrap across the grip.
        const [w0, w1] = across(limbs[0], 0);
        for (const h of [-.07, -.025, .025, .07]) stroke([toward(w0, [U, h - .012]), toward(w1, [U, h + .012])], minPx(.012, 1), '#8a5634');
      };

      // The string: from each tip, over the bridge while it still rests on the ear, to the nock.
      // Loosed (or stowed), it snaps straight at brace height and the arrow is gone.
      const nock = loosed ? at(-brace, 0) : al(0);
      const drawString = () => {
        const points = [];
        for (const limb of limbs) {
          const tip = toward(limb.C[n], [limb.N[n], -limb.deep[n]]);
          const rest = toward(limb.C[bridgeAt], [limb.N[bridgeAt], -limb.deep[bridgeAt]]);
          const y = (v) => dot(sub(v, grip), U) * limb.sign, x = v => dot(sub(v, grip), A);
          const line = x(nock) + (x(tip) - x(nock)) * (y(rest) - y(nock)) / ((y(tip) - y(nock)) || 1);
          points.push(x(rest) < line - .004 ? [tip, rest] : [tip]);
        }
        const route = [...points[0], nock, ...points[1].reverse()];
        const width = minPx(.018, 1.25);
        stroke(route, width + minPx(.016, 1), ink);
        if (!masking) stroke(route, width, '#fff6e2');
      };

      // The arrow keeps its length, so it visibly slides back through the bow as the string comes
      // to the cheek: shaft, two-colored fletching at the nock and a steel broadhead past the grip.
      const arrow = loosed ? null : (() => {
        const tip = add(nock, scaled(A, ARROW * s));
        const screen = v => [px(v) - px([0, 0, 0]), py(v) - py([0, 0, 0])];
        const [ax, ay] = screen(A);
        const wing = [U, L].map(v => { const [vx, vy] = screen(v); return { v, d: Math.abs(ax * vy - ay * vx) }; })
          .sort((a, b) => b.d - a.d)[0].v;
        const shaft = minPx(.032, 1.8);
        return {
          rear() {
            taper(add(nock, scaled(A, .01)), grip, shaft, shaft, '#c8975c', .012);
            for (const k of [1, -1]) poly([toward(nock, [A, .04]), toward(nock, [A, .25]), toward(nock, [A, .21], [wing, k * .045]),
              toward(nock, [A, .06], [wing, k * .065])], k > 0 ? '#c83b3b' : '#f2ead8', .01);
            disc(nock, minPx(.02, 1.3), '#2a160e', false);
          },
          front() {
            taper(grip, toward(tip, [A, -.15]), shaft, shaft, '#c8975c', .012);
            taper(toward(tip, [A, -.2]), toward(tip, [A, -.13]), shaft * 1.3, shaft * 1.2, '#3c2a20', .01);
            poly([toward(tip, [A, -.16], [wing, .018]), toward(tip, [A, -.08], [wing, .062]), tip,
              toward(tip, [A, -.08], [wing, -.062]), toward(tip, [A, -.16], [wing, -.018])], '#e3eef2', .012);
            fine([toward(tip, [A, -.15]), toward(tip, [A, -.02])], '#5c7080', minPx(.012, .9));
            const pull = Math.max(0, state.charge);
            if (pull > .5) shine(toward(tip, [A, -.04]), .14 + pull * .16, `rgba(${look.glow},${.4 + pull * .4})`);
          }
        };
      })();

      // Paint back to front: the string side is nearer the camera when the archer faces away.
      if (dot(A, CAM) > 0) {
        drawString();
        if (arrow) arrow.rear();
        drawLimbs();
        if (arrow) arrow.front();
      } else {
        if (arrow) arrow.front();
        drawLimbs();
        drawString();
        if (arrow) arrow.rear();
      }
    }
  };

  function scutum(r, spec, look, facing, c) {
    const { j, vector } = r;
    const W = spec.shield === 'scutum' ? .49 : .42, T = .64;
    // Curved like a half cylinder: the middle bulges toward the enemy.
    // Held angled around the front of the body, inner edge forward, so it never shows edge-on.
    // The board's own upright, which topples with the body.
    const rise = r.p.fall ? vector(0, 0, 1).map(x => x / SIZE) : [0, 0, 1];
    const pt = (u, v, scale = 1, depth = 0) => add(add(j.handL, vector(.05 + (1 - u * u) * .08 + u * W * scale * .38 + depth, u * W * scale * .92, 0)), rise.map(x => x * v * T * scale));
    const edge = (scale, depth = 0) => {
      const points = [];
      for (let i = 0; i <= 8; i++) points.push(pt(-1 + i / 4 * .5 * 1, .97, scale, depth));
      for (let i = 1; i <= 6; i++) points.push(pt(1, .97 - i / 6 * 1.94, scale, depth));
      for (let i = 1; i <= 8; i++) points.push(pt(1 - i / 4 * .5 * 1, -.97, scale, depth));
      for (let i = 1; i < 6; i++) points.push(pt(-1, -.97 + i / 6 * 1.94, scale, depth));
      return points;
    };
    // Which face the camera sees depends on the shield's own turn, not just the body's.
    const front = r.p.fall > .5 || Math.sin(facing + .36) > -.2;
    // The board's thickness: a darker copy set back behind the face.
    poly(edge(1.04, front ? -.06 : .06), '#3a2414');
    poly(edge(1.04), c.bronze);
    poly(edge(.93), front ? look.main : '#4c2f2a');
    if (!front) {
      // The inside: planks and the grip bar.
      for (const u of [-.5, 0, .5]) fine([pt(u, .85, .93), pt(u, -.85, .93)], '#2e1b18', .014);
      taper(pt(-.3, 0, .6), pt(.3, 0, .6), .07, .07, c.leather);
    } else {
      // A darker band at top and bottom, the boss, and gilded wings and thunderbolts.
      poly([pt(-.93, .93), pt(.93, .93), pt(.93, .74), pt(-.93, .74)], look.deep, false);
      poly([pt(-.93, -.74), pt(.93, -.74), pt(.93, -.93), pt(-.93, -.93)], look.deep, false);
      fine([pt(-.9, .74), pt(.9, .74)], c.bronzeLight, .016);
      fine([pt(-.9, -.74), pt(.9, -.74)], c.bronzeLight, .016);
      for (const s of [-1, 1]) {
        poly([pt(s * .14, .08), pt(s * .48, .5), pt(s * .78, .58), pt(s * .58, .36), pt(s * .8, .34), pt(s * .52, .16), pt(s * .7, .06), pt(s * .2, -.04)], metal.gold, .012);
        stroke([pt(s * .1, -.14), pt(s * .32, -.34), pt(s * .2, -.4), pt(s * .42, -.66)], .035, metal.gold);
      }
      fine([...edge(.84), edge(.84)[0]], c.bronzeDeep, .012);
      taper(pt(0, .7), pt(0, -.7), .07, .07, look.deep, false);
      fine([pt(.02, .7), pt(.02, -.7)], look.light, .01);
      for (let i = -4; i <= 4; i++) for (const v of [.835, -.835]) disc(pt(i * .2, v), .014, c.bronzeLight, false);
      poly([pt(-.17, .2), pt(.17, .2), pt(.17, -.2), pt(-.17, -.2)], c.bronzeDeep);
      disc(pt(0, 0), .095, c.bronze);
      disc(pt(-.06, .05), .04, c.bronzeLight, false);
      for (const [u, v] of [[-.86, .86], [.86, .86], [-.86, -.86], [.86, -.86]]) disc(pt(u, v), .02, c.bronzeLight, false);
    }
    for (let i = 0; i < spec.cracks; i++) {
      const s = i % 2 ? 1 : -1;
      stroke([pt(s * .1, .1), pt(s * .35, .35 - i * .2), pt(s * .7, i > 1 ? -.6 : .55)], .03, ink);
    }
  }

  // ---- Champion limbs ----

  // Width (world units) along an arm, from the shoulder to the wrist: deltoid, biceps peak, a narrow
  // elbow, the forearm swelling below it and narrowing to the wrist.
  function armProfile(shoulder, elbow, wrist, build = 1) {
    const l1 = Math.hypot(...sub(elbow, shoulder)), l2 = Math.hypot(...sub(wrist, elbow));
    const tE = l1 / (l1 + l2 || 1);
    const upper = [[0, .29], [.14, .27], [.36, .222], [.6, .228], [.86, .172], [1, .152]];
    const lower = [[0, .152], [.14, .196], [.4, .178], [.76, .134], [1, .114]];
    const f = t => build * (t < tE ? curve(upper, t / tE) : curve(lower, (t - tE) / (1 - tE)));
    f.elbow = tE;
    return f;
  }
  function curve(keys, u) {
    for (let i = 1; i < keys.length; i++) {
      if (u <= keys[i][0]) {
        const [a, wa] = keys[i - 1], [b, wb] = keys[i];
        return mix(wa, wb, ease((u - a) / (b - a || 1)));
      }
    }
    return keys[keys.length - 1][1];
  }

  // A smooth limb: the bone chain sampled in screen space, each sample pushed out both ways by the
  // width profile, inked and filled as one shape with rounded ends. Returns the samples so armor,
  // sleeves and muscle lines can follow the same contour.
  function limbSamples(chain, profile, n = 22) {
    const S = [];
    let normal = [0, -1];
    for (let i = 0; i <= n; i++) {
      const v = along(chain, i / n);
      S.push({ x: px(v), y: py(v), w: profile(i / n) * res / 2 });
    }
    for (let i = 0; i <= n; i++) {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(n, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
      if (l > .6) normal = [-dy / l, dx / l];
      S[i].nx = normal[0]; S[i].ny = normal[1];
    }
    // Average neighboring normals so the contour turns smoothly round the elbow.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < n; i++) {
        const x = S[i - 1].nx + S[i].nx * 2 + S[i + 1].nx, y = S[i - 1].ny + S[i].ny * 2 + S[i + 1].ny, l = Math.hypot(x, y) || 1;
        S[i].nx = x / l; S[i].ny = y / l;
      }
    }
    S.n = n;
    S.elbow = profile.elbow ?? .5;
    return S;
  }

  function drawLimb(chain, profile, color, n = 22) {
    const S = limbSamples(chain, profile, n);
    const joints = [S[0], S[n], S[Math.round(S.elbow * n)]];
    const contour = () => {
      g.beginPath();
      S.forEach((s, i) => g[i ? 'lineTo' : 'moveTo'](s.x + s.nx * s.w, s.y + s.ny * s.w));
      for (let i = n; i >= 0; i--) g.lineTo(S[i].x - S[i].nx * S[i].w, S[i].y - S[i].ny * S[i].w);
      g.closePath();
    };
    g.lineJoin = 'round';
    g.strokeStyle = ink;
    g.lineWidth = res * fw;
    contour();
    for (const s of joints) { g.moveTo(s.x + s.w, s.y); g.arc(s.x, s.y, s.w, 0, Math.PI * 2); }
    g.stroke();
    // Filled piece by piece: the contour and a joint circle can wind opposite ways, and as one path
    // they would cancel into a hole with the ink showing.
    g.fillStyle = color;
    contour();
    g.fill();
    for (const s of joints) {
      g.beginPath();
      g.arc(s.x, s.y, s.w, 0, Math.PI * 2);
      g.fill();
    }
    return S;
  }

  const sampleAt = (S, t) => S[Math.max(0, Math.min(S.n, Math.round(t * S.n)))];

  // Which side of a limb (+1 or -1 along its normals) is turned away from the light.
  const shadowSide = S => S.reduce((sum, s) => sum + s.ny + s.nx * .6, 0) > 0 ? 1 : -1;

  // Form shading on a limb: a soft shadow down the side turned away from the light (upper left)
  // and a thin highlight along the lit side, so a round arm reads round.
  function limbShade(S, shadow, light) {
    const away = shadowSide(S);
    g.beginPath();
    for (let i = 0; i <= S.n; i++) g[i ? 'lineTo' : 'moveTo'](S[i].x + S[i].nx * S[i].w * away * .1, S[i].y + S[i].ny * S[i].w * away * .1);
    for (let i = S.n; i >= 0; i--) g.lineTo(S[i].x + S[i].nx * S[i].w * away * .96, S[i].y + S[i].ny * S[i].w * away * .96);
    g.closePath();
    g.fillStyle = shadow;
    g.fill();
    g.strokeStyle = light;
    g.lineWidth = res * .018;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 1; i < S.n; i++) g[i > 1 ? 'lineTo' : 'moveTo'](S[i].x - S[i].nx * S[i].w * away * .55, S[i].y - S[i].ny * S[i].w * away * .55);
    g.stroke();
    return away;
  }

  // A strip of the limb between t0 and t1, a little wider than the skin, for armor and cloth. With
  // bow, both ends curve toward the hand like rings seen on a round arm.
  function limbBand(S, t0, t1, scale, color, line, bow = 0) {
    const i0 = Math.max(0, Math.round(t0 * S.n)), i1 = Math.min(S.n, Math.max(i0 + 1, Math.round(t1 * S.n)));
    const edge = (s, side) => [s.x + s.nx * s.w * scale * side, s.y + s.ny * s.w * scale * side];
    const bulge = s => [s.x + s.ny * s.w * bow * 2, s.y - s.nx * s.w * bow * 2];
    g.beginPath();
    for (let i = i0; i <= i1; i++) g[i === i0 ? 'moveTo' : 'lineTo'](...edge(S[i], 1));
    if (bow) g.quadraticCurveTo(...bulge(S[i1]), ...edge(S[i1], -1));
    for (let i = i1; i >= i0; i--) g.lineTo(...edge(S[i], -1));
    if (bow) g.quadraticCurveTo(...bulge(S[i0]), ...edge(S[i0], 1));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = ink;
    g.lineWidth = res * line;
    g.stroke();
  }

  // A line along the limb at a fraction of its half-width (side), or, when t0 = t1, straight across
  // it at that station (span is how far across, as a fraction of the half-width).
  function limbLine(S, t0, t1, side, color, width, span = 1, crossWidth = .014, bow = 0) {
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.beginPath();
    if (t0 === t1) {
      const s = sampleAt(S, t0);
      g.lineWidth = res * crossWidth;
      g.moveTo(s.x + s.nx * s.w * span, s.y + s.ny * s.w * span);
      g.quadraticCurveTo(s.x + s.ny * s.w * bow * 2, s.y - s.nx * s.w * bow * 2, s.x - s.nx * s.w * span, s.y - s.ny * s.w * span);
    } else {
      g.lineWidth = res * width;
      const i0 = Math.round(t0 * S.n), i1 = Math.round(t1 * S.n);
      for (let i = i0; i <= i1; i++) g[i === i0 ? 'moveTo' : 'lineTo'](S[i].x + S[i].nx * S[i].w * side, S[i].y + S[i].ny * S[i].w * side);
    }
    g.stroke();
  }

  // A shell over the top of the arm: rounded over the deltoid, following the arm down to t1 and
  // ending in an edge that bows toward the hand. For pauldrons and shoulder plates.
  function limbShell(S, t1, top, bottom, color, line = .014) {
    const i1 = Math.max(1, Math.min(S.n, Math.round(t1 * S.n)));
    const s0 = S[0], e = S[i1];
    const at = (i, side) => { const k = mix(top, bottom, i / i1); return [S[i].x + S[i].nx * S[i].w * k * side, S[i].y + S[i].ny * S[i].w * k * side]; };
    g.beginPath();
    g.moveTo(...at(i1, 1));
    for (let i = i1 - 1; i >= 0; i--) g.lineTo(...at(i, 1));
    const a0 = Math.atan2(s0.ny, s0.nx);
    g.arc(s0.x, s0.y, s0.w * top, a0, a0 + Math.PI);
    for (let i = 1; i <= i1; i++) g.lineTo(...at(i, -1));
    g.quadraticCurveTo(e.x + e.ny * e.w * bottom * .7, e.y - e.nx * e.w * bottom * .7, ...at(i1, 1));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = ink;
    g.lineWidth = res * line;
    g.lineJoin = 'round';
    g.stroke();
  }

  function limbDot(S, t, r, color) {
    const s = sampleAt(S, t);
    g.beginPath();
    g.arc(s.x, s.y, r * res, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }

  // A free hand held open: the palm, four fingers a little apart and the thumb out to the side.
  function openHand(wrist, hand, left, color, shade) {
    const wx = px(wrist), wy = py(wrist);
    let dx = px(hand) - wx, dy = py(hand) - wy;
    const l = Math.hypot(dx, dy);
    if (l < res * .03) { dx = 0; dy = -1; } else { dx /= l; dy /= l; }
    const side = left ? -1 : 1;
    const at = (a, b) => [wx + (dx * a - dy * b * side) * res, wy + (dy * a + dx * b * side) * res];
    const shape = [[-.02, -.06], [.08, -.085], [.21, -.11], [.235, -.082], [.15, -.05], [.255, -.052], [.262, -.018], [.16, -.012],
      [.265, .016], [.255, .048], [.155, .036], [.22, .086], [.195, .108], [.1, .074], [.09, .09], [.13, .15], [.1, .167], [.02, .09], [-.02, .05]];
    g.beginPath();
    shape.forEach((point, i) => g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = ink;
    g.lineWidth = res * .03;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = shade;
    g.lineWidth = res * .012;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(...at(.04, .06)); g.lineTo(...at(.12, -.02)); g.stroke();
  }

  // A closed fist past the wrist: squared back of the hand, a row of four knuckles, finger
  // creases and the thumb folded across.
  function fist(wrist, hand, left, color, c) {
    const wx = px(wrist), wy = py(wrist), hx = px(hand), hy = py(hand);
    let dx = hx - wx, dy = hy - wy;
    const l = Math.hypot(dx, dy);
    if (l < .5) { dx = 0; dy = 1; } else { dx /= l; dy /= l; }
    const k = res, side = left ? -1 : 1;
    const at = (a, b) => [wx + (dx * a - dy * b * side) * k, wy + (dy * a + dx * b * side) * k];
    const shape = [[-.02, -.06], [.05, -.078], [.13, -.08], [.18, -.066], [.205, -.03], [.21, .01], [.2, .05], [.16, .074], [.08, .08], [.01, .07], [-.02, .05]];
    g.beginPath();
    shape.forEach((point, i) => g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = ink;
    g.lineWidth = res * .03;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    // Knuckles and finger creases.
    g.strokeStyle = c.shade;
    g.lineWidth = res * .01;
    g.lineCap = 'round';
    for (const b of [-.045, -.012, .02, .05]) {
      g.beginPath();
      g.arc(...at(.165, b), res * .018, 0, Math.PI * 2);
      g.stroke();
    }
    for (const b of [-.028, .004, .036]) {
      g.beginPath(); g.moveTo(...at(.17, b)); g.lineTo(...at(.205, b)); g.stroke();
    }
    // The thumb, folded over the front of the fingers.
    g.beginPath();
    const thumb = [[.04, -.07], [.1, -.1], [.16, -.088], [.17, -.06], [.1, -.058]];
    thumb.forEach((point, i) => g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    g.closePath();
    g.strokeStyle = ink;
    g.lineWidth = res * .02;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = 'rgba(255,230,200,.35)';
    g.lineWidth = res * .012;
    g.beginPath(); g.moveTo(...at(.03, -.04)); g.lineTo(...at(.15, -.05)); g.stroke();
  }

  // The fingers wrapped round a grip, drawn over the weapon so the hand visibly holds it.
  function gripWrap(hand, axis, color, c) {
    const hx = px(hand), hy = py(hand);
    let ax = px(add(hand, axis)) - hx, ay = py(add(hand, axis)) - hy;
    const l = Math.hypot(ax, ay);
    if (l < 1) return;
    ax /= l; ay /= l;
    const at = (a, b) => [hx + (ax * a - ay * b) * res, hy + (ay * a + ax * b) * res];
    g.beginPath();
    const corners = [[-.075, -.05], [.075, -.05], [.085, 0], [.075, .055], [-.075, .055], [-.085, 0]];
    corners.forEach((point, i) => g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    g.closePath();
    g.strokeStyle = ink;
    g.lineWidth = res * .022;
    g.lineJoin = 'round';
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = c.shade;
    g.lineWidth = res * .01;
    for (const a of [-.037, 0, .037]) { g.beginPath(); g.moveTo(...at(a, -.045)); g.lineTo(...at(a, .05)); g.stroke(); }
  }

  function championFigure(spec, facing, r) {
    const look = looks[spec.team];
    const a = spec.appearance;
    const c = a ? { ...champ[spec.kit], skin: a.skin } : champ[spec.kit];
    const varro = spec.kit === 'murmillo';
    const { j, p, P, vector, lean, chestZ, hipZ } = r;
    const front = Math.sin(facing) > -.3;
    const worn = armorLooks[spec.armor];
    const parts = [];
    const part = (at, draw, bias = 0) => parts.push({ depth: at[1] * K + at[2] * .55 + bias, draw });
    // Points on the front of the chest, curving away toward the sides.
    const on = (right, up, out = .27 - Math.abs(right) * .36) =>
      P(lean * (.3 + .46 * Math.min(1, (up - hipZ) / (chestZ - hipZ))) + out, right, up);
    const across = (point, half, tilt = 0) => [add(point, vector(0, -half, tilt)), add(point, vector(0, half, -tilt))];

    const linen = '#b89d88';   // the loincloth and chest band of a body without armor
    // Legs.
    for (const [hip, knee, foot, lead, splay] of [[j.hipL, j.kneeL, j.footL, true, 0], [j.hipR, j.kneeR, j.footR, false, r.splay]]) {
      part(lerp(hip, foot, .5), () => {
        const ankle = add(foot, [0, 0, .09]);
        const toe = add(foot, add(vector(.26 - splay * .5, splay * 1.2, 0), [0, 0, .03]));
        const calf = lerp(knee, ankle, .32);
        // Muscle masses: the quadriceps swell at the front of the thigh, the calf at the back of the shin.
        const front = vector(.05, 0, 0), back = vector(-.05, 0, 0);
        if (a?.bare) {
          fused([[hip,knee,.29,.17,c.skin],[knee,calf,.17,.20,c.skin],[calf,ankle,.20,.10,c.skin],[ankle,toe,.14,.09,c.skin]]);
          // The loincloth's legs, so a fallen body's thighs don't lie bare across it.
          taper(hip, lerp(hip, knee, .22), .29, .24, linen, false);
          return;
        }
        const thigh = varro ? c.skin : c.cloth, shin = varro ? c.skin : c.leather;
        fused([[hip, knee, .31, .17, thigh], [add(lerp(hip, knee, .15), front), add(lerp(hip, knee, .72), front), .25, .17, thigh],
          [knee, calf, .17, .2, shin], [add(lerp(knee, ankle, .12), back), add(lerp(knee, ankle, .5), back), .17, .16, shin],
          [calf, ankle, .19, .105, shin], [add(ankle, vector(-.06, 0, -.04)), toe, .15, .1, varro ? c.leather : c.leatherDeep]]);
        fine([add(lerp(hip, knee, .2), front), add(lerp(hip, knee, .82), front)], varro ? c.shade : c.clothShade, .016);
        if (varro) fine([add(knee, vector(.06, -.05, .04)), add(knee, vector(.08, 0, -.02)), add(knee, vector(.06, .05, .04))], c.shade, .014);
        fine([lerp(hip, knee, .3), lerp(hip, knee, .86)], varro ? c.shade : c.clothShade, .02);
        if (varro && lead) {
          // Ocrea: a tall greave over the leading shin, with a bronze knee guard.
          taper(lerp(knee, ankle, .04), lerp(knee, ankle, .94), .24, .15, metal.steel);
          fine([add(lerp(knee, ankle, .12), vector(0, .04, 0)), add(lerp(knee, ankle, .86), vector(0, .03, 0))], metal.edge, .02);
          for (const t of [.3, .6]) fine(across(lerp(knee, ankle, t), .1), metal.dark, .012);
          disc(lerp(knee, ankle, .42), .055, c.bronze, .012);
          disc(add(lerp(knee, ankle, .42), [0, 0, .015]), .022, c.bronzeLight, false);
          for (const t of [.22, .78]) fine(across(lerp(knee, ankle, t), .12, -.02), c.leather, .02);
          disc(add(knee, [0, 0, .03]), .11, c.bronze);
          disc(add(knee, [0, 0, .05]), .045, c.bronzeLight, false);
        } else if (varro) {
          // Fasciae: linen wrapped around the trailing shin.
          taper(lerp(knee, ankle, .1), lerp(knee, ankle, .9), .21, .13, c.linen);
          for (let i = 0; i < 5; i++) fine(across(lerp(knee, ankle, .18 + i * .15), .1, .03), c.linenShade, .014);
        } else {
          // Tall laced boots and a knee pad.
          taper(lerp(knee, ankle, .12), lerp(knee, ankle, .98), .22, .14, c.leatherDeep);
          const lace = [];
          for (let i = 0; i < 6; i++) lace.push(add(lerp(knee, ankle, .18 + i * .14), vector(0, i % 2 ? .07 : -.07, 0)));
          fine(lace, c.leatherLight, .014);
          taper(lerp(knee, ankle, .08), lerp(knee, ankle, .2), .26, .25, '#8c7b66');
          for (const side of [-.08, 0, .08]) fine([add(lerp(knee, ankle, .1), vector(0, side, 0)), add(lerp(knee, ankle, .2), vector(.02, side * 1.1, 0))], '#5e5040', .01);
          disc(add(knee, [0, 0, .02]), .09, c.leather);
          fine([add(knee, vector(0, -.06, .03)), add(knee, vector(0, .06, .03))], c.leatherLight, .014);
        }
        // Sandal or boot straps over the foot.
        fine(across(lerp(ankle, toe, .45), .07), varro ? '#2a160e' : c.leatherLight, .014);
        if (varro) fine(across(ankle, .08), '#2a160e', .016);
      });
    }

    const robe = a?.bare ? null : worn?.gown;
    if (robe) gown(r, robe, facing, parts, parts.slice());

    // Cassian's long hooded cloak, streaming behind.
    const sway = p.sway;
    if (!varro && !a?.bare) {
      // Pinned at the real shoulders (so it turns with the archer's stance), falling to the backs of
      // the knees with a ragged hem, narrow enough that the legs and quiver still read from behind.
      const drop = .46 + sway * .45 + (hipZ - .78) * .5;
      // It hangs from the shoulders, so it leans and lunges with the back.
      const cl = (forward, right, up) => P(forward * .62 + lean * (.2 + .5 * clamp01((up - hipZ) / (chestZ - hipZ))), right * .9, Math.max(.04, up));
      const pin = (shoulder, s) => add(shoulder, add(vector(-.12, s * -.04, 0), [0, 0, .06]));
      const cloak = [
        pin(j.shoulderL, -1), pin(j.shoulderR, 1),
        cl(-.3 - sway * .45, .44, .9 + sway * .25), cl(-.44 - sway * .85, .4, drop - .04), cl(-.38 - sway * .65, .24, drop + .14),
        cl(-.5 - sway * 1.05, .1, drop - .08), cl(-.42 - sway * .75, -.03, drop + .12), cl(-.54 - sway * 1.1, -.15, drop - .1),
        cl(-.38 - sway * .65, -.26, drop + .14), cl(-.46 - sway * .88, -.4, drop - .03), cl(-.3 - sway * .45, -.44, .9 + sway * .25)
      ];
      part(P(-.24, 0, .95), () => {
        poly(cloak, look.main);
        poly([cloak[0], cl(-.3 - sway * .5, -.1, .82 + sway * .2), cloak[5], cloak[6], cloak[7], cloak[8], cloak[9], cloak[10]], look.deep, false);
        for (const k of [2, 4, 6, 8]) fine([lerp(cloak[0], cloak[1], k / 10), cloak[k + 1]], look.deep, .016);
        fine(cloak.slice(2, 11), look.trim, .03);
        fine(cloak.slice(3, 10).map(v => add(v, [0, 0, .06])), metal.gold, .012);
      });
    }

    // The spare weapon and Cassian's quiver ride on the back or hip.
    part(P(-.34, 0, 1.1), () => {
      if (a?.unarmed) return;
      const single = sameWeaponArt(spec);
      if (!single && handBow(spec.spare)) {
        // Strapped flat across the back, strung but empty, upper limb over the left shoulder, so
        // from behind it shows its full profile; the quiver crosses over it.
        const at = P(lean * .6 - .25, -.02, chestZ - .12);
        if (p.droop) slungBow(spec, vector, at, look);
        else {
          const aim = vector(0, .9, .42);
          kept(() => weapon(spec.spare, add(at, aim.map(v => -v * BRACE)), aim, vector(-1, 0, 0), look,
            { draw: BRACE, charge: -1, stowed: true }, spec.spareTier, spec.spareLook));
        }
      }
      if (!varro && [spec.weapon, spec.spare].some(key => handBow(key) || key === 'bow')) {
        const top = P(lean * .7 - .24, .18, chestZ + .06), bottom = P(lean * .3 - .22, -.14, hipZ);
        // Arrows fan out of the mouth, each with a two-colored fletching.
        for (let i = 0; i < 6; i++) {
          const base = add(top, vector(0, (i - 2.5) * .025, 0));
          const tip = add(base, vector(-.06 + i * .02, .12 - i * .045, .2 + (i % 2) * .04));
          taper(base, tip, .022, .02, '#d6b27a', false);
          poly([tip, add(tip, vector(-.02, -.06, -.13)), add(tip, vector(0, 0, -.16)), add(tip, vector(.02, .06, -.12))],
            i % 2 ? '#c83b3b' : c.fletch, .009);
        }
        taper(top, bottom, .16, .13, c.leatherDeep);
        fine([lerp(top, bottom, .14), lerp(top, bottom, .86)], c.leather, .05);
        for (const t of [.06, .86]) taper(lerp(top, bottom, t), lerp(top, bottom, t + .06), .17, .15, c.bronze);
        disc(lerp(top, bottom, .5), .03, c.bronze, false);
      }
      if (single) return;
      if (spec.spare === 'pilum') {
        // Two javelins crossed low on the back, points over the shoulders.
        for (const s of [-1, 1]) {
          const grip = P(lean * .5 - .3 - s * .04, -s * .17, hipZ + .12);
          weapon('pilum', grip, vector(-.22 - s * .12, s * .45, .86).map(v => v * .68), vector(0, .9, -.4), look, 0);
        }
      } else if (!stowedAtHip.includes(spec.spare) && !handBow(spec.spare) && spec.spare !== 'sling') {
        // Anything else is slung across the back, grip over the right shoulder.
        const grip = P(lean * .7 - .26, .24, chestZ + .02);
        let down = vector(-.12, -.66, -.72).map(v => v * .72);
        if (p.droop) down = onSand(grip, down, slungReach(spec.spare));
        weapon(spec.spare, grip, down, vector(0, .7, -.7), look, 0, spec.spareTier, spec.spareLook);
      }
    });
    if (!sameWeaponArt(spec) && spec.spare === 'sling') {
      // Tucked under the belt on the right hip, pouch hanging.
      part(P(.04, .3, hipZ), () => weapon('sling', P(lean * .3 + .1, .3, hipZ + .1), vector(1, 0, 0), vector(0, 1, 0), look, null), .02);
    }
    if (!sameWeaponArt(spec) && stowedAtHip.includes(spec.spare)) {
      // Sheathed at the left hip, hilt forward.
      part(P(.02, -.3, hipZ), () => {
        const mouth = P(lean * .3 + .08, -.3, hipZ + .06);
        const aim = vector(-.75, -.1, -.65);
        const tip = add(mouth, aim.map(v => v * .8));
        taper(mouth, tip, .12, .07, varro ? '#3a2218' : c.leatherDeep);
        taper(lerp(mouth, tip, .9), tip, .09, .07, metal.gold);
        taper(mouth, lerp(mouth, tip, .07), .14, .13, metal.gold);
        weapon(spec.spare, mouth, aim.map(v => -v * .3), vector(0, 1, 0), look, 0);
      }, .02);
    }

    // Hips: the murmillo's bronze belt and loincloth, the archer's leather strips.
    part(j.waist, () => {
      const belt = [P(lean * .32, -.2, hipZ + .12), P(lean * .32, .2, hipZ + .12)];
      // A bare body's loincloth is wound on after its torso, below.
      if (a?.bare) return;
      if (varro) {
        if (!robe) fused([[P(lean * .3 - .02, -.17, hipZ), P(lean * .3 - .02, .17, hipZ), .3, .3, c.linen]]);
        if (front && !robe) {
          poly([P(lean * .3 + .16, -.15, hipZ + .04), P(lean * .3 + .16, .15, hipZ + .04), P(.24 + lean * .15, .07, hipZ - .32 - p.crouch * .2),
            P(.24 + lean * .15, -.07, hipZ - .32 - p.crouch * .2)], look.main);
          fine([P(lean * .3 + .17, -.15, hipZ + .02), P(.25 + lean * .15, -.07, hipZ - .3), P(.25 + lean * .15, .07, hipZ - .3),
            P(lean * .3 + .17, .15, hipZ + .02)], look.trim, .02);
        }
        taper(...belt, .2, .2, c.bronze);
        fine(belt.map(v => add(v, [0, 0, .06])), c.bronzeLight, .014);
        fine(belt.map(v => add(v, [0, 0, -.06])), c.bronzeDeep, .014);
        if (front) for (let i = -2; i <= 2; i++) {
          disc(P(lean * .32 + .2 - Math.abs(i) * .03, i * .075, hipZ + .12), .03, c.bronzeDeep, .01);
          disc(P(lean * .32 + .21 - Math.abs(i) * .03, i * .075 - .008, hipZ + .13), .012, c.bronzeLight, false);
        }
      } else {
        for (let i = -3; i <= 3 && !robe; i++) {
          const right = i * .08, forward = .18 - Math.abs(i) * .03;
          const swing = -p.stride * right * .5;
          const topAt = P(lean * .3 + forward, right, hipZ + .06);
          const end = P(forward + .04 + swing, right * 1.15, hipZ - .3);
          poly([add(topAt, vector(0, -.035, 0)), add(topAt, vector(0, .035, 0)), add(end, vector(0, .035, 0)), add(end, vector(0, -.035, 0))],
            i % 2 ? c.leather : c.leatherDeep, .012);
          disc(end, .022, c.bronze, false);
        }
        taper(...belt, .14, .14, c.leatherDeep);
        if (front) {
          disc(P(lean * .32 + .2, 0, hipZ + .12), .05, c.bronze);
          disc(P(lean * .32 + .21, -.01, hipZ + .13), .02, c.bronzeLight, false);
          // A pouch with a flap on the right hip.
          const pouch = (f, r, u) => P(lean * .32 + .14 + f, .22 + r, hipZ + u);
          poly([pouch(0, -.07, .08), pouch(0, .07, .08), pouch(.02, .07, -.06), pouch(.02, -.07, -.06)], c.leather, .012);
          poly([pouch(.01, -.075, .09), pouch(.01, .075, .09), pouch(.025, 0, .01)], c.leatherDeep, .012);
          disc(pouch(.03, 0, .02), .014, c.bronze, false);
        }
      }
      if (worn?.hips) worn.hips({ P, vector, lean, hipZ, p, look, c, front, varro });
    }, .05);

    // Torso.
    part(lerp(j.waist, j.chest, .6), () => {
      const bare = a?.bare;
      const body = bare ? c.skin : worn?.body || (varro ? c.skin : c.leather);
      const under = bare ? c.skin : worn?.under?.(look) || (varro ? c.skin : c.leatherDeep);
      const trap = varro && !worn?.body ? c.skin : body;
      // Without armor the ribcage is a little narrower on women and nonbinary gladiators.
      const build = !bare || a.gender === 'Man' ? 1 : a.gender === 'Woman' ? .86 : .93;
      // A point that follows the spine's lean between hips and chest.
      const spine = (forward, right, up) => P(lean * (.3 + .46 * clamp01((up - hipZ) / (chestZ - hipZ))) + forward, right, up);
      // Built from masses like a figure drawing: pelvis, a narrow waist, a broad ribcage flaring
      // into the lats, a shoulder girdle reaching out to the deltoids, trapezius and a thick neck.
      // Armored and bare bodies share it.
      const torso = [
        // One unbroken back and belly underneath, so the masses on top never read as separate lumps.
        [spine(-.02, 0, hipZ + .06), spine(-.02, 0, chestZ), .3 * build, .4 * build, body],
        [spine(0, -.09, hipZ + .03), spine(0, .09, hipZ + .03), .27, .27, under],
        [spine(0, -.07, hipZ + .16), spine(0, .07, hipZ + .16), .32, .32, body],
        [spine(.01, 0, hipZ + .14), spine(.02, 0, chestZ - .14), .34 * build, .46 * build, body],
        [add(lerp(j.shoulderL, j.shoulderR, .3), [0, 0, -.2]), add(lerp(j.shoulderL, j.shoulderR, .7), [0, 0, -.2]), .42 * build, .42 * build, body],
        [add(lerp(j.shoulderL, j.shoulderR, .12), [0, 0, -.06]), add(lerp(j.shoulderL, j.shoulderR, .88), [0, 0, -.06]), .24, .24, body],
        [spine(-.02, -.17, chestZ + .14), spine(-.03, 0, chestZ + .22), .17, .2, trap],
        [spine(-.02, .17, chestZ + .14), spine(-.03, 0, chestZ + .22), .17, .2, trap],
        [spine(0, 0, chestZ + .12), lerp(j.neck, j.head, .55), .2, .17, c.skin],
        [spine(.02, 0, chestZ + .08), spine(.11, 0, chestZ - .03), .24 * build, .24 * build, body],
        [spine(-.1, 0, chestZ + .06), j.neck, .26 * build, .16, trap],
        // Depth front to back, so the side view has a chest and a seat, not a pole.
        [spine(-.07, 0, chestZ - .08), spine(.07, 0, chestZ - .05), .34 * build, .36 * build, body],
        [spine(-.04, 0, hipZ + .06), spine(.02, 0, hipZ + .08), .25, .24, under]
      ];
      fused(torso);
      // Side-on, no front or back detail shows: the chest, the ribs and a belt give the profile its form.
      const profile = () => {
        if (Math.abs(Math.cos(facing)) < .75) return;
        const near = Math.cos(facing) < 0 ? -.17 : .17;
        clipToTorso();
        fine([spine(.2, near, chestZ + .08), spine(.13, near, chestZ - .11), spine(-.03, near, chestZ - .09)], 'rgba(20,6,20,.55)', .034);
        fine([spine(-.09, near, chestZ + .06), spine(-.05, near, chestZ - .2), spine(-.08, near, hipZ + .2)], 'rgba(20,6,20,.3)', .026);
        fine([spine(.2, near, chestZ + .12), spine(.22, near, chestZ + .02)], 'rgba(255,236,214,.5)', .04);
        if (!bare) taper(spine(-.24, near, hipZ + .15), spine(.26, near, hipZ + .15), .1, .1, varro ? c.bronze : c.leatherLight, false);
        g.restore();
      };
      // Surface details sit a little proud of the masses; clipped to them, the ones near the edge
      // of a turned torso stop spilling over the arm behind it.
      const clipToTorso = () => {
        g.save();
        g.beginPath();
        for (const [a, b, wa, wb] of torso) taperPath(a, b, wa, wb, false);
        g.clip();
      };
      // Pectorals, a six-pack, obliques and collarbones.
      const muscles = (shade, navel, scar) => {
        clipToTorso();
        for (const s of [-1, 1]) {
          // The outer muscles of a side turned away from the camera crowd into the edge of the
          // torso and smear over the shoulder behind it, so only the turned-toward side gets them.
          if (.6 * Math.sin(facing) + .8 * s * Math.cos(facing) > .15) {
            poly([on(s * .03, chestZ + .12), on(s * .24, chestZ + .13), on(s * .25, chestZ - .02), on(s * .04, chestZ - .06)], c.glint, false);
            fine([on(s * .26, chestZ - .01), on(s * .14, chestZ - .09), on(s * .02, chestZ - .06)], shade, .03);
            fine([on(s * .05, chestZ + .17), on(s * .24, chestZ + .19)], shade, .016);
            fine([on(s * .22, chestZ - .1), on(s * .19, hipZ + .26), on(s * .13, hipZ + .16)], shade, .02);
          }
          for (let row = 0; row < 3; row++) {
            const z = chestZ - .15 - row * .085;
            fine([on(s * .025, z), on(s * .1, z - .012)], shade, .016);
            poly([on(s * .03, z + .07), on(s * .09, z + .065), on(s * .09, z + .015), on(s * .03, z + .015)], c.glint, false);
          }
        }
        fine([on(0, chestZ + .02), on(0, hipZ + .2)], shade, .018);
        disc(on(0, hipZ + .2), .014, navel, false);
        if (scar) fine([on(-.2, chestZ + .08), on(-.05, chestZ - .02), on(.08, chestZ - .14)], scar, .014);
        g.restore();
      };
      // Spine and shoulder blades.
      const shoulderBlades = shade => {
        fine([P(lean * .76 - .25, 0, chestZ + .12), P(lean * .45 - .22, 0, hipZ + .18)], shade, .022);
        for (const s of [-1, 1]) fine([P(lean * .7 - .2, s * .06, chestZ + .06), P(lean * .7 - .22, s * .2, chestZ - .02), P(lean * .6 - .2, s * .16, chestZ - .16)], shade, .018);
      };
      if (bare) {
        // Translucent, so the lines stay darker than every skin tone.
        const shade = 'rgba(90,30,24,.45)';
        if (front) muscles(shade, shade);
        else {
          clipToTorso();
          shoulderBlades(shade);
          g.restore();
        }
        // Cloth wound all the way round, square to the spine and sagging toward the hips as a band
        // looks from above. With below, the body is covered from that line down.
        const wrap = (up, width, color, below) => {
          const at = spine(0, 0, up), low = spine(0, 0, up - .3);
          const dx = px(low) - px(at), dy = py(low) - py(at), length = Math.hypot(dx, dy) || 1;
          const x = dx / length * res, y = dy / length * res;
          const left = [px(at) - y * .45, py(at) + x * .45], right = [px(at) + y * .45, py(at) - x * .45];
          clipToTorso();
          g.beginPath();
          g.moveTo(...left);
          g.quadraticCurveTo(px(at) + x * .12, py(at) + y * .12, ...right);
          if (below) {
            g.lineTo(right[0] + x, right[1] + y);
            g.lineTo(left[0] + x, left[1] + y);
            g.fillStyle = below;
            g.fill();
            g.beginPath();
            g.moveTo(...left);
            g.quadraticCurveTo(px(at) + x * .12, py(at) + y * .12, ...right);
          }
          g.lineCap = 'butt';
          for (const [paint, wide] of [[ink, width + .024], [color, width]]) {
            g.strokeStyle = paint;
            g.lineWidth = res * wide;
            g.stroke();
          }
          g.restore();
        };
        if (a.gender !== 'Man') wrap(chestZ + .01, .16, linen);
        // The loincloth: closed round the hips, with a flap on the side the camera sees.
        const belt = '#61404a', side = front ? 1 : -1;
        wrap(hipZ + .13, .07, belt, linen);
        poly([P(lean * .3 + side * .17, -.13, hipZ + .08), P(lean * .3 + side * .17, .13, hipZ + .08),
          P(lean * .15 + side * .2, .09, hipZ - .23), P(lean * .15 + side * .2, -.09, hipZ - .23)], linen,
          // Seen edge-on, the flap's outline alone would draw a stray black line.
          Math.abs(Math.sin(facing)) > .3 ? .012 : false);
        profile();
        return;
      }
      // The front or back surface of the torso, curving away toward the sides.
      const surface = (right, up) => spine((front ? 1 : -1) * (.27 - Math.abs(right) * .36), right, up);
      const custom = worn?.torso && worn.torso({ surface, spine, P, vector, lean, chestZ, hipZ, front, look, c, clipToTorso, varro, facing }) !== 'native';
      if (custom) { /* drawn by the armor */ }
      else if (varro && front) {
        // Bare chest, with an old scar.
        muscles(c.shade, c.deep, c.scar);
      } else if (varro) {
        shoulderBlades(c.shade);
      } else if (front) {
        // Lorica squamata: rows of overlapping bronze-edged scales, then the quiver baldric.
        clipToTorso();
        for (let row = 0; row < 5; row++) {
          const z = chestZ + .12 - row * .085;
          for (let col = -3; col <= 3; col++) {
            const right = col * .07 + (row % 2) * .035;
            if (Math.abs(right) > .25 - row * .012) continue;
            poly([on(right - .036, z), on(right + .036, z), on(right + .032, z - .06), on(right, z - .088), on(right - .032, z - .06)],
              (row + col) % 3 ? c.scale : c.scaleDeep, .01);
            fine([on(right - .024, z - .014), on(right, z - .02), on(right + .024, z - .014)], 'rgba(255,255,255,.6)', .009);
          }
        }
        g.restore();
        fine([on(-.26, chestZ - .3), on(0, chestZ - .33), on(.26, chestZ - .3)], c.bronze, .03);
        inked([on(.27, chestZ + .17), on(0, chestZ - .06), on(-.2, hipZ + .16)], .06, c.leatherDeep);
        disc(on(.02, chestZ - .07), .04, c.bronze, .01);
        poly([on(-.1, chestZ + .21), on(.1, chestZ + .21), on(0, chestZ + .12)], c.skin, .01);
        // The cloak's brooch on the right shoulder.
        disc(on(.25, chestZ + .15), .055, c.bronze, .012);
        disc(on(.25, chestZ + .15), .025, look.light, false);
        shine(on(.25, chestZ + .15, .3), .07, `rgba(${look.glow},.6)`);
      } else {
        fine([P(lean * .76 - .24, 0, chestZ + .12), P(lean * .45 - .2, 0, hipZ + .2)], c.leatherDeep, .025);
        inked([P(lean * .7 - .24, .26, chestZ + .15), P(lean * .5 - .22, -.2, hipZ + .18)], .06, c.leatherDeep);
      }
      profile();
    }, .06);

    // Arms and shoulders.
    for (const [shoulder, elbow, hand, left] of [[j.shoulderL, j.elbowL, j.handL, true], [j.shoulderR, j.elbowR, j.handR, false]]) {
      part(lerp(shoulder, hand, .55), () => {
        const wrist = add(hand, sub(elbow, hand).map(v => v * .12 / (Math.hypot(...sub(elbow, hand)) || 1)));
        if (a?.bare) {
          drawLimb([shoulder, elbow, wrist], armProfile(shoulder, elbow, wrist, .96), c.skin);
          if (left && p.open) openHand(wrist, hand, left, c.skin, c.shade);
          else fist(wrist, hand, left, c.skin, c);
          return;
        }
        const S = drawLimb([shoulder, elbow, wrist], armProfile(shoulder, elbow, wrist, varro ? 1.08 : .98), c.skin);
        const tE = S.elbow;
        const away = limbShade(S, 'rgba(90,30,24,.3)', c.glint);
        // Muscle forms, kept soft so they read as shape and not as dirt: the biceps-triceps split,
        // the elbow crease and the forearm's long muscle.
        const crease = 'rgba(110,45,30,.42)';
        limbLine(S, tE * .38, tE * .86, .36, crease, .014);
        limbLine(S, tE + (1 - tE) * .1, tE + (1 - tE) * .5, .28, crease, .012);
        limbLine(S, tE - .015, tE + .02, -.15, crease, .012);
        if (varro && !left) {
          // Manica: overlapping steel lames that follow the arm, upper ones over lower ones.
          for (let i = 7; i >= 0; i--) {
            const t0 = .04 + i * .112;
            limbBand(S, t0, t0 + .13, 1.1, i % 2 ? metal.iron : metal.steel, .012, .32);
            limbLine(S, t0 + .03, t0 + .1, -away * .5, i % 2 ? metal.steel : metal.edge, .012);
          }
          for (const t of [tE - .03, tE + .04]) limbLine(S, t, t, 0, c.leather, 0, 1.15, .02, .32);
          limbBand(S, .9, 1, 1.12, c.leather, .012, .3);
          // A bronze shoulder guard that rounds over the deltoid and follows the arm down.
          limbShell(S, tE * .38, 1.32, 1.18, c.bronzeDeep, .016);
          limbShell(S, tE * .3, 1.16, 1.06, c.bronze, false);
          limbLine(S, tE * .04, tE * .26, -away * .55, c.bronzeLight, .018);
          for (const f of [.08, .2]) limbDot(S, tE * f, .016, c.bronzeLight);
        } else if (varro) {
          // The shield-side shoulder keeps its silhouette when a two-handed weapon frees the arm.
          limbShell(S, tE * .36, 1.38, 1.2, c.bronzeDeep, .016);
          limbShell(S, tE * .27, 1.22, 1.08, c.bronze, false);
          limbLine(S, tE * .04, tE * .24, -away * .55, c.bronzeLight, .02);
          limbBand(S, tE + (1 - tE) * .35, tE + (1 - tE) * .72, 1.06, c.linen, .012, .3);
          for (const f of [.43, .53, .63]) limbLine(S, tE + (1 - tE) * f, tE + (1 - tE) * f, 0, c.linenShade, 0, 1.06, .01, .3);
          limbBand(S, tE + (1 - tE) * .76, 1, 1.1, c.leather, .012, .3);
          limbLine(S, tE + (1 - tE) * .8, .97, 0, c.bronze, .02);
        } else if (worn?.looseSleeve) {
          // A robe's wide sleeve: it falls soft over the shoulder with no plate, widens past the
          // elbow into a bell and ends in a trimmed hem.
          const hem = tE + (1 - tE) * .62;
          limbBand(S, 0, tE, 1.18, worn.body, .014, .2);
          limbShell(S, tE * .3, 1.14, 1.12, worn.body, false);
          limbBand(S, tE - .04, hem, 1.55, worn.body, .014, .45);
          limbLine(S, tE * .2, hem - .06, away * .55, worn.fold, .016);
          limbLine(S, tE + .04, hem - .04, -away * .35, worn.fold, .012);
          limbLine(S, hem, hem, 0, worn.trim, 0, 1.58, .03, .45);
        } else {
          // A sleeve in the team color down to a gilded hem above the elbow, under two layered
          // leather shoulder plates that round over the deltoid and follow the arm. Then a laced
          // bracer on the bow arm.
          limbBand(S, 0, tE * .66, 1.1, look.main, .014, .3);
          limbLine(S, tE * .42, tE * .6, away * .5, look.deep, .014);
          limbLine(S, tE * .66, tE * .66, 0, metal.gold, 0, 1.12, .024, .3);
          limbShell(S, tE * .4, 1.3, 1.2, c.leatherDeep, .014);
          limbShell(S, tE * .27, 1.16, 1.1, c.leather, .014);
          limbLine(S, tE * .04, tE * .22, -away * .5, c.leatherLight, .014);
          for (const f of [.12, .32]) limbDot(S, tE * f, .016, c.bronze);
          if (left) {
            limbBand(S, tE + (1 - tE) * .3, 1, 1.1, c.leatherDeep, .012, .3);
            for (let k = 0; k < 4; k++) limbLine(S, tE + (1 - tE) * (.38 + k * .15), tE + (1 - tE) * (.45 + k * .15), k % 2 ? .4 : -.4, c.leatherLight, .01);
            for (const f of [.4, .62, .84]) limbDot(S, tE + (1 - tE) * f, .016, c.bronze);
          } else limbBand(S, tE + (1 - tE) * .78, 1, 1.08, c.leather, .012, .3);
        }
        if (worn?.shoulder) worn.shoulder(S, tE, away, left, c, look);
        if (left && p.open) openHand(wrist, hand, left, c.skin, c.shade);
        else fist(wrist, hand, left, varro ? c.skin : left ? c.skin : c.leather, c);
      }, .07);
    }

    if (!a?.bare && worn?.mantle) part(P(lean * .74, 0, chestZ + .1), () => worn.mantle({ P, vector, lean, chestZ, front, look, c }), .1);
    part(j.head, () => {
      if (!a) return varro ? murmilloHead(r, look, c, facing, newVarro(spec)) : archerHead(r, look, c, facing);
      // A hood goes on before the face, which then looks out of it; a helmet or cap sits over the hair.
      if (a.helm === 'cowl') hat(r, look, a.helm, facing, 'back');
      shadeHead(r, look, c, a, facing);
      if (a.helm) hat(r, look, a.helm, facing, 'front', c.skin);
    }, .16);
    if (!p.thrown && !a?.unarmed) part(lerp(j.handR, add(j.handR, j.aim), .45), () => atRest(p, () => {
      const held = () => weapon(spec.weapon, j.handR, j.aim, j.side, look, handBow(spec.weapon) && p.draw !== undefined ? { draw: p.draw, charge: p.charge }
        : spec.weapon === 'flail' ? { fling: p.fling } : spec.weapon === 'sling' ? p.sling : p.charge, spec.weaponTier, spec.weaponLook);
      if (handBow(spec.weapon) || spec.weapon === 'rapier') kept(held); else held();
      // Fingers close over the grip, drawn after the weapon so the hand holds it.
      if (handBow(spec.weapon)) gripWrap(j.handL, bowAxes(j.aim, j.side).U, c.skin, c);
      else {
        gripWrap(j.handR, j.aim, varro ? c.skin : c.leather, c);
        if (['greatsword','heavycrossbow'].includes(spec.weapon) && r.gripping) gripWrap(j.handL, j.aim, c.skin, c);
      }
    }), .13);
    if (spec.shield) part(j.handL, () => offhand(r, spec, look, facing, c), .18);

    parts.sort((a, b) => a.depth - b.depth);
    for (const item of parts) item.draw();
  }

  // The wider hat rack, drawn by hat(). Each gets the head frame: at(forward, right, up) from the
  // head's centre (radius about .2), front when the face shows, ring(n, angle => point).
  const hIron = '#8497a8', hIronDeep = '#4e5c68', hIronLight = '#c3d2dc', hBronze = '#cf963c', hBronzeDeep = '#7d5020', hBronzeLight = '#ffd88a';
  const bowl = (at, color, r = .215, z = .09) => disc(at(-.03, 0, z), r, color);
  const brimRing = (at, ring, rx, ry, z, color, back = 0, line = true) =>
    poly(ring(22, a => at(Math.cos(a) * rx - .03, Math.sin(a) * ry, z - Math.max(0, -Math.cos(a)) * back)), color, line);
  const gleam = (at, color = 'rgba(255,255,255,.55)') => disc(at(-.07, -.07, .17), .09, color, false);
  // A curved horn from the side of the helm, root to tip, as tapered segments.
  const hornOn = (at, side, color, tipColor, sweep) => {
    const pts = [at(-.02, side * .19, .1), at(-.0 + sweep[0], side * .33, .18), at(.04 + sweep[1], side * .44, .32), at(.1 + sweep[2], side * .42, .5)];
    fused([[pts[0], pts[1], .12, .1, color], [pts[1], pts[2], .1, .07, color], [pts[2], pts[3], .07, .02, tipColor]]);
  };
  // A grille over the face: a plate with a dark mesh of bars.
  const grille = (at, plate) => {
    poly([at(.15, -.17, .1), at(.22, 0, .12), at(.15, .17, .1), at(.16, .15, -.13), at(.22, 0, -.19), at(.16, -.15, -.13)], plate);
    poly([at(.2, -.12, .07), at(.23, 0, .08), at(.2, .12, .07), at(.2, .11, -.1), at(.23, 0, -.13), at(.2, -.11, -.1)], '#1a0f12', .01);
    for (const u of [.04, -.01, -.06, -.11]) fine([at(.235, -.11, u), at(.24, .11, u)], plate, .014);
    for (const right of [-.06, 0, .06]) fine([at(.24, right, .07), at(.24, right, -.12)], plate, .014);
  };
  const eyesGlow = (at, look, spread = .065, z = .03) => { for (const side of [-spread, spread]) shine(at(.23, side, z), .08, `rgba(${look.glow},.85)`); };
  const star = (v, size, color) => {
    const pts = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i % 2 ? size * .4 : size; pts.push([v[0] + Math.cos(a) * rr, v[1], v[2] + Math.sin(a) * rr]); }
    poly(pts, color, false);
  };

  const hats = {
    // Gladiators.
    murmillo({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .31, .32, -.04, hBronzeDeep, .1);
      bowl(at, hBronze);
      gleam(at, 'rgba(255,230,170,.5)');
      if (front) { grille(at, hBronze); eyesGlow(at, look); }
      // The fish-fin crest, ribbed, with a plume streaming off its back.
      for (let k = 0; k < 6; k++) stroke([at(-.3, 0, .38 - k * .03), at(-.52 - p.sway * .2 - k * .02, k % 2 ? .04 : -.04, .32 - k * .05)], .06, k % 2 ? look.main : look.light);
      poly([at(.18, 0, .18), at(.12, 0, .36), at(-.04, 0, .46), at(-.3, 0, .42), at(-.38, 0, .22), at(-.18, 0, .22)], hBronze);
      for (let k = 0; k < 3; k++) fine([at(.06 - k * .11, 0, .24), at(.02 - k * .11, 0, .4 - k * .01)], hBronzeDeep, .014);
    },
    thraex({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .3, .31, -.02, hBronzeDeep, .08);
      bowl(at, hBronze);
      gleam(at, 'rgba(255,230,170,.5)');
      if (front) { grille(at, hBronze); eyesGlow(at, look); }
      // Two feathers standing at the temples.
      for (const side of [-1, 1]) taper(bb(side * .2, .14), bb(side * .3 - p.sway * .04, .62), .1, .04, side < 0 ? look.main : look.light);
      // A griffin's head rising off the crown, its hooked beak jutting over the brow.
      poly([at(-.26, 0, .2), at(-.2, 0, .4), at(-.02, 0, .5), at(.14, 0, .48), at(.28, 0, .4), at(.2, 0, .36), at(.1, 0, .4), at(.02, 0, .3), at(.08, 0, .2)], hBronzeLight);
      poly([at(.28, 0, .4), at(.34, 0, .32), at(.2, 0, .36)], hBronzeDeep);
      disc(at(.1, 0, .44), .025, '#1a0f12', false);
    },
    secutor({ at, front, ring, p, vector, look }) {
      // A smooth egg of hBronze that hides the whole head, two small eye holes and a low ridge.
      disc(at(-.02, 0, .02), .27, hBronze);
      disc(at(-.08, -.08, .12), .13, 'rgba(255,230,170,.45)', false);
      poly([at(.22, 0, .18), at(.06, 0, .33), at(-.2, 0, .34), at(-.32, 0, .16), at(-.14, 0, .27)], hBronzeDeep);
      fine([at(.16, 0, .22), at(-.02, 0, .31), at(-.2, 0, .3)], hBronzeLight, .02);
      if (front) {
        for (const side of [-.07, .07]) { disc(at(.24, side, .04), .035, '#130a10'); shine(at(.25, side, .04), .07, `rgba(${look.glow},.9)`); }
        fine([at(.24, -.12, -.1), at(.27, 0, -.12), at(.24, .12, -.1)], hBronzeDeep, .016);
      }
    },
    // Northern raiders.
    horned({ at, front, ring, p, vector, look, bb }) {
      bowl(at, hIron);
      if (front) fine(ring(13, a => at(-.03 + Math.cos(a / 2 - Math.PI / 2) * .21, Math.sin(a / 2 - Math.PI / 2) * .21, .02)), hBronze, .03);
      for (const right of [-.1, 0, .1]) fine([at(.08, right, .04), at(-.02, right * .6, .29)], hBronze, .022);
      gleam(at);
      // Pale horns curving out and up.
      for (const side of [-1, 1]) fused([[bb(side * .16, .1), bb(side * .3, .16), .12, .1, '#efe3c6'], [bb(side * .3, .16), bb(side * .4, .3), .1, .07, '#efe3c6'],
        [bb(side * .4, .3), bb(side * .39, .48), .07, .02, '#b8a27c']]);
      if (front) poly([at(.2, -.025, .04), at(.21, .025, .04), at(.24, .02, -.13), at(.24, -.02, -.13)], hIronLight);
    },
    spectacle({ at, front, ring, p, vector, look, bb }) {
      // A mail curtain hangs from the rim over the neck and shoulders.
      if (!front) {
        poly([bb(-.23, .02), bb(-.27, -.26), bb(.27, -.26), bb(.23, .02)], '#6b7682');
        for (let k = 0; k < 9; k++) disc(bb(-.2 + k * .05, -.12 - (k % 2) * .07), .016, '#a9b6c0', false);
      }
      bowl(at, hIronDeep);
      disc(at(-.03, 0, .13), .18, hIron, false);
      gleam(at);
      fine([at(-.02, 0, .29), at(-.24, 0, .16)], hIronLight, .025);
      if (front) {
        // The spectacle guard: rings round the eyes joined to a nasal.
        for (const side of [-1, 1]) poly(ring(10, a => at(.21, side * .075 + Math.cos(a) * .065, .02 + Math.sin(a) * .05)), hIron);
        for (const side of [-1, 1]) disc(at(.22, side * .075, .02), .03, '#120a12', false);
        poly([at(.2, -.02, .0), at(.2, .02, .0), at(.23, .015, -.14), at(.23, -.015, -.14)], hIron);
      }
    },
    jarl({ at, front, ring, p, vector, look, bb }) {
      bowl(at, hBronze);
      fine([at(.12, 0, .26), at(-.1, 0, .32), at(-.24, 0, .22)], hBronzeLight, .03);
      gleam(at, 'rgba(255,230,170,.5)');
      // A thick fur trim round the rim.
      const trim = ring(14, a => at(-.03 + Math.cos(a) * .22, Math.sin(a) * .23, -.0));
      for (const [i, v] of trim.entries()) disc(v, .07, i % 2 ? '#6e4f36' : '#8a6646', i % 3 === 0);
      // Great horns sweeping out, up and curling in at the tips.
      for (const side of [-1, 1]) fused([[bb(side * .18, .08), bb(side * .38, .12), .15, .12, '#e2d2ae'], [bb(side * .38, .12), bb(side * .52, .3), .12, .09, '#e2d2ae'],
        [bb(side * .52, .3), bb(side * .48, .5), .09, .06, '#c8b48a'], [bb(side * .48, .5), bb(side * .36, .58), .06, .02, '#8a7550']]);
      if (front) poly([at(.2, -.025, .04), at(.21, .025, .04), at(.24, .02, -.12), at(.24, -.02, -.12)], hBronze);
    },
    winged({ at, front, ring, p, vector, look, bb }) {
      bowl(at, hIronLight);
      gleam(at);
      fine([at(.2, -.18, .06), at(.24, 0, .08), at(.2, .18, .06)], metal.gold, .035);
      fine([at(.16, 0, .14), at(.02, 0, .3), at(-.2, 0, .24)], metal.gold, .03);
      if (front) disc(at(.23, 0, .1), .035, look.main);
      // White wings fanning up and out from the temples, longest feather on top.
      const flap = p.sway * .04;
      for (const side of [-1, 1]) {
        for (let k = 3; k >= 0; k--) {
          poly([bb(side * .17, .06), bb(side * (.28 + k * .04), .16 + k * .13 + flap), bb(side * (.42 + k * .06), .26 + k * .17 + flap), bb(side * (.4 + k * .04), .16 + k * .12), bb(side * .2, .02)],
            k % 2 ? '#e3e8f2' : '#ffffff');
        }
        disc(bb(side * .17, .07), .045, metal.gold);
      }
    },
    // Knights.
    greathelm({ at, front, ring, p, vector, look, bb }) {
      // A flat-topped barrel of iron over the whole head.
      poly([bb(-.24, -.27), bb(-.25, .21), bb(-.19, .3), bb(.19, .3), bb(.25, .21), bb(.24, -.27)], hIron);
      fine([bb(-.18, .26), bb(.18, .26)], hIronLight, .03);
      fine([bb(-.2, .3), bb(-.22, -.24)], hIronLight, .02);
      if (front) {
        taper(at(.22, -.17, .05), at(.22, .17, .05), .05, .05, '#0d080e', false);
        fine([at(.24, 0, .25), at(.24, 0, -.22)], metal.gold, .04);
        fine([at(.24, -.15, .15), at(.24, .15, .15)], metal.gold, .04);
        for (const side of [-1, 1]) for (let k = 0; k < 3; k++) disc(at(.24, side * .1, -.08 - k * .05), .012, '#0d080e', false);
        for (const side of [-.08, .08]) shine(at(.24, side, .05), .08, 'rgba(255,90,60,.7)');
      } else for (let k = 0; k < 5; k++) disc(bb(-.16 + k * .08, -.18), .014, hIronDeep, false);
    },
    bascinet({ at, front, ring, p, vector, look, bb }) {
      // A mail collar, a tall pointed skull and a long hound-snout visor.
      poly([bb(-.24, -.08), bb(-.3, -.3), bb(.3, -.3), bb(.24, -.08)], '#6b7682');
      for (let k = 0; k < 9; k++) disc(bb(-.22 + k * .055, -.2 - (k % 2) * .05), .014, '#a9b6c0', false);
      poly([bb(-.23, -.1), bb(-.24, .14), bb(-.14, .34), add(at(-.1, 0, .46), [0, 0, 0]), bb(.14, .34), bb(.24, .14), bb(.23, -.1)], hIron);
      fine([at(.0, 0, .3), at(-.1, 0, .44)], hIronLight, .03);
      if (front) {
        taper(at(.1, 0, .0), at(.42, 0, -.05), .3, .08, hIronLight);
        for (const side of [-1, 1]) fine([at(.2, side * .06, .07), at(.3, side * .035, .03)], '#0d080e', .022);
        for (let k = 0; k < 3; k++) disc(at(.32 - k * .05, 0, -.08 - k * .01), .012, '#0d080e', false);
        for (const side of [-.05, .05]) shine(at(.25, side, .05), .06, `rgba(${look.glow},.85)`);
      }
    },
    kettle({ at, front, ring, p, vector, look, bb }) {
      // A broad downturned brim under a plain iron bowl.
      brimRing(at, ring, .33, .35, .0, hIronDeep);
      fine(ring(22, a => at(Math.cos(a) * .33 - .03, Math.sin(a) * .35, .0)).concat([at(.3, 0, 0)]), hIronLight, .02);
      disc(at(-.03, 0, .13), .19, hIron);
      gleam(at);
      fine([at(.12, 0, .2), at(-.03, 0, .32), at(-.18, 0, .2)], hIronLight, .025);
    },
    // Shooters.
    outlaw({ at, front, ring, p, vector, look, bb }) {
      // A green felt hat: a narrow brim turned up at the back, the crown peaked toward the back.
      brimRing(at, ring, .27, .27, .07, '#2f6b34', -.06);
      poly([bb(-.17, .08), bb(-.15, .26), at(-.3 - p.sway * .08, 0, .44), bb(.15, .26), bb(.17, .08)], '#3f8f46');
      fine([at(.1, 0, .22), at(-.06, 0, .34), at(-.28 - p.sway * .08, 0, .42)], '#6fbf6a', .02);
      fine([bb(-.17, .1), bb(0, .12), bb(.17, .1)], '#6b4a26', .04);
      // A long red feather in the band.
      taper(bb(.1, .12), add(at(-.3 - p.sway * .15, 0, .52), [.1, 0, 0]), .1, .03, '#d0362f');
      fine([bb(.1, .12), add(at(-.28 - p.sway * .15, 0, .5), [.1, 0, 0])], '#ffd4c4', .012);
    },
    straw({ at, front, ring, p, vector, look, bb }) {
      // A wide sun-faded brim and a low crown, plaited rings showing.
      brimRing(at, ring, .36, .38, .04, '#d9b25c');
      for (const k of [.3, .24]) fine(ring(22, a => at(Math.cos(a) * k - .03, Math.sin(a) * k * 1.04, .045)).concat([at(k - .03, 0, .045)]), '#b89040', .012);
      disc(at(-.03, 0, .14), .17, '#e8c872');
      fine([at(.1, -.12, .12), at(.13, 0, .12), at(.1, .12, .12)], '#b89040', .012);
      fine([at(.12, -.15, .07), at(.15, 0, .07), at(.12, .15, .07)], look.main, .04);
    },
    // Casters.
    wizard({ at, front, ring, p, vector, look }) {
      brimRing(at, ring, .28, .3, .05, '#2b2a6e');
      const tip = at(-.26 - p.sway * .15, .04, .8);
      poly([at(.14, -.19, .07), at(.02, -.13, .34), at(-.1, -.06, .58), tip, at(-.06, .1, .52), at(.04, .14, .3), at(.14, .19, .07)], '#3b3a96');
      fine([at(.14, -.18, .1), at(.18, 0, .11), at(.14, .18, .1)], '#e0a93f', .035);
      for (const [f, s, z, size] of [[.08, -.05, .26, .05], [-.02, .06, .44, .04], [-.12, -.02, .6, .035], [.1, .1, .18, .03]]) star(at(f, s, z), size, '#ffe28a');
      shine(tip, .14, 'rgba(255,230,140,.6)');
    },
    witch({ at, front, ring, p, vector, look }) {
      // A wide, drooping black brim and a cone that buckles backward halfway up.
      poly(ring(22, a => at(Math.cos(a) * .34 - .03, Math.sin(a) * .36, .04 - Math.max(0, Math.sin(a)) * .04 - Math.max(0, Math.cos(a)) * .02)), '#1e1620');
      const bend = at(-.1, 0, .46), tip = at(-.44 - p.sway * .18, .02, .5);
      poly([at(.12, -.18, .06), at(-.02, -.1, .36), bend, tip, at(-.14, .06, .42), at(-.0, .1, .3), at(.12, .18, .06)], '#2a2030');
      fine([at(.12, -.17, .1), at(.15, 0, .11), at(.12, .17, .1)], '#e0622a', .045);
      poly([at(.15, -.04, .14), at(.17, .04, .14), at(.17, .04, .07), at(.15, -.04, .07)], '#ffd268', .01);
      shine(tip, .12, 'rgba(255,140,50,.7)');
    },
    crescent({ at, front, ring, p, vector, look }) {
      brimRing(at, ring, .26, .28, .06, '#40285a');
      const tip = at(-.14 - p.sway * .1, 0, .76);
      poly([at(.12, -.17, .08), at(.0, -.08, .5), tip, at(-.0, .08, .5), at(.12, .17, .08)], '#5a3a7e');
      fine([at(.13, -.16, .11), at(.16, 0, .12), at(.13, .16, .11)], look.main, .035);
      // A silver crescent moon riding the point.
      const moon = add(tip, vector(0, 0, .1));
      disc(moon, .1, '#eef2ff');
      disc(add(moon, vector(0, .05, .03)), .085, '#5a3a7e', false);
      shine(moon, .2, 'rgba(210,220,255,.6)');
    },
    skull({ at, front, ring, p, vector, look }) {
      // A bone mask over the face, tied on behind with a leather strap.
      fine([at(.08, -.21, .05), at(-.2, -.1, .1), at(-.22, .1, .1), at(.08, .21, .05)], '#3a2418', .04);
      if (!front) return;
      poly([at(.17, -.19, .14), at(.2, 0, .24), at(.17, .19, .14), at(.19, .17, -.04), at(.22, .1, -.2), at(.23, 0, -.22), at(.22, -.1, -.2), at(.19, -.17, -.04)], '#ece2c8');
      for (const side of [-1, 1]) {
        poly(ring(9, a => at(.235, side * .075 + Math.cos(a) * .05, .04 + Math.sin(a) * .045)), '#120a10', .01);
        shine(at(.24, side * .075, .04), .09, `rgba(${look.glow},.95)`);
      }
      poly([at(.24, -.02, -.04), at(.24, .02, -.04), at(.24, 0, -.09)], '#120a10', false);
      fine([at(.235, -.08, -.14), at(.24, .08, -.14)], '#5a4a3a', .016);
      for (let k = -2; k <= 2; k++) fine([at(.24, k * .03, -.12), at(.235, k * .03, -.17)], '#5a4a3a', .01);
      fine([at(.2, -.12, .18), at(.22, -.05, .1)], '#b8a888', .012);
    },
    // Named uniques (rules/uniques.ts).
    crest({ at, front, ring, p, vector, look, bb }) {
      // A centurion's helm with the crest running ear to ear, dripping river water.
      brimRing(at, ring, .27, .28, -.02, '#5a6870', .08);
      bowl(at, '#8a9aa2');
      gleam(at);
      if (front) for (const side of [-1, 1]) poly([at(.1, side * .2, .06), at(.17, side * .17, -.02), at(.15, side * .15, -.16), at(.06, side * .2, -.12)], '#7a8a92');
      for (let k = 0; k <= 8; k++) {
        const x = -.36 + k * .09;
        stroke([bb(x, .2 + .14 * Math.cos(x * 4)), bb(x * 1.02, .4 + .08 * Math.cos(x * 4))], .07, k % 2 ? '#c0302c' : '#e0483a');
      }
      for (const side of [-.2, .1]) disc(at(.12, side, -.16), .02, '#9fd8e0', false);
    },
    foundry({ at, front, ring, p, vector, look, bb }) {
      // A riveted face plate of black iron with a glowing slit.
      disc(at(-.03, 0, .05), .25, '#3a3238');
      disc(at(-.08, -.07, .14), .1, 'rgba(255,200,160,.25)', false);
      if (front) {
        poly([at(.18, -.2, .18), at(.24, 0, .2), at(.18, .2, .18), at(.2, .18, -.18), at(.24, 0, -.22), at(.2, -.18, -.18)], '#4a4248');
        taper(at(.25, -.13, .05), at(.25, .13, .05), .035, .035, '#ff8a3a', false);
        shine(at(.25, 0, .05), .14, 'rgba(255,130,50,.8)');
        for (const [r2, u] of [[-.15, .14], [.15, .14], [-.15, -.14], [.15, -.14]]) disc(at(.24, r2, u), .018, '#8a7a70', false);
      }
    },
    veil({ at, front, ring, p, vector, look, bb }) {
      // Pale lace falling from a silver circlet, rippling as she moves.
      fine([at(.16, -.2, .14), at(.2, 0, .16), at(.16, .2, .14)], '#e8eef8', .035);
      poly(ring(16, a => at(-.04 + Math.cos(a) * .24, Math.sin(a) * .27, .12 + Math.max(0, Math.cos(a)) * .02)), 'rgba(230,236,248,.75)');
      for (const side of [-1, 1]) poly([bb(side * .22, .12), bb(side * (.32 + p.sway * .03), -.18), bb(side * .26, -.42), bb(side * .16, -.2)], 'rgba(220,228,244,.7)');
      if (front) disc(at(.2, 0, .16), .03, '#9ad8ff');
      shine(at(.1, 0, .1), .22, 'rgba(200,230,255,.35)');
    },
    hawk({ at, front, ring, p, vector, look, bb }) {
      // A leather cap with a beaked visor and a hawk feather on each side.
      disc(at(-.03, 0, .1), .21, '#5a3a24');
      fine([at(-.02, -.21, .06), at(-.06, 0, .1), at(-.02, .21, .06)], '#3a2416', .03);
      if (front) {
        poly([at(.12, -.19, .1), at(.32, 0, .02), at(.12, .19, .1), at(.18, 0, .14)], '#7a5032');
        for (const side of [-.07, .07]) disc(at(.2, side, .04), .03, '#ffd060', false);
      }
      for (const side of [-1, 1]) {
        taper(bb(side * .2, .08), bb(side * (.38 + p.sway * .03), .36), .09, .03, '#a07040');
        stroke([bb(side * .26, .16), bb(side * .3, .22), bb(side * .34, .28)], .02, '#2a1a10');
      }
    },
    cage({ at, front, ring, p, vector, look, bb }) {
      // A heavy iron bucket helm with bars for a visor and a chain hanging off the back.
      poly([bb(-.25, -.26), bb(-.26, .2), bb(-.18, .3), bb(.18, .3), bb(.26, .2), bb(.25, -.26)], '#4e5862');
      fine([bb(-.18, .26), bb(.18, .26)], '#8a96a0', .03);
      if (front) {
        poly([at(.22, -.16, .14), at(.23, .16, .14), at(.23, .16, -.18), at(.22, -.16, -.18)], '#0d080e');
        for (const r2 of [-.12, -.04, .04, .12]) stroke([at(.24, r2, .15), at(.24, r2, -.19)], .03, '#9aa4ae');
        for (const side of [-.06, .06]) shine(at(.22, side, .03), .07, `rgba(${look.glow},.85)`);
      } else for (let k = 0; k < 5; k++) disc(bb(-.06 + (k % 2) * .03, .1 - k * .1), .03, '#6a747e');
    },
    laurel({ at, front, ring, p, vector, look, bb }) {
      // A gilded laurel wreath on bare hair: the crown of a living champion.
      const band = ring(18, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .1 + Math.cos(a) * .02));
      fine(band.concat([band[0]]), '#a87a20', .03);
      band.forEach((v, i) => {
        const tip = add(v, vector(-.04, i % 2 ? .05 : -.05, .07));
        poly([v, add(v, vector(.0, i % 2 ? .04 : -.04, .03)), tip], i % 3 ? '#ffd86a' : '#e0a93f');
      });
      shine(at(.1, 0, .14), .18, 'rgba(255,220,120,.4)');
    },
    // The hundred (docs/items-100.md).
    kelphood({ at, front, ring, p, vector, look, bb }) {
      // Wet kelp wound into a hood, strands hanging to the shoulders.
      disc(at(-.04, 0, .1), .24, '#3e5a3a');
      for (let k = -3; k <= 3; k++) stroke([bb(k * .07, .2), bb(k * .08 + p.sway * .02, -.3 - Math.abs(k) * .02)], .05, k % 2 ? '#4e6e44' : '#2e4a2c');
      if (front) disc(at(.12, 0, .0), .16, '#1a2418', false);
    },
    boarhelm({ at, front, ring, p, vector, look, bb }) {
      bowl(at, '#6a5e52');
      gleam(at);
      // A boar's skull worn over the cap, tusks forward.
      disc(at(.02, 0, .2), .16, '#d8ccb0');
      if (front) {
        for (const side of [-1, 1]) poly([at(.18, side * .1, .02), at(.32, side * .16, .12), at(.22, side * .08, .06)], '#f4ecd4');
        for (const side of [-.06, .06]) disc(at(.16, side, .2), .03, ink);
      }
      for (const side of [-1, 1]) poly([bb(side * .14, .3), bb(side * .22, .44), bb(side * .2, .3)], '#5a4a3a');
    },
    bonehood({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.04, 0, .1), .23, '#5a4630');
      fine([at(.02, -.22, .06), at(-.04, 0, .2), at(.02, .22, .06)], '#3a2a1a', .03);
      // Finger bones stitched in a row across the brow.
      for (let k = -2; k <= 2; k++) stroke([at(.15, k * .07, .17), at(.18, k * .07, .06)], .025, '#efe3c6');
      if (front) disc(at(.12, 0, -.02), .15, '#1e1610', false);
    },
    reedmask({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.03, 0, .08), .22, '#7a7a44');
      for (let k = -3; k <= 3; k++) stroke([bb(k * .06, .34), bb(k * .065, -.14)], .025, k % 2 ? '#9a9a5a' : '#5a5a30');
      if (front) for (const side of [-.07, .07]) taper(at(.24, side - .03, .04), at(.24, side + .03, .04), .02, .02, '#0d0a08', false);
    },
    barnaclegalea({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .27, .27, -.04, '#4a5a5a', .1);
      bowl(at, '#6a7a7a');
      gleam(at);
      // Barnacles: small white cones with a dark slit on top, not round spots, so they don't read as eyes.
      for (const [f, r, u, s] of [[-.06, -.12, .22, 1], [.04, .1, .25, .8], [-.14, .14, .14, 1.1], [.08, -.04, .28, .7], [-.2, -.06, .2, .9]]) {
        const b = at(f, r, u);
        poly([add(b, [-.05 * s, 0, -.025 * s]), add(b, [-.022 * s, 0, .035 * s]), add(b, [.022 * s, 0, .035 * s]), add(b, [.05 * s, 0, -.025 * s])], '#e0d8c0', .012);
        fine([add(b, [-.014 * s, 0, .03 * s]), add(b, [.014 * s, 0, .03 * s])], '#3a3a34', .014);
      }
      if (front) for (const side of [-1, 1]) poly([at(.1, side * .2, .06), at(.17, side * .17, -.02), at(.15, side * .15, -.16), at(.06, side * .2, -.12)], '#5a6a6a');
    },
    optio({ at, front, ring, p, vector, look, bb }) {
      // The transverse crest of a second-in-command, ear to ear in red and white, fanned so it reads from any side.
      const fan = k => { const a = Math.PI * (.08 + .84 * k / 9); return bb(Math.cos(a) * .36 + p.sway * .02, .2 + Math.sin(a) * .3); };
      poly([bb(-.34, .2), ...Array.from({ length: 10 }, (_, k) => fan(k)), bb(.34, .2)], '#c0302c');
      for (let k = 1; k < 9; k += 2) poly([bb(0, .22), fan(k), fan(k + 1)], '#ece6da', false);
      brimRing(at, ring, .27, .28, -.02, '#7a6a4a', .08);
      bowl(at, '#7e8790');
      gleam(at, 'rgba(255,255,255,.3)');
      fine([at(.15, -.19, .06), at(.2, 0, .08), at(.15, .19, .06)], '#e0b050', .03);
      if (front) eyesGlow(at, look);
      if (front) for (const side of [-1, 1]) poly([at(.1, side * .2, .06), at(.17, side * .17, -.02), at(.15, side * .15, -.16), at(.06, side * .2, -.12)], '#8a8a8a');
    },
    coralmitre({ at, front, ring, p, vector, look, bb }) {
      poly([bb(-.2, .06), bb(-.16, .4), bb(0, .5), bb(.16, .4), bb(.2, .06)], '#d86a5a');
      fine([bb(-.19, .1), bb(.19, .1)], '#f4b0a0', .04);
      // Branches of red coral growing out of the mitre, inked thick so they read as coral, not scratches.
      for (const path of [[bb(-.08, .4), bb(-.16, .54), bb(-.2, .66)], [bb(-.15, .52), bb(-.28, .56)], [bb(.06, .42), bb(.12, .58), bb(.1, .7)],
        [bb(.12, .56), bb(.25, .62)], [bb(0, .48), bb(-.02, .62)], [bb(-.18, .3), bb(-.3, .38)], [bb(.18, .28), bb(.3, .34)]]) {
        stroke(path, .085, ink);
        stroke(path, .048, '#f07a60');
        disc(path[path.length - 1], .03, '#ffb8a0', false);
      }
      if (front) { disc(at(.2, 0, .14), .04, '#9ae0f0'); shine(at(.2, 0, .14), .08, 'rgba(150,230,255,.6)'); }
    },
    pyremitre({ at, front, ring, p, vector, look, bb }) {
      poly([bb(-.21, .06), bb(-.18, .44), bb(-.06, .5), bb(0, .6), bb(.06, .5), bb(.18, .44), bb(.21, .06)], '#8a2a1e');
      fine([bb(-.2, .1), bb(.2, .1)], '#e0a040', .04);
      stroke([bb(0, .14), bb(0, .5)], .03, '#e0a040');
      // Scorched on top where the sparks fall.
      poly([bb(-.08, .5), bb(0, .6), bb(.08, .5), bb(0, .54)], '#2a1410', false);
      shine(bb(0, .58), .14, 'rgba(255,140,60,.5)');
    },
    cindercrown({ at, front, ring, p, vector, look, bb }) {
      const band = ring(14, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .14 + Math.cos(a) * .02));
      fine(band.concat([band[0]]), '#2a1a14', .045);
      band.forEach((v, i) => { if (i % 2) return; disc(add(v, vector(0, 0, .04)), .035, '#ff8a3a', false); shine(add(v, vector(0, 0, .04)), .07, 'rgba(255,130,50,.7)'); });
    },
    huskface({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.03, 0, .05), .25, '#3a302c');
      for (const [r, u] of [[-.12, .18], [.08, .22], [.16, -.04], [-.16, -.08]]) stroke([at(-.04, r, u), at(.02, r * 1.2, u - .08)], .02, '#ff7a2a');
      if (front) {
        poly([at(.18, -.2, .16), at(.24, 0, .2), at(.18, .2, .16), at(.2, .16, -.18), at(.24, 0, -.2), at(.2, -.16, -.18)], '#4a3e38');
        for (const side of [-.08, .08]) { disc(at(.25, side, .04), .03, '#ff8a3a', false); shine(at(.25, side, .04), .07, 'rgba(255,130,50,.8)'); }
      }
    },
    embervisor({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.03, 0, .1), .21, '#4a3a30');
      fine([at(-.02, -.21, .06), at(-.06, 0, .1), at(-.02, .21, .06)], '#2a1a12', .03);
      if (front) {
        poly([at(.14, -.2, .12), at(.24, 0, .1), at(.14, .2, .12), at(.16, .2, -.02), at(.24, 0, -.02), at(.16, -.2, -.02)], '#2a2228');
        for (const side of [-.07, .07]) { disc(at(.25, side, .05), .028, '#ffb040', false); shine(at(.25, side, .05), .08, 'rgba(255,150,60,.85)'); }
      }
    },
    bellowsmask({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.03, 0, .08), .23, '#5a3a26');
      if (front) {
        // A leather bellows for a mouth, pleated.
        poly([at(.2, -.12, -.02), at(.34, -.08, -.08), at(.34, .08, -.08), at(.2, .12, -.02), at(.2, .1, -.18), at(.2, -.1, -.18)], '#7a5034');
        for (const r of [-.06, 0, .06]) stroke([at(.28, r, -.04), at(.28, r, -.14)], .015, '#3a2416');
        for (const side of [-.07, .07]) disc(at(.22, side, .08), .035, '#c8b080');
      }
    },
    forgemaster({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .27, .28, -.04, '#2a2628', .1);
      bowl(at, '#3e3a3e');
      gleam(at, 'rgba(255,200,160,.3)');
      // Tongs for horns, bent outward and up.
      for (const side of [-1, 1]) { stroke([bb(side * .18, .16), bb(side * .34, .26), bb(side * .38, .46)], .06, '#6a6260'); stroke([bb(side * .34, .26), bb(side * .3, .44)], .04, '#6a6260'); }
      if (front) { taper(at(.24, -.12, .04), at(.24, .12, .04), .03, .03, '#ff8a3a', false); shine(at(.24, 0, .04), .12, 'rgba(255,130,50,.7)'); }
    },
    halfmask({ at, front, ring, p, vector, look, bb }) {
      if (!front) return;
      // A smooth white mask over one half of the face only.
      poly([at(.2, 0, .2), at(.22, .2, .14), at(.2, .22, -.06), at(.2, .1, -.2), at(.22, 0, -.18)], '#ece8e0');
      disc(at(.2, .07, .09), .03, ink);
      fine([at(.22, 0, .2), at(.22, 0, -.18)], '#8a8278', .012);
    },
    goggles({ at, front, ring, p, vector, look, bb }) {
      fine(ring(16, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .08)).concat([at(.18, 0, .08)]), '#4a3020', .04);
      if (front) for (const side of [-.075, .075]) { disc(at(.19, side, .085), .065, '#b87a3a'); disc(at(.2, side, .085), .045, '#3a2a40', false); disc(at(.205, side - .015, .1), .015, '#d8c8ff', false); }
    },
    smokehood({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.06, 0, .1), .25, '#3a3638');
      poly([at(-.16, -.08, .26), at(-.4 - p.sway * .15, 0, .02), at(-.16, .08, .26)], '#3a3638');
      if (front) {
        disc(at(.1, 0, .0), .17, '#141012', false);
        fine(ring(14, a => at(.14, Math.cos(a) * .17, Math.sin(a) * .17)).slice(0, 8), '#6a6468', .03);
        eyesGlow(at, look, .06, .02);
      }
      // Thin wisps of smoke curling up off the shoulders of the hood, drawn after the outline.
      const wisp = sign => Array.from({ length: 9 }, (_, i) => bb(sign * (.22 + .07 * Math.sin(i * .9)) + p.sway * .01 * i, -.04 + i * .06));
      if (!masking) late.push(() => { for (const sign of [-1, 1]) { stroke(wisp(sign), .11, 'rgba(180,176,184,.16)'); stroke(wisp(sign), .04, 'rgba(215,212,220,.32)'); } });
    },
    lacecrown({ at, front, ring, p, vector, look, bb }) {
      const band = ring(16, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .14));
      fine(band.concat([band[0]]), '#2a2430', .035);
      band.forEach((v, i) => poly([v, add(v, vector(0, i % 2 ? .03 : -.03, .1)), add(v, vector(0, 0, .02))], 'rgba(235,238,248,.85)'));
    },
    frostcrown({ at, front, ring, p, vector, look, bb }) {
      const band = ring(12, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .14));
      fine(band.concat([band[0]]), '#a8d8f8', .04);
      band.forEach((v, i) => poly([add(v, vector(0, -.025, 0)), add(v, vector(0, 0, i % 2 ? .1 : .17)), add(v, vector(0, .025, 0))], '#dff2ff'));
      shine(at(0, 0, .2), .2, 'rgba(170,220,255,.4)');
    },
    rimehelm({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .27, .27, -.04, '#6a7a88', .1);
      bowl(at, '#8a9aa8');
      for (const [r, u] of [[-.14, .2], [.02, .26], [.12, .18]]) poly([at(-.02, r, u), at(-.02, r + .03, u + .08), at(-.02, r + .06, u)], '#e8f6ff');
      for (let k = -2; k <= 2; k++) poly([bb(k * .08, -.02), bb(k * .08 + .02, -.12), bb(k * .08 + .04, -.02)], '#dff2ff');
      if (front) { grille(at, '#6a7a88'); eyesGlow(at, look); }
    },
    wardenhood({ at, front, ring, p, vector, look, bb, skin }) {
      // A rounded coif of iron rings to the shoulders, the face showing through its opening.
      poly([bb(-.26, .06), bb(-.22, .24), bb(-.1, .33), bb(.1, .33), bb(.22, .24), bb(.26, .06), bb(.3, -.28), bb(-.3, -.28)], '#5a5e64');
      // Mail: staggered rows of small bright rings rather than lines.
      for (let k = 0; k < 6; k++) { const u = .26 - k * .095, w = .17 + Math.min(k, 3) * .035;
        for (let x = -w; x <= w + .001; x += .068) disc(bb(x + (k % 2) * .034, u + .02 * Math.cos(x * 4)), .018, '#9aa2ac', false); }
      disc(bb(-.1, .26), .06, 'rgba(200,210,220,.35)', false);
      if (front) {
        poly(ring(12, a => at(.16, Math.cos(a) * .13, -.01 + Math.sin(a) * .14)), skin, .02);
        for (const side of [-.055, .055]) fine([at(.2, side - .02, .04), at(.2, side + .02, .035)], ink, .022);
        fine([at(.2, -.03, -.08), at(.2, .03, -.08)], ink, .014);
      }
    },
    headsmanhood({ at, front, ring, p, vector, look, bb }) {
      // A black executioner's hood, peaked and falling to the shoulders, with two ragged eyeholes.
      poly([bb(-.25, .1), bb(-.2, .3), bb(-.04, .44), bb(.06, .4), bb(.2, .3), bb(.25, .1), bb(.3, -.26), bb(-.3, -.26)], '#18141a');
      fine([bb(-.2, .28), bb(-.04, .42)], '#3e3640', .025);
      fine([bb(-.28, -.2), bb(.28, -.2)], '#6a1a1e', .03);
      if (front) for (const side of [-.07, .07]) {
        poly([at(.22, side - .04, .06), at(.23, side, .09), at(.22, side + .04, .055), at(.22, side, .02)], '#d8a888', false);
        shine(at(.23, side, .055), .06, `rgba(${look.glow},.6)`);
      }
    },
    ringhelm({ at, front, ring, p, vector, look, bb }) {
      // An iron cap banded with three heavy rings, like the keyrings on the turnkey's belt.
      brimRing(at, ring, .25, .25, -.02, '#3a4048', .06);
      bowl(at, '#4a5058');
      gleam(at, 'rgba(220,230,240,.35)');
      for (const [u, w] of [[.0, .24], [.13, .21], [.25, .15]]) {
        const band = [bb(-w, u), bb(-w * .7, u + .03), bb(0, u + .045), bb(w * .7, u + .03), bb(w, u)];
        stroke(band, .06, ink);
        stroke(band, .032, '#9aa2aa');
      }
      disc(bb(0, .33), .045, '#9aa2aa');
      if (front) for (const r of [-.1, 0, .1]) stroke([at(.23, r, .02), at(.23, r, -.14)], .025, '#8a929a');
    },
    belltower({ at, front, ring, p, vector, look, bb }) {
      // A bronze bell for a helm, flared at the rim.
      poly([bb(-.2, .34), bb(-.24, .1), bb(-.32, -.16), bb(.32, -.16), bb(.24, .1), bb(.2, .34), bb(0, .4)], '#9a7a3a');
      fine([bb(-.3, -.12), bb(.3, -.12)], '#d8b060', .04);
      disc(bb(0, .42), .04, '#6a5428');
      if (front) { taper(at(.24, -.12, .02), at(.24, .12, .02), .03, .03, ink, false); for (const side of [-.06, .06]) shine(at(.23, side, .02), .06, `rgba(${look.glow},.8)`); }
    },
    stormcirclet({ at, front, ring, p, vector, look, bb }) {
      const band = ring(14, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .14));
      fine(band.concat([band[0]]), '#c07a3a', .035);
      stroke([at(.18, -.04, .16), at(.18, .02, .26), at(.18, -.02, .3), at(.18, .04, .4)], .025, '#e8f0ff');
      shine(at(.18, 0, .3), .18, 'rgba(200,215,255,.65)');
    },
    thunderveil({ at, front, ring, p, vector, look, bb }) {
      // A veil of storm cloud draped over the head: rounded on the crown, flaring over the face and
      // shoulders into ragged tails, a fork of lightning caught in its folds.
      const hem = [];
      for (let k = 0; k <= 10; k++) { const x = .38 - k * .076; hem.push(bb(x + p.sway * .04 * (1 - k / 10), (k % 2 ? -.18 : -.32) - (.38 - Math.abs(x)) * .1)); }
      poly([bb(-.22, .18), bb(-.16, .3), bb(0, .34), bb(.16, .3), bb(.22, .18), bb(.3, -.02), ...hem, bb(-.3, -.02)], 'rgba(92,100,122,.94)');
      for (const x of [-.2, -.07, .07, .2]) fine([bb(x * .7, .26), bb(x * 1.5, -.2)], '#454b60', .024);
      fine([bb(-.18, .28), bb(0, .32), bb(.16, .29)], '#9aa4bc', .03);
      stroke([bb(.05, .24), bb(.11, .1), bb(.03, .03), bb(.09, -.14)], .028, '#eef4ff');
      shine(bb(.07, .05), .18, 'rgba(200,215,255,.6)');
      if (front) eyesGlow(at, look, .06, .03);
    },
    harvestmask({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.03, 0, .08), .23, '#c8a858');
      for (let k = -3; k <= 3; k++) fine([bb(k * .06, .3), bb(k * .065, -.12)], '#a08440', .014);
      if (front) { for (const side of [-.07, .07]) disc(at(.23, side, .05), .03, ink); stroke([at(.23, -.06, -.1), at(.24, 0, -.12), at(.23, .06, -.1)], .015, ink); }
      for (const side of [-1, 1]) stroke([bb(side * .18, .24), bb(side * .3, .4)], .025, '#e0c070');
    },
    reapercowl({ at, front, ring, p, vector, look, bb }) {
      disc(at(-.06, 0, .12), .26, '#2a2620');
      poly([at(-.18, -.08, .3), at(-.44 - p.sway * .15, 0, .1), at(-.18, .08, .3)], '#2a2620');
      if (front) { disc(at(.1, 0, .02), .17, '#0a0808', false); eyesGlow(at, look); }
      fine([bb(-.24, .0), bb(-.2, .3), bb(0, .4), bb(.2, .3), bb(.24, 0)], '#6a8a3a', .02);
    },
    championfin({ at, front, ring, p, vector, look, bb }) {
      brimRing(at, ring, .31, .32, -.04, '#a87a20', .1);
      bowl(at, '#e0b050');
      gleam(at, 'rgba(255,240,190,.6)');
      if (front) { grille(at, '#e0b050'); eyesGlow(at, look); }
      poly([at(.18, 0, .18), at(.12, 0, .38), at(-.04, 0, .5), at(-.32, 0, .46), at(-.4, 0, .22), at(-.18, 0, .22)], '#ffd86a');
      for (let k = 0; k < 3; k++) fine([at(.06 - k * .11, 0, .24), at(.02 - k * .11, 0, .42 - k * .01)], '#a87a20', .014);
      shine(at(-.1, 0, .36), .2, 'rgba(255,220,120,.35)');
    },
    sunvisor({ at, front, ring, p, vector, look, bb }) {
      fine(ring(16, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .1)).concat([at(.18, 0, .1)]), '#a87a20', .04);
      if (front) {
        poly([at(.14, -.2, .12), at(.3, 0, .06), at(.14, .2, .12), at(.18, 0, .16)], '#ffd86a');
        for (let k = -2; k <= 2; k++) stroke([at(.22, k * .05, .13), at(.26, k * .08, .24)], .02, '#fff2b0');
      }
      shine(at(.2, 0, .14), .2, 'rgba(255,220,120,.45)');
    },
    oracle({ at, front, ring, p, vector, look, bb }) {
      const band = ring(16, a => at(-.04 + Math.cos(a) * .22, Math.sin(a) * .24, .14));
      fine(band.concat([band[0]]), '#e0b050', .035);
      // Rays of pale gold, and an eye of sky-blue at the brow.
      band.forEach((v, i) => { if (i % 2 === 0) stroke([v, add(v, vector(0, 0, .14))], .02, '#fff2b0'); });
      if (front) { disc(at(.2, 0, .18), .04, '#8ad0ff'); shine(at(.2, 0, .18), .12, 'rgba(150,210,255,.7)'); }
    }
  };
  // Hats that leave the shade's own hair showing (a mask is tied on over it).
  const hairShows = new Set(['skull', 'laurel', 'veil', 'halfmask', 'cindercrown', 'lacecrown', 'frostcrown', 'stormcirclet', 'oracle', 'goggles', 'sunvisor']);

  // A shade's own head slot (appearance.helm), worn over their face and hair whatever the armor.
  // pass 'back' draws what sits behind the face (a hood's lining); 'front' the rest.
  function hat(r, look, helm, facing, pass, skin = '#c8946a') {
    const { j, vector, p } = r;
    const at = (forward, right, up) => add(j.head, vector(forward, right, up));
    const front = Math.sin(facing) > -.3 && p.fall < .5;
    const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2));
    if (helm === 'cowl') {
      if (pass === 'back') {
        // The point trailing behind, then a rounded cowl falling to the shoulders.
        poly([at(-.16, -.09, .2), at(-.32 - p.sway * .15, 0, .0), at(-.16, .09, .2)], '#2c2433');
        poly(ring(16, a => {
          const up = Math.sin(a);
          return at(-.06 - Math.max(0, -Math.cos(a)) * .06, Math.cos(a) * .29, .04 + up * (up > 0 ? .3 : .27) + Math.max(0, up) ** 6 * .05);
        }), '#4a3f52');
        if (front) disc(at(.06, 0, .0), .2, '#1a1220', false);
        return;
      }
      // The hood's rim frames the face, a team-colored band along its edge.
      if (front) {
        poly([at(.13, -.24, -.16), at(.12, -.22, .14), at(.1, 0, .27), at(.12, .22, .14), at(.13, .24, -.16),
          at(.17, .17, .1), at(.18, 0, .19), at(.17, -.17, .1)], '#4a3f52');
        fine([at(.16, -.2, -.14), at(.15, -.18, .12), at(.14, 0, .21), at(.15, .18, .12), at(.16, .2, -.14)], look.main, .03);
      } else {
        poly(ring(14, a => at(-.1 + Math.cos(a) * .12, Math.sin(a) * .28, .12 + Math.cos(a) * .14)), '#4a3f52');
        fine([at(-.12, 0, .42), at(-.28, 0, .08), at(-.25, 0, -.2)], look.main, .03);
      }
      return;
    }
    if (helm === 'cap') {
      // A boiled-leather cap with a short brim at the front and a feather in its band.
      disc(at(-.03, 0, .1), .2, '#6e4128');
      poly(ring(12, a => at(-.03 + Math.cos(a) * .2, Math.sin(a) * .22, .05)), '#6e4128');
      fine(ring(12, a => at(-.03 + Math.cos(a) * .2, Math.sin(a) * .22, .05)).concat([at(.17, 0, .05)]), '#3f2416', .02);
      if (front) poly([at(.14, -.18, .06), at(.3, 0, .02), at(.14, .18, .06), at(.16, 0, .08)], '#55301c');
      fine([at(-.02, -.21, .1), at(-.06, 0, .14), at(-.02, .21, .1)], look.main, .035);
      poly([at(-.06, .19, .12), at(-.2 - p.sway * .1, .27, .3), at(-.32 - p.sway * .1, .25, .3), at(-.24, .22, .2), at(-.14, .2, .12)], '#f2ead8');
      fine([at(-.08, .2, .13), at(-.28 - p.sway * .1, .26, .29)], '#9a8a6e', .012);
      return;
    }
    // bb(x, up) is a point beside the head in screen-facing space, for wings and horns that must read from any side.
    if (hats[helm]) return hats[helm]({ at, front, ring, p, vector, look, skin, bb: (x, up) => add(j.head, [x, 0, up]) });
    // galea: an iron bowl with a neck guard, hinged cheek plates and a short team-colored crest.
    poly(ring(18, a => at(Math.cos(a) * .25 - .05, Math.sin(a) * .25, -.02 - Math.max(0, -Math.cos(a)) * .1)), '#5d6c78');
    disc(at(-.03, 0, .09), .215, metal.iron);
    disc(at(-.07, -.06, .16), .12, '#a9bccb', false);
    fine([at(.15, -.19, .06), at(.2, 0, .08), at(.15, .19, .06)], metal.gold, .03);
    if (front) {
      for (const side of [-1, 1]) {
        poly([at(.1, side * .2, .06), at(.17, side * .17, -.02), at(.15, side * .15, -.16), at(.06, side * .2, -.12)], '#7a8a98');
        fine([at(.1, side * .2, .05), at(.14, side * .16, -.15)], metal.dark, .012);
      }
    }
    // A low brush crest that sits on the bowl from brow to nape.
    const crest = [at(.14, 0, .22), at(.08, 0, .33), at(-.08, 0, .38), at(-.24, 0, .33), at(-.3, 0, .18), at(-.12, 0, .27)];
    for (const side of [-.05, .05]) poly(crest.map(q => add(q, vector(0, side, 0))), look.deep);
    poly(crest, look.main);
    fine([at(.08, 0, .31), at(-.08, 0, .36), at(-.22, 0, .31)], look.light, .03);
  }

  // The shade's face and hair, under whatever it wears. Every feature sits on the surface of the skull,
  // named by the angle round the head (0 the nose, positive the right side) and the height, both in
  // degrees, and is left out while that patch of skull is turned away from the camera.
  function shadeHead(r, look, c, a, facing) {
    const { j, p } = r;
    const rad = Math.PI / 180;
    const skull = .205;   // the head disc's radius
    const { turn, on, seen, trace, cap, hairline: line } = headFrame(r, facing, skull);
    const man = a.gender === 'Man', woman = a.gender === 'Woman';
    const covered = a.helm && !hairShows.has(a.helm);
    const braided = a.hair === 'Braided' && !covered;
    const braid = () => {
      // Plaits crossing left and right down the back, tied off in the team color.
      const knot = i => add(j.head, turn(-.17 - .085 * Math.min(1, i / 2) - p.sway * .02 * i, .02 + .023 * i + (i % 2 ? .035 : -.035), -.085 * i));
      for (let i = 0; i < 7; i++) taper(knot(i), knot(i + 1), .15 - i * .012, .06, a.color);
      disc(knot(7), .036, look.main);
    };
    // The braid hangs behind the head, so it is painted over it only when the back is toward us.
    const backShows = seen(180, 0) > .05;
    if (braided && !backShows) braid();
    disc(j.head, skull, c.skin);
    const shadow = 'rgba(60,18,24,.6)';
    // The jaw: a little squarer for a man, a little narrower for a woman.
    const jaw = man ? [[80, -26], [55, -42], [24, -43], [0, -45]] : woman ? [[80, -20], [50, -35], [22, -46], [0, -51]] : [[80, -23], [52, -39], [23, -45], [0, -48]];
    for (const s of [-1, 1]) trace(jaw.map(([round, height]) => [round * s, height]), .02, 'rgba(60,18,24,.3)');
    if (!covered && !braided) for (const round of [-94, 94]) if (seen(round, -6) > -.05) {
      taper(on(round, 1, .17), on(round, -16, .17), .064, .042, c.skin);
      stroke([on(round, 0, .18), on(round + 5, -6, .18), on(round, -11, .18)], .012, shadow);
    }
    trace([[-17, -19], [0, -22], [17, -19]], .024, '#3d1218');
    for (const s of [-1, 1]) {
      if (seen(s * 27, 15) > .24) {
        if (p.fall > .5) trace([[s * 16, 16], [s * 27, 12], [s * 39, 16]], .022, ink);
        else {
          // Kept out of the side shadow, so the eye still shows in profile.
          kept(() => {
            taper(on(s * 18, 15), on(s * 37, 15), .054, .048, '#f8efe0', false);
            disc(on(s * 25, 15), .022, ink, false);
          });
          trace([[s * 15, 19], [s * 27, 23], [s * 40, 18]], .015, ink);
        }
      }
      trace([[s * 11, 30], [s * 27, woman ? 36 : man ? 32 : 34], [s * 44, 29]], man ? .033 : woman ? .022 : .027, ink);
    }
    if (seen(0, 4) > -.2) {
      taper(on(0, 15, .187), on(0, -2, .187), .028, .05, c.skin, false);
      trace([[8, 13], [11, -1]], .015, shadow);
      trace([[-10, -5], [0, -8], [10, -5]], .019, shadow);
    }
    if (a.hair === 'Shaved') {
      if (!covered) {
        g.globalAlpha = .28;
        cap(line(52, 14, -28), skull, a.color);
        g.globalAlpha = 1;
      }
    } else if (!covered) {
      // A short crop stands up thick over the brow, with a ragged fringe; braided hair lies flat,
      // parted, and comes down over the ears.
      const smooth = braided ? line(50, -10, -44) : line(48, 13, -30);
      const hairline = braided ? smooth : round => smooth(round) - (Math.abs(round) < 60 && Math.round(round / 11.25) % 2 ? 9 : 0);
      const out = braided ? .212 : (round, height) => .217 + .035 * Math.max(0, Math.cos(round * rad / 2)) * Math.sin(Math.max(0, height) * rad);
      cap(hairline, out, a.color);
      trace(Array.from({ length: 33 }, (_, i) => [i * 11.25 - 180, hairline(i * 11.25 - 180)]), .017, 'rgba(10,7,16,.75)', braided ? out : .219);
      if (braided) trace([[0, 50], [0, 90], [180, 90], [180, -20]], .016, 'rgba(10,7,16,.55)', out);
      else trace([[-75, 56], [-35, 64], [10, 60]], .03, 'rgba(255,255,255,.16)', .232);
    }
    if (braided && backShows) braid();
  }

  // A way out of the murmillo helmet's middle, turned with the body and its fall, for asking how
  // squarely that side of it looks into the camera.
  function helmetNormal(facing, fall, forward, right, up) {
    const cos = Math.cos(facing), sin = Math.sin(facing), tip = fall * 1.46;
    const x = forward * cos - right * sin, y = forward * sin + right * cos;
    const shift = -forward * Math.cos(tip) + up * Math.sin(tip) + forward;
    return [x - cos * shift, y - sin * shift, up * Math.cos(tip) + forward * Math.sin(tip)];
  }

  function murmilloHead(r, look, c, facing, swept) {
    const { j, vector, p } = r;
    // Fallen, the helmet is turned whole: vector() would press its lower half flat against the sand.
    const at = (forward, right, up) => add(j.head, p.fall
      ? helmetNormal(facing, p.fall, forward, right, up).map(v => v * SIZE) : vector(forward, right, up));
    const seen = (forward, right, up) => towardCamera(helmetNormal(facing, p.fall, forward, right, up));
    const rad = Math.PI / 180;
    // The bowl hugs the skull. Its edge runs high over the brow and low at the nape.
    const dome = (round, rise, out = 1) => at(-.025 + Math.cos(rise * rad) * Math.cos(round * rad) * .158 * out,
      Math.cos(rise * rad) * Math.sin(round * rad) * .158 * out, .075 + Math.sin(rise * rad) * .162 * out);
    const edge = round => mix(-26, Math.cos(round * rad) > 0 ? -4 : -40, Math.abs(Math.cos(round * rad)));
    // The seam under the crest, from the brow (40) over the crown (90) down to the nape (220).
    const seam = (from, to) => Array.from({ length: 7 }, (_, i) => dome(0, mix(from, to, i / 6), 1.02));
    const faceSeen = seen(1, 0, 0);

    // The face plate, and the grille in it. Turned away, only what reaches past the bowl shows. Its
    // middle juts out further side-on, so the profile has a face to it.
    const jut = .05 * Math.abs(Math.cos(facing)) * (1 - p.fall);
    const facePlate = () => {
      // A bronze face plate pierced by a grille, eyes glinting behind it.
      hull([at(.16, -.18, .11), at(.22 + jut, 0, .13), at(.16, .18, .11), at(.17, .16, -.12), at(.22 + jut, 0, -.18), at(.17, -.16, -.12)], c.bronze);
      if (faceSeen < -.25) return;
      poly([at(.2, -.12, .07), at(.23, 0, .08), at(.2, .12, .07), at(.2, .11, -.1), at(.23, 0, -.13), at(.2, -.11, -.1)], '#1a0f12', .01);
      for (const u of [.05, .0, -.05, -.1]) fine([at(.235, -.11, u), at(.24, .11, u)], c.bronze, .014);
      for (const right of [-.06, 0, .06]) fine([at(.24, right, .07), at(.24, right, -.12)], c.bronze, .014);
      for (const side of [-1, 1]) {
        if (seen(.9, side * .42, 0) > .05) shine(at(.23, side * .065, .03), .08, `rgba(${look.glow},.85)`);
      }
      // Side-on, the plate's leading edge is the profile of the face.
      if (Math.abs(Math.cos(facing)) > .5) fine([at(.22 + jut, 0, .12), at(.22 + jut, 0, -.17)], c.bronzeLight, .026);
    };
    // The plate carries on round to the ear, with an eye hole and bars of its own.
    const cheek = side => {
      const on = (forward, up, out = .182) => at(forward, side * out, up);
      poly([on(.17, .11), on(.04, .09), on(-.025, -.01), on(.04, -.13, .165), on(.17, -.14, .162)], c.bronze);
      if (seen(0, side, 0) < .1) return;
      poly([on(.162, .07, .188), on(.07, .062, .19), on(.065, .0, .19), on(.155, -.018, .186)], '#1a0f12', .01);
      for (const u of [.045, .018]) fine([on(.165, u, .195), on(.065, u - .002, .195)], c.bronze, .013);
      for (const forward of [.098, .132]) fine([on(forward, .068, .196), on(forward, -.012, .196)], c.bronze, .013);
      disc(on(.025, -.04, .19), .017, c.bronzeLight, false);
      fine([on(.04, .09, .185), on(-.025, -.01, .185), on(.04, -.13, .17), on(.17, -.14, .166)], c.bronzeLight, .016);
    };
    // A flared plate over the nape, dark like the brim it carries on from. Drawn over the bowl, it
    // keeps to the half toward us, so its far corner does not stick up past the crown.
    const neckGuard = near => {
      const rounds = [100, 125, 150, 180, 210, 235, 260]
        .filter(round => !near || seen(Math.cos(round * rad), Math.sin(round * rad), 0) > -.2);
      if (rounds.length < 2) return;
      const top = round => dome(round, edge(round) + 8, 1.03);
      const lip = round => at(-.02 + Math.cos(round * rad) * .26 - .05 * Math.max(0, -Math.cos(round * rad)) ** 4,
        Math.sin(round * rad) * .25, -.07 - .07 * Math.max(0, -Math.cos(round * rad)));
      poly([...rounds.map(top), ...rounds.map(lip).reverse()], c.bronzeDeep);
      fine(rounds.map(lip), c.bronzeLight, .024);
      if (seen(-1, 0, 0) > .15) for (const round of [125, 155, 180, 205, 235]) {
        disc(lerp(top(round), lip(round), .65), .016, c.bronzeLight, false);
      }
    };

    if (faceSeen < -.25) facePlate();
    neckGuard(false);
    for (const side of [-1, 1]) if (seen(0, side, 0) < .1) cheek(side);
    // A brim, broad over the brow and pinched in at the sides and back when the head turns from us.
    const square = Math.max(0, Math.sin(facing)) ** 2 * (1 - p.fall), wide = mix(.2, .34, square), behind = mix(.17, .33, square);
    const brim = a => {
      const u = Math.cos(a);
      return at(u * (u > 0 ? .33 : behind) - .04, Math.sin(a) * wide, -.05 - Math.max(0, -u) * .08);
    };
    const brimPoints = Array.from({ length: 20 }, (_, i) => brim(i / 20 * Math.PI * 2));
    poly(brimPoints, c.bronzeDeep);
    fine(brimPoints.slice(0, 11), c.bronzeLight, .022);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + i / 8 * Math.PI;
      disc(at(Math.cos(a) * .25 - .03, Math.sin(a) * wide * .735, -.04), .014, c.bronzeLight, false);
    }

    hull(Array.from({ length: 24 }, (_, i) => i * 15).flatMap(round =>
      [0, .25, .5, .75, 1].map(k => dome(round, mix(edge(round), 90, k)))), metal.iron);
    // The light stays put on a round bowl; the seam and ridge turn under it.
    disc(add(dome(0, 90, 0), [-.07, -.02, .07]), .095, '#a9bccb', false);
    fine(seam(95, 220), metal.dark, .024);
    // The brow ridge, only as far round as we can see it.
    let run = [];
    const ridgeLine = () => {
      if (run.length > 1) {
        stroke(run, .07, ink);
        stroke(run, .046, c.bronze);
        fine(run, c.bronzeLight, .016);
      }
      run = [];
    };
    for (let round = -120; round <= 120; round += 15) {
      const u = Math.cos(round * rad), v = Math.sin(round * rad);
      if (seen(u, v, .25) > -.02) run.push(at(u * (u > 0 ? .2 : .17) - .015, v * .172, .055 + .065 * Math.max(0, u)));
      else ridgeLine();
    }
    ridgeLine();

    const nearFace = () => {
      if (faceSeen >= -.25) facePlate();
      for (const side of [-1, 1]) if (seen(0, side, 0) >= .1) cheek(side);
    };
    // Lying face up, the crest is behind the face, so the face goes on after it.
    const faceLast = !swept && p.fall > .5 && faceSeen > .25;
    if (!faceLast) nearFace();
    if (faceSeen < .25) neckGuard(true);
    if (swept) {
      // A low bronze comb and a bound horsehair tail. Broad light/dark planes keep
      // its backward sweep legible when the whole helmet is only a few pixels tall.
      const tail = -.80 - p.sway * .22;
      const tuft = (f, s, z) => at(f, s, z + p.breath * .015);
      poly([at(.23, 0, .17), at(.12, 0, .36), at(-.18, 0, .43),
        at(-.42, 0, .31), at(-.34, 0, .21), at(-.05, 0, .24)], c.bronze);
      poly([tuft(.08, 0, .35), tuft(-.14, 0, .51), tuft(-.42, 0, .47),
        tuft(tail, 0, .22), tuft(tail - .07, 0, .02), tuft(tail + .16, 0, .12),
        tuft(tail + .12, 0, .01), tuft(-.36, 0, .25), tuft(-.19, 0, .32)], look.deep);
      fine([tuft(.04, 0, .36), tuft(-.17, 0, .44), tuft(-.40, 0, .40), tuft(tail, 0, .15)], look.light, .048);
      fine([at(.19, 0, .21), at(.09, 0, .30), at(-.16, 0, .34)], c.bronzeLight, .032);
      return;
    }
    // A tall fin crest running front to back, topped with a horsehair plume.
    // Its foot follows the crown from brow to nape, so it sits on the bowl all the way.
    const crest = [at(.18, 0, .19), at(.12, 0, .44), at(-.06, 0, .59), at(-.37, 0, .51), at(-.46, 0, .26), at(-.22, 0, .24),
      ...seam(140, 42)];
    poly(crest, c.bronze);
    fine(seam(140, 42), c.bronzeDeep, .026);
    fine([at(.1, 0, .34), at(-.06, 0, .5), at(-.26, 0, .46)], c.bronzeLight, .018);
    for (const [a, b] of [[[.06, .26], [-.04, .42]], [[-.06, .27], [-.16, .44]], [[-.18, .27], [-.27, .42]]]) {
      fine([at(a[0], 0, a[1]), at(b[0], 0, b[1])], c.bronzeDeep, .012);
    }
    const ridge = [at(.10, 0, .46), at(-.06, 0, .61), at(-.37, 0, .53)];
    const strands = [];
    for (let k = 0; k < 9; k++) {
      const base = along(ridge, k / 8);
      strands.push([base, add(base, sub(at(-.1 - p.sway * .22 - k * .01, k % 2 ? .035 : -.035, .1 - k * .016), j.head))]);
    }
    for (const strand of strands) stroke(strand, .11, ink);
    strands.forEach((strand, k) => stroke(strand, .074, k % 3 ? look.main : look.light));
    if (faceLast) nearFace();
  }

  function archerHead(r, look, c, facing) {
    const { j, vector, p } = r;
    const at = (forward, right, up) => add(j.head, vector(forward, right, up));
    const front = Math.sin(facing) > -.3 && p.fall < .5;
    // The hood, its point trailing behind: round from every side, with the face looking out of it.
    taper(at(-.08, 0, .1), at(-.34 - p.sway * .2, 0, .02), .24, .03, look.deep);
    fused([[at(-.09, 0, .05), at(-.07, 0, .07), .43, .43, look.main], [at(-.11, 0, -.02), at(-.13, 0, -.15), .32, .25, look.main]]);
    if (front) fine([at(-.2, -.1, .19), at(-.11, 0, .26), at(.01, .08, .23)], look.light, .024);
    if (front) {
      // A bearded face in the shadow of the hood.
      disc(at(.11, 0, -.01), .17, c.skin);
      poly([at(.14, -.17, .07), at(.13, 0, .17), at(.14, .17, .07), at(.21, 0, .08)], 'rgba(18,8,26,.55)', false);
      poly([at(.15, -.14, -.03), at(.22, 0, -.06), at(.15, .14, -.03), at(.14, .11, -.15), at(.21, 0, -.23), at(.14, -.11, -.15)], c.beard, .01);
      fine([at(.22, -.06, -.06), at(.235, 0, -.075), at(.22, .06, -.06)], c.beard, .03);
      fine([at(.215, -.03, -.11), at(.215, .03, -.11)], c.deep, .012);
      fine([at(.21, 0, .03), at(.23, 0, -.04)], c.shade, .02);
      for (const side of [-1, 1]) {
        fine([at(.2, side * .13, .07), at(.22, side * .04, .055)], c.beard, .022);
        shine(at(.205, side * .075, .02), .08, `rgba(${look.glow},.8)`);
        taper(at(.21, side * .1, .025), at(.215, side * .05, .02), .036, .028, look.eye, false);
      }
      // The gilded hem round the face; side-on only the near half shows.
      const side = Math.cos(facing), near = side < 0 ? -1 : 1;
      const deep = Math.abs(side) > .6 ? -.04 : .09;
      const hem = s => [at(deep + .03, 0, .19), at(deep, s * .16, .11), at(deep, s * .18, -.04), at(deep + .01, s * .13, -.15)];
      for (const s of Math.abs(side) > .6 ? [near] : [-1, 1]) fine(hem(s), metal.gold, .028);
      disc(at(.12, 0, -.24), .04, c.bronze, .01);
    } else {
      fine([at(-.14, 0, .27), at(-.27, 0, .08), at(-.24, 0, -.14)], look.deep, .03);
      fine([at(-.18, -.26, -.15), at(-.24, 0, -.24), at(-.18, .26, -.15)], metal.gold, .028);
    }
  }

  // ---- Baking ----

  function bounds(spec, r) {
    const { j } = r;
    const points = [j.footL, j.footR, j.head, j.handL, j.handR, j.shoulderL, j.shoulderR, j.waist,
      add(j.handR, j.aim.map(v => v * weaponLength[spec.weapon])), add(j.handR, j.aim.map(v => v * -.9)),
      r.P(-.55 - r.p.sway * 1.15, 0, .1), r.P(-.5 - r.p.sway, .5, .1), r.P(-.5 - r.p.sway, -.5, .1),
      r.P(.45, .55, .05), r.P(.45, -.55, .05), r.P(-.4, .55, 1.5), r.P(-.4, -.55, 1.5), add(r.j.head, [0, 0, .75])];
    if (newVarro(spec)) points.push(add(j.head, r.vector(-.9 - r.p.sway * .22, 0, .25)));
    if (spec.weapon === 'sling') for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) points.push(add(j.handR, [x * .75, y * .75, .1]));
    if (handBow(spec.weapon)) {
      // A string hand that has left the bow (stringHand) takes none of it along.
      const grip = sub(add(j.handR, j.aim.map(v => v * (r.p.draw ?? BRACE))), r.p.charge?.flung ?? [0, 0, 0]), { U } = atRest(r.p, () => bowAxes(j.aim, j.side));
      const half = spec.weapon === 'longbow' ? 1.13 * Math.hypot(...j.aim) : .95;
      points.push(add(grip, U.map(v => v * half)), add(grip, U.map(v => -v * half)));
    }
    let left = 0, right = 0, top = 0, bottom = 0;
    for (const v of points) {
      const x = v[0], y = v[1] * K - v[2] * Z;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const pad = .72;
    return { left: left - pad, right: right + pad, top: top - pad, bottom: bottom + pad };
  }

  function boxOf(points, pad = .4) {
    let left = 0, right = 0, top = 0, bottom = 0;
    for (const v of points) {
      const x = v[0], y = v[1] * K - v[2] * Z;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { left: left - pad, right: right + pad, top: top - pad, bottom: bottom + pad };
  }

  // Creatures with their own bodies (engine/monsters.js).
  const monsters = {};
  const brushes = { poly, disc, taper, fused, stroke, shine, bend, mix, ease, add, lerp, ink, K, Z };

  function fit(canvas, context, w, h) {
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    else context.clearRect(0, 0, w, h);
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }

  // The part of the silhouette that sticks out when it is shifted: a crescent along one side.
  function crescent(w, h, dx, dy, color) {
    fit(mask, m, w, h);
    m.drawImage(work, 0, 0);
    m.globalCompositeOperation = 'destination-out';
    m.drawImage(work, dx, dy);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = color;
    m.fillRect(0, 0, w, h);
  }

  // Takes the kept gear out of the current crescent, fully or in part.
  function unshade(amount) {
    if (!keptAny) return;
    m.globalCompositeOperation = 'destination-out';
    m.globalAlpha = amount;
    m.drawImage(keep, 0, 0);
    m.globalAlpha = 1;
    m.globalCompositeOperation = 'source-over';
  }

  function bake(spec, direction, anim, shape, t) {
    const start = performance.now();
    const facing = direction / DIRECTIONS * Math.PI * 2;
    const art = monsters[spec.monster]?.(facing, anim, t, spec.elite, shape);
    const r = art || rig(spec, facing, anim, shape, t);
    lying = !art && r.p.fall > .5;
    // The pose, for loose cloth that moves with it.
    if (!art) Object.assign(r, { anim, t });
    const box = art ? boxOf(art.points, art.pad) : bounds(spec, r);
    const w = Math.ceil((box.right - box.left) * res), h = Math.ceil((box.bottom - box.top) * res);
    ox = -box.left * res;
    oy = -box.top * res;
    fit(work, g, w, h);
    keptAny = false;
    lights = [];
    late = [];
    const fineInk = isChampion(spec.kit) && !spec.enemyLook;
    lw = fineInk ? .02 : .028;
    fw = fineInk ? .046 : .06;
    if (art) art.draw(); else (fineInk ? championFigure : figure)(spec, facing, r);

    // Heavy shadow on the side away from the key light, then a hot rim on the lit side.
    const look = { ...looks[spec.team], ...art?.look };
    const d = Math.max(2, Math.round(res * .085));
    g.globalCompositeOperation = 'source-atop';
    crescent(w, h, -d, -d, 'rgba(18,4,38,.55)');
    unshade(1);
    g.drawImage(mask, 0, 0);
    const down = g.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, 'rgba(255,240,210,.10)');
    down.addColorStop(.5, 'rgba(0,0,0,0)');
    down.addColorStop(1, 'rgba(10,30,60,.45)');
    g.fillStyle = down;
    g.fillRect(0, 0, w, h);
    const rim = Math.max(1.5, res * .034);
    crescent(w, h, rim, rim, look.rim);
    unshade(.55);
    g.drawImage(mask, 0, 0);
    if (spec.frozen) {
      g.fillStyle = 'rgba(165,225,255,.62)';
      g.fillRect(0, 0, w, h);
      crescent(w, h, rim * 2, rim * 2, '#ffffff');
      g.drawImage(mask, 0, 0);
    }
    g.globalCompositeOperation = 'source-over';

    // Ink outline: the silhouette stamped around itself, under the painting.
    fit(solid, s, w, h);
    s.drawImage(work, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = ink;
    s.fillRect(0, 0, w, h);
    // A creature's glows may reach past its body, so its picture grows to hold them.
    let left = 0, top = 0, right = w, bottom = h;
    if (art) for (const [x, y, r] of lights) {
      left = Math.min(left, Math.floor(x - r)); right = Math.max(right, Math.ceil(x + r));
      top = Math.min(top, Math.floor(y - r)); bottom = Math.max(bottom, Math.ceil(y + r));
    }
    const image = makeCanvas();
    image.width = right - left;
    image.height = bottom - top;
    const out = image.getContext('2d');
    out.translate(-left, -top);
    const thick = Math.max(1.6, res * (fineInk ? .03 : .036));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      out.drawImage(solid, Math.cos(a) * thick, Math.sin(a) * thick);
    }
    out.drawImage(work, 0, 0);
    if (late.length) {
      g = out;
      for (const draw of late) draw();
      g = paint;
    }
    addLights(out);
    baked++;
    bakeTime += performance.now() - start;
    // Where a fighter's head is painted, from its feet in picture units: its health bar hangs over it.
    const head = art ? null : [r.j.head[0], r.j.head[1] * K - r.j.head[2] * Z];
    return { image, x: box.left + left / res, y: box.top + top / res, w: image.width / res, h: image.height / res, head };
  }

  const SPELL_POSES = ['howl', 'fire', 'slag', 'stoke', 'chain', 'light', 'judge', 'gaze'];
  // spec: { team, kit, rig?, armor, weapon, spare, shield, cracks, frozen }, or { monster, elite?, frozen } for a creature.
  function get(spec, facing, anim, shape, progress) {
    if (spec.shield && weapons[spec.weapon]?.twoHanded) spec = { ...spec, shield: null, cracks: 0 };
    // A creature has no gear, and its feet do not strafe, so it needs far fewer frames than a fighter.
    // Its only shapes of its own are a boss's spells.
    if (spec.monster) { spec = { team: 1, monster: spec.monster, elite: spec.elite, frozen: spec.frozen }; shape = SPELL_POSES.includes(shape) ? shape : null; }
    const direction = ((Math.round(facing / (Math.PI * 2) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    const count = spec.monster && anim === 'run' ? 10 : frames[anim] + (isChampion(spec.kit) ? extraFrames[anim] || 0 : 0);
    const looping = anim === 'idle' || anim === 'run' || anim === 'stun';
    const frame = looping ? Math.floor(((progress % 1) + 1) % 1 * count) % count
      : Math.min(count - 1, Math.max(0, Math.round(progress * (count - 1))));
    const t = looping ? frame / count : count > 1 ? frame / (count - 1) : 0;
    const key = [spec.monster || '', spec.elite ? 1 : 0, spec.team, spec.kit, spec.enemyLook, spec.weaponLook, spec.spareLook, newVarro(spec) ? 1 : 0, spec.armor, spec.weapon, spec.spare, spec.shield || '-', spec.cracks, spec.frozen ? 1 : 0,
      hasFinish(spec.weapon) && spec.weaponTier >= 4, hasFinish(spec.spare) && spec.spareTier >= 4,
      spec.appearance ? JSON.stringify(spec.appearance) : '', direction, anim, shape || '-', frame].join('|');
    let sprite = cache.get(key);
    if (sprite) {
      // Re-insert so the least recently used frame is always first.
      cache.delete(key);
    } else {
      sprite = bake(spec, direction, anim, shape, t);
      if (cache.size >= LIMIT) cache.delete(cache.keys().next().value);
    }
    cache.set(key, sprite);
    return sprite;
  }

  // The way a cutting blade travels, for the trail behind it: [mid-blade, point] offsets from the
  // fighter's feet, evenly spaced from the top of the windup (first) to the end of the cut (last).
  // `hit` is how far along the blow lands. Null for anything that does not cut.
  const paths = new Map();
  function cutPath(spec, facing, shape) {
    if (spec.monster || !cuts[spec.weapon] || shape !== 'arc' && shape !== 'hook') return null;
    const direction = ((Math.round(facing / (Math.PI * 2) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    const key = [spec.kit, spec.weapon, spec.shield ? 1 : 0, direction, shape].join('|');
    let path = paths.get(key);
    if (!path) {
      const length = weaponLength[spec.weapon], points = [];
      for (let i = 0; i <= 16; i++) {
        const { j } = rig(spec, direction / DIRECTIONS * Math.PI * 2, 'sweep', shape, i / 16);
        points.push([.45, 1].map(k => add(j.handR, j.aim.map(v => v * length * k))));
      }
      paths.set(key, path = { points, hit: CUT_HIT });
    }
    return path;
  }

  // Bakes a creature's common frames ahead of its fight, a few at a time. Returns a function that
  // works for about ms milliseconds and answers whether there is more to do. Before the arena has set
  // its resolution there is nothing useful to bake.
  function warm(creatures) {
    const todo = [];
    if (sized) for (const spec of creatures) for (const [anim, count] of [['run', 10], ['idle', frames.idle], ['windup', frames.windup], ['active', frames.active]]) {
      const loop = anim === 'idle' || anim === 'run';
      for (let d = 0; d < 8; d++) for (let i = 0; i < count; i++) todo.push([spec, d * Math.PI / 4, anim, loop ? i / count : i / (count - 1)]);
    }
    return ms => {
      const until = performance.now() + ms;
      while (todo.length && performance.now() < until) {
        const [spec, facing, anim, progress] = todo.shift();
        get({ ...spec, frozen: false }, facing, anim, null, progress);
      }
      return todo.length > 0;
    };
  }

  function setResolution(pixelsPerUnit) {
    sized = true;
    const next = Math.max(40, Math.min(100, Math.round(pixelsPerUnit)));
    if (next === res) return;
    res = next;
    cache.clear();
  }

  const stats = () => ({ cached: cache.size, baked, averageMs: baked ? bakeTime / baked : 0 });

  root.HadesSprites = { monsters, brushes, get, rig, cutPath, weaponLength, warm, setResolution, stats, looks, frames, DIRECTIONS, strideLength };
})(this);
