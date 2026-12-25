// The champions' own weapons.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    cross, CAM, add, taper, disc, poly, fine, upOf, BRACE, bowAxes, CANT, sub, clamp01, FULL_DRAW, stroke, ink,
    metal, SIZE, slack, lerp, SAND, mix, px, py, ARROW, shine
  } = Painter;

  // The direction across a blade that lies flat to the camera, on the same side as side: a broad
  // blade then shows its full shape instead of turning edge-on.
  function flatAcross(aim, side) {
    const s = Math.hypot(...aim) || 1, k = Math.hypot(...side) || 1;
    const F = cross(aim.map(v => v / s), CAM), n = Math.hypot(...F);
    if (PS.lying || n < .25) return side;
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
      const ball = PS.resting ? slack(top, aim, length, .2) : add(top, dir.map(v => v / size * length));
      // A little sag in the middle of the chain while it hangs slack.
      const mid = add(lerp(top, ball, .5), [0, 0, -(1 - fling) * .04]);
      if (PS.resting) mid[2] = SAND / 2;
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
      } else if (PS.resting) pouch = slack(hand, aim, R, .16);
      else if (PS.lying) pouch = add(hand, scale(A, R * .95));
      else if (c.whip > 0) pouch = add(hand, add(scale(A, R * .95), [0, 0, -R * .3 * (1 - c.whip)]));
      else pouch = add(hand, add(scale(A, R * .18 * (1 + c.raise)), [0, 0, -R * (1 - c.raise * .5)]));
      if (c.whirl >= 0 && c.raise > .5 && !PS.masking) {
        // A pale motion trail along the circle behind the pouch sells the spin.
        const a = c.whirl * Math.PI * 2 * 3, trail = [];
        for (let i = 0; i <= 12; i++) {
          const b = a - i * .32;
          trail.push(add(hand, add(add(scale(A, Math.cos(b) * R), scale(S, Math.sin(b) * R)), [0, 0, .04])));
        }
        PS.late.push(() => {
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
      const minPx = (w, px) => Math.max(w, px / PS.res);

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
      const path = points => { PS.g.beginPath(); points.forEach((v, i) => PS.g[i ? 'lineTo' : 'moveTo'](px(v), py(v))); PS.g.closePath(); };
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
        if (PS.masking) {
          PS.g.fillStyle = '#000';
          for (const limb of limbs) for (const run of limb.runs) { path(strip(run.face, run.from, run.to)); PS.g.fill(); }
          return;
        }
        // Ink under every face first, then the faces, so the strip reads as one solid piece.
        PS.g.strokeStyle = ink;
        PS.g.lineWidth = PS.res * (PS.lw + .012);
        PS.g.lineJoin = 'round';
        for (const limb of limbs) for (const run of limb.runs) { path(strip(run.face, run.from, run.to)); PS.g.stroke(); }
        for (const limb of limbs) for (const run of limb.runs) {
          const palette = colors[run.kind];
          path(strip(run.face, run.from, run.to));
          PS.g.fillStyle = palette[run.face.key];
          PS.g.fill();
          if (run.face.split && run.kind === 'limb') {
            // The laminate seen from the side: horn toward the string, sinew toward the target.
            path(strip(run.face, run.from, run.to, .1, 1));
            PS.g.fillStyle = palette.sideBack;
            PS.g.fill();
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
        if (!PS.masking) stroke(route, width, '#fff6e2');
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

  Object.assign(Painter, {
    championGear, flatAcross
  });
})(this);
