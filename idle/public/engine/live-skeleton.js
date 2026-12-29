// The skeleton's ribs can break loose while he fights. At death the whole rig comes apart.
// Each piece starts at the last drawn pose, with its own turn, flight and landing on the sand.
(function () {
  const { carried, move, about } = window.HadesLiveLimbs;
  const RIBS = [27, 28, 29, 30, 31, 32], GRAVITY = 12;

  // Keep the outside of each piece for its landing. The bounding sphere alone would leave
  // a sword floating above the ground by half its length.
  function supports(model) {
    const mesh = new DataView(model.mesh.buffer, model.mesh.byteOffset), points = Array.from({ length: model.bones }, () => []);
    for (let i = 0; i < model.vertices; i++) {
      const offset = i * 28, bone = mesh.getUint8(offset + 20);
      for (const axis of [0, 2, 4]) points[bone].push(mesh.getInt16(offset + axis, true) * model.spread / 32767);
    }
    return points.map(coords => Float32Array.from(coords));
  }

  function scatter(model) {
    const points = supports(model), loose = new Map();
    let last;

    function release(bone, pose, hit, facing) {
      const origin = carried(pose, bone, model.spheres[bone]), turn = Math.cos(facing), side = Math.sin(facing);
      const x = hit.x * turn + hit.y * side, y = hit.x * side - hit.y * turn;
      const weight = Math.min(1.6, hit.force + (hit.heavy ? .55 : 0));
      const spread = (.65 + weight) * (hit.fatal ? 1 : .65);
      // A thrust drives straight through, a cut sweeps sideways, a crush kicks the pieces up.
      const across = hit.kind === 'point' ? .28 : hit.kind === 'cut' ? 1.15 : .8;
      const sideways = Math.sin(bone * 7.3) * spread * across;
      const speed = (.5 + weight * 1.45) * (.7 + .28 * Math.cos(bone * 3.1));
      const up = (.22 + weight) * (hit.kind === 'blunt' ? 1.7 : .85) * (1 + .55 * Math.cos(bone * 4.7));
      const axis = [Math.cos(bone), Math.sin(bone), 0], spin = 2.8 + spread * 3.8;
      const flight = (up + Math.sqrt(up * up + 2 * GRAVITY * origin[2])) / GRAVITY;
      const start = pose.slice(bone * 12, bone * 12 + 12);
      loose.set(bone, { hit, origin, axis, spin, flight, start, up, vx: x * speed - y * sideways, vy: y * speed + x * sideways });
    }

    return function draw(pose, before, hit, facing) {
      if (hit !== last) {
        last = hit;
        const count = hit.heavy || hit.force >= .8 ? 2 : 1;
        const parts = hit.fatal ? points.map((_, bone) => bone) : RIBS.filter(bone => !loose.has(bone)).slice(0, count);
        for (const bone of parts) if (points[bone].length && !loose.has(bone)) release(bone, before, hit, facing);
      }
      for (const [bone, piece] of loose) {
        const { start, origin, axis, spin, flight, up, vx, vy } = piece;
        const age = hit.at + hit.age - piece.hit.at, t = Math.min(age, flight);
        if (piece.landed) {
          pose.set(piece.landed, bone * 12);
          continue;
        }
        pose.set(start, bone * 12);
        move(pose, bone, about(axis, spin * t), origin, [vx * t, vy * t, up * t - GRAVITY * t * t / 2]);
        const i = bone * 12 + 8;
        let floor = Infinity;
        const coords = points[bone];
        for (let j = 0; j < coords.length; j += 3) {
          const z = pose[i] * coords[j] + pose[i + 1] * coords[j + 1] + pose[i + 2] * coords[j + 2] + pose[i + 3];
          if (z < floor) floor = z;
        }
        if (floor < 0) pose[i + 3] -= floor;
        if (t === flight) piece.landed = pose.slice(bone * 12, bone * 12 + 12);
      }
    };
  }

  window.HadesLiveSkeleton = { scatter };
})();
