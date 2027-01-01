// Where the camera looks.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    weights, emerged, fallen, mix, ease, camera, clamp, K, isPack, isPortrait, DOOR, Z, FINISH,
    reducedMotion
  } = D;

  // Seconds for an arrival's weight to rise once it is out of the floor, and for a dead one's to fall.
  const ARRIVE = .7, LEAVE = .9;
  // Zoom is eased as its logarithm, so these are shares of it a second: out fast, in slowly, and only
  // once the closer framing has held for HOLD seconds. Smaller differences than BAND are left alone.
  const OUT = 1.6, IN = .35, HOLD = .8, BAND = Math.log(1.08);
  // And never more than 3% in one frame, however much bout time the frame holds.
  const MOST = .029;
  // On a wide screen no stage is shown from farther than this.
  const MOST_SEEN = .85;

  // The spots a pack's camera frames. Each creature stands between the champion and itself by its
  // weight, so one arriving or dying moves the framed area a little at a time.
  function packSpots(duel, dt) {
    const hero = duel.fighters[0];
    return duel.fighters.map(f => {
      if (!f.kit.monster) return f;
      // Creatures of the opening lineup are there from the start; arrivals are counted once they are up.
      let w = weights.get(f.index) ?? (f.spawnUntil ? 0 : 1);
      if (!f.dead) w = emerged(duel, f) < 1 ? w : Math.min(1, w + dt / ARRIVE);
      // The bodies of the last moments stay in the picture of a finished bout.
      else if (duel.winner === null || (fallen.get(f.index)?.age ?? 9) >= 2.5) w = Math.max(0, w - dt / LEAVE);
      weights.set(f.index, w);
      return { x: mix(hero.x, f.x, ease(w)), y: mix(hero.y, f.y, ease(w)) };
    });
  }

  // Eases the zoom toward `wanted`: at rate 5, capped at `cap` a second and MOST a frame.
  function zoomToward(wanted, dt, cap) {
    const gap = Math.log(wanted / camera.zoom);
    camera.zoom *= Math.exp(Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-dt * 5)), cap * dt, MOST));
  }

  // Follows a pack without ever jumping. left to bottom is what should be in view, and `wanted` the
  // zoom that fits it.
  function followPack(duel, dt, wanted, left, right, top, bottom) {
    const hero = duel.fighters[0];
    const aim = () => {
      const roomX = Math.max(0, 12.4 - S.width / S.unit / camera.zoom / 2), roomY = Math.max(0, 7.6 - S.height / S.unit / camera.zoom / 2);
      return [clamp((left + right) / 2, -roomX, roomX), clamp((top + bottom) / 2, -roomY, roomY)];
    };
    // The first frame of a bout has nothing to ease from.
    if (!S.framing) {
      camera.zoom = wanted;
      [camera.x, camera.y] = aim();
      S.framing = true;
      return;
    }
    S.closerFor = wanted > camera.zoom * Math.exp(BAND) ? S.closerFor + dt : 0;
    const [tx, ty] = aim();
    // A champion left behind by a close-up is brought back at twice the usual rate, about 0.6 s.
    const follow = 1 - Math.exp(-dt * (S.heroSeen ? 3 : 6));
    camera.x += (tx - camera.x) * follow;
    camera.y += (ty - camera.y) * follow;
    // The view's centre is .55 above camera.y.
    const halfW = S.width / S.unit / camera.zoom / 2, halfH = S.height / S.unit / camera.zoom / 2, midY = hero.y * K - 1.2;
    let most = Infinity;
    if (S.heroSeen) {
      // The champion always stays in the picture: near an edge the camera pans after them first, and
      // only if they still cross it does it zoom out.
      const x0 = hero.x - .6, x1 = hero.x + .6, y0 = hero.y * K - 2.8, y1 = hero.y * K + .3, edge = .6;
      const hurry = 1 - Math.exp(-dt * 10);
      camera.x += (clamp(camera.x, x1 + edge - halfW, x0 - edge + halfW) - camera.x) * hurry;
      camera.y += (clamp(camera.y, y1 + edge - halfH + .55, y0 - edge + halfH + .55) - camera.y) * hurry;
      // A blink lands further off than any easing covers: never let the champion's middle past the edge.
      camera.x = clamp(camera.x, hero.x - halfW, hero.x + halfW);
      camera.y = clamp(camera.y, midY - halfH + .55, midY + halfH + .55);
      const needW = Math.max(x1 - camera.x, camera.x - x0), needH = Math.max(y1 - camera.y + .55, camera.y - .55 - y0);
      most = Math.min(S.width / S.unit / needW / 2, S.height / S.unit / needH / 2);
    }
    if (most < camera.zoom) zoomToward(Math.min(most, wanted), dt, OUT);
    else if (wanted < camera.zoom * Math.exp(-BAND)) zoomToward(wanted, dt, OUT);
    else if (S.closerFor >= HOLD) zoomToward(wanted, dt, IN);
    S.heroSeen ||= Math.abs(hero.x - camera.x) <= halfW && Math.abs(midY - camera.y + .55) <= halfH;
  }

  // Zooms in as far as both fighters stay fully in view, head to feet, clear of the HUD.
  function aimCamera(duel, dt, close, room) {
    // A pack's dead are left behind: the camera holds the champion and what still stands.
    const pack = isPack(duel), framed = pack ? packSpots(duel, dt) : duel.fighters;
    const xs = framed.map(f => f.x), ys = framed.map(f => f.y);
    // A fallen body stretches well past its feet, so leave more room once someone is down.
    const sprawl = duel.winner === null ? 0 : 1.5;
    const left = Math.min(...xs) - 2.4 - sprawl, right = Math.max(...xs) + 2.4 + sprawl;
    const top = Math.min(...ys) * K - 4.2, bottom = Math.max(...ys) * K + 1.4 + sprawl;
    // Held 10% further out than a tight fit, so the fight has room around it.
    const fit = Math.min(S.width / S.unit / (right - left), S.height / S.unit / (bottom - top)) / 1.1;
    const portrait = isPortrait();
    if (room) {
      // The room at rest: every door with its sign, the stair and the champion.
      const xs = [...room.doors.map(p => p.x), room.stair.x, duel.fighters[0].x];
      const x0 = Math.min(...xs) - 1.4, x1 = Math.max(...xs) + 1.4;
      const y0 = Math.min(...room.doors.map(p => p.y * K - (DOOR.sign + .9) * Z)), y1 = room.stair.y * K + 1.2;
      const near = 1 - Math.exp(-dt * 4);
      camera.zoom += (Math.min(S.width / S.unit / (x1 - x0), S.height / S.unit / (y1 - y0), portrait ? 2.85 : 1.29) - camera.zoom) * near;
      camera.x += ((x0 + x1) / 2 - camera.x) * near;
      // The view's centre sits .55 above the middle of the canvas (see draw).
      camera.y += ((y0 + y1) / 2 + .55 - camera.y) * near;
      return;
    }
    // A page's own stage may want more of itself in the picture, as far as it is painted.
    const far = S.stage?.far ?? 1, closer = S.stage?.closer ?? 1;
    const zoom = Math.max(portrait ? 0 : MOST_SEEN, (portrait ? Math.min(fit, duel.winner === null ? 2.85 : 2.45)
      : clamp(fit, 1 / 1.1, (duel.winner === null ? 1.29 : 1.18) * closer)) / far);
    // Never pan far enough to show past the painted scenery.
    const roomX = Math.max(0, 12.4 - S.width / S.unit / zoom / 2), roomY = Math.max(0, 7.6 - S.height / S.unit / zoom / 2);
    const tx = clamp((left + right) / 2, -roomX, roomX);
    const ty = clamp((top + bottom) / 2, -roomY, roomY);
    const follow = 1 - Math.exp(-dt * 3);
    const kill = S.finisher && S.finisher.age < FINISH ? { x: S.finisher.who.x + S.finisher.dx, y: S.finisher.who.y + S.finisher.dy } : null;
    if (close && !reducedMotion) {
      // In on the boss: a meant close-up, but still no faster than the camera ever goes out.
      const near = 1 - Math.exp(-dt * 6);
      camera.x += (clamp(close.x, -roomX - 3, roomX + 3) - camera.x) * near;
      camera.y += (clamp(close.y * K - 1.2, -roomY - 2, roomY) - camera.y) * near;
      zoomToward(portrait ? 2.6 : 1.7, dt, OUT);
      S.heroSeen = false;
      return;
    }
    if (kill && !reducedMotion) {
      // The slow motion slows the camera too, so it leans in on a kill faster.
      const near = 1 - Math.exp(-dt * 9), by = (portrait ? 3.5 : 1.6 * closer) / far;
      // Follow the scatter beyond the point of impact, with enough room for both hands and the skull.
      const scatter = S.finisher.who.bloodless;
      if (scatter) {
        const { x, y } = fallen.get(S.finisher.who.index);
        kill.x += x * 1.9;
        kill.y += y * 1.9;
      }
      camera.x += (clamp(kill.x, -roomX - 3, roomX + 3) - camera.x) * near;
      camera.y += (clamp(kill.y * K - 1.2, -roomY - 2, roomY) - camera.y) * near;
      camera.zoom += ((scatter ? (portrait ? 2.1 : 1.25) / far : by) - camera.zoom) * near;
      S.heroSeen = false;
      return;
    }
    if (pack) {
      followPack(duel, dt, zoom, left, right, top, bottom);
      return;
    }
    camera.x += (tx - camera.x) * follow;
    camera.y += (ty - camera.y) * follow;
    camera.zoom += (zoom - camera.zoom) * follow;
    // After the zoom on a kill the camera eases back out; the clamp would snap it there.
    if (portrait && !(S.finisher && !reducedMotion)) {
      // Follow a dash smoothly, but give a retreating fighter room immediately at either edge.
      const halfWidth = Math.max(right - camera.x, camera.x - left);
      const halfHeight = Math.max(bottom - camera.y + .55, camera.y - top - .55);
      camera.zoom = Math.min(camera.zoom, S.width / (2 * S.unit * halfWidth), S.height / (2 * S.unit * halfHeight));
    }
  }

  Object.assign(D, { aimCamera });
})(this);
