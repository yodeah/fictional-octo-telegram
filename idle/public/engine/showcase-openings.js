// What a stagger is worth in the showcase: whoever stands there dazed is open for one critical blow, and the nearest rival with his hands free
// goes for it. A shield knocked out of the way is an opening too, for whoever did it, but no critical one. Only this page knows of it. The attacks (showcase-attacks.js) ask here whom to go for, the bout (showcase-bout.js) what a hit was; nothing is drawn.
(function () {
  const { dist } = window.HadesSimCore, { armors } = window.HadesData;
  // How much harder that blow hits, on top of the 15% the game itself gives against a staggered man, and how much more it throws him and holds the picture.
  const HARDER = 1.4, THROWS = 1.35, HOLDS = 1.8;
  // The blow that staggered him is seen through for so long before its owner may break it off for the next.
  const THROUGH = .10;
  // From how far away anyone comes for him, how fast a man closes in, and what breath he finds for it.
  const NEAR = 5, PACE = 3.8, BREATH = 30;
  // With less time than this left nobody starts any more, and this much earlier than its end the blow has to land.
  const SOON = .22, SPARE = .03;
  const OPEN = ':open';

  for (const [name, armor] of Object.entries(armors)) armors[name + OPEN] = { ...armor, taken: Object.fromEntries(Object.entries(armor.taken).map(([style, share]) => [style, share * HARDER])) };

  /** The openings of one bout. `foesOf` says who is against a man. */
  function watch(duel, foesOf) {
    const gaps = [], bare = [], leftOf = victim => gaps[victim.index] && !victim.dead ? gaps[victim.index].until - duel.time : 0;

    /** How long the man he goes for is still open to him, in seconds, or 0. */
    const left = (f, victim) => gaps[victim.index]?.by === f ? Math.max(0, leftOf(victim)) : 0;
    /** Whether he is on his way to a staggered man. */
    const presses = f => duel.fighters.some(o => left(f, o) > 0);

    // Seconds until he could strike there, more or less.
    const away = (f, victim) => Math.max(0, dist(f, victim) - 2.4) / PACE + (f.action ? Math.max(0, f.action.windup + f.action.active + THROUGH - f.action.t) : 0);
    const able = f => !f.dead && f.stunnedUntil <= duel.time;

    /** Once a step, after everything else that may keep him back: he drops what he is at, turns to the staggered man and is ready. */
    function press() {
      for (const victim of duel.fighters) {
        const gap = gaps[victim.index];
        if (!gap) continue;
        if (leftOf(victim) <= 0) { gaps[victim.index] = undefined; continue; }
        if (!gap.by || !able(gap.by)) gap.by = foesOf(victim).filter(f => able(f) && dist(f, victim) < NEAR).sort((a, b) => away(a, victim) - away(b, victim))[0];
        const { by } = gap, a = by?.action;
        if (!by || leftOf(victim) < SOON) continue;
        // A blow on its way, its second half too, is seen through; a shield that has just stopped him holds him up.
        if (a && (a.t < Math.max(a.windup + a.active, a.again ? a.again + a.active : 0) + THROUGH || ['caught', 'done'].includes(a.fate))) continue;
        Object.assign(by, { action: null, target: victim, retargetAt: gap.until, readyAt: duel.time, energy: Math.max(by.energy, BREATH) });
      }
    }

    /** Before the game's step whoever is open takes more, and after it as much as ever. */
    function expose(open) {
      for (const f of duel.fighters) {
        const armor = f.kit.armor.replace(OPEN, '');
        if (open) bare[f.index] = leftOf(f) > 0 && !gaps[f.index].gap;
        f.kit.armor = open && bare[f.index] ? armor + OPEN : armor;
      }
    }

    /** Hears of everything in the order it happened, and says of a hit whether it was the one: `opening`. Nothing else is called critical here but a
     * blow in the back, so that the word means something. */
    function hear(e) {
      // Ice holds him as well as a stagger does.
      if (e.type === 'stagger' || e.type === 'freeze' && !e.aside) gaps[e.who] = { until: duel.fighters[e.who].stunnedUntil };
      else if (e.type === 'hit') {
        e.opening = !!bare[e.who] && !!e.damage;
        e.critical = e.opening || !!e.rear && !e.glance;
        // The gap behind a shield is used up by the first blow into it.
        if (e.opening || gaps[e.who]?.gap && e.damage) gaps[e.who] = bare[e.who] = undefined;
      }
    }

    /** `by` has knocked that man's shield out of the way, until then. Whoever is staggered besides is open anyway. */
    function gap(by, victim, until) {
      if (!victim.dead && !(leftOf(victim) > 0 && !gaps[victim.index].gap)) gaps[victim.index] = { by, until, gap: true };
    }

    return { left, presses, press, expose, hear, gap };
  }

  window.HadesShowcaseOpenings = { HARDER, THROWS, HOLDS, SPARE, watch };
})();
