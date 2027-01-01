// One fighter belongs to this browser. The picker uses the saved look, the editor works on a draft.
(function () {
  const { men, shields, ownShield, shieldsFor, shieldFor, finishFor, armed } = window.HadesShowcaseLineup;
  const { outfit, slots, appearance, skinTones, hairColors } = window.HadesLiveCreator, { finishes } = window.HadesLiveFinish;
  const key = 'ash.showcase.creator.v1';
  const sets = ['sword', 'hammer', 'axe', 'blades', 'flail', 'crossbow'];
  const front = Math.PI * .42;
  const $ = id => document.getElementById(id);

  /** @typedef {{name: string, weapon: string, shield: string, finish: string, rig: string, board: string, torso: boolean, arms: boolean, feet: boolean, head: boolean, skin: string, hair: string, color: string}} Look */
  /** A look as it may be worn. `shield` is the one he chose, `rig` and `board` are the models that weapon and shield come from.
   * @param {Partial<Look> | null} value */
  function clean(value) {
    const name = typeof value?.name === 'string' ? value.name.trim().slice(0, 16) : '';
    const weapon = sets.includes(value?.weapon) ? value.weapon : '';
    const shield = shieldFor(weapon, value?.shield);
    return { name: name || 'Gladiator', weapon, shield, finish: finishFor(weapon, value?.finish), rig: weapon ? men[weapon].fighter : '', board: shield === 'none' ? shield : shield ? men[shields[shield].from].fighter : '', ...appearance(value),
      torso: value?.torso === true, arms: value?.arms === true, feet: value?.feet === true, head: value?.head === true };
  }

  function read() {
    try {
      const record = JSON.parse(window.localStorage.getItem(key));
      return record?.v === 1 ? clean(record) : null;
    } catch {
      return null;
    }
  }

  function write(look) {
    try {
      const { name, weapon, shield, finish, torso, arms, feet, head, skin, hair, color } = look;
      window.localStorage.setItem(key, JSON.stringify({ v: 1, name, weapon, shield, finish, torso, arms, feet, head, skin, hair, color }));
      return true;
    } catch {
      return false;
    }
  }

  // The preview and the portrait use the same pose and lighting as the arena.
  function draw(paint, canvas, model, angle, clip, at, portrait = false) {
    const brush = canvas.getContext('2d'), dots = Math.min(window.devicePixelRatio, 2);
    const width = portrait ? 240 : Math.round(canvas.clientWidth * dots);
    const height = portrait ? 268 : Math.round(canvas.clientHeight * dots);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const pose = model.pose(clip, at, new Float32Array(model.size));
    const paths = clip === 'idle' ? [] : [0, 1].map(hand => model.smear(clip, at, hand, .045, 12)).filter(Boolean);
    const [left, top, right, bottom] = model.box(pose, angle, paths);
    const density = Math.min(height * .92 / (bottom - top), width * .92 / (right - left));
    const place = paint.draw(model, pose, { angle, density, paths });
    if (!place) return;
    brush.clearRect(0, 0, width, height);
    const x = width / 2 - (left + right) * density / 2;
    const y = height / 2 - (top + bottom) * density / 2;
    brush.drawImage(paint.canvas, 0, paint.canvas.height - place.high, place.wide, place.high,
      x + place.x * density, y + place.y * density, place.w * density, place.h * density);
  }

  function creator(changed) {
    const panel = $('creator'), canvas = $('figure'), button = $('create'), status = $('creator-status');
    const name = $('fighter-name'), weapon = $('weapon-set'), shield = $('shield-set'), finish = $('finish-set'), save = $('keep-fighter'), move = $('try-move');
    const [portrait, title, arms] = $('custom').children;
    let saved = read(), draft, model, paint, turn, held, request = 0, playing = 0;
    const hair = $('hair-style');

    function swatches(id, palette) {
      const row = $(id + '-swatches');
      for (const [label, color] of Object.entries(palette)) {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.title = label;
        choice.setAttribute('aria-label', label);
        choice.style.backgroundColor = color;
        choice.addEventListener('click', () => {
          draft[id] = label;
          refresh();
        });
        row.append(choice);
      }
      return () => {
        $(id + '-name').textContent = draft[id];
        for (const choice of row.children) choice.setAttribute('aria-pressed', String(choice.title === draft[id]));
      };
    }

    const showSkin = swatches('skin', skinTones), showColor = swatches('color', hairColors);
    function offer(list, value, text) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      list.append(option);
    }
    // A shield is a choice of its own, so its weapon is called without it.
    for (const set of sets) offer(weapon, set, ownShield(set) ? men[set].arms.split(' & ')[0] : men[set].arms);
    for (const [id, name] of Object.entries(finishes)) offer(finish, id, name);

    function card() {
      $('custom').hidden = !saved;
      button.textContent = saved ? 'Edit fighter' : 'Create fighter';
      if (!saved) return;
      title.textContent = saved.name;
      arms.textContent = saved.weapon ? armed(saved).arms : 'Choose a weapon';
      $('custom').disabled = !saved.weapon;
    }

    function picture(figure) {
      const image = document.createElement('canvas');
      draw(paint, image, figure, front, 'idle', 0, true);
      portrait.style.backgroundImage = 'url("' + image.toDataURL() + '")';
    }

    function ready() {
      if (paint) return true;
      try {
        paint = window.HadesLivePaint.open();
      } catch {
        return false;
      }
      return !!paint;
    }

    function show() {
      draw(paint, canvas, model, turn, 'idle', 0);
    }

    async function refresh() {
      const mine = ++request;
      playing++;
      showSkin();
      showColor();
      $('hair-color').hidden = draft.hair === 'bald';
      $('shield-choice').hidden = !draft.shield;
      // Only the sword can do without, so the list goes with the weapon.
      shield.replaceChildren();
      for (const id of shieldsFor(draft.weapon)) offer(shield, id, shields[id]?.name ?? 'No shield');
      shield.value = draft.shield;
      $('finish-choice').hidden = draft.weapon !== 'sword';
      finish.value = draft.finish;
      save.disabled = move.disabled = true;
      status.textContent = 'Fitting equipment…';
      if (!ready()) {
        status.textContent = 'The creator needs WebGL 2.';
        return;
      }
      try {
        const next = await outfit(draft);
        if (mine !== request) return;
        paint.forget(model);
        model = next;
        show();
        save.disabled = false;
        move.disabled = !draft.weapon;
        status.textContent = draft.head && draft.hair !== 'bald' ? 'Hair tucked under the helmet.'
          : draft.weapon ? 'Drag to turn. Try a strike.' : 'Drag to turn. Choose a weapon to fight.';
      } catch {
        if (mine === request) status.textContent = 'Could not load this look. Choose again.';
      }
    }

    function fill(value) {
      draft = clean(value);
      name.value = draft.name;
      weapon.value = draft.weapon;
      hair.value = draft.hair;
      for (const slot of slots) $(slot).checked = draft[slot];
      turn = front;
      return refresh();
    }

    function close() {
      request++;
      playing++;
      held = undefined;
      paint?.forget(model);
      model = undefined;
      panel.close();
    }

    function rotate(amount) {
      if (!model) return;
      playing++;
      turn += amount;
      show();
    }

    function play() {
      const clip = Object.keys(model.clips).find(key => model.clips[key].contact > 0);
      const began = performance.now(), mine = ++playing;
      function frame(now) {
        if (mine !== playing) return;
        const at = (now - began) / 1000;
        if (at >= model.clips[clip].seconds) return show();
        draw(paint, canvas, model, turn, clip, at);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    button.addEventListener('click', () => {
      panel.showModal();
      fill(saved);
      name.select();
    });
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    $('cancel-fighter').addEventListener('click', close);
    $('start-over').addEventListener('click', () => fill(null));
    save.addEventListener('click', () => {
      saved = clean({ ...draft, name: name.value });
      const stored = write(saved);
      picture(model);
      card();
      close();
      changed(stored);
    });
    weapon.addEventListener('change', () => {
      // Another weapon brings its own shield, unless he has picked one himself.
      draft = clean({ ...draft, weapon: weapon.value, shield: draft.shield === ownShield(draft.weapon) ? '' : draft.shield });
      refresh();
    });
    shield.addEventListener('change', () => {
      draft = clean({ ...draft, shield: shield.value });
      refresh();
    });
    finish.addEventListener('change', () => {
      draft = clean({ ...draft, finish: finish.value });
      refresh();
    });
    hair.addEventListener('change', () => {
      draft = clean({ ...draft, hair: hair.value });
      refresh();
    });
    for (const slot of slots) $(slot).addEventListener('change', () => {
      draft[slot] = $(slot).checked;
      refresh();
    });
    move.addEventListener('click', play);
    $('turn-left').addEventListener('click', () => rotate(.4));
    $('turn-right').addEventListener('click', () => rotate(-.4));
    canvas.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      rotate(event.key === 'ArrowLeft' ? .4 : -.4);
    });
    canvas.addEventListener('pointerdown', event => {
      held = { id: event.pointerId, x: event.clientX };
      canvas.setPointerCapture(held.id);
    });
    canvas.addEventListener('pointermove', event => {
      if (held?.id !== event.pointerId) return;
      rotate((held.x - event.clientX) * .013);
      held.x = event.clientX;
    });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { held = undefined; });
    card();
    const first = saved;
    if (first && ready()) outfit(first).then(figure => {
      if (first !== saved) return;
      picture(figure);
      paint.forget(figure);
    }).catch(() => { if (first === saved) arms.textContent = 'Edit to reload'; });
    return { get saved() { return saved; } };
  }

  window.HadesShowcaseCreator = { creator };
})();
