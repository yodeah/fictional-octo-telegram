// What lives in the showcase's arena: embers, smoke, steam, lava that surges and cracks that flare, and how all of it and
// the crowd answer to the fight. Only looks: it hears of the fight and never changes it, and nobody is hurt by it.
(function () {
  const K = .64;
  const COUNTS = { large: { embers: 60, puffs: 10 }, small: { embers: 24, puffs: 5 } };
  // A blow that throws a man this hard is felt in the ground, and one this hard is seen in the stands.
  const HEAVY = 1.3, HARD = .85;
  // Blood falls about this far behind the man, and hisses on a grate this near.
  const SPLASH = .9, HOT = 1.9;
  const FLARE = 1.5, STEAM = 1.2, SURGE = 1.1;

  const between = (low, high) => low + Math.random() * (high - low);
  const any = list => list[Math.floor(Math.random() * list.length)];

  // ---- Painted once ----
  const DOT = 32, PUFF = 96;
  const TINTS = [['#fff3c0', '255,190,80'], ['#ffc860', '255,120,30'], ['#ff8a3a', '220,60,16']];

  function sheet(width, height, paint) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    paint(canvas.getContext('2d'));
    return canvas;
  }

  // Three embers side by side, from hot to nearly out.
  const paintEmbers = () => sheet(DOT * TINTS.length, DOT, g => TINTS.forEach(([core, glow], i) => {
    const x = (i + .5) * DOT, y = DOT / 2, light = g.createRadialGradient(x, y, 0, x, y, y);
    light.addColorStop(0, core);
    light.addColorStop(.22, core);
    light.addColorStop(.34, `rgba(${glow},.55)`);
    light.addColorStop(1, `rgba(${glow},0)`);
    g.fillStyle = light;
    g.fillRect(i * DOT, 0, DOT, DOT);
  }));

  // Smoke and, beside it, pale steam: a few soft balls each.
  const paintPuffs = () => sheet(PUFF * 2, PUFF, g => ['74,56,58', '226,214,206'].forEach((rgb, i) => {
    for (const [x, y, r] of [[.5, .56, .36], [.34, .5, .26], [.66, .47, .28], [.48, .34, .25]]) {
      const at = [(i + x) * PUFF, y * PUFF], soft = g.createRadialGradient(...at, 0, ...at, r * PUFF);
      soft.addColorStop(0, `rgba(${rgb},.6)`);
      soft.addColorStop(.5, `rgba(${rgb},.3)`);
      soft.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = soft;
      g.fillRect(i * PUFF, 0, PUFF, PUFF);
    }
  }));

  /** `layout` as in arena.json, `lava` places where it is, all in screen units; `crowd` as from showcase-crowd.js, or null. */
  function wake({ layout, lava, crowd, small }) {
    const { embers: MANY, puffs: SMOKES } = small ? COUNTS.small : COUNTS.large;
    const sparks = paintEmbers(), clouds = paintPuffs();
    const grates = layout.grates.map(([x, y]) => ({ x, y, grate: true })), vents = [...grates, ...layout.cracks.map(([x, y]) => ({ x, y }))];
    const cracks = vents.map(({ x, y }) => [x, y * K]), bowls = layout.bowls.map(([x, y, size]) => [x, y - size * .7]);
    const some = kinds => kinds.filter(places => places.length);
    const fires = some([lava, lava, lava, cracks, bowls]), smoking = some([lava, bowls]), wells = some([lava]);

    // One object for each that there can ever be, used again and again. Before its time, `age` is below 0.
    const embers = Array.from({ length: MANY }, () => ({ x: 0, y: 0, vx: 0, vy: 0, fall: 0, age: 0, life: 0, size: 0, tint: 0, sway: 0 }));
    const puffs = Array.from({ length: SMOKES }, () => ({ x: 0, y: 0, vy: 0, age: 0, life: 0, size: 0 }));
    const flares = [0, 1].map(() => ({ x: 0, y: 0, power: 0, age: FLARE }));
    const steams = [0, 1].map(() => ({ x: 0, y: 0, age: STEAM }));
    // What the ground needs to know. `flares` holds x, y and strength of both.
    const mood = { clock: 0, heat: 0, flares: new Float32Array(6) };
    let seen = null, last = 0, ahead = 0, surging = 0, turn = 0, shaken = 0;

    // Somewhere that is on the picture now, if there is such a place among a few.
    function source(kinds, view, spare) {
      for (let tries = 0; tries < 8 && kinds.length; tries++) {
        const place = any(any(kinds));
        const x = view.x + place[0] * view.scale, y = view.y + place[1] * view.scale;
        if (x > -spare && y > -spare && x < view.width + spare && y < view.height + spare * 3) return place;
      }
      return null;
    }

    function rise(ember, view) {
      const place = source(fires, view, 20);
      ember.age = 0;
      // Nowhere to come from: it looks again in a while.
      ember.life = place ? between(1.6, 3.6) : .5;
      ember.size = place ? between(.07, .15) : 0;
      if (!place) return;
      ember.x = place[0] + between(-.4, .4);
      ember.y = place[1];
      ember.vx = between(-.18, .18);
      ember.vy = between(-1.35, -.55);
      ember.fall = 0;
      ember.tint = 1 + Math.floor(Math.random() * 2);
      ember.sway = between(0, 6.3);
    }

    // Embers thrown up out of a place. They are taken from those that float about.
    function burst(x, y, many, after) {
      for (let i = 0; i < many; i++) {
        const ember = embers[turn++ % MANY];
        ember.x = x + between(-.5, .5);
        ember.y = y + between(-.15, .15);
        ember.vx = between(-1.3, 1.3);
        ember.vy = between(-5.2, -2.4);
        ember.fall = 6;
        ember.age = -after - between(0, .1);
        ember.life = between(.6, 1.15);
        ember.size = between(.1, .2);
        ember.tint = Math.floor(Math.random() * 2);
        ember.sway = between(0, 6.3);
      }
    }

    function smoke(puff, view) {
      const place = source(smoking, view, 40);
      puff.age = 0;
      puff.life = place ? between(3, 5) : .5;
      puff.size = place ? between(.8, 1.5) : 0;
      if (!place) return;
      puff.x = place[0];
      // Above the flames, not in them.
      puff.y = place[1] - 1.1;
      puff.vy = between(-.6, -.35);
    }

    // At once at its brightest, and it stays there for a third of its time.
    const strength = ({ power, age }) => age < 0 ? 0 : power * Math.min(1, Math.max(0, 1 - age / FLARE) * 1.5);

    function flare({ x, y }, power, after) {
      // It already burns, or is about to.
      if (flares.some(one => one.x === x && one.y === y * K && one.age < FLARE * .4)) return;
      // The older one gives way; one that is still to come is the youngest.
      const [a, b] = flares, one = a.age >= b.age ? a : b;
      one.x = x;
      one.y = y * K;
      one.power = power;
      one.age = -after;
    }

    // The two nearest vents answer, as soon as the shock has run there.
    function quake(x, y, power) {
      // The man under the hammer is hit in the same moment as the floor.
      if (shaken > 0) return;
      shaken = .2;
      const near = vents.map(vent => ({ vent, far: Math.hypot(vent.x - x, vent.y - y) })).sort((a, b) => a.far - b.far).slice(0, 2);
      for (const [i, { vent, far }] of near.entries()) {
        const own = power * (i ? .6 : 1);
        flare(vent, own, far * .03);
        burst(vent.x, vent.y * K, Math.round(MANY * .22 * own), far * .03);
      }
    }

    function hiss(x, y) {
      const grate = grates.find(one => Math.hypot(one.x - x, one.y - y) < HOT), free = steams.findIndex(steam => steam.age >= STEAM);
      if (!grate || free < 0) return;
      const steam = steams[free];
      steam.x = grate.x + (x - grate.x) * .5;
      steam.y = grate.y + (y - grate.y) * .5;
      steam.age = 0;
      // Behind whoever stands on the grate.
      pieces[free].depth = steam.y - .6;
      flare(grate, .7, 0);
    }

    // Pale steam among the fighters, so that it is behind those in front of it.
    const pieces = steams.map(steam => ({
      depth: 0, x0: 0, x1: 0, tall: false,
      draw(ctx) {
        if (!life.airy || steam.age >= STEAM) return;
        for (let i = 0; i < 3; i++) {
          const t = (steam.age - i * .11) / (STEAM - .22);
          if (t <= 0 || t >= 1) continue;
          const wide = .5 + t * .9;
          ctx.globalAlpha = .55 * Math.min(1, t * 6) * (1 - t);
          ctx.drawImage(clouds, PUFF, 0, PUFF, PUFF, steam.x + (i - 1) * .3 - wide / 2, steam.y * K - t * 1.5 - wide * .6, wide, wide);
        }
        ctx.globalAlpha = 1;
      }
    }));

    // As many of them as the page can afford.
    const fewer = all => life.airy < 1 ? all.slice(0, Math.ceil(all.length * life.airy)) : all;

    function drift(dt, view) {
      for (const ember of fewer(embers)) {
        ember.age += dt;
        if (ember.age >= ember.life) rise(ember, view);
        if (ember.age < 0) continue;
        ember.vy += ember.fall * dt;
        ember.x += (ember.vx + Math.sin(ember.age * 2.6 + ember.sway) * .22) * dt;
        ember.y += ember.vy * dt;
      }
      for (const puff of fewer(puffs)) {
        puff.age += dt;
        if (puff.age >= puff.life) smoke(puff, view);
        puff.y += puff.vy * dt;
      }
    }

    const life = {
      mood, pieces,
      /** How much there is of embers, smoke and steam: all, a share of it, or none. */
      airy: true,
      /** Whether the dead move. */
      lively: true,
      /** Once a picture, before anything is drawn. */
      step(view) {
        const dt = seen ? Math.min(.1, Math.max(0, view.clock - last)) : 0;
        last = view.clock;
        if (!seen) {
          // As if it had been going on for a while.
          for (const ember of embers) { rise(ember, view); ember.age = between(0, ember.life); ember.y += ember.vy * ember.age; }
          for (const puff of puffs) { smoke(puff, view); puff.age = between(0, puff.life); puff.y += puff.vy * puff.age; }
        }
        seen = view;
        surging -= dt;
        shaken -= dt;
        const { heat } = mood;
        mood.heat = surging > 0 ? Math.min(1, heat + dt * 5) : Math.max(0, heat - dt);
        // Its own clock runs on faster, so that the lava never jumps.
        ahead += dt * mood.heat * 1.8;
        mood.clock = view.clock + ahead;
        for (let i = 0; i < 2; i++) {
          const one = flares[i];
          one.age += dt;
          mood.flares[i * 3] = one.x;
          mood.flares[i * 3 + 1] = one.y;
          mood.flares[i * 3 + 2] = strength(one);
          steams[i].age += dt;
        }
        if (life.airy) drift(dt, view);
        if (life.lively) crowd?.step(dt);
      },
      /** Smoke, over the ground and under everyone. */
      back(ctx) {
        if (!life.airy) return;
        for (const { x, y, age, life: long, size } of fewer(puffs)) {
          if (!size) continue;
          const t = age / long, wide = size * (1 + t * 1.2);
          ctx.globalAlpha = .75 * Math.min(1, t * 4) * (1 - t);
          ctx.drawImage(clouds, 0, 0, PUFF, PUFF, x - wide / 2, y - wide / 2, wide, wide);
        }
        ctx.globalAlpha = 1;
      },
      /** Embers, over everyone, but too small to hide anyone. */
      front(ctx, view) {
        if (!life.airy) return;
        // On a phone an ember would be less than a dot.
        const grown = Math.max(1, 34 / view.scale);
        ctx.globalCompositeOperation = 'lighter';
        for (const { x, y, age, life: long, size, tint } of fewer(embers)) {
          if (age <= 0 || !size) continue;
          const wide = size * grown * 2;
          ctx.globalAlpha = Math.min(1, age * 6, (long - age) * 2.2);
          ctx.drawImage(sparks, tint * DOT, 0, DOT, DOT, x - wide / 2, y - wide / 2, wide, wide);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
      /** Something happened in the fight. `impact` is that of the blow, if it was one. */
      hear(e, duel, impact) {
        const f = duel.fighters[e.who];
        if (e.type === 'swing') {
          // The hammer meets the floor whether or not it met a man.
          if (e.shape === 'slam') quake(f.x + Math.cos(e.angle) * e.reach, f.y + Math.sin(e.angle) * e.reach, 1);
        } else if (e.type === 'hit') {
          const { push = 0 } = impact ?? {};
          if (push >= HEAVY) quake(f.x, f.y, Math.min(1, push / 1.7));
          if (push >= HARD) crowd?.stir(f.x, f.y * K, push * .28);
          if (e.dirX !== undefined) hiss(f.x + e.dirX * SPLASH, f.y + e.dirY * SPLASH);
        } else if (e.type === 'death') {
          surging = SURGE;
          for (let i = 0; i < 3; i++) {
            const place = source(wells, seen, 0);
            if (place) burst(...place, Math.round(MANY * .1), i * .15);
          }
          crowd?.[duel.winner === null ? 'leap' : 'cheer'](f.x, f.y * K);
        }
      }
    };
    return life;
  }

  window.HadesShowcaseLife = { wake };
})();
