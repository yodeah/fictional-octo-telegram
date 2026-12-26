// What every part of the duel shares: seeded numbers, events, sides and targets, a fighter's derived
// numbers and the floor's obstacles. No DOM. The floor is always passed in, from duel.arena.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const { weapons, shields, armors } = D;

  const radius = .46;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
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

  // A rated fighter's damage and accuracy for the weapon in hand: the secondary has its own.
  // f.holding says which slot is in hand, so a secondary of the same model as the main weapon (a
  // better staff, a higher-tier gladius) still counts as drawn.
  const rating = f => f.holding === 'reserve' && f.stats.reserve ? f.stats.reserve : f.stats;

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
      if (ranged && !lineOfSight(duel.arena, f, o, .3)) score += 2.5;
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

  // ---- The counter: between rated champions a dodge opens the next exchange ----
  // Whoever was dodged is left open for a moment: no dash, roll or blink of their own and no
  // sidestepping a shot, so the answer finds them there.
  const COUNTER = {
    open: 1.6,      // Seconds the dodged one is open.
    crowded: 1.2,   // Seconds a blade is open after a shooter or caster breaks away from it,
    pursuit: 1.2,   // and seconds it runs as fast as they do, so the walk back in stays short.
    draw: .5,       // Windup of the shot or spell that answers a roll or blink,
    window: .6,     // if it begins this soon after coming out of it.
    forward: .9,    // Radians off the straight line at the shooter that a blade dashes past their shot.
    sightline: 4    // How much a roll or blink avoids landing out of sight.
  };
  const duelists = (a, b) => !!(a.stats && b.stats && a.kit.champion && b.kit.champion);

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
  function lineOfSight(arena, from, to, pad = .12) {
    return arena.obstacles.every(o => o.low || approach(o, from, to).gap > o.r + pad);
  }

  // Walking: blocked by every obstacle.
  function pathClear(arena, from, to, pad = .12) {
    return arena.obstacles.every(o => approach(o, from, to).gap > o.r + pad);
  }

  // Keeps a point on the floor and out of obstacles. Returns true when it hit the outer wall.
  function constrain(arena, body, r = radius * (body.size || 1)) {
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

  const feared = (duel, f) => f.fearUntil > duel.time;

  // ---- Waves and boss phases (the catacombs) ----
  // A wave still to come keeps its team in the bout. A phase wave nobody has called does not: it
  // dies with the boss who would have called it.
  const waveLeft = (duel, team) => !!duel.waves?.some(w => !w.entered && w.slots[0].team === team && (w.when !== 'phase' || w.called));

  const api = {
    radius, clamp, unit, angleDiff, seeded, styleOf, rating, emit, useMilestone, enemiesOf, alliesOf, other,
    blockingAlly, ownerTeam, dist, readChance, shieldUp, defense, stanceLimit, hitChance, through, mobility,
    helpless, rising, frenzy, spine, approach, lineOfSight, pathClear, constrain, inWarning, feared,
    waveLeft, COUNTER, duelists
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimCore = api;
})(this);
