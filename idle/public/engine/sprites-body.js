// The two bodies: the one shared by most fighters and the champions'.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    looks, quarryPalettes, armorLooks, K, lerp, add, metal, fused, taper, stroke, poly, gown, clamp01,
    sameWeaponArt, handBow, slungBow, onSand, slungReach, weapon, taperPath, ink, disc, shine, openHand, sub,
    limbSamples, armProfile, shadowSide, quarryHead, headgear, head, atRest, offhand, champ, fine, kept, BRACE,
    stowedAtHip, px, py, inked, drawLimb, fist, limbShade, limbLine, limbBand, limbShell, limbDot, murmilloHead,
    newVarro, archerHead, hat, shadeHead, gripWrap, bowAxes
  } = Painter;

  const depthOf = at => at[1] * K + at[2] * .55;
  // How much of the back the camera sees: all of it with the back turned, fading out side-on.
  const turnedAway = facing => clamp01((.25 - Math.sin(facing)) / .6);

  // The back of the kilt: cloth wrapped round the seat from the belt, so it also shows side-on. With the
  // back turned it lies over the legs and torso, under anything that hangs from the shoulders (above, the
  // depth of a cape, or Infinity). The first two parts are the legs.
  function seatCloth(parts, r, facing, [cloth, fold, trim], above) {
    const { j, p, P, lean, hipZ } = r;
    const legs = parts.slice(0, 2).map(leg => leg.depth);
    const torso = depthOf(lerp(j.waist, j.chest, .6)) + .06;
    const depth = Math.sin(facing) < .35 ? Math.min(above - .001, Math.max(torso, ...legs) + .001) : Math.min(...legs) - .001;
    parts.push({ depth, draw: () => {
      const angles = [85, 117, 148, 180, 212, 243, 275].map(deg => deg * Math.PI / 180);
      const top = angles.map(a => P(lean * .3 + Math.cos(a) * .2, Math.sin(a) * .23, hipZ + .11));
      const hem = angles.map((a, i) => P(lean * .2 + Math.cos(a) * .26 - p.stride * Math.sin(a) * .12,
        Math.sin(a) * .26, hipZ - .27 - (i % 2 ? .035 : 0)));
      poly([...top, ...hem.slice().reverse()], cloth);
      for (const i of [2, 4]) stroke([top[i], hem[i]], .028, fold);
      stroke(hem, .03, trim);
      stroke(top, .075, '#4a2e1e');
      disc(top[3], .03, metal.goldDeep, false);
    } });
  }

  // A bare or leather-clad back: two straps crossed under a bronze ring.
  function harness(surface, chestZ, hipZ, leather, buckle) {
    for (const s of [-1, 1]) inked([surface(s * .25, chestZ + .15), surface(s * .03, chestZ - .06), surface(-s * .2, hipZ + .17)], .055, leather);
    disc(surface(0, chestZ - .05), .055, buckle, .012);
    disc(surface(0, chestZ - .05), .02, leather, false);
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
        PS.g.save();
        PS.g.beginPath();
        for (const [a, b, wa, wb] of torso.slice(0, 3)) taperPath(a, b, wa, wb, false);
        PS.g.clip();
      };
      // The pelt leaves this bare chest showing, as it does Varro's.
      const behind = (right, up) => spine(-(.25 - Math.abs(right) * .3), right, up);
      const custom = !front && worn?.back ? true
        : worn?.torso && worn.torso({ surface, spine, P, vector, lean, chestZ, hipZ, front, look, clipToTorso, varro: true, facing }) !== 'native';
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
      }
      const turned = turnedAway(facing), back = plate ? armorLooks.plate : worn;
      if (turned > 0) {
        PS.g.save();
        PS.g.globalAlpha = turned;
        if (back?.back) back.back({ surface: behind, chestZ, hipZ, clipToTorso, look });
        else if (!custom) {
          clipToTorso();
          stroke([behind(0, chestZ + .12), behind(0, hipZ + .2)], .025, robes ? look.deep : look.shade);
          if (!robes) {
            for (const s of [-1, 1]) stroke([behind(s * .05, chestZ + .07), behind(s * .22, chestZ), behind(s * .13, chestZ - .15)], .026, look.shade);
            harness(behind, chestZ, hipZ, look.deep, metal.gold);
          }
          PS.g.restore();
        }
        PS.g.restore();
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
    if (!robe) seatCloth(parts, r, facing, worn?.seat || [look.main, look.deep, look.trim], depthOf(P(-.24, 0, .95)));

    parts.sort((a, b) => a.depth - b.depth);
    for (const item of parts) item.draw();
    return capeShape;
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
      const under = bare ? c.skin : worn?.under?.(look)
        || (varro ? worn?.belly ? c.linen : c.skin : c.leatherDeep);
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
        PS.g.restore();
      };
      // Surface details sit a little proud of the masses; clipped to them, the ones near the edge
      // of a turned torso stop spilling over the arm behind it.
      const clipToTorso = () => {
        PS.g.save();
        PS.g.beginPath();
        for (const [a, b, wa, wb] of torso) taperPath(a, b, wa, wb, false);
        PS.g.clip();
      };
      // Cloth wound all the way round, square to the spine and sagging toward the hips as a band
      // looks from above. With below, the body is covered from that line down.
      const wrap = (up, width, color, below, edge = ink) => {
        const at = spine(0, 0, up), low = spine(0, 0, up - .3);
        const dx = px(low) - px(at), dy = py(low) - py(at), length = Math.hypot(dx, dy) || 1;
        const x = dx / length * PS.res, y = dy / length * PS.res;
        const left = [px(at) - y * .45, py(at) + x * .45], right = [px(at) + y * .45, py(at) - x * .45];
        clipToTorso();
        PS.g.beginPath();
        PS.g.moveTo(...left);
        PS.g.quadraticCurveTo(px(at) + x * .12, py(at) + y * .12, ...right);
        if (below) {
          PS.g.lineTo(right[0] + x, right[1] + y);
          PS.g.lineTo(left[0] + x, left[1] + y);
          PS.g.fillStyle = below;
          PS.g.fill();
          PS.g.beginPath();
          PS.g.moveTo(...left);
          PS.g.quadraticCurveTo(px(at) + x * .12, py(at) + y * .12, ...right);
        }
        PS.g.lineCap = 'butt';
        for (const [paint, wide] of [[edge, width + .024], [color, width]]) {
          PS.g.strokeStyle = paint;
          PS.g.lineWidth = PS.res * wide;
          PS.g.stroke();
        }
        PS.g.restore();
      };
      // The belly, from the chest line to the belt, in the armor's own material, so that no lean or
      // twist opens a gap of skin. The armor's torso is painted over it, and the belt closes it.
      const belly = ([material, detail], color) => {
        // Fur is only a wrap round the waist: a pelt leaves the chest as it is.
        const top = material === 'fur' ? hipZ + .26 : chestZ - .1;
        wrap(top, .014, detail, color, detail);
        const rows = [hipZ + .17, hipZ + .25, hipZ + .33].filter(z => z < top - .03);
        if (material === 'bands') for (const z of rows) wrap(z, .016, detail, null, detail);
        clipToTorso();
        if (material === 'scales' || material === 'fur') for (const [row, z] of rows.entries()) {
          const offsets = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => (i + row % 2 / 2) * .085);
          for (const x of offsets) fine(material === 'fur' ? [surface(x, z + .05), surface(x + .025, z - .03)]
            : [surface(x - .042, z + .02), surface(x, z - .035), surface(x + .042, z + .02)], detail, .014);
        }
        else if (material === 'cloth') for (const s of [-1, 1]) fine([surface(s * .1, top - .03), surface(s * .14, hipZ + .14)], detail, .022);
        PS.g.restore();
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
        PS.g.restore();
      };
      // The back surface of the torso, whichever way it is turned.
      const behind = (right, up) => spine(-(.27 - Math.abs(right) * .36), right, up);
      const turned = turnedAway(facing);
      // The back's muscles: the spine's furrow, the trapezius, shoulder blades and lats.
      const shoulderBlades = (shade, light) => {
        clipToTorso();
        PS.g.globalAlpha = turned;
        for (const s of [-1, 1]) {
          poly([behind(s * .06, chestZ + .08), behind(s * .2, chestZ + .03), behind(s * .12, chestZ - .11)], light, false);
          fine([behind(s * .05, chestZ + .09), behind(s * .22, chestZ), behind(s * .15, chestZ - .15), behind(s * .05, chestZ - .11)], shade, .026);
          fine([behind(s * .27, chestZ - .08), behind(s * .12, hipZ + .24), behind(s * .04, hipZ + .18)], shade, .022);
          fine([behind(s * .15, chestZ + .2), behind(s * .03, chestZ + .1), behind(0, chestZ - .05)], shade, .018);
        }
        fine([behind(0, chestZ + .15), behind(0, hipZ + .18)], shade, .028);
        PS.g.restore();
      };
      if (bare) {
        // Translucent, so the lines stay darker than every skin tone.
        const shade = 'rgba(90,30,24,.45)';
        if (front) muscles(shade, shade);
        if (turned > 0) shoulderBlades(shade, c.glint);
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
      // Varro's pelt leaves his own chest showing, so its waist wrap goes over the muscles instead.
      const overMuscles = varro && spec.armor === 'pelt';
      if (worn?.belly && !overMuscles) belly(worn.belly, worn.body || '#6e5640');
      const custom = !front && worn?.back ? true
        : worn?.torso && worn.torso({ surface, spine, P, vector, lean, chestZ, hipZ, front, look, c, clipToTorso, varro, facing }) !== 'native';
      if (custom) { /* drawn by the armor */ }
      else if (varro) {
        // Bare chest, with an old scar.
        if (front) muscles(c.shade, c.deep, c.scar);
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
        PS.g.restore();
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
      if (turned > 0) {
        PS.g.save();
        PS.g.globalAlpha = turned;
        if (worn?.back) worn.back({ surface: behind, chestZ, hipZ, clipToTorso, look, c });
        else if (varro && !custom) {
          shoulderBlades(c.shade, c.glint);
          clipToTorso();
          harness(behind, chestZ, hipZ, c.leather, c.bronze);
          PS.g.restore();
        }
        PS.g.restore();
      }
      if (overMuscles) belly(worn.belly, '#6e5640');
      // The belt closes the armor over the loincloth; a gown covers it.
      if (worn?.belly && !robe) wrap(hipZ + .1, .065, varro ? c.bronze : c.leather, under);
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
    // A bare body's loincloth is already wound all the way round.
    if (!a?.bare && !robe) seatCloth(parts, r, facing, worn?.seat || [look.main, look.deep, look.trim], varro ? Infinity : depthOf(P(-.24, 0, .95)));

    parts.sort((a, b) => a.depth - b.depth);
    for (const item of parts) item.draw();
  }

  Object.assign(Painter, {
    championFigure, figure
  });
})(this);
