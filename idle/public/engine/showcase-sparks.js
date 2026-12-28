// What a clash throws in the showcase's arena: sparks that cool as they fly, dust that rolls away from feet and hammers,
// chips of the floor, and a flash whose light falls on the sand and on the 3D fighters. Only looks. The renderer moves all of
// it with its other particles (render-effects.js) and asks for these looks where a stage has `sparks` of its own.
(function () {
  const { state: S } = window.HadesDraw;
  const TURN = Math.PI * 2, K = .64;
  // From white-hot to nearly out: the core of a spark and the glow round it.
  const HEAT = [['#fffbe6', '#ffc45a'], ['#ffe07a', '#ff9a2e'], ['#ffa63c', '#ff6a14'], ['#e2521a', '#a82a08']];
  // The same for magic that is not fire, after them in the one list.
  const COLD = HEAT.length;
  HEAT.push(['#f6fdff', '#9fe4ff'], ['#c4f0ff', '#58b8ff'], ['#7fcfff', '#3b7dff'], ['#4a78e0', '#2a3aa8']);
  const PUFF = 128, PUFFS = 4, GLOW = 128, STAR = 160;
  // Chips of the floor, light and dark, and splinters of a shield: fresh wood and painted.
  const CHIPS = ['#6d4a45', '#3a2429', '#d9ab6c', '#8f2f22'], WOOD = 2;
  // No more than this many at once, on a large screen and on a small one.
  const MOST = { large: 340, small: 170 };
  const FLASH = .16, LIGHT = .34;
  // A man walks this far from one step to the next, and a blow this hard shakes dust out of the floor.
  const STEP = .95, HARD = .7;
  // Whose clothes are iron enough to spark.
  const CLAD = ['gladius', 'axe', 'flail', 'heavycrossbow', 'longsword'];
  const DARK = [0, 0, 0, 0];
  // A blow stops the fight for a moment: whatever flies out of it is already on its way by then, up to so many seconds.
  const AHEAD = .07;

  const rand = (low, high) => low + Math.random() * (high - low);

  function sheet(width, height, paint) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    paint(canvas.getContext('2d'));
    return canvas;
  }

  // Clouds of dust side by side, each heaped up of soft balls: pale above where the light comes from, red below from the lava.
  const paintDust = () => sheet(PUFF * PUFFS, PUFF, g => {
    const ball = (x, y, r, rgb, strength) => {
      const soft = g.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, `rgba(${rgb},${strength})`);
      soft.addColorStop(.55, `rgba(${rgb},${strength * .45})`);
      soft.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = soft;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (let i = 0; i < PUFFS; i++) {
      const middle = (i + .5) * PUFF, half = PUFF / 2;
      const heap = Array.from({ length: 9 }, (_, n) => {
        const a = n * 2.4 + i * 1.7, far = n ? half * (.18 + .24 * ((n * 7 + i * 3) % 5) / 4) : 0;
        return [middle + Math.cos(a) * far, half + Math.sin(a) * far * .8, half * (.34 + .14 * ((n * 3 + i) % 4) / 3)];
      });
      for (const [x, y, r] of heap) ball(x, y + r * .22, r, '122,66,54', .30);
      for (const [x, y, r] of heap) ball(x - r * .1, y - r * .12, r * .82, '176,140,122', .30);
      for (const [x, y, r] of heap.slice(0, 5)) ball(x - r * .25, y - r * .42, r * .5, '236,206,178', .26);
    }
  });

  const WARM = [[0, 'rgba(255,240,200,.95)'], [.12, 'rgba(255,205,120,.62)'], [.4, 'rgba(255,130,40,.2)'], [1, 'rgba(255,90,20,0)']];
  const PALE = [[0, 'rgba(240,252,255,.95)'], [.12, 'rgba(150,220,255,.62)'], [.4, 'rgba(70,150,255,.2)'], [1, 'rgba(40,90,255,0)']];
  const paintGlow = colors => sheet(GLOW, GLOW, g => {
    const light = g.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2);
    for (const [at, color] of colors) light.addColorStop(at, color);
    g.fillStyle = light;
    g.fillRect(0, 0, GLOW, GLOW);
  });

  // The first instant of steel on steel: a few thin rays, no two of a length.
  const paintStar = () => sheet(STAR, STAR, g => {
    g.translate(STAR / 2, STAR / 2);
    for (const [wide, color] of [[1, 'rgba(255,170,70,.55)'], [.5, '#fff6d8']]) {
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TURN + (i * 5 % 3) * .13, long = STAR / 2 * (.45 + .55 * ((i * 4) % 9) / 8), side = STAR * .024 * wide;
        g.moveTo(Math.cos(a + Math.PI / 2) * side, Math.sin(a + Math.PI / 2) * side);
        g.lineTo(Math.cos(a) * long, Math.sin(a) * long);
        g.lineTo(Math.cos(a - Math.PI / 2) * side, Math.sin(a - Math.PI / 2) * side);
      }
      g.fill();
    }
  });

  /** All of it painted once; `small` for phones. */
  function strike({ small = false } = {}) {
    const dust = paintDust(), glow = paintGlow(WARM), frost = paintGlow(PALE), star = paintStar(), most = small ? MOST.small : MOST.large;
    let flashes = [], landing = [], walked = [];

    // As many as there is room for, at the share the page can afford. A few always come.
    const some = (particles, count) => count && Math.max(1, Math.round(count * sparks.share * Math.min(1, Math.max(0, most - particles.length) / 80)));

    function spit(particles, x, y, z, count, { dirX = 0, dirY = 0, speed = 4, up = 2.5, wide = .9, cold = false, gravity = 11 } = {}) {
      const aimed = Math.hypot(dirX, dirY) > .01, way = Math.atan2(dirY, dirX);
      for (let i = some(particles, count); i > 0; i--) {
        // A few long ones that carry far, many that die at once.
        const long = Math.random() ** 1.7, a = aimed ? way + rand(-wide, wide) * rand(.3, 1) : rand(0, TURN), v = speed * (.4 + long * 1.7);
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v, vz = up * rand(-.35, 1.5), on = rand(.005, AHEAD);
        particles.push({ x: x + vx * on, y: y + vy * on, z: z + vz * on, vx, vy, vz, gravity, size: rand(.012, .026), life: .2 + long * .6, age: 0, look: 'spark', cold });
      }
    }

    function puff(particles, x, y, count, { dirX = 0, dirY = 0, speed = 1.6, size = .34, up = .5, life = .9 } = {}) {
      for (let i = some(particles, count); i > 0; i--) {
        const a = rand(0, TURN), v = speed * rand(.35, 1);
        particles.push({
          x: x + Math.cos(a) * .35, y: y + Math.sin(a) * .3, z: .08, vx: Math.cos(a) * v * .8 + dirX * v, vy: Math.sin(a) * v * .8 + dirY * v, vz: up * rand(.4, 1.2), gravity: .35,
          size: size * rand(.7, 1.3), life: life * rand(.7, 1.3), age: 0, low: true, look: 'dust', cut: Math.floor(Math.random() * PUFFS), turn: rand(0, TURN), roll: rand(-.7, .7)
        });
      }
    }

    function chip(particles, x, y, count, { dirX = 0, dirY = 0, speed = 2.6, up = 3.6 } = {}) {
      for (let i = some(particles, count); i > 0; i--) {
        const a = rand(0, TURN), v = speed * rand(.3, 1);
        particles.push({
          x: x + Math.cos(a) * .3, y: y + Math.sin(a) * .25, z: .06, vx: Math.cos(a) * v * .8 + dirX * v, vy: Math.sin(a) * v * .8 + dirY * v, vz: up * rand(.35, 1), gravity: 12,
          size: rand(.02, .055), life: rand(.55, 1), age: 0, look: 'chip', turn: rand(0, TURN), roll: rand(-14, 14), dark: i % 2
        });
      }
    }

    const flash = (x, y, z, power, cold = false) => { flashes.push({ x, y, z, power, cold, age: 0, turn: rand(0, TURN) }); };

    // Fire bursts on a man: tongues of sparks all round and upward, and smoke after them.
    function burst(x, y) {
      const { particles } = S;
      spit(particles, x, y, 1.2, 30, { speed: 3.6, up: 3.4, gravity: 5 });
      puff(particles, x, y, 6, { speed: 1.4, size: .42, up: 1.6, life: 1.2 });
      flash(x, y, 1.2, 1.5);
    }
    // Where he was the light falls in on itself, and where he is it flies apart.
    function vanish({ from, to }) {
      const { particles } = S;
      for (const { x, y } of [from, to]) {
        for (const z of [.3, 1.2, 2.1]) spit(particles, x, y, z, 14, { speed: 2.4, up: 2.2, gravity: -1.5, cold: true });
        puff(particles, x, y, 5, { speed: 1.5, size: .38 });
        flash(x, y, 1.3, 1.6, true);
      }
    }

    // The hammer on the floor: dust runs out all round, chips fly, and stone on stone sparks.
    function pound(x, y, power) {
      const { particles } = S;
      for (let i = 0, count = Math.round(10 * power); i < count; i++) {
        const a = i / count * TURN;
        puff(particles, x + Math.cos(a) * .35, y + Math.sin(a) * .35, 1, { dirX: Math.cos(a) * 1.4, dirY: Math.sin(a) * 1.4, speed: 2.6 * power, size: .42, life: 1.1 });
      }
      chip(particles, x, y, 14 * power);
      spit(particles, x, y, .1, 10 * power, { speed: 3.4, up: 3 });
      flash(x, y, .15, .7 * power);
    }

    // A blade on a shield, right where they touch. Iron throws a bright burst back at whoever struck, wood a few splinters.
    function clash({ dirX, dirY }, { spot: [x, y, z], iron, load, perfect }) {
      const { particles } = S, power = Math.min(1.3, .55 + load * .6) + (perfect ? .3 : 0), away = { dirX: -dirX, dirY: -dirY };
      spit(particles, x, y, z, (iron ? 26 : 9) * power, { ...away, speed: iron ? 4.6 : 3.2, up: 2.8, wide: 1.25 });
      if (!iron) splinter(particles, x, y, z, 7 * power, away);
      flash(x, y, z, power * (iron ? .8 : .45));
    }
    function splinter(particles, x, y, z, count, { dirX, dirY }) {
      for (let i = some(particles, count); i > 0; i--) {
        const v = rand(1.2, 3.4), aside = rand(-1.6, 1.6);
        particles.push({
          x, y, z, vx: dirX * v - dirY * aside, vy: dirY * v + dirX * aside, vz: rand(.4, 3.2), gravity: 11,
          size: rand(.05, .10), life: rand(.45, .8), age: 0, look: 'chip', turn: rand(0, TURN), roll: rand(-18, 18), dark: WOOD + i % 2
        });
      }
    }

    function drawDust(ctx, particles, sx, sy, unit) {
      for (const p of particles) {
        if (p.look !== 'dust') continue;
        const t = p.age / p.life, r = unit * p.size * (.7 + 2 * (1 - (1 - t) ** 2)), a = p.turn + p.roll * p.age;
        ctx.globalAlpha = .40 * Math.min(1, t * 9) * (1 - t) ** 1.3;
        ctx.save();
        ctx.translate(sx(p.x), sy(p.y, p.z));
        ctx.scale(1, .72);
        ctx.rotate(a);
        ctx.drawImage(dust, p.cut * PUFF, 0, PUFF, PUFF, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function drawChips(ctx, particles, sx, sy, unit) {
      for (const [dark, color] of CHIPS.entries()) {
        ctx.beginPath();
        for (const p of particles) {
          if (p.look !== 'chip' || p.dark !== dark) continue;
          const x = sx(p.x), y = sy(p.y, p.z), r = unit * p.size * Math.min(1, (1 - p.age / p.life) * 5), a = p.turn + p.roll * p.age;
          for (const [i, far] of (dark < WOOD ? [1, .7, .95, .6] : [1, .16, 1, .16]).entries()) ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a + i * 1.57) * r * far, y + Math.sin(a + i * 1.57) * r * far);
          ctx.closePath();
        }
        ctx.fillStyle = color;
        ctx.fill();
      }
    }

    // Along the way each goes, those of one heat in one stroke: first the glow round them, then the core.
    function drawSparks(ctx, particles, sx, sy, unit) {
      ctx.lineJoin = 'round';
      for (const [heat, [core, halo]] of HEAT.entries()) {
        let any = false;
        ctx.beginPath();
        for (const p of particles) {
          if (p.look !== 'spark' || Math.min(COLD - 1, Math.floor(p.age / p.life * COLD)) + (p.cold ? COLD : 0) !== heat) continue;
          const x = sx(p.x), y = sy(p.y, p.z), t = p.age / p.life, vx = sx(p.vx), vy = sy(p.vy, p.vz), v = Math.hypot(vx, vy) || 1;
          // A needle: a hot head, and a tail as long as the way it came in the last moment.
          const wide = Math.max(.55, unit * p.size * (1 - t * .55)), long = Math.max(wide * 3, Math.min(unit * .95, v * .06)), ux = vx / v, uy = vy / v;
          ctx.moveTo(x - ux * long, y - uy * long);
          ctx.lineTo(x - uy * wide, y + ux * wide);
          ctx.lineTo(x + ux * wide * 1.4, y + uy * wide * 1.4);
          ctx.lineTo(x + uy * wide, y - ux * wide);
          ctx.closePath();
          any = true;
        }
        if (!any) continue;
        ctx.globalAlpha = .30;
        ctx.strokeStyle = halo;
        ctx.lineWidth = Math.max(2.4, unit * .10);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = core;
        ctx.fill();
      }
    }

    // How bright a flash still is: at once at its brightest.
    const left = ({ power, age }) => power * Math.max(0, 1 - age / LIGHT) ** 2;

    const sparks = {
      /** How much of it the page can afford, 0 to 1 (showcase-pace.js). */
      share: 1,
      /** What the game would spray: glowing drops are sparks here, all else is dust and chips. */
      shed(particles, x, y, z, count, { glowing, ...how }) {
        if (glowing) return spit(particles, x, y, z, count * 2.4, { ...how, speed: how.speed * 1.25 });
        puff(particles, x, y, count * .5, { ...how, up: .5, size: .3, life: how.life * 2 });
        chip(particles, x, y, count * .25, { ...how, up: how.up * 1.4 });
      },
      /** Marks of the game that sparks and flash stand for here, and the hoops it draws round a clash. */
      covers: ({ kind, to }) => to !== undefined || !kind || kind === 'cross' || kind === 'shield',
      /** Something happened in the fight. `impact` is that of the blow, if it was one, and `parted` how it ended on a shield. */
      hear(e, duel, impact, parted) {
        const f = duel.fighters[e.who], { particles } = S;
        if (parted?.spot) clash(e, parted);
        else if (e.type === 'blink') vanish(e);
        else if (e.flame) burst(f.x, f.y);
        else if (e.type === 'block') flash(e.x, e.y, 1.15, e.perfect ? 1.3 : .85);
        else if (e.type === 'parry') flash(e.x, e.y, 1.25, 1.1);
        else if (e.type === 'swing' && e.shape === 'slam') pound(f.x + Math.cos(e.angle) * e.reach, f.y + Math.sin(e.angle) * e.reach, 1);
        else if (e.type === 'hit' && e.dirX !== undefined) {
          const { push = 0 } = impact ?? {};
          if (CLAD.includes(f.weapon)) {
            // Out of the plate, back at whoever struck it.
            spit(particles, f.x - e.dirX * .35, f.y - e.dirY * .35, 1.25, 8 + push * 9, { dirX: -e.dirX, dirY: -e.dirY, speed: 3.4, wide: 1.3 });
            flash(f.x - e.dirX * .35, f.y - e.dirY * .35, 1.25, .3 + push * .25);
          }
          if (push >= HARD) {
            // His heels plough the sand.
            puff(particles, f.x, f.y, 4 + push * 4, { dirX: e.dirX, dirY: e.dirY, speed: 1.2 + push, size: .32 });
            chip(particles, f.x, f.y, push * 5, { dirX: e.dirX, dirY: e.dirY });
          }
        } else if (e.type === 'death') landing.push({ x: f.x + (e.dirX ?? 0) * .9, y: f.y + (e.dirY ?? 0) * .9, after: .5 });
      },
      /** Once a picture, before anything is drawn: flashes die down, bodies come to the ground, and feet stir the dust. */
      step(duel, dt) {
        const { particles } = S;
        for (const one of flashes) one.age += dt;
        flashes = flashes.filter(one => one.age < LIGHT);
        for (const one of landing) if ((one.after -= dt) <= 0) {
          puff(particles, one.x, one.y, 12, { speed: 2.3, size: .44, life: 1.2 });
          chip(particles, one.x, one.y, 5);
        }
        landing = landing.filter(one => one.after > 0);
        // Fire sheds sparks along its way and lights the floor under it.
        for (const p of duel.projectiles) if (p.flame) {
          spit(particles, p.x, p.y, 1.2, 2, { dirX: -p.vx, dirY: -p.vy, speed: 1.6, up: 1.2, gravity: 3 });
          p.lit = (p.lit ?? 0) - dt;
          if (p.lit > 0) continue;
          p.lit = .06;
          flash(p.x, p.y, 1.2, .35);
        }
        for (const f of duel.fighters) {
          const foot = Math.floor(f.stride / STEP);
          if (walked[f.index] !== undefined && foot > walked[f.index] && f.gait > .5) puff(particles, f.x, f.y, 1, { dirX: -f.vx * .12, dirY: -f.vy * .12, speed: .5, size: .22, life: .7 });
          walked[f.index] = foot;
        }
      },
      /** The strongest flash near a man, for the light on a model: where it is from him, to the right, away from us and up, and its strength. */
      lamp({ x, y }) {
        let best = DARK, bright = .02;
        for (const one of flashes) {
          const dx = one.x - x, dy = one.y - y, own = left(one) / (1 + dx * dx + dy * dy);
          if (own > bright) [best, bright] = [[dx, -dy, one.z, left(one) * 1.5], own];
        }
        return best;
      },
      /** Drawn twice, as the renderer's own: what is `low` under everyone, the rest over them. */
      draw(ctx, particles, low, sx, sy, unit) {
        if (low) {
          drawDust(ctx, particles, sx, sy, unit);
          ctx.globalCompositeOperation = 'lighter';
          for (const one of flashes) {
            const r = unit * 2.4 * Math.sqrt(one.power);
            ctx.globalAlpha = Math.min(1, left(one) * .55);
            ctx.drawImage(one.cold ? frost : glow, sx(one.x) - r, sy(one.y) - r * K, r * 2, r * 2 * K);
          }
        } else {
          drawChips(ctx, particles, sx, sy, unit);
          ctx.globalCompositeOperation = 'lighter';
          drawSparks(ctx, particles, sx, sy, unit);
          for (const one of flashes) {
            const t = one.age / FLASH;
            if (t >= 1) continue;
            const x = sx(one.x), y = sy(one.y, one.z), r = unit * .85 * Math.sqrt(one.power), ray = r * (.65 + t * .6);
            ctx.globalAlpha = (1 - t) ** 2;
            ctx.drawImage(one.cold ? frost : glow, x - r, y - r, r * 2, r * 2);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(one.turn);
            ctx.drawImage(star, -ray, -ray, ray * 2, ray * 2);
            ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
      /** A new bout begins. */
      clear() { [flashes, landing, walked] = [[], [], []]; }
    };
    return sparks;
  }

  window.HadesShowcaseSparks = { strike };
})();
