// Armor looks and the cloth that hangs from them.
(function (root) {
  const Painter = root.HadesPaint, PS = Painter.state;
  const {
    poly, sub, add, disc, fine, lerp, K, aboveSand, SAND, SIZE, dot, clamp01, towardCamera, limbShell, limbLine,
    taper, limbBand, metal, limbDot, inked
  } = Painter;

  // Armor a champion can wear over their own outfit, and the shared bodies in figure() too. Each look
  // recolors the torso and adds its own torso, shoulder, hip and mantle details; a champion in their
  // own outfit has none.
  const steelLight = '#b9c7d0';
  const bronze = { base: '#d39a3e', deep: '#7d5020', light: '#ffdc8c', shade: 'rgba(110,60,18,.55)' };
  // A hanging leather strip (pteryx) from top to bottom, d across, ending in a bronze stud.
  function strip(top, bottom, d, color) {
    poly([sub(top, d), add(top, d), add(bottom, d), sub(bottom, d)], color, .012);
    disc(bottom, .022, bronze.base, false);
  }
  // Two straps buckled across the back of a cuirass, at the shoulder blades and the waist.
  function backStraps(surface, chestZ, hipZ, leather = '#4a2e1e', buckle = bronze.base) {
    for (const z of [chestZ - .02, hipZ + .26]) {
      fine([-.36, -.18, 0, .18, .36].map(r => surface(r, z)), leather, .055);
      for (const s of [-1, 1]) disc(surface(s * .07, z), .022, buckle, .008);
    }
  }
  // Two straps crossed over the back, held by a ring between the shoulder blades.
  function crossStraps(surface, chestZ, hipZ, leather = '#4a2e1e', buckle = bronze.base) {
    for (const s of [-1, 1]) inked([surface(s * .25, chestZ + .15), surface(s * .03, chestZ - .06), surface(-s * .2, hipZ + .17)], .055, leather);
    disc(surface(0, chestZ - .05), .055, buckle, .012);
    disc(surface(0, chestZ - .05), .02, leather, false);
  }
  const fur = { base: '#6e5640', deep: '#47362a', light: '#a68b6a', tip: '#d2b892' };
  // Cloth or mail hanging from the waist, drop below the hips, in panels that swing with the stride.
  function skirt({ P, vector, lean, hipZ, p }, [one, two], drop, hem) {
    const bottoms = [];
    for (let i = -3; i <= 3; i++) {
      const right = i * .085, forward = .2 - Math.abs(i) * .03, swing = -p.stride * right * .5;
      const top = P(lean * .3 + forward, right, hipZ + .1);
      const bottom = P(forward + .05 + swing, right * 1.15, hipZ - drop);
      const d = vector(0, .05, 0), w = 1.1;
      poly([sub(top, d), add(top, d), add(bottom, d.map(v => v * w)), sub(bottom, d.map(v => v * w))], i % 2 ? two : one, .012);
      bottoms.push(bottom);
    }
    fine(bottoms, hem, .02);
  }
  // A robe all the way round: twelve panels from a ring at the waist to a hem at mid-calf. The side
  // turned away shows only its dark inside, behind the legs; the near side hangs in front of them.
  // The hem is pushed out round the legs, so a leading knee lifts the front and a trailing leg pulls
  // the back, and a slit at the front left opens on a long step. style: cloth [panel, fold], the
  // border (hem), drop below the hips, ragged for torn cloth, stripe down the front.
  // legs are the leg parts, which are painted under the near side.
  function gown(r, style, facing, parts, legs) {
    const { j, p, P, vector, anim, t } = r;
    const { cloth, hem, drop = .62, ragged, stripe } = style;
    const F = vector(1, 0, 0), R = vector(0, 1, 0), hip = lerp(j.hipL, j.hipR, .5);
    const depth = v => v[1] * K + v[2] * .55;
    const push = (d, draw) => parts.push({ depth: d, draw });
    // Fallen, the cloth lies flat along the legs.
    if (PS.lying) {
      const out = sub(j.hipL, j.hipR), size = Math.hypot(out[0], out[1]) || 1;
      const beside = (v, side, w) => aboveSand([v[0] + out[0] / size * w * side, v[1] + out[1] / size * w * side, v[2] - .04]);
      // It starts above the hips, so the tops of the thighs stay covered.
      const rise = sub(j.waist, hip).map(v => v * 1.4);
      const edge = (side, top, knee, foot) => [beside(add(top, rise), side, .1), beside(top, side, .19), beside(knee, side, .22), beside(lerp(knee, foot, .55), side, .28)];
      const left = edge(1, j.hipL, j.kneeL, j.footL), right = edge(-1, j.hipR, j.kneeR, j.footR);
      const end = lerp(left[3], right[3], .5);
      push(Math.max(...legs.map(part => part.depth)) + .002, () => {
        poly([...left, ...right.slice().reverse()], cloth[0]);
        poly([beside(hip, 1, .02), lerp(end, left[3], .1), lerp(end, left[3], .6)], cloth[1], false);
        fine([beside(hip, 1, .02), end], cloth[1], .02);
        fine([left[3], end, right[3]], hem, .035);
      });
      return;
    }
    // Where the cloth streams to: back while moving, a slow sway at rest, and after a dash it
    // trails behind and then swings on past the legs.
    let ahead = -p.sway * .1, across = 0;
    if (anim === 'idle') { across = Math.sin(t * Math.PI * 2) * .035; ahead += Math.cos(t * Math.PI * 2) * .012; }
    else if (anim === 'run') across = Math.sin(t * Math.PI * 4) * .025;
    else if (anim === 'dash') ahead += -Math.sin(Math.PI * t) * .1 + (t > .5 ? Math.sin(Math.PI * (t - .5) * 2) * .24 : 0);
    const top = add(j.waist, [0, 0, .05]);
    const hemZ = Math.max(SAND + .03, hip[2] - drop * SIZE);
    const centre = [hip[0] + F[0] * ahead + R[0] * across, hip[1] + F[1] * ahead + R[1] * across, hemZ];
    const body = v => [dot(sub(v, centre), F) / (SIZE * SIZE), dot(sub(v, centre), R) / (SIZE * SIZE)];
    // Where each leg crosses the hem, and its knee, which the cloth drapes over.
    const needs = [];
    const lift = [0, 0];
    for (const [from, knee, foot, side] of [[j.hipL, j.kneeL, j.footL, -1], [j.hipR, j.kneeR, j.footR, 1]]) {
      const ankle = add(foot, [0, 0, .09]);
      const low = hemZ >= knee[2] ? lerp(from, knee, clamp01((from[2] - hemZ) / (from[2] - knee[2] || 1)))
        : lerp(knee, ankle, clamp01((knee[2] - hemZ) / (knee[2] - ankle[2] || 1)));
      needs.push([...body(low), .15]);
      const u = clamp01((top[2] - knee[2]) / (top[2] - hemZ || 1));
      if (u > .2) { const [f, q] = body(knee); needs.push([f / u, q / u, .12]); }
      // A knee raised high and forward lifts the panels in front of it.
      lift[side < 0 ? 0 : 1] = Math.max(0, body(knee)[0] - .22) * .5 + Math.max(0, knee[2] - hip[2] * .58) * .45;
    }
    const radius = a => {
      const c = Math.cos(a), s = Math.sin(a);
      const own = 1 / Math.hypot(c / .25, s / .29);
      return Math.min(.6, Math.max(own, ...needs.map(([f, q, w]) => f * c + q * s + w)));
    };
    const ring = (v, f, q) => [v[0] + F[0] * f + R[0] * q, v[1] + F[1] * f + R[1] * q, v[2] + F[2] * f + R[2] * q];
    const waist = a => ring(top, Math.cos(a) * .17, Math.sin(a) * .21);
    const bottom = a => {
      const rad = radius(a), c = Math.cos(a), s = Math.sin(a);
      const up = Math.max(0, c) * (s < 0 ? lift[0] * Math.min(1, -s + .5) : lift[1] * Math.min(1, s + .5));
      const at = ring(centre, c * rad, s * rad);
      // Alternate tips of torn cloth hang lower.
      at[2] = Math.max(SAND, at[2] + up - (ragged && Math.round(a / (Math.PI / 12)) % 2 ? .1 : 0));
      return at;
    };
    const N = 12, step = Math.PI * 2 / N;
    const near = Array.from({ length: N }, (_, k) => {
      const a = (k + .5) * step, f = Math.cos(a) / .25, q = Math.sin(a) / .29, size = Math.hypot(f, q) * SIZE;
      // The cloth flares toward the hem, so its face tips a little upward.
      return towardCamera([(F[0] * f + R[0] * q) / size, (F[1] * f + R[1] * q) / size, .22]) > 0;
    });
    // The panels of one side run on round the ring, so each side is a single shape.
    const arc = want => {
      const first = near.findIndex((n, k) => n === want && near[(k + N - 1) % N] !== want);
      if (first < 0) return near[0] === want ? [0, N] : null;
      let count = 0;
      while (count < N && near[(first + count) % N] === want) count++;
      return [first, count];
    };
    // The points of the hem from one angle to another, finer than the panels where the cloth is torn.
    const rim = (from, count) => Array.from({ length: count * (ragged ? 2 : 1) + 1 }, (_, i) => bottom(from * step + i * step / (ragged ? 2 : 1)));
    // A long step opens the slit, a notch cut from the hem.
    const stride = Math.abs(dot(sub(j.footL, j.footR), F)) / (SIZE * SIZE);
    const gap = clamp01((stride - .48) / .3) * .5, slit = -Math.PI / 3;
    const hemLine = (first, count) => {
      const points = rim(first, count);
      const from = first * step, to = from + count * step;
      const at = [slit, slit + Math.PI * 2].find(a => a > from + gap && a < to - gap);
      if (!gap || at === undefined) return [points];
      const angle = i => from + i * step / (ragged ? 2 : 1);
      const before = points.filter((_, i) => angle(i) < at - gap), after = points.filter((_, i) => angle(i) > at + gap);
      return [[...before, bottom(at - gap)], [bottom(at + gap), ...after]];
    };
    const shut = slit + Math.PI * 2;
    const far = arc(false), front = arc(true);
    const nearDepth = Math.min(depth(j.waist) + .045, Math.max(...legs.map(part => part.depth),
      // Seen from the front, the cape and the spare weapon are behind the robe.
      ...(Math.sin(facing) > .3 ? [depth(P(-.24, 0, .95)), depth(P(-.34, 0, 1.1))] : [])) + .004);
    // A kicking leg comes out through the slit, in front of the cloth.
    if (p.kick < .4) for (const part of legs) part.depth = Math.min(part.depth, nearDepth - .002);
    if (far) push(Math.min(...legs.map(part => part.depth)) - .002, () => {
      const [first, count] = far;
      const mids = Array.from({ length: count + 1 }, (_, i) => lerp(waist((first + i) * step), bottom((first + i) * step), .4));
      poly([...mids, ...rim(first, count).reverse()], cloth[1]);
      poly([...mids, ...rim(first, count).reverse()], 'rgba(8,4,18,.45)', false);
      fine(rim(first, count), hem, .018);
    });
    push(nearDepth, () => {
      const [first, count] = front;
      const tops = Array.from({ length: count + 1 }, (_, i) => waist((first + i) * step));
      const lines = hemLine(first, count);
      const notch = lines.length > 1
        ? [lerp(waist(slit), bottom(slit), .34)] : [];
      poly([...tops, ...[...lines].reverse().flatMap((line, i) => [...[...line].reverse(), ...(i ? [] : notch)])], cloth[0]);
      // Folds: every other panel falls into shadow.
      for (let i = 0; i < count; i++) {
        const k = (first + i) % N;
        if (k % 2) continue;
        const a = k * step, b = a + step;
        // The panel the slit is cut from stays plain.
        if (gap && [slit, shut].some(at => at > a - gap && at < b + gap)) continue;
        poly([lerp(waist(a), waist(b), .5), bottom(b), bottom(a + step / 2), bottom(a)], cloth[1], false);
      }
      if (stripe && near[0] && near[N - 1]) poly([waist(-.2), waist(.2), bottom(.14), bottom(-.14)], stripe, .012);
      for (const line of lines) fine(line, hem, .04);
      if (notch.length) fine([lines[0][lines[0].length - 1], notch[0], lines[1][0]], hem, .022);
    });
  }
  const armorLooks = {
    sunscale: {
      belly: ['scales', '#da7629'],
      body: '#8e3223',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .18; z < chestZ + .16; z += .13) {
          for (const x of [-.28, -.14, 0, .14, .28]) {
            poly([surface(x-.07,z+.13), surface(x+.07,z+.13), surface(x+.07,z), surface(x,z-.065),
              surface(x-.07,z)], x === 0 ? '#ffdb68' : '#da7629', .015);
          }
        }
        for (const s of [-1, 1]) fine([surface(s*.34,chestZ+.16), surface(0,chestZ-.06)], '#ffe198', .055);
        disc(surface(0,chestZ-.06), .105, '#f8b13b');
        disc(surface(0,chestZ-.06), .057, '#b32b1d', false);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .18; z < chestZ + .16; z += .13) {
          for (const x of [-.28, -.14, 0, .14, .28]) {
            poly([surface(x-.07,z+.13), surface(x+.07,z+.13), surface(x+.07,z), surface(x,z-.065), surface(x-.07,z)], '#c5651f', .015);
          }
        }
        crossStraps(surface, chestZ, hipZ, '#7a2a18', '#f8b13b');
        PS.g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE*.54, 1.52, 1.16, '#ab3922', .017);
        limbShell(S, tE*.36, 1.58, 1.4, '#ffc454', .016);
      }
    },
    tideguard: {
      belly: ['bands', '#188589'],
      body: '#123453', seat: ['#145164', '#123453', '#6bede2'],
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .17; z < chestZ + .18; z += .16) {
          const chevron = [surface(-.38,z+.17), surface(0,z), surface(.38,z+.17)];
          fine(chevron, '#188589', .105);
          fine(chevron, '#aaffef', .029);
        }
        poly([surface(0,chestZ+.16), surface(.115,chestZ), surface(0,chestZ-.2), surface(-.115,chestZ)], '#d2f6ff', .02);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let z = hipZ + .17; z < chestZ + .18; z += .16) fine([surface(-.38,z+.1), surface(0,z+.04), surface(.38,z+.1)], '#188589', .09);
        fine([surface(0, chestZ + .18), surface(0, hipZ + .14)], '#0b2338', .04);
        crossStraps(surface, chestZ, hipZ, '#176671', '#a2e8e7');
        PS.g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE*.78, 1.53, 1.17, '#176671', .02);
        limbShell(S, tE*.52, 1.64, 1.36, '#a2e8e7', .018);
        limbShell(S, tE*.38, 1.66, 1.44, '#227989', .014);
      },
      hips({ P, lean, hipZ }) {
        for (const s of [-1,1]) {
          const at = (x,z) => P(lean*.3, s*x, hipZ+z);
          poly([at(.1,.09), at(.31,.09), at(.42,-.49), at(.19,-.64)], '#145164', .018);
          fine([at(.4,-.42), at(.19,-.56)], '#6bede2', .043);
        }
      }
    },
    plate: {
      belly: ['bands', '#56646f'],
      body: '#71808d',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        poly([surface(-.36, chestZ + .12), surface(0, chestZ + .2), surface(.36, chestZ + .12),
          surface(.24, hipZ + .22), surface(0, hipZ + .13), surface(-.24, hipZ + .22)], '#9eb4c4', .018);
        fine([surface(0, chestZ + .17), surface(0, hipZ + .18)], '#d6e1dd', .026);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        poly([surface(-.36, chestZ + .14), surface(0, chestZ + .18), surface(.36, chestZ + .14),
          surface(.27, hipZ + .18), surface(0, hipZ + .15), surface(-.27, hipZ + .18)], '#8799a8', .018);
        fine([surface(0, chestZ + .15), surface(0, hipZ + .17)], '#56646f', .022);
        backStraps(surface, chestZ, hipZ);
        PS.g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .45, 1.44, 1.25, '#9eb4c4', .018);
      }
    },
    robes: {
      belly: ['cloth', '#2f2442'],
      body: '#493960', fold: '#2f2442', trim: '#c1a178', looseSleeve: true,
      under: () => '#3b2c4c',
      gown: { cloth: ['#493960', '#382b4b'], hem: '#c1a178' },
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        fine([surface(-.2, chestZ + .2), surface(.12, chestZ - .19), surface(.09, hipZ + .13)], '#be92ce', .05);
        fine([surface(-.28, hipZ + .23), surface(.28, hipZ + .23)], '#c1a178', .06);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // A plain back: the hood's seam, two folds and the sash.
        fine([surface(-.2, chestZ + .14), surface(0, chestZ + .02), surface(.2, chestZ + .14)], '#2f2442', .04);
        for (const s of [-1, 1]) fine([surface(s * .07, chestZ - .03), surface(s * .1, hipZ + .26)], '#2f2442', .026);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .23)), '#c1a178', .06);
        PS.g.restore();
      },
    },
    scale: {
      belly: ['scales', '#78a79a'],
      body: '#476867',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let row = 0; row < 4; row++) {
          const z = hipZ + .16 + row * (chestZ - hipZ) / 4;
          for (let col = -2; col <= 2; col++) {
            const x = col * .15 + (row % 2) * .075;
            poly([surface(x - .075, z), surface(x, z - .08), surface(x + .075, z), surface(x + .07, z + .075), surface(x - .07, z + .075)], row % 2 ? '#78a79a' : '#68938e', .01);
          }
        }
        PS.g.restore();
      },
      back(args) {
        this.torso(args);
        args.clipToTorso();
        backStraps(args.surface, args.chestZ, args.hipZ, '#33413f');
        PS.g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .33, 1.26, 1.15, '#78a79a', .014);
      }
    },
    mantle: {
      belly: ['cloth', '#4a2630'],
      body: '#633747',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (const s of [-1, 1]) {
          poly([surface(s * .33, chestZ + .20), surface(s * .16, chestZ + .2), surface(0, chestZ - .13), surface(s * .13, chestZ - .09)], '#ae5642', .012);
          fine([surface(s * .16, chestZ + .2), surface(0, chestZ - .13), surface(s * .07, hipZ + .13)], '#efad60', .024);
        }
        disc(surface(0, chestZ - .12), .046, '#ffbf71');
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        crossStraps(surface, chestZ, hipZ, '#ae5642');
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#4a2630', .045);
        PS.g.restore();
      },
      shoulder(S, tE) {
        limbShell(S, tE * .52, 1.35, 1.22, '#923e43', .014);
      }
    },
    pelt: {
      belly: ['fur', '#a68b6a'],
      // Varro keeps his bare chest under the mantle; Cassian trades his scales for a laced jerkin.
      torso({ surface, chestZ, hipZ, front, clipToTorso, varro, c }) {
        if (varro) return 'native';
        clipToTorso();
        if (front) {
          for (let k = 0; k < 5; k++) {
            const z = chestZ + .1 - k * .085;
            fine([surface(-.05, z), surface(.05, z - .05)], c.leatherLight, .014);
            fine([surface(.05, z), surface(-.05, z - .05)], c.leatherLight, .014);
          }
          fine([surface(-.04, chestZ + .14), surface(-.03, hipZ + .2)], c.leatherDeep, .02);
          fine([surface(.04, chestZ + .14), surface(.03, hipZ + .2)], c.leatherDeep, .02);
          for (const s of [-1, 1]) fine([surface(s * .24, chestZ + .1), surface(s * .2, hipZ + .22)], c.leatherDeep, .014);
        } else fine([surface(0, chestZ + .12), surface(0, hipZ + .2)], c.leatherDeep, .025);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .42, 1.42, 1.3, fur.base, .014);
        for (const [t, side] of [[.08, .5], [.18, -.3], [.28, .4], [.36, -.5]]) limbLine(S, tE * t, tE * (t + .07), side, fur.light, .014);
        limbLine(S, tE * .04, tE * .3, -away * .6, fur.tip, .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // A shaggy ring of fur round the shoulders with a ragged lower edge, and the wolf's
        // forepaws hanging over the chest.
        const centre = P(lean * .74, 0, chestZ + .16);
        const ring = [];
        for (let k = 0; k < 22; k++) {
          const a = k / 22 * Math.PI * 2, tuft = k % 2 ? .05 : -.02;
          ring.push(add(centre, vector(Math.cos(a) * (.3 + tuft), Math.sin(a) * (.42 + tuft), -.1 - (k % 2 ? .1 : 0) - Math.max(0, -Math.cos(a)) * .08)));
        }
        poly(ring, fur.base);
        for (let k = 1; k < 22; k += 2) fine([lerp(centre, ring[k], .55), lerp(centre, ring[k], .95)], fur.light, .016);
        fine(ring.filter((_, k) => k % 2).map(v => add(v, [0, 0, .03])), fur.deep, .012);
        poly(Array.from({ length: 10 }, (_, k) => add(centre, vector(Math.cos(k / 10 * Math.PI * 2) * .14, Math.sin(k / 10 * Math.PI * 2) * .17, .03))), fur.deep, false);
        if (!front) return;
        for (const s of [-1, 1]) {
          const top = add(centre, vector(.24, s * .15, -.12)), paw = add(centre, vector(.3, s * .12, -.42));
          taper(top, paw, .09, .07, fur.base);
          fine([lerp(top, paw, .2), lerp(top, paw, .8)], fur.light, .012);
          for (const w of [-.03, 0, .03]) disc(add(paw, vector(.02, w, -.03)), .012, '#f2ead8', false);
        }
      }
    },
    cuirass: {
      belly: ['plate', '#7d5020'],
      body: bronze.base,
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        if (front) {
          // A muscle cuirass: pectorals, a ribbed stomach and a navel hammered into the bronze.
          for (const s of [-1, 1]) {
            poly([surface(s * .03, chestZ + .13), surface(s * .25, chestZ + .14), surface(s * .27, chestZ), surface(s * .04, chestZ - .05)], 'rgba(255,226,150,.35)', false);
            fine([surface(s * .27, chestZ - .01), surface(s * .14, chestZ - .09), surface(s * .02, chestZ - .06)], bronze.shade, .032);
            for (let row = 0; row < 3; row++) {
              const z = chestZ - .16 - row * .085;
              fine([surface(s * .025, z), surface(s * .11, z - .014)], bronze.shade, .02);
              poly([surface(s * .03, z + .07), surface(s * .1, z + .065), surface(s * .1, z + .015), surface(s * .03, z + .015)], 'rgba(255,230,160,.3)', false);
            }
            fine([surface(s * .23, chestZ - .1), surface(s * .2, hipZ + .26)], bronze.shade, .022);
          }
          fine([surface(0, chestZ + .02), surface(0, hipZ + .2)], bronze.shade, .02);
          disc(surface(0, hipZ + .21), .016, bronze.deep, false);
        } else {
          fine([surface(0, chestZ + .14), surface(0, hipZ + .2)], bronze.shade, .026);
          for (const s of [-1, 1]) fine([surface(s * .06, chestZ + .06), surface(s * .2, chestZ - .02), surface(s * .16, chestZ - .16)], bronze.shade, .022);
          backStraps(surface, chestZ, hipZ, '#4a2e1e', bronze.light);
        }
        // Rolled rims at the neck and the bottom edge.
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .14 + Math.abs(r) * .1)), bronze.light, .03);
        fine([-.2, -.1, 0, .1, .2].map(r => surface(r, chestZ + .2 - Math.abs(r) * .12)), bronze.light, .022);
        PS.g.restore();
      },
      shoulder(S, tE, away, left, c, look) {
        // Pteruges over the upper arm under a small bronze cap.
        limbBand(S, tE * .1, tE * .55, 1.16, look.main, .012);
        for (const side of [-.5, 0, .5]) limbLine(S, tE * .12, tE * .53, side, look.deep, .012);
        limbLine(S, tE * .55, tE * .55, 0, metal.gold, 0, 1.16, .02);
        limbShell(S, tE * .22, 1.26, 1.14, bronze.base, .014);
        limbLine(S, tE * .03, tE * .18, -away * .55, bronze.light, .016);
      },
      hips({ P, vector, lean, hipZ, p, look }) {
        // A skirt of team-colored strips hanging from under the cuirass to mid-thigh.
        for (let i = -4; i <= 4; i++) {
          const right = i * .07, forward = .2 - Math.abs(i) * .026;
          const swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .3), vector(0, .03, 0), i % 2 ? look.main : look.deep);
        }
      }
    },
    segmentata: {
      belly: ['bands', '#5c7080'],
      body: steelLight,
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // Girth hoops from the waist up, each lapping over the one below, with a lit top edge.
        const across = [-.4, -.26, -.13, 0, .13, .26, .4];
        const row = z => across.map(r => surface(r, z));
        const bands = 5, low = hipZ + .1, high = chestZ - .02, step = (high - low) / bands;
        for (let k = 0; k < bands; k++) {
          const z0 = low + k * step, z1 = z0 + step + .015;
          poly([...row(z1), ...row(z0).reverse()], k % 2 ? metal.iron : steelLight, .012);
          fine(row(z1 - .014), metal.edge, .012);
        }
        // Two upper plates over the chest, hinged with brass, and the fastenings down the middle.
        for (const s of [-1, 1]) {
          const plate = [surface(s * .03, chestZ + .21), surface(s * .3, chestZ + .17), surface(s * .32, chestZ - .02), surface(s * .03, chestZ - .02)];
          poly(plate, s > 0 ? steelLight : metal.iron, .012);
          fine([surface(s * .05, chestZ + .19), surface(s * .28, chestZ + .15)], metal.edge, .012);
          for (const z of [chestZ + .08, low + step * 1.5, low + step * 3.5]) disc(surface(s * .06, z), .018, '#d39a3e', .008);
        }
        fine([surface(0, chestZ + .2), surface(0, low)], front ? '#8a5a22' : metal.dark, .016);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        const low = hipZ + .1, step = (chestZ - .02 - low) / 5;
        for (let k = 0; k < 5; k++) {
          const z0 = low + k * step, z1 = z0 + step + .015, row = z => [-.4, -.2, 0, .2, .4].map(r => surface(r, z));
          poly([...row(z1), ...row(z0).reverse()], k % 2 ? metal.iron : steelLight, .012);
        }
        // Plain shoulder plates, and the leather ties that close the hoops down the spine.
        poly([surface(-.3, chestZ + .18), surface(.3, chestZ + .18), surface(.32, chestZ - .02), surface(-.32, chestZ - .02)], metal.iron, .012);
        fine([surface(0, chestZ + .18), surface(0, low)], metal.dark, .03);
        for (let k = 0; k < 4; k++) fine([surface(-.06, low + step * (k + .5)), surface(.06, low + step * (k + .5))], '#4a2e1e', .024);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        // Three overlapping lames over the deltoid, the top one smallest.
        limbShell(S, tE * .5, 1.38, 1.28, metal.iron, .014);
        limbShell(S, tE * .37, 1.32, 1.22, steelLight, .014);
        limbShell(S, tE * .24, 1.24, 1.14, metal.iron, .014);
        limbShell(S, tE * .12, 1.14, 1.06, steelLight, false);
        limbLine(S, tE * .03, tE * .44, -away * .6, metal.edge, .016);
        limbDot(S, tE * .08, .018, '#ffdc8c');
      }
    },
    mail: {
      belly: ['scales', '#a7b1b8'],
      body: '#7b858d', seat: ['#7b858d', '#69727a', '#a7b1b8'],
      under: () => '#4f575d',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Rows of rings: short alternating ticks read as mail at arena size.
        for (let row = 0; row < 7; row++) {
          const z = hipZ + .14 + row * (chestZ + .14 - hipZ) / 7;
          for (let col = -4; col <= 4; col++) {
            const x = col * .085 + (row % 2) * .042;
            fine([surface(x - .025, z), surface(x + .025, z - .03)], row % 2 ? '#a7b1b8' : '#5d666c', .014);
          }
        }
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#4a3322', .045);
        disc(surface(0, hipZ + .2), .028, '#c7a35a', .008);
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        for (let row = 0; row < 7; row++) {
          const z = hipZ + .14 + row * (chestZ + .14 - hipZ) / 7;
          for (let col = -4; col <= 4; col++) {
            const x = col * .085 + (row % 2) * .042;
            fine([surface(x - .025, z), surface(x + .025, z - .03)], row % 2 ? '#a7b1b8' : '#5d666c', .014);
          }
        }
        crossStraps(surface, chestZ, hipZ, '#4a3322', '#9a8250');
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#4a3322', .045);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .62, 1.28, 1.18, '#7b858d', .014);
        for (const t of [.15, .3, .45]) limbLine(S, tE * t, tE * t, 0, '#a7b1b8', 0, 1.1, .012);
        limbLine(S, tE * .04, tE * .5, -away * .55, '#b9c3c9', .014);
      },
      hips(args) {
        skirt(args, ['#7b858d', '#69727a'], .3, '#a7b1b8');
      }
    },
    linothorax: {
      belly: ['cloth', '#d2c39d'],
      body: '#e3d7b8', seat: ['#e3d7b8', '#d2c39d', '#957f58'],
      under: look => look.deep,
      torso({ surface, chestZ, hipZ, front, look, clipToTorso }) {
        clipToTorso();
        // The shoulder flaps laced down onto the chest, and a painted band round the belly.
        for (const s of [-1, 1]) {
          poly([surface(s * .1, chestZ + .21), surface(s * .3, chestZ + .19), surface(s * .27, chestZ + .02), surface(s * .12, chestZ + .03)], '#d2c39d', .012);
          if (front) disc(surface(s * .2, chestZ + .05), .02, bronze.base, false);
        }
        poly([surface(-.36, hipZ + .32), surface(.36, hipZ + .32), surface(.36, hipZ + .24), surface(-.36, hipZ + .24)], look.main, false);
        fine([surface(-.36, hipZ + .33), surface(.36, hipZ + .33)], look.deep, .012);
        if (front) fine([surface(-.08, chestZ - .08), surface(0, chestZ - .02), surface(.08, chestZ - .08)], look.deep, .016);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .34, 1.24, 1.14, '#d2c39d', .014);
        limbLine(S, tE * .04, tE * .28, -away * .5, '#f6eedb', .014);
      },
      hips({ P, vector, lean, hipZ, p, look }) {
        for (let i = -4; i <= 4; i++) {
          const right = i * .07, forward = .2 - Math.abs(i) * .026, swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .26), vector(0, .03, 0), i % 2 ? '#e3d7b8' : look.main);
        }
      }
    },
    bonemail: {
      belly: ['bands', '#cdbf9e'],
      body: '#3a332f', seat: ['#3a332f', '#2a2421', '#cdbf9e'],
      under: () => '#2a2421',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // Lamellae of old bone laced in rows, a rib cage of longer bones across the chest.
        for (let row = 0; row < 3; row++) {
          const z = hipZ + .14 + row * .1;
          for (let col = -3; col <= 3; col++) {
            const x = col * .1 + (row % 2) * .05;
            poly([surface(x - .035, z + .085), surface(x + .035, z + .085), surface(x + .03, z), surface(x - .03, z)], row % 2 ? '#cdbf9e' : '#b9aa86', .01);
          }
        }
        if (front) for (let k = 0; k < 3; k++) {
          const z = chestZ + .08 - k * .08;
          for (const s of [-1, 1]) fine([surface(s * .03, z), surface(s * .17, z + .02), surface(s * .3, z - .05)], '#e3d8bd', .026);
        }
        fine([surface(0, chestZ + .16), surface(0, hipZ + .42)], front ? '#e3d8bd' : '#8d7f63', .03);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .46, 1.4, 1.26, '#cdbf9e', .014);
        limbShell(S, tE * .26, 1.22, 1.12, '#e3d8bd', .014);
        limbLine(S, tE * .1, tE * .42, away * .4, '#3a332f', .012);
      },
      hips({ P, vector, lean, hipZ, p }) {
        for (let i = -3; i <= 3; i++) {
          const right = i * .09, forward = .2 - Math.abs(i) * .03, swing = -p.stride * right * .5;
          strip(P(lean * .3 + forward, right, hipZ + .1), P(forward + .05 + swing, right * 1.15, hipZ - .28), vector(0, .035, 0), i % 2 ? '#cdbf9e' : '#3a332f');
        }
      }
    },
    hide: {
      belly: ['fur', '#3f2b19'],
      body: '#7a5534',
      under: () => '#4c321e',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A bristled hide, stitched up the front, with a belt.
        for (let k = 0; k < 14; k++) {
          const x = ((k * 37) % 13 - 6) * .05, z = hipZ + .3 + ((k * 17) % 9) * (chestZ - hipZ - .2) / 9;
          fine([surface(x, z), surface(x + .02, z + .05)], '#3f2b19', .012);
        }
        if (front) for (let k = 0; k < 6; k++) fine([surface(-.025, chestZ + .1 - k * .08), surface(.025, chestZ + .06 - k * .08)], '#d9b98c', .012);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#3b2414', .04);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .4, 1.36, 1.24, '#5e4027', .014);
        for (const [t, side] of [[.1, .5], [.2, -.3], [.3, .4]]) limbLine(S, tE * t, tE * (t + .06), side, '#2e2015', .014);
        limbLine(S, tE * .04, tE * .3, -away * .6, '#a98157', .014);
      }
    },
    cloak: {
      belly: ['cloth', '#2f2f33'],
      body: '#55555b',
      under: () => '#3a3a3f',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        fine([surface(-.3, chestZ + .1), surface(.25, hipZ + .25)], '#3a3a3f', .05);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#2f2f33', .035);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .55, 1.5, 1.4, '#6a6a71', .014);
        limbLine(S, tE * .05, tE * .5, -away * .6, '#8c8c94', .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // The hood thrown back round the neck, a clasp at the throat, and from behind the cloak
        // falling to the knees with a ragged hem.
        const centre = P(lean * .74, 0, chestZ + .16);
        if (front) {
          for (const s of [-1, 1]) fine([add(centre, vector(.05, s * .34, .02)), add(centre, vector(.22, s * .13, -.06))], '#6a6a71', .06);
          disc(add(centre, vector(.24, 0, -.08)), .035, '#b9b9c2');
          return;
        }
        const hem = [];
        for (let k = 0; k <= 8; k++) hem.push(add(centre, vector(-.22 - (k % 2) * .04, -.4 + k * .1, -1.05 - (k % 2) * .08)));
        poly([add(centre, vector(-.14, -.36, 0)), add(centre, vector(-.18, 0, .08)), add(centre, vector(-.14, .36, 0)), ...hem.reverse()], '#55555b', .012);
        fine([add(centre, vector(-.18, -.1, 0)), add(centre, vector(-.26, -.14, -.9))], '#3a3a3f', .016);
        fine([add(centre, vector(-.18, .12, 0)), add(centre, vector(-.26, .16, -.9))], '#3a3a3f', .016);
      }
    },
    gambeson: {
      belly: ['cloth', '#957f58'],
      body: '#c6b088', seat: ['#c6b088', '#b39c73', '#957f58'],
      under: () => '#8f7a55',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Diamond quilting from waist to collar.
        for (let k = -5; k <= 5; k++) {
          fine([surface(k * .09 - .25, hipZ + .1), surface(k * .09 + .25, chestZ + .2)], '#957f58', .012);
          fine([surface(k * .09 + .25, hipZ + .1), surface(k * .09 - .25, chestZ + .2)], '#957f58', .012);
        }
        fine([-.2, -.1, 0, .1, .2].map(r => surface(r, chestZ + .2 - Math.abs(r) * .12)), '#e6d6b4', .03);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .5, 1.34, 1.24, '#c6b088', .014);
        for (const t of [.18, .34]) limbLine(S, tE * t, tE * t, 0, '#957f58', 0, 1.2, .014);
        limbLine(S, tE * .04, tE * .44, -away * .55, '#e6d6b4', .014);
      },
      hips(args) {
        skirt(args, ['#c6b088', '#b39c73'], .26, '#957f58');
      }
    },
    shroud: {
      belly: ['cloth', '#aaa291'],
      body: '#d8d2c3',
      under: () => '#a49c8a',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Grave wrappings wound round the body, smudged with ash.
        for (let k = 0; k < 7; k++) {
          const z = hipZ + .14 + k * (chestZ - hipZ) / 7;
          fine([surface(-.38, z), surface(0, z + .06), surface(.38, z + .12)], '#aaa291', .016);
        }
        for (const [x, z] of [[-.15, .2], [.18, .45], [-.05, .65]]) disc(surface(x, hipZ + z * (chestZ - hipZ)), .05, 'rgba(70,64,58,.28)', false);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .7, 1.3, 1.2, '#d8d2c3', .014);
        for (const t of [.2, .4, .6]) limbLine(S, tE * t, tE * (t + .08), .6, '#aaa291', .012);
        limbLine(S, tE * .04, tE * .6, -away * .55, '#f0ebde', .012);
      },
      gown: { cloth: ['#d8d2c3', '#bdb6a5'], hem: '#8e8676', ragged: true }
    },
    vestment: {
      belly: ['cloth', '#5d1913'],
      body: '#8a2a20',
      under: () => '#5d1913',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A gold stole down both sides of the front, and an ember embroidered on the chest.
        for (const s of [-1, 1]) {
          poly([surface(s * .1, chestZ + .21), surface(s * .2, chestZ + .2), surface(s * .17, hipZ + .1), surface(s * .08, hipZ + .1)], '#e2ac48', .01);
          fine([surface(s * .14, chestZ + .1), surface(s * .13, hipZ + .2)], '#8a2a20', .012);
        }
        if (front) {
          disc(surface(0, chestZ - .02), .055, '#ff9d4a');
          disc(surface(0, chestZ - .02), .026, '#ffe1a0', false);
        }
        PS.g.restore();
      },
      back({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // The stole ends in a collar at the back; a seam and a gold girdle are all there is below it.
        fine([surface(-.2, chestZ + .18), surface(0, chestZ + .08), surface(.2, chestZ + .18)], '#e2ac48', .06);
        fine([surface(0, chestZ + .04), surface(0, hipZ + .24)], '#5d1913', .03);
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .2)), '#e2ac48', .045);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .6, 1.36, 1.26, '#a23a2a', .014);
        limbLine(S, tE * .6, tE * .6, 0, '#e2ac48', 0, 1.26, .024);
        limbLine(S, tE * .05, tE * .5, -away * .55, '#c9584a', .014);
      },
      gown: { cloth: ['#8a2a20', '#6c1e16'], hem: '#e2ac48' }
    },
    rimerobe: {
      belly: ['cloth', '#3b5568'],
      body: '#5a7c96',
      under: () => '#3b5568',
      torso({ surface, chestZ, hipZ, clipToTorso }) {
        clipToTorso();
        // Frost spreading through the weave from the collar, and a silver sash.
        for (const s of [-1, 1]) {
          fine([surface(s * .05, chestZ + .2), surface(s * .14, chestZ + .02), surface(s * .1, chestZ - .12)], '#e2f3ff', .016);
          fine([surface(s * .14, chestZ + .02), surface(s * .27, chestZ - .04)], '#e2f3ff', .012);
          fine([surface(s * .1, chestZ - .12), surface(s * .2, chestZ - .22)], '#bfe2f6', .012);
        }
        fine([surface(-.32, hipZ + .26), surface(.32, hipZ + .2)], '#c8d6e0', .05);
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .62, 1.34, 1.24, '#6a8da8', .014);
        limbLine(S, tE * .62, tE * .62, 0, '#e2f3ff', 0, 1.24, .02);
        limbLine(S, tE * .05, tE * .5, -away * .55, '#bfe2f6', .014);
      },
      gown: { cloth: ['#5a7c96', '#476378'], hem: '#e2f3ff' }
    },
    habit: {
      belly: ['cloth', '#1d1c22'],
      body: '#2d2b33',
      under: () => '#1d1c22',
      torso({ surface, chestZ, hipZ, front, clipToTorso }) {
        clipToTorso();
        // A rope belt, and the ferryman's obol hung at the throat.
        fine([-.34, -.17, 0, .17, .34].map(r => surface(r, hipZ + .22)), '#a48a5a', .03);
        if (front) {
          fine([surface(.04, hipZ + .22), surface(.07, hipZ + .02)], '#a48a5a', .022);
          fine([surface(-.08, chestZ + .2), surface(0, chestZ + .06), surface(.08, chestZ + .2)], '#a48a5a', .01);
          disc(surface(0, chestZ + .05), .036, '#d8b04a');
          disc(surface(0, chestZ + .05), .012, '#2d2b33', false);
        }
        PS.g.restore();
      },
      shoulder(S, tE, away) {
        limbShell(S, tE * .75, 1.5, 1.4, '#2d2b33', .014);
        limbLine(S, tE * .05, tE * .65, -away * .55, '#4a4752', .014);
      },
      mantle({ P, vector, lean, chestZ, front }) {
        // The cowl lies back on the shoulders.
        const centre = P(lean * .74, 0, chestZ + .16);
        if (front) {
          for (const s of [-1, 1]) fine([add(centre, vector(-.02, s * .3, .02)), add(centre, vector(.12, s * .18, .04))], '#3c3944', .07);
          return;
        }
        poly([add(centre, vector(-.12, -.24, .06)), add(centre, vector(-.16, 0, .12)), add(centre, vector(-.12, .24, .06)), add(centre, vector(-.22, 0, -.28))], '#3c3944', .012);
      },
      gown: { cloth: ['#2d2b33', '#222027'], hem: '#4a4752', drop: .68 }
    }
  };

  Object.assign(Painter, {
    armorLooks, gown
  });
})(this);
