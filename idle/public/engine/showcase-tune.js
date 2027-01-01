// What the showcase lab (showcase-admin.html) may change about the showcase's fighters, and how the showcase page takes it on. The numbers
// stay in this tab only (sessionStorage) and are put into the line-up and the lists of attacks before a bout is armed with them.
(function () {
  const KEY = 'ash.showcase.tune';
  const { men } = window.HadesShowcaseLineup, { lists, reaches } = window.HadesShowcaseAttacks;

  /** Whose list of attacks he fights with. Skeleton, goblin and lesser demon share one. */
  const listOf = man => Object.keys(reaches).find(list => reaches[list].weapon === men[man].weapon);

  const fields = new Map(), groups = new Map();
  function add(group, key, label, target, prop, min, max, step, usual = target[prop]) {
    const field = { key, label, target, prop, min, max, step, usual };
    fields.set(key, field);
    groups.set(group, [...groups.get(group) ?? [], field]);
  }

  const OUTNUMBERED = ['Health, even teams', 'Health, outnumbered by 1', 'Health, outnumbered by 2', 'Health, outnumbered by 3'];
  for (const [man, one] of Object.entries(men)) {
    if (one.against) for (const [i, label] of OUTNUMBERED.entries()) add(man, `${man}/against.${i}`, label, one.against, i, 1, 100000, 10);
    else {
      add(man, `${man}/alone`, 'Health, one on one', one, 'alone', 1, 100000, 10);
      add(man, `${man}/hp`, 'Health, in a team', one, 'hp', 1, 100000, 10);
    }
    add(man, `${man}/pace`, 'Walk speed', one, 'pace', .5, 12, .1);
    add(man, `${man}/tempo`, 'Attack speed (1 is usual)', one, 'tempo', .25, 4, .05, 1);
    for (const [stat, label] of Object.entries(window.HadesShowcaseAttributes.fields)) {
      add(`attributes/${man}`, `${man}/attributes.${stat}`, label, one.attributes, stat, 1, 99, 1);
    }
  }

  // What of a blow can be changed, where it has it: name, lowest, highest, step.
  const BLOW = {
    damage: ['Damage', 0, 1000, 1], stance: ['Balance damage', 0, 1000, 1], rest: ['Cooldown, s', 0, 120, .5], first: ['First use after, s', 0, 120, .5],
    freezes: ['Freezes for, s', 0, 20, .1], drains: ['Heals by share of damage', 0, 5, .05], speed: ['Shot speed', 1, 60, 1], around: ['Wave reaches', .5, 30, .1]
  };
  for (const [list, blows] of Object.entries(lists)) for (const [name, blow] of Object.entries(blows)) {
    for (const [prop, [label, min, max, step]] of Object.entries(BLOW)) if (blow[prop] !== undefined) add(`${list}/${name}`, `${list}/${name}/${prop}`, label, blow, prop, min, max, step);
    for (const prop of ['damage', 'stance']) if (blow.then?.[prop] !== undefined) {
      const [label, min, max, step] = BLOW[prop];
      add(`${list}/${name}`, `${list}/${name}/then.${prop}`, `${label}, second hit`, blow.then, prop, min, max, step);
    }
  }

  /** Only what names a number there is, and lies where it may. */
  const clean = changes => Object.fromEntries(Object.entries(changes ?? {}).filter(([key, value]) => {
    const field = fields.get(key);
    return field && Number.isFinite(value) && value >= field.min && value <= field.max && value !== field.usual;
  }));

  // Where this tab keeps them. A browser may refuse even to say, so it is asked for only where a refusal is caught.
  const storage = () => window.sessionStorage;

  /** What was changed in this tab. */
  function read(kept) {
    try {
      return clean(JSON.parse(kept().getItem(KEY)));
    } catch {
      return {};
    }
  }

  /** Keeps it for this tab. False where the browser will not. */
  function write(kept, changes) {
    try {
      const own = clean(changes);
      if (Object.keys(own).length) kept().setItem(KEY, JSON.stringify(own));
      else kept().removeItem(KEY);
      return true;
    } catch {
      return false;
    }
  }

  /** The faster or slower clock of each man's blows. Everything in a blow is timed by it, so windup, touch and recovery keep their order. */
  function hasten(Sim) {
    const tempos = new Map(Object.values(men).filter(one => one.tempo && one.tempo !== 1).flatMap(one => one.names.map(name => [name, one.tempo])));
    if (!tempos.size) return;
    const step = Sim.step;
    Sim.step = (duel, dt) => {
      for (const f of duel.fighters) {
        const a = f.action, rate = tempos.get(f.name);
        if (!a || !rate || f.dead || f.stunnedUntil > duel.time || f.frozenUntil > duel.time) continue;
        // Never past the moment it lands, either way: the game has to see it get there, and only once.
        const t = a.t + dt * (rate - 1);
        a.t = a.t < a.windup ? Math.min(t, a.windup - 1e-9) : Math.max(t, a.windup);
      }
      step(duel, dt);
    };
  }

  /** Puts the changes into the fighters of this page. */
  function apply(changes, Sim) {
    const own = clean(changes);
    for (const [key, value] of Object.entries(own)) {
      const { target, prop } = fields.get(key);
      target[prop] = value;
    }
    if (Sim) hasten(Sim);
    return Object.keys(own).length;
  }

  window.HadesShowcaseTune = { fields, groups, listOf, storage, read, write, apply };

  // On the showcase itself, which alone has this mark, the changes count at once, and the page says so.
  const mark = document.getElementById('tuned');
  if (mark) mark.hidden = !apply(read(storage), window.HadesSim);
})();
