// The showcase's fighters as pictures (tools/gladiator/cast.py). A pack holds one side of one kind of clip in one team's
// colors, every pose compressed by itself. They come in the order they are needed: standing and walking, being hit, the
// attacks, the rarer attacks (`more`). A large screen gets the small pictures first too, and the large ones in their place
// once a fighter's are all there. A pose is unpacked only when it is about to be shown: together they would not fit in a
// phone, and unpacking more than is seen is what makes one stutter.
(function () {
  const folder = new URL('../sprites/showcase/', document.currentScript.src);
  const TURN = Math.PI * 2, AT_ONCE = 6, AHEAD = 3, BESIDE = 2, LINGER = 3000;
  // In the order a bout needs them.
  const KINDS = ['stand', 'struck', 'blows', 'more'];
  const weightOf = sheet => Object.values(sheet).flat().reduce((sum, [w, h]) => sum + w * h, 0);

  async function read(path) {
    const response = await fetch(new URL(path, folder));
    if (!response.ok) throw new Error(`The showcase could not load ${path}`);
    return response;
  }

  // Waits for all of them, also when one fails, so that trying again asks for whatever is missing.
  async function every(downloads) {
    const lost = (await Promise.allSettled(downloads)).find(({ status }) => status === 'rejected');
    if (lost) throw lost.reason;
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
      /** The picture, if it happens to be unpacked. */
      see: key => poses.get(key)?.picture,
      ready: key => poses.get(key).ready,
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

  // Downloads in the order they are asked for, a few at a time.
  function post() {
    const waiting = [];
    let busy = 0;
    function next() {
      while (busy < AT_ONCE && waiting.length) {
        const send = waiting.shift();
        busy++;
        send().then(() => { busy--; next(); });
      }
    }
    /** `work` is begun once it is its turn, unless nobody wants it any more by then. */
    return (work, unwanted) => new Promise((done, fail) => {
      waiting.push(async () => {
        if (unwanted()) fail(new Error('He has left'));
        else await work().then(done, fail);
      });
      next();
    });
  }

  // One fighter in one color, with what of him has been downloaded. What failed is asked for again the next time.
  function company(fighter, team, send) {
    let index, color, sharp = false, left = false;
    // The small packs and the large ones, and the downloads of each that are done or under way.
    const [small, large] = [0, 1].map(() => ({ packs: {}, coming: new Map(), bytes: 0 })), whole = new Set();
    const sheetsOf = kinds => kinds.flatMap(kind => Object.keys(index.sheets).filter(sheet => sheet.endsWith(`-${kind}`)));
    const now = () => sharp ? large : small;

    function fetchPack(size, sheet) {
      if (!size.coming.has(sheet)) {
        const asked = send(async () => {
          const buffer = await (await read(`${fighter}/${sheet}-${color}${size === small ? '-small' : ''}.pack`)).arrayBuffer();
          size.packs[sheet] = open(buffer);
          size.bytes += buffer.byteLength;
        }, () => left);
        size.coming.set(sheet, asked);
        asked.catch(() => size.coming.delete(sheet));
      }
      return size.coming.get(sheet);
    }

    return {
      whole,
      get packs() { return now().packs; },
      get index() { return index; },
      /** Whether he is seen in the large pictures. */
      get sharp() { return sharp; },
      get held() { return small.bytes + large.bytes; },
      leave() { left = true; },
      async meet() {
        index ??= await (await read(`${fighter}/index.json`)).json();
        // Not everyone is baked in both colors.
        color = index.teams.includes(team) ? team : index.teams[0];
      },
      /** How much there is to download of those kinds: a pack is as long as its pictures are large. */
      weigh: kinds => sheetsOf(kinds).reduce((sum, sheet) => sum + weightOf(index.sheets[sheet]), 0),
      /** Fetches those kinds, in pictures of the size he is seen in. `told` hears the weight of each file. */
      async fetch(kinds, told) {
        await every(sheetsOf(kinds).map(sheet => fetchPack(now(), sheet).then(() => told(weightOf(index.sheets[sheet])))));
        for (const kind of kinds) if (sheetsOf([kind]).length) whole.add(kind);
      },
      /** Fetches everything in large pictures and lets go of the small. */
      async sharpen() {
        if (sharp) return;
        await every(sheetsOf(KINDS).map(sheet => fetchPack(large, sheet)));
        sharp = true;
        Object.assign(small, { packs: {}, coming: new Map(), bytes: 0 });
        for (const sheet of Object.keys(index.sheets)) whole.add(sheet.split('-')[1]);
      }
    };
  }

  // What the page shows of one man in a bout: his clips and their pictures. `id` keeps his poses apart from everyone else's.
  function portray(company, poses, id) {
    const { index, whole } = company, { pixelsPerUnit, directions, step, sheets, loops, blows, marks } = index;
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

    const keyOf = (view, name, frame, sharp = company.sharp) => `${id} ${sharp ? 'sharp ' : ''}${view} ${name} ${frame}`;
    function take(view, name, frame, now) {
      return poses.take(keyOf(view, name, frame), () => {
        const { kind, first } = placeOf[name], [w, h, footX, footY] = sheets[`${view}-${kind}`][name][frame];
        const at = [-footX / pixelsPerUnit, -footY / pixelsPerUnit];
        return { bytes: company.packs[`${view}-${kind}`][first + frame], place: { at, x: at[0], y: at[1], w: w / pixelsPerUnit, h: h / pixelsPerUnit } };
      }, now);
    }

    // The picture if it is unpacked, large or small.
    const see = (view, name, frame) => poses.see(keyOf(view, name, frame)) ?? (company.sharp ? poses.see(keyOf(view, name, frame, false)) : undefined);

    // Which picture of a clip belongs to a moment: seconds for a blow or a fall, turns for a loop.
    function frameOf(name, at) {
      if (loops.includes(name)) return Math.floor((at % 1 + 1) % 1 * marks[name].length);
      return Math.max(0, blows[name].times.findLastIndex(t => t <= at + .004));
    }

    // The picture seen from `view`, or nothing yet if it has to be unpacked first.
    let shown = '', last = ['', 0];
    function picture(view, name, frame) {
      const picture = take(view, name, frame, true), key = keyOf(view, name, frame), { length } = marks[name];
      if (key !== shown) {
        // What comes next of it is unpacked ahead of time, but not all of it: much is broken off. He may walk or leap
        // backward, and what comes next is then what lies behind.
        shown = key;
        const round = loops.includes(name) || name === 'dash', back = round && last[0] === name && (frame - last[1] + length) % length > length / 2;
        last = [name, frame];
        for (let i = 1; i <= (name === 'idle' ? 1 : round ? BESIDE : AHEAD); i++) if (round || frame + i < length) take(view, name, (frame + (back ? -i : i) + length) % length);
      }
      // The large pictures have only just come: the small one stands in, just as big, until this one is unpacked.
      return picture ?? see(view, name, frame);
    }

    /** Everything of a clip from one side, unpacked. */
    const ready = (view, name) => Promise.all(marks[name].map((__, frame) => { take(view, name, frame); return poses.ready(keyOf(view, name, frame)); }));
    const here = (view, name) => marks[name].every((__, frame) => see(view, name, frame));
    /** Its first pictures, soon. */
    const expect = (view, name, first) => { for (let frame = 0; frame < Math.min(first, marks[name].length); frame++) take(view, name, frame); };
    return {
      blows, marks, has: name => name in marks, loaded: name => whole.has(placeOf[name]?.kind), viewOf, frameOf, picture, ready, here, expect,
      leave: () => poses.clear(`${id} `), get used() { return poses.used; }, get sharp() { return company.sharp; }
    };
  }

  /** Where the fighters wait. `small` never takes the large pictures, `budget` is how many million pixels may be unpacked at once. */
  function hall({ small = false, budget = 70 } = {}) {
    const poses = shelf(budget * 1e6), known = new Map(), send = post(), nameOf = ({ fighter, team }) => `${fighter} ${team}`;
    let men = 0;
    const find = one => known.get(nameOf(one)) ?? known.set(nameOf(one), company(one.fighter, one.team, send)).get(nameOf(one));
    const distinct = cast => [...new Set(cast.map(find))];

    // `progress` hears how much of the download is done, 0 to 1. All of one kind come before any of the next.
    async function bring(cast, kinds, progress = () => {}) {
      const all = distinct(cast), total = all.reduce((sum, one) => sum + one.weigh(kinds), 0);
      let done = 0;
      await every(kinds.flatMap(kind => all.map(one => one.fetch([kind], weight => progress((done += weight) / total)))));
    }

    return {
      /** Everyone in `cast` ([{ fighter, team }]), ready to walk about, but not yet to fight. */
      async load(cast, progress) {
        await Promise.all(distinct(cast).map(one => one.meet()));
        await bring(cast, ['stand'], progress);
        return cast.map(one => portray(find(one), poses, ++men));
      },
      /** What they need to hit and be hit. */
      arm: (cast, progress) => bring(cast, ['struck', 'blows'], progress),
      /** The rarer attacks. */
      rest: cast => bring(cast, ['more']),
      /** One of them in large pictures, on screens that can show more than the small ones. */
      sharpen: async one => { if (!small) await find(one).sharpen(); },
      /** Forgets everyone who is in none of these casts. */
      keep(...casts) {
        const staying = new Set(casts.flat().map(nameOf));
        for (const [name, one] of known) if (!staying.has(name)) {
          one.leave();
          known.delete(name);
        }
      },
      /** How many bytes of packed pictures are in memory. */
      get held() { return [...known.values()].reduce((sum, one) => sum + one.held, 0); }
    };
  }

  /** One cast in a hall of its own, ready to fight. */
  async function load(cast, options) {
    const own = hall(options), men = await own.load(cast);
    await own.arm(cast);
    return men;
  }
  /** Who has been baked, and in which colors: { gladius: ['blue'] }. */
  const baked = async () => (await read('cast.json')).json();

  window.HadesShowcaseCast = { hall, load, baked };
})();
