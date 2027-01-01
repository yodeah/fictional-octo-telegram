// A fighter of the showcase as a real 3D model (tools/gladiator/live.py): one mesh on bones, and every clip as motion of
// those bones. What is shown is worked out for the very moment asked for, between two poses, instead of picking a picture.
(function () {
  const { limbs: limbsOf, carried } = window.HadesLiveLimbs, folder = new URL('../models/', document.currentScript.src);
  // Numbers for each bone: three rows of a turn and a place.
  const PART = 12, VERTEX = 28;
  const K = .64, Z = .80;
  // The bone half way up his back.
  const TRUNK = 5;

  /** Which two poses of a clip a moment lies between, and how far on it is from the first to the second. */
  function between(clip, at) {
    const { count, loop, times } = clip;
    if (loop) {
      const on = (at % 1 + 1) % 1 * count, i = Math.min(count - 1, Math.floor(on));
      return [i, (i + 1) % count, on - i];
    }
    const i = Math.max(0, times.findLastIndex(t => t <= at)), next = Math.min(count - 1, i + 1);
    return [i, next, next > i ? Math.min(1, Math.max(0, (at - times[i]) / (times[next] - times[i]))) : 0];
  }

  /** A skin supplies its own mesh and bounds, with the original rig's motion and weapon anchors. */
  function decode(head, buffer, rig) {
    if (rig) head = { ...rig, ...head };
    const { vertices, triangles, bones, poses, turns, places, clips, spheres, joints } = head;
    const from = vertices * VERTEX, faces = new Uint16Array(buffer, from, triangles * 3);
    const motion = rig?.motion ?? new Int16Array(buffer, from + triangles * 6, poses * bones * PART), size = bones * PART;
    const scale = Float32Array.from({ length: PART }, (_, i) => (i % 4 === 3 ? places : turns) / 32767);

    const held = new Float32Array(size), own = new Float32Array(PART);
    // The limbs of each pose that has been shown (live-limbs.js).
    const limbs = limbsOf(joints), forms = [], whole = new Float32Array(size);
    function formOf(pose) {
      if (forms[pose]) return forms[pose];
      for (let i = 0; i < size; i++) whole[i] = motion[pose * size + i] * scale[i % PART];
      return forms[pose] = limbs.form(whole);
    }

    /** Every bone at a moment of a clip, written into `out`. */
    function pose(name, at, out) {
      const clip = clips[name], [a, b, t] = between(clip, at), first = (clip.first + a) * size, second = (clip.first + b) * size;
      for (let i = 0; i < size; i++) out[i] = (motion[first + i] * (1 - t) + motion[second + i] * t) * scale[i % PART];
      return t ? limbs.join(out, formOf(clip.first + a), formOf(clip.first + b), t) : out;
    }

    /** One bone at that moment, written to the front of `out`. */
    function bone(name, at, which, out) {
      const clip = clips[name], [a, b, t] = between(clip, at), first = (clip.first + a) * size + which * PART, second = (clip.first + b) * size + which * PART;
      if (t && limbs.has(which)) {
        limbs.join(held, formOf(clip.first + a), formOf(clip.first + b), t, which);
        for (let i = 0; i < PART; i++) out[i] = held[which * PART + i];
      } else for (let i = 0; i < PART; i++) out[i] = (motion[first + i] * (1 - t) + motion[second + i] * t) * scale[i];
      return out;
    }

    /** Where hips and head are at that moment, as `marks` tells it for a picture. */
    function markAt(name, at) {
      const { marks, ...clip } = clips[name], [a, b, t] = between(clip, at);
      return marks[a].map((v, i) => v + (marks[b][i] - v) * t);
    }

    /** Where grip and point of what he holds in a hand are in the pose that a clip has at one of its moments. */
    function heldAt(name, hand, moment) {
      bone(name, moment, head.hands[hand], own);
      return head.edges[hand].map(spot => carried(own, 0, spot));
    }
    /** The same on a round way through the poses, where the bones themselves go straight from one to the next. */
    function swept(name, hand, time) {
      const { times, count } = clips[name], [a, b, t] = between(clips[name], time);
      if (!t) return heldAt(name, hand, time);
      const [first, from, to, last] = [Math.max(0, a - 1), a, b, Math.min(count - 1, b + 1)].map(i => ({ at: times[i], spots: heldAt(name, hand, times[i]) }));
      const span = to.at - from.at, speed = (one, other, s, i) => (other.spots[s][i] - one.spots[s][i]) / (other.at - one.at) * span;
      return from.spots.map((spot, s) => spot.map((v, i) => {
        const end = to.spots[s][i], out = speed(first, to, s, i), into = speed(from, last, s, i);
        return v + t * (out + t * (3 * (end - v) - 2 * out - into + t * (2 * (v - end) + out + into)));
      }));
    }
    /** Where grip and point were over the last `span` seconds, the newest first. Nothing unless it is swung just then. */
    function smear(name, at, hand, span, count) {
      const [now] = between(clips[name], at);
      if (!head.edges[hand] || !clips[name].wakes[now][hand]) return;
      // It begins where the blade is drawn, and is on the round way by its end.
      const blade = heldAt(name, hand, at), round = swept(name, hand, at);
      return Array.from({ length: count }, (_, n) => {
        const back = n / (count - 1);
        return swept(name, hand, Math.max(0, at - span * back)).map((spot, s) => spot.map((v, i) => v + (blade[s][i] - round[s][i]) * (1 - back)));
      });
    }

    /** The part of the screen he covers when turned by `angle`, and the smears behind his blades with him, in arena units
     * from his place: left, top, right, bottom. */
    function box(matrices, angle, paths = []) {
      const cos = Math.cos(angle), sin = Math.sin(angle), out = [Infinity, Infinity, -Infinity, -Infinity];
      const cover = (at, r) => {
        const across = at[0] * cos + at[1] * sin, down = -(at[1] * cos - at[0] * sin) * K - at[2] * Z;
        out[0] = Math.min(out[0], across - r);
        out[1] = Math.min(out[1], down - r);
        out[2] = Math.max(out[2], across + r);
        out[3] = Math.max(out[3], down + r);
      };
      for (let b = 0; b < bones; b++) if (spheres[b][3]) cover(carried(matrices, b, spheres[b]), spheres[b][3]);
      for (const [, point] of paths.flat()) cover(point, .05);
      return out;
    }

    /** The middle of his trunk, which every shadow on him is measured from. */
    const middle = matrices => carried(matrices, TRUNK, spheres[TRUNK].slice(0, 3));

    return { ...head, limbs, mesh: new Uint8Array(buffer, 0, from), faces, motion, size, bytes: buffer.byteLength, pose, bone, markAt, smear, box, middle };
  }

  const packs = new Map(), known = new Map();
  async function read(file) {
    const response = await fetch(new URL(file, folder));
    if (!response.ok) throw new Error(`The model ${file} could not be loaded`);
    return response;
  }
  // Fetched once; what failed is asked for again the next time.
  function once(cache, name, fetched) {
    if (!cache.has(name)) {
      const coming = fetched();
      cache.set(name, coming);
      coming.catch(() => cache.delete(name));
    }
    return cache.get(name);
  }
  /** What is in the two files of a model, without the rig it may move on. */
  const pack = fighter => once(packs, fighter, () => Promise.all([read(`${fighter}.json`).then(r => r.json()), read(`${fighter}.bin`).then(r => r.arrayBuffer())]));
  /** A fighter by the name of his folder. */
  const load = fighter => once(known, fighter, async () => {
    const [head, buffer] = await pack(fighter);
    return decode(head, buffer, head.rig ? await load(head.rig) : undefined);
  });

  window.HadesLiveModel = { load, pack, once, decode, between, carried };
})();
