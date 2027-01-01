// One bout of the showcase, without a picture of it: the game's own fight, with the showcase's attacks, distances and weights.
// The page draws it; tools/showcase-balance.ts plays hundreds.
(function () {
  const { HadesSim: Sim, HadesData: { weapons }, HadesShowcaseArena: Arena, HadesShowcaseAttacks: Attacks, HadesShowcaseMoves: Moves, HadesShowcaseShield: Shield, HadesShowcaseWard: Ward, HadesShowcaseSteps: Steps, HadesShowcaseOpenings: Openings, HadesShowcaseSpells: Spells } = window;
  const Attributes = window.HadesShowcaseAttributes;
  const STEP = 1 / 60;
  // How far rivals and friends keep from each other, and who comes how close now and then for a blow that needs no room.
  const APART = 2.9, CLOSE = 1.9, FRIENDS = 1.6;
  // How fast a shoulder drives a man and his shield back.
  const BURST = 3.2;
  // What a kick weighs against a shield, for the splinters.
  const KICK = .8;
  // How much of its throw and its pause is left of a blow that only glanced off him.
  const GRAZE = .35;
  Attacks.arm(weapons);

  /** The bout of a line-up (showcase-lineup.js) and its loaded fighters. The same seed is the same bout. */
  function start(line, cast, seed) {
    const duel = Sim.createBattle(line.map(({ name, weapon, shield, team }) => ({ entry: { kit: 'murmillo', weapon, reserve: weapon, shield }, name, team })), seed, Arena.map);
    const solid = cast.every(clips => clips.turns);
    if (solid) duel.adjustHit = Attributes.hit;
    // Nobody dashes here: whoever is attacked blocks, ducks or steps back, and is hit if he is too slow.
    for (const [i, f] of duel.fighters.entries()) {
      if (solid) Attributes.prepare(f, line[i]);
      else Object.assign(f, { hp: line[i].hp, maxHP: line[i].hp });
      Object.assign(f, { charges: 0, maxCharges: 0, bloodless: line[i].fighter === 'skeleton' });
    }
    const stage = Moves.direct(duel, cast), wits = Attacks.wits(duel, cast, duel.seed);
    const helpless = f => f.dead || f.stunnedUntil > duel.time, busy = f => helpless(f) || !!f.action || stage.guarding(f.index);
    const carry = Steps.carrier(duel, cast, stage.moment);

    // The lunges are made for more room than the game's fighters give each other: who is not striking keeps out of arm's
    // reach, until he has a mind to come in close. Friends step gently out of each other.
    function spread() {
      for (const f of duel.fighters) {
        if (helpless(f) || f.action) continue;
        for (const o of duel.fighters) {
          if (o === f || helpless(o)) continue;
          const friend = o.team === f.team, kept = !friend && (wits.bandOf(f, o) ?? wits.bandOf(o, f));
          // These two keep a distance of their own (`hold` in showcase-steps.js).
          if (kept && !wits.bold(f)) continue;
          const x = f.x - o.x, y = f.y - o.y, gap = Math.max(.01, Math.hypot(x, y));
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
      // A critical one is felt by both: it throws him farther, the picture holds longer, and he is over it when he has shown what it did to him.
      if (e.opening) blow.impact = { ...blow.impact, push: blow.impact.push * Openings.THROWS, freeze: blow.impact.freeze * Openings.HOLDS };
      if (e.glance) blow.impact = { ...blow.impact, push: blow.impact.push * GRAZE, freeze: blow.impact.freeze * GRAZE };
      const { push, stagger } = blow.impact, victim = duel.fighters[e.who], way = blow.line.pull ? -1 : 1;
      Spells.shatter(duel, victim);
      if (blow.line.drains) Spells.drain(duel, e, blow.line.drains);
      victim.vx = e.dirX * push * way * 7;
      victim.vy = e.dirY * push * way * 7;
      // A kick into a shield that is up slams it into him: for a moment he has neither his feet nor his guard, and whoever did it goes on at once.
      const { action: a } = duel.fighters[e.by], kicked = a?.fate === 'kicked' && a.rival === e.who && !victim.dead, reels = Math.max(stagger > .4 ? stagger : 0, blow.down, kicked ? wits.guile.dazed(victim) : 0);
      if (kicked) blow.slams = { load: KICK, ...stage.slam(e.by, e.who) };
      // Only what it does to his balance can stagger him then, and no ice takes hold. A foot on his shield cannot glance off.
      if (wits.demon.firm(victim) || e.glance && !kicked) return blow;
      if (e.opening && !victim.dead) Object.assign(victim, { stunnedUntil: duel.time + Math.max(reels, blow.lasts), readyAt: duel.time + Math.max(reels, blow.lasts) });
      else if (reels && !victim.dead) {
        victim.stunnedUntil = Math.max(victim.stunnedUntil, duel.time + reels);
        victim.action = null;
      }
      if (blow.line.freezes) Spells.freeze(duel, victim, blow.line.freezes, blow.line.aside);
      return blow;
    }

    // A shield or a blade has stopped a blow. The heavier side wins: the blow is over, its second half with it, and he is the longer open for it; she
    // slides by what it weighed, not by the game's one figure. Answers with what it was like, where they touched
    // and whose blow it was.
    function parted(e, told) {
      const by = Attacks.dealtBy(duel, e);
      if (!by) return void stage.guard(e.who, 'deflect');
      const { action: a } = by, victim = duel.fighters[e.who], fighter = Attacks.fighterOf(by), { contact, seconds } = cast[by.index].blows[a.blow], blow = Shield.armed(Attacks.lists[fighter][a.blow], line[by.index].shield);
      const taken = e.blade ? Ward.weigh(blow, fighter, Attacks.fighterOf(victim)) : Shield.weigh(blow, fighter, line[e.who].shield, e.perfect);
      const spot = stage.stop(by.index, e.who, taken), burst = blow.bursts && !e.blade && !e.perfect;
      if (!e.blade) wits.guile.ended(by, victim, !burst);
      Object.assign(a, { windup: a.t, active: 0, recover: seconds - contact + taken.late, again: undefined });
      Object.assign(victim, { vx: e.dirX * taken.slide * 7, vy: e.dirY * taken.slide * 7 });
      // The game asks the same breath for every blow. Here a light one costs little, a hammer all of it.
      // A ward costs what it weighs, and a heavy blow gets some of itself through; it never kills.
      if (e.blade) Object.assign(victim, { energy: Math.max(0, victim.energy - taken.breath), hp: Math.max(1, victim.hp - taken.costs) });
      else victim.energy = Math.min(victim.maxEnergy ?? 100, victim.energy + taken.eased);
      by.vx = -e.dirX * taken.back * 7;
      by.vy = -e.dirY * taken.back * 7;
      if (burst) {
        // All of him behind his shoulder: the shield does not hold that.
        const dazed = wits.guile.dazed(victim);
        a.fate = 'burst';
        Object.assign(victim, { vx: e.dirX * BURST, vy: e.dirY * BURST, stunnedUntil: Math.max(victim.stunnedUntil, duel.time + dazed), guardDownUntil: Math.max(victim.guardDownUntil, duel.time + blow.bursts) });
        told({ type: 'guardbreak', who: e.who });
        opened(by, victim);
      }
      return { ...taken, ...spot, by: by.index };
    }

    // His shield is out of the way: that is what he has worked for.
    function opened(by, victim) {
      stage.lower(victim.index, victim.guardDownUntil);
      // Behind a small one there is not much to be had that was not there before.
      if (wits.guile.opened(victim)) wits.openings.gap(by, victim, victim.guardDownUntil);
    }

    // A blow got through. Whoever has opened a shield with it goes on into the gap.
    function landed(e) {
      const by = duel.fighters[e.by], victim = duel.fighters[e.who], name = by.action?.blow;
      if (!name || victim.dead) return;
      wits.guile.ended(by, victim, false);
      if (Attacks.lists[Attacks.fighterOf(by)][name].opens && victim.guardDownUntil > duel.time) opened(by, victim);
    }

    /** One step of STEP seconds. `told` hears of everything that happened in it, which blow it was if it was a hit, and how it ended
     * if a shield stopped it. */
    function step(told) {
      for (const [i, f] of duel.fighters.entries()) {
        // Feet set for a blow or a guard stay where they are, and there are no pictures of him without his shield.
        f.kit.speed = f.action || stage.guarding(i) ? 0 : (f.attributePace ?? line[i].pace) * (wits.stands(f) ? .35 : 1);
        if (line[i].shield !== 'none') f.shieldHits = 3;
      }
      spread();
      wits.hold(busy);
      wits.openings.expose(true);
      Sim.step(duel, STEP);
      for (const { who, how, ...when } of wits.step(STEP)) stage.guard(who, how, when);
      wits.openings.expose(false);
      carry();
      stage.foresee();
      for (const e of duel.events) {
        wits.openings.hear(e);
        wits.hear(e);
        if (e.type === 'shoot') Spells.kindle(duel, duel.fighters[e.who], Attacks.magicOf);
        const thrown = e.type === 'hit' && e.dirX !== undefined;
        told(e, thrown ? weigh(e) : undefined, thrown, e.type === 'block' || e.blade ? parted(e, told) : undefined);
        if (e.type === 'shoot') stage.loosed(e.who);
        if (e.type === 'hit' && thrown) landed(e);
        if (e.type === 'guardbreak') stage.lower(e.who, duel.fighters[e.who].guardDownUntil);
        if (e.type === 'parry' && !e.blade && !e.shot) stage.guard(e.who, 'spin');
        // A shot that passes under his wings needs no ducking.
        if (e.type === 'dodge' && !wits.demon.aloft(duel.fighters[e.who])) stage.guard(e.who, 'duck');
      }
      duel.events.length = 0;
    }

    return { duel, stage, wits, step };
  }

  window.HadesShowcaseBout = { STEP, start };
})();
