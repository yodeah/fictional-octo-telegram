// The blow comparison: one Varro strikes another with today's animation and with the one animated by hand, in
// turn on the same spot. An art tool, so nothing in the game links to it.
(function () {
  const { HadesRender: Render, HadesSim: Sim, HadesSprites: Sprites } = window;
  const $ = id => document.getElementById(id);
  const TURN = Math.PI / 4, LEAD = .5, TAIL = 1;
  // Today's numbers are the game's: how far apart they stand when it lands, the freeze and the knock-back,
  // which is the same for every light weapon and the same for every heavy one.
  const today = {
    slash: { kind: 'attack', windup: .29, active: .1, recover: .32, damage: 15, gap: 1.2, freeze: .02, push: .45 },
    slam: { kind: 'bash', windup: .2, active: .1, recover: .3, damage: 11, gap: 1.25, freeze: .02, push: .45 },
    hammer: { kind: 'attack', windup: .66, active: .1, recover: .62, damage: 48, gap: 1.6, freeze: .08, push: 1.5, weapon: 'maul', shape: 'slam' }
  };
  // The new ones step into it from further off. What the hit does comes with the pictures: the weight behind
  // it and its speed, against everything the victim weighs (tools/gladiator/weights.cjs).
  const gaps = { slash: 2.65, slam: 2.3, hammer: 2.95 };
  const names = { slash: 'Slash', slam: 'Shield slam', hammer: 'Hammer' };
  let blow = 'slash', choice = 'both', fresh = false, clock = -LEAD, frozen = 0, landed = 0, duel, frames, failed = false;

  const numbers = () => ({ weapon: 'gladius', shape: 'arc', ...today[blow], stagger: 0, lift: 0, ...fresh && { gap: gaps[blow], ...frames.blows[blow].impact } });
  const lasts = () => fresh ? frames.blows[blow].seconds : today[blow].windup + today[blow].active + today[blow].recover;

  // Thrown hard enough, he leaves the sand for a moment.
  function flung(f, facing) {
    const since = duel.time - landed, air = numbers().lift * Math.sin(Math.PI * Math.min(1, since / .34));
    if (!landed || air < .02) return;
    const sprite = Sprites.get({ team: 1, kit: 'murmillo', rig: 'original', weapon: 'gladius', shield: 'scutum', cracks: 0 }, facing, 'stun', null, since);
    return { ...sprite, y: sprite.y - air };
  }

  function picture(f, facing) {
    if (f.index) return flung(f, facing);
    if (!fresh) return;
    const t = clock < 0 ? clock : clock - lasts();
    // He breathes before and after, in step with the guard the blow starts and ends in.
    return t < 0 && clock >= 0 ? frames.blow(facing, blow, clock) : frames.sprite(facing, true, blow === 'hammer' ? 'hammer:idle' : 'idle', null, t * .8);
  }

  function begin() {
    if (choice === 'both') fresh = !fresh;
    else fresh = choice === 'new';
    fresh &&= !!frames;
    duel = Sim.createBattle(['gladius', 'gladius'].map((usual, team) => {
      const weapon = team ? usual : numbers().weapon;
      return { entry: { kit: 'murmillo', weapon, reserve: weapon, shield: 'scutum' }, name: 'Varro', team };
    }), 7, 'temple');
    clock = -LEAD;
    frozen = landed = 0;
    Render.reset();
    describe();
  }

  function describe() {
    $('showing').textContent = failed ? 'The new blows could not load. Reload the page to try again.'
      : !frames ? 'Loading the new blows…' : `${names[blow]} · ${fresh ? 'New' : 'Today'}`;
    for (const [id, value] of [['blows', blow], ['versions', choice]]) {
      for (const button of $(id).children) button.setAttribute('aria-pressed', String(button.dataset.value === value));
    }
  }

  function land([dirX, dirY]) {
    const [striker, victim] = duel.fighters, { damage, freeze, kind, shape, stagger } = numbers();
    if (kind === 'attack' && !fresh) Render.onEvent({ type: 'swing', who: 0, angle: striker.facing, shape, reach: 1.9, spread: 1.1, radius: 1.55, heavy: blow === 'hammer' }, duel);
    victim.hp -= damage;
    victim.lastHurt = duel.time;
    if (stagger > .4) victim.stunnedUntil = duel.time + stagger;
    Render.onEvent({ type: 'hit', who: 1, by: 0, damage, style: 'melee', dirX, dirY, heavy: blow === 'hammer' || stagger > .4, x: victim.x, y: victim.y }, duel);
    frozen = freeze;
    landed = duel.time;
  }

  function show(real) {
    const dt = frozen > 0 ? 0 : real;
    frozen -= real;
    clock += dt;
    duel.time += dt;
    if (clock > lasts() + TAIL) begin();
    const { gap, push, kind, windup, active, recover, weapon, shape } = numbers(), [striker, victim] = duel.fighters;
    const angle = Number($('facing').value) * TURN, way = [Math.cos(angle), Math.sin(angle)];
    const thrown = landed ? push * (1 - Math.exp(-7 * (duel.time - landed))) : 0;
    Object.assign(striker, { x: -way[0] * gap / 2, y: -way[1] * gap / 2, facing: angle });
    Object.assign(victim, { x: way[0] * (gap / 2 + thrown), y: way[1] * (gap / 2 + thrown), facing: angle + Math.PI });
    const swinging = !fresh && clock >= 0 && clock < lasts();
    striker.action = swinging ? Object.assign(striker.action ?? { kind, shape, weapon, windup, active, recover, reach: 1.9, angle }, { t: clock }) : null;
    if (!landed && clock >= windup) land(way);
    Render.draw(duel, dt, { rigs: ['original', 'original'], fighterSprite: picture, near: 1.75 });
  }

  for (const button of $('blows').children) button.addEventListener('click', () => { blow = button.dataset.value; fresh = true; begin(); });
  for (const button of $('versions').children) button.addEventListener('click', () => { choice = button.dataset.value; fresh = true; begin(); });

  let last = performance.now();
  function frame(now) {
    show(Math.max(0, Math.min(.05, (now - last) / 1000)) * Number($('pace').value));
    last = now;
    requestAnimationFrame(frame);
  }

  async function open() {
    try {
      const set = await window.HadesSculptedFrames.load('weighty-varro');
      await set.prepareAll();
      frames = set;
    } catch {
      failed = true;
    }
    begin();
  }

  Render.init($('arena'));
  begin();
  requestAnimationFrame(frame);
  window.HadesBlowCompare = { ready: open(), get showing() { return { blow, fresh, clock, frozen }; } };
})();
