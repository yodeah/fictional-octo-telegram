// Smooth limbs, hands and the contour lines that follow them.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    stroke, ink, sub, clamp01, lerp, mix, ease, px, py, add
  } = Painter;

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
      S.push({ x: px(v), y: py(v), w: profile(i / n) * PS.res / 2 });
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
      PS.g.beginPath();
      S.forEach((s, i) => PS.g[i ? 'lineTo' : 'moveTo'](s.x + s.nx * s.w, s.y + s.ny * s.w));
      for (let i = n; i >= 0; i--) PS.g.lineTo(S[i].x - S[i].nx * S[i].w, S[i].y - S[i].ny * S[i].w);
      PS.g.closePath();
    };
    PS.g.lineJoin = 'round';
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * PS.fw;
    contour();
    for (const s of joints) { PS.g.moveTo(s.x + s.w, s.y); PS.g.arc(s.x, s.y, s.w, 0, Math.PI * 2); }
    PS.g.stroke();
    // Filled piece by piece: the contour and a joint circle can wind opposite ways, and as one path
    // they would cancel into a hole with the ink showing.
    PS.g.fillStyle = color;
    contour();
    PS.g.fill();
    for (const s of joints) {
      PS.g.beginPath();
      PS.g.arc(s.x, s.y, s.w, 0, Math.PI * 2);
      PS.g.fill();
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
    PS.g.beginPath();
    for (let i = 0; i <= S.n; i++) PS.g[i ? 'lineTo' : 'moveTo'](S[i].x + S[i].nx * S[i].w * away * .1, S[i].y + S[i].ny * S[i].w * away * .1);
    for (let i = S.n; i >= 0; i--) PS.g.lineTo(S[i].x + S[i].nx * S[i].w * away * .96, S[i].y + S[i].ny * S[i].w * away * .96);
    PS.g.closePath();
    PS.g.fillStyle = shadow;
    PS.g.fill();
    PS.g.strokeStyle = light;
    PS.g.lineWidth = PS.res * .018;
    PS.g.lineCap = 'round';
    PS.g.beginPath();
    for (let i = 1; i < S.n; i++) PS.g[i > 1 ? 'lineTo' : 'moveTo'](S[i].x - S[i].nx * S[i].w * away * .55, S[i].y - S[i].ny * S[i].w * away * .55);
    PS.g.stroke();
    return away;
  }

  // A strip of the limb between t0 and t1, a little wider than the skin, for armor and cloth. With
  // bow, both ends curve toward the hand like rings seen on a round arm.
  function limbBand(S, t0, t1, scale, color, line, bow = 0) {
    const i0 = Math.max(0, Math.round(t0 * S.n)), i1 = Math.min(S.n, Math.max(i0 + 1, Math.round(t1 * S.n)));
    const edge = (s, side) => [s.x + s.nx * s.w * scale * side, s.y + s.ny * s.w * scale * side];
    const bulge = s => [s.x + s.ny * s.w * bow * 2, s.y - s.nx * s.w * bow * 2];
    PS.g.beginPath();
    for (let i = i0; i <= i1; i++) PS.g[i === i0 ? 'moveTo' : 'lineTo'](...edge(S[i], 1));
    if (bow) PS.g.quadraticCurveTo(...bulge(S[i1]), ...edge(S[i1], -1));
    for (let i = i1; i >= i0; i--) PS.g.lineTo(...edge(S[i], -1));
    if (bow) PS.g.quadraticCurveTo(...bulge(S[i0]), ...edge(S[i0], 1));
    PS.g.closePath();
    PS.g.fillStyle = color;
    PS.g.fill();
    if (!line) return;
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * line;
    PS.g.stroke();
  }

  // A line along the limb at a fraction of its half-width (side), or, when t0 = t1, straight across
  // it at that station (span is how far across, as a fraction of the half-width).
  function limbLine(S, t0, t1, side, color, width, span = 1, crossWidth = .014, bow = 0) {
    PS.g.strokeStyle = color;
    PS.g.lineCap = 'round';
    PS.g.beginPath();
    if (t0 === t1) {
      const s = sampleAt(S, t0);
      PS.g.lineWidth = PS.res * crossWidth;
      PS.g.moveTo(s.x + s.nx * s.w * span, s.y + s.ny * s.w * span);
      PS.g.quadraticCurveTo(s.x + s.ny * s.w * bow * 2, s.y - s.nx * s.w * bow * 2, s.x - s.nx * s.w * span, s.y - s.ny * s.w * span);
    } else {
      PS.g.lineWidth = PS.res * width;
      const i0 = Math.round(t0 * S.n), i1 = Math.round(t1 * S.n);
      for (let i = i0; i <= i1; i++) PS.g[i === i0 ? 'moveTo' : 'lineTo'](S[i].x + S[i].nx * S[i].w * side, S[i].y + S[i].ny * S[i].w * side);
    }
    PS.g.stroke();
  }

  // A shell over the top of the arm: rounded over the deltoid, following the arm down to t1 and
  // ending in an edge that bows toward the hand. For pauldrons and shoulder plates.
  function limbShell(S, t1, top, bottom, color, line = .014) {
    const i1 = Math.max(1, Math.min(S.n, Math.round(t1 * S.n)));
    const s0 = S[0], e = S[i1];
    const at = (i, side) => { const k = mix(top, bottom, i / i1); return [S[i].x + S[i].nx * S[i].w * k * side, S[i].y + S[i].ny * S[i].w * k * side]; };
    PS.g.beginPath();
    PS.g.moveTo(...at(i1, 1));
    for (let i = i1 - 1; i >= 0; i--) PS.g.lineTo(...at(i, 1));
    const a0 = Math.atan2(s0.ny, s0.nx);
    PS.g.arc(s0.x, s0.y, s0.w * top, a0, a0 + Math.PI);
    for (let i = 1; i <= i1; i++) PS.g.lineTo(...at(i, -1));
    PS.g.quadraticCurveTo(e.x + e.ny * e.w * bottom * .7, e.y - e.nx * e.w * bottom * .7, ...at(i1, 1));
    PS.g.closePath();
    PS.g.fillStyle = color;
    PS.g.fill();
    if (!line) return;
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * line;
    PS.g.lineJoin = 'round';
    PS.g.stroke();
  }

  function limbDot(S, t, r, color) {
    const s = sampleAt(S, t);
    PS.g.beginPath();
    PS.g.arc(s.x, s.y, r * PS.res, 0, Math.PI * 2);
    PS.g.fillStyle = color;
    PS.g.fill();
  }

  // A free hand held open: the palm, four fingers a little apart and the thumb out to the side.
  function openHand(wrist, hand, left, color, shade) {
    const wx = px(wrist), wy = py(wrist);
    let dx = px(hand) - wx, dy = py(hand) - wy;
    const l = Math.hypot(dx, dy);
    if (l < PS.res * .03) { dx = 0; dy = -1; } else { dx /= l; dy /= l; }
    const side = left ? -1 : 1;
    const at = (a, b) => [wx + (dx * a - dy * b * side) * PS.res, wy + (dy * a + dx * b * side) * PS.res];
    const shape = [[-.02, -.06], [.08, -.085], [.21, -.11], [.235, -.082], [.15, -.05], [.255, -.052], [.262, -.018], [.16, -.012],
      [.265, .016], [.255, .048], [.155, .036], [.22, .086], [.195, .108], [.1, .074], [.09, .09], [.13, .15], [.1, .167], [.02, .09], [-.02, .05]];
    PS.g.beginPath();
    shape.forEach((point, i) => PS.g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    PS.g.closePath();
    PS.g.lineJoin = 'round';
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * .03;
    PS.g.stroke();
    PS.g.fillStyle = color;
    PS.g.fill();
    PS.g.strokeStyle = shade;
    PS.g.lineWidth = PS.res * .012;
    PS.g.lineCap = 'round';
    PS.g.beginPath(); PS.g.moveTo(...at(.04, .06)); PS.g.lineTo(...at(.12, -.02)); PS.g.stroke();
  }

  // A closed fist past the wrist: squared back of the hand, a row of four knuckles, finger
  // creases and the thumb folded across.
  function fist(wrist, hand, left, color, c) {
    const wx = px(wrist), wy = py(wrist), hx = px(hand), hy = py(hand);
    let dx = hx - wx, dy = hy - wy;
    const l = Math.hypot(dx, dy);
    if (l < .5) { dx = 0; dy = 1; } else { dx /= l; dy /= l; }
    const k = PS.res, side = left ? -1 : 1;
    const at = (a, b) => [wx + (dx * a - dy * b * side) * k, wy + (dy * a + dx * b * side) * k];
    const shape = [[-.02, -.06], [.05, -.078], [.13, -.08], [.18, -.066], [.205, -.03], [.21, .01], [.2, .05], [.16, .074], [.08, .08], [.01, .07], [-.02, .05]];
    PS.g.beginPath();
    shape.forEach((point, i) => PS.g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    PS.g.closePath();
    PS.g.lineJoin = 'round';
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * .03;
    PS.g.stroke();
    PS.g.fillStyle = color;
    PS.g.fill();
    // Knuckles and finger creases.
    PS.g.strokeStyle = c.shade;
    PS.g.lineWidth = PS.res * .01;
    PS.g.lineCap = 'round';
    for (const b of [-.045, -.012, .02, .05]) {
      PS.g.beginPath();
      PS.g.arc(...at(.165, b), PS.res * .018, 0, Math.PI * 2);
      PS.g.stroke();
    }
    for (const b of [-.028, .004, .036]) {
      PS.g.beginPath(); PS.g.moveTo(...at(.17, b)); PS.g.lineTo(...at(.205, b)); PS.g.stroke();
    }
    // The thumb, folded over the front of the fingers.
    PS.g.beginPath();
    const thumb = [[.04, -.07], [.1, -.1], [.16, -.088], [.17, -.06], [.1, -.058]];
    thumb.forEach((point, i) => PS.g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    PS.g.closePath();
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * .02;
    PS.g.stroke();
    PS.g.fillStyle = color;
    PS.g.fill();
    PS.g.strokeStyle = 'rgba(255,230,200,.35)';
    PS.g.lineWidth = PS.res * .012;
    PS.g.beginPath(); PS.g.moveTo(...at(.03, -.04)); PS.g.lineTo(...at(.15, -.05)); PS.g.stroke();
  }

  // The fingers wrapped round a grip, drawn over the weapon so the hand visibly holds it.
  function gripWrap(hand, axis, color, c) {
    const hx = px(hand), hy = py(hand);
    let ax = px(add(hand, axis)) - hx, ay = py(add(hand, axis)) - hy;
    const l = Math.hypot(ax, ay);
    if (l < 1) return;
    ax /= l; ay /= l;
    const at = (a, b) => [hx + (ax * a - ay * b) * PS.res, hy + (ay * a + ax * b) * PS.res];
    PS.g.beginPath();
    const corners = [[-.075, -.05], [.075, -.05], [.085, 0], [.075, .055], [-.075, .055], [-.085, 0]];
    corners.forEach((point, i) => PS.g[i ? 'lineTo' : 'moveTo'](...at(...point)));
    PS.g.closePath();
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * .022;
    PS.g.lineJoin = 'round';
    PS.g.stroke();
    PS.g.fillStyle = color;
    PS.g.fill();
    PS.g.strokeStyle = c.shade;
    PS.g.lineWidth = PS.res * .01;
    for (const a of [-.037, 0, .037]) { PS.g.beginPath(); PS.g.moveTo(...at(a, -.045)); PS.g.lineTo(...at(a, .05)); PS.g.stroke(); }
  }

  Object.assign(Painter, {
    fine, openHand, limbSamples, armProfile, shadowSide, limbShell, limbLine, limbBand, limbDot, inked, drawLimb,
    fist, limbShade, gripWrap, along, curve
  });
})(this);
