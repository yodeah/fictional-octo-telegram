// The duel itself: movement, quick escapes, attacks, spells, blocking, stance and death.
// No DOM here. createDuel() returns a state that step() advances; everything the picture needs to
// react to is pushed to duel.events. A seed makes a bout repeatable.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.HadesData;
  const { weapons, shields, armors, spells, moves, kits, maps, switchCost, boons } = D;
  // The floor of the bout being stepped: set by step(), read by everything below.
  let arena = maps.temple;

  const radius = .46;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const length = (x, y) => Math.hypot(x, y);
  const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const styleOf = f => weapons[f.weapon].style;
  const styleMove = { melee: 'dash', ranged: 'roll', magic: 'blink' };
  // A rated fighter's damage and accuracy for the weapon in hand: the secondary has its own.
  // f.holding says which slot is in hand, so a secondary of the same model as the main weapon (a
  // better staff, a higher-tier gladius) still counts as drawn.
  const rating = f => f.holding === 'reserve' && f.stats.reserve ? f.stats.reserve : f.stats;

  // entry is a kit key, or { kit, weapon, reserve, armor } to change that kit's gear. A fighter who
  // picks up a staff without a spellbook of their own gets the Ember Priest's.
  // An RPG build (Ash & Obol, idle/src/rules/build.ts) adds a stats block:
  //   { hp, mana,            life (replaces the kit's) and starting mana; the pool tops out 30 higher
  //     ar, dr,              Attack and Defence ratings for the hit roll
  //     d,                   Defence, which raises the stance limit by 0.3 a point
  //     armor, shield,       armor rating of the body armor (with 0.4 x Defence) and of a raised shield
  //     power: { melee, ranged, magic },    damage multiplier by the style of the blow
  //     stance: { melee, ranged, magic } }  stance damage multiplier by style
  // A fighter's own numbers (hp, mana, stance limit, heals and wards) apply whenever it has the block;
  // the hit roll, damage and stance of a blow use it only when both sides have one. Without any
  // stats the sim is exactly what it was.
  function createFighter(index, entry, name, team = index, slot = 0, squad = 1) {
    const { kit: kitKey, stats = null, ...gear } = typeof entry === 'string' ? { kit: entry } : entry;
    const kit = { ...kits[kitKey] };
    for (const [slot, key] of Object.entries(gear)) if (key || slot === 'charges') kit[slot] = key;
    if (!kit.spells && [kit.weapon, kit.reserve].some(key => weapons[key].style === 'magic')) kit.spells = kits.emberpriest.spells;
    if (stats?.milestones) kit.move = styleMove[weapons[kit.weapon].style];
    const move = moves[kit.move];
    // Teams start on opposite sides; teammates stand a little apart.
    const x = team ? 6 : -6, y = squad > 1 ? (slot - (squad - 1) / 2) * 3.2 : 0;
    const hp = stats ? Math.round(stats.hp) : kit.hp, mana = stats ? stats.mana : 70;
    // One drawn boon (`boon`), or several with their own numbers (`blessings`, the catacombs).
    const boon = boons[kit.boon] ? kit.boon : null;
    const held = Object.entries(kit.blessings || {}).filter(([key]) => boons[key]).map(([key, own]) => [key, { ...boons[key], ...own }]);
    if (boon && !held.some(([key]) => key === boon)) held.unshift([boon, boons[boon]]);
    const blessings = held.length ? Object.fromEntries(held) : null;
    const charges = (kit.charges ?? move.charges) + (blessings?.swift ? blessings.swift.charges : 0);
    const recharge = blessings?.swift?.recharge ?? 1;
    const ward = blessings?.ward ? Math.round(hp * blessings.ward.share) : 0;
    return {
      boon, blessings, recharge, boonCount: 0, emberUntil: 0, size: kit.size ?? 1,
      index, team, name, kitKey, kit, weapon: kit.weapon, holding: 'weapon', swapReady: 1.2, shots: 0, x, y, vx: 0, vy: 0, facing: team ? Math.PI : 0,
      target: null, retargetAt: 0,
      hp: kit.startHp != null ? clamp(kit.startHp, 1, hp) : hp, maxHP: hp, mana, maxMana: mana + 30, energy: 100, stance: 0, ward, wardUntil: ward ? Infinity : 0, wardColor: ward ? blessings.ward.color : undefined,
      shieldHits: shields[kit.shield].durability, move: kit.move, charges, maxCharges: charges, rechargeAt: 0,
      zones: { tip: 0, shaft: 0, close: 0, far: 0, body: 0 }, dashes: 0,
      action: null, dash: null, readyAt: .5 + index * .12, stunnedUntil: 0, frozenUntil: 0, chilledUntil: 0,
      hastedUntil: 0, safeUntil: 0, detour: 0, fleetUntil: 0, hinderedUntil: 0, pinnedUntil: 0, counterUntil: 0, riposte: false, lastStanceHit: -9, lastHurt: -9,
      cooldowns: {}, novaReady: 0, strafe: index ? 1 : -1, strafeUntil: 0, threatSeen: null, stride: 0, gait: 0,
      dead: false, dealt: 0, escapes: 0, nextClose: 0, kickReady: 2, bashReady: stats?.milestones ? 0 : 2, altReady: 1.5, guardDownUntil: 0,
      stats, glances: 0,
      // A boss with spells: when each is ready again, and when it may next cast anything.
      ...(kit.casts ? { castReady: {}, nextCast: CAST_FIRST, castLast: {} } : null),
      training: stats?.milestones ? {
        ready: {}, gap: new Map(), dashUntil: 0, blinkUntil: 0, evasive: false, blockFoe: null,
        counterBash: false, shieldbreakerUntil: 0, wardUntil: 0, fastStaggerUntil: 0
      } : null
    };
  }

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

  const emit = (duel, type, data) => duel.events.push({ type, time: duel.time, ...data });

  function useMilestone(duel, f, id, cooldown = Infinity) {
    const name = f.stats?.milestones?.[id];
    if (!name || (f.training.ready[id] ?? 0) > duel.time) return false;
    if (cooldown) f.training.ready[id] = duel.time + cooldown;
    emit(duel, 'technique', { who: f.index, name });
    return true;
  }
  const enemiesOf = (duel, f) => duel.fighters.filter(o => o.team !== f.team);
  const alliesOf = (duel, f) => duel.fighters.filter(o => o.team === f.team && o !== f && !o.dead);
  // The rival this fighter is dealing with: chosen by pickTarget, kept between choices.
  function other(duel, f) {
    const foes = enemiesOf(duel, f);
    if (foes.length === 1) return foes[0];
    if (!f.target || f.target.dead || duel.time >= f.retargetAt) {
      const alive = foes.filter(o => !o.dead);
      // Someone still climbing out of the floor is only chosen when nobody else is up.
      const up = alive.filter(o => !rising(duel, o));
      if (alive.length) f.target = pickTarget(duel, f, up.length ? up : alive);
      else f.target ||= foes[0];
      f.retargetAt = duel.time + .5 + duel.random() * .3;
    }
    return f.target;
  }
  // Team sense in choosing a rival: a melee fighter weighs distance heavily, a shooter barely. Both
  // finish off the wounded, punish a stagger, peel an enemy blade off a teammate (above all off a
  // shooter), answer a blade that is on them, and keep their rival unless another is clearly better.
  function pickTarget(duel, f, alive) {
    const ranged = styleOf(f) !== 'melee';
    const friends = alliesOf(duel, f);
    let best = alive[0], bestScore = Infinity;
    for (const o of alive) {
      const d = dist(f, o), blade = styleOf(o) === 'melee';
      let score = d * (ranged ? .35 : 1) + o.hp / o.maxHP * 3;
      if (helpless(duel, o)) score -= 1.5;
      for (const a of friends) if (blade && dist(o, a) < 2.6) score -= styleOf(a) !== 'melee' ? 2.5 : 1.2;
      if (blade && d < 2.8) score -= ranged ? 3 : 1.5;
      if (ranged && !lineOfSight(f, o, .3)) score += 2.5;
      if (o === f.target) score -= 1;
      if (score < bestScore) { bestScore = score; best = o; }
    }
    return best;
  }

  // A teammate standing on the line of fire to the rival.
  function blockingAlly(duel, f, rival) {
    const dx = rival.x - f.x, dy = rival.y - f.y, len2 = dx * dx + dy * dy || 1;
    return alliesOf(duel, f).find(a => {
      const t = ((a.x - f.x) * dx + (a.y - f.y) * dy) / len2;
      return t > .05 && t < .95 && Math.hypot(f.x + dx * t - a.x, f.y + dy * t - a.y) < radius + .2;
    });
  }
  const ownerTeam = (duel, p) => duel.fighters[p.owner].team;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Share of incoming shots a rated fighter reads and sidesteps (see reads and juke).
  const READ_SHOT = .4;
  // The Fight Sim's own fighters have no hit roll, so they read a different share.
  const READ_UNRATED = .7;
  const readChance = f => f.stats ? READ_SHOT : READ_UNRATED;
  const shieldUp = f => f.shieldHits > 0 && !weapons[f.weapon].twoHanded;
  const defense = f => 30 + armors[f.kit.armor].defense + (shieldUp(f) ? shields[f.kit.shield].defense : 0);
  const stanceLimit = f => f.stats ? 59 + defense(f) * .23 + .3 * f.stats.d : 59 + defense(f) * .23;
  // A rated blow (both sides have stats): the chance it lands cleanly, as in idle/src/rules/combat.ts
  // hitChance. Equal ratings give 75%; a miss still lands, as a glance.
  const hitChance = (ar, dr) => Math.min(.97, Math.max(.05, 1 / (1 + (dr / ar) ** 1.5 / 3)));
  // Share of a rated blow that gets through: 100 / (100 + Armor). Magic and piercing blows meet half.
  const through = (f, hit) => {
    const rating = f.stats.armor + (shieldUp(f) ? f.stats.shield : 0);
    return 100 / (100 + (hit.style === 'magic' || hit.pierce ? rating / 2 : rating));
  };
  const mobility = (duel, f) => armors[f.kit.armor].mobility * (shieldUp(f) ? shields[f.kit.shield].mobility : 1)
    * (f.hastedUntil > duel.time ? 1.18 : 1) * (f.fleetUntil > duel.time ? 1.25 : 1)
    * (Math.max(f.hinderedUntil, f.pinnedUntil) > duel.time ? .62 : 1) * (f.chilledUntil > duel.time ? .66 : 1) * (f.haste || 1);
  const helpless = (duel, f) => f.dead || f.stunnedUntil > duel.time || f.frozenUntil > duel.time;
  // Just arrived in a wave: it can't act or be hit until it is out of the floor.
  const rising = (duel, f) => f.spawnUntil > duel.time;
  // Long bouts turn into sudden death so two cautious fighters cannot circle forever.
  const frenzy = duel => 1 + Math.max(0, duel.time - 45) * .025;

  // ---- Obstacles ----
  // A circle is { x, y, r }; a wall is { x, y, x2, y2, r }, a line with rounded ends.

  // The point of an obstacle's middle line nearest to (x, y): a circle's centre, or a point on a wall.
  function spine(o, x, y) {
    if (o.x2 === undefined) return o;
    const dx = o.x2 - o.x, dy = o.y2 - o.y;
    const t = clamp(((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy), 0, 1);
    return { x: o.x + dx * t, y: o.y + dy * t };
  }

  // Closest approach between the segment from -> to and an obstacle's middle line, and where along
  // from -> to (0..1) it happens.
  function approach(o, from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len2 = dx * dx + dy * dy || 1;
    if (o.x2 === undefined) {
      const t = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / len2, 0, 1);
      return { gap: Math.hypot(from.x + dx * t - o.x, from.y + dy * t - o.y), t };
    }
    // Two segments: crossing, or else the nearest of the four end-to-segment distances.
    const ex = o.x2 - o.x, ey = o.y2 - o.y, cross = dx * ey - dy * ex;
    if (cross) {
      const t = ((o.x - from.x) * ey - (o.y - from.y) * ex) / cross, u = ((o.x - from.x) * dy - (o.y - from.y) * dx) / cross;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { gap: 0, t };
    }
    let best = { gap: Infinity, t: 0 };
    for (const end of [{ x: o.x, y: o.y }, { x: o.x2, y: o.y2 }]) {
      const t = clamp(((end.x - from.x) * dx + (end.y - from.y) * dy) / len2, 0, 1);
      const gap = Math.hypot(from.x + dx * t - end.x, from.y + dy * t - end.y);
      if (gap < best.gap) best = { gap, t };
    }
    for (const [end, t] of [[from, 0], [to, 1]]) {
      const p = spine(o, end.x, end.y), gap = Math.hypot(end.x - p.x, end.y - p.y);
      if (gap < best.gap) best = { gap, t };
    }
    return best;
  }

  // Shots and sight: blocked by tall obstacles only. A low one (a pit, a balustrade) is seen over.
  function lineOfSight(from, to, pad = .12) {
    return arena.obstacles.every(o => o.low || approach(o, from, to).gap > o.r + pad);
  }

  // Walking: blocked by every obstacle.
  function pathClear(from, to, pad = .12) {
    return arena.obstacles.every(o => approach(o, from, to).gap > o.r + pad);
  }

  // Keeps a point on the floor and out of obstacles. Returns true when it hit the outer wall.
  function constrain(body, r = radius * (body.size || 1)) {
    let wall = false;
    const a = arena.a - r, b = arena.b - r;
    const d = Math.hypot(body.x / a, body.y / b);
    if (d > 1) { body.x /= d; body.y /= d; wall = true; }
    for (const o of arena.obstacles) {
      const p = spine(o, body.x, body.y);
      const gap = Math.hypot(body.x - p.x, body.y - p.y), min = o.r + r;
      if (gap < min) {
        const [ux, uy] = unit(body.x - p.x, body.y - p.y);
        body.x = p.x + ux * min; body.y = p.y + uy * min;
        wall = true;
      }
    }
    return wall;
  }

  // How good a spot is to flee to: far from the rival, not pinned against the wall.
  function escapeScore(x, y, rival) {
    const spot = { x, y };
    constrain(spot);
    const edge = Math.hypot(spot.x / arena.a, spot.y / arena.b);
    return Math.hypot(spot.x - rival.x, spot.y - rival.y) - Math.max(0, edge - .62) * 7
      - Math.hypot(spot.x - x, spot.y - y) * .8;
  }

  function bestHeading(duel, f, rival, reach) {
    let best = 0, bestScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const angle = i / 16 * Math.PI * 2;
      const score = escapeScore(f.x + Math.cos(angle) * reach, f.y + Math.sin(angle) * reach, rival) + duel.random() * .8;
      if (score > bestScore) { bestScore = score; best = angle; }
    }
    return best;
  }

  function startDash(duel, f, angle, purpose) {
    const move = moves[f.move];
    if (f.charges < 1 || f.energy < move.energy || f.dash || f.rootUntil > duel.time || helpless(duel, f)) return false;
    if (f.charges === f.maxCharges) f.rechargeAt = duel.time + move.recharge * f.recharge;
    f.charges--;
    f.dashes++;
    f.energy -= move.energy;
    if (purpose !== 'close') f.escapes++;
    // A dash cancels the fighter's own attack, windup or recovery.
    f.action = null;
    const from = { x: f.x, y: f.y };
    const dx = Math.cos(angle), dy = Math.sin(angle);
    f.safeUntil = duel.time + move.safe;
    if (f.training) {
      f.training.dashUntil = duel.time + 2;
      if (f.move === 'blink') f.training.blinkUntil = duel.time + 2;
      if (purpose === 'evade') f.training.evasive = true;
    }
    // Getting away leaves a short burst of speed to open the gap.
    if (purpose === 'escape') f.fleetUntil = duel.time + 1.1;
    if (f.blessings?.ember) f.emberUntil = duel.time + f.blessings.ember.window;
    if (f.move === 'blink') {
      f.x += dx * move.distance; f.y += dy * move.distance;
      constrain(f);
      f.readyAt = Math.max(f.readyAt, duel.time + move.time);
      emit(duel, 'blink', { who: f.index, from, to: { x: f.x, y: f.y } });
      return true;
    }
    f.dash = { until: duel.time + move.time, vx: dx * move.distance / move.time, vy: dy * move.distance / move.time, kind: f.move };
    f.facing = angle;
    emit(duel, f.move, { who: f.index, from, angle });
    return true;
  }

  // ---- Attacks ----

  function supportScore(duel, f, spell) {
    const health = f.hp / f.maxHP;
    if (spell.heal) return health <= .62 ? 60 : 0;
    if (spell.absorb) return health <= .8 && !f.ward ? 34 : 0;
    if (spell.manaRestore) return f.mana <= 26 && health >= .45 ? 45 : 0;
    if (spell.energyRestore) return f.energy <= 45 && f.hastedUntil <= duel.time ? 30 : 0;
    return 0;
  }

  function spellCost(duel, f, spell) {
    return f.stats?.milestones?.ashStep && f.training.blinkUntil > duel.time ? spell.cost * .75 : spell.cost;
  }

  function pickSpell(duel, f, rival) {
    let best = 'spark', bestScore = spells.spark.damage;
    for (const key of f.kit.spells || []) {
      const spell = spells[key];
      if (f.mana < spellCost(duel, f, spell) || duel.time < (f.cooldowns[key] || 0)) continue;
      const support = supportScore(duel, f, spell);
      if (!support && !spell.damage) continue;
      const control = (spell.freeze && rival.frozenUntil <= duel.time ? 14 : 0) + (spell.chill && dist(f, rival) < 5 ? 5 : 0)
        + (spell.energyDrain && rival.energy > 30 ? 3 : 0) + (spell.lifesteal || 0) * (1 - f.hp / f.maxHP) * 20;
      const score = support || spell.damage + control + duel.random() * 5;
      if (score > bestScore) { bestScore = score; best = key; }
    }
    return best;
  }

  // How strong a fighter is with a weapon's style of attack. A rated fighter goes by its stats and
  // that weapon's tier; anyone else is surest with the style of their kit's own main weapon. Armor
  // cut for a style (a pelt for shooting, a cuirass for the blade) adds its edge.
  function strength(f, slot) {
    const style = weapons[f.kit[slot]].style, armor = armors[f.kit.armor];
    const edge = armor.style === style ? armor.power : 1;
    if (f.stats) return (slot === 'reserve' && f.stats.reserve ? f.stats.reserve : f.stats).power[style] * edge;
    return (weapons[kits[f.kitKey].weapon].style === style ? 1.15 : 1) * edge;
  }

  // The slot a fighter leads with: the main weapon, unless the backup is clearly stronger.
  function leadSlot(f) {
    if (f.kit.reserve === f.kit.weapon && !f.stats?.reserve) return 'weapon';
    return strength(f, 'reserve') > strength(f, 'weapon') * 1.15 ? 'reserve' : 'weapon';
  }

  // Which of the two weapon slots suits this moment. Called between attacks. Fighters lead with the
  // style they are stronger in and reach for the other only when the moment calls for it.
  function pickWeapon(duel, f, rival) {
    const lead = leadSlot(f), back = lead === 'weapon' ? 'reserve' : 'weapon';
    const leadKey = f.kit[lead], backKey = f.kit[back];
    // Two of the same weapon: only the numbers differ, so keep the better one in hand.
    if (leadKey === backKey) return lead;
    const main = weapons[leadKey], spare = weapons[backKey];
    const holdingSpare = f.holding === back;
    const d = dist(f, rival);
    // How much the backup gives up against the lead, so a weak one is drawn less eagerly.
    const worth = Math.min(1, strength(f, back) / strength(f, lead));
    if (main.style === 'melee' && spare.style !== 'melee') {
      // A couple of shots from range, then back to the blade.
      if (holdingSpare) return d < 3.2 || f.shots >= 2 ? lead : back;
      const stuck = styleOf(rival) === 'melee' ? d > 5 && duel.random() < .4 * worth : d > 4.5 && f.charges < 1;
      return stuck && lineOfSight(f, rival, .5) ? back : lead;
    }
    if (main.style !== 'melee') {
      // Shooters and mages draw steel only when caught with no escape left.
      if (holdingSpare) return d > 3.3 || f.charges > 0 ? lead : back;
      const novaFirst = main.style === 'magic' && duel.time >= f.novaReady;
      return d < 2.2 && f.charges < 1 && !novaFirst && styleOf(rival) === 'melee' ? back : lead;
    }
    // Two melee weapons: a spear gives way to a sword up close, a maul when the arms are tired.
    if (main.shape === 'thrust') return d < (holdingSpare ? 2.1 : 1.45) ? back : lead;
    if (rival.stunnedUntil > duel.time || rival.frozenUntil > duel.time) return lead;
    // A much weaker backup isn't worth a tired swap (and the swaps would only flip-flop).
    if (worth < .5) return lead;
    return f.energy < (holdingSpare ? 55 : 30) * worth ? back : lead;
  }

  function swapWeapon(duel, f, rival) {
    if (duel.time < f.swapReady || f.energy < switchCost) return false;
    const next = pickWeapon(duel, f, rival);
    if (next === f.holding) return false;
    f.holding = next;
    f.weapon = f.kit[next];
    if (f.training) f.move = styleMove[styleOf(f)];
    f.energy -= switchCost;
    f.shots = 0;
    f.swapReady = duel.time + 1.8;
    f.readyAt = duel.time + .22;
    emit(duel, 'swap', { who: f.index, weapon: f.weapon });
    return true;
  }

  function startAttack(duel, f, rival, kind = 'attack') {
    const weapon = weapons[f.weapon];
    const spellKey = kind === 'attack' && weapon.style === 'magic' ? pickSpell(duel, f, rival) : null;
    const spell = spells[spellKey];
    const bash = kind === 'bash', nova = kind === 'nova', kick = kind === 'kick';
    if (kick) return startKick(duel, f, rival);
    // The weapon's second attack: its own timing and shape, the rest from the weapon.
    const alt = kind === 'alt' ? weapon.alt : null;
    const move = alt ? { ...weapon, ...alt } : weapon;
    const cost = bash ? 14 : nova ? 8 : move.energy;
    const fatigue = clamp(f.energy / cost, 0, 1);
    const pace = (f.chilledUntil > duel.time ? 1.3 : 1) * (1.2 - .2 * fatigue) / (f.haste || 1);
    let windup = (bash ? .2 : nova ? .34 : spell ? .46 + (spell.cost > 30 ? .22 : 0) : move.windup) * pace;
    const recover = (bash ? .3 : nova ? .35 : move.recover) * pace;
    const trained = f.training;
    if (trained && !bash && !nova) {
      if (trained.evasive && useMilestone(duel, f, 'mastersTiming', 8)) windup *= .8;
      trained.evasive = false;
      if (weapon.style === 'ranged' && move.shape === 'bolt' && trained.dashUntil > duel.time && useMilestone(duel, f, 'snapDraw', 0)) {
        windup *= .8;
        trained.dashUntil = 0;
      }
      if (weapon.style === 'melee' && trained.counterBash) {
        windup *= .85;
        trained.counterBash = false;
        useMilestone(duel, f, 'counterBash', 0);
      }
    }
    if (!spell) f.energy = Math.max(0, f.energy - cost);
    if (alt) f.altReady = duel.time + alt.cooldown;
    f.facing = Math.atan2(rival.y - f.y, rival.x - f.x);
    f.action = {
      id: duel.nextId++, kind, spellKey, weapon: f.weapon, shape: bash ? 'arc' : nova ? 'nova' : spell && !spell.damage ? 'self' : move.shape,
      reach: bash ? 1.6 : nova ? 2.4 : move.reach, spread: bash ? 1.2 : move.spread, radius: move.radius,
      t: 0, windup, active: alt?.active || .1, recover, hit: false, angle: f.facing, aimed: false, fatigue, alt: !!alt,
      lunge: bash || nova || spell || move.shape !== 'thrust' ? 0 : (alt ? alt.lunge : weapon.lunge) || 0, lunged: 0,
      riposte: bash && f.riposte && f.counterUntil > duel.time,
      name: bash ? 'Shield bash' : nova ? 'Arcane burst' : spell ? spell.name : move.name
    };
    if (spell && trained) f.action.manaCost = spellCost(duel, f, spell);
    if (f.weapon === 'rapier' && kind === 'attack') {
      f.action.clip = f.lowPoint ? 'disengage' : 'thrust';
      f.lowPoint = !f.lowPoint;
    }
    if (bash) {
      f.riposte = false;
      f.counterUntil = 0;
      if (trained) {
        f.action.bashTarget = trained.blockFoe;
        f.bashReady = duel.time + 6;
        emit(duel, 'bash', { who: f.index });
      }
    }
    if (spell) emit(duel, 'cast', { who: f.index, spell: spellKey });
    if (alt) emit(duel, 'technique', { who: f.index, name: alt.name, weapon: f.weapon });
  }

  // A front kick: quick, unblockable, light on damage but heavy on knockback, so it drives the rival
  // off a shield, out of reach of a blade or into the wall. It also knocks the wind out of them.
  const kickMove = { cost: 12, windup: .22, active: .1, recover: .34, reach: 1.45, spread: 1.1, damage: 6, stance: 30, push: 1.6, winded: 16 };
  function startKick(duel, f, rival) {
    const pace = (f.chilledUntil > duel.time ? 1.3 : 1);
    f.energy = Math.max(0, f.energy - kickMove.cost);
    f.kickReady = duel.time + 3.4;
    f.facing = Math.atan2(rival.y - f.y, rival.x - f.x);
    f.action = {
      id: duel.nextId++, kind: 'kick', weapon: f.weapon, shape: 'kick', reach: kickMove.reach, spread: kickMove.spread,
      t: 0, windup: kickMove.windup * pace, active: kickMove.active, recover: kickMove.recover * pace, hit: false, angle: f.facing,
      aimed: false, fatigue: 1, name: 'Kick', shove: cornered(duel, f, rival, dist(f, rival))
    };
    if (f.action.shove) emit(duel, 'technique', { who: f.index, name: 'Shove', weapon: f.weapon });
  }

  // A shooter or caster with no dash left, backed against the outer wall by a blade standing on the
  // inside. Instead of standing there it slides along the wall, shoves or fires a quick snap shot.
  function cornered(duel, f, rival, d) {
    if (styleOf(f) === 'melee' || styleOf(rival) !== 'melee' || f.charges >= 1 || d > 3.2) return false;
    if (Math.hypot(f.x / arena.a, f.y / arena.b) < .78) return false;
    const [nx, ny] = unit(-f.x / (arena.a * arena.a), -f.y / (arena.b * arena.b));
    return (rival.x - f.x) / d * nx + (rival.y - f.y) / d * ny > .2;
  }

  // A melee dash that ends beside the rival flows into a quicker, harder blow.
  function dashStrike(duel, f, rival) {
    const weapon = weapons[f.weapon];
    if (weapon.style !== 'melee') return;
    if (helpless(duel, f) || rival.dead || f.energy < weapon.energy * .45
      || dist(f, rival) > weapon.reach + (weapon.shape === 'slam' ? .6 : .9)) return;
    startAttack(duel, f, rival);
    f.action.windup *= .5;
    f.action.power = 1.2;
    f.action.name = 'Dash-strike';
    emit(duel, 'dashstrike', { who: f.index });
  }

  // Whether the attack's current shape covers a body at this spot.
  // A long thrust carries the body forward as it lands: LUNGE_TIME seconds to cover action.lunge,
  // never into the rival's body.
  const LUNGE_TIME = .08;
  function lungeStep(duel, f, action, rival, dt) {
    let step = Math.min(action.lunge - action.lunged, action.lunge * dt / LUNGE_TIME);
    action.lunged += step;
    const room = dist(f, rival) - (radius * f.size + radius * rival.size) - .05;
    step = Math.max(0, Math.min(step, room));
    f.x += Math.cos(action.angle) * step;
    f.y += Math.sin(action.angle) * step;
  }

  function covers(f, action, target, pad = radius * target.size) {
    const dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy);
    if (action.shape === 'nova' || action.shape === 'spin') return d <= action.reach + pad;
    if (action.shape === 'slam') {
      return Math.hypot(target.x - f.x - Math.cos(action.angle) * action.reach,
        target.y - f.y - Math.sin(action.angle) * action.reach) <= action.radius + pad * .5;
    }
    if (d > action.reach + pad) return false;
    return d < radius * 1.6 || Math.abs(angleDiff(Math.atan2(dy, dx), action.angle)) <= action.spread / 2 + pad / Math.max(d, 1) * .6;
  }

  function release(duel, f, action) {
    if (action.kind === 'cast') return releaseCast(duel, f, action);
    const rival = other(duel, f);
    const weapon = weapons[action.weapon];
    const spell = spells[action.spellKey];
    if (spell) {
      const cost = action.manaCost ?? spell.cost;
      f.mana -= cost;
      if (cost < spell.cost) {
        f.training.blinkUntil = 0;
        useMilestone(duel, f, 'ashStep', 0);
      }
      if (useMilestone(duel, f, 'ward', 12)) f.training.wardUntil = duel.time + 4;
      if (spell.cooldown) f.cooldowns[action.spellKey] = duel.time + spell.cooldown;
    }
    if (action.shape === 'self') return applySupport(duel, f, spell);
    if (action.shape === 'bolt') {
      const alt = action.alt ? weapon.alt : null;
      const speed = spell?.speed || alt?.speed || weapon.speed;
      const jitter = spell ? .025 : (weapon.style === 'ranged' ? (dist(f, rival) < 2.6 ? .2 : .05) : .05) + (alt?.wild || 0);
      const count = alt?.count || 1;
      // A lob comes down where the rival stands instead of flying on to the wall.
      const range = alt?.lob ? clamp(dist(f, rival) - .5, .8, weapon.reach) : weapon.reach;
      for (let i = 0; i < count; i++) {
        const angle = action.angle + (i - (count - 1) / 2) * (alt?.fan || 0) + (duel.random() - .5) * jitter * 2;
        duel.projectiles.push({
          id: duel.nextId++, owner: f.index, x: f.x + Math.cos(angle) * .7, y: f.y + Math.sin(angle) * .7,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: range / speed + (alt?.lob ? 0 : .25),
          flight: range / speed, spellKey: action.spellKey, weapon: action.weapon, rating: f.stats ? rating(f) : null, fatigue: action.fatigue, alt: !!alt, lob: !!alt?.lob,
          // In a volley only the middle arrow counts a dodge, so one volley reads as one shot.
          passed: i !== Math.floor(count / 2),
          homing: spell ? .9 : 0, crowded: !spell && dist(f, rival) < 2.6, target: rival.index
        });
      }
      if (!spell) f.shots++;
      emit(duel, 'shoot', { who: f.index, spell: action.spellKey });
      return;
    }
    emit(duel, 'swing', { who: f.index, shape: action.shape, angle: action.angle, reach: action.reach, spread: action.spread, radius: action.radius, heavy: action.alt ? weapon.alt.heavy : weapon.heavy, alt: action.alt });
  }

  function applySupport(duel, f, spell) {
    let text;
    // A rated caster's Magic scales heals and wards like spell damage.
    const boost = f.stats ? rating(f).power.magic : 1;
    if (spell.heal) {
      const amount = Math.min(Math.round(spell.heal * armors[f.kit.armor].power * 1.2 * boost), f.maxHP - f.hp);
      f.hp += amount;
      text = '+' + amount;
    } else if (spell.absorb) {
      f.ward = Math.round(spell.absorb * 1.3 * boost);
      f.wardUntil = duel.time + spell.duration;
      f.wardColor = spell.color;
      text = 'WARDED';
    } else if (spell.manaRestore) {
      f.mana = Math.min(f.maxMana, f.mana + spell.manaRestore);
      f.hp = Math.max(1, f.hp - spell.hpCost);
      secondWind(duel, f);
      text = '+MANA';
    } else {
      f.energy = Math.min(100, f.energy + spell.energyRestore);
      f.hastedUntil = duel.time + spell.haste;
      text = 'TAILWIND';
    }
    emit(duel, 'support', { who: f.index, color: spell.color, text, name: spell.name });
  }

  // ---- Floor warnings and boss spells (the catacombs) ----
  // A warning marks floor that is about to hurt: a circle { x, y, r }, several of one size { spots, r },
  // lanes { x, y, angles, reach, half } or a cone { x, y, cone, spread, reach }. It strikes at `at` and is
  // gone at `until`. team is who made it and is safe from it (null: nobody is). A `lasting` one is a
  // burning pool: it is there to be walked round.
  function inWarning(w, x, y, pad = 0) {
    if (w.spots) return w.spots.some(p => Math.hypot(x - p.x, y - p.y) < w.r + pad);
    if (w.cone !== undefined) {
      const d = Math.hypot(x - w.x, y - w.y);
      return d < .8 + pad || d < w.reach + pad && Math.abs(angleDiff(Math.atan2(y - w.y, x - w.x), w.cone)) < w.spread / 2 + pad / d;
    }
    if (!w.angles) return Math.hypot(x - w.x, y - w.y) < w.r + pad;
    return w.angles.some(angle => {
      const c = Math.cos(angle), s = Math.sin(angle);
      const along = clamp((x - w.x) * c + (y - w.y) * s, 0, w.reach);
      return Math.hypot(x - w.x - c * along, y - w.y - s * along) < w.half + pad;
    });
  }

  // How often a fighter notices a warning under it: champions mostly, creatures seldom.
  const HEED = { champion: .8, creature: .3 };
  const HEED_PAD = .25, WARY_PAD = .9;
  // Seconds a fighter gives themselves to get out of a pool that is already burning.
  const LINGER = .8;
  // A fighter's answer to the warnings around it, rolled once for each. Null when it carries on as usual;
  // otherwise { x, y } is the heading to walk (none: stand clear and wait), with the distance to safety
  // and the seconds left. Spells and traps both mark the floor this way.
  function heed(duel, f) {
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
        if (constrain(spot, r) || !safe(spot.x, spot.y, HEED_PAD) || !pathClear(f, spot, r * .8)) continue;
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

  // Seconds before a boss's first spell, and between one spell and the next.
  const CAST_FIRST = 2, CAST_GAP = 2.2;
  const feared = (duel, f) => f.fearUntil > duel.time;
  const FEAR_IMMUNE = 8;

  // Spells thrown along a line of sight.
  const AIMED = ['fan', 'chain', 'cone'];

  // Picks among the spells that fit the distance: the one unused longest. False leaves the boss to its bite.
  function tryCast(duel, f, rival, d) {
    if (duel.time < f.nextCast || rising(duel, rival)) return false;
    const ready = f.kit.casts.filter(c => duel.time >= (f.castReady[c.key] || 0) && d >= c.min && d <= c.max
      // A howl no rival can be scared by is not worth the breath, nor fire into a pillar.
      && !((c.fear || c.root) && rival.fearSafeUntil > duel.time + c.windup) && (!AIMED.includes(c.shape) || lineOfSight(f, rival, .3)));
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
    const floor = (x, y, r = radius) => { const spot = { x, y }; constrain(spot, r); return spot; };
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

  function breakStance(duel, f, duration) {
    f.stance = 0;
    f.action = null;
    const shortened = f.training?.fastStaggerUntil > duel.time || useMilestone(duel, f, 'holdFast');
    f.stunnedUntil = duel.time + duration * (shortened ? .6 : 1);
    if (shortened) f.training.fastStaggerUntil = f.stunnedUntil;
    f.readyAt = f.stunnedUntil + .08;
    emit(duel, 'stagger', { who: f.index });
  }

  function addStance(duel, f, amount) {
    // A boss in the middle of a spell can't be staggered out of it.
    if (f.stunnedUntil > duel.time || f.dead || f.action?.kind === 'cast') return false;
    f.stance += amount;
    f.lastStanceHit = duel.time;
    if (f.stance < stanceLimit(f)) return false;
    breakStance(duel, f, 1.05);
    return true;
  }

  function hitMilestones(duel, attacker, defender, hit, glance) {
    if (glance) return useMilestone(duel, attacker, 'sureCut', 8) ? .4 : .25;
    let power = 1;
    if (defender.stunnedUntil > duel.time && attacker.training.gap.get(defender.index) !== defender.stunnedUntil
      && useMilestone(duel, attacker, 'findTheGap', 0)) {
      attacker.training.gap.set(defender.index, defender.stunnedUntil);
      power *= 1.1;
    }
    const action = defender.action;
    if (hit.projectile && hit.style === 'ranged' && action && !action.hit && ['attack', 'alt'].includes(action.kind)
      && weapons[action.weapon].style === 'melee' && action.t >= action.windup + action.active
      && useMilestone(duel, attacker, 'deadeye', 12)) power *= 1.2;
    return power;
  }

  const secondWind = (duel, f) => {
    if (f.hp > 0 && f.hp < f.maxHP * .35 && useMilestone(duel, f, 'secondWind')) f.stance *= .75;
  };

  // Resolves one blow. dir is the direction it travels, used for blocking, knockback and blood.
  function strike(duel, attacker, defender, hit) {
    if (defender.dead || attacker.dead && !hit.projectile || rising(duel, defender)) return 'none';
    // Rated blows roll Attack against Defence first. A miss is a glance: a quarter of the damage and
    // half the stance, never critical, and it neither freezes nor knocks a windup aside, so a watched
    // blow never passes through a body.
    const rated = !!(attacker.stats && defender.stats);
    // A unique weapon's signature (idle/src/rules/signatures.ts) works in rated bouts only.
    const sig = rated && !hit.kick && !hit.bash && !hit.dot ? (hit.rating || rating(attacker)).sig : null;
    const glance = rated && !hit.sure && duel.random() >= hitChance((hit.rating || rating(attacker)).ar * blindness(duel, attacker), defender.stats.dr);
    if (rated) hit = { ...hit, stance: hit.stance * attacker.stats.stance[hit.style] * (glance ? .5 : 1), ...(sig?.pierce ? { pierce: true } : null) };
    if (hit.heavy && attacker.stats?.milestones?.heavyHand) hit.stance *= 1.15;
    const facingBlow = Math.abs(angleDiff(defender.facing, Math.atan2(-hit.dirY, -hit.dirX))) < 1.25;
    const guard = shields[defender.kit.shield];
    const busy = defender.action && (defender.action.t < defender.action.windup + defender.action.active || !['attack', 'alt'].includes(defender.action.kind));
    if (shieldUp(defender) && facingBlow && !busy && !defender.dash && !feared(duel, defender) && !helpless(duel, defender) && !(defender.guardDownUntil > duel.time)
      && defender.energy >= guard.energy && !hit.unblockable && duel.random() < hit.block + guard.block) {
      return blocked(duel, attacker, defender, hit);
    }
    if (!feared(duel, defender) && canParry(duel, attacker, defender, hit, facingBlow, busy) && duel.random() < parryChance(defender)) {
      return parried(duel, attacker, defender, hit);
    }
    const armor = armors[defender.kit.armor];
    const absorption = rated || hit.style === 'magic' || hit.pierce ? 1 : 1 - Math.max(0, defense(defender) - 45) / 275;
    const rear = Math.abs(angleDiff(defender.facing, Math.atan2(hit.dirY, hit.dirX))) < .9;
    const critical = !glance && (rear || duel.random() < .09 + (sig?.kind === 'whistle' ? sig.chance : 0));
    let power = rated && attacker.training ? hitMilestones(duel, attacker, defender, hit, glance) : glance ? .25 : 1;
    // A signature that changes this blow is announced after the blow itself, so its name reads above the number.
    const announce = [];
    if (sig) power *= sigPower(duel, attacker, defender, hit, sig, glance, power, announce);
    let damage = rated
      ? Math.max(1, Math.round((hit.damage + duel.random() * 4) * (hit.rating || rating(attacker)).power[hit.style] * through(defender, hit)
        * armor.taken[hit.style] * (armors[attacker.kit.armor].style === hit.style ? armors[attacker.kit.armor].power : 1)
        * (critical ? 1.28 : 1) * (defender.stunnedUntil > duel.time ? 1.15 : 1) * frenzy(duel) * power))
      : Math.max(1, Math.round((hit.damage + duel.random() * 4) * (hit.style === 'magic' ? 1 + (shields[attacker.kit.shield].magicDamage || 0) / 100 : 1) * armor.taken[hit.style] * absorption
        * (armors[attacker.kit.armor].style === hit.style ? armors[attacker.kit.armor].power : 1)
        * (critical ? 1.28 : 1) * (defender.stunnedUntil > duel.time ? 1.15 : 1) * frenzy(duel)));
    if (glance) attacker.glances++;
    const fury = attacker.blessings?.fury;
    if (fury && attacker.hp < attacker.maxHP * fury.below) damage = Math.round(damage * (1 + fury.bonus));
    let warded = Math.min(defender.ward, damage);
    defender.ward -= warded;
    if (defender.training?.wardUntil > duel.time && damage > warded) {
      warded += Math.min(10, damage - warded);
      defender.training.wardUntil = 0;
    }
    damage = Math.min(damage - warded, defender.hp);
    defender.hp -= damage;
    defender.lastHurt = duel.time;
    attacker.dealt += damage;
    const spell = spells[hit.spellKey];
    emit(duel, 'hit', {
      who: defender.index, by: attacker.index, damage, warded, critical, rear, crowded: !!hit.crowded, style: hit.style, color: spell?.color,
      dirX: hit.dirX, dirY: hit.dirY, heavy: hit.heavy, kick: hit.kick, x: defender.x, y: defender.y, ...(rated ? { glance } : null)
    });
    if (spell && damage) {
      if (spell.chill) defender.chilledUntil = duel.time + spell.chill;
      if (spell.freeze && !glance) {
        defender.frozenUntil = duel.time + spell.freeze;
        defender.action = null;
        defender.dash = null;
        emit(duel, 'freeze', { who: defender.index });
      }
      if (spell.lifesteal) {
        const healed = Math.min(Math.round(damage * spell.lifesteal), attacker.maxHP - attacker.hp);
        if (healed > 0 && !attacker.dead) { attacker.hp += healed; emit(duel, 'heal', { who: attacker.index, amount: healed }); }
      }
      if (spell.energyDrain) defender.energy = Math.max(0, defender.energy - spell.energyDrain);
      if (useMilestone(duel, attacker, 'echo')) {
        const echo = Math.min(defender.hp, Math.round(damage * .3));
        if (echo) {
          defender.hp -= echo;
          attacker.dealt += echo;
          emit(duel, 'hit', { who: defender.index, by: attacker.index, damage: echo, style: 'magic', color: spell.color, x: defender.x, y: defender.y });
        }
      }
    }
    for (const data of announce) sigEvent(duel, attacker, defender, sig, data);
    // A killing blow is already a death: only Reap still feeds on it.
    if (sig && damage && !glance && (defender.hp > 0 || sig.kind === 'reap')) sigOnHit(duel, attacker, defender, hit, sig, damage, critical);
    if (attacker.blessings && damage && !glance) boonOnHit(duel, attacker, defender, hit, damage);
    if (defender.dead) return 'kill';
    secondWind(duel, defender);
    if (hit.winded) defender.energy = Math.max(0, defender.energy - hit.winded);
    if (hit.guardBreak) lowerGuard(duel, defender, hit.guardBreak);
    // Bashes and kicks knock a windup out of the rival's hands.
    const busyWith = defender.action;
    // A heavy two-handed swing is committed: a quick jab or riposte cannot knock it aside, only a kick,
    // a shield bash or another heavy blow.
    const committed = busyWith && ['attack', 'alt'].includes(busyWith.kind) && (busyWith.alt ? weapons[busyWith.weapon].alt.heavy : weapons[busyWith.weapon].heavy);
    if (hit.interrupt && !glance && busyWith && busyWith.kind !== 'cast' && busyWith.t < busyWith.windup && !defender.dead && !(committed && !hit.kick && !hit.bash && !hit.heavy)) {
      defender.action = null;
      defender.readyAt = Math.max(defender.readyAt, duel.time + .3);
      emit(duel, 'interrupt', { who: defender.index, name: busyWith.name });
    }
    // A heavy weapon moves the body in the direction of the blow.
    const push = hit.push || (hit.heavy ? 1.5 : hit.style === 'melee' ? .45 : .18);
    if (hit.hinder && damage) defender.hinderedUntil = duel.time + hit.hinder;
    if (!glance && hit.projectile && hit.style === 'ranged' && useMilestone(duel, attacker, 'pinningShot', 10)) {
      defender.pinnedUntil = duel.time + 1;
    }
    defender.vx += hit.dirX * push * 7;
    defender.vy += hit.dirY * push * 7;
    if (!glance && attacker.training) {
      if (hit.bash) {
        attacker.training.counterBash = !!attacker.stats.milestones.counterBash;
        if (attacker.stats.milestones.shieldbreaker) attacker.training.shieldbreakerUntil = duel.time + 2;
      } else if (hit.style === 'melee' && !hit.kick && attacker.training.shieldbreakerUntil > duel.time) {
        hit.stance *= 1.15;
        attacker.training.shieldbreakerUntil = 0;
        useMilestone(duel, attacker, 'shieldbreaker', 0);
      }
      if (hit.heavy && attacker.action && useMilestone(duel, attacker, 'followThrough', 8)) {
        attacker.action.recover = Math.max(0, attacker.action.recover - .15);
      }
    }
    if (defender.hp <= 0) {
      slay(duel, attacker, defender, hit);
      return 'kill';
    }
    const staggered = addStance(duel, defender, hit.stance * (critical ? 1.2 : 1) * (damage ? 1 : .35));
    if (staggered) earthshaker(duel, attacker, defender, hit);
    if (push > 1) defender.slamming = duel.time + .35;
    return 'hit';
  }

  function slay(duel, attacker, defender, hit) {
    defender.dead = true;
    defender.action = null;
    defender.dash = null;
    if (duel.winner === null && !duel.fighters.some(o => o.team === defender.team && !o.dead) && !waveLeft(duel, defender.team)) duel.winner = attacker.team;
    emit(duel, 'death', { who: defender.index, by: attacker.index, dirX: hit.dirX, dirY: hit.dirY, heavy: hit.heavy, style: hit.style });
  }

  // ---- Signatures: the named unique weapons' own rules (rated bouts only) ----
  const blindness = (duel, f) => f.blind && f.blind.until > duel.time ? 1 - f.blind.accuracy : 1;
  const sigState = f => f.sigState ||= { chain: 0, chainUntil: 0, chainOn: -1, beats: 0 };
  const sigEvent = (duel, attacker, defender, sig, data) =>
    emit(duel, 'signature', { who: attacker.index, target: defender.index, kind: sig.kind, name: sig.name, color: sig.color, x: defender.x, y: defender.y, ...data });

  // A multiplier on this blow's damage before armor. It may also raise the blow's stance and push.
  function sigPower(duel, attacker, defender, hit, sig, glance, power, announce) {
    const state = sigState(attacker);
    if (sig.kind === 'clearSight') {
      if (!glance) return 1;
      announce.push({});
      return Math.max(1, sig.chance / power);
    }
    if (glance) return 1;
    if (sig.kind === 'undertow') hit.stance *= sig.stance;
    if (sig.kind === 'standard' && hit.zone === 'tip') {
      hit.stance *= sig.stance;
      hit.push = Math.max(hit.push || 0, 1.2);
      announce.push({ dirX: hit.dirX, dirY: hit.dirY });
      return sig.bonus;
    }
    if (sig.kind === 'cadence' && ++state.beats % sig.every === 0) {
      hit.stance *= sig.stance;
      announce.push({ beat: sig.every });
      return sig.bonus;
    }
    if (sig.kind === 'rattle') {
      const going = state.chainUntil > duel.time && state.chainOn === defender.index;
      state.chain = going ? state.chain + 1 : 0;
      state.chainOn = defender.index;
      state.chainUntil = duel.time + sig.window;
      const bonus = Math.min(sig.max, state.chain * sig.step);
      if (bonus) announce.push({ stack: state.chain });
      return 1 + bonus;
    }
    return 1;
  }

  // What a clean, damaging blow does after it lands.
  function sigOnHit(duel, attacker, defender, hit, sig, damage, critical) {
    const t = duel.time;
    if (sig.kind === 'whistle') {
      if (critical) sigEvent(duel, attacker, defender, sig, {});
    } else if ((sig.kind === 'bleed' || sig.kind === 'burn') && !(sig.heavyOnly && !hit.heavy) && !defender.dead) {
      defender.dots ||= [];
      const old = defender.dots.find(d => d.by === attacker.index && d.kind === sig.kind);
      const left = (old ? old.perTick * old.ticks : 0) + damage * sig.share, ticks = Math.max(1, Math.round(sig.secs / DOT_TICK));
      defender.dots = defender.dots.filter(d => d !== old);
      // A fresh wound keeps the old one's beat, so fast blows never postpone its ticks.
      defender.dots.push({ by: attacker.index, kind: sig.kind, perTick: left / ticks, ticks, next: old ? old.next : t + DOT_TICK, color: sig.color, heal: sig.heal || 0, carry: old ? old.carry : 0 });
      sigEvent(duel, attacker, defender, sig, {});
    } else if (sig.kind === 'reap') {
      const healed = Math.min(Math.round(damage * sig.share), attacker.maxHP - attacker.hp);
      if (healed > 0 && !attacker.dead) {
        attacker.hp += healed;
        sigEvent(duel, attacker, defender, sig, { amount: healed, fromX: defender.x, fromY: defender.y });
        emit(duel, 'heal', { who: attacker.index, amount: healed, name: sig.name });
      }
    } else if (defender.dead) {
      return;
    } else if (sig.kind === 'behead') {
      // The rare execution: a blow that leaves too little life finishes the foe outright.
      if (defender.hp >= defender.maxHP * sig.below) return;
      sigEvent(duel, attacker, defender, sig, { dirX: hit.dirX, dirY: hit.dirY });
      attacker.dealt += defender.hp;
      defender.hp = 0;
      slay(duel, attacker, defender, { ...hit, heavy: true });
    } else if (sig.kind === 'undertow') {
      defender.vx -= hit.dirX * sig.pull * 7;
      defender.vy -= hit.dirY * sig.pull * 7;
      defender.hinderedUntil = Math.max(defender.hinderedUntil, t + sig.secs);
      sigEvent(duel, attacker, defender, sig, { dirX: hit.dirX, dirY: hit.dirY, until: t + sig.secs });
    } else if (sig.kind === 'chill') {
      defender.chilledUntil = Math.max(defender.chilledUntil, t + sig.secs);
      sigEvent(duel, attacker, defender, sig, {});
    } else if (sig.kind === 'smoke') {
      defender.blind = { until: t + sig.secs, accuracy: sig.accuracy };
      sigEvent(duel, attacker, defender, sig, { until: t + sig.secs });
    } else if (sig.kind === 'toll') {
      defender.pinnedUntil = Math.max(defender.pinnedUntil, t + sig.secs);
      sigEvent(duel, attacker, defender, sig, { until: t + sig.secs });
    } else if (sig.kind === 'arc' && duel.random() < sig.chance) {
      const others = enemiesOf(duel, attacker).filter(o => !o.dead && o !== defender && !rising(duel, o));
      const to = others.length ? others.reduce((a, b) => dist(a, defender) < dist(b, defender) ? a : b) : defender;
      const bolt = Math.min(to.hp, Math.max(1, Math.round(damage * sig.bonus)));
      sigEvent(duel, attacker, to, sig, { fromX: defender.x, fromY: defender.y });
      to.hp -= bolt;
      to.lastHurt = t;
      attacker.dealt += bolt;
      const [dirX, dirY] = unit(to.x - attacker.x, to.y - attacker.y);
      emit(duel, 'hit', { who: to.index, by: attacker.index, damage: bolt, style: 'magic', color: sig.color, x: to.x, y: to.y, dirX, dirY });
      if (to.hp <= 0) slay(duel, attacker, to, { dirX, dirY, style: 'magic' });
    }
  }

  // ---- Boons: the blessings a fighter holds (data.js boons) ----
  function boonOnHit(duel, attacker, defender, hit, damage) {
    for (const [key, boon] of Object.entries(attacker.blessings)) applyBoon(duel, attacker, defender, key, boon, damage);
  }

  function applyBoon(duel, attacker, defender, key, boon, damage) {
    const call = (to, data) => emit(duel, 'signature', { who: attacker.index, target: to.index, kind: data.kind, name: boon.name, color: boon.color, x: to.x, y: to.y, boon: true, ...data });
    if (key === 'leech') {
      const healed = Math.min(Math.round(damage * boon.share), attacker.maxHP - attacker.hp);
      if (healed > 0 && !attacker.dead) {
        attacker.hp += healed;
        emit(duel, 'heal', { who: attacker.index, amount: healed, name: boon.name });
      }
    } else if (defender.dead) {
      return;
    } else if (key === 'ember' && attacker.emberUntil > duel.time) {
      attacker.emberUntil = 0;
      defender.dots ||= [];
      const ticks = Math.round(boon.burnSecs / DOT_TICK);
      defender.dots.push({ by: attacker.index, kind: 'burn', perTick: damage * boon.burnShare / ticks, ticks, next: duel.time + DOT_TICK, color: boon.color, heal: 0, carry: 0 });
      call(defender, { kind: 'burn' });
    } else if (key === 'storm' && ++attacker.boonCount % boon.every === 0) {
      const others = enemiesOf(duel, attacker).filter(o => !o.dead && o !== defender && !rising(duel, o));
      const to = others.length ? others.reduce((a, b) => dist(a, defender) < dist(b, defender) ? a : b) : defender;
      const bolt = Math.min(to.hp, Math.max(1, Math.round(damage * boon.bonus)));
      call(to, { kind: 'arc', fromX: defender.x, fromY: defender.y });
      to.hp -= bolt;
      to.lastHurt = duel.time;
      attacker.dealt += bolt;
      const [dirX, dirY] = unit(to.x - attacker.x, to.y - attacker.y);
      emit(duel, 'hit', { who: to.index, by: attacker.index, damage: bolt, style: 'magic', color: boon.color, x: to.x, y: to.y, dirX, dirY });
      if (to.hp <= 0) slay(duel, attacker, to, { dirX, dirY, style: 'magic' });
    }
  }

  // Bleeding and burning tick twice a second, through armor, until the wound closes.
  const DOT_TICK = .5;
  function stepDots(duel) {
    for (const f of duel.fighters) {
      if (!f.dots?.length) continue;
      // Once the bout is decided, wounds stop ticking: the winner never bleeds out after the bell.
      if (f.dead || duel.winner !== null) { f.dots = []; continue; }
      for (const d of f.dots) {
        if (d.next > duel.time || f.dead) continue;
        d.next += DOT_TICK;
        d.ticks--;
        d.carry += d.perTick;
        const damage = Math.min(f.hp, Math.floor(d.carry));
        d.carry -= damage;
        if (!damage) continue;
        const by = duel.fighters[d.by];
        f.hp -= damage;
        f.lastHurt = duel.time;
        by.dealt += damage;
        emit(duel, 'dot', { who: f.index, by: d.by, damage, kind: d.kind, color: d.color, x: f.x, y: f.y });
        const healed = d.heal && !by.dead ? Math.min(Math.round(damage * d.heal), by.maxHP - by.hp) : 0;
        if (healed > 0) { by.hp += healed; emit(duel, 'heal', { who: by.index, amount: healed }); }
        if (f.hp <= 0) {
          const [dirX, dirY] = unit(f.x - by.x, f.y - by.y);
          slay(duel, by, f, { dirX, dirY, style: d.kind === 'burn' ? 'magic' : 'melee' });
        }
      }
      f.dots = f.dots.filter(d => d.ticks > 0);
    }
  }

  function earthshaker(duel, attacker, defender, hit) {
    if (!hit.heavy || !useMilestone(duel, attacker, 'earthshaker', 0)) return;
    defender.vx += hit.dirX * 3.5;
    defender.vy += hit.dirY * 3.5;
  }

  // A hooked or pinned shield hangs low for a while: no blocks, no bash.
  function lowerGuard(duel, f, duration) {
    if (!shieldUp(f) || f.dead) return;
    f.guardDownUntil = Math.max(f.guardDownUntil, duel.time + duration);
    f.counterUntil = 0;
    f.riposte = false;
    emit(duel, 'guardbreak', { who: f.index });
  }

  function blocked(duel, attacker, defender, hit) {
    const guard = shields[defender.kit.shield];
    defender.energy -= guard.energy;
    const perfect = !hit.projectile && duel.random() < .34;
    defender.counterUntil = duel.time + (perfect ? .9 : .55);
    defender.riposte = perfect;
    if (defender.training) {
      defender.training.blockFoe = dist(attacker, defender) < 1.8 ? attacker.index : null;
      if (defender.bashReady > duel.time && defender.hp < defender.maxHP * .3 && useMilestone(duel, defender, 'lastStand')) {
        defender.bashReady = duel.time;
      }
      if (useMilestone(duel, defender, 'steadyGuard', 6)) defender.energy = Math.min(100, defender.energy + 5);
    }
    if (!defender.action) defender.readyAt = Math.min(defender.readyAt, duel.time + .08);
    emit(duel, 'block', { who: defender.index, perfect, x: defender.x - hit.dirX * .6, y: defender.y - hit.dirY * .6, dirX: hit.dirX, dirY: hit.dirY });
    defender.vx += hit.dirX * (hit.heavy ? 4 : 2);
    defender.vy += hit.dirY * (hit.heavy ? 4 : 2);
    if (hit.breaks && !useMilestone(duel, defender, 'brace') && --defender.shieldHits === 0) emit(duel, 'shieldbreak', { who: defender.index });
    if (hit.guardBreak) lowerGuard(duel, defender, hit.guardBreak);
    const sunder = hit.heavy && attacker.stats?.milestones?.sunder ? 1.2 : 1;
    if (addStance(duel, defender, hit.stance * (perfect ? .2 : .5) * sunder)) earthshaker(duel, attacker, defender, hit);
    if (perfect && attacker.action) attacker.action.recover += .35;
    return 'block';
  }

  // A fencing blade with no shield up can turn aside a light melee blow it faces: never a heavy blow,
  // a kick, a bash or a shot. The attacker is thrown off and the parrying fighter ripostes on the next opening.
  const PARRY = { rapier: .2, sword: .12, gladius: .12, sica: .12, katar: .08, greatsword: .08 };
  const parryChance = f => (PARRY[f.weapon] || 0) * (f.kit.champion ? 1.25 : 1);
  function canParry(duel, attacker, defender, hit, facingBlow, busy) {
    return !hit.projectile && !hit.heavy && !hit.kick && !hit.bash && !hit.unblockable && !hit.dot && hit.style === 'melee'
      && !shieldUp(defender) && styleOf(defender) === 'melee' && facingBlow && !busy && !defender.dash && !helpless(duel, defender)
      && defender.energy >= 6 && PARRY[defender.weapon] > 0;
  }
  function parried(duel, attacker, defender, hit) {
    defender.energy -= 6;
    defender.parries = (defender.parries || 0) + 1;
    defender.parryFoe = attacker.index;
    defender.parryUntil = duel.time + .7;
    if (!defender.action) defender.readyAt = Math.min(defender.readyAt, duel.time + .05);
    if (attacker.action) attacker.action.recover += .25;
    addStance(duel, defender, hit.stance * .3);
    emit(duel, 'parry', { who: defender.index, by: attacker.index, x: (attacker.x + defender.x) / 2, y: (attacker.y + defender.y) / 2, dirX: hit.dirX, dirY: hit.dirY });
    return 'parry';
  }

  // A blow lands on every enemy it covers, once each.
  function meleeContact(duel, f, action) {
    for (const rival of enemiesOf(duel, f)) {
      if (action.bashTarget != null && action.bashTarget !== rival.index) continue;
      action.struck ||= new Set();
      if (action.struck.has(rival.index) || rival.dead || rival.safeUntil > duel.time || !covers(f, action, rival)) continue;
      if (!lineOfSight(f, rival, 0)) continue;
      action.struck.add(rival.index);
      action.hit = true;
      landBlow(duel, f, action, rival);
      if (action.kind === 'kick' || action.kind === 'bash') return;
    }
  }

  // Where on the weapon a blow lands. A long weapon (spear, trident, rapier, glaive) hits hardest with
  // its tip and is weak and clumsy with the shaft against the chest; a short one (gladius, sica,
  // katar) is the reverse and loses its edge at the end of its reach. Distance is between bodies.
  const bands = {
    long: { shaft: .55, tip: .8, near: { damage: .85, stance: .8, jam: .1 }, far: { damage: 1.2, stance: 1.15 } },
    short: { shaft: .7, tip: .92, near: { damage: 1.05, stance: 1.05 }, far: { damage: .94, stance: .94 } }
  };
  function rangeBand(range, d, reach) {
    const band = bands[range];
    if (!band) return { zone: 'body', damage: 1, stance: 1, jam: 0 };
    const q = d / reach;
    if (q < band.shaft) return { zone: range === 'long' ? 'shaft' : 'close', jam: 0, ...band.near };
    if (q >= band.tip) return { zone: range === 'long' ? 'tip' : 'far', jam: 0, ...band.far };
    return { zone: 'body', damage: 1, stance: 1, jam: 0 };
  }

  function landBlow(duel, f, action, rival) {
    const weapon = weapons[action.weapon];
    const bash = action.kind === 'bash', nova = action.kind === 'nova';
    const [dirX, dirY] = unit(rival.x - f.x, rival.y - f.y);
    if (action.kind === 'kick') {
      return void strike(duel, f, rival, {
        damage: kickMove.damage, style: 'melee', stance: kickMove.stance, block: 0, unblockable: true, push: kickMove.push * (action.shove ? 1.5 : 1),
        winded: kickMove.winded, interrupt: true, kick: true, dirX, dirY
      });
    }
    const band = bash || nova ? rangeBand(null) : rangeBand(action.alt ? weapon.alt.range : weapon.range, dist(f, rival), action.reach);
    f.zones[band.zone]++;
    if (band.jam) action.recover += band.jam;
    if (action.alt) {
      const alt = weapon.alt;
      return void strike(duel, f, rival, {
        crowded: band.zone === 'shaft', zone: band.zone,
        damage: alt.damage * band.damage * (.7 + .3 * action.fatigue), style: 'melee', stance: alt.stance * band.stance, block: alt.block ?? weapon.block,
        heavy: alt.heavy, breaks: alt.breaks, push: alt.push || 0, unblockable: alt.unblockable, pierce: alt.pierce,
        hinder: band.zone === 'shaft' ? 0 : alt.hinder, winded: alt.winded, interrupt: alt.interrupt, guardBreak: alt.guardBreak, dirX, dirY
      });
    }
    const weaponDamage = f.training ? weapon.trainedDamage ?? weapon.damage : weapon.damage;
    strike(duel, f, rival, {
      interrupt: bash, bash, crowded: band.zone === 'shaft', zone: band.zone,
      damage: bash ? 7 * (action.riposte ? 1.5 : 1) : nova ? 6 : weaponDamage * band.damage * (.7 + .3 * action.fatigue) * (action.power || 1),
      style: nova ? 'magic' : 'melee', stance: bash ? 44 : nova ? 18 : weapon.stance * band.stance,
      block: bash ? .05 : weapon.block, heavy: !bash && !nova && weapon.heavy, breaks: !bash && !nova && weapon.breaks,
      push: (nova ? 1.9 : action.riposte ? 1.7 : bash ? 1.1 : 0) * (bash && f.stats?.milestones?.drivingBash ? 1.3 : 1), unblockable: nova, dirX, dirY,
      hinder: bash || nova || band.zone === 'shaft' ? 0 : weapon.hinder, winded: bash || nova ? 0 : weapon.winded
    });
  }

  function stepProjectiles(duel, dt) {
    for (const p of duel.projectiles) {
      const owner = duel.fighters[p.owner], target = duel.fighters[p.target ?? 1 - p.owner];
      const spell = spells[p.spellKey];
      if (p.homing && !target.dead) {
        const speed = Math.hypot(p.vx, p.vy), heading = Math.atan2(p.vy, p.vx);
        const turn = clamp(angleDiff(Math.atan2(target.y - p.y, target.x - p.x), heading), -p.homing * dt, p.homing * dt);
        p.vx = Math.cos(heading + turn) * speed; p.vy = Math.sin(heading + turn) * speed;
      }
      p.life -= dt;
      // A shot that slips past the target close by counts as a dodge.
      if (!p.passed && !target.dead) {
        const speed = Math.hypot(p.vx, p.vy), dx = target.x - p.x, dy = target.y - p.y;
        if ((dx * p.vx + dy * p.vy) / speed < -radius && Math.abs(dx * p.vy - dy * p.vx) / speed < 1.4) {
          p.passed = true;
          emit(duel, 'dodge', { who: target.index });
        }
      }
      const steps = Math.ceil(Math.hypot(p.vx, p.vy) * dt / .3);
      for (let i = 0; i < steps && p.life > 0; i++) {
        p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
        const pillar = arena.obstacles.some(o => {
          if (o.low || p.lob) return false;
          const q = spine(o, p.x, p.y);
          return Math.hypot(p.x - q.x, p.y - q.y) < o.r;
        });
        if (pillar || Math.hypot(p.x / arena.a, p.y / arena.b) > 1.06) {
          p.life = 0;
          emit(duel, 'fizzle', { x: p.x, y: p.y, color: spell?.color });
        } else {
          // A lob only strikes on the way down, over the last fifth of its flight.
          const struck = (!p.lob || p.life < p.flight * .2) && duel.fighters.find(o => o.team !== owner.team && !o.dead && o.safeUntil <= duel.time
            && Math.hypot(p.x - o.x, p.y - o.y) < radius * o.size + .1);
          if (!struck) continue;
          p.life = 0;
          if (p.cast) {
            const [dirX, dirY] = unit(p.vx, p.vy);
            strike(duel, owner, struck, { damage: p.cast.damage, style: p.cast.style, stance: p.cast.stance, block: .1, sure: true, projectile: true, dirX, dirY, rating: p.rating });
            continue;
          }
          const weapon = weapons[p.weapon], shot = p.alt ? { ...weapon, ...weapon.alt } : weapon;
          const [dirX, dirY] = unit(p.vx, p.vy);
          strike(duel, owner, struck, {
            damage: spell ? spell.damage * weapon.spellPower * 1.04 : shot.damage * (.7 + .3 * p.fatigue) * (p.crowded ? .6 : 1),
            style: spell ? 'magic' : weapon.style, spellKey: p.spellKey, stance: spell ? 13 : shot.stance,
            block: spell ? .06 : shot.block * .5, push: spell ? 0 : shot.push, hinder: spell ? 0 : shot.hinder,
            breaks: !spell && p.alt && shot.breaks, guardBreak: !spell && p.alt && shot.guardBreak,
            projectile: true, dirX, dirY, rating: p.rating
          });
        }
      }
    }
    duel.projectiles = duel.projectiles.filter(p => p.life > 0);
  }

  // ---- Decisions ----

  // Something about to hit this fighter, identified so each threat is judged only once.
  function threatTo(duel, f) {
    for (const foe of enemiesOf(duel, f)) {
      const a = foe.action;
      if (!foe.dead && a && !a.hit && a.t < a.windup && a.windup - a.t < .24 && a.shape !== 'bolt' && a.shape !== 'self' && covers(foe, a, f, radius * f.size + .15)) {
        return { id: a.id, angle: Math.atan2(f.y - foe.y, f.x - foe.x), weight: weapons[a.weapon].heavy ? 1.5 : 1 };
      }
    }
    for (const p of duel.projectiles) {
      if (ownerTeam(duel, p) === f.team) continue;
      const dx = f.x - p.x, dy = f.y - p.y, speed = Math.hypot(p.vx, p.vy);
      const along = (dx * p.vx + dy * p.vy) / speed;
      if (along > 0 && along / speed < .32 && Math.abs(dx * p.vy - dy * p.vx) / speed < .8) {
        return { id: p.id, angle: Math.atan2(p.vy, p.vx), weight: spells[p.spellKey]?.freeze ? 1.6 : 1 };
      }
    }
    return null;
  }

  function tryEvade(duel, f, rival) {
    if (f.training && f.maxCharges === 0) return false;
    const threat = threatTo(duel, f);
    if (!threat || f.threatSeen === threat.id) return false;
    f.threatSeen = threat.id;
    const move = moves[f.move];
    const nerve = (f.kit.champion ? .5 : f.move === 'dash' ? .3 : .34) * threat.weight;
    if (duel.random() > nerve || f.charges < 1) return false;
    const side = duel.random() < .5 ? 1 : -1;
    const angle = f.move === 'dash' ? threat.angle + side * Math.PI / 2 : bestHeading(duel, f, rival, move.distance);
    return startDash(duel, f, angle, 'evade');
  }

  // Heading toward the rival that goes around whichever obstacle is in the way. Along a wall it
  // slides toward one end, then rounds it.
  function route(f, rival) {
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
    if (!a || a.shape !== 'bolt' || a.t >= a.windup || a.windup - a.t > .5 || !lineOfSight(rival, f) || !reads(duel, f, a.id)) return null;
    if (f.jukeFor !== a.id) {
      f.jukeFor = a.id;
      f.jukeSide = duel.random() < .5 ? 1 : -1;
    }
    const [tx, ty] = unit(f.x - rival.x, f.y - rival.y);
    const locked = a.t >= a.windup * .85;
    const side = f.jukeSide * (locked ? -1 : 1);
    // Keep away from the wall when choosing a side.
    const edge = Math.hypot((f.x - ty * side * 1.5) / arena.a, (f.y + tx * side * 1.5) / arena.b);
    if (edge > .9) f.jukeSide *= -1;
    return [-ty * f.jukeSide * (locked ? -1 : 1), tx * f.jukeSide * (locked ? -1 : 1)];
  }

  // Desired walking direction, as a unit vector scaled by 0..1.
  function steer(duel, f, rival) {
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
    if (smart) {
      const dodge = juke(duel, f, rival);
      if (dodge) return dodge;
    }
    // Out of sight, or walled off by something low that a blade cannot reach across: go around.
    const sight = lineOfSight(f, rival, radius * .8);
    const walledOff = sight && !pathClear(f, rival, radius * .8) && d > (weapon.style === 'melee' ? weapon.reach : 6.6);
    if (!sight || walledOff) {
      // Two fighters going round a pillar the same way can chase each other forever: after a while
      // out of sight, turn back the other way.
      f.blindSince ??= duel.time + duel.random() * 1.5;
      if (duel.time - f.blindSince > 2.5) { f.detour = -f.detour || 1; f.blindSince = duel.time + duel.random() * 1.5; }
      return route(f, rival);
    }
    f.blindSince = null;
    f.detour = 0;
    if (weapon.style === 'melee') {
      // A long weapon wants its tip on the rival, a short one wants to be inside.
      // A lunging thrust stands off by its step, so the step brings the tip to the same distance.
      const want = (weapon.lunge || 0) + (weapon.shape === 'slam' ? weapon.reach : weapon.reach * (weapon.range === 'long' ? .88 : weapon.range === 'short' ? .7 : .78));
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
    if (free && !f.kit.monster && d < 1.75 && !rival.dead && pathClear(f, rival, 0) && closeMove(duel, f, rival, d)) return;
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
        if (startDash(duel, f, bestHeading(duel, f, rival, moves[f.move].distance), 'escape')) return;
      }
      if (weapon.style === 'magic' && d < 2.2 && free && duel.time >= f.novaReady && f.charges < 1) {
        f.novaReady = duel.time + 8;
        return startAttack(duel, f, rival, 'nova');
      }
      if (!free) return;
      if (cornered(duel, f, rival, d) && !(f.snapReady > duel.time) && d <= weapon.reach && lineOfSight(f, rival) && !blockingAlly(duel, f, rival)) {
        f.snapReady = duel.time + 2.2;
        startAttack(duel, f, rival);
        f.action.windup *= .55;
        f.action.name = weapon.style === 'magic' ? 'Wall cast' : 'Wall shot';
        emit(duel, 'technique', { who: f.index, name: f.action.name, weapon: f.weapon });
        return;
      }
      const support = f.kit.spells?.some(key => !spells[key].damage && f.mana >= spellCost(duel, f, spells[key])
        && duel.time >= (f.cooldowns[key] || 0) && supportScore(duel, f, spells[key]) > 0);
      if (support && d > 3 || d <= weapon.reach && lineOfSight(f, rival) && !blockingAlly(duel, f, rival) && !(d < 2.4 && duel.random() < .6)) {
        startAttack(duel, f, rival);
      }
      return;
    }
    // A champion bursts in on an opening: a shooter still recovering from a shot, out of escapes or
    // staggered, or anyone staggered within reach of a dash.
    if (f.kit.champion && free && f.charges > 0 && duel.time >= f.nextClose && d > 2.6 && d < 6.8 && pathClear(f, rival, .5)) {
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
    if (free && f.charges > (styleOf(rival) === 'melee' ? 1 : 0) && duel.time >= f.nextClose && d > 3.4 && d < 8 && pathClear(f, rival, .5)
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
    hidden: (duel, f, rival, d, alt, weapon) => d > 2.5 && d <= weapon.reach && !lineOfSight(f, rival, .3) ? .08 : 0
  };

  function tryAlt(duel, f, rival, d) {
    const weapon = weapons[f.weapon], alt = weapon.alt;
    if (!alt || duel.time < f.altReady || f.energy < alt.energy * .6) return false;
    // A shot needs a clear line (a lob only needs the range), a blow a clear path.
    if (alt.shape === 'bolt' ? !alt.lob && (!lineOfSight(f, rival) || blockingAlly(duel, f, rival)) : !pathClear(f, rival, 0)) return false;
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
    const [ux, uy] = unit(rival.x - f.x, rival.y - f.y);
    const behind = { x: rival.x + ux * 1.6, y: rival.y + uy * 1.6 };
    const wallBehind = Math.hypot(behind.x / arena.a, behind.y / arena.b) > .97 || !pathClear(rival, behind, radius);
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

  function stepFighter(duel, f, dt) {
    const rival = other(duel, f);
    const kit = f.kit, move = moves[f.move];
    if (!f.dead) {
      f.mana = Math.min(f.maxMana, f.mana + dt * (weapons[kit[leadSlot(f)]].style === 'magic' ? 6 : 3));
      f.energy = clamp(f.energy + dt * 11, 0, 100);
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
      a.t += dt;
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
    if (constrain(f) && f.slamming > duel.time && !f.dead && f.action?.kind !== 'cast') {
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
        constrain(a); constrain(b);
      }
    }
  }

  // ---- Waves and boss phases (the catacombs) ----
  // A wave still to come keeps its team in the bout. A phase wave nobody has called does not: it
  // dies with the boss who would have called it.
  const waveLeft = (duel, team) => !!duel.waves?.some(w => !w.entered && w.slots[0].team === team && (w.when !== 'phase' || w.called));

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

  function step(duel, dt) {
    arena = duel.arena;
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
