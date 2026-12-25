// The stands and the dead who fill them.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const { K, noise, bounds, blob, shapeAt, mix, ellipsePath, makeCanvas, hazeFill, clamp } = D;

  // ---- The stands ----
  // Four stone tiers curve round the far side of the ring, and the dead fill them. The stone is painted
  // into the floor layer. The people are two images, calm or cheering, that move out of step: the
  // stairways cut the crowd into blocks, and every other block moves together. Catacomb rooms are
  // underground and have neither.
  // end: where the tiers stop on each side. top and bottom: the slice the two images cover.
  const STANDS = { rows: 4, end: 11.9, top: -8.8, bottom: -1 };
  // Stairways, as parts of a tier's half width, so they fan out from the ring.
  const AISLES = [-.78, -.5, -.17, .17, .5, .78];
  // Half width and depth of the lip of tier k: 0 is the front wall, STANDS.rows the wall behind the last.
  const tier = k => [S.arena.a + 2 + k * .9, (S.arena.b + .75) * K + .5 + k * .6];
  const lipAt = (k, x) => { const [rx, ry] = tier(k); return -ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); };

  function paintStands(g) {
    const P = D.theme().crowd, { rows, end } = STANDS, r = noise(661);
    const curve = (rx, ry, color, wide, down = 0) => {
      g.beginPath();
      g.ellipse(0, down, rx, ry, 0, Math.PI, Math.PI * 2);
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.stroke();
    };
    g.save();
    g.beginPath();
    g.rect(-end, bounds.y, end * 2, .4 - bounds.y);
    g.clip();
    // The shadow the front wall throws on the water.
    curve(tier(0)[0] - .7, tier(0)[1] - .7, 'rgba(0,0,0,.32)', .5, .25);
    for (let k = rows; k >= 0; k--) {
      const [rx, ry] = tier(k), [ix, iy] = k ? tier(k - 1) : [rx - .7, ry - .7];
      // The riser: lit under its lip, in shadow where it meets the tier below; paler the farther it is.
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
      g.ellipse(0, 0, ix, iy, 0, Math.PI * 2, Math.PI, true);
      g.closePath();
      g.save();
      g.scale(1, ry / rx);
      const face = g.createRadialGradient(0, 0, ix, 0, 0, rx);
      face.addColorStop(0, P.foot);
      face.addColorStop(1, P.face);
      g.fillStyle = face;
      g.fill();
      g.fillStyle = `rgba(${P.haze},${k * .07})`;
      g.fill();
      g.restore();
      // Masonry joints and a few worn patches.
      g.strokeStyle = P.joint;
      g.lineWidth = .04;
      for (let a = Math.PI + r() * .05; a < Math.PI * 2; a += (.8 + r() * .7) / rx) {
        const c = Math.cos(a), sn = Math.sin(a);
        g.beginPath();
        g.moveTo(c * ix, sn * iy);
        g.lineTo(c * rx, sn * ry);
        g.stroke();
        if (r() < .2) blob(g, c * (rx + ix) / 2 + r() * .4, sn * (ry + iy) / 2, .07 + r() * .12, P.joint);
      }
      // Low arched doors in the front wall.
      if (!k) for (let a = Math.PI + .06; a < Math.PI * 2; a += 1.5 / rx) {
        const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
        shapeAt(g, [[x - .18, y + .66], [x - .18, y + .32], [x, y + .17], [x + .18, y + .32], [x + .18, y + .66]], P.shade, 0);
      }
      curve(rx, ry, P.shade, .07, .09);
      curve(rx, ry, P.lip, .085);
      if (!k) continue;
      for (const at of AISLES) {
        const x0 = at * ix, y0 = lipAt(k - 1, x0), x1 = at * rx, y1 = lipAt(k, x1);
        shapeAt(g, [[x0 - .3, y0], [x0 + .3, y0], [x1 + .27, y1], [x1 - .27, y1]], P.shade, 0);
        for (const t of [.33, .66]) {
          g.beginPath();
          g.moveTo(mix(x0, x1, t) - .25, mix(y0, y1, t));
          g.lineTo(mix(x0, x1, t) + .25, mix(y0, y1, t));
          g.strokeStyle = P.step;
          g.lineWidth = .05;
          g.stroke();
        }
      }
    }
    g.restore();
    // Each side ends in a stepped wall that closes every tier.
    for (const side of [-1, 1]) {
      const top = lipAt(rows, end) - .3, base = lipAt(0, end) + .95;
      const at = (dx, y) => [side * (end + dx), y];
      g.fillStyle = 'rgba(0,0,0,.35)';
      ellipsePath(g, side * (end + .1), base, .85, .22);
      g.fill();
      const steps = [...Array(rows).keys()].reverse().flatMap(k => {
        const out = .1 + (rows - 1 - k) * .13, y = lipAt(k, end);
        return [at(out, y), at(out + .13, y)];
      });
      const stoneFill = g.createLinearGradient(0, top, 0, base);
      stoneFill.addColorStop(0, P.face);
      stoneFill.addColorStop(1, P.foot);
      shapeAt(g, [at(-.45, top), at(.1, top), ...steps, at(.1 + rows * .13, base), at(-.45, base)], stoneFill, 0);
      for (let k = 0; k <= rows; k++) {
        const y = k < rows ? lipAt(k, end) : top, out = .16 + (rows - k) * .13 - (k < rows ? 0 : .06);
        shapeAt(g, [at(-.52, y - .06), at(out, y - .06), at(out, y + .06), at(-.52, y + .06)], P.lip, 0);
      }
      shapeAt(g, [at(-.34, top - .06), at(-.17, top - .55), at(0, top - .06)], P.face, 0);
      blob(g, side * (end - .17), top - .6, .11, P.finial);
      shapeAt(g, [at(-.22, top + .75), at(-.22, top + .4), at(-.14, top + .3), at(-.06, top + .4), at(-.06, top + .75)], P.finial, 0);
    }
  }

  // One of the dead, seen from behind the ring: a dark shape with a thin light along its top.
  function spectator(g, p, cheer, color, rim) {
    const { x, y, s, turn, kind } = p, h = .92 * s;
    const arms = cheer ? (p.arm < .45 ? [-1, 1] : p.arm < .72 ? [p.side] : []) : p.arm < .05 ? [p.side] : [];
    for (const [lift, fill] of [[.05, rim], [0, color]]) {
      g.save();
      g.translate(x, y - lift);
      g.fillStyle = g.strokeStyle = fill;
      g.beginPath();
      g.moveTo(-.22 * s, .25);
      g.quadraticCurveTo(-.27 * s, -h * .56, -.09 * s, -h * .63);
      g.lineTo(.09 * s, -h * .63);
      g.quadraticCurveTo(.27 * s, -h * .56, .22 * s, .25);
      g.fill();
      if (kind < .32) {
        g.beginPath();
        g.moveTo(-.18 * s, -h * .58);
        g.quadraticCurveTo(-.17 * s, -h * .98, turn, -h * 1.04);
        g.quadraticCurveTo(.17 * s, -h * .98, .18 * s, -h * .58);
        g.fill();
      } else blob(g, turn, -h * .8, .13 * s, fill);
      // A crested helmet here and there among the bare heads.
      if (kind > .87) {
        g.lineWidth = .08 * s;
        g.beginPath();
        g.arc(turn, -h * .82, .18 * s, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
      g.lineWidth = .085 * s;
      for (const d of arms) {
        g.beginPath();
        g.moveTo(d * .17 * s, -h * .48);
        g.lineTo(d * .31 * s, -h * .76);
        g.lineTo(d * .25 * s, -h * 1.1);
        g.stroke();
        blob(g, d * .25 * s, -h * 1.12, .055 * s, fill);
      }
      g.restore();
    }
  }

  // The audience, painted calm and cheering: two images each.
  function paintShades(res) {
    // Safari is slow to reclaim canvases, so give their memory back at once.
    for (const c of S.shadeArt?.flat() ?? []) c.width = c.height = 0;
    S.shadeArt = null;
    if (S.dress) return;
    const P = D.theme().crowd, { rows, end, top, bottom } = STANDS, scale = Math.min(res * .75, 64);
    const r = noise(977), seats = [];
    for (let k = 0; k < rows; k++) {
      const [rx, ry] = tier(k);
      for (let a = Math.PI + .02; a < Math.PI * 2 - .02; a += (.43 + r() * .15) / Math.hypot(Math.sin(a) * rx, Math.cos(a) * ry)) {
        const x = Math.cos(a) * rx;
        if (Math.abs(x) > end - .75 || AISLES.some(at => Math.abs(x - at * rx) < .38) || r() < .09) continue;
        seats.push({ x, y: Math.sin(a) * ry + r() * .07, k, block: AISLES.filter(at => x > at * rx).length % 2,
          s: .85 + r() * .3, kind: r(), turn: (r() - .5) * .07, arm: r(), side: r() < .5 ? -1 : 1 });
      }
    }
    S.shadeArt = [false, true].map(cheer => [0, 1].map(block => {
      const c = makeCanvas(end * 2 * scale, (bottom - top) * scale), g = c.getContext('2d');
      g.setTransform(scale, 0, 0, scale, end * scale, -top * scale);
      g.lineCap = g.lineJoin = 'round';
      for (let k = rows - 1; k >= 0; k--) {
        for (const p of seats) if (p.k === k && p.block === block) spectator(g, p, cheer, P.rows[k], P.rim);
        // This tier's wall hides what hangs below its lip: their feet.
        const [rx, ry] = tier(k);
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = '#000';
        ellipsePath(g, 0, 0, rx + .02, ry + .03);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      // The same haze as the stone they sit on, painted on the people alone.
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = hazeFill(g);
      g.fillRect(-end, top, end * 2, bottom - top);
      return c;
    }));
  }

  // How far the crowd leans over the ring: all the way while someone still standing is near death.
  // fallenSeen and cheerUntil: how many the crowd has seen fall, and when it stops cheering the last.
  let lean = 0, leanAt = 0, fallenSeen = 0, cheerUntil = 0;
  function drawCrowd(duel) {
    if (!S.shadeArt) return;
    const low = duel.winner === null && duel.fighters.some(f => !f.dead && f.hp < f.maxHP * .3);
    lean = mix(lean, low ? 1 : 0, clamp((S.clock - leanAt) * 2.5, 0, 1));
    leanAt = S.clock;
    // A kill brings them up with their arms raised. The blows that follow it in a team bout cap the
    // excitement again, so the cheer keeps its own time.
    const down = duel.fighters.filter(f => f.dead).length;
    if (down !== fallenSeen) cheerUntil = down > fallenSeen ? S.clock + 3 : 0;
    fallenSeen = down;
    const cheer = S.clock < cheerUntil || S.excitement > .9, keen = clamp(S.excitement, 0, 1);
    const { end, top, bottom } = STANDS;
    S.shadeArt[cheer ? 1 : 0].forEach((art, i) => {
      const sway = Math.sin(S.clock * .9 + i * 2.6) * .035 * (1 - lean);
      const breathe = Math.sin(S.clock * 1.7 + i * 3.1) * .022 * (1 - lean);
      const hop = Math.abs(Math.sin(S.clock * (cheer ? 8 : 6) + i * 1.57)) * (cheer ? .16 : keen * .05);
      S.ctx.drawImage(art, (sway - end) * S.unit, (top + breathe - hop + lean * .1) * S.unit, end * 2 * S.unit, (bottom - top) * S.unit);
    });
  }

  Object.assign(D, { paintStands, paintShades, drawCrowd });
})(this);
