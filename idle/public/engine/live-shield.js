// Puts the shield of one of the creator's packs into the hand of another. The shield is stiff, so one turn and one step take it there: out of the
// rest pose it was made in and into that of the hand that gets it. The motion, the weapon and everything else of the second pack stay as they are.
(function () {
  const { load, pack, once, decode, carried } = window.HadesLiveModel, { lift } = window.HadesLiveWeight;
  const PART = 12, VERTEX = 28, FULL = 32767;
  const PIECES = ['Shield face', 'Shield back', 'Shield rim', 'Boss', 'Grip bar'];
  const isShield = ([group, name]) => group === 'weapon' && PIECES.includes(name);

  function need(ok, text) {
    if (!ok) throw new Error(`This shield does not fit: ${text}`);
  }

  /** The bone a pack's shield hangs on, all of it and on no other: only then can it be carried over stiffly. */
  function boneOf({ pieces, rest }, mesh) {
    const bones = new Set();
    for (const [, , first, count] of pieces.filter(isShield)) for (let at = first * VERTEX; at < (first + count) * VERTEX; at += VERTEX) bones.add(mesh[at + 24] === 255 ? mesh[at + 20] : -1);
    const [bone] = bones;
    need(bones.size === 1 && rest[bone], 'it is not held by one bone');
    return bone;
  }

  /** From one rest pose into another, as the rows of a bone: `to` times the inverse of `from`. Both only turn and move. */
  function across(from, to) {
    const rows = to.map(row => from.map(own => own[0] * row[0] + own[1] * row[1] + own[2] * row[2]));
    return rows.flatMap((row, r) => [...row, to[r][3] - row.reduce((sum, v, k) => sum + v * from[k][3], 0)]);
  }

  /** One pack with the shield of another, as the two files of a pack would have it. */
  function join([own, ownBuffer], [other, otherBuffer]) {
    const mine = new Uint8Array(ownBuffer), theirs = new Uint8Array(otherBuffer), bone = boneOf(own, mine), by = across(other.rest[boneOf(other, theirs)], own.rest[bone]);
    // Every piece with the pack it comes from and where its triangles begin there; the new shield stands where the old one did.
    const listed = (head, bytes) => {
      let start = 0;
      return head.pieces.map(piece => ({ piece, head, bytes, start: (start += piece[4]) - piece[4] }));
    };
    const all = listed(own, mine), place = all.findIndex(({ piece }) => isShield(piece));
    const parts = all.filter(({ piece }) => !isShield(piece));
    parts.splice(place, 0, ...listed(other, theirs).filter(({ piece }) => isShield(piece)));
    const sum = column => parts.reduce((all, { piece }) => all + piece[column], 0), vertices = sum(3), triangles = sum(4);
    need(vertices <= 65536, 'too many vertices');

    const buffer = new ArrayBuffer(vertices * VERTEX + triangles * 6), mesh = new Uint8Array(buffer), places = new Int16Array(buffer, 0, vertices * VERTEX / 2), normals = new Int8Array(buffer);
    const faces = new Uint16Array(buffer, vertices * VERTEX), pieces = [], shifts = [];
    let at = 0, on = 0;
    for (const { piece: [group, name, first, count, corners], head, bytes, start } of parts) {
      mesh.set(bytes.subarray(first * VERTEX, (first + count) * VERTEX), at * VERTEX);
      if (head === other) for (let v = at; v < at + count; v++) {
        const spot = places.subarray(v * VERTEX / 2, v * VERTEX / 2 + 3), normal = normals.subarray(v * VERTEX + 8, v * VERTEX + 11);
        const moved = carried(by, 0, [...spot].map(n => n / FULL * other.spread)).map(n => n / own.spread * FULL);
        need(moved.every(n => Math.abs(n) <= FULL), 'it reaches too far');
        spot.set(moved.map(Math.round));
        normal.set([0, 4, 8].map(r => Math.round(by[r] * normal[0] + by[r + 1] * normal[1] + by[r + 2] * normal[2])).map(n => Math.max(-127, Math.min(127, n))));
        mesh[v * VERTEX + 20] = bone;
      } else shifts.push([first, count, at - first]);
      const corner = new Uint16Array(bytes.buffer, head.vertices * VERTEX + start * 6, corners * 3);
      for (const i of corner) faces[on++] = i - first + at;
      pieces.push([group, name, at, count, corners]);
      at += count;
    }
    const shifted = v => v + shifts.find(([first, count]) => v >= first && v < first + count)[2];
    const [x, y, z, round] = other.spheres[boneOf(other, theirs)], spheres = own.spheres.with(bone, [...carried(by, 0, [x, y, z]), round]);
    return [{ ...own, vertices, triangles, pieces, spheres, details: own.details.map(([v, weight]) => [shifted(v), weight]), shield: { from: other.rig, bone, by } }, buffer];
  }

  /** How low the shield hangs in the last pose of a clip. */
  function lowest(model, name, pose) {
    const { mesh, spread, pieces } = model, places = new Int16Array(mesh.buffer, 0, mesh.length / 2), row = model.pose(name, model.clips[name].seconds, pose).subarray(boneOf(model, mesh) * PART + 8);
    let low = Infinity;
    for (const [, , first, count] of pieces.filter(isShield)) for (let v = first; v < first + count; v++) {
      const [a, b, c] = places.subarray(v * VERTEX / 2, v * VERTEX / 2 + 3);
      low = Math.min(low, (row[0] * a + row[1] * b + row[2] * c) * spread / FULL + row[3]);
    }
    return low;
  }

  /** A model whose clips lay a shield of another depth on the sand: it comes to lie as high as the one they were made for, and the arm goes with it. */
  function settled(model, own) {
    const pose = new Float32Array(model.size), falls = Object.keys(model.clips).filter(name => name.startsWith('dead'));
    const lifts = new Map(falls.map(name => [name, lowest(own, name, pose) - lowest(model, name, pose)]));
    return {
      ...model,
      pose(name, at, out) {
        model.pose(name, at, out);
        const part = lifts.has(name) ? Math.min(1, at / model.clips[name].seconds) : 0;
        return part ? lift(model, out, lifts.get(name) * part * part * (3 - 2 * part)) : out;
      }
    };
  }

  const known = new Map();
  /** The creator's figure on the rig `rig` with the shield of the rig `board`. Made once. */
  const fitted = (rig, board) => once(known, `${rig} ${board}`, async () => {
    const [own, other, original] = await Promise.all([pack(`custom-${rig}`), pack(`custom-${board}`), load(`custom-${rig}`)]);
    return settled(decode(...join(own, other), await load(rig)), original);
  });

  window.HadesLiveShield = { PIECES, isShield, join, fitted };
})();
