// Who fights whom in the showcase: the fighters there are, the line-up an address asks for, and whose turn is next.
(function () {
  // Whoever carries more is slower on his feet. Health is set so that either side wins about as often; `alone` is
  // for one against one, where nobody helps or gets in the way. The second name is for a bout against his own like. `fighter` is his
  // folder in sprites/showcase.
  const men = {
    crossbow: { fighter: 'arbalest', names: ['Cassius', 'Lucius'], arms: 'Heavy crossbow', weapon: 'heavycrossbow', shield: 'none', pace: 3.6, hp: 790, alone: 785 },
    flail: { fighter: 'flail', names: ['Drusus', 'Cato'], arms: 'Flail & round shield', weapon: 'flail', shield: 'round', pace: 3.9, hp: 395, alone: 450 },
    hammer: { fighter: 'maul', names: ['Brutus', 'Gallus'], arms: 'War hammer', weapon: 'maul', shield: 'none', pace: 3.7, hp: 575, alone: 740 },
    sword: { fighter: 'gladius', names: ['Varro', 'Crixus'], arms: 'Sword & tall shield', weapon: 'gladius', shield: 'scutum', pace: 3.9, hp: 585, alone: 660 },
    axe: { fighter: 'axe', names: ['Astrid', 'Sigrun'], arms: 'Axe & round shield', weapon: 'axe', shield: 'round', pace: 3.8, hp: 455, alone: 460 },
    blades: { fighter: 'blades', names: ['Kalypso', 'Thais'], arms: 'Sword & dagger', weapon: 'sword', shield: 'none', pace: 4.4, hp: 700, alone: 860 },
    knight: { fighter: 'knight', names: ['Corvin', 'Roderic'], arms: 'Hand-and-a-half sword', weapon: 'longsword', shield: 'none', pace: 3.8, hp: 475, alone: 570 },
    wizard: { fighter: 'wizard', names: ['Isidor', 'Ambros'], arms: 'Staff & magic', weapon: 'wizardstaff', shield: 'none', pace: 3.6, hp: 560, alone: 430 }
  };
  // Who was never baked into pictures and exists as a 3D model only, with his colors as cast.json has them for the others.
  const modelled = { knight: ['red', 'blue'], wizard: ['red', 'blue'] };
  const USUAL = [['crossbow', 'flail'], ['hammer', 'sword']], DUEL = [['blades'], ['crossbow']], COLORS = ['red', 'blue'];

  /** ?bout=flail-crossbow puts others in the ring: one or two men a side, by those names. Null if nobody can make sense of it. */
  function sidesOf(text) {
    const sides = text?.split('-').map(side => side.split(',').filter(man => Object.hasOwn(men, man)).slice(0, 2));
    return sides?.length === 2 && sides.every(side => side.length) ? sides : null;
  }

  /** The four or fewer of a bout, with everything known of each. */
  function lineOf(sides) {
    const line = sides.flatMap((side, team) => side.map(man => ({ ...men[man], man, team, color: COLORS[team], hp: sides.every(({ length }) => length === 1) ? men[man].alone : men[man].hp })));
    for (const [i, one] of line.entries()) one.name = one.names[line.slice(0, i).filter(other => other.man === one.man).length % 2];
    return line;
  }

  /** Whose turn it is, bout after bout, with `size` a side. `baked` says in which colors each fighter exists, `asked` are the sides somebody chose. */
  function roster(baked, asked, size = 2) {
    const here = Object.keys(men).filter(man => baked[men[man].fighter]);
    if (asked?.flat().every(man => here.includes(man))) return { pairings: [asked], next: () => asked };
    const wears = (man, team) => baked[men[man].fighter].includes(COLORS[team]);
    const parties = team => here.filter(man => wears(man, team)).flatMap((a, i, all) => size === 1 ? [[a]] : all.slice(i + 1).map(b => [a, b]));
    const first = size === 1 ? DUEL : USUAL, every = parties(0).flatMap(red => parties(1).filter(blue => !blue.some(man => red.includes(man))).map(blue => [red, blue]));
    const told = new Map(), count = key => told.get(key) ?? 0;
    // What makes a bout seem seen already: the same four, two who stood together, two who met, a man in the same color.
    const keysOf = sides => {
      const [red, blue] = sides.map(side => [...side].sort());
      const met = red.flatMap(a => blue.map(b => [a, b].sort().join(' against ')));
      return [[[red.join(), blue.join()].sort().join('-'), 100], [red.join(), 10], [blue.join(), 10], ...met.map(key => [key, 2]), ...red.map(man => [`${man} red`, 1]), ...blue.map(man => [`${man} blue`, 1])];
    };
    const seen = sides => keysOf(sides).reduce((sum, [key, weight]) => sum + count(key) * weight, 0);
    let begun = false;
    return {
      /** Every bout of that size there can be. */
      pairings: every,
      /** The sides of the next bout: the usual ones first, then whatever has been seen least of the bouts that `fits` allows. */
      next(fits = () => true) {
        const open = every.filter(fits), sides = begun && open.length ? open.reduce((a, b) => seen(b) < seen(a) ? b : a) : first;
        begun = true;
        for (const [key] of keysOf(sides)) told.set(key, count(key) + 1);
        return sides;
      }
    };
  }

  window.HadesShowcaseLineup = { USUAL, men, modelled, sidesOf, lineOf, roster };
})();
