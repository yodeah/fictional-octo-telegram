// The showcase's team picker: one or two a side, put together by dragging the fighters into the two teams, or by tapping
// them. `teams` only knows who stands where; `picker` is what is seen of it. What happens then is up to showcase.js.
(function () {
  const { men } = window.HadesShowcaseLineup;
  const everyone = Object.keys(men), TEAMS = [0, 1], NAMES = ['red', 'blue'];
  // How far a finger may stray and still tap, and how far beside a place he may be let go, in pixels.
  const STRAY = 7, BESIDE = 26;

  /** Two teams with `size` places each. A place is [team, number]; nobody stands twice in the same team. */
  function teams(size = 2) {
    let places = TEAMS.map(() => Array(size).fill(null));
    const twice = side => side.some((man, i) => man && side.indexOf(man) !== i);
    return {
      get size() { return places[0].length; },
      /** Who stands there, or null. */
      at: ([team, i]) => places[team][i],
      get full() { return places.flat().every(Boolean); },
      /** The teams as the line-up wants them. */
      get sides() { return places.map(side => [...side]); },
      /** Puts him there. Whoever stood there goes where he came `from`, if he came from a place. Says whether he may. */
      put(man, [team, i], from) {
        const twin = places[team].indexOf(man), old = from ?? (twin < 0 ? undefined : [team, twin]), next = places.map(side => [...side]);
        if (old) next[old[0]][old[1]] = next[team][i];
        next[team][i] = man;
        if (next.some(twice)) return false;
        places = next;
        return true;
      },
      take([team, i]) { places[team][i] = null; },
      /** The place he gets when he is tapped: the first free one in a team he isn't in yet. */
      freeFor: man => TEAMS.flatMap(team => places[team].map((_, i) => [team, i])).find(([team, i]) => !places[team][i] && !places[team].includes(man)),
      resize(many) { places = places.map(side => Array.from({ length: many }, (_, i) => side[i] ?? null)); }
    };
  }

  /** The picker on the page. `fight(sides)` and `surprise(size)` are called when it is left, `ready(sides)` whenever the teams are full. */
  function picker({ fight, surprise, ready }) {
    const $ = id => document.getElementById(id), root = $('picker'), ghost = $('ghost');
    const slots = TEAMS.flatMap(team => [...$(NAMES[team]).children].map((node, i) => ({ node, place: [team, i] }))), cards = [...$('pool').children];
    const chosen = teams();
    // Who is held: { man, from, node, id, x, y, moved }. `dragged` keeps the click that ends a drag from counting as a tap.
    let held, dragged = false, turns = 0;

    // The second name is for a fighter who meets his own like, as in the line-up.
    const nameOf = (man, team) => men[man].names[team && chosen.sides[0].includes(man) ? 1 : 0];
    const paint = (node, man, team) => { node.style.backgroundPosition = `${everyone.indexOf(man) * 100 / (everyone.length - 1)}% ${team * 100}%`; };
    // Two names for the same movement: a change of name starts it anew.
    const play = (node, movement) => { node.dataset[movement] = ++turns % 2 ? 'odd' : 'even'; };
    const say = text => { $('hint').textContent = text; };

    function show() {
      for (const { node, place } of slots) {
        const [team, i] = place, man = i < chosen.size ? chosen.at(place) : null, [figure, name] = node.children;
        node.hidden = i >= chosen.size;
        node.disabled = !man;
        figure.hidden = !man;
        if (man) paint(figure, man, team);
        name.textContent = man ? nameOf(man, team) : 'Drop here';
        node.setAttribute('aria-label', man ? `Take ${nameOf(man, team)} out of the ${NAMES[team]} team` : `Free place in the ${NAMES[team]} team`);
      }
      for (const [i, card] of cards.entries()) TEAMS.forEach(team => { card.dataset[NAMES[team]] = String(chosen.sides[team].includes(everyone[i])); });
      for (const many of [1, 2]) $(`size${many}`).setAttribute('aria-pressed', String(many === chosen.size));
      root.dataset.size = chosen.size;
      root.dataset.full = String(chosen.full);
      $('fight').disabled = !chosen.full;
    }

    function changed() {
      show();
      say(chosen.full ? 'Ready. Let them fight!' : 'Drag a fighter into a team, or tap one.');
      if (chosen.full) ready(chosen.sides);
    }

    function put(man, place, from) {
      if (!chosen.put(man, place, from)) {
        say(`${men[man].names[0]} can't stand twice in one team.`);
        play($('hint'), 'shake');
        return;
      }
      play(slots.find(({ place: [team, i] }) => team === place[0] && i === place[1]).node, 'landed');
      changed();
    }

    function tap(man) {
      const place = chosen.freeFor(man);
      if (place) return put(man, place);
      say(chosen.full ? 'Both teams are full. Drag onto a fighter to swap.' : `${men[man].names[0]} is already in that team.`);
      play($('hint'), 'shake');
    }

    // The place under the finger, or the nearest one it only just misses.
    function under(x, y) {
      const far = ({ node }) => {
        const { left, top, right, bottom } = node.getBoundingClientRect();
        return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
      };
      const near = slots.filter(({ place }) => place[1] < chosen.size).map(slot => ({ ...slot, away: far(slot) })).sort((a, b) => a.away - b.away)[0];
      return near.away <= BESIDE ? near : undefined;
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
        if (held || e.button || !man) return;
        dragged = false;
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
    for (const { node, place } of slots) grip(node, () => ({ man: chosen.at(place), from: place }), () => {
      chosen.take(place);
      changed();
    });
    for (const many of [1, 2]) $(`size${many}`).addEventListener('click', () => {
      chosen.resize(many);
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
      surprise(chosen.size);
    });
    $('back').addEventListener('click', close);

    return {
      get open() { return !root.hidden; },
      /** Lays the picker over the page. With `back`, it can be closed again without a new bout. */
      show(back) {
        $('back').hidden = !back;
        $('page').inert = true;
        root.hidden = false;
        changed();
      }
    };
  }

  window.HadesShowcasePicker = { teams, picker };
})();
