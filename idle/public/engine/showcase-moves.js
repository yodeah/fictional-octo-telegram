// What each of the showcase's fighters is seen doing. The bout is the game's own; this picks the clip, the moment in it
// and the side it is seen from, and carries a blow the last hand's breadth to the man it hits.
(function () {
  const TURN = Math.PI * 2, K = .64, Z = .80;
  // How a blow lands (how far ahead of him the man stands that it is drawn for), what it does to him and, if he dies of
  // it, how he goes down.
  const blows = {
    gladius: { slash: [2.5, 'turn', 'knees'], slam: [2.3, 'rock', 'back'], stab: [2.5, 'fold', 'knees'], shove: [1.45, 'rock', 'back'], kick: [1.6, 'fold', 'back'] },
    maul: { slam: [2.85, 'rock', 'back'], shove: [1.5, 'fold', 'back'], kick: [1.6, 'fold', 'back'] },
    flail: { strike: [2.8, 'rock', 'back'], wrap: [2.36, 'turn', 'knees'], punch: [1.45, 'rock', 'back'], kick: [1.6, 'fold', 'back'] },
    arbalest: { shoot: [null, 'fold', 'knees'], butt: [1.5, 'rock', 'back'] }
  };
  const who = { gladius: 'gladius', maul: 'maul', flail: 'flail', heavycrossbow: 'arbalest' };
  // What the game calls each of them. Every third cut of the sword is a slam with the shield, for the change.
  const boot = (a, other) => a.id % 2 ? 'kick' : other;
  const called = {
    gladius: a => ({ alt: 'stab', bash: 'shove', kick: boot(a, 'shove') })[a.kind] ?? (a.id % 3 ? 'slash' : 'slam'),
    maul: a => ({ alt: 'shove', kick: boot(a, 'shove') })[a.kind] ?? 'slam',
    flail: a => ({ alt: 'wrap', bash: 'punch', kick: boot(a, 'punch') })[a.kind] ?? 'strike',
    arbalest: a => a.kind === 'kick' ? 'butt' : 'shoot'
  };
  const REEL = .62, RISE = .16, STEADY = .13;

  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  const fighterOf = f => who[f.weapon];
  /** The blow an attack of the game's is shown as. */
  const blowOf = f => f.action ? called[fighterOf(f)](f.action) : undefined;

  /** Where in its clip a blow is: the windup ends as it lands, whatever the game gives it. */
  const momentOf = (a, { contact, seconds }) => a.t < a.windup ? a.t / a.windup * contact
    : contact + (a.t - a.windup) / (a.active + a.recover) * (seconds - contact);

  /** Directs one bout. `cast` are the loaded fighters in the duel's order. */
  function direct(duel, cast) {
    const states = duel.fighters.map(() => ({ view: undefined, stunned: false }));

    // He turns to another side only once he is well past it, so he never flickers between two.
    function sideOf(f, state, angle) {
      const { viewOf } = cast[f.index], turn = TURN / 16;
      if (state.view === undefined || Math.abs(wrap(angle - state.view * turn)) > turn + STEADY) state.view = viewOf(angle);
      return state.view;
    }

    const rivalOf = f => duel.fighters.filter(o => o.team !== f.team && !o.dead).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];

    // A blow is drawn for a man at one distance, straight ahead. What is missing to the real one he makes up while his
    // hips travel in the blow, and gives back as they return.
    function reach(f, state, name, time) {
      const a = f.action, clip = cast[f.index], { times } = clip.blows[name], marks = clip.marks[name], [room] = blows[fighterOf(f)][name];
      if (state.action !== a) Object.assign(state, { action: a, aside: [0, 0], rival: rivalOf(f), view: undefined });
      const angle = sideOf(f, state, state.view === undefined ? f.facing : state.view * TURN / 16) * TURN / 16;
      const { rival } = state;
      // The mark is chosen while he still winds up; from there on the blow goes where it goes.
      if (room && rival && a.t < a.windup * .8) {
        const x = rival.x - f.x, y = rival.y - f.y, cos = Math.cos(angle), sin = Math.sin(angle);
        const on = clamp(x * cos + y * sin - room, -.8, .9), side = clamp(y * cos - x * sin, -.6, .6);
        state.aside = [on * cos - side * sin, on * sin + side * cos];
      }
      const i = Math.max(0, times.findLastIndex(t => t <= time)), next = Math.min(times.length - 1, i + 1);
      const part = next > i ? clamp((time - times[i]) / (times[next] - times[i]), 0, 1) : 0;
      const hip = marks[i][0] + (marks[next][0] - marks[i][0]) * part, far = Math.max(...marks.map(m => m[0]));
      const gone = clamp((hip - marks[0][0]) / (far - marks[0][0]), 0, 1);
      return [state.aside[0] * gone, state.aside[1] * gone];
    }

    // On the move: his feet go the way he goes, his chest as near to his man as they allow. Going back they run backward.
    function going(f) {
      const off = wrap(Math.atan2(f.vy, f.vx) - f.facing), back = Math.abs(off) > 1.95;
      const turn = back ? wrap(off - Math.PI) : off;
      return { back, angle: f.facing + clamp(turn * .6, -.9, .9) };
    }

    // The clip, the moment in it, the way he faces and how far off his place he is.
    function doing(f, facing, anim, progress) {
      const state = states[f.index], now = duel.time, clip = cast[f.index];
      const { hurt } = state, age = hurt ? now - hurt.at : Infinity;
      if (f.dead) {
        state.died ??= { at: now, angle: facing, name: hurt && age < .1 ? hurt.falls : 'dead:knees' };
        return [state.died.name, now - state.died.at, state.died.angle];
      }
      if (f.stunnedUntil > now) {
        if (!state.stunned) Object.assign(state, { stunned: true, stunnedAt: now });
        const since = now - state.stunnedAt;
        return since < REEL ? ['reel', since, facing] : ['stun', (since - REEL) / 1.1, facing];
      }
      if (state.stunned) Object.assign(state, { stunned: false, roseAt: now });
      if (f.dash) {
        const { back, angle } = going({ ...f, vx: f.dash.vx, vy: f.dash.vy });
        return ['dash', (back ? 1 - progress : progress) * .3, angle];
      }
      const name = blowOf(f);
      // A blow under way is not given up for a hit that did not stagger him, but its end is.
      const spent = f.action && f.action.t > f.action.windup + f.action.active + .1;
      if (name && !(spent && hurt?.at > now - f.action.t + f.action.windup && age < clip.blows[hurt.clip].seconds)) {
        const time = momentOf(f.action, clip.blows[name]);
        return [name, time, undefined, reach(f, state, name, time)];
      }
      if (hurt && age < clip.blows[hurt.clip].seconds) return [hurt.clip, age, facing];
      if (state.roseAt > now - RISE) return ['hurt:fold', .27 + (now - state.roseAt), facing];
      if (state.guarded > now - .26) return ['brace', now - state.guarded, facing];
      if (anim === 'run') {
        const { back, angle } = going(f);
        return ['run', back ? -progress : progress, angle];
      }
      return ['idle', now * .8 + f.index * .37, facing];
    }

    /** The renderer's question: what does this fighter look like now? */
    function picture(f, facing, anim, _shape, progress) {
      const clip = cast[f.index], state = states[f.index];
      const [name, at, angle, [x, y] = [0, 0]] = doing(f, facing, anim, progress);
      const view = angle === undefined ? state.view : sideOf(f, state, angle), frame = clip.frameOf(name, at);
      const image = clip.picture(view, name, frame) ?? state.last;
      if (!image || image.gone) return;
      state.last = image;
      state.name = name;
      const [, ahead, aside, high] = clip.marks[name][frame], turn = view * TURN / 16;
      const head = [x + ahead * Math.cos(turn) - aside * Math.sin(turn), (y + ahead * Math.sin(turn) + aside * Math.cos(turn)) * K - high * Z];
      return Object.assign(image, { x: image.at[0] + x, y: image.at[1] + y * K, head });
    }

    /** A blow landed on `victim`. Says what kind it was, or nothing if it came from no blow of theirs. */
    function hit(e) {
      const by = duel.fighters[e.by], victim = duel.fighters[e.who];
      const name = e.style === 'ranged' ? 'shoot' : blowOf(by);
      if (!name) return;
      const [, wound, falls] = blows[fighterOf(by)][name];
      // From behind there is no fold and no rock: it turns him round.
      const behind = Math.abs(wrap(Math.atan2(-e.dirY, -e.dirX) - victim.facing)) > 2;
      states[victim.index].hurt = { clip: `hurt:${behind ? 'turn' : wound}`, falls: falls === 'back' ? 'dead' : 'dead:knees', at: duel.time };
      return { name, impact: cast[by.index].blows[name].impact };
    }
    const guard = index => { states[index].guarded = duel.time; };

    return { picture, hit, guard, showing: index => states[index].name };
  }

  window.HadesShowcaseMoves = { direct, blowOf, momentOf, fighterOf, blows };
})();
