// A hunt of the game in 3D: hunt-3d.html, which the hunt window shows in a frame (src/adapters/huntStage.ts). It is a page of its own because the showcase's
// rules change the table of weapons, and the game's rated bouts must never see that. The game owns the clock: nothing moves here unless it is told to.
(function () {
  const {
    HadesRender: Render, HadesDraw: { K, state: drawn }, HadesShowcaseArena: Arena, HadesShowcaseBout: Bout, HadesShowcaseFeet: Feet, HadesShowcaseLineup: Lineup,
    HadesLiveCast: Live, HadesShowcasePace: Pace, HadesShowcasePlayer: Player
  } = window;
  const $ = id => document.getElementById(id), COLORS = ['red', 'blue'];
  // A device that stays under `FEWEST` pictures a second for `OFTEN` spells of `SPELL` seconds, whatever showcase-pace.js leaves out meanwhile, is better off
  // with the 2D fight.
  const FEWEST = 24, SPELL = 4, OFTEN = 3, HIDDEN = 250;
  const small = window.innerWidth < 700, pace = Pace.watch(), hall = Live.hall({
    small, budget: 24, modelled: Object.keys(Lineup.modelled), solid: true,
    density: () => drawn.unit * drawn.ctx.getTransform().a, step: () => pace.step
  });
  // Arena units under his feet, for the name there.
  const UNDER = 1.25;
  // Where they fight: every place somebody hunts in or waits for, by its name, and the one in the picture with its canvas.
  const places = new Map(), blank = $('ground');
  let arena, ground = blank, wanted, shown, last = 0, frames = 0, spent = 0, spells = 0;
  const play = Player.player(() => ({ arena, ...shown }));

  // How much of the picture is left below the one in front and his name. Only that much more of what lies above the ring may be shown.
  function spare() {
    const { y, zoom } = Render.camera, lowest = Math.max(...shown.bout.duel.fighters.map(f => f.y)) * K;
    return drawn.height / drawn.unit / zoom / 2 - .55 + y - lowest - UNDER;
  }

  /** The arena of that name for one more hunt: fetched once for all of them, and anew if that failed. Whoever takes it gives it back. */
  function take(name) {
    wanted = name;
    for (const other of places.values()) clear(other);
    let place = places.get(name);
    if (!place) {
      // A canvas of its own, as two arenas would paint over each other while one is on its way.
      const canvas = blank.cloneNode();
      place = { name, canvas, hunts: 0, ready: Arena.load(canvas, { name, hunt: true, small }).then(one => {
        one.stage.pieces.push(Feet.mark(() => shown.bout.duel));
        const { headroom } = one.stage;
        Object.defineProperty(one.stage, 'headroom', { get: () => Math.max(0, Math.min(headroom, spare())) });
        // On his knees he falls toward the blow, otherwise away from it.
        one.stage.blood.reach = i => shown.bout.stage.showing(i) === 'dead:knees' ? -.8 : 1.6;
        return one;
      }) };
      place.ready.catch(forget.bind(null, place));
      places.set(name, place);
    }
    place.hunts++;
    return place;
  }
  function forget(place) { if (places.get(place.name) === place) places.delete(place.name); }
  function give(place) {
    place.hunts--;
    clear(place);
  }
  // An arena is large. It stays for the next hunt there, until somebody hunts elsewhere.
  function clear(place) {
    if (place.hunts || place.name === wanted) return;
    forget(place);
    place.ready.then(one => one.leave(), () => {});
  }

  /** Puts an arena into the picture. */
  function enter(one, canvas) {
    if (arena === one) return;
    arena = one;
    arena.ease(pace.step);
    ground.replaceWith(canvas);
    ground = canvas;
    Render.init($('arena'), { stage: arena.stage });
  }

  function watch(gap) {
    if (gap > HIDDEN) { frames = spent = 0; return; }
    frames++;
    spent += gap / 1000;
    if (spent < SPELL) return;
    spells = frames / spent < FEWEST ? spells + 1 : 0;
    frames = spent = 0;
  }

  /** The shade (`hero`: weapon, shield, clothes and colors) and whoever he hunts (`foe`: one of the showcase's men, by another name),
   * in the arena of that name (showcase-arena.js). Whoever asks for another hunt meanwhile may `leave` this one at any time. */
  async function open({ hero, foe }, name = 'lava') {
    const look = { ...hero, ...Lineup.rigged(hero.weapon, hero.shield) };
    const line = [{ ...Lineup.armed(hero), look, name: hero.name }, { ...Lineup.men[foe.man], name: foe.name }].map((one, team) => ({ ...one, team, color: COLORS[team] }));
    const place = take(name), coming = hall.load(line.map(({ fighter, color, look }) => ({ fighter, team: color, look })));
    const [cast, here] = await Promise.all([coming, place.ready]).catch(error => {
      give(place);
      coming.then(cast => { for (const clips of cast) clips.leave(); }, () => {});
      throw error;
    });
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
        enter(here, place.canvas);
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
      leave() {
        for (const clips of cast) clips.leave();
        give(place);
      }
    };
  }

  window.HadesHunt3D = { open };
})();
