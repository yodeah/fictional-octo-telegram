// What each of the showcase's fighters is seen doing. The bout is the game's own; this picks the clip, the moment in it
// and the side it is seen from, and carries a blow the last hand's breadth to the man it hits.
(function () {
  const TURN = Math.PI * 2, K = .64, Z = .80;
  const { likely, lineOf, fighterOf } = window.HadesShowcaseAttacks, Shield = window.HadesShowcaseShield, Ward = window.HadesShowcaseWard, Steps = window.HadesShowcaseSteps, Weight = window.HadesLiveWeight;
  const REEL = .62, SETTLE = .35, RISE = .16, STEADY = .13, GRAVITY = 9, PEAK = .22, DOWN = .40, CREST = .3;
  // Who has no pictures of being hauled or driven down shows the nearest he has.
  const lesser = { drag: 'turn', knee: 'fold' }, held = ['hurt:drag', 'hurt:knee'];
  // A guard: the moment in an older clip at which it stands, how long he keeps his feet where they are after the blow, and how long a shield
  // that hangs low takes to get there and to come up again. For the first instant he holds it whatever else becomes of him.
  const STANDS = .025, PLANTED = .42, DRIVEN = .07, DROPS = .12, LIFTS = .22;
  // A blade thrown back by a shield: how soon it is at its farthest, how long that is drawn out for whoever stands open, and when her feet
  // go home. Who has no such clip goes back in his blow by so much, on and on by `DRAGS` for as long as he is open, and then ends it: `HOME` is where his feet do.
  const WIDE = .17, DRAWN = .10, PLACE = [.34, .20], BACK = .09, QUICK = .035, DRAGS = .12, HOME = .36;
  // What he is thrown up for: seconds in the air, by how high.
  // How much sooner or later than usual a blade may meet a shield, and how much of the way back it can have behind it by then.
  const EARLY = .06, LATE = .01, AHEAD = .03;
  // Turned off by a blade, he is carried past with his weapon: how soon, and how long before his blow is over he faces his man again. How long the blade that did it stays there.
  const PAST = .12, FACES = .30, STAYS = .12, LEAVES = .26;
  // Above this speed he runs, and below that he stands: in between he goes in his guard, if he has a clip of that.
  const STROLL = 2.8, IDLE = .25;
  // How high a man's hips and his head are, and how far ahead of his feet the head is as he stands in his guard.
  const HIPS = 1.2, HEAD = 2.45, LEANS = .26, SKIN = .2;
  // How far a kick drives a shield back into its bearer.
  const SLAMS = .32;
  const airOf = lift => 2 * Math.sqrt(2 * lift / GRAVITY);

  const soft = part => part * part * (3 - 2 * part);
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  /** The blow he is dealing (showcase-attacks.js), if any. */
  const blowOf = f => f.action?.blow;

  /** Where in its clip a blow is: the windup ends as it lands, whatever the game gives it, or at the shield it is about to meet. */
  const momentOf = (a, { contact, seconds }) => a.t < a.windup ? ['caught', 'turned'].includes(a.fate) ? a.t : a.t / a.windup * contact
    : contact + (a.t - a.windup) / (a.active + a.recover) * (seconds - contact);

  /** Directs one bout. `cast` are the loaded fighters in the duel's order. */
  function direct(duel, cast) {
    const boards = duel.fighters.map((f, i) => Shield.boardOf(fighterOf(f), cast[i].model));
    const states = duel.fighters.map(() => ({ view: undefined, stunned: false, guarded: -9, guard: 'brace', low: 0, lowFrom: 9e9, lowUntil: -9, foreseen: -9, next: [0, 0], shift: [0, 0] }));

    // He turns to another side only once he is well past it, so he never flickers between two.
    function sideOf(f, state, angle) {
      const { viewOf, turns } = cast[f.index], turn = TURN / 16;
      // A model (live-cast.js) has no sides: it turns as he does.
      if (turns) return state.view = angle / turn;
      if (state.view === undefined || Math.abs(wrap(angle - state.view * turn)) > turn + STEADY) state.view = viewOf(angle);
      return state.view;
    }

    const rivalOf = f => duel.fighters.filter(o => o.team !== f.team && !o.dead).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];

    // How far up from his hips to his head that is, and the place there.
    const heightOf = lands => clamp((lands - HIPS) / (HEAD - HIPS), 0, 1), between = ({ hips, head }, up) => hips.map((v, i) => v + (head[i] - v) * up);

    // Where of a man a blow is meant for that `lands` at one height: between his hips and his head, as he was last seen, from the place the game has him at.
    // In his guard that is what the blow was drawn for, but he may be rearing back, or reeling.
    function aimed({ seen }, lands, cos, sin) {
      if (!lands || !seen) return [0, 0];
      const up = heightOf(lands), [x, y] = between(seen, up);
      return [x * cos + y * sin + LEANS * up, y * cos - x * sin];
    }

    // A blow is drawn for a man at one distance, straight ahead. What is missing to the real one he makes up while his
    // hips travel in the blow, and gives back as they return.
    function reach(f, state, name, time) {
      const a = f.action, clip = cast[f.index], { times, contact } = clip.blows[name], marks = clip.marks[name], { leap, lands, room: usual } = lineOf(f, name), { room = usual } = a;
      if (state.action !== a) Object.assign(state, { action: a, aside: [0, 0], rival: duel.fighters[a.rival] ?? rivalOf(f), view: undefined });
      const angle = sideOf(f, state, state.view === undefined ? f.facing : state.view * TURN / 16) * TURN / 16;
      const { rival } = state;
      // The mark is chosen while he still winds up; from there on the blow goes where it goes.
      if (room && rival && a.t < a.windup * (leap || lands ? 1 : .8)) {
        // Whoever steps out of the way leaves the spot behind it was meant for.
        const his = a.at ? [0, 0] : states[rival.index].shift, x = (a.at ?? rival).x - his[0] - f.x + state.shift[0], y = (a.at ?? rival).y - his[1] - f.y + state.shift[1], cos = Math.cos(angle), sin = Math.sin(angle);
        // What he will still jump himself is not missing, and what his feet still take him back is.
        const [ends] = Steps.gone(clip.blows[name], clip.blows[name].contact) ?? [0], [now] = Steps.gone(clip.blows[name], time) ?? [0], [farther, beside] = a.at ? [0, 0] : aimed(states[rival.index], lands, cos, sin), short = x * cos + y * sin + farther - (ends - now) - room, on = clamp(short - clamp(short, 0, a.leap ?? 0), -.8, .9), side = clamp(y * cos - x * sin + beside, -.6, .6);
        state.aside = [on * cos - side * sin, on * sin + side * cos];
      }
      // What must touch one spot has all of it behind him as it lands, whatever his hips do after that.
      const i = Math.max(0, times.findLastIndex(t => t <= time)), next = Math.min(times.length - 1, i + 1);
      const part = next > i ? clamp((time - times[i]) / (times[next] - times[i]), 0, 1) : 0;
      const hip = marks[i][0] + (marks[next][0] - marks[i][0]) * part, far = lands ? marks[Math.max(0, times.findIndex(t => t >= contact - 1e-6))][0] : Math.max(...marks.map(m => m[0]));
      const gone = clamp((hip - marks[0][0]) / Math.max(.01, far - marks[0][0]), 0, 1);
      state.gone = gone;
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
      // Hauled or driven down he shows that first, and reels only if there is more to come.
      if (hurt && !name && f.stunnedUntil > now && (hurt.open && age < clip.blows[hurt.clip].seconds || age < hurt.air || held.includes(hurt.clip) && age < clip.blows[hurt.clip].seconds)) return [hurt.clip, falling(hurt, age), facing];
      // What staggers him through his shield drives that back first.
      if (state.shove && now - state.shove.at < DRIVEN) return [state.guard, warding(f.index), state.toward ?? facing];
      if (f.stunnedUntil > now) {
        if (!state.stunned) Object.assign(state, { stunned: true, stunnedAt: now });
        const since = now - state.stunnedAt;
        return since < REEL ? ['reel', since, facing] : ['stun', (since - REEL) / 1.1, facing];
      }
      if (state.stunned) Object.assign(state, { stunned: false, roseAt: now });
      if (name && state.stopped?.action === f.action && !(hurt?.at > state.stopped.at)) return thrown(f, state, name);
      // A blow under way is not given up for a hit that did not stagger him, but its end is.
      const spent = f.action && f.action.t > f.action.windup + f.action.active + .1;
      if (name && !(spent && hurt?.at > now - f.action.t + f.action.windup && age < clip.blows[hurt.clip].seconds)) {
        const { action: a } = f, near = ['caught', 'turned'].includes(a.fate) && a.t > a.windup - EARLY && a.t < a.windup;
        // However close they stand, the blade never shows behind the shield.
        const time = near ? Math.min(a.t, meeting(f, duel.fighters[a.rival], true).time) : momentOf(a, clip.blows[name]);
        return [name, time, undefined, reach(f, state, name, time)];
      }
      // Whoever wards with a blade is over his last wound by then.
      const wards = state.coming && !boardOf(f, state) && now < state.guarded + PLANTED && state.guarded - Shield.LEAD > (hurt?.at ?? 0);
      if (hurt && !wards && age < clip.blows[hurt.clip].seconds) return [hurt.clip, age, facing];
      if (state.roseAt > now - RISE) return ['hurt:fold', .27 + (now - state.roseAt), facing];
      if (now < state.guarded + clip.blows[state.guard].seconds - standsAt(f.index)) return [state.guard, warding(f.index), state.toward ?? facing];
      const steps = strolling(f, state);
      if (steps) return [...steps, facing];
      if (anim === 'run') {
        const { back, angle } = going(f);
        return ['run', back ? -progress : progress, angle];
      }
      // Whoever has a round of guards of his own begins it each time he comes to rest.
      const { seconds } = clip.model?.clips.idle ?? {};
      if (state.name !== 'idle') state.rests = now;
      return ['idle', seconds ? (now - state.rests) / seconds : now * .8 + f.index * .37, facing];
    }

    // In the air his arms fly up, and come down with him for as long as he flies, until his feet have the sand again.
    const falling = ({ air }, age) => !air || age < PEAK ? age : PEAK + (DOWN - PEAK) * clamp((age - PEAK) / Math.max(.01, air - PEAK), 0, 1) + Math.max(0, age - air);

    // Slow, he goes behind his guard, one foot after the other, whichever way; and he keeps going round while he stands still for an instant.
    function strolling(f, state) {
      const now = duel.time, speed = Math.hypot(f.vx, f.vy), clip = cast[f.index];
      if (!clip.loaded('walk') || speed > STROLL || speed < (state.steps ? IDLE / 2 : IDLE)) return void (state.steps = undefined);
      const off = Math.atan2(f.vy, f.vx) - f.facing, ahead = Math.cos(off), right = Math.sin(off), { steps: last } = state;
      const name = Math.abs(right) > Math.abs(ahead) * (last?.name === 'walk' ? 1.5 : last ? .67 : 1) ? 'walk:side' : 'walk';
      const way = Math.sign(name === 'walk' ? ahead : right), gone = Math.min(.1, now - (last?.at ?? now)) * speed * way / Steps.STRIDES[name];
      state.steps = { name, at: now, round: (last?.name === name ? last.round : Steps.STARTS[way > 0 ? 0 : 1]) + gone };
      return [name, state.steps.round];
    }

    // A shield has stopped his blow. While the picture holds he stands as it was when they touched; then his blade is flung back.
    function thrown(f, { stopped, aside }, name) {
      const { at, time, late, bounce, gone, ahead } = stopped, age = duel.time - at, clip = `caught:${name}`, { blows } = cast[f.index];
      if (age <= 1e-6) return [name, time, undefined, [aside[0] * gone, aside[1] * gone]];
      const left = f.action.windup + f.action.recover - f.action.t;
      if (stopped.aside) states[f.index].view = stopped.view + stopped.aside * soft(clamp(age / PAST, 0, 1)) * soft(clamp(left / FACES, 0, 1)) * 16 / TURN;
      if (cast[f.index].loaded(clip)) {
        const wait = Math.max(0, late - .15), since = age < WIDE ? age : age < WIDE + DRAWN + wait ? WIDE + (age - WIDE) * DRAWN / (DRAWN + wait) : age - wait;
        const home = gone * (1 - clamp((since - PLACE[0]) / PLACE[1], 0, 1));
        // Stopped sooner than usual, or by a shield that comes at it, the blade is on its way back the sooner.
        return [clip, since + ahead, undefined, [aside[0] * home, aside[1] * home]];
      }
      const { seconds } = blows[name], goes = left > HOME, share = clamp(age / Math.max(.01, age + left - HOME), 0, 1);
      const moment = goes ? Math.max(0, time - BACK * bounce * (1 - Math.exp(-age / QUICK)) - DRAGS * soft(share)) : seconds - left;
      return [name, moment, undefined, reach(f, states[f.index], name, moment), goes ? ':back' : ':home'];
    }

    // The moment of his guard. Its clip says when the blow lands (`contact`); one that does not begins with the blow, and is stretched to be up by then.
    const standsAt = index => cast[index].blows[states[index].guard].contact ?? STANDS;
    function warding(index) {
      const { guarded, guard } = states[index], away = guarded - duel.time, up = standsAt(index);
      return away > 0 && !cast[index].blows[guard].contact ? up * Math.max(0, 1 - away / Shield.LEAD) : Math.max(0, up - away);
    }

    // The shield he guards himself with just now: none if he has none, or wards with his blade.
    const boardOf = (f, { guard }) => guard === 'brace:blade' ? undefined : boards[f.index];

    // Where his sword goes to cross the blow he wards off, and how that drives it back (live-ward.js), if he is at it; if not, `bears` is all he has to bear.
    function crossing(f, state, bears) {
      const now = duel.time, away = now - state.guarded, { shove, coming } = state;
      if (f.dead || state.name !== state.guard) return bears;
      // The two still move, so he follows the blow with his eyes until they touch. Whoever has only shot at him may be at nothing by now.
      if (coming?.action && coming.by.action === coming.action && coming.action.fate === 'turned' && away < 0) state.crossed = meeting(coming.by, f, true).on;
      if (!state.crossed) return bears;
      const share = away < 0 ? 1 + away / Shield.LEAD : 1 - (away - STAYS) / (LEAVES - STAYS);
      if (share <= 0) return bears;
      return { hands: Ward.men[fighterOf(f)].hands, on: state.crossed.map(v => v * soft(Math.min(1, share))), ...shove?.way && { give: shove.give, way: shove.way, age: now - shove.at } };
    }

    // What his shield has to bear just now (live-weight.js), if anything.
    function burden(f, state) {
      const now = duel.time, down = now >= state.lowFrom && now < state.lowUntil && !f.action && !f.dead, since = Math.max(0, now - (state.lowAt ?? now));
      state.low = clamp(state.low + (down ? since / DROPS : -since / LIFTS), 0, 1);
      state.lowAt = now;
      const away = now - state.guarded;
      const high = state.roof && !f.dead ? soft(clamp(away < 0 ? 1 + away / Shield.LAST : (PLANTED - away) / LIFTS, 0, 1)) : 0;
      const board = boards[f.index], shove = state.shove?.way ? undefined : state.shove, age = shove ? now - shove.at : 9;
      if (!board || age > .8 && !state.low && !high) return;
      return { board, ...shove, age, low: soft(state.low), high };
    }

    // How high above the sand a blow has thrown him this moment.
    function height({ hurt }) {
      const t = hurt?.air ? duel.time - hurt.at : Infinity;
      return t < hurt?.air ? GRAVITY / 2 * t * (hurt.air - t) : 0;
    }

    // What is left of a way he still has to go back.
    function resting(f, { rest }) {
      if (!rest) return [0, 0];
      const left = f.dead ? 1 : clamp(1 - (duel.time - rest.at) / SETTLE, 0, 1) ** 2;
      return [rest.x * left, rest.y * left];
    }

    // A blow carries his hips far from the place the game has him at. Broken off, he is not back there in an instant: he falls
    // where he is, or gives the way back while he reels.
    function settle(f, state, name, body) {
      if (name !== state.name) {
        const [x, y] = state.body ?? body;
        state.rest = { x: x - body[0], y: y - body[1], at: duel.time };
      }
      return resting(f, state);
    }

    /** The renderer's question: what does this fighter look like now? */
    function picture(f, facing, anim, _shape, progress) {
      const clip = cast[f.index], state = states[f.index];
      // In ice he stays exactly as it caught him.
      if (!(f.frozenUntil > duel.time && !f.dead && state.held)) state.held = doing(f, facing, anim, progress);
      let [name, at, angle, [x, y] = [0, 0], part] = state.held;
      // Whatever happens, he is never without a picture.
      if (!clip.loaded(name)) [name, at, angle] = ['idle', duel.time * .8, facing];
      const view = angle === undefined ? state.view : sideOf(f, state, angle), frame = clip.frameOf(name, at);
      const [hips, ahead, aside, high] = clip.markAt?.(name, at) ?? clip.marks[name][frame], turn = view * TURN / 16, air = height(state) * Z;
      const body = [x + hips * Math.cos(turn), y + hips * Math.sin(turn)], [restX, restY] = settle(f, state, name, body);
      x += restX - state.shift[0];
      y += restY - state.shift[1];
      if (state.breakage) {
        state.breakage.age = duel.time - state.breakage.at;
        // The picture's actual origin includes the lunge, the return and any lift off the sand.
        state.breakage.place = [f.x + x, f.y + y, air / Z];
      }
      const image = clip.picture(view, name, frame, at, { part, bears: crossing(f, state, burden(f, state)), seen: f.seen, breakage: state.breakage }) ?? state.last;
      if (!image || image.gone) return;
      state.last = image;
      state.name = name;
      state.body = [body[0] + restX, body[1] + restY];
      state.next = f.dead ? [restX, restY] : clip.blows[name] ? state.body : [restX, restY];
      const over = [x + ahead * Math.cos(turn) - aside * Math.sin(turn), y + ahead * Math.sin(turn) + aside * Math.cos(turn)];
      state.seen = { hips: [body[0] + restX, body[1] + restY], head: over.map((v, i) => v + state.shift[i]) };
      // The numbers hang clear of the crest.
      const head = [over[0], over[1] * K - high * Z - air - CREST];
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
      // A glance neither hauls him nor lifts him off his feet.
      const clip = `hurt:${behind ? 'turn' : clips.loaded(`hurt:${wound}`) && !(e.glance && lesser[wound]) ? wound : lesser[wound]}`, air = e.glance ? 0 : airOf(lift);
      states[victim.index].hurt = { clip, falls: falls === 'back' ? 'dead' : 'dead:knees', at: duel.time, air, open: e.opening };
      if (victim.bloodless && victim.dead) states[victim.index].breakage = {
        age: 0, at: duel.time, x: e.dirX, y: e.dirY, force: cast[by.index].blows[name].impact.push,
        kind: line.kind ?? 'cut', heavy: e.heavy || e.critical, hammer: by.weapon === 'maul' && name !== 'kick', arena: duel.arena
      };
      if (e.opening) states[victim.index].stunned = false;
      // How long he has other things to do than to fight back: flying, stumbling or getting up from his knee.
      const down = Math.max(air && air + .25, held.includes(clip) ? clips.blows[clip].seconds - .06 : 0);
      // On the side of him it comes from, wherever his head has got to.
      const { seen } = states[e.who], [x, y] = line.lands && seen ? between(seen, heightOf(line.lands)) : [];
      return { ...x !== undefined && { contact: { x: victim.x + x - e.dirX * SKIN, y: victim.y + y - e.dirY * SKIN, z: line.lands } }, name, line, down, lasts: clips.blows[clip].seconds, impact: Shield.impactOf(cast[by.index].blows[name].impact, line, by.kit.shield) };
    }

    /** Whether he keeps his feet where they are for a guard. */
    const guarding = index => duel.time < states[index].guarded + PLANTED && duel.time > states[index].guarded - Math.max(Shield.LEAD, standsAt(index)) - .05;
    /** The move he is at, where it takes him somewhere (`carrier` in showcase-steps.js): its clip, the moment in it, the way he faces and what tells it from the last. */
    function moment(index) {
      const f = duel.fighters[index], state = states[index], { blows } = cast[index], name = blowOf(f), now = duel.time;
      if (f.dead || f.stunnedUntil > now) return;
      if (name) return state.stopped?.action === f.action ? undefined : [name, momentOf(f.action, blows[name]), f.facing, f.action];
      if (now < state.guarded + blows[state.guard].seconds - standsAt(index)) return [state.guard, warding(index), state.toward ?? f.facing, state.guarded];
    }
    /** He wards something off, a blow of `by`'s that comes at the moment `at`: `how` is the guard for it, for those who have it. A guard that is
     * down is `low`: it is so by then, and a little beyond. `over` shows it whatever wound he has just had. */
    function guard(index, how, { at = duel.time, by, over } = {}) {
      if (over) states[index].hurt = undefined;
      const state = states[index], f = duel.fighters[index], other = duel.fighters[by];
      if (how === 'low') return lower(index, at + .1);
      const special = `brace:${how}`;
      const own = cast[index].loaded(special);
      Object.assign(state, { coming: other && { by: other, action: other.action }, crossed: undefined, guarded: at, guard: own ? special : 'brace', roof: how === 'high' && !own, toward: other && Math.atan2(other.y - f.y, other.x - f.x) });
    }
    /** His shield hangs low until then. */
    const lower = (index, until) => { Object.assign(states[index], { lowFrom: duel.time, lowUntil: Math.max(until, states[index].lowUntil) }); };

    // When and where a blade meets the shield that waits for it, by where the two stand just now. The pictures know neither: there it is the
    // usual moment. While they are `drawn`, everyone is moved aside by his shift.
    const usualOf = (f, name) => Math.min(lineOf(f, name).meets ?? Infinity, cast[f.index].blows[name].contact);
    function meeting(f, victim, drawn = false) {
      const state = states[f.index], own = states[victim.index], name = blowOf(f), his = cast[f.index].model, hers = cast[victim.index].model, usual = usualOf(f, name);
      if (!his || !hers) return { time: usual, u: 0, v: 0, iron: false };
      const place = (man, { shift: [x, y] }, [ahead, aside], angle) => ({ x: man.x + ahead - (drawn ? x : 0), y: man.y + aside - (drawn ? y : 0), angle });
      const left = resting(f, state), angle = state.view * TURN / 16, board = boardOf(victim, own), pose = hers.pose(own.guard, standsAt(victim.index), new Float32Array(hers.size));
      const mine = time => { const [x, y] = reach(f, state, name, time); return place(f, state, [left[0] + x, left[1] + y], angle); };
      const spot = place(victim, own, resting(victim, own), own.toward ?? victim.facing), when = { from: usual - EARLY, to: cast[f.index].blows[name].contact + LATE, usual };
      if (!board) return Ward.touch(his, name, mine, hers, pose, spot, when);
      const held = (own.roof ? Weight.bear(hers, pose, { board, high: 1 }) : pose).subarray(board.bone * 12);
      return Shield.touch(his, name, mine, board, held, spot, when);
    }

    /** A shield has stopped a blow: `taken` is what that does to both (`weigh` in showcase-shield.js). Answers with where they touched. */
    function stop(by, who, taken) {
      const f = duel.fighters[by], victim = duel.fighters[who], state = states[by], own = states[who], name = blowOf(f);
      if (state.action !== f.action) reach(f, state, name, 0);
      if (own.guarded < duel.time - .1) guard(who, lineOf(f, name).guard, { by });
      const spot = meeting(f, victim);
      reach(f, state, name, spot.time);
      const ahead = Math.min(AHEAD, Math.max(0, usualOf(f, name) - spot.time) + (taken.perfect ? AHEAD / 2 : 0));
      state.stopped = { action: f.action, at: duel.time, time: spot.time, late: taken.late, bounce: taken.bounce, gone: state.gone, ahead };
      own.shove = { at: duel.time, give: taken.give, u: spot.u, v: spot.v };
      if (taken.blade) {
        // Off to the side it came from, on the far side of the blade that is in its way; and that blade goes the way of the blow.
        Object.assign(state.stopped, { view: state.view, aside: own.guard === 'brace:right' ? -taken.aside : taken.aside });
        own.shove.way = [-1, own.guard === 'brace:right' ? .35 : -.35, own.guard === 'brace:high' ? -.6 : 0];
        own.crossed = spot.on;
      }
      return spot;
    }
    /** A foot in the middle of a shield that is up: it is driven back into the man behind it. Answers with where that is. */
    function slam(by, who) {
      const f = duel.fighters[by], victim = duel.fighters[who], own = states[who];
      const toward = Math.atan2(f.y - victim.y, f.x - victim.x), hers = cast[who].model, board = boards[who];
      Object.assign(own, { hurt: undefined, guarded: duel.time, toward, shove: { at: duel.time, give: SLAMS, u: 0, v: -.2 } });
      if (!hers) return {};
      const held = hers.pose(own.guard, standsAt(who), new Float32Array(hers.size)).subarray(board.bone * 12);
      return { spot: Shield.middle(board, held, { x: victim.x, y: victim.y, angle: toward }), iron: false };
    }
    /** He looses the bolt of the shot he is at. */
    const loosed = index => {
      const f = duel.fighters[index], shot = states[index].shot = blowOf(f), flying = duel.projectiles.findLast(one => one.owner === index);
      if (shot && flying) flying.high = lineOf(f, shot).high;
    };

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

    return { picture, shift, hit, stop, slam, guard, lower, guarding, moment, loosed, foresee, showing: index => states[index].name };
  }

  window.HadesShowcaseMoves = { direct, blowOf, momentOf };
})();
