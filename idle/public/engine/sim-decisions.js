// What a fighter chooses to do: evading, steering, attacking and second attacks.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const hazards = node ? require('./sim-hazards.js') : root.HadesSimHazards;
  const actions = node ? require('./sim-actions.js') : root.HadesSimActions;
  const { weapons, spells, moves } = D;
  const {
    radius, clamp, unit, angleDiff, styleOf, emit, enemiesOf, alliesOf, blockingAlly, ownerTeam, dist, readChance,
    shieldUp, defense, stanceLimit, spine, approach, lineOfSight, pathClear, constrain, COUNTER, duelists
  } = core;
  const { tryCast, BLINK_NEAR, blink } = hazards;
  const {
    startDash, supportScore, spellCost, swapWeapon, startAttack, kickMove, startKick, cornered, covers
  } = actions;

  // How good a spot is to flee to: far from the rival, not pinned against the wall.
  function escapeScore(arena, x, y, rival) {
    const spot = { x, y };
    constrain(arena, spot);
    const edge = Math.hypot(spot.x / arena.a, spot.y / arena.b);
    return Math.hypot(spot.x - rival.x, spot.y - rival.y) - Math.max(0, edge - .62) * 7
      - Math.hypot(spot.x - x, spot.y - y) * .8;
  }

  // sightline counts against a spot the rival can't be shot at from.
  function bestHeading(duel, f, rival, reach, sightline = 0) {
    let best = 0, bestScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const angle = i / 16 * Math.PI * 2, x = f.x + Math.cos(angle) * reach, y = f.y + Math.sin(angle) * reach;
      const score = escapeScore(duel.arena, x, y, rival) + duel.random() * .8
        - (sightline && !lineOfSight(duel.arena, { x, y }, rival, .5) ? sightline : 0);
      if (score > bestScore) { bestScore = score; best = angle; }
    }
    return best;
  }

  // Something about to hit this fighter, identified so each threat is judged only once.
  function threatTo(duel, f) {
    for (const foe of enemiesOf(duel, f)) {
      const a = foe.action;
      if (!foe.dead && a && !a.hit && a.t < a.windup && a.windup - a.t < .24 && a.shape !== 'bolt' && a.shape !== 'self' && covers(foe, a, f, radius * f.size + .15)) {
        return { id: a.id, angle: Math.atan2(f.y - foe.y, f.x - foe.x), weight: weapons[a.weapon].heavy ? 1.5 : 1, foe, shape: a.shape };
      }
    }
    for (const p of duel.projectiles) {
      if (ownerTeam(duel, p) === f.team) continue;
      const dx = f.x - p.x, dy = f.y - p.y, speed = Math.hypot(p.vx, p.vy);
      const along = (dx * p.vx + dy * p.vy) / speed;
      if (along > 0 && along / speed < .32 && Math.abs(dx * p.vy - dy * p.vx) / speed < .8) {
        return { id: p.id, angle: Math.atan2(p.vy, p.vx), weight: spells[p.spellKey]?.freeze ? 1.6 : 1, foe: duel.fighters[p.owner], shot: true };
      }
    }
    return null;
  }

  const sightline = (f, rival) => styleOf(f) !== 'melee' && duelists(f, rival) ? COUNTER.sightline : 0;

  // Where a blade stands from its rival. A long weapon wants its tip on them, a short one wants to be
  // inside; a lunging thrust stands off by its step, so the step brings the tip to the same distance.
  const standoff = weapon => (weapon.lunge || 0) + (weapon.shape === 'slam' ? weapon.reach : weapon.reach * (weapon.range === 'long' ? .88 : weapon.range === 'short' ? .7 : .78));

  // The heading that carries a dash round a swinging foe and out on their flank, at striking distance,
  // where it flows into a Dash-strike. The other side is taken when a wall or stone is in the way.
  function flankAngle(duel, f, foe, side, distance) {
    const d = dist(f, foe), want = standoff(weapons[f.weapon]);
    const turn = Math.acos(clamp((d * d + want * want - distance * distance) / Math.max(2 * d * want, 1e-9), -1, 1));
    const from = Math.atan2(f.y - foe.y, f.x - foe.x);
    const spot = s => ({ x: foe.x + Math.cos(from + turn * s) * want, y: foe.y + Math.sin(from + turn * s) * want });
    const to = constrain(duel.arena, spot(side), radius * f.size) ? spot(-side) : spot(side);
    return Math.atan2(to.y - f.y, to.x - f.x);
  }

  // A blade slips round a blade's swing, or past a shot and on toward the shooter, instead of leaping
  // away. A sweep that hits all round is still leapt clear of.
  function evadeAngle(duel, f, rival, threat, side) {
    const move = moves[f.move];
    if (f.move !== 'dash') return bestHeading(duel, f, rival, move.distance, sightline(f, rival));
    if (duelists(f, threat.foe)) {
      if (threat.shot) return threat.angle + Math.PI + side * COUNTER.forward;
      if (threat.shape !== 'spin' && threat.shape !== 'nova') return flankAngle(duel, f, threat.foe, side, move.distance);
    }
    return threat.angle + side * Math.PI / 2;
  }

  function tryEvade(duel, f, rival) {
    if (f.training && f.maxCharges === 0 || f.openUntil > duel.time) return false;
    const threat = threatTo(duel, f);
    if (!threat || f.threatSeen === threat.id) return false;
    f.threatSeen = threat.id;
    const nerve = (f.kit.champion ? .5 : f.move === 'dash' ? .3 : .34) * threat.weight;
    if (duel.random() > nerve || f.charges < 1) return false;
    const side = duel.random() < .5 ? 1 : -1;
    if (!startDash(duel, f, evadeAngle(duel, f, rival, threat, side), 'evade')) return false;
    if (duelists(f, threat.foe)) {
      threat.foe.openUntil = duel.time + COUNTER.open;
      if (styleOf(f) !== 'melee') f.counterDrawUntil = duel.time + moves[f.move].time + COUNTER.window;
    }
    return true;
  }

  // Heading toward the rival that goes around whichever obstacle is in the way. Along a wall it
  // slides toward one end, then rounds it.
  function route(arena, f, rival) {
    const dx = rival.x - f.x, dy = rival.y - f.y;
    let nearest = null, nearestT = 2;
    for (const o of arena.obstacles) {
      const { gap, t } = approach(o, f, rival);
      if (t < nearestT && gap < o.r + radius * f.size + .1) { nearest = o; nearestT = t; }
    }
    if (!nearest) { f.detour = 0; return unit(dx, dy); }
    const centre = spine(nearest, f.x, f.y);
    // Pick a side once and keep it until the way is clear, so the walker never dithers. Round a wall
    // by its nearer end.
    if (!f.detour && nearest.x2 !== undefined) {
      const ex = nearest.x2 - nearest.x, ey = nearest.y2 - nearest.y;
      // Where the line to the rival crosses the wall, from its middle: positive toward (x2, y2).
      const mid = { x: (nearest.x + nearest.x2) / 2, y: (nearest.y + nearest.y2) / 2 };
      const along = ((f.x - mid.x) * dy - (f.y - mid.y) * dx) / (ex * dy - ey * dx || 1);
      // Turning the way out from the wall by detour * .9 moves along it by detour * (out x wall).
      const ax = f.x - centre.x, ay = f.y - centre.y;
      f.detour = Math.sign((ax * ey - ay * ex) * (along > 0 ? 1 : -1)) || f.strafe;
    }
    f.detour ||= Math.sign(dx * (centre.y - f.y) - dy * (centre.x - f.x)) || f.strafe;
    const away = Math.atan2(f.y - centre.y, f.x - centre.x);
    const around = away + f.detour * .9;
    const reach = nearest.r + radius * f.size + .35;
    return unit(centre.x + Math.cos(around) * reach - f.x, centre.y + Math.sin(around) * reach - f.y);
  }

  // A fighter reads only some shots, decided once per shot: READ_SHOT of them for a rated fighter (an
  // RPG build, whose hit roll already turns a poor shot into a glance), READ_UNRATED in the Fight Sim.
  const reads = (duel, f, key) => {
    f.read ||= {};
    if (f.read.key !== key) f.read = { key, yes: duel.random() < readChance(f) };
    return f.read.yes;
  };

  // Champions read incoming shots. A bolt or spell already in the air is sidestepped off its line.
  // Against a shot still being aimed they walk one way while the aim tracks them, then cut back the
  // other way once it locks, so the lead it took sends the shot wide. Returns a heading or null.
  function juke(duel, f, rival) {
    for (const p of duel.projectiles) {
      if (ownerTeam(duel, p) === f.team) continue;
      p.readBy ||= {};
      p.readBy[f.index] ??= duel.random() < readChance(f);
      if (!p.readBy[f.index]) continue;
      const dx = f.x - p.x, dy = f.y - p.y, speed = Math.hypot(p.vx, p.vy);
      const ahead = (dx * p.vx + dy * p.vy) / speed;
      const off = (dx * p.vy - dy * p.vx) / speed;
      if (ahead > -.2 && ahead / speed < .75 && Math.abs(off) < radius + .5) {
        const side = Math.sign(off) || f.strafe;
        return [p.vy / speed * side, -p.vx / speed * side];
      }
    }
    const a = rival.action;
    if (!a || a.shape !== 'bolt' || a.t >= a.windup || a.windup - a.t > .5 || !lineOfSight(duel.arena, rival, f) || !reads(duel, f, a.id)) return null;
    if (f.jukeFor !== a.id) {
      f.jukeFor = a.id;
      f.jukeSide = duel.random() < .5 ? 1 : -1;
    }
    const [tx, ty] = unit(f.x - rival.x, f.y - rival.y);
    const locked = a.t >= a.windup * .85;
    const side = f.jukeSide * (locked ? -1 : 1);
    // Keep away from the wall when choosing a side.
    const { arena } = duel;
    const edge = Math.hypot((f.x - ty * side * 1.5) / arena.a, (f.y + tx * side * 1.5) / arena.b);
    if (edge > .9) f.jukeSide *= -1;
    return [-ty * f.jukeSide * (locked ? -1 : 1), tx * f.jukeSide * (locked ? -1 : 1)];
  }

  // Desired walking direction, as a unit vector scaled by 0..1.
  function steer(duel, f, rival) {
    const { arena } = duel;
    const d = dist(f, rival);
    let [tx, ty] = unit(rival.x - f.x, rival.y - f.y);
    const weapon = weapons[f.weapon];
    const smart = f.kit.champion;
    const friends = alliesOf(duel, f);
    let x = 0, y = 0;
    if (duel.time > f.strafeUntil) {
      // A champion closing on a shooter weaves in shorter, sharper zigzags.
      const weave = smart && weapon.style === 'melee' && styleOf(rival) !== 'melee';
      f.strafeUntil = duel.time + (weave ? .45 + duel.random() * .45 : .8 + duel.random() * 1.4);
      if (weave || duel.random() < .5) f.strafe *= -1;
    }
    if (smart && !(f.openUntil > duel.time)) {
      const dodge = juke(duel, f, rival);
      if (dodge) return dodge;
    }
    // Out of sight, or walled off by something low that a blade cannot reach across: go around.
    const sight = lineOfSight(arena, f, rival, radius * .8);
    const walledOff = sight && !pathClear(arena, f, rival, radius * .8) && d > (weapon.style === 'melee' ? weapon.reach : 6.6);
    if (!sight || walledOff) {
      // Two fighters going round a pillar the same way can chase each other forever: after a while
      // out of sight, turn back the other way.
      f.blindSince ??= duel.time + duel.random() * 1.5;
      if (duel.time - f.blindSince > 2.5) { f.detour = -f.detour || 1; f.blindSince = duel.time + duel.random() * 1.5; }
      return route(arena, f, rival);
    }
    f.blindSince = null;
    f.detour = 0;
    if (weapon.style === 'melee') {
      const want = standoff(weapon);
      if (smart && d > want + .5) {
        // Run at where the rival is going, from the middle of the floor, to pin them against the wall.
        const lead = Math.min(.8, d / f.kit.speed * .5);
        const [cx, cy] = unit(-rival.x, -rival.y);
        const pin = Math.min(1.2, d * .2) * Math.min(1, Math.hypot(rival.x / arena.a, rival.y / arena.b) * 1.6);
        [tx, ty] = unit(rival.x + rival.vx * lead + cx * pin - f.x, rival.y + rival.vy * lead + cy * pin - f.y);
      }
      // With a teammate already on this rival, come at them from the far side: blows from behind hit harder.
      const partner = friends.find(a => styleOf(a) === 'melee' && a.target === rival && dist(a, rival) < d);
      if (partner && d > want * .8) {
        const [ox, oy] = unit(rival.x - partner.x, rival.y - partner.y);
        [tx, ty] = unit(rival.x + ox * want - f.x, rival.y + oy * want - f.y);
      }
      if (d > want) { x = tx; y = ty; }
      // A long weapon gives ground when the rival closes inside its shaft zone, to get the tip back on them.
      else if (weapon.range === 'long' && d < weapon.reach * .6) { x = -tx * .9; y = -ty * .9; }
      else if (d < want * .6) { x = -tx * .5; y = -ty * .5; }
      // Circle in close, and come at shooters on a slight curve.
      const side = d < weapon.reach + 1.2 ? .45 : styleOf(rival) !== 'melee' ? .3 : .1;
      x += -ty * f.strafe * side; y += tx * f.strafe * side;
    } else {
      const near = 4.4, far = 6.6;
      if (d < near && cornered(duel, f, rival, d)) {
        // Slide along the wall, away from the blade, instead of pressing into it.
        const [nx, ny] = unit(f.x / (arena.a * arena.a), f.y / (arena.b * arena.b));
        f.cornerSide ||= Math.sign(-ny * (f.x - rival.x) + nx * (f.y - rival.y)) || f.strafe;
        x = -ny * f.cornerSide - nx * .35; y = nx * f.cornerSide - ny * .35;
      } else if (d < near) {
        f.cornerSide = 0;
        const away = bestHeading(duel, f, rival, 2.2);
        x = Math.cos(away); y = Math.sin(away);
      } else if (d > far) { x = tx; y = ty; }
      else { x = -ty * f.strafe * .6; y = tx * f.strafe * .6; }
      const guard = friends.find(a => styleOf(a) === 'melee');
      const foes = enemiesOf(duel, f).filter(o => !o.dead);
      if (guard && d >= near) {
        // Keep a teammate's blade between the shooter and the enemy.
        const cx = foes.reduce((sum, o) => sum + o.x, 0) / foes.length, cy = foes.reduce((sum, o) => sum + o.y, 0) / foes.length;
        const [bx, by] = unit(guard.x - cx, guard.y - cy);
        const ax = guard.x + bx * 3 - f.x, ay = guard.y + by * 3 - f.y, far2 = Math.hypot(ax, ay);
        if (far2 > 1.2) { x += ax / far2 * .55; y += ay / far2 * .55; }
      }
      // Step aside for a clear line when a teammate stands in it.
      if (blockingAlly(duel, f, rival)) { x += -ty * f.strafe * .9; y += tx * f.strafe * .9; }
    }
    // Teammates give each other room.
    for (const a of friends) {
      const gap = dist(f, a);
      if (gap > 0 && gap < 1.9) { x += (f.x - a.x) / gap * (1.9 - gap) * .9; y += (f.y - a.y) / gap * (1.9 - gap) * .9; }
    }
    const edge = Math.hypot(f.x / arena.a, f.y / arena.b);
    if (edge > .82) { x -= f.x / arena.a * (edge - .82) * 5; y -= f.y / arena.b * (edge - .82) * 5; }
    const size = Math.hypot(x, y);
    return size > 1 ? [x / size, y / size] : [x, y];
  }

  function decide(duel, f, rival) {
    if (rival.dead) return;
    const d = dist(f, rival);
    if (tryEvade(duel, f, rival)) return;
    if (f.dash) return;
    if (f.blinks && d < BLINK_NEAR && duel.time >= (f.blinkAt || 0) && f.action?.kind !== 'cast') return blink(duel, f);
    const free = !f.action && f.readyAt <= duel.time;
    if (free && f.kit.casts && tryCast(duel, f, rival, d)) return;
    // Trained Bash takes priority while the block's counter window is open.
    if (f.stats?.milestones?.bash && f.bashReady <= duel.time && f.training.blockFoe === rival.index && canBash(duel, f, d)) {
      return startAttack(duel, f, rival, 'bash');
    }
    if (free && tryAlt(duel, f, rival, d)) return;
    if (free && swapWeapon(duel, f, rival)) return;
    const weapon = weapons[f.weapon];
    // A block opens a quick bash, even while recovering.
    if (!f.training && canBash(duel, f, d) && (f.riposte || duel.random() < .08)) return startAttack(duel, f, rival, 'bash');
    if (free && !f.kit.monster && d < 1.75 && !rival.dead && pathClear(duel.arena, f, rival, 0) && closeMove(duel, f, rival, d)) return;
    // A parry opens a riposte: a quicker, harder blow while the attacker is still thrown off.
    if (free && f.parryUntil > duel.time && f.parryFoe === rival.index && weapon.style === 'melee'
      && d <= weapon.reach + (weapon.lunge || 0) + radius * .3 && f.energy >= weapon.energy * .45) {
      f.parryUntil = 0;
      startAttack(duel, f, rival);
      f.action.windup *= .6;
      f.action.power = 1.2;
      f.action.name = 'Riposte';
      emit(duel, 'technique', { who: f.index, name: 'Riposte', weapon: f.weapon });
      return;
    }

    if (weapon.style !== 'melee') {
      const meleeRival = styleOf(rival) === 'melee';
      // Get out when crowded: roll or blink to the most open spot.
      if (meleeRival && d < 2.7 && f.charges > 0 && (!f.action || f.action.t > f.action.windup * .4 || d < 1.9)) {
        if (startDash(duel, f, bestHeading(duel, f, rival, moves[f.move].distance, sightline(f, rival)), 'escape')) {
          if (duelists(f, rival)) {
            rival.openUntil = duel.time + COUNTER.crowded;
            rival.fleetUntil = duel.time + COUNTER.pursuit;
            f.counterDrawUntil = duel.time + moves[f.move].time + COUNTER.window;
          }
          return;
        }
      }
      if (weapon.style === 'magic' && d < 2.2 && free && duel.time >= f.novaReady && f.charges < 1) {
        f.novaReady = duel.time + 8;
        return startAttack(duel, f, rival, 'nova');
      }
      if (!free) return;
      if (cornered(duel, f, rival, d) && !(f.snapReady > duel.time) && d <= weapon.reach && lineOfSight(duel.arena, f, rival) && !blockingAlly(duel, f, rival)) {
        f.snapReady = duel.time + 2.2;
        startAttack(duel, f, rival);
        f.action.windup *= .55;
        f.action.name = weapon.style === 'magic' ? 'Wall cast' : 'Wall shot';
        emit(duel, 'technique', { who: f.index, name: f.action.name, weapon: f.weapon });
        return;
      }
      const support = f.kit.spells?.some(key => !spells[key].damage && f.mana >= spellCost(duel, f, spells[key])
        && duel.time >= (f.cooldowns[key] || 0) && supportScore(duel, f, spells[key]) > 0);
      if (support && d > 3 || d <= weapon.reach && lineOfSight(duel.arena, f, rival) && !blockingAlly(duel, f, rival) && !(d < 2.4 && duel.random() < .6)) {
        startAttack(duel, f, rival);
      }
      return;
    }
    // A champion bursts in on an opening: a shooter still recovering from a shot, out of escapes or
    // staggered, or anyone staggered within reach of a dash.
    if (f.kit.champion && free && f.charges > 0 && duel.time >= f.nextClose && d > 2.6 && d < 6.8 && pathClear(duel.arena, f, rival, .5)) {
      const ra = rival.action;
      const staggered = rival.stunnedUntil > duel.time + .25 || rival.frozenUntil > duel.time + .25;
      const opening = staggered || styleOf(rival) !== 'melee'
        && (ra && ra.t > ra.windup + ra.active || rival.charges < 1 || rival.readyAt > duel.time + .25);
      if (opening) {
        f.nextClose = duel.time + 2;
        const lead = d / (moves[f.move].distance / moves[f.move].time) * 1.2;
        return void startDash(duel, f, Math.atan2(rival.y + rival.vy * lead - f.y, rival.x + rival.vx * lead - f.x), 'close');
      }
    }
    // Melee: burst across the gap at a shooter, otherwise walk in.
    if (free && f.charges > (styleOf(rival) === 'melee' ? 1 : 0) && duel.time >= f.nextClose && d > 3.4 && d < 8 && pathClear(duel.arena, f, rival, .5)
      && duel.random() < (styleOf(rival) === 'melee' ? .008 : .035)) {
      f.nextClose = duel.time + 3.2;
      return void startDash(duel, f, Math.atan2(rival.y - f.y, rival.x - f.x), 'close');
    }
    const inReach = weapon.shape === 'slam'
      ? Math.abs(d - weapon.reach) < weapon.radius * .8 : d <= weapon.reach + (weapon.lunge || 0) + radius * .3;
    if (free && inReach && f.energy >= weapon.energy * .45) startAttack(duel, f, rival);
  }

  function canBash(duel, f, distance) {
    return shieldUp(f) && !(f.guardDownUntil > duel.time) && f.energy >= 14 && f.counterUntil > duel.time && distance < 1.8
      && (!f.action || f.action.t > f.action.windup + f.action.active);
  }

  // ---- Second attacks ----
  // When each weapon's second attack fits the moment (data.js techniques): a chance per decision,
  // or 0 when it does not fit.
  const facingFoe = (f, rival) => Math.abs(angleDiff(rival.facing, Math.atan2(f.y - rival.y, f.x - rival.x))) < 1.25;

  const withinReach = (alt, d) => alt.shape === 'slam' ? Math.abs(d - alt.reach) < alt.radius * .8 : d <= alt.reach + (alt.lunge || 0) + radius * .3;

  const altRules = {
    // Just past the weapon's own reach.
    lunge: (duel, f, rival, d, alt, weapon) => d > weapon.reach + radius * .3 && withinReach(alt, d) ? .14 : 0,
    reachEdge: (duel, f, rival, d, alt, weapon) => d > weapon.reach * .85 && withinReach(alt, d) ? .16 : 0,
    // A blade inside the point, or on a caster with no blink left.
    crowded: (duel, f, rival, d, alt, weapon) => styleOf(rival) === 'melee' && d < 1.75 && (weapon.style === 'melee' || f.charges < 1) ? .3 : 0,
    shielded: (duel, f, rival, d, alt, weapon) => shieldUp(rival) && !(rival.guardDownUntil > duel.time) && facingFoe(f, rival)
      && (alt.shape === 'bolt' ? d > 3 && d <= weapon.reach : withinReach(alt, d)) ? .45 : 0,
    // The rival is lifting a blow slower than this one.
    winding: (duel, f, rival, d, alt) => {
      const a = rival.action;
      return a && a.t < a.windup && a.windup - a.t > alt.windup + .04 && a.shape !== 'bolt' && withinReach(alt, d) ? .7 : 0;
    },
    surrounded: (duel, f, rival, d, alt) => enemiesOf(duel, f).filter(o => !o.dead && dist(f, o) <= alt.reach + radius * .3).length > 1 ? .7
      : styleOf(rival) !== 'melee' && withinReach(alt, d) ? .3 : 0,
    reeling: (duel, f, rival, d, alt) => rival.stance > stanceLimit(rival) * .45 && withinReach(alt, d) ? .6 : 0,
    slow: (duel, f, rival, d, alt) => rival.hinderedUntil <= duel.time && withinReach(alt, d) ? .4 : 0,
    armored: (duel, f, rival, d, alt) => defense(rival) >= 48 && withinReach(alt, d) ? .45 : 0,
    // Shooters: a long clear line, a rival who keeps dodging, a blade running in, a rival in cover.
    clear: (duel, f, rival, d, alt, weapon) => d > 5.5 && d <= weapon.reach ? .35 : 0,
    dodgy: (duel, f, rival, d, alt, weapon) => d > 3.5 && d <= weapon.reach && rival.charges > 0 ? .35 : 0,
    pressed: (duel, f, rival, d) => styleOf(rival) === 'melee' && d > 2 && d < 4.8
      && (rival.vx * (f.x - rival.x) + rival.vy * (f.y - rival.y)) / d > 1.2 ? .4 : 0,
    hidden: (duel, f, rival, d, alt, weapon) => d > 2.5 && d <= weapon.reach && !lineOfSight(duel.arena, f, rival, .3) ? .08 : 0
  };

  function tryAlt(duel, f, rival, d) {
    const weapon = weapons[f.weapon], alt = weapon.alt;
    if (!alt || duel.time < f.altReady || f.energy < alt.energy * .6) return false;
    // A shot needs a clear line (a lob only needs the range), a blow a clear path.
    if (alt.shape === 'bolt' ? !alt.lob && (!lineOfSight(duel.arena, f, rival) || blockingAlly(duel, f, rival)) : !pathClear(duel.arena, f, rival, 0)) return false;
    const chance = altRules[alt.use](duel, f, rival, d, alt, weapon);
    if (!chance || duel.random() >= chance) return false;
    startAttack(duel, f, rival, 'alt');
    return true;
  }

  // Up close a fighter may bash with the shield or kick instead of swinging. Champions pick their
  // moments: a bash to break a windup, a kick to send a rival into the wall, off a raised shield or,
  // for the archer, away to make room to shoot.
  function closeMove(duel, f, rival, d) {
    const smart = f.kit.champion;
    const ra = rival.action;
    const winding = ra && ra.t < ra.windup && ra.windup - ra.t > .14;
    if (!f.training && shieldUp(f) && !(f.guardDownUntil > duel.time) && duel.time >= f.bashReady && f.energy >= 14 && d < 1.6) {
      const want = winding ? (smart ? .85 : .3) : smart && rival.stance > stanceLimit(rival) * .55 ? .3 : smart ? .08 : .01;
      if (duel.random() < want) {
        f.bashReady = duel.time + 2.6;
        startAttack(duel, f, rival, 'bash');
        emit(duel, 'bash', { who: f.index });
        return true;
      }
    }
    if (duel.time < f.kickReady || f.energy < kickMove.cost || d > kickMove.reach + radius * .4) return false;
    const { arena } = duel;
    const [ux, uy] = unit(rival.x - f.x, rival.y - f.y);
    const behind = { x: rival.x + ux * 1.6, y: rival.y + uy * 1.6 };
    const wallBehind = Math.hypot(behind.x / arena.a, behind.y / arena.b) > .97 || !pathClear(arena, rival, behind, radius);
    const ranged = styleOf(f) !== 'melee';
    let want = .008;
    if (smart) {
      if (wallBehind) want = .6;
      else if (ranged) want = cornered(duel, f, rival, d) ? .9 : f.charges < 1 ? .7 : .3;
      else if (shieldUp(rival) && rival.counterUntil <= duel.time) want = .35;
      else if (winding) want = .5;
      else want = .12;
    } else if (wallBehind) want = .1;
    else if (cornered(duel, f, rival, d)) want = .3;
    if (duel.random() >= want) return false;
    startKick(duel, f, rival);
    emit(duel, 'kick', { who: f.index });
    return true;
  }

  const api = {
    bestHeading, steer, decide
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimDecisions = api;
})(this);
