// Obstacle sprites, painted once and drawn in depth order, and the braziers.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    noise, Z, K, paintPillar, makeCanvas, look, ellipsePath, dusk, SCENE_LINE, blob, shapeAt, sx, sy,
    radial, glow, theme
  } = D;

  // ---- Obstacle art ----
  // Each obstacle is painted once into a sprite of its own and drawn in depth order with the
  // fighters. A low wall is cut into short pieces so the sort stays right along it.
  function piecesOf(o, i) {
    if (o.kind === 'pit' || o.kind === 'pool') return [];
    if (o.kind === 'column') {
      const r = noise(31 + i * 17), whole = !!o.whole, tall = whole ? 2.5 : 1.05 + r() * .7, base = o.r * 1.14;
      return [{ x: o.x, y: o.y, left: -base - .4, top: -tall * Z - (whole ? 1.2 : .6), w: base * 2.9 + .9, h: tall * Z + base * K + (whole ? 1.6 : 1),
        depth: o.y + .1, tall: true, x0: o.x, x1: o.x, paint: g => paintColumn(g, o, tall, whole, r), live: whole ? strength => sacredFlame(o, tall, strength) : null }];
    }
    if (o.kind === 'hearth') {
      const L = o.x2 - o.x, R = o.r;
      return [{ x: o.x, y: o.y, left: -R - .4, top: -R * K - .8 - 1.1, w: L + R * 2 + .8, h: R * K * 2 + 2.3, depth: o.y + .2, tall: true,
        x0: o.x, x1: o.x2, paint: g => paintHearth(g, o, noise(61 + i)), live: () => hearthFire(o) }];
    }
    if (o.kind === 'balustrade') return balustradePieces(o);
    return [{ x: o.x, y: o.y, left: -1.5, top: -2.5, w: 3, h: 3.4, depth: o.y + .2, tall: true, x0: o.x, x1: o.x, paint: g => paintPillar(g, o.r) }];
  }

  // Stone borrowed from another arena takes this one's color.
  const STONE_TINT = {
    temple: { balustrade: 'rgba(20,80,86,.62)', column: 'rgba(20,80,86,.5)' },
    forge: { plinth: 'rgba(62,52,60,.66)', column: 'rgba(62,52,60,.6)', balustrade: 'rgba(66,54,60,.66)' },
    garden: { plinth: 'rgba(235,226,196,.55)', column: 'rgba(150,126,86,.24)', balustrade: 'rgba(150,126,86,.24)' }
  };

  function paintObstacles(res) {
    const art = [];
    S.arena.obstacles.forEach((o, i) => {
      for (const piece of piecesOf(o, i)) {
        piece.canvas = makeCanvas(piece.w * res, piece.h * res);
        const g = piece.canvas.getContext('2d');
        g.setTransform(res, 0, 0, res, -piece.left * res, -piece.top * res);
        piece.paint(g);
        const tint = o.kind === 'plinth' || o.kind === 'column' || o.kind === 'balustrade' ? STONE_TINT[look()]?.[o.kind] : null;
        if (tint) {
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = tint;
          g.fillRect(piece.left, piece.top, piece.w, piece.h);
          g.globalCompositeOperation = 'source-over';
        }
        art.push(piece);
      }
    });
    return art;
  }

  // A marble column on a round base, lit from the left: whole with a capital and a fire bowl, or
  // snapped off with a rough break, ivy and moss.
  function paintColumn(g, o, tall, whole, r) {
    const base = o.r * 1.14, R = o.r * .84, h = tall * Z;
    g.fillStyle = 'rgba(30,40,20,.32)';
    ellipsePath(g, base * .5, .06, base * 1.7, base * K * 1.15);
    g.fill();
    const drum = (radius, from, to, light, mid, dark) => {
      const fill = g.createLinearGradient(-radius, 0, radius, 0);
      fill.addColorStop(0, light);
      fill.addColorStop(.45, mid);
      fill.addColorStop(1, dark);
      g.beginPath();
      g.ellipse(0, -from, radius, radius * K, 0, 0, Math.PI);
      g.ellipse(0, -to, radius, radius * K, 0, Math.PI, 0, true);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .05 * SCENE_LINE;
      g.stroke();
    };
    const lid = (radius, z, color) => {
      ellipsePath(g, 0, -z, radius, radius * K);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .04 * SCENE_LINE;
      g.stroke();
    };
    drum(base, 0, .2, '#f4eedc', '#d6cdb4', '#8e8774');
    lid(base, .2, '#ebe4cf');
    drum(base * .92, .2, .3, '#e9c56a', '#c49a46', '#7c5a26');
    lid(base * .92, .3, '#dcb560');
    drum(R, .3, h, '#f7f1df', '#d8cfb6', '#8f8874');
    // Fluting follows the curve of the shaft.
    for (let k = 1; k < 8; k++) {
      const a = k / 8 * Math.PI, x = -Math.cos(a) * R, bow = Math.sin(a) * R * K;
      g.strokeStyle = k < 4 ? 'rgba(255,255,245,.5)' : 'rgba(80,72,56,.3)';
      g.lineWidth = .03;
      g.beginPath();
      g.moveTo(x, -.32 + bow);
      g.lineTo(x, -h + bow + (whole ? 0 : .2));
      g.stroke();
    }
    for (let k = 0; k < 7; k++) blob(g, (r() - .5) * base * 2, (r() - .2) * base * K * .8, .06 + r() * .08, `rgba(${80 + r() * 30},${120 + r() * 30},60,.6)`);
    if (whole) {
      drum(R * 1.12, h, h + .12, '#f0d888', '#caa24c', '#7a5826');
      shapeAt(g, [[-R * 1.5, -h - .12], [R * 1.5, -h - .12], [R * 1.5, -h - .3], [-R * 1.5, -h - .3]], '#efe8d4', .04);
      for (const side of [-1, 1]) {
        blob(g, side * R * 1.45, -h - .2, .13, dusk());
        blob(g, side * R * 1.45, -h - .2, .1, '#e8e0c8');
        blob(g, side * R * 1.45, -h - .2, .045, '#b4a888');
      }
      shapeAt(g, [[-R * 1.25, -h - .3], [R * 1.25, -h - .3], [R * 1.25, -h - .42], [-R * 1.25, -h - .42]], '#f7f2e4', .04);
      // A bronze bowl on top for the sacred flame.
      shapeAt(g, [[-.32, -h - .42], [.32, -h - .42], [.24, -h - .6], [-.24, -h - .6]], '#a8883e', .04);
      shapeAt(g, [[-.4, -h - .6], [.4, -h - .6], [.34, -h - .68], [-.34, -h - .68]], '#e8c46a', .04);
      return;
    }
    // A rough break: a jagged rim around a pale cross-section, then a crack and some ivy.
    const rim = Array.from({ length: 18 }, (_, k) => {
      const a = k / 18 * Math.PI * 2, far = Math.sin(a) < 0;
      return [Math.cos(a) * R, -h + Math.sin(a) * R * K - (far ? .05 + r() * .3 : r() * .1)];
    });
    shapeAt(g, rim, '#f1ead6', .045);
    shapeAt(g, rim.map(([x, y]) => [x * .55 - .03, (y + h) * .55 - h - .04]), 'rgba(170,160,130,.35)', 0);
    g.strokeStyle = 'rgba(70,62,46,.7)';
    g.lineWidth = .03;
    g.beginPath();
    g.moveTo(-R * .3, -h + .05);
    g.lineTo(-R * .1, -h * .7);
    g.lineTo(-R * .35, -h * .45);
    g.stroke();
    if (r() < .7) {
      g.strokeStyle = '#4f7a3a';
      g.lineWidth = .035;
      g.beginPath();
      for (let k = 0; k <= 10; k++) {
        const z = .3 + k / 10 * (h - .4), x = Math.sin(k * .9 + r()) * R * .8;
        g[k ? 'lineTo' : 'moveTo'](x, -z + Math.cos(k * .9) * R * K * .5);
        if (k % 2) blob(g, x + .05, -z, .06, '#6fa04a');
      }
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const cx = base * (1.1 + r() * .5) * (k ? 1 : -1), cy = base * K * (.4 + r() * .4);
      shapeAt(g, [[cx - .12, cy], [cx - .06, cy - .1], [cx + .1, cy - .08], [cx + .13, cy]], '#e4dcc6', .03);
    }
  }

  // The whole column's bowl burns with the same solid fire as the braziers beside it.
  function sacredFlame(o, tall, strength) {
    S.ctx.save();
    S.ctx.globalAlpha *= strength;
    flames(sx(o.x), sy(o.y, tall) - .68 * S.unit, S.unit * .7, o.x, '255,140,40', '212,70,18', '255,160,34');
    S.ctx.restore();
  }

  // A long brick forge hearth with three fire mouths, iron straps, a bed of coals on top and an
  // anvil at one end. Drawn for walls that run east to west.
  function paintHearth(g, o, r) {
    const R = o.r, L = o.x2 - o.x, x0 = -R, x1 = L + R, near = R * K, far = -R * K, hz = .8;
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(x0 + .14, near - .04, x1 - x0, .24);
    shapeAt(g, [[x0, near], [x1, near], [x1, near - hz], [x0, near - hz]], '#3e1e18', .06);
    g.save();
    g.beginPath();
    g.rect(x0, near - hz, x1 - x0, hz);
    g.clip();
    for (let y = near, row = 0; y > near - hz; y -= .14, row++) {
      for (let x = x0 - (row % 2) * .17; x < x1; x += .34) {
        g.fillStyle = `hsl(${6 + r() * 12}, ${34 + r() * 16}%, ${16 + r() * 10}%)`;
        g.fillRect(x + .015, y - .125, .31, .11);
      }
    }
    const heat = g.createLinearGradient(0, near, 0, near - hz);
    heat.addColorStop(0, 'rgba(255,110,40,.25)');
    heat.addColorStop(1, 'rgba(255,110,40,0)');
    g.fillStyle = heat;
    g.fillRect(x0, near - hz, x1 - x0, hz);
    g.restore();
    for (const mx of [L / 2 - L * .32, L / 2, L / 2 + L * .32]) {
      const mouth = [[mx - .25, near - .05], [mx - .25, near - .34], [mx, near - .5], [mx + .25, near - .34], [mx + .25, near - .05]];
      shapeAt(g, mouth, '#160504', .05);
      g.save();
      g.beginPath();
      mouth.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y));
      g.clip();
      radial(g, mx, near - .14, .42, [[0, 'rgba(255,196,104,.9)'], [.4, 'rgba(226,104,34,.65)'], [1, 'rgba(255,80,20,0)']]);
      for (let k = 0; k < 5; k++) blob(g, mx + (r() - .5) * .4, near - .08 - r() * .06, .05 + r() * .04, r() < .5 ? '#ffd36a' : '#7a200c');
      g.restore();
    }
    for (const x of [x0 + .1, L / 2 - L * .16, L / 2 + L * .16, x1 - .1]) {
      shapeAt(g, [[x - .05, near], [x + .05, near], [x + .05, near - hz], [x - .05, near - hz]], '#2c2f36', .03);
      for (const y of [near - .12, near - hz + .12]) blob(g, x, y, .025, '#9aa0a8');
    }
    shapeAt(g, [[x0 - .05, near - hz], [x1 + .05, near - hz], [x1 + .05, far - hz], [x0 - .05, far - hz]], '#5a4840', .06);
    g.fillStyle = 'rgba(255,190,140,.4)';
    g.fillRect(x0, near - hz - .05, x1 - x0, .04);
    shapeAt(g, [[x0 + .2, near - hz - .07], [x1 - .2, near - hz - .07], [x1 - .2, far - hz + .07], [x0 + .2, far - hz + .07]], '#1e0805', .03);
    for (let k = 0; k < 90; k++) {
      const x = x0 + .26 + r() * (x1 - x0 - .52), y = far - hz + .1 + r() * (near - far - .2), heatLevel = r();
      blob(g, x, y, .03 + r() * .04, heatLevel < .45 ? '#3a120a' : heatLevel < .8 ? '#9a2a0c' : heatLevel < .95 ? '#ff7a2a' : '#ffd36a');
    }
    // The anvil: foot, waist and a face with a horn pointing to the middle of the hearth.
    const side = o.y < 0 ? 1 : -1, ax = side > 0 ? x1 - .6 : x0 + .6, ay = (near + far) / 2 - hz - .04;
    const at = list => list.map(([dx, dy]) => [ax + dx * side, ay - dy]);
    shapeAt(g, at([[-.3, 0], [.3, 0], [.2, .12], [.1, .14], [.1, .34], [.36, .38], [.36, .5], [-.3, .5], [-.62, .44], [-.3, .38], [-.1, .34], [-.1, .14], [-.2, .12]]), '#3c424c', .045);
    shapeAt(g, at([[-.3, .46], [.36, .46], [.36, .5], [-.3, .5]]), '#a8b0ba', 0);
  }

  function hearthFire(o) {
    const L = o.x2 - o.x, y = sy(o.y) + (o.r * K - .2) * S.unit;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    [L / 2 - L * .32, L / 2, L / 2 + L * .32].forEach((mx, k) => {
      const flicker = .18 + Math.sin(S.clock * (9 + k) + k * 2) * .05 + Math.sin(S.clock * 23 + k) * .03;
      glow(sx(o.x + mx), y, S.unit * .55, '255,140,50', flicker);
    });
    const top = sy(o.y) - .8 * S.unit;
    glow(sx(o.x + L / 2), top, S.unit * L * .5, '255,90,30', .12 + Math.sin(S.clock * 3.1 + o.y) * .04);
    for (let i = 0; i < 4; i++) {
      const rise = (S.clock * .8 + i * .25 + o.y) % 1, x = o.x - o.r + .3 + ((i * .37 + Math.floor(S.clock * .8 + i * .25) * .61) % 1) * (L + o.r * 2 - .6);
      glow(sx(x) + Math.sin(rise * 9 + i) * S.unit * .1, top - rise * S.unit * 1.2, S.unit * .07, '255,200,110', 1 - rise);
    }
    S.ctx.restore();
  }

  // A low marble balustrade cut into pieces about 0.6 long: a base plinth, vase balusters, a hand
  // rail and square posts with gold finials at the ends.
  function balustradePieces(o) {
    const dx = o.x2 - o.x, dy = o.y2 - o.y, len = Math.hypot(dx, dy);
    const count = Math.max(1, Math.round(len / .6));
    let nx = -dy / len, ny = dx / len;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const pieces = [];
    for (let k = 0; k < count; k++) {
      const t0 = k / count, t1 = (k + 1) / count, ax = o.x + dx * t0, ay = o.y + dy * t0;
      const at = (t, off, z) => [o.x + dx * t + nx * off - ax, (o.y + dy * t + ny * off - ay) * K - z * Z];
      const ends = .3 / len;
      const corners = [at(t0 - ends, -o.r - .3, 1.1), at(t1 + ends, -o.r - .3, 1.1), at(t0 - ends, o.r + .3, 0), at(t1 + ends, o.r + .3, 0)];
      const left = Math.min(...corners.map(p => p[0])) - .2, right = Math.max(...corners.map(p => p[0])) + .2;
      const top = Math.min(...corners.map(p => p[1])) - .2, bottom = Math.max(...corners.map(p => p[1])) + .2;
      pieces.push({ x: ax, y: ay, left, top, w: right - left, h: bottom - top, depth: o.y + dy * (t0 + t1) / 2, tall: false,
        paint: g => paintBalustrade(g, o, t0, t1, at, len, k === 0, k === count - 1) });
    }
    return pieces;
  }

  function paintBalustrade(g, o, t0, t1, at, len, first, last) {
    const R = o.r, plinth = .14, rail = .56, cap = .68;
    shapeAt(g, [at(t0, R + .2, 0), at(t1, R + .2, 0), at(t1, -R + .15, 0), at(t0, -R + .15, 0)], 'rgba(30,40,20,.3)', 0);
    shapeAt(g, [at(t0, R, 0), at(t1, R, 0), at(t1, R, plinth), at(t0, R, plinth)], '#b6af96', .04);
    shapeAt(g, [at(t0, R, plinth), at(t1, R, plinth), at(t1, -R, plinth), at(t0, -R, plinth)], '#e2dbc4', .04);
    const count = Math.max(1, Math.round((t1 - t0) * len / .2));
    for (let k = 0; k < count; k++) {
      const t = t0 + (k + .5) / count * (t1 - t0);
      const [bx, by] = at(t, 0, plinth), ty = at(t, 0, rail)[1], span = ty - by;
      g.beginPath();
      g.moveTo(bx - .05, by);
      g.quadraticCurveTo(bx - .12, by + span * .35, bx - .04, by + span * .66);
      g.lineTo(bx - .06, ty);
      g.lineTo(bx + .06, ty);
      g.lineTo(bx + .04, by + span * .66);
      g.quadraticCurveTo(bx + .12, by + span * .35, bx + .05, by);
      g.closePath();
      g.fillStyle = '#ede7d3';
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .025;
      g.stroke();
      shapeAt(g, [[bx + .01, by], [bx + .05, by], [bx + .1, by + span * .35], [bx + .03, by + span * .66], [bx + .01, by + span * .66]], 'rgba(120,108,80,.3)', 0);
    }
    shapeAt(g, [at(t0, R * .8, rail), at(t1, R * .8, rail), at(t1, R * .8, cap), at(t0, R * .8, cap)], '#c6bea4', .04);
    shapeAt(g, [at(t0, R * .8, cap), at(t1, R * .8, cap), at(t1, -R * .8, cap), at(t0, -R * .8, cap)], '#f5f0e2', .04);
    const post = .24 / len;
    for (const [end, t] of [[first, t0], [last, t1]]) {
      if (!end) continue;
      const box = z => [at(t - post, R + .02, z), at(t + post, R + .02, z), at(t + post, -R - .02, z), at(t - post, -R - .02, z)];
      shapeAt(g, [at(t - post, R + .02, 0), at(t + post, R + .02, 0), at(t + post, R + .02, cap + .1), at(t - post, R + .02, cap + .1)], '#cfc8b0', .045);
      shapeAt(g, box(cap + .1), '#f5f0e2', .04);
      blob(g, ...at(t, 0, cap + .24), .11, dusk());
      blob(g, ...at(t, 0, cap + .24), .085, '#dcb75e');
      blob(g, ...at(t, -.03, cap + .28), .03, '#fff2c0');
    }
  }

  function paintBrazier(g) {
    ellipsePath(g, 0, 0, .55, .2);
    g.fillStyle = 'rgba(0,10,18,.5)';
    g.fill();
    // Three clawed legs, a stem and a wide bowl.
    for (const [foot, color] of [[-.42, '#74592c'], [.42, '#4e3a1e'], [0, '#8b6d38']]) {
      shapeAt(g, [[-.07, -.5], [.07, -.5], [foot + .09, .04], [foot - .09, .04]], color, .05);
    }
    shapeAt(g, [[-.09, -.8], [.09, -.8], [.07, -.46], [-.07, -.46]], '#654d26', .05);
    shapeAt(g, [[-.52, -1.04], [.52, -1.04], [.36, -.8], [.14, -.72], [-.14, -.72], [-.36, -.8]], '#806534', .06);
    shapeAt(g, [[.06, -1.02], [.5, -1.02], [.34, -.82], [.1, -.75]], '#564020', 0);
    shapeAt(g, [[-.6, -1.12], [.6, -1.12], [.55, -1.0], [-.55, -1.0]], '#a48a52', .05);
    for (const dx of [-.3, 0, .3]) blob(g, dx, -.9, .045, '#62b09c');
  }

  // A pointed tongue of flame that sways and stretches.
  function tongue(x, y, wide, tall, lean, color) {
    S.ctx.beginPath();
    S.ctx.moveTo(x - wide, y);
    S.ctx.bezierCurveTo(x - wide * 1.1, y - tall * .5, x + lean - wide * .1, y - tall * .6, x + lean * 1.6, y - tall);
    S.ctx.bezierCurveTo(x + lean + wide * .5, y - tall * .55, x + wide * 1.2, y - tall * .4, x + wide, y);
    S.ctx.quadraticCurveTo(x, y + wide * .5, x - wide, y);
    S.ctx.fillStyle = color;
    S.ctx.fill();
  }

  // A brazier's colors are its light and, for a flame with a body, its outer and inner fire. On a
  // pale floor additive fire washes out to white, so those are painted solid over a hot core. The
  // forge gives only its light and burns additively against its dark stone.
  function brazier(x, y, hue, outer, inner) {
    const px = sx(x), py = sy(y), t = theme();
    S.ctx.save();
    // Light spilling on the floor around the stand: added to dark stone, a warm wash on pale stone.
    S.ctx.globalCompositeOperation = t.washLight ? 'source-over' : 'lighter';
    S.ctx.translate(px, py);
    S.ctx.scale(1, K);
    glow(0, 0, S.unit * 2.4, hue, (t.washLight ? .2 : .11) + Math.sin(S.clock * 7 + x) * .02);
    S.ctx.restore();
    S.ctx.drawImage(S.brazierSprite, px - S.unit, py - S.unit * 1.6, S.unit * 2, S.unit * 2);
    // Smaller and dimmer than its bowl could hold: the fire is scenery, not what to look at.
    S.ctx.save();
    S.ctx.globalAlpha = .85;
    flames(px, py - S.unit * 1.08, S.unit * .72, x, hue, outer, inner);
    S.ctx.restore();
  }

  // The fire of a brazier or bowl: u is its scale and x sets its flicker apart from the others.
  function flames(px, top, u, x, hue, outer, inner) {
    const t = theme();
    const wave = k => Math.sin(S.clock * (7 + k * 2) + x * 3 + k * 2);
    S.ctx.save();
    S.ctx.globalCompositeOperation = outer && t.washLight ? 'source-over' : 'lighter';
    glow(px, top - u * .4, u * 1.2, hue, outer ? .4 : .5);
    const edge = () => {
      if (!outer) return;
      S.ctx.strokeStyle = `rgba(${outer.split(',').map(v => Math.round(v * .5))},.8)`;
      S.ctx.lineWidth = u * .045;
      S.ctx.stroke();
    };
    if (outer) S.ctx.globalCompositeOperation = 'source-over';
    const body = outer ? `rgb(${outer})` : `rgba(${hue},.8)`, side = outer ? body : `rgba(${hue},.65)`;
    tongue(px - u * .18, top, u * .16, u * (.62 + wave(2) * .14), -u * (.08 + wave(0) * .05), side);
    edge();
    tongue(px + u * .2, top, u * .15, u * (.55 + wave(3) * .14), u * (.07 + wave(2) * .05), side);
    edge();
    tongue(px, top, u * .36, u * (.95 + wave(0) * .12), u * wave(1) * .1, body);
    edge();
    if (outer) tongue(px, top, u * .25, u * (.72 + wave(2) * .09), u * wave(3) * .07, `rgb(${inner})`);
    tongue(px, top, u * (outer ? .13 : .19), u * (outer ? .42 : .55) + u * wave(3) * .08, u * wave(2) * .06,
      outer ? t.flameCore : 'rgba(235,255,250,.9)');
    for (let i = 0; i < 3; i++) {
      const rise = (S.clock * .7 + i / 3 + x) % 1;
      glow(px + u * Math.sin(rise * 7 + i) * .25, top - u * (.6 + rise * 1.1), u * .1, inner ?? hue, 1 - rise);
    }
    S.ctx.restore();
  }

  Object.assign(D, { paintBrazier, paintObstacles, brazier });
})(this);
