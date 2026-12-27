// The rig: the joints of one frame in world space.
(function (root) {
  const Painter = root.HadesPaint;
  const {
    isChampion, posture, wideStance, takeGuard, SIZE, sub, DIRECTIONS, strideLength, splitStance, lerp, add,
    offGuard, mix, unit, cuts, dot, cross, CAM, supportGrips, handBow, onSand, weaponLength, offArm, ease, BRACE,
    FULL_DRAW, stringHand, takeKick, shotKick, crossbows, clamp01, leverEnd, bend, contacts, CUT_HIT
  } = Painter;

  const newVarro = spec => spec.kit === 'murmillo' && spec.rig === 'new';
  const sameWeaponArt = spec => spec.spare === spec.weapon && spec.spareLook === spec.weaponLook;

  // Builds the joints for one frame in world space around the fighter's feet.
  // The edge leads: a weapon's side faces away from where its head is travelling as the blow lands.
  // The blow's own path is measured, from halfway down to contact, at a victim straight ahead. The
  // victim's real place is only known late in a swing, and going by it turned the head over mid-swing.
  function leading(spec, facing, shape) {
    const hit = shape === 'slam' ? contacts.slam : CUT_HIT;
    const [before, landed] = [hit * .55, hit].map(t => {
      const { j } = rig({ ...spec, strike: undefined, measuring: true }, facing, 'sweep', shape, t);
      return { aim: j.aim, head: add(j.handR, j.aim.map(v => v * weaponLength[spec.weapon])) };
    });
    return dot(cross(landed.aim, CAM), sub(landed.head, before.head)) > 0 ? -1 : 1;
  }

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
    const rapier = spec.weapon === 'rapier' && (spec.grip || shape);
    if (rapier === 'thrust-mid' || rapier === 'thrust') {
      // Draw the elbow back for the short extension, with the point still facing forward.
      const short = rapier === 'thrust-mid';
      p.out -= (short ? .85 : .7) * (1 - p.hold) + .68 * Math.max(0, p.lunge - (short ? .15 : .28));
      p.slant -= .18 * (1 - p.hold);
      if (short) p.pitch += .96 * p.hold;
    }
    const reach = .22 + p.out + p.lunge * .4;
    const handZ = p.high - p.crouch + p.bob;
    j.handR = P(shift + Math.cos(p.yaw) * reach - p.swing * .14, Math.sin(p.yaw) * reach + (wide ? .23 : .08), handZ + Math.abs(p.swing) * .03);
    const move = offGuard(spec.weapon, anim, p), away = move?.w || 0;
    if (move) j.handR = lerp(j.handR, P(shift + move.to[2], move.to[3], hipZ + move.to[4]), away);
    const point = move ? mix(p.yaw + (p.slant || 0), move.to[0], away) : p.yaw + (p.slant || 0);
    let pitch = move ? mix(p.pitch, move.to[1], away) : p.pitch;
    if (spec.grip && spec.weapon !== 'rapier') {
      p.choke = (spec.grip === 'thrust-jab' ? 1.55 : 1.22) + (spec.weapon === 'trident' ? .15 : 0);
    }
    // A rapier can't slide through its guard. Lift the point over the shoulder
    // on approach and turn it aside for a close strike with the hilt.
    if (rapier === 'thrust-jab') pitch += 1.12;
    j.aim = vector(Math.cos(point) * Math.cos(pitch), Math.sin(point) * Math.cos(pitch), Math.sin(pitch));
    j.side = vector(-Math.sin(point), Math.cos(point), 0);
    // With nobody to turn onto, an edge or a face comes down straight ahead, as it was measured.
    const edged = cuts[spec.weapon] || spec.weapon === 'hammer';
    const strike = spec.strike || edged && p.impact && [Math.cos(facing) * 1.25, Math.sin(facing) * 1.25];
    if (strike && p.impact) {
      // Move the grip back for a close blow. The reach checks below still hold both arms to length.
      const target = [...strike, 1.5];
      // Keep the haft to the weapon side, so a head-on strike clears the helmet.
      const axis = unit(sub(target, add(j.shoulderR, vector(0, .48, 0))));
      const length = SIZE * Painter.edgeLength(spec.weapon);
      const hand = add(target, axis.map(v => -v * length));
      j.handR = lerp(j.handR, hand, p.impact);
      j.aim = unit(lerp(j.aim, axis.map(v => v * SIZE), p.impact)).map(v => v * SIZE);
      j.side = unit([-j.aim[1], j.aim[0], 0]).map(v => v * SIZE);
    }
    // On guard and through a blow the flat of the blade turns to the viewer, so it never goes by
    // edge-on.
    const flat = p.cut ? 1 : wide ? p.blow ? 1 : Math.max(p.hold, away) : 0;
    if (flat) {
      const A = unit(j.aim), S = unit(j.side);
      // Which way round the flat lies: for a weapon with an edge or a face it is settled by the blow,
      // on guard too, so a curved blade never flips over on the way there.
      const cut = p.cut || edged;
      const flip = cut && !spec.measuring ? leading(spec, facing, cuts[spec.weapon] ? shape === 'hook' ? 'hook' : 'arc' : 'slam')
        : dot(cross(j.aim, CAM), j.side) < 0 ? -1 : 1;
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
    if (fine && spec.weapon === 'pilum' && ['idle', 'windup', 'release', 'active', 'recover'].includes(anim)) {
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
    if (fine && spec.weapon === 'sling' && ['idle', 'run', 'windup', 'release', 'active', 'recover'].includes(anim)) {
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
    j.weaponOrigin = p.choke ? add(j.handR, j.aim.map(v => -v * p.choke)) : j.handR;
    return { j, p, P, vector, lean: shift + lean, chestZ, hipZ, gripping, wide, splay: wide ? .14 : 0 };
  }

  Object.assign(Painter, {
    sameWeaponArt, newVarro, rig
  });
})(this);
