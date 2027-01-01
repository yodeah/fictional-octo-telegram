// Magic in the showcase: how a wizard is suddenly somewhere else, where his fire and ice leave him, what ice does to a man, and the storm that takes
// him long to call and that a single hit breaks off. Only this page knows of it. A fighter joins with a line in `men` and the clip `brace:blink`; what
// he casts stands among his attacks with `magic` (showcase-attacks.js). Nothing is drawn here (showcase-magic.js does that).
(function () {
  const { constrain, dist, emit, unit } = window.HadesSimCore, { strike } = window.HadesSimDamage, { weapons } = window.HadesData;

  // blink    how often he is gone from a blow that is on its way to him
  // crowded  how often a second he goes because somebody has been close to him for a while
  // rest     seconds until he can do it again; first: from the beginning of a bout
  // breath   what it costs him, and what he must have
  const men = { wizard: { blink: .7, crowded: .5, rest: 6.5, first: 2.5, breath: 14 } };
  // From the first gesture until he is gone (`contact` of the clip), how long nothing can touch him around that moment, and how soon after it he does something else.
  const GONE = .20, UNSEEN = .06, STANDS = .22;
  // So near somebody crowds him; how far he goes, and how much room he wants there; how much sand he leaves to the wall.
  const NEAR = 2.6, FAR = [5.2, 4], ROOM = 3.4, WALL = .6, WAYS = 16;
  // How far ahead of him a shot leaves him, fire from the lantern and ice from his palm, or the demon's fire from his, and how far from a man it starts at least. The ice turns after
  // its man so fast, in radians a second.
  const AHEAD = { flame: 2.4, frost: 1.3, siphon: 1.3, 'demon:fire': 1.5 }, SPACE = .9, SEEKS = 2.5;
  // Nobody is nearer than this when he has time for a long spell, or he is in ice for so long yet. Broken off, he tries again after so many seconds,
  // and stands there for a moment first.
  const CALM = 5.2, HELD = .85, AGAIN = 5, SHAKEN = .35;
  // How long he is still stiff once the ice is gone by itself.
  const STIFF = .4;

  /** The spot he goes to: the one with the most room around it, or none. */
  function refuge(duel, f, foes) {
    let best, most = ROOM;
    for (const far of FAR) for (let i = 0; i < WAYS; i++) {
      const spot = { x: f.x + Math.cos(i / WAYS * 2 * Math.PI) * far, y: f.y + Math.sin(i / WAYS * 2 * Math.PI) * far, size: 1 }, room = Math.min(...foes.map(o => dist(o, spot)));
      if (room <= most || constrain(duel.arena, { ...spot }, .46 + WALL)) continue;
      if (duel.fighters.some(o => o !== f && !o.dead && dist(o, spot) < 1.6)) continue;
      [best, most] = [spot, room];
    }
    return best;
  }

  /** Those of one bout who can do that. */
  function spells(duel, { dice, fighterOf, foesOf, shoots }) {
    const rested = duel.fighters.map(f => men[fighterOf(f)]?.first), rests = duel.fighters.map(() => ({})), casting = [], going = [], asked = duel.fighters.map(() => new WeakSet());

    // A blow on its way to him that leaves just enough time.
    const threat = (f, foes) => foes.map(o => o.action).find(a => a?.blow && a.room !== null && a.rival === f.index && !a.fate && a.windup - a.t >= GONE && a.windup - a.t < GONE + .12 && !asked[f.index].has(a));

    function arrive(f, { at, spot }) {
      if (f.dead || f.stunnedUntil > duel.time) return void (going[f.index] = undefined);
      if (duel.time < at - 1e-6) return;
      const from = { x: f.x, y: f.y }, foe = foesOf(f).sort((p, q) => dist(p, spot) - dist(q, spot))[0];
      Object.assign(f, { x: spot.x, y: spot.y, vx: 0, vy: 0, safeUntil: Math.max(f.safeUntil, duel.time + UNSEEN) });
      if (foe) f.facing = Math.atan2(foe.y - f.y, foe.x - f.x);
      going[f.index] = undefined;
      emit(duel, 'blink', { who: f.index, from, to: { x: f.x, y: f.y } });
    }

    /** Whether he can do that now: he has rested from the last time, it would not be wasted on ice, and for a long one nobody is near or could shoot him out of it. */
    function may(f, rival, name, { first = 0, freezes, casts }) {
      if (duel.time < (rests[f.index][name] ?? first) || freezes && rival.frozenUntil > duel.time) return false;
      return !casts || foesOf(f).every(o => dist(f, o) > CALM && !shoots(o) || o.frozenUntil > duel.time + HELD);
    }
    /** He has begun it. */
    function began(f, name, { rest = 0, casts }) {
      rests[f.index][name] = duel.time + rest;
      if (casts) casting[f.index] = { action: f.action, name, at: duel.time };
    }
    // Any hit breaks off a long spell, however light.
    function hold(f) {
      const { action, name, at } = casting[f.index];
      if (f.action === action && action.t >= action.windup) return void (casting[f.index] = undefined);
      if (f.action === action && !(f.lastHurt > at) && !f.dead) return;
      casting[f.index] = undefined;
      if (f.dead) return;
      rests[f.index][name] = duel.time + AGAIN;
      Object.assign(f, { action: null, readyAt: Math.max(f.readyAt, duel.time + SHAKEN) });
      emit(duel, 'broken', { who: f.index });
    }

    /** Once a step. Answers with what he is seen doing if he has just begun to vanish. */
    function step(f, dt) {
      if (casting[f.index]) hold(f);
      const line = men[fighterOf(f)];
      if (!line) return;
      if (going[f.index]) return arrive(f, going[f.index]);
      const { action: own } = f, busy = own && own.t < own.windup + own.active;
      if (f.dead || busy || f.stunnedUntil > duel.time || duel.time < rested[f.index] || f.energy < line.breath) return;
      const foes = foesOf(f), blow = threat(f, foes);
      if (blow) asked[f.index].add(blow);
      if (blow ? dice() >= line.blink : !foes.some(o => dist(f, o) < NEAR) || dice() >= line.crowded * dt) return;
      const spot = refuge(duel, f, foes);
      if (!spot) return;
      const at = duel.time + GONE;
      // The blow goes where he stood.
      if (blow) Object.assign(blow, { fate: 'slipped', at: { x: f.x, y: f.y, angle: blow.angle } });
      going[f.index] = { at, spot };
      rested[f.index] = at + line.rest;
      Object.assign(f, { action: null, energy: f.energy - line.breath, readyAt: Math.max(f.readyAt, at + STANDS) });
      return { who: f.index, how: 'blink', at };
    }
    return { step, may, began };
  }

  /** What he has just cast, if it is magic (`magicOf` says which): fire begins at the lantern and ice at his palm, not at his chest, and the storm does
   * not fly at all. It strikes wherever his man is by now, whatever he does. */
  function kindle(duel, f, magicOf) {
    const p = duel.projectiles.findLast(one => one.owner === f.index), magic = p && magicOf(f, p.weapon);
    if (!magic) return;
    if (magic === 'storm') return fall(duel, f, p);
    const speed = Math.hypot(p.vx, p.vy), on = Math.max(0, Math.min(AHEAD[p.weapon] ?? AHEAD[magic], dist(f, duel.fighters[p.target]) - SPACE) - Math.hypot(p.x - f.x, p.y - f.y));
    p.x += p.vx / speed * on;
    p.y += p.vy / speed * on;
    p[magic] = { x: p.x, y: p.y };
    // It does as much less to him as the game takes off a shot from too near, which is what this says.
    if (magic === 'flame' && duel.fighters[p.target].fireproof) p.crowded = true;
    if (magic === 'frost' || magic === 'siphon') p.homing = SEEKS;
  }

  // Only life actually taken comes back, even on a killing blow. A shot can outlive its caster.
  function drain(duel, { by, who, damage }, share) {
    const caster = duel.fighters[by], amount = Math.min(caster.maxHP - caster.hp, Math.round(damage * share));
    if (caster.dead || amount <= 0) return;
    caster.hp += amount;
    emit(duel, 'heal', { who: by, from: who, amount, name: 'Soul Siphon' });
  }
  function fall(duel, f, p) {
    duel.projectiles = duel.projectiles.filter(one => one !== p);
    const target = [duel.fighters[p.target], ...duel.fighters].find(o => o.team !== f.team && !o.dead);
    if (!target) return;
    const { damage, stance } = weapons[p.weapon], [dirX, dirY] = unit(target.x - f.x, target.y - f.y);
    emit(duel, 'bolt', { who: target.index, by: f.index, x: target.x, y: target.y });
    // Nobody is there while he is a swarm of bats (showcase-demon.js).
    if (target.seen !== 0) strike(duel, f, target, { damage: damage * (target.fireproof ?? 1), stance, style: 'ranged', unblockable: true, block: 0, sure: true, projectile: true, push: 0, dirX, dirY });
  }

  /** He is locked in ice as he stands, and can do nothing until it melts or somebody breaks it. `aside`: only to be out of the way, and nobody
   * comes running to strike at him. */
  function freeze(duel, victim, seconds, aside = false) {
    if (victim.dead) return;
    const until = duel.time + seconds;
    Object.assign(victim, { frozenAt: duel.time, frozenUntil: until, stunnedUntil: until, readyAt: Math.max(victim.readyAt, until + STIFF), action: null, vx: 0, vy: 0 });
    emit(duel, 'freeze', { who: victim.index, aside });
  }
  /** The next blow breaks the ice. What it does to him beyond that is its own affair. */
  function shatter(duel, victim) {
    if (!(victim.frozenUntil > duel.time)) return;
    if (victim.stunnedUntil === victim.frozenUntil) victim.stunnedUntil = duel.time;
    Object.assign(victim, { frozenUntil: duel.time, readyAt: duel.time });
  }

  window.HadesShowcaseSpells = { men, GONE, CALM, AGAIN, refuge, spells, kindle, drain, freeze, shatter };
})();
