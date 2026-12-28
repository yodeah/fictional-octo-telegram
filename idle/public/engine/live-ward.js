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
  // Where his arms end he leans after the blow, the shoulders by so much at a time.
  const LEANS = .25;

  const less = (a, b) => a.map((v, i) => v - b[i]), plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), size = a => Math.hypot(...a);

  /** How much of the way `on` both hands can go from where they `were` before an arm is straight. */
  function reachable(model, m, arms, were, on) {
    const { spotOf } = model.limbs;
    let far = on;
    for (let i = 0; i < 6; i++) for (const [arm, [upper, lower, hand]] of arms.entries()) {
      const S = carried(m, upper, spotOf(upper)), E = carried(m, lower, spotOf(lower)), W = carried(m, lower, spotOf(hand));
      const most = (size(less(E, S)) + size(less(W, E))) * STRAIGHT, span = less(plus(were[arm], far), S), long = size(span);
      if (long > most) far = less(plus(S, span, most / long), were[arm]);
    }
    return far;
  }

  /** Changes a pose so that the sword goes `on` (ahead, to the left, up); `give` is how far it was driven back along `way`, `age` seconds ago. */
  function cross(model, m, { on, give = 0, way = STILL, age = -1, hands = 2 }) {
    // Whoever holds it in one hand has it in the right.
    const arms = ARMS.slice(-hands), back = give * swing(age, SPRING), all = plus(on, way, back), { spotOf } = model.limbs;
    lean(model, m, give, age);
    // The trunk may lean, but the sword stays as it is in his hands.
    const were = arms.map(([, lower, hand]) => carried(m, lower, spotOf(hand))), held = [...arms.map(([, , hand]) => hand), model.hands[0]].map(bone => [bone, m.slice(bone * 12, bone * 12 + 12)]);
    for (let i = 0; i < 2; i++) {
      const [ahead, aside] = less(all, reachable(model, m, arms, were, all)), share = Math.min(1, LEANS / Math.max(1e-6, Math.hypot(ahead, aside)));
      bend(model, m, ahead * share, aside * share);
    }
    const go = reachable(model, m, arms, were, all);
    for (const [arm, [upper, lower, hand]] of arms.entries()) follow(m, [upper, lower], [upper, lower, hand].map(spotOf), plus(were[arm], go));
    for (const [bone, now] of held) {
      m.set(now, bone * 12);
      move(m, bone, NONE, STILL, go);
    }
    return m;
  }

  window.HadesLiveWard = { cross };
})();
