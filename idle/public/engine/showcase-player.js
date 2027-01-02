// Draws a bout of showcase-bout.js and tells the renderer what happened in it: for the showcase's page (showcase.js) and for the game's hunts (hunt-3d.js).
(function () {
  const { HadesRender: Render, HadesDraw: { state: drawn } } = window;
  // What the game would write over the fight: the names of its own attacks, which are others here.
  const quiet = ['swing', 'technique', 'bash', 'kick', 'blink', 'bolt', 'broken'];

  // One word at a time over each man, the loudest; the numbers stay.
  function hush() {
    // A critical blow says so, whatever else there was to say.
    const told = new Map(), open = new Set(drawn.floaters.filter(one => one.tag === 'CRITICAL').map(one => one.who));
    for (const one of drawn.floaters.slice().reverse()) {
      if (/^[+\d]/.test(one.text)) continue;
      const other = told.get(one.who);
      if (!other || one.size > other.size) told.set(one.who, one);
    }
    drawn.floaters = drawn.floaters.filter(one => {
      const number = /^[+\d]/.test(one.text);
      if (number && told.has(one.who) && !open.has(one.who)) one.tag = '';
      return number || told.get(one.who) === one && !open.has(one.who);
    });
  }

  // How high a shot flies: as high as the blow says it was held, and down to a man's chest within `SINKS` seconds. Half a step nearer to the eye, where
  // the renderer is told it is, looks as low as that.
  const CHEST = 1.7, SINKS = .25, NEARER = .80 / .64;
  function level({ high = CHEST, flight, life }) {
    const gone = Math.min(1, Math.max(0, flight + .25 - life) / SINKS);
    return high + (CHEST - high) * gone;
  }

  /** `now` is asked each time for what is shown: { arena, bout, cast }. */
  function player(now) {
    /** What happened in a step, for eyes: `blow` says which one it was (showcase-moves.js) if somebody was `thrown` by it. Answers with how long the
     * picture stands still for it, in seconds. */
    function tell(e, blow, thrown, parted) {
      const { arena, bout: { duel } } = now();
      // A foot on a shield draws no blood: it sounds and splinters like a blow the shield has stopped, though that does not hold it.
      if (blow?.slams) [e, parted] = [{ ...e, type: 'block', x: duel.fighters[e.who].x, y: duel.fighters[e.who].y }, { ...blow.slams, hold: blow.impact.freeze }];
      // The blows have their own smear, where the game would paint its own weapon's over them. A blunt one leaves no cut.
      // What a shield stops throws its sparks where they touched (showcase-sparks.js), not where the game thinks.
      // Flash and blood begin at the fist.
      if (blow?.contact) e = { ...e, contact: blow.contact };
      if (!quiet.includes(e.type)) Render.onEvent({ ...e, ...e.opening && { heavy: true }, ...blow?.line.kind === 'blunt' && { kick: true }, ...parted?.spot && { sparks: 0 } }, duel);
      // His own word for it, where the game has one.
      if (e.type === 'broken') Render.onEvent({ type: 'interrupt', who: e.who }, duel);
      arena.hear(blow?.line.magic ? { ...e, magic: blow.line.magic } : e, duel, blow?.impact, parted);
      // Both stand still for as long as the blow was heavy.
      return Math.max(thrown ? blow?.impact.freeze ?? .02 : 0, parted?.hold ?? 0);
    }

    // The game marks the ground a blow will cover and draws a glow at the hands of whoever aims, where here the pose says it
    // all, and it looses a bolt from over the head, where this one is held lower. Both are put right while the
    // picture is made. Meanwhile everyone is where his hips are, so that ring, shadow and name go along in a lunge.
    function draw(dt) {
      const { arena, cast, bout: { duel, stage } } = now();
      hush();
      arena.stage.sparks.step(duel, dt);
      for (const [i, clips] of cast.entries()) clips.light(arena.stage.sparks.lamp(duel.fighters[i]));
      // Magic keeps its own trail in the sparks. Only the bolts need the renderer's projectile painter.
      const projectiles = duel.projectiles.filter(p => !p.flame && !p.frost && !p.siphon)
        .map(p => ({ ...p, weapon: duel.fighters[p.owner].weapon, y: p.y + .5 + (CHEST - level(p)) * NEARER }));
      const striking = duel.fighters.flatMap(f => f.action ? [{ action: f.action, shape: f.action.shape, spread: f.action.spread }] : []);
      for (const { action } of striking) Object.assign(action, { shape: 'shot', spread: undefined });
      const places = duel.fighters.map(({ x, y }) => ({ x, y }));
      for (const f of duel.fighters) {
        const [x, y] = stage.shift(f.index);
        f.x += x;
        f.y += y;
      }
      Render.draw({ ...duel, projectiles }, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: stage.picture, lifeBars: false });
      for (const { action, ...own } of striking) Object.assign(action, own);
      for (const [i, f] of duel.fighters.entries()) Object.assign(f, places[i]);
    }

    return { tell, draw };
  }

  window.HadesShowcasePlayer = { player, level };
})();
