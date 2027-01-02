// The showcase's own arena, a fighting pit over a lake of lava (tools/gladiator/arena.py): its files, its map for the
// rules, and the stage the renderer sets its fighters on.
(function () {
  const { HadesData: { maps }, HadesShowcaseGround: Ground, HadesShowcaseCrowd: Crowd, HadesShowcaseLife: Life, HadesShowcaseFire: Fire, HadesShowcaseBlood: Blood, HadesShowcaseSparks: Sparks } = window;
  const folder = new URL('../sprites/arena/', document.currentScript.src);
  const K = .64, MAP = 'firepit';
  // Pixels a unit in the pictures of what can be walked behind, and how much smaller the phone's are.
  const FINE = 100, SMALL = .6;
  // Dots a unit when the arena looks for open lava, and how many of them a flame needs to either side and above.
  const GRAIN = 4, CLEAR = [2, 4];
  // Less than this tall, a piece hides nobody. What is taller fades for whoever stands behind it.
  const TALL = 1.6;
  // Every arena there is, by its name: the folder of its files and which of them it `shares` with the fire pit, and how much farther off the camera stays than
  // in the game (`far`) with how much more of what lies above the ring (`headroom`), as the arena is worth seeing. The gate keeps its skull and the foot of the
  // falls in the wide shot. In a hunt (`hunt`) the two who fight come first: the camera comes `closer` on a wide screen, `inlay` is how
  // much of its light the floor's inscription keeps, and what is more than `tall` fades, with the fires, so that the rail in front hides no feet.
  const ARENAS = {
    lava: { folder: '', shares: [], far: 1.1, headroom: 0, hunt: { closer: 1.45 } },
    skull: { folder: 'skull/', shares: ['flames', 'lava', 'dead'], far: 1.52, headroom: 3.4, hunt: { far: 1.1, headroom: .7, closer: 1.28, inlay: .42, tall: .6 } }
  };
  const BOUNDS = [-15, -10, 30, 20], BEYOND = [-15, -20, 30, 40];

  // Its middle is empty, and nothing stops a body but the edge.
  maps[MAP] = { name: 'Fire pit', a: 10.2, b: 6.9, obstacles: [] };

  // The bowls are drawn among the fighters, so each fire goes just in front of its own.
  const fireOf = (fire, [x, y, size, depth = y / K + 1], i, skull, fades) => ({
    // The wider pedestals at Skull Gate project almost half a unit toward the camera.
    depth: depth + (skull ? .5 : .25), x0: x, x1: x, tall: fades,
    draw: (ctx, view) => fire.bowl(ctx, x, y, size, view.clock, i)
  });

  function pieceOf(atlas, dots, [x, y, w, h, left, top, depth], least) {
    const wide = w / FINE, high = h / FINE;
    return {
      depth, x0: left, x1: left + wide, tall: high > least,
      draw: ctx => ctx.drawImage(atlas, x * dots, y * dots, w * dots, h * dots, left, top, wide, high)
    };
  }

  // Where there is lava, read from the map the ground flows by: a place for every square unit of it, and those over which
  // nothing but lava can be seen as high and as wide as a flame, so that none burns in front of a column or on the shore.
  function poolsOf(flow, skull) {
    const [left, top, across, down] = BEYOND, half = flow.width / 2, wide = across * GRAIN, high = down * GRAIN;
    const g = Object.assign(document.createElement('canvas'), { width: wide, height: high }).getContext('2d', { willReadFrequently: true });
    g.drawImage(flow, half, 0, half, flow.height, 0, 0, wide, high);
    const { data } = g.getImageData(0, 0, wide, high);
    // The lake is red. Exclude the yellow falls from the bubble and flame beds.
    const molten = (x, y) => {
      const i = (y * wide + x) * 4;
      return x >= 0 && y >= 0 && x < wide && y < high && data[i] > 200 && !(skull && data[i + 1] > 80);
    };
    const all = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!molten(x, y)) return false; return true; };
    const lava = [], open = [];
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      if (!molten(x, y)) continue;
      const place = [left + (x + .5) / GRAIN, top + (y + .5) / GRAIN];
      if (x % GRAIN === 1 && y % GRAIN === 1) lava.push(place);
      if (all(x - CLEAR[0], y - CLEAR[1], x + CLEAR[0], y + 1)) open.push(place);
    }
    return { lava, open };
  }

  // ---- What it leaves out at each step (showcase-pace.js) ----
  // First half of all that flies about, then embers, flames and smoke altogether, and sparks and dust are fewer still. Then the
  // dead sit still, the lava slows down and stops, and last the whole picture is coarser. The 3D fighters have steps of their
  // own beside these (live-cast.js).
  const levelsOf = step => ({ airy: [1, .5][step] ?? 0, sparks: [1, .5, .5][step] ?? .3, lively: step < 3, half: step >= 4, still: step >= 5, sharpness: step >= 6 ? .7 : 1 });

  /** Downloads the arena of that `name`, the lava arena if there is none, `small` for phones, and opens its ground on `canvas`. `hunt`: it is seen from as
   * close as a hunt is. `progress` hears how much is there, 0 to 1. */
  async function load(canvas, { name: called = 'lava', hunt = false, small = false, progress = () => {} } = {}) {
    const known = Object.hasOwn(ARENAS, called) ? called : 'lava', place = ARENAS[known], skull = known === 'skull';
    const { far, headroom, closer = 1, inlay = 1, tall = TALL } = { ...place, ...hunt && place.hunt };
    const size = small ? '-small' : '', dots = small ? SMALL : 1;
    const files = { layout: 'arena.json', floor: `floor${size}.webp`, beyond: 'beyond.webp', flow: 'flow.webp', lava: 'lava.webp', pieces: `pieces${size}.webp`, flames: `flames${size}.webp` };
    const packed = {};
    let done = 0;
    async function bring(name, file) {
      const response = await fetch(new URL(place.shares.includes(name) ? file : place.folder + file, folder));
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

    const { pieces, bowls, seats, dead, grates, cracks } = packed.layout, crowd = dead ? Crowd.gather(seats, dead) : null;
    // The still picture, unpacked only where or while the ground can't be drawn.
    let still = null;
    const stand = async () => { still = await Promise.all(['floor', 'beyond', ...crowd ? ['dead'] : []].map(read)); };
    const ground = await Ground.open(canvas, { read, lost: stand, sharpest: small ? 1.3 : 1.5, shimmer: !small, crowd, dots, skull, inlay });
    if (!ground.alive) await stand();

    const [atlas, flames, flow] = await Promise.all(['pieces', 'flames', 'flow'].map(read)), { lava, open } = poolsOf(flow, skull);
    const life = Life.wake({ layout: packed.layout, lava, crowd, small });
    const onScreen = places => places.map(([x, y]) => [x, y * K]);
    const fire = Fire.kindle({ plunges: packed.layout.plunges, grates: onScreen(grates), cracks: onScreen(cracks), lava, open, small, flames, dots: small ? .5 : 1 });
    flow.close();
    let levels = levelsOf(0);
    const stage = {
      sharpness: 1, far, headroom, closer,
      blood: Blood.pour(),
      sparks: Sparks.strike({ small }),
      pieces: [...pieces.map(piece => pieceOf(atlas, dots, piece, tall)), ...bowls.map((bowl, i) => fireOf(fire, bowl, i, skull, tall < TALL)), ...life.pieces],
      back(ctx, view) {
        life.step(view);
        fire.step(view, life.mood);
        if (ground.draw(view, levels, life.mood)) {
          for (const picture of still ?? []) picture.close();
          still = null;
        } else if (still) {
          ctx.drawImage(still[1], ...BEYOND);
          ctx.drawImage(still[0], ...BOUNDS);
          if (levels.lively) crowd?.draw(ctx, still[2], dots);
        }
        fire.back(ctx);
        life.back(ctx);
      },
      front(ctx, view) {
        fire.front(ctx);
        life.front(ctx, view);
      }
    };
    return {
      /** For the renderer. */
      stage,
      layout: packed.layout,
      get alive() { return ground.alive; },
      /** Something happened in the fight that the arena may answer to; `impact` is that of the blow, if it was one, and `parted`
       * how it ended on a shield. */
      hear(e, duel, impact, parted) {
        life.hear(e, duel, impact);
        stage.sparks.hear(e, duel, impact, parted);
      },
      /** Leaves out what is not wanted at this step. The renderer has to resize after it. */
      ease(step) {
        levels = levelsOf(step);
        stage.sharpness = levels.sharpness;
        life.airy = fire.airy = levels.airy;
        life.lively = levels.lively;
        stage.sparks.share = levels.sparks;
      },
      /** Gives back what it holds. Nothing of it can be drawn after that. */
      leave() {
        ground.close();
        for (const picture of [atlas, flames, ...still ?? []]) picture.close();
      }
    };
  }

  window.HadesShowcaseArena = { load, map: MAP };
})();
