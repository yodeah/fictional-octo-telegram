// Fights the Gloam's practice bouts off the page, so a tap never waits for one. The page first names the
// sim's scripts, in load order, and then sends one bout at a time (src/adapters/trials.ts).
(function (root) {
  root.onmessage = ({ data }) => {
    if (data.scripts) {
      root.importScripts(...data.scripts);
      return;
    }
    const { id, slots, seed, map, step, limit } = data;
    const duel = root.HadesSim.createBattle(slots, seed, map);
    while (duel.winner === null && duel.time < limit) {
      root.HadesSim.step(duel, step);
      duel.events.length = 0;
    }
    root.postMessage({ id, winner: duel.winner });
  };
})(self);
