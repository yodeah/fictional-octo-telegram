// Life bars, name cards and the room they need round the name panels.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const { clamp, camera, shown, sx, sy, ink, moves, headroom, isBoss, emerged } = D;

  // Lay out bars first, then move callouts above occupied rectangles in camera space.
  function labelLayout() {
    const { a, e, f } = S.ctx.getTransform();
    const left = (4 * S.dpr - e) / a, right = ((S.width - 4) * S.dpr - e) / a;
    const top = (4 * S.dpr - f) / a;
    const used = [];
    const place = (cx, y, w, h) => {
      const x = clamp(cx, left + w / 2, right - w / 2);
      for (;;) {
        const overlap = used.find(b => Math.abs(b.x - x) < (w + b.w) / 2 && y < b.y + b.h && y + h > b.y);
        if (!overlap) break;
        y = overlap.y - h - 1;
      }
      if (y < top) return null;
      used.push({ x, y, w, h });
      return { x, y };
    };
    return Object.assign(place, { left, right, top, keep: box => used.push(box) });
  }

  // The name panels lie over the arena on a wide screen. Returns them in camera space, with the soft
  // edge of their plates.
  function namePanels() {
    const cards = S.canvas.closest?.('.fight-stage, .fight')?.querySelectorAll('.hud, .fight-side') ?? [];
    if (!cards.length) return [];
    const { a, e, f } = S.ctx.getTransform();
    const own = S.canvas.getBoundingClientRect(), edge = 8;
    return [...cards].map(card => card.getBoundingClientRect()).map(r => ({
      left: ((r.left - own.left - edge) * S.dpr - e) / a, right: ((r.right - own.left + edge) * S.dpr - e) / a,
      top: ((r.top - own.top - edge) * S.dpr - f) / a, bottom: ((r.bottom - own.top + edge) * S.dpr - f) / a
    }));
  }

  // The lowest edge among the panels a box would sit behind, or null if it is clear of them all.
  const behind = (panels, x, y, w, h) => panels.reduce((low, p) =>
    x + w / 2 > p.left && x - w / 2 < p.right && y < p.bottom && y + h > p.top ? Math.max(low ?? p.bottom, p.bottom) : low, null);

  // The bars of a bout between fighters. Each hangs just above its own fighter's painted head, with
  // a notch pointing down at it. Bars that would cover each other move only as far as it takes, and
  // every correction is eased so none of them jumps.
  const bars = new Map();
  const BAR = 1.2;     // width, narrow enough that fighters side by side don't collide
  const CLEAR = .62;   // from the middle of the head to the bar's notch, over helmet and crest

  function fighterBars(duel, dt, place, panels) {
    // The smallest sizes are in screen pixels, so a zoomed-in phone doesn't get chunky bars.
    const px = 1 / camera.zoom, edge = Math.min(2, Math.max(px, S.unit * .04));
    const w = S.unit * BAR, h = Math.max(5 * px, S.unit * .11), notch = Math.max(4 * px, S.unit * .11);
    const pips = Math.max(3 * px, S.unit * .065), gap = Math.max(px, S.unit * .03);
    const wide = w + edge * 2 + px * 2, tall = pips + gap + h + edge * 2 + notch;
    const share = rate => 1 - Math.exp(-dt * rate);
    const list = [];
    for (const f of duel.fighters) {
      if (f.dead) { bars.delete(f.index); continue; }
      const head = shown[f.index]?.head ?? [0, -2.2];
      let bar = bars.get(f.index);
      const fresh = !bar;
      if (fresh) bars.set(f.index, bar = { hx: head[0], hy: head[1], ox: 0, oy: 0, alpha: 1, lifted: false, hidden: false });
      bar.hx += (head[0] - bar.hx) * share(8);
      bar.hy += (head[1] - bar.hy) * share(10);
      // Sideways the bar follows only part of the head's lean, so turning round doesn't swing it.
      const ax = sx(f.x) + bar.hx * S.unit * .6, ay = sy(f.y) + (bar.hy - CLEAR) * S.unit - tall;
      const x = clamp(ax, place.left + wide / 2, place.right - wide / 2);
      let y = Math.max(ay, place.top);
      // Under a panel the bar slides down clear of it, as far as its owner's chest; a fighter deeper
      // behind one has no bar. It starts down a little before it reaches the panel's side, so it
      // never jumps.
      const reach = S.unit * .7, low = behind(panels, x, y, wide + reach * 2, tall);
      const near = low === null ? 0 : Math.max(0, ...panels.filter(p => y < p.bottom && y + tall > p.top)
        .map(p => clamp(Math.min(x + wide / 2 + reach - p.left, p.right - x + wide / 2 + reach) / reach, 0, 1)));
      const under = behind(panels, x, y, wide, tall);
      bar.hidden = under !== null && under - ay > S.unit * (bar.hidden ? 1.6 : 1.8);
      if (low !== null && !bar.hidden && low - ay <= S.unit * 1.8) y += (low + 1 - y) * near;
      list.push({ f, bar, fresh, ax, ay, x, y });
    }
    // Nearest the camera first: it keeps its place, and one further back makes way upward. A bar that
    // was lifted counts as further back, so two level fighters don't trade places.
    const rank = item => item.y - (item.bar.lifted ? S.unit * .5 : 0);
    list.sort((a, b) => rank(b) - rank(a));
    const placed = [];
    for (const item of list) {
      item.bar.lifted = false;
      if (item.bar.hidden) continue;
      // Only this bar moves, until it is clear of every bar already placed.
      const room = wide + S.unit * .1;
      for (let pass = 0; pass < 6; pass++) {
        const other = placed.find(p => Math.abs(item.x - p.x) < room - .5 && Math.abs(item.y - p.y) < tall);
        if (!other) break;
        const overX = room - Math.abs(item.x - other.x);
        // Barely touching side by side, it steps aside; otherwise it goes over the other.
        if (overX < S.unit * .35 && pass < 2) item.x += item.x < other.x ? -overX : overX;
        else {
          const up = other.y - tall - 1;
          // With no room above, it goes under instead.
          item.y = up < place.top || behind(panels, item.x, up, wide, tall) !== null ? other.y + tall + 1 : up;
          item.bar.lifted = true;
        }
      }
      placed.push(item);
    }
    for (const item of list) {
      const { bar, fresh, ax, ay, x, y } = item;
      // A bar fading out stays put; one coming back starts in its place.
      const ease = fresh || !bar.alpha ? 1 : bar.hidden ? 0 : share(20);
      bar.ox += (x - ax - bar.ox) * ease;
      bar.oy += (y - ay - bar.oy) * ease;
      bar.alpha = fresh ? Number(!bar.hidden) : clamp(bar.alpha + (bar.hidden ? -dt : dt) * 8, 0, 1);
      bar.x = ax + bar.ox;
      bar.y = ay + bar.oy;
      // Damage numbers and callouts move out of its way.
      bar.box = { x: bar.x, y: bar.y, w: wide, h: tall };
      if (bar.alpha) place.keep(bar.box);
    }
    // A bar lifted off its head keeps a thread down to it, under all the bars.
    for (const { f, bar, ax, ay } of list) {
      const lift = (ay - bar.y) / S.unit;
      if (!bar.alpha || lift < .2) continue;
      S.ctx.globalAlpha = bar.alpha * clamp((lift - .2) * 8, 0, 1);
      for (const [width, color] of [[edge * 2, ink], [edge, f.team ? '#52b4ff' : '#ff5c50']]) {
        S.ctx.strokeStyle = color;
        S.ctx.lineWidth = width;
        S.ctx.beginPath();
        S.ctx.moveTo(bar.x, bar.y + tall - 2);
        S.ctx.lineTo(ax, ay + tall);
        S.ctx.stroke();
      }
    }
    for (const { f, bar } of list) {
      if (!bar.alpha) continue;
      const top = bar.y + pips + gap + edge, mid = bar.x;
      S.ctx.globalAlpha = bar.alpha;
      S.ctx.fillStyle = ink;
      S.ctx.fillRect(mid - w / 2 - edge, top - edge, w + edge * 2, h + edge * 2);
      S.ctx.fillStyle = '#3a1620';
      S.ctx.fillRect(mid - w / 2, top, w, h);
      S.ctx.fillStyle = f.team ? '#52b4ff' : '#ff5c50';
      S.ctx.fillRect(mid - w / 2, top, w * f.hp / f.maxHP, h);
      // The notch points from the bar to the head under it.
      S.ctx.beginPath();
      S.ctx.moveTo(mid - notch, top + h + edge);
      S.ctx.lineTo(mid + notch, top + h + edge);
      S.ctx.lineTo(mid, top + h + edge + notch);
      S.ctx.closePath();
      S.ctx.strokeStyle = ink;
      S.ctx.lineWidth = edge;
      S.ctx.stroke();
      S.ctx.fill();
      escapePips(f, mid - w / 2, bar.y, pips);
    }
    S.ctx.globalAlpha = 1;
  }

  // Escape charges, as pips.
  function escapePips(f, x, y, tall) {
    for (let i = 0; i < moves[f.move].charges; i++) {
      S.ctx.fillStyle = i < f.charges ? '#d9fff1' : '#1d3b3c';
      S.ctx.fillRect(x + i * S.unit * .3, y, S.unit * .22, tall);
    }
  }

  // A pack champion's bar. bare leaves the life bar out: there is a fixed one above the arena.
  function labelFighter(f, place, bare) {
    if (f.dead) return;
    const w = S.unit * 1.5, h = Math.max(4, S.unit * .12);
    const pos = place(sx(f.x), sy(f.y, headroom(f)), w + 6, h + 8 + Math.max(3, S.unit * .07));
    if (!pos) return;
    const { x, y } = pos;
    if (!bare) {
      S.ctx.fillStyle = ink;
      S.ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
      S.ctx.fillStyle = '#3a1620';
      S.ctx.fillRect(x - w / 2, y, w, h);
      S.ctx.fillStyle = f.team ? '#52b4ff' : '#ff5c50';
      S.ctx.fillRect(x - w / 2, y, w * f.hp / f.maxHP, h);
    }
    escapePips(f, x - w / 2, y + h + 4, Math.max(3, S.unit * .07));
  }

  // A creature's thin life bar, close over its head and only once it is hurt. It never moves to make
  // room, so it stays with its owner.
  function creatureBar(duel, f) {
    if (f.dead || f.hp >= f.maxHP || isBoss(f) || emerged(duel, f) < 1) return;
    const w = S.unit * (.7 + .4 * (f.size ?? 1)), h = Math.max(3, S.unit * .08);
    const x = sx(f.x) - w / 2, y = sy(f.y, headroom(f));
    S.ctx.fillStyle = ink;
    S.ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    S.ctx.fillStyle = f.kit.elite ? '#ffd75e' : '#ff8a4a';
    S.ctx.fillRect(x, y, w * Math.max(0, f.hp) / f.maxHP, h);
  }

  // The boss's wide bar along the bottom of the screen, marked where it changes.
  function bossBar(f) {
    const w = Math.min(S.width - 32, 520), h = 12, x = (S.width - w) / 2, y = S.height - h - 14;
    S.ctx.save();
    S.ctx.fillStyle = 'rgba(5,10,15,.75)';
    S.ctx.fillRect(x - 8, y - 23, w + 16, h + 31);
    S.ctx.font = '800 14px "Trebuchet MS", "Avenir Next", sans-serif';
    S.ctx.textAlign = 'left';
    S.ctx.fillStyle = '#ffd9c8';
    S.ctx.fillText(f.name, x, y - 8);
    S.ctx.textAlign = 'right';
    // The hound's chains are its state; the others show the last change they went through.
    const last = f.kit.monster === 'gate-hound' ? (f.haste ? 'Unchained' : 'Chained') : f.kit.phases?.findLast((_, i) => f.phased?.has(i))?.name;
    if (last) S.ctx.fillText(last, x + w, y - 8);
    S.ctx.fillStyle = '#3a1620';
    S.ctx.fillRect(x, y, w, h);
    const tints = { 'gate-hound': '#b06adf', 'bellows-keeper': '#e07a22', 'pale-warden': '#d8ae52' };
    S.ctx.fillStyle = f.phased?.size > 1 ? '#ff5a3a' : tints[f.kit.monster];
    S.ctx.fillRect(x, y, w * Math.max(0, f.hp) / f.maxHP, h);
    S.ctx.fillStyle = '#ffe9a8';
    for (const mark of f.kit.phases ?? []) S.ctx.fillRect(x + w * mark.below - 1, y - 2, 2, h + 4);
    S.ctx.restore();
  }

  // The boss's name over the darkened arena while it is introduced.
  function nameCard(f, t) {
    const show = clamp(Math.min(t * 5, (1 - t) * 6), 0, 1);
    const size = Math.min(44, S.width / 9), y = S.height * .2;
    S.ctx.save();
    S.ctx.globalAlpha = show;
    S.ctx.fillStyle = 'rgba(5,6,14,.6)';
    S.ctx.fillRect(0, y - size * 1.3, S.width, size * 2.2);
    S.ctx.textAlign = 'center';
    S.ctx.font = `900 ${size}px Georgia, serif`;
    // A long name shrinks to fit a narrow screen.
    const wide = S.ctx.measureText(f.name.toUpperCase()).width;
    if (wide > S.width - 24) S.ctx.font = `900 ${size * (S.width - 24) / wide}px Georgia, serif`;
    S.ctx.fillStyle = '#ffd9a8';
    S.ctx.fillText(f.name.toUpperCase(), S.width / 2, y);
    S.ctx.font = `700 ${Math.max(13, size * .36)}px "Trebuchet MS", sans-serif`;
    S.ctx.fillStyle = '#d9c7ff';
    S.ctx.fillText(f.kit.title ?? '', S.width / 2, y + size * .6);
    S.ctx.restore();
  }

  Object.assign(D, {
    bars, labelLayout, namePanels, creatureBar, labelFighter, fighterBars, behind, bossBar, nameCard
  });
})(this);
