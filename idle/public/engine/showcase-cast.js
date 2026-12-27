// The showcase's fighters as pictures (tools/gladiator/cast.py). A fighter's sheets each hold one facing of one kind of
// clip in one team's colors. All are downloaded first; only those a bout is using are kept unpacked, because all of
// them at once would not fit in a phone.
(function () {
  const folder = new URL('../sprites/showcase/', document.currentScript.src);
  const TURN = Math.PI * 2;

  async function read(path) {
    const response = await fetch(new URL(path, folder));
    if (!response.ok) throw new Error(`The showcase could not load ${path}`);
    return response;
  }

  // A sheet is taken apart into its poses a few at a time, away from the drawing, and then thrown away: one huge picture
  // would stop the bout for a moment each time it first reached the graphics card.
  const AT_ONCE = 8, LINGER = 3000;
  async function unpack(blob, clips, { pixelsPerUnit }, scale) {
    const sheet = await createImageBitmap(blob), pictures = new Map(), rects = Object.values(clips).flat();
    for (let i = 0; i < rects.length; i += AT_ONCE) {
      await Promise.all(rects.slice(i, i + AT_ONCE).map(async rect => {
        const [x, y, w, h, footX, footY] = rect;
        const left = Math.round(x * scale), top = Math.round(y * scale), wide = Math.round(w * scale), tall = Math.round(h * scale);
        const at = [(left / scale - x - footX) / pixelsPerUnit, (top / scale - y - footY) / pixelsPerUnit];
        // One object for a pose, always the same: the renderer keeps its shadow by it.
        pictures.set(rect, { image: await createImageBitmap(sheet, left, top, wide, tall), unbent: true, at, x: at[0], y: at[1], w: wide / scale / pixelsPerUnit, h: tall / scale / pixelsPerUnit });
      }));
      await new Promise(done => { setTimeout(done); });
    }
    sheet.close();
    return pictures;
  }

  // The unpacked sheets, the last used at the end. Beyond `budget` pixels the longest unused go.
  function shelf(budget) {
    const open = new Map();
    let used = 0;
    function drop(key, sheet) {
      open.delete(key);
      used -= sheet.size;
      // An afterimage may still be showing one of them.
      setTimeout(() => { for (const picture of sheet.pictures.values()) { picture.gone = true; picture.image.close(); } }, LINGER);
    }
    return {
      // The sheet's pictures if it is unpacked. If not, it is being unpacked from now on.
      take(key, start) {
        const sheet = open.get(key);
        if (sheet) {
          open.delete(key);
          open.set(key, sheet);
          return sheet.pictures;
        }
        const fresh = { size: 0 };
        open.set(key, fresh);
        fresh.ready = start().then(pictures => {
          fresh.pictures = pictures;
          for (const { image } of pictures.values()) fresh.size += image.width * image.height;
          used += fresh.size;
          for (const [other, old] of open) if (used > budget && other !== key && old.pictures) drop(other, old);
        }, () => { open.delete(key); });
      },
      ready: key => open.get(key)?.ready,
      get used() { return used; }
    };
  }

  /** The fighters in `cast` ([{ fighter, team }]). `small` takes the phone's sheets, `budget` is how many million pixels may
   * be unpacked at once, and `progress` hears how much of the download is done, 0 to 1. */
  async function load(cast, { small = false, budget = 90, progress = () => {} } = {}) {
    const indexes = await Promise.all(cast.map(async ({ fighter }) => (await read(`${fighter}/index.json`)).json()));
    // Not everyone is baked in both colors.
    const colorOf = who => indexes[who].teams.includes(cast[who].team) ? cast[who].team : indexes[who].teams[0];
    const files = cast.flatMap(({ fighter }, who) => Object.keys(indexes[who].sheets).map(sheet => ({ who, sheet, path: `${fighter}/${sheet}-${colorOf(who)}${small ? '-small' : ''}.webp` })));
    const blobs = cast.map(() => ({}));
    let done = 0;
    await Promise.all(files.map(async ({ who, sheet, path }) => {
      blobs[who][sheet] = await (await read(path)).blob();
      progress(++done / files.length);
    }));
    const shelves = shelf(budget * 1e6);

    return cast.map((_, who) => {
      const index = indexes[who], { directions, step, sheets, loops, blows, marks } = index;
      const kindOf = Object.fromEntries(Object.entries(sheets).filter(([key]) => key.startsWith('0-')).flatMap(([key, clips]) => Object.keys(clips).map(name => [name, key.slice(2)])));
      const count = directions / step, views = Array.from({ length: count }, (_, i) => i * step);
      const viewOf = angle => (Math.round(angle / TURN * count) % count + count) % count * step;
      const take = (view, kind) => shelves.take(`${who} ${view}-${kind}`, () => unpack(blobs[who][`${view}-${kind}`], sheets[`${view}-${kind}`], index, small ? index.small : 1));
      const apart = (a, b) => Math.min((a - b + directions) % directions, (b - a + directions) % directions);

      // Which picture of a clip belongs to a moment: seconds for a blow or a fall, turns for a loop.
      function frameOf(name, at) {
        if (loops.includes(name)) return Math.floor((at % 1 + 1) % 1 * marks[name].length);
        return Math.max(0, blows[name].times.findLastIndex(t => t <= at + .004));
      }

      // The picture seen from `view`. While its sheet unpacks, the nearest side that is there stands in for it.
      function picture(view, name, frame) {
        const kind = kindOf[name], near = [...views].sort((a, b) => apart(a, view) - apart(b, view));
        // What he may do next from this side is unpacked along with it.
        for (const other of new Set(Object.values(kindOf))) take(view, other);
        for (const side of near) {
          const pictures = side === view || shelves.ready(`${who} ${side}-${kind}`) ? take(side, kind) : undefined;
          if (pictures) return pictures.get(sheets[`${side}-${kind}`][name][frame]);
        }
      }

      const has = name => name in marks;
      const ready = (view, kinds = ['stand', 'blows']) => Promise.all(kinds.map(kind => { take(view, kind); return shelves.ready(`${who} ${view}-${kind}`); }));
      return { blows, marks, has, viewOf, frameOf, picture, ready, shelves };
    });
  }

  window.HadesShowcaseCast = { load };
})();
