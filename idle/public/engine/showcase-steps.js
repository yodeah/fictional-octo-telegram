// The feet of whoever fights without a shield in the showcase: at which distance he keeps a man whose weapon is shorter, when he steps back or aside from a
// blow, and how a move that takes him somewhere really takes him there (docs/sword-handling.md). Only this page knows of it. A fighter joins with a
// line in `men` and the clips it speaks of. The bout (showcase-bout.js), the attacks (showcase-attacks.js) and the moves (showcase-moves.js) ask here.
(function () {
  const { constrain, clamp, dist, unit } = window.HadesSimCore, { wardable } = window.HadesShowcaseWard;
  const STEP = 1 / 60, G = 1 - Math.exp(-10 * STEP);

  // back, side   how often he steps back from a blow no blade can turn off or that is heavy, and aside from a thrust or a blow from above
  // light        the same for a step back from one he could as well ward
  // tardy        how often he sees it too late to be gone in time
  // breath       what a step costs him, and what he must have
  // gives        how fast he gives ground to keep his distance, in units a second
  // bides        how long he waits behind his guard after a blow of his own, from and to, in seconds: a man who watches wards more
  const men = {
    knight: { back: .4, side: .24, light: .14, tardy: .15, breath: 7, gives: 2.1, bides: [.1, .45] }
  };
  // How long before the blow lands he starts, and how long before it if he is late: `contact` of the clips, and what is left of them for a man who is not gone.
  const SOON = .28, LATE = .12;
  // A blow goes where he stood. It still has him if he is no farther from there than this; wider than that a thrust or a blow from above does not reach, `NARROW`
  // to either side, nor the head of a hammer, `HEAD`.
  const GONE = .42, NARROW = .22, HEAD = .32;
  // How much room there has to be where he lands: to whoever stands there, and to the wall.
  const ELBOWS = 1.25, WALL = .5;
  // Past this share of the way to the wall he goes round instead of back.
  const EDGE = .72;
  // How much farther than the other can begin a blow he stays, how much nearer than his own he has to be, and how long whoever is held off so waits before he comes on.
  const BEYOND = .10, WITHIN = .04, WAITS = [.9, 2.3];
  // How far a blow may begin outside its reach: a body's share (`tryAlt` and `decide` in sim-decisions.js).
  const BODY = .46 * .3;

  /** How far one round of a guarded step takes him, ahead and to his right (`STRIDES` in tools/gladiator/knight-moves.cjs). */
  const STRIDES = { walk: 1.05, 'walk:side': .90 };
  // Where in such a round his feet are as they are at rest, and the one that goes first is in the air: ahead or to his right, and the other way.
  const STARTS = [.24, .74];

  /** The distance a fighter keeps from another, if there is one at which he reaches him and is not reached. `reaches` is how far each can be to begin anything. */
  function band(own, other, reaches) {
    const farthest = ({ reach, radius = 0, alt }) => Math.max(reach + radius, alt.reach ?? 0) + BODY, keeps = farthest(reaches[other]) + BEYOND;
    return men[own] && keeps <= farthest(reaches[own]) - WITHIN ? keeps : undefined;
  }

  /** Those of one bout who use their feet like that. */
  function feet(duel, { dice, fighterOf, lineOf, foesOf, reaches, free }) {
    const stepped = [], held = [], struck = [], own = f => men[fighterOf(f)];

    // Whether a step that ends there ends on free sand.
    function clear(f, x, y) {
      if (constrain(duel.arena, { x, y, size: 1 }, .46 + WALL)) return false;
      return duel.fighters.every(o => o === f || o.dead || Math.hypot(o.x - x, o.y - y) > ELBOWS || Math.hypot(o.x - x, o.y - y) > dist(f, o) + .1);
    }

    /** Whoever is about to be hit may step out of the way instead. It is a matter of where he is when the blow lands: he is not protected. Answers with what he is seen doing. */
    function dodge(by, rival) {
      const { action: a } = by, line = own(rival);
      if (!line || a.eyed || a.room === null) return;
      const blow = lineOf(by), left = a.windup - a.t;
      // From what goes out on every side one step does not take him away.
      if (left > SOON + STEP / 2 || blow.around) return;
      if (!a.step) {
        const heavy = blow.heavy || !wardable(blow), aside = a.shape !== 'slam' && (blow.kind === 'point' || blow.guard === 'high');
        // Never twice in a row, and only on free feet.
        if (stepped[rival.index] || !free(rival, by, line.breath)) return left < LATE ? void (a.eyed = true) : undefined;
        const roll = dice(), way = roll < (aside ? line.side : 0) ? 'side' : roll < (aside ? line.side : 0) + (heavy ? line.back : line.light) ? 'back' : undefined;
        a.eyed = !way;
        if (!way) return;
        const [x, y] = unit(rival.x - by.x, rival.y - by.y), spots = { back: [x * .80, y * .80], side: [-y * .84 + x * .06, x * .84 + y * .06] };
        if (!clear(rival, rival.x + spots[way][0], rival.y + spots[way][1])) return void (a.eyed = true);
        a.step = { way, from: dice() < line.tardy ? LATE : left };
      }
      if (left > a.step.from + STEP / 2) return;
      a.eyed = true;
      // Meanwhile he may have other things to do.
      if (!free(rival, by, line.breath)) return;
      // The mark is where he stands now, and there it stays, as far off as it will be once the other has sprung as near as he means to.
      const now = dist(by, rival), away = now - clamp(now - a.room, 0, a.leap ?? 0);
      Object.assign(a, { fate: 'slipped', at: { x: rival.x, y: rival.y, angle: Math.atan2(rival.y - by.y, rival.x - by.x) } });
      if (a.shape === 'slam') Object.assign(a, { reach: away, radius: HEAD });
      else Object.assign(a, { reach: away - .46 + GONE, spread: a.step.way === 'side' ? NARROW : a.spread });
      stepped[rival.index] = true;
      rival.action = null;
      rival.energy -= line.breath;
      rival.readyAt = Math.max(rival.readyAt, duel.time + left + .06);
      return { who: rival.index, how: a.step.way, at: duel.time + SOON, by: by.index };
    }

    /** A blow that was aimed at somewhere stays aimed there, though the game would turn its owner after his man. */
    function aim(by) {
      const { action: a } = by;
      if (a?.at && a.t <= a.windup + a.active) by.facing = a.angle = a.at.angle;
    }

    /** Whether this is the step in which a blow of his goes past whoever has stepped out of its way. */
    function passed({ action: a }) {
      if (a?.fate !== 'slipped' || a.passed || a.t < a.windup + a.active || a.struck?.has(a.rival)) return false;
      return a.passed = true;
    }

    /** Whether there is sand behind him to give so much ground on. */
    function back(f, o, far) {
      const [x, y] = unit(f.x - o.x, f.y - o.y);
      return clear(f, f.x + x * far, f.y + y * far);
    }

    /** He has done something else than step out of the way. */
    const rests = f => { stepped[f.index] = false; };

    // Sets how fast a man goes away from another after the game's own share of this step, which is towards him.
    function radial(f, o, out) {
      const [x, y] = unit(f.x - o.x, f.y - o.y), now = f.vx * x + f.vy * y, own = reaches[fighterOf(f)].reach, wants = dist(f, o) > own * .78 ? -f.kit.speed * .91 : 0, need = (out - G * wants) / (1 - G);
      if (now >= need) return;
      f.vx += x * (need - now);
      f.vy += y * (need - now);
    }

    /** Before the game's step: he keeps the other off, who waits for his moment and then comes through. `bold` says who does, `busy` who has his feet set. */
    function hold({ bold, busy }) {
      for (const f of duel.fighters) {
        const line = own(f), o = line && !f.dead && foesOf(f).sort((p, q) => dist(f, p) - dist(f, q))[0], keeps = o && band(fighterOf(f), fighterOf(o), reaches);
        if (!keeps) continue;
        const gap = dist(f, o), short = keeps - gap;
        if (!busy(f)) {
          const edge = Math.hypot(f.x / duel.arena.a, f.y / duel.arena.b);
          if (edge > EDGE && short > 0) {
            // Round him, on the side where there is more sand.
            const [x, y] = unit(f.x - o.x, f.y - o.y), side = -(-y * f.x + x * f.y) >= 0 ? 1 : -1;
            f.vx += (-y * side * line.gives - f.vx) * .3;
            f.vy += (x * side * line.gives - f.vy) * .3;
          } else radial(f, o, clamp(short * 4, -f.kit.speed, line.gives));
        }
        if (busy(o) || bold(o) || o.target && o.target !== f) continue;
        // The other man does not walk into the point, but neither does he stand before it for ever.
        if (short > -.35) held[o.index] ??= duel.time + WAITS[0] + dice() * (WAITS[1] - WAITS[0]);
        radial(o, f, clamp(short, -Math.max(0, gap - keeps) * 5, .9));
      }
    }

    /** After a blow of his own he takes his guard again and waits for the other's. */
    function bides(f) {
      const line = own(f), was = struck[f.index];
      struck[f.index] = !!f.action;
      if (line && was && !f.action) f.readyAt = Math.max(f.readyAt, duel.time + line.bides[0] + dice() * (line.bides[1] - line.bides[0]));
    }

    /** Whether whoever is held off has waited long enough. Once. */
    function comes(f) {
      if (!(held[f.index] < duel.time)) return false;
      held[f.index] = undefined;
      return true;
    }

    return { dodge, aim, passed, back, rests, bides, hold, comes };
  }

  /** How far a clip has taken him by then, ahead and to his right, or nothing if it leaves him where he is. */
  function gone({ times, travel } = {}, time) {
    if (!travel) return;
    const i = Math.max(0, times.findLastIndex(t => t <= time)), next = Math.min(times.length - 1, i + 1), part = next > i ? clamp((time - times[i]) / (times[next] - times[i]), 0, 1) : 0;
    return travel[i].map((v, k) => v + (travel[next][k] - v) * part);
  }

  /** Takes everyone along whose move goes somewhere. `moment` says of each what he is at: [clip, time, way he faces, key], of which the key is another for every move. */
  function carrier(duel, cast, moment) {
    const under = [];
    return function carry() {
      for (const f of duel.fighters) {
        const [name, time, angle, key] = moment(f.index) ?? [], at = name && gone(cast[f.index].blows[name], time);
        if (!at) { under[f.index] = undefined; continue; }
        const last = under[f.index]?.key === key ? under[f.index] : { at: [0, 0], angle }, ahead = at[0] - last.at[0], right = at[1] - last.at[1], cos = Math.cos(last.angle), sin = Math.sin(last.angle);
        f.x += ahead * cos - right * sin;
        f.y += ahead * sin + right * cos;
        constrain(duel.arena, f);
        under[f.index] = { key, at, angle: last.angle };
      }
    };
  }

  window.HadesShowcaseSteps = { men, SOON, STRIDES, STARTS, band, feet, gone, carrier };
})();
