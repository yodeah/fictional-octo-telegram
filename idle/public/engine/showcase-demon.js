// What the demon lord of the showcase can do besides fighting: he falls apart into bats and is somewhere else, throws himself back with one beat of
// his wings, hurls fire at whoever is far away, locks all but one of them in ice, draws them in, lets fire come up under their feet, and goes out of sight to come at somebody's back. Only this page knows of it. His blows stand among
// the attacks (showcase-attacks.js), which ask here; showcase-bats.js draws the bats and the fire.
(function () {
  const { HadesData: { armors }, HadesSimCore: { constrain, clamp, dist, emit, unit, angleDiff }, HadesSimActions: Actions, HadesShowcaseSpells: { refuge } } = window;

  // escapes  how often he gets out of the way of a blow that is coming, and how often a second when two or more are at him
  // veil, fire   how often a second he thinks of either while nobody is near; after: how often he goes out of sight once he has got away from them
  // hunts    how often a second his bats go after somebody who shoots at him from afar; storms: how often they save him from one
  // rests    seconds until he can do each of them again; first: from the beginning of a bout
  // swats    how often he cuts a shot out of the air that would hit him; answers: how often whoever he has turned off gets a thrust or a sweep for it at once
  // casts    how often a second he thinks of ice, of drawing them in and of the fire under their feet, whenever there is reason to
  // masters  how many of his blows no blade and no shield is quick enough for
  // poise    how much balance he finds back in a second beyond everyone's share: it takes more than one of them to stagger him. steady: for so many
  //          seconds after he was nobody staggers him again
  const men = {
    demon: { escapes: .2, swats: .85, answers: .8, crowded: 1.4, veil: .9, after: .75, hunts: 1.6, storms: .8, fire: 1.6, casts: 7, masters: .45, rests: { bats: 6.5, wings: 6, veil: 9, fire: 4.5, rime: 9, gather: 12, pillars: 11 }, first: { bats: 3, wings: 2, veil: 5, fire: .5, rime: 3, gather: 7, pillars: 2 }, poise: 24, steady: 7 }
  };
  // What he wears, under a name of this page's own: shots do less to a demon's hide and wings, and other people's fire and lightning less still.
  const HIDE = 'demonhide', TAKES = .62, FIREPROOF = .6;
  // The moments of his clips that count: gone into bats, off the ground, out of sight. How long the bats fly, and how long he then stands there.
  const FOLDS = .22, BEAT = .14, VEILS = .34, FLIGHT = .55, STANDS = .30;
  // What a wing-beat takes: how far back it carries him, how long he is out of reach, and how long until he does something else.
  const BACK = 3.6, ALOFT = .52, LANDS = .84;
  // A blow is seen coming when it has so long to go; so near they crowd him, and so far they have to be for him to vanish or to throw fire.
  const SOON = [.20, .34], NEAR = 2.7, CALM = 3.1, THROW = [3.8, 9.5];
  // Out of sight: for how long at the most, how fast he goes, from how far behind a man he strikes and how exactly behind him he has to be, and how
  // wide he goes round the others. `HEARS` is until when the one he has chosen still does not know, after the blow has begun.
  const LASTS = 4.6, PACE = 4.5, BEHIND = 2.5, REACH = [1.7, 3.1], EXACT = .5, ROUND = 2.1, HEARS = .70;
  // What is left of him to see then, how fast he fades, and how far whoever has lost him looks about.
  const FAINT = .13, FADES = .16, LOOKS = .85, TURNS = 1.7;
  // So much balance that nothing breaks it.
  const FIRM = -300;
  // For how long before it arrives he raises the sword against a shot, how far beside him it may pass, how near it is as he cuts it, and how soon after a ward he answers and how far.
  const RAISES = .14, WIDE = .75, TOUCH = 1.05, AFTER = .12, WITHIN = 4.2, CLOSE = 2.4;
  // So near two of them have to be for the ice, and within those distances for him to draw them in; so far off everyone is when he has time for the fire.
  const CROWDS = 3.9, DRAWS = [2.9, 5.6], CLEAR = 3;
  // The fire under their feet: how long before it comes up its marks no longer follow them, and how near one it burns.
  const FIXED = .34, BURNS = 1.25;
  // Drawn in: how near they end up, how long and how fast at the most they slide, and for how long after it they have not found their feet.
  const ENDS = 2.1, SLIDES = .55, FASTEST = 12, DIZZY = .3;
  const WALL = .5, ELBOWS = 1.3;
  // How far off somebody who shoots has to be for the bats to go after him, and how far from him they come down.
  const HUNTS = 4.2, BESIDE = 2.7;

  /** Those of one bout who can do that. */
  function powers(duel, { dice, fighterOf, foesOf, shoots }) {
    const states = duel.fighters.map(f => men[fighterOf(f)] && { rested: { ...men[fighterOf(f)].first }, asked: new WeakSet() }), lost = [], lords = duel.fighters.filter(f => states[f.index]);
    for (const f of lords) {
      const { kit } = f;
      f.fireproof = FIREPROOF;
      // Torn open it is another one (`:open`).
      for (const torn of ['', ':open']) armors[HIDE + torn] ??= { ...armors[kit.armor + torn], taken: { ...armors[kit.armor + torn].taken, ranged: TAKES } };
      kit.armor = HIDE;
    }
    /** Whether nothing takes his balance just now: he had lost it a moment ago, or fire gathers in his wings. */
    const firm = f => { const own = states[f.index]; return !!own && (duel.time < own.steady || f.action?.shape === 'nova'); };
    const able = (own, what) => duel.time >= own.rested[what];
    const rest = (f, what) => { states[f.index].rested[what] = duel.time + men[fighterOf(f)].rests[what]; };

    /** Whether nobody can see him just now. */
    const hidden = f => { const own = states[f.index]; return !!own && !f.dead && (!!own.veil && duel.time >= own.veil.from || !!own.flight && duel.time >= own.flight.leaves); };
    /** Whether a beat of his wings carries him back just now: until he lands he neither strikes nor turns anything off. */
    const aloft = f => duel.time < (states[f.index]?.lands ?? 0);
    /** Those a man can go for, as far as he sees them. */
    const seenBy = f => foesOf(f).filter(o => !hidden(o));

    // A blow on its way to him that leaves just enough time, each looked at once.
    function threat(f, own) {
      const blow = foesOf(f).map(o => o.action).find(a => a?.blow && a.room !== null && a.rival === f.index && !a.fate && a.windup - a.t >= SOON[0] && a.windup - a.t < SOON[1] && !own.asked.has(a));
      if (blow) own.asked.add(blow);
      return blow;
    }
    // Somebody calls a storm down on him. When it falls he is in the air, in many pieces, however short a time ago that was.
    function calls(f, own, line) {
      const spell = foesOf(f).map(o => o.action).find(a => a?.magic === 'storm' && duel.fighters[a.rival] === f && a.windup - a.t > FOLDS && a.windup - a.t < FOLDS + FLIGHT * .7 && !own.asked.has(a));
      if (!spell) return false;
      own.asked.add(spell);
      own.rested.bats = 0;
      return dice() < line.storms;
    }
    /** Whether the blow he strikes just now is one that nobody's guard is quick enough for. Settled once for each. */
    const beats = f => { const line = men[fighterOf(f)]; return !!line && (f.action.beats ??= dice() < line.masters); };

    // What his spells need besides the ring that goes out.
    const works = {
      // Everyone near him is out of the way for a while, but not the one he has chosen: that one he takes on alone.
      rime(f, a) {
        const man = duel.fighters[a.rival];
        a.struck ??= new Set(foesOf(f).length > 1 ? [man.index] : []);
        a.spared ??= new Set(a.struck);
        if (a.t >= a.windup) Object.assign(f, { target: man, retargetAt: duel.time + 2 });
      },
      // The marks go with them until shortly before, and whoever is off them then is not burned.
      pillars(f, a) {
        const foes = foesOf(f);
        if (a.t >= a.windup) {
          for (const mark of a.told ? [] : a.marks) emit(duel, 'erupt', { who: f.index, ...mark });
          a.told = true;
        } else if (a.t >= a.windup - FIXED) {
          a.marks ??= foes.map(({ x, y }) => ({ x, y }));
          a.struck = new Set(foes.filter(o => a.marks.every(mark => dist(o, mark) > BURNS)).map(o => o.index));
        }
      },
      // Those it has got hold of slide up to him, and he strikes before they have found their feet.
      gather(f, a, own, dt) {
        const left = a.windup + SLIDES - a.t;
        if (a.t < a.windup || left <= 0) return;
        const held = foesOf(f).filter(o => a.struck?.has(o.index)), ends = duel.time + a.windup + a.active + a.recover - a.t;
        for (const o of held) {
          const on = Math.min(Math.max(0, dist(f, o) - ENDS), FASTEST * dt, Math.max(0, dist(f, o) - ENDS) * dt / Math.max(left, dt)), [x, y] = unit(f.x - o.x, f.y - o.y);
          Object.assign(o, { x: o.x + x * on, y: o.y + y * on, vx: 0, vy: 0, action: null, stunnedUntil: Math.max(o.stunnedUntil, ends + DIZZY) });
        }
        if (held.length) own.answers = { foe: held.reduce((p, q) => dist(f, q) < dist(f, p) ? q : p), at: ends + dt };
      }
    };
    // Which of them there is reason for just now.
    function reason(f, own, away) {
      const far = foesOf(f).map(o => dist(f, o)), within = most => far.filter(d => d < most).length;
      if (within(CROWDS) > 1 && able(own, 'rime')) return 'rime';
      if (within(DRAWS[1]) > 1 && far.some(d => d > DRAWS[0] && d < DRAWS[1]) && able(own, 'gather')) return 'gather';
      if (away > CLEAR && able(own, 'pillars')) return 'pillars';
    }

    // A shot that is about to hit him, each looked at once.
    const headed = (f, p) => {
      const speed = Math.hypot(p.vx, p.vy), ahead = ((f.x - p.x) * p.vx + (f.y - p.y) * p.vy) / speed, aside = Math.abs((f.x - p.x) * p.vy - (f.y - p.y) * p.vx) / speed;
      return duel.fighters[p.owner].team !== f.team && aside < WIDE && ahead > 0 && ahead - TOUCH < speed * RAISES;
    };
    function swat(f, own, { swats }) {
      const { shot } = own, { action: a } = f;
      if (shot && duel.time >= shot.at - 1e-6) {
        own.shot = undefined;
        const { p } = shot;
        if (duel.projectiles.includes(p) && f.stunnedUntil <= duel.time) {
          duel.projectiles = duel.projectiles.filter(one => one !== p);
          const [dirX, dirY] = unit(p.vx, p.vy);
          emit(duel, 'parry', { who: f.index, by: p.owner, shot: true, x: p.x, y: p.y, dirX, dirY });
        }
      }
      const p = duel.projectiles.find(one => !own.asked.has(one) && headed(f, one));
      if (!p) return;
      own.asked.add(p);
      if (a && a.t < a.windup + a.active && a.around || dice() >= swats) return;
      const at = duel.time + Math.max(0, dist(f, p) - TOUCH) / Math.hypot(p.vx, p.vy);
      own.shot = { p, at };
      Object.assign(f, { action: null, readyAt: Math.max(f.readyAt, at + AFTER) });
      return { who: f.index, how: 'deflect', at, by: p.owner, over: true };
    }

    /** He has turned off a blow of `foe`'s, who stands open: he does not let that pass. */
    function answer(f, foe) {
      const own = states[f.index];
      if (own && dice() < men[fighterOf(f)].answers) own.answers = { foe, at: duel.time + AFTER };
    }
    function answers(f, own) {
      const { foe, at } = own.answers, away = dist(f, foe);
      if (duel.time < at) return;
      own.answers = undefined;
      if (!foe.dead && !f.action && away < WITHIN) strike(f, own, away < CLOSE ? 'reap' : 'pierce', foe);
    }

    const slips = (f, blow) => blow && Object.assign(blow, { fate: 'slipped', at: { x: f.x, y: f.y, angle: blow.angle } });

    // Behind whoever shoots, if there is room, or else beside him.
    function beside(f, foe) {
      for (const turn of [Math.PI, 2.2, -2.2, 1.5, -1.5]) {
        const x = foe.x + Math.cos(foe.facing + turn) * BESIDE, y = foe.y + Math.sin(foe.facing + turn) * BESIDE;
        if (!constrain(duel.arena, { x, y, size: 1 }, .46 + WALL) && !duel.fighters.some(o => o !== f && !o.dead && Math.hypot(o.x - x, o.y - y) < ELBOWS)) return { x, y };
      }
    }
    const shooter = f => foesOf(f).filter(o => shoots(o) && dist(f, o) > HUNTS).sort((a, b) => a.hp - b.hp)[0];

    function bats(f, own, blow) {
      if (!able(own, 'bats')) return;
      const foe = shooter(f), spot = foe && beside(f, foe) || refuge(duel, f, foesOf(f));
      if (!spot) return;
      slips(f, blow);
      own.flight = { spot, foe: foe && dist(foe, spot) < HUNTS ? foe : undefined, leaves: duel.time + FOLDS };
      rest(f, 'bats');
      Object.assign(f, { action: null, vx: 0, vy: 0, readyAt: duel.time + FOLDS + FLIGHT + STANDS });
      return { who: f.index, how: 'bats', at: own.flight.leaves, over: true };
    }
    function fly(f, own) {
      const { spot, foe: prey, leaves, from } = own.flight;
      if (!from) {
        if (f.stunnedUntil > duel.time) return void (own.flight = undefined);
        if (duel.time < leaves - 1e-6) return;
        own.flight.from = { x: f.x, y: f.y };
        f.safeUntil = leaves + FLIGHT + .1;
        f.seen = 0;
        emit(duel, 'bats', { who: f.index, from: own.flight.from, to: { x: spot.x, y: spot.y }, lasts: FLIGHT });
      }
      Object.assign(f, { vx: 0, vy: 0 });
      // He is where the middle of the swarm is, so that ring and name fly along.
      const t = clamp((duel.time - leaves) / FLIGHT, 0, 1), on = t * t * (3 - 2 * t), { from: start } = own.flight;
      Object.assign(f, { x: start.x + (spot.x - start.x) * on, y: start.y + (spot.y - start.y) * on });
      if (t < 1 - 1e-6) return;
      own.flight = undefined;
      Object.assign(f, { x: spot.x, y: spot.y });
      const foe = prey && !prey.dead ? prey : nearest(f);
      Object.assign(f, { target: foe, retargetAt: duel.time + (prey ? 6 : 1.5) });
      own.away = !prey;
      f.facing = Math.atan2(foe.y - f.y, foe.x - f.x);
      return { who: f.index, how: 'bats', at: duel.time, over: true };
    }

    function wings(f, own, blow) {
      const x = f.x - Math.cos(f.facing) * BACK, y = f.y - Math.sin(f.facing) * BACK;
      if (!able(own, 'wings') || constrain(duel.arena, { x, y, size: 1 }, .46 + WALL) || duel.fighters.some(o => o !== f && !o.dead && Math.hypot(o.x - x, o.y - y) < ELBOWS)) return;
      slips(f, blow);
      rest(f, 'wings');
      Object.assign(f, { action: null, vx: 0, vy: 0, safeUntil: Math.max(f.safeUntil, duel.time + ALOFT), readyAt: duel.time + LANDS });
      Object.assign(own, { away: true, lands: duel.time + ALOFT, answers: undefined });
      emit(duel, 'wingbeat', { who: f.index, x: f.x, y: f.y });
      return { who: f.index, how: 'wings', at: duel.time + BEAT, over: true };
    }

    const nearest = f => foesOf(f).reduce((a, b) => dist(f, b) < dist(f, a) ? b : a);
    const free = f => !f.action && f.readyAt <= duel.time;

    // He begins a blow of his choice, which the attacks ask for by `wish`.
    function strike(f, own, name, foe) {
      own.wish = name;
      Object.assign(f, { target: foe, retargetAt: duel.time + (shoots(foe) ? 4 : 1.5) });
      Actions.startAttack(duel, f, foe, name === 'fire' ? 'attack' : 'alt');
    }

    function vanish(f, own) {
      own.veil = { began: duel.time, from: duel.time + VEILS };
      rest(f, 'veil');
      f.readyAt = own.veil.from + .1;
      return { who: f.index, how: 'veil', at: own.veil.from, over: true };
    }
    // Out of sight he goes round behind somebody, and strikes once he is there.
    function stalk(f, own) {
      const { veil } = own, ends = f.lastHurt > veil.began || f.stunnedUntil > duel.time || duel.time > veil.from + LASTS;
      if (ends) return void (own.veil = undefined);
      f.readyAt = duel.time + .1;
      if (duel.time < veil.from) return;
      if (!veil.told) {
        veil.told = true;
        emit(duel, 'veil', { who: f.index, x: f.x, y: f.y });
      }
      const back = o => { const spot = { x: o.x - Math.cos(o.facing) * BEHIND, y: o.y - Math.sin(o.facing) * BEHIND, size: 1 }; constrain(duel.arena, spot); return spot; };
      // One who shoots rather than others.
      const price = o => dist(f, back(o)) - (shoots(o) ? 8 : 0);
      if (!veil.prey || veil.prey.dead) veil.prey = foesOf(f).reduce((a, b) => price(b) < price(a) ? b : a);
      const { prey } = veil, away = dist(f, prey), toward = Math.atan2(prey.y - f.y, prey.x - f.x);
      if (away > REACH[0] && away < REACH[1] && Math.abs(angleDiff(prey.facing, toward)) < EXACT) {
        own.veil = undefined;
        own.prey = { man: prey, until: duel.time + HEARS };
        strike(f, own, 'ambush', prey);
        return;
      }
      const spot = back(prey), [x, y] = unit(spot.x - f.x, spot.y - f.y);
      let [vx, vy] = [x, y];
      // Round whoever is in the way, on the side that is the shorter one.
      for (const o of foesOf(f)) {
        const [ox, oy] = unit(o.x - f.x, o.y - f.y), near = clamp((ROUND + .5 - dist(f, o)) / .8, 0, 1);
        if (!near || ox * x + oy * y < 0) continue;
        const side = ox * y < oy * x ? -1 : 1;
        vx += (-oy * side * 1.6 - ox * .8) * near;
        vy += (ox * side * 1.6 - oy * .8) * near;
      }
      const [ux, uy] = unit(vx, vy), pace = PACE * clamp(dist(f, spot) / .8, .3, 1);
      Object.assign(f, { vx: ux * pace, vy: uy * pace });
    }

    // He turns up again, or goes, little by little.
    function show(f, own, dt) {
      const want = f.dead ? 1 : own.flight?.from ? 0 : own.veil && duel.time >= own.veil.from - FADES ? FAINT : 1, now = f.seen ?? 1;
      f.seen = own.flight?.from ? 0 : now + clamp(want - now, -dt / FADES, dt / FADES);
    }

    /** Once a step, before anybody's blow begins. Answers with what he is seen doing if he has just begun to do it. */
    function step(f, dt) {
      const own = states[f.index];
      if (!own) return;
      show(f, own, dt);
      if (f.dead || !foesOf(f).length) return void Object.assign(own, { flight: undefined, veil: undefined, prey: undefined });
      const line = men[fighterOf(f)], dazed = f.stunnedUntil > duel.time;
      if (dazed) own.steady = f.stunnedUntil + line.steady;
      // The game itself lets balance come back only some time after a blow, and starts from nothing then.
      if (firm(f)) Object.assign(f, { stance: FIRM, lastStanceHit: duel.time });
      else f.stance = Math.max(0, f.stance - dt * line.poise);
      if (own.flight) return fly(f, own);
      if (own.veil) return stalk(f, own);
      const { action: a } = f, rises = own.dazed && !dazed;
      own.dazed = dazed;
      if (dazed) own.answers = undefined;
      works[a?.blow]?.(f, a, own, dt);
      const cut = !dazed && f.safeUntil <= duel.time && swat(f, own, line);
      if (cut) return cut;
      if (own.answers && !aloft(f)) answers(f, own);
      if (a && a.t < a.windup + a.active || dazed || f.safeUntil > duel.time) return;
      const blow = threat(f, own), close = foesOf(f).filter(o => dist(f, o) < NEAR).length;
      // Back on his feet among them he does not wait for the next one.
      if (rises && close || (blow ? dice() < line.escapes : close > 1 && dice() < line.crowded * dt)) {
        const ways = dice() < .5 ? [bats, wings] : [wings, bats], gone = ways[0](f, own, blow) ?? ways[1](f, own, blow);
        if (gone) return gone;
      }
      const storm = calls(f, own, line) && bats(f, own);
      if (storm) return storm;
      const foe = nearest(f), away = dist(f, foe);
      if (!free(f)) return;
      const spell = reason(f, own, away);
      if (spell && dice() < line.casts * dt) {
        rest(f, spell);
        strike(f, own, spell, foe);
        return;
      }
      // Once he has got away from them he may be gone altogether.
      const slinks = own.away && dice() < line.after;
      own.away = false;
      if (away > CALM && able(own, 'veil') && (slinks || dice() < line.veil * dt)) return vanish(f, own);
      if (shooter(f) && dice() < line.hunts * dt) {
        const gone = bats(f, own);
        if (gone) return gone;
      }
      if (away > THROW[0] && away < THROW[1] && able(own, 'fire') && dice() < line.fire * dt) {
        rest(f, 'fire');
        strike(f, own, 'fire', foe);
      }
    }

    /** The blow he has chosen himself for the attack that has just begun, if he has. Once. */
    function wish(f) {
      const own = states[f.index], name = own?.wish;
      if (name) own.wish = undefined;
      return name;
    }

    // Who has nobody to go for: all there are against him are out of sight, or he is the one that is come for and does not know it yet.
    const misses = f => !f.dead && f.stunnedUntil <= duel.time && lords.some(lord => {
      const { prey } = states[lord.index];
      return lord.team !== f.team && !lord.dead && (prey?.man === f && duel.time < prey.until || hidden(lord) && !seenBy(f).length);
    });

    /** Before the game's step: whoever has lost him stands and waits, and whoever has not goes for somebody he sees. */
    function blind() {
      for (const f of duel.fighters) {
        // Whatever chance he sees from up there, he takes it when he is down.
        if (aloft(f)) f.readyAt = Math.max(f.readyAt, states[f.index].lands);
        if (misses(f)) {
          lost[f.index] ??= { facing: f.facing, since: duel.time, side: dice() < .5 ? 1 : -1 };
          if (f.action && f.action.t < f.action.windup) f.action = null;
          f.readyAt = Math.max(f.readyAt, duel.time + .08);
          f.kit.speed = f.vx = f.vy = 0;
          continue;
        }
        lost[f.index] = undefined;
        if (!f.target || !hidden(f.target)) continue;
        const [first] = seenBy(f).sort((p, q) => dist(f, p) - dist(f, q));
        if (first) Object.assign(f, { target: first, retargetAt: duel.time + .5 });
      }
    }
    /** After it: he looks for him where he was, and to either side. */
    function look() {
      for (const [i, one] of lost.entries()) if (one && !duel.fighters[i].dead) duel.fighters[i].facing = one.facing + Math.sin((duel.time - one.since) * TURNS) * LOOKS * one.side;
    }

    return { step, blind, look, wish, hidden, aloft, seenBy, firm, answer, beats };
  }

  window.HadesShowcaseDemon = { men, ALOFT, BURNS, FLIGHT, FAINT, BACK, powers };
})();
