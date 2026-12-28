// Two against two between the sculpted fighters, for someone who has never seen the game. The fight is the game's own;
// only how far each weapon reaches is changed, and only on this page, to the distances the blows are drawn for.
(function () {
  const {
    HadesRender: Render, HadesDraw: { state: drawn },
    HadesShowcaseArena: Arena, HadesShowcaseBout: Bout, HadesShowcaseCast: Cast, HadesShowcaseFeet: Feet, HadesShowcaseLineup: Lineup, HadesShowcasePace: Pace
  } = window;
  const $ = id => document.getElementById(id);
  const { STEP } = Bout, SLOW = .3, AFTER = 4.6, PATIENCE = 2000;
  // How much of what is needed to walk in is the arena, in bytes.
  const ARENA = .18;

  const wins = [0, 0];
  const wishes = new URLSearchParams(location.search), asked = Lineup.sidesOf(wishes.get('bout'));
  // ?step=3 leaves out as much of the arena as a slow phone would; without it the page finds its own step.
  const pace = Pace.watch(Pace.asked(wishes.get('step')));
  let arena, hall, roster, bout, duel, stage, wits, seed = 11, owed = 0, pause = 0, slow = 0, over = 0, slowed = false, last = 0;
  // Who fights now ({ line, cast }), who comes next once they are there, whose turn that is, and whether they are being fetched.
  let troupe = { line: Lineup.lineOf(asked ?? Lineup.USUAL) }, coming, turn, fetching = false, turning = false, small = false;
  // What has been fetched, or given up, during this bout, and when to ask for the weapons again.
  const tried = new Set();
  let again = 0;
  const castOf = line => line.map(({ fighter, color }) => ({ fighter, team: color }));

  function begin() {
    bout = Bout.start(troupe.line, troupe.cast, seed++);
    ({ duel, stage, wits } = bout);
    owed = pause = slow = over = 0;
    Render.reset();
    $('result').hidden = true;
    for (const f of duel.fighters) $('cards').children[f.index].dataset.fallen = 'false';
    $('late').hidden = wits.armed;
    tried.clear();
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

  // What is still to be fetched, the most urgent first: what they hit with, the rarer attacks, the large pictures of each
  // of them, then the next four, and their large pictures too.
  function errands() {
    const { line } = troupe, own = castOf(line), sharpen = one => [`sharpen ${one.fighter} ${one.team}`, () => hall.sharpen(one)];
    if (!wits.armed) return [['arm', () => arm(own)]];
    const four = coming && castOf(coming.line), others = four ? [['rest of the next', () => hall.rest(four)], ...four.map(sharpen)] : [['next', invite]];
    return [['rest', () => hall.rest(own)], ...own.map(sharpen), ...others];
  }

  async function arm(four) {
    await hall.arm(four, part => { $('weapons').value = part; });
    $('late').hidden = true;
  }

  // The next four, ready to walk in and to fight, so that a new bout starts the moment it is asked for.
  async function invite() {
    turn ??= Lineup.lineOf(roster.next());
    if (turn.map(one => one.man).join() === troupe.line.map(one => one.man).join()) {
      turn = undefined;
      return;
    }
    const four = { line: turn, cast: await hall.load(castOf(turn)) };
    await hall.arm(castOf(turn));
    // A phone would throw their pictures away again before the bout is over: there `finish` unpacks them.
    if (!small) await dress(four);
    coming = four;
  }

  // Goes on all of them while they fight. Nothing here ever stops the bout; what fails twice is left until the next one,
  // only the weapons are asked for again and again.
  async function behind() {
    if (fetching) return;
    fetching = true;
    for (let one; (one = errands().find(([name]) => !tried.has(name)));) {
      const [name, run] = one;
      tried.add(name);
      await run().catch(run).catch(() => { if (name === 'arm') again = performance.now() + PATIENCE; });
    }
    fetching = false;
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

  // What happened in a step, for eyes: `blow` says which one it was (showcase-moves.js) if somebody was `thrown` by it.
  function tell(e, blow, thrown) {
    // The blows have their own smear, where the game would paint its own weapon's over them. A blunt one leaves no cut.
    if (!quiet.includes(e.type)) Render.onEvent(blow?.line.kind === 'blunt' ? { ...e, kick: true } : e, duel);
    if (thrown) pause = Math.max(pause, blow?.impact.freeze ?? .02);
    arena.hear(e, duel, blow?.impact);
    if (e.type === 'death') {
      $('cards').children[e.who].dataset.fallen = 'true';
      if (duel.winner !== null) finish();
    }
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
    for (owed += dt; owed >= STEP; owed -= STEP) bout.step(tell);
    if (duel.winner !== null && (over += real) > AFTER) next();
    return dt;
  }

  // The game marks the ground a blow will cover and draws a glow at the hands of whoever aims, where here the pose says it
  // all, and it looses a bolt from over the head, where this one is held at the shoulder. Both are put right while the
  // picture is made. Meanwhile everyone is where his hips are, so that ring, shadow and name go along in a lunge.
  function draw(dt) {
    hush();
    const striking = duel.fighters.flatMap(f => f.action ? [{ action: f.action, shape: f.action.shape, spread: f.action.spread }] : []), bolts = duel.projectiles.map(p => p.weapon);
    for (const { action } of striking) Object.assign(action, { shape: 'shot', spread: undefined });
    const places = duel.fighters.map(({ x, y }) => ({ x, y }));
    for (const f of duel.fighters) {
      const [x, y] = stage.shift(f.index);
      f.x += x;
      f.y += y;
    }
    for (const p of duel.projectiles) {
      p.y += .5;
      p.weapon = duel.fighters[p.owner].weapon;
    }
    Render.draw(duel, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: stage.picture, lifeBars: false });
    for (const [i, p] of duel.projectiles.entries()) {
      p.y -= .5;
      p.weapon = bolts[i];
    }
    for (const { action, ...own } of striking) Object.assign(action, own);
    for (const [i, f] of duel.fighters.entries()) Object.assign(f, places[i]);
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
    if (again && now > again) {
      again = 0;
      tried.delete('arm');
      behind();
    }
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

  // A card under the arena for each man, and none for places nobody fills. The page is called after them.
  function announce() {
    const { line } = troupe;
    for (const [i, card] of [...$('cards').children].entries()) {
      const one = line[i];
      card.hidden = !one;
      card.children[0].textContent = one?.name ?? '';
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
      // The small pictures do wherever the large ones would only be shrunk again; everywhere else they come first.
      const wide = window.innerWidth, density = Math.min(wide, 1240) / 23.6 * 1.29 * Math.min(window.devicePixelRatio, 2);
      small = wide < 700 || density < 75;
      const bar = $('bar'), parts = [0, 0], share = arena ? 0 : ARENA;
      const progress = (i, whole) => part => { parts[i] = part * whole; bar.value = parts[0] + parts[1]; };
      // What came the first time is still there when trying again.
      const floor = async () => { arena ??= await Arena.load($('ground'), { small, progress: progress(0, share) }); };
      const gladiators = async () => {
        if (!roster) {
          roster = Lineup.roster(await Cast.baked(), asked);
          troupe = { line: Lineup.lineOf(roster.next()) };
          announce();
        }
        hall ??= Cast.hall({ small, budget: small ? 24 : 70 });
        troupe.cast = await hall.load(castOf(troupe.line), progress(1, 1 - share));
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
    arena.stage.pieces.push(Feet.mark(() => duel));
    // On his knees he falls toward the blow, otherwise away from it.
    arena.stage.blood.reach = i => stage.showing(i) === 'dead:knees' ? -.8 : 1.6;
    Render.init($('arena'), { stage: arena.stage });
    begin();
    last = since = performance.now();
    requestAnimationFrame(frame);
  }

  announce();
  $('again').addEventListener('click', next);
  $('slow').addEventListener('click', toggle);
  $('retry').addEventListener('click', () => { window.HadesShowcase.ready = open(); });
  window.HadesShowcase = { ready: open(), get duel() { return duel; }, get cast() { return troupe.cast; }, get line() { return troupe.line; }, get coming() { return coming; }, get wits() { return wits; }, get arena() { return arena; }, get hall() { return hall; }, get busy() { return fetching; }, pace, showing: i => stage.showing(i) };
})();
