// Keeps the showcase smooth where the machine can't: watches how long each picture takes and says how much of the arena
// to leave out. What is left out at which step is the arena's business (showcase-arena.js).
(function () {
  // All of it, half of what flies about, none of the embers and smoke, without the crowd, slow lava, still lava, a coarser canvas.
  const LAST = 6;
  // The aim is 60 pictures a second; a little less is what a clock that is not quite even measures.
  const SMOOTH = 57, LOOK = 2000, TRY = 800, START = 1000, SETTLE = 400, HIDDEN = 250, CALM = 5;
  // Far below that it takes two steps at once, so that nobody waits long for a smooth fight.
  const FAR = 45;

  /** `forced` holds one step for good. `tell(gap, work)` hears of every picture how many milliseconds after the last one
   * it came and how many of them the page itself worked, and answers whether `step` has changed. */
  function watch(forced = null) {
    const gaps = new Float32Array(600);
    let step = forced ?? 0, count = 0, total = 0, worked = 0, wait = START;
    // Below `enough` pictures a second it is too slow. `trial` is what it was before everything was left out to see
    // whether that helps, and `from` the step it was at.
    let enough = SMOOTH, trial = 0, from = 0, tried = false, calm = 0, climbed = false;

    const clear = () => { count = total = worked = 0; };
    function go(next) {
      step = next;
      calm = 0;
      wait = SETTLE;
      clear();
      return true;
    }

    // Always the same time between two pictures, and most of it idle: the browser may be holding it there, as an iPhone
    // does at 30 in Low Power Mode. A graphics chip at its limit can look the same, so only a trial tells.
    function steady() {
      const usual = total / count;
      let even = 0;
      for (let i = 0; i < count; i++) if (Math.abs(gaps[i] - usual) < 4) even++;
      return even >= count * .85 && worked < total * .5;
    }

    function judge() {
      const fps = count * 1000 / total;
      if (trial) {
        // A browser that holds them back does so to the frame.
        const faster = fps > trial * 1.05 || fps >= SMOOTH;
        // Nothing helped, so that is as fast as pictures come here.
        if (!faster) enough = trial * .85;
        trial = 0;
        return go(faster ? from + 1 : from);
      }
      if (fps >= enough) {
        // Something else may have been in the way. One step up again, once, so that it never goes back and forth.
        if (++calm < CALM || !step || climbed) return false;
        climbed = true;
        return go(step - 1);
      }
      calm = 0;
      if (step === LAST) return false;
      if (tried || !steady()) return go(Math.min(LAST, step + (fps < FAR ? 2 : 1)));
      tried = true;
      trial = fps;
      from = step;
      return go(LAST);
    }

    return {
      get step() { return step; },
      /** What is drawn has changed altogether: it finds its step anew. */
      again() {
        if (forced !== null) return;
        [enough, trial, tried, climbed] = [SMOOTH, 0, false, false];
        go(0);
      },
      tell(gap, work) {
        if (forced !== null) return false;
        // The tab was hidden, or the page was just opened.
        if (gap > HIDDEN) { clear(); return false; }
        if (wait > 0) { wait -= gap; return false; }
        gaps[count++] = gap;
        total += gap;
        worked += work;
        if (total < (trial ? TRY : LOOK) && count < gaps.length) return false;
        const changed = judge();
        clear();
        return changed;
      }
    };
  }

  /** The step an address asks for (?step=3), or null. */
  function asked(text) {
    return /^[0-6]$/.test(text ?? '') ? Number(text) : null;
  }

  window.HadesShowcasePace = { watch, asked };
})();
