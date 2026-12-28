// Fighters: which baked picture shows their state, their shadows and the marks at their feet.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    fallen, fallTime, moves, weapons, reactions, braced, Sprites, shields, sx, sy, shown, emerged, ease,
    K, spells, glow, hexRgb, looks, shape, orb, clamp, makeCanvas, look, Z, ellipsePath, mix, isBoss
  } = D;

  // ---- Fighters ----

  // Keep the extension chosen at contact for the rest of the blow. Action objects
  // belong to one bout, whereas their numeric ids repeat on rematch.
  const thrustLooks = new WeakMap();
  const grips = new WeakMap();
  // Round to quarter units for the cache. Aim the release at the nearest opponent
  // in the swing, then use the event's victim when the weapon actually lands.
  function strikeOffset(f, target) {
    return [target.x - f.x, target.y - f.y].map(v => Math.round(v * 4) / 4);
  }

  function aimStrike(duel, f, shape) {
    if (shape !== 'slam' && (!Sprites.cuts[f.weapon] || !['arc', 'hook'].includes(shape))) return;
    let nearest, limit = f.action.reach + .5;
    for (const o of duel.fighters) {
      if (o.team === f.team || o.dead) continue;
      const x = o.x - f.x, y = o.y - f.y;
      const distance = Math.hypot(x, y);
      if (distance < limit && x * Math.cos(f.facing) + y * Math.sin(f.facing) > 0) {
        nearest = o;
        limit = distance;
      }
    }
    if (nearest) return strikeOffset(f, nearest);
  }
  function thrustReach(duel, f, a) {
    if (thrustLooks.has(a)) return thrustLooks.get(a);
    const look = reachLook(duel, f, a, false, a.struck?.size ? duel.fighters[a.struck.values().next().value] : null);
    thrustLooks.set(a, look);
    return look;
  }
  // Only a rival in front can foul the point. Keep the current grip through small
  // changes in distance at a band edge, but pick the actual band as the blow lands.
  function reachLook(duel, f, a, preparing = false, struck = null) {
    let d = Infinity;
    for (const o of duel.fighters) {
      if (struck ? o !== struck : o.team === f.team || o.dead) continue;
      const x = o.x - f.x, y = o.y - f.y;
      if (struck || x * Math.cos(f.facing) + y * Math.sin(f.facing) > 0) d = Math.min(d, Math.hypot(x, y));
    }
    const q = (d - (struck ? 0 : Math.max(0, (a.lunge || 0) - (a.lunged || 0)))) / a.reach;
    const last = grips.get(f);
    const tip = preparing && last === 'thrust' ? .77 : .8;
    const shaft = preparing && last === 'thrust-jab' ? .58 : .55;
    const look = q >= tip ? 'thrust' : q >= shaft ? 'thrust-mid' : 'thrust-jab';
    grips.set(f, look);
    return look;
  }

  // Which baked animation and moment shows the fighter's current state.
  function animation(duel, f) {
    const fall = fallen.get(f.index);
    if (fall) return ['dead', fall.force ? 'felled' : null, fall.age / fallTime(f)];
    if (f.frozenUntil > duel.time) return ['idle', null, 0];
    if (f.stunnedUntil > duel.time) return ['stun', null, duel.time * 1.1];
    if (f.leap) return ['dash', null, .5];
    if (f.dash) return ['dash', f.dash.kind, 1 - (f.dash.until - duel.time) / moves[f.dash.kind].time];
    const a = f.action;
    if (a) {
      let shapeName = a.kind === 'bash' ? 'bash' : a.clip || a.shape;
      const long = (a.alt ? weapons[a.weapon].alt : weapons[a.weapon]).range === 'long';
      const stab = shapeName === 'thrust' && long;
      if (a.t < a.windup) {
        // The weapon is held up until its release, then comes down and arrives as the blow lands.
        const release = f.kit.monster ? 0 : Sprites.releaseTime(a.weapon, shapeName, a.windup), held = a.windup - release;
        if (a.t < held) return ['windup', stab ? reachLook(duel, f, a, true) : shapeName, a.t / held];
        return ['release', stab ? reachLook(duel, f, a) : shapeName, (a.t - held) / release];
      }
      if (stab) shapeName = thrustReach(duel, f, a);
      const swing = a.active + .06;
      if (a.t < a.windup + swing) {
        const trail = S.trails.find(t => t.action === a);
        const start = trail?.contact ?? a.windup;
        return ['active', shapeName, (a.t - start) / (a.windup + swing - start)];
      }
      return ['recover', shapeName, (a.t - a.windup - swing) / Math.max(.1, a.recover - .06)];
    }
    const age = duel.time - f.lastHurt;
    if (age < .16) {
      const hit = reactions.get(f);
      return ['hurt', hit?.time === f.lastHurt ? hit.direction : null, age / .16];
    }
    if (duel.time - (braced.get(f.index) ?? -9) < .16) return ['brace', null, 0];
    if (f.gait > .18) {
      // Match the baked facing so feet track travel even when strafing or backing up.
      const turn = Math.PI * 2 / Sprites.DIRECTIONS;
      const travel = Math.round(Math.atan2(f.vy, f.vx) / turn);
      const facing = Math.round(f.facing / turn);
      return ['run', ((travel - facing) % Sprites.DIRECTIONS + Sprites.DIRECTIONS) % Sprites.DIRECTIONS, f.stride / Sprites.strideLength];
    }
    return ['idle', null, duel.time * .8 + f.index * .37];
  }

  const specOf = (duel, f, rig) => {
    const { kit } = f;
    const info = shields[kit.shield];
    const held = !weapons[f.weapon].twoHanded && (kit.shield === 'codex' ? weapons[f.weapon].style !== 'ranged' : f.shieldHits > 0);
    const reserve = f.holding === 'reserve';
    return {
      team: f.team, kit: f.kitKey, monster: kit.monster, elite: kit.elite, rig, enemyLook: kit.enemyLook, appearance: kit.appearance, armor: kit.armor, weapon: f.weapon, spare: reserve ? kit.weapon : kit.reserve,
      weaponLook: reserve ? kit.reserveLook : kit.weaponLook, spareLook: reserve ? kit.weaponLook : kit.reserveLook,
      weaponTier: reserve ? kit.reserveTier : kit.weaponTier, spareTier: reserve ? kit.weaponTier : kit.reserveTier,
      shield: held ? kit.shield : null, cracks: held ? info.durability - f.shieldHits : 0,
      frozen: f.frozenUntil > duel.time && !f.dead
    };
  };

  function blit(sprite, x, y) {
    S.ctx.drawImage(sprite.image, sx(x) + sprite.x * S.unit, sy(y) + sprite.y * S.unit, sprite.w * S.unit, sprite.h * S.unit);
  }

  // The picture of a fighter this moment calls for, drawn as its body and as its shadow.
  function portrayal(duel, f, pose, rig, fighterSprite, blade) {
    const [anim, shapeName, progress] = pose
      ? [pose.anim, pose.shapes?.[f.index] ?? pose.shape ?? (['windup', 'active', 'recover'].includes(pose.anim) ? weapons[f.weapon].shape : null), pose.progress]
      : animation(duel, f);
    const fall = fallen.get(f.index);
    // A falling body keeps facing the blow that felled it, so it topples along it.
    // A whirlwind turns the whole body once round during the blow. A creature's howl stands still.
    const facing = fall ? Math.atan2(-fall.y, -fall.x) : f.facing + (shapeName === 'spin' && anim === 'active' && !f.kit.monster ? progress * Math.PI * 2 : 0);
    const spec = specOf(duel, f, rig);
    if (blade) spec.blade = true;
    if (!pose && anim === 'release') {
      const offset = aimStrike(duel, f, shapeName);
      if (offset) spec.strike = offset;
    }
    if (!pose && anim === 'active') {
      const trail = S.trails.find(t => t.action === f.action);
      if (trail?.strike) spec.strike = trail.strike;
    }
    const weapon = weapons[f.weapon];
    if (!pose && (anim === 'idle' || anim === 'run') && weapon.range === 'long' && weapon.shape === 'thrust') {
      const grip = reachLook(duel, f, { reach: weapon.reach }, true);
      if (grip !== 'thrust') spec.grip = grip;
    }
    // A baked set has no pictures of the release: it holds the end of its windup until the blow.
    return fighterSprite?.(f, facing, anim === 'release' ? 'windup' : anim, shapeName, anim === 'release' ? 1 : progress)
      ?? Sprites.get(spec, facing, anim, shapeName, progress);
  }

  // The flash of an impact, and a victim nearer the camera, would hide the head that lands. For the
  // first moments of a hit that spot is painted again over both. A swinger farther off than the
  // victim has only the weapon put there, brightened so that steel reads against armor. A nearer one
  // is painted whole, so their own body still covers what it did.
  const BITE = .06, HEAD = .45, GLINT = .4;
  function drawBites(duel) {
    for (const t of S.trails) {
      const f = duel.fighters[t.who];
      if (!t.strike || f.action !== t.action || t.action.t - t.contact >= BITE) continue;
      const behind = f.y < duel.fighters[t.victim].y;
      leaning(duel, f, () => {
        const [x, y, z] = t.path.contact;
        const picture = portrayal(duel, f, undefined, undefined, undefined, behind);
        S.ctx.save();
        S.ctx.beginPath();
        S.ctx.arc(sx(f.x + x), sy(f.y + y, z), S.unit * HEAD, 0, Math.PI * 2);
        S.ctx.clip();
        blit(picture, f.x, f.y);
        if (behind) {
          S.ctx.globalCompositeOperation = 'lighter';
          S.ctx.globalAlpha = GLINT;
          blit(picture, f.x, f.y);
        }
        S.ctx.restore();
      });
    }
  }

  // ---- Recoil ----
  // Most blows land on someone who is swinging or staggered, and those poses go on as if nothing had
  // happened. So the whole picture gives way along the blow: the feet stay planted, everything above
  // them is thrown over by its height, and it comes back up.

  // How far a struck body leans this moment, in arena units along the floor for each unit of height,
  // and how much it sinks. Null when it stands as its pose has it.
  function recoil(duel, f) {
    // Pictures that show the blow themselves (the showcase's) are never bent.
    if (shown[f.index]?.unbent) return null;
    if (f.dead) return felling(f, fallen.get(f.index));
    const hit = reactions.get(f);
    if (!hit?.force || f.dash || f.leap || f.frozenUntil > duel.time) return null;
    const age = duel.time - hit.time, life = .18 + .17 * hit.force;
    if (age >= life) return null;
    // Well over in the first frame, which a hit-stop holds, then all the way, then back up.
    const t = age / life, push = t < .2 ? .75 + t * 1.25 : 1 - ease((t - .2) / .8);
    // Big creatures give less, bosses hardly at all. The hurt pose already bends on its own.
    const yields = (isBoss(f) ? .4 : 1) / (f.size ?? 1) * (animation(duel, f)[0] === 'hurt' ? .5 : 1);
    const lean = .3 * hit.force * push * yields;
    return { x: hit.x * lean, y: hit.y * lean, sink: lean * .2 };
  }

  // The killing blow throws the body all the way at once, and the fall takes over from there. A
  // creature's own fall starts upright, so it leans twice as far.
  function felling(f, fall) {
    if (!fall?.force) return null;
    const lean = (f.kit.monster ? .3 : .15) * fall.force * (1 - ease(clamp(fall.age / fallTime(f) / .75, 0, 1))) * (isBoss(f) ? .4 : 1) / (f.size ?? 1);
    return { x: fall.x * lean, y: fall.y * lean, sink: lean * .2 };
  }

  // Draws something that belongs to f's body, thrown over f's feet by the blow of the moment, if any.
  function leaning(duel, f, draw) {
    const lean = recoil(duel, f);
    if (!lean) return draw();
    S.ctx.save();
    S.ctx.translate(sx(f.x), sy(f.y));
    // Falling away from the camera only half counts, or the body would grow instead of tipping back.
    const tall = 1 - lean.y * (lean.y < 0 ? .5 : 1) * K / Z - lean.sink;
    S.ctx.transform(1, 0, -lean.x / Z, tall, 0, 0);
    S.ctx.translate(-sx(f.x), -sy(f.y));
    draw();
    S.ctx.restore();
  }

  function drawFighter(duel, f, pose, rig, fighterSprite) {
    const draw = () => drawStanding(duel, f, pose, rig, fighterSprite);
    if (pose) draw();
    else leaning(duel, f, draw);
  }

  function drawStanding(duel, f, pose, rig, fighterSprite) {
    const sprite = portrayal(duel, f, pose, rig, fighterSprite);
    shown[f.index] = sprite;
    const up = emerged(duel, f);
    if (up < 1) {
      // The mark comes first; then the creature bursts up out of it.
      if (up < .35) return;
      const grow = ease((up - .35) / .65);
      S.ctx.save();
      S.ctx.translate(sx(f.x), sy(f.y));
      S.ctx.scale(1.25 - grow * .25, grow * (1 + Math.sin(grow * Math.PI) * .25));
      S.ctx.translate(-sx(f.x), -sy(f.y));
      blit(sprite, f.x, f.y);
      S.ctx.restore();
      return;
    }
    // A leaping body is lifted off the floor in an arc; its landing mark stays below.
    const air = leapAir(f);
    blit(sprite, f.x, f.y - air * 2.6 / K);
    if (f.fearUntil > duel.time && !f.dead) {
      // Scared: washed pale.
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      S.ctx.globalAlpha = .38;
      blit(sprite, f.x, f.y);
      S.ctx.restore();
    }
    // The flash of a killing blow is over sooner, as slow motion draws it out.
    const fall = fallen.get(f.index);
    const hurt = !f.dead ? 1 - (duel.time - f.lastHurt) / .13 : fall?.force ? 1 - fall.age / .07 : 0;
    if (hurt > 0) {
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      S.ctx.globalAlpha = hurt * .6;
      blit(sprite, f.x, f.y);
      S.ctx.restore();
    }
    const a = f.action;
    if (a && a.t < a.windup && (a.shape === 'bolt' || a.shape === 'nova' || a.shape === 'self')) {
      const spell = spells[a.spellKey];
      const t = a.t / a.windup;
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      glow(sx(f.x + Math.cos(f.facing) * .6), sy(f.y + Math.sin(f.facing) * .6, 1.3), S.unit * (.3 + t * .8),
        spell ? hexRgb(spell.color) : looks[f.team].glow, .3 + t * .55);
      S.ctx.restore();
    }
    const iced = f.frozenUntil > duel.time && !f.dead, { sparks } = S.stage ?? {};
    // A page's stage may have ice of its own.
    if (iced && sparks?.ice) sparks.ice(S.ctx, f, duel.time - f.frozenAt, sx, sy, S.unit);
    else if (iced) {
      S.ctx.save();
      S.ctx.globalAlpha = .6;
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4, r = .5 + (i % 3) * .12, tall = .45 + (i % 4) * .22;
        const bx = f.x + Math.cos(angle) * r, by = f.y + Math.sin(angle) * r;
        shape([[bx - .14, by, 0], [bx, by, tall], [bx + .14, by, 0]], '#c5ecff');
      }
      S.ctx.restore();
    }
    if (f.stunnedUntil > duel.time && !f.dead && !(iced && sparks)) {
      for (let i = 0; i < 3; i++) {
        const angle = S.clock * 4 + i * 2.1;
        orb([f.x + Math.cos(angle) * .45, f.y + Math.sin(angle) * .28, 3], .09, '#ffe36e');
      }
    }
    if (f.ward > 0 && !f.dead && f.blessings?.ward && f.wardColor === f.blessings.ward.color) D.ashWard(f);
    else if (f.ward > 0 && !f.dead) {
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      S.ctx.strokeStyle = f.wardColor;
      S.ctx.globalAlpha = .55 + Math.sin(S.clock * 6) * .2;
      S.ctx.lineWidth = 3;
      S.ctx.beginPath();
      S.ctx.ellipse(sx(f.x), sy(f.y, 1.05), S.unit * .95, S.unit * 1.2, 0, 0, Math.PI * 2);
      S.ctx.stroke();
      glow(sx(f.x), sy(f.y, 1.05), S.unit * 1.3, hexRgb(f.wardColor), .22);
      S.ctx.restore();
    }
  }

  // ---- Shadows ----
  // Where each theme's light throws a shadow: the way it falls on the floor (radians, 0 is to the
  // right, a quarter turn is toward the camera), its length against the body's height, and its darkness.
  // The key light of the sprites comes from the upper left, so every shadow falls to the right.
  const sunlight = {
    temple: { angle: .7, length: .82, strength: .54 }, // cold shafts through the broken roof
    forge: { angle: .9, length: .9, strength: .58 }, // the glow along the far side, low and hard
    garden: { angle: .55, length: 1.05, strength: .36 } // a late sun: long and soft
  };

  // How high a leaping body is, from 0 on the floor to 1 at the top of its arc.
  const leapAir = f => f.leap ? Math.sin(Math.PI * clamp((f.action.t - f.action.windup + f.action.cast.air) / f.action.cast.air, 0, 1)) : 0;

  // A quarter-size, softened dark copy of each sprite. It goes when its sprite leaves the cache. A `live` picture is another
  // one in every frame, so its copy is made again each time, on the same canvas.
  const castArt = new WeakMap();
  let shared;
  // An empty canvas of that size for a live picture. Only a new size costs the browser a new one.
  function wiped(canvas, width, height) {
    if (canvas?.width === width && canvas.height === height) canvas.getContext('2d').clearRect(0, 0, width, height);
    else canvas = Object.assign(canvas ?? makeCanvas(width, height), { width, height });
    return canvas;
  }
  const halves = new WeakMap();
  function castCopy(sprite) {
    let copy = castArt.get(sprite);
    if (copy && !sprite.live) return copy;
    const { width: wide, height: tall } = sprite.image;
    let halved;
    // Halved first, so shrinking to a quarter doesn't skip pixels.
    if (sprite.live) {
      halved = wiped(halves.get(sprite), Math.ceil(wide / 2), Math.ceil(tall / 2));
      halves.set(sprite, halved);
    } else {
      halved = shared ||= makeCanvas(1, 1);
      halved.width = Math.ceil(wide / 2);
      halved.height = Math.ceil(tall / 2);
    }
    halved.getContext('2d').drawImage(sprite.image, 0, 0, halved.width, halved.height);
    // Four copies a pixel apart, a quarter strength each, soften the edge. One pixel of margin all round.
    const w = Math.ceil(wide / 4), h = Math.ceil(tall / 4);
    copy = sprite.live ? wiped(copy, w + 2, h + 2) : makeCanvas(w + 2, h + 2);
    const g = copy.getContext('2d');
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = .25;
    for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) g.drawImage(halved, x, y, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#02060c';
    g.fillRect(0, 0, copy.width, copy.height);
    castArt.set(sprite, copy);
    return copy;
  }

  // The fighter's own silhouette laid over the floor, away from the light. A page's own picture of someone thrown off his
  // feet says how high he is (`air`), so that his shadow stays down.
  function castShadow(f, sprite, lean) {
    const light = sunlight[look()] || sunlight.temple;
    // A body thrown over by a blow takes its shadow with it.
    const dx = Math.cos(light.angle) * light.length + (lean?.x ?? 0), dy = Math.sin(light.angle) * light.length + (lean?.y ?? 0);
    const copy = castCopy(sprite);
    const px = sprite.w / (copy.width - 2), py = sprite.h / (copy.height - 2);
    // c and d say where a point one unit up the picture lands: a standing body shears down and away, a
    // lying one is only nudged off itself. x and y move the whole shadow, in arena units.
    const lay = (alpha, c, d, x, y) => {
      S.ctx.save();
      S.ctx.globalAlpha = alpha;
      S.ctx.translate(sx(f.x + x), sy(f.y + y));
      S.ctx.transform(1, 0, c, d, 0, 0);
      S.ctx.drawImage(copy, (sprite.x - px) * S.unit, (sprite.y + (sprite.air ?? 0) - py) * S.unit, (sprite.w + 2 * px) * S.unit, (sprite.h + 2 * py) * S.unit);
      S.ctx.restore();
    };
    const fall = fallen.get(f.index);
    const down = fall ? ease(Math.min(1, fall.age / fallTime(f))) : 0;
    // A leaper's shadow slides away from the light as it rises, and pales. It slides less than the
    // height would give, to stay near enough to read as the leaper's own.
    const air = leapAir(f), lift = air * 2.6 / Z * .6;
    if (down < 1) lay(light.strength * (1 - .35 * air) * (1 - down), -dx / Z, -dy * K / Z, dx * lift, dy * lift);
    if (down > 0) lay(light.strength * down, 0, 1, dx * .3, dy * .3);
  }

  // Every shadow goes down before any body, and before the floor's warnings, so it lies on neither.
  // A creature climbing out of the floor has none until it stands.
  function castShadows(duel, poseOf, rigs, fighterSprite) {
    S.ctx.save();
    ellipsePath(S.ctx, 0, 0, sx(S.arena.a + .63), sy(S.arena.b + .63));
    S.ctx.clip();
    for (const f of duel.fighters) {
      if (emerged(duel, f) >= 1) castShadow(f, portrayal(duel, f, poseOf(f), rigs?.[f.index], fighterSprite), poseOf(f) ? null : recoil(duel, f));
    }
    S.ctx.restore();
  }

  // The dark right under the feet: a soft oval, painted once.
  let contactArt;
  function contactStamp() {
    if (contactArt) return contactArt;
    contactArt = makeCanvas(64, 64);
    const g = contactArt.getContext('2d');
    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, 'rgba(0,9,15,.6)');
    soft.addColorStop(.55, 'rgba(0,9,15,.42)');
    soft.addColorStop(1, 'rgba(0,9,15,0)');
    g.fillStyle = soft;
    g.fillRect(0, 0, 64, 64);
    return contactArt;
  }

  function footing(f, duel) {
    const rgb = looks[f.team].glow;
    const size = f.size ?? 1;
    // A falling body takes its shadow with it: the oval slides from the feet to the middle of the
    // body and stretches along the fall. A creature folds where it stood, so its shadow barely moves.
    const fall = fallen.get(f.index);
    const down = fall ? ease(Math.min(1, fall.age / fallTime(f))) : 0;
    const [out, long, wide] = f.kit.monster ? [.3, 1.2, .8] : [1.1, 1.6, .6];
    // Smaller and fainter under a leaper.
    const air = leapAir(f), near = 1 - .35 * air;
    S.ctx.save();
    S.ctx.translate(sx(f.x + (fall?.x ?? 0) * out * down * size), sy(f.y + (fall?.y ?? 0) * out * down * size));
    // Turned on the floor first, then foreshortened with it.
    S.ctx.scale(1, K);
    if (fall) S.ctx.rotate(Math.atan2(fall.y, fall.x));
    const rx = S.unit * mix(.6, long, down) * size * near, ry = S.unit * mix(.6, wide, down) * size * near;
    S.ctx.globalAlpha = 1 - .4 * air;
    if (emerged(duel, f) >= 1) S.ctx.drawImage(contactStamp(), -rx, -ry, rx * 2, ry * 2);
    S.ctx.restore();
    if (f.dead) return;
    // Creatures wear no team ring: only the champion does, so they stand out in a crowd.
    if (f.kit.monster) {
      const up = emerged(duel, f);
      if (up >= 1) return;
      S.ctx.save();
      S.ctx.globalCompositeOperation = 'lighter';
      glow(sx(f.x), sy(f.y), S.unit * 1.5 * size, '150,255,210', .7 * (1 - up));
      S.ctx.strokeStyle = '#a9ffdc';
      S.ctx.lineWidth = Math.max(2, S.unit * .09);
      for (const r of [.9, .9 * (1 - up)]) {
        S.ctx.beginPath();
        S.ctx.ellipse(sx(f.x), sy(f.y), S.unit * r * size, S.unit * r * size * K, 0, 0, Math.PI * 2);
        S.ctx.stroke();
      }
      S.ctx.restore();
      return;
    }
    S.ctx.strokeStyle = `rgba(${rgb},.95)`;
    S.ctx.lineWidth = 2.5;
    S.ctx.beginPath();
    S.ctx.ellipse(sx(f.x), sy(f.y), S.unit * .7, S.unit * .7 * K, 0, 0, Math.PI * 2);
    S.ctx.stroke();
    // The wedge shows which way the fighter faces.
    paintWedge(f, rgb);
  }

  function paintWedge(f, rgb) {
    const at = (angle, r) => [f.x + Math.cos(angle) * r, f.y + Math.sin(angle) * r];
    D.groundPath([at(f.facing, 1.05), at(f.facing + .3, .72), at(f.facing - .3, .72)]);
    S.ctx.fillStyle = `rgba(${rgb},.95)`;
    S.ctx.fill();
  }

  Object.assign(D, { specOf, blit, drawFighter, castShadows, footing, recoil, leaning, strikeOffset, drawBites });
})(this);
