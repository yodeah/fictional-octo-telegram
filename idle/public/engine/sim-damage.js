// Resolving a blow: blocking, parrying, stance, signatures, boons, wounds and death.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const { weapons, shields, armors, spells } = D;
  const {
    unit, angleDiff, styleOf, rating, emit, useMilestone, enemiesOf, dist, shieldUp, defense, stanceLimit,
    hitChance, through, helpless, rising, frenzy, feared, waveLeft
  } = core;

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
    if (duel.adjustHit) hit = duel.adjustHit(duel, attacker, defender, hit);
    // Rated blows roll Attack against Defence first. A miss is a glance: a quarter of the damage and
    // half the stance, never critical, and it neither freezes nor knocks a windup aside, so a watched
    // blow never passes through a body. The showcase rolls its own (`duel.adjustHit`) and says so with `glance`.
    const rated = !!(attacker.stats && defender.stats);
    // A unique weapon's signature (idle/src/rules/signatures.ts) works in rated bouts only.
    const sig = rated && !hit.kick && !hit.bash && !hit.dot ? (hit.rating || rating(attacker)).sig : null;
    const glance = !rated ? !!hit.glance : !hit.sure && duel.random() >= hitChance((hit.rating || rating(attacker)).ar * blindness(duel, attacker), defender.stats.dr);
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
    const critical = !glance && (rear || duel.random() < .09 + (sig?.kind === 'whistle' ? sig.chance : 0) + (hit.criticalBonus ?? 0));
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
      dirX: hit.dirX, dirY: hit.dirY, heavy: hit.heavy, kick: hit.kick, x: defender.x, y: defender.y, ...(rated || glance ? { glance } : null)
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
      defender.openUntil = Math.max(defender.openUntil, t + sig.secs);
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

  const parryChance = f => PARRY[f.weapon] * (f.kit.champion ? 1.25 : 1);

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

  const api = {
    breakStance, secondWind, strike, slay, stepDots
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimDamage = api;
})(this);
