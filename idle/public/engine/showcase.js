// Two against two between the sculpted fighters, for someone who has never seen the game. The fight is the game's own;
// only how far each weapon reaches is changed, and only on this page, to the distances the blows are drawn for.
(function () {
  const {
    HadesRender: Render, HadesSim: Sim, HadesData: { weapons }, HadesShowcaseArena: Arena, HadesShowcaseCast: Cast, HadesShowcaseMoves: Moves, HadesShowcasePace: Pace
  } = window;
  const $ = id => document.getElementById(id);
  const STEP = 1 / 60, SLOW = .3, AFTER = 4.6;

  // Whoever carries more is slower on his feet. Health is set so that either side wins about as often; the crossbow man
  // needs more of it with nobody in front of him. The second name is for a bout against his own like.
  const men = {
    crossbow: { names: ['Cassius', 'Lucius'], arms: 'Heavy crossbow', weapon: 'heavycrossbow', shield: 'none', pace: 3.4, hp: 274, alone: 450 },
    flail: { names: ['Drusus', 'Cato'], arms: 'Flail & round shield', weapon: 'flail', shield: 'round', pace: 3.9, hp: 285 },
    hammer: { names: ['Brutus', 'Gallus'], arms: 'War hammer', weapon: 'maul', shield: 'none', pace: 3.7, hp: 422 },
    sword: { names: ['Varro', 'Crixus'], arms: 'Sword & tall shield', weapon: 'gladius', shield: 'scutum', pace: 3.9, hp: 412 }
  };
  // ?bout=flail-crossbow puts others in the ring: one or two men a side, by those names.
  const sidesOf = text => text?.split('-').map(side => side.split(',').filter(man => Object.hasOwn(men, man)).slice(0, 2));
  const wishes = new URLSearchParams(location.search), asked = sidesOf(wishes.get('bout'));
  const sides = asked?.length === 2 && asked.every(side => side.length) ? asked : [['crossbow', 'flail'], ['hammer', 'sword']];
  const lineup = sides.flatMap((side, team) => side.map(man => ({ ...men[man], man, team, hp: side.length === 1 && men[man].alone || men[man].hp })));
  for (const [i, one] of lineup.entries()) one.name = one.names[lineup.slice(0, i).filter(other => other.man === one.man).length % 2];
  // Closer than this he has no room for his weapon and uses his boot, his shield or the butt of the bow.
  const crowded = { heavycrossbow: 2.5, maul: 1.8, gladius: 1.6, flail: 1.7 };
  const reaches = {
    gladius: [{ reach: 2.95, range: undefined, windup: .36 }, { reach: 2.8, range: undefined }], maul: [{ reach: 2.6, radius: 1.2 }, { reach: 1.9 }],
    flail: [{ reach: 3.2 }, { reach: 2.75 }], heavycrossbow: [{ reach: 9.8 }, {}]
  };
  for (const [name, [own, alt]] of Object.entries(reaches)) {
    Object.assign(weapons[name], own);
    Object.assign(weapons[name].alt, alt);
  }

  const wins = [0, 0];
  // ?step=3 leaves out as much of the arena as a slow phone would; without it the page finds its own step.
  const pace = Pace.watch(Pace.asked(wishes.get('step')));
  let cast, arena, duel, stage, seed = 11, owed = 0, pause = 0, slow = 0, over = 0, slowed = false, last = 0, tags;

  function begin() {
    duel = Sim.createBattle(lineup.map(({ name, weapon, shield, team }) => ({ entry: { kit: 'murmillo', weapon, reserve: weapon, shield }, name, team })), seed++, Arena.map);
    for (const [i, f] of duel.fighters.entries()) f.hp = f.maxHP = lineup[i].hp;
    stage = Moves.direct(duel, cast);
    owed = pause = slow = over = 0;
    Render.reset();
    $('result').hidden = true;
    for (const f of duel.fighters) $('cards').children[f.index].dataset.fallen = 'false';
  }

  const helpless = f => f.dead || f.stunnedUntil > duel.time;

  // The lunges are made for more room than the game's fighters give each other: who is not striking keeps out of arm's reach.
  function spread() {
    for (const f of duel.fighters) {
      if (helpless(f) || f.action) continue;
      for (const o of duel.fighters) {
        if (o.team === f.team || helpless(o)) continue;
        const x = f.x - o.x, y = f.y - o.y, gap = Math.hypot(x, y), shy = Math.max(0, 2.9 - gap);
        f.vx += x / gap * shy;
        f.vy += y / gap * shy;
      }
    }
  }

  // An attack begun on someone right on top of him becomes a shove at close quarters.
  function crowd(f) {
    const a = f.action;
    if (!a || a.t > STEP * 1.5 || a.kind === 'kick') return;
    const near = Math.min(...duel.fighters.filter(o => o.team !== f.team && !o.dead).map(o => Math.hypot(o.x - f.x, o.y - f.y)));
    if (near < crowded[f.weapon]) Object.assign(a, { kind: 'kick', shape: 'kick', alt: false, reach: 2.4, spread: 1.1, windup: .24, active: .1, recover: .42 });
  }

  // The victim is thrown and reels by the weight and speed of the blow, not by the game's one figure for light weapons
  // and one for heavy. The chain round his leg pulls him the other way. Answers with the blow's impact, if it was one.
  function weigh(e) {
    const blow = stage.hit(e);
    if (!blow) return;
    const { push, stagger } = blow.impact, victim = duel.fighters[e.who], way = blow.name === 'wrap' ? -1 : 1;
    victim.vx = e.dirX * push * way * 7;
    victim.vy = e.dirY * push * way * 7;
    if (stagger > .4 && !victim.dead) {
      victim.stunnedUntil = Math.max(victim.stunnedUntil, duel.time + stagger);
      victim.action = null;
    }
    return blow.impact;
  }

  function step() {
    for (const [i, f] of duel.fighters.entries()) {
      // Feet set for a blow stay where they are, and there are no pictures of him without his shield.
      f.kit.speed = f.action ? 0 : lineup[i].pace;
      if (lineup[i].shield !== 'none') f.shieldHits = 3;
    }
    spread();
    Sim.step(duel, STEP);
    duel.fighters.forEach(crowd);
    for (const e of duel.events) {
      // The blows have their own smear, where the game would paint its own weapon's over them.
      if (e.type !== 'swing') Render.onEvent(e, duel);
      const thrown = e.type === 'hit' && e.dirX !== undefined, impact = thrown ? weigh(e) : undefined;
      if (thrown) pause = Math.max(pause, impact?.freeze ?? .02);
      arena.hear(e, duel, impact);
      if (e.type === 'block') stage.guard(e.who);
      if (e.type === 'death') {
        $('cards').children[e.who].dataset.fallen = 'true';
        if (duel.winner !== null) finish();
      }
    }
    duel.events.length = 0;
  }

  function finish() {
    slow = 1.1;
    wins[duel.winner]++;
    $('winner').textContent = lineup.filter(man => man.team === duel.winner).map(man => man.name).join(' & ');
    $('verdict').textContent = lineup.filter(man => man.team === duel.winner).length > 1 ? 'stand over the fallen' : 'stands over the fallen';
    $('result').dataset.team = duel.winner;
    $('result').hidden = false;
    $('score').textContent = `${wins[0]} : ${wins[1]}`;
  }

  function advance(real) {
    if (pause > 0) { pause -= real; return 0; }
    const dt = real * (slow > 0 ? SLOW : 1);
    slow -= real;
    for (owed += dt; owed >= STEP; owed -= STEP) step();
    if (duel.winner !== null && (over += real) > AFTER) begin();
    return dt;
  }

  // The game draws a glow at the hands of whoever aims, and looses a bolt from over the head. This one is held at the
  // shoulder and glows with nothing, so both are put right while the picture is made.
  function draw(dt) {
    const aiming = duel.fighters.filter(f => f.action?.shape === 'bolt').map(f => f.action);
    for (const a of aiming) a.shape = 'shot';
    for (const p of duel.projectiles) p.y += .5;
    Render.draw(duel, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: stage.picture });
    for (const p of duel.projectiles) p.y -= .5;
    for (const a of aiming) a.shape = 'bolt';
    // Each name at its owner's feet.
    for (const [i, f] of duel.fighters.entries()) {
      const { x, y } = Render.screen(f.x, f.y), tag = tags[i];
      tag.hidden = f.dead;
      tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 16px)`;
    }
  }

  function ease() {
    arena.ease(pace.step);
    Render.resize();
  }

  // How many pictures a second it really shows, how long it works on each and at which step it is, told twice a second.
  let counted = 0, since = 0, spent = 0;
  function count(now) {
    counted++;
    if (now - since < 500) return;
    $('fps').textContent = `${Math.round(counted * 1000 / (now - since))} fps · ${(spent / counted).toFixed(1)} ms · step ${pace.step}`;
    counted = spent = 0;
    since = now;
  }

  function frame(now) {
    count(now);
    const gap = now - last, real = Math.max(0, Math.min(.05, gap / 1000)) * (slowed ? SLOW : 1);
    last = now;
    const began = performance.now();
    draw(advance(real));
    const work = performance.now() - began;
    spent += work;
    if (pace.tell(gap, work)) ease();
    requestAnimationFrame(frame);
  }

  function toggle() {
    slowed = !slowed;
    $('slow').setAttribute('aria-pressed', String(slowed));
  }

  // A card under the arena and a name at his feet for each man, and none for places nobody fills.
  function announce() {
    tags = [...$('tags').children];
    for (const [i, card] of [...$('cards').children].entries()) {
      const one = lineup[i];
      card.hidden = !one;
      tags[i].hidden = true;
      if (!one) continue;
      card.dataset.team = one.team;
      card.children[0].textContent = tags[i].textContent = one.name;
      card.children[1].textContent = one.arms;
    }
  }

  async function open() {
    $('again').disabled = $('slow').disabled = true;
    $('retry').hidden = true;
    $('loading').textContent = 'The gladiators are arming…';
    try {
      // The small pictures do wherever the large ones would only be shrunk again.
      const wide = window.innerWidth, density = Math.min(wide, 1240) / 23.6 * 1.29 * Math.min(window.devicePixelRatio, 2);
      const small = wide < 700 || density < 75, bar = $('bar'), parts = [arena ? .1 : 0, 0];
      const progress = (i, share) => part => { parts[i] = part * share; bar.value = parts[0] + parts[1]; };
      // Trying again, what came the first time is still there.
      const floor = async () => { arena ??= await Arena.load($('ground'), { small, progress: progress(0, .1) }); };
      [cast] = await Promise.all([Cast.load(lineup.map(man => ({ fighter: Moves.fighterOf(man), team: man.team ? 'blue' : 'red' })), {
        small, budget: small ? 24 : 70, progress: progress(1, .9)
      }), floor()]);
      // The sides they walk in on, so that nobody is missing from the first picture.
      await Promise.all(cast.flatMap((clips, i) => ['idle', 'run'].map(name => clips.ready(lineup[i].team ? 8 : 0, name))));
    } catch {
      $('loading').textContent = 'The gladiators could not be loaded.';
      $('retry').hidden = false;
      return;
    }
    $('gate').hidden = true;
    $('again').disabled = $('slow').disabled = false;
    arena.ease(pace.step);
    Render.init($('arena'), { stage: arena.stage });
    begin();
    last = since = performance.now();
    requestAnimationFrame(frame);
  }

  announce();
  $('again').addEventListener('click', begin);
  $('slow').addEventListener('click', toggle);
  $('retry').addEventListener('click', () => { window.HadesShowcase.ready = open(); });
  window.HadesShowcase = { ready: open(), get duel() { return duel; }, get cast() { return cast; }, get arena() { return arena; }, pace, showing: i => stage.showing(i) };
})();
