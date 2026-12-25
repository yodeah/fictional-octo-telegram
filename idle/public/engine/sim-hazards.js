// What a room does to the fighters in it: floor warnings, boss spells, boss phases, waves and traps.
(function (root) {
  const node = typeof module !== 'undefined';
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const fighter = node ? require('./sim-fighter.js') : root.HadesSimFighter;
  const damage = node ? require('./sim-damage.js') : root.HadesSimDamage;
  const {
    radius, unit, rating, emit, enemiesOf, other, dist, rising, spine, approach, lineOfSight, pathClear,
    constrain, inWarning
  } = core;
  const { createFighter } = fighter;
  const { strike, slay } = damage;

  // How often a fighter notices a warning under it: champions mostly, creatures seldom.
  const HEED = { champion: .8, creature: .3 };

  const HEED_PAD = .25, WARY_PAD = .9;

  // Seconds a fighter gives themselves to get out of a pool that is already burning.
  const LINGER = .8;

  // A fighter's answer to the warnings around it, rolled once for each. Null when it carries on as usual;
  // otherwise { x, y } is the heading to walk (none: stand clear and wait), with the distance to safety
  // and the seconds left. Spells and traps both mark the floor this way.
  function heed(duel, f) {
    const { arena } = duel;
    const known = duel.warnings.filter(w => {
      if (w.team === f.team) return false;
      // A trap is noticed from a step away, so a walk can stop short of it.
      if (w.seen[f.index] === undefined && inWarning(w, f.x, f.y, w.trap === undefined ? HEED_PAD : WARY_PAD)) w.seen[f.index] = duel.random() < (f.kit.monster ? HEED.creature : HEED.champion);
      return w.seen[f.index];
    });
    if (!known.length) return null;
    const safe = (x, y, pad) => !known.some(w => inWarning(w, x, y, pad));
    // Fire takes its time to arrive; anything else lands all at once.
    const left = Math.max(.05, Math.min(...known.map(w => w.lasting ? LINGER : w.at + (w.speed ? Math.hypot(f.x - w.x, f.y - w.y) / w.speed : 0) - duel.time)));
    // Already out: keep from stepping back in.
    // Beside a trap there is no need to stop fighting: hold the ground and don't walk in.
    if (safe(f.x, f.y, HEED_PAD)) {
      // A pool stays for seconds, so nobody stands and waits beside one (see skirt).
      const coming = known.filter(w => !w.lasting);
      return !coming.some(w => inWarning(w, f.x, f.y, WARY_PAD)) ? null : { x: 0, y: 0, distance: 0, left, hold: coming.every(w => w.trap !== undefined) };
    }
    const r = radius * f.size;
    for (let distance = .4; distance <= 9; distance += .4) {
      let best = null, bestScore = -Infinity;
      for (let i = 0; i < 16; i++) {
        const angle = i / 16 * Math.PI * 2, spot = { x: f.x + Math.cos(angle) * distance, y: f.y + Math.sin(angle) * distance };
        if (constrain(arena, spot, r) || !safe(spot.x, spot.y, HEED_PAD) || !pathClear(arena, f, spot, r * .8)) continue;
        // Of two ways out as short, the one with more floor behind it.
        const score = -Math.hypot(spot.x / arena.a, spot.y / arena.b);
        if (score > bestScore) { bestScore = score; best = angle; }
      }
      if (best !== null) return { x: Math.cos(best), y: Math.sin(best), angle: best, distance, left };
    }
    return null;
  }

  // A walk that would take a fighter into a pool they have noticed turns along its rim instead.
  function skirt(duel, f, x, y) {
    for (const w of duel.warnings) {
      if (!w.lasting || w.team === f.team || !w.seen[f.index] || !inWarning(w, f.x + x * .6, f.y + y * .6, HEED_PAD)) continue;
      const [ox, oy] = unit(f.x - w.x, f.y - w.y);
      const side = -oy * x + ox * y < 0 ? -1 : 1, size = Math.hypot(x, y);
      return [-oy * side * size, ox * side * size];
    }
    return [x, y];
  }

  const FEAR_IMMUNE = 8;

  // Seconds between one spell and the next.
  const CAST_GAP = 2.2;

  // Spells thrown along a line of sight.
  const AIMED = ['fan', 'chain', 'cone'];

  // Picks among the spells that fit the distance: the one unused longest. False leaves the boss to its bite.
  function tryCast(duel, f, rival, d) {
    if (duel.time < f.nextCast || rising(duel, rival)) return false;
    const ready = f.kit.casts.filter(c => duel.time >= (f.castReady[c.key] || 0) && d >= c.min && d <= c.max
      // A howl no rival can be scared by is not worth the breath, nor fire into a pillar.
      && !((c.fear || c.root) && rival.fearSafeUntil > duel.time + c.windup) && (!AIMED.includes(c.shape) || lineOfSight(duel.arena, f, rival, .3)));
    if (!ready.length) return false;
    const spell = ready.reduce((a, b) => (f.castLast[b.key] ?? -1) < (f.castLast[a.key] ?? -1) ? b : a);
    startCast(duel, f, rival, spell);
    return true;
  }

  function startCast(duel, f, rival, spell) {
    f.facing = Math.atan2(rival.y - f.y, rival.x - f.x);
    const action = f.action = {
      id: duel.nextId++, kind: 'cast', cast: spell, clip: spell.key, weapon: f.weapon, shape: 'self', name: spell.name,
      t: 0, windup: spell.windup, active: spell.air ? .05 : .2, recover: spell.recover, hit: false, angle: f.facing, lunge: 0
    };
    f.castLast[spell.key] = duel.time;
    f.castReady[spell.key] = duel.time + spell.windup + spell.cooldown / (f.haste || 1);
    f.nextCast = duel.time + spell.windup + spell.recover + (spell.gap ?? CAST_GAP) / (f.haste || 1);
    const at = duel.time + spell.windup;
    const warning = { id: action.id, who: f.index, team: f.team, cast: spell.key, from: duel.time, at, until: at, seen: {}, action };
    // Floor near a point, pulled onto ground a fighter fits on.
    const floor = (x, y, r = radius) => { const spot = { x, y }; constrain(duel.arena, spot, r); return spot; };
    // The rival's spot and more scattered round it, no two on top of each other.
    const scatter = (count, near, far) => {
      const spots = [floor(rival.x, rival.y)];
      const turn = duel.random() * Math.PI * 2;
      for (let i = 1; i < count; i++) {
        const angle = turn + i / (count - 1) * Math.PI * 2, d = near + duel.random() * (far - near);
        spots.push(floor(rival.x + Math.cos(angle) * d, rival.y + Math.sin(angle) * d));
      }
      return spots;
    };
    const mark = shape => Object.assign(warning, action.mark = shape);
    if (spell.shape === 'ring') mark({ x: f.x, y: f.y, r: spell.r });
    // Where the rival stands now, pulled onto floor the boss fits on.
    else if (spell.shape === 'leap') mark({ ...floor(rival.x, rival.y, radius * f.size), r: spell.r });
    else if (spell.shape === 'lob') mark({ spots: scatter(f.throws || 1, 2.4, 3.2), r: spell.r });
    else if (spell.shape === 'spots') mark({ spots: scatter(spell.count, 2.2, 4), r: spell.r });
    else if (spell.shape === 'cone') mark({ x: f.x, y: f.y, cone: f.facing, spread: spell.spread, reach: spell.reach });
    else if (spell.shape === 'line' || spell.shape === 'chain') mark({ x: f.x, y: f.y, angles: [f.facing], reach: spell.reach, half: spell.half });
    else {
      const angles = Array.from({ length: spell.count }, (_, i) => f.facing + (i - (spell.count - 1) / 2) * spell.spread);
      action.angles = angles;
      // Shots that follow leave their lanes at once, so the marks don't outlast the throw.
      Object.assign(warning, { x: f.x, y: f.y, angles, reach: spell.homing ? 4 : spell.reach, speed: spell.speed, half: .3, until: at + (spell.homing ? .2 : spell.reach / spell.speed) });
    }
    (duel.warnings ||= []).push(warning);
    emit(duel, 'warn', { who: f.index, cast: spell.key, name: spell.name });
  }

  function releaseCast(duel, f, action) {
    const spell = action.cast;
    if (spell.shape === 'fan') {
      for (const angle of action.angles) duel.projectiles.push({
        id: duel.nextId++, owner: f.index, x: f.x + Math.cos(angle) * .9, y: f.y + Math.sin(angle) * .9,
        vx: Math.cos(angle) * spell.speed, vy: Math.sin(angle) * spell.speed, life: spell.reach / spell.speed, flight: spell.reach / spell.speed,
        cast: spell, weapon: action.weapon, rating: f.stats ? rating(f) : null, passed: angle !== action.angles[1], homing: spell.homing || 0,
        target: other(duel, f).index
      });
      emit(duel, 'burst', { who: f.index, cast: spell.key });
      return;
    }
    const w = action.mark;
    emit(duel, 'burst', { who: f.index, cast: spell.key, ...w });
    for (const rival of enemiesOf(duel, f)) {
      if (rival.dead || rival.safeUntil > duel.time || !inWarning(w, rival.x, rival.y, radius * rival.size * .5)) continue;
      // Away from the middle of whatever caught them.
      const from = w.spots ? w.spots.reduce((a, b) => dist(a, rival) < dist(b, rival) ? a : b) : w;
      const [dirX, dirY] = unit(rival.x - from.x, rival.y - from.y);
      strike(duel, f, rival, { damage: spell.damage, style: spell.style, stance: spell.stance, block: 0, unblockable: true, sure: true, push: spell.push ?? (spell.fear ? .1 : 1.4), dirX, dirY });
      if (rival.dead) continue;
      if (spell.fear) scare(duel, f, rival, spell.fear);
      if (spell.root) hold(duel, f, rival, spell.root);
      if (spell.pull) pull(duel, f, rival);
    }
    if (spell.pool) for (const spot of w.spots) addPool(duel, f, spot, spell.pool);
  }

  // Held to the spot: the fighter can strike but not walk or dash. It shares fear's wait, so neither chains.
  function hold(duel, from, f, seconds) {
    if (f.fearSafeUntil > duel.time) return;
    f.rootUntil = duel.time + seconds;
    f.fearSafeUntil = f.rootUntil + FEAR_IMMUNE;
    f.dash = null;
    f.vx = f.vy = 0;
    emit(duel, 'root', { who: f.index, by: from.index });
  }

  // Dragged to the caster's feet. Knockback eases out over about a tenth of its speed.
  function pull(duel, by, f) {
    const [dirX, dirY] = unit(by.x - f.x, by.y - f.y);
    const travel = Math.max(0, dist(by, f) - radius * (by.size + f.size) - .6);
    f.action = null;
    f.dash = null;
    f.rootUntil = 0;
    f.slamming = 0;
    f.vx = dirX * travel * 10.8;
    f.vy = dirY * travel * 10.8;
    emit(duel, 'pull', { who: f.index, by: by.index });
  }

  // Molten metal left on the floor. It is a trap of its own kind (see Traps) that burns everyone on the
  // other side who stands in it, once a tick, until it cools.
  function addPool(duel, by, spot, def) {
    duel.traps ||= [];
    let trap = duel.traps.find(t => t.kind === 'pool' && t.state === 'idle');
    if (!trap) duel.traps.push(trap = { kind: 'pool', trigger: 'pool' });
    Object.assign(trap, def, { x: spot.x, y: spot.y, team: by.team, next: duel.time + def.tick });
    setTrap(duel, trap, 'striking', def.seconds);
    (duel.warnings ||= []).push({ id: duel.nextId++, trap: duel.traps.indexOf(trap), team: by.team, lasting: true, from: duel.time, at: duel.time, until: trap.until, seen: {}, x: spot.x, y: spot.y, r: def.r });
  }

  // A boss that has had enough of being crowded is suddenly somewhere else.
  const BLINK_REST = 6, BLINK_NEAR = 2.4;

  function blink(duel, f) {
    const from = { x: f.x, y: f.y };
    const spots = Array.from({ length: 4 }, () => { spawnPoint(duel, f); return { x: f.x, y: f.y }; });
    const foes = enemiesOf(duel, f).filter(o => !o.dead);
    const clear = p => Math.min(...foes.map(o => dist(o, p)));
    Object.assign(f, spots.reduce((a, b) => clear(b) > clear(a) ? b : a), { vx: 0, vy: 0, action: null, dash: null });
    f.blinkAt = duel.time + BLINK_REST;
    f.safeUntil = duel.time + .2;
    f.nextCast = Math.min(f.nextCast, duel.time + .4);
    emit(duel, 'vanish', { who: f.index, fromX: from.x, fromY: from.y, x: f.x, y: f.y });
  }

  // Flight: the fighter runs from whoever scared them and cannot attack. It can't chain.
  function scare(duel, from, f, seconds) {
    if (f.fearSafeUntil > duel.time) return;
    f.fearUntil = duel.time + seconds;
    f.fearSafeUntil = f.fearUntil + FEAR_IMMUNE;
    f.fearFrom = from.index;
    f.action = null;
    f.dash = null;
    emit(duel, 'fear', { who: f.index, by: from.index });
  }

  // Drops warnings that are over, and those of a spell cut off before it went off.
  function stepWarnings(duel) {
    if (!duel.warnings) return;
    duel.warnings = duel.warnings.filter(w => {
      if (w.trap !== undefined) return duel.winner === null && duel.time < w.until;
      const by = duel.fighters[w.who];
      return duel.winner === null && !by.dead && duel.time < w.until && (duel.time >= w.at - 1e-9 || by.action === w.action);
    });
  }

  // The last moments of a leap's windup are spent in the air, out of anyone's reach.
  function stepLeap(duel, f) {
    const a = f.action;
    if (a?.cast?.shape !== 'leap' || a.t < a.windup - a.cast.air || a.t >= a.windup + a.active) { f.leap = null; return false; }
    f.leap ||= { x: f.x, y: f.y };
    const p = Math.min(1, (a.t - a.windup + a.cast.air) / a.cast.air);
    f.x = f.leap.x + (a.mark.x - f.leap.x) * p;
    f.y = f.leap.y + (a.mark.y - f.leap.y) * p;
    f.vx = f.vy = 0;
    if (p < 1) f.safeUntil = duel.time + .02;
    return true;
  }

  // ---- Damage ----

  // entry.phases: [{ below, name, wave, haste }]. Each fires once, when life drops under that share.
  // wave is the number of a phase wave, counted from 1 (the opening lineup is wave 0); haste quickens
  // the fighter's walk and attacks.
  function stepPhases(duel) {
    for (const f of duel.fighters) {
      if (f.dead || !f.kit.phases) continue;
      f.phased ||= new Set();
      f.kit.phases.forEach((phase, i) => {
        if (f.phased.has(i) || f.hp >= f.maxHP * phase.below) return;
        f.phased.add(i);
        if (phase.haste) f.haste = phase.haste;
        if (phase.throws) f.throws = phase.throws;
        if (phase.blink) f.blinks = true;
        // Vents that start up by themselves; they are the boss's own and spare its side.
        (phase.traps || []).forEach((def, k) => {
          const trap = placeTrap(duel, def);
          if (trap) (duel.traps ||= []).push(Object.assign(trap, { team: f.team, next: duel.time + 1 + k * 1.5 }));
        });
        const wave = duel.waves?.[phase.wave - 1];
        if (wave) wave.called = true;
        emit(duel, 'phase', { who: f.index, phase: i, name: phase.name });
      });
    }
  }

  function stepWaves(duel) {
    if (!duel.waves || duel.winner !== null) return;
    const standing = team => duel.fighters.filter(f => f.team === team && !f.dead).length;
    // Phase waves come at once; thin waves one at a time, in order.
    for (const wave of duel.waves) if (wave.when === 'phase' && wave.called && !wave.entered) enter(duel, wave);
    const next = duel.waves.find(w => w.when !== 'phase' && !w.entered);
    if (!next) return;
    const team = next.slots[0].team;
    if (standing(team) <= Math.min(1, duel.stood[team] - 1)) enter(duel, next);
  }

  function enter(duel, wave) {
    wave.entered = true;
    for (const slot of wave.slots) {
      const f = createFighter(duel.fighters.length, slot.entry, slot.name, slot.team);
      const rival = spawnPoint(duel, f);
      f.facing = Math.atan2(rival.y - f.y, rival.x - f.x);
      f.spawnUntil = f.safeUntil = f.readyAt = duel.time + .5;
      f.swapReady += duel.time;
      f.altReady += duel.time;
      f.kickReady += duel.time;
      duel.fighters.push(f);
      emit(duel, 'spawn', { who: f.index, x: f.x, y: f.y });
    }
    const team = wave.slots[0].team;
    duel.stood[team] = duel.fighters.filter(f => f.team === team && !f.dead).length;
  }

  // Sets the fighter down on open floor, at least SPAWN_GAP from anyone on the other side, and
  // returns the nearest of those.
  const SPAWN_GAP = 3;

  function spawnPoint(duel, f) {
    const { arena } = duel;
    const r = radius * f.size;
    const foes = duel.fighters.filter(o => o.team !== f.team && !o.dead);
    const open = (x, y) => Math.hypot(x / (arena.a - r), y / (arena.b - r)) <= .95
      && arena.obstacles.every(o => { const p = spine(o, x, y); return Math.hypot(x - p.x, y - p.y) > o.r + r + .1; });
    const clearance = (x, y) => Math.min(Infinity, ...foes.map(o => Math.hypot(x - o.x, y - o.y)));
    let spot = null;
    for (let i = 0; i < 60 && !spot; i++) {
      const x = (duel.random() * 2 - 1) * arena.a, y = (duel.random() * 2 - 1) * arena.b;
      const crowded = duel.fighters.some(o => !o.dead && Math.hypot(x - o.x, y - o.y) < r + radius * o.size);
      if (open(x, y) && !crowded && clearance(x, y) >= SPAWN_GAP) spot = { x, y };
    }
    // Unlucky every time: take the open spot farthest from them.
    if (!spot) {
      for (let x = -arena.a; x <= arena.a; x += .5) for (let y = -arena.b; y <= arena.b; y += .5) {
        if (open(x, y) && (!spot || clearance(x, y) > clearance(spot.x, spot.y))) spot = { x, y };
      }
    }
    f.x = spot.x; f.y = spot.y;
    return foes.reduce((a, b) => dist(a, f) < dist(b, f) ? a : b, foes[0] || { x: 0, y: 0 });
  }

  // ---- Traps (the catacombs) ----
  // options.traps: [{ kind, name, trigger, spot, r, half, warn, strike, rest, champion, creature }], the
  // numbers from rules/catacombs.ts. A trap goes idle, warning, striking, resting and back, and emits
  // `trap` at each change. It hurts either side: champion and creature are shares of maximum life, taken
  // past armor (a ward still soaks it). trigger is 'step' (someone stands on it), 'timer', 'above' (falls
  // where some fighter stands) or 'knock' (a fighter is thrown against the arena's pit). spot picks one
  // of the room's trapSpots; a trap with `half` strikes a lane from the wall through that spot.
  function placeTrap(duel, trap) {
    const room = duel.arena;
    const state = { ...trap, state: 'idle', until: 0, next: 0 };
    if (trap.trigger === 'knock') {
      const pit = room.obstacles.find(o => o.kind === 'pit');
      return pit ? Object.assign(state, { x: pit.x, y: pit.y, r: pit.r }) : null;
    }
    if (trap.trigger === 'timer') state.next = 2.5 + duel.random() * 2.5;
    if (trap.trigger === 'above') return Object.assign(state, { x: 0, y: 0, next: 2.5 + duel.random() * 2.5 });
    const spots = room.trapSpots;
    if (!spots?.length) return null;
    const { x, y } = spots[trap.spot % spots.length];
    if (!trap.half) return Object.assign(state, { x, y });
    // The launcher sits in the wall on one side; a pillar or hearth in the way ends the lane.
    const wall = room.a * Math.sqrt(Math.max(0, 1 - (y / room.b) ** 2));
    const first = duel.random() < .5 ? -1 : 1;
    const lanes = [first, -first].map(side => {
      const from = { x: side * wall, y }, to = { x: -side * wall, y };
      let share = 1;
      for (const o of room.obstacles) {
        if (o.low) continue;
        const hit = approach(o, from, to);
        if (hit.gap < o.r + .1) share = Math.min(share, hit.t);
      }
      return { x: from.x, y, angle: side > 0 ? Math.PI : 0, reach: 2 * wall * share };
    });
    return Object.assign(state, lanes[1].reach > lanes[0].reach ? lanes[1] : lanes[0]);
  }

  const onFoot = (duel, f) => !f.dead && !f.leap && !rising(duel, f);
  const trapMark = trap => trap.half ? { x: trap.x, y: trap.y, angles: [trap.angle], reach: trap.reach, half: trap.half } : { x: trap.x, y: trap.y, r: trap.r };

  function setTrap(duel, trap, state, seconds = 0) {
    trap.state = state;
    trap.from = duel.time;
    trap.until = duel.time + seconds;
    emit(duel, 'trap', { trap: duel.traps.indexOf(trap), kind: trap.kind, state, ...trapMark(trap) });
  }

  function trapDamage(duel, trap, f) {
    let damage = Math.max(1, Math.round(f.maxHP * (f.kit.monster ? trap.creature : trap.champion)));
    const soaked = Math.min(f.ward, damage);
    f.ward -= soaked;
    damage = Math.min(f.hp, damage - soaked);
    f.hp -= damage;
    f.lastHurt = duel.time;
    const [dirX, dirY] = unit(f.x - trap.x, trap.half ? 0 : f.y - trap.y);
    emit(duel, 'trapHit', { who: f.index, trap: duel.traps.indexOf(trap), kind: trap.kind, damage, x: f.x, y: f.y, dirX, dirY });
    if (f.hp <= 0) slay(duel, duel.fighters.find(o => o.team !== f.team), f, { dirX, dirY, heavy: true, style: trap.kind === 'vent' ? 'magic' : 'melee' });
  }

  function springTrap(duel, trap) {
    setTrap(duel, trap, 'striking', trap.strike);
    const mark = trapMark(trap);
    // The champion's side is read first, so a fall on the same strike as the last creature is a fall.
    for (const f of duel.fighters) {
      if (f.dead || f.team === trap.team || f.safeUntil > duel.time || !inWarning(mark, f.x, f.y, radius * f.size * .3)) continue;
      trapDamage(duel, trap, f);
    }
  }

  // Thrown against the pit's rim by a heavy blow.
  function knockedIn(duel, f) {
    for (const trap of duel.traps) {
      if (trap.trigger !== 'knock' || trap.state !== 'idle' || duel.winner !== null) continue;
      if (Math.hypot(f.x - trap.x, f.y - trap.y) > trap.r + radius * f.size + .05) continue;
      setTrap(duel, trap, 'striking', trap.strike);
      trapDamage(duel, trap, f);
    }
  }

  function stepTraps(duel) {
    if (!duel.traps) return;
    for (const trap of duel.traps) {
      if (duel.winner !== null) {
        if (trap.state !== 'idle') setTrap(duel, trap, 'idle');
      } else if (trap.trigger === 'pool') {
        if (trap.state === 'idle') continue;
        if (duel.time >= trap.until - 1e-9) { setTrap(duel, trap, 'idle'); continue; }
        if (duel.time < trap.next) continue;
        trap.next += trap.tick;
        for (const f of duel.fighters) {
          if (f.dead || f.leap || f.team === trap.team || f.safeUntil > duel.time || !inWarning(trapMark(trap), f.x, f.y)) continue;
          trapDamage(duel, trap, f);
        }
      } else if (trap.state === 'idle') {
        if (trap.trigger === 'knock' || duel.time < trap.next) continue;
        if (trap.trigger === 'step' && !duel.fighters.some(f => onFoot(duel, f) && Math.hypot(f.x - trap.x, f.y - trap.y) < trap.r * .75)) continue;
        if (trap.trigger === 'above') {
          const under = duel.fighters.filter(f => onFoot(duel, f));
          if (!under.length) continue;
          const f = under[Math.floor(duel.random() * under.length)];
          trap.x = f.x; trap.y = f.y;
        }
        setTrap(duel, trap, 'warning', trap.warn);
        (duel.warnings ||= []).push({ id: duel.nextId++, trap: duel.traps.indexOf(trap), team: trap.team ?? null, from: duel.time, at: trap.until, until: trap.until, seen: {}, ...trapMark(trap) });
      } else if (duel.time >= trap.until - 1e-9) {
        if (trap.state === 'warning') springTrap(duel, trap);
        else if (trap.state === 'striking') setTrap(duel, trap, 'resting', trap.rest);
        else setTrap(duel, trap, 'idle');
      }
    }
  }

  const api = {
    heed, skirt, tryCast, releaseCast, BLINK_NEAR, blink, stepWarnings, stepLeap, stepPhases, stepWaves,
    placeTrap, knockedIn, stepTraps
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimHazards = api;
})(this);
