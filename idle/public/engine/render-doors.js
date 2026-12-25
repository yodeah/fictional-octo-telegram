// Catacomb doors, the stair and the walk to them.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const { sx, sy, clamp, mix, ink, glow, blob, Z, ease } = D;

  // ---- Catacomb doors (docs/catacombs.md, "Doors on the map") ----
  // The doors stand on the far side of the floor and the stair down on the near side. Where they are
  // comes from the room's doorSpots: one door takes the middle, two the sides.

  const DOOR = { wide: 2, tall: 2.5, sign: 3.45 };

  function places(count) {
    const spots = S.arena.doorSpots ?? [];
    return {
      doors: (count === 1 ? [spots[1]] : count === 2 ? [spots[0], spots[2]] : spots.slice(0, count)).filter(Boolean),
      stair: { x: 0, y: +(S.arena.b * .8).toFixed(2) }
    };
  }

  // Where a point of the floor, `high` units up, is on the canvas, in CSS pixels, as last drawn.
  const view = { x: 0, y: 0, z: 1 };
  const screen = (x, y, high = 0) => ({ x: view.x + sx(x) * view.z, y: view.y + sy(y, high) * view.z });

  // A walk round the room's stone and pits: a breadth-first search on a half-unit grid, then the
  // corners it doesn't need are cut.
  function route(from, to) {
    const CELL = .5, BODY = .5;
    const gap = (x, y) => Math.min(9, ...S.arena.obstacles.map(o => {
      const dx = (o.x2 ?? o.x) - o.x, dy = (o.y2 ?? o.y) - o.y;
      const t = dx || dy ? clamp(((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy), 0, 1) : 0;
      return Math.hypot(x - o.x - dx * t, y - o.y - dy * t) - o.r;
    }));
    const clear = (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .2);
      for (let i = 1; i < n; i++) if (gap(mix(a.x, b.x, i / n), mix(a.y, b.y, i / n)) < BODY) return false;
      return true;
    };
    if (clear(from, to)) return [from, to];
    const cell = p => [Math.round(p.x / CELL), Math.round(p.y / CELL)];
    const [gx, gy] = cell(to), start = cell(from), came = new Map([[String(start), null]]), queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const [x, y] = queue[head];
      if (x === gx && y === gy) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
        // Where it is going is let in even if the grid rounds it against stone.
        if (came.has(key) || (nx !== gx || ny !== gy) && (Math.hypot(nx * CELL / (S.arena.a + .5), ny * CELL / (S.arena.b + .5)) > 1 || gap(nx * CELL, ny * CELL) < BODY)) continue;
        came.set(key, [x, y]);
        queue.push([nx, ny]);
      }
    }
    const path = [to];
    for (let at = came.get(`${gx},${gy}`); at && came.get(String(at)); at = came.get(String(at))) path.unshift({ x: at[0] * CELL, y: at[1] * CELL });
    path.unshift(from);
    for (let i = 0; i < path.length - 2;) if (clear(path[i], path[i + 2])) path.splice(i + 1, 1); else i++;
    return path;
  }

  // Steps cut into the floor, climbing toward the viewer, with a little of the light above on them.
  function drawStair(at, lit) {
    const x = sx(at.x), y = sy(at.y), w = S.unit * 2.4, step = S.unit * .24;
    S.ctx.save();
    S.ctx.fillStyle = ink;
    S.ctx.fillRect(x - w / 2 - S.unit * .14, y - step * 3 - S.unit * .14, w + S.unit * .28, step * 6 + S.unit * .28);
    ['#241f27', '#3a3340', '#554b58', '#766a75', '#9d8f94', '#c2b4a8'].forEach((color, i) => {
      const inset = S.unit * .04 * (5 - i);
      S.ctx.fillStyle = color;
      S.ctx.fillRect(x - w / 2 + inset, y - step * 3 + step * i, w - inset * 2, step - Math.max(1, S.unit * .05));
    });
    S.ctx.globalCompositeOperation = 'lighter';
    glow(x, y + step * 2, S.unit * 1.6, '255,226,170', lit ? .4 : .14);
    S.ctx.restore();
  }

  // What waits behind a door: blades (fight), crown (elite), basin (font), coins (hoard), the
  // keeper's three heads, hammer or lantern (boss).
  function drawSign(kind, x, y, r, boss) {
    const color = { fight: '#d9e4ea', elite: '#ffd75e', font: '#7fffe0', hoard: '#ffc94a', boss: '#ff6a52' }[kind];
    const path = (points, fill = color) => {
      S.ctx.beginPath();
      points.forEach(([px, py], i) => S.ctx[i ? 'lineTo' : 'moveTo'](x + px * r, y + py * r));
      S.ctx.closePath();
      S.ctx.fillStyle = fill;
      S.ctx.fill();
    };
    const dot = (px, py, size, fill = color) => blob(S.ctx, x + px * r, y + py * r, size * r, fill);
    dot(0, 0, 1, ink);
    dot(0, 0, .9, '#2a2230');
    S.ctx.strokeStyle = color;
    S.ctx.lineWidth = Math.max(1.5, r * .09);
    S.ctx.beginPath();
    S.ctx.arc(x, y, r * .9, 0, Math.PI * 2);
    S.ctx.stroke();
    if (kind === 'fight') {
      for (const s of [1, -1]) {
        path([[.56 * s, -.6], [.6 * s, -.36], [-.22 * s, .38], [-.38 * s, .22]]);
        path([[-.1 * s, .14], [-.52 * s, .2], [-.2 * s, .52]], '#c99a52');
        dot(-.48 * s, .48, .11, '#c99a52');
      }
    } else if (kind === 'elite') {
      path([[-.62, .34], [-.66, -.44], [-.3, -.08], [0, -.6], [.3, -.08], [.66, -.44], [.62, .34]]);
      path([[-.62, .42], [.62, .42], [.62, .58], [-.62, .58]]);
    } else if (kind === 'font') {
      path([[-.64, -.02], [.64, -.02], [.42, .32], [.14, .38], [.2, .6], [-.2, .6], [-.14, .38], [-.42, .32]], '#c9c2ac');
      path([[0, -.68], [.2, -.3], [0, -.14], [-.2, -.3]]);
      for (const s of [-1, 1]) dot(.36 * s, -.24, .08);
    } else if (kind === 'hoard') {
      for (const [px, py] of [[-.3, .28], [.3, .28], [0, -.22]]) {
        dot(px, py, .34, ink);
        dot(px, py, .28);
        dot(px, py, .13, '#a87818');
      }
    } else if (boss === 'bellows-keeper') {
      path([[-.56, -.54], [.3, -.54], [.3, -.06], [-.56, -.06]]);
      path([[-.21, -.1], [-.03, -.1], [-.03, .64], [-.21, .64]], '#c99a52');
      path([[.42, .58], [.2, .34], [.36, .04], [.44, .22], [.58, -.14], [.68, .34], [.58, .56]], '#ffb02e');
    } else if (boss === 'pale-warden') {
      // A lantern: ring, pointed cap, glass that swells and narrows, one flame.
      S.ctx.beginPath();
      S.ctx.arc(x, y - r * .56, r * .15, 0, Math.PI * 2);
      S.ctx.stroke();
      path([[-.46, -.24], [0, -.48], [.46, -.24]]);
      path([[-.3, -.22], [.3, -.22], [.46, .16], [.24, .46], [-.24, .46], [-.46, .16]], '#ffe8a0');
      path([[0, -.14], [.16, .14], [.1, .32], [-.1, .32], [-.16, .14]], '#e0661c');
      path([[-.3, .46], [.3, .46], [.2, .62], [-.2, .62]]);
    } else {
      for (const [px, py, s] of [[-.44, .08, .7], [.44, .08, .7], [0, -.06, 1]]) {
        path([[-.3, -.14], [-.34, -.54], [-.1, -.24], [.1, -.24], [.34, -.54], [.3, -.14], [.12, .5], [-.12, .5]].map(([a, b]) => [px + a * s, py + b * s]));
        for (const e of [-1, 1]) dot(px + .11 * e * s, py, .07 * s, ink);
      }
    }
  }

  // A stone arch with an iron grate that grinds up as `open` goes from 0 to 1; the sign lights with it.
  function drawDoor(at, kind, open, chosen, seeThrough, boss) {
    const x = sx(at.x), foot = sy(at.y), w = S.unit * DOOR.wide / 2, tall = S.unit * DOOR.tall * Z, spring = foot - tall + w * .8;
    const arch = (half, lift) => {
      S.ctx.beginPath();
      S.ctx.moveTo(x - half, foot);
      S.ctx.lineTo(x - half, spring);
      S.ctx.ellipse(x, spring, half, half * .8 + lift, 0, Math.PI, Math.PI * 2);
      S.ctx.lineTo(x + half, foot);
      S.ctx.closePath();
    };
    const line = width => {
      S.ctx.strokeStyle = ink;
      S.ctx.lineWidth = width;
      S.ctx.stroke();
    };
    S.ctx.save();
    S.ctx.globalAlpha = seeThrough ? .4 : 1;
    S.ctx.fillStyle = 'rgba(0,8,12,.5)';
    S.ctx.beginPath();
    S.ctx.ellipse(x, foot, w * 1.5, w * .42, 0, 0, Math.PI * 2);
    S.ctx.fill();
    arch(w, S.unit * .1);
    S.ctx.fillStyle = chosen ? '#c8a45c' : '#7b7684';
    S.ctx.fill();
    line(S.unit * .09);
    const inner = w * .7;
    arch(inner, 0);
    S.ctx.fillStyle = '#08060c';
    S.ctx.fill();
    line(S.unit * .07);
    S.ctx.save();
    arch(inner, 0);
    S.ctx.clip();
    if (open > 0) {
      S.ctx.globalCompositeOperation = 'lighter';
      glow(x, foot - S.unit * .3, S.unit * 1.3, kind === 'font' ? '80,255,215' : kind === 'boss' ? '255,90,60' : '255,170,90', .5 * open);
      S.ctx.globalCompositeOperation = 'source-over';
    }
    const up = (tall + S.unit * .2) * ease(open);
    for (const [width, color] of [[S.unit * .14, ink], [S.unit * .07, '#8b929c']]) {
      S.ctx.strokeStyle = color;
      S.ctx.lineWidth = width;
      S.ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        S.ctx.moveTo(x + i * inner * .42, foot - tall - up);
        S.ctx.lineTo(x + i * inner * .42, foot - up);
      }
      for (const h of [.25, .65]) {
        S.ctx.moveTo(x - inner, foot - tall * h - up);
        S.ctx.lineTo(x + inner, foot - tall * h - up);
      }
      S.ctx.stroke();
    }
    S.ctx.restore();
    // The joints of the arch.
    S.ctx.beginPath();
    for (const a of [1.2, 1.4, 1.6, 1.8]) {
      const c = Math.cos(a * Math.PI), s = Math.sin(a * Math.PI);
      S.ctx.moveTo(x + c * inner, spring + s * inner * .8);
      S.ctx.lineTo(x + c * w, spring + s * (w * .8 + S.unit * .1));
    }
    line(S.unit * .05);
    S.ctx.restore();
    if (open > 0) {
      const y = sy(at.y, DOOR.sign), r = S.unit * .58 * (chosen ? 1.14 : 1);
      S.ctx.save();
      S.ctx.globalAlpha = open;
      if (chosen) glow(x, y, r * 2.4, '255,220,140', .6);
      drawSign(kind, x, y, r, boss);
      S.ctx.restore();
    }
  }

  Object.assign(D, { DOOR, places, view, drawStair, drawDoor, screen, route });
})(this);
