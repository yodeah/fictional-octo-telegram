// What the demon lord's powers look like: the bats he falls apart into, the smoke he leaves, the fire that gathers in his wings and the ring of it
// that goes out over the sand. Part of the sparks (showcase-sparks.js), whose light, dust and needles it uses. Only looks (showcase-demon.js has the rules).
(function () {
  const TURN = Math.PI * 2, K = .64, rand = (a, b) => a + Math.random() * (b - a);
  // How many bats, how far they stray from the way they all go, and how high they are at either end and in the middle of it.
  const MANY = 22, STRAYS = 1.25, HIGH = [.5, 2.4], ARCH = 1.1, TRAILS = .22, LINGERS = .12;
  // The ring: how long it takes to its rim, how long it glows on, and how far it goes (`around` of the blow is a little less than what is seen).
  const SPREADS = .32, GLOWS = .42, TONGUES = 46;
  const MIST = .85;
  // The ice that runs out over the sand: how many spikes, how high the outermost grow, how fast each shoots up, until when they stand and how long
  // they take to go. In a gap so wide to either side of the man he has chosen there is none.
  const SPIKES = 58, TALL = 1.15, SHOOTS = .07, STAYS = .95, MELTS = .45, GAP = .42, ICE = ['#1f7fdc', '#7fd0ff', '#effbff'];
  // What draws them in: how many strands, how long it lasts, how far each winds round him on its way.
  const STRANDS = 44, DRAWS = .55, WINDS = 1.5;
  // Fire out of the sand: how long it stands, how high and how wide, and in how many tongues.
  const STANDS = .62, HIGHEST = 5.2, WIDE = .80, FLAMES = 9;

  /** `tools` are the sparks' own: spit, puff, chip, flash, and `particles()`, where they all go. */
  function dark({ spit, puff, chip, flash, particles }) {
    let flocks = [], rings = [], mists = [], fields = [], pulls = [], columns = [];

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

    // The sword is in the sand, and from there it freezes outward.
    function frost(f, { around, spared, rival }, duel) {
      const man = spared?.has(rival) && duel.fighters[rival], free = man ? Math.atan2(man.y - f.y, man.x - f.x) : undefined;
      const spikes = Array.from({ length: SPIKES }, (_, i) => ({ a: i * 2.4 + rand(-.2, .2), part: Math.sqrt((i + 1.5) / SPIKES) })).filter(({ a }) => free === undefined || Math.cos(a - free) < Math.cos(GAP));
      fields.push({
        x: f.x, y: f.y, reach: around, age: 0,
        spikes: spikes.map(({ a, part }) => ({ x: f.x + Math.cos(a) * part * around, y: f.y + Math.sin(a) * part * around, part, lean: Math.cos(a) * .3, tall: TALL * (.35 + .65 * part) * rand(.6, 1.15), wide: rand(.17, .32), front: false }))
      });
      flash(f.x, f.y, .3, 3.6, true);
      for (let i = 0; i < 10; i++) spit(particles(), f.x, f.y, .2, 3, { dirX: Math.cos(i / 10 * TURN), dirY: Math.sin(i / 10 * TURN), speed: 6, up: 1.4, cold: true });
    }
    const upOf = ({ age }, { part }) => Math.min(1, Math.max(0, (age - part * SPREADS) / SHOOTS)) * Math.min(1, Math.max(0, (STAYS + MELTS - age) / MELTS));
    function rink(ctx, field, sx, sy, unit) {
      const far = farOf(field) + .2, left = Math.min(1, Math.max(0, (STAYS + MELTS - field.age) / MELTS));
      ctx.save();
      ctx.translate(sx(field.x), sy(field.y, 0));
      ctx.scale(unit, unit * K);
      const white = ctx.createRadialGradient(0, 0, 0, 0, 0, far);
      for (const [stop, color] of [[0, 'rgba(190,232,255,.34)'], [.70, 'rgba(110,190,245,.26)'], [.93, 'rgba(225,246,255,.60)'], [1, 'rgba(120,200,255,0)']]) white.addColorStop(stop, color);
      ctx.globalAlpha = left;
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.arc(0, 0, far, 0, TURN);
      ctx.fill();
      ctx.restore();
    }
    // Each is two sides of ice, a dark and a bright one, those in front of everybody over them and the others under.
    function spiky(ctx, field, sx, sy, unit, front) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, unit * .022);
      ctx.strokeStyle = ICE[2];
      for (const spike of field.spikes) {
        const up = upOf(field, spike);
        if (!up || spike.front !== front) continue;
        const { x, y, wide, lean, tall } = spike, tip = [sx(x + lean), sy(y, tall * up)], foot = [sx(x + wide * .1), sy(y + .08, 0)];
        ctx.globalAlpha = .88;
        for (const [side, color] of [[-1, ICE[0]], [1, ICE[1]]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(sx(x + wide * side), sy(y, 0));
          ctx.lineTo(...tip);
          ctx.lineTo(...foot);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const fadeOf = t => Math.min(1, t / .15, (1 - t) / .25);
    function pit(ctx, { x, y, reach, age }, sx, sy, unit) {
      const t = age / DRAWS;
      // The dark itself, that closes in on the sand.
      ctx.save();
      ctx.translate(sx(x), sy(y, 0));
      ctx.scale(unit, unit * K);
      const far = reach * (1 - t * .75), dark = ctx.createRadialGradient(0, 0, 0, 0, 0, far);
      for (const [stop, color] of [[0, 'rgba(20,4,34,.75)'], [.75, 'rgba(58,16,92,.45)'], [.94, 'rgba(160,80,240,.55)'], [1, 'rgba(120,40,200,0)']]) dark.addColorStop(stop, color);
      ctx.globalAlpha = fadeOf(t) * .8;
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(0, 0, far, 0, TURN);
      ctx.fill();
      ctx.restore();
    }
    // Strands of the dark that wind in towards him, and get there with whoever they have hold of.
    function winding(ctx, { x, y, reach, age, strands }, sx, sy, unit) {
      ctx.save();
      ctx.lineCap = 'round';
      const t = age / DRAWS, fades = fadeOf(t);
      for (const { a, late, z, wide } of strands) {
        const at = share => {
          const part = Math.min(1, Math.max(0, share - late * .3) / .7), far = reach * (1 - part ** 1.6) + .35, way = a + part * WINDS;
          return [sx(x + Math.cos(way) * far), sy(y + Math.sin(way) * far, z * (.3 + part))];
        };
        const [from, middle, to] = [at(t - .16), at(t - .07), at(t)];
        for (const [color, thick, alpha] of [['#1c0b2b', 1.8, .55], ['#8d3fe0', 1, .8], ['#e9c6ff', .35, .9]]) {
          ctx.globalAlpha = alpha * fades;
          ctx.strokeStyle = color;
          ctx.lineWidth = unit * wide * thick;
          ctx.beginPath();
          ctx.moveTo(...from);
          ctx.quadraticCurveTo(...middle, ...to);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // It comes up under one of them, taller than he is, and is gone again as fast.
    function pillar(ctx, { x, y, age, turn }, sx, sy, unit) {
      const t = age / STANDS, tall = HIGHEST * Math.min(1, t / .16) ** .6 * (1 - Math.max(0, t - .45) * .9), left = Math.min(1, (1 - t) / .5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [share, color, alpha] of [[1, '#e8340c', .42], [.66, '#ff9a2e', .6], [.32, '#fff0b8', .75]]) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * left;
        for (let i = 0; i < FLAMES; i++) {
          const across = (i / (FLAMES - 1) * 2 - 1) * WIDE * share, own = .72 + .28 * Math.sin(turn + i * 2.3 + age * 34), up = tall * own * (1 - .5 * (across / WIDE) ** 2) * (.55 + .45 * share), half = WIDE * .30 * share, foot = sy(y + Math.sqrt(1 - (across / WIDE) ** 2 * .96) * WIDE * .8, 0), sway = Math.sin(turn + i + age * 21) * .16;
          ctx.beginPath();
          ctx.moveTo(sx(x + across - half), foot - unit * .10);
          ctx.quadraticCurveTo(sx(x + across * 1.05 - half), sy(y, up * .55), sx(x + across * .55 + sway), sy(y, up));
          ctx.quadraticCurveTo(sx(x + across * 1.05 + half), sy(y, up * .55), sx(x + across + half), foot - unit * .10);
          ctx.quadraticCurveTo(sx(x + across), foot + unit * .10, sx(x + across - half), foot - unit * .10);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    function erupt({ x, y }) {
      columns.push({ x, y, age: 0, turn: rand(0, TURN) });
      spit(particles(), x, y, .3, 26, { speed: 3, up: 8 });
      puff(particles(), x, y, 6, { speed: 2.4, size: .45 });
      chip(particles(), x, y, 9);
      flash(x, y, .4, 3);
      flash(x, y, 2, 1.8);
    }
    const swings = {
      rime: (f, a, duel) => frost(f, a, duel),
      gather: (f, a) => {
        pulls.push({ x: f.x, y: f.y, reach: a.around, age: 0, strands: Array.from({ length: STRANDS }, (_, i) => ({ a: i / STRANDS * TURN + rand(-.1, .1), late: rand(0, 1), z: rand(.2, 1.6), wide: rand(.06, .15) })) });
        smoke(f.x, f.y, 8);
      },
      // That comes up at its marks (`erupt`).
      pillars: () => {},
      nova: f => burn(f, f.action.around)
    };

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
        } else if (e.type === 'erupt') erupt(e);
        else if (e.type === 'swing' && swings[f.action?.blow]) swings[f.action.blow](f, f.action, duel);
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
        for (const list of [fields, pulls, columns]) for (const one of list) one.age += dt;
        fields = fields.filter(({ age }) => age < STAYS + MELTS);
        pulls = pulls.filter(({ age }) => age < DRAWS);
        columns = columns.filter(({ age }) => age < STANDS);
        for (const { spikes } of fields) for (const spike of spikes) spike.front = !duel.fighters.some(f => !f.dead && f.y > spike.y && Math.abs(f.x - spike.x) < 1);
        rings = rings.filter(({ age }) => age < SPREADS * .7 + GLOWS);
        for (const f of duel.fighters) {
          const { action: a } = f;
          if (f.dead || !a?.magic || a.magic === 'dark' || f.seen === undefined || a.t >= a.windup) continue;
          // It gathers between his wings, or over his open hand.
          const part = a.t / a.windup, ring = a.shape === 'nova', cold = a.magic === 'frost', far = ring ? rand(.9, 1.9) * (1.2 - part * .6) : .25, way = rand(0, TURN);
          spit(particles(), f.x + Math.cos(way) * far, f.y + Math.sin(way) * far, ring ? rand(.2, 1.4) : 2.3, 1 + 2 * part, { dirX: -Math.cos(way) * (ring ? 2 : 0), dirY: -Math.sin(way) * (ring ? 2 : 0), speed: .7, up: 1.6, gravity: -2, cold });
          if (Math.random() < dt * (6 + part * 18)) flash(f.x + Math.cos(f.facing) * .3, f.y + Math.sin(f.facing) * .3, ring ? 1 : 2.3, .25 + part * (ring ? .9 : .5), cold);
        }
      },
      /** Under everyone. */
      low(ctx, sx, sy, unit) {
        for (const field of fields) {
          rink(ctx, field, sx, sy, unit);
          spiky(ctx, field, sx, sy, unit, false);
        }
        for (const pull of pulls) pit(ctx, pull, sx, sy, unit);
        for (const ring of rings) blaze(ctx, ring, sx, sy, unit, false);
      },
      /** Where fire is about to come up, and how soon, for the circles on the sand (showcase-magic.js): `fire` is how far it burns. */
      marks: duel => duel.fighters.filter(({ dead, action: a }) => !dead && a?.blow === 'pillars' && a.t < a.windup)
        .flatMap(f => (f.action.marks ?? duel.fighters.filter(o => o.team !== f.team && !o.dead)).map(({ x, y }) => ({ x, y, part: f.action.t / f.action.windup, fire: window.HadesShowcaseDemon.BURNS }))),
      /** Over everyone. */
      high(ctx, sx, sy, unit) {
        for (const field of fields) spiky(ctx, field, sx, sy, unit, true);
        for (const ring of rings) blaze(ctx, ring, sx, sy, unit, true);
        for (const pull of pulls) winding(ctx, pull, sx, sy, unit);
        for (const column of columns) pillar(ctx, column, sx, sy, unit);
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
      clear() { [flocks, rings, mists, fields, pulls, columns] = [[], [], [], [], [], []]; }
    };
  }

  window.HadesShowcaseBats = { dark, SPREADS };
})();
