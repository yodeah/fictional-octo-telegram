// Blood in the showcase's arena, drawn like its fighters: flat color, an ink edge and a wet light. A wound throws strands
// that tear into drops, a splat has a rim, and a pool spreads under the fallen. The renderer moves and lands the drops
// (render-effects.js), and asks for these looks where a stage has a `blood` of its own.
(function () {
  const INK = '#2c040c', RED = '#b3112a', LIGHT = '#ff7f70';
  const FLOOR = { ink: '#25060b', red: '#7d0b1c', bright: '#a3142a', light: '#e8604f' };
  const TURN = Math.PI * 2, DROP = 96, DROPS = 8, SPLAT = [512, 256], POOL = 320, MIST = 96;
  // How the kinds of blow throw it: how wide to the sides, how steeply up, how far and how large.
  const THROWS = {
    point: { wide: .14, up: .75, far: 1.35, size: .85 },
    cut: { wide: .62, up: 1.15, far: 1.05, size: 1 },
    blunt: { wide: 1.15, up: .7, far: .75, size: 1.15 }
  };
  const BEADS = 7, STRAND = 11, TORN = .5, AHEAD = .05;

  const rand = (low, high) => low + Math.random() * (high - low);

  function sheet(width, height, paint) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    paint(canvas.getContext('2d'));
    return canvas;
  }
  // The same numbers every time, so that a splat looks the same in every bout.
  function dice(seed) {
    let at = seed;
    return () => (at = at * 16807 % 2147483647) / 2147483647;
  }

  // A closed soft line round a place, `rough` as a share of its size.
  function blot(g, x, y, wide, high, rough, roll, points = 13) {
    const at = Array.from({ length: points }, (_, i) => {
      const a = i / points * TURN, reach = 1 - rough + roll() * rough * 1.6;
      return [x + Math.cos(a) * wide * reach, y + Math.sin(a) * high * reach];
    });
    const middle = i => [0, 1].map(k => (at[i % points][k] + at[(i + 1) % points][k]) / 2);
    g.moveTo(...middle(0));
    for (let i = 1; i <= points; i++) g.quadraticCurveTo(...at[i % points], ...middle(i));
    g.closePath();
  }
  // All ink first and all color after it, so that shapes that touch are one.
  function inked(g, shapes, ink, color = FLOOR.red) {
    g.lineJoin = 'round';
    g.lineWidth = ink * 2;
    g.strokeStyle = FLOOR.ink;
    g.fillStyle = color;
    for (const how of ['stroke', 'fill']) for (const shape of shapes) {
      g.beginPath();
      shape();
      g[how]();
    }
  }
  function spot(g, color, x, y, wide, high, lean = 0) {
    g.beginPath();
    g.ellipse(x, y, wide, high, lean, 0, TURN);
    g.fillStyle = color;
    g.fill();
  }

  // Drops on the floor, side by side: torn at the edge, with a point and a few specks where they were going.
  const paintDrops = () => sheet(DROP * DROPS, DROP, g => {
    for (let i = 0; i < DROPS; i++) {
      const roll = dice(401 + i * 97), x = (i + .34) * DROP, y = DROP / 2, wide = 15 + roll() * 7, bend = (roll() - .5) * 16;
      const specks = Array.from({ length: 4 }, () => [x + 26 + roll() * 30, y + (roll() - .5) * 46, 1.6 + roll() * 3]);
      inked(g, [
        () => blot(g, x, y, wide, wide * .85, .34, dice(77 + i * 31), 11),
        () => {
          g.moveTo(x, y - wide * .55);
          g.quadraticCurveTo(x + wide * 1.4, y - wide * .2, x + 30 + roll() * 16, y + bend);
          g.quadraticCurveTo(x + wide * 1.2, y + wide * .5, x, y + wide * .55);
        },
        ...specks.map(([sx, sy, r]) => () => g.ellipse(sx, sy, r * 1.7, r, bend * .03, 0, TURN))
      ], 2.5);
      spot(g, FLOOR.bright, x - 1, y + 2, wide * .5, wide * .36);
    }
  });

  // What a heavy blow leaves, thrown to the right: the mass, fingers that end in drops, and a few more beyond.
  const paintSplats = () => Array.from({ length: 5 }, (_, n) => sheet(...SPLAT, g => {
    const roll = dice(911 + n * 577), fingers = Array.from({ length: 9 }, (_, i) => ({ a: (i / 8 - .5) * 1.5 + (roll() - .5) * .2, long: 110 + roll() * 230, wide: 7 + roll() * 11, end: 7 + roll() * 11 }));
    const loose = Array.from({ length: 16 }, () => [90 + roll() * 390, 24 + roll() * 208, 2.5 + roll() * 6]);
    const tip = ({ a, long }) => [118 + Math.cos(a) * long, 128 + Math.sin(a) * long * .62];
    inked(g, [
      () => blot(g, 124, 128, 74, 58, .26, dice(33 + n * 7), 15),
      ...fingers.map(finger => () => {
        const { a, wide, end } = finger, [x, y] = tip(finger), side = [Math.sin(a) * wide, Math.cos(a) * wide];
        g.moveTo(132 - side[0], 128 + side[1]);
        g.quadraticCurveTo((132 + x) / 2, (128 + y) / 2, x - side[0] * .2, y + side[1] * .2);
        g.lineTo(x + side[0] * .2, y - side[1] * .2);
        g.quadraticCurveTo((132 + x) / 2, (128 + y) / 2, 132 + side[0], 128 - side[1]);
        g.closePath();
        g.moveTo(x + end * 1.5, y);
        g.ellipse(x, y, end * 1.5, end, a, 0, TURN);
      }),
      ...loose.map(([x, y, r]) => () => g.ellipse(x, y, r * 1.6, r, 0, 0, TURN))
    ], 5);
    g.fillStyle = FLOOR.bright;
    g.beginPath();
    blot(g, 122, 132, 48, 34, .3, dice(55 + n), 11);
    g.fill();
    spot(g, FLOOR.light, 96, 100, 17, 5, -.4);
    for (const finger of fingers) spot(g, FLOOR.light, tip(finger)[0] - 2, tip(finger)[1] - finger.end * .35, finger.end * .45, finger.end * .2);
  }));

  // A pool seen from above.
  const paintPools = () => Array.from({ length: 3 }, (_, n) => sheet(POOL, POOL, g => {
    const half = POOL / 2, roll = dice(71 + n * 13), lobes = Array.from({ length: 5 }, () => [roll() * TURN, .36 + roll() * .16, .22 + roll() * .16]);
    inked(g, [
      () => blot(g, half, half, half * .56, half * .56, .2, dice(21 + n * 5), 14),
      ...lobes.map(([a, far, r]) => () => blot(g, half + Math.cos(a) * half * far, half + Math.sin(a) * half * far, half * r, half * r, .14, dice(8 + n), 9))
    ], 5, '#650916');
    // Thin at the shore, deep in the middle.
    const deep = g.createRadialGradient(half, half, half * .1, half, half, half * .7);
    deep.addColorStop(0, 'rgba(40,3,10,.6)');
    deep.addColorStop(1, 'rgba(90,8,20,0)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = deep;
    g.fillRect(0, 0, POOL, POOL);
    g.globalCompositeOperation = 'source-over';
    // The fires of the arena in it.
    spot(g, FLOOR.light, half - half * .3, half - half * .3, half * .17, half * .035, -.35);
    spot(g, '#ffb06a', half + half * .26, half - half * .16, half * .07, half * .02, .3);
  }));

  const paintMist = () => sheet(MIST, MIST, g => {
    for (const [x, y, r] of [[.5, .5, .48], [.36, .42, .3], [.63, .57, .32]]) {
      const light = g.createRadialGradient(x * MIST, y * MIST, 0, x * MIST, y * MIST, r * MIST);
      light.addColorStop(0, 'rgba(190,20,44,.5)');
      light.addColorStop(1, 'rgba(150,10,30,0)');
      g.fillStyle = light;
      g.fillRect(0, 0, MIST, MIST);
    }
  });

  /** The arena's blood, all of it painted once. */
  function pour() {
    const drops = paintDrops(), splats = paintSplats(), pools = paintPools(), mist = paintMist();

    // From one that is thrown to one that lies: smaller toward its end instead of paler.
    const left = p => Math.min(1, 4 * (1 - p.age / p.life));

    return {
      splats,
      /** How far from where he was hit a fallen man lies, along the blow. */
      reach: () => 1.2,
      /** Adds the blood of a wound at x, y, z to `particles`: `count` as the engine's own, `kind` the kind of blow. */
      shed(particles, x, y, z, count, { dirX = 0, dirY = 0, speed, up, gravity, size, life, kind }) {
        const aimed = Math.hypot(dirX, dirY) > .01, way = Math.atan2(dirY, dirX), how = THROWS[kind] ?? THROWS.cut;
        const add = (vx, vy, vz, r, more) => {
          // The fight stands still for a moment as a blow lands: by then it is already on its way.
          const on = more?.mist ? 0 : AHEAD * (more ? 1 : rand(.2, 1.4));
          const p = { x: x + vx * on, y: y + vy * on, z: z + vz * on, vx, vy, vz, gravity, size: r, life: life * 1.4, age: 0, stain: true, ...more };
          particles.push(p);
          return p;
        };
        const strands = aimed ? Math.min(6, Math.round(count / STRAND)) : 0;
        for (let i = 0; i < strands; i++) {
          // Side by side over the whole width, the middle ones farthest.
          const across = strands > 1 ? i / (strands - 1) * 2 - 1 : 0, a = way + across * how.wide + rand(-.12, .12);
          const v = speed * how.far * (1 - Math.abs(across) * .3) * rand(.85, 1.25), rise = up * how.up * rand(.5, 1.2), thick = size * how.size * rand(.5, .95);
          const bend = rand(0, TURN), curl = rand(.07, .2);
          let ahead = null;
          for (let bead = 0; bead < BEADS; bead++) {
            const slow = 1 - bead * .1, b = a + Math.sin(bend + bead * .75) * curl;
            ahead = add(Math.cos(b) * v * slow, Math.sin(b) * v * slow, rise * slow ** 1.8 * (1 + Math.sin(bend * 2 + bead * .9) * curl), thick * (bead ? .74 - bead * .065 : 1.1), { ahead, strand: true, wet: !bead });
          }
        }
        for (let i = 0; i < Math.ceil(count * .55); i++) {
          const a = aimed ? way + rand(-1, 1) * (how.wide + .35) : rand(0, TURN), v = speed * how.far * rand(.25, 1.3);
          // Many small ones and a few large ones.
          add(Math.cos(a) * v, Math.sin(a) * v, up * rand(.2, 1.3), size * how.size * (.18 + .62 * Math.random() ** 3));
        }
        if (aimed && count > 7) add(dirX * .9, dirY * .9, .25, .3 + size * 4, { mist: true, gravity: 0, life: .3 });
      },
      /** Everything in the air. `sx` and `sy` say where a place is, `unit` how many pixels one is. */
      fly(ctx, particles, sx, sy, unit) {
        const all = particles.filter(p => p.stain);
        if (!all.length) return;
        for (const p of all) {
          if (!p.mist) continue;
          const t = p.age / p.life, r = unit * p.size * (.8 + t * 1.5);
          ctx.globalAlpha = .9 * (1 - t);
          ctx.drawImage(mist, sx(p.x) - r, sy(p.y, p.z) - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
        const wet = [];
        ctx.beginPath();
        for (const p of all) {
          if (p.mist) continue;
          const x = sx(p.x), y = sy(p.y, p.z), r = p.size * unit * left(p), vx = sx(p.vx), vy = sy(p.vy, p.vz), v = Math.hypot(vx, vy);
          // Drawn out behind it, the faster the longer.
          const a = Math.atan2(vy, vx), tail = p.strand ? r : Math.min(r * 4.5, r + v * .035);
          ctx.moveTo(x - Math.cos(a) * tail, y - Math.sin(a) * tail);
          ctx.arc(x, y, r, a + Math.PI / 2, a - Math.PI / 2, true);
          ctx.closePath();
          if (p.wet && r > 2.2) wet.push(x, y, r);
          const { ahead } = p;
          if (!ahead || ahead.age >= ahead.life) continue;
          const dx = sx(ahead.x) - x, dy = sy(ahead.y, ahead.z) - y, far = Math.hypot(dx, dy), whole = 1 - far / unit / TORN;
          if (whole <= 0 || far < .01) continue;
          // What still holds two drops together gets thinner until it tears.
          const own = r * whole, other = ahead.size * unit * left(ahead) * whole, nx = -dy / far, ny = dx / far;
          ctx.moveTo(x + nx * own, y + ny * own);
          ctx.lineTo(x + dx + nx * other, y + dy + ny * other);
          ctx.lineTo(x + dx - nx * other, y + dy - ny * other);
          ctx.lineTo(x - nx * own, y - ny * own);
          ctx.closePath();
        }
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(1.5, unit * .036);
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = RED;
        ctx.fill();
        ctx.beginPath();
        for (let i = 0; i < wet.length; i += 3) {
          const r = wet[i + 2] * .24, x = wet[i] - r, y = wet[i + 1] - r * 1.1;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TURN);
        }
        ctx.fillStyle = LIGHT;
        ctx.fill();
      },
      /** A drop of size `r` on the floor, at 0, 0 and drawn out to the right by `stretch`. */
      drop(g, r, alpha, stretch) {
        const far = 1 + (stretch - 1) * .4, long = r * 5 * Math.sqrt(far), wide = r * 5 / Math.sqrt(far), one = Math.floor(Math.random() * DROPS);
        g.globalAlpha = Math.min(1, alpha * 1.25);
        g.drawImage(drops, one * DROP, 0, DROP, DROP, -long * .34, -wide / 2, long, wide);
      },
      /** The pools under the fallen, under everyone. */
      lie(ctx, lying, sx, sy, unit, flat) {
        for (const pool of lying) {
          pool.look ??= Math.floor(Math.random() * pools.length);
          // Fast at first, then slower and slower.
          const r = pool.to * Math.sin(Math.min(1, pool.r / pool.to) * Math.PI / 2) * 1.4 * unit;
          ctx.drawImage(pools[pool.look], sx(pool.x) - r, sy(pool.y) - r * flat, r * 2, r * 2 * flat);
        }
      }
    };
  }

  window.HadesShowcaseBlood = { pour };
})();
