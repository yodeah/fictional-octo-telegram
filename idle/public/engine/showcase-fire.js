// Fire and heat in the showcase's arena: flames in the bowls, tongues that lick off the lava and out of the cracks, bubbles
// that swell and burst, glowing air over everything hot, and ash. Only looks. Lengths are in screen units, as the layout's.
(function () {
  const COUNTS = { large: { licks: 14, wisps: 16, bubbles: 7, ash: 26 }, small: { licks: 6, wisps: 7, bubbles: 3, ash: 10 } };
  const between = (low, high) => low + Math.random() * (high - low);
  const TURN = Math.PI * 2;
  // From the edge of a flame to its heart: how wide each color is, and how far up it reaches.
  const COLORS = [['#4a0f07', 1.3, 1], ['#dd430e', 1, 1], ['#ff9a24', .8, .72], ['#ffe79a', .55, .44]];
  // Where a tongue stands on the foot, and how high it is.
  const TONGUES = [[-.34, .5], [.35, .56], [-.17, .82], [.18, .74], [0, 1.05]], SCRAPS = 3;
  const GLOW = 64, WISP = [48, 128], POP = .8, SPARE = 30, ENOUGH = 5;
  // Flames and bubbles keep away from the shore, whose stones stand in front of the lava.
  const AROUND = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function sheet(width, height, paint) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    paint(canvas.getContext('2d'));
    return canvas;
  }
  const soft = (g, x, y, r, stops) => {
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, color]) => light.addColorStop(at, color));
    return light;
  };
  const paintGlow = () => sheet(GLOW, GLOW, g => {
    g.fillStyle = soft(g, GLOW / 2, GLOW / 2, GLOW / 2, [[0, 'rgba(255,150,50,.5)'], [.4, 'rgba(255,100,25,.2)'], [1, 'rgba(255,80,20,0)']]);
    g.fillRect(0, 0, GLOW, GLOW);
  });
  // A curl of hot air: soft balls along a wave, thin at both ends.
  const paintWisp = () => sheet(...WISP, g => {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, x = WISP[0] / 2 + Math.sin(t * 7) * 7, y = 12 + t * (WISP[1] - 24), r = 4 + Math.sin(t * Math.PI) * 11;
      g.fillStyle = soft(g, x, y, r, [[0, 'rgba(255,140,60,.2)'], [1, 'rgba(255,90,30,0)']]);
      g.fillRect(0, y - r, WISP[0], r * 2);
    }
  });

  // One flame, its foot at x, y: five tongues that dance on one foot, and scraps that tear off above them. It needs no
  // memory, so it stands still when the clock does. `tall` is how many times its width it reaches.
  function flame(ctx, x, y, size, clock, seed, tall = 1) {
    const wind = Math.sin(clock * 1.7 + seed) * .1 + Math.sin(clock * 4.1 + seed * 2) * .05;
    const leaf = (foot, wide, high, lean) => {
      const tip = foot + lean;
      ctx.moveTo(foot - wide, y);
      ctx.bezierCurveTo(foot - wide * 1.25, y - high * .42, tip - wide * .1, y - high * .55, tip, y - high);
      ctx.bezierCurveTo(tip + wide * .35, y - high * .62, foot + wide * 1.3, y - high * .4, foot + wide, y);
      ctx.quadraticCurveTo(foot, y + wide * .7, foot - wide, y);
    };
    for (const [color, grown, reach] of COLORS) {
      ctx.fillStyle = color;
      ctx.beginPath();
      TONGUES.forEach(([side, high], i) => {
        const dance = 1 + .2 * Math.sin(clock * (6.3 + i * 1.1) + seed * 3 + i * 2) + .1 * Math.sin(clock * 13 + i * 4 + seed);
        leaf(x + side * size * (.4 + .6 * reach), size * .17 * grown, size * high * tall * dance * reach * (grown > 1 ? 1.08 : 1), size * (wind * high * 1.4 + Math.sin(clock * 5 + i * 1.9 + seed) * .06) * reach);
      });
      for (let i = 0; i < SCRAPS && reach > .7; i++) {
        const t = (clock * 1.1 + i / SCRAPS + seed * .37) % 1, r = size * .085 * Math.sin(t * Math.PI) * grown * reach;
        const cx = x + size * (wind * (1.3 + t) + Math.sin(i * 5 + seed + Math.floor(clock * 1.1 + i / SCRAPS + seed * .37) * 2.4) * .2), cy = y - size * tall * (.78 + t * .75);
        ctx.moveTo(cx, cy - r * 2.6);
        ctx.quadraticCurveTo(cx + r * 1.1, cy - r, cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI);
        ctx.quadraticCurveTo(cx - r * 1.1, cy - r, cx, cy - r * 2.6);
      }
      ctx.fill();
    }
  }

  function halo(ctx, glow, x, y, size, strength) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    ctx.drawImage(glow, x - size, y - size, size * 2, size * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Of the `grates`, the `cracks` and the `lava` it gets places, x and y each; `small` for phones. */
  function kindle({ grates, cracks, lava, small }) {
    const many = small ? COUNTS.small : COUNTS.large, glow = paintGlow(), wisp = paintWisp();
    const inside = lava.filter(([x, y]) => AROUND.every(([dx, dy]) => lava.some(place => place[0] === x + dx && place[1] === y + dy)));
    const some = kinds => kinds.filter(places => places.length);
    const crowded = (count, make) => Array.from({ length: count }, () => ({ x: 0, y: 0, size: 0, seed: 0, age: 0, life: 0, ...make }));
    // Whatever comes and goes: where it may, how long it lasts, and how large it is.
    const kinds = [
      { all: crowded(many.licks), from: some([inside, inside, cracks]), life: [.9, 1.9], size: [.3, .7] },
      { all: crowded(many.wisps), from: some([lava, grates, cracks]), life: [2, 3.6], size: [1, 1.9] },
      { all: crowded(many.bubbles), from: some([inside]), life: [1.2, 2.2], size: [.12, .26] }
    ];
    const [{ all: licks }, { all: wisps }, { all: bubbles }] = kinds;
    const ash = crowded(many.ash, { vx: 0, vy: 0 });
    let view = null, heat = 0, flares = [], last = 0;

    function visible([x, y]) {
      const left = view.x + x * view.scale, top = view.y + y * view.scale;
      return left > -SPARE && top > -SPARE && left < view.width + SPARE && top < view.height + SPARE * 3;
    }
    // One of the places in the picture, of any kind. Where there are few of a kind it stays empty now and then.
    function pick(from) {
      const kind = from[Math.floor(Math.random() * from.length)]?.filter(visible) ?? [];
      return Math.random() * ENOUGH < kind.length ? kind[Math.floor(Math.random() * kind.length)] : null;
    }

    function anew(one, { from, life, size }) {
      const place = pick(from);
      one.age = 0;
      one.life = place ? between(...life) : .5;
      one.size = place ? between(...size) : 0;
      if (!place) return;
      // Anywhere on open lava, but right in a crack.
      const off = cracks.includes(place) ? .06 : .35;
      one.x = place[0] + between(-off, off);
      one.y = place[1] + between(-off, off);
      one.seed = between(0, 20);
    }
    // Ash comes down anywhere in the picture.
    function fall(flake) {
      flake.age = 0;
      flake.life = between(4, 8);
      flake.size = between(.018, .045);
      flake.x = (between(0, view.width) - view.x) / view.scale;
      flake.y = (between(-.2, .8) * view.height - view.y) / view.scale;
      flake.vx = between(-.25, .1);
      flake.vy = between(.18, .45);
      flake.seed = between(0, 6);
    }

    // It swells, and when it bursts there is a ring and a few drops.
    function bubble(ctx, { x, y, size, seed, age, life }) {
      const t = age / life;
      ctx.beginPath();
      if (t < POP) {
        const r = size * Math.sin(t / POP * Math.PI / 2);
        // A dome that sits in the lava: a glowing rim, a crust and the light on its back.
        ctx.ellipse(x, y, r * 1.35, r * .62, 0, 0, TURN);
        ctx.fillStyle = '#ffa63c';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 1.05, 0, Math.PI, TURN);
        ctx.ellipse(x, y, r, r * .42, 0, 0, Math.PI);
        ctx.fillStyle = '#8f2508';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, y - r * .1, r * .74, r * .7, 0, Math.PI * 1.12, Math.PI * 1.62);
        ctx.strokeStyle = '#ff8a30';
        ctx.lineWidth = r * .16;
        ctx.stroke();
        return;
      }
      const out = (t - POP) / (1 - POP), wide = size * (1 + out * .9);
      ctx.ellipse(x, y, wide, wide * .6, 0, 0, TURN);
      ctx.strokeStyle = '#ffc35a';
      ctx.lineWidth = size * .28 * (1 - out);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const side = (i - 2) * .55 + Math.sin(seed + i) * .3, r = size * .2 * (1 - out * .6), cx = x + side * size * out * 1.6, cy = y - size * (3.4 + Math.sin(seed * 3 + i)) * out * (1.15 - out);
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, TURN);
      }
      ctx.fillStyle = '#ff8a2a';
      ctx.fill();
    }

    // As many of them as the page can afford.
    const fewer = all => fire.airy < 1 ? all.slice(0, Math.ceil(all.length * fire.airy)) : all;

    const fire = {
      /** How much there is beside the flames in the bowls: all, a share of it, or none. */
      airy: true,
      /** Once a picture. `mood` is from showcase-life.js: how the lava surges and what flares. */
      step(now, mood) {
        const first = !view, dt = first ? 0 : Math.min(.1, Math.max(0, now.clock - last));
        view = now;
        last = now.clock;
        ({ heat, flares } = mood);
        if (!fire.airy) return;
        for (const kind of kinds) for (const one of fewer(kind.all)) {
          one.age += dt;
          if (first || one.age >= one.life) anew(one, kind);
          if (first) one.age = between(0, one.life);
        }
        for (const flake of fewer(ash)) {
          flake.age += dt;
          if (first || flake.age >= flake.life) fall(flake);
          if (first) flake.age = between(0, flake.life);
          flake.x += (flake.vx + Math.sin(flake.age * 1.7 + flake.seed) * .3) * dt;
          flake.y += flake.vy * dt;
        }
      },
      /** On the ground, under everyone. */
      back(ctx) {
        if (!fire.airy) return;
        const { clock } = view, big = 1 + heat * .5;
        grates.forEach(([x, y], i) => visible([x, y]) && halo(ctx, glow, x, y, 1.7, .5 + .18 * Math.sin(clock * 1.9 + i * 2)));
        for (const one of fewer(bubbles)) if (one.size) bubble(ctx, one);
        for (const { x, y, size, seed, age, life } of fewer(licks)) {
          // Up quickly, and down to nothing.
          const now = size * big * Math.min(1, age * 5, (life - age) * 3);
          if (now < .02) continue;
          halo(ctx, glow, x, y - now * .4, now * 1.5, .8);
          flame(ctx, x, y, now, clock, seed, 1.25);
        }
        for (let i = 0; i < 2; i++) {
          const [x, y, power] = flares.slice(i * 3, i * 3 + 3);
          if (!(power > .04)) continue;
          halo(ctx, glow, x, y - power, 2.6 * power, .9);
          flame(ctx, x, y, .4 + power * .5, clock, i * 3 + 1, .8 + power * 1.8);
        }
        ctx.globalCompositeOperation = 'lighter';
        for (const { x, y, size, seed, age, life } of fewer(wisps)) {
          if (!size) continue;
          const t = age / life, wide = size * (.7 + t * .5), high = size * 2.6;
          ctx.globalAlpha = Math.min(1, .6 * big * Math.min(1, t * 4) * (1 - t));
          ctx.drawImage(wisp, x + Math.sin(clock * .9 + seed) * .18 - wide / 2, y - t * 2.2 - high * .8, wide, high);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
      /** Ash, over everyone, a few pixels each. */
      front(ctx) {
        if (!fire.airy) return;
        const least = 1.1 / view.scale;
        ctx.fillStyle = '#b9a6a2';
        for (const { x, y, size, seed, age, life } of fewer(ash)) {
          const r = Math.max(size, least);
          ctx.globalAlpha = .5 * Math.min(1, age * 2, life - age);
          ctx.beginPath();
          // It tumbles.
          ctx.ellipse(x, y, r, r * (.3 + .6 * Math.abs(Math.sin(age * 3 + seed))), seed, 0, TURN);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
      /** The fire of a bowl whose coals are at x, y. */
      bowl(ctx, x, y, size, clock, seed) {
        halo(ctx, glow, x, y - size * .4, size * 1.5, .8 + .15 * Math.sin(clock * 9 + seed * 5));
        flame(ctx, x, y, size, clock, seed, 1.15);
      }
    };
    return fire;
  }

  window.HadesShowcaseFire = { kindle };
})();
