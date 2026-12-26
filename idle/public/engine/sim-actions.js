// What a fighter does once decided: dashes, weapon swaps, attacks, their release and the shots in flight.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const fighter = node ? require('./sim-fighter.js') : root.HadesSimFighter;
  const damage = node ? require('./sim-damage.js') : root.HadesSimDamage;
  const hazards = node ? require('./sim-hazards.js') : root.HadesSimHazards;
  const { weapons, armors, spells, moves, kits, switchCost } = D;
  const {
    radius, clamp, unit, angleDiff, styleOf, rating, emit, useMilestone, enemiesOf, other, dist, helpless,
    spine, lineOfSight, constrain, COUNTER
  } = core;
  const { styleMove } = fighter;
  const { secondWind, strike } = damage;
  const { releaseCast } = hazards;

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
      constrain(duel.arena, f);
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
      return stuck && lineOfSight(duel.arena, f, rival, .5) ? back : lead;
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
    const bash = kind === 'bash', nova = kind === 'nova';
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
    if (!bash && !nova && weapon.style !== 'melee' && f.counterDrawUntil > duel.time) {
      windup *= COUNTER.draw;
      f.counterDrawUntil = 0;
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
    const { arena } = duel;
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

  // A blow lands on every enemy it covers, once each.
  function meleeContact(duel, f, action) {
    for (const rival of enemiesOf(duel, f)) {
      if (action.bashTarget != null && action.bashTarget !== rival.index) continue;
      action.struck ||= new Set();
      if (action.struck.has(rival.index) || rival.dead || rival.safeUntil > duel.time || !covers(f, action, rival)) continue;
      if (!lineOfSight(duel.arena, f, rival, 0)) continue;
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
    const { arena } = duel;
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
          // A lob only strikes on the way down, over the last fifth of its flight. Once the bout is decided
          // nothing strikes: a fallen shooter's shot flies on to the wall and never takes the winner along.
          const struck = duel.winner === null && (!p.lob || p.life < p.flight * .2) && duel.fighters.find(o => o.team !== owner.team && !o.dead && o.safeUntil <= duel.time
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

  const api = {
    startDash, supportScore, spellCost, leadSlot, swapWeapon, startAttack, kickMove, startKick, cornered,
    dashStrike, lungeStep, covers, release, meleeContact, stepProjectiles
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimActions = api;
})(this);
