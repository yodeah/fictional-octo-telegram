// The showcase's fighters as pictures (tools/gladiator/cast.py). A pack holds one side of one kind of clip in one team's
// colors, every pose compressed by itself. All packs are downloaded first, but a pose is unpacked only when it is about
// to be shown: together they would not fit in a phone, and unpacking more than is seen is what makes one stutter.
(function () {
  const folder = new URL('../sprites/showcase/', document.currentScript.src);
  const TURN = Math.PI * 2, AT_ONCE = 6, LINGER = 3000;

  async function read(path) {
    const response = await fetch(new URL(path, folder));
    if (!response.ok) throw new Error(`The showcase could not load ${path}`);
    return response;
  }

  // Where each picture of a pack is: it begins with how many there are and how long each is.
  function open(buffer) {
    const count = new DataView(buffer).getUint32(0, true), lengths = new Uint32Array(buffer, 4, count);
    let at = 4 + count * 4;
    return Array.from(lengths, length => new Uint8Array(buffer, (at += length) - length, length));
  }

  // The unpacked poses, the last used at the end. Beyond `budget` pixels the longest unused go. What is asked for as
  // `now` is unpacked before what is only expected.
  function shelf(budget) {
    const poses = new Map(), waiting = [];
    let used = 0, busy = 0;

    function drop(key, pose) {
      poses.delete(key);
      used -= pose.size;
      // An afterimage may still be showing it.
      setTimeout(() => { pose.picture.gone = true; pose.picture.image.close(); }, LINGER);
    }

    async function unpack(key, pose) {
      try {
        const image = await createImageBitmap(new Blob([pose.bytes], { type: 'image/webp' }));
        // One object for a pose, always the same: the renderer keeps its shadow by it.
        pose.picture = { ...pose.place, image, unbent: true };
        used += pose.size = image.width * image.height;
        for (const [other, old] of poses) if (used > budget && other !== key && old.picture) drop(other, old);
      } catch {
        poses.delete(key);
      }
      busy--;
      next();
    }
    function next() {
      while (busy < AT_ONCE && waiting.length) {
        const [key, pose] = waiting.shift();
        busy++;
        pose.done = unpack(key, pose);
        pose.done.then(pose.told);
      }
    }

    return {
      /** The picture, if it is unpacked. If not, it soon will be. */
      take(key, describe, now) {
        let pose = poses.get(key);
        if (pose) {
          poses.delete(key);
          poses.set(key, pose);
          if (now && !pose.picture && !pose.done) waiting.unshift(...waiting.splice(waiting.findIndex(([other]) => other === key), 1));
          return pose.picture;
        }
        pose = describe();
        pose.ready = new Promise(told => { pose.told = told; });
        poses.set(key, pose);
        waiting[now ? 'unshift' : 'push']([key, pose]);
        next();
      },
      ready: key => poses.get(key)?.ready,
      get used() { return used; }
    };
  }

  /** The fighters in `cast` ([{ fighter, team }]). `small` takes the phone's pictures, `budget` is how many million pixels
   * may be unpacked at once, and `progress` hears how much of the download is done, 0 to 1. */
  async function load(cast, { small = false, budget = 70, progress = () => {} } = {}) {
    const indexes = await Promise.all(cast.map(async ({ fighter }) => (await read(`${fighter}/index.json`)).json()));
    // Not everyone is baked in both colors.
    const colorOf = who => indexes[who].teams.includes(cast[who].team) ? cast[who].team : indexes[who].teams[0];
    const files = cast.flatMap(({ fighter }, who) => Object.keys(indexes[who].sheets).map(sheet => ({ who, sheet, path: `${fighter}/${sheet}-${colorOf(who)}${small ? '-small' : ''}.pack` })));
    const packs = cast.map(() => ({}));
    let done = 0;
    await Promise.all(files.map(async ({ who, sheet, path }) => {
      packs[who][sheet] = open(await (await read(path)).arrayBuffer());
      progress(++done / files.length);
    }));
    const poses = shelf(budget * 1e6);

    return cast.map((_, who) => {
      const { pixelsPerUnit, directions, step, sheets, loops, blows, marks } = indexes[who];
      const count = directions / step;
      const viewOf = angle => (Math.round(angle / TURN * count) % count + count) % count * step;
      // Which pack a clip is in, and how many pictures come before its own there.
      const placeOf = {};
      for (const [key, clips] of Object.entries(sheets)) {
        if (!key.startsWith('0-')) continue;
        let first = 0;
        for (const [name, frames] of Object.entries(clips)) {
          placeOf[name] = { kind: key.slice(2), first };
          first += frames.length;
        }
      }

      const keyOf = (view, name, frame) => `${who} ${view} ${name} ${frame}`;
      function take(view, name, frame, now) {
        return poses.take(keyOf(view, name, frame), () => {
          const { kind, first } = placeOf[name], [w, h, footX, footY] = sheets[`${view}-${kind}`][name][frame];
          const at = [-footX / pixelsPerUnit, -footY / pixelsPerUnit];
          return { bytes: packs[who][`${view}-${kind}`][first + frame], place: { at, x: at[0], y: at[1], w: w / pixelsPerUnit, h: h / pixelsPerUnit } };
        }, now);
      }

      // Which picture of a clip belongs to a moment: seconds for a blow or a fall, turns for a loop.
      function frameOf(name, at) {
        if (loops.includes(name)) return Math.floor((at % 1 + 1) % 1 * marks[name].length);
        return Math.max(0, blows[name].times.findLastIndex(t => t <= at + .004));
      }

      // The picture seen from `view`, or nothing yet if it has to be unpacked first.
      let shown = '';
      function picture(view, name, frame) {
        const picture = take(view, name, frame, true), clip = `${view} ${name}`;
        if (clip !== shown) {
          // The rest of what he has begun is unpacked ahead of time.
          shown = clip;
          for (let i = 1; i < marks[name].length; i++) take(view, name, (frame + i) % marks[name].length);
        }
        return picture;
      }

      /** Everything of a clip from one side, unpacked. */
      const ready = (view, name) => Promise.all(marks[name].map((__, frame) => { take(view, name, frame); return poses.ready(keyOf(view, name, frame)); }));
      return { blows, marks, has: name => name in marks, viewOf, frameOf, picture, ready, get used() { return poses.used; } };
    });
  }

  window.HadesShowcaseCast = { load };
})();
