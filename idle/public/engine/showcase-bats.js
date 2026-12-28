// What the demon lord's powers look like: the bats he falls apart into, the smoke he leaves, the fire that gathers in his wings and the ring of it
// that goes out over the sand. Part of the sparks (showcase-sparks.js), whose light, dust and needles it uses. Only looks (showcase-demon.js has the rules).
(function () {
  const TURN = Math.PI * 2, K = .64, rand = (a, b) => a + Math.random() * (b - a);
  // How many bats, how far they stray from the way they all go, and how high they are at either end and in the middle of it.
  const MANY = 22, STRAYS = 1.25, HIGH = [.5, 2.4], ARCH = 1.1, TRAILS = .22, LINGERS = .12;
  // The ring: how long it takes to its rim, how long it glows on, and how far it goes (`around` of the blow is a little less than what is seen).
  const SPREADS = .32, GLOWS = .42, TONGUES = 46;
  const MIST = .85;

  /** `tools` are the sparks' own: spit, puff, chip, flash, and `particles()`, where they all go. */
  function dark({ spit, puff, chip, flash, particles }) {
    let flocks = [], rings = [], mists = [];

    function smoke(x, y, count) {
      for (let i = 0; i < count; i++) mists.push({ x: x + rand(-.35, .35), y: y + rand(-.3, .3), z: rand(.2, 2.3), vx: rand(-.9, .9), vy: rand(-.7, .7), vz: rand(.1, .9), size: rand(.35, .75), age: rand(-.08, .05), life: rand(.45, MIST) });
    }

    function scatter({ from, to, lasts }) {
      flocks.push({
        from, to, lasts, age: 0, landed: false,
        bats: Array.from({ length: MANY }, (_, i) => ({ z: HIGH[0] + (HIGH[1] - HIGH[0]) * i / MANY, off: rand(-1, 1), up: rand(-.5, .9), late: rand(0, TRAILS), beat: rand(0, TURN), quick: rand(26, 38), size: rand(.27, .50), whirl: rand(1, 3) * (i % 2 ? 1 : -1) }))
      });
      smoke(from.x, from.y, 12);
      puff(particles(), from.x, from.y, 6, { speed: 1.8, size: .4 });
    }

    // Where one of them is at a moment of the flight, and which way it goes across the picture.
    function spotOf({ from, to, lasts }, bat, age) {
      const t = Math.min(1, Math.max(0, (age - bat.late * lasts) / (lasts * (1 - TRAILS)))), on = t * t * (3 - 2 * t), dx = to.x - from.x, dy = to.y - from.y, far = Math.max(.01, Math.hypot(dx, dy));
      const stray = Math.sin(Math.PI * t) * STRAYS * bat.off + Math.sin(t * TURN * bat.whirl) * .22 * Math.sin(Math.PI * t);
      return [from.x + dx * on - dy / far * stray, from.y + dy * on + dx / far * stray, bat.z + Math.sin(Math.PI * t) * (ARCH + bat.up) + Math.sin(age * 17 + bat.beat) * .10];
    }

    /** One bat: a body with two ears and two wings that beat. */
    function draw(ctx, x, y, size, flap, lean) {
      const wide = size * (1.05 + .25 * flap), tip = -size * .75 * flap;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      ctx.beginPath();
      ctx.moveTo(0, -size * .30);
      for (const side of [1, -1]) {
        const at = (u, v) => [side * u * wide, v];
        if (side < 0) ctx.moveTo(0, -size * .30);
        ctx.quadraticCurveTo(...at(.45, tip - size * .34), ...at(1, tip));
        ctx.quadraticCurveTo(...at(.80, tip * .4 + size * .10), ...at(.62, tip * .35 + size * .26));
        ctx.quadraticCurveTo(...at(.46, size * .06), ...at(.30, size * .30));
        ctx.quadraticCurveTo(...at(.14, size * .14), 0, size * .36);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function burn(f, reach) {
      rings.push({ x: f.x, y: f.y, reach, age: 0, shed: 0, turn: rand(0, TURN) });
      flash(f.x, f.y, 1.4, 4.2);
      flash(f.x, f.y, .3, 3);
      chip(particles(), f.x, f.y, 14);
    }
    const farOf = ({ reach, age }) => reach * (1 - (1 - Math.min(1, age / SPREADS)) ** 1.7);

    // A wall of flames on a circle: the glow on the sand first, then each tongue of it, those behind before those in front.
    function blaze(ctx, ring, sx, sy, unit, front) {
      const far = farOf(ring), left = 1 - Math.max(0, ring.age - SPREADS * .7) / GLOWS;
      if (left <= 0 || far < .1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!front) {
        ctx.save();
        ctx.translate(sx(ring.x), sy(ring.y, 0));
        ctx.scale(unit, unit * K);
        const glow = ctx.createRadialGradient(0, 0, Math.max(0, far - 1.5), 0, 0, far + .35);
        for (const [stop, color] of [[0, 'rgba(120,20,60,0)'], [.62, 'rgba(255,90,20,.42)'], [.82, 'rgba(255,190,90,.75)'], [1, 'rgba(255,70,10,0)']]) glow.addColorStop(stop, color);
        ctx.globalAlpha = left;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, far + .35, 0, TURN);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < TONGUES; i++) {
        const a = ring.turn + i / TONGUES * TURN, own = .5 + .5 * Math.sin(i * 2.4 + ring.age * 31) * Math.cos(i * 5.1 - ring.age * 23);
        if (Math.sin(a) > 0 !== front) continue;
        const x = sx(ring.x + Math.cos(a) * far), y = sy(ring.y + Math.sin(a) * far, 0), tall = unit * (.45 + .95 * own) * left, wide = unit * (.13 + .10 * own) * (.5 + far / ring.reach * .6);
        for (const [share, color, alpha] of [[1, '#ff4a12', .55], [.62, '#ffa63a', .75], [.32, '#fff0b8', .8]]) {
          ctx.globalAlpha = alpha * left;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(x - wide * share, y);
          ctx.quadraticCurveTo(x - wide * share, y - tall * share * .5, x + Math.cos(a) * wide * .5, y - tall * share);
          ctx.quadraticCurveTo(x + wide * share, y - tall * share * .5, x + wide * share, y);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    return {
      /** Something happened in the fight. Says whether it was his doing. */
      hear(e, duel) {
        const f = duel.fighters[e.who];
        if (e.type === 'bats') scatter(e);
        else if (e.type === 'veil') smoke(e.x, e.y, 16);
        else if (e.type === 'wingbeat') {
          // The sand goes the other way.
          puff(particles(), e.x, e.y, 12, { dirX: Math.cos(f.facing), dirY: Math.sin(f.facing), speed: 3.4, size: .46, life: 1 });
          chip(particles(), e.x, e.y, 6);
        } else if (e.type === 'swing' && e.shape === 'nova') burn(f, f.action.around);
        else return false;
        return true;
      },
      /** Once a picture, before anything is drawn. */
      step(duel, dt) {
        for (const flock of flocks) {
          flock.age += dt;
          if (flock.landed || flock.age < flock.lasts) continue;
          flock.landed = true;
          smoke(flock.to.x, flock.to.y, 12);
        }
        flocks = flocks.filter(({ age, lasts }) => age < lasts + LINGERS);
        for (const one of mists) for (const [key, v] of [['x', one.vx], ['y', one.vy], ['z', one.vz], ['age', 1]]) one[key] += v * dt;
        mists = mists.filter(({ age, life }) => age < life);
        for (const ring of rings) {
          ring.age += dt;
          if (ring.age > SPREADS) continue;
          const far = farOf(ring);
          for (let i = 0; i < 5; i++) {
            const a = rand(0, TURN), x = Math.cos(a), y = Math.sin(a);
            spit(particles(), ring.x + x * far, ring.y + y * far, .4, 2, { dirX: x * 3, dirY: y * 3, speed: 2.6, up: 2.6, gravity: 5 });
          }
          flash(ring.x + Math.cos(ring.age * 40) * far, ring.y + Math.sin(ring.age * 40) * far, .5, .8);
        }
        rings = rings.filter(({ age }) => age < SPREADS * .7 + GLOWS);
        for (const f of duel.fighters) {
          const { action: a } = f;
          if (f.dead || a?.magic !== 'flame' || f.seen === undefined || a.t >= a.windup) continue;
          // It gathers between his wings, or over his open hand.
          const part = a.t / a.windup, ring = a.shape === 'nova', far = ring ? rand(.9, 1.9) * (1.2 - part * .6) : .25, way = rand(0, TURN);
          spit(particles(), f.x + Math.cos(way) * far, f.y + Math.sin(way) * far, ring ? rand(.2, 1.4) : 2.3, 1 + 2 * part, { dirX: -Math.cos(way) * (ring ? 2 : 0), dirY: -Math.sin(way) * (ring ? 2 : 0), speed: .7, up: 1.6, gravity: -2 });
          if (Math.random() < dt * (6 + part * 18)) flash(f.x + Math.cos(f.facing) * .3, f.y + Math.sin(f.facing) * .3, ring ? 1 : 2.3, .25 + part * (ring ? .9 : .5));
        }
      },
      /** Under everyone. */
      low(ctx, sx, sy, unit) { for (const ring of rings) blaze(ctx, ring, sx, sy, unit, false); },
      /** Over everyone. */
      high(ctx, sx, sy, unit) {
        for (const ring of rings) blaze(ctx, ring, sx, sy, unit, true);
        ctx.save();
        for (const { x, y, z, size, age, life } of mists) if (age > 0) {
          const t = age / life, r = unit * size * (.6 + t), cx = sx(x), cy = sy(y, z), soft = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          soft.addColorStop(0, 'rgba(74,26,104,.55)');
          soft.addColorStop(.5, 'rgba(44,14,66,.34)');
          soft.addColorStop(1, 'rgba(30,8,48,0)');
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = soft;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(1, unit * .024);
        ctx.fillStyle = '#2a1238';
        ctx.strokeStyle = '#a463e0';
        for (const flock of flocks) for (const bat of flock.bats) {
          const now = spotOf(flock, bat, flock.age), next = spotOf(flock, bat, flock.age + .02), grown = Math.min(1, flock.age / .08, (flock.lasts + LINGERS - flock.age) / LINGERS);
          ctx.globalAlpha = .95;
          draw(ctx, sx(now[0]), sy(now[1], now[2]), unit * bat.size * grown, Math.sin(flock.age * bat.quick + bat.beat), Math.max(-.5, Math.min(.5, (next[0] - now[0]) * 3)));
        }
        ctx.restore();
      },
      clear() { [flocks, rings, mists] = [[], [], []]; }
    };
  }

  window.HadesShowcaseBats = { dark, SPREADS };
})();
