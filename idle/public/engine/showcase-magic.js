// The wizard's spells, drawn with the sparks of the 3D showcase. The bout supplies the
// shots, the moment of each impact and the frozen pose. All trails and glows are visual.
(function () {
  const { dark } = window.HadesShowcaseBats;
  const TURN = Math.PI * 2, K = .64, rand = (a, b) => a + Math.random() * (b - a);
  const LIGHTNING = .42, JITTER = .055, SKY = 11, GROWS = .13, SPREAD = .30;
  const GOLD = '#ffc04e', ICE = '#83eaff', SOUL = '#4dffbd', WHITE = '#fffef5';
  const clamp = t => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;

  function glow(ctx, x, y, radius, color, strength) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(.38, color + '64');
    light.addColorStop(1, color + '00');
    ctx.fillStyle = light;
    ctx.globalAlpha = strength;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // A small four-point glint with curved sides, used for the frost and the sun.
  function glint(ctx, x, y, size, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size * .72, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size * .72, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.fill();
  }

  // Split a stroke into shorter and shorter segments. Branches grow from the same
  // points as the main channel and always taper away from it.
  function fork(from, to, depth, roughness) {
    if (!depth) return [from, to];
    const mid = [mix(from[0], to[0], .5) + rand(-roughness, roughness), mix(from[1], to[1], .5)];
    return [...fork(from, mid, depth - 1, roughness * .57).slice(0, -1), ...fork(mid, to, depth - 1, roughness * .57)];
  }

  function discharge() {
    const trunk = fork([0, 1.4], [rand(-1, 1), SKY], 6, 1.1);
    const branches = [9, 18, 30, 45, 54].map((i, k) => {
      const [x, z] = trunk[i], side = k % 2 ? 1 : -1;
      const branch = fork(trunk[i], [x + side * rand(1.2, 2.8), z - rand(1, 2.8)], 4, .45);
      return [branch, fork(branch[7], [branch[7][0] + side * .8, branch[7][1] + .7], 3, .24)];
    });
    return [trunk, ...branches.flat()];
  }

  function lightning(ctx, { x, y, age, ways }, sx, sy, unit) {
    const left = 1 - age / LIGHTNING;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [i, way] of ways.entries()) {
      ctx.beginPath();
      for (const [k, [aside, z]] of way.entries()) ctx[k ? 'lineTo' : 'moveTo'](sx(x + aside), sy(y, z));
      for (const [wide, color, alpha] of [[.42, '#435bff', .24], [.14, '#6dd9ff', .65], [.052, WHITE, 1]]) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha * left * (i ? .58 : 1);
        ctx.lineWidth = Math.max(.65, unit * wide * (i ? .34 : 1) * (.4 + .6 * left));
        ctx.stroke();
      }
    }
    glow(ctx, sx(x), sy(y, 1.4), unit * 1.55, '#76c0ff', .85 * left);
    ctx.restore();
  }

  // Always draw the head at the actual shot. The trail follows the path it flew,
  // including the turn of a seeking spell and the drop from the lantern.
  function missile(ctx, { p, trail, age }, sx, sy, unit) {
    const fire = p.flame, color = fire ? '#ff6421' : p.frost ? ICE : SOUL;
    const x = sx(p.x), y = sy(p.y, trail[0].z), angle = Math.atan2(p.vy * K, p.vx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, spot] of trail.entries()) {
      const left = 1 - i / trail.length;
      const px = sx(spot.x), py = sy(spot.y, spot.z);
      glow(ctx, px, py, unit * (.25 + .48 * left), color, left * .75);
      if (fire) glow(ctx, px, py, unit * .28 * left, GOLD, .8 * left);
      else glint(ctx, px, py + Math.sin(i * 2 + age * 24) * .18 * unit, unit * .14 * left, left);
    }
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(unit, unit);
    glow(ctx, 0, 0, .85, color, .9);
    ctx.globalAlpha = 1;
    if (fire) {
      // The white core tumbles inside a corona of curling tongues.
      for (let i = 0; i < 9; i++) {
        const a = i * TURN / 9 + age * 9, side = Math.sin(a) * .25;
        ctx.fillStyle = i % 2 ? '#ff7c20' : GOLD;
        ctx.globalAlpha = .7;
        ctx.beginPath();
        ctx.moveTo(.12, side);
        ctx.bezierCurveTo(-.12, side * 2, -.38, side, -.65 - .28 * Math.cos(a), side * 1.6);
        ctx.quadraticCurveTo(-.25, side * .55, .12, side);
        ctx.fill();
      }
      glow(ctx, .08, 0, .4, '#fff5a0', 1);
    } else {
      // Two intertwined streams wrap around a point of light.
      ctx.strokeStyle = color;
      ctx.lineWidth = .04;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(.3, 0);
        ctx.bezierCurveTo(-.12, side * .54, -.38, -side * .54, -.98, side * .14);
        ctx.stroke();
      }
      if (p.frost) {
        ctx.strokeStyle = WHITE;
        ctx.beginPath();
        ctx.moveTo(-.58, 0);
        ctx.lineTo(.38, 0);
        ctx.stroke();
      }
    }
    glint(ctx, .08, 0, fire ? .24 : .34, 1);
    ctx.restore();
  }

  // Light follows a curved path back to the caster's chest. The tail stays at
  // the point of impact while the head races home.
  function returning(ctx, { from, to, age }, sx, sy, unit) {
    const t = clamp(age / .4), x = sx(from.x), y = sy(from.y, 1.4), dx = sx(to.x) - x, dy = sy(to.y, 1.55) - y;
    const length = Math.max(unit, Math.hypot(dx, dy)), bend = (dx < 0 ? -1 : 1) * unit * 1.35;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const u = clamp(t - i * .019), arc = bend * Math.sin(u * Math.PI);
      const px = x + dx * u + dy / length * arc, py = y + dy * u - dx / length * arc;
      ctx[i ? 'lineTo' : 'moveTo'](px, py);
      glow(ctx, px, py, unit * (.4 - i * .012), SOUL, (1 - i / 24) * (1 - t * .6));
      glint(ctx, px, py, unit * (.2 - i * .008), 1 - t * .6);
    }
    ctx.strokeStyle = SOUL;
    ctx.lineWidth = unit * .045;
    ctx.stroke();
    ctx.restore();
  }

  // Sunburst starts as a tightening halo, then races out in a low wave.
  function sun(ctx, { x, y, age, radius, part }, sx, sy, unit) {
    const charging = part !== undefined, t = charging ? part : clamp(age / SPREAD);
    const r = charging ? 1.6 - t * 1.2 : .25 + t * radius;
    const light = charging ? .35 + .5 * t : clamp(1 - (age - SPREAD) / .32);
    ctx.save();
    ctx.translate(sx(x), sy(y, .12));
    ctx.scale(unit, unit * K);
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(t * 1.6);
    for (const [width, color, alpha] of [[.56, '#ff8118', .28], [.16, GOLD, .8], [.045, WHITE, 1]]) {
      ctx.globalAlpha = light * alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TURN);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = i * TURN / 24, length = (i % 2 ? .34 : .65) * light;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      ctx.globalAlpha = light;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = .04;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px * (1 + length / r), py * (1 + length / r), px - Math.sin(a) * .48, py + Math.cos(a) * .48);
      ctx.stroke();
      glint(ctx, px, py, .22 * light, light);
    }
    ctx.restore();
  }

  // The ice grows up from the feet, with a transparent centre and frost
  // spreading inward from the rim. Keep the fighter's pose readable through it.
  function ice(ctx, { x, y }, age, sx, sy, unit) {
    const grown = clamp(age / GROWS) ** .5;
    ctx.save();
    ctx.translate(sx(x), sy(y, 0));
    ctx.scale(unit, unit);
    const rim = ctx.createLinearGradient(-1, 0, 1, 0);
    for (const [at, color] of [[0, '#aeffffcc'], [.12, '#5ddaff88'], [.34, '#157ef036'], [.65, '#14aafa22'], [.90, '#75eaff99'], [1, '#eaffffcc']]) rim.addColorStop(at, color);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-1.06, -grown, -.88, -2.35 * grown, -.52, -2.48 * grown);
    ctx.quadraticCurveTo(.12, -2.78 * grown, .64, -2.35 * grown);
    ctx.bezierCurveTo(.88, -2.12 * grown, 1.04, -grown, 1, 0);
    ctx.ellipse(0, 0, 1, .52, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 1.3, '#38c4ff', .58);
    ctx.strokeStyle = '#9decff';
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, side = Math.cos(a), base = Math.sin(a) * .49;
      const height = (.54 + .47 * Math.cos(i * 4.7) ** 2 + .75 * Math.abs(side)) * grown;
      const px = side * .94, tip = px * .76, top = base - height;
      ctx.globalAlpha = .25 + .22 * Math.sin(i * 5 + age * 4);
      ctx.lineWidth = .034;
      ctx.beginPath();
      ctx.moveTo(px, base);
      ctx.quadraticCurveTo(px * 1.06, base - height * .6, tip, top);
      for (let j = 1; j < 5; j++) {
        const t = j / 5, mid = mix(px, tip, t) + px * .14 * t * (1 - t);
        for (const sign of [-1, 1]) {
          ctx.moveTo(mid, base - height * t);
          ctx.lineTo(mid + sign * .15, base - height * t - .14 * grown);
        }
      }
      ctx.stroke();
      glint(ctx, tip, top, .12, .5 + .5 * Math.cos(i + age * 8));
    }
    ctx.restore();
  }
  // The fire blooms outward from the hit. Blink winds in at the old spot
  // and unwinds at the new one, with a different height for each strand.
  function swirl(ctx, { x, y, age, direction, color }, sx, sy, unit) {
    const t = age / .45, radius = .32 + (direction < 0 ? 1 - t : t) * 1.15;
    ctx.save();
    ctx.translate(sx(x), sy(y, 1.3));
    ctx.scale(unit, unit);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, radius * 1.4, color, .6 * (1 - t));
    for (let i = 0; i < 7; i++) {
      const a = i * TURN / 7 + direction * t * 5, height = .7 + .3 * Math.sin(i * 4);
      ctx.globalAlpha = (1 - t) * .8;
      ctx.strokeStyle = color;
      ctx.lineWidth = .055 * (1 - t);
      ctx.beginPath();
      for (let j = 0; j < 12; j++) {
        const angle = a - direction * j * .11, r = radius * (1 - j * .04);
        ctx[j ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r * height);
      }
      ctx.stroke();
      glint(ctx, Math.cos(a) * radius, Math.sin(a) * radius * height, .16 * (1 - t), 1 - t);
    }
    ctx.restore();
  }

  /** `tools` are the sparks' own: spit, puff, chip, flash, and `particles()`, where they all go. */
  function conjure({ spit, puff, chip, flash, particles }) {
    let bolts = [], casts = [], iced = [], waves = [], returns = [], shots = [], swirls = [];
    const demon = dark({ spit, puff, chip, flash, particles });
    const tracks = new WeakMap();

    function track(p, dt) {
      const start = p.flame ?? p.frost ?? p.siphon;
      const travel = Math.hypot(p.x - start.x, p.y - start.y);
      const z = 1.3 + (p.flame ? .25 : .48) * clamp(1 - travel / 3);
      const shot = tracks.get(p) ?? { p, age: 0, trail: [] };
      tracks.set(p, shot);
      shot.age += dt;
      if (!shot.trail.length) shot.trail.push({ ...start, z: p.flame ? 1.55 : 1.78 });
      if (dt) shot.trail.unshift({ x: p.x, y: p.y, z });
      shot.trail.length = Math.min(shot.trail.length, 9);
      spit(particles(), p.x, p.y, z, 2, { dirX: -p.vx, dirY: -p.vy, speed: 1.6, up: 1.2, gravity: 3, cold: !p.flame });
      p.lit = (p.lit ?? 0) - dt;
      if (p.lit <= 0) {
        p.lit = .06;
        flash(p.x, p.y, z, .35, !p.flame);
      }
      return shot;
    }

    // Fire bursts on a man: tongues of sparks all round and upward, and smoke after them.
    function burst({ x, y }) {
      swirls.push({ x, y, age: 0, direction: 1, color: GOLD });
      spit(particles(), x, y, 1.2, 30, { speed: 3.6, up: 3.4, gravity: 5 });
      puff(particles(), x, y, 6, { speed: 1.4, size: .42, up: 1.6, life: 1.2 });
      flash(x, y, 1.2, 1.5);
    }
    // Where he was the light falls in on itself, and where he is it flies apart.
    function vanish({ from, to }) {
      for (const [i, { x, y }] of [from, to].entries()) {
        swirls.push({ x, y, age: 0, direction: i ? 1 : -1, color: ICE });
        for (const z of [.3, 1.2, 2.1]) spit(particles(), x, y, z, 14, { speed: 2.4, up: 2.2, gravity: -1.5, cold: true });
        puff(particles(), x, y, 5, { speed: 1.5, size: .38 });
        flash(x, y, 1.3, 1.6, true);
      }
    }
    function chill({ x, y }) {
      for (const z of [.4, 1.4]) spit(particles(), x, y, z, 14, { speed: 2.8, up: 2, gravity: 6, cold: true });
      flash(x, y, 1.3, 1.7, true);
    }
    // The block flies apart in splinters of ice.
    function crack({ x, y }) {
      for (const z of [.4, 1.2, 2, 2.7]) {
        spit(particles(), x, y, z, 12, { speed: 4.2, up: 2.4, cold: true });
        for (let i = 0; i < 5; i++) particles().push({
          x, y, z, vx: rand(-3.4, 3.4), vy: rand(-3.4, 3.4), vz: rand(.5, 4), gravity: 11, size: rand(.07, .17), life: rand(.5, .95), age: 0, look: 'chip', turn: rand(0, TURN), roll: rand(-14, 14), dark: 4 + i % 2
        });
      }
      flash(x, y, 1.4, 1.5, true);
    }
    function thunder({ x, y }) {
      bolts.push({ x, y, age: 0, drawn: -1, ways: [] });
      spit(particles(), x, y, .2, 60, { speed: 6.5, up: 4.5, cold: true });
      for (let i = 0; i < 12; i++) puff(particles(), x, y, 1, { dirX: Math.cos(i / 12 * TURN) * 2, dirY: Math.sin(i / 12 * TURN) * 2, speed: 3.4, size: .5, life: 1.2 });
      chip(particles(), x, y, 18);
      flash(x, y, .3, 2.4, true);
      flash(x, y, 1.6, 1.6, true);
    }

    // The circle under him who is meant: it closes in, turns faster and faster, and is whole as the lightning comes.
    function circle(ctx, { x, y, part, fire }, sx, sy, unit) {
      const [line, floor, r] = fire ? ['#ff8a3a', '#d8320c', fire] : ['#7fd0ff', '#2f7fe0', 1.45];
      ctx.save();
      ctx.translate(sx(x), sy(y, 0));
      ctx.scale(unit, unit * K);
      ctx.rotate(part * part * 5);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = line;
      ctx.globalAlpha = .25 + .65 * part;
      ctx.lineWidth = .05 + .04 * part;
      const closing = 3.4 - 1.95 * part;
      for (const far of [r, r * .78, closing]) { ctx.beginPath(); ctx.arc(0, 0, far, 0, TURN); ctx.stroke(); }
      // Two triangles in the ring, drawn line by line.
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i % 3 / 3 * TURN + (i < 3 ? 0 : TURN / 6), b = a + TURN / 3, drawn = Math.max(0, Math.min(1, part * 7 - i));
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo((Math.cos(a) + (Math.cos(b) - Math.cos(a)) * drawn) * r, (Math.sin(a) + (Math.sin(b) - Math.sin(a)) * drawn) * r);
      }
      ctx.stroke();
      ctx.fillStyle = floor;
      ctx.globalAlpha = .30 * part;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TURN);
      ctx.fill();
      ctx.restore();
    }

    return {
      /** Something happened in the fight. Says whether it was magic. */
      hear(e, duel) {
        const f = duel.fighters[e.who];
        if (e.type === 'swing' && e.shape === 'nova' && f.weapon === 'wizardstaff') {
          // The swing reports the distance already covered, not the full radius.
          const radius = window.HadesShowcaseAttacks.lists.wizard.sunburst.around;
          waves.push({ x: f.x, y: f.y, radius, began: duel.time });
          flash(f.x, f.y, .3, 1.8);
          spit(particles(), f.x, f.y, .2, 36, { speed: 5.2, up: 1.5, gravity: 6 });
          return true;
        }
        if (demon.hear(e, duel)) return true;
        if (e.type === 'blink') vanish(e);
        else if (e.type === 'bolt') thunder(e);
        else if (e.type === 'broken') chill(f);
        else if (e.type === 'heal' && e.name === 'Soul Siphon') {
          const from = duel.fighters[e.from];
          returns.push({ from: { x: from.x, y: from.y }, to: f, age: 0 });
          flash(f.x, f.y, 1.5, .6, true);
        } else if (e.magic === 'flame' || e.magic === 'sunburst') burst(f);
        else if (e.magic === 'frost' || e.magic === 'siphon') chill(f);
        else return !!e.magic;
        return true;
      },
      /** Once a picture, before anything is drawn. */
      step(duel, dt) {
        demon.step(duel, dt);
        for (const bolt of bolts) {
          bolt.age += dt;
          if (Math.floor(bolt.age / JITTER) === bolt.drawn) continue;
          bolt.drawn = Math.floor(bolt.age / JITTER);
          bolt.ways = discharge();
        }
        bolts = bolts.filter(({ age }) => age < LIGHTNING);
        // The wave must meet its target even on the first frame of hit-stop.
        for (const wave of waves) wave.age = duel.time - wave.began;
        for (const effect of [...returns, ...swirls]) effect.age += dt;
        swirls = swirls.filter(one => one.age < .45);
        waves = waves.filter(one => one.age < .62);
        returns = returns.filter(one => one.age < .5);
        shots = duel.projectiles.filter(p => p.flame || p.frost || p.siphon).map(p => track(p, dt));
        casts = [];
        for (const f of duel.fighters) {
          const a = f.action;
          if (f.dead || !a?.magic || a.t >= a.windup) continue;
          const part = a.t / a.windup;
          if (a.magic === 'sunburst') casts.push({ x: f.x, y: f.y, part, sun: true });
          if (a.magic !== 'storm') continue;
          const { x, y } = duel.fighters[a.rival];
          casts.push({ x, y, part });
          // What he calls comes up out of the sand round him, and it flickers over his staff.
          const angle = rand(0, TURN), far = rand(.6, 1.5);
          spit(particles(), f.x + Math.cos(angle) * far, f.y + Math.sin(angle) * far, .1, 2 * part, { speed: .3, up: 3, gravity: -4, cold: true });
          if (Math.random() < dt * (4 + part * 12)) flash(f.x + rand(-.2, .4), f.y, 4.2, .35 + part * .8, true);
        }
        casts.push(...demon.marks(duel));
        for (const f of duel.fighters) {
          const now = f.frozenUntil > duel.time && !f.dead;
          if (iced[f.index] && !now) crack(f);
          iced[f.index] = now;
        }
      },
      /** Under everyone. */
      low(ctx, sx, sy, unit) {
        demon.low(ctx, sx, sy, unit);
        for (const one of casts) {
          if (one.sun) sun(ctx, one, sx, sy, unit);
          else circle(ctx, one, sx, sy, unit);
        }
        for (const one of waves) sun(ctx, one, sx, sy, unit);
      },
      /** Over everyone. */
      high(ctx, duel, sx, sy, unit) {
        for (const one of shots) missile(ctx, one, sx, sy, unit);
        for (const one of swirls) swirl(ctx, one, sx, sy, unit);
        for (const one of returns) returning(ctx, one, sx, sy, unit);
        for (const bolt of bolts) lightning(ctx, bolt, sx, sy, unit);
        demon.high(ctx, sx, sy, unit);
      },
      ice,
      clear() {
        bolts = casts = iced = waves = returns = shots = swirls = [];
        demon.clear();
      }
    };
  }

  window.HadesShowcaseMagic = { conjure };
})();
