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
  const rigs = ['original', 'new'];
  const frames = new Map();
  const manifestUrl = new URL('../sprites/blender-varro/manifest.json', document.currentScript.src);
  let anim = 'idle';
  let loadFailed = false;
  let duel;

  async function loadFrames() {
    try {
      const response = await fetch(manifestUrl);
      if (!response.ok) throw new Error('Blender Varro manifest could not load');
      const { pixelsPerUnit, frames: entries } = await response.json();
      await Promise.all(entries.map(async ({ facing: direction, pose, image: file, anchor }) => {
        const image = new Image();
        image.src = new URL(file, manifestUrl).href;
        await image.decode();
        frames.set(`${direction}:${pose}`, {
          image, x: -anchor[0] / pixelsPerUnit, y: -anchor[1] / pixelsPerUnit,
          w: image.naturalWidth / pixelsPerUnit, h: image.naturalHeight / pixelsPerUnit,
        });
        if (direction === Number(facing.value) && pose === anim) draw();
      }));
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
    label.textContent = name;
    canvas.setAttribute('aria-label', `Original Varro on the left and ${name} on the right posing on the Drowned Temple arena floor`);
    const frame = frames.get(`${direction}:${anim}`);
    const main = weapons[weapon.value];
    const shield = shields[duel.fighters[0].kit.shield];
    const equipment = `${main.name} · ${main.twoHanded ? 'Two-handed grip' : shield.name}`;
    const status = blender.disabled ? 'Blender Varro requires gladius + scutum.'
      : showBlender && !frame ? (loadFailed ? 'Blender sprite unavailable.' : 'Loading Blender sprite…') : '';
    gear.textContent = [equipment, status].filter(Boolean).join(' · ');
    Render.draw(duel, 0, {
      rigs, pose: { anim, progress: progress[anim] },
      previewSprite: showBlender ? { index: 1, frame } : undefined,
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
  loadFrames();
})();
