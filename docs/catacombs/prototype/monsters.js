// Prototype creatures, proven in the real sprite baker (see creatures.jpg). Stage C1 moves this to
// idle/public/engine/monsters.js. It loads after sprites.js and needs the hooks in engine.patch.
(function (root) {
  const { monsters, brushes } = root.HadesSprites;
  const { poly, disc, taper, fused, stroke, shine, mix, ease, add, lerp, ink, K } = brushes;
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

  function hound(o) {
    return (facing, anim, shape, t) => {
      const { size, heads, hide, belly, dark, bone, ember, glow, eye } = o;
      const P = space(facing, size), { part, paint } = painter();
      const run = anim === 'run', cyc = t * Math.PI * 2;
      const crouch = anim === 'windup' ? ease(t) : anim === 'dash' ? .5 : anim === 'stun' ? .55 : 0;
      const spring = anim === 'active' ? ease(Math.min(1, t * 1.3)) : anim === 'recover' ? 1 - ease(t) : 0;
      const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0;
      const hurt = anim === 'hurt' ? 1 - t : 0;
      const breath = anim === 'idle' ? Math.sin(cyc) * .018 : 0;
      const bound = run ? Math.sin(cyc) * .07 : 0;
      const reach = spring * .34 - crouch * .2 - hurt * .16;
      const lift = (.74 + breath + bound - crouch * .16 + spring * .05) * (1 - dead) + .2 * dead;
      const pitch = (run ? Math.cos(cyc) * .09 : 0) - crouch * .13 + spring * .13;
      const roll = dead * .3;
      const hip = P(-.5 + reach * .6, roll, lift - pitch * .5 + crouch * .08);
      const mid = P(-.05 + reach * .8, roll, lift - .05);
      const chest = P(.4 + reach, roll, lift + pitch + .04);
      const jaw = anim === 'windup' ? t * .5 : anim === 'active' ? (t < .55 ? 1 : .15) : anim === 'stun' ? .4 : dead ? .5 : .12;
      const points = [hip, chest, P(1.25 + reach, 0, lift + .5), P(-1.3, .2, lift + .5), P(-1.3, -.2, lift + .3), P(.8, .6, 0), P(.8, -.6, 0), P(-.8, .6, 0), P(-.8, -.6, 0), P(1.1 + reach, heads > 1 ? .7 : .2, lift + .4), P(1.1 + reach, heads > 1 ? -.7 : -.2, lift + .4)];

      const leg = (front, side, phase) => {
        const root0 = P((front ? .38 : -.48) + reach * (front ? 1 : .6), side * .8, lift - .04);
        const swing = run ? Math.sin(cyc + phase) : 0, up = run ? Math.max(0, Math.cos(cyc + phase)) * .2 : 0;
        const x = (front ? .42 : -.52) + swing * .36 + spring * (front ? .42 : -.22) - crouch * (front ? -.12 : .08);
        const foot = dead ? P(x + (front ? .25 : -.2) * dead, side + dead * .5, .05) : P(x, side, .04 + up + spring * (front ? .2 : 0));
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
        const flank = Math.cos(facing) > 0 ? 1 : -1;
        poly([add(mid, P(0, .1 * flank, -.12)), add(chest, P(.05, .16 * flank, -.26)), add(chest, P(-.16, .2 * flank, .02)), add(mid, P(-.02, .13 * flank, .02))], belly, false);
        for (let i = 0; i < 4; i++) {
          const u = .15 + i * .23, a = add(lerp(mid, chest, u), P(0, .1 * flank, .2 + u * .05)), m = add(lerp(mid, chest, u), P(.05, .26 * flank, .02)), b = add(lerp(mid, chest, u), P(-.03, .16 * flank, -.17 - u * .08));
          stroke([a, m, b], .075 * size, ink); stroke([a, m, b], .04 * size, bone);
        }
        const crack = [add(hip, P(-.05, .16 * flank, .1)), add(hip, P(.14, .2 * flank, -.02)), add(hip, P(.22, .19 * flank, .08)), add(mid, P(-.02, .16 * flank, -.04))];
        stroke(crack, .06 * size, '#4a1610'); stroke(crack, .028 * size, ember);
        shine(add(lerp(mid, chest, .55), P(0, .2 * flank, -.04)), .42 * size, `rgba(${glow},.55)`);
      });
      // A burning ridge of spines.
      part(add(mid, P(0, 0, .3)), () => {
        for (let i = 0; i < 8; i++) {
          const u = i / 7, at = u < .5 ? lerp(hip, mid, u * 2) : lerp(mid, chest, u * 2 - 1), tall = (.12 + Math.sin(u * Math.PI) * .1 + u * .1) * (heads > 1 ? 1.25 : 1);
          const base = add(at, P(0, 0, u < .5 ? mix(.2, .13, u * 2) : mix(.13, .27, u * 2 - 1)));
          poly([add(base, P(.07, 0, -.03)), add(base, P(-.12 - bound, 0, tall)), add(base, P(-.07, 0, -.03))], i % 2 ? dark : bone);
          if (i % 2 === 0) shine(add(base, P(-.08, 0, tall * .8)), .1 * size, `rgba(${glow},.5)`);
        }
      }, .1);

      const head = (yaw, side, high) => {
        const ny = Math.sin(yaw), nx = Math.cos(yaw);
        const H = (f, s, u) => P(f * nx - s * ny, f * ny + s * nx, u);
        const skull = add(add(chest, P(.12, side * .5, 0)), H(.34 + spring * .16 - crouch * .05, 0, .24 + high - dead * .42 - crouch * .08 - (anim === 'stun' ? .2 : 0)));
        const at = (f, s, u) => add(skull, H(f, s, u));
        part(add(skull, H(.1, 0, -.1)), () => {
          fused([[add(chest, P(0, side * .3, .04)), at(-.06, 0, 0), .42 * size, .27 * size, hide]]);
          const back = Math.sin(facing + yaw) < -.35;
          const ear = s => poly([at(-.02, s * .1, .1), at(-.2, s * .23, .36), at(-.13, s * .17, .04)], s > 0 ? hide : dark);
          const drop = jaw * .2;
          if (!back) {
            ear(-1); ear(1);
            poly([at(.02, -.11, -.08), at(.36, -.055, -.1 - drop), at(.41, 0, -.12 - drop), at(.36, .055, -.1 - drop), at(.02, .11, -.08), at(.02, 0, -.17 - drop * .4)], dark);
            if (jaw > .3) { poly([at(.05, -.08, -.06), at(.35, 0, -.09 - drop * .8), at(.05, .08, -.06)], '#6d1016', false); shine(at(.16, 0, -.08 - drop * .4), .24 * size, `rgba(${glow},.75)`); }
            for (const s of [-1, 1]) for (const f of [.2, .31]) taper(at(f, s * .055, -.09 - drop * f * 2.4), at(f + .01, s * .06, -.02 - drop * f * 2), .035 * size, .008 * size, bone, false);
          }
          // Bare skull plate over the muzzle.
          fused([[at(0, 0, .01), at(.4, 0, -.045), .28 * size, .13 * size, bone]]);
          poly([at(-.1, -.13, .06), at(.06, -.1, .13), at(.06, .1, .13), at(-.1, .13, .06), at(-.17, 0, .1)], hide);
          if (!back) {
            for (const s of [-1, 1]) {
              poly([at(.05, s * .05, .045), at(.15, s * .055, .05), at(.13, s * .105, -.005), at(.04, s * .12, 0)], ink, false);
              shine(at(.1, s * .085, .025), .13 * size, eye); disc(at(.1, s * .085, .025), .02 * size, '#fff3c0', false);
              for (const f of [.24, .32, .38]) taper(at(f, s * .055, -.09), at(f + .01, s * .06, -.17), .04 * size, .008 * size, '#fff6de', false);
            }
            disc(at(.42, 0, -.02), .035 * size, ink, false);
          } else { ear(-1); ear(1); }
          if (heads > 1) { stroke([add(chest, P(.08, side * .4 - .16, .16)), add(chest, P(.2, side * .4, .02)), add(chest, P(.08, side * .4 + .16, .16))], .11 * size, ink); stroke([add(chest, P(.08, side * .4 - .16, .16)), add(chest, P(.2, side * .4, .02)), add(chest, P(.08, side * .4 + .16, .16))], .06 * size, '#b98a3c'); }
        }, .16);
      };
      if (heads === 3) { head(-.62, -.42, .02); head(.62, .42, .02); head(0, 0, .2); } else head(0, 0, .08);
      return { points, pad: .5 * size, draw: paint, look: { rim: o.rim } };
    };
  }
  monsters['ash-hound'] = hound({ size: 1.05, heads: 1, hide: '#4b3d49', belly: '#9c3a1c', dark: '#2b2230', bone: '#dccfae', ember: '#ff9a3c', glow: '255,120,40', eye: 'rgba(255,190,60,.95)', rim: '#ff9a5a' });
  monsters['gate-hound'] = hound({ size: 1.85, heads: 3, hide: '#3a2f4e', belly: '#7c1f3a', dark: '#1f1830', bone: '#cfc3b4', ember: '#ff5a4a', glow: '255,70,60', eye: 'rgba(255,90,70,.95)', rim: '#c88aff' });

  // A drowned skull adrift in cold fire. It never touches the ground.
  monsters['grave-wisp'] = (facing, anim, shape, t) => {
    const size = 1.1, P = space(facing, size), { part, paint } = painter(), cyc = t * Math.PI * 2;
    const dead = anim === 'dead' ? ease(Math.min(1, t)) : 0;
    const wind = anim === 'windup' ? ease(t) : 0, spit = anim === 'active' ? 1 - t : 0;
    const z = (1.15 + Math.sin(cyc) * (anim === 'idle' || anim === 'run' ? .06 : 0) + wind * .1) * (1 - dead) + .2 * dead, f = spit * .2 - wind * .12;
    const at = (a, b, c) => P(a + f, b, z + c), open = Math.max(wind, spit, dead * .6) * .2;
    const glow = '90,220,255';
    if (dead < .5) part(at(-.3, 0, 0), () => {
      for (const [w, c] of [[1, '#1c6f9c'], [.68, '#3fc0e6'], [.36, '#d2fbff']]) {
        const pts = [];
        for (let i = 0; i <= 10; i++) { const u = i / 10, a = Math.PI * (.0 + u); pts.push(at(-.04 - Math.sin(a) * (.42 + (i % 2) * .34) * w - (anim === 'run' ? Math.sin(a) * .3 * w : 0), Math.cos(a) * .3 * w, (.06 + Math.sin(a) * .3 + (i % 2 ? .16 : 0) * Math.sin(cyc + i)) * w)); }
        poly(pts, c, w === 1);
      }
      for (const [s, l] of [[-.13, .62], [0, .8], [.13, .58]]) taper(at(-.05, s, -.2), at(-.24 - (anim === 'run' ? .25 : 0), s * 1.5 + Math.sin(cyc + s * 9) * .06, -l), .17 * size, .02 * size, '#2f9cc8');
    }, -.3);
    part(at(0, 0, 0), () => {
      fused([[at(-.06, 0, .05), at(.05, 0, .04), .62 * size, .52 * size, '#d9d6bd'], [at(.1, 0, -.12), at(.22, 0, -.15), .34 * size, .24 * size, '#d9d6bd']]);
      if (Math.sin(facing) > -.35) {
        poly([at(.06, -.12, -.24 - open), at(.27, -.09, -.27 - open), at(.27, .09, -.27 - open), at(.06, .12, -.24 - open), at(.1, 0, -.35 - open)], '#a9a68e');
        if (open > .04) shine(at(.2, 0, -.24 - open * .5), (.25 + open) * size, `rgba(${glow},.95)`);
        for (const s of [-1, 1]) {
          poly([at(.24, s * .04, .06), at(.22, s * .19, .1), at(.18, s * .22, -.03), at(.25, s * .07, -.06)], '#0c1520');
          shine(at(.24, s * .125, .02), .2 * size, `rgba(${glow},1)`); disc(at(.24, s * .125, .02), .03 * size, '#eaffff', false);
        }
        poly([at(.28, -.03, -.06), at(.29, 0, .01), at(.28, .03, -.06)], '#0c1520', false);
        for (const s of [-.09, -.03, .03, .09]) stroke([at(.28, s, -.19), at(.28, s, -.25)], .03 * size, '#fffbe6');
        const c = [at(.12, .1, .3), at(.2, .05, .2), at(.16, .13, .14)]; stroke(c, .025 * size, ink);
      }
    });
    shine(at(-.1, 0, .1), .7 * size, `rgba(${glow},.35)`);
    return { points: [at(-1.1, 0, .5), at(.5, .4, .5), at(.5, -.4, -.6), at(-.6, .4, -1), P(0, 0, 0)], pad: .4, draw: paint, look: { rim: '#9ff4ff' } };
  };
})(this);
