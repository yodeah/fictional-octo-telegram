// Weapons made from the pieces of the creator's packs: another head on the haft of an axe, a blade drawn out or bent, a shaft with a point where a greatsword was.
// Each swings as the weapon of the rig it is made on, so it needs neither a model nor moves of its own.
(function () {
  const { pack, once, decode, load } = window.HadesLiveModel;
  const VERTEX = 28, FULL = 32767;

  function need(ok, text) {
    if (!ok) throw new Error(`This weapon cannot be made: ${text}`);
  }

  /** Every piece of a pack with the pack it comes from and where its triangles begin there. */
  function listed([head, buffer]) {
    const bytes = new Uint8Array(buffer);
    let start = 0;
    return head.pieces.map(piece => ({ piece, head, bytes, start: (start += piece[4]) - piece[4] }));
  }

  /** One pack out of pieces of several, as the two files of a pack would have it. A piece that `moves` gets its places and normals by that, and hangs on `bone`. */
  function compose(own, parts) {
    const sum = column => parts.reduce((all, { piece }) => all + piece[column], 0), vertices = sum(3), triangles = sum(4);
    need(vertices <= 65536, 'too many vertices');
    const buffer = new ArrayBuffer(vertices * VERTEX + triangles * 6), mesh = new Uint8Array(buffer), places = new Int16Array(buffer, 0, vertices * VERTEX / 2), normals = new Int8Array(buffer);
    const faces = new Uint16Array(buffer, vertices * VERTEX), pieces = [], shifts = [], spots = [];
    let at = 0, on = 0;
    for (const { piece: [group, name, first, count, corners], head, bytes, start, moves, turns, bone } of parts) {
      mesh.set(bytes.subarray(first * VERTEX, (first + count) * VERTEX), at * VERTEX);
      for (let v = at; v < at + count; v++) {
        const spot = [0, 1, 2].map(k => places[v * VERTEX / 2 + k] / FULL * head.spread);
        spots.push(moves ? moves(spot) : spot);
        if (!moves) continue;
        const normal = normals.subarray(v * VERTEX + 8, v * VERTEX + 11);
        normal.set(turns([...normal]).map(n => Math.max(-127, Math.min(127, Math.round(n)))));
        mesh[v * VERTEX + 20] = bone;
      }
      if (head === own) shifts.push([first, count, at - first]);
      const corner = new Uint16Array(bytes.buffer, head.vertices * VERTEX + start * 6, corners * 3);
      for (const i of corner) faces[on++] = i - first + at;
      pieces.push([group, name, at, count, corners]);
      at += count;
    }
    // Places are kept as shares of the farthest one. A longer weapon may reach beyond what that was.
    const spread = spots.reduce((most, spot) => Math.max(most, ...spot.map(Math.abs)), own.spread);
    for (const [v, spot] of spots.entries()) places.set(spot.map(n => Math.round(n / spread * FULL)), v * VERTEX / 2);
    const shifted = v => v + shifts.find(([first, count]) => v >= first && v < first + count)[2];
    return [{ ...own, spread, vertices, triangles, pieces, details: own.details.map(([v, weight]) => [shifted(v), weight]) }, buffer, spots];
  }

  /** The ball around everything that hangs on a bone: the picture is made as large as these. */
  function ball(spots) {
    const middle = [0, 1, 2].map(k => { const all = spots.map(spot => spot[k]); return (Math.min(...all) + Math.max(...all)) / 2; });
    return [...middle, Math.max(...spots.map(spot => Math.hypot(...spot.map((n, k) => n - middle[k]))))];
  }

  // ---- What can be made, and of what ----
  // Places on a weapon are measured from the hand that holds it: x along it, y across the blade, z through it.
  const ease = t => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };
  const scaled = (size, along, across = 0) => ([x, y, z]) => [x * size + along, y * size + across, z * size];
  /** A blade from `root` on: how much longer, wider and thicker, and how it bends away from its line. */
  const drawn = (root, [long, wide, thick], bend = () => 0) => ([x, y, z]) => x < root ? [x, y, z] : [root + (x - root) * long, y * wide + bend(x - root), z * thick];

  // `rig` is whose moves it has, `loses` the pieces that go, `shapes` those that change, and `takes` what comes from other packs.
  const recipes = {
    rapier: { rig: 'gladius', shapes: { Blade: drawn(.13, [1.14, .42, .8]) } },
    khopesh: { rig: 'gladius', shapes: { Blade: drawn(.13, [1, 1.15, 1], x => .21 * Math.sin(Math.PI * 1.15 * ease((x - .25) / .93))) } },
    katar: { rig: 'gladius', shapes: { Blade: drawn(.13, [.5, 1.15, 1.3]) } },
    warhammer: { rig: 'axe', loses: ['Axe head'], takes: [{ from: 'maul', pieces: ['Maul head', 'Maul bands'], put: scaled(.52, -.12) }] },
    mace: { rig: 'axe', loses: ['Axe head'], takes: [{ from: 'flail', pieces: ['Flail head'], put: scaled(.72, .78) }] },
    falx: { rig: 'knight', shapes: { Blade: drawn(.2, [.96, 1.25, 1], x => .3 * ease(x / 1.25) * x) } },
    spear: { rig: 'knight', loses: ['Blade', 'Cross'], takes: [{ from: 'maul', pieces: ['Haft'], put: ([x, y, z]) => [x * .86 - .32, y * .72, z * .72] }, { from: 'gladius', pieces: ['Blade'], put: ([x, y, z]) => [x * .4 + 1.19, y * .85, z * .8] }] },
    trident: {
      rig: 'knight', loses: ['Blade', 'Cross'],
      takes: [{ from: 'maul', pieces: ['Haft'], put: ([x, y, z]) => [x * .84 - .32, y * .72, z * .72] }, ...[-.15, 0, .15].map(y => ({ from: 'gladius', pieces: ['Blade'], put: ([x, width, z]) => [x * .32 + (y ? 1.13 : 1.18), width * .42 + y, z * .6] }))]
    },
    glaive: {
      rig: 'knight', loses: ['Blade', 'Cross'],
      takes: [{ from: 'maul', pieces: ['Haft'], put: ([x, y, z]) => [x * .8 - .3, y * .78, z * .78] }, { from: 'gladius', pieces: ['Blade'], put: ([x, y, z]) => [x * .55 + 1.0, y * 1.35 + .16 * ease((x - .3) / 1) * x, z] }]
    }
  };

  /** The bone a piece hangs on, all of it. */
  const boneOf = ({ piece: [, , first], bytes }) => bytes[first * VERTEX + 20];
  const into = (rest, p) => { const d = p.map((v, r) => v - rest[r][3]); return [0, 1, 2].map(c => d[0] * rest[0][c] + d[1] * rest[1][c] + d[2] * rest[2][c]); };
  const turned = (rest, p) => rest.map(row => row[0] * p[0] + row[1] * p[1] + row[2] * p[2]);
  const away = (rest, n) => [0, 1, 2].map(c => n[0] * rest[0][c] + n[1] * rest[1][c] + n[2] * rest[2][c]);
  const out = (rest, p) => turned(rest, p).map((v, r) => v + rest[r][3]);

  /** The files of a pack with another weapon in its hand. `others` are the packs it takes pieces from, by rig. */
  function forge(own, { loses = [], shapes = {}, takes = [] }, others) {
    const [head] = own, all = listed(own), HAND = boneOf(all.find(({ piece }) => piece[0] === 'weapon' && (loses.includes(piece[1]) || piece[1] in shapes))), mine = head.rest[HAND];
    const change = (part, put) => {
      const theirs = part.head.rest[boneOf(part)];
      return { ...part, bone: HAND, moves: p => out(mine, put(into(theirs, p))), turns: n => turned(mine, away(theirs, n)) };
    };
    const held = ({ piece: [group, name] }) => group === 'weapon' && name;
    const parts = all.filter(part => !loses.includes(held(part))).map(part => shapes[held(part)] ? change(part, shapes[held(part)]) : part);
    const place = parts.findIndex(part => !held(part)), come = takes.flatMap(({ from, pieces, put }) => {
      const found = listed(others[from]).filter(part => pieces.includes(held(part)));
      need(found.length, `${from} has no ${pieces}`);
      return found.map(part => change(part, put));
    });
    parts.splice(place, 0, ...come);
    const [made, buffer, spots] = compose(head, parts), mesh = new Uint8Array(buffer);
    return [{ ...made, spheres: made.spheres.with(HAND, ball(spots.filter((_, v) => mesh[v * VERTEX + 20] === HAND))) }, buffer];
  }

  const known = new Map();
  /** The two files of the creator's pack for a rig, with the weapon `shape` in hand if one is named. Made once. `body` says whose packs: `custom` has the man's, `woman` hers, `between` one between the two. */
  const forged = (rig, shape, body = 'custom') => !shape ? pack(`${body}-${rig}`) : once(known, `${body} ${shape}`, async () => {
    const recipe = recipes[shape], from = [...new Set((recipe.takes ?? []).map(one => one.from))];
    const [own, ...packs] = await Promise.all([rig, ...from].map(name => pack(`${body}-${name}`)));
    return forge(own, recipe, Object.fromEntries(from.map((name, i) => [name, packs[i]])));
  });

  const figures = new Map();
  /** The creator's figure with that weapon. */
  const figure = (rig, shape, body = 'custom') => shape ? once(figures, `${body} ${shape}`, async () => decode(...await forged(rig, shape, body), await load(rig))) : load(`${body}-${rig}`);

  window.HadesLiveForge = { recipes, listed, compose, forge, forged, figure };
})();
