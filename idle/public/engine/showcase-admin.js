// The showcase lab (showcase-admin.html): one fighter large in 3D, and every number the showcase's fights have of him, to be changed for
// this tab. showcase-tune.js knows which numbers there are and keeps the changes; the showcase takes them on as it opens.
(function () {
  const Tune = window.HadesShowcaseTune, { men } = window.HadesShowcaseLineup, Model = window.HadesLiveModel;
  const $ = id => document.getElementById(id);
  const all = Object.keys(men);
  // Where his feet stand, down the picture, and how much of it he fills from there up and from side to side.
  const FEET = .86, TALL = .84, WIDE = .9;
  // Seconds a loop takes that says none, and how long the last moment of a move stays before he stands again.
  const ROUND = 1.1, HELD = .7;

  let changes = Tune.read(Tune.storage), man = all.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'sword';
  let paint, model, matrices, clip = 'idle', began = 0, turn = 1, held;

  const nameOf = one => men[one].names[0];
  const title = text => text[0].toUpperCase() + text.slice(1);
  const movesOf = one => [...Tune.groups].filter(([group]) => group.startsWith(`${Tune.listOf(one)}/`));
  const attributesOf = one => Tune.groups.get(`attributes/${one}`);
  const fieldsOf = one => [...attributesOf(one), ...Tune.groups.get(one), ...movesOf(one).flatMap(([, fields]) => fields)];
  const changed = one => fieldsOf(one).some(({ key }) => key in changes);

  const input = ({ key, label, min, max, step, usual }) =>
    `<label data-changed="${key in changes}"><span>${label}</span><input type="number" inputmode="decimal" data-key="${key}" value="${changes[key] ?? usual}" min="${min}" max="${max}" step="${step}"><small>usual ${usual}</small></label>`;

  function tabs() {
    $('fighters').innerHTML = all.map(one => `<button type="button" data-man="${one}" aria-pressed="${one === man}" data-changed="${changed(one)}">${nameOf(one)}</button>`).join('');
    const count = Object.keys(changes).length;
    $('count').textContent = count ? `${count} number${count > 1 ? 's' : ''} changed in this tab.` : 'Everything is as usual.';
    $('all').disabled = !count;
    $('reset').disabled = !changed(man);
  }

  function sheet() {
    const list = Tune.listOf(man), others = all.filter(one => one !== man && Tune.listOf(one) === list).map(nameOf);
    // What his model has no motion for, he never does in 3D: it is left out once the model is here.
    const moves = movesOf(man).map(([group, fields]) => [group.split('/')[1], fields]).filter(([name]) => !model || name in model.clips).map(([name, fields]) => {
      return `<fieldset><legend>${title(name)}</legend><button type="button" data-play="${name}" aria-label="Play ${name}">▶ Play</button>${fields.map(input).join('')}</fieldset>`;
    });
    $('name').textContent = `${nameOf(man)} · ${men[man].arms}`;
    $('stats').innerHTML = `<fieldset><legend>Attributes (50 = baseline)</legend>${attributesOf(man).map(input).join('')}</fieldset>`
      + `<fieldset><legend>Base fighter numbers</legend>${Tune.groups.get(man).map(input).join('')}</fieldset>`
      + `<h2>Moves${others.length ? ` <small>shared with ${others.join(' and ')}</small>` : ''}</h2>${moves.join('')}`;
  }

  function keep() {
    $('unsaved').hidden = Tune.write(Tune.storage, changes);
    tabs();
    aim();
  }

  // The bout the changes are for.
  function aim() {
    $('bout').href = `./showcase.html?bout=${man}-${$('foe').value}&view=3d`;
  }

  function play(name) {
    clip = name;
    began = performance.now();
  }

  /** Puts him before the eye. Whoever was asked for last is the one who comes. */
  async function pick(one) {
    man = one;
    model = undefined;
    history.replaceState(null, '', `#${one}`);
    sheet();
    tabs();
    aim();
    play('idle');
    if (!paint) return;
    $('status').textContent = `${nameOf(one)} is coming…`;
    try {
      const loaded = await Model.load(men[one].fighter);
      if (man !== one) return;
      model = loaded;
      matrices = new Float32Array(model.size);
      sheet();
      $('status').textContent = 'Drag to turn him.';
    } catch {
      if (man === one) $('status').textContent = 'The model could not be loaded. Choose him again.';
    }
  }

  // How many pixels an arena unit is, so that he fills the picture when he stands, whichever way he is turned.
  function scale(width, height) {
    model.pose('idle', 0, matrices);
    const boxes = [0, Math.PI / 2].map(angle => model.box(matrices, angle));
    const up = Math.max(...boxes.map(box => -box[1])), across = Math.max(...boxes.map(([left, , right]) => 2 * Math.max(-left, right)));
    return Math.min(height * TALL / up, width * WIDE / across) * Number($('zoom').value);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!model) return;
    const canvas = $('model'), brush = canvas.getContext('2d'), dots = Math.min(window.devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * dots), height = Math.round(canvas.clientHeight * dots);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const size = scale(width, height), tempo = changes[`${man}/tempo`] ?? 1;
    // A model that has no such move, as a shared list may name, keeps standing.
    let spec = model.clips[clip] ?? model.clips.idle, name = model.clips[clip] ? clip : 'idle';
    let at = Math.max(0, now - began) / 1000;
    if (spec.loop) at = at / (spec.seconds || ROUND) % 1;
    else {
      at *= tempo;
      if (at > spec.seconds + HELD) play('idle');
      at = Math.min(at, spec.seconds);
    }
    model.pose(name, at, matrices);
    const paths = spec.loop ? [] : [0, 1].map(hand => model.smear(name, at, hand, .045, 12)).filter(Boolean);
    const place = paint.draw(model, matrices, { angle: turn, density: size, paths });
    brush.clearRect(0, 0, width, height);
    brush.fillStyle = '#0008';
    brush.beginPath();
    brush.ellipse(width / 2, height * FEET, size * .55, size * .36, 0, 0, Math.PI * 2);
    brush.fill();
    if (place) brush.drawImage(paint.canvas, 0, paint.canvas.height - place.high, place.wide, place.high, width / 2 + place.x * size, height * FEET + place.y * size, place.w * size, place.h * size);
  }

  $('fighters').addEventListener('click', e => { if (e.target.dataset.man) pick(e.target.dataset.man); });
  $('stats').addEventListener('click', e => { if (e.target.dataset.play) play(e.target.dataset.play); });
  $('stats').addEventListener('input', e => {
    const box = e.target, field = Tune.fields.get(box.dataset.key), value = box.value === '' ? field.usual : Number(box.value);
    // What is out of bounds is marked and left as it was, until it is a number that will do.
    const fits = value >= field.min && value <= field.max;
    box.setAttribute('aria-invalid', String(!fits));
    if (!fits) return;
    if (value === field.usual) delete changes[field.key];
    else changes[field.key] = value;
    box.parentElement.dataset.changed = String(field.key in changes);
    keep();
  });
  $('reset').addEventListener('click', () => {
    for (const { key } of fieldsOf(man)) delete changes[key];
    sheet();
    keep();
  });
  $('all').addEventListener('click', () => {
    changes = {};
    sheet();
    keep();
  });
  $('foe').innerHTML = all.map(one => `<option value="${one}">${nameOf(one)}</option>`).join('');
  $('foe').value = man === 'sword' ? 'hammer' : 'sword';
  $('foe').addEventListener('change', aim);
  $('stand').addEventListener('click', () => play('idle'));
  $('run').addEventListener('click', () => play('run'));

  const canvas = $('model');
  canvas.addEventListener('pointerdown', e => {
    held = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return;
    turn -= (e.clientX - held.x) * .012;
    held.x = e.clientX;
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { held = undefined; });
  canvas.addEventListener('keydown', e => {
    const way = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    turn += way * .2;
  });

  try {
    paint = window.HadesLivePaint.open();
  } catch { /* The chip could not learn to draw them. */ }
  if (paint) requestAnimationFrame(frame);
  else $('status').textContent = 'No 3D here: this browser offers no WebGL 2. The numbers can still be changed.';
  window.HadesShowcaseAdmin = { ready: pick(man), get changes() { return changes; }, get man() { return man; }, get clip() { return clip; }, get turn() { return turn; }, pick };
})();
