// Magic in the showcase: how a wizard is suddenly somewhere else, and where his fire leaves the staff. Only this page knows of it. A fighter joins
// with a line in `men` and the clip `brace:blink`; what he throws is one of `FIRES`. Nothing is drawn here
// (showcase-sparks.js does that).
(function () {
  const { constrain, dist, emit } = window.HadesSimCore;

  // blink    how often he is gone from a blow that is on its way to him
  // crowded  how often a second he goes because somebody has been close to him for a while
  // rest     seconds until he can do it again; first: from the beginning of a bout
  // breath   what it costs him, and what he must have
  const men = { wizard: { blink: .7, crowded: .5, rest: 6.5, first: 2.5, breath: 14 } };
  // From the first gesture until he is gone (`contact` of the clip), how long nothing can touch him around that moment, and how soon after it he does something else.
  const GONE = .20, UNSEEN = .06, STANDS = .22;
  // So near somebody crowds him; how far he goes, and how much room he wants there; how much sand he leaves to the wall.
  const NEAR = 2.6, FAR = [5.2, 4], ROOM = 3.4, WALL = .6, WAYS = 16;
  // How far ahead of him the lantern is when the fire leaves it, and how far from a man it starts at least.
  const LANTERN = 2.4, SPACE = .9;
  // What is fire, as the attacks name it (`arm` in showcase-attacks.js).
  const FIRES = ['wizard:fire'];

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
  function spells(duel, { dice, fighterOf, foesOf }) {
    const rested = duel.fighters.map(f => men[fighterOf(f)]?.first), going = [], asked = duel.fighters.map(() => new WeakSet());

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

    /** Once a step. Answers with what he is seen doing if he has just begun to vanish. */
    function step(f, dt) {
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
    return { step };
  }

  /** What he has just shot, if it is fire, begins at the lantern, not at his chest. */
  function kindle(duel, f) {
    const p = duel.projectiles.findLast(one => one.owner === f.index);
    if (!FIRES.includes(p?.weapon)) return;
    const speed = Math.hypot(p.vx, p.vy), on = Math.max(0, Math.min(LANTERN, dist(f, duel.fighters[p.target]) - SPACE) - Math.hypot(p.x - f.x, p.y - f.y));
    p.x += p.vx / speed * on;
    p.y += p.vy / speed * on;
    p.flame = { x: p.x, y: p.y };
  }

  window.HadesShowcaseSpells = { men, GONE, refuge, spells, kindle };
})();
