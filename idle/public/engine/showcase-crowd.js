// The dead in the stands of the showcase's arena: who sits where, what makes them stir, leap and cheer, and the corners
// of their pictures as the graphics chip wants them. Only looks: nothing here is known to the fight.
(function () {
  // The pictures are made for a seat of this size, 100 pixels a unit.
  const USUAL = 1.3, FINE = 100;
  const SITS = 0, STIRS = 1, CHEERS = 2;
  // Of themselves this many a second stir, and each of them sits down again: ten changes.
  const RESTLESS = 5;
  // Two triangles a seat, each corner with its place in the arena and in the sheet.
  const CORNERS = [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]], STRIDE = 4;
  const HOP = .17, BEAT = .4;

  const between = (low, high) => low + Math.random() * (high - low);

  /** Seats them. `seats` are [x, y, size, turn], `dead` the kinds, each with its poses [x, y, w, h, footX, footY]. */
  function gather(seats, dead) {
    const count = seats.length, quads = new Float32Array(count * CORNERS.length * STRIDE);
    // Each is of the kind whose nearest is farthest from him, so that neighbors differ.
    const kinds = [];
    for (const [x, y] of seats) {
      const far = dead.map(kind => Math.min(99, ...kinds.map((other, i) => other === kind ? Math.hypot(seats[i][0] - x, seats[i][1] - y) : 99)));
      kinds.push(dead[far.indexOf(Math.max(...far))]);
    }
    const pose = new Uint8Array(count), next = new Uint8Array(count);
    const until = new Float64Array(count), lasts = new Float64Array(count), due = new Float64Array(count).fill(Infinity);
    let clock = 0, owed = 0;

    // How high he is off his step.
    const hopOf = i => pose[i] === CHEERS ? HOP * Math.abs(Math.sin((until[i] - clock) / BEAT * Math.PI)) : 0;

    function put(i) {
      const [x, y, size, turn] = seats[i], [u, v, w, h, footX, footY] = kinds[i][pose[i]];
      // They are painted looking right, and those on the right have the ring on their left.
      const grown = size / USUAL / FINE, way = turn < 0 ? -grown : grown, left = x - footX * way, top = y - hopOf(i) - footY * grown;
      for (let corner = 0, at = i * CORNERS.length * STRIDE; corner < CORNERS.length; corner++) {
        const [across, down] = CORNERS[corner];
        quads[at++] = left + across * w * way;
        quads[at++] = top + down * h * grown;
        quads[at++] = u + across * w;
        quads[at++] = v + down * h;
      }
      crowd.changed = true;
    }

    /** From `after` seconds on he takes a pose, unless he is already more excited than that. */
    function wake(i, to, after, long) {
      if (pose[i] > to || due[i] < Infinity && next[i] > to) return;
      next[i] = to;
      due[i] = clock + after;
      lasts[i] = long;
    }

    // A wave through all of them that starts at the seats nearest to x, y.
    function wave(x, y, slowness, long) {
      const far = seats.map(seat => Math.hypot(seat[0] - x, seat[1] - y)), nearest = Math.min(...far);
      far.forEach((d, i) => wake(i, CHEERS, (d - nearest) * slowness + between(0, .12), between(long, long * 1.5)));
    }

    const crowd = {
      /** x, y in the arena and x, y in the large sheet for every corner, and whether they changed since someone took them. */
      quads, count: count * CORNERS.length, changed: true,
      poses: pose,
      step(dt) {
        clock += dt;
        for (owed += dt * RESTLESS; owed >= 1; owed--) wake(Math.floor(Math.random() * count), STIRS, 0, between(.5, 1.4));
        for (let i = 0; i < count; i++) {
          if (clock >= due[i]) {
            pose[i] = next[i];
            until[i] = clock + lasts[i];
            due[i] = Infinity;
          } else if (pose[i] === SITS) continue;
          else if (clock >= until[i]) {
            // He calms down by and by.
            pose[i]--;
            until[i] = clock + .5;
          } else if (pose[i] !== CHEERS) continue;
          put(i);
        }
      },
      /** A hard blow at x, y: a `share` of those near it look up. */
      stir(x, y, share) {
        seats.forEach((seat, i) => {
          if (Math.hypot(seat[0] - x, seat[1] - y) < 13 && Math.random() < share) wake(i, STIRS, between(.05, .4), between(.6, 1.3));
        });
      },
      /** Someone died at x, y. */
      leap(x, y) { wave(x, y, .09, 1.1); },
      /** The bout is over. */
      cheer(x, y) { wave(x, y, .06, 3.4); },
      /** Without the graphics chip. `dots` pixels of `sheet` are one of the large sheet. */
      draw(ctx, sheet, dots) {
        for (let i = 0; i < count; i++) {
          const [x, y, size, turn] = seats[i], [u, v, w, h, footX, footY] = kinds[i][pose[i]], grown = size / USUAL / FINE, side = turn < 0 ? -1 : 1;
          ctx.scale(side, 1);
          ctx.drawImage(sheet, u * dots, v * dots, w * dots, h * dots, x * side - footX * grown, y - hopOf(i) - footY * grown, w * grown, h * grown);
          ctx.scale(side, 1);
        }
      }
    };
    seats.forEach((_, i) => put(i));
    return crowd;
  }

  window.HadesShowcaseCrowd = { gather };
})();
