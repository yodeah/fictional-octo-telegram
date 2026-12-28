// How a 3D fighter's sword gets to the blow it wards off, on top of his clip: hands and hilt go the last bit to where the two weapons cross, the arms
// reach after them, and a heavy blow drives all of it back and the trunk a moment later. Bones only; it draws nothing.
(function () {
  const { carried, follow, move, about } = window.HadesLiveLimbs, { swing, lean, bend } = window.HadesLiveWeight;
  // The bones of both arms, as tools/gladiator/live.py numbers them: upper, lower, hand.
  const ARMS = [[12, 13, 14], [19, 20, 21]], STILL = [0, 0, 0], NONE = about([0, 0, 1], 0);
  // The blade is driven back in a blink and springs home slowly, as two hands hold it.
  const SPRING = { fast: 15, damp: 9 };
  // An arm is never quite straight.
  const STRAIGHT = .985;
  // Where his arms end he leans after the blow, the shoulders by so much at most.
  const LEANS = .30;

  const less = (a, b) => a.map((v, i) => v - b[i]), plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), size = a => Math.hypot(...a);

  /** How much of the way `on` both hands can go before an arm is straight. */
  function reachable(model, m, on) {
    const { spotOf } = model.limbs;
    let far = on;
    for (let i = 0; i < 6; i++) for (const [upper, lower, hand] of ARMS) {
      const S = carried(m, upper, spotOf(upper)), E = carried(m, lower, spotOf(lower)), W = carried(m, lower, spotOf(hand));
      const most = (size(less(E, S)) + size(less(W, E))) * STRAIGHT, span = less(plus(W, far), S), long = size(span);
      if (long > most) far = less(plus(S, span, most / long), W);
    }
    return far;
  }

  /** Changes a pose so that the sword goes `on` (ahead, to the left, up); `give` is how far it was driven back along `way`, `age` seconds ago. */
  function cross(model, m, { on, give = 0, way = STILL, age = -1 }) {
    const back = give * swing(age, SPRING);
    lean(model, m, give, age);
    const all = plus(on, way, back), [ahead, aside] = less(all, reachable(model, m, all)), share = Math.min(1, LEANS / Math.max(1e-6, Math.hypot(ahead, aside)));
    const grip = carried(m, model.hands[0], STILL);
    bend(model, m, ahead * share, aside * share);
    // What the trunk has done the hands need not do.
    const go = reachable(model, m, less(all, less(carried(m, model.hands[0], STILL), grip))), { spotOf } = model.limbs;
    for (const [upper, lower, hand] of ARMS) follow(m, [upper, lower], [upper, lower, hand].map(spotOf), plus(carried(m, lower, spotOf(hand)), go));
    for (const bone of [ARMS[0][2], ARMS[1][2], model.hands[0]]) move(m, bone, NONE, STILL, go);
    return m;
  }

  window.HadesLiveWard = { cross };
})();
