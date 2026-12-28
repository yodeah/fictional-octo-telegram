// Weapon smears and projectiles.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    sy, sx, ease, mix, clamp, hexRgb, looks, shape, crescent, K, burstArt, spells, limb, orb, glow,
    steel, spray
  } = D;

  // Drawn over the blood in normal blending, turned so that +x is the way the blow travels on screen.
  function drawBlow(hit, t) {
    const along = Math.atan2(sy(hit.y + hit.dirY) - sy(hit.y), sx(hit.x + hit.dirX) - sx(hit.x));
    const size = S.unit * hit.size;
    const core = hit.glance ? '#c3ccd1' : '#fff6e8';
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'source-over';
    S.ctx.globalAlpha = (1 - t * t) * (hit.glance ? .8 : 1);
    S.ctx.translate(sx(hit.x), sy(hit.y, hit.z));
    S.ctx.rotate(along);
    S.ctx.lineJoin = 'round';
    S.ctx.strokeStyle = 'rgba(40,4,16,.75)';
    S.ctx.lineWidth = Math.max(1, S.unit * .035);
    S.ctx.fillStyle = core;
    S.ctx.shadowColor = `rgba(${hit.rgb},1)`;
    S.ctx.shadowBlur = S.unit * .22;
    const paint = () => { S.ctx.stroke(); S.ctx.fill(); };
    if (hit.kind === 'cut') {
      // A slash across the body, drawn from one end to the other and thinning as it fades.
      S.ctx.rotate(Math.PI / 2 + hit.tilt);
      const half = size * .7, end = -half + half * 2 * ease(Math.min(1, .35 + t * 3));
      const mid = (end - half) / 2, wide = size * .11 * (1 - t * .7), bow = size * .2;
      S.ctx.beginPath();
      S.ctx.moveTo(-half, 0);
      S.ctx.quadraticCurveTo(mid, -bow - wide, end, 0);
      S.ctx.quadraticCurveTo(mid, -bow + wide, -half, 0);
      paint();
    } else if (hit.kind === 'point') {
      // A bright dot where the point went in, with a short streak back along the thrust.
      const r = size * .13 * (1 - t * .45), tail = size * (1 - t * .6);
      S.ctx.beginPath();
      S.ctx.moveTo(-tail, 0);
      S.ctx.lineTo(0, -r * .7);
      S.ctx.lineTo(0, r * .7);
      S.ctx.closePath();
      paint();
      S.ctx.beginPath();
      S.ctx.arc(0, 0, r, 0, Math.PI * 2);
      paint();
    } else {
      // A short flat flash, lying level whichever way the blow came: squat where a slash is long.
      S.ctx.translate(-size * .18, 0);
      S.ctx.rotate(-along);
      const wide = size * .56 * ease(Math.min(1, .5 + t * 2)), high = size * .2 * (1 - t * .5);
      S.ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2, reach = i % 2 ? .5 : 1;
        S.ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * wide * reach, Math.sin(a) * high * reach);
      }
      S.ctx.closePath();
      paint();
    }
    S.ctx.restore();
  }

  // The smear a cutting blade leaves along its own path: it reaches from the top of the windup to
  // wherever the blade is now, widest at the blade, and its tail closes up after it. `over` paints only
  // the line of the blade's point, for the pass that crosses the bodies.
  function drawCutTrail(t, rgb, fade, over) {
    const { points, hit } = t.path, last = points.length - 1;
    const progress = t.strike ? (t.action.t - t.contact) / (t.action.windup + t.action.active + .06 - t.contact) : t.age / .16;
    const head = mix(hit, 1, ease(clamp(progress, 0, 1)));
    const tail = mix(.1, head, ease(clamp((t.age - .04) / (t.life - .04), 0, 1)));
    if (head - tail < .02) return;
    // The point at u along the path, `across` of the way from the blade's point toward the hand.
    const at = (u, across) => {
      const i = Math.min(last - 1, Math.floor(u * last)), q = u * last - i;
      const [x, y, z] = [0, 1, 2].map(n => mix(mix(points[i][1][n], points[i][0][n], across), mix(points[i + 1][1][n], points[i + 1][0][n], across), q));
      return [sx(t.x + x), sy(t.y + y, z)];
    };
    const band = (depth, color, strength) => {
      const paint = S.ctx.createLinearGradient(...at(tail, 0), ...at(head, 0));
      paint.addColorStop(0, `rgba(${color},0)`);
      paint.addColorStop(1, `rgba(${color},${strength})`);
      S.ctx.fillStyle = paint;
      S.ctx.beginPath();
      for (let i = 0; i <= 14; i++) S.ctx[i ? 'lineTo' : 'moveTo'](...at(mix(tail, head, i / 14), 0));
      for (let i = 14; i >= 0; i--) S.ctx.lineTo(...at(mix(tail, head, i / 14), depth * Math.sin(i / 14 * Math.PI * .5)));
      S.ctx.closePath();
      S.ctx.fill();
    };
    if (over) return band(.1, '255,255,255', fade * OVER);
    band(t.heavy ? 1 : .85, rgb, fade * .7);
    band(.45, '255,240,205', fade * .6);
    band(.14, '255,255,255', fade * .9);
  }

  // Everything but these sweeps wide enough to hide a body.
  const narrow = new Set(['streak', 'bolt', 'thrust', 'slam', 'nova', 'kick']);
  // How strongly the line of a blade shows where it crosses a body.
  const OVER = .75;

  // One sweeping smear: the whole of it, or with `over` the little that crosses the bodies.
  function drawSweep(duel, t, over) {
    const rgb = looks[t.team].glow, fade = 1 - t.age / t.life;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    if (t.path) {
      // The blade leans with a swinger who is hit, and its smear with it.
      D.leaning(duel, duel.fighters[t.who], () => drawCutTrail(t, rgb, fade, over));
    } else if (!over) {
      // A sweeping crescent, stamped flat on the plane of the swing. A backhand sweeps the other
      // way; a whirlwind carries it once round.
      const grow = ease(clamp(t.age / (t.life * .45), 0, 1));
      const spin = t.shape === 'spin', back = t.shape === 'hook';
      const art = crescent(t.team, spin ? 2.6 : t.spread, !!t.heavy);
      const size = (t.reach + .55) * S.unit;
      S.ctx.globalAlpha = fade;
      S.ctx.translate(sx(t.x), sy(t.y, 1.05));
      S.ctx.scale(1, K);
      S.ctx.rotate(t.angle + (spin ? grow * Math.PI * 2 - .75 : back ? mix(-.75, .25, grow) : mix(.75, -.25, grow)));
      S.ctx.scale(1, back ? 1 : -1);
      S.ctx.drawImage(art, -size, -size, size * 2, size * 2);
    }
    S.ctx.restore();
  }

  // Sweeps lie behind the bodies they pass: just behind the farthest fighter the blade could reach, so
  // swinger, struck and weapon stay whole. drawTrails adds the faint line that crosses in front.
  function laySweeps(duel, items) {
    for (const t of S.trails) {
      if (narrow.has(t.shape) && !t.strike) continue;
      let y = t.y;
      for (const f of duel.fighters) if (Math.hypot(f.x - t.x, f.y - t.y) < t.reach + 1) y = Math.min(y, f.y);
      items.push({ y: y - .03, draw: () => drawSweep(duel, t) });
    }
  }

  function drawTrails(duel) {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (const t of S.trails) {
      const fade = 1 - t.age / t.life;
      if (t.shape === 'streak') {
        S.ctx.strokeStyle = `rgba(190,170,255,${fade * .6})`;
        S.ctx.lineWidth = S.unit * .55 * fade;
        S.ctx.lineCap = 'round';
        S.ctx.beginPath();
        S.ctx.moveTo(sx(t.from.x), sy(t.from.y, .9));
        S.ctx.lineTo(sx(t.to.x), sy(t.to.y, .9));
        S.ctx.stroke();
        continue;
      }
      if (t.shape === 'bolt') {
        // A jagged lightning line between two bodies, flickering as it fades: a wide glow, then a white core.
        // With no second foe to jump to, the arc falls on the same one from above.
        const sky = Math.hypot(t.to.x - t.from.x, t.to.y - t.from.y) < .3;
        const path = [];
        for (let i = 0, n = 8; i <= n; i++) {
          const q = i / n, jag = i && i < n ? Math.sin(t.seed + i * 12.9 + t.age * 40) * .35 : 0;
          if (sky) path.push([sx(t.to.x + jag * 1.5), sy(t.to.y, mix(8, 1, q))]);
          else path.push([sx(mix(t.from.x, t.to.x, q) - (t.to.y - t.from.y) * jag * .3), sy(mix(t.from.y, t.to.y, q) + (t.to.x - t.from.x) * jag * .3, 1.2 + jag * .4)]);
        }
        S.ctx.lineJoin = 'round';
        S.ctx.lineCap = 'round';
        for (const [width, rgb, alpha] of [[.6, hexRgb(t.color), .5], [.2, '255,255,255', 1]]) {
          S.ctx.strokeStyle = `rgba(${rgb},${alpha * fade})`;
          S.ctx.lineWidth = Math.max(2, S.unit * width * (.6 + .4 * fade));
          S.ctx.beginPath();
          path.forEach(([x, y], i) => S.ctx[i ? 'lineTo' : 'moveTo'](x, y));
          S.ctx.stroke();
        }
        continue;
      }
      if (t.shape === 'slam' && !t.strike || t.shape === 'nova' || t.shape === 'kick') continue;
      const rgb = looks[t.team].glow;
      if (t.shape === 'thrust') {
        const c = Math.cos(t.angle), s = Math.sin(t.angle);
        const side = .22 * fade;
        shape([[t.x + c * .6 - s * side, t.y + s * .6 + c * side, 1.05], [t.x + c * (t.reach + .4), t.y + s * (t.reach + .4), 1.05],
          [t.x + c * .6 + s * side, t.y + s * .6 - c * side, 1.05]], `rgba(${rgb},${fade * .75})`, false);
        continue;
      }
      drawSweep(duel, t, true);
    }
    for (const hit of S.impacts) {
      if (S.stage?.sparks?.covers(hit)) continue;
      const t = hit.age / hit.life;
      if (hit.kind === 'cut' || hit.kind === 'point' || hit.kind === 'blunt') { drawBlow(hit, t); continue; }
      if (hit.kind) {
        // Drawn across the blow's line in screen space.
        const ex = sx(hit.x + hit.dirX) - sx(hit.x), ey = sy(hit.y + hit.dirY) - sy(hit.y);
        const across = Math.atan2(ey, ex) + Math.PI / 2;
        const size = S.unit * hit.size * (.8 + ease(Math.min(1, t * 3)) * .3);
        S.ctx.save();
        S.ctx.globalAlpha = 1 - t * t;
        S.ctx.translate(sx(hit.x), sy(hit.y, hit.z));
        S.ctx.rotate(across);
        S.ctx.lineCap = 'round';
        S.ctx.strokeStyle = `rgba(${hit.rgb},1)`;
        S.ctx.shadowColor = `rgba(${hit.rgb},.9)`;
        S.ctx.shadowBlur = S.unit * .25;
        if (hit.kind === 'shield') {
          // A rim bowed toward the attacker.
          S.ctx.lineWidth = S.unit * .09 * (1 - t * .6);
          S.ctx.beginPath();
          S.ctx.ellipse(0, 0, size * .5, size * .22, 0, Math.PI, Math.PI * 2);
          S.ctx.stroke();
        } else {
          S.ctx.lineWidth = S.unit * .05 * (1 - t * .5);
          for (const turn of [-.55, .55]) {
            S.ctx.beginPath();
            S.ctx.moveTo(Math.cos(turn) * -size * .5, Math.sin(turn) * -size * .5);
            S.ctx.lineTo(Math.cos(turn) * size * .5, Math.sin(turn) * size * .5);
            S.ctx.stroke();
          }
        }
        S.ctx.restore();
        continue;
      }
      const size = S.unit * hit.size * (.55 + ease(Math.min(1, t * 2)) * .75);
      S.ctx.save();
      S.ctx.globalAlpha = 1 - t * t;
      S.ctx.translate(sx(hit.x), sy(hit.y, hit.z));
      S.ctx.rotate(hit.turn);
      S.ctx.drawImage(burstArt(hit.rgb), -size / 2, -size / 2, size, size);
      S.ctx.restore();
    }
    S.ctx.restore();
  }

  // Where each arrow was first seen, so it can leave the bow at the archer's cheek and drop to
  // chest height over its flight.
  const launches = new WeakMap();

  function drawProjectile(p, duel) {
    const spell = spells[p.spellKey];
    const speed = Math.hypot(p.vx, p.vy), dx = p.vx / speed, dy = p.vy / speed;
    if (!spell && ['recurve', 'longbow', 'heavycrossbow', 'pilum'].includes(p.weapon)) {
      // A real arrow or javelin: shaft, head, fletching or weight, and a hot streak behind it.
      const javelin = p.weapon === 'pilum', long = javelin ? 1.5 : p.weapon === 'heavycrossbow' ? .74 : 1.1;
      let z = 1.25;
      if (!javelin) {
        if (!launches.has(p)) launches.set(p, [p.x, p.y]);
        const [x0, y0] = launches.get(p);
        z = 2.1 - .4 * Math.min(1, Math.hypot(p.x - x0, p.y - y0) / 7);
      }
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      const tail = S.ctx.createLinearGradient(sx(p.x), sy(p.y, z), sx(p.x - dx * 2.6), sy(p.y - dy * 2.6, z));
      tail.addColorStop(0, `rgba(${looks[duel.fighters[p.owner].team].glow},.55)`);
      tail.addColorStop(1, `rgba(${looks[duel.fighters[p.owner].team].glow},0)`);
      S.ctx.strokeStyle = tail;
      S.ctx.lineWidth = S.unit * (javelin ? .16 : .12);
      S.ctx.lineCap = 'round';
      S.ctx.beginPath(); S.ctx.moveTo(sx(p.x), sy(p.y, z)); S.ctx.lineTo(sx(p.x - dx * 2.6), sy(p.y - dy * 2.6, z)); S.ctx.stroke();
      S.ctx.restore();
      limb([[p.x - dx * long, p.y - dy * long, z], [p.x - dx * .1, p.y - dy * .1, z]], javelin ? .08 : .055, javelin ? '#7a432c' : '#c8975c', false);
      if (javelin) {
        limb([[p.x - dx * .55, p.y - dy * .55, z], [p.x, p.y, z]], .045, '#8497a8', false);
        orb([p.x - dx * .6, p.y - dy * .6, z], .06, '#5c7080', false);
      } else {
        for (const s of [1, -1]) {
          shape([[p.x - dx * long, p.y - dy * long, z], [p.x - dx * (long - .22) + dy * .07 * s, p.y - dy * (long - .22) - dx * .07 * s, z + .04],
            [p.x - dx * (long - .3), p.y - dy * (long - .3), z]], s > 0 ? '#c83b3b' : '#f2ead8');
        }
      }
      shape([[p.x - dx * .14 + dy * .07, p.y - dy * .14 - dx * .07, z], [p.x + dx * .14, p.y + dy * .14, z], [p.x - dx * .14 - dy * .07, p.y - dy * .14 + dx * .07, z]], '#e8f3f8');
      return;
    }
    if (p.cast?.key === 'light') {
      // One of the Warden's soul lights, slow and trailing.
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      for (let i = 4; i >= 0; i--) glow(sx(p.x - dx * i * .32), sy(p.y - dy * i * .32, 1.3), S.unit * (.7 - i * .11), '170,225,255', .85 - i * .14);
      S.ctx.restore();
      orb([p.x, p.y, 1.3], .19, '#cfefff');
      orb([p.x + dx * .04, p.y + dy * .04, 1.3], .09, '#ffffff', false);
      return;
    }
    if (p.cast) {
      // One of the Gate Hound's three fireballs.
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      for (let i = 4; i >= 0; i--) glow(sx(p.x - dx * i * .3), sy(p.y - dy * i * .3, 1.2), S.unit * (.75 - i * .11), '255,120,30', .9 - i * .15);
      S.ctx.restore();
      orb([p.x, p.y, 1.2], .2, '#ffb02e', false);
      orb([p.x + dx * .05, p.y + dy * .05, 1.2], .11, '#fff3c0', false);
      return;
    }
    if (!spell && p.weapon === 'spit') {
      // A grave wisp's cold spit: a slow knot of blue fire with a short tail, easy to see coming.
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      for (let i = 3; i >= 0; i--) {
        glow(sx(p.x - dx * i * .28), sy(p.y - dy * i * .28, 1.3), S.unit * (.5 - i * .09), '110,200,255', .8 - i * .17);
      }
      S.ctx.restore();
      orb([p.x, p.y, 1.3], .11, '#dff4ff', false);
      return;
    }
    if (!spell && p.weapon === 'sling') {
      // A sling stone: a fast grey pebble with a faint streak, loosed from over the head. A lob
      // climbs high and drops onto the rival.
      const u = p.lob ? clamp(1 - p.life / p.flight, 0, 1) : 0;
      const z = 1.55 - u * .5 + Math.sin(u * Math.PI) * 2.6;
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      const tail = S.ctx.createLinearGradient(sx(p.x), sy(p.y, z), sx(p.x - dx * 1.8), sy(p.y - dy * 1.8, z));
      tail.addColorStop(0, 'rgba(235,228,210,.5)');
      tail.addColorStop(1, 'rgba(235,228,210,0)');
      S.ctx.strokeStyle = tail;
      S.ctx.lineWidth = S.unit * .1;
      S.ctx.lineCap = 'round';
      S.ctx.beginPath(); S.ctx.moveTo(sx(p.x), sy(p.y, z)); S.ctx.lineTo(sx(p.x - dx * 1.8), sy(p.y - dy * 1.8, z)); S.ctx.stroke();
      S.ctx.restore();
      orb([p.x, p.y, z], .085, '#a8a196');
      orb([p.x - dx * .02, p.y - dy * .02, z + .03], .03, '#efe9dc', false);
      return;
    }
    if (!spell) {
      limb([[p.x - dx * .65, p.y - dy * .65, 1.1], [p.x, p.y, 1.1]], .065, '#e8d3a0', false);
      limb([[p.x - dx * .1, p.y - dy * .1, 1.1], [p.x + dx * .12, p.y + dy * .12, 1.1]], .1, steel, false);
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      glow(sx(p.x - dx * .4), sy(p.y - dy * .4, 1.1), S.unit * .45, looks[duel.fighters[p.owner].team].glow, .45);
      S.ctx.restore();
      return;
    }
    const rgb = hexRgb(spell.color);
    const big = spell.cost > 30 ? 1.7 : 1;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (let i = 6; i >= 0; i--) {
      const wobble = Math.sin(S.clock * 30 + i) * .04 * i / 3;
      glow(sx(p.x - dx * i * .22 + wobble), sy(p.y - dy * i * .22, 1.1 + wobble), S.unit * (.55 - i * .05) * big, rgb, .75 - i * .085);
    }
    S.ctx.restore();
    orb([p.x, p.y, 1.1], .14 * big, spell.color, false);
    orb([p.x, p.y, 1.1], .07 * big, '#ffffff', false);
    if (Math.random() < .5) spray(p.x, p.y, 1.1, 1, [spell.color], { speed: .6, up: .5, gravity: 2, glowing: true, size: .05, life: .35 });
  }

  Object.assign(D, { drawProjectile, laySweeps, drawTrails });
})(this);
