// Puts the shield of one of the creator's packs into the hand of another. The shield is stiff, so one turn and one step take it there: out of the
// rest pose it was made in and into that of the hand that gets it. The motion, the weapon and everything else of the second pack stay as they are.
(function () {
  const { load, pack, once, decode, carried } = window.HadesLiveModel, { listed, compose, forged, figure } = window.HadesLiveForge, { lift } = window.HadesLiveWeight;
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
    // The new shield stands where the old one did.
    const all = listed([own, ownBuffer]), place = all.findIndex(({ piece }) => isShield(piece)), parts = all.filter(({ piece }) => !isShield(piece));
    const moves = spot => carried(by, 0, spot), turns = normal => [0, 4, 8].map(r => by[r] * normal[0] + by[r + 1] * normal[1] + by[r + 2] * normal[2]);
    parts.splice(place, 0, ...listed([other, otherBuffer]).filter(({ piece }) => isShield(piece)).map(part => ({ ...part, moves, turns, bone })));
    const [made, buffer] = compose(own, parts);
    need(made.spread === own.spread, 'it reaches too far');
    const [x, y, z, round] = other.spheres[boneOf(other, theirs)];
    return [{ ...made, spheres: own.spheres.with(bone, [...carried(by, 0, [x, y, z]), round]), shield: { from: other.rig, bone, by } }, buffer];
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
  /** The creator's figure on the rig `rig` with the shield of the rig `board`, and the weapon `shape` (live-forge.js) if it is not the rig's own. Made once. */
  const fitted = (rig, board, shape, body = 'custom') => once(known, `${body} ${rig} ${board} ${shape}`, async () => {
    const [own, other, original] = await Promise.all([forged(rig, shape, body), pack(`${body}-${board}`), figure(rig, shape, body)]);
    return settled(decode(...join(own, other), await load(rig)), original);
  });

  window.HadesLiveShield = { PIECES, isShield, join, fitted };
})();
