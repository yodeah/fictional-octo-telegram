// Two against two between the sculpted fighters, for someone who has never seen the game. The fight is the game's own;
// only how far each weapon reaches is changed, and only on this page, to the distances the blows are drawn for.
(function () {
  const {
    HadesRender: Render, HadesDraw: { state: drawn }, HadesSim: Sim, HadesData: { weapons },
    HadesShowcaseArena: Arena, HadesShowcaseAttacks: Attacks, HadesShowcaseCast: Cast, HadesShowcaseLineup: Lineup, HadesShowcaseMoves: Moves, HadesShowcasePace: Pace
  } = window;
  const $ = id => document.getElementById(id);
  const STEP = 1 / 60, SLOW = .3, AFTER = 4.6;
  // How far rivals and friends keep from each other, and who comes how close now and then for a blow that needs no room.
  const APART = 2.9, CLOSE = 1.9, FRIENDS = 1.6;
  Attacks.arm(weapons);

  const wins = [0, 0];
  const wishes = new URLSearchParams(location.search), asked = Lineup.sidesOf(wishes.get('bout'));
  // ?step=3 leaves out as much of the arena as a slow phone would; without it the page finds its own step.
  const pace = Pace.watch(Pace.asked(wishes.get('step')));
  let arena, hall, roster, duel, stage, wits, seed = 11, owed = 0, pause = 0, slow = 0, over = 0, slowed = false, last = 0, tags;
  // Who fights now ({ line, cast }), who comes next once they are there, whose turn that is, and whether they are being fetched.
  let troupe = { line: Lineup.lineOf(asked ?? Lineup.USUAL) }, coming, turn, fetching = false, turning = false;
  const castOf = line => line.map(({ fighter, color }) => ({ fighter, team: color }));

  function begin() {
    const { line, cast } = troupe;
    duel = Sim.createBattle(line.map(({ name, weapon, shield, team }) => ({ entry: { kit: 'murmillo', weapon, reserve: weapon, shield }, name, team })), seed++, Arena.map);
    for (const [i, f] of duel.fighters.entries()) f.hp = f.maxHP = line[i].hp;
    stage = Moves.direct(duel, cast);
    wits = Attacks.wits(duel, cast, duel.seed);
    owed = pause = slow = over = 0;
    Render.reset();
    $('result').hidden = true;
    for (const f of duel.fighters) $('cards').children[f.index].dataset.fallen = 'false';
    behind();
  }

  // The sides they walk in on, so that nobody is missing from the first picture.
  const steps = ({ line, cast }) => cast.flatMap((clips, i) => ['idle', 'run'].map(name => [clips, line[i].team ? 8 : 0, name]));
  const dress = who => Promise.all(steps(who).map(([clips, view, name]) => clips.ready(view, name)));
  const dressed = who => steps(who).every(([clips, view, name]) => clips.here(view, name));

  /** The next bout: whoever's turn it is if they are there by now, otherwise the same four again. */
  async function next() {
    if (turning) return;
    const old = troupe, now = coming ?? old;
    if (!dressed(now)) {
      turning = true;
      await dress(now);
      turning = false;
    }
    if (now !== old) {
      troupe = now;
      coming = turn = undefined;
      for (const clips of old.cast) clips.leave();
      hall.keep(castOf(now.line));
      announce();
    }
    begin();
  }

  // While they fight: first the attacks that could wait, then the next four. Nothing here ever stops the bout; what fails
  // is tried again with the next one.
  async function behind() {
    if (fetching) return;
    fetching = true;
    const { line } = troupe;
    await hall.rest(castOf(line));
    turn ??= Lineup.lineOf(roster.next());
    if (!coming && turn.map(one => one.man).join() !== line.map(one => one.man).join()) {
      // Ready to walk in, so that a new bout starts the moment it is asked for.
      const load = async () => {
        const four = { line: turn, cast: await hall.load(castOf(turn)) };
        await dress(four);
        return four;
      };
      coming = await load().catch(load).catch(() => undefined);
    } else if (!coming) turn = undefined;
    fetching = false;
  }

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

  // What the game would write over the fight: the names of its own attacks, which are others here.
  const quiet = ['swing', 'technique', 'bash', 'kick', 'dashstrike'];

  // One word at a time over each man, the loudest; the numbers stay.
  function hush() {
    const told = new Map();
    for (const one of drawn.floaters.slice().reverse()) {
      if (/^[+\d]/.test(one.text)) continue;
      const other = told.get(one.who);
      if (!other || one.size > other.size) told.set(one.who, one);
    }
    drawn.floaters = drawn.floaters.filter(one => {
      const number = /^[+\d]/.test(one.text);
      if (number && told.has(one.who)) one.tag = '';
      return number || told.get(one.who) === one;
    });
  }

  function step() {
    const { line } = troupe;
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
      const thrown = e.type === 'hit' && e.dirX !== undefined, blow = thrown ? weigh(e) : undefined;
      // The blows have their own smear, where the game would paint its own weapon's over them. A blunt one leaves no cut.
      if (!quiet.includes(e.type)) Render.onEvent(blow?.line.kind === 'blunt' ? { ...e, kick: true } : e, duel);
      if (thrown) pause = Math.max(pause, blow?.impact.freeze ?? .02);
      arena.hear(e, duel, blow?.impact);
      if (e.type === 'shoot') stage.loosed(e.who);
      if (e.type === 'block') stage.guard(e.who, Attacks.guardFor(duel, e));
      if (e.type === 'parry') stage.guard(e.who, 'spin');
      if (e.type === 'dodge' && !duel.fighters[e.who].dash) stage.guard(e.who, 'duck');
      if (e.type === 'death') {
        $('cards').children[e.who].dataset.fallen = 'true';
        if (duel.winner !== null) finish();
      }
    }
    duel.events.length = 0;
  }

  function finish() {
    dress(coming ?? troupe);
    const winners = troupe.line.filter(man => man.team === duel.winner);
    slow = 1.1;
    wins[duel.winner]++;
    $('winner').textContent = namesOf(winners);
    $('verdict').textContent = winners.length > 1 ? 'stand over the fallen' : 'stands over the fallen';
    $('result').dataset.team = duel.winner;
    $('result').hidden = false;
    $('score').textContent = `${wins[0]} : ${wins[1]}`;
  }

  function advance(real) {
    if (pause > 0) { pause -= real; return 0; }
    const dt = real * (slow > 0 ? SLOW : 1);
    slow -= real;
    for (owed += dt; owed >= STEP; owed -= STEP) step();
    if (duel.winner !== null && (over += real) > AFTER) next();
    return dt;
  }

  // Each name at its owner's feet, unless it would lie across somebody else or over another name.
  function label() {
    const places = duel.fighters.map(f => Render.screen(f.x, f.y)), unit = Render.screen(1, 0).x - Render.screen(0, 0).x, taken = [];
    for (const [i, f] of duel.fighters.entries()) {
      const { x, y } = places[i], tag = tags[i], half = 9 + tag.textContent.length * 3.6;
      tag.hidden = f.dead;
      if (f.dead) continue;
      tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 22px)`;
      const covers = places.some((o, k) => k !== i && Math.abs(o.x - x) < half + unit * .7 && o.y > y + 8 && o.y - unit * 2.2 < y + 42);
      const crossed = taken.some(o => Math.abs(o.x - x) < half + o.half && Math.abs(o.y - y) < 20);
      if (!covers && !crossed) taken.push({ x, y, half });
      tag.style.opacity = covers || crossed ? '0' : '1';
    }
  }

  // The game draws a glow at the hands of whoever aims, and looses a bolt from over the head. This one is held at the
  // shoulder and glows with nothing, so both are put right while the picture is made.
  function draw(dt) {
    hush();
    const aiming = duel.fighters.filter(f => f.action?.shape === 'bolt').map(f => f.action), bolts = duel.projectiles.map(p => p.weapon);
    for (const a of aiming) a.shape = 'shot';
    for (const p of duel.projectiles) {
      p.y += .5;
      p.weapon = duel.fighters[p.owner].weapon;
    }
    Render.draw(duel, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: stage.picture });
    for (const [i, p] of duel.projectiles.entries()) {
      p.y -= .5;
      p.weapon = bolts[i];
    }
    for (const a of aiming) a.shape = 'bolt';
    label();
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

  const namesOf = men => men.map(man => man.name).join(' & ');

  // A card under the arena and a name at his feet for each man, and none for places nobody fills. The page is called after them.
  function announce() {
    const { line } = troupe;
    tags = [...$('tags').children];
    for (const [i, card] of [...$('cards').children].entries()) {
      const one = line[i];
      card.hidden = !one;
      tags[i].hidden = true;
      card.children[0].textContent = tags[i].textContent = one?.name ?? '';
      card.children[1].textContent = one?.arms ?? '';
      if (one) card.dataset.team = one.team;
    }
    const [red, blue] = [0, 1].map(team => line.filter(one => one.team === team));
    document.title = `${namesOf(red)} against ${namesOf(blue)} · Ash & Obol`;
    const arms = side => side.map(one => one.arms.toLowerCase()).join(' and ');
    $('about').content = `Over the lava of the underworld: ${arms(red)} against ${arms(blue)}.`;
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
      const gladiators = async () => {
        if (!roster) {
          roster = Lineup.roster(await Cast.baked(), asked);
          troupe = { line: Lineup.lineOf(roster.next()) };
          announce();
        }
        hall ??= Cast.hall({ small, budget: small ? 24 : 70 });
        troupe.cast = await hall.load(castOf(troupe.line), progress(1, .9));
      };
      await Promise.all([gladiators(), floor()]);
      await dress(troupe);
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
  $('again').addEventListener('click', next);
  $('slow').addEventListener('click', toggle);
  $('retry').addEventListener('click', () => { window.HadesShowcase.ready = open(); });
  window.HadesShowcase = { ready: open(), get duel() { return duel; }, get cast() { return troupe.cast; }, get line() { return troupe.line; }, get coming() { return coming; }, get wits() { return wits; }, get arena() { return arena; }, pace, showing: i => stage.showing(i) };
})();
