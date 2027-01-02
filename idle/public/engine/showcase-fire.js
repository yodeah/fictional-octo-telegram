// Fire and heat in the showcase's arena: flames in the bowls and the sparks they spit, tongues that lick off the lava and out
// of the cracks, bubbles that swell and burst, glowing air over everything hot, and ash. The flames are simulated and painted
// by tools/gladiator/flames.py and only played here. Only looks. Lengths are in screen units, as the layout's.
(function () {
  const COUNTS = { large: { licks: 10, wisps: 16, bubbles: 6, ash: 26 }, small: { licks: 5, wisps: 7, bubbles: 3, ash: 10 } };
  const between = (low, high) => low + Math.random() * (high - low);
  const TURN = Math.PI * 2;
  // As in flames.py: a picture's size, where the coals are in it and how wide, how many there are of a flame, in how many
  // columns, and how many a second. The first flames are for bowls, the last is for open lava and cracks.
  const WIDE = 144, HIGH = 240, FOOT = 212, BED = 84, COUNT = 40, COLUMNS = 20, RATE = 24, BOWLS = 2;
  // How wide the coals are for a flame's size, how many sparks a bowl spits, and how long one flies.
  const COALS = 1.42, SPITS = 4, FLIGHT = 1.5;
  const GLOW = 64, WISP = [48, 128], POP = .8, SPARE = 30, ENOUGH = 5;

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

  // One flame, its foot at x, y. It needs no memory, so it stands still when the clock does. No two with different seeds are at
  // the same picture, and half of them are the other way round.
  function flame(ctx, { picture, dots }, kind, x, y, size, clock, seed, tall = 1) {
    const at = Math.floor((clock + seed * .61) * RATE * (.92 + seed % 5 * .04)) % COUNT, row = kind * COUNT / COLUMNS + Math.floor(at / COLUMNS);
    const unit = size * COALS / BED, wide = WIDE * unit, high = HIGH * unit * tall;
    ctx.save();
    ctx.translate(x, y);
    if (Math.floor(seed) % 2) ctx.scale(-1, 1);
    ctx.drawImage(picture, at % COLUMNS * WIDE * dots, row * HIGH * dots, WIDE * dots, HIGH * dots, -wide / 2, -FOOT * unit * tall, wide, high);
    ctx.restore();
  }

  // Sparks that a bowl spits, up on the hot air and out. They too know from the clock alone where they are.
  function spit(ctx, x, y, size, clock, seed, count) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const turn = clock / FLIGHT + i / SPITS + seed * .37, t = turn % 1, own = Math.sin(Math.floor(turn) * 12.9 + i * 78.2 + seed * 3.1);
      const cx = x + size * (own * (.25 + t * .8) + Math.sin(clock * 3 + i * 2 + seed) * .16 * t), cy = y - size * (.5 + t * (2.6 + own * .7)), r = .022 * (1 - t * .6);
      ctx.globalAlpha = Math.min(1, t * 6) * (1 - t);
      ctx.fillStyle = t < .4 ? '#ffd98a' : '#ff8a34';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 1.9, own * .5, 0, TURN);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function halo(ctx, glow, x, y, size, strength) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    ctx.drawImage(glow, x - size, y - size, size * 2, size * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Of the `grates`, the `cracks`, the `lava` and where it lies `open` enough for a flame it gets places, x and y each; `small` for phones.
   * `flames` is the sheet of flames, `dots` how large it is beside the large one. */
  function kindle({ grates, cracks, lava, open, small, flames, dots, plunges = [] }) {
    const film = { picture: flames, dots };
    const many = small ? COUNTS.small : COUNTS.large, glow = paintGlow(), wisp = paintWisp();
    const some = kinds => kinds.filter(places => places.length);
    const crowded = (count, make) => Array.from({ length: count }, () => ({ x: 0, y: 0, size: 0, seed: 0, age: 0, life: 0, ...make }));
    // Whatever comes and goes: where it may, how long it lasts, and how large it is.
    const kinds = [
      { all: crowded(many.licks), from: some([open, open, cracks]), life: [1.6, 3.4], size: [.34, .85] },
      { all: crowded(many.wisps), from: some([lava, grates, cracks]), life: [2, 3.6], size: [1, 1.9] },
      { all: crowded(many.bubbles), from: some([open]), life: [1.2, 2.2], size: [.1, .2] }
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
      const off = cracks.includes(place) ? .06 : .12;
      one.x = place[0] + between(-off, off);
      one.y = place[1] + between(-off, off);
      // A crack is too narrow for more than a small one.
      if (cracks.includes(place)) one.size *= .55;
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

    // It swells under the lava's skin, thin and bright on top, and bursts with a flash and a few drops.
    function bubble(ctx, { x, y, size, seed, age, life }) {
      const t = age / life;
      if (t < POP) {
        const up = Math.sin(t / POP * Math.PI / 2), r = size * up;
        halo(ctx, glow, x, y, r * 2.6, .55 * up);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * .92, 0, Math.PI, TURN);
        ctx.ellipse(x, y, r, r * .34, 0, 0, Math.PI);
        ctx.fillStyle = '#b8380c';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x - r * .12, y - r * .4, r * .52, r * .36, -.35, 0, TURN);
        ctx.fillStyle = '#f07a1e';
        ctx.fill();
        return;
      }
      const out = (t - POP) / (1 - POP);
      halo(ctx, glow, x, y, size * (3 + out * 2.4), 1 - out);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const side = (i - 2) * .55 + Math.sin(seed + i) * .3, r = size * .17 * (1 - out * .7), cx = x + side * size * out * 1.6, cy = y - size * (3.4 + Math.sin(seed * 3 + i)) * out * (1.15 - out);
        ctx.moveTo(cx + r, cy);
        ctx.ellipse(cx, cy, r, r * 1.5, side * .5, 0, TURN);
      }
      ctx.fillStyle = '#ffa040';
      ctx.fill();
    }

    // A fan of molten beads at the foot of a fall. Each has a ballistic arc
    // and cools from yellow to red. Derive the whole flight from the clock
    // so a hit stop freezes even a bead that has just left the surface.
    function spray(ctx, [x, y, width], clock) {
      const count = Math.ceil((small ? 7 : 14) * width * fire.airy);
      halo(ctx, glow, x, y, width + .55, .66 + .11 * Math.sin(clock * 10 + x));
      for (let i = 0; i < count; i++) {
        const seed = i * 7.47 + x, turn = clock * (1.72 + .36 * Math.sin(seed)) + seed;
        const t = turn - Math.floor(turn), side = Math.sin(seed * 3 + Math.floor(turn) * 2.4);
        const rise = .18 + .52 * side * side;
        const px = x + side * (.72 * width + .49 * t), py = y - 4 * rise * t * (1 - t);
        const r = (.032 + .021 * Math.cos(seed)) * (1 - .48 * t);
        ctx.globalAlpha = Math.sin(Math.PI * t);
        ctx.fillStyle = t < .55 ? '#fff6aa' : '#ff9b32';
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * (1 + Math.abs(1 - 2 * t)), side * (t - .5), 0, TURN);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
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
        for (const plunge of plunges) if (visible(plunge)) spray(ctx, plunge, clock);
        grates.forEach(([x, y], i) => visible([x, y]) && halo(ctx, glow, x, y, 1.7, .5 + .18 * Math.sin(clock * 1.9 + i * 2)));
        for (const one of fewer(bubbles)) if (one.size) bubble(ctx, one);
        for (const { x, y, size, seed, age, life } of fewer(licks)) {
          // It creeps up out of the lava and sinks back.
          const up = Math.min(1, age * 1.6, (life - age) * 1.6), now = size * big * (.45 + .55 * up);
          if (!size || up < .02) continue;
          halo(ctx, glow, x, y - now * .5, now * 1.9, .75 * up);
          ctx.globalAlpha = Math.min(1, up * 1.6);
          flame(ctx, film, BOWLS, x, y, now, clock, seed, .7 + .4 * up);
          ctx.globalAlpha = 1;
        }
        for (let i = 0; i < 2; i++) {
          const [x, y, power] = flares.slice(i * 3, i * 3 + 3);
          if (!(power > .04)) continue;
          halo(ctx, glow, x, y - power, 2.6 * power, .9);
          flame(ctx, film, i, x, y, .4 + power * .5, clock, i * 3 + 1, .5 + power * .9);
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
        if (plunges.length) {
          // A broad bed with a pair of shorter tongues, out of phase. The
          // flare that lifts the centre also lights the stone around it.
          const gust = .14 * Math.sin(clock * 8 + seed) + .09 * Math.sin(clock * 17 + seed * 5);
          halo(ctx, glow, x, y - size * .39, size * 2.65, .86 + gust * .5);
          for (const side of [-1, 1]) {
            flame(ctx, film, BOWLS, x + side * size * .32, y, size * .58, clock, seed + 3 + side, .86 - gust);
          }
          flame(ctx, film, seed % BOWLS, x, y, size * 1.06, clock, seed, .74 + gust);
          spit(ctx, x, y, size, clock, seed, Math.ceil(SPITS * fire.airy));
          return;
        }
        // Its light on the bowl and the air round it, never quite steady.
        halo(ctx, glow, x, y - size * .9, size * 3.1, .62 + .1 * Math.sin(clock * 9 + seed * 5) + .07 * Math.sin(clock * 23 + seed));
        flame(ctx, film, seed % BOWLS, x, y, size, clock, seed);
        spit(ctx, x, y, size, clock, seed, Math.ceil(SPITS * fire.airy));
      }
    };
    return fire;
  }

  window.HadesShowcaseFire = { kindle };
})();
