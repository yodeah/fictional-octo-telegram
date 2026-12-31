// The showcase's fighters as 3D models in place of its pictures. This stands between the page (showcase.js) and
// showcase-cast.js: it hands out fighters who can be either, and nobody who asks for one has to know which he is just now.
(function () {
  const Cast = window.HadesShowcaseCast, Model = window.HadesLiveModel, Paint = window.HadesLivePaint, Weight = window.HadesLiveWeight, { cross } = window.HadesLiveWard;
  const TURN = Math.PI * 2;
  // Seconds in which one movement passes into the next, faster for whoever is struck, and at once for whoever is thrown back by a shield; how fast
  // he turns, and to meet a blow; how much finer than the
  // screen he is drawn; how long a smear is, in seconds, and in how many steps.
  // Out of a round of guards, where the weapon may be anywhere, a blow or a guard takes `LEAVES`, or all but the last of the time it has.
  const LEAVES = .18, BEFORE = .6;
  // `SETS_OFF` is for steps: feet that stand should hold the sand as soon as he goes.
  const SETS_OFF = .06, FADE = .09, STRUCK = .045, THROWN = .025, SWIVEL = 16, QUICKER = 45, FINER = 2, FINE = 1.5, COARSE = 1.1, SMEAR = .045, STEPS = 12, FINEST = 280;
  // A canvas that has to grow gets room for the next larger poses too, as growing costs time.
  const ROOM = 1.25;

  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  /** One man in a bout as a model. `density` says how many pixels an arena unit is on the screen just now. */
  function sculpt(model, paint, { blue, density, shadows, finer }) {
    const shown = new Float32Array(model.size), from = new Float32Array(model.size), borne = new Float32Array(model.size), canvas = document.createElement('canvas'), brush = canvas.getContext('2d');
    // One object for all his pictures, as the renderer knows him by it.
    const picture = { image: canvas, live: true, unbent: true, at: [0, 0], still };
    let scatter, before;
    let was, doing, key = '', drawn = -1, began = -1, passes = FADE, shownNow, facing, lamp;

    // What he looks like now, for an afterimage.
    function still() {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      const { x, y, w, h } = picture;
      return { image: copy, x, y, w, h, unbent: true };
    }

    // How long one movement takes to pass into the next.
    function fadeOf(name, last) {
      const { clips } = model, calm = clips[last]?.loop && clips[last].seconds;
      return name.startsWith('hurt') ? STRUCK : name.startsWith('caught') ? THROWN : name.startsWith('walk') ? SETS_OFF : calm ? Math.min(LEAVES, (clips[name].contact ?? 1) * BEFORE) : FADE;
    }

    function show(name, at, angle, now, part, bears, seen, breakage) {
      // A rematch can reuse the same model. Start whole, without blending in from the scattered pieces.
      if (scatter && !breakage) {
        scatter = undefined;
        drawn = -1;
        doing = undefined;
      }
      const first = drawn < 0;
      if (name + part !== doing) {
        const last = shownNow;
        // From whatever he was in the middle of.
        from.set(shown);
        was = first ? undefined : model.limbs.form(from, was);
        began = first ? -1 : now;
        passes = fadeOf(name, last);
        doing = name + part;
      }
      if (breakage) {
        before ??= new Float32Array(model.size);
        if (first) model.pose('idle', 0, before);
        else before.set(shown);
      }
      model.pose(name, at, shown);
      const fade = (now - began) / 1000 / passes;
      shownNow = name;
      if (began >= 0 && fade < 1) {
        const share = fade * fade * (3 - 2 * fade), limbs = model.limbs.form(shown);
        for (let i = 0; i < shown.length; i++) shown[i] = from[i] + (shown[i] - from[i]) * share;
        model.limbs.join(shown, was, limbs, share);
      } else began = -1;
      facing = first ? angle : facing + wrap(angle - facing) * (1 - Math.exp(-(now - drawn) / 1000 * (name.startsWith('brace') ? QUICKER : SWIVEL)));
      drawn = now;

      // A blade on its way back leaves none.
      const paths = part ? [] : [0, 1].map(hand => model.smear(name, at, hand, SMEAR, STEPS)).filter(Boolean);
      // What his shield or sword has to take comes on top, and is not carried on into the next movement.
      if (bears) borne.set(shown);
      const pose = bears ? (bears.on ? cross : Weight.bear)(model, borne, bears) : shown;
      if (breakage) {
        scatter ??= window.HadesLiveSkeleton.scatter(model);
        scatter(pose, before, breakage, facing);
      }
      const place = paint.draw(model, pose, { angle: facing, density: Math.min(FINEST, density() * finer()), blue, shadows: shadows(), paths, lamp });
      if (!place) return;
      const { wide, high } = place;
      if (canvas.width < wide || canvas.height < high) {
        canvas.width = Math.max(canvas.width, Math.ceil(wide * ROOM / 64) * 64);
        canvas.height = Math.max(canvas.height, Math.ceil(high * ROOM / 64) * 64);
      }
      brush.clearRect(0, 0, canvas.width, canvas.height);
      brush.globalAlpha = seen;
      brush.drawImage(paint.canvas, 0, paint.canvas.height - high, wide, high, 0, 0, wide, high);
      // The whole canvas is his picture, also where it is empty.
      const unit = place.w / wide;
      picture.at = [place.x, place.y];
      Object.assign(picture, { w: canvas.width * unit, h: canvas.height * unit });
    }

    canvas.width = canvas.height = 64;
    const names = Object.keys(model.clips);
    return {
      /** A flash near him, as live-paint.js wants it, or nothing. */
      light(flash) { lamp = flash; },
      markAt: model.markAt, marks: Object.fromEntries(names.map(name => [name, model.clips[name].marks])),
      blows: Object.fromEntries(names.filter(name => model.clips[name].times).map(name => [name, model.clips[name]])),
      /** Body and shadow ask for the same moment one after the other: he is drawn once for both. `part` tells two stretches of a clip apart
       * that pass into each other, `bears` is what his shield takes (live-weight.js), or his sword (live-ward.js), and `seen`
       * how much of him there is to see, 0 to 1 (showcase-demon.js). */
      picture(view, name, _frame, at, { part = '', bears, seen = 1, breakage } = {}) {
        const now = performance.now(), wanted = `${view} ${name}${part} ${at} ${bears?.age} ${bears?.low} ${bears?.high} ${bears?.on} ${seen} ${breakage?.age}`;
        if (wanted !== key || began >= 0 && now - drawn > 4 || Math.abs(wrap(view * TURN / 16 - facing)) > .01 && now - drawn > 4) {
          key = wanted;
          show(name, at, view * TURN / 16, now, part, bears, seen, breakage);
        }
        return picture;
      }
    };
  }

  /** Where the fighters wait. `solid` says whether they come as models or as pictures, `show` changes that at any time, also
   * in the middle of a bout, and only then fetches what it needs. Whoever asks for a fighter need not know which he is.
   * `modelled` are the folders of those there are no pictures of: they are always models. */
  function hall({ solid = false, modelled: only = [], density = () => 60, step = () => 0, ...options } = {}) {
    const pictures = Cast.hall(options), men = [];
    // What the slower steps (showcase-pace.js) leave out: first some sharpness, which nobody sees on a phone, then the shadows a man throws on himself.
    const shadows = () => step() < 3, finer = () => step() < 2 && !options.small ? FINER : step() < 5 ? FINE : COARSE;
    let paint;
    const flat = one => !solid && !one.look && !only.includes(one.fighter), flats = cast => cast.filter(flat);

    // The graphics chip is only woken once somebody wants to see models.
    const able = () => (paint ??= Paint.open() ?? null) !== null;
    async function sculpted({ fighter, team, look }) {
      const model = await (look ? window.HadesLiveCreator.outfit(look) : Model.load(fighter));
      // The chip takes in the model and learns to draw it now, while nobody waits for the next picture.
      paint.warm(model);
      return { ...sculpt(model, paint, { blue: team === 'blue', density, shadows, finer }), model };
    }

    // Asks each time what he is now.
    function either(one, live, pictured) {
      const man = { one, live, flat: pictured }, real = () => !flat(one);
      const viewOf = angle => (Math.round(angle / TURN * 8) % 8 + 8) % 8 * 2;
      const moves = () => man.live.model.clips, told = () => real() ? man.live ?? man.flat : man.flat;
      man.clips = {
        get turns() { return real() ? true : undefined; },
        get markAt() { return real() ? man.live.markAt : undefined; },
        // The models have moves the pictures do not (docs/showcase-plan.md), but what both have takes the same time.
        get blows() { return told().blows; }, get marks() { return told().marks; }, get model() { return real() ? man.live.model : undefined; }, viewOf,
        has: name => name in man.clips.marks,
        loaded: name => real() ? name in moves() : man.flat.loaded(name),
        frameOf: (name, at) => real() ? Model.between(moves()[name], at)[0] : man.flat.frameOf(name, at),
        // A model may face any way, a picture only eight.
        picture: (view, name, frame, at, how) => real() ? man.live.picture(view, name, frame, at, how) : man.flat.picture(viewOf(view * TURN / 16), name, frame),
        ready: (view, name) => real() ? Promise.resolve() : man.flat.ready(view, name),
        here: (view, name) => real() || man.flat.here(view, name),
        expect: (view, name, first) => { if (!real()) man.flat.expect(viewOf(view * TURN / 16), name, first); },
        light(flash) { man.live?.light(flash); },
        /** Whether his pictures are the large ones, and how many pixels of them are unpacked. */
        get sharp() { return man.flat?.sharp ?? false; },
        get used() { return man.flat?.used ?? 0; },
        leave() {
          man.flat?.leave();
          if (one.look) paint.forget(man.live.model);
          if (men.includes(man)) men.splice(men.indexOf(man), 1);
        }
      };
      men.push(man);
      return man.clips;
    }

    async function load(cast, progress = () => {}) {
      solid &&= able();
      const [some, others] = [flats(cast), cast.filter(one => !flat(one))], parts = [0, 0];
      if (others.length && !able()) throw Object.assign(new Error('no WebGL 2'), { told: 'These fighters need 3D graphics (WebGL 2), which this browser does not offer.' });
      const tell = (i, { length }) => part => { parts[i] = part * length / cast.length; progress(parts[0] + parts[1]); };
      const made = await Promise.all([some.length ? painted(some, tell(0, some)) : [], modelled(others, tell(1, others))]);
      // Somebody may have asked for the other way while they came.
      await whole(() => solid);
      return cast.map(one => made[some.includes(one) ? 0 : 1].shift());
    }
    const painted = async (cast, progress) => (await pictures.load(cast, progress)).map((flat, i) => either(cast[i], undefined, flat));
    async function modelled(cast, progress) {
      let done = 0;
      const made = await Promise.all(cast.map(async one => {
        const live = await sculpted(one);
        progress(++done / cast.length);
        return live;
      }));
      return made.map((live, i) => either(cast[i], live));
    }

    // Until nobody here lacks what he needs to be seen that way. Others may come in meanwhile.
    async function whole(way) {
      for (let lacking; (lacking = men.filter(man => way() || man.one.look || only.includes(man.one.fighter) ? !man.live : !man.flat)).length;) await complete(lacking, way());
    }
    async function complete(lacking, wanted) {
      const cast = lacking.map(man => man.one);
      if (wanted) {
        const made = await Promise.all(cast.map(sculpted));
        for (const [i, man] of lacking.entries()) man.live = made[i];
        return;
      }
      const own = await pictures.load(cast);
      await pictures.arm(cast);
      await pictures.rest(cast);
      await Promise.all(own.flatMap(clips => ['idle', 'run'].map(name => clips.ready(0, name))));
      for (const [i, man] of lacking.entries()) man.flat = own[i];
    }

    /** Shows everyone as models, or as pictures again, once all is there. False where models cannot be drawn. */
    async function show(wanted) {
      if (wanted && !able()) return false;
      await whole(() => wanted);
      solid = wanted;
      return true;
    }

    return {
      load, show,
      arm: async (cast, progress) => { if (flats(cast).length) await pictures.arm(flats(cast), progress); },
      rest: async cast => { if (flats(cast).length) await pictures.rest(flats(cast)); },
      sharpen: async one => { if (flat(one)) await pictures.sharpen(one); },
      keep: (...casts) => pictures.keep(...casts),
      get held() { return pictures.held; },
      /** Whether they are models, as far as this browser can draw them. */
      get solid() { return solid &&= able(); }
    };
  }

  window.HadesLiveCast = { hall, sculpt };
})();
