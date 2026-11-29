// Inspect exact sprite poses through the arena renderer, without advancing a bout.
(function () {
  const { weapons, shields } = window.HadesData;
  const { HadesRender: Render, HadesSim: Sim, HadesSprites: Sprites } = window;
  const canvas = document.querySelector('#arena');
  const facing = document.querySelector('#facing');
  const weapon = document.querySelector('#weapon');
  const comparison = document.querySelector('#comparison');
  const baked = { blender: 'blender-varro', opus: 'opus-varro' };
  const names = { blender: 'Blender Varro', opus: 'Opus Varro', new: 'New Varro' };
  const label = document.querySelector('#comparison-label');
  const gear = document.querySelector('#preview-gear');
  const buttons = [...document.querySelectorAll('[data-pose]')];
  const progress = { idle: 0, windup: .85, active: .5, recover: .55 };
  const rigs = ['original', 'new'];
  const frames = new Map();
  const failed = new Set();
  const directions = new Set([...facing.options].map(option => Number(option.value)));
  let anim = 'idle';
  let duel;

  // Each bake keys its frames by `rig:facing:pose`, so a control change never shows another rig's sprite.
  async function loadFrames(rig) {
    try {
      await window.HadesVarroFrames.load(
        entry => directions.has(entry.facing) && Object.hasOwn(progress, entry.pose),
        (direction, pose, frame) => {
          frames.set(`${rig}:${direction}:${pose}`, frame);
          if (rig === comparison.value && direction === Number(facing.value) && pose === anim) draw();
        },
        baked[rig],
      );
    } catch {
      failed.add(rig);
      draw();
    }
  }

  function draw() {
    const direction = Number(facing.value);
    for (const fighter of duel.fighters) {
      fighter.facing = direction * Math.PI * 2 / Sprites.DIRECTIONS;
    }
    const gladius = weapon.value === 'gladius';
    for (const rig of Object.keys(baked)) comparison.querySelector(`[value="${rig}"]`).disabled = !gladius;
    const rig = comparison.value;
    const showBaked = gladius && Object.hasOwn(baked, rig);
    const name = names[rig];
    label.textContent = name;
    canvas.setAttribute('aria-label', `Original Varro on the left and ${name} on the right posing on the Drowned Temple arena floor`);
    const frame = frames.get(`${rig}:${direction}:${anim}`);
    const main = weapons[weapon.value];
    const shield = shields[duel.fighters[0].kit.shield];
    const equipment = `${main.name} · ${main.twoHanded ? 'Two-handed grip' : shield.name}`;
    const status = !gladius ? 'Blender and Opus Varro only bake gladius + scutum, so the right side shows New Varro.'
      : showBaked && !frame ? (failed.has(rig) ? `${name} sprite unavailable.` : `Loading ${name} sprite…`) : '';
    gear.textContent = [equipment, status].filter(Boolean).join(' · ');
    Render.draw(duel, 0, {
      rigs, pose: { anim, progress: progress[anim] },
      previewSprite: showBaked ? { index: 1, frame } : undefined,
    });
  }

  function equip() {
    if (weapon.value !== 'gladius') comparison.value = 'new';
    const entry = { kit: 'murmillo', weapon: weapon.value };
    duel = Sim.createBattle(rigs.map(() => ({ entry, team: 0 })), 7);
    for (const fighter of duel.fighters) {
      fighter.x = fighter.index === 0 ? -4.8 : 4.8;
      fighter.y = .9;
    }
    draw();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      anim = button.dataset.pose;
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      draw();
    });
  }
  facing.addEventListener('change', draw);
  comparison.addEventListener('change', draw);
  weapon.addEventListener('change', equip);
  Render.init(canvas);
  equip();
  new ResizeObserver(draw).observe(canvas);
  for (const rig of Object.keys(baked)) loadFrames(rig);
})();
