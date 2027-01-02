// Clothes in files of their own (tools/gladiator/garment.py): one file for each garment and body, made in the rest pose of one rig. Here a garment is moved
// bone by bone into the rest pose of whatever rig its wearer has, and joined on in place of the creator's own clothes. Nothing in here knows a garment or a
// rig by name: what a garment replaces and what of the body lies under it stands in its own file.
(function () {
  const { pack, decode } = window.HadesLiveModel, { listed, compose } = window.HadesLiveForge;
  const VERTEX = 28, FULL = 32767, AXES = [0, 1, 2], SOFT = .06, WARMER = 2, GLEAM = 1.6, PALE = .6;
  // Bones further from a vertex than this share of its weight do not count for how far what hangs on them reaches, as in live.py.
  const REACHES = .2 * 255;

  const ramp = (low, high, v) => { const t = Math.min(1, Math.max(0, (v - low) / (high - low))); return t * t * (3 - 2 * t); };
  const turned = (rows, p) => rows.map(row => row[0] * p[0] + row[1] * p[1] + row[2] * p[2]);

  /** From one bone at rest to the same one in another pose, as rows of a turn and a place. A limb's bone is as long as the limb, so this stretches too. */
  function across(from, to) {
    const long = AXES.map(c => AXES.reduce((sum, r) => sum + from[r][c] ** 2, 0));
    return AXES.map(r => {
      const row = AXES.map(k => AXES.reduce((sum, c) => sum + to[r][c] * from[k][c] / long[c], 0));
      return [...row, to[r][3] - row.reduce((sum, v, k) => sum + v * from[k][3], 0)];
    });
  }

  /** The files of a garment in the rest pose of `model`, on the bones of the same names. */
  function fitted(model, [head, buffer]) {
    const own = buffer.slice(0), mesh = new Uint8Array(own), places = new Int16Array(own, 0, head.vertices * VERTEX / 2), normals = new Int8Array(own);
    const bones = head.names.map(name => model.names.indexOf(name)), moves = bones.map((bone, i) => bone < 0 ? null : across(head.rest[i], model.rest[bone])), spots = [];
    for (let v = 0; v < head.vertices; v++) {
      const at = v * VERTEX, spot = AXES.map(k => places[at / 2 + k] / FULL * head.spread), way = [...normals.subarray(at + 8, at + 11)], sum = [0, 0, 0], facing = [0, 0, 0];
      for (let i = 0; i < 4; i++) {
        const share = mesh[at + 24 + i] / 255;
        if (!share) continue;
        const bone = mesh[at + 20 + i], by = moves[bone];
        if (!by) throw new Error(`This garment does not fit: there is no ${head.names[bone]}`);
        const there = turned(by, spot), looks = turned(by, way);
        for (const k of AXES) {
          sum[k] += share * (there[k] + by[k][3]);
          facing[k] += share * looks[k];
        }
        mesh[at + 20 + i] = bones[bone];
      }
      const long = Math.hypot(...facing);
      normals.set(facing.map(n => Math.round(n / long * 127)), at + 8);
      spots.push(sum);
    }
    const spread = spots.reduce((most, spot) => Math.max(most, ...spot.map(Math.abs)), 0);
    for (const [v, spot] of spots.entries()) places.set(spot.map(n => Math.round(n / spread * FULL)), v * VERTEX / 2);
    return [{ ...head, spread }, own];
  }

  /** How much of a vertex of the body lies in a band: on those bones, between two places along them. The spine's bones count as one, by their number. */
  function within({ bones, from, to }, { names, rest }, mesh, at, spot) {
    let share = 0, along = 0;
    for (let i = 0; i < 4; i++) {
      const weight = mesh[at + 24 + i] / 255, name = names[mesh[at + 20 + i]] ?? '', spine = bones[0] === 'spine' && name.startsWith('spine');
      if (!weight || !spine && !bones.includes(name)) continue;
      const bone = rest[mesh[at + 20 + i]], long = AXES.reduce((sum, r) => sum + bone[r][2] ** 2, 0);
      share += weight;
      along += weight * (spine ? Number(name.slice(5)) : AXES.reduce((sum, r) => sum + (spot[r] - bone[r][3]) * bone[r][2], 0) / long);
    }
    if (!share) return 0;
    along /= share;
    return share * ramp(from - SOFT, from + SOFT, along) * (1 - ramp(to - SOFT, to + SOFT, along));
  }

  /** What lies under a garment is a little thinner, so that it stays there in every pose. Answers with what of it is a coat and no skin. */
  function tucked(model, mesh, { paint, bands }) {
    const places = new Int16Array(mesh.buffer, 0, mesh.length / 2), normals = new Int8Array(mesh.buffer), coat = [];
    for (const [group, , first, count] of model.pieces) if (group === 'skin' || group === 'rag') for (let v = first; v < first + count; v++) {
      const at = v * VERTEX, spot = AXES.map(k => places[at / 2 + k] / FULL * model.spread);
      let clad = 0, deep = 0;
      for (const band of bands) {
        const share = within(band, model, mesh, at, spot);
        deep += share * band.sink;
        if (!band.bare) clad += share;
      }
      if (deep) for (const k of AXES) places[at / 2 + k] = Math.round((spot[k] - normals[at + 8 + k] / 127 * deep) / model.spread * FULL);
      if (clad > .1) coat.push([v, ramp(.3, .6, clad), paint]);
    }
    return coat;
  }

  /** The ball around two others. */
  function around([x, y, z, r], [a, b, c, s]) {
    const far = Math.hypot(a - x, b - y, c - z);
    if (!s || far + s <= r) return [x, y, z, r];
    if (!r || far + r <= s) return [a, b, c, s];
    const round = (far + r + s) / 2, t = (round - r) / far;
    return [x + (a - x) * t, y + (b - y) * t, z + (c - z) * t, round];
  }

  /** How far what hangs on each bone reaches now: the picture is made as large as that. */
  function reached(model, [head, buffer]) {
    const mesh = new Uint8Array(buffer), places = new Int16Array(buffer, 0, head.vertices * VERTEX / 2), on = new Map();
    for (let v = 0; v < head.vertices; v++) for (let i = 0; i < 4; i++) if (mesh[v * VERTEX + 24 + i] > REACHES) {
      const bone = mesh[v * VERTEX + 20 + i], spot = AXES.map(k => places[v * VERTEX / 2 + k] / FULL * head.spread);
      if (on.has(bone)) on.get(bone).push(spot);
      else on.set(bone, [spot]);
    }
    return model.spheres.map((ball, bone) => {
      if (!on.has(bone)) return ball;
      const spots = on.get(bone), middle = AXES.map(k => (Math.min(...spots.map(spot => spot[k])) + Math.max(...spots.map(spot => spot[k]))) / 2);
      return around(ball, [...middle, Math.max(...spots.map(spot => Math.hypot(...AXES.map(k => spot[k] - middle[k]))))]);
    });
  }

  /** A fighter of the creator's with garments on: `files` are their packs and `worn` what `look.garments` says of each. */
  function dress(model, files, worn) {
    const packs = files.map(file => fitted(model, file)), takes = new Set(packs.flatMap(([head]) => head.takes));
    const parts = [...listed([model, model.mesh.buffer]).filter(({ piece: [group, name] }) => !takes.has(group) && !takes.has(name)), ...packs.flatMap(listed)];
    const [head, buffer] = compose(model, parts), spheres = packs.reduce((balls, file) => reached({ spheres: balls }, file), model.spheres);
    const mesh = new Uint8Array(buffer, 0, head.vertices * VERTEX), coat = packs.flatMap(([{ under }]) => tucked(head, mesh, under)), metals = [];
    // Whatever of a garment is metal takes the color of its tier.
    let at = parts.length - packs.reduce((sum, [{ pieces }]) => sum + pieces.length, 0);
    for (const [i, [{ pieces, bright }]] of packs.entries()) for (const end = at + pieces.length; at < end; at++) metals.push([head.pieces[at], bright, worn[i].metal]);
    // With a borrowed shield the last pose of a fall is his own (live-shield.js).
    return { ...decode({ ...head, spheres }, buffer, model), pose: model.pose, coat, metals };
  }

  /** A metal as bright as `value` on a plate. The more orange it is, the darker and redder its shade side, and where it is brightest it goes pale in its
   * own hue, or bronze would look like skin and like gold. */
  function shaded(color, value) {
    const warm = WARMER * Math.max(0, 1 - color[1] / color[0]), light = Math.min(1, Math.max(0, value - 1) * GLEAM * (1 - warm / 2));
    return color.map((c, k) => { const deep = c * Math.min(1, value) ** (1 + warm * (k + 1)); return deep + (255 * (c / Math.max(...color)) ** PALE - deep) * light; });
  }

  /** Paints what is new on him into his own copy of the mesh: the coat under the garments, and their metal. */
  function paint(mesh, { coat = [], metals = [] }) {
    for (const [v, much, color] of coat) for (const k of AXES) {
      const at = v * VERTEX + 12 + k;
      mesh[at] = Math.round(mesh[at] + (color[k] - mesh[at]) * much);
    }
    for (const [[, , first, count], bright, metal] of metals) if (metal) {
      const color = [1, 3, 5].map(i => parseInt(metal.slice(i, i + 2), 16));
      for (let at = first * VERTEX + 12; at < (first + count) * VERTEX; at += VERTEX) if (mesh[at + 3] > 127) mesh.set(shaded(color, mesh[at] / bright).map(Math.round), at);
    }
  }

  /** The files of what he wears. One that cannot be had is left out, and he is in the creator's leather there. */
  async function fetched(worn = [], body = 'custom') {
    const all = await Promise.all(worn.map(one => pack(`garment-${one.name}-${body}`).then(file => ({ one, file }), error => { console.warn('A garment is missing.', error); })));
    return all.filter(Boolean);
  }

  window.HadesLiveGarment = { fetched, fitted, dress, paint };
})();
