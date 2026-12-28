// What each of the showcase's fighters is seen doing. The bout is the game's own; this picks the clip, the moment in it
// and the side it is seen from, and carries a blow the last hand's breadth to the man it hits.
(function () {
  const TURN = Math.PI * 2, K = .64, Z = .80;
  const { likely, lineOf } = window.HadesShowcaseAttacks;
  const REEL = .62, SETTLE = .35, RISE = .16, STEADY = .13, GRAVITY = 9, PEAK = .22, CREST = .3;
  // Who has no pictures of being hauled or driven down shows the nearest he has.
  const lesser = { drag: 'turn', knee: 'fold' }, held = ['hurt:drag', 'hurt:knee'];
  // What he is thrown up for: seconds in the air, by how high.
  const airOf = lift => 2 * Math.sqrt(2 * lift / GRAVITY);

  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  /** The blow he is dealing (showcase-attacks.js), if any. */
  const blowOf = f => f.action?.blow;

  /** Where in its clip a blow is: the windup ends as it lands, whatever the game gives it. */
  const momentOf = (a, { contact, seconds }) => a.t < a.windup ? a.t / a.windup * contact
    : contact + (a.t - a.windup) / (a.active + a.recover) * (seconds - contact);

  /** Directs one bout. `cast` are the loaded fighters in the duel's order. */
  function direct(duel, cast) {
    const states = duel.fighters.map(() => ({ view: undefined, stunned: false, guarded: -9, guard: 'brace', foreseen: -9, next: [0, 0], shift: [0, 0] }));

    // He turns to another side only once he is well past it, so he never flickers between two.
    function sideOf(f, state, angle) {
      const { viewOf, turns } = cast[f.index], turn = TURN / 16;
      // A model (live-cast.js) has no sides: it turns as he does.
      if (turns) return state.view = angle / turn;
      if (state.view === undefined || Math.abs(wrap(angle - state.view * turn)) > turn + STEADY) state.view = viewOf(angle);
      return state.view;
    }

    const rivalOf = f => duel.fighters.filter(o => o.team !== f.team && !o.dead).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];

    // A blow is drawn for a man at one distance, straight ahead. What is missing to the real one he makes up while his
    // hips travel in the blow, and gives back as they return.
    function reach(f, state, name, time) {
      const a = f.action, clip = cast[f.index], { times } = clip.blows[name], marks = clip.marks[name], { room = lineOf(f, name).room } = a;
      if (state.action !== a) Object.assign(state, { action: a, aside: [0, 0], rival: duel.fighters[a.rival] ?? rivalOf(f), view: undefined });
      const angle = sideOf(f, state, state.view === undefined ? f.facing : state.view * TURN / 16) * TURN / 16;
      const { rival } = state;
      // The mark is chosen while he still winds up; from there on the blow goes where it goes.
      if (room && rival && a.t < a.windup * (lineOf(f, name).leap ? 1 : .8)) {
        const his = states[rival.index].shift, x = rival.x - his[0] - f.x + state.shift[0], y = rival.y - his[1] - f.y + state.shift[1], cos = Math.cos(angle), sin = Math.sin(angle);
        // What he will still jump himself is not missing.
        const short = x * cos + y * sin - room, on = clamp(short - clamp(short, 0, a.leap ?? 0), -.8, .9), side = clamp(y * cos - x * sin, -.6, .6);
        state.aside = [on * cos - side * sin, on * sin + side * cos];
      }
      const i = Math.max(0, times.findLastIndex(t => t <= time)), next = Math.min(times.length - 1, i + 1);
      const part = next > i ? clamp((time - times[i]) / (times[next] - times[i]), 0, 1) : 0;
      const hip = marks[i][0] + (marks[next][0] - marks[i][0]) * part, far = Math.max(...marks.map(m => m[0]));
      const gone = clamp((hip - marks[0][0]) / Math.max(.01, far - marks[0][0]), 0, 1);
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
      const { hurt } = state, age = hurt ? now - hurt.at : Infinity, name = blowOf(f);
      if (f.dead) {
        state.died ??= { at: now, angle: facing, name: hurt && age < .1 ? hurt.falls : 'dead:knees' };
        return [state.died.name, now - state.died.at, state.died.angle];
      }
      // Hauled or driven down he shows that first, and reels only if there is more to come. In the air his arms fly up.
      if (hurt && !name && f.stunnedUntil > now && (age < hurt.air || held.includes(hurt.clip) && age < clip.blows[hurt.clip].seconds)) return [hurt.clip, Math.min(age, hurt.air ? PEAK : Infinity), facing];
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
      // A blow under way is not given up for a hit that did not stagger him, but its end is.
      const spent = f.action && f.action.t > f.action.windup + f.action.active + .1;
      if (name && !(spent && hurt?.at > now - f.action.t + f.action.windup && age < clip.blows[hurt.clip].seconds)) {
        const time = momentOf(f.action, clip.blows[name]);
        return [name, time, undefined, reach(f, state, name, time)];
      }
      if (hurt && age < clip.blows[hurt.clip].seconds) return [hurt.clip, age, facing];
      if (state.roseAt > now - RISE) return ['hurt:fold', .27 + (now - state.roseAt), facing];
      if (guarding(f.index)) return [state.guard, now - state.guarded, facing];
      if (anim === 'run') {
        const { back, angle } = going(f);
        return ['run', back ? -progress : progress, angle];
      }
      return ['idle', now * .8 + f.index * .37, facing];
    }

    // How high above the sand a blow has thrown him this moment.
    function height({ hurt }) {
      const t = hurt?.air ? duel.time - hurt.at : Infinity;
      return t < hurt?.air ? GRAVITY / 2 * t * (hurt.air - t) : 0;
    }

    // A blow carries his hips far from the place the game has him at. Broken off, he is not back there in an instant: he falls
    // where he is, or gives the way back while he reels.
    function settle(f, state, name, body) {
      if (name !== state.name) {
        const [x, y] = state.body ?? body;
        state.rest = { x: x - body[0], y: y - body[1], at: duel.time };
      }
      const left = f.dead ? 1 : clamp(1 - (duel.time - state.rest.at) / SETTLE, 0, 1) ** 2;
      return [state.rest.x * left, state.rest.y * left];
    }

    /** The renderer's question: what does this fighter look like now? */
    function picture(f, facing, anim, _shape, progress) {
      const clip = cast[f.index], state = states[f.index];
      let [name, at, angle, [x, y] = [0, 0]] = doing(f, facing, anim, progress);
      // Whatever happens, he is never without a picture.
      if (!clip.loaded(name)) [name, at, angle] = ['idle', duel.time * .8, facing];
      const view = angle === undefined ? state.view : sideOf(f, state, angle), frame = clip.frameOf(name, at);
      const image = clip.picture(view, name, frame, at) ?? state.last;
      if (!image || image.gone) return;
      state.last = image;
      const [hips, ahead, aside, high] = clip.markAt?.(name, at) ?? clip.marks[name][frame], turn = view * TURN / 16, air = height(state) * Z;
      const body = [x + hips * Math.cos(turn), y + hips * Math.sin(turn)], [restX, restY] = settle(f, state, name, body);
      state.name = name;
      state.body = [body[0] + restX, body[1] + restY];
      state.next = f.dead ? [restX, restY] : clip.blows[name] ? state.body : [restX, restY];
      x += restX - state.shift[0];
      y += restY - state.shift[1];
      // The numbers hang clear of the crest.
      const head = [x + ahead * Math.cos(turn) - aside * Math.sin(turn), (y + ahead * Math.sin(turn) + aside * Math.cos(turn)) * K - high * Z - air - CREST];
      // The renderer keeps the shadow of what is up in the air down on the floor.
      return Object.assign(image, { x: image.at[0] + x, y: image.at[1] + y * K - air, air, head });
    }

    /** A blow landed. Says which it was, what the list says of it and its impact, or nothing if it came from no blow of theirs. */
    function hit(e) {
      const by = duel.fighters[e.by], victim = duel.fighters[e.who];
      const name = e.style === 'ranged' ? states[e.by].shot : blowOf(by);
      if (!name) return;
      const line = lineOf(by, name), { hurt: wound, falls, lift = 0 } = line, clips = cast[e.who];
      // From behind there is no fold and no rock: it turns him round.
      const behind = Math.abs(wrap(Math.atan2(-e.dirY, -e.dirX) - victim.facing)) > 2;
      const clip = `hurt:${behind ? 'turn' : clips.loaded(`hurt:${wound}`) ? wound : lesser[wound]}`, air = airOf(lift);
      states[victim.index].hurt = { clip, falls: falls === 'back' ? 'dead' : 'dead:knees', at: duel.time, air };
      // How long he has other things to do than to fight back: flying, stumbling or getting up from his knee.
      const down = Math.max(air && air + .25, held.includes(clip) ? clips.blows[clip].seconds - .06 : 0);
      return { name, line, down, impact: cast[by.index].blows[name].impact };
    }

    const guarding = index => duel.time < states[index].guarded + cast[index].blows[states[index].guard].seconds;
    /** He wards something off: `how` is the guard for it, for those who have it. */
    function guard(index, how) {
      const special = `brace:${how}`;
      Object.assign(states[index], { guarded: duel.time, guard: cast[index].loaded(special) ? special : 'brace' });
    }
    /** He looses the bolt of the shot he is at. */
    const loosed = index => { states[index].shot = blowOf(duel.fighters[index]); };

    // The first pictures of whatever he may do next are unpacked while his man comes near, so no windup starts late.
    function foresee() {
      for (const f of duel.fighters) {
        const state = states[f.index], clips = cast[f.index];
        if (f.dead || f.action || f.readyAt > duel.time + .1 || state.foreseen > duel.time - .5) continue;
        const rival = rivalOf(f), away = rival ? Math.hypot(rival.x - f.x, rival.y - f.y) : Infinity;
        state.foreseen = duel.time;
        for (const name of likely(f, away)) if (clips.loaded(name)) clips.expect(clips.viewOf(f.facing), name, 1);
      }
    }

    /** How far from his place his body is, for what lies at his feet. The pictures reckon with it until it is asked again. */
    const shift = index => states[index].shift = states[index].next;

    return { picture, shift, hit, guard, guarding, loosed, foresee, showing: index => states[index].name };
  }

  window.HadesShowcaseMoves = { direct, blowOf, momentOf };
})();
