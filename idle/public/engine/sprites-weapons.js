// Weapons of the shared bodies and the named uniques, with what the hands add to them.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    kept, add, BRACE, slack, sub, lerp, mix, SAND, weaponLength, taper, disc, stroke, ink, poly, shine,
    championGear, flatAcross, aboveSand, upOf, metal, SIZE
  } = Painter;

  // A staggered back drops low, so a strung bow on it is carried nearer level to keep its lower limb up.
  function slungBow(spec, vector, at, look) {
    const aim = vector(0, .55, .84);
    kept(() => weapon(spec.spare, add(at, aim.map(v => -v * BRACE)), aim, vector(-1, 0, 0), look,
      { draw: BRACE, charge: -1, stowed: true }, spec.spareTier, spec.spareLook));
  }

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
    const path = PS.resting ? draped(al(.28), al(1.28), .6, .23, 7) : Array.from({ length: 7 }, (_, i) => {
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
      const path = PS.resting ? draped(al(.26), al(1.26), .66, SAND, 8) : Array.from({ length: 8 }, (_, i) => {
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
      if (!PS.masking) PS.late.push(() => { stroke(curl, .09, 'rgba(200,204,216,.22)'); stroke(curl, .04, 'rgba(232,236,246,.45)'); });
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

  // The rig turns a weapon's edge or striking face toward -side, where the blow is going. These are
  // drawn with theirs on the other side, so they are turned over.
  const turned = new Set(['glaive', 'falx', 'sica', 'hammer', 'cleaver', 'bonesaw', 'headsman', 'orchard']);

  function heldWeapon(kind, hand, aim, side, look, charge, tier, model) {
    if (turned.has(model && Object.hasOwn(questGear, model) ? model : kind)) side = side.map(v => -v);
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

  Object.assign(Painter, {
    leverEnd, slungBow, slungReach, weapon
  });
})(this);
