// What the other hand holds: shields and the codex.
(function (root) {
  const Painter = root.HadesPaint;
  const {
    add, poly, fine, champ, Z, K, px, py, shields, mix, disc, metal, stroke, ink, taper, SIZE
  } = Painter;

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
      const i = profile.findIndex(([inner], k) => k > 0 && rho >= inner);
      const [outer, low] = profile[i - 1], [inner, high] = profile[i];
      return mix(low, high, Math.min(1, (outer - rho) / (outer - inner)));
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

  Object.assign(Painter, {
    offhand, towardCamera, hull
  });
})(this);
