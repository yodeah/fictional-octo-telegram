// Whose man is whose in the showcase: his life as an arc on the sand before his feet, and his name under it. Both lie on the
// floor, so whoever stands there covers them, and they never cover anybody. The game hangs bars over the heads instead,
// where the man in front carries his across the face of the one behind.
(function () {
  const K = .64, INK = '#120a10', EMPTY = '#3a1620', COLORS = ['#ff5c50', '#52b4ff'];
  // The arc in units of the floor, and from where to where it goes: a little less than the half that is turned to us.
  const ROUND = .98, FROM = Math.PI * .93, TO = Math.PI * .07;
  // What must be readable on a phone, in css pixels.
  const THICK = 4, LETTERS = 11;
  const FADE = 2.5;

  /** `men` are the line-up in the duel's order: { name, team }. `duel` is asked for anew each time. */
  function mark(duelOf) {
    // What the arc still shows of a life just lost, so that a hit is seen to cost something.
    let duel, lag = [], seen = [], last;

    function arc(ctx, f, share, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y * K, ROUND, ROUND * K, 0, FROM, FROM + (TO - FROM) * share, true);
      ctx.stroke();
    }

    /** For the renderer's stage: sorted behind everybody. */
    return {
      depth: -99, x0: 0, x1: 0, tall: false,
      draw(ctx, view) {
        const now = duelOf(), px = 1 / view.scale, dt = Math.max(0, Math.min(.05, view.clock - (last ?? view.clock)));
        last = view.clock;
        if (now !== duel) {
          duel = now;
          lag = duel.fighters.map(() => 1);
          seen = duel.fighters.map(() => 1);
        }
        const thick = Math.max(THICK * px, .1), high = Math.max(LETTERS * px, .3), named = [];
        ctx.lineCap = 'butt';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round';
        ctx.font = `700 ${high}px "Trebuchet MS", "Avenir Next", sans-serif`;
        // From the front to the back: where two names would cross, the nearer one stays.
        for (const f of [...duel.fighters].sort((a, b) => b.y - a.y)) {
          const life = Math.max(0, f.hp / f.maxHP), i = f.index;
          lag[i] = Math.max(life, lag[i] - dt * .45);
          seen[i] = f.dead ? Math.max(0, seen[i] - dt * FADE) : 1;
          if (!seen[i]) continue;
          ctx.globalAlpha = seen[i];
          arc(ctx, f, 1, thick + 3 * px, INK);
          arc(ctx, f, 1, thick, EMPTY);
          arc(ctx, f, lag[i], thick, '#fff0d8');
          arc(ctx, f, life, thick, COLORS[f.team]);
          const half = f.name.length * high * .3, y = (f.y + ROUND) * K + thick + high;
          if (named.some(o => Math.abs(o.x - f.x) < o.half + half && Math.abs(o.y - y) < high)) continue;
          named.push({ x: f.x, y, half });
          ctx.strokeStyle = INK;
          ctx.lineWidth = high * .28;
          ctx.strokeText(f.name, f.x, y);
          ctx.fillStyle = '#fff';
          ctx.fillText(f.name, f.x, y);
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  window.HadesShowcaseFeet = { mark };
})();
