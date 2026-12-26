// Each map's far side, its stonework and the obstacles' plinths.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const { noise, bounds, shapeAt, blob, ellipsePath, K, dusk, gold, Z, SCENE_LINE } = D;

  // The far side of the cavern, painted back to front: each layer nearer, darker and sharper.
  function cavern(g) {
    const r = noise(307);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    const sky = g.createLinearGradient(0, top, 0, -3.8);
    sky.addColorStop(0, '#12061f');
    sky.addColorStop(.4, '#3a1648');
    sky.addColorStop(.62, '#8a2f5c');
    sky.addColorStop(.74, 'rgba(48,50,92,.95)');
    sky.addColorStop(1, 'rgba(20,60,90,0)');
    g.fillStyle = sky;
    g.fillRect(left, top, bounds.w, -3.8 - top);
    // A pale sun of the underworld behind the ruins.
    const sun = g.createRadialGradient(0, -6.6, .1, 0, -6.6, 4.5);
    sun.addColorStop(0, 'rgba(255,205,150,.75)');
    sun.addColorStop(.25, 'rgba(255,120,110,.3)');
    sun.addColorStop(1, 'rgba(255,90,120,0)');
    g.fillStyle = sun;
    // Down past the glow's own edge, so it has no cut of its own over the water.
    g.fillRect(-5, -10, 10, 7.9);
    const ridge = (base, low, high, color, edge) => {
      const points = [[left, base + 1]];
      for (let x = left; x <= right; x += .5 + r() * .8) points.push([x, base - low - r() ** 2 * (high - low)]);
      points.push([right, base - low], [right, base + 1]);
      shapeAt(g, points, color, 0);
      g.strokeStyle = edge;
      g.lineWidth = .05;
      g.beginPath();
      points.slice(1, -1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.stroke();
    };
    ridge(-6.1, .35, 1.9, sunk(g, -6.1, '#4a2058'), 'rgba(255,140,150,.45)');
    ruins(g, r);
    const shore = g.createLinearGradient(0, -6.4, 0, -4.5);
    shore.addColorStop(0, '#1d1638');
    shore.addColorStop(.45, 'rgba(28,30,66,.85)');
    shore.addColorStop(1, 'rgba(20,48,80,0)');
    ridge(-5.5, .2, .9, shore, 'rgba(120,200,220,.35)');
    // Stone teeth hanging from the roof.
    for (let x = left; x < right; x += .55 + r() * .9) {
      const long = .5 + r() ** 2 * 2.6 + (Math.abs(x) > 8 ? 1 : 0), wide = .18 + r() * .34;
      const y = -9.3;
      shapeAt(g, [[x - wide, top], [x + wide, top], [x + wide * .6, y + long * .35], [x + r() * .1, y + long], [x - wide * .55, y + long * .3]], '#10061b', .04);
      g.strokeStyle = 'rgba(200,110,170,.35)';
      g.lineWidth = .04;
      g.beginPath();
      g.moveTo(x - wide * .55, y + long * .3);
      g.lineTo(x + r() * .1, y + long);
      g.stroke();
    }
    // Haze where the cavern meets the water.
    const haze = g.createLinearGradient(0, -6.4, 0, -4.4);
    haze.addColorStop(0, 'rgba(60,220,200,0)');
    haze.addColorStop(.5, 'rgba(70,230,205,.22)');
    haze.addColorStop(1, 'rgba(40,160,170,0)');
    g.fillStyle = haze;
    g.fillRect(left, -6.4, bounds.w, 2);
    // Broken reflections of the sunset on the water.
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${140 + r() * 90},150,${.08 + r() * .2})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // A drowned temple on the horizon: colonnades, broken pediments and lit doorways.
  function ruins(g, r, P = { dark: '#2b1440', lit: '#6b2e63', door: '#ffc176', doorGlow: 'rgba(255,190,110,.16)' }) {
    const stoneDark = P.dark, stoneLit = P.lit;
    for (const [cx, columns, tall, broken] of [[-10.6, 4, 2.1, true], [-5.4, 5, 1.7, false], [5.6, 5, 1.7, false], [10.8, 4, 2.2, true], [0, 3, 1.15, true]]) {
      const base = -5.75, wide = columns * .52;
      shapeAt(g, [[cx - wide / 2 - .3, base + .5], [cx - wide / 2 - .15, base], [cx + wide / 2 + .15, base], [cx + wide / 2 + .3, base + .5]], stoneDark, .05);
      for (let i = 0; i < columns; i++) {
        const x = cx - wide / 2 + i * .52 + .26;
        const high = broken && r() < .45 ? tall * (.35 + r() * .4) : tall;
        shapeAt(g, [[x - .13, base], [x - .11, base - high], [x + .11, base - high], [x + .13, base]], stoneDark, .04);
        g.fillStyle = stoneLit;
        g.fillRect(x - .08, base - high + .04, .05, high - .08);
        if (high === tall) g.fillRect(x - .17, base - high - .07, .34, .07);
        // A doorway glows between some of the columns.
        if (i < columns - 1 && r() < .5) {
          blob(g, x + .26, base - .28, .34, P.doorGlow);
          shapeAt(g, [[x + .18, base], [x + .18, base - .34], [x + .26, base - .46], [x + .34, base - .34], [x + .34, base]], P.door, .03);
        }
      }
      const y = base - tall - .07;
      if (!broken) {
        shapeAt(g, [[cx - wide / 2 - .1, y], [cx - wide / 2 - .1, y - .2], [cx + wide / 2 + .1, y - .2], [cx + wide / 2 + .1, y]], stoneLit, .05);
        shapeAt(g, [[cx - wide / 2 - .2, y - .2], [cx, y - .85], [cx + wide / 2 + .2, y - .2]], stoneDark, .05);
        blob(g, cx, y - .43, .12, P.door);
      } else {
        shapeAt(g, [[cx - wide / 2 - .1, y], [cx - wide / 2 - .1, y - .2], [cx - .1, y - .2], [cx + .12, y]], stoneLit, .05);
      }
    }
  }

  // Islands of rock in the dark water and urns on them, then, in a catacomb room, the colonnade and
  // guardians along the far side.
  function surroundings(g, r, rx, ry, L = {}) {
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, far = 1.12 + r() * .5;
      const x = Math.cos(a) * rx * far, y = Math.sin(a) * ry * far;
      // An arena's stands cover the far side, so nothing stands in the water there.
      if (y < -5.2 || !S.dress && y < .6 && Math.abs(x) < 13) continue;
      rock(g, x, y, .25 + r() * .6, r, L.rock);
    }
    const around = (a, out = 1.05) => [Math.cos(a) * (rx + out), Math.sin(a) * (ry + out * .9)];
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + .1;
      const [x, y] = around(a);
      if (Math.sin(a) < -.35 || !S.dress && y < .4) continue;
      if (i % 2) urn(g, x, y + .1, .5 + r() * .25);
    }
    if (!S.dress) return;
    // Far side, drawn from the corners inward so nearer pieces overlap farther ones.
    for (const [a, kind, tall] of [[-1.571, 'statue'], [-2.0, 'column', 2.6], [-1.14, 'column', 2.6], [-2.36, 'statue'], [-.78, 'statue'],
      [-2.68, 'column', 1.7], [-.46, 'column', 2.1], [-2.94, 'column', 2.3], [-.2, 'column', 1.4]]) {
      const [x, y] = around(a, .35);
      // Kept low enough that heads and fire bowls stay inside the camera's view.
      g.save();
      g.translate(x, y);
      g.scale(.66, .66);
      if (kind === 'column') column(g, 0, 0, tall * .8, r, L.column);
      else statue(g, 0, 0, x > .1 ? -1 : 1, L.statue);
      g.restore();
    }
  }

  const rockLooks = {
    temple: { ring: 'rgba(110,235,215,.2)', under: '#0c2432', top: r => `hsl(${178 + r() * 40}, 32%, ${18 + r() * 9}%)`, lit: 'rgba(150,235,215,.16)' },
    forge: { ring: 'rgba(255,150,60,.28)', under: '#140605', top: r => `hsl(${8 + r() * 18}, 14%, ${12 + r() * 8}%)`, lit: 'rgba(255,140,70,.22)' },
    garden: { ring: 'rgba(255,250,220,.3)', under: '#2c4a3c', top: r => `hsl(${70 + r() * 50}, 24%, ${34 + r() * 12}%)`, lit: 'rgba(255,250,210,.25)' }
  };
  function rock(g, x, y, s, r, P = rockLooks.temple) {
    const top = Array.from({ length: 7 }, (_, i) => {
      const a = i / 7 * Math.PI * 2, reach = s * (.7 + r() * .55);
      return [x + Math.cos(a) * reach, y + Math.sin(a) * reach * .5];
    });
    g.strokeStyle = P.ring;
    g.lineWidth = .06;
    ellipsePath(g, x, y + s * .42, s * 1.35, s * .55);
    g.stroke();
    shapeAt(g, [top[0], [x + s * .6, y + s * .55], [x, y + s * .8], [x - s * .65, y + s * .5], top[3], top[2], top[1]], P.under);
    shapeAt(g, top, P.top(r), .05);
    shapeAt(g, [top[4], top[5], top[6], [x, y - s * .05]], P.lit, 0);
  }

  const statueLooks = {
    temple: { base: '#1b414a', band: '#8d7440', bandShade: '#6d5830', robe: '#3f7478', robeShade: '#24505a', fold: '#1d444e', hood: '#4b8586',
      face: '#07151d', eyeGlow: 'rgba(120,255,220,.22)', eye: '#c8fff0', blade: '#a9c9c9', bladeShade: '#5e868e', guard: '#c39b4c' },
    forge: { base: '#2a1410', band: '#9a6a32', bandShade: '#6a4422', robe: '#5a3a2c', robeShade: '#3a2218', fold: '#2e1a12', hood: '#6e4a36',
      face: '#120604', eyeGlow: 'rgba(255,140,60,.3)', eye: '#ffd08a', blade: '#8a8f96', bladeShade: '#4c5058', guard: '#c08a3a' },
    garden: { base: '#9a9a86', band: '#d8b45c', bandShade: '#a8883e', robe: '#ece6d2', robeShade: '#bdb59c', fold: '#cfc7ae', hood: '#f4efe0',
      face: '#3a4a52', eyeGlow: 'rgba(255,240,170,.3)', eye: '#fff6c8', blade: '#f0f2f0', bladeShade: '#b4bab8', guard: '#e2bc62' }
  };
  // A hooded guardian leaning on a greatsword, facing into the arena.
  function statue(g, x, y, turn, P = statueLooks.temple) {
    const at = list => list.map(([dx, dy]) => [x + dx * turn, y - dy]);
    shapeAt(g, at([[-.95, 0], [-.8, .5], [.8, .5], [.95, 0]]), P.base);
    shapeAt(g, at([[-.95, .5], [-.95, .66], [.95, .66], [.95, .5]]), P.band);
    shapeAt(g, at([[-.75, .66], [-.58, 1.9], [-.3, 2.35], [.3, 2.35], [.58, 1.9], [.75, .66]]), P.robe);
    shapeAt(g, at([[.05, .68], [.12, 2.3], [.3, 2.35], [.58, 1.9], [.75, .66]]), P.robeShade, 0);
    for (const fold of [-.46, -.2, .3, .54]) shapeAt(g, at([[fold, .68], [fold * .55, 1.7], [fold + .07, .68]]), P.fold, 0);
    shapeAt(g, at([[-.36, 2.2], [-.42, 2.75], [0, 3.15], [.42, 2.75], [.36, 2.2], [0, 2.05]]), P.hood);
    shapeAt(g, at([[-.22, 2.35], [-.24, 2.7], [0, 2.86], [.24, 2.7], [.22, 2.35], [0, 2.22]]), P.face, .04);
    for (const dx of [-.09, .09]) {
      blob(g, x + dx, y - 2.55, .09, P.eyeGlow);
      blob(g, x + dx, y - 2.55, .035, P.eye);
    }
    shapeAt(g, at([[-.09, 1.7], [-.14, .78], [0, .62], [.14, .78], [.09, 1.7]]), P.blade);
    shapeAt(g, at([[0, 1.7], [.09, 1.7], [.14, .78], [0, .62]]), P.bladeShade, 0);
    shapeAt(g, at([[-.4, 1.68], [-.4, 1.86], [.4, 1.86], [.4, 1.68]]), P.guard);
    shapeAt(g, at([[-.34, 1.86], [-.2, 2.12], [.2, 2.12], [.34, 1.86]]), P.hood);
    shapeAt(g, at([[-.62, 1.85], [-.9, 2.2], [-.42, 2.28], [-.3, 2.05]]), P.band);
    shapeAt(g, at([[.62, 1.85], [.9, 2.2], [.42, 2.28], [.3, 2.05]]), P.bandShade);
  }

  // One cut stone: face, lit upper edge, shaded lower edge and a few chips.
  function stone(g, points, color, r) {
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const inset = points.map(([x, y]) => {
      const d = Math.hypot(cx - x, cy - y) || 1;
      return [x + (cx - x) / d * .07, y + (cy - y) / d * .07];
    });
    const path = () => {
      g.beginPath();
      inset.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.closePath();
    };
    path();
    g.fillStyle = color;
    g.fill();
    g.save();
    path();
    g.clip();
    for (const [dx, dy, tone] of [[.07, .09, S.tones.lit], [-.08, -.1, S.tones.dark]]) {
      g.save();
      g.translate(dx, dy);
      path();
      g.strokeStyle = tone;
      g.lineWidth = .1;
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 7; i++) {
      blob(g, cx + (r() - .5) * 1.1, cy + (r() - .5) * 1.1, .02 + r() * .06, r() < .5 ? S.tones.chipDark : S.tones.chipLit);
    }
    if (r() < .3) {
      g.strokeStyle = S.tones.crack;
      g.lineWidth = .028;
      let x = cx + (r() - .5) * .6, y = cy - .6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x += r() * .46 - .23, y += .24);
      g.stroke();
    }
    g.restore();
  }

  const templeStone = (r, lift = 0) => `hsl(${186 + r() * 18}, ${17 + r() * 9}%, ${22 + r() * 5 + lift * .32}%)`;

  // ---- The ground ----
  // Each arena has its own paving and a second ground lying over part of it, so the floor alone says
  // where the fight is. Looks only: nothing here slows or hurts anyone.

  const mid = (p, q, t = .5) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

  // How worn the floor is at a spot, -1 to 1: broad drifts of lighter and darker stone.
  const wearAt = (x, y) => (Math.sin(x * .55 + y * .3) + Math.sin(y * .62 - x * .27 + 2)) / 2;

  // One slab of the floor: whole, or now and then broken into pieces round a loose middle.
  function slab(g, r, t, corners, shattered = .06) {
    const [cx, cy] = mid(corners[0], corners[2]);
    const lift = wearAt(cx, cy) * 7;
    if (r() >= shattered) return stone(g, corners, t.stone(r, lift), r);
    const heart = [cx + (r() - .5) * .4, cy + (r() - .5) * .4];
    corners.forEach((p, i) => stone(g, [p, corners[(i + 1) % corners.length], heart], t.stone(r, lift - 5), r));
  }

  // The temple: courses of curved flags laid round the seal, like the floor of a rotunda.
  function courses(g, r, t) {
    const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
    for (let inner = 3.75; inner < 12.5;) {
      const outer = inner + 1.05 + r() * .75, turn = r() * 6.3;
      const count = Math.round(Math.PI * 2 * inner / (1.7 + r() * .7));
      for (let i = 0; i < count; i++) {
        const from = turn + (i + r() * .16) / count * Math.PI * 2, to = turn + (i + 1) / count * Math.PI * 2, half = (from + to) / 2;
        if (r() < .2) {
          slab(g, r, t, [at(from, inner), at(from, outer), at(half, outer), at(half, inner)]);
          slab(g, r, t, [at(half, inner), at(half, outer), at(to, outer), at(to, inner)]);
        } else slab(g, r, t, [at(from, inner), at(from, outer), at(half, outer + .03), at(to, outer), at(to, inner)]);
      }
      inner = outer;
    }
  }

  // The forge: long setts in staggered rows, like a workshop floor.
  function setts(g, r, t) {
    for (let y = -8; y < 8;) {
      const deep = .95 + r() * .5;
      for (let x = -12 - r() * 2; x < 12;) {
        const long = r() < .25 ? 1.1 : 1.9 + r() * 1.5;
        slab(g, r, t, [[x, y], [x + long, y], [x + long, y + deep], [x, y + deep]], .04);
        x += long;
      }
      y += deep;
    }
  }

  // The garden: uneven flagstones on the diagonal, mostly lost under the turf.
  function flags(g, r, t) {
    const size = 1.5, n = 11, turn = Math.PI / 4;
    const corner = Array.from({ length: n * 2 + 1 }, (_, i) => Array.from({ length: n * 2 + 1 }, (_, j) => {
      const u = (i - n) * size + (r() - .5) * .48, v = (j - n) * size + (r() - .5) * .48;
      return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)];
    }));
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < n * 2; j++) {
      const a = corner[i][j], b = corner[i + 1][j], c = corner[i + 1][j + 1], d = corner[i][j + 1];
      // Some slabs are split in two so the courses never line up too neatly.
      if (r() < .28) {
        slab(g, r, t, [a, mid(a, b), mid(d, c), d]);
        slab(g, r, t, [mid(a, b), b, c, mid(d, c)]);
      } else slab(g, r, t, [a, b, c, d]);
    }
  }

  // The floor's paving, the course of curved stones round its middle, and the second ground over it.
  function paving(g, r, t) {
    g.save();
    g.scale(1, K);
    g.fillStyle = t.grout;
    g.fillRect(-14, -12, 28, 24);
    t.pave(g, r, t);
    const inner = 2.9, outer = 3.75, count = 20;
    blob(g, 0, 0, outer + .06, dusk());
    for (let i = 0; i < count; i++) {
      const from = i / count * Math.PI * 2, to = (i + 1) / count * Math.PI * 2;
      const at = (a, radius) => [Math.cos(a) * radius, Math.sin(a) * radius];
      stone(g, [at(from, inner), at(from, outer), at((from + to) / 2, outer), at(to, outer), at(to, inner), at((from + to) / 2, inner)],
        t.stone(r, i % 2 ? 4 : 10), r);
    }
    // The path the fighters have trodden round the middle.
    g.strokeStyle = t.worn;
    for (const wide of [2.6, 1.9, 1.1]) {
      g.lineWidth = wide;
      ellipsePath(g, 0, 0, 5.2 * S.arena.a / 10.2, 5 * S.arena.b / 6.9);
      g.stroke();
    }
    // The second ground is laid out for a full arena and drawn in on a smaller floor.
    g.scale(S.arena.a / 10.2, S.arena.b / 6.9);
    t.overlay(g, noise(4021));
    g.restore();
  }

  // The outline of something spread over the floor: an uneven ring of points.
  function spread(r, x, y, w, h, rough = .5) {
    let v = 0;
    return Array.from({ length: 30 }, (_, i) => {
      v = v * .55 + (r() - .5) * rough;
      const a = i / 30 * Math.PI * 2;
      return [x + Math.cos(a) * w * (1 + v), y + Math.sin(a) * h * (1 + v)];
    });
  }

  // A soft-cornered path through those points, `grow` times as large about their middle.
  function spreadPath(g, points, [x, y], grow = 1) {
    const p = points.map(([a, b]) => [x + (a - x) * grow, y + (b - y) * grow]);
    g.beginPath();
    g.moveTo(...mid(p[p.length - 1], p[0]));
    p.forEach((a, i) => g.quadraticCurveTo(...a, ...mid(a, p[(i + 1) % p.length])));
    g.closePath();
  }

  // The river standing a finger deep over sunken flags: a wet margin, then water with the stone showing through.
  function floodwater(g, r) {
    for (const [x, y, w, h] of [[-7.6, .4, 3.1, 3.4], [7.3, 2.7, 3.4, 2.3], [2.2, -5.7, 4.2, 1.3], [-2.2, 6, 3.6, 1.1]]) {
      const shore = spread(r, x, y, w, h);
      g.fillStyle = 'rgba(3,16,26,.3)';
      for (const grow of [1.13, 1.06]) {
        spreadPath(g, shore, [x, y], grow);
        g.fill();
      }
      g.save();
      spreadPath(g, shore, [x, y]);
      g.clip();
      const water = g.createLinearGradient(0, y - h * 1.3, 0, y + h * 1.3);
      water.addColorStop(0, 'rgba(70,156,164,.46)');
      water.addColorStop(.5, 'rgba(24,92,112,.46)');
      water.addColorStop(1, 'rgba(12,54,82,.54)');
      g.fillStyle = water;
      g.fillRect(x - w * 2, y - h * 2, w * 4, h * 4);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(190,250,240,${.12 + r() * .2})`;
        ellipsePath(g, x + (r() - .5) * w * 2, y + (r() - .5) * h * 2, .25 + r() * .75, .025 + r() * .03);
        g.fill();
      }
      g.restore();
      spreadPath(g, shore, [x, y]);
      g.strokeStyle = 'rgba(175,245,232,.4)';
      g.lineWidth = .06;
      g.stroke();
    }
  }

  // Cinders blown against the walls and, in the arena itself, iron grates over the banked fires.
  function ironAndCinders(g, r) {
    for (const [x, y, w, h] of [[-8, 3.6, 3.4, 1.9], [8.2, -3.4, 3.4, 1.9], [4.6, 5.8, 3, 1], [-4.8, -5.8, 3, 1]]) {
      const drift = spread(r, x, y, w, h);
      g.fillStyle = 'rgba(10,5,6,.34)';
      for (const grow of [1.1, 1]) {
        spreadPath(g, drift, [x, y], grow);
        g.fill();
      }
      g.save();
      spreadPath(g, drift, [x, y], 1.12);
      g.clip();
      for (let i = 0; i < 300; i++) {
        const color = r() < .07 ? `rgba(226,${84 + r() * 60},36,.7)` : r() < .5 ? 'rgba(96,74,68,.7)' : 'rgba(10,5,6,.7)';
        blob(g, x + (r() - .5) * w * 2.2, y + (r() - .5) * h * 2.2, .03 + r() * .08, color);
      }
      g.restore();
    }
    // A catacomb room has real vents in its floor, so it gets no grates that could be taken for one.
    if (!S.dress) for (const side of [-1, 1]) for (const far of [-1, 1]) grate(g, side * 6.1, far * 2.35, 1.5, .95);
  }

  function grate(g, x, y, w, h) {
    const box = (grow, color) => {
      g.fillStyle = color;
      g.fillRect(x - w - grow, y - h - grow, (w + grow) * 2, (h + grow) * 2);
    };
    box(.3, dusk());
    box(.24, '#3a3235');
    box(.04, dusk());
    const glow = g.createLinearGradient(0, y - h, 0, y + h);
    glow.addColorStop(0, '#2c0c08');
    glow.addColorStop(1, '#5e220f');
    box(0, glow);
    for (let i = 0; i <= 8; i++) {
      const at = x - w + i / 8 * w * 2;
      g.fillStyle = '#171013';
      g.fillRect(at - .09, y - h, .18, h * 2);
      g.fillStyle = '#463b3d';
      g.fillRect(at - .09, y - h, .05, h * 2);
    }
    g.fillStyle = '#352c2f';
    g.fillRect(x - w, y - .1, w * 2, .2);
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) blob(g, x + dx * (w + .14), y + dy * (h + .14), .06, '#6d5f5e');
  }

  // Turf and clover that have closed over the paving, thinnest where the dead still walk.
  function turf(g, r) {
    for (const [x, y, w, h] of [[-7.8, -2.9, 4.2, 2.8], [-7.8, 3.6, 4.1, 2.7], [7.8, -3.3, 4.2, 2.8], [7.8, 3.2, 4.2, 2.8], [0, -6.3, 5, 1.2], [.4, 6.5, 5, 1.2]]) {
      const edge = spread(r, x, y, w, h, .45);
      spreadPath(g, edge, [x + .04, y + .14], 1.02);
      g.fillStyle = 'rgba(38,44,28,.5)';
      g.fill();
      spreadPath(g, edge, [x, y]);
      g.fillStyle = '#667546';
      g.fill();
      g.save();
      spreadPath(g, edge, [x, y]);
      g.clip();
      for (let i = 0; i < 60; i++) {
        g.fillStyle = r() < .5 ? 'rgba(136,150,86,.28)' : 'rgba(70,88,50,.28)';
        ellipsePath(g, x + (r() - .5) * w * 2.1, y + (r() - .5) * h * 2.1, .4 + r() * .9, .2 + r() * .4);
        g.fill();
      }
      for (let i = 0; i < 16; i++) {
        const cx = x + (r() - .5) * w * 1.7, cy = y + (r() - .5) * h * 1.7;
        for (let k = 0; k < 4; k++) blob(g, cx + (r() - .5) * .5, cy + (r() - .5) * .4, .07, k ? '#8ea25e' : '#d9d3b4');
      }
      g.restore();
      // Blades hang over the stone all round the edge.
      for (const [i, p] of edge.entries()) for (let k = 0; k < 9; k++) {
        const [u, v] = mid(p, edge[(i + 1) % edge.length], k / 9), tall = .2 + r() * .26;
        shapeAt(g, [[u - .07, v + .08], [u + (r() - .5) * .3, v + .08 - tall], [u + .07, v + .08]], r() < .5 ? '#7c8c52' : '#5a6a3d', 0);
      }
    }
  }

  // Cracks where the light of the underworld shows through.
  function fissures(g, r, colors = ['rgba(60,255,200,.09)', 'rgba(80,255,210,.22)', '#04141a', '#8dffe0']) {
    g.save();
    g.scale(1, K);
    g.lineCap = g.lineJoin = 'round';
    for (const [startX, startY, heading] of [[-9.5, 3.2, -.35], [8.8, -5.2, 2.2], [3.6, 7.6, -1.9], [-6.2, -7.4, 1.2], [9.9, 4.4, 3.5]]) {
      const points = [[startX, startY]];
      let x = startX, y = startY;
      for (let i = 0; i < 8; i++) {
        const a = heading + (r() - .5) * 1.5;
        points.push([x += Math.cos(a) * .52, y += Math.sin(a) * .52]);
      }
      S.cracks.push(points[1], points[4], points[7]);
      for (const [w, color] of [.46, .2, .1, .035].map((w, i) => [w, colors[i]])) {
        for (let i = 1; i < points.length; i++) {
          g.strokeStyle = color;
          g.lineWidth = w * (1 - i / points.length * .75);
          g.beginPath();
          g.moveTo(...points[i - 1]);
          g.lineTo(...points[i]);
          g.stroke();
        }
      }
    }
    g.restore();
  }

  // The central seal: an inlaid sunburst in gold on dark stone.
  function seal(g, r) {
    g.save();
    g.scale(1, K);
    blob(g, 0, 0, 2.86, dusk());
    blob(g, 0, 0, 2.78, '#8d6a2e');
    blob(g, 0, 0, 2.62, '#123a42');
    const point = (a, radius) => [Math.cos(a) * radius, Math.sin(a) * radius];
    const shard = (a, inner, outer, wide, light, dark) => {
      for (const [side, color] of [[-1, light], [1, dark]]) {
        g.beginPath();
        g.moveTo(...point(a, outer));
        g.lineTo(...point(a + side * wide, inner));
        g.lineTo(...point(a, inner * .82));
        g.closePath();
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = dusk();
        g.lineWidth = .028;
        g.stroke();
      }
    };
    for (let i = 0; i < 8; i++) shard(i / 8 * Math.PI * 2 + Math.PI / 8, .8, 1.9, .3, '#2f8f82', '#1c5f63');
    for (let i = 0; i < 8; i++) shard(i / 8 * Math.PI * 2, .85, 2.5, .2, '#f2cf73', '#9c7430');
    for (let i = 0; i < 32; i++) blob(g, ...point(i / 32 * Math.PI * 2, 2.7), .045, '#ffe7a0');
    for (const [radius, w, color] of [[2.52, .045, '#e8d08a'], [2.02, .025, 'rgba(232,208,138,.6)'], [.95, .1, gold]]) {
      g.strokeStyle = color;
      g.lineWidth = w;
      ellipsePath(g, 0, 0, radius, radius);
      g.stroke();
    }
    blob(g, 0, 0, .86, '#0e2f38');
    for (let i = 0; i < 3; i++) shard(i / 3 * Math.PI * 2 - Math.PI / 2, .28, .8, .55, '#b6ffe6', '#4fc7ac');
    blob(g, 0, 0, .2, dusk());
    blob(g, 0, 0, .14, '#d8fff2');
    // Wear, so the inlay sits in the floor.
    for (let i = 0; i < 240; i++) {
      blob(g, ...point(r() * Math.PI * 2, Math.sqrt(r()) * 2.75), .015 + r() * .05, 'rgba(8,30,36,.35)');
    }
    g.restore();
  }

  const columnLooks = {
    temple: { plinth: '#8d7440', step: '#1f4a52', shaft: '#2f626a', lit: 'rgba(170,250,230,.28)', lit2: 'rgba(170,250,230,.12)', dark: 'rgba(2,14,26,.3)',
      dark2: 'rgba(2,14,26,.5)', band: '#b28d47', bowl: '#6d5830', rim: '#d4ad5c', glow: ['rgba(80,255,210,.08)', 'rgba(100,255,220,.16)'], flame: '#4fe8c4', core: '#e4fff6' },
    forge: { plinth: '#6a4426', step: '#2a1612', shaft: '#3a2a26', lit: 'rgba(255,170,110,.22)', lit2: 'rgba(255,170,110,.1)', dark: 'rgba(0,0,0,.3)',
      dark2: 'rgba(0,0,0,.5)', band: '#9a6430', bowl: '#5a3820', rim: '#c48a44', glow: ['rgba(255,120,40,.1)', 'rgba(255,150,60,.2)'], flame: '#ff8a2a', core: '#fff0b0', rock: rockLooks.forge },
    garden: { plinth: '#d6b25a', step: '#b8b29a', shaft: '#e6dfc8', lit: 'rgba(255,255,245,.4)', lit2: 'rgba(255,255,245,.18)', dark: 'rgba(80,80,60,.18)',
      dark2: 'rgba(80,80,60,.32)', band: '#d8b45c', bowl: '#a8883e', rim: '#f0d27e', glow: ['rgba(255,220,130,.1)', 'rgba(255,230,150,.2)'], flame: '#ffc85a', core: '#fffbe0', rock: rockLooks.garden }
  };
  // A fluted column; the taller ones carry a fire bowl, the rest are snapped off.
  function column(g, x, y, tall, r, P = columnLooks.temple) {
    const box = (x0, y0, w, h, color, line) => shapeAt(g, [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], color, line);
    box(x - .62, y - .22, 1.24, .24, P.plinth);
    box(x - .5, y - .38, 1, .17, P.step);
    const broken = tall < 1.75;
    const crown = broken ? [[x - .4, y - tall], [x - .14, y - tall + .22], [x + .04, y - tall - .14], [x + .2, y - tall + .16], [x + .4, y - tall + .02]]
      : [[x - .38, y - tall], [x + .38, y - tall]];
    shapeAt(g, [[x - .43, y - .36], ...crown, [x + .43, y - .36]], P.shaft);
    for (const [dx, w, color] of [[-.33, .13, P.lit], [-.1, .09, P.lit2], [.1, .12, P.dark], [.28, .13, P.dark2]]) {
      box(x + dx, y - tall + .26, w, tall - .62, color, 0);
    }
    box(x - .46, y - .62, .92, .13, P.band, .05);
    if (broken) {
      for (let k = 0; k < 3; k++) rock(g, x + (r() - .5) * 1.8, y + .15, .14 + r() * .16, r, P.rock);
      return;
    }
    box(x - .55, y - tall - .2, 1.1, .22, P.band);
    shapeAt(g, [[x - .62, y - tall - .55], [x + .62, y - tall - .55], [x + .34, y - tall - .2], [x - .34, y - tall - .2]], P.bowl);
    box(x - .68, y - tall - .66, 1.36, .13, P.rim, .05);
    for (const [dx, dy, rad, color] of [[0, 1.25, 1.3, P.glow[0]], [0, .95, .7, P.glow[1]]]) blob(g, x, y - tall - dy, rad, color);
    shapeAt(g, [[x - .4, y - tall - .66], [x - .18, y - tall - 1.2], [x - .08, y - tall - .95], [x + .06, y - tall - 1.55],
      [x + .2, y - tall - 1.02], [x + .34, y - tall - 1.18], [x + .42, y - tall - .66]], P.flame, .04);
    shapeAt(g, [[x - .2, y - tall - .66], [x - .04, y - tall - 1.06], [x + .08, y - tall - .86], [x + .22, y - tall - .66]], P.core, 0);
  }

  function urn(g, x, y, s) {
    g.lineWidth = .07;
    g.strokeStyle = dusk();
    g.fillStyle = '#8c3b3a';
    g.beginPath();
    g.moveTo(x - s * .3, y - s * 1.2);
    g.bezierCurveTo(x - s * .9, y - s * .6, x - s * .5, y, x - s * .2, y);
    g.lineTo(x + s * .2, y);
    g.bezierCurveTo(x + s * .5, y, x + s * .9, y - s * .6, x + s * .3, y - s * 1.2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#8f7444';
    g.fillRect(x - s * .38, y - s * 1.3, s * .76, s * .14);
    g.fillRect(x - s * .55, y - s * .66, s * 1.1, s * .09);
  }

  // The four cover blocks: carved stone plinths on the diagonal.
  function paintPillar(g, r) {
    const n = noise(19);
    const corners = [0, 1, 2, 3].map(i => [Math.cos(i * Math.PI / 2) * r * 1.12, Math.sin(i * Math.PI / 2) * r * 1.12 * K]);
    const tall = 1.05 * Z;
    const face = (a, b, from, to, color) => {
      g.beginPath();
      g.moveTo(a[0], a[1] - from);
      g.lineTo(b[0], b[1] - from);
      g.lineTo(b[0], b[1] - to);
      g.lineTo(a[0], a[1] - to);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .055 * SCENE_LINE;
      g.stroke();
    };
    const [east, south, west] = corners;
    face(west, south, 0, tall, '#2f5f66');
    face(south, east, 0, tall, '#1d3f4b');
    for (const [from, to] of [[0, .16], [tall - .2, tall]]) {
      face(west, south, from, to, '#8a7448');
      face(south, east, from, to, '#5f5032');
    }
    // A carved medallion with a gem on each face, and vines spilling over the rim.
    for (const [side, lit] of [[[west, south], true], [[south, east], false]]) {
      const x = (side[0][0] + side[1][0]) / 2, y = (side[0][1] + side[1][1]) / 2 - tall / 2;
      const slope = (side[1][1] - side[0][1]) / (side[1][0] - side[0][0]);
      g.save();
      g.translate(x, y);
      g.transform(1, slope, 0, 1, 0, 0);
      shapeAt(g, [[0, -.27], [.24, 0], [0, .27], [-.24, 0]], lit ? '#86703f' : '#5c4b2a', .04);
      shapeAt(g, [[0, -.15], [.13, 0], [0, .15], [-.13, 0]], lit ? '#5cbfa4' : '#368d7c', .03);
      shapeAt(g, [[0, -.15], [0, 0], [-.13, 0]], 'rgba(255,255,255,.3)', 0);
      for (const dx of [-.34, .34]) blob(g, dx, 0, .035, '#9c8556');
      g.restore();
    }
    g.beginPath();
    corners.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y - tall));
    g.closePath();
    g.fillStyle = '#10272e';
    g.fill();
    g.strokeStyle = dusk();
    g.lineWidth = .055 * SCENE_LINE;
    g.stroke();
    // The top: a recessed stone slab ringed in gold with a glowing gem, no growth.
    const top = scale => corners.map(([x, y]) => [x * scale, y * scale - tall]);
    const slab = (points, fill, line) => {
      g.beginPath();
      points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (!line) return;
      g.strokeStyle = line;
      g.lineWidth = .035;
      g.stroke();
    };
    slab(top(.96), '#3c6a70');
    slab(top(.78), '#264c55', '#8a7448');
    slab(top(.5), '#1a3a44', '#5f5032');
    const gem = g.createRadialGradient(0, -tall, 0, 0, -tall, r * .4);
    gem.addColorStop(0, 'rgba(160,255,225,.6)');
    gem.addColorStop(.35, 'rgba(70,200,170,.3)');
    gem.addColorStop(1, 'rgba(70,200,170,0)');
    g.fillStyle = gem;
    g.fillRect(-r, -tall - r * .5, r * 2, r);
    shapeAt(g, [[0, -tall - .1], [.14, -tall], [0, -tall + .1], [-.14, -tall]], '#5cbfa4', .025);
    // Chipped edges and a crack so the stone reads as old.
    g.strokeStyle = 'rgba(8,20,26,.8)';
    g.lineWidth = .03;
    g.beginPath();
    g.moveTo(west[0] * .9, west[1] * .9 - tall + .02);
    g.lineTo(west[0] * .6, west[1] * .6 - tall + .1);
    g.lineTo(west[0] * .45, west[1] * .4 - tall + .05);
    g.stroke();
  }

  // ---- Maps ----
  // Each map's look: colors for the shared painters above, its own backdrop and obstacle art, and
  // what moves on it each frame. All of it is decoration: none of it reads or changes the bout.

  // A ridge's fill, gone by the time its shape closes at base + 1: a solid one ends in a straight cut.
  // Solid down to base + .3, so the feet of what stands behind stay hidden. The color is #rrggbb.
  function sunk(g, base, color) {
    const fill = g.createLinearGradient(0, base + .3, 0, base + 1);
    fill.addColorStop(0, color);
    fill.addColorStop(1, color + '00');
    return fill;
  }

  // A ridge of silhouettes across the backdrop.
  function ridge(g, r, base, low, high, color, edge) {
    const left = bounds.x, right = bounds.x + bounds.w;
    const points = [[left, base + 1]];
    for (let x = left; x <= right; x += .5 + r() * .8) points.push([x, base - low - r() ** 2 * (high - low)]);
    points.push([right, base - low], [right, base + 1]);
    shapeAt(g, points, sunk(g, base, color), 0);
    g.strokeStyle = edge;
    g.lineWidth = .05;
    g.beginPath();
    points.slice(1, -1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
    g.stroke();
  }

  function band(g, top, bottom, stops) {
    const fill = g.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    g.fillStyle = fill;
    g.fillRect(bounds.x, top, bounds.w, bottom - top);
  }

  function radial(g, x, y, radius, stops) {
    const fill = g.createRadialGradient(x, y, .1, x, y, radius);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    g.fillStyle = fill;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // A hanging chain: open links alternate with links seen edge-on.
  function chain(g, x, from, to, sway = 0) {
    for (let y = from, k = 0; y < to; y += .3, k++) {
      const cx = x + sway * ((y - from) / (to - from)) ** 2;
      if (k % 2) {
        ellipsePath(g, cx, y, .1, .19);
        g.strokeStyle = dusk();
        g.lineWidth = .08;
        g.stroke();
        g.strokeStyle = '#4a3a34';
        g.lineWidth = .04;
        g.stroke();
      } else shapeAt(g, [[cx - .035, y - .2], [cx + .035, y - .2], [cx + .035, y + .2], [cx - .035, y + .2]], '#5a463c', .03);
    }
  }

  // The far side of the forge: smoke and ember light, chimneys of the great forges and a colossal
  // anvil on the shore of the molten lake, chains hanging from the dark.
  function forgeBackdrop(g) {
    const r = noise(911);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    band(g, top, -3.8, [[0, '#0a0405'], [.4, '#2a0b0a'], [.64, '#7a2410'], [.76, 'rgba(110,40,22,.95)'], [1, 'rgba(90,30,16,0)']]);
    radial(g, 0, -6.2, 6, [[0, 'rgba(255,200,110,.75)'], [.3, 'rgba(255,110,40,.35)'], [1, 'rgba(255,80,30,0)']]);
    ridge(g, r, -6.1, .35, 2.2, '#2a0d0b', 'rgba(255,140,70,.5)');
    for (const [x, tall, wide] of [[-10.4, 2.6, .9], [-6.8, 3.1, 1.1], [6.9, 3.2, 1.1], [10.5, 2.5, .9]]) {
      const base = -5.7;
      for (let k = 0; k < 6; k++) blob(g, x + (r() - .5) * .8 + k * .14, base - tall - .4 - k * .5, .45 + k * .18, `rgba(28,12,12,${.55 - k * .07})`);
      shapeAt(g, [[x - wide / 2, base], [x - wide * .36, base - tall], [x + wide * .36, base - tall], [x + wide / 2, base]], '#1c0a09', .05);
      g.fillStyle = 'rgba(255,120,50,.3)';
      g.fillRect(x - wide * .36 + .05, base - tall + .1, .07, tall - .2);
      shapeAt(g, [[x - wide * .44, base - tall], [x - wide * .44, base - tall - .16], [x + wide * .44, base - tall - .16], [x + wide * .44, base - tall]], '#3a1a12', .04);
      blob(g, x, base - tall - .1, wide * .5, 'rgba(255,150,60,.35)');
      blob(g, x, base - .4, .34, 'rgba(255,170,80,.35)');
      shapeAt(g, [[x - .16, base], [x - .16, base - .36], [x, base - .5], [x + .16, base - .36], [x + .16, base]], '#ffb060', .03);
    }
    // The anvil: a stepped foot, a narrow waist and a long face ending in a horn.
    const ay = -5.68;
    shapeAt(g, [[-1.7, ay], [-1.2, ay - .38], [-.6, ay - .46], [-.6, ay - .92], [-2.9, ay - 1.02], [-2.3, ay - 1.3], [2.2, ay - 1.3], [2.3, ay - .98],
      [.6, ay - .92], [.6, ay - .46], [1.2, ay - .38], [1.7, ay]], '#170909', .06);
    g.strokeStyle = 'rgba(255,160,80,.6)';
    g.lineWidth = .05;
    g.beginPath();
    g.moveTo(-2.3, ay - 1.3);
    g.lineTo(2.2, ay - 1.3);
    g.stroke();
    ridge(g, r, -5.5, .2, .9, '#1a0807', 'rgba(255,130,60,.4)');
    for (let x = left; x < right; x += .55 + r() * .9) {
      const long = .5 + r() ** 2 * 2.6 + (Math.abs(x) > 8 ? 1 : 0), wide = .18 + r() * .34;
      shapeAt(g, [[x - wide, top], [x + wide, top], [x + wide * .6, -9.3 + long * .35], [x + r() * .1, -9.3 + long], [x - wide * .55, -9.3 + long * .3]], '#0d0505', .04);
    }
    for (const [x, sway] of [[-8.7, .3], [-4.9, -.2], [5.1, .25], [8.6, -.3]]) chain(g, x, top, -7.3 + Math.abs(x) * .1, sway);
    band(g, -6.4, -4.4, [[0, 'rgba(255,120,50,0)'], [.5, 'rgba(255,130,60,.24)'], [1, 'rgba(255,100,40,0)']]);
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${150 + r() * 90},70,${.08 + r() * .22})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // Elysium: a sunset over green hills, a marble temple and cypresses, a river of light below.
  function gardenBackdrop(g) {
    const r = noise(523);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    band(g, top, -3.8, [[0, '#1c2656'], [.38, '#5052a0'], [.62, '#f0b07a'], [.75, 'rgba(240,222,176,.95)'], [1, 'rgba(200,230,200,0)']]);
    radial(g, 0, -6.6, 5, [[0, 'rgba(255,246,206,.9)'], [.25, 'rgba(255,210,150,.35)'], [1, 'rgba(255,190,140,0)']]);
    for (let i = 0; i < 9; i++) {
      const y = -9.4 + r() * 2.6, x = left + r() * bounds.w;
      g.fillStyle = `rgba(255,${210 + r() * 30},${190 + r() * 30},${.1 + r() * .12})`;
      ellipsePath(g, x, y, 1.6 + r() * 2.4, .1 + r() * .14);
      g.fill();
    }
    ridge(g, r, -6.2, .5, 2.1, '#6c6a9c', 'rgba(255,232,200,.55)');
    ruins(g, r, { dark: '#c9c2ae', lit: '#f6f1e2', door: '#ffe6a8', doorGlow: 'rgba(255,230,160,.25)' });
    // Cypresses: dark green flames along the far shore, kept clear of the middle.
    for (let x = left + .4; x < right; x += .7 + r() * 1.1) {
      if (Math.abs(x) < 2.2) continue;
      const tall = 1.1 + r() * 1.5, wide = .22 + r() * .14, base = -5.55 - r() * .3;
      shapeAt(g, [[x - wide, base], [x - wide * 1.1, base - tall * .45], [x - wide * .5, base - tall * .85], [x, base - tall], [x + wide * .5, base - tall * .85],
        [x + wide * 1.1, base - tall * .45], [x + wide, base]], `hsl(${140 + r() * 20}, 30%, ${18 + r() * 8}%)`, .04);
      g.strokeStyle = 'rgba(255,230,170,.35)';
      g.lineWidth = .04;
      g.beginPath();
      g.moveTo(x - wide * 1.05, base - tall * .45);
      g.lineTo(x - wide * .5, base - tall * .85);
      g.lineTo(x, base - tall);
      g.stroke();
    }
    ridge(g, r, -5.5, .2, .8, '#3c6250', 'rgba(255,240,200,.45)');
    // Leaves framing the top corners.
    for (let i = 0; i < 60; i++) {
      const side = i % 2 ? 1 : -1, x = side * (11 + r() * 4.5), y = top + r() * 3.2 * (1 - Math.abs(x) / 30);
      blob(g, x, y, .3 + r() * .5, `hsl(${120 + r() * 40}, ${28 + r() * 14}%, ${14 + r() * 12}%)`);
    }
    band(g, -6.4, -4.4, [[0, 'rgba(255,240,210,0)'], [.5, 'rgba(255,244,214,.3)'], [1, 'rgba(220,250,230,0)']]);
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${230 + r() * 25},${170 + r() * 60},${.1 + r() * .22})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // Grass and small flowers in the joints of the garden's paving, and a gold laurel ring under the
  // middle column.
  function gardenInlay(g, r) {
    g.save();
    g.scale(1, K);
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 10.6, x = Math.cos(a) * d, y = Math.sin(a) * d * .7;
      g.strokeStyle = `hsl(${85 + r() * 40}, ${35 + r() * 25}%, ${26 + r() * 16}%)`;
      g.lineWidth = .03 + r() * .03;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        g.moveTo(x + k * .05, y);
        g.lineTo(x + k * .05 + (r() - .5) * .14, y - .1 - r() * .16);
      }
      g.stroke();
      if (r() < .22) blob(g, x + .05, y - .14, .035 + r() * .03, ['#fff6e8', '#ffd2e2', '#ffe27a', '#c8b8ff'][Math.floor(r() * 4)]);
    }
    // A mosaic disc inside the course of curved stones: pale marble, green and gold petals.
    blob(g, 0, 0, 2.92, dusk());
    blob(g, 0, 0, 2.85, '#bcb498');
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      g.save();
      g.rotate(a);
      shapeAt(g, [[2.0, 0], [2.4, -.26], [2.75, 0], [2.4, .26]], i % 2 ? '#8fb86a' : '#c9a24e', .03);
      shapeAt(g, [[2.12, 0], [2.4, -.13], [2.62, 0], [2.4, .13]], i % 2 ? '#c4e0a0' : '#f2d27a', 0);
      g.restore();
    }
    blob(g, 0, 0, 1.92, '#a9a184');
    blob(g, 0, 0, 1.4, '#c4bda4');
    for (const [radius, w, color] of [[1.55, .2, dusk()], [1.55, .13, '#a8883e'], [1.55, .05, '#f2d27a'], [1.98, .04, 'rgba(242,210,122,.7)']]) {
      g.strokeStyle = color;
      g.lineWidth = w;
      ellipsePath(g, 0, 0, radius, radius);
      g.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, x = Math.cos(a) * 1.76, y = Math.sin(a) * 1.76;
      g.save();
      g.translate(x, y);
      g.rotate(a + Math.PI / 2);
      shapeAt(g, [[0, -.13], [.07, 0], [0, .13], [-.07, 0]], i % 2 ? '#7fae5a' : '#5e8e46', .025);
      g.restore();
    }
    g.restore();
  }

  Object.assign(D, {
    paving, courses, setts, flags, floodwater, ironAndCinders, turf, stone, radial, urn, rock, rockLooks, paintPillar, cavern, templeStone, fissures, seal,
    surroundings, forgeBackdrop, columnLooks, statueLooks, gardenBackdrop, gardenInlay
  });
})(this);
