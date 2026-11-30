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

  function draw() {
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
      anim = button.dataset.pose;
      slider.value = Math.round(progress[anim] * 100);
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      draw();
    });
  }
  attack.addEventListener('change', draw);
  slider.addEventListener('input', draw);
  facing.addEventListener('change', draw);
  comparison.addEventListener('change', draw);
  weapon.addEventListener('change', equip);
  Render.init(canvas);
  equip();
  new ResizeObserver(draw).observe(canvas);
  loadFrames();
})();
