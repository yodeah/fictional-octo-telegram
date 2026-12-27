// The showcase's fighters as pictures (tools/gladiator/cast.py). A pack holds one side of one kind of clip in one team's
// colors, every pose compressed by itself. All a bout needs is downloaded first, the rarer attacks (`more`) behind it, but
// a pose is unpacked only when it is about to be shown: together they would not fit in a phone, and unpacking more than is
// seen is what makes one stutter.
(function () {
  const folder = new URL('../sprites/showcase/', document.currentScript.src);
  const TURN = Math.PI * 2, AT_ONCE = 6, AHEAD = 6, BESIDE = 2, LINGER = 3000;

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
        // Whoever it was for may have left the page meanwhile.
        if (poses.get(key) !== pose) image.close();
        else {
          // One object for a pose, always the same: the renderer keeps its shadow by it.
          pose.picture = { ...pose.place, image, unbent: true };
          used += pose.size = image.width * image.height;
          for (const [other, old] of poses) if (used > budget && other !== key && old.picture) drop(other, old);
        }
      } catch {
        if (poses.get(key) === pose) poses.delete(key);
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
      here: key => !!poses.get(key)?.picture,
      /** Closes all whose keys begin like this. */
      clear(start) {
        for (const [key, pose] of poses) {
          if (!key.startsWith(start)) continue;
          if (pose.picture) drop(key, pose);
          else poses.delete(key);
        }
        for (let i = waiting.length; i--;) if (waiting[i][0].startsWith(start)) waiting.splice(i, 1)[0][1].told();
      },
      get used() { return used; }
    };
  }

  // One fighter in one color, with what of him has been downloaded. What failed is asked for again the next time.
  function company(fighter, team, small) {
    let index, color;
    const packs = {}, coming = new Map(), whole = new Set();
    const kinds = () => new Set(Object.keys(index.sheets).map(sheet => sheet.split('-')[1]));

    function fetchPack(sheet) {
      if (!coming.has(sheet)) {
        const asked = read(`${fighter}/${sheet}-${color}${small ? '-small' : ''}.pack`).then(answer => answer.arrayBuffer()).then(buffer => { packs[sheet] = open(buffer); });
        coming.set(sheet, asked);
        asked.catch(() => coming.delete(sheet));
      }
      return coming.get(sheet);
    }

    return {
      packs, whole,
      get index() { return index; },
      async meet() {
        index ??= await (await read(`${fighter}/index.json`)).json();
        // Not everyone is baked in both colors.
        color = index.teams.includes(team) ? team : index.teams[0];
      },
      /** How many files of those kinds there are (`later` for the ones that can wait), and fetching them. */
      files: later => Object.keys(index.sheets).filter(sheet => sheet.endsWith('-more') === later),
      async fetch(later, told = () => {}) {
        await Promise.all(this.files(later).map(sheet => fetchPack(sheet).then(told)));
        for (const kind of kinds()) if ((kind === 'more') === later) whole.add(kind);
      }
    };
  }

  // What the page shows of one man in a bout: his clips and their pictures. `id` keeps his poses apart from everyone else's.
  function portray({ index, packs, whole }, poses, id) {
    const { pixelsPerUnit, directions, step, sheets, loops, blows, marks } = index;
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

    const keyOf = (view, name, frame) => `${id} ${view} ${name} ${frame}`;
    function take(view, name, frame, now) {
      return poses.take(keyOf(view, name, frame), () => {
        const { kind, first } = placeOf[name], [w, h, footX, footY] = sheets[`${view}-${kind}`][name][frame];
        const at = [-footX / pixelsPerUnit, -footY / pixelsPerUnit];
        return { bytes: packs[`${view}-${kind}`][first + frame], place: { at, x: at[0], y: at[1], w: w / pixelsPerUnit, h: h / pixelsPerUnit } };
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
      const picture = take(view, name, frame, true), key = keyOf(view, name, frame), { length } = marks[name];
      if (key !== shown) {
        // What comes next of it is unpacked ahead of time, but not all of it: much is broken off, and a stride
        // may go backward.
        shown = key;
        const round = loops.includes(name) || name === 'dash';
        for (let i = 1; i <= (round ? BESIDE : AHEAD); i++) for (const at of round ? [frame + i, frame - i] : [frame + i]) {
          if (round || at < length) take(view, name, (at + length) % length);
        }
      }
      return picture;
    }

    /** Everything of a clip from one side, unpacked. */
    const ready = (view, name) => Promise.all(marks[name].map((__, frame) => { take(view, name, frame); return poses.ready(keyOf(view, name, frame)); }));
    const here = (view, name) => marks[name].every((__, frame) => poses.here(keyOf(view, name, frame)));
    /** Its first pictures, soon. */
    const expect = (view, name, first) => { for (let frame = 0; frame < Math.min(first, marks[name].length); frame++) take(view, name, frame); };
    return {
      blows, marks, has: name => name in marks, loaded: name => whole.has(placeOf[name]?.kind), viewOf, frameOf, picture, ready, here, expect,
      leave: () => poses.clear(`${id} `), get used() { return poses.used; }
    };
  }

  /** Where the fighters wait. `small` takes the phone's pictures, `budget` is how many million pixels may be unpacked at once. */
  function hall({ small = false, budget = 70 } = {}) {
    const poses = shelf(budget * 1e6), known = new Map(), nameOf = ({ fighter, team }) => `${fighter} ${team}`;
    let men = 0;
    const find = one => known.get(nameOf(one)) ?? known.set(nameOf(one), company(one.fighter, one.team, small)).get(nameOf(one));
    const distinct = cast => [...new Set(cast.map(find))];

    return {
      /** Everyone in `cast` ([{ fighter, team }]), ready to fight. `progress` hears how much of the download is done, 0 to 1. */
      async load(cast, progress = () => {}) {
        const all = distinct(cast);
        await Promise.all(all.map(one => one.meet()));
        const files = all.reduce((sum, one) => sum + one.files(false).length, 0);
        let done = 0;
        await Promise.all(all.map(one => one.fetch(false, () => progress(++done / files))));
        return cast.map(one => portray(find(one), poses, ++men));
      },
      /** What can wait of them, one after another, each asked for a second time if it fails. Nobody misses what never comes. */
      async rest(cast) {
        for (const one of distinct(cast)) await one.fetch(true).catch(() => one.fetch(true)).catch(() => {});
      },
      /** Forgets everyone who is in none of these casts. */
      keep(...casts) {
        const staying = new Set(casts.flat().map(nameOf));
        for (const name of known.keys()) if (!staying.has(name)) known.delete(name);
      }
    };
  }

  /** One cast in a hall of its own. */
  const load = (cast, { progress, ...options } = {}) => hall(options).load(cast, progress);
  /** Who has been baked, and in which colors: { gladius: ['blue'] }. */
  const baked = async () => (await read('cast.json')).json();

  window.HadesShowcaseCast = { hall, load, baked };
})();
