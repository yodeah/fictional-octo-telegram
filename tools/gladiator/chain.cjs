// Things that move by themselves: the flail's head on its chain, and a weapon nobody holds any more.
const { STEP, GRAVITY, held, follower } = require('./weights.cjs');

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const size = a => Math.hypot(...a);
const unit = a => a.map(v => v / size(a));

const LINKS = 6, CHAIN = .74, BALL = .15, FINE = 8;

// The chain behind a handle whose end is at `ends[i]`, step by step: weightless links, a heavy ball. `bodies` are upright
// posts it may not pass, his own trunk and whatever he strikes: { at: [x, y], r, low, high } for a step. `settle` is when
// the air and his grip begin to calm it. Returns the chain's points and how hard it drags the hand, in units he gives way.
function swing(ends, { bodies = () => [], settle = Infinity, still = 2 } = {}) {
  const joint = CHAIN / LINKS, dt = STEP / FINE;
  let now = Array.from({ length: LINKS + 1 }, (_, i) => add(ends[0], [0, 0, -joint * i]));
  let was = now.map(p => [...p]);
  const step = (end, i, drag) => {
    for (let n = 1; n <= LINKS; n++) {
      const go = sub(now[n], was[n]).map(v => v * Math.exp(-drag * dt));
      was[n] = now[n];
      now[n] = add(add(now[n], go), [0, 0, -GRAVITY * dt * dt]);
    }
    now[0] = end;
    for (let round = 0; round < 14; round++) {
      for (let n = 1; n <= LINKS; n++) {
        const span = sub(now[n], now[n - 1]), far = size(span);
        // The ball is so much heavier than the links that they come to it.
        const near = n === 1 ? 0 : 1, next = n === LINKS ? .04 : 1, off = (far - joint) / far / (near + next);
        now[n - 1] = add(now[n - 1], span, off * near);
        now[n] = add(now[n], span, -off * next);
      }
      now[0] = end;
    }
    for (let n = 1; n <= LINKS; n++) {
      const r = n === LINKS ? BALL : .03;
      if (now[n][2] < r) {
        // The sand takes most of its speed.
        was[n] = add(now[n], sub(now[n], was[n]).map((v, k) => k === 2 ? -v * .25 : v * .94), -1);
        now[n] = [now[n][0], now[n][1], r];
      }
      for (const { at, r: wide, low = 0, high = 9 } of bodies(i)) {
        const out = [now[n][0] - at[0], now[n][1] - at[1]], far = Math.hypot(...out), least = wide + r;
        if (far < least && now[n][2] > low && now[n][2] < high) now[n] = [at[0] + out[0] / far * least, at[1] + out[1] / far * least, now[n][2]];
      }
    }
  };
  // It hangs still before he moves.
  for (let i = 0; i < still / STEP; i++) for (let n = 0; n < FINE; n++) step(ends[0], 0, 6);
  const track = ends.map((end, i) => {
    const from = ends[Math.max(0, i - 1)], calm = Math.max(0, i * STEP - settle);
    for (let n = 1; n <= FINE; n++) step(add(from, sub(end, from), n / FINE), i, .5 + Math.min(14, calm * 60));
    return now.map(p => [...p]);
  });
  const ball = i => track[Math.max(0, Math.min(track.length - 1, i))][LINKS], soft = follower(.030);
  return track.map((points, i) => {
    // What it takes to turn the ball is what drags at him.
    const pull = add(ball(i - 4), ball(i + 4)).map((v, k) => (v - 2 * ball(i)[k]) / (4 * STEP) ** 2);
    const drag = soft([-pull[0], -pull[1], -pull[2]].map(v => v * held.ball));
    const tug = drag.map(v => v * 5.5e-5), most = Math.max(1, size(tug) / .20);
    return { points, tug: tug.map(v => v / most) };
  });
}

// A weapon let go of with a speed: it drops, turns level, bounces once and lies still.
function falling(from, speed, aim, time) {
  const REST = .07, long = size(aim);
  const land = (speed[2] + Math.sqrt(speed[2] ** 2 + 2 * GRAVITY * Math.max(.01, from[2] - REST))) / GRAVITY;
  const flat = unit([aim[0], aim[1], 0].map((v, i) => v + [.02, .02, 0][i])), t = Math.min(1, time / land);
  const hop = Math.max(0, time - land), skid = .30 * (1 - Math.exp(-hop * 9));
  const bounce = .11 * Math.abs(Math.sin(Math.min(hop / .22, 1) * Math.PI));
  const z = time < land ? from[2] + speed[2] * time - GRAVITY * time * time / 2 : REST + bounce;
  const at = [0, 1].map(k => from[k] + speed[k] * (Math.min(time, land) + skid));
  const lift = Math.asin(Math.max(-1, Math.min(1, aim[2] / long))) * (1 - t * t) + bounce * .8;
  const way = [flat[0] * Math.cos(lift), flat[1] * Math.cos(lift), Math.sin(lift)];
  return { handR: [...at, z], aim: way.map(v => v * long), side: [-flat[1], flat[0], 0] };
}

module.exports = { swing, falling, LINKS, CHAIN, BALL };
