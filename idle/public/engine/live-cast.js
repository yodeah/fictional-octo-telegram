// The showcase's fighters as 3D models in place of its pictures. This stands between the page (showcase.js) and
// showcase-cast.js: it hands out fighters who can be either, and nobody who asks for one has to know which he is just now.
(function () {
  const Cast = window.HadesShowcaseCast, Model = window.HadesLiveModel, Paint = window.HadesLivePaint;
  const TURN = Math.PI * 2;
  // Seconds in which one movement passes into the next, faster for whoever is struck; how fast he turns; how much finer than the
  // screen he is drawn; how long a smear is, in seconds, and in how many steps.
  const FADE = .09, STRUCK = .045, SWIVEL = 16, FINER = 2, SMEAR = .045, STEPS = 9, FINEST = 280;
  const models = ['gladius', 'blades'];

  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  /** One man in a bout as a model. `density` says how many pixels an arena unit is on the screen just now. */
  function sculpt(model, paint, { blue, density, shadows }) {
    const shown = new Float32Array(model.size), from = new Float32Array(model.size), canvas = document.createElement('canvas'), brush = canvas.getContext('2d');
    // One object for all his pictures, as the renderer knows him by it.
    const picture = { image: canvas, live: true, unbent: true, at: [0, 0], still };
    let doing, key = '', drawn = -1, began = -1, facing;

    // What he looks like now, for an afterimage.
    function still() {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      const { x, y, w, h } = picture;
      return { image: copy, x, y, w, h, unbent: true };
    }

    function show(name, at, angle, now) {
      const first = drawn < 0;
      if (name !== doing) {
        // From whatever he was in the middle of.
        from.set(shown);
        began = first ? -1 : now;
        doing = name;
      }
      model.pose(name, at, shown);
      const fade = (now - began) / 1000 / (name.startsWith('hurt') ? STRUCK : FADE);
      if (began >= 0 && fade < 1) {
        const share = fade * fade * (3 - 2 * fade);
        for (let i = 0; i < shown.length; i++) shown[i] = from[i] + (shown[i] - from[i]) * share;
      } else began = -1;
      facing = first ? angle : facing + wrap(angle - facing) * (1 - Math.exp(-(now - drawn) / 1000 * SWIVEL));
      drawn = now;

      const paths = [0, 1].map(hand => model.smear(name, at, hand, SMEAR, STEPS)).filter(Boolean);
      const place = paint.draw(model, shown, { angle: facing, density: Math.min(FINEST, density() * FINER), blue, shadows: shadows(), paths });
      if (!place) return;
      const { wide, high } = place;
      if (canvas.width < wide || canvas.height < high) {
        canvas.width = Math.max(canvas.width, Math.ceil(wide / 64) * 64);
        canvas.height = Math.max(canvas.height, Math.ceil(high / 64) * 64);
      }
      brush.clearRect(0, 0, canvas.width, canvas.height);
      brush.drawImage(paint.canvas, 0, paint.canvas.height - high, wide, high, 0, 0, wide, high);
      // The whole canvas is his picture, also where it is empty.
      const unit = place.w / wide;
      picture.at = [place.x, place.y];
      Object.assign(picture, { w: canvas.width * unit, h: canvas.height * unit });
    }

    canvas.width = canvas.height = 64;
    return {
      turns: true, markAt: model.markAt, triangles: model.triangles, bytes: model.bytes,
      /** Body and shadow ask for the same moment one after the other: he is drawn once for both. */
      picture(view, name, _frame, at) {
        const now = performance.now(), wanted = `${view} ${name} ${at}`;
        if (wanted !== key || began >= 0 && now - drawn > 4 || Math.abs(wrap(view * TURN / 16 - facing)) > .01 && now - drawn > 4) {
          key = wanted;
          show(name, at, view * TURN / 16, now);
        }
        return picture;
      }
    };
  }

  /** Where the fighters wait, as models. The pictures are only fetched once somebody asks to see them. `loaded` hears of
   * every line-up that is there. */
  function hall(options, { density = () => 60, shadows = () => true, loaded = () => {} } = {}) {
    const pictures = Cast.hall(options), paint = Paint.open(), men = [];
    let painted = !paint;

    // Asks each time what he is now.
    function either(one, live, flat) {
      const { clips } = live.model, names = Object.keys(clips), man = { one, live, flat };
      const told = { blows: Object.fromEntries(names.filter(name => clips[name].times).map(name => [name, clips[name]])), marks: Object.fromEntries(names.map(name => [name, clips[name].marks])) };
      const viewOf = angle => (Math.round(angle / TURN * 8) % 8 + 8) % 8 * 2;
      man.clips = {
        get turns() { return painted ? undefined : true; },
        get markAt() { return painted ? undefined : live.markAt; },
        ...told, viewOf,
        has: name => name in told.marks,
        loaded: name => painted ? man.flat.loaded(name) : name in told.marks,
        frameOf: (name, at) => painted ? man.flat.frameOf(name, at) : Model.between(clips[name], at)[0],
        // A model may face any way, a picture only eight.
        picture: (view, name, frame, at) => painted ? man.flat.picture(viewOf(view * TURN / 16), name, frame) : live.picture(view, name, frame, at),
        ready: (view, name) => painted ? man.flat.ready(view, name) : Promise.resolve(),
        here: (view, name) => painted ? man.flat.here(view, name) : true,
        expect: (view, name, first) => { if (painted) man.flat.expect(viewOf(view * TURN / 16), name, first); },
        leave() { man.flat?.leave(); men.splice(men.indexOf(man), 1); }
      };
      men.push(man);
      return man.clips;
    }

    async function load(cast, progress = () => {}) {
      if (!paint || cast.some(({ fighter }) => !models.includes(fighter))) {
        painted = true;
        const own = await pictures.load(cast, progress);
        loaded();
        return own;
      }
      let done = 0;
      const made = await Promise.all(cast.map(async one => {
        const model = await Model.load(one.fighter);
        progress(++done / cast.length);
        return { ...sculpt(model, paint, { blue: one.team === 'blue', density, shadows }), model };
      }));
      const flat = painted ? await pictures.load(cast) : [];
      const own = cast.map((one, i) => either(one, made[i], flat[i]));
      loaded();
      return own;
    }

    /** Shows everyone as pictures, or as models again. The first time that takes a download. */
    async function show(flat) {
      const cast = men.map(man => man.one);
      if (flat) {
        const loaded = await pictures.load(cast);
        await pictures.arm(cast);
        await pictures.rest(cast);
        for (const [i, man] of men.entries()) man.flat = loaded[i];
        await Promise.all(loaded.flatMap(clips => ['idle', 'run'].map(name => clips.ready(0, name))));
      }
      painted = flat;
      if (flat) for (const { one } of men) pictures.sharpen(one);
    }

    return {
      load, show,
      arm: async (cast, progress = () => {}) => { if (painted) await pictures.arm(cast, progress); },
      rest: async cast => { if (painted) await pictures.rest(cast); },
      sharpen: async one => { if (painted) await pictures.sharpen(one); },
      keep: (...casts) => pictures.keep(...casts),
      get held() { return pictures.held; },
      get painted() { return painted; },
      get models() { return men.map(man => man.live); }
    };
  }

  window.HadesLiveCast = { hall, sculpt };
})();
