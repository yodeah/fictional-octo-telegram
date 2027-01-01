// The duel itself. createDuel() returns a state that step() advances; everything the picture needs to
// react to is pushed to duel.events. A seed makes a bout repeatable. No DOM here.
// This is the one step coordinator; the sim-*.js files beside it, loaded first in a browser, do the rest.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const fighter = node ? require('./sim-fighter.js') : root.HadesSimFighter;
  const damage = node ? require('./sim-damage.js') : root.HadesSimDamage;
  const hazards = node ? require('./sim-hazards.js') : root.HadesSimHazards;
  const actions = node ? require('./sim-actions.js') : root.HadesSimActions;
  const decisions = node ? require('./sim-decisions.js') : root.HadesSimDecisions;
  const { weapons, spells, moves, maps } = D;
  const {
    radius, clamp, unit, angleDiff, seeded, emit, other, dist, mobility, helpless, rising, constrain,
    feared, stanceLimit, hitChance, inWarning
  } = core;
  const { createFighter } = fighter;
  const { breakStance, stepDots } = damage;
  const {
    heed, skirt, stepWarnings, stepLeap, stepPhases, stepWaves, placeTrap, knockedIn, stepTraps
  } = hazards;
  const { startDash, leadSlot, dashStrike, lungeStep, release, meleeContact, stepProjectiles } = actions;
  const { bestHeading, steer, decide } = decisions;

  function createDuel(kitA, kitB, seed = Date.now(), names = ['Varro', 'Cassian'], map = 'temple') {
    return createBattle([{ entry: kitA, team: 0, name: names[0] }, { entry: kitB, team: 1, name: names[1] }], seed, map);
  }

  // Any number of fighters on two teams: lineup is [{ entry, team, name }]. winner is a team.
  // map is a key of HadesData.maps.
  // options.traps are the floor traps of a catacomb room (see Traps below); without it there are none.
  // options.waves holds fighters who climb out of the floor later: [{ slots, when }], slots as in the
  // lineup and all on one team. A 'thin' wave enters once that team is down to one (or to none, if only
  // one stood there); a 'phase' wave when a boss phase calls it.
  function createBattle(lineup, seed = Date.now(), map = 'temple', options = {}) {
    const size = team => lineup.filter(l => l.team === team).length;
    const slots = [0, 0];
    const duel = {
      time: 0, seed, random: seeded(seed), winner: null, events: [], projectiles: [], nextId: 1,
      map: maps[map] ? map : 'temple', arena: maps[map] || maps.temple,
      fighters: lineup.map((l, i) => createFighter(i, l.entry, l.name, l.team, slots[l.team]++, size(l.team)))
    };
    if (options.waves?.length) {
      duel.waves = options.waves.map(({ slots, when = 'thin' }) => ({ slots, when, entered: false, called: false }));
      // How many of each team stood after its last arrival: a lone enemy must fall before the next wave.
      duel.stood = [0, 1].map(size);
    }
    const traps = (options.traps || []).map(trap => placeTrap(duel, trap)).filter(Boolean);
    if (traps.length) duel.traps = traps;
    // Each side's boons are named as the bout opens.
    for (const f of duel.fighters) for (const [key, boon] of Object.entries(f.blessings || {})) emit(duel, 'boon', { who: f.index, key, name: boon.name, color: boon.color });
    return duel;
  }

  function stepFighter(duel, f, dt) {
    const rival = other(duel, f);
    const kit = f.kit, move = moves[f.move];
    if (!f.dead) {
      f.mana = Math.min(f.maxMana, f.mana + dt * (weapons[kit[leadSlot(f)]].style === 'magic' ? 6 : 3));
      f.energy = clamp(f.energy + dt * (f.energyRegen ?? 11), 0, f.maxEnergy ?? 100);
      if (f.charges < f.maxCharges && duel.time >= f.rechargeAt) {
        f.charges++;
        f.rechargeAt = duel.time + move.recharge * f.recharge;
      }
      if (f.wardUntil <= duel.time) f.ward = 0;
      if (duel.time - f.lastStanceHit > 1.3) f.stance = Math.max(0, f.stance - dt * 14);
    }
    const fromX = f.x, fromY = f.y;
    const frozen = f.frozenUntil > duel.time;
    const able = !frozen && !f.dead && f.stunnedUntil <= duel.time && !rising(duel, f);
    const scared = able && feared(duel, f);
    // Getting off marked floor comes before anything else.
    let flee = null;
    if (able && !scared && duel.warnings?.length && !f.dash && f.action?.kind !== 'cast') {
      flee = heed(duel, f);
      if (flee?.distance) {
        // The blow being lifted is given up; one already falling is finished, unless it takes a dash to get out.
        if (f.action && f.action.t < f.action.windup) f.action = null;
        // Too far to walk in time: dash.
        const pace = f.kit.speed * mobility(duel, f) * (f.action ? .15 : 1);
        if (flee.distance > pace * flee.left * .85) startDash(duel, f, flee.angle, 'evade');
      }
    }
    if (able && !scared && (!flee || flee.hold)) decide(duel, f, rival);

    const a = f.action;
    if (a && !helpless(duel, f)) {
      // The aim tracks the rival early in the windup, then locks so a dash can beat it.
      if (a.t < a.windup * (a.shape === 'bolt' ? .85 : .55)) {
        let aim = Math.atan2(rival.y - f.y, rival.x - f.x);
        if (a.shape === 'bolt') {
          const lead = dist(f, rival) / (spells[a.spellKey]?.speed || a.alt && weapons[a.weapon].alt.speed || weapons[a.weapon].speed) * .6;
          aim = Math.atan2(rival.y + rival.vy * lead - f.y, rival.x + rival.vx * lead - f.x);
        }
        f.facing += clamp(angleDiff(aim, f.facing), -9 * dt, 9 * dt);
        a.angle = f.facing;
      }
      const before = a.t;
      a.t += dt * (a.t >= Math.max(a.windup, a.again ?? 0) + a.active ? f.recoveryTempo ?? 1 : 1);
      if (before < a.windup && a.t >= a.windup) release(duel, f, a);
      if (a.lunge && a.t >= a.windup && a.lunged < a.lunge && !(f.rootUntil > duel.time)) lungeStep(duel, f, a, rival, dt);
      if (a.t >= a.windup && a.t < a.windup + a.active && !['bolt', 'self'].includes(a.shape)) meleeContact(duel, f, a);
      if (f.action === a && a.t >= a.windup + a.active + a.recover) {
        f.action = null;
        f.readyAt = duel.time + .05 + duel.random() * (f.energy < 20 ? .5 : .22);
      }
    } else if (!f.dead && !frozen && f.stunnedUntil <= duel.time && !feared(duel, f)) {
      f.facing += clamp(angleDiff(Math.atan2(rival.y - f.y, rival.x - f.x), f.facing), -10 * dt, 10 * dt);
    }

    // vx/vy is walking velocity plus any knockback; both ease out together.
    if (f.kit.casts && stepLeap(duel, f)) {
      f.gait = 0;
      return;
    }
    if (f.dash) {
      f.x += f.dash.vx * dt; f.y += f.dash.vy * dt;
      f.vx = f.dash.vx * .2; f.vy = f.dash.vy * .2;
      if (duel.time >= f.dash.until) {
        const kind = f.dash.kind;
        f.dash = null;
        if (kind === 'dash') dashStrike(duel, f, rival);
      }
    } else {
      let wantX = 0, wantY = 0;
      if (!helpless(duel, f) && !rival.dead && !rising(duel, f)) {
        let [sx, sy] = flee ? [flee.x, flee.y] : [0, 0];
        if (scared) {
          const way = bestHeading(duel, f, duel.fighters[f.fearFrom], 2);
          [sx, sy] = [Math.cos(way), Math.sin(way)];
          f.facing = way;
        } else if (!flee) {
          [sx, sy] = steer(duel, f, rival);
          if (duel.warnings?.length) [sx, sy] = skirt(duel, f, sx, sy);
        }
        let factor = f.rootUntil > duel.time ? 0 : kit.speed * mobility(duel, f);
        const now = f.action;
        // A spell is cast standing still.
        if (now) factor *= now.kind === 'cast' ? 0 : now.shape === 'bolt' || now.shape === 'self' ? .34 : now.t < now.windup ? .55 : .15;
        wantX = sx * factor; wantY = sy * factor;
      }
      const grip = 1 - Math.exp(-dt * (f.dead ? 5 : 10));
      f.vx += (wantX - f.vx) * grip;
      f.vy += (wantY - f.vy) * grip;
      if (frozen) f.vx = f.vy = 0;
      f.x += f.vx * dt; f.y += f.vy * dt;
    }
    if (constrain(duel.arena, f) && f.slamming > duel.time && !f.dead && f.action?.kind !== 'cast') {
      f.slamming = 0;
      breakStance(duel, f, 1.1);
      emit(duel, 'wallslam', { who: f.index, x: f.x, y: f.y });
      if (duel.traps) knockedIn(duel, f);
    }
    const walked = Math.hypot(f.x - fromX, f.y - fromY);
    f.stride += walked;
    f.gait += (clamp(walked / dt / 3.5, 0, 1) - f.gait) * Math.min(1, dt * 12);
  }

  function separate(duel) {
    const all = duel.fighters;
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
      const a = all[i], b = all[k];
      if (a.dead || b.dead || a.dash || b.dash || a.leap || b.leap) continue;
      const gap = dist(a, b), min = radius * a.size + radius * b.size;
      if (gap < min) {
        const [x, y] = unit(a.x - b.x || 1, a.y - b.y);
        const push = (min - gap) / 2;
        a.x += x * push; a.y += y * push; b.x -= x * push; b.y -= y * push;
        constrain(duel.arena, a); constrain(duel.arena, b);
      }
    }
  }

  function step(duel, dt) {
    duel.time += dt;
    // Rotate who acts first so no one wins ties.
    const n = duel.fighters.length, first = (Math.floor(duel.time * 60) + 1) % n;
    for (let k = 0; k < n; k++) stepFighter(duel, duel.fighters[(first + k) % n], dt);
    separate(duel);
    stepProjectiles(duel, dt);
    stepDots(duel);
    stepTraps(duel);
    stepWarnings(duel);
    stepPhases(duel);
    stepWaves(duel);
  }

  const api = { createDuel, createBattle, step, radius, stanceLimit, hitChance, inWarning };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSim = api;
})(this);
