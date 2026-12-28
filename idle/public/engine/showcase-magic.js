// What the wizard's magic looks like: fire that bursts, a shard of ice, the block it locks a man in and how that breaks, the circle that closes under
// whoever the storm is meant for, and the lightning. Part of the sparks (showcase-sparks.js), whose light, dust and needles it uses. Only looks.
(function () {
  const { dark } = window.HadesShowcaseBats;
  const TURN = Math.PI * 2, K = .64, rand = (a, b) => a + Math.random() * (b - a);
  const LIGHTNING = .42, JITTER = .055, SKY = 11, KINKS = 11;
  // The ice: how far it reaches round a man on the floor, how high its corners are, how fast it grows, and its sides from dark to bright.
  const ROUND = .92, CORNERS = [2.75, 3.15, 2.5, 2.95, 3.25, 2.65], GROWS = .13, SIDES = ['#1f7fdc', '#3fa6f2', '#7fd0ff', '#c4ecff'];
  // Spikes at its foot: where round him, how far out, how wide and how high.
  const SPIKES = [[.25, 1.02, .20, .75], [.95, 1.10, .16, .50], [1.55, 1.00, .24, .95], [2.2, 1.12, .17, .55], [2.85, 1.02, .21, .80], [-.35, 1.08, .15, .45], [3.5, 1.08, .15, .42]];

  function path(ctx, points) {
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) ctx[i ? 'lineTo' : 'moveTo'](x, y);
    ctx.closePath();
  }

  /** `tools` are the sparks' own: spit, puff, chip, flash, and `particles()`, where they all go. */
  function conjure({ spit, puff, chip, flash, particles }) {
    let bolts = [], casts = [], iced = [];
    const demon = dark({ spit, puff, chip, flash, particles });

    // Fire bursts on a man: tongues of sparks all round and upward, and smoke after them.
    function burst({ x, y }) {
      spit(particles(), x, y, 1.2, 30, { speed: 3.6, up: 3.4, gravity: 5 });
      puff(particles(), x, y, 6, { speed: 1.4, size: .42, up: 1.6, life: 1.2 });
      flash(x, y, 1.2, 1.5);
    }
    // Where he was the light falls in on itself, and where he is it flies apart.
    function vanish({ from, to }) {
      for (const { x, y } of [from, to]) {
        for (const z of [.3, 1.2, 2.1]) spit(particles(), x, y, z, 14, { speed: 2.4, up: 2.2, gravity: -1.5, cold: true });
        puff(particles(), x, y, 5, { speed: 1.5, size: .38 });
        flash(x, y, 1.3, 1.6, true);
      }
    }
    function chill({ x, y }) {
      for (const z of [.4, 1.4]) spit(particles(), x, y, z, 14, { speed: 2.8, up: 2, gravity: 6, cold: true });
      flash(x, y, 1.3, 1.7, true);
    }
    // The block flies apart in splinters of ice.
    function crack({ x, y }) {
      for (const z of [.4, 1.2, 2, 2.7]) {
        spit(particles(), x, y, z, 12, { speed: 4.2, up: 2.4, cold: true });
        for (let i = 0; i < 5; i++) particles().push({
          x, y, z, vx: rand(-3.4, 3.4), vy: rand(-3.4, 3.4), vz: rand(.5, 4), gravity: 11, size: rand(.07, .17), life: rand(.5, .95), age: 0, look: 'chip', turn: rand(0, TURN), roll: rand(-14, 14), dark: 4 + i % 2
        });
      }
      flash(x, y, 1.4, 1.5, true);
    }
    function thunder({ x, y }) {
      bolts.push({ x, y, age: 0, drawn: -1, ways: [] });
      spit(particles(), x, y, .2, 60, { speed: 6.5, up: 4.5, cold: true });
      for (let i = 0; i < 12; i++) puff(particles(), x, y, 1, { dirX: Math.cos(i / 12 * TURN) * 2, dirY: Math.sin(i / 12 * TURN) * 2, speed: 3.4, size: .5, life: 1.2 });
      chip(particles(), x, y, 18);
      flash(x, y, .3, 5, true);
      flash(x, y, 1.6, 3.4, true);
    }

    // A way from the sky down to the spot that is new every few pictures.
    const kinked = wild => Array.from({ length: KINKS + 1 }, (_, i) => {
      const up = i / KINKS;
      return [rand(-wild, wild) * Math.min(1, up * 5) + up * up * wild * 1.6, SKY * up];
    });

    // The circle under him who is meant: it closes in, turns faster and faster, and is whole as the lightning comes.
    function circle(ctx, { x, y, part }, sx, sy, unit) {
      ctx.save();
      ctx.translate(sx(x), sy(y, 0));
      ctx.scale(unit, unit * K);
      ctx.rotate(part * part * 5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#7fd0ff';
      ctx.globalAlpha = .25 + .65 * part;
      ctx.lineWidth = .05 + .04 * part;
      const r = 1.45, closing = 3.4 - 1.95 * part;
      for (const far of [r, r * .78, closing]) { ctx.beginPath(); ctx.arc(0, 0, far, 0, TURN); ctx.stroke(); }
      // Two triangles in the ring, drawn line by line.
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i % 3 / 3 * TURN + (i < 3 ? 0 : TURN / 6), b = a + TURN / 3, drawn = Math.max(0, Math.min(1, part * 7 - i));
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo((Math.cos(a) + (Math.cos(b) - Math.cos(a)) * drawn) * r, (Math.sin(a) + (Math.sin(b) - Math.sin(a)) * drawn) * r);
      }
      ctx.stroke();
      ctx.fillStyle = '#2f7fe0';
      ctx.globalAlpha = .30 * part;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TURN);
      ctx.fill();
      ctx.restore();
    }

    function shard(ctx, p, sx, sy, unit) {
      const x = sx(p.x), y = sy(p.y, 1.3), a = Math.atan2(p.vy * K, p.vx), at = (ahead, aside) => [x + (Math.cos(a) * ahead - Math.sin(a) * aside) * unit, y + (Math.sin(a) * ahead + Math.cos(a) * aside) * unit];
      for (const [color, points] of [['#7cc8f5', [at(.55, 0), at(.05, .17), at(-.75, 0), at(.05, -.17)]], ['#f2fcff', [at(.55, 0), at(.05, -.17), at(-.75, 0), at(0, -.02)]]]) {
        path(ctx, points);
        ctx.fillStyle = color;
        ctx.fill();
      }
    }

    function lightning(ctx, bolt, sx, sy, unit) {
      const { x, y, age, ways } = bolt, left = 1 - age / LIGHTNING;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const [i, way] of ways.entries()) for (const [wide, color, alpha] of [[.62, '#2f6bff', .30], [.26, '#7fcfff', .7], [.10, '#ffffff', 1]]) {
        ctx.beginPath();
        for (const [k, [aside, z]] of way.entries()) ctx[k ? 'lineTo' : 'moveTo'](sx(x + aside), sy(y, z));
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha * left ** .6;
        ctx.lineWidth = unit * wide * (i ? .4 : 1) * (.4 + .6 * left);
        ctx.stroke();
      }
      ctx.restore();
    }

    return {
      /** Something happened in the fight. Says whether it was magic. */
      hear(e, duel) {
        const f = duel.fighters[e.who];
        if (demon.hear(e, duel)) return true;
        if (e.type === 'blink') vanish(e);
        else if (e.type === 'bolt') thunder(e);
        else if (e.type === 'broken') chill(f);
        else if (e.magic === 'flame') burst(f);
        else if (e.magic === 'frost') chill(f);
        else return !!e.magic;
        return true;
      },
      /** Once a picture, before anything is drawn. */
      step(duel, dt) {
        demon.step(duel, dt);
        for (const bolt of bolts) {
          bolt.age += dt;
          if (Math.floor(bolt.age / JITTER) === bolt.drawn) continue;
          bolt.drawn = Math.floor(bolt.age / JITTER);
          bolt.ways = [.35, .9, 1.2].map(kinked);
        }
        bolts = bolts.filter(({ age }) => age < LIGHTNING);
        // Fire sheds sparks along its way, ice glitters, and either lights the floor under it.
        for (const p of duel.projectiles) if (p.flame || p.frost) {
          spit(particles(), p.x, p.y, 1.2, 2, { dirX: -p.vx, dirY: -p.vy, speed: 1.6, up: 1.2, gravity: 3, cold: !!p.frost });
          p.lit = (p.lit ?? 0) - dt;
          if (p.lit > 0) continue;
          p.lit = .06;
          flash(p.x, p.y, 1.2, .35, !!p.frost);
        }
        casts = duel.fighters.filter(({ dead, action: a }) => !dead && a?.magic === 'storm' && a.t < a.windup).map(f => {
          const { x, y } = duel.fighters[f.action.rival], part = f.action.t / f.action.windup;
          // What he calls comes up out of the sand round him, and it flickers over his staff.
          const a = rand(0, TURN), far = rand(.6, 1.5);
          spit(particles(), f.x + Math.cos(a) * far, f.y + Math.sin(a) * far, .1, 2 * part, { speed: .3, up: 3, gravity: -4, cold: true });
          if (Math.random() < dt * (4 + part * 12)) flash(f.x + rand(-.2, .4), f.y, 4.2, .35 + part * .8, true);
          return { x, y, part };
        });
        for (const f of duel.fighters) {
          const now = f.frozenUntil > duel.time && !f.dead;
          if (iced[f.index] && !now) crack(f);
          iced[f.index] = now;
        }
      },
      /** Under everyone. */
      low(ctx, sx, sy, unit) {
        demon.low(ctx, sx, sy, unit);
        for (const one of casts) circle(ctx, one, sx, sy, unit);
      },
      /** Over everyone. */
      high(ctx, duel, sx, sy, unit) {
        for (const p of duel?.projectiles ?? []) if (p.frost) shard(ctx, p, sx, sy, unit);
        for (const bolt of bolts) lightning(ctx, bolt, sx, sy, unit);
        demon.high(ctx, sx, sy, unit);
      },
      /** The block round a man who has been in it for `age` seconds, over him alone. */
      ice(ctx, { x, y }, age, sx, sy, unit) {
        const grown = Math.min(1, age / GROWS) ** .5;
        const foot = CORNERS.map((_, i) => [Math.cos((i + .3) / 6 * TURN) * ROUND, Math.sin((i + .3) / 6 * TURN) * ROUND * .8]);
        const low = foot.map(([a, b]) => [sx(x + a), sy(y + b, 0)]), high = foot.map(([a, b], i) => [sx(x + a * .8), sy(y + b * .8, CORNERS[i] * grown)]);
        ctx.save();
        ctx.lineJoin = 'round';
        const facet = (points, color, alpha, edge = .75) => {
          path(ctx, points);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          ctx.fill();
          ctx.globalAlpha = edge;
          ctx.strokeStyle = '#effbff';
          ctx.lineWidth = Math.max(1, unit * .028);
          ctx.stroke();
        };
        // The three sides that look at us, and the top.
        for (const [i, next, color, alpha] of [[2, 3, SIDES[0], .50], [0, 1, SIDES[2], .40], [1, 2, SIDES[1], .42]]) facet([low[i], low[next], high[next], high[i]], color, alpha);
        facet(high, SIDES[3], .42);
        // Light that runs down inside it.
        ctx.globalAlpha = .5;
        ctx.fillStyle = '#ffffff';
        for (const [from, wide] of [[.16, .10], [.34, .04]]) {
          const on = (share, up) => [0, 1].map(k => (low[0][k] + (low[1][k] - low[0][k]) * share) * (1 - up) + (high[0][k] + (high[1][k] - high[0][k]) * share) * up);
          path(ctx, [on(from, .12), on(from + wide, .12), on(from + wide + .14, .9), on(from + .14, .9)]);
          ctx.fill();
        }
        for (const [a, far, wide, tall] of SPIKES) {
          const bx = x + Math.cos(a) * far, by = y + Math.sin(a) * far * .8, tip = [sx(bx + Math.cos(a) * .22), sy(by, tall * grown)];
          facet([[sx(bx - wide), sy(by, 0)], tip, [sx(bx), sy(by + .06, 0)]], SIDES[1], .85, .5);
          facet([[sx(bx), sy(by + .06, 0)], tip, [sx(bx + wide), sy(by, 0)]], SIDES[3], .85, .5);
        }
        ctx.restore();
      },
      clear() {
        [bolts, casts, iced] = [[], [], []];
        demon.clear();
      }
    };
  }

  window.HadesShowcaseMagic = { conjure };
})();
