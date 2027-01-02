// Who fights whom in the showcase: the fighters there are, the line-up an address asks for, and whose turn is next.
(function () {
  // Whoever carries more is slower on his feet. Health is set so that either side wins about as often; `alone` is
  // for one against one, where nobody helps or gets in the way. The second name is for a bout against his own like. `fighter` is his
  // folder in sprites/showcase. `against` is the health of one who is made to be outnumbered: by one foe, two, three or four, less the friends he has.
  // The weapon selects the attacks and shield geometry. The fighter selects the model and its effects.
  const warrior = { weapon: 'bonesword', shield: 'round', pace: 2.45, hp: 100, alone: 100 };
  const men = {
    skeleton: { ...warrior, fighter: 'skeleton', names: ['Skeleton', 'Stalker'], arms: 'Sword & rusted shield' },
    goblin: { ...warrior, fighter: 'goblin', names: ['Goblin', 'Snag'], arms: 'Sword & round shield' },
    lesser: { ...warrior, fighter: 'lesser', names: ['Lesser demon', 'Ashling'], arms: 'Sword & round shield' },
    crossbow: { fighter: 'arbalest', names: ['Cassius', 'Lucius'], arms: 'Heavy crossbow', weapon: 'heavycrossbow', shield: 'none', pace: 3.6, hp: 800, alone: 790 },
    flail: { fighter: 'flail', names: ['Drusus', 'Cato'], arms: 'Flail & round shield', weapon: 'flail', shield: 'round', pace: 3.9, hp: 375, alone: 450 },
    hammer: { fighter: 'maul', names: ['Brutus', 'Gallus'], arms: 'War hammer', weapon: 'maul', shield: 'none', pace: 3.7, hp: 530, alone: 725 },
    sword: { fighter: 'gladius', names: ['Varro', 'Crixus'], arms: 'Sword & tall shield', weapon: 'gladius', shield: 'scutum', pace: 3.9, hp: 620, alone: 920 },
    axe: { fighter: 'axe', names: ['Astrid', 'Sigrun'], arms: 'Axe & round shield', weapon: 'axe', shield: 'round', pace: 3.8, hp: 435, alone: 485 },
    blades: { fighter: 'blades', names: ['Kalypso', 'Thais'], arms: 'Sword & dagger', weapon: 'sword', shield: 'none', pace: 4.4, hp: 680, alone: 820 },
    knight: { fighter: 'knight', names: ['Corvin', 'Roderic'], arms: 'Hand-and-a-half sword', weapon: 'longsword', shield: 'none', pace: 3.8, hp: 450, alone: 555 },
    wizard: { fighter: 'wizard', names: ['Isidor', 'Ambros'], arms: 'Staff & magic', weapon: 'wizardstaff', shield: 'none', pace: 3.6, hp: 560, alone: 430 },
    // Only as somebody's own gladiator: he has no body but that one (tools/gladiator/bow.py), so he is not in `modelled`.
    bow: { fighter: 'bow', names: ['Archer', 'Archer'], arms: 'Bow & arrows', weapon: 'longbow', shield: 'none', pace: 4, hp: 560, alone: 600 },
    // The same goes for whoever has nothing in his hands (tools/gladiator/fists.py).
    fists: { fighter: 'fists', names: ['Brawler', 'Brawler'], arms: 'Bare hands', weapon: 'barehands', shield: 'none', pace: 4.6, hp: 620, alone: 700 },
    demon: { fighter: 'demon', names: ['Azramel', 'Malphas'], arms: 'Long sword & hellfire', weapon: 'demonsword', shield: 'none', pace: 4, against: [310, 310, 660, 1110] }
  };
  for (const one of Object.values(men)) one.attributes = window.HadesShowcaseAttributes.defaults();
  // The shields a fighter of one's own may carry with any of the weapons that go with one. Each is the model and the rules of whoever it is `from`.
  const shields = {
    varro: { from: 'sword', name: 'Varro’s tall shield' }, astrid: { from: 'axe', name: 'Astrid’s round shield' }, drusus: { from: 'flail', name: 'Drusus’s round shield' }
  };
  /** The shield a weapon comes with, or '' if it needs both hands. */
  const ownShield = weapon => Object.keys(shields).find(id => shields[id].from === weapon) ?? '';
  /** What may be in the left hand with a weapon. Only the sword can do without a shield: `none`. */
  const shieldsFor = weapon => !ownShield(weapon) ? [] : weapon === 'sword' ? [...Object.keys(shields), 'none'] : Object.keys(shields);
  /** The shield that goes with a weapon: the one asked for if there is such a one, else its own. */
  const shieldFor = (weapon, asked) => shieldsFor(weapon).includes(asked) ? asked : ownShield(weapon);

  /** The model he moves as with that weapon, and whose shield he carries (live-creator.js). */
  function rigged(weapon, asked) {
    const shield = shieldFor(weapon, asked), { from } = shields[shield] ?? {};
    return { rig: men[weapon]?.fighter ?? '', board: from ? men[from].fighter : shield };
  }

  /** The finish his weapon has (live-finish.js): only the sword can be had in another. */
  const finishFor = (weapon, asked) => weapon === 'sword' && asked === 'rust' ? 'rust' : 'clean';

  /** What a fighter of one's own brings into a bout: everything of the weapon's first owner, but the shield he really holds. */
  function armed({ weapon, shield, finish }) {
    const own = men[weapon], [main] = own.arms.split(' & '), lone = shieldFor(weapon, shield) === 'none';
    const held = men[shields[shieldFor(weapon, shield)]?.from] ?? own;
    const arms = lone ? main : held === own ? own.arms : `${main} & ${held.arms.split(' & ')[1]}`;
    // Without a shield he fights by a list of his own (`lone` in showcase-attacks.js).
    return { ...own, ...lone && { weapon: 'lonesword' }, shield: lone ? 'none' : held.shield, arms: finishFor(weapon, finish) === 'rust' ? `Rusty ${arms.toLowerCase()}` : arms };
  }

  // Who was never baked into pictures and exists as a 3D model only, with his colors as cast.json has them for the others.
  const modelled = { skeleton: ['red', 'blue'], goblin: ['red', 'blue'], lesser: ['red', 'blue'], knight: ['red', 'blue'], wizard: ['red', 'blue'], demon: ['red', 'blue'] };
  const USUAL = [['crossbow', 'flail'], ['hammer', 'sword']], DUEL = [['blades'], ['crossbow']], COLORS = ['red', 'blue'];
  // How many a side there is room for.
  const MOST = 4;

  /** ?bout=flail-crossbow puts others in the ring: one to four a side, by those names, nobody twice in a team. Null if nobody can make sense of it. */
  function sidesOf(text) {
    const sides = text?.split('-').map(side => [...new Set(side.split(','))].filter(man => Object.hasOwn(men, man)).slice(0, MOST));
    return sides?.length === 2 && sides.every(side => side.length) ? sides : null;
  }

  function healthOf({ against, alone, hp }, own, foes, duel) {
    return against ? against[Math.max(0, foes - own)] : duel ? alone : hp;
  }

  /** Everyone in a bout, with everything known of each. */
  function lineOf(sides, saved) {
    const duel = sides.every(({ length }) => length === 1);
    const line = sides.flatMap((side, team) => side.map(man => {
      const profile = man === 'custom' ? { ...armed(saved), names: [saved.name, saved.name], look: saved } : men[man];
      return { ...profile, man, team, color: COLORS[team], hp: healthOf(profile, side.length, sides[1 - team].length, duel) };
    }));
    for (const [i, one] of line.entries()) one.name = one.names[line.slice(0, i).filter(other => other.man === one.man).length % 2];
    return line;
  }

  /** Every group of `many` out of `all`. */
  const groups = (all, many) => many ? all.flatMap((man, i) => groups(all.slice(i + 1), many - 1).map(others => [man, ...others])) : [[]];

  /** Whose turn it is, bout after bout, with so many in each team, [2, 2] or [1, 3]. `baked` says in which colors each fighter exists, `asked` are the sides somebody chose. */
  function roster(baked, asked, sizes = [2, 2]) {
    const here = Object.keys(men).filter(man => baked[men[man].fighter]);
    if (asked?.flat().every(man => man === 'custom' || here.includes(man))) return { pairings: [asked], next: () => asked };
    const wears = (man, team) => baked[men[man].fighter].includes(COLORS[team]);
    const [reds, blues] = sizes.map((many, team) => groups(here.filter(man => wears(man, team)), many));
    const pairs = fits => reds.flatMap(red => blues.filter(blue => fits(red, blue)).map(blue => [red, blue]));
    const first = { '1,1': DUEL, '2,2': USUAL }[sizes];
    // Whoever is made to be outnumbered comes only where he is, and there rather than somebody who would have no chance.
    const lord = man => men[man].against, fair = ([red, blue]) => !(red.length >= blue.length && red.some(lord)) && !(blue.length >= red.length && blue.some(lord));
    const every = pairs((red, blue) => !blue.some(man => red.includes(man))).filter(fair);
    const told = new Map(), count = key => told.get(key) ?? 0;
    // What makes a bout seem seen already: the same bout, the same team, two who met, a man in the same color.
    const keysOf = sides => {
      const [red, blue] = sides.map(side => [...side].sort());
      const met = red.flatMap(a => blue.map(b => [a, b].sort().join(' against ')));
      return [[[red.join(), blue.join()].sort().join('-'), 100], [red.join(), 10], [blue.join(), 10], ...met.map(key => [key, 2]), ...red.map(man => [`${man} red`, 1]), ...blue.map(man => [`${man} blue`, 1])];
    };
    const seen = sides => keysOf(sides).reduce((sum, [key, weight]) => sum + count(key) * weight, 0);
    const rarest = list => list.reduce((a, b) => a && seen(a) <= seen(b) ? a : b, undefined);
    let begun = false;
    return {
      /** Every bout of that size there can be. */
      pairings: every,
      /** The sides of the next bout: the usual ones first, then whatever has been seen least of the bouts that `fits` allows. */
      next(fits = () => true) {
        const all = every.filter(fits), lone = all.filter(sides => sides.flat().some(lord)), open = lone.length ? lone : all;
        // Large teams without enough different fighters: some meet their own like.
        const sides = first && !(begun && open.length) ? first : rarest(open.length ? open : pairs(() => true).filter(sides => fair(sides) && fits(sides))) ?? USUAL;
        begun = true;
        for (const [key] of keysOf(sides)) told.set(key, count(key) + 1);
        return sides;
      }
    };
  }

  window.HadesShowcaseLineup = { USUAL, MOST, men, shields, ownShield, shieldsFor, shieldFor, rigged, finishFor, armed, modelled, sidesOf, lineOf, roster };
})();
