// One bout of the showcase, without a picture of it: the game's own fight, with the showcase's attacks, distances and weights.
// The page draws it; tools/showcase-balance.ts plays hundreds.
(function () {
  const { HadesSim: Sim, HadesData: { weapons }, HadesShowcaseArena: Arena, HadesShowcaseAttacks: Attacks, HadesShowcaseMoves: Moves } = window;
  const STEP = 1 / 60;
  // How far rivals and friends keep from each other, and who comes how close now and then for a blow that needs no room.
  const APART = 2.9, CLOSE = 1.9, FRIENDS = 1.6;
  Attacks.arm(weapons);

  /** The bout of a line-up (showcase-lineup.js) and its loaded fighters. The same seed is the same bout. */
  function start(line, cast, seed) {
    const duel = Sim.createBattle(line.map(({ name, weapon, shield, team }) => ({ entry: { kit: 'murmillo', weapon, reserve: weapon, shield }, name, team })), seed, Arena.map);
    // Nobody dashes here: whoever is attacked blocks, ducks or steps back, and is hit if he is too slow.
    for (const [i, f] of duel.fighters.entries()) Object.assign(f, { hp: line[i].hp, maxHP: line[i].hp, charges: 0, maxCharges: 0 });
    const stage = Moves.direct(duel, cast), wits = Attacks.wits(duel, cast, duel.seed);
    const helpless = f => f.dead || f.stunnedUntil > duel.time;

    // The lunges are made for more room than the game's fighters give each other: who is not striking keeps out of arm's
    // reach, until he has a mind to come in close. Friends step gently out of each other.
    function spread() {
      for (const f of duel.fighters) {
        if (helpless(f) || f.action) continue;
        for (const o of duel.fighters) {
          if (o === f || helpless(o)) continue;
          const friend = o.team === f.team, x = f.x - o.x, y = f.y - o.y, gap = Math.max(.01, Math.hypot(x, y));
          const shy = Math.max(0, (friend ? FRIENDS : wits.bold(f) ? CLOSE : APART) - gap) * (friend ? 1.5 : 1);
          f.vx += x / gap * shy;
          f.vy += y / gap * shy;
        }
      }
    }

    // The victim is thrown and reels by the weight and speed of the blow, not by the game's one figure for light weapons
    // and one for heavy. A chain round his leg or a hook behind his shield pulls him the other way. Answers with the blow.
    function weigh(e) {
      const blow = stage.hit(e);
      if (!blow) return;
      const { push, stagger } = blow.impact, victim = duel.fighters[e.who], way = blow.line.pull ? -1 : 1;
      victim.vx = e.dirX * push * way * 7;
      victim.vy = e.dirY * push * way * 7;
      const reels = Math.max(stagger > .4 ? stagger : 0, blow.down);
      if (reels && !victim.dead) {
        victim.stunnedUntil = Math.max(victim.stunnedUntil, duel.time + reels);
        victim.action = null;
      }
      return blow;
    }

    /** One step of STEP seconds. `told` hears of everything that happened in it, and which blow it was if it was a hit. */
    function step(told) {
      for (const [i, f] of duel.fighters.entries()) {
        // Feet set for a blow or a guard stay where they are, and there are no pictures of him without his shield.
        f.kit.speed = f.action || stage.guarding(i) ? 0 : line[i].pace * (wits.stands(f) ? .35 : 1);
        if (line[i].shield !== 'none') f.shieldHits = 3;
      }
      spread();
      Sim.step(duel, STEP);
      for (const f of wits.step(STEP)) stage.guard(f.index, 'duck');
      stage.foresee();
      for (const e of duel.events) {
        const thrown = e.type === 'hit' && e.dirX !== undefined;
        told(e, thrown ? weigh(e) : undefined, thrown);
        if (e.type === 'shoot') stage.loosed(e.who);
        if (e.type === 'block') stage.guard(e.who, Attacks.guardFor(duel, e));
        if (e.type === 'parry') stage.guard(e.who, 'spin');
        if (e.type === 'dodge') stage.guard(e.who, 'duck');
      }
      duel.events.length = 0;
    }

    return { duel, stage, wits, step };
  }

  window.HadesShowcaseBout = { STEP, start };
})();
