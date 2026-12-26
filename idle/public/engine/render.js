// The picture: a high three-quarter camera over a painted Underworld arena, inked procedural
// fighters built from 3D joints, and all effects. Reads the duel, never changes it. This file keeps
// resize, reset and the draw order together; the render-*.js files loaded before it do the rest.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    isPortrait, MAX_SCENERY, bounds, makeCanvas, paintFloor, fadeEdges, beyond, APRON_RES, paintApron,
    paintBrazier, paintObstacles, paintLava, Sprites, paintFrame, paintWeather, paintShades, maps,
    isPack, isBoss, updateEffects, places, aimCamera, camera, rand, view, theme, blit, drawFighter,
    drawStair, castShadows, trapFloor, warningMark, telegraph, footing, signatureRings, rootMark,
    furyGlow, risen, howl, bossColors, covers, emerged, drawChains, trapAbove, drawDoor, clamp, sx, sy,
    brazier, drawProjectile, lobs, drawCasts, shown, outline, leaning, laySweeps, drawTrails, K, Z, mix, labelLayout,
    namePanels, creatureBar, labelFighter, fighterBars, fearMark, groundPath, circle, behind, ink,
    bossBar, nameCard, bars, struck, warded, furious, chainEnds, braced, fallen, weights, spilled,
    shoved, onEvent, blowKind, screen, route, looks
  } = D;

  let sized = false;
  function resize() {
    S.dpr = Math.min(root.devicePixelRatio || 1, 2);
    // A hidden tab or pane can load with no layout; wait until the canvas has a size.
    sized = S.canvas.clientWidth > 0 && S.canvas.clientHeight > 0;
    if (!sized) return;
    S.width = S.canvas.clientWidth;
    S.height = S.canvas.clientHeight;
    S.canvas.width = Math.round(S.width * S.dpr);
    S.canvas.height = Math.round(S.height * S.dpr);
    S.unit = Math.min(S.width / 23.6, S.height / 13);
    // Painted once, finer than the screen so zooming stays sharp. In portrait that matches the
    // sprites (2.5×), up to a memory cap; never coarser than the landscape 1.25×.
    const coarse = S.unit * S.dpr * 1.25;
    const res = isPortrait() ? Math.max(coarse, Math.min(S.unit * S.dpr * 2.5, Math.sqrt(MAX_SCENERY / (bounds.w * bounds.h)))) : coarse;
    // A phone's toolbar changes the height alone, which leaves the floor as it was.
    const key = S.mapKey + ':' + S.dressKey + ':' + res + ':' + isPortrait();
    if (key !== S.painted) {
      S.painted = key;
      const layer = () => {
        const c = makeCanvas(bounds.w * res, bounds.h * res), g = c.getContext('2d');
        g.setTransform(res, 0, 0, res, -bounds.x * res, -bounds.y * res);
        return [c, g];
      };
      const [old, oldFloor] = [S.decals, S.floor];
      const [newFloor, floorCtx] = layer();
      S.floor = newFloor;
      paintFloor(floorCtx);
      if (S.apron) S.apron.width = S.apron.height = 0;
      S.apron = null;
      if (isPortrait()) {
        fadeEdges(floorCtx);
        S.apron = makeCanvas(beyond.w * APRON_RES, beyond.h * APRON_RES);
        const g = S.apron.getContext('2d');
        g.setTransform(APRON_RES, 0, 0, APRON_RES, -beyond.x * APRON_RES, -beyond.y * APRON_RES);
        paintApron(g);
      }
      [S.decals, S.decalCtx] = layer();
      // Keep the blood already spilled.
      if (old) S.decalCtx.drawImage(old, bounds.x, bounds.y, bounds.w, bounds.h);
      // Safari is slow to reclaim canvases, so give their memory back at once.
      for (const stale of [old, oldFloor]) if (stale) stale.width = stale.height = 0;
    }
    S.brazierSprite = makeCanvas(2 * res, 2 * res);
    const bg = S.brazierSprite.getContext('2d');
    bg.setTransform(res, 0, 0, res, res, 1.6 * res);
    paintBrazier(bg);
    S.obstacleArt = paintObstacles(res);
    if (!S.lavaArt) paintLava();
    Sprites.setResolution(S.unit * S.dpr * (isPortrait() ? 2.5 : 1.25));
    paintFrame();
    paintWeather();
    paintShades(res);
  }

  // walk: { dx, stride, speed } shows the first fighter walking in or out, dx units from where they stand.
  // intro: 0 to 1 through the boss's introduction. fade: how black the screen is.
  // doors: { kinds, open, chosen, rest } draws the catacomb doors and stair; at rest the camera holds them.
  function draw(duel, dt, { debug = false, pose, rigs, previewSprite, fighterSprite, walk, intro, fade = 0, bare = false, doors, unseen = false } = {}) {
    if (walk) {
      const hero = duel.fighters[0];
      duel = { ...duel, fighters: [{ ...hero, x: hero.x + walk.dx, vx: walk.speed, vy: 0, gait: 1, stride: walk.stride, action: null, dash: null }, ...duel.fighters.slice(1)] };
    }
    // A bout on another map, or a room with other litter, repaints the scenery for it. A catacomb
    // room opened on its own (fight.html?map=) is dressed too.
    const map = duel.map && maps[duel.map] ? duel.map : S.mapKey;
    const wanted = duel.dress ?? (maps[map].litter ? { kind: maps[map].gate ? 'boss' : 'fight', seed: [...map].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7) >>> 0 } : null);
    const wantedKey = wanted ? `${wanted.kind}.${wanted.seed}` : '';
    if (map !== S.mapKey || wantedKey !== S.dressKey) {
      S.mapKey = map;
      S.arena = maps[S.mapKey];
      S.dress = wanted;
      S.dressKey = wantedKey;
      sized = false;
    }
    if (!sized || S.canvas.clientWidth !== S.width || S.canvas.clientHeight !== S.height) resize();
    if (!sized) return;
    const pack = !pose && isPack(duel);
    const boss = pack ? duel.fighters.find(isBoss) : null;
    const meeting = intro !== undefined && boss;
    updateEffects(dt, duel);
    const way = doors ? places(doors.kinds.length) : null;
    const resting = way && doors.rest;
    // The last 0.6 s of the introduction already ease back to the fight, so the champion is in view
    // when it starts.
    aimCamera(duel, dt, meeting && intro < .7 && boss, resting && way.doors.length ? way : null);
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    S.ctx.fillStyle = '#050f17';
    S.ctx.fillRect(0, 0, S.width, S.height);
    const z = pose?.zoom ?? camera.zoom;
    // A paused frame or hit stop must keep the previous camera transform.
    if (dt > 0) {
      S.shakeX = rand(-S.shake, S.shake);
      S.shakeY = rand(-S.shake, S.shake);
    }
    const jx = S.shakeX * S.unit * .5, jy = S.shakeY * S.unit * .5;
    Object.assign(view, { x: S.width / 2 - camera.x * S.unit * z, y: S.height / 2 + S.unit * .55 * z - camera.y * S.unit * z, z });
    // tools/pack-camera.html plays thousands of rooms and only asks where the camera went.
    if (unseen) return;
    S.ctx.setTransform(S.dpr * z, 0, 0, S.dpr * z, S.dpr * (view.x + jx), S.dpr * (view.y + jy));
    if (S.apron) S.ctx.drawImage(S.apron, beyond.x * S.unit, beyond.y * S.unit, beyond.w * S.unit, beyond.h * S.unit);
    S.ctx.drawImage(S.floor, bounds.x * S.unit, bounds.y * S.unit, bounds.w * S.unit, bounds.h * S.unit);
    S.ctx.drawImage(S.decals, bounds.x * S.unit, bounds.y * S.unit, bounds.w * S.unit, bounds.h * S.unit);
    const scenery = theme();
    scenery.back(duel);
    if (pose) {
      // Keep the live projection and sprite scale, with a quiet floor behind the silhouettes.
      S.ctx.fillStyle = 'rgba(5, 15, 23, .65)';
      S.ctx.fillRect(bounds.x * S.unit, bounds.y * S.unit, bounds.w * S.unit, bounds.h * S.unit);
      for (const f of duel.fighters) {
        if (previewSprite?.index === f.index) {
          if (previewSprite.frame) blit(previewSprite.frame, f.x, f.y);
        } else {
          drawFighter(duel, f, pose, rigs?.[f.index]);
        }
      }
      return;
    }
    // Screen-space framing, over the scenery and under everything that fights.
    S.ctx.save();
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    S.ctx.drawImage(S.vignette, 0, 0, S.width, S.height);
    S.ctx.restore();
    if (way) drawStair(way.stair, resting && doors.chosen === way.doors.length);
    // The boss raises its heads and howls while it is introduced.
    const howling = meeting && intro > .3 && intro < .9
      ? intro < .55 ? { anim: 'windup', shape: boss.kit.roar, progress: (intro - .3) / .25 } : { anim: 'active', shape: boss.kit.roar, progress: (intro - .55) / .35 }
      : null;
    const poseOf = f => f === boss && howling ? howling : pose;
    castShadows(duel, poseOf, rigs, fighterSprite);
    for (const trap of duel.traps ?? []) trapFloor(duel, trap);
    for (const w of duel.warnings ?? []) warningMark(w, duel.time);
    duel.fighters.forEach(telegraph);
    duel.fighters.forEach(f => footing(f, duel));
    duel.fighters.forEach(f => signatureRings(duel, f));
    duel.fighters.forEach(f => rootMark(duel, f));
    duel.fighters.forEach(furyGlow);

    const hero = pack ? duel.fighters[0] : null;
    let covered = false;
    if (howling && intro >= .55 && !risen.has('howl')) { risen.add('howl'); howl(boss, 4, bossColors[boss.kit.monster]); }
    const items = duel.fighters.map(f => ({ y: f.y, draw: () => {
      // A creature in front of the champion turns see-through, as tall stone does.
      const hiding = hero && covers(f, hero);
      covered ||= hiding;
      if (hiding) S.ctx.globalAlpha = .55;
      drawFighter(duel, f, poseOf(f), rigs?.[f.index], fighterSprite);
      S.ctx.globalAlpha = 1;
    } }));
    if (boss?.kit.monster === 'gate-hound' && !boss.dead && !boss.haste && emerged(duel, boss) >= 1) items.push({ y: boss.y - .02, draw: () => drawChains(boss, dt) });
    for (const trap of duel.traps ?? []) items.push({ y: trap.y + (trap.kind === 'masonry' ? .4 : -.05), draw: () => trapAbove(duel, trap) });
    way?.doors.forEach((at, i) => items.push({
      y: at.y,
      draw: () => drawDoor(at, doors.kinds[i], doors.open, resting && doors.chosen === i,
        !resting && duel.fighters.some(f => !f.dead && f.y < at.y && f.y > at.y - 4 && Math.abs(f.x - at.x) < 1.6), doors.boss)
    }));
    for (const piece of S.obstacleArt) {
      items.push({
        y: piece.depth,
        draw: () => {
          // Tall stone fades when someone stands behind it, and a column's fire with it. The flame is
          // several layers on top of each other, so each has to go much fainter than the stone.
          const base = piece.depth - .2;
          const hiding = piece.tall && duel.fighters.some(f => f.y < base && f.y > base - 3 && f.x > piece.x0 - 1.2 && f.x < piece.x1 + 1.2);
          const aim = hiding ? 1 : 0;
          piece.faded = clamp(aim, (piece.faded ?? aim) - dt * 5, (piece.faded ?? aim) + dt * 5);
          S.ctx.globalAlpha = 1 - .5 * piece.faded;
          S.ctx.drawImage(piece.canvas, sx(piece.x) + piece.left * S.unit, sy(piece.y) + piece.top * S.unit, piece.w * S.unit, piece.h * S.unit);
          S.ctx.globalAlpha = 1;
          piece.live?.(1 - .8 * piece.faded);
        }
      });
    }
    for (const [bx, by, ...colors] of scenery.braziers) {
      // Braziers stand at the edge of the floor, however big it is.
      const x = bx * S.arena.a / 10.2, y = by * S.arena.b / 6.9;
      items.push({ y, draw: () => brazier(x, y, ...colors) });
    }
    for (const g of S.ghosts) {
      const body = duel.fighters[g.who];
      // In a crowd only the last three copies, and none that touch the body.
      const shots = pack ? g.shots.filter(s => Math.hypot(s.x - body.x, s.y - body.y) >= .6).slice(-3) : g.shots;
      for (const shot of shots) items.push({
        // Behind the body it trails, also when that body dashes away from the camera.
        y: Math.min(shot.y, body.y) - .01,
        draw: () => {
          S.ctx.save();
          S.ctx.globalCompositeOperation = 'lighter';
          S.ctx.globalAlpha = (g.swift ? .5 : g.roll ? .16 : .28) * (1 - shot.age / (g.swift ? .34 : .22));
          blit(shot.sprite, shot.x, shot.y);
          S.ctx.restore();
        }
      });
    }
    for (const p of duel.projectiles) items.push({ y: p.y, draw: () => drawProjectile(p, duel) });
    lobs(duel, items);
    laySweeps(duel, items);
    drawCasts(duel, dt, items);
    items.sort((a, b) => a.y - b.y).forEach(item => item.draw());
    if (covered && shown[0]) leaning(duel, hero, () => outline(shown[0], hero.x, hero.y));

    scenery.front();
    drawTrails(duel);
    S.ctx.save();
    for (const p of S.particles) {
      S.ctx.globalCompositeOperation = p.glowing ? 'lighter' : 'source-over';
      S.ctx.globalAlpha = clamp(2 * (1 - p.age / p.life), 0, 1);
      const x = sx(p.x), y = sy(p.y, p.z);
      S.ctx.beginPath();
      if (p.stain) {
        // Blood in flight is a short stroke along the way it is going.
        S.ctx.strokeStyle = p.color;
        S.ctx.lineCap = 'round';
        S.ctx.lineWidth = p.size * S.unit * 1.5;
        S.ctx.moveTo(x - p.vx * .045 * S.unit, y - (p.vy * K - p.vz * Z) * .045 * S.unit);
        S.ctx.lineTo(x + .01, y);
        S.ctx.stroke();
      } else {
        S.ctx.fillStyle = p.color;
        S.ctx.arc(x, y, p.size * S.unit, 0, Math.PI * 2);
        S.ctx.fill();
      }
    }
    S.ctx.restore();
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (const r of S.rings) {
      if (r.age < 0) continue;
      const t = r.age / r.life;
      const radius = mix(r.r, r.to, 1 - (1 - t) ** 2) * S.unit;
      S.ctx.strokeStyle = r.color;
      S.ctx.globalAlpha = 1 - t;
      S.ctx.lineWidth = S.unit * .14 * (1 - t) + 1;
      S.ctx.beginPath();
      S.ctx.ellipse(sx(r.x), sy(r.y, r.z), radius, radius * (r.z > .6 ? 1 : K), 0, 0, Math.PI * 2);
      S.ctx.stroke();
    }
    S.ctx.restore();
    scenery.motes();

    const place = labelLayout();
    // A pack's dead and living creatures carry their own thin bars.
    const panels = pack ? [] : namePanels();
    if (pack) for (const f of duel.fighters) {
      if (f.kit.monster) creatureBar(duel, f);
      else if (!resting) labelFighter(f, place, bare);
    } else if (!resting) fighterBars(duel, dt, place, panels);
    for (const f of duel.fighters) fearMark(duel, f);
    if (debug) {
      S.ctx.strokeStyle = '#fff';
      S.ctx.lineWidth = 1;
      for (const body of [...duel.fighters.map(f => [f.x, f.y, root.HadesSim.radius]), ...S.arena.obstacles.filter(o => o.x2 === undefined).map(p => [p.x, p.y, p.r])]) {
        groundPath(circle(...body));
        S.ctx.stroke();
      }
      // Walls: a line with rounded ends; low ones dashed.
      for (const o of S.arena.obstacles) {
        if (o.x2 === undefined && !o.low) continue;
        S.ctx.setLineDash(o.low ? [4, 4] : []);
        if (o.x2 === undefined) groundPath(circle(o.x, o.y, o.r));
        else {
          const a = Math.atan2(o.y2 - o.y, o.x2 - o.x);
          groundPath([...Array.from({ length: 13 }, (_, i) => [o.x2 + Math.cos(a - Math.PI / 2 + i / 12 * Math.PI) * o.r, o.y2 + Math.sin(a - Math.PI / 2 + i / 12 * Math.PI) * o.r]),
            ...Array.from({ length: 13 }, (_, i) => [o.x + Math.cos(a + Math.PI / 2 + i / 12 * Math.PI) * o.r, o.y + Math.sin(a + Math.PI / 2 + i / 12 * Math.PI) * o.r])]);
        }
        S.ctx.stroke();
        S.ctx.setLineDash([]);
      }
      groundPath(Array.from({ length: 60 }, (_, i) => [Math.cos(i / 60 * 6.283) * S.arena.a, Math.sin(i / 60 * 6.283) * S.arena.b]));
      S.ctx.stroke();
    }
    S.ctx.textAlign = 'center';
    S.ctx.lineJoin = 'round';
    // Give fresh hits priority when the camera leaves little headroom.
    const calls = S.floaters.slice().reverse().sort((a, b) => Number(/^\d+$/.test(b.text)) - Number(/^\d+$/.test(a.text)));
    for (const f of calls) {
      const pop = 1 + Math.max(0, .12 - f.age) * 1.6;
      const limit = /^\d+$/.test(f.text) ? 32 : 19;
      const size = clamp(S.unit * .42 * f.size * pop * z, 12, limit) / z;
      S.ctx.font = `900 ${size}px "Trebuchet MS", "Avenir Next", sans-serif`;
      const w = Math.max(S.ctx.measureText(f.text).width, S.ctx.measureText(f.tag).width * .5) + size * .4;
      const h = size * (f.tag ? 1.95 : 1.36);
      // A number starts over its own target's head; the bars there push it on up.
      let at = sy(f.y, f.high ?? 3.7) - (f.age * .72 + .1) * S.unit - h;
      at = behind(panels, sx(f.x), at, w, h) ?? at;
      const pos = place(sx(f.x), at, w, h);
      if (!pos) continue;
      const x = pos.x, y = pos.y + size;
      S.ctx.globalAlpha = clamp((f.life - f.age) * 3, 0, 1);
      S.ctx.strokeStyle = ink;
      S.ctx.lineWidth = size * .24;
      S.ctx.strokeText(f.text, x, y);
      S.ctx.fillStyle = f.color;
      S.ctx.fillText(f.text, x, y);
      if (f.tag) {
        S.ctx.font = `800 ${size * .48}px "Trebuchet MS", sans-serif`;
        S.ctx.strokeText(f.tag, x, y + size * .6);
        S.ctx.fillStyle = '#fff';
        S.ctx.fillText(f.tag, x, y + size * .6);
      }
      S.ctx.globalAlpha = 1;
    }
    // Screen space again for the boss's bar and name, and the fade.
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    if (boss && !boss.dead && !meeting && emerged(duel, boss) >= 1) bossBar(boss);
    if (meeting) nameCard(boss, intro);
    if (fade > 0) {
      S.ctx.fillStyle = `rgba(2,5,9,${Math.min(1, fade)})`;
      S.ctx.fillRect(0, 0, S.width, S.height);
    }
  }

  function reset() {
    bars.clear();
    struck.clear(); warded.clear(); furious.clear(); chainEnds.clear(); risen.clear();
    S.casts = [];
    S.particles = []; S.floaters = []; S.trails = []; S.ghosts = []; S.rings = []; S.pools = []; S.impacts = []; braced.clear(); S.marks = new Map(); S.sigCalled = new Map();
    fallen.clear();
    S.finisher = null;
    weights.clear();
    S.closerFor = 0;
    S.framing = false;
    S.heroSeen = true;
    S.shake = S.shakeX = S.shakeY = 0;
    S.excitement = 0;
    Object.assign(camera, { x: 0, y: 0, zoom: 1 });
    if (S.decalCtx) S.decalCtx.clearRect(bounds.x, bounds.y, bounds.w, bounds.h);
    spilled.clear(); shoved.clear(); S.smears = []; S.dried = 0;
  }

  function init(element) {
    S.canvas = element;
    S.ctx = S.canvas.getContext('2d');
    resize();
    root.addEventListener('resize', resize);
  }

  // A copy for tools: nothing outside can move the camera.
  root.HadesRender = { init, draw, onEvent, blowKind, reset, resize, places, screen, route, colors: looks, get camera() { return { ...camera }; } };
})(this);
