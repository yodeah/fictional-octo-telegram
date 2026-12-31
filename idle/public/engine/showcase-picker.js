// The showcase's team picker: one to four a side, as many as one likes in each, put together by dragging the fighters into the
// two teams, or by tapping them. Beside whoever stands in a team is a small plus, the place of the next one. `teams` only knows who stands where; `picker` is what is seen of it. What happens then is up to showcase.js.
(function () {
  const { men, MOST } = window.HadesShowcaseLineup;
  // Equal-health duels, weakest first. The sheet still has its original column order.
  const everyone = ['skeleton', 'goblin', 'lesser', 'hammer', 'sword', 'blades', 'axe', 'knight', 'crossbow', 'flail', 'wizard', 'demon'];
  const faces = ['crossbow', 'flail', 'hammer', 'sword', 'axe', 'blades', 'knight', 'wizard', 'demon'];
  const TEAMS = [0, 1], NAMES = ['red', 'blue'];
  // How far a finger may stray and still tap, and how far beside a place he may be let go, in pixels.
  const STRAY = 7, BESIDE = 26;

  /** Two teams that grow and shrink. A place is [team, number]; the one after the last fighter is free until there are MOST. Nobody
   * stands twice in the same team. */
  function teams() {
    let places = TEAMS.map(() => []);
    const twice = side => side.some((man, i) => side.indexOf(man) !== i);
    return {
      /** Who stands there, if anybody. */
      at: ([team, i]) => places[team][i],
      /** Whether there is somebody on either side. */
      get ready() { return places.every(({ length }) => length); },
      get full() { return places.every(({ length }) => length === MOST); },
      /** The teams as the line-up wants them. */
      get sides() { return places.map(side => [...side]); },
      /** Puts him there. Whoever stood there goes where he came `from`, if he came from a place; else the others close up. Says whether he may. */
      put(man, [team, i], from) {
        const twin = places[team].indexOf(man), old = from ?? (twin < 0 ? undefined : [team, twin]), next = places.map(side => [...side]);
        if (old) next[old[0]][old[1]] = next[team][i];
        next[team][i] = man;
        const closed = next.map(side => side.filter(Boolean));
        if (closed.some(twice)) return false;
        places = closed;
        return true;
      },
      take([team, i]) { places[team].splice(i, 1); },
      /** The place he gets when he is tapped: in the team `aim`, or else in the smaller one, if there is room and he isn't in it yet. */
      freeFor(man, aim) {
        const open = TEAMS.filter(team => (aim ?? team) === team && places[team].length < MOST && !places[team].includes(man));
        return open.map(team => [team, places[team].length]).sort(([, a], [, b]) => a - b)[0];
      }
    };
  }

  /** The picker on the page. `fight(sides)` and `surprise(sizes)` are called when it is left, `ready(sides)` whenever there is somebody on both sides. */
  function picker({ fight, surprise, ready }) {
    const $ = id => document.getElementById(id), root = $('picker'), ghost = $('ghost');
    const slots = TEAMS.flatMap(team => [...$(NAMES[team]).children].map((node, i) => ({ node, place: [team, i] }))), cards = [...$('pool').children];
    const chosen = teams(), custom = $('custom');
    const editor = window.HadesShowcaseCreator.creator(stored => {
      if (!editor.saved.weapon) {
        for (const team of TEAMS) {
          const i = chosen.sides[team].indexOf('custom');
          if (i >= 0) chosen.take([team, i]);
        }
      }
      changed();
      if (!stored) say('Saved for this visit only. This browser could not store your fighter.');
    });
    // Who is held: { man, from, node, id, x, y, moved }. `dragged` keeps the click that ends a drag from counting as a tap.
    // `aim` is the team whose free place was tapped: whoever is tapped next goes there.
    let held, dragged = false, turns = 0, aim;

    // The second name is for a fighter who meets his own like, as in the line-up.
    const nameOf = (man, team) => man === 'custom' ? editor.saved.name : men[man].names[team && chosen.sides[0].includes(man) ? 1 : 0];
    const paint = (node, man, team) => {
      const column = faces.indexOf(man);
      node.dataset.skin = man;
      if (man === 'custom') {
        node.style.backgroundImage = custom.children[0].style.backgroundImage;
        node.style.backgroundSize = 'contain';
        node.style.backgroundPosition = 'center';
        return;
      }
      node.style.backgroundImage = column < 0 ? `url("./sprites/showcase/${man}.webp")` : '';
      node.style.backgroundSize = column < 0 ? '100% 200%' : '';
      node.style.backgroundPosition = `${Math.max(0, column) * 100 / (faces.length - 1)}% ${team * 100}%`;
    };
    // Two names for the same movement: a change of name starts it anew.
    const play = (node, movement) => { node.dataset[movement] = ++turns % 2 ? 'odd' : 'even'; };
    const say = text => { $('hint').textContent = text; };

    function show() {
      for (const { node, place } of slots) {
        const [team, i] = place, man = chosen.at(place), [figure, name] = node.children;
        node.hidden = i > chosen.sides[team].length;
        node.dataset.free = man ? '' : i ? 'plus' : 'first';
        node.dataset.aimed = String(!man && team === aim);
        figure.hidden = !man;
        if (man) paint(figure, man, team);
        name.textContent = man ? nameOf(man, team) : i ? '+' : 'Drop here';
        node.setAttribute('aria-label', man ? `Take ${nameOf(man, team)} out of the ${NAMES[team]} team` : `Add a fighter to the ${NAMES[team]} team`);
      }
      for (const [i, card] of cards.entries()) TEAMS.forEach(team => { card.dataset[NAMES[team]] = String(chosen.sides[team].includes(everyone[i])); });
      TEAMS.forEach(team => { custom.dataset[NAMES[team]] = String(chosen.sides[team].includes('custom')); });
      TEAMS.forEach(team => { $(NAMES[team]).dataset.count = chosen.sides[team].length; });
      root.dataset.ready = String(chosen.ready);
      $('fight').disabled = !chosen.ready;
      $('surprise').textContent = `Surprise ${sizes().join(' v ')}`;
    }

    // How many a surprise brings: as many as stand there now, at least one, and two a side while nobody does.
    const sizes = () => chosen.sides.some(side => side.length) ? chosen.sides.map(side => side.length || 1) : [2, 2];

    function hint() {
      const [red, blue] = chosen.sides.map(side => side.length), count = `${red} against ${blue}.`;
      if (aim !== undefined) return `Tap who joins the ${NAMES[aim]} team.`;
      if (!chosen.ready) return red || blue ? `The ${NAMES[red ? 1 : 0]} team still needs a fighter.` : 'Drag a fighter into a team, or tap one.';
      return chosen.full ? `${count} Let them fight!` : `${count} Fight, or add more with +`;
    }

    function changed() {
      if (chosen.sides[aim]?.length === MOST) aim = undefined;
      show();
      say(hint());
      if (chosen.ready) ready(chosen.sides);
    }

    function put(man, place, from) {
      if (!chosen.put(man, place, from)) {
        say(`${nameOf(man, 0)} can't stand twice in one team.`);
        play($('hint'), 'shake');
        return;
      }
      play($(NAMES[place[0]]).children[chosen.sides[place[0]].indexOf(man)], 'landed');
      changed();
    }

    function tap(man) {
      const place = chosen.freeFor(man, aim), name = nameOf(man, 0);
      if (place) return put(man, place);
      if (chosen.full) say('Both teams are full. Drag onto a fighter to swap.');
      else say(`${name} is already in ${aim === undefined && chosen.sides.every(side => side.includes(man)) ? 'both teams' : 'that team'}.`);
      play($('hint'), 'shake');
    }

    // The place under the finger, or the nearest one it only just misses. Anywhere else in a team means its free place: the plus is small.
    function under(x, y) {
      const far = node => {
        const { left, top, right, bottom } = node.getBoundingClientRect();
        return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
      };
      const shown = slots.filter(({ node }) => !node.hidden), near = shown.map(slot => ({ ...slot, away: far(slot.node) })).sort((a, b) => a.away - b.away)[0];
      return near.away <= BESIDE ? near : shown.find(({ node, place: [team] }) => node.dataset.free && !far($(NAMES[team])));
    }

    function drag(e) {
      if (!held || e.pointerId !== held.id) return;
      if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < STRAY) return;
      held.moved = dragged = true;
      const over = under(e.clientX, e.clientY);
      for (const { node } of slots) node.dataset.over = String(node === over?.node);
      held.node.dataset.held = 'true';
      root.dataset.dragging = 'true';
      // Over a team he already wears its colors.
      paint(ghost, held.man, over ? over.place[0] : held.from?.[0] ?? 0);
      ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      ghost.hidden = false;
    }

    function drop(e, over) {
      if (!held || e.pointerId !== held.id) return;
      const { man, from, node, moved } = held;
      held = undefined;
      ghost.hidden = true;
      node.dataset.held = root.dataset.dragging = 'false';
      for (const slot of slots) slot.node.dataset.over = 'false';
      if (!moved) return;
      if (over) put(man, over.place, from);
      // Dragged out of his team and let go elsewhere, he is out of it.
      else if (from && e.type === 'pointerup') {
        chosen.take(from);
        changed();
      }
    }

    /** Lets `node` be dragged: `who()` is who is on it now and the place he comes from, if any. */
    function grip(node, who, tapped) {
      node.addEventListener('pointerdown', e => {
        const { man, from } = who();
        if (held || e.button) return;
        dragged = false;
        if (!man) return;
        held = { man, from, node, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        node.setPointerCapture(e.pointerId);
      });
      node.addEventListener('pointermove', drag);
      node.addEventListener('pointerup', e => drop(e, held?.moved ? under(e.clientX, e.clientY) : undefined));
      node.addEventListener('pointercancel', e => drop(e));
      // A key press is a click too, but has no pointer: `detail` is 0.
      node.addEventListener('click', e => { if (!dragged || !e.detail) tapped(); });
    }

    for (const [i, card] of cards.entries()) {
      const man = everyone[i], [figure, name, arms] = card.children;
      paint(figure, man, 0);
      name.textContent = men[man].names[0];
      arms.textContent = men[man].arms;
      grip(card, () => ({ man }), () => tap(man));
    }
    grip(custom, () => ({ man: 'custom' }), () => tap('custom'));
    for (const { node, place } of slots) grip(node, () => ({ man: chosen.at(place), from: place }), () => {
      if (chosen.at(place)) chosen.take(place);
      else aim = aim === place[0] ? undefined : place[0];
      changed();
    });

    const close = () => {
      root.hidden = true;
      $('page').inert = false;
    };
    $('fight').addEventListener('click', () => {
      close();
      fight(chosen.sides);
    });
    $('surprise').addEventListener('click', () => {
      close();
      surprise(sizes());
    });
    $('back').addEventListener('click', close);

    return {
      get saved() { return editor.saved; },
      get open() { return !root.hidden; },
      /** Lays the picker over the page. With `back`, it can be closed again without a new bout. */
      show(back) {
        $('back').hidden = !back;
        $('page').inert = true;
        root.hidden = false;
        aim = undefined;
        changed();
      }
    };
  }

  window.HadesShowcasePicker = { teams, picker };
})();
