// Inspect exact sprite poses through the arena renderer, without advancing a bout.
(function () {
  const { kits, weapons, shields } = window.HadesData;
  const { HadesRender: Render, HadesSim: Sim, HadesSprites: Sprites } = window;
  const canvas = document.querySelector('#arena');
  const facing = document.querySelector('#facing');
  const weapon = document.querySelector('#weapon');
  const gear = document.querySelector('#preview-gear');
  const buttons = [...document.querySelectorAll('[data-pose]')];
  const progress = { idle: 0, windup: .85, active: .5, recover: .55 };
  const cassian = kits.sagittarius;
  let anim = 'idle';
  let duel;

  function draw() {
    for (const fighter of duel.fighters) {
      fighter.facing = Number(facing.value) * Math.PI * 2 / Sprites.DIRECTIONS;
    }
    Render.draw(duel, 0, { pose: { anim, progress: progress[anim] } });
  }

  function equip() {
    duel = Sim.createDuel({ kit: 'murmillo', weapon: weapon.value }, 'sagittarius', 7);
    for (const fighter of duel.fighters) {
      fighter.x = fighter.team === 0 ? -2.6 : 2.6;
      fighter.y = .9;
    }
    const main = weapons[weapon.value];
    const shield = shields[duel.fighters[0].kit.shield];
    gear.textContent = `Varro · ${main.name} · ${main.twoHanded ? 'Two-handed' : shield.name} | Cassian · ${weapons[cassian.weapon].name}`;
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
  weapon.addEventListener('change', equip);
  Render.init(canvas);
  equip();
  new ResizeObserver(draw).observe(canvas);
})();
