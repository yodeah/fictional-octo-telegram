// The pose of the body and weapon for one frame: the blows, the guards and the stance.
(function (root) {
  const Painter = root.HadesPaint;
  const {
    ease, handBow, weapons, DIRECTIONS, mix, clamp01, add
  } = Painter;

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

  // How far along each attack its contact is. Attacks without one are shot or cast.
  const contacts = { arc: .54, hook: .43, slam: .74, spin: .54, kick: 1, bash: .94, thrust: .8,
    'thrust-mid': .8, 'thrust-jab': .8, disengage: .8 };
  // The last moment of a windup, in seconds, in which the weapon comes down: the 'release'. More
  // mass takes longer to get going. Quickened attacks still load for most of their windup.
  const releaseTime = (weapon, shape, windup) => !contacts[shape] ? 0
    : Math.min(windup * .35, shape === 'kick' || shape === 'bash' ? .05 : weapons[weapon].twoHanded ? .085 : heavyArms.has(weapon) ? .067 : .05);
  // The share of the way to contact covered by then. It gathers speed, and contact is one frame more.
  const falling = t => .08 + .77 * t ** 1.6;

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
    else if (anim === 'dead') {
      p.fall = ease(t); p.pitch = mix(p.pitch, -.2, t); p.yaw += t; p.sway = .2;
      if (shape === 'felled') {
        // The blow that kills throws the body before it topples: off balance in the first frame, chest
        // open, head back, arms flung and knees gone. It all runs out as the back comes down.
        p.force = 1 - ease(Math.min(1, t / .8));
        p.fall = mix(.06, 1, (t + p.fall) / 2);
        p.lean -= .2 * p.force; p.tip = -.26 * p.force; p.nod = -.14 * p.force; p.loll = .8 * p.force;
        p.crouch = .14 * p.force; p.kneel = .5 * p.force; p.stride = -.3 * p.force;
        p.sway += .3 * p.force;
      }
    }
    else {
      const cut = shape === 'arc' ? cuts[weapon] : shape === 'hook' && cuts[weapon] ? backCut : null;
      // Champions coil deeper, snap through faster and settle back with a small overshoot.
      const settle = fine ? u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : ease;
      // Contact is possible on the very first active tick, so the strike comes down in the release
      // before it and carries on through the impact.
      const contact = shape === 'hook' && cut ? CUT_HIT : contacts[shape];
      // 'sweep' is any point along a blow, for the trail that follows the blade (cutPath).
      const drive = anim === 'sweep' ? Math.max(t, 1e-6)
        : contact && anim === 'release' ? contact * falling(t)
        : contact && anim === 'active' ? mix(contact, 1, shape === 'spin' ? t * t * t : ease(t)) : 0;
      const key = (rest, coil, follow) => drive ? mix(coil, follow, drive)
        : anim === 'windup' ? mix(rest, coil, ease(contact ? Math.min(1, t * 1.35) : t))
        : anim === 'active' ? mix(coil, follow, ease(Math.min(1, t * (fine ? 1.6 : 1.3)))) : mix(follow, rest, settle(t));
      p.crouch = key(.04, fine ? .17 : .12, .16);
      const blow = blowOf(weapon, shape);
      if (blow) {
        // Three key poses: wound up, contact and followed through.
        const hitAt = shape === 'hook' ? CUT_HIT : contact;
        // Bring the edge onto the target as the weapon falls, then let it carry on past.
        p.impact = ease(drive < hitAt ? drive / hitAt : (1 - drive) / (1 - hitAt));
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
        // The shaft slides through the hands. Draw the point back before the thrust,
        // ease it forward at contact and take it back in again as the body follows.
        if (shape.startsWith('thrust') && ['spear', 'trident', 'tidelance'].includes(weapon)) {
          const extra = weapon === 'trident' ? .15 : 0;
          const grip = shape === 'thrust-jab' ? 1.3 : shape === 'thrust-mid' ? 1.04 : .63;
          p.choke = extra + along(grip + .26, grip, grip - .1, grip + .17);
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
      p.fling = anim === 'windup' ? .25 + .45 * ease(t) : anim === 'release' ? .7 + .3 * t : anim === 'active' ? 1 : anim === 'recover' ? 1 - .85 * gather(weapon, t)
        : anim === 'run' ? .15 + Math.abs(wave) * .1 : anim === 'dead' ? ease(t) : 0;
    }
    return p;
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
      : anim === 'dash' ? 1 - p.go : anim === 'release' || anim === 'active' || anim === 'stun' || anim === 'sweep' ? 0 : 1;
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
    if (anim === 'hurt' || p.force) return { w: clamp01(p.force), to: shouldered.has(weapon) ? [2.15, -.45, -.4, .74, .56] : [2.45, .75, -.55, .72, .62] };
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
    if (anim === 'dead') return shield ? [.1, -.86, .5] : [-.1, -.86, .72];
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

  Object.assign(Painter, {
    posture, wideStance, takeGuard, splitStance, offGuard, cuts, offArm, CUT_HIT, contacts, releaseTime
  });
})(this);
