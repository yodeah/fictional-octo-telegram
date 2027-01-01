// A hunt of the game in 3D: hunt-3d.html, which the hunt window shows in a frame (src/adapters/huntStage.ts). It is a page of its own because the showcase's
// rules change the table of weapons, and the game's rated bouts must never see that. The game owns the clock: nothing moves here unless it is told to.
(function () {
  const {
    HadesRender: Render, HadesDraw: { state: drawn }, HadesShowcaseArena: Arena, HadesShowcaseBout: Bout, HadesShowcaseFeet: Feet, HadesShowcaseLineup: Lineup,
    HadesLiveCast: Live, HadesShowcasePace: Pace, HadesShowcasePlayer: Player
  } = window;
  const $ = id => document.getElementById(id), COLORS = ['red', 'blue'];
  // In the hunt's small window the two of them are all there is to see.
  const CLOSER = 1.45;
  // A device that stays under `FEWEST` pictures a second for `OFTEN` spells of `SPELL` seconds, whatever showcase-pace.js leaves out meanwhile, is better off
  // with the 2D fight.
  const FEWEST = 24, SPELL = 4, OFTEN = 3, HIDDEN = 250;
  const small = window.innerWidth < 700, pace = Pace.watch(), hall = Live.hall({
    small, budget: 24, modelled: Object.keys(Lineup.modelled), solid: true,
    density: () => drawn.unit * drawn.ctx.getTransform().a, step: () => pace.step
  });
  let arena, floor, shown, last = 0, frames = 0, spent = 0, spells = 0;
  const play = Player.player(() => ({ arena, ...shown }));

  // The arena, asked for once; what failed is asked for again.
  const lay = () => floor ??= Arena.load($('ground'), { small }).then(one => {
    arena = one;
    arena.ease(pace.step);
    arena.stage.closer = CLOSER;
    arena.stage.pieces.push(Feet.mark(() => shown.bout.duel));
    // On his knees he falls toward the blow, otherwise away from it.
    arena.stage.blood.reach = i => shown.bout.stage.showing(i) === 'dead:knees' ? -.8 : 1.6;
    Render.init($('arena'), { stage: arena.stage });
  }, error => {
    floor = undefined;
    throw error;
  });

  function watch(gap) {
    if (gap > HIDDEN) { frames = spent = 0; return; }
    frames++;
    spent += gap / 1000;
    if (spent < SPELL) return;
    spells = frames / spent < FEWEST ? spells + 1 : 0;
    frames = spent = 0;
  }

  /** The shade (`hero`: weapon, shield, clothes and colors) and whoever he hunts (`foe`: one of the showcase's men, by another name). */
  async function open({ hero, foe }) {
    const look = { ...hero, ...Lineup.rigged(hero.weapon, hero.shield) };
    const line = [{ ...Lineup.armed(hero), look, name: hero.name }, { ...Lineup.men[foe.man], name: foe.name }].map((one, team) => ({ ...one, team, color: COLORS[team] }));
    const [cast] = await Promise.all([hall.load(line.map(({ fighter, color, look }) => ({ fighter, team: color, look }))), lay()]);
    return {
      /** A bout of these two: the same seed is the same bout, whatever life each of them has. */
      bout(seed, life) {
        const bout = Bout.start(line.map((one, i) => ({ ...one, hp: life[i] })), cast, seed), { duel } = bout;
        return {
          bout, cast,
          get time() { return duel.time; },
          get winner() { return duel.winner; },
          /** What each of them has lost of his life. */
          get lost() { return duel.fighters.map(f => f.maxHP - f.hp); },
          /** One step on. `seen` tells the picture about it. Answers with how long the picture stands still for it. */
          step(seen) {
            let hold = 0;
            bout.step(seen ? (...told) => { hold = Math.max(hold, play.tell(...told)); } : () => {});
            return hold;
          }
        };
      },
      show(next) {
        shown = next;
        Render.reset();
        arena.stage.sparks.clear();
        // The arena has to have been seen once before it can answer to a blow.
        play.draw(0);
      },
      draw(dt) {
        const now = performance.now(), gap = now - last;
        last = now;
        play.draw(dt);
        watch(gap);
        if (!pace.tell(gap, performance.now() - now)) return;
        arena.ease(pace.step);
        Render.resize();
      },
      /** Whether this device is too slow for it. */
      get slow() { return spells >= OFTEN; },
      leave() { for (const clips of cast) clips.leave(); }
    };
  }

  window.HadesHunt3D = { open };
})();
