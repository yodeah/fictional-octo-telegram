// The Varro comparison: an older Varro and the sculpted one side by side, playing the same moves off the
// same rig, or fighting each other. An art tool, so nothing in the game links to it.
(function () {
  const { HadesRender: Render, HadesSim: Sim } = window;
  const $ = id => document.getElementById(id);
  const STEP = 1 / 60, TURN = Math.PI * 2 / 16;
  const blow = shape => [['windup', shape, .42], ['active', shape, .26], ['recover', shape, .5]];
  // Each move as [pose, blow, seconds]; the last picture is held for a moment.
  const moves = {
    guard: [['idle', null, 1.6]], run: [['run', 0, .8]], slash: blow('arc'), stab: blow('thrust'), bash: blow('bash'), kick: blow('kick'),
    dash: [['dash', null, .4]], stagger: [['stun', null, 1.2]], fall: [['dead', null, .8], ['dead', null, .9, 1]]
  };
  const names = { painted: 'Original Varro', 'blender-varro': 'Blender Varro', 'opus-varro': 'Opus Varro' };
  const old = new Map(), nobody = { image: document.createElement('canvas'), x: 0, y: 0, w: 0, h: 0 };
  let move = 'guard', clock = 0, duel, fighting = false, sculpted, pause = 0, slow = 0, owed = 0, bout = 7, failed = false;

  // November's bakes have six poses at every other facing.
  function oldPicture(set, facing, anim, shape, progress) {
    const direction = (Math.round(facing / TURN / 2) % 8 + 8) % 8 * 2;
    const pose = anim === 'run' ? (progress % 1 < .5 ? 'step-a' : 'step-b')
      : ['windup', 'active', 'recover'].includes(anim) && shape !== 'bash' && shape !== 'kick' ? anim : 'idle';
    return old.get(set)?.get(`${direction}:${pose}`);
  }

  function picture(f, facing, anim, shape, progress) {
    // An empty place until his pictures are there, so the painted Varro is never taken for him.
    if (f.index) return sculpted?.sprite(facing, f.shieldHits > 0, anim, shape, progress) ?? nobody;
    const set = $('older').value;
    if (set !== 'painted' && anim !== 'dead') return oldPicture(set, facing, anim, shape, progress);
  }

  // Where the move stands at this moment of its clock.
  function moment() {
    const length = moves[move].reduce((sum, part) => sum + part[2], 0);
    let left = clock % length;
    const part = moves[move].find((step, i, all) => (left -= step[2]) < 0 || i === all.length - 1);
    const [anim, shape, seconds, held] = part;
    return { anim, shape, progress: held ?? (left + seconds) / seconds, zoom: Number($('zoom').value) };
  }

  function stand() {
    const entry = { kit: 'murmillo', weapon: 'gladius', reserve: 'gladius', shield: 'scutum' };
    duel = Sim.createBattle([0, 1].map(i => ({ entry, name: i ? 'Sculpted Varro' : names[$('older').value], team: fighting && !i ? 1 : 0 })), bout, 'temple');
    pause = slow = owed = clock = 0;
    Render.reset();
  }

  function advance(real) {
    if (pause > 0) { pause -= real; return 0; }
    const dt = real * (slow > 0 ? .3 : 1);
    slow -= real;
    for (owed += dt; owed >= STEP; owed -= STEP) {
      Sim.step(duel, STEP);
      for (const e of duel.events) {
        Render.onEvent(e, duel);
        if (e.type === 'hit') pause = .03;
        if (e.type === 'death') { slow = 1.1; clock = 0; }
      }
      duel.events.length = 0;
    }
    // Four seconds after the fall they go again.
    if (duel.winner !== null && (clock += real) > 4) { bout++; stand(); }
    return dt;
  }

  function show(real) {
    if (fighting) return Render.draw(duel, advance(real), { rigs: ['original', 'original'], fighterSprite: picture });
    if ($('play').checked) clock += real * Number($('pace').value);
    if ($('turn').checked) $('facing').value = String((Number($('facing').value) + real * 2.5) % 16);
    const pose = moment();
    for (const f of duel.fighters) {
      f.facing = Math.round(Number($('facing').value)) * TURN;
      f.x = (f.index ? 1 : -1) * 6 / pose.zoom;
      f.y = 1.9 / pose.zoom ** .35;
    }
    Render.draw(duel, 0, { rigs: ['original', 'original'], pose, fighterSprite: picture });
  }

  function describe() {
    $('older-name').textContent = names[$('older').value] + (fighting ? ' · blue' : '');
    $('newer-name').textContent = 'Sculpted Varro' + (fighting ? ' · red' : '');
    $('fight').textContent = fighting ? 'Back to the poses' : 'Watch them fight';
    $('poses').hidden = $('dials').hidden = fighting;
    $('status').textContent = failed ? 'Some pictures could not load. Reload the page to try again.'
      : !sculpted ? 'Loading Sculpted Varro…'
        : fighting ? 'Both have the same kit and the same odds. A new bout starts by itself.'
          : 'Both follow the same joints, so any difference is the art.';
  }

  function choose(name) {
    move = name;
    clock = 0;
    for (const button of $('poses').children) button.setAttribute('aria-pressed', String(button.dataset.move === name));
  }

  for (const button of $('poses').children) button.addEventListener('click', () => choose(button.dataset.move));
  $('fight').addEventListener('click', () => { fighting = !fighting; stand(); describe(); });
  $('older').addEventListener('change', () => { describe(); if (fighting) stand(); });

  let last = performance.now();
  function frame(now) {
    show(Math.max(0, Math.min(.05, (now - last) / 1000)));
    last = now;
    requestAnimationFrame(frame);
  }

  async function open() {
    try {
      const frames = await window.HadesSculptedFrames.load();
      await frames.prepare(Number($('facing').value) * TURN);
      sculpted = frames;
      describe();
      for (const set of ['blender-varro', 'opus-varro']) old.set(set, await window.HadesVarroFrames.load(undefined, undefined, set));
      await frames.prepareAll();
    } catch {
      failed = true;
      describe();
    }
  }

  Render.init($('arena'));
  stand();
  describe();
  requestAnimationFrame(frame);
  window.HadesVarroCompare = { ready: open() };
})();
