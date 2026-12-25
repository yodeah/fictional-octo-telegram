// What is written on the floor: wind-ups, catacomb traps and boss spells.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    sx, sy, looks, glow, clamp, reducedMotion, ink, shape, damageSize, reactions, rand, mix, orb,
    makeCanvas, K, Z, headroom
  } = D;

  // ---- Ground markings ----

  function groundPath(points) {
    S.ctx.beginPath();
    points.forEach(([x, y], i) => S.ctx[i ? 'lineTo' : 'moveTo'](sx(x), sy(y)));
    S.ctx.closePath();
  }

  function sector(x, y, angle, reach, spread) {
    const points = [[x, y]];
    for (let i = 0; i <= 16; i++) {
      const a = angle - spread / 2 + spread * i / 16;
      points.push([x + Math.cos(a) * reach, y + Math.sin(a) * reach]);
    }
    return points;
  }

  const circle = (x, y, r) => Array.from({ length: 36 }, (_, i) =>
    [x + Math.cos(i / 36 * Math.PI * 2) * r, y + Math.sin(i / 36 * Math.PI * 2) * r]);

  // Wind-ups are written on the floor so a dodge reads as a choice.
  function telegraph(f) {
    const a = f.action;
    if (!a || a.t >= a.windup || a.shape === 'self') return;
    const t = a.t / a.windup;
    const rgb = looks[f.team].glow;
    const paint = (points, alpha, line = true) => {
      groundPath(points);
      S.ctx.fillStyle = `rgba(${rgb},${alpha})`;
      S.ctx.fill();
      if (!line) return;
      S.ctx.strokeStyle = `rgba(${rgb},.75)`;
      // A big attacker's mark is drawn heavier; its area is the real one.
      S.ctx.lineWidth = 1.5 * (f.size ?? 1);
      S.ctx.stroke();
    };
    if (a.shape === 'slam') {
      const x = f.x + Math.cos(a.angle) * a.reach, y = f.y + Math.sin(a.angle) * a.reach;
      paint(circle(x, y, a.radius), .1);
      paint(circle(x, y, a.radius * t), .26, false);
    } else if (a.shape === 'nova' || a.shape === 'spin') {
      paint(circle(f.x, f.y, a.reach), .08);
      paint(circle(f.x, f.y, a.reach * t), .2, false);
    } else if (a.shape === 'bolt') {
      const c = Math.cos(a.angle), s = Math.sin(a.angle);
      S.ctx.strokeStyle = `rgba(${rgb},${.25 + t * .5})`;
      S.ctx.lineWidth = 1 + t * 2;
      S.ctx.setLineDash([8, 8]);
      S.ctx.beginPath();
      S.ctx.moveTo(sx(f.x + c * .8), sy(f.y + s * .8));
      S.ctx.lineTo(sx(f.x + c * 5), sy(f.y + s * 5));
      S.ctx.stroke();
      S.ctx.setLineDash([]);
    } else {
      paint(sector(f.x, f.y, a.angle, a.reach + .3, a.spread), .09);
      paint(sector(f.x, f.y, a.angle, (a.reach + .3) * t, a.spread), .22, false);
    }
  }

  // ---- Catacomb traps ----
  // duel.traps (sim.js) says where each is and what it is doing; `since` is seconds in that state.
  const square = (x, y, half) => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
  const holes = trap => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(k => [trap.x + i * trap.r * .42, trap.y + k * trap.r * .42]));

  function floorShape(points, fill, stroke, wide = 2) {
    groundPath(points);
    if (fill) { S.ctx.fillStyle = fill; S.ctx.fill(); }
    if (stroke) { S.ctx.strokeStyle = stroke; S.ctx.lineWidth = wide; S.ctx.stroke(); }
  }

  function ember(x, y, z, radius, rgb, alpha) {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    glow(sx(x), sy(y, z), S.unit * radius, rgb, alpha);
    S.ctx.restore();
  }

  // What lies in the floor, under the fighters and under any warning.
  function trapFloor(duel, trap) {
    const { x, y, r, state } = trap;
    const since = duel.time - (trap.from ?? 0);
    const share = state === 'warning' ? clamp(since / trap.warn, 0, 1) : 0;
    if (trap.kind === 'pool') {
      if (state !== 'striking') return;
      // Molten iron, crusting over as it cools.
      const spread = Math.min(1, since / .2), cool = clamp((trap.until - duel.time) / .9, 0, 1);
      const rim = Array.from({ length: 22 }, (_, i) => {
        const a = i / 22 * Math.PI * 2, k = r * spread * (.93 + .09 * Math.sin(i * 2.7 + x));
        return [x + Math.cos(a) * k, y + Math.sin(a) * k];
      });
      S.ctx.save();
      S.ctx.globalAlpha = .35 + .65 * cool;
      floorShape(rim, '#8a2408', '#2a0c08', 4);
      floorShape(circle(x, y, r * .74 * spread), '#e05a10');
      floorShape(circle(x + .1, y - .08, r * .42 * spread), '#ffb02e');
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + x, d = r * (.2 + (i % 3) * .2), bubble = reducedMotion ? .6 : (S.clock * 1.6 + i * .31) % 1;
        floorShape(circle(x + Math.cos(a) * d, y + Math.sin(a) * d, .06 + bubble * .13), '#ffe08a', '#c2410c', 1.5);
      }
      ember(x, y, 0, r * 1.8, '255,110,30', .45);
      S.ctx.restore();
    } else if (trap.kind === 'spike') {
      const half = r * .68, sunk = state === 'warning' || state === 'striking';
      floorShape(square(x, y, half + .1), '#17141a', ink, 2);
      floorShape(square(x, y, sunk ? half - .1 : half), sunk ? '#4a2420' : '#6a6670', sunk ? '#ff9a3a' : '#a39dab', 2);
      for (const [hx, hy] of holes(trap)) floorShape(circle(hx, hy, .09), '#120d10');
      if (state === 'warning') ember(x, y, 0, r * 1.7, '255,120,40', .25 + share * .45);
    } else if (trap.kind === 'vent') {
      floorShape(circle(x, y, r * .72), '#1b1213', '#8a7468', 3);
      const hot = state === 'warning' ? share : state === 'striking' ? 1 : state === 'resting' ? Math.max(0, .6 - since * .3) : 0;
      if (hot) ember(x, y, 0, r * 1.5, '255,110,30', hot * .75);
      S.ctx.strokeStyle = hot > .3 ? '#ffb04a' : '#6e5c56';
      S.ctx.lineWidth = Math.max(2, S.unit * .1);
      for (let i = -2; i <= 2; i++) {
        const dx = i * r * .26, dy = Math.sqrt(Math.max(0, (r * .7) ** 2 - dx * dx));
        S.ctx.beginPath();
        S.ctx.moveTo(sx(x + dx), sy(y - dy));
        S.ctx.lineTo(sx(x + dx), sy(y + dy));
        S.ctx.stroke();
      }
    } else if (trap.kind === 'masonry') {
      if (state === 'warning') {
        floorShape(circle(x, y, r * (.35 + share * .5)), `rgba(4,2,6,${.3 + share * .4})`);
        S.ctx.setLineDash([6, 7]);
        floorShape(circle(x, y, r * (1.25 - share * .25)), null, '#e8d6b0', 3);
        S.ctx.setLineDash([]);
      } else if (state === 'striking' || state === 'resting') {
        const fade = state === 'resting' ? clamp((trap.rest - since) / 1.5, 0, 1) : 1;
        S.ctx.save();
        S.ctx.globalAlpha = fade;
        floorShape(circle(x, y, r * .8), 'rgba(20,14,12,.45)');
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, d = r * (.15 + (i % 4) * .2), size = .14 + (i % 3) * .09;
          floorShape(square(x + Math.cos(a) * d, y + Math.sin(a) * d, size), i % 2 ? '#8d857a' : '#6c655e', ink, 1.5);
        }
        S.ctx.restore();
      }
    } else if (trap.kind === 'bolt') {
      // The groove it shoots along, and the stone mouth in the wall.
      const c = Math.cos(trap.angle), end = x + c * trap.reach;
      S.ctx.setLineDash([10, 9]);
      S.ctx.strokeStyle = 'rgba(40,24,20,.55)';
      S.ctx.lineWidth = 3;
      S.ctx.beginPath();
      S.ctx.moveTo(sx(x), sy(y));
      S.ctx.lineTo(sx(end), sy(y));
      S.ctx.stroke();
      S.ctx.setLineDash([]);
      floorShape(square(x, y, .45), '#4c4648', ink, 2);
      floorShape(square(x + c * .2, y, .2), state === 'warning' || state === 'striking' ? '#ffb04a' : '#150f12', ink, 1.5);
      if (state === 'warning') ember(x, y, .2, 1.1, '255,150,50', .3 + share * .6);
    } else if (trap.kind === 'pit') {
      const hot = state === 'striking';
      S.ctx.setLineDash([9, 8]);
      floorShape(circle(x, y, r + .28), null, hot ? '#fff0a0' : `rgba(255,150,50,${.55 + Math.sin(S.clock * 3) * .2})`, hot ? 6 : 3);
      S.ctx.setLineDash([]);
    }
  }

  // What stands up out of a trap or drops into it, drawn in depth order with the fighters.
  function trapAbove(duel, trap) {
    const { x, y, r, state } = trap;
    const since = duel.time - (trap.from ?? 0);
    if (trap.kind === 'spike' && (state === 'striking' || state === 'resting')) {
      const tall = state === 'striking' ? Math.min(1, since / .07) : Math.max(0, 1 - since / .5);
      if (tall) for (const [hx, hy] of holes(trap)) {
        shape([[hx - .11, hy, 0], [hx, hy, 1.15 * tall], [hx + .11, hy, 0]], '#d9d6de');
      }
    } else if (trap.kind === 'vent' && state === 'striking') {
      const out = clamp(1 - (since - trap.strike * .6) / (trap.strike * .4), 0, 1) * Math.min(1, since / .08);
      for (let i = 0; i < 9; i++) {
        const lift = i * .3 * out, sway = reducedMotion ? 0 : Math.sin(S.clock * 17 + i * 1.7) * .16;
        ember(x + sway, y, lift, r * (1 - i * .07) * 1.1, i < 3 ? '255,235,150' : i < 6 ? '255,150,40' : '230,60,20', .75 * out);
      }
    } else if (trap.kind === 'masonry' && state === 'warning') {
      // The block drops over the last third of the warning.
      const fall = clamp((since / trap.warn - .65) / .35, 0, 1);
      if (fall) stoneBlock(x, y, 7 * (1 - fall * fall), .62);
    } else if (trap.kind === 'masonry' && state === 'striking') {
      stoneBlock(x, y, 0, .62);
    } else if (trap.kind === 'bolt' && state === 'striking') {
      const c = Math.cos(trap.angle), head = trap.reach * clamp(since / (trap.strike * .6), 0, 1), tail = Math.max(0, head - 2.2);
      for (const [color, wide] of [[ink, 8], ['#f4e2b8', 4]]) {
        S.ctx.strokeStyle = color;
        S.ctx.lineWidth = wide;
        S.ctx.beginPath();
        S.ctx.moveTo(sx(x + c * tail), sy(y, .9));
        S.ctx.lineTo(sx(x + c * head), sy(y, .9));
        S.ctx.stroke();
      }
      ember(x + c * head, y, .9, .6, '255,220,150', .8);
    }
  }

  function stoneBlock(x, y, z, half) {
    const d = half * .7, tall = half * 1.5;
    shape([[x - half, y + d, z], [x + half, y + d, z], [x + half, y + d, z + tall], [x - half, y + d, z + tall]], '#6f685f');
    shape([[x - half, y + d, z + tall], [x + half, y + d, z + tall], [x + half, y - d, z + tall], [x - half, y - d, z + tall]], '#a59c8e');
  }

  function trapBurst(duel, e) {
    const trap = duel.traps?.[e.trap];
    if (!trap || e.state !== 'striking') return;
    if (trap.kind === 'spike') {
      D.spray(e.x, e.y, .2, 18, ['#ffffff', '#d9d6de', '#8f8470'], { speed: 2.4, up: 2.5, size: .07, life: .4 });
      D.jolt(.12);
    } else if (trap.kind === 'masonry') {
      S.rings.push({ x: e.x, y: e.y, z: .05, r: .4, to: e.r + .6, age: 0, life: .4, color: '#d8c49c' });
      D.spray(e.x, e.y, .2, 40, ['#a59c8e', '#8f8470', '#5d5648'], { speed: 4.5, up: 3, size: .13, life: .7 });
      D.jolt(.35);
    } else if (trap.kind === 'vent' || trap.kind === 'pit') {
      D.spray(e.x, e.y, .2, 30, ['#ffb02e', '#ff6a1f', '#fff3c0'], { speed: 2.5, up: 5, gravity: 3, glowing: true, size: .09, life: .6 });
      D.jolt(.15);
    }
  }

  function trapWound(duel, e, who) {
    const trap = duel.traps?.[e.trap];
    if (!trap) return;
    const fire = trap.kind === 'vent' || trap.kind === 'pit' || trap.kind === 'pool';
    D.floater(who, e.damage ? String(e.damage) : 'WARDED', '#ffc46a', e.damage ? damageSize(e.damage) : .9, trap.name.toUpperCase());
    if (!e.damage) return;
    reactions.set(who, { time: duel.time, direction: 1 });
    who.vx += e.dirX * 4;
    who.vy += e.dirY * 4;
    if (fire) D.spray(who.x, who.y, 1.1, 16, ['#ffb02e', '#ff6a1f', '#ffe0a0'], { speed: 2, up: 3, gravity: -1, glowing: true, size: .07, life: .5 });
    else {
      D.spray(who.x, who.y, 1, 22, D.bloods, { dirX: e.dirX, dirY: e.dirY, speed: 3.5, up: 3, stain: true, size: .08, life: .8 });
      for (let i = 0; i < 6; i++) D.stain(who.x + rand(-.5, .5), who.y + rand(-.5, .5), rand(.05, .16));
    }
  }

  // A boss spell's marked floor: a hard bright edge, and a fill that grows until it goes off.
  function warningMark(w, time) {
    const t = clamp((time - w.from) / (w.at - w.from), 0, 1);
    // A trap's mark is amber, whatever set it off.
    // A burning pool is drawn as itself (trapFloor).
    if (w.lasting) return;
    const rgb = w.trap !== undefined ? '255,190,50' : spellColors[w.cast] ?? '255,70,60';
    const paint = (points, alpha, line) => {
      groundPath(points);
      S.ctx.fillStyle = `rgba(${rgb},${alpha})`;
      S.ctx.fill();
      if (!line) return;
      // Dark under light, so the edge shows on water, stone and grass alike.
      for (const [color, wide] of [['rgba(10,4,12,.8)', 6], [`rgb(${rgb})`, 3]]) {
        S.ctx.strokeStyle = color;
        S.ctx.lineWidth = wide;
        S.ctx.stroke();
      }
    };
    if (w.cone !== undefined) {
      paint(sector(w.x, w.y, w.cone, w.reach, w.spread), .18, true);
      if (t < 1) paint(sector(w.x, w.y, w.cone, w.reach * t, w.spread), .3, false);
      return;
    }
    if (!w.angles) {
      for (const spot of w.spots ?? [w]) {
        paint(circle(spot.x, spot.y, w.r), .2, true);
        if (t < 1) paint(circle(spot.x, spot.y, w.r * t), .32, false);
      }
      return;
    }
    for (const angle of w.angles) {
      const c = Math.cos(angle), s = Math.sin(angle), at = (along, side) => [w.x + c * along - s * side, w.y + s * along + c * side];
      const lane = length => [at(.8, -w.half), at(length, -w.half), at(length, w.half), at(.8, w.half)];
      paint(lane(w.reach), .16, true);
      paint(lane(.8 + (w.reach - .8) * t), .34, false);
      // Stoke: the vents down its lane, lighting one after another.
      if (w.cast !== 'stoke') continue;
      for (let along = 1.8, k = 0; along < w.reach; along += 1.7, k++) {
        const [x, y] = at(along, 0), lit = t * w.reach > along;
        if (!onFloor(x, y)) continue;
        floorShape(circle(x, y, .55), '#1b1213', '#8a7468', 2);
        S.ctx.strokeStyle = lit ? '#ffb04a' : '#6e5c56';
        S.ctx.lineWidth = Math.max(2, S.unit * .08);
        for (let i = -1; i <= 1; i++) {
          S.ctx.beginPath();
          S.ctx.moveTo(sx(x + i * .2), sy(y - .34));
          S.ctx.lineTo(sx(x + i * .2), sy(y + .34));
          S.ctx.stroke();
        }
        if (lit) ember(x, y, 0, .8, '255,120,40', .55);
      }
    }
  }

  const spellColors = { howl: '205,130,255', fire: '255,150,40', slag: '255,130,30', stoke: '255,110,30', chain: '255,190,80', light: '190,235,255', judge: '255,232,150', gaze: '140,215,255' };
  const onFloor = (x, y) => Math.hypot(x / S.arena.a, y / S.arena.b) < 1;

  // Molten iron on its way down to each marked circle, over the last part of the windup.
  function lobs(duel, items) {
    for (const w of duel.warnings ?? []) {
      if (w.cast !== 'slag' || w.lasting) continue;
      const by = duel.fighters[w.who], u = (duel.time - (w.at - .5)) / .5;
      if (u < 0 || u >= 1) continue;
      for (const spot of w.spots) {
        const x = mix(by.x, spot.x, u), y = mix(by.y, spot.y, u), z = 2.6 * (1 - u) + Math.sin(u * Math.PI) * 2.6;
        items.push({ y, draw: () => {
          for (let i = 3; i >= 0; i--) {
            const v = Math.max(0, u - i * .05);
            ember(mix(by.x, spot.x, v), mix(by.y, spot.y, v), 2.6 * (1 - v) + Math.sin(v * Math.PI) * 2.6, .6 - i * .1, '255,130,30', .9 - i * .2);
          }
          orb([x, y, z], .26, '#ff8a1e');
          orb([x - .05, y, z + .06], .12, '#fff0b0', false);
        } });
      }
    }
  }

  // Judgement's light, painted once as brightness on black so that two lights can be compared: where
  // they overlap, the stronger one counts, not the sum, and the picture never burns out to white.
  const BEAM_HIGH = 3.5, BEAM_WIDE = .75, LIGHT_RES = 24;
  let beamStamp, poolStamp, lightLayer;
  function lightStamp(w, h, strength) {
    const stamp = makeCanvas(w, h), g = stamp.getContext('2d'), image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = strength((x + .5) / w, (y + .5) / h), at = (y * w + x) * 4;
        // Gold at the edges, nearly white only in the heart of it.
        image.data.set([255 * i, (195 + 45 * i) * i, (80 + 120 * i) * i, 255], at);
      }
    }
    g.putImageData(image, 0, 0);
    return stamp;
  }

  // Screens one stamp over every spot, `half` to each side of it, `top` above and `bottom` below.
  function shine(spots, stamp, half, top, bottom, alpha) {
    if (alpha <= 0) return;
    const at = spots.map(s => [s.x - half, s.y * K - top]);
    const x0 = Math.min(...at.map(a => a[0])), y0 = Math.min(...at.map(a => a[1]));
    const w = Math.max(...at.map(a => a[0])) - x0 + half * 2, h = Math.max(...at.map(a => a[1])) - y0 + top + bottom;
    lightLayer ??= makeCanvas(1, 1);
    // Setting the size clears it.
    lightLayer.width = Math.ceil(w * LIGHT_RES);
    lightLayer.height = Math.ceil(h * LIGHT_RES);
    const g = lightLayer.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, lightLayer.width, lightLayer.height);
    g.globalCompositeOperation = 'lighten';
    for (const [x, y] of at) g.drawImage(stamp, (x - x0) * LIGHT_RES, (y - y0) * LIGHT_RES, half * 2 * LIGHT_RES, (top + bottom) * LIGHT_RES);
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'screen';
    S.ctx.globalAlpha = alpha;
    S.ctx.drawImage(lightLayer, x0 * S.unit, y0 * S.unit, lightLayer.width / LIGHT_RES * S.unit, lightLayer.height / LIGHT_RES * S.unit);
    S.ctx.restore();
  }

  // Judgement going off: light falls on each marked spot, behind whoever stands in it, so the fighters
  // stay in sight. A short glow stays on the flagstones.
  function judgement(duel, c, items) {
    const flash = clamp(1 - (c.age - .12) / .3, 0, 1), glowing = clamp(1 - (c.age - .12) / (c.life - .12), 0, 1);
    const half = c.r * BEAM_WIDE, foot = half * K, high = BEAM_HIGH * Z;
    // The light's round foot lies on the floor; above it, it thins out to nothing at the top.
    beamStamp ??= lightStamp(48, 128, (u, v) => {
      const height = high - v * (high + foot), across = u * 2 - 1, under = Math.min(0, height) / foot;
      // A column with soft edges and a bright heart.
      const edge = clamp((1 - Math.hypot(across, under)) / .4, 0, 1), heart = Math.max(0, 1 - (across / .35) ** 2 - under * under);
      return (.58 * edge * edge * (3 - 2 * edge) + .32 * heart) * (1 - Math.max(0, height) / high) ** .8;
    });
    poolStamp ??= lightStamp(64, 64, (u, v) => .4 * Math.max(0, 1 - (u * 2 - 1) ** 2 - (v * 2 - 1) ** 2));
    shine(c.spots, poolStamp, c.r, c.r * K, c.r * K, glowing);
    // One depth for all of them: behind each spot's middle and behind anyone standing in one.
    const caught = duel.fighters.filter(f => !f.dead && c.spots.some(s => Math.hypot(f.x - s.x, f.y - s.y) < c.r + .5));
    items.push({ y: Math.min(...c.spots.map(s => s.y - .3), ...caught.map(f => f.y - .03)), draw: () => {
      shine(c.spots, beamStamp, half, high, foot, flash);
      S.ctx.save();
      S.ctx.strokeStyle = '#fff3c4';
      S.ctx.lineWidth = Math.max(1.5, S.unit * .06);
      S.ctx.globalAlpha = glowing;
      for (const spot of c.spots) {
        groundPath(circle(spot.x, spot.y, c.r));
        S.ctx.stroke();
      }
      S.ctx.restore();
    } });
  }

  // What a spell leaves to see once it has gone off.
  function drawCasts(duel, dt, items) {
    S.casts = S.casts.filter(c => (c.age += dt) < c.life);
    for (const c of S.casts) {
      const fade = 1 - c.age / c.life;
      if (c.kind === 'stoke') {
        for (let along = 1.2; along < c.reach; along += .85) {
          const x = c.x + Math.cos(c.angle) * along, y = c.y + Math.sin(c.angle) * along;
          if (onFloor(x, y)) items.push({ y, draw: () => {
            const up = Math.min(1, c.age / .08) * fade;
            for (let i = 0; i < 7; i++) ember(x + (reducedMotion ? 0 : Math.sin(S.clock * 19 + i * 2 + along) * .18), y, i * .36 * up, .95 - i * .09, i < 2 ? '255,235,150' : i < 5 ? '255,140,40' : '225,60,20', .8 * fade);
          } });
        }
      } else if (c.kind === 'judge') {
        judgement(duel, c, items);
      } else if (c.kind === 'gaze') {
        S.ctx.save();
        S.ctx.globalCompositeOperation = 'lighter';
        for (const k of [1, .72, .46]) {
          groundPath(sector(c.x, c.y, c.angle, c.reach * k * Math.min(1, c.age / .12 + .3), c.spread));
          S.ctx.fillStyle = `rgba(150,220,255,${.2 * fade})`;
          S.ctx.fill();
        }
        S.ctx.restore();
      } else if (c.kind === 'chain') {
        const by = duel.fighters[c.who], to = duel.fighters[c.target];
        // Thrown out to the end of its lane, or taut on whoever it caught.
        const end = to ? { x: to.x, y: to.y } : { x: by.x + Math.cos(c.angle) * c.reach * fade, y: by.y + Math.sin(c.angle) * c.reach * fade };
        items.push({ y: Math.max(by.y, end.y) + .01, draw: () => {
          const links = Math.max(6, Math.round(Math.hypot(end.x - by.x, end.y - by.y) * 4));
          for (let k = 0; k <= links; k++) {
            const u = k / links, x = mix(by.x, end.x, u), y = mix(by.y, end.y, u), z = mix(1.9, 1.1, u);
            orb([x, y, z], k % 2 ? .1 : .13, k % 2 ? '#c9c2cc' : '#7a7280');
          }
          ember(end.x, end.y, 1.1, .7, '255,150,50', .8);
        } });
      }
    }
  }

  // Held by the Cold Gaze: a ring of frost and shards round the feet.
  function rootMark(duel, f) {
    if (f.dead || !(f.rootUntil > duel.time)) return;
    ember(f.x, f.y, .1, 1.2, '150,215,255', .6);
    floorShape(circle(f.x, f.y, .8), 'rgba(170,225,255,.22)', '#cfefff', 2);
    for (let i = 0; i < 7; i++) {
      const a = i * .9 + .3, x = f.x + Math.cos(a) * .62, y = f.y + Math.sin(a) * .5;
      shape([[x - .12, y, 0], [x + Math.cos(a) * .1, y, .5 + (i % 3) * .16], [x + .12, y, 0]], '#d8f2ff');
    }
  }

  // Over a scared fighter's head.
  function fearMark(duel, f) {
    if (f.dead || !(f.fearUntil > duel.time)) return;
    // Over the fighter's bar where there is one, so the two don't cross.
    const bar = D.bars.get(f.index);
    const x = sx(f.x), y = Math.min(sy(f.y, headroom(f)), bar ? bar.y : Infinity) - S.unit * .2 + (reducedMotion ? 0 : Math.sin(S.clock * 22) * S.unit * .05);
    S.ctx.save();
    S.ctx.font = `900 ${Math.max(18, S.unit * .75)}px "Trebuchet MS", sans-serif`;
    S.ctx.textAlign = 'center';
    S.ctx.lineJoin = 'round';
    S.ctx.strokeStyle = ink;
    S.ctx.lineWidth = 5;
    S.ctx.strokeText('!!', x, y);
    S.ctx.fillStyle = '#e9dcff';
    S.ctx.fillText('!!', x, y);
    S.ctx.restore();
  }

  Object.assign(D, {
    groundPath, trapBurst, trapWound, trapFloor, warningMark, telegraph, rootMark, trapAbove, lobs,
    drawCasts, fearMark, circle
  });
})(this);
