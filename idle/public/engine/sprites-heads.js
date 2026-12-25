// Heads: the shared body's, the quarry's and the champions' helmets and hoods.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    add, dot, CAM, unit, sub, mix, poly, stroke, px, py, shine, taper, clamp01, ink, disc, metal, fused, SIZE,
    towardCamera, hull, fine, lerp, along
  } = Painter;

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
      PS.g.beginPath();
      for (let i = 0; i < 32; i++) {
        const left = i * 11.25 - 180, right = left + 11.25, low = hairline(left), high = hairline(right);
        for (let k = 0; k < 6; k++) {
          const up = (from, n) => from + (90 - from) * n / 6;
          if (seen(left + 5.625, up((low + high) / 2, k + .5)) < -.08) continue;
          const patch = [[left, up(low, k)], [right, up(high, k)], [right, up(high, k + 1)], [left, up(low, k + 1)]]
            .map(([round, height]) => on(round, height, reach(round, height))).map(v => [px(v), py(v)]);
          // Wound one way, so patches that overlap at the edge of the head never cancel.
          if (patch.reduce((sum, [x, y], n) => sum + x * patch[(n + 1) % 4][1] - patch[(n + 1) % 4][0] * y, 0) < 0) patch.reverse();
          patch.forEach(([x, y], n) => PS.g[n ? 'lineTo' : 'moveTo'](x, y));
          PS.g.closePath();
        }
      }
      PS.g.fillStyle = color;
      PS.g.fill();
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

  Object.assign(Painter, {
    quarryPalettes, quarryHead, headgear, head, murmilloHead, archerHead, headFrame
  });
})(this);
