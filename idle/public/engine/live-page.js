// The page of the 3D trial (real-3d.html): the showcase's own bout between Varro and Kalypso, a switch between models and
// baked pictures, and a closer look at either model from any side. It has to run before showcase.js, which it feeds.
(function () {
  const { HadesDraw: { state: drawn }, HadesShowcaseCast: Cast, HadesLiveCast: Live, HadesLiveModel: Model, HadesLivePaint: Paint } = window;
  const $ = id => document.getElementById(id);
  const TURN = Math.PI * 2, BOUT = 'sword-blades', MEN = { gladius: 'Varro', blades: 'Kalypso' };
  const words = { idle: 'Guard', 'hurt:fold': 'Struck: folds', 'hurt:rock': 'Struck: rocks', 'hurt:turn': 'Struck: turns', 'hurt:drag': 'Hauled forward', 'hurt:knee': 'Driven to a knee', dead: 'Falls back', 'dead:knees': 'Falls to the knees',
    reel: 'Reels', stun: 'Stunned', brace: 'Guards', 'brace:deflect': 'Deflects', 'brace:high': 'Guards high', 'brace:spin': 'Spin parry', 'brace:duck': 'Ducks' };
  const wordOf = name => words[name] ?? name[0].toUpperCase() + name.slice(1);

  // The showcase takes its fighters from its address.
  const wishes = new URLSearchParams(location.search);
  if (!wishes.has('bout')) {
    wishes.set('bout', BOUT);
    history.replaceState(null, '', `?${wishes}`);
  }

  let hall;
  // How many pixels of the canvas an arena unit is right now, whatever the camera does.
  const density = () => drawn.unit * drawn.ctx.getTransform().a;
  // The slowest phones do without the shadows a man throws on himself.
  const shadows = () => window.HadesShowcase.pace.step < 2;
  window.HadesShowcaseCast = { ...Cast, hall: options => hall = Live.hall(options, { density, shadows, loaded: tell }) };

  async function change() {
    const flat = !hall.painted;
    $('kind').disabled = true;
    $('told').textContent = flat ? 'Fetching the baked pictures…' : '';
    try {
      await hall.show(flat);
      $('kind').textContent = flat ? 'Show 3D models' : 'Show baked pictures';
      tell();
    } catch {
      $('told').textContent = 'The baked pictures could not be loaded. Try again.';
    }
    $('kind').disabled = false;
  }

  const millions = bytes => `${(bytes / 1e6).toFixed(1)} MB`;
  function tell() {
    const { models } = hall;
    $('kind').disabled = !models.length;
    if (!models.length) $('told').textContent = 'This browser cannot draw the models. These are the baked pictures.';
    else $('told').textContent = hall.painted ? `Baked pictures · ${millions(hall.held)} · 8 sides`
      : `3D models · ${millions(models.reduce((sum, one) => sum + one.bytes, 0))} · ${models.map(one => `${Math.round(one.triangles / 1000)}k`).join(' + ')} triangles · any side`;
  }

  // ---- A closer look ----

  let near, turned = .6, held, open = false, slow = 1, clock = 0, before = 0;

  async function look(fighter) {
    const model = await Model.load(fighter);
    near.model = model;
    near.man = Live.sculpt(model, near.paint, { blue: fighter === 'blades', density: () => near.density / 1.4, shadows: () => true });
    $('move').replaceChildren(...Object.keys(model.clips).map(name => Object.assign(document.createElement('option'), { value: name, textContent: wordOf(name) })));
    $('move').value = 'idle';
    clock = 0;
  }

  function turntable(now) {
    if (!open) return;
    requestAnimationFrame(turntable);
    const canvas = $('near'), dots = Math.min(window.devicePixelRatio, 2), w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots);
    clock += Math.min(.05, (now - before) / 1000) * slow;
    before = now;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    // Room for a leap, a fall and whatever flies out of a hand.
    const unit = near.density = Math.min(w / 4.6, h / 3.5), name = $('move').value, clip = near.model.clips[name];
    if (!clip) return;
    const long = clip.loop ? 1 : clip.seconds + .7, at = clip.loop ? clock * (name === 'run' ? 1.4 : .8) : clock % long;
    const picture = near.man.picture(turned / TURN * 16, name, 0, at), brush = canvas.getContext('2d');
    const [x, y] = [w / 2, h * .84];
    brush.clearRect(0, 0, w, h);
    brush.fillStyle = 'rgba(5, 3, 8, .45)';
    brush.beginPath();
    brush.ellipse(x, y, unit * .85, unit * .54, 0, 0, TURN);
    brush.fill();
    brush.drawImage(picture.image, x + picture.at[0] * unit, y + picture.at[1] * unit, picture.w * unit, picture.h * unit);
  }

  async function closer() {
    open = !open;
    $('closer').setAttribute('aria-pressed', String(open));
    $('viewer').hidden = !open;
    if (!open) return;
    near ??= { paint: Paint.open(), density: 100 };
    if (!near.paint) {
      $('turn').textContent = 'This browser cannot draw the models.';
      return;
    }
    if (!near.model) await look($('who').value);
    before = performance.now();
    requestAnimationFrame(turntable);
  }

  $('who').replaceChildren(...Object.entries(MEN).map(([value, textContent]) => Object.assign(document.createElement('option'), { value, textContent })));
  $('who').value = 'gladius';
  $('who').addEventListener('change', () => look($('who').value));
  $('move').addEventListener('change', () => { clock = 0; });
  $('kind').addEventListener('click', change);
  $('closer').addEventListener('click', closer);
  $('calm').addEventListener('click', () => {
    slow = slow === 1 ? .25 : 1;
    $('calm').setAttribute('aria-pressed', String(slow !== 1));
  });
  $('near').addEventListener('pointerdown', event => {
    held = event.clientX;
    $('near').setPointerCapture(event.pointerId);
  });
  $('near').addEventListener('pointermove', event => {
    if (held === undefined) return;
    turned -= (event.clientX - held) * .012;
    held = event.clientX;
  });
  for (const end of ['pointerup', 'pointercancel']) $('near').addEventListener(end, () => { held = undefined; });
  $('near').addEventListener('keydown', event => {
    const way = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    turned += way * .2;
  });

  window.HadesLivePage = { get hall() { return hall; }, get turned() { return turned; } };
})();
