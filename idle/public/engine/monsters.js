// The catacombs' creatures. Each has its own body instead of a fighter's rig, painted with the same brushes and
// baked by the same sprite cache (sprites.js), so ink, shading and rim light match. Loads after sprites.js.
// A creature is (facing, anim, t, scale) => { points, pad, draw, look, crown }: points bound the picture,
// look overrides the team's rim light, and crown is where an elite's crown floats.
(function (root) {
  const { monsters, brushes } = root.HadesSprites;
  const { poly, disc, taper, fused, stroke, shine, bend, mix, ease, add, lerp, ink, K, Z } = brushes;
  const ELITE = 1.35;   // an elite is painted this much larger
  const TAU = Math.PI * 2;

  const space = (facing, size) => {
    const c = Math.cos(facing), s = Math.sin(facing);
    return (front, side, up) => [(front * c - side * s) * size, (front * s + side * c) * size, up * size];
  };
  // Parts are painted back to front, as figure() does.
  const painter = () => {
    const parts = [];
    return { part: (at, draw, bias = 0) => parts.push({ d: at[1] * K + at[2] * .35 + bias, draw }),
      paint: () => parts.sort((a, b) => a.d - b.d).forEach(p => p.draw()) };
  };
  const scale = (v, k) => v.map(n => n * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = v => scale(v, 1 / (Math.hypot(...v) || 1));
  // Lighter above 0, darker below.
  const tone = (hex, k) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0');
  }).join('');

  // A block of stone: a convex outline in (u, v), pushed out by n both ways. U, V and N are half-extents.
  // Only faces turned to the camera are painted, each lit by its own angle. Returns points on the near cap.
  const camera = [0, Z, K], sun = unit([-.5, .3, .8]);
  function block(center, U, V, N, outline, color) {
    const at = (u, v, n) => center.map((c, i) => c + U[i] * u + V[i] * v + N[i] * n);
    const lit = normal => tone(color, dot(unit(normal), sun) * .42 - .16);
    const lu = Math.hypot(...U), lv = Math.hypot(...V), u1 = unit(U), v1 = unit(V);
    outline.forEach(([a, b], i) => {
      const [c, d] = outline[(i + 1) % outline.length];
      const normal = u1.map((_, k) => u1[k] * (d - b) * lv - v1[k] * (c - a) * lu);
      if (dot(normal, camera) > 0) poly([at(a, b, -1), at(c, d, -1), at(c, d, 1), at(a, b, 1)], lit(normal));
    });
    const near = dot(N, camera) > 0 ? 1 : -1;
    poly(outline.map(([u, v]) => at(u, v, near)), lit(scale(N, near)));
    return (u, v) => at(u, v, near);
  }
  const headstone = [[-1, -1], [1, -1], [1, .45], [.72, .82], [.3, 1], [-.3, 1], [-.72, .82], [-1, .45]];
  const broken = [[-1, -1], [1, -1], [1, .3], [.45, .62], [.1, .5], [-.35, 1], [-1, .7]];
  const chunk = [[-1, -.6], [-.6, -1], [.6, -1], [1, -.6], [1, .6], [.6, 1], [-.6, 1], [-1, .6]];

  // Registers a creature. An elite is larger, rimmed in gold, and wears a small crown of fire.
  function creature(name, art) {
    monsters[name] = (facing, anim, t, elite, shape) => {
      const it = art(facing, anim, t, elite ? ELITE : 1, shape);
      if (!elite) return it;
      const c = it.crown, r = .3, high = r * 1.5;
      return { ...it, points: [...it.points, add(c, [-r, 0, high]), add(c, [r, 0, high])], look: { ...it.look, rim: '#ffd75e' },
        draw() {
          it.draw();
          const at = (u, v) => [c[0] + u * r, c[1], c[2] + v * r];
          const spikes = [];
          for (let i = 0; i <= 8; i++) spikes.push(at(-1.12 + i * .28, i % 2 ? .28 : 1.05 + (i === 4 ? .3 : 0)));
          poly([at(-.9, -.22), at(0, -.4), at(.9, -.22), ...spikes.reverse()], '#ffb52e');
          stroke([at(-.84, -.02), at(0, -.18), at(.84, -.02)], .035, '#8a4a12');
          for (const u of [-1.12, -.56, 0, .56, 1.12]) {
            const tall = 1.2 + (u ? 0 : .3), lick = .55 + .16 * Math.sin(t * TAU + u * 5);
            poly([at(u - .17, tall - .3), at(u + .05 * Math.sin(t * TAU + u), tall + lick), at(u + .17, tall - .3)], '#ff7a26', false);
            shine(at(u, tall), .15, 'rgba(255,170,60,.8)');
          }
          shine(at(0, .5), .62, 'rgba(255,150,40,.38)');
        } };
    };
  }

  function hound(o) {
    return (facing, anim, t, grow, shape) => {
      // Howl: the forequarters rear and every head lifts, jaws wide.
      const howl = shape !== 'howl' ? 0 : anim === 'windup' ? ease(t) : anim === 'active' ? 1 : anim === 'recover' ? 1 - ease(t) : 0;
      // Three-Head Fire: the heads drop level and stretch out, and fire swells in every mouth.
      const fire = shape !== 'fire' ? 0 : anim === 'windup' ? ease(t) : anim === 'active' ? 1 : anim === 'recover' ? 1 - ease(t) : 0;
      if (shape === 'howl' || shape === 'fire') anim = 'idle';
      const size = o.size * grow, { heads, hide, belly, dark, bone, ember, glow, eye } = o;
      const P = space(facing, size), { part, paint } = painter();
      const run = anim === 'run', cyc = t * TAU;
      const crouch = anim === 'windup' ? ease(t) : anim === 'dash' ? .2 : anim === 'brace' ? .7 : 0;
      const spring = anim === 'active' ? ease(Math.min(1, .45 + t * .8)) : anim === 'dash' ? .8 : 0;
      const spent = anim === 'recover' ? 1 - ease(t) : 0;   // landed after the bite, head low
      const reel = anim === 'stun' ? 1 : 0, sway = reel * Math.sin(cyc);
      const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0;
      const hurt = anim === 'hurt' ? 1 - t : 0;
      const breath = anim === 'idle' ? Math.sin(cyc) * .018 : 0;
      const bound = run ? Math.sin(cyc) * .07 : 0;
      const reach = spring * .38 + spent * .3 - crouch * .24 - hurt * .3 + fire * .1;
      const lift = (.74 + breath + bound - crouch * .2 - fire * .14 + spring * .16 - spent * .12 - reel * .24 + hurt * .06) * (1 - dead) + .2 * dead;
      const pitch = (run ? Math.cos(cyc) * .09 : 0) - crouch * .2 + spring * .16 - spent * .2 - reel * .12 + hurt * .26;
      const roll = dead * .3 + sway * .09;
      const hip = P(-.5 + reach * .6, roll, lift - pitch * .5 + crouch * .08);
      const mid = P(-.05 + reach * .8, roll, lift - .05);
      const chest = P(.4 + reach - howl * .12, roll, lift + pitch + .04 + howl * .22);
      const jaw = anim === 'windup' ? t * .5 : anim === 'active' ? (t < .55 ? 1 : .15) : anim === 'stun' ? .7 : hurt ? .8 : spent ? .5 : anim === 'brace' ? .6 : dead ? .5 : .12 + howl * 1.1 + fire * .9;
      const points = [hip, chest, P(1.25 + reach, 0, lift + .5), P(-1.3, .2, lift + .5), P(-1.3, -.2, lift + .3), P(.8, .6, 0), P(.8, -.6, 0), P(-.8, .6, 0), P(-.8, -.6, 0), P(1.1 + reach, heads > 1 ? .7 : .2, lift + .4), P(1.1 + reach, heads > 1 ? -.7 : -.2, lift + .4)];

      const leg = (front, side, phase) => {
        const root0 = P((front ? .38 : -.48) + reach * (front ? 1 : .6), side * .8, lift - .04);
        const swing = run ? Math.sin(cyc + phase) : 0, up = run ? Math.max(0, Math.cos(cyc + phase)) * .2 : 0;
        const x = (front ? .42 : -.52) + swing * .36 + spring * (front ? .5 : -.34) + spent * (front ? .3 : .1) + crouch * (front ? .16 : -.04) + hurt * (front ? .1 : -.2) + reel * (front ? .14 : -.1);
        side *= 1 + reel * .7 + (anim === 'brace' ? .5 : 0);
        const foot = dead ? P(x + (front ? .25 : -.2) * dead, side + dead * .5, .05) : P(x, side, .04 + up + spring * (front ? .34 : .06) + hurt * (front ? .22 : 0));
        const knee = front ? add(lerp(root0, foot, .5), P(.09, side * .2, .02)) : add(lerp(root0, foot, .42), P(.14, side * .2, .04));
        const hock = front ? lerp(knee, foot, .6) : add(lerp(knee, foot, .45), P(-.15, 0, .05));
        part(lerp(root0, foot, .5), () => {
          fused([[root0, knee, .36 * size, .2 * size, side > 0 === Math.cos(facing) > 0 ? hide : dark], [knee, hock, .19 * size, .11 * size, hide], [hock, foot, .11 * size, .12 * size, dark]]);
          for (const s of [-.045, 0, .045]) taper(add(foot, P(.03, s, .02)), add(foot, P(.15, s * 1.7, -.02)), .055 * size, .012 * size, bone);
        }, front ? .04 : -.04);
      };
      leg(true, .22, 0); leg(true, -.22, .7); leg(false, .2, Math.PI); leg(false, -.2, Math.PI + .7);

      // Tail: a whip of vertebrae with an ember tip.
      part(P(-.8, 0, lift), () => {
        const wag = (run ? Math.sin(cyc * 2) : Math.sin(cyc)) * .12;
        const a = add(hip, P(-.12, 0, .1)), b = P(-.92 + reach * .5, wag * .5, lift + .16 - dead * .1), c = P(-1.18 + reach * .4, wag * 1.4, lift + .38 - dead * .4);
        fused([[a, b, .15 * size, .09 * size, dark], [b, c, .09 * size, .03 * size, dark]]);
        shine(c, .2 * size, `rgba(${glow},.8)`);
      }, -.2);

      // Body: deep chest, starved waist, ribs with fire behind them.
      part(mid, () => {
        fused([[hip, mid, .46 * size, .3 * size, hide], [mid, chest, .34 * size, .6 * size, hide]]);
        // Seen nearly end on, both flanks show, each foreshortened.
        const across = Math.cos(facing);
        for (const flank of Math.abs(across) < .3 ? [-1, 1] : [Math.sign(across)]) {
          poly([add(mid, P(0, .1 * flank, -.12)), add(chest, P(.05, .16 * flank, -.26)), add(chest, P(-.16, .2 * flank, .02)), add(mid, P(-.02, .13 * flank, .02))], belly, false);
          for (let i = 0; i < 4; i++) {
            const u = .15 + i * .23, a = add(lerp(mid, chest, u), P(0, .1 * flank, .2 + u * .05)), m = add(lerp(mid, chest, u), P(.05, .26 * flank, .02)), b = add(lerp(mid, chest, u), P(-.03, .16 * flank, -.17 - u * .08));
            stroke([a, m, b], .075 * size, ink); stroke([a, m, b], .04 * size, bone);
          }
          const crack = [add(hip, P(-.05, .16 * flank, .1)), add(hip, P(.14, .2 * flank, -.02)), add(hip, P(.22, .19 * flank, .08)), add(mid, P(-.02, .16 * flank, -.04))];
          stroke(crack, .06 * size, '#4a1610'); stroke(crack, .028 * size, ember);
          shine(add(lerp(mid, chest, .55), P(0, .2 * flank, -.04)), .42 * size, `rgba(${glow},.55)`);
        }
      });
      // A burning ridge of spines.
      part(add(mid, P(0, 0, .3)), () => {
        for (let i = 0; i < 8; i++) {
          const u = i / 7, at = u < .5 ? lerp(hip, mid, u * 2) : lerp(mid, chest, u * 2 - 1), tall = (.12 + Math.sin(u * Math.PI) * .1 + u * .1) * (heads > 1 ? 1.25 : 1) * (anim === 'brace' ? 1.7 : 1);
          const base = add(at, P(0, 0, u < .5 ? mix(.2, .13, u * 2) : mix(.13, .27, u * 2 - 1)));
          poly([add(base, P(.07, 0, -.03)), add(base, P(-.12 - bound, 0, tall)), add(base, P(-.07, 0, -.03))], i % 2 ? dark : bone);
          if (i % 2 === 0) shine(add(base, P(-.08, 0, tall * .8)), .1 * size, `rgba(${glow},.5)`);
        }
      }, .1);

      const big = heads > 1 ? 1.16 : 1.22;   // the skull is the part you read at arena size
      let crown = null;
      const head = (yaw, side, high, far = 0) => {
        const ny = Math.sin(yaw), nx = Math.cos(yaw);
        const H = (f, s, u) => P(f * nx - s * ny, f * ny + s * nx, u);
        const loll = reel * (.3 + sway * .05) + spent * .16 + (anim === 'brace' ? .12 : 0);
        const skull = add(add(chest, P(.12, side * .5, 0)), H(.34 + far + spring * .18 - crouch * .07 - hurt * .12, sway * .08, .24 + high - dead * (.32 + high * .6) - crouch * .1 - loll + hurt * .16 + howl * .52));
        const at = (f, s, u) => add(skull, H(f * big, s * big, u * big));
        points.push(at(.44, 0, -.2), at(-.2, .23, .36), at(-.2, -.23, .36));
        if (!side) crown = add(skull, [0, 0, .4 * size]);
        part(add(skull, H(.1, 0, -.1)), () => {
          fused([[add(chest, P(0, side * .3, .04)), at(-.06, 0, 0), .42 * size, .27 * big * size, hide]]);
          const back = Math.sin(facing + yaw) < -.35;
          const ear = s => poly([at(-.02, s * .1, .1), at(-.2, s * .23, .36), at(-.13, s * .17, .04)], s > 0 ? hide : dark);
          const drop = jaw * .27;
          if (heads > 1) {
            // A broken collar of gold around each neck, a snapped link hanging from it.
            const root0 = add(chest, P(0, side * .3, .04)), nape = at(-.06, 0, 0), c = lerp(root0, nape, .5);
            const w = .19 * size, dx = nape[0] - root0[0], dy = (nape[1] - root0[1]) * K - (nape[2] - root0[2]) * Z, len = Math.hypot(dx, dy) || 1;
            // Across the neck as the camera sees it: [x, 0, z] lands on the screen at (x, -z * Z).
            const over = k => add(c, [-dy / len * w * k, 0, -dx / len * w * k / Z]);
            const band = [over(-1), add(over(0), [0, 0, -.05 * size]), over(1)];
            stroke(band, .15 * size, ink); stroke(band, .1 * size, '#b98a3c'); stroke(band, .03 * size, '#ffe08a');
            if (!back) for (const [i, k] of [[0, -.16], [1, -.27]]) { const link = add(band[1], [i * .03 * size, 0, k * size]); disc(link, .06 * size, '#b98a3c'); disc(link, .025 * size, ink, false); }
          }
          if (!back) {
            ear(-1); ear(1);
            poly([at(.02, -.11, -.08), at(.36, -.055, -.1 - drop), at(.41, 0, -.12 - drop), at(.36, .055, -.1 - drop), at(.02, .11, -.08), at(.02, 0, -.17 - drop * .4)], dark);
            if (jaw > .3) { poly([at(.05, -.08, -.06), at(.35, 0, -.09 - drop * .8), at(.05, .08, -.06)], '#6d1016', false); shine(at(.16, 0, -.08 - drop * .4), .24 * size, `rgba(${glow},.75)`); }
            for (const s of [-1, 1]) for (const f of [.2, .31]) taper(at(f, s * .055, -.09 - drop * f * 2.4), at(f + .01, s * .06, -.02 - drop * f * 2), .035 * size, .008 * size, bone, false);
          }
          // Bare skull plate over the muzzle.
          fused([[at(0, 0, .01), at(.4, 0, -.045), .28 * big * size, .13 * big * size, bone]]);
          poly([at(-.1, -.13, .06), at(.06, -.1, .13), at(.06, .1, .13), at(-.1, .13, .06), at(-.17, 0, .1)], hide);
          if (!back) {
            for (const s of [-1, 1]) {
              poly([at(.05, s * .05, .045), at(.15, s * .055, .05), at(.13, s * .105, -.005), at(.04, s * .12, 0)], ink, false);
              if (dead < .6) { shine(at(.1, s * .085, .025), .13 * size, eye); disc(at(.1, s * .085, .025), .02 * size, '#fff3c0', false); }
              for (const f of [.24, .32, .38]) taper(at(f, s * .055, -.09), at(f + .01, s * .06, -.17), .04 * size, .008 * size, '#fff6de', false);
            }
            disc(at(.42, 0, -.02), .035 * size, ink, false);
          } else {
            // From behind: the ears, and embers showing through the split nape.
            ear(-1); ear(1);
            stroke([at(-.15, 0, .1), at(-.02, .02, .13), at(.08, -.02, .12)], .03 * size, ember);
          }
          if (fire > 0) {
            // Painted over the jaws from any side, so the breath reads from behind too.
            const mouth = at(.5, 0, -.1 - drop * .5);
            shine(mouth, (.2 + .42 * fire) * size, 'rgba(255,120,30,.95)');
            disc(mouth, .075 * fire * size, '#ffb02e', false);
            disc(mouth, .038 * fire * size, '#fff3c0', false);
          }
        }, .16);
      };
      // The boss's heads fan out: the middle one high, the outer two low and wide, so none hides another.
      if (heads === 3) { head(-.72, -.78, -.1, .04); head(.72, .78, -.1, .04); head(0, 0, .34, .02); } else head(0, 0, .1);
      return { points, pad: .5 * size, draw: paint, look: { rim: o.rim }, crown };
    };
  }
  creature('ash-hound', hound({ size: 1.05, heads: 1, hide: '#4b3d49', belly: '#9c3a1c', dark: '#2b2230', bone: '#dccfae', ember: '#ff9a3c', glow: '255,120,40', eye: 'rgba(255,190,60,.95)', rim: '#ff9a5a' }));
  creature('gate-hound', hound({ size: 1.85, heads: 3, hide: '#3a2f4e', belly: '#7c1f3a', dark: '#1f1830', bone: '#cfc3b4', ember: '#ff5a4a', glow: '255,70,60', eye: 'rgba(255,90,70,.95)', rim: '#c88aff' }));

  // A drowned skull adrift in cold fire, its spine trailing below. It never touches the ground until it dies.
  creature('grave-wisp', (facing, anim, t, grow) => {
    const size = 1.2 * grow, P = space(facing, size), { part, paint } = painter(), cyc = t * TAU, sf = Math.sin(facing), cf = Math.cos(facing);
    const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0;
    const wind = anim === 'windup' ? ease(t) : 0, spit = anim === 'active' ? 1 - t * .4 : anim === 'recover' ? .45 * (1 - ease(t)) : 0;
    const hurt = anim === 'hurt' ? 1 - t : 0, stun = anim === 'stun' ? 1 : 0, brace = anim === 'brace' ? 1 : 0;
    const rush = anim === 'dash' ? 1 : anim === 'run' ? .5 : 0;
    const drift = anim === 'idle' || anim === 'run' ? Math.sin(cyc) * .06 : 0;
    const z = (1.3 + drift + wind * .16 - stun * .5 - spit * .1 - brace * .12) * (1 - dead) + .24 * dead;
    const f = spit * .26 - wind * .2 - hurt * .34 + rush * .1 - brace * .1;
    // The skull tips back to draw breath, forward to spit, and rolls when it is hit or dazed.
    const pitch = wind * .42 - spit * .3 - rush * .22 + hurt * .5 - brace * .4 - dead * .25, roll = stun * (.35 + Math.sin(cyc) * .3) + hurt * .35 + dead * .6;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const at = (a, b, c) => { const s = b * cr - c * sr, u = b * sr + c * cr; return P(a * cp - u * sp + f, s, a * sp + u * cp + z); };
    const open = Math.max(wind * .6, spit, dead * .5, stun * .5, hurt * .4) * .24;
    const bone = '#d9d6bd', shade = '#a9a68e', glow = '90,220,255', back = sf < -.35;
    const fire = (1 - dead) * (1 - stun * .5) * (1 + wind * .35 + brace * .25);

    // Fire is painted flat to the camera so it never turns edge on. It streams up and away behind the skull.
    const flames = (tongues, wide, tall, low, colors) => {
      const c = at(-.1, 0, low), pull = .16 + rush * .62 + spit * .2 - hurt * .5;
      const away = [-cf * pull * size, -sf * pull * size * .8, 0];
      colors.forEach(([k, color], layer) => {
        const pts = [];
        for (let i = 0; i <= tongues * 2; i++) {
          const u = i / (tongues * 2) * 2 - 1, tip = i % 2, arch = Math.sqrt(1 - u * u * .82);
          const lick = tip ? 1 + .2 * Math.sin(cyc + i * 1.9) : .56;
          const h = tall * arch * lick * k * fire * (1 - rush * .3), side = u * wide * (1 + tip * .1) * (.35 + .65 * k);
          pts.push(add(add(c, [side * size, 0, h * size]), scale(away, h * 1.5 + tip * .1)));
        }
        pts.push(add(c, [wide * .72 * k * size, 0, -.2 * k * size]), add(c, [0, 0, -.32 * k * size]), add(c, [-wide * .72 * k * size, 0, -.2 * k * size]));
        poly(pts, color, layer === 0);
      });
    };
    const blue = [[1, '#1c6f9c'], [.74, '#3fc0e6'], [.44, '#d2fbff']];
    if (fire > .12) part(at(-.3, 0, 0), () => flames(4, .46, .92, .02, blue), back ? -.6 : -.3);

    // The spine: loose vertebrae hanging in the fire. It falls beside the skull at the end.
    const knots = Array.from({ length: 5 }, (_, i) => {
      const u = (i + 1) / 5, swing = Math.sin(cyc - u * 2.4) * .1 * u * (1 - dead);
      const hang = P(f - .08 - u * (.14 + rush * .5 + spit * .22 - hurt * .4), swing, Math.max(.06, z - .24 - u * (.62 - rush * .2)));
      return dead ? lerp(hang, P(-.2 - u * .55, .1 + Math.sin(u * 4) * .16, .06), dead) : hang;
    });
    part(at(-.12, 0, -.3), () => {
      if (fire > .12) for (const [w, c] of [[.3, '#1c6f9c'], [.17, '#3fc0e6']]) taper(at(-.08, 0, -.12), add(knots[4], scale(P(-.1, 0, -.14), fire)), w * size, .02 * size, c, w > .2);
      knots.forEach((k, i) => {
        const w = (.13 - i * .016) * size;
        stroke([add(k, [-w, 0, .02]), add(k, [w, 0, .02])], .07 * size, ink); stroke([add(k, [-w, 0, .02]), add(k, [w, 0, .02])], .035 * size, shade);
        disc(k, (.075 - i * .008) * size, bone);
      });
    }, -.12);

    part(at(0, 0, 0), () => {
      if (!back) {
        // The jaw hangs under the face, with the spit gathering behind the teeth.
        poly([at(.02, -.15, -.17 - open * .6), at(.26, -.11, -.27 - open), at(.3, 0, -.3 - open), at(.26, .11, -.27 - open), at(.02, .15, -.17 - open * .6), at(.04, .1, -.29 - open), at(.22, 0, -.38 - open), at(.04, -.1, -.29 - open)], shade);
        if (open > .04) poly([at(.1, -.13, -.16), at(.27, -.08, -.26 - open * .9), at(.27, .08, -.26 - open * .9), at(.1, .13, -.16)], dead ? '#0c1520' : '#125a80', false);
      }
      fused([[at(-.08, 0, .06), at(.05, 0, .05), .62 * size, .54 * size, bone], [at(.1, 0, -.1), at(.21, 0, -.13), .36 * size, .27 * size, bone]]);
      if (!back) {
        for (const s of [-1, 1]) {
          poly([at(.25, s * .035, .06), at(.23, s * .19, .11), at(.17, s * .235, -.02), at(.25, s * .08, -.07)], '#0c1520');
          if (dead < .7) { shine(at(.24, s * .125, .02), (.2 - stun * .08) * size, `rgba(${glow},${1 - dead})`); disc(at(.24, s * .125, .02), .032 * size, '#eaffff', false); }
        }
        poly([at(.28, -.035, -.07), at(.29, 0, .01), at(.28, .035, -.07)], '#0c1520', false);
        for (const s of [-.1, -.035, .035, .1]) stroke([at(.29, s, -.18), at(.28, s, -.25)], .035 * size, '#fffbe6');
        stroke([at(.13, .1, .3), at(.21, .05, .2), at(.17, .13, .14)], .025 * size, ink);
        if (wind + spit > .1) { const o = at(.32, 0, -.24 - open * .55); shine(o, (.22 + .4 * Math.max(wind, spit)) * size, `rgba(${glow},.95)`); disc(o, .075 * Math.max(wind, spit) * size, '#eaffff', false); }
      } else {
        // The back of the skull: caved in, with fire in the hole and cracks running out of it.
        const hole = [at(-.36, -.09, .12), at(-.33, .03, .2), at(-.35, .12, .1), at(-.38, .05, -.02), at(-.38, -.06, .01)];
        poly(hole, '#0c2c40');
        for (const c of [[[-.33, .03, .2], [-.26, .0, .27], [-.2, .07, .33]], [[-.35, .12, .1], [-.3, .2, .08], [-.24, .23, .15]], [[-.36, -.09, .12], [-.31, -.17, .17], [-.22, -.21, .16]], [[-.38, -.06, .01], [-.35, -.1, -.08], [-.3, -.07, -.14]]]) stroke(c.map(p => at(...p)), .028 * size, ink);
        stroke([at(-.16, -.2, -.14), at(-.28, 0, -.2), at(-.16, .2, -.14)], .03 * size, shade);
        if (dead < .7) { shine(at(-.37, .02, .09), .3 * size, `rgba(${glow},${.95 * (1 - dead)})`); disc(at(-.37, .02, .09), .045 * size, '#d2fbff', false); }
      }
    });
    // From behind, a few licks curl over the nape.
    if (back && fire > .12) part(at(-.4, 0, -.1), () => flames(3, .27, .3, -.3, [[1, '#2f9cc8'], [.6, '#9df0ff']]), .3);
    if (dead < .9) shine(at(-.1, 0, .1), .85 * size, `rgba(${glow},${.34 * fire})`);
    const top = z + 1.1;
    return { points: [P(f - .9, 0, top), P(f + .5, .5, top), P(f + .5, -.5, top), P(-.95, .4, 0), P(-.95, -.4, 0), P(.5, 0, 0)], pad: .35 * size, draw: paint, look: { rim: '#9ff4ff' }, crown: at(0, 0, .52) };
  });

  // The tomb brute: grave slabs heaped on a hunched body, knuckles on the ground, a green lantern behind its ribs.
  // Joints are [front, side, up]; hands and feet are given for the right side and mirrored.
  const stance = {
    rest: { hip: [-.2, .86], chest: [.12, 1.42], tilt: .42, head: [.74, 1.66], hand: [.6, .84, .2], foot: [-.14, .36] },
    high: { hip: [-.12, .98], chest: [-.06, 1.66], tilt: -.16, head: [.36, 1.86], hand: [.1, .3, 3.3], foot: [-.12, .42] },
    down: { hip: [0, .84], chest: [.46, 1.16], tilt: .98, head: [1.0, 1.12], hand: [1.32, .28, .2], foot: [-.24, .44] },
    recoil: { hip: [-.32, .86], chest: [-.24, 1.5], tilt: -.12, head: [.1, 1.72], hand: [.3, 1.12, .82], foot: [-.14, .42] },
    slump: { hip: [-.22, .56], chest: [.16, 1.02], tilt: .82, head: [.66, .84], hand: [.36, 1.0, .16], foot: [-.3, .5] },
    charge: { hip: [-.24, .8], chest: [.42, 1.2], tilt: .84, head: [.94, 1.02], hand: [-.2, .9, .62], foot: [-.2, .34] },
    wall: { hip: [-.2, .8], chest: [.02, 1.34], tilt: .3, head: [.42, 1.36], hand: [.78, .24, 1.62], foot: [-.16, .46] },
    heap: { hip: [-.42, .3], chest: [.2, .44], tilt: 1.42, head: [.98, .2], hand: [.86, .98, .16], foot: [-.8, .46] }
  };
  const between = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, Array.isArray(a[k]) ? lerp(a[k], b[k], t) : mix(a[k], b[k], t)]));

  creature('tomb-brute', (facing, anim, t, grow) => {
    const size = 1.28 * grow, P = space(facing, size), { part, paint } = painter(), cyc = t * TAU, sf = Math.sin(facing), cf = Math.cos(facing);
    const { rest, high, down, recoil, slump, charge, wall, heap } = stance;
    const p = anim === 'windup' ? between(rest, high, ease(t))
      : anim === 'active' ? between(high, down, Math.min(1, .5 + t))
      : anim === 'recover' ? between(down, rest, ease(t))
      : anim === 'hurt' ? between(rest, recoil, 1 - t * t)
      : anim === 'stun' ? slump : anim === 'dash' ? charge : anim === 'brace' ? wall
      : anim === 'dead' ? between(recoil, heap, ease(Math.min(1, t))) : rest;
    const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0, run = anim === 'run', stride = Math.sin(cyc);
    const breath = anim === 'idle' ? stride * .035 : run ? Math.abs(stride) * .07 : 0;
    const sway = run ? stride * .09 : anim === 'stun' ? stride * .1 : anim === 'hurt' ? .12 * (1 - t) : 0;
    const fuel = (1 - dead) * (anim === 'windup' ? 1 + t * .5 : anim === 'active' ? 1.5 : anim === 'stun' ? .5 : 1);
    const stone = '#928da0', slate = '#77718a', earth = '#4b4456', deep = '#352f41', bone = '#d8d2b6', moss = '#6f8f55', seam = '#8dffa6', glow = '110,255,140';

    const hip = P(p.hip[0], sway * .4, p.hip[1] + breath * .4), chest = P(p.chest[0], sway, p.chest[1] + breath);
    const up = P(Math.sin(p.tilt), 0, Math.cos(p.tilt)), fore = P(Math.cos(p.tilt), 0, -Math.sin(p.tilt)), side = P(0, 1, 0);
    const Q = (f, s, u) => chest.map((v, i) => v + fore[i] * f + side[i] * s + up[i] * u);
    // Glowing seams go out with the lantern.
    const crack = (points, w = .03) => { stroke(points, (w + .035) * size, '#1d2a26'); if (fuel > .15) stroke(points, w * size, seam); };

    const points = [];
    for (const s of [-1, 1]) {
      // Legs: short, bowed pillars.
      const pace = run ? stride * s : 0, up0 = run ? Math.max(0, Math.cos(cyc) * s) * .16 : 0;
      const top = add(hip, P(0, s * .27, -.06)), foot = P(p.foot[0] + .1 + pace * .3, s * p.foot[1], .1 + up0);
      const knee = add(lerp(top, foot, .5), P(.2, s * .1, .04));
      part(lerp(top, foot, .6), () => {
        fused([[top, knee, .46 * size, .36 * size, earth], [knee, foot, .34 * size, .3 * size, deep]]);
        block(add(knee, P(.1, s * .02, 0)), P(0, .15, 0), P(.05, 0, .16), P(.07, 0, -.02), chunk, slate);
        block(add(foot, P(.07, 0, 0)), P(0, .19, 0), P(.26, 0, 0), P(0, 0, .1), chunk, slate);
      }, -.04);

      // Arms: earth to the elbow, then masonry down to fists like the corner of a sarcophagus.
      const shoulder = Q(.02, s * .66, .26);
      const swing = run ? -stride * s : 0, lift = run ? Math.max(0, -Math.cos(cyc) * s) * .26 : 0;
      let hand = P(p.hand[0] + swing * .42, s * p.hand[1] + sway * .5, p.hand[2] + lift);
      const span = hand.map((v, i) => v - shoulder[i]), full = Math.hypot(...span), most = 1.72 * size;
      if (full > most) hand = add(shoulder, scale(span, most / full));
      const elbow = bend(shoulder, hand, add(lerp(shoulder, hand, .5), P(-.35, s * .9, .1)), .84 * size, .9 * size);
      points.push(shoulder, elbow, hand, foot, Q(-.02, s * 1.06, .5));
      part(lerp(shoulder, elbow, .6), () => fused([[shoulder, elbow, .56 * size, .38 * size, earth]]), .02);
      part(lerp(elbow, hand, .6), () => {
        fused([[elbow, hand, .38 * size, .5 * size, slate]]);
        const a = lerp(elbow, hand, .12), b = lerp(elbow, hand, .3);
        taper(a, b, .47 * size, .5 * size, stone);
        crack([add(lerp(elbow, hand, .38), [-.07 * size, .1, 0]), add(lerp(elbow, hand, .5), [.05 * size, .1, 0]), add(lerp(elbow, hand, .62), [-.04 * size, .1, 0]), add(lerp(elbow, hand, .74), [.05 * size, .1, 0])], .025);
      }, .06);
      part(hand, () => {
        const face = block(hand, P(0, .27, 0), P(.27, 0, 0), P(0, 0, .2), chunk, stone);
        stroke([face(-.4, .2), face(-.35, .95)], .03 * size, ink); stroke([face(.15, .2), face(.15, .98)], .03 * size, ink); stroke([face(.6, .2), face(.58, .9)], .03 * size, ink);
      }, .12);
      // A split slab over each shoulder.
      part(Q(-.02, s * .74, .5), () => {
        const cap = block(Q(-.02, s * .74, .5), scale(side, .32), scale(fore, .36), add(scale(up, .1), scale(side, s * .05)), chunk, stone);
        crack([cap(-.5, -.7), cap(-.1, -.15), cap(-.3, .2), cap(.2, .7)], .025);
      }, .1);
    }

    // The trunk, and the hollow where the lantern hangs.
    part(lerp(hip, chest, .6), () => {
      fused([[hip, Q(0, 0, -.2), .8 * size, 1.0 * size, earth], [Q(0, 0, -.1), Q(0, 0, .24), 1.12 * size, 1.16 * size, earth]]);
      for (const s of [-1, 1]) taper(Q(.1, s * .24, .3), Q(.06, s * .5, .28), .3 * size, .34 * size, deep, false);
    });
    if (sf > -.45) {
      const near = Math.sign(cf) || 1, turn = Math.abs(cf);
      const c = Q(.42 - turn * .1, near * turn * .34, -.2), wide = (.36 - turn * .1) * size, tall = .36;
      const at = (u, v) => [c[0] + u * wide, c[1] + up[1] * v * tall, c[2] + up[2] * v * tall];
      part(c, () => {
        poly(Array.from({ length: 14 }, (_, i) => at(Math.cos(i / 14 * TAU), Math.sin(i / 14 * TAU))), dead > .6 ? '#141019' : '#12352a');
        if (fuel > .15) {
          const lick = Math.sin(cyc) * .08;
          poly([at(-.42, -.45), at(-.36, .1), at(lick, .72 + lick), at(.36, .1), at(.42, -.45), at(0, -.66)], '#2fae5c', false);
          poly([at(-.22, -.4), at(-.16, 0), at(lick, .4), at(.16, 0), at(.22, -.4)], '#e9ffd8', false);
          // Lights are added over everything, so side on, where the near arm hangs in front, this one stays small.
          shine(at(0, 0), (.62 + .2 * fuel) * (1 - turn * .4) * size, `rgba(${glow},${Math.min(.95, .6 * fuel) * (1 - turn * .6)})`);
        }
        // The lantern's iron cage, then ribs closing over it.
        stroke([at(0, .95), at(0, -.8)], .035 * size, '#1b1a24');
        for (const v of [.62, .1, -.42]) for (const s of [-1, 1]) {
          const rib = [at(s * 1.12, v + .2), at(s * .72, v + .02), at(s * .2, v - .16)];
          stroke(rib, .115 * size, ink); stroke(rib, .065 * size, bone);
        }
      }, .24);
    }

    // The head: a small skull pushed down between the shoulders.
    const skull = P(p.head[0], sway * 1.3, p.head[1] + breath);
    const H = (a, b, c) => add(skull, P(a, b, c));
    part(skull, () => {
      fused([[Q(.2, 0, .2), skull, .4 * size, .28 * size, deep]]);
      if (sf > -.45) poly([H(.02, -.12, -.1), H(.2, -.09, -.2), H(.22, 0, -.23), H(.2, .09, -.2), H(.02, .12, -.1)], '#a79f86');
      fused([[H(-.04, 0, .05), H(.04, 0, .04), .42 * size, .38 * size, bone], [H(.08, 0, -.06), H(.15, 0, -.08), .27 * size, .21 * size, bone]]);
      if (sf > -.45) {
        for (const s of [-1, 1]) {
          poly([H(.18, s * .03, .03), H(.16, s * .14, .06), H(.12, s * .17, -.03), H(.18, s * .06, -.05)], '#101a16');
          if (fuel > .15) { shine(H(.17, s * .09, .01), .17 * size, `rgba(${glow},1)`); disc(H(.17, s * .09, .01), .027 * size, '#f0ffe6', false); }
        }
        for (const s of [-.06, 0, .06]) stroke([H(.2, s, -.12), H(.2, s, -.17)], .025 * size, ink);
      }
      // A cracked lid of stone for a brow.
      block(H(-.03, 0, .2), P(0, .2, 0), P(.2, 0, -.05), P(.01, 0, .05), chunk, slate);
    }, .2);

    // The slabs on its back: a headstone between two broken ones.
    const slab = (f, s, u, w, h, lean, outline, color, detail, bias = 0) => {
      const c = Q(f, s, u), V = add(scale(up, h), scale(side, lean * h)), U = add(scale(side, w), scale(up, -lean * w));
      for (const a of [-1, 1]) for (const b of [-1, 1]) points.push(c.map((v, i) => v + U[i] * a + V[i] * b));
      part(c, () => detail(block(c, U, V, add(scale(fore, -.1), scale(up, .02)), outline, color)), bias + dead * .7);
    };
    for (const s of [-1, 1]) slab(-.32, s * .5, .42, .27, .5, s * .34, broken, slate, on => {
      crack([on(-.2, -.6), on(.15, -.2), on(-.1, .1), on(.1, .4)]);
      if (s > 0) poly([on(-1, .7), on(-.35, 1), on(-.5, .5), on(-.95, .3)], moss, false);
    }, .02);
    slab(-.5, 0, .5, .42, .72, .05, headstone, stone, on => {
      if (sf < .3) {
        // "D M", as on every Roman grave, over lines worn past reading.
        for (const line of [[[-.55, .1], [-.55, .55], [-.25, .45], [-.25, .2], [-.55, .1]], [[.15, .1], [.18, .55], [.36, .25], [.54, .55], [.58, .1]]]) stroke(line.map(v => on(...v)), .05 * size, '#3b3548');
        for (const v of [-.12, -.32]) stroke([on(-.55, v), on(.5, v)], .03 * size, '#5d566c');
      }
      crack([on(.95, .3), on(.55, 0), on(.7, -.3), on(.25, -.55), on(.3, -.95)], .035);
      poly([on(-1, -1), on(-1, -.35), on(-.78, -.55), on(-.6, -.5), on(-.4, -.82), on(-.1, -1)], moss, false);
    }, .06);
    slab(-.46, .04, -.36, .36, .26, -.12, broken, slate, on => stroke([on(-.4, -.6), on(-.1, 0), on(-.3, .5)], .03 * size, ink), .1);
    if (fuel > .15) shine(Q(-.45, 0, -.05), .5 * size, `rgba(${glow},${.28 * Math.min(1, fuel)})`);

    return { points: [...points, skull], pad: .5 * size, draw: paint, look: { rim: '#c9ffd0' }, crown: add(Q(-.2, 0, 1.0), [0, 0, .5 * (1 - dead) + .15]) };
  });

  // How far into a spell's pose: rising through the windup, held on contact, let go in recovery.
  const spelled = (shape, key, anim, t) => shape !== key ? 0 : anim === 'windup' ? ease(t) : anim === 'active' ? 1 : anim === 'recover' ? 1 - ease(t) : 0;
  const flame = (at, wide, tall, sway, colors = ['#e2531c', '#ff9a2e', '#fff0b0']) => colors.forEach((color, i) => {
    const k = 1 - i * .3;
    poly([add(at, [-wide * k, 0, 0]), add(at, [-wide * .7 * k, 0, tall * .5 * k]), add(at, [sway, 0, tall * k]), add(at, [wide * .6 * k, 0, tall * .45 * k]), add(at, [wide * k, 0, 0])], color, i === 0);
  });

  // The Bellows Keeper: a smith whose belly is the furnace itself, with the bellows strapped to his back, a
  // hammer in one hand and a chain with a hook in the other. Joints are [front, side, up].
  creature('bellows-keeper', (facing, anim, t, grow, shape) => {
    const slag = spelled(shape, 'slag', anim, t), stoke = spelled(shape, 'stoke', anim, t), chain = spelled(shape, 'chain', anim, t);
    const casting = shape === 'slag' || shape === 'stoke' || shape === 'chain', thrown = casting && anim !== 'windup';
    if (casting) anim = 'idle';
    const size = 1.34 * grow, P = space(facing, size), { part, paint } = painter(), cyc = t * TAU, sf = Math.sin(facing), cf = Math.cos(facing);
    const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0, run = anim === 'run', stride = Math.sin(cyc);
    const wind = anim === 'windup' ? ease(t) : 0, blow = anim === 'active' ? Math.min(1, .5 + t) : anim === 'recover' ? 1 - ease(t) : 0;
    const hurt = anim === 'hurt' ? 1 - t : 0, stun = anim === 'stun' ? 1 : 0, brace = anim === 'brace' ? 1 : 0, rush = anim === 'dash' ? 1 : 0;
    const breath = anim === 'idle' ? stride * .03 : run ? Math.abs(stride) * .06 : 0;
    const sway = run ? stride * .07 : stun ? stride * .12 : 0;
    const lean = blow * .34 - wind * .16 - hurt * .3 + rush * .3 + stoke * .14 - chain * (thrown ? -.16 : .1);
    const drop = dead * .62 + stun * .16 + blow * .08;
    const skin = '#8e5a4c', soot = '#4a3138', iron = '#5b5560', steel = '#8d8794', dark = '#2c2630', leather = '#6b4229', brass = '#c08a38', glow = '255,130,40';
    const fuel = (1 - dead) * (1 + stoke * .9 + wind * .25 - stun * .4);
    const hip = P(lean * .3, sway * .4, .82 - drop * .6 + breath * .4);
    const chest = P(.04 + lean, sway, 1.46 - drop + breath);
    const points = [];

    for (const side of [-1, 1]) {
      const pace = run ? stride * side : 0, up = run ? Math.max(0, Math.cos(cyc) * side) * .15 : 0;
      const top = add(hip, P(0, side * .3, -.05)), foot = P(.06 + pace * .3 + dead * .45, side * (.42 + dead * .12), .09 + up);
      const knee = add(lerp(top, foot, .5), P(.16, side * .08, .03));
      points.push(foot);
      part(lerp(top, foot, .6), () => {
        fused([[top, knee, .44 * size, .32 * size, soot], [knee, foot, .3 * size, .26 * size, dark]]);
        block(add(foot, P(.08, 0, 0)), P(0, .17, 0), P(.24, 0, 0), P(0, 0, .09), chunk, iron);
        stroke([add(knee, P(.08, -.12, -.08)), add(knee, P(.1, .12, -.08))], .06 * size, brass);
      }, -.05);
    }

    // The bellows: leather folds between two boards, pumped hard when he stokes.
    const swell = .2 + stoke * (.14 + .1 * Math.sin(t * TAU * 3)) + (anim === 'idle' ? stride * .04 : run ? Math.abs(stride) * .05 : 0) - dead * .1;
    const back = add(chest, P(-.56, 0, .12));
    // The chimney over the shoulder. Its mouth, flame and sparks count toward the picture's size, which is
    // measured before anything is painted.
    const flue = add(back, P(-.06, -.3, .36)), lip = add(back, P(-.14, -.34, .86));
    points.push(add(lip, [0, 0, (.3 + stoke * .5) * size]));
    part(add(back, P(-.1, 0, 0)), () => {
      const layer = (i, wide, color) => block(add(back, P(-.07 - i * swell * .42, 0, 0)), P(0, wide, 0), P(.02, 0, .46 - i * .03), P(.05, 0, 0), headstone, color);
      for (let i = 3; i >= 0; i--) layer(i, i % 3 ? .34 : .46, i % 3 ? (i % 2 ? leather : '#4f2f1f') : '#8a5a34');
      // The chimney, spitting sparks.
      taper(flue, lip, .2 * size, .2 * size, iron);
      taper(add(lip, [0, 0, -.06 * size]), lip, .28 * size, .28 * size, steel);
      if (fuel > .2) {
        flame(add(lip, [0, 0, .02 * size]), .09 * size, (.2 + stoke * .5) * size, Math.sin(cyc * 2) * .08 * size);
        for (let i = 0; i < 4; i++) shine(add(lip, [Math.sin(cyc + i * 2) * .14 * size, 0, (.2 + ((t + i / 4) % 1) * .6) * size]), .07 * size, `rgba(${glow},.8)`);
      }
    }, -.06);

    // The furnace belly: an iron drum, hooped and riveted, with a barred door on the fire.
    const belly = lerp(hip, chest, .42);
    part(belly, () => {
      fused([[hip, belly, .84 * size, 1.14 * size, iron], [belly, chest, 1.14 * size, .9 * size, iron]]);
      fused([[add(chest, P(0, -.34, .08)), add(chest, P(0, .34, .08)), .62 * size, .62 * size, skin]]);
      for (const [h, w] of [[.12, .46], [.8, .52]]) {
        const c = lerp(hip, chest, h);
        const hoop = Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - .5) * 2.7; return add(c, P(Math.cos(a) * w, Math.sin(a) * w, 0)); })
          .filter(v => v[1] - c[1] > -.1 * size);
        if (hoop.length > 1) { stroke(hoop, .1 * size, ink); stroke(hoop, .065 * size, brass); for (const v of hoop) disc(v, .024 * size, '#ffe2a0', false); }
      }
      // Leather straps cross his shoulders.
      for (const side of [-1, 1]) stroke([add(chest, P(.26, side * .34, .28)), add(chest, P(.44, -side * .06, -.08))], .09 * size, leather);
    });
    if (sf > -.5) {
      const near = Math.sign(cf) || 1, turn = Math.abs(cf);
      const c = add(belly, P(.54 - turn * .1, near * turn * .24, .02)), wide = (.34 - turn * .1) * size, tall = .34;
      const at = (u, v) => [c[0] + u * wide, c[1], c[2] + v * tall * size];
      part(c, () => {
        const door = Array.from({ length: 12 }, (_, i) => at(Math.cos(i / 12 * TAU) * 1.12, Math.sin(i / 12 * TAU) * 1.08));
        poly(door, dark);
        poly(Array.from({ length: 12 }, (_, i) => at(Math.cos(i / 12 * TAU) * .84, Math.sin(i / 12 * TAU) * .8)), fuel > .15 ? '#7a1f0e' : '#171216', false);
        if (fuel > .15) {
          flame(at(0, -.72), .52 * wide, (.6 + .2 * fuel) * size * .7, Math.sin(cyc) * .05 * size);
          shine(at(0, 0), (.55 + .3 * fuel) * size * (1 - turn * .4), `rgba(${glow},${Math.min(.95, .55 * fuel) * (1 - turn * .5)})`);
        }
        for (const u of [-.5, 0, .5]) { stroke([at(u, .84), at(u, -.84)], .075 * size, ink); stroke([at(u, .82), at(u, -.82)], .035 * size, steel); }
        stroke([at(-1.05, .05), at(1.05, .05)], .06 * size, ink);
      }, .26);
    }

    // The arms. The right holds the hammer, the left the chain.
    const arm = (side, hand, draw, bias = 0) => {
      const shoulder = add(chest, P(-.04, side * .6, .14));
      const span = hand.map((v, i) => v - shoulder[i]), full = Math.hypot(...span), most = 1.2 * size;
      if (full > most) hand = add(shoulder, scale(span, most / full));
      const elbow = bend(shoulder, hand, add(lerp(shoulder, hand, .5), P(-.35, side * .9, -.1)), .6 * size, .64 * size);
      points.push(shoulder, elbow, hand);
      part(lerp(shoulder, elbow, .6), () => {
        fused([[shoulder, elbow, .46 * size, .34 * size, skin]]);
        disc(add(shoulder, P(0, side * .04, .08)), .24 * size, iron);
        stroke([add(shoulder, P(.18, side * .1, .14)), add(shoulder, P(-.14, side * .14, .18))], .045 * size, brass);
      }, .03);
      part(lerp(elbow, hand, .6), () => {
        fused([[elbow, hand, .32 * size, .24 * size, skin]]);
        taper(lerp(elbow, hand, .4), lerp(elbow, hand, .85), .3 * size, .27 * size, leather);
        disc(hand, .15 * size, soot);
      }, .08);
      draw(hand, bias);
    };
    const swing = run ? -stride : 0;
    const rest = P(.36 + swing * .34, -.82, .78 - drop * .7);
    // Staggered, the hammer head and the hook lie on the sand rather than sink into it.
    let right = rest, head = P(.6 + swing * .34, -.9, stun ? .21 : .16);
    if (anim === 'windup') { right = lerp(rest, P(-.1, -.42, 2.34), wind); head = lerp(head, P(-.72, -.3, 2.74), wind); }
    if (anim === 'active' || anim === 'recover') { right = lerp(rest, P(1.04, -.34, .66), blow); head = lerp(head, P(1.66, -.26, .18), blow); }
    if (dead) { right = lerp(rest, P(.5, -1.0, .16), dead); head = lerp(head, P(1.15, -1.05, .12), dead); }
    arm(-1, right, hand => {
      const along = head.map((v, i) => v - hand[i]), d = unit(along);
      const butt = add(hand, scale(d, -.3 * size));
      points.push(head, butt);
      part(lerp(hand, head, .5), () => { taper(butt, head, .1 * size, .12 * size, '#5a3b26'); }, .1);
      part(head, () => {
        const face = block(head, P(0, .24, 0), P(.2, 0, 0), P(0, 0, .2), chunk, steel);
        stroke([face(-.6, -.5), face(.6, .5)], .025 * size, iron);
        if (fuel > .15) shine(head, .38 * size, `rgba(${glow},${.25 + wind * .4})`);
      }, .14);
    });

    // The left hand: chain coiled at rest, whirled overhead and flung for Hot Chain, a ladle of iron for Slag Toss.
    const hang = P(.34 - swing * .34, .86, .8 - drop * .7);
    let left = hang;
    if (chain) left = lerp(hang, thrown ? P(1.16, .26, 1.34) : P(-.06, .62, 2.2), chain);
    if (slag) left = lerp(hang, thrown ? P(.96, .42, 2.1) : P(-.6, .8, .7), slag);
    if (stoke) left = lerp(hang, P(.1, 1.14, 1.7), stoke);
    if (brace) left = P(.72, .4, 1.3);
    arm(1, left, hand => {
      if (slag && !thrown) {
        const bowl = add(hand, P(-.16, .06, -.22));
        part(bowl, () => {
          stroke([hand, bowl], .07 * size, iron);
          block(bowl, P(0, .2, 0), P(.2, 0, 0), P(0, 0, .13), chunk, dark);
          disc(add(bowl, P(0, 0, .15)), .15 * size, '#ff8a1e');
          disc(add(bowl, P(.02, 0, .17)), .08 * size, '#ffe59a', false);
          shine(add(bowl, P(0, 0, .2)), (.3 + slag * .3) * size, `rgba(${glow},.95)`);
        }, .2);
        return;
      }
      // Links, then the hook. Whirled, it circles over his head; thrown, it runs straight out.
      const whirl = chain && !thrown ? chain : 0, fling = chain && thrown ? chain : 0;
      const turn = t * TAU * 1.5;
      const tip = fling ? lerp(hang, P(2.1, .1, 1.1), fling)
        : whirl ? add(hand, P(Math.cos(turn) * .9 * whirl, Math.sin(turn) * .9 * whirl, .2 - (1 - whirl) * .8))
          : add(hand, P(.16 + rush * -.5, .1, -.62));
      if (stun) tip[2] = Math.max(tip[2], .19 * size);
      points.push(tip);
      part(lerp(hand, tip, .5), () => {
        const slack = fling || whirl ? 0 : .16;
        for (let i = 0; i <= 9; i++) {
          const u = i / 9, v = add(lerp(hand, tip, u), [0, 0, -Math.sin(u * Math.PI) * slack * size]);
          disc(v, (i % 2 ? .05 : .064) * size, i % 2 ? steel : iron);
        }
        stroke([tip, add(tip, P(.12, 0, -.06)), add(tip, P(.06, 0, -.18)), add(tip, P(-.07, 0, -.1))], .07 * size, ink);
        stroke([tip, add(tip, P(.12, 0, -.06)), add(tip, P(.06, 0, -.18)), add(tip, P(-.07, 0, -.1))], .038 * size, '#ff9a3a');
        shine(tip, (.2 + (whirl || fling) * .25) * size, `rgba(${glow},.85)`);
      }, .12);
    });

    // The head: an iron mask with a slit of fire, over a beard burnt to wire.
    const skull = add(chest, P(.3 + blow * .1 - hurt * .18 + stoke * .08, sway * .5, .58 - dead * .28 - stun * .14));
    const H = (a, b, c) => add(skull, P(a, b, c));
    part(skull, () => {
      fused([[add(chest, P(.08, 0, .24)), skull, .42 * size, .34 * size, skin]]);
      disc(skull, .25 * size, skin);
      if (sf > -.45) {
        poly([H(.16, -.19, -.08), H(.34, -.08, -.3), H(.3, 0, -.46), H(.34, .08, -.3), H(.16, .19, -.08)], '#241c22');
        const visor = block(H(.2, 0, .04), P(0, .2, 0), P(.02, 0, .17), P(.09, 0, 0), headstone, iron);
        if (fuel > .15) { stroke([visor(-.66, .16), visor(.66, .16)], .06 * size, ink); stroke([visor(-.58, .16), visor(.58, .16)], .032 * size, '#ffb02e'); shine(visor(0, .16), .2 * size, `rgba(${glow},.9)`); }
        for (const u of [-.3, 0, .3]) stroke([visor(u, -.2), visor(u, -.7)], .025 * size, ink);
      }
      disc(H(-.02, 0, .17), .2 * size, dark);
      stroke([H(-.2, 0, .1), H(-.02, 0, .34), H(.2, 0, .24)], .05 * size, brass);
    }, .24);

    if (fuel > .15) shine(belly, .9 * size, `rgba(${glow},${.14 + stoke * .2})`);
    points.push(add(skull, [0, 0, .4 * size]), P(-1.0, 0, 1.6), P(.7, .6, 0), P(-.6, -.6, 0));
    return { points, pad: .45 * size, draw: paint, look: { rim: '#ffb35a' }, crown: add(skull, [0, 0, .5 * size]) };
  });

  // The Pale Warden: a tall hooded keeper with no face, the keys of the last gate at his belt and a lantern on
  // his staff. He stands a hand above the ground.
  creature('pale-warden', (facing, anim, t, grow, shape) => {
    const light = spelled(shape, 'light', anim, t), judge = spelled(shape, 'judge', anim, t), gaze = spelled(shape, 'gaze', anim, t);
    if (shape === 'light' || shape === 'judge' || shape === 'gaze') anim = 'idle';
    const size = 1.4 * grow, P = space(facing, size), { part, paint } = painter(), cyc = t * TAU, sf = Math.sin(facing), cf = Math.cos(facing);
    const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0, run = anim === 'run', stride = Math.sin(cyc);
    const wind = anim === 'windup' ? ease(t) : 0, blow = anim === 'active' ? Math.min(1, .5 + t) : anim === 'recover' ? 1 - ease(t) : 0;
    const hurt = anim === 'hurt' ? 1 - t : 0, stun = anim === 'stun' ? 1 : 0, brace = anim === 'brace' ? 1 : 0, rush = anim === 'dash' ? 1 : run ? .4 : 0;
    const float = anim === 'idle' || run ? stride * .045 : 0;
    const sway = run ? stride * .05 : stun ? stride * .14 : 0;
    const lean = blow * .3 - wind * .14 - hurt * .28 + rush * .22 + gaze * .2 - judge * .08;
    const drop = dead * 1.5 + stun * .2;
    const robe = '#4a4778', deep = '#2c2a4c', pale = '#d9d3c0', gold = '#d8ae52', bone = '#e8e2cc', glow = '255,232,160', cold = '190,235,255';
    const fire = (1 - dead) * (1 + judge * .8 + light * .6 - stun * .4);
    const base = P(lean * .1 - rush * .12, sway * .3, Math.max(.02, .2 + float - dead * .2));
    const waist = P(lean * .55, sway * .7, Math.max(.16, 1.12 + float - drop * .7));
    const chest = P(lean, sway, Math.max(.3, 1.86 + float - drop));
    const points = [];

    // Pale light pools under the hem, where feet would be.
    part(P(0, 0, 0), () => { if (dead < .7) shine(P(0, 0, .08), .7 * size, `rgba(${cold},${.45 * (1 - dead)})`); }, -.5);

    // The robe: a long bell with a ragged hem, folds and a gilt edge down the front.
    const ring = (c, r, n, lift) => Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU;
      return add(c, [Math.cos(a) * r * size, Math.sin(a) * r * size, lift(a, i)]);
    });
    part(waist, () => {
      const spread = .66 + dead * .34;
      fused([[base, waist, spread * 1.7 * size, .56 * size, robe], [waist, chest, .56 * size, .82 * size, robe]]);
      for (const p of ring(base, spread, 16, (a, i) => (i % 2 ? -.14 : .02) * size * (1 - dead) + Math.sin(cyc + a * 3) * .025 * size)) {
        if (p[1] - base[1] > -.2 * size) taper(add(lerp(base, waist, .22), [(p[0] - base[0]) * .7, (p[1] - base[1]) * .7, 0]), p, .24 * size, .03 * size, p[0] < base[0] ? robe : deep, false);
      }
      for (const b of [-.3, -.1, .14, .34]) stroke([add(waist, P(.2, b * .5, -.1)), add(base, P(.5 - Math.abs(b) * .5, b * 1.3, .04))], .045 * size, deep);
      if (sf > -.4) {
        const turn = cf * .12;
        const front = [add(chest, P(.34, -.03, -.05)), add(waist, P(.28 - turn, 0, 0)), add(base, P(.6 - turn, 0, .04))];
        stroke(front, .16 * size, ink); stroke(front, .11 * size, pale); stroke(front, .035 * size, gold);
      }
    });
    // Belt and keys.
    part(add(waist, P(.25, .2, -.05)), () => {
      const belt = ring(waist, .3, 14, () => 0).filter(p => p[1] - waist[1] > -.12 * size).sort((a, b) => a[0] - b[0]);
      if (belt.length > 1) { stroke(belt, .12 * size, ink); stroke(belt, .075 * size, gold); }
      const hook = add(waist, P(.26, .24, -.04)), swing = Math.sin(cyc) * .06 + rush * -.2;
      for (let k = 0; k < 3; k++) {
        const end = add(hook, P(swing + (k - 1) * .02, (k - 1) * .11, -.34 - (k % 2) * .1));
        stroke([hook, end], .05 * size, ink); stroke([hook, end], .025 * size, gold);
        disc(end, .045 * size, gold); disc(end, .018 * size, ink, false);
      }
    }, .14);

    // A mantle over the shoulders.
    part(add(chest, P(0, 0, .12)), () => {
      fused([[add(chest, P(-.02, -.42, .06)), add(chest, P(-.02, .42, .06)), .46 * size, .46 * size, deep]]);
      const hem = [add(chest, P(-.02, -.62, -.1)), add(chest, P(.3, -.28, -.16)), add(chest, P(.36, 0, -.28)), add(chest, P(.3, .28, -.16)), add(chest, P(-.02, .62, -.1))];
      stroke(hem, .1 * size, ink); stroke(hem, .06 * size, gold);
    }, .1);

    // Arms: wide sleeves and bone hands.
    const arm = (side, hand) => {
      const shoulder = add(chest, P(-.04, side * .48, .02));
      const span = hand.map((v, i) => v - shoulder[i]), full = Math.hypot(...span), most = 1.1 * size;
      if (full > most) hand = add(shoulder, scale(span, most / full));
      const elbow = bend(shoulder, hand, add(lerp(shoulder, hand, .5), P(-.3, side * .8, -.3)), .56 * size, .6 * size);
      points.push(shoulder, elbow, hand);
      part(lerp(shoulder, hand, .55), () => {
        fused([[shoulder, elbow, .34 * size, .3 * size, robe], [elbow, lerp(elbow, hand, .78), .28 * size, .46 * size, robe]]);
        const cuff = lerp(elbow, hand, .76);
        stroke([add(cuff, [-.19 * size, 0, .05 * size]), add(cuff, [0, 0, -.14 * size]), add(cuff, [.19 * size, 0, .05 * size])], .055 * size, gold);
        disc(hand, .1 * size, bone);
        for (const s of [-.07, 0, .07]) taper(hand, add(hand, P(.13, s, -.08 + gaze * .14)), .045 * size, .012 * size, bone);
      }, .08);
      return hand;
    };
    // The staff and its lantern, in the right hand.
    const rest = P(.34, -.72, 1.34 - drop * .7);
    let right = rest, top = P(.42, -.86, 3.06 - drop), foot = P(.24, -.62, .08);
    const pose = (k, hand, tip, butt) => { right = lerp(right, hand, k); top = lerp(top, tip, k); foot = lerp(foot, butt, k); };
    if (anim === 'windup') pose(wind, P(-.16, -.7, 1.72), P(-.86, -.82, 2.86), P(.5, -.6, .7));
    if (anim === 'active' || anim === 'recover') pose(blow, P(.8, -.3, 1.3), P(1.86, -.1, 1.1), P(-.5, -.6, 1.48));
    if (light) pose(light, P(.74, -.36, 1.62), P(1.34, -.3, 2.62), P(-.04, -.46, .5));
    if (judge) pose(judge, P(.28, -.34, 2.32), P(.3, -.3, 3.86), P(.24, -.4, .8));
    if (brace) pose(1, P(.64, -.2, 1.5), P(.6, .52, 2.5), P(.7, -.9, .4));
    if (dead) pose(dead, P(.4, -.9, .14), P(1.6, -1.0, .14), P(-.7, -.8, .08));
    right = arm(-1, right);
    points.push(top, foot, add(top, [0, 0, .5 * size]));
    part(lerp(foot, top, .5), () => {
      taper(foot, top, .09 * size, .09 * size, '#6e5a3a');
      for (const u of [.2, .72]) taper(lerp(foot, top, u), lerp(foot, top, u + .05), .13 * size, .13 * size, gold);
    }, .12);
    part(top, () => {
      const L = (u, v) => [top[0] + u * size, top[1], top[2] + v * size];
      poly([L(-.19, -.02), L(.19, -.02), L(.24, .34), L(.13, .44), L(-.13, .44), L(-.24, .34)], fire > .15 ? '#8a6a2a' : '#1d1a26');
      if (fire > .15) {
        flame(L(0, .04), .12 * size, (.3 + judge * .16 + light * .12) * size, Math.sin(cyc) * .05 * size, ['#e0a93a', '#ffe28a', '#ffffff']);
        shine(L(0, .2), (.55 + .35 * Math.max(judge, light)) * size, `rgba(${glow},${Math.min(.95, .7 * fire)})`);
      }
      for (const u of [-.2, 0, .2]) stroke([L(u, -.02), L(u * 1.2, .36)], .032 * size, ink);
      stroke([L(-.24, 0), L(.24, 0)], .08 * size, gold);
      poly([L(-.26, .38), L(0, .6), L(.26, .38)], gold);
      disc(L(0, .62), .05 * size, gold);
    }, .16);
    // The left hand, open: thrust forward for Cold Gaze, lifted with the staff for Judgement.
    let left = P(.42, .66, 1.14 - drop * .8);
    if (gaze) left = lerp(left, P(1.1, .34, 1.86), gaze);
    if (judge) left = lerp(left, P(.2, .78, 2.5), judge);
    if (anim === 'windup' || anim === 'active') left = lerp(left, P(.6, -.2, 1.5), wind || blow);
    left = arm(1, left);
    if (light + judge > 0) part(left, () => shine(left, (.2 + .2 * Math.max(light, judge)) * size, `rgba(${glow},.9)`), .2);

    // The hood, peaked and empty but for two cold lights.
    const skull = add(chest, P(.14 + gaze * .22 + blow * .1 - hurt * .2, sway * .5, .5 - dead * .2 - stun * .14));
    const H = (a, b, c) => add(skull, P(a, b, c));
    part(skull, () => {
      fused([[add(chest, P(0, 0, .2)), skull, .56 * size, .56 * size, deep], [skull, H(-.2, 0, .1), .58 * size, .42 * size, robe]]);
      poly([H(-.2, -.2, .14), H(-.42, 0, .44 - hurt * .2), H(-.2, .2, .14), H(.02, 0, .26)], robe);
      if (sf > -.5) {
        const near = Math.sign(cf) || 1, turn = Math.abs(cf);
        const c = H(.22 - turn * .08, near * turn * .1, -.02);
        const F = (u, v) => [c[0] + u * size * (1 - turn * .35), c[1], c[2] + v * size];
        const mouth = [F(-.17, -.16), F(-.2, .06), F(-.11, .2), F(0, .25), F(.11, .2), F(.2, .06), F(.17, -.16), F(0, -.24)];
        poly(mouth, '#0b0a18');
        stroke([...mouth.slice(0, 7)], .065 * size, gold);
        if (dead < .7) for (const s of [-1, 1]) {
          if (turn > .9 && s !== near) continue;
          shine(F(s * .075, .02), (.14 + gaze * .2) * size, `rgba(${cold},1)`);
          disc(F(s * .075, .02), (.028 + gaze * .012) * size, '#f2feff', false);
        }
      }
    }, .3);

    points.push(add(skull, [0, 0, .5 * size]), P(-.9, .6, 0), P(.9, -.6, 0), P(-.6, -.7, 0), P(.6, .7, 0));
    return { points, pad: .5 * size, draw: paint, look: { rim: '#fff0b8' }, crown: add(skull, [0, 0, .6 * size]) };
  });
})(this);
