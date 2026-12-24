// The page: matchups, the fixed-step clock, the HUD and the controls. Bouts are fully idle.
(function () {
  const { kits, weapons, armors, shields, moves, maps } = window.HadesData;
  const Sim = window.HadesSim, Render = window.HadesRender;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const preset = params.get('preset');
  // The comparison bouts and Sprite Preview are art tools: ?dev shows their links.
  if (params.has('dev')) {
    for (const link of document.querySelectorAll('[data-dev]')) {
      link.hidden = false;
      if (link.getAttribute('href').startsWith('?')) link.href += '&dev';
    }
  }
  const blenderBout = preset === 'varro-blender';
  const duelistBout = preset === 'duelist';
  const step = 1 / 60;
  const speeds = [1, 2, .5];
  const wins = [0, 0];
  const teamNames = ['Red', 'Blue'];

  let duel, state = 'ready', speed = 0, bout = 1, accumulator = 0, pause = 0, slow = 0, rematch = 0;
  let matchup, rigs, blenderFrames, duelistFrames;
  // ?preset=pack: one champion against waves of catacomb creatures, ending in the boss.
  const packBout = preset === 'pack';
  const creature = (kit, name, extra) => ({ name, team: 1, entry: { kit, ...extra } });
  const hound = name => creature('ash-hound', name), wisp = name => creature('grave-wisp', name);
  const pack = {
    opening: [hound('Ash Hound'), hound('Ash Hound II')],
    waves: [
      { when: 'thin', slots: [wisp('Grave Wisp'), hound('Ash Hound III')] },
      { when: 'thin', slots: [creature('tomb-brute', 'Elite Brute', { elite: true, size: 1.35, startHp: 140 }), wisp('Grave Wisp II')] },
      { when: 'thin', slots: [creature('gate-hound', 'Gate Hound', { size: 1.85,
        phases: [{ below: .6, name: 'The Pack Answers', wave: 4 }, { below: .3, name: 'Unchained', haste: 1.25 }] })] },
      { when: 'phase', slots: [hound('Gate Whelp'), hound('Gate Whelp II')] }
    ]
  };
  // Only the two detailed champions can be picked. The older classes stay in data.js but their
  // sprites are not up to the same standard, so they are left out of the menus. Each fighter's
  // weapons can be changed from the champion's own.
  const keys = Object.keys(kits).filter(key => kits[key].champion);
  const champions = [['murmillo', 'Original Varro'], ['new-varro', 'New Varro'], ['sagittarius', 'Sagittarius']];
  const gearOf = key => ({ kit: key, rig: 'original', weapon: kits[key].weapon, reserve: kits[key].reserve, shield: kits[key].shield, armor: kits[key].armor, weaponTier: 1 });
  // Leather stands for the champion's own outfit; the others are worn over it.
  const armorChoices = ['leather', 'sunscale', 'tideguard', 'segmentata', 'cuirass', 'pelt', 'scale', 'mantle', 'mail', 'linothorax', 'bonemail', 'hide', 'cloak', 'gambeson', 'shroud', 'vestment', 'rimerobe', 'habit'].filter(key => armors[key]);
  // Every fighter who can take the floor. A 1v1 bout uses the first two; 2v2 adds a second pair.
  // Each visit shuffles their loadouts (see shuffleRoster); these are the champions' own gear.
  const roster = [
    { name: 'Varro', team: 0, ...gearOf('murmillo') }, { name: 'Cassian', team: 1, ...gearOf('sagittarius') },
    { name: 'Felix', team: 0, ...gearOf('sagittarius') }, { name: 'Draco', team: 1, ...gearOf('murmillo') }
  ];
  let mode = params.get('mode') === '1v1' ? '1v1' : '2v2';
  // The drowned temple unless ?map= or the Map menu picks another.
  let map = maps[params.get('map')] ? params.get('map') : 'temple';
  const lineup = () => roster.slice(0, mode === '2v2' ? 4 : 2);
  const championOf = entry => entry.kit === 'murmillo' && entry.rig === 'new' ? 'new-varro' : entry.kit;
  const rigName = entry => entry.kit === 'murmillo'
    ? ({ blender: 'Blender Varro', new: 'New Varro' }[entry.rig] ?? 'Original Varro') : entry.name;
  const teamColors = ['#ff8a6a', '#7fd0ff'];
  const teamLabel = team => packBout && team ? 'The pack' : mode === '2v2' ? teamNames[team] : matchup.find(l => l.team === team).name;

  // Any champion, two different weapons from the armory and any armor, for every fighter.
  function shuffleRoster(random) {
    const pick = list => list[Math.floor(random() * list.length)];
    const weaponKeys = Object.keys(weapons);
    for (const entry of roster) {
      entry.kit = pick(keys);
      entry.shield = kits[entry.kit].shield;
      entry.rig = 'original';
      entry.weapon = pick(weaponKeys);
      entry.reserve = pick(weaponKeys.filter(key => key !== entry.weapon));
      entry.armor = pick(armorChoices);
    }
  }

  // A small seeded generator, so ?seed=7 repeats the loadouts as well as the bout.
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fighterName(entry) {
    const name = rigName(entry);
    const same = lineup().filter(other => other.team === entry.team && rigName(other) === name);
    return same.length > 1 ? name + ' ' + (same.indexOf(entry) + 1) : name;
  }

  function newMatchup() {
    // Only combat gear enters the simulation. The renderer looks up rigs by fighter index.
    const entries = lineup();
    matchup = entries.map(fighter => {
      const { team, kit, weapon, reserve, armor, shield, weaponTier } = fighter;
      return { name: fighterName(fighter), team, entry: { kit, weapon, reserve, armor, shield, weaponTier, reserveTier: weaponTier } };
    });
    // The champion gets more life and two blessings, to last as far as the boss.
    if (packBout) matchup = [{ ...matchup[0], entry: { ...matchup[0].entry, hp: 1100, blessings: { leech: { share: .2 }, ember: { burnShare: .6 } } } }, ...pack.opening];
    rigs = entries.map(entry => entry.rig);
    wins[0] = wins[1] = 0;
  }

  function choice(label, options, value, change) {
    const wrap = document.createElement('label');
    const select = document.createElement('select');
    for (const [key, text] of options) select.add(new Option(text, key));
    select.value = value;
    select.addEventListener('change', () => change(select.value));
    wrap.append(label + ' ', select);
    return wrap;
  }

  // One row per fighter: champion, main weapon, backup, armor.
  function buildLoadouts() {
    const weaponOptions = Object.entries(weapons).map(([key, w]) => [key, w.name]);
    const armorOptions = armorChoices.map(key => [key, key === 'leather' ? 'Own outfit' : armors[key].name]);
    const rows = lineup().slice().sort((a, b) => a.team - b.team);
    $('loadouts').replaceChildren(...rows.map(entry => {
      const row = document.createElement('div');
      row.className = 'slot';
      row.style.setProperty('--team', teamColors[entry.team]);
      const name = document.createElement('b');
      name.textContent = fighterName(entry);
      const finish = choice('Weapon finish', [['1', 'Field'], ['4', 'Gilded']], String(entry.weaponTier), value => { entry.weaponTier = Number(value); changed(); });
      const showFinish = () => { finish.hidden = ![entry.weapon, entry.reserve].some(key => ['longbow', 'heavycrossbow', 'rapier'].includes(key)); };
      const changed = () => {
        showFinish();
        if (state === 'finished') bout++;
        newMatchup();
        setup(duel.seed);
      };
      row.append(name,
        choice('Champion', champions, championOf(entry), value => {
          const kit = value === 'new-varro' ? 'murmillo' : value;
          if (kit !== entry.kit) Object.assign(entry, gearOf(kit));
          entry.rig = value === 'new-varro' ? 'new' : 'original';
          buildLoadouts();
          changed();
        }),
        choice('Main', weaponOptions, entry.weapon, value => { entry.weapon = value; changed(); }),
        choice('Backup', weaponOptions, entry.reserve, value => { entry.reserve = value; changed(); }),
        choice('Offhand', Object.entries(shields).map(([key, sh]) => [key, sh.name]), entry.shield, value => { entry.shield = value; changed(); }),
        finish,
        choice('Armor', armorOptions, entry.armor, value => { entry.armor = value; changed(); }));
      showFinish();
      return row;
    }));
    updateControls();
  }

  // A HUD card per fighter, stacked on their team's side.
  function card(i) {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `<h2><span id="name${i}"></span> <small id="class${i}"></small> <em id="status${i}"></em></h2>
      <div class="bar" role="img" aria-label="Health"><i id="hp${i}"></i><span id="hpText${i}"></span></div>
      <div class="gauge mana" title="Mana"><i id="mana${i}"></i></div>
      <div class="gauge energy" title="Energy"><i id="energy${i}"></i></div>
      <div class="gauge stance" title="Stance"><i id="stance${i}"></i></div>
      <div class="pips" id="pips${i}" aria-label="Escape charges"></div>
      <p id="gear${i}"></p>`;
    return el;
  }

  const addCard = f => {
    $('hud' + f.team).append(card(f.index));
    $('name' + f.index).textContent = f.name;
    $('class' + f.index).textContent = f.kit.monster ? '' : f.kit.name;
    // A creature's card is just its name and life, so a pack fits.
    $('name' + f.index).closest('.card').classList.toggle('creature', !!f.kit.monster);
  };

  function setup(seed = Math.floor(Math.random() * 1e9)) {
    duel = Sim.createBattle(matchup, seed, map, packBout ? { waves: pack.waves } : undefined);
    state = 'ready';
    accumulator = pause = slow = 0;
    Render.reset();
    $('result').hidden = true;
    $('banner').hidden = true;
    $('log').replaceChildren();
    for (const team of [0, 1]) {
      $('hud' + team).classList.toggle('team', mode === '2v2' || packBout && team === 1);
      $('hud' + team).replaceChildren();
    }
    duel.fighters.forEach(addCard);
    $('record').textContent = [0, 1].map(team => teamLabel(team) + ' ' + wins[team]).join(' · ');
    updateControls();
    updateHud();
  }

  function updateControls() {
    $('play').disabled = (blenderBout && !blenderFrames) || (duelistBout && !duelistFrames);
    $('play').textContent = { ready: 'Begin duel', running: 'Pause', paused: 'Resume', finished: 'Rematch' }[state];
    const locked = state === 'running' || state === 'paused';
    $('generate').disabled = locked;
    $('shuffle').disabled = locked;
    $('mode').disabled = locked;
    $('map').disabled = locked;
    for (const select of $('loadouts').querySelectorAll('select')) select.disabled = locked;
    $('bout').textContent = String(bout).padStart(2, '0');
  }

  const set = (element, percent) => {
    const width = Math.max(0, Math.round(percent)) + '%';
    if (element.style.width !== width) element.style.width = width;
  };
  const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };

  function updateHud() {
    for (const f of duel.fighters) {
      const i = f.index;
      set($('hp' + i), 100 * f.hp / f.maxHP);
      text($('hpText' + i), Math.ceil(f.hp) + ' / ' + f.maxHP);
      set($('mana' + i), f.mana);
      set($('energy' + i), f.energy);
      set($('stance' + i), 100 * (1 - f.stance / Sim.stanceLimit(f)));
      const { kit } = f;
      const stowed = f.weapon === kit.weapon ? kit.reserve : kit.weapon;
      text($('gear' + i), [stowed === f.weapon ? weapons[f.weapon].name : `${weapons[f.weapon].name} (spare: ${weapons[stowed].name})`,
        kit.shield !== 'none' && (weapons[f.weapon].twoHanded || kit.shield === 'codex' && weapons[f.weapon].style === 'ranged' ? 'Offhand stowed'
          : kit.shield === 'codex' ? 'Wizard’s codex · +15% spell damage' : f.shieldHits ? shields[kit.shield].name : 'Shield broken'),
        armors[kit.armor].name, moves[kit.move].name].filter(Boolean).join(' · '));
      const status = f.dead ? 'Fallen' : f.frozenUntil > duel.time ? 'Frozen' : f.stunnedUntil > duel.time ? 'Staggered'
        : f.chilledUntil > duel.time ? 'Chilled' : f.hinderedUntil > duel.time ? 'Slowed' : f.hastedUntil > duel.time ? 'Hasted' : '';
      text($('status' + i), status);
      const pips = $('pips' + i);
      const total = f.maxCharges;
      if (pips.children.length !== total) pips.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
      [...pips.children].forEach((pip, k) => pip.classList.toggle('ready', k < f.charges));
    }
  }

  function log(message) {
    const item = document.createElement('li');
    item.textContent = message;
    $('log').prepend(item);
    while ($('log').children.length > 30) $('log').lastChild.remove();
  }

  function narrate(e) {
    const who = duel.fighters[e.who]?.name;
    const by = duel.fighters[e.by]?.name;
    if (e.type === 'hit' && e.damage) log(`${by} hits ${who} for ${e.damage}${e.crowded ? ' with the shaft' : ''}${e.rear ? ' from behind' : e.critical ? ', a critical blow' : ''}.`);
    else if (e.type === 'parry') log(`${who} parries.`);
    else if (e.type === 'boon') log(`${who} is blessed with ${e.name}.`);
    else if (e.type === 'spawn') log(`${who} climbs out of the floor.`);
    else if (e.type === 'phase') log(`${who}: ${e.name.toLowerCase()}.`);
    else if (e.type === 'warn') log(`${who} readies ${e.name}.`);
    else if (e.type === 'fear') log(`${who} flees in terror.`);
    else if (e.type === 'block') log(`${who} ${e.perfect ? 'times a perfect block' : 'blocks'}.`);
    else if (e.type === 'swap') log(`${who} switches to the ${weapons[e.weapon].name.toLowerCase()}.`);
    else if (e.type === 'kick') log(`${who} kicks.`);
    else if (e.type === 'bash') log(`${who} bashes with the shield.`);
    else if (e.type === 'technique') log(`${who}: ${e.name.toLowerCase()}.`);
    else if (e.type === 'guardbreak') log(`${who}’s guard is down.`);
    else if (e.type === 'interrupt') log(`${who}’s ${e.name.toLowerCase()} is knocked aside.`);
    else if (e.type === 'dodge') log(`${who} dodges the shot.`);
    else if (e.type === 'dashstrike') log(`${who} dash-strikes.`);
    else if (e.type === 'blink' || e.type === 'roll') log(`${who} ${e.type}s away.`);
    else if (e.type === 'stagger') log(`${who} staggers.`);
    else if (e.type === 'freeze') log(`${who} is frozen.`);
    else if (e.type === 'support') log(`${who} casts ${e.name}.`);
    else if (e.type === 'wallslam') log(`${who} is slammed into the stone.`);
    else if (e.type === 'shieldbreak') log(`${who}’s shield breaks.`);
    else if (e.type === 'death') log(duel.winner === null ? `${who} falls to ${by}.` : `${teamLabel(duel.winner)} ${mode === '2v2' ? 'team wins' : 'wins'} the bout.`);
  }

  function handleEvents() {
    for (const e of duel.events) {
      Render.onEvent(e, duel);
      narrate(e);
      // Creatures arrive with a card of their own and take it with them.
      if (e.type === 'spawn') addCard(duel.fighters[e.who]);
      if (e.type === 'death' && duel.fighters[e.who].kit.monster) $('name' + e.who).closest('.card').hidden = true;
      // A beat of stillness sells a heavy contact; the killing blow plays in slow motion.
      // In a pack, stopping on every blow would stutter.
      if (e.type === 'hit') { if (!packBout) pause = Math.max(pause, e.heavy ? .08 : e.critical ? .055 : .02); }
      else if (e.type === 'block' && e.perfect) pause = Math.max(pause, .07);
      else if (e.type === 'parry') pause = Math.max(pause, .05);
      else if (e.type === 'death' && duel.winner === null) pause = Math.max(pause, .1);
      else if (e.type === 'death' && state !== 'finished') {
        pause = .14;
        slow = 1.1;
        rematch = 3.4;
        state = 'finished';
        wins[duel.winner]++;
        const victors = duel.fighters.filter(f => f.team === duel.winner);
        $('winner').textContent = mode === '2v2' ? teamNames[duel.winner] + ' team · ' + victors.map(f => f.name).join(' & ')
          : packBout && duel.winner ? 'The pack' : victors[0].name + ' · ' + victors[0].kit.name;
        $('record').textContent = [0, 1].map(team => teamLabel(team) + ' ' + wins[team]).join(' · ');
        setTimeout(() => { if (state === 'finished') $('result').hidden = false; }, 700);
        updateControls();
      }
    }
    duel.events.length = 0;
  }

  function advance(real) {
    if (state === 'paused') return 0;
    if (state === 'ready') return real;
    if (pause > 0) { pause -= real; return 0; }
    let factor = speeds[speed];
    if (slow > 0) { slow -= real; factor *= .3; }
    const dt = real * factor;
    accumulator += dt;
    while (accumulator >= step) {
      // After the winner is settled the sim keeps running so the fall and stray bolts play out.
      Sim.step(duel, step);
      accumulator -= step;
      if (duel.events.length) handleEvents();
      if (pause > 0) { accumulator = 0; break; }
    }
    if (state === 'finished' && $('repeat').checked && (rematch -= real) <= 0) {
      bout++;
      // Auto-rematch tours the arenas: each new bout moves to the next map.
      const keys = Object.keys(maps);
      map = keys[(keys.indexOf(map) + 1) % keys.length];
      $('map').value = map;
      setup();
      begin();
    }
    return dt;
  }

  function begin() {
    state = 'running';
    $('banner').hidden = false;
    $('banner').textContent = [0, 1].map(team => duel.fighters.filter(f => f.team === team)
      .map(f => f.name).join(' & ')).join('  vs  ');
    // Restart the entrance animation.
    $('banner').style.animation = 'none';
    void $('banner').offsetWidth;
    $('banner').style.animation = '';
    updateControls();
  }

  $('play').addEventListener('click', () => {
    if (state === 'ready') begin();
    else if (state === 'finished') { bout++; setup(); begin(); }
    else { state = state === 'running' ? 'paused' : 'running'; updateControls(); }
  });
  // Swaps which champion and gear stand on which side.
  $('generate').addEventListener('click', () => {
    if (state === 'finished') bout++;
    // Swap the gear of each opposing pair; the names stay on their side.
    for (let k = 0; k + 1 < lineup().length; k += 2) {
      const a = roster[k], b = roster[k + 1], gear = ({ kit, rig, weapon, reserve, armor, shield, weaponTier }) => ({ kit, rig, weapon, reserve, armor, shield, weaponTier });
      const ga = gear(a);
      Object.assign(a, gear(b));
      Object.assign(b, ga);
    }
    buildLoadouts();
    newMatchup();
    setup();
  });
  $('shuffle').addEventListener('click', () => {
    if (state === 'finished') bout++;
    shuffleRoster(Math.random);
    buildLoadouts();
    newMatchup();
    setup();
  });
  $('speed').addEventListener('click', () => {
    speed = (speed + 1) % speeds.length;
    $('speed').textContent = speeds[speed] + '×';
  });
  // Every visit starts as a 2v2 with shuffled loadouts; ?mode=1v1 starts a duel instead.
  // ?map=forge or ?map=garden starts on another map,
  // ?a=murmillo&b=murmillo pins the first two champions in their own gear (a mirror match),
  // ?seed=7 repeats the loadouts and the bout, ?debug draws collision shapes.
  if (duelistBout) {
    mode = '1v1';
    Object.assign(roster[0], gearOf('duelist'), { name: 'Red Duelist', weapon: 'rapier', reserve: 'rapier' });
    Object.assign(roster[1], gearOf('murmillo'));
    for (const id of ['generate', 'shuffle', 'mode-control', 'loadouts']) $(id).hidden = true;
    const note = $('blender-bout-note');
    note.hidden = false;
    note.textContent = 'Loading the Red Duelist…';
    window.HadesDuelistFrames.load().then(frames => {
      duelistFrames = frames;
      note.textContent = 'The Red Duelist uses painted rapier and shield poses. Watch the lunge from the side, front and back.';
      updateControls();
    }).catch(() => {
      note.textContent = 'The Duelist sheets could not load. Reload the page to retry.';
    });
  } else if (blenderBout) {
    mode = '1v1';
    Object.assign(roster[0], gearOf('murmillo'), { rig: 'blender' });
    Object.assign(roster[1], gearOf('murmillo'));
    for (const id of ['generate', 'shuffle', 'mode-control', 'loadouts']) $(id).hidden = true;
    const note = $('blender-bout-note');
    note.hidden = false;
    note.textContent = 'Loading Blender Varro…';
    window.HadesVarroFrames.load().then(frames => {
      blenderFrames = frames;
      note.textContent = 'Blender Varro uses baked gladius and scutum poses. Backup weapons, broken shields and falls use procedural sprites.';
      updateControls();
    }).catch(() => {
      note.textContent = 'Blender Varro could not load. Reload the page to retry.';
    });
  } else if (packBout) {
    mode = '1v1';
    Object.assign(roster[0], gearOf('sagittarius'));
    for (const id of ['generate', 'shuffle', 'mode-control', 'loadouts']) $(id).hidden = true;
  } else if (preset === 'sun-tide') {
    mode = '1v1';
    Object.assign(roster[0], { weapon: 'khopesh', reserve: 'khopesh', shield: 'none', armor: 'sunscale' });
    Object.assign(roster[1], { weapon: 'tidelance', reserve: 'tidelance', shield: 'none', armor: 'tideguard' });
  } else if (preset === 'armory') {
    mode = '2v2';
    Object.assign(roster[0], gearOf('murmillo'), { weapon: 'rapier', reserve: 'rapier', shield: 'kite', weaponTier: 4 });
    Object.assign(roster[1], gearOf('sagittarius'), { weapon: 'heavycrossbow', reserve: 'rapier', weaponTier: 4 });
    Object.assign(roster[2], gearOf('sagittarius'), { weapon: 'longbow', reserve: 'sica' });
    Object.assign(roster[3], gearOf('sagittarius'), { weapon: 'staff', reserve: 'staff', shield: 'codex' });
  } else if (preset === 'varro-team' || preset === 'varro-mirror') {
    mode = preset === 'varro-team' ? '2v2' : '1v1';
    Object.assign(roster[mode === '2v2' ? 2 : 1], gearOf('murmillo'), { rig: 'new' });
    Object.assign(roster[3], gearOf('sagittarius'), { weapon: 'sica', reserve: 'trident', armor: 'scale' });
  } else {
    shuffleRoster(params.has('seed') ? seeded(Number(params.get('seed'))) : Math.random);
  }
  if (!blenderBout && !duelistBout) roster.slice(0, 2).forEach((entry, i) => {
    const key = params.get(i ? 'b' : 'a');
    if (key === 'new-varro') Object.assign(entry, gearOf('murmillo'), { rig: 'new' });
    else if (keys.includes(key) && !(packBout && i)) Object.assign(entry, gearOf(key));
  });
  if (packBout) roster[0].name = roster[0].kit === 'sagittarius' ? 'Cassian' : 'Varro';
  $('mode').value = mode;
  $('mode').addEventListener('change', () => {
    mode = $('mode').value;
    if (state === 'finished') bout++;
    buildLoadouts();
    newMatchup();
    setup();
  });

  for (const [key, info] of Object.entries(maps)) $('map').add(new Option(info.name, key));
  // A catacomb room asked for by ?map= is not in the list, so it gets a line of its own.
  if (!Object.keys(maps).includes(map)) $('map').add(new Option(maps[map].name, map));
  $('map').value = map;
  $('map').addEventListener('change', () => {
    map = $('map').value;
    if (state === 'finished') bout++;
    setup();
  });

  Render.init($('arena'));
  if (!blenderBout && !duelistBout && !packBout) buildLoadouts();
  newMatchup();
  setup(params.has('seed') ? Number(params.get('seed')) : undefined);

  // ?fps shows frame rate, draw time and the sprite cache.
  let counted = 0, spent = 0, since = performance.now();
  function report(now, ms) {
    counted++;
    spent += ms;
    if (now - since < 500) return;
    const { cached, baked, averageMs } = window.HadesSprites.stats();
    $('fps').hidden = false;
    $('fps').textContent = `${Math.round(1000 * counted / (now - since))} fps · draw ${(spent / counted).toFixed(2)} ms · `
      + `sprites ${cached} cached, ${baked} baked at ${averageMs.toFixed(1)} ms`;
    counted = spent = 0;
    since = now;
  }

  function fighterSprite(fighter, facing, anim, shape, progress) {
    if (duelistBout && fighter.index === 0 && duelistFrames && !fighter.dead && fighter.shieldHits > 0 &&
        shape !== 'bash' && shape !== 'kick' && shape !== 'hook') {
      return duelistFrames(facing, anim, progress);
    }
    if (rigs[fighter.index] !== 'blender' || !blenderFrames || fighter.dead ||
        fighter.weapon !== 'gladius' || fighter.shieldHits <= 0) return;
    const direction = ((Math.round(facing * 8 / (Math.PI * 2)) % 8) + 8) % 8 * 2;
    const walk = Math.floor(fighter.stride * 2 / 2.1) % 2;
    const pose = anim === 'run' ? (walk ? 'step-b' : 'step-a')
      : ['windup', 'active', 'recover'].includes(anim) && shape !== 'bash' && shape !== 'kick' ? anim : 'idle';
    return blenderFrames.get(`${direction}:${pose}`);
  }

  function draw(dt, debug = false) {
    Render.draw(duel, dt, { rigs, debug, fighterSprite: blenderBout || duelistBout ? fighterSprite : undefined });
  }

  let last = performance.now();
  function frame(now) {
    // The first animation frame can be stamped before the page started its clock.
    const real = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    const dt = advance(real);
    const before = performance.now();
    draw(dt, params.has('debug'));
    if (params.has('fps')) report(now, performance.now() - before);
    updateHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Test hook: run the current bout to its end without waiting for animation frames.
  window.hadesTest = {
    get duel() { return duel; },
    get state() { return state; },
    // Plays real time forward through the page clock and picture (hidden tabs throttle animation frames).
    play(seconds) {
      for (let t = 0; t < seconds; t += step) draw(advance(step));
      updateHud();
      return { state, bout, time: duel.time };
    },
    run(seconds = 200) {
      if (state === 'ready') begin();
      for (let t = 0; t < seconds && state === 'running'; t += step) {
        Sim.step(duel, step);
        if (duel.events.length) handleEvents();
        if (Math.round(t / step) % 6 === 0) draw(step * 6);
      }
      return { state, time: duel.time, winner: duel.winner };
    }
  };
})();
