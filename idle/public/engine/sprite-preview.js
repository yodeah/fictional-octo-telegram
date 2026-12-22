// Inspect exact sprite poses through the arena renderer, without advancing a bout.
(function () {
  const { weapons, shields } = window.HadesData;
  const { HadesRender: Render, HadesSim: Sim, HadesSprites: Sprites } = window;
  const canvas = document.querySelector('#arena');
  const facing = document.querySelector('#facing');
  const weapon = document.querySelector('#weapon');
  const comparison = document.querySelector('#comparison');
  const blender = comparison.querySelector('[value="blender"]');
  const label = document.querySelector('#comparison-label');
  const gear = document.querySelector('#preview-gear');
  const buttons = [...document.querySelectorAll('[data-pose]')];
  const progress = { idle: 0, windup: .85, active: .5, recover: .55 };
  // Creatures (monsters.js) stand beside the murmillo for size, both in the same pose.
  const subject = document.querySelector('#subject'), elite = document.querySelector('#elite'), play = document.querySelector('#play');
  const creatureProgress = { windup: 1, run: .2, dash: .5, brace: 0, hurt: .1, stun: .3, dead: 1 };
  const seconds = { idle: 1.6, run: .7, windup: .85, active: .3, recover: .75, dash: .4, brace: 1, hurt: .5, stun: 1.2, dead: .9 };
  // A boss's spells, each shown with its own pose.
  const spell = document.querySelector('#spell');
  const castsOf = name => window.HadesData.kits[name]?.casts;
  const spellNotes = {
    howl: 'A ring around the boss. Whoever is caught in it flees. Shown with Windup, Contact and Recovery.',
    fire: 'Three fireballs along marked lanes. Shown with Windup, Contact and Recovery.',
    leap: 'A jump onto a marked circle. Windup is the crouch, Dash is the flight.',
    slag: 'Molten iron lobbed onto a marked circle, which goes on burning. Shown with Windup, Contact and Recovery.',
    stoke: 'A lane of fire across the floor. Shown with Windup, Contact and Recovery.',
    chain: 'A thrown chain that drags whoever it catches to him. Shown with Windup, Contact and Recovery.',
    light: 'Three slow soul lights that turn after their target. Shown with Windup, Contact and Recovery.',
    judge: 'Pillars of light on marked circles. Shown with Windup, Contact and Recovery.',
    gaze: 'A cone that holds whoever it catches to the spot. Shown with Windup, Contact and Recovery.'
  };
  const starting = pose => (subject.value ? creatureProgress[pose] : undefined) ?? progress[pose];
  // Compare the two armory finishes at the same facing, pose and moment.
  const armory = {
    rapier: { shield: 'kite', clips: [['thrust', 'Straight thrust'], ['disengage', 'Low disengage'], ['hook', 'Sweeping riposte']] },
    longbow: { shield: 'none', clips: [['bolt', 'Draw and release']] },
    heavycrossbow: { shield: 'none', clips: [['bolt', 'Brace and reload']] },
    staff: { shield: 'codex', clips: [['bolt', 'Cast']] }
  };
  const attack = document.querySelector('#attack'), slider = document.querySelector('#pose-progress');
  for (let i = 0; i < Sprites.DIRECTIONS; i++) {
    if (!facing.querySelector(`[value="${i}"]`)) facing.add(new Option(`${i * 360 / Sprites.DIRECTIONS}°`, i));
  }
  const rigs = ['original', 'new'];
  const frames = new Map();
  const directions = new Set([...facing.options].map(option => Number(option.value)));
  let anim = 'idle';
  let loadFailed = false;
  let duel;

  async function loadFrames() {
    try {
      await window.HadesVarroFrames.load(
        entry => directions.has(entry.facing) && Object.hasOwn(progress, entry.pose),
        (direction, pose, frame) => {
          frames.set(`${direction}:${pose}`, frame);
          if (direction === Number(facing.value) && pose === anim) draw();
        },
      );
    } catch {
      loadFailed = true;
      draw();
    }
  }

  function drawCreature() {
    const name = subject.selectedOptions[0].text;
    for (const f of duel.fighters) f.facing = Number(facing.value) * Math.PI * 2 / Sprites.DIRECTIONS;
    label.previousElementSibling.textContent = 'Murmillo';
    label.textContent = name;
    canvas.setAttribute('aria-label', `The murmillo on the left and the ${name} on the right posing on the Drowned Temple arena floor`);
    const cast = castsOf(subject.value)?.find(c => c.key === spell.value);
    gear.textContent = cast ? `${cast.name}, ${cast.windup} s warning. ${spellNotes[cast.key]}` : elite.checked ? 'Elite: larger, rimmed in gold, crowned with fire.' : '';
    // Only the creature takes the spell's pose; a leap is drawn with the ordinary ones.
    const shapes = cast && cast.key !== 'leap' ? { 1: cast.key } : undefined;
    Render.draw(duel, 0, { rigs, pose: { anim, zoom: 1.6, shape: null, shapes, progress: Number(slider.value) / 100 } });
  }

  function draw() {
    if (subject.value) return drawCreature();
    const direction = Number(facing.value);
    for (const fighter of duel.fighters) {
      fighter.facing = direction * Math.PI * 2 / Sprites.DIRECTIONS;
    }
    blender.disabled = weapon.value !== 'gladius';
    const showBlender = !blender.disabled && comparison.value === 'blender';
    const name = showBlender ? 'Blender Varro' : 'New Varro';
    const finishes = armory[weapon.value] && weapon.value !== 'staff';
    label.previousElementSibling.textContent = finishes ? 'Field' : 'Original Varro';
    label.textContent = finishes ? 'Gilded' : name;
    canvas.setAttribute('aria-label', `Original Varro on the left and ${name} on the right posing on the Drowned Temple arena floor`);
    const frame = frames.get(`${direction}:${anim}`);
    const main = weapons[weapon.value];
    const shield = shields[duel.fighters[0].kit.shield];
    const equipment = `${main.name} · ${main.twoHanded ? 'Two-handed grip' : shield.name}`;
    const status = blender.disabled ? 'Blender Varro requires gladius + scutum.'
      : showBlender && !frame ? (loadFailed ? 'Blender sprite unavailable.' : 'Loading Blender sprite…') : '';
    gear.textContent = [armory[weapon.value] ? [main.name, window.HadesData.shields[duel.fighters[0].kit.shield].name, finishes ? 'Field and gilded finishes' : ''].filter(Boolean).join(' · ') : equipment, armory[weapon.value] ? '' : status].filter(Boolean).join(' · ');
    Render.draw(duel, 0, {
      rigs, pose: { anim, zoom: armory[weapon.value] ? 1.95 : 1, shape: anim === 'idle' ? null : attack.value, progress: Number(slider.value) / 100 },
      previewSprite: showBlender ? { index: 1, frame } : undefined,
    });
  }

  // Show either the champion controls or the creature controls, and stage the matching pair.
  function stage() {
    const creature = subject.value;
    for (const item of document.querySelectorAll('[data-for]')) item.hidden = (item.dataset.for === 'creature') !== Boolean(creature);
    const casts = castsOf(creature);
    spell.closest('label').hidden = !casts;
    spell.replaceChildren(new Option('None', ''), ...(casts ?? []).map(c => new Option(c.name, c.key)));
    if (!creature) {
      play.checked = false;
      if (!Object.hasOwn(progress, anim)) pick('idle');
      return equip();
    }
    // The boss has no elite form.
    elite.disabled = !!casts;
    if (elite.disabled) elite.checked = false;
    duel = Sim.createBattle(rigs.map((_, i) => ({ entry: 'murmillo', team: i })), 7);
    const beast = duel.fighters[1];
    beast.kit = { ...beast.kit, monster: creature, elite: elite.checked };
    duel.fighters[0].x = -3.4;
    beast.x = 2.2;
    for (const f of duel.fighters) f.y = 1.1;
    draw();
  }

  function pick(pose) {
    anim = pose;
    slider.value = Math.round(starting(pose) * 100);
    for (const item of buttons) item.setAttribute('aria-pressed', String(item.dataset.pose === pose));
  }

  // The slider only holds whole steps, so playback keeps its own clock.
  let last = 0, clock = 0;
  function tick(now) {
    if (!play.checked) return;
    clock = (clock + Math.max(0, Math.min(.1, (now - last) / 1000)) / seconds[anim]) % 1;
    slider.value = Math.floor(clock * 100);
    last = now;
    draw();
    requestAnimationFrame(tick);
  }

  function equip() {
    if (weapon.value !== 'gladius') comparison.value = 'new';
    const kit = armory[weapon.value];
    const main = weapons[weapon.value];
    const clips = kit?.clips ?? [[main.shape, main.name]];
    attack.replaceChildren(...clips.map(([value, name]) => new Option(name, value)));
    attack.disabled = clips.length === 1;
    const entry = { kit: 'murmillo', weapon: weapon.value, ...(kit ? { shield: kit.shield, reserve: weapon.value } : {}) };
    duel = Sim.createBattle(rigs.map((_, i) => ({ entry: { ...entry, weaponTier: i ? 4 : 1, reserveTier: i ? 4 : 1 }, team: 0 })), 7);
    for (const fighter of duel.fighters) {
      fighter.x = (fighter.index === 0 ? -1 : 1) * (kit ? 2.5 : 4.8);
      fighter.y = .9;
    }
    draw();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      pick(button.dataset.pose);
      draw();
    });
  }
  subject.addEventListener('change', () => { stage(); pick(anim); draw(); });
  elite.addEventListener('change', stage);
  spell.addEventListener('change', draw);
  play.addEventListener('change', () => { last = performance.now(); if (play.checked) requestAnimationFrame(tick); });
  attack.addEventListener('change', draw);
  slider.addEventListener('input', draw);
  facing.addEventListener('change', draw);
  comparison.addEventListener('change', draw);
  weapon.addEventListener('change', equip);
  Render.init(canvas);
  stage();
  new ResizeObserver(draw).observe(canvas);
  loadFrames();
})();
