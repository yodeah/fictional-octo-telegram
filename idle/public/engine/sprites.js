// Sprite baking, the way Hades does it: each pose is built once from a rig, painted with flat color,
// heavy shadow shapes, rim light and an ink outline, and kept as a 2D image. In a bout a fighter is
// a single drawImage. Frames are baked the first time they are needed and the least recent are dropped.
// The painting is in the sprites-*.js files, which load before this one in this order:
// kit, effects, shots, poses, limbs, gear, weapons, rig, shields, heads, hats, armor, body.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    add, weaponLength, newVarro, handBow, sub, BRACE, atRest, bowAxes, K, Z, poly, disc, taper, fused, stroke,
    shine, bend, mix, ease, lerp, ink, DIRECTIONS, rig, fit, work, isChampion, championFigure, figure, looks,
    crescent, unshade, mask, solid, s, makeCanvas, paint, addLights, weapons, hasFinish, cuts, CUT_HIT,
    strideLength, releaseTime, contacts, weapon
  } = Painter;

  const LIMIT = 1400;     // cached frames
  // Champions get extra in-between frames for smoother motion.
  const extraFrames = { idle: 2, windup: 2, active: 2, recover: 2, stun: 2, dead: 2, dash: 4 };
  const frames = { idle: 4, run: 32, dash: 9, windup: 4, release: 5, active: 3, recover: 3, hurt: 6, brace: 1, stun: 6, dead: 6 };

  const cache = new Map();
  let sized = false;
  let baked = 0, bakeTime = 0;

  // ---- Baking ----

  function bounds(spec, r) {
    const { j } = r;
    const points = [j.footL, j.footR, j.head, j.handL, j.handR, j.shoulderL, j.shoulderR, j.waist,
      add(j.weaponOrigin, j.aim.map(v => v * weaponLength[spec.weapon])), add(j.weaponOrigin, j.aim.map(v => v * -.9)),
      r.P(-.55 - r.p.sway * 1.15, 0, .1), r.P(-.5 - r.p.sway, .5, .1), r.P(-.5 - r.p.sway, -.5, .1),
      r.P(.45, .55, .05), r.P(.45, -.55, .05), r.P(-.4, .55, 1.5), r.P(-.4, -.55, 1.5), add(r.j.head, [0, 0, .75])];
    if (newVarro(spec)) points.push(add(j.head, r.vector(-.9 - r.p.sway * .22, 0, .25)));
    if (spec.weapon === 'sling') for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) points.push(add(j.handR, [x * .75, y * .75, .1]));
    if (handBow(spec.weapon)) {
      // A string hand that has left the bow (stringHand) takes none of it along.
      const grip = sub(add(j.handR, j.aim.map(v => v * (r.p.draw ?? BRACE))), r.p.charge?.flung ?? [0, 0, 0]), { U } = atRest(r.p, () => bowAxes(j.aim, j.side));
      const half = spec.weapon === 'longbow' ? 1.13 * Math.hypot(...j.aim) : .95;
      points.push(add(grip, U.map(v => v * half)), add(grip, U.map(v => -v * half)));
    }
    let left = 0, right = 0, top = 0, bottom = 0;
    for (const v of points) {
      const x = v[0], y = v[1] * K - v[2] * Z;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const pad = .72;
    return { left: left - pad, right: right + pad, top: top - pad, bottom: bottom + pad };
  }

  function boxOf(points, pad = .4) {
    let left = 0, right = 0, top = 0, bottom = 0;
    for (const v of points) {
      const x = v[0], y = v[1] * K - v[2] * Z;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { left: left - pad, right: right + pad, top: top - pad, bottom: bottom + pad };
  }

  // Creatures with their own bodies (engine/monsters.js).
  const monsters = {};
  const brushes = { poly, disc, taper, fused, stroke, shine, bend, mix, ease, add, lerp, ink, K, Z };

  function bake(spec, direction, anim, shape, t) {
    const start = performance.now();
    const facing = direction / DIRECTIONS * Math.PI * 2;
    const art = monsters[spec.monster]?.(facing, anim, t, spec.elite, shape);
    const r = art || rig(spec, facing, anim, shape, t);
    PS.lying = !art && r.p.fall > .5;
    // The pose, for loose cloth that moves with it.
    if (!art) Object.assign(r, { anim, t });
    const box = art ? boxOf(art.points, art.pad) : bounds(spec, r);
    const w = Math.ceil((box.right - box.left) * PS.res), h = Math.ceil((box.bottom - box.top) * PS.res);
    PS.ox = -box.left * PS.res;
    PS.oy = -box.top * PS.res;
    fit(work, PS.g, w, h);
    PS.keptAny = false;
    PS.lights = [];
    PS.late = [];
    const fineInk = isChampion(spec.kit) && !spec.enemyLook;
    PS.lw = fineInk ? .02 : .028;
    PS.fw = fineInk ? .046 : .06;
    if (art) art.draw();
    else if (spec.blade) weapon(spec.weapon, r.j.weaponOrigin, r.j.aim, r.j.side, looks[spec.team], undefined, spec.weaponTier, spec.weaponLook);
    else (fineInk ? championFigure : figure)(spec, facing, r);

    // Heavy shadow on the side away from the key light, then a hot rim on the lit side.
    const look = { ...looks[spec.team], ...art?.look };
    const d = Math.max(2, Math.round(PS.res * .085));
    PS.g.globalCompositeOperation = 'source-atop';
    crescent(w, h, -d, -d, 'rgba(18,4,38,.55)');
    unshade(1);
    PS.g.drawImage(mask, 0, 0);
    const down = PS.g.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, 'rgba(255,240,210,.10)');
    down.addColorStop(.5, 'rgba(0,0,0,0)');
    down.addColorStop(1, 'rgba(10,30,60,.45)');
    PS.g.fillStyle = down;
    PS.g.fillRect(0, 0, w, h);
    const rim = Math.max(1.5, PS.res * .034);
    crescent(w, h, rim, rim, look.rim);
    unshade(.55);
    PS.g.drawImage(mask, 0, 0);
    if (spec.frozen) {
      PS.g.fillStyle = 'rgba(165,225,255,.62)';
      PS.g.fillRect(0, 0, w, h);
      crescent(w, h, rim * 2, rim * 2, '#ffffff');
      PS.g.drawImage(mask, 0, 0);
    }
    PS.g.globalCompositeOperation = 'source-over';

    // Ink outline: the silhouette stamped around itself, under the painting.
    fit(solid, s, w, h);
    s.drawImage(work, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = ink;
    s.fillRect(0, 0, w, h);
    // A creature's glows may reach past its body, so its picture grows to hold them.
    let left = 0, top = 0, right = w, bottom = h;
    if (art) for (const [x, y, r] of PS.lights) {
      left = Math.min(left, Math.floor(x - r)); right = Math.max(right, Math.ceil(x + r));
      top = Math.min(top, Math.floor(y - r)); bottom = Math.max(bottom, Math.ceil(y + r));
    }
    const image = makeCanvas();
    image.width = right - left;
    image.height = bottom - top;
    const out = image.getContext('2d');
    out.translate(-left, -top);
    const thick = Math.max(1.6, PS.res * (fineInk ? .03 : .036));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      out.drawImage(solid, Math.cos(a) * thick, Math.sin(a) * thick);
    }
    out.drawImage(work, 0, 0);
    if (PS.late.length) {
      PS.g = out;
      for (const draw of PS.late) draw();
      PS.g = paint;
    }
    addLights(out);
    baked++;
    bakeTime += performance.now() - start;
    // Where a fighter's head is painted, from its feet in picture units: its health bar hangs over it.
    const head = art ? null : [r.j.head[0], r.j.head[1] * K - r.j.head[2] * Z];
    return { image, x: box.left + left / PS.res, y: box.top + top / PS.res, w: image.width / PS.res, h: image.height / PS.res, head };
  }

  const SPELL_POSES = ['howl', 'fire', 'slag', 'stoke', 'chain', 'light', 'judge', 'gaze'];
  // spec: { team, kit, rig?, armor, weapon, spare, shield, cracks, frozen }, or { monster, elite?, frozen } for a creature.
  function get(spec, facing, anim, shape, progress) {
    if (spec.shield && weapons[spec.weapon]?.twoHanded) spec = { ...spec, shield: null, cracks: 0 };
    // A creature has no gear, and its feet do not strafe, so it needs far fewer frames than a fighter.
    // Its only shapes of its own are a boss's spells.
    if (spec.monster) { spec = { team: 1, monster: spec.monster, elite: spec.elite, frozen: spec.frozen }; shape = SPELL_POSES.includes(shape) ? shape : null; }
    const direction = ((Math.round(facing / (Math.PI * 2) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    // A man struck down mostly falls in slow motion, where a few pictures would show as steps.
    const count = shape === 'felled' ? 16 : spec.monster && anim === 'run' ? 10 : frames[anim] + (isChampion(spec.kit) ? extraFrames[anim] || 0 : 0);
    const looping = anim === 'idle' || anim === 'run' || anim === 'stun';
    const frame = looping ? Math.floor(((progress % 1) + 1) % 1 * count) % count
      : Math.min(count - 1, Math.max(0, Math.round(progress * (count - 1))));
    const t = looping ? frame / count : count > 1 ? frame / (count - 1) : 0;
    const key = [spec.monster || '', spec.elite ? 1 : 0, spec.team, spec.kit, spec.enemyLook, spec.weaponLook, spec.spareLook, newVarro(spec) ? 1 : 0, spec.armor, spec.weapon, spec.spare, spec.shield || '-', spec.cracks, spec.frozen ? 1 : 0,
      hasFinish(spec.weapon) && spec.weaponTier >= 4, hasFinish(spec.spare) && spec.spareTier >= 4,
      spec.appearance ? JSON.stringify(spec.appearance) : '', direction, anim, shape || '-', spec.grip, spec.strike, spec.blade ? 1 : 0, frame].join('|');
    let sprite = cache.get(key);
    if (sprite) {
      // Re-insert so the least recently used frame is always first.
      cache.delete(key);
    } else {
      sprite = bake(spec, direction, anim, shape, t);
      if (cache.size >= LIMIT) cache.delete(cache.keys().next().value);
    }
    cache.set(key, sprite);
    return sprite;
  }

  // The way a cutting blade travels, for the trail behind it: [mid-blade, point] offsets from the
  // fighter's feet, with eight steps into contact from the windup and eight more to the end.
  // `hit` is how far along the blow lands. Null for anything without a blade or striking head.
  const paths = new Map();
  function cutPath(spec, facing, shape) {
    if (spec.monster || (shape !== 'slam' && (!cuts[spec.weapon] || shape !== 'arc' && shape !== 'hook'))) return null;
    const direction = ((Math.round(facing / (Math.PI * 2) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    const key = [spec.kit, spec.weapon, spec.shield ? 1 : 0, direction, shape, spec.strike].join('|');
    let path = paths.get(key);
    if (!path) {
      const length = weaponLength[spec.weapon], points = [];
      const hit = shape === 'slam' ? contacts.slam : CUT_HIT;
      for (let i = 0; i <= 16; i++) {
        // Put the actual contact frame in the middle, even for a late, steep slam.
        const at = i <= 8 ? hit * i / 8 : mix(hit, 1, (i - 8) / 8);
        const { j } = rig(spec, direction / DIRECTIONS * Math.PI * 2, 'sweep', shape, at);
        points.push([length * .45, Painter.edgeLength(spec.weapon)].map(k => add(j.handR, j.aim.map(v => v * k))));
      }
      if (paths.size >= LIMIT) paths.delete(paths.keys().next().value);
      paths.set(key, path = { points, hit: .5, contact: points[8][1] });
    }
    return path;
  }

  // Bakes a creature's common frames ahead of its fight, a few at a time. Returns a function that
  // works for about ms milliseconds and answers whether there is more to do. Before the arena has set
  // its resolution there is nothing useful to bake.
  function warm(creatures) {
    const todo = [];
    if (sized) for (const spec of creatures) for (const [anim, count] of [['run', 10], ['idle', frames.idle], ['windup', frames.windup], ['active', frames.active]]) {
      const loop = anim === 'idle' || anim === 'run';
      for (let d = 0; d < 8; d++) for (let i = 0; i < count; i++) todo.push([spec, d * Math.PI / 4, anim, loop ? i / count : i / (count - 1)]);
    }
    return ms => {
      const until = performance.now() + ms;
      while (todo.length && performance.now() < until) {
        const [spec, facing, anim, progress] = todo.shift();
        get({ ...spec, frozen: false }, facing, anim, null, progress);
      }
      return todo.length > 0;
    };
  }

  function setResolution(pixelsPerUnit) {
    sized = true;
    const next = Math.max(40, Math.min(100, Math.round(pixelsPerUnit)));
    if (next === PS.res) return;
    PS.res = next;
    cache.clear();
  }

  const stats = () => ({ cached: cache.size, baked, averageMs: baked ? bakeTime / baked : 0 });

  root.HadesSprites = { monsters, brushes, get, rig, cutPath, cuts, weaponLength, warm, setResolution, stats, releaseTime, looks, frames, DIRECTIONS, strideLength };
})(this);
