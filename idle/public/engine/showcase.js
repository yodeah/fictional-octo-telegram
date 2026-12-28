// Bouts between the sculpted fighters, one to four a side, for someone who has never seen the game. The fight is the game's own;
// only how far each weapon reaches is changed, and only on this page, to the distances the blows are drawn for.
(function () {
  const {
    HadesRender: Render, HadesDraw: { state: drawn },
    HadesShowcaseArena: Arena, HadesShowcaseBout: Bout, HadesShowcaseCast: Cast, HadesShowcaseFeet: Feet, HadesShowcaseLineup: Lineup, HadesLiveCast: Live, HadesLiveModel: Model, HadesShowcasePace: Pace, HadesShowcasePicker: Picker
  } = window;
  const $ = id => document.getElementById(id);
  const { STEP } = Bout, SLOW = .3, AFTER = 4.6, PATIENCE = 2000;
  // How much of what is needed to walk in is the arena, in bytes.
  const ARENA = .18;
  // How much higher than a chest the lantern is, on the screen, in units of the floor.
  const FALLS = .25;

  const wins = [0, 0];
  const wishes = new URLSearchParams(location.search), asked = Lineup.sidesOf(wishes.get('bout'));
  // ?step=3 leaves out as much of the arena as a slow phone would; without it the page finds its own step.
  const pace = Pace.watch(Pace.asked(wishes.get('step')));
  let arena, floor, hall, baked, roster, bout, duel, stage, wits, seed = 11, owed = 0, pause = 0, slow = 0, over = 0, slowed = false, last = 0;
  // Who fights now ({ line, cast }), who comes next once they are there, whose turn that is, and whether they are being fetched.
  let troupe = { line: Lineup.lineOf(asked ?? Lineup.USUAL) }, coming, turn, fetching = false, turning = false;
  // Who was chosen, or how many of whoever's turn it is stand in each team; who has to be there before the bout can begin; which choice
  // this is, so that what is still under way for an older one is dropped; whether they are still arming;
  // whether the page draws yet; and when the bout last asked for has begun.
  let wanted = asked, sizes = [2, 2], due, choice = 0, starting = false, running = false, ready;
  const rosters = {};
  // The small pictures do wherever the large ones would only be shrunk again; everywhere else they come first.
  const wide = window.innerWidth, density = Math.min(wide, 1240) / 23.6 * 1.29 * Math.min(window.devicePixelRatio, 2), small = wide < 700 || density < 75;
  // What has been fetched, or given up, during this bout, and when to ask for the weapons again.
  const tried = new Set();
  let again = 0;
  const castOf = line => line.map(({ fighter, color }) => ({ fighter, team: color }));

  function begin() {
    bout = Bout.start(troupe.line, troupe.cast, seed++);
    ({ duel, stage, wits } = bout);
    owed = pause = slow = over = 0;
    starting = false;
    Render.reset();
    arena?.stage.sparks.clear();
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
    const old = troupe, mine = choice, now = coming ?? old;
    if (!dressed(now)) {
      turning = true;
      await dress(now);
      turning = false;
      if (mine !== choice) return;
    }
    if (now !== old) {
      troupe = now;
      coming = turn = undefined;
      for (const clips of old.cast) clips.leave();
      hall.keep(castOf(now.line));
      announce(now.line);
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
    const mine = choice;
    turn ??= draws();
    if (turn.map(one => one.man).join() === troupe.line.map(one => one.man).join()) {
      turn = undefined;
      return;
    }
    const four = { line: turn, cast: await hall.load(castOf(turn)) };
    await hall.arm(castOf(four.line));
    // A phone would throw their pictures away again before the bout is over: there `finish` unpacks them.
    if (!small) await dress(four);
    if (mine === choice) coming = four;
  }

  // Goes on all of them while they fight. Nothing here ever stops the bout; what fails twice is left until the next one,
  // only the weapons are asked for again and again.
  async function behind() {
    if (fetching) return;
    fetching = true;
    for (let one; !starting && (one = errands().find(([name]) => !tried.has(name)));) {
      const [name, run] = one, mine = troupe;
      tried.add(name);
      // Nobody is fetched again for a bout that is over.
      await run().catch(() => mine === troupe && !starting ? run() : undefined).catch(() => { if (name === 'arm') again = performance.now() + PATIENCE; });
    }
    fetching = false;
  }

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

  // What happened in a step, for eyes: `blow` says which one it was (showcase-moves.js) if somebody was `thrown` by it.
  function tell(e, blow, thrown, parted) {
    // A foot on a shield draws no blood: it sounds and splinters like a blow the shield has stopped, though that does not hold it.
    if (blow?.slams) [e, parted] = [{ ...e, type: 'block', x: duel.fighters[e.who].x, y: duel.fighters[e.who].y }, { ...blow.slams, hold: blow.impact.freeze }];
    // The blows have their own smear, where the game would paint its own weapon's over them. A blunt one leaves no cut.
    // What a shield stops throws its sparks where they touched (showcase-sparks.js), not where the game thinks.
    if (!quiet.includes(e.type)) Render.onEvent({ ...e, ...e.opening && { heavy: true }, ...blow?.line.kind === 'blunt' && { kick: true }, ...parted?.spot && { sparks: 0 } }, duel);
    // His own word for it, where the game has one.
    if (e.type === 'broken') Render.onEvent({ type: 'interrupt', who: e.who }, duel);
    if (thrown) pause = Math.max(pause, blow?.impact.freeze ?? .02);
    // Both stand still for as long as the blow was heavy.
    if (parted) pause = Math.max(pause, parted.hold);
    arena.hear(blow?.line.magic ? { ...e, magic: blow.line.magic } : e, duel, blow?.impact, parted);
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
    tally();
  }

  const tally = () => { $('score').textContent = `${wins[0]} : ${wins[1]}`; };

  function advance(real) {
    if (pause > 0) { pause -= real; return 0; }
    const dt = real * (slow > 0 ? SLOW : 1);
    slow -= real;
    for (owed += dt; owed >= STEP && pause <= 0; owed -= STEP) bout.step(tell);
    if (duel.winner !== null && (over += real) > AFTER) next();
    return dt;
  }

  // The game marks the ground a blow will cover and draws a glow at the hands of whoever aims, where here the pose says it
  // all, and it looses a bolt from over the head, where this one is held at the shoulder. Both are put right while the
  // picture is made. Meanwhile everyone is where his hips are, so that ring, shadow and name go along in a lunge.
  function draw(dt) {
    hush();
    arena.stage.sparks.step(duel, dt);
    for (const [i, clips] of troupe.cast.entries()) clips.light(arena.stage.sparks.lamp(duel.fighters[i]));
    const striking = duel.fighters.flatMap(f => f.action ? [{ action: f.action, shape: f.action.shape, spread: f.action.spread }] : []), bolts = duel.projectiles.map(({ y, weapon, cast }) => ({ y, weapon, cast }));
    for (const { action } of striking) Object.assign(action, { shape: 'shot', spread: undefined });
    const places = duel.fighters.map(({ x, y }) => ({ x, y }));
    for (const f of duel.fighters) {
      const [x, y] = stage.shift(f.index);
      f.x += x;
      f.y += y;
    }
    for (const p of duel.projectiles) {
      p.weapon = duel.fighters[p.owner].weapon;
      // Fire comes down from the lantern to the height of a chest; the renderer has a ball of it for creatures.
      if (p.flame) Object.assign(p, { y: p.y - FALLS * Math.max(0, 1 - Math.hypot(p.x - p.flame.x, p.y - p.flame.y) / 3), cast: { key: 'flame' } });
      else if (p.frost) p.cast = { key: 'light' };
      else p.y += .5;
    }
    Render.draw(duel, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: stage.picture, lifeBars: false });
    for (const [i, p] of duel.projectiles.entries()) Object.assign(p, bolts[i]);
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
    requestAnimationFrame(frame);
    // While somebody chooses, or the next ones arm, the bout stands still behind them.
    if (starting || picker.open) {
      last = now;
      return;
    }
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
  }

  // How the button says what the fighters are now: pictures, or 3D models.
  function label(text = '3D fighters', busy = false) {
    $('solid').textContent = text;
    $('solid').disabled = busy;
    $('solid').setAttribute('aria-pressed', String(hall.solid));
  }

  // Keeps it in the address whether they are models.
  function remember() {
    if (hall.solid) wishes.set('view', '3d');
    else wishes.delete('view');
    // The commas between two of a team stay as they are.
    history.replaceState(null, '', `${location.pathname}?${wishes}`.replaceAll('%2C', ',').replace(/\?$/, ''));
  }

  /** Changes between pictures and models while they fight. */
  async function reshape() {
    const wanted = !hall.solid;
    label(wanted ? 'Loading 3D…' : 'Loading 2D…', true);
    try {
      if (!await hall.show(wanted)) return label('No 3D here', true);
    } catch {
      return label(wanted ? 'Retry 3D' : 'Retry 2D');
    }
    label();
    pace.again();
    ease();
    remember();
    // What is still to come for pictures is not what models need.
    tried.clear();
    behind();
  }

  function toggle() {
    slowed = !slowed;
    $('slow').setAttribute('aria-pressed', String(slowed));
  }

  const namesOf = men => men.map(man => man.name).join(', ').replace(/, (?=[^,]*$)/, ' & ');

  // A card under the arena for each man, and none for places nobody fills. The page is called after them.
  function announce(line) {
    for (const [i, card] of [...$('cards').children].entries()) {
      const one = line[i];
      card.hidden = !one;
      card.children[0].textContent = one?.name ?? '';
      card.children[1].textContent = one?.arms ?? '';
      if (one) card.dataset.team = one.team;
    }
    const [red, blue] = [0, 1].map(team => line.filter(one => one.team === team));
    document.title = `${namesOf(red)} against ${namesOf(blue)} · Ash & Obol`;
    const arms = side => side.map(one => one.arms.toLowerCase()).join(', ').replace(/, (?=[^,]*$)/, ' and ');
    $('about').content = `Over the lava of the underworld: ${arms(red)} against ${arms(blue)}.`;
  }

  // The arena, asked for once; what failed is asked for again.
  let laid = () => {};
  const lay = () => floor ??= Arena.load($('ground'), { small, progress: part => laid(part) }).then(one => { arena = one; }, error => {
    floor = undefined;
    throw error;
  });

  /** Brings those who were chosen, or whose turn it is, and begins their bout. */
  async function open() {
    choice++;
    starting = true;
    $('again').disabled = $('slow').disabled = $('teams').disabled = true;
    $('gate').hidden = false;
    $('late').hidden = $('result').hidden = $('retry').hidden = true;
    $('loading').textContent = 'The gladiators are arming…';
    const old = troupe.cast ?? [];
    let now;
    try {
      const bar = $('bar'), parts = [0, 0], share = arena ? 0 : ARENA;
      const progress = (i, whole) => part => { parts[i] = part * whole; bar.value = parts[0] + parts[1]; };
      laid = progress(0, share);
      const gladiators = async () => {
        baked ??= { ...await Cast.baked(), ...Lineup.modelled };
        if (!due) {
          roster = wanted ? Lineup.roster(baked, wanted) : rosters[sizes] ??= Lineup.roster(baked, undefined, sizes);
          due = draws();
          announce(due);
        }
        // Whoever has left makes room, and no longer keeps the others waiting.
        for (const clips of old) clips.leave();
        // Who exists as a model only brings the others along into 3D.
        if (flatless(due) && !hall.solid && await hall.show(true)) remember();
        hall.keep(castOf(due));
        now = { line: due, cast: await hall.load(castOf(due), progress(1, 1 - share)) };
      };
      await Promise.all([gladiators(), lay()]);
      await dress(now);
    } catch (error) {
      $('loading').textContent = error.told ?? 'The gladiators could not be loaded.';
      $('retry').hidden = $('teams').disabled = false;
      return;
    }
    troupe = now;
    due = coming = turn = undefined;
    $('gate').hidden = true;
    label();
    $('again').disabled = $('slow').disabled = $('teams').disabled = false;
    if (!running) {
      running = true;
      arena.ease(pace.step);
      arena.stage.pieces.push(Feet.mark(() => duel));
      // On his knees he falls toward the blow, otherwise away from it.
      arena.stage.blood.reach = i => stage.showing(i) === 'dead:knees' ? -.8 : 1.6;
      Render.init($('arena'), { stage: arena.stage });
      last = since = performance.now();
      requestAnimationFrame(frame);
    }
    begin();
  }

  const flatless = line => line.some(one => Lineup.modelled[one.fighter]);
  // Whose turn it is. Unless they were chosen, those without pictures take part only while the others are models too.
  const draws = () => Lineup.lineOf(roster.next(sides => hall.solid || !flatless(Lineup.lineOf(sides))));

  // New teams, and a new count of who won. Those who were chosen fight again and again; without them, others come each time.
  function choose(sides, many = sizes) {
    [wanted, sizes, due] = [sides, many, undefined];
    wins.fill(0);
    tally();
    ready = open();
  }

  hall = Live.hall({
    small, budget: small ? 24 : 70, modelled: Object.keys(Lineup.modelled), solid: wishes.get('view') === '3d',
    // How many pixels of the canvas an arena unit is right now, whatever the camera does.
    density: () => drawn.unit * drawn.ctx.getTransform().a, step: () => pace.step
  });
  const picker = Picker.picker({
    fight: sides => choose(sides),
    surprise: many => choose(undefined, many),
    // They come while somebody still looks at them, so that the bout begins the sooner. What fails is asked for again then.
    ready: sides => {
      const line = Lineup.lineOf(sides);
      // Nobody's pictures are fetched for a bout that will be in 3D.
      if (flatless(line) && !hall.solid) for (const { fighter } of line) Model.load(fighter).catch(() => {});
      else hall.load(castOf(line)).catch(() => {});
    }
  });
  $('again').addEventListener('click', next);
  $('slow').addEventListener('click', toggle);
  $('solid').addEventListener('click', reshape);
  $('teams').addEventListener('click', () => picker.show($('gate').hidden));
  $('retry').addEventListener('click', () => { ready = open(); });
  if (asked) {
    announce(troupe.line);
    ready = open();
  } else {
    picker.show(false);
    lay().catch(() => {});
  }
  window.HadesShowcase = { get ready() { return ready; }, get duel() { return duel; }, get cast() { return troupe.cast; }, get line() { return troupe.line; }, get coming() { return coming; }, get wits() { return wits; }, get arena() { return arena; }, get hall() { return hall; }, get busy() { return fetching; }, pace, showing: i => stage.showing(i) };
})();
