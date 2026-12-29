// Only the killing blow breaks the skeleton apart.
// Each piece starts at the last drawn pose, with its own turn, flight and landing on the sand.
(function () {
  const { carried, move, about } = window.HadesLiveLimbs;
  const GRAVITY = 12;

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
    const points = supports(model);
    let pieces;

    function release(bone, pose, hit, facing, place) {
      const origin = carried(pose, bone, model.spheres[bone]), turn = Math.cos(facing), side = Math.sin(facing);
      const x = hit.x * turn + hit.y * side, y = hit.x * side - hit.y * turn;
      const weight = Math.min(1.6, hit.force + (hit.heavy ? .55 : 0));
      // Brutus's hammer throws the whole frame outwards, including the ribs behind the blow.
      const power = hit.hammer ? 2.65 : 1.6;
      const spread = (.65 + weight) * power;
      // A thrust drives straight through, a cut sweeps sideways, a crush kicks the pieces up.
      const across = hit.kind === 'point' ? .28 : hit.kind === 'cut' ? 1.15 : .8;
      const sideways = Math.sin(bone * 7.3) * spread * across;
      const speed = (1.2 + weight * 1.8) * power * (.74 + .26 * Math.cos(bone * 3.1));
      const up = (.6 + weight) * (hit.kind === 'blunt' ? 1.9 : 1.15) * (1 + .5 * Math.cos(bone * 4.7));
      const axis = [Math.cos(bone), Math.sin(bone), 0], spin = 3.8 + spread * 2.2;
      const flight = (up + Math.sqrt(up * up + 2 * GRAVITY * (origin[2] + place[2]))) / GRAVITY;
      const start = pose.slice(bone * 12, bone * 12 + 12);
      const vx = x * speed - y * sideways, vy = y * speed + x * sideways;
      // Keep the landing inside the pit, even when the last blow comes against the wall.
      const end = { x: place[0] + (origin[0] + vx * flight) * turn + (origin[1] + vy * flight) * side,
        y: place[1] + (origin[0] + vx * flight) * side - (origin[1] + vy * flight) * turn };
      window.HadesSimCore.constrain(hit.arena, end, model.spheres[bone][3]);
      const dx = end.x - place[0], dy = end.y - place[1];
      return { bone, facing, place, origin, axis, spin, flight, start, up,
        vx: (dx * turn + dy * side - origin[0]) / flight, vy: (dx * side - dy * turn - origin[1]) / flight };
    }

    return function draw(pose, before, hit, facing) {
      const place = hit.place ?? [0, 0, 0];
      pieces ??= points.flatMap((coords, bone) => coords.length ? [release(bone, before, hit, facing, place)] : []);
      for (const piece of pieces) {
        const { bone, start, origin, axis, spin, flight, up, vx, vy } = piece;
        const t = Math.min(hit.age, flight);
        if (piece.landed) pose.set(piece.landed, bone * 12);
        else {
          pose.set(start, bone * 12);
          move(pose, bone, about(axis, spin * t), origin, [vx * t, vy * t, up * t - GRAVITY * t * t / 2]);
          const i = bone * 12 + 8;
          let floor = Infinity;
          const coords = points[bone];
          for (let j = 0; j < coords.length; j += 3) {
            const z = pose[i] * coords[j] + pose[i + 1] * coords[j + 1] + pose[i + 2] * coords[j + 2] + pose[i + 3];
            if (z < floor) floor = z;
          }
          floor += piece.place[2];
          if (floor < 0) pose[i + 3] -= floor;
          if (t === flight) piece.landed = pose.slice(bone * 12, bone * 12 + 12);
        }
        // Keep the flight and landing in the frame of the blow. Undo the fighter's
        // travel and turn before the painter puts the whole model back in the arena.
        const dx = piece.place[0] - place[0], dy = piece.place[1] - place[1];
        const c = Math.cos(facing), s = Math.sin(facing);
        move(pose, bone, about([0, 0, 1], facing - piece.facing), [0, 0, 0],
          [dx * c + dy * s, dx * s - dy * c, piece.place[2] - place[2]]);
      }
    };
  }

  window.HadesLiveSkeleton = { scatter };
})();
