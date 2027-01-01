// What a blade of the creator's packs is made of: the clean steel it was sculpted in, or the same sword gone to rust. A finish is only paint, put on a
// copy of the mesh as it loads, so it needs no model of its own.
(function () {
  const VERTEX = 28, PAINT = 12, METAL = 15, GLOW = 17, FULL = 32767;
  // The pieces of a weapon that can rust, and the finishes there are. The first is what it comes with.
  const METALS = ['Blade', 'Guard and pommel'], finishes = { clean: 'Clean steel', rust: 'Rusty' };
  const OXIDE = [172, 68, 24], DEEP = [82, 32, 22], IRON = [112, 116, 124], WORN = [208, 212, 218];
  // How far along the blade rust that began at the guard still shows more than elsewhere.
  const FROM_GUARD = .5;

  const clamp = v => Math.min(1, Math.max(0, v)), ramp = (low, high, v) => { const t = clamp((v - low) / (high - low)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  /** Spots that look scattered but are the same each time: 0 to 1 at a place on the weapon. */
  function spots(x, y, z) {
    const coarse = Math.sin(24 * x + 7 * y) * Math.cos(27 * z - 15 * y), fine = Math.sin(89 * x + 53 * y + 39 * z);
    return clamp(.5 + .36 * coarse + .2 * fine);
  }

  /** The paint of a place on the weapon, as long as it is measured from the hand: x along the blade, z through it. */
  function rust(x, y, z, thick) {
    const edge = 1 - ramp(.1, .55, Math.abs(z) / thick), spot = spots(x, y, z);
    const oxide = ramp(.22, .7, spot + .3 * (1 - clamp(x / FROM_GUARD)) - .3 * edge), bare = mix(IRON, WORN, edge);
    return { color: mix(bare, mix(OXIDE, DEEP, ramp(.5, 1, spots(z * 2, x * 1.7, y))), oxide), metal: .55 * (1 - oxide) };
  }

  /** Puts a finish on the metal of a model's weapon. `mesh` is his own copy. */
  function paint(mesh, { pieces, rest, spread }, finish) {
    if (finish !== 'rust') return;
    const places = new Int16Array(mesh.buffer, mesh.byteOffset, mesh.length / 2);
    for (const [group, name, first, count] of pieces) {
      if (group !== 'weapon' || !METALS.includes(name)) continue;
      const own = [];
      for (let v = first; v < first + count; v++) {
        const bone = rest[mesh[v * VERTEX + 20]], off = bone.map((row, r) => places[v * VERTEX / 2 + r] / FULL * spread - row[3]);
        own.push([0, 1, 2].map(c => off.reduce((sum, d, r) => sum + d * bone[r][c], 0)));
      }
      const thick = Math.max(...own.map(([, , z]) => Math.abs(z)));
      for (const [i, [x, y, z]] of own.entries()) {
        const { color, metal } = rust(x, y, z, thick), at = (first + i) * VERTEX;
        mesh.set(color.map(Math.round), at + PAINT);
        mesh[at + METAL] = Math.round(metal * 255);
        mesh[at + GLOW] = 0;
      }
    }
  }

  window.HadesLiveFinish = { METALS, finishes, paint };
})();
