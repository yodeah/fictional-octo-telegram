// The shade's own face and hair, and everything it can wear on its head.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    disc, poly, fused, fine, shine, stroke, taper, metal, add, ink, headFrame, kept
  } = Painter;

  // The wider hat rack, drawn by hat(). Each gets the head frame: at(forward, right, up) from the
  // head's centre (radius about .2), front when the face shows, ring(n, angle => point).
  const hIron = '#8497a8', hIronDeep = '#4e5c68', hIronLight = '#c3d2dc', hBronze = '#cf963c', hBronzeDeep = '#7d5020', hBronzeLight = '#ffd88a';
  const bowl = (at, color, r = .215, z = .09) => disc(at(-.03, 0, z), r, color);
  const brimRing = (at, ring, rx, ry, z, color, back = 0, line = true) =>
    poly(ring(22, a => at(Math.cos(a) * rx - .03, Math.sin(a) * ry, z - Math.max(0, -Math.cos(a)) * back)), color, line);
  const gleam = (at, color = 'rgba(255,255,255,.55)') => disc(at(-.07, -.07, .17), .09, color, false);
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
      if (!PS.masking) PS.late.push(() => { for (const sign of [-1, 1]) { stroke(wisp(sign), .11, 'rgba(180,176,184,.16)'); stroke(wisp(sign), .04, 'rgba(215,212,220,.32)'); } });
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
    // From behind, the ears stand out past the skull and the nape shows its two tendons.
    const fromBehind = seen(180, 0) > .05 && p.fall < .5, reach = fromBehind ? .217 : .17;
    if (!covered && !braided) for (const round of [-94, 94]) if (seen(round, -6) > -.05 || fromBehind) {
      taper(on(round, 1, reach), on(round, -16, reach), .064, .042, c.skin);
      stroke([on(round, 0, reach + .01), on(round + 5, -6, reach + .01), on(round, -11, reach + .01)], .012, shadow);
    }
    if (fromBehind && !covered) for (const s of [-1, 1]) stroke([on(180 - s * 30, -30, .2), add(j.head, turn(-.1, s * .045, -.29))], .02, shadow);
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
        PS.g.globalAlpha = .28;
        cap(line(52, 14, -28), skull, a.color);
        PS.g.globalAlpha = fromBehind ? .7 : 1;
        if (fromBehind) trace(Array.from({ length: 13 }, (_, i) => [105 + i * 12.5, line(52, 14, -28)(105 + i * 12.5)]), .022, a.color, skull + .004);
        PS.g.globalAlpha = 1;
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

  Object.assign(Painter, {
    hat, shadeHead
  });
})(this);
