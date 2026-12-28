// What to do about a shield in the showcase. Whoever hammers at a big one gets nowhere and is no fun to watch, so a man sees that it stops him and tries something
// else: a kick that knocks it aside, a shoulder behind it, a hook, a feint; then he strikes into the gap. Only this page knows of it. The attacks
// (showcase-attacks.js) ask here what is worth trying, the bout (showcase-bout.js) what an opened shield does to its bearer; nothing is drawn.
(function () {
  const { shieldUp } = window.HadesSimCore;
  // wall     how much of a man it hides: how little a plain blow at it is worth, and how much a trick
  // patience how many blows it may stop in a row before he does nothing but tricks
  // dazed    seconds its bearer reels when it is kicked or burst out of his hand: the more there is of it, the harder it hits him
  // behind   seconds it takes to come up again after a blow of his own that was turned off or went past
  const shields = {
    scutum: { wall: 1, patience: 2, dazed: .35, behind: .35 },
    round: { wall: .35, patience: 4, dazed: .20, behind: .20 }
  };
  // How much less a plain blow at a raised shield is worth, and how much more a trick, by the wall; and what every blow it has stopped adds to either.
  const PLAIN = 1.6, TRICK = 1.6, LEARNS = .8;
  // Whoever has just had his shield knocked away holds on to it: for so long a trick is worth only this much.
  const WARY = { scutum: 5.5, round: 6 }, SPOILED = .08;
  // Nobody falls for the same feint every time.
  const FOOLED = .9, WISER = .22;

  /** What opens a shield or goes round it. */
  const trick = blow => !!(blow.opens || blow.bursts || blow.feints || blow.unblockable);

  /** What the men of one bout have learned about each other's shields. */
  function guile(duel) {
    const walls = duel.fighters.map(() => []), fooled = duel.fighters.map(() => 0), wary = duel.fighters.map(() => -9);
    const shieldOf = f => shieldUp(f) ? shields[f.kit.shield] : undefined;
    const met = (f, victim) => walls[f.index][victim.index] ?? 0;

    /** Whether his shield is in the way: he has it up, and is neither striking nor reeling. While he strikes any blow will do. */
    const walled = victim => !!shieldOf(victim) && victim.stunnedUntil <= duel.time && victim.guardDownUntil <= duel.time && !(victim.action && victim.action.t < victim.action.windup + victim.action.active);

    /** The same of a shield so big that it is slow to come down again: only that one is worth a feint. */
    const big = victim => shieldOf(victim)?.wall >= 1, tall = victim => walled(victim) && big(victim);

    /** How much likelier a blow is because of the shield before him, 1 if none is in the way. */
    function worth(f, victim, blow) {
      if (!walled(victim)) return 1;
      const { wall } = shieldOf(victim), more = 1 + LEARNS * met(f, victim);
      if (trick(blow)) return duel.time < wary[victim.index] ? SPOILED : 1 + wall * TRICK * more;
      return 1 / (1 + wall * PLAIN * more);
    }

    /** Whether that shield has stopped him so often that he has had enough of it. */
    const fed = (f, victim) => walled(victim) && duel.time >= wary[victim.index] && met(f, victim) >= shieldOf(victim).patience;

    /** A blow of his has ended at that man's shield, or got past it. */
    function ended(f, victim, stopped) {
      walls[f.index][victim.index] = stopped ? met(f, victim) + 1 : 0;
    }

    /** Whether the bearer falls for a feint. `roll` is a throw of the dice. */
    function falls(victim, roll) {
      const taken = roll < FOOLED - WISER * fooled[victim.index];
      // Fooled he is on his guard for the next one, and not fooled he forgets.
      fooled[victim.index] = taken ? fooled[victim.index] + 1 : 0;
      return taken;
    }

    /** His shield has been knocked out of the way. Answers whether that is worth a rush: a big one, whose bearer did not expect it. */
    function opened(victim) {
      const caught = big(victim) && duel.time >= wary[victim.index];
      wary[victim.index] = duel.time + WARY[victim.kit.shield];
      return caught;
    }

    /** How long he reels whose shield is knocked out of the way. */
    const dazed = victim => shieldOf(victim)?.dazed ?? 0;

    /** His blow was turned off or went past: his shield went with it and is not back yet. */
    function bare(f) {
      if (shieldOf(f)) f.guardDownUntil = Math.max(f.guardDownUntil, duel.time + shieldOf(f).behind);
    }

    return { walled, tall, worth, fed, ended, falls, opened, dazed, bare };
  }

  window.HadesShowcaseGuile = { shields, trick, guile };
})();
