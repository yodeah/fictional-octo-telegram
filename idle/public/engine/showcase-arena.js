// The showcase's own arena, a fighting pit over a lake of lava (tools/gladiator/arena.py): its files, its map for the
// rules, and the stage the renderer sets its fighters on.
(function () {
  const { HadesData: { maps }, HadesShowcaseGround: Ground, HadesShowcaseCrowd: Crowd, HadesShowcaseLife: Life } = window;
  const folder = new URL('../sprites/arena/', document.currentScript.src);
  const K = .64, MAP = 'firepit';
  // Pixels a unit in the pictures of what can be walked behind, and how much smaller the phone's are.
  const FINE = 100, SMALL = .6;
  // Less than this tall, a piece hides nobody.
  const TALL = 1.6;
  const BOUNDS = [-15, -10, 30, 20], BEYOND = [-15, -20, 30, 40];

  // Its middle is empty, and nothing stops a body but the edge.
  maps[MAP] = { name: 'Fire pit', a: 10.2, b: 6.9, obstacles: [] };

  // ---- The fire in the bowls ----
  // Painted once, a loop of pictures side by side. In a cell the flame's foot is at 0, 0 and its size is 1.
  const CELL = { frames: 12, dots: 96, x: -.8, y: -1.45, w: 1.6, h: 1.7 };

  function tongue(g, x, wide, tall, lean, color) {
    g.beginPath();
    g.moveTo(x - wide, 0);
    g.bezierCurveTo(x - wide * 1.15, -tall * .45, x + lean - wide * .15, -tall * .6, x + lean * 1.6, -tall);
    g.bezierCurveTo(x + lean + wide * .45, -tall * .6, x + wide * 1.2, -tall * .4, x + wide, 0);
    g.quadraticCurveTo(x, wide * .55, x - wide, 0);
    g.fillStyle = color;
    g.fill();
  }

  function paintFire() {
    const { frames, dots, x, y, w, h } = CELL;
    const sheet = Object.assign(document.createElement('canvas'), { width: Math.ceil(frames * w * dots), height: Math.ceil(h * dots) }), g = sheet.getContext('2d');
    for (let frame = 0; frame < frames; frame++) {
      // Whole waves in a loop, so that its end meets its beginning.
      const wave = (times, at) => Math.sin((frame / frames * times + at) * Math.PI * 2);
      g.setTransform(dots, 0, 0, dots, (frame * w - x) * dots, -y * dots);
      const glow = g.createRadialGradient(0, -.4, 0, 0, -.4, .78);
      glow.addColorStop(0, 'rgba(255,140,40,.42)');
      glow.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = glow;
      g.fillRect(x, y, w, h);
      for (const [grown, color] of [[1.14, '#3a0d06'], [1, '#d6420f']]) {
        tongue(g, -.2, .13 * grown, (.55 + wave(2, .1) * .13) * grown, -.08 + wave(1, .3) * .05, color);
        tongue(g, .21, .12 * grown, (.5 + wave(3, .6) * .12) * grown, .07 + wave(1, .8) * .05, color);
        tongue(g, 0, .27 * grown, (.98 + wave(2, .4) * .12) * grown, wave(1, 0) * .09, color);
      }
      tongue(g, 0, .19, .7 + wave(2, .5) * .09, wave(1, .05) * .07, '#ff9a26');
      tongue(g, 0, .11, .42 + wave(3, .2) * .06, wave(1, .1) * .04, '#ffe48a');
    }
    return sheet;
  }

  // The bowls are drawn among the fighters, so each fire goes with its own.
  function fireOf(sheet, [x, y, size, depth = y / K + 1], i) {
    const { frames, dots } = CELL;
    return {
      depth: depth + .01, x0: x, x1: x, tall: false,
      draw: (ctx, view) => {
        const frame = Math.floor(view.clock * 13 + i * 5) % frames;
        ctx.drawImage(sheet, frame * CELL.w * dots, 0, CELL.w * dots, CELL.h * dots, x + CELL.x * size, y + CELL.y * size, CELL.w * size, CELL.h * size);
      }
    };
  }

  function pieceOf(atlas, dots, [x, y, w, h, left, top, depth]) {
    const wide = w / FINE, high = h / FINE;
    return {
      depth, x0: left, x1: left + wide, tall: high > TALL,
      draw: ctx => ctx.drawImage(atlas, x * dots, y * dots, w * dots, h * dots, left, top, wide, high)
    };
  }

  // Where there is lava, a place for every square unit of it, read from the map the ground flows by.
  function poolsOf(flow) {
    const [left, top, wide, high] = BEYOND, half = flow.width / 2;
    const g = Object.assign(document.createElement('canvas'), { width: wide, height: high }).getContext('2d', { willReadFrequently: true });
    g.drawImage(flow, half, 0, half, flow.height, 0, 0, wide, high);
    const { data } = g.getImageData(0, 0, wide, high), pools = [];
    for (let i = 0; i < wide * high; i++) if (data[i * 4] > 200) pools.push([left + i % wide + .5, top + Math.floor(i / wide) + .5]);
    return pools;
  }

  // ---- What it leaves out at each step (showcase-pace.js) ----
  // First embers, smoke and steam. Then the dead sit still, which costs next to nothing.
  const levelsOf = step => ({ airy: step < 1, lively: step < 2, half: step >= 3, still: step >= 4, sharpness: step >= 5 ? .7 : 1 });

  /** Downloads the arena, `small` for phones, and opens its ground on `canvas`. `progress` hears how much is there, 0 to 1. */
  async function load(canvas, { small = false, progress = () => {} } = {}) {
    const size = small ? '-small' : '', dots = small ? SMALL : 1;
    const files = { layout: 'arena.json', floor: `floor${size}.webp`, beyond: 'beyond.webp', flow: 'flow.webp', lava: 'lava.webp', pieces: `pieces${size}.webp` };
    const packed = {};
    let done = 0;
    async function bring(name, file) {
      const response = await fetch(new URL(file, folder));
      if (!response.ok) throw new Error(`The showcase could not load ${file}`);
      packed[name] = await (name === 'layout' ? response.json() : response.blob());
    }
    await Promise.all(Object.entries(files).map(async ([name, file]) => {
      await bring(name, file);
      // Only the layout tells whether anyone sits in the stands.
      if (packed.layout?.dead && name === 'layout') await bring('dead', `dead${size}.webp`);
      progress(++done / Object.keys(files).length);
    }));
    // Kept as they came: the browser can take the graphics chip away at any time, and then they are needed again.
    const read = name => createImageBitmap(packed[name], { premultiplyAlpha: 'premultiply' });

    const { pieces, bowls, seats, dead } = packed.layout, crowd = dead ? Crowd.gather(seats, dead) : null;
    // The still picture, unpacked only where or while the ground can't be drawn.
    let still = null;
    const stand = async () => { still = await Promise.all(['floor', 'beyond', ...crowd ? ['dead'] : []].map(read)); };
    const ground = await Ground.open(canvas, { read, lost: stand, sharpest: small ? 1.3 : 1.5, shimmer: !small, crowd, dots });
    if (!ground.alive) await stand();

    const atlas = await read('pieces'), fire = paintFire(), flow = await read('flow');
    const life = Life.wake({ layout: packed.layout, lava: poolsOf(flow), crowd, small });
    flow.close();
    let levels = levelsOf(0);
    const stage = {
      sharpness: 1,
      pieces: [...pieces.map(piece => pieceOf(atlas, dots, piece)), ...bowls.map((bowl, i) => fireOf(fire, bowl, i)), ...life.pieces],
      back(ctx, view) {
        life.step(view);
        if (ground.draw(view, levels, life.mood)) {
          for (const picture of still ?? []) picture.close();
          still = null;
        } else if (still) {
          ctx.drawImage(still[1], ...BEYOND);
          ctx.drawImage(still[0], ...BOUNDS);
          if (levels.lively) crowd?.draw(ctx, still[2], dots);
        }
        life.back(ctx);
      },
      front: life.front
    };
    return {
      /** For the renderer. */
      stage,
      layout: packed.layout,
      get alive() { return ground.alive; },
      /** Something happened in the fight that the arena may answer to; `impact` is that of the blow, if it was one. */
      hear: life.hear,
      /** Leaves out what is not wanted at this step. The renderer has to resize after it. */
      ease(step) {
        levels = levelsOf(step);
        stage.sharpness = levels.sharpness;
        life.airy = levels.airy;
        life.lively = levels.lively;
      }
    };
  }

  window.HadesShowcaseArena = { load, map: MAP };
})();
