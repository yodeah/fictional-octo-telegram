// Two against two, a sword and shield and a war maul on each side, to judge the hand-animated blows in a real
// bout. The fight is the game's own. An art tool, so nothing in the game links to it.
(function () {
  const { HadesRender: Render, HadesSim: Sim } = window;
  const $ = id => document.getElementById(id);
  const STEP = 1 / 60, K = .64;
  // How far away each new blow's lunge is made for. Closer than that, he draws back first.
  const room = { slash: 2.5, slam: 2.3, stab: 2.5, hammer: 2.85 };
  const team = (side, names) => ['gladius', 'maul'].map((weapon, i) => (
    { entry: { kit: 'murmillo', weapon, reserve: weapon, shield: 'scutum' }, name: names[i], team: side }));
  const sets = [], drawnBack = new Map();
  let look = 'mixed', seed = 3, duel, owed = 0, pause = 0, slow = 0, over = 0, near = 1, failed = false;

  const ready = () => sets.length === 2;
  const isNew = f => ready() && (look === 'new' || look === 'mixed' && f.team === 0);
  const ease = t => t * t * (3 - 2 * t);

  // The new blow an attack is shown as, if it has one.
  function blowOf(f) {
    const a = f.action;
    if (!a || a.kind === 'kick') return;
    if (f.weapon === 'maul') return a.kind === 'attack' ? 'hammer' : undefined;
    return { bash: 'slam', attack: 'slash', alt: 'stab' }[a.kind];
  }
  const setOf = name => sets.find(set => set.blows[name]);

  // The game's lunges are short and it lands hits up close. He makes the missing room in the windup and is back
  // where the game has him as he recovers.
  function drawBack(f, name) {
    const a = f.action;
    if (drawnBack.get(f.index)?.action !== a) {
      const near = Math.min(...duel.fighters.filter(o => o.team !== f.team && !o.dead).map(o => Math.hypot(o.x - f.x, o.y - f.y)));
      drawnBack.set(f.index, { action: a, by: Math.max(0, Math.min(1.35, room[name] - near)) });
    }
    const swung = a.windup + a.active;
    return drawnBack.get(f.index).by * (a.t < a.windup ? ease(Math.min(1, a.t / a.windup / .6)) : 1 - ease(Math.min(1, Math.max(0, a.t - swung) / a.recover)));
  }

  function picture(f, facing, anim, shape, progress) {
    if (!isNew(f)) return;
    const blue = f.team === 1, held = f.weapon === 'maul' ? 'hammer:' : '', name = ['windup', 'active', 'recover'].includes(anim) ? blowOf(f) : undefined;
    if (name) {
      const set = setOf(name), { contact, seconds } = set.blows[name], a = f.action, back = drawBack(f, name);
      const time = a.t < a.windup ? a.t / a.windup * contact : contact + (a.t - a.windup) / (a.active + a.recover) * (seconds - contact);
      const sprite = set.blow(facing, name, time, blue);
      return { ...sprite, x: sprite.x - Math.cos(facing) * back, y: sprite.y - Math.sin(facing) * back * K };
    }
    const wanted = held + (anim === 'windup' || anim === 'active' || anim === 'recover' ? `${anim}:${shape}` : anim);
    // Running, the shape is the way he goes, in sixteenths: 5 to 11 is backing up.
    const t = anim === 'run' && shape > 4 && shape < 12 ? -progress : progress;
    return sets[0].clip(facing, wanted, t, blue) ?? sets[1].clip(facing, wanted, t, blue);
  }

  // A new blow's victim is thrown and reels by its weight and speed, not by the game's one figure for light
  // weapons and one for heavy.
  function weigh(e) {
    const striker = duel.fighters[e.by], name = isNew(striker) && blowOf(striker);
    if (!name) return e.heavy ? .08 : .02;
    const { push, stagger, freeze } = setOf(name).blows[name].impact, victim = duel.fighters[e.who];
    const more = (push - (e.heavy ? 1.5 : .45)) * 7;
    victim.vx += e.dirX * more;
    victim.vy += e.dirY * more;
    if (stagger > .4 && !victim.dead) {
      victim.stunnedUntil = Math.max(victim.stunnedUntil, duel.time + stagger);
      victim.action = null;
    }
    return freeze;
  }

  function begin() {
    duel = Sim.createBattle([...team(0, ['Varro', 'Brutus']), ...team(1, ['Crixus', 'Titus'])], seed++, 'temple');
    owed = pause = slow = over = 0;
    drawnBack.clear();
    Render.reset();
  }

  function advance(real) {
    if (pause > 0) { pause -= real; return 0; }
    const dt = real * (slow > 0 ? .3 : 1);
    slow -= real;
    for (owed += dt; owed >= STEP; owed -= STEP) {
      Sim.step(duel, STEP);
      // No pictures without the shield yet, so here shields hold.
      for (const f of duel.fighters) if (f.weapon === 'gladius') f.shieldHits = 3;
      for (const e of duel.events) {
        // The new blows have their own smear. The game's streak would also paint today's weapon over them.
        if (e.type !== 'swing' || !isNew(duel.fighters[e.who]) || !blowOf(duel.fighters[e.who])) Render.onEvent(e, duel);
        if (e.type === 'hit' && e.dirX !== undefined) pause = Math.max(pause, weigh(e));
        if (e.type === 'death' && duel.winner !== null) slow = 1.1;
      }
      duel.events.length = 0;
    }
    if (duel.winner !== null && (over += real) > 4.5) begin();
    return dt;
  }

  function describe() {
    const says = side => ready() && (look === 'new' || look === 'mixed' && side === 0) ? 'new' : 'today';
    $('red').textContent = `Red · ${says(0)}`;
    $('blue').textContent = `Blue · ${says(1)}`;
    for (const button of $('looks').children) button.setAttribute('aria-pressed', String(button.dataset.value === look));
    $('status').textContent = failed ? 'The new moves could not load. Reload the page to try again.'
      : !ready() ? 'Loading the new moves…'
        : 'The same fighters and the same fight rules on both sides. The new ones also throw a man by the weight of the blow. Switch at any moment.';
  }

  for (const button of $('looks').children) button.addEventListener('click', () => { look = button.dataset.value; describe(); });
  $('again').addEventListener('click', begin);

  // Close in while they are together, further out as they spread, never faster than the eye follows.
  function closer(dt) {
    const span = key => { const at = duel.fighters.map(f => f[key]); return Math.max(...at) - Math.min(...at); };
    const fits = Math.min(1.7, 21 / (span('x') + 5.5), 12 / (span('y') * K + 6));
    near += (fits - near) * (1 - Math.exp(-dt * 2.5));
    return near;
  }

  let last = performance.now();
  function frame(now) {
    const dt = advance(Math.max(0, Math.min(.05, (now - last) / 1000)) * Number($('pace').value));
    last = now;
    Render.draw(duel, dt, { rigs: duel.fighters.map(() => 'original'), fighterSprite: picture, near: closer(dt) });
    requestAnimationFrame(frame);
  }

  async function open() {
    try {
      const scale = window.innerWidth < 700 ? .6 : 1;
      const loaded = await Promise.all(['weighty-varro', 'weighty-moves'].map(async name => {
        const set = await window.HadesSculptedFrames.load(name, { scale });
        await set.prepareAll();
        return set;
      }));
      sets.push(...loaded);
      begin();
    } catch {
      failed = true;
    }
    describe();
  }

  Render.init($('arena'));
  begin();
  describe();
  requestAnimationFrame(frame);
  window.HadesTeamFight = { ready: open(), get duel() { return duel; } };
})();
