// Inspect exact sprite poses through the arena renderer, without advancing a bout.
(function () {
  const { weapons, shields } = window.HadesData;
  const { HadesRender: Render, HadesSim: Sim, HadesSprites: Sprites } = window;
  const canvas = document.querySelector('#arena');
  const facing = document.querySelector('#facing');
  const weapon = document.querySelector('#weapon');
  const gear = document.querySelector('#preview-gear');
  const buttons = [...document.querySelectorAll('[data-pose]')];
  const progress = { idle: 0, windup: .85, active: .5, recover: .55 };
  const rigs = ['original', 'new'];
  let anim = 'idle';
  let duel;

  function draw() {
    for (const fighter of duel.fighters) {
      fighter.facing = Number(facing.value) * Math.PI * 2 / Sprites.DIRECTIONS;
    }
    Render.draw(duel, 0, { rigs, pose: { anim, progress: progress[anim] } });
  }

  function equip() {
    const entry = { kit: 'murmillo', weapon: weapon.value };
    duel = Sim.createBattle(rigs.map(() => ({ entry, team: 0 })), 7);
    for (const fighter of duel.fighters) {
      fighter.x = fighter.index === 0 ? -4.8 : 4.8;
      fighter.y = .9;
    }
    const main = weapons[weapon.value];
    const shield = shields[duel.fighters[0].kit.shield];
    gear.textContent = `${main.name} · ${main.twoHanded ? 'Two-handed grip' : shield.name}`;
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
