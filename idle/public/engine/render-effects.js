// Impacts: particles, blood, floating numbers and what each duel event sets off.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    makeCanvas, mix, noise, bursts, looks, rand, K, bounds, headroom, damageSize, reducedMotion, isPack,
    thrills, reactions, struck, blowKind, blowForce, braced, risen, isBoss, bossColors, chainEnds, trapBurst,
    trapWound, Sprites, specOf, weapons, moves, fallen, hexRgb, sx, sy, warded, furious, glow, ink, orb,
    Z, emerged, clamp, shown
  } = D;

  // Effect art is painted once, like Hades' effect frames, then rotated and stamped.
  function crescentArt(rgb, spread, heavy) {
    const size = 256, c = makeCanvas(size, size), g = c.getContext('2d');
    g.translate(size / 2, size / 2);
    const R = size / 2 - 4, half = spread / 2 + .35;
    const band = (outer, inner, from, color) => {
      g.beginPath();
      g.arc(0, 0, outer, from, half);
      for (let i = 20; i >= 0; i--) {
        const a = mix(from, half, i / 20);
        const r = mix(outer, inner, Math.sin(i / 20 * Math.PI * .62));
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    const fade = (color) => {
      const gradient = g.createLinearGradient(Math.cos(half) * R, Math.sin(half) * R, Math.cos(-half) * R, Math.sin(-half) * R);
      gradient.addColorStop(0, `rgba(${color},.05)`);
      gradient.addColorStop(.75, `rgba(${color},.85)`);
      gradient.addColorStop(1, `rgba(${color},1)`);
      return gradient;
    };
    band(R, R * (heavy ? .34 : .5), -half, fade(rgb));
    band(R * .98, R * (heavy ? .68 : .76), -half + .1, fade('255,240,205'));
    band(R * .95, R * .87, -half + .2, fade('255,255,255'));
    // Torn speed streaks inside the sweep.
    const r = noise(7);
    for (let i = 0; i < 16; i++) {
      const radius = R * (.42 + r() * .5), from = -half + r() * spread * .6;
      g.strokeStyle = `rgba(${rgb},${.25 + r() * .55})`;
      g.lineWidth = 1 + r() * 4;
      g.beginPath();
      g.arc(0, 0, radius, from, from + .25 + r() * .8);
      g.stroke();
    }
    return c;
  }

  function burstArt(rgb) {
    if (bursts.has(rgb)) return bursts.get(rgb);
    const size = 192, c = makeCanvas(size, size), g = c.getContext('2d');
    const r = noise(31);
    g.translate(size / 2, size / 2);
    for (const [scale, color] of [[1, `rgba(${rgb},.95)`], [.62, '#fff2d0'], [.34, '#ffffff']]) {
      g.beginPath();
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * Math.PI * 2;
        const length = (i % 2 ? .14 : .45 + r() * .55) * size / 2 * scale;
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * length, Math.sin(a) * length);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
    }
    bursts.set(rgb, c);
    return c;
  }

  const crescents = new Map();
  function crescent(team, spread, heavy) {
    const key = team + ':' + spread + ':' + heavy;
    if (!crescents.has(key)) crescents.set(key, crescentArt(looks[team].glow, spread, heavy));
    return crescents.get(key);
  }

  // ---- Effects ----

  // Dust, chips and water that start at the floor stay under the bodies: they are kicked up round the
  // feet, and in front they would bury the legs.
  function spray(x, y, z, count, colors, { dirX = 0, dirY = 0, speed = 3, up = 2.5, gravity = 8, size = .06, life = .5, glowing = false, stain = false, kind } = {}) {
    if (stain && S.stage?.blood) return S.stage.blood.shed(S.particles, x, y, z, count, { dirX, dirY, speed, up, gravity, size, life, kind });
    if (!stain && S.stage?.sparks) return S.stage.sparks.shed(S.particles, x, y, z, count, { dirX, dirY, speed, up, size, life, glowing, colors });
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), v = rand(.2, 1) * speed;
      S.particles.push({
        x, y, z, vx: Math.cos(a) * v * .6 + dirX * v, vy: Math.sin(a) * v * .6 + dirY * v, vz: rand(.2, 1) * up,
        gravity, size: size * rand(.6, 1.5), life: life * rand(.6, 1.3), age: 0,
        color: colors[Math.floor(Math.random() * colors.length)], glowing, stain, low: z <= .2 && !glowing && !stain
      });
    }
  }

  const bloods = ['#a3122a', '#c71f35', '#6d0c1e'];

  // The half-unit cells of floor with blood on them, so a smear knows what it starts on without
  // reading pixels back from the canvas.
  const spilled = new Set();
  const cell = (x, y) => Math.floor(x * 2) + ',' + Math.floor(y * 2);
  function soak(x, y, r) {
    if (r < .06) return;
    spilled.add(cell(x, y));
    for (let dx = -r; dx <= r; dx += .5) {
      for (let dy = -r; dy <= r; dy += .5) if (dx * dx + dy * dy <= r * r) spilled.add(cell(x + dx, y + dy));
    }
  }

  // Draws on the blood layer in floor units, turned by a floor angle and foreshortened like the floor.
  function onLayer(x, y, angle, paint) {
    S.decalCtx.save();
    S.decalCtx.translate(x, y * K);
    S.decalCtx.scale(1, K);
    S.decalCtx.rotate(angle);
    paint(S.decalCtx);
    S.decalCtx.restore();
  }

  // A patch of blood. With a stretch above 1 it is drawn out along `dir` from where it landed, and a
  // long one throws a smaller drop ahead.
  function stain(x, y, r, alpha = .75, dir = 0, stretch = 1) {
    if (!S.decalCtx) return;
    if (S.stage?.blood) {
      // A pool is drawn anew in every frame there, and only wets the floor.
      if (alpha > .3) onLayer(x, y, dir, g => S.stage.blood.drop(g, r, alpha, stretch));
      return soak(x, y, r);
    }
    const long = r * Math.sqrt(stretch), wide = r / Math.sqrt(stretch) * (stretch > 1 ? 1.1 : 1);
    onLayer(x, y, dir, g => {
      g.fillStyle = `rgba(${Math.round(rand(80, 125))},8,26,${alpha})`;
      g.beginPath();
      g.ellipse(long - wide, 0, long, wide, 0, 0, Math.PI * 2);
      if (stretch > 2) {
        g.moveTo(long * 2.4 + r * .5, 0);
        g.ellipse(long * 2.4, 0, r * .5, r * .3, 0, 0, Math.PI * 2);
      }
      g.fill();
    });
    soak(x, y, r);
  }

  // Ragged splats thrown along +x, drawn once and stamped turned and scaled: the mass near the left
  // end, with fingers and drops running out to the right.
  let splats = null;
  function makeSplats() {
    return Array.from({ length: 6 }, (_, n) => {
      const r = noise(9173 + n * 631), c = makeCanvas(256, 128), g = c.getContext('2d');
      r(); r();
      g.fillStyle = `rgb(${92 + n * 6},8,26)`;
      const drop = (x, y, long, wide, a) => {
        g.beginPath();
        g.ellipse(x, y, long, wide, a, 0, Math.PI * 2);
        g.fill();
      };
      g.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI * 2, reach = (i % 2 ? .6 : .85) + r() * .45;
        const x = 60 + Math.cos(a) * 30 * reach * (Math.cos(a) > 0 ? 1.6 : 1), y = 64 + Math.sin(a) * 28 * reach;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.fill();
      for (let i = 0; i < 7; i++) {
        const a = (r() - .5) * 1.1, cos = Math.cos(a), sin = Math.sin(a), len = 55 + r() * 85, w = 3 + r() * 6;
        const bx = 60 + cos * 20, by = 64 + sin * 20;
        g.beginPath();
        g.moveTo(bx - sin * w, by + cos * w);
        g.lineTo(60 + cos * len, 64 + sin * len * .8);
        g.lineTo(bx + sin * w, by - cos * w);
        g.fill();
        const past = len + 10 + r() * 25, size = 2 + r() * 4;
        drop(60 + cos * past, 64 + sin * past * .8, size * 1.8, size, a);
      }
      for (let i = 0; i < 9; i++) drop(30 + r() * 110, 14 + r() * 100, 1.5 + r() * 2.5, 1.5 + r() * 1.5, 0);
      return c;
    });
  }

  // The heavy blow's splat: `long` units thrown from (x, y) along the floor angle `dir`.
  function splat(x, y, dir, long, alpha = .8) {
    if (!S.decalCtx) return;
    const art = S.stage?.blood?.splats ?? (splats ||= makeSplats());
    onLayer(x, y, dir, g => {
      if (Math.random() < .5) g.scale(1, -1);
      g.globalAlpha = alpha;
      g.drawImage(art[Math.floor(Math.random() * art.length)], -long * .23, -long * .25, long, long * .5);
    });
    for (let d = 0; d <= long * .5; d += .4) soak(x + Math.cos(dir) * d, y + Math.sin(dir) * d, .35);
  }
  const shoved = new Map();

  // Three thin streaks from one floor point to the next, fading with the distance already covered.
  function drag(from, to, covered, reach) {
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
    if (!S.decalCtx || length < .01) return;
    const px = -dy / length, py = dx / length, pieces = Math.ceil(length / .25);
    S.decalCtx.save();
    S.decalCtx.scale(1, K);
    for (let i = 0; i < pieces; i++) {
      const fade = 1 - (covered + length * i / pieces) / reach;
      if (fade <= 0) break;
      for (const [off, wide, strength] of [[0, .26, .65], [-.23, .08, .55], [.2, .06, .5]]) {
        S.decalCtx.strokeStyle = `rgba(98,8,26,${strength * fade})`;
        S.decalCtx.lineWidth = wide * (.5 + fade * .5);
        S.decalCtx.beginPath();
        S.decalCtx.moveTo(from.x + dx * i / pieces + px * off, from.y + dy * i / pieces + py * off);
        S.decalCtx.lineTo(from.x + dx * (i + 1) / pieces + px * off, from.y + dy * (i + 1) / pieces + py * off);
        S.decalCtx.stroke();
      }
    }
    S.decalCtx.restore();
  }

  function updateSmears(duel) {
    for (const s of S.smears) {
      const f = duel.fighters[s.who], to = { x: f.x, y: f.y };
      drag(s.at, to, s.covered, s.reach);
      s.covered += Math.hypot(to.x - s.at.x, to.y - s.at.y);
      s.at = to;
    }
    S.smears = S.smears.filter(s => duel.time < s.until);
  }

  // Old blood darkens: every 6 s of bout time the whole layer takes a thin coat of dark brown.
  function dryBlood(duel) {
    const age = Math.floor(duel.time / 6);
    if (age > S.dried && S.decalCtx) {
      S.decalCtx.save();
      S.decalCtx.globalCompositeOperation = 'source-atop';
      S.decalCtx.fillStyle = 'rgba(34,14,8,.14)';
      S.decalCtx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      S.decalCtx.restore();
    }
    S.dried = age;
  }

  // Floating text. size is relative to a normal callout; big ones live a little longer. Text on the
  // same fighter a moment apart stacks upward instead of printing over the last one.
  function floater(who, text, color, size = 1, tag = '') {
    // A pack repeats the same words blow after blow; said once, they stay readable.
    if (S.inPack && !/^[+\d]/.test(text)) {
      const same = S.floaters.find(f => f.who === who.index && f.text === text && f.age < 1);
      if (same) { same.age = Math.min(same.age, .12); return; }
    }
    S.floaters.push({ x: who.x, y: who.y, who: who.index, high: headroom(who), text, tag, color, size, age: 0, life: .85 + Math.min(.45, size * .15) });
  }

  // In a pack the numbers would bury the fight: blows on one target within 0.2 s share a number, and a
  // weak blow's is small.
  function packNumber(who, e, color, tag) {
    const last = S.floaters.findLast(f => f.who === who.index && f.sum && f.age < .2);
    const sum = e.damage + (last?.sum ?? 0);
    const size = damageSize(sum, e.critical) * (sum < who.maxHP * .06 ? .65 : 1);
    if (!last) {
      floater(who, String(sum), color, size, tag);
      S.floaters.at(-1).sum = sum;
      return;
    }
    Object.assign(last, { sum, text: String(sum), size: Math.max(size, last.size), age: 0, tag: tag || last.tag, color: e.glance ? last.color : color });
  }

  const jolt = amount => { if (!reducedMotion) S.shake = Math.max(S.shake, amount); };

  // The mark a cut, point or blunt blow leaves where it lands. It stays small, so the wound shows.
  function blowMark(kind, e, who, team, contact) {
    const size = (e.heavy || e.critical ? 1.4 : 1) * (e.glance ? .65 : 1);
    const rgb = e.glance ? '150,162,170' : looks[team].glow;
    S.impacts.push({
      kind, x: contact.x, y: contact.y, z: contact.z, dirX: e.dirX, dirY: e.dirY, size, rgb, glance: e.glance,
      tilt: rand(.3, .6) * (Math.random() < .5 ? -1 : 1), age: 0, life: kind === 'blunt' ? .13 : .22
    });
    if (kind !== 'blunt') return;
    // Dust kicked up all round the feet, thrown along the blow.
    for (let i = e.glance ? 6 : Math.round(16 * size); i > 0; i--) {
      spray(who.x + rand(-.45, .45), who.y + rand(-.3, .3), .08, 1, ['#8f8470', '#b7ab93', '#d8c49c'],
        { dirX: e.dirX, dirY: e.dirY, speed: 3, up: 1.1, gravity: 3.5, size: .085, life: .45 });
    }
  }

  // Only an actual melee hit can redirect a swing. Keep the first victim of a shared
  // strike on the blade and mark other victims at their own positions.
  function strikePoint(duel, e, who) {
    // The showcase knows where some of its blows land.
    if (e.contact) return e.contact;
    const body = { x: who.x, y: who.y, z: 1.2 };
    const f = duel.fighters[e.by];
    if (e.style !== 'melee' || !f?.action || e.kick) return body;
    const trail = S.trails.find(t => t.action === f.action);
    if (!trail?.path || trail.strike) return body;
    const spec = specOf(duel, f);
    spec.strike = D.strikeOffset(f, who);
    trail.path = Sprites.cutPath(spec, f.facing, trail.shape);
    trail.strike = spec.strike;
    trail.victim = e.who;
    trail.contact = f.action.t;
    trail.x = f.x;
    trail.y = f.y;
    const [x, y, z] = trail.path.contact;
    return { x: f.x + x, y: f.y + y, z };
  }

  function onEvent(e, duel) {
    S.inPack = isPack(duel);
    const who = duel.fighters[e.who];
    const thrill = (thrills[e.type] || 0) + (e.type === 'hit' && (e.heavy || e.critical) || e.perfect ? .3 : 0);
    // Small blows alone never stack into a full cheer; only a death holds it.
    S.excitement = e.type === 'death' ? thrill : Math.min(.9, S.excitement + thrill);
    if (e.type === 'hit') {
      // Quantize the incoming impulse in local space to keep the sprite cache bounded.
      const angle = Math.atan2(e.dirY, e.dirX) - who.facing;
      const sector = (Math.round(angle * 4 / Math.PI) + 8) % 8;
      const force = blowForce(e), last = reactions.get(who);
      // An echo has no direction, and a spark in the same instant doesn't soften the blow it came with.
      if (e.dirX !== undefined && !(last?.time === duel.time && last.force > force)) {
        reactions.set(who, { time: duel.time, direction: 1 + sector + (e.heavy || e.kick ? 8 : 0), x: e.dirX, y: e.dirY, force });
      }
      // A glance (a rated blow that missed its roll) reads grey and draws little blood.
      const rgb = e.color || (e.critical ? '#ffd23f' : e.glance ? '#b8c4c8' : '#fff4e6');
      struck.set(e.by, e.who);
      if (e.damage) {
        const tag = e.rear ? 'BACKSTAB' : e.critical ? 'CRITICAL' : e.glance ? 'GLANCE' : e.warded ? e.warded + ' WARDED' : '';
        if (S.inPack) packNumber(who, e, rgb, tag);
        else floater(who, String(e.damage), rgb, damageSize(e.damage, e.critical), tag);
      } else floater(who, 'ABSORBED', who.wardColor || '#fff', .9);
      shoved.set(e.who, { x: who.x, y: who.y });
      const contact = strikePoint(duel, e, who);
      if (who.bloodless && e.style !== 'magic' && e.damage) {
        spray(contact.x, contact.y, contact.z, e.heavy ? 18 : 7, ['#ffe5b6', '#c4a482'], { dirX: e.dirX, dirY: e.dirY, speed: e.heavy ? 5 : 2, up: 2, size: .05, life: .45 });
      } else if (e.style !== 'magic' && e.damage) {
        spray(contact.x, contact.y, contact.z, Math.min(40, (e.glance ? 3 : 8) + e.damage), bloods, { dirX: e.dirX, dirY: e.dirY, speed: e.heavy ? 5.5 : 3.5, stain: true, size: .075, life: .8, kind: blowKind(e, duel) });
        const along = Math.atan2(e.dirY, e.dirX);
        for (let i = 0; i < (e.glance ? 2 : e.heavy ? 12 : 6); i++) {
          const d = rand(.3, e.heavy ? 2.4 : 1.5);
          stain(who.x + e.dirX * d + rand(-.25, .25), who.y + e.dirY * d + rand(-.25, .25), rand(.03, .16), .75,
            along + rand(-.2, .2), e.glance ? 1.5 : rand(1.6, 3));
        }
        if ((e.heavy || e.critical) && !e.glance) splat(who.x + e.dirX * .5, who.y + e.dirY * .5, along, e.heavy ? 2.7 : 2);
      } else {
        spray(who.x, who.y, 1.2, 22, [e.color || '#fff', '#ffffff'], { speed: 4, gravity: 3, glowing: true, size: .07 });
      }
      const kind = blowKind(e, duel), team = duel.fighters[e.by].team;
      if (kind === 'magic') {
        S.rings.push({ x: who.x, y: who.y, z: 1.15, r: .2, to: e.heavy || e.critical ? 1.4 : .85, age: 0, life: .2, color: rgb });
        S.impacts.push({ x: who.x, y: who.y, z: 1.2, size: e.heavy || e.critical ? 2.1 : 1.3, turn: rand(0, 6.3), age: 0, life: .17, rgb: looks[team].glow });
      } else if (!who.bloodless) blowMark(kind, e, who, team, contact);
      jolt(e.heavy ? .22 : e.critical ? .16 : .07);
    } else if (e.type === 'block') {
      spray(e.x, e.y, 1.15, e.sparks ?? (e.perfect ? 30 : 14), ['#ffe9a8', '#ffb63f', '#fff'], { dirX: -e.dirX, dirY: -e.dirY, speed: 4, glowing: true, size: .05, life: .3 });
      S.impacts.push({ x: e.x, y: e.y, z: 1.2, size: e.perfect ? 2.4 : 1.3, turn: rand(0, 6.3), age: 0, life: .2, rgb: '255,190,80' });
      floater(who, e.perfect ? 'PERFECT' : 'BLOCK', e.perfect ? '#fff0a0' : '#ffd79a', e.perfect ? 1.15 : .7);
      S.rings.push({ x: e.x, y: e.y, z: 1.15, r: .15, to: e.perfect ? 1.5 : .8, age: 0, life: .22, color: '#ffe2a0' });
      // The shield face snaps toward the blow: a bright rim across it.
      S.impacts.push({ kind: 'shield', x: e.x, y: e.y, z: 1.15, dirX: e.dirX, dirY: e.dirY, size: e.perfect ? 1.25 : .95, age: 0, life: e.perfect ? .28 : .2, rgb: e.perfect ? '255,240,170' : '255,214,150' });
      braced.set(e.who, duel.time);
      jolt(e.perfect ? .14 : .05);
    } else if (e.type === 'boon') {
      // The side's blessing for this bout, named over the fighter as the bell rings.
      floater(who, e.name.toUpperCase(), e.color, .8, 'BOON');
      S.rings.push({ x: who.x, y: who.y, z: .05, r: .3, to: 1.6, age: 0, life: .6, color: e.color });
      spray(who.x, who.y, .3, 24, [e.color, '#ffffff'], { speed: 1.2, up: 3, gravity: -.6, glowing: true, size: .06, life: .9 });
    } else if (e.type === 'spawn') {
      risen.delete(e.who);
      S.rings.push({ x: e.x, y: e.y, z: .05, r: 1.5, to: .4, age: 0, life: .35, color: '#a9ffdc' });
      spray(e.x, e.y, .05, 16, ['#8f8470', '#b7ab93', '#5d5648'], { speed: 1.6, up: 1.2, gravity: 2, size: .12, life: .6 });
    } else if (e.type === 'phase') {
      const boss = isBoss(who), color = bossColors[who.kit.monster];
      floater(who, e.name.toUpperCase(), boss ? '#ff8a7a' : '#ffd75e', boss ? 1.7 : .9);
      S.rings.push({ x: who.x, y: who.y, z: .05, r: .4, to: boss ? 4 : 1.6, age: 0, life: .5, color: boss ? color : '#ffd75e' });
      if (e.name === 'Unchained') {
        // The chains snap: links fly from where they lay.
        for (const end of chainEnds.get(e.who) ?? []) spray((who.x + end.x) / 2, (who.y + end.y) / 2, .8, 16, ['#e8c46a', '#c9d6dc', '#8d6a2e'], { speed: 4.5, up: 3.5, size: .11, life: .9 });
        spray(who.x, who.y, 1.6, 30, ['#ffe9a8', '#ff6a4a', '#fff'], { speed: 5, gravity: 4, glowing: true, size: .07, life: .5 });
        jolt(.45);
      } else if (boss) howl(who, 3.5, color);
    } else if (e.type === 'warn') {
      floater(who, e.name.toUpperCase(), '#ffd9a8', 1.1);
    } else if (e.type === 'trap') {
      trapBurst(duel, e);
    } else if (e.type === 'trapHit') {
      trapWound(duel, e, who);
    } else if (e.type === 'fear') {
      floater(who, 'FEARED', '#e9dcff', 1);
    } else if (e.type === 'root') {
      floater(who, 'ROOTED', '#cfefff', 1);
      spray(who.x, who.y, .3, 26, ['#e8f8ff', '#9fd8ff', '#ffffff'], { speed: 2.2, up: 1.6, glowing: true, size: .07, life: .6 });
    } else if (e.type === 'pull') {
      const chain = S.casts.findLast(c => c.kind === 'chain' && c.who === e.by);
      if (chain) Object.assign(chain, { target: e.who, age: 0, life: .45 });
      floater(who, 'DRAGGED', '#ffd27a', 1);
      spray(who.x, who.y, .2, 18, ['#8f8470', '#b7ab93', '#ffb04a'], { speed: 2.5, up: 2, size: .1, life: .5 });
      jolt(.2);
    } else if (e.type === 'vanish') {
      for (const [x, y] of [[e.fromX, e.fromY], [e.x, e.y]]) {
        S.rings.push({ x, y, z: .05, r: 1.8, to: .3, age: 0, life: .35, color: '#ffe8a0' });
        spray(x, y, 1.6, 30, ['#ffe8a0', '#cfefff', '#ffffff'], { speed: 2.6, up: 2.4, gravity: -.5, glowing: true, size: .08, life: .6 });
      }
      floater(who, 'BLINK', '#ffe8a0', .9);
    } else if (e.type === 'burst') {
      if (e.cast === 'howl') howl(who, e.r);
      else if (e.cast === 'slag') {
        for (const spot of e.spots) spray(spot.x, spot.y, .2, 34, ['#ffb02e', '#ff6a1f', '#fff3c0', '#7a2408'], { speed: 4, up: 3.5, size: .11, life: .6, glowing: true });
        jolt(.3);
      } else if (e.cast === 'stoke') {
        S.casts.push({ kind: 'stoke', x: e.x, y: e.y, angle: e.angles[0], reach: e.reach, age: 0, life: .65 });
        jolt(.45);
      } else if (e.cast === 'chain') {
        S.casts.push({ kind: 'chain', who: e.who, angle: e.angles[0], reach: e.reach, age: 0, life: .3 });
      } else if (e.cast === 'judge') {
        S.casts.push({ kind: 'judge', spots: e.spots, r: e.r, age: 0, life: .9 });
        for (const spot of e.spots) spray(spot.x, spot.y, .2, 8, ['#ffe8a0', '#ffd66b'], { speed: 3, up: 4, gravity: 2, glowing: true, size: .05, life: .5 });
        jolt(.35);
      } else if (e.cast === 'gaze') {
        S.casts.push({ kind: 'gaze', x: e.x, y: e.y, angle: e.cone, spread: e.spread, reach: e.reach, age: 0, life: .5 });
      } else if (e.cast === 'light') {
        spray(who.x, who.y, 2.6, 22, ['#cfefff', '#ffffff', '#ffe8a0'], { speed: 2.5, gravity: 1, glowing: true, size: .08, life: .45 });
      } else if (e.cast === 'fire') {
        spray(who.x, who.y, 1.6, 26, ['#ffb02e', '#ff6a1f', '#fff3c0'], { speed: 3, gravity: 2, glowing: true, size: .08, life: .4 });
        jolt(.2);
      } else {
        S.rings.push({ x: e.x, y: e.y, z: .05, r: .4, to: e.r + .3, age: 0, life: .4, color: '#ff8a7a' });
        spray(e.x, e.y, .1, 40, ['#8f8470', '#b7ab93', '#5d5648', '#ff7a4a'], { speed: 5, up: 3.5, size: .12, life: .7 });
        jolt(.45);
      }
    } else if (e.type === 'parry') {
      // Steel on steel: a white-hot cross of sparks where the blades meet.
      spray(e.x, e.y, 1.25, e.sparks ?? 24, ['#ffffff', '#e8f4ff', '#ffe7a6'], { speed: 5.5, gravity: 6, glowing: true, size: .04, life: .32 });
      S.impacts.push({ kind: 'cross', x: e.x, y: e.y, z: 1.25, dirX: e.dirX, dirY: e.dirY, size: 1.1, age: 0, life: .2, rgb: '235,245,255' });
      floater(who, 'PARRY', '#e8f4ff', .95);
      braced.set(e.who, duel.time);
      jolt(.08);
    } else if (e.type === 'swing') {
      // A thrust's streak stops where its point meets the nearest rival's body.
      let reach = e.reach;
      if (e.shape === 'thrust') for (const o of duel.fighters) if (o.team !== who.team && !o.dead) reach = Math.min(reach, Math.max(.4, Math.hypot(o.x - who.x, o.y - who.y) - .4));
      // A cut's trail follows the blade itself. A shield bash swings no blade.
      const path = who.action?.kind === 'bash' ? null : Sprites.cutPath(specOf(duel, who), e.angle, e.shape);
      S.trails.push({ x: who.x, y: who.y, who: e.who, team: who.team, shape: e.shape, angle: e.angle, reach, spread: e.spread, radius: e.radius, heavy: e.heavy, path, action: who.action, age: 0, life: e.shape === 'spin' ? .4 : e.heavy ? .34 : .24 });
      if (e.shape === 'spin') S.rings.push({ x: who.x, y: who.y, z: .9, r: .5, to: e.reach + .3, age: 0, life: .32, color: looks[who.team].trim });
      if (e.shape === 'slam') {
        const x = who.x + Math.cos(e.angle) * e.reach, y = who.y + Math.sin(e.angle) * e.reach;
        spray(x, y, .1, 34, ['#6fb3a3', '#9fd6c4', '#3d7a72'], { speed: 4.5, up: 3, size: .09 });
        S.rings.push({ x, y, z: 0, r: .3, to: e.radius * 1.15, age: 0, life: .4, color: '#d8fff0' });
        jolt(.25);
      }
      if (e.shape === 'nova') S.rings.push({ x: who.x, y: who.y, z: .5, r: .4, to: e.reach, age: 0, life: .35, color: '#d7c2ff' });
    } else if (e.type === 'bash') {
      floater(who, 'SHIELD BASH', '#ffe2a0', .62);
    } else if (e.type === 'kick') {
      floater(who, 'KICK', '#ffd9a8', .6);
    } else if (e.type === 'interrupt') {
      floater(who, 'INTERRUPTED', '#ff9d7a', .9);
      jolt(.1);
    } else if (e.type === 'dodge') {
      floater(who, 'DODGE', '#c8f5ff', .5);
    } else if (e.type === 'swap') {
      floater(who, weapons[e.weapon].name.toUpperCase(), '#d9f4e8', .55);
    } else if (e.type === 'technique') {
      // A weapon's second attack is named as it starts, so the viewer learns the moves.
      floater(who, e.name.toUpperCase(), looks[who.team].trim, .66);
    } else if (e.type === 'guardbreak') {
      floater(who, 'GUARD OPEN', '#ffc07a', 1.05);
      jolt(.08);
    } else if (e.type === 'dashstrike') {
      floater(who, 'DASH-STRIKE', looks[who.team].trim, .75);
      S.rings.push({ x: who.x, y: who.y, z: .05, r: .3, to: 1.5, age: 0, life: .28, color: looks[who.team].trim });
    } else if (e.type === 'dash' || e.type === 'roll') {
      const swift = !!who.blessings?.swift;
      if (spilled.has(cell(e.from.x, e.from.y))) {
        S.smears.push({ who: e.who, at: e.from, until: duel.time + moves[e.type].time, covered: 0, reach: moves[e.type].distance + .6 });
      }
      S.ghosts.push({ who: e.who, left: moves[e.type].time, roll: e.type === 'roll', swift, next: 0, shots: [] });
      if (swift) {
        S.rings.push({ x: e.from.x, y: e.from.y, z: .05, r: .2, to: 1.5, age: 0, life: .4, color: '#a8e8d8' });
        spray(e.from.x, e.from.y, .9, 22, ['#a8e8d8', '#ffffff'], { dirX: Math.cos(e.angle), dirY: Math.sin(e.angle), speed: 6, up: .4, gravity: 0, glowing: true, size: .06, life: .4 });
      }
      spray(e.from.x, e.from.y, .15, 12, e.type === 'roll' ? ['#d29e68', '#ffdda3'] : ['#a8e8d8', '#e9fff8'], { dirX: -Math.cos(e.angle), dirY: -Math.sin(e.angle), speed: 2, up: .8, gravity: 1, size: .1, life: .35 });
    } else if (e.type === 'blink') {
      for (const p of [e.from, e.to]) {
        spray(p.x, p.y, .9, 26, ['#cdb4ff', '#8fe9ff', '#fff'], { speed: 2.6, up: 2, gravity: -1, glowing: true, size: .07, life: .45 });
        S.rings.push({ x: p.x, y: p.y, z: .05, r: 1.1, to: .15, age: 0, life: .32, color: '#c9b4ff' });
      }
      S.trails.push({ shape: 'streak', from: e.from, to: e.to, age: 0, life: .28 });
    } else if (e.type === 'support') {
      floater(who, e.text, e.color, 1, e.name.toUpperCase());
      spray(who.x, who.y, .4, 26, [e.color, '#fff'], { speed: 1.2, up: 3.4, gravity: -.5, glowing: true, size: .06, life: .8 });
      S.rings.push({ x: who.x, y: who.y, z: .05, r: .2, to: 1.3, age: 0, life: .45, color: e.color });
    } else if (e.type === 'heal') {
      // A heal from a weapon's signature carries its name as the tag (Reap).
      const leech = who.blessings?.leech && e.name === who.blessings.leech.name;
      floater(who, '+' + e.amount, leech ? '#ff8a98' : '#c2f5a1', damageSize(e.amount) * (S.inPack ? .65 : .9), e.name ? e.name.toUpperCase() : '');
      const prey = leech && duel.fighters[struck.get(e.who)];
      if (prey) drain(prey, who);
    } else if (e.type === 'fizzle') {
      spray(e.x, e.y, 1.1, 9, [e.color || '#d9c7a0', '#fff'], { speed: 2, gravity: 5, glowing: !!e.color, size: .05, life: .3 });
    } else if (e.type === 'stagger') {
      floater(who, 'STAGGERED', '#ffbe5c', 1.45);
      jolt(.14);
    } else if (e.type === 'wallslam') {
      const from = shoved.get(e.who);
      if (from && spilled.has(cell(from.x, from.y))) drag(from, e, 0, Math.hypot(e.x - from.x, e.y - from.y) + .6);
      floater(who, 'WALL SLAM', '#ff9d5c', 1.6);
      spray(e.x, e.y, .6, 26, ['#bfe0d4', '#6fa596'], { speed: 4, size: .1 });
      jolt(.3);
    } else if (e.type === 'shieldbreak') {
      floater(who, 'SHIELD BROKEN', '#ffd49c', 1.4);
      spray(who.x, who.y, 1.1, 22, ['#8a5a3c', '#d9a84e', '#c9a06b'], { speed: 4, size: .1, life: .8 });
    } else if (e.type === 'freeze') {
      floater(who, 'FROZEN', '#c5ecff', 1.3);
      spray(who.x, who.y, .8, 20, ['#c5ecff', '#fff'], { speed: 2.4, glowing: true });
    } else if (e.type === 'dot') {
      // Bleeding drips and stains the sand; burning spits embers. Ticks are small numbers.
      const burn = e.kind === 'burn', color = burn ? e.color || '#ff8a2a' : '#e0303f';
      floater(who, String(e.damage), color, .55);
      if (burn) spray(who.x, who.y, 1.1, 8, [color, '#ffe0a0', '#ff5a1a'], { speed: 1.2, up: 2.6, gravity: -1.5, glowing: true, size: .05, life: .45 });
      else {
        spray(who.x, who.y, 1, 5, bloods, { speed: .8, up: .4, gravity: 9, stain: true, size: .06, life: .6 });
        stain(who.x + rand(-.3, .3), who.y + rand(-.3, .3), rand(.05, .12));
      }
    } else if (e.type === 'signature') {
      signatureEffect(e, duel, duel.fighters[e.target]);
    } else if (e.type === 'death') {
      // Struck down by a blow of this instant, or by an old wound.
      const last = reactions.get(who), force = last?.time === duel.time ? last.force : 0;
      fallen.set(e.who, { x: e.dirX, y: e.dirY, age: 0, bleeds: !who.bloodless && e.style !== 'magic', force });
      if (duel.winner !== null && !S.finisher) {
        // A little toward the killer and no more: the body falls the other way and needs the room,
        // and halfway to a distant caster is bare sand.
        const by = duel.fighters[e.by] ?? who, part = Math.min(.5, .5 / (Math.hypot(by.x - who.x, by.y - who.y) || 1));
        // Held as an offset from the fallen, whose body the blow still slides along the sand.
        S.finisher = { who, dx: (by.x - who.x) * part, dy: (by.y - who.y) * part, age: 0 };
      }
      if (!who.bloodless && e.style !== 'magic') {
        spray(who.x, who.y, 1.2, e.heavy ? 90 : 55, bloods, { dirX: e.dirX, dirY: e.dirY, speed: e.heavy ? 7 : 4.5, up: 3.5, stain: true, size: .09, life: 1.1 });
        splat(who.x + e.dirX * .6, who.y + e.dirY * .6, Math.atan2(e.dirY, e.dirX), e.heavy ? 3.8 : 3);
      }
      if (isBoss(who)) {
        for (let i = 0; i < 4; i++) S.rings.push({ x: who.x, y: who.y, z: .05, r: .4, to: 3 + i, age: -i * .3, life: .7, color: i % 2 ? '#ff6a5a' : '#c88aff' });
        spray(who.x, who.y, 1.4, 70, ['#ff5a4a', '#c88aff', '#ffd27a'], { speed: 3.5, up: 4, gravity: -.6, glowing: true, size: .09, life: 2 });
        jolt(.6);
      }
      // A heavy blow throws the body along its line.
      who.vx += e.dirX * (e.heavy ? 14 : 5);
      who.vy += e.dirY * (e.heavy ? 14 : 5);
      jolt(.4);
    }
  }

  // Each unique weapon's signature has its own look (idle/src/rules/signatures.ts).
  const sigColors = {
    bleed: '#e0303f', burn: '#ff8a2a', undertow: '#6fd6c8', chill: '#bfe9ff', smoke: '#b9b0a4', reap: '#ff5a6e',
    behead: '#ff3b2f', whistle: '#f4f1ff', clearSight: '#ffd27a', rattle: '#efe6cf', cadence: '#ffe08a', standard: '#ffcf5a',
    arc: '#bfe6ff', toll: '#7fd0c0'
  };
  function signatureEffect(e, duel, target) {
    const by = duel.fighters[e.who], color = e.color || sigColors[e.kind] || '#fff';
    const callKey = e.who + ':' + e.kind;
    // Reap's name rides on its heal number instead.
    if (e.kind !== 'reap' && (S.sigCalled.get(callKey) ?? -9) < S.clock - 2.6) {
      S.sigCalled.set(callKey, S.clock);
      floater(target, e.name.toUpperCase(), color, .7);
    }
    const x = e.x, y = e.y;
    switch (e.kind) {
      case 'bleed':
        spray(x, y, 1.1, 26, bloods, { speed: 3.2, up: 2.4, stain: true, size: .08, life: .7 });
        break;
      case 'burn':
        spray(x, y, 1, 22, [color, '#fff2c0', '#ff4a10'], { speed: 2.2, up: 3.2, gravity: -1.2, glowing: true, size: .07, life: .6 });
        S.rings.push({ x, y, z: .9, r: .2, to: 1.1, age: 0, life: .25, color });
        break;
      case 'undertow':
        spray(x, y, .2, 30, ['#6fd6c8', '#bff4ea', '#2f7f86'], { dirX: -e.dirX, dirY: -e.dirY, speed: 3.5, up: 1.6, size: .08, life: .55 });
        S.rings.push({ x, y, z: .05, r: 1.2, to: .2, age: 0, life: .4, color });
        S.marks.set(target.index + ':undertow', e.until);
        break;
      case 'chill':
        spray(x, y, 1.1, 16, ['#e8f8ff', '#bfe9ff', '#ffffff'], { speed: 1.6, up: 1.2, gravity: 1.5, glowing: true, size: .05, life: .7 });
        break;
      case 'smoke':
        spray(x, y, 1.9, 20, ['#8d8579', '#b9b0a4', '#6d665e'], { speed: .9, up: .6, gravity: -.6, size: .16, life: 1.1 });
        S.marks.set(target.index + ':smoke', e.until);
        break;
      case 'reap': {
        // Red wisps run from the wound back into the reaper.
        const [dx, dy] = [by.x - e.fromX, by.y - e.fromY], d = Math.hypot(dx, dy) || 1;
        spray(e.fromX, e.fromY, 1.2, 18, ['#ff5a6e', '#ffb0b8', '#c71f35'], { dirX: dx / d, dirY: dy / d, speed: 4.2, up: 1, gravity: -.4, glowing: true, size: .06, life: .45 });
        S.rings.push({ x: by.x, y: by.y, z: .05, r: .2, to: 1, age: 0, life: .35, color });
        break;
      }
      case 'behead':
        spray(x, y, 1.6, 30, bloods, { speed: 4.5, up: 3, stain: true, size: .09, life: .8 });
        S.rings.push({ x, y, z: 1.6, r: .2, to: 1.3, age: 0, life: .22, color });
        jolt(.18);
        break;
      case 'whistle':
        S.rings.push({ x, y, z: 1.3, r: .1, to: 1.6, age: 0, life: .3, color });
        S.rings.push({ x, y, z: 1.3, r: .1, to: .9, age: 0, life: .2, color });
        break;
      case 'clearSight':
        S.rings.push({ x, y, z: 1.15, r: .7, to: .15, age: 0, life: .22, color });
        break;
      case 'rattle':
        spray(x, y, 1.2, 6 + 2 * e.stack, ['#efe6cf', '#cfc2a2', '#fff'], { speed: 2.4, up: 1.6, size: .05, life: .4 });
        floater(target, '×' + (e.stack + 1), color, .55);
        break;
      case 'cadence':
        for (let i = 0; i < e.beat; i++) S.rings.push({ x, y, z: .05, r: .2 + i * .25, to: 1.1 + i * .35, age: -i * .06, life: .3, color });
        jolt(.12);
        break;
      case 'standard':
        spray(x, y, 1.3, 20, ['#ffcf5a', '#fff1b8', '#c98a2a'], { dirX: e.dirX, dirY: e.dirY, speed: 4, up: 1.4, glowing: true, size: .06, life: .4 });
        S.rings.push({ x, y, z: 1.2, r: .2, to: 1.2, age: 0, life: .2, color });
        break;
      case 'arc':
        S.trails.push({ shape: 'bolt', from: { x: e.fromX, y: e.fromY }, to: { x, y }, color, seed: Math.random() * 1000, age: 0, life: .5 });
        S.rings.push({ x, y, z: .05, r: .2, to: 1.6, age: 0, life: .35, color });
        S.impacts.push({ x, y, z: 1.1, size: 2.4, turn: rand(0, 6.3), age: 0, life: .25, rgb: hexRgb(color) });
        spray(x, y, 1.2, 16, [color, '#ffffff'], { speed: 3, up: 2, gravity: 2, glowing: true, size: .05, life: .3 });
        jolt(.1);
        break;
      case 'toll':
        S.rings.push({ x, y, z: .05, r: .9, to: .5, age: 0, life: .3, color });
        S.marks.set(target.index + ':toll', e.until);
        break;
    }
  }

  // The boss's howl: rings that show how far it throws you back. The other bosses roar in their own colors.
  function howl(who, reach, color = '#c88aff') {
    for (let i = 0; i < 3; i++) S.rings.push({ x: who.x, y: who.y, z: .05, r: .6, to: reach + .3, age: -i * .09, life: .5, color: i === 1 ? '#ffffff' : color });
    spray(who.x, who.y, .2, 30, [color, '#e6d0ff'], { speed: 6, up: .8, gravity: 1, glowing: true, size: .08, life: .45 });
    jolt(.3);
  }

  // Blood Thirst pulls red wisps from the wound back into the one who dealt it.
  function drain(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    for (let i = 0; i < 14; i++) {
      const life = rand(.25, .4);
      S.particles.push({ x: from.x, y: from.y, z: rand(.8, 1.5), vx: dx / life * 1.3 + rand(-1.5, 1.5), vy: dy / life * 1.3 + rand(-1.5, 1.5), vz: rand(-.5, 1.5),
        gravity: 0, size: rand(.05, .1), life, age: 0, color: i % 3 ? '#ff5a6e' : '#ffd0d6', glowing: true });
    }
    S.rings.push({ x: to.x, y: to.y, z: .05, r: 1.1, to: .2, age: 0, life: .3, color: '#ff5a6e' });
  }

  // Ash Ward: a shell of pale plates, apart from a spell's round ward.
  function ashWard(f) {
    S.ctx.save();
    S.ctx.strokeStyle = f.wardColor;
    S.ctx.fillStyle = f.wardColor;
    S.ctx.lineJoin = 'round';
    S.ctx.lineWidth = Math.max(1.5, S.unit * .05);
    const size = f.size ?? 1;
    for (let i = 0; i < 6; i++) {
      const a = S.clock * 1.4 + i * Math.PI / 3;
      const x = sx(f.x + Math.cos(a) * .85 * size), y = sy(f.y + Math.sin(a) * .85 * size, 1.1 * size), r = S.unit * .24 * size;
      S.ctx.beginPath();
      for (let k = 0; k < 6; k++) S.ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(k * Math.PI / 3) * r * .7, y + Math.sin(k * Math.PI / 3) * r);
      S.ctx.closePath();
      S.ctx.globalAlpha = .28;
      S.ctx.fill();
      S.ctx.globalAlpha = .9;
      S.ctx.stroke();
    }
    S.ctx.restore();
  }

  // What shows a boon at work between its triggers: a broken ward, fury below half life, ember feet.
  let boonAt = 0;
  function boonAuras(dt, duel) {
    boonAt -= dt;
    const tick = boonAt <= 0 && dt > 0;
    if (tick) boonAt = .07;
    for (const f of duel.fighters) {
      const held = f.blessings;
      if (!held) continue;
      if (held.ward && f.ward > 0) warded.add(f.index);
      else if (warded.delete(f.index) && !f.dead) {
        floater(f, 'WARD BROKEN', held.ward.color, .8);
        spray(f.x, f.y, 1.2, 26, [held.ward.color, '#ffffff', '#8d8579'], { speed: 4.5, up: 2.5, size: .11, life: .6 });
      }
      if (f.dead) continue;
      if (held.fury && f.hp < f.maxHP * held.fury.below) {
        if (!furious.has(f.index)) {
          furious.add(f.index);
          floater(f, held.fury.name.toUpperCase(), held.fury.color, 1.1);
          S.rings.push({ x: f.x, y: f.y, z: .05, r: .3, to: 2, age: 0, life: .45, color: held.fury.color });
        }
        if (tick) spray(f.x + rand(-.45, .45), f.y + rand(-.3, .3), rand(.1, 1.2), 1, ['#ff4a3a', '#ff8a5a'], { speed: .2, up: 2.6, gravity: -2, glowing: true, size: .08, life: .45 });
      } else furious.delete(f.index);
      if (tick && held.ember && f.emberUntil > duel.time) {
        spray(f.x + rand(-.35, .35), f.y + rand(-.25, .25), .1, 3, ['#ff8a3a', '#ffd27a', '#ff4a10'], { speed: .3, up: 2.4, gravity: -1.5, glowing: true, size: .09, life: .5 });
      }
    }
  }

  // Red fury burns behind its fighter.
  function furyGlow(f) {
    if (f.dead || !furious.has(f.index)) return;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    glow(sx(f.x), sy(f.y, 1), S.unit * (1.7 + Math.sin(S.clock * 9) * .15), '255,60,40', .6);
    S.ctx.restore();
  }

  // The Gate Hound drags three chains until it breaks them.
  function drawChains(f, dt) {
    let ends = chainEnds.get(f.index);
    const goal = i => {
      const a = f.facing + Math.PI + (i - 1) * 1.15;
      return { x: f.x + Math.cos(a) * 2.6, y: f.y + Math.sin(a) * 2 };
    };
    if (!ends) chainEnds.set(f.index, ends = [goal(0), goal(1), goal(2)]);
    S.ctx.save();
    ends.forEach((end, i) => {
      const to = goal(i), follow = 1 - Math.exp(-dt * 2);
      end.x += (to.x - end.x) * follow;
      end.y += (to.y - end.y) * follow;
      const links = 13;
      for (let k = 0; k <= links; k++) {
        const u = k / links;
        const x = mix(f.x + Math.cos(f.facing) * .5, end.x, u), y = mix(f.y + Math.sin(f.facing) * .5, end.y, u), z = 1.5 * (1 - u) ** 2;
        S.ctx.beginPath();
        S.ctx.ellipse(sx(x), sy(y, z), S.unit * (k % 2 ? .13 : .08), S.unit * (k % 2 ? .07 : .11), 0, 0, Math.PI * 2);
        S.ctx.strokeStyle = ink;
        S.ctx.lineWidth = S.unit * .11;
        S.ctx.stroke();
        S.ctx.strokeStyle = k % 2 ? '#e8c46a' : '#a47d36';
        S.ctx.lineWidth = S.unit * .05;
        S.ctx.stroke();
      }
      orb([end.x, end.y, .08], .16, '#6f5224');
    });
    S.ctx.restore();
  }

  // The champion's silhouette as a bright outline, drawn over a creature that covers them.
  let edge = null;
  function outline(sprite, x, y) {
    const image = sprite.image, pad = 6, thick = Math.max(2, image.height / 90);
    edge ||= makeCanvas(1, 1);
    edge.width = image.width + pad * 2;
    edge.height = image.height + pad * 2;
    const g = edge.getContext('2d');
    for (let i = 0; i < 8; i++) g.drawImage(image, pad + Math.cos(i * Math.PI / 4) * thick, pad + Math.sin(i * Math.PI / 4) * thick);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffe9a8';
    g.fillRect(0, 0, edge.width, edge.height);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(image, pad, pad);
    const px = sprite.w * S.unit / image.width;
    S.ctx.drawImage(edge, sx(x) + sprite.x * S.unit - pad * px, sy(y) + sprite.y * S.unit - pad * px, edge.width * px, edge.height * px);
  }

  // Does this creature stand between the camera and the champion?
  const covers = (f, hero) => f !== hero && f.kit.monster && !f.dead && !hero.dead && f.y > hero.y &&
    Math.abs(f.x - hero.x) < .55 + .6 * (f.size ?? 1) && (f.y - hero.y) * K < headroom(f) * Z * .8;

  // Drawn twice a frame: the low ones before the bodies, the rest after them.
  function drawParticles(low) {
    S.ctx.save();
    const own = S.stage?.blood;
    if (low) own?.lie(S.ctx, S.pools, sx, sy, S.unit, K);
    else own?.fly(S.ctx, S.particles, sx, sy, S.unit);
    S.stage?.sparks?.draw(S.ctx, S.particles, low, sx, sy, S.unit);
    for (const p of S.particles) {
      if (!!p.low !== low || p.look || (own && p.stain)) continue;
      S.ctx.globalCompositeOperation = p.glowing ? 'lighter' : 'source-over';
      S.ctx.globalAlpha = clamp(2 * (1 - p.age / p.life), 0, 1);
      const x = sx(p.x), y = sy(p.y, p.z);
      S.ctx.beginPath();
      if (p.stain) {
        // Blood in flight is a short stroke along the way it is going.
        S.ctx.strokeStyle = p.color;
        S.ctx.lineCap = 'round';
        S.ctx.lineWidth = p.size * S.unit * 1.5;
        S.ctx.moveTo(x - p.vx * .045 * S.unit, y - (p.vy * K - p.vz * Z) * .045 * S.unit);
        S.ctx.lineTo(x + .01, y);
        S.ctx.stroke();
      } else {
        S.ctx.fillStyle = p.color;
        S.ctx.arc(x, y, p.size * S.unit, 0, Math.PI * 2);
        S.ctx.fill();
      }
    }
    S.ctx.restore();
  }

  // Also drawn twice: a ring up to knee height lies flat on the floor, under the bodies; a higher one
  // stands round the blow, over them.
  function drawRings(flat) {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (const r of S.rings) {
      if (r.age < 0 || (r.z <= .6) !== flat || !flat && S.stage?.sparks?.covers(r)) continue;
      const t = r.age / r.life;
      const radius = mix(r.r, r.to, 1 - (1 - t) ** 2) * S.unit;
      S.ctx.strokeStyle = r.color;
      S.ctx.globalAlpha = 1 - t;
      S.ctx.lineWidth = S.unit * .14 * (1 - t) + 1;
      S.ctx.beginPath();
      S.ctx.ellipse(sx(r.x), sy(r.y, r.z), radius, flat ? radius * K : radius, 0, 0, Math.PI * 2);
      S.ctx.stroke();
    }
    S.ctx.restore();
  }

  // Lingering looks while a signature's effect lasts: drips, flames, smoke, frost, water, a mooring.
  function signatureAuras(dt, duel) {
    S.dripAt -= dt;
    const tick = S.dripAt <= 0;
    if (tick) S.dripAt = .09;
    for (const f of duel.fighters) {
      if (f.dead) continue;
      if (tick && f.dots?.length) for (const d of f.dots) {
        if (d.kind === 'burn') spray(f.x + rand(-.25, .25), f.y + rand(-.2, .2), rand(.6, 1.6), 2, [d.color || '#ff8a2a', '#ffd27a', '#ff4a10'], { speed: .4, up: 2.2, gravity: -2.5, glowing: true, size: .07, life: .4 });
        else spray(f.x + rand(-.2, .2), f.y + rand(-.15, .15), rand(.7, 1.3), 1, bloods, { speed: .2, up: 0, gravity: 9, stain: true, size: .05, life: .5 });
      }
      if (tick && (S.marks.get(f.index + ':smoke') ?? 0) > duel.time) {
        spray(f.x + rand(-.3, .3), f.y + rand(-.2, .2), rand(1.7, 2.1), 1, ['#8d8579', '#a69d90'], { speed: .3, up: .3, gravity: -.4, size: .15, life: .8 });
      }
      if (tick && f.stats && f.chilledUntil > duel.time) {
        spray(f.x + rand(-.4, .4), f.y + rand(-.3, .3), rand(1.4, 2.2), 1, ['#e8f8ff', '#ffffff'], { speed: .1, up: 0, gravity: 1.2, glowing: true, size: .04, life: .7 });
      }
    }
  }

  function signatureRings(duel, f) {
    if (f.dead) return;
    const undertow = (S.marks.get(f.index + ':undertow') ?? 0) > duel.time, moored = (S.marks.get(f.index + ':toll') ?? 0) > duel.time;
    if (!undertow && !moored) return;
    S.ctx.save();
    S.ctx.lineWidth = Math.max(1.5, S.unit * .06);
    if (undertow) {
      S.ctx.strokeStyle = 'rgba(111,214,200,.75)';
      for (let i = 0; i < 2; i++) {
        const a = S.clock * 5 + i * Math.PI;
        S.ctx.beginPath();
        S.ctx.ellipse(sx(f.x), sy(f.y, .05), S.unit * .75, S.unit * .75 * K, 0, a, a + 2.2);
        S.ctx.stroke();
      }
    }
    if (moored) {
      S.ctx.strokeStyle = 'rgba(127,208,192,.85)';
      S.ctx.setLineDash([S.unit * .12, S.unit * .08]);
      S.ctx.beginPath();
      S.ctx.ellipse(sx(f.x), sy(f.y, .05), S.unit * .6, S.unit * .6 * K, 0, 0, Math.PI * 2);
      S.ctx.stroke();
      S.ctx.setLineDash([]);
    }
    S.ctx.restore();
  }

  function updateEffects(dt, duel) {
    // Drying goes first, so blood spilled this frame stays fresh.
    dryBlood(duel);
    updateSmears(duel);
    signatureAuras(dt, duel);
    boonAuras(dt, duel);
    // A creature throws up dirt as it breaks the floor.
    for (const f of duel.fighters) {
      const up = emerged(duel, f);
      if (up >= 1 || up < .35 || risen.has(f.index)) continue;
      risen.add(f.index);
      spray(f.x, f.y, .1, 34, ['#8f8470', '#b7ab93', '#a9ffdc'], { speed: 3.5, up: 4, size: .11, life: .6 });
      jolt(.08);
    }
    S.clock += dt;
    if (S.finisher) S.finisher.age += dt;
    S.shake = Math.max(0, S.shake - dt * 1.4);
    // After a kill the crowd keeps cheering for a while.
    S.excitement = Math.max(0, S.excitement - dt * (fallen.size ? .22 : .8));
    for (const p of S.particles) {
      p.age += dt;
      p.vz -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= Math.exp(-dt * 2); p.vy *= Math.exp(-dt * 2);
      if (p.z < 0) {
        if (p.stain) {
          // A drop that falls nearly straight stays round.
          const speed = Math.hypot(p.vx, p.vy);
          stain(p.x, p.y, p.size * rand(.8, 1.8), .75, Math.atan2(p.vy, p.vx), speed < .35 ? 1 : clamp(1.2 + speed, 1.5, 3));
          p.age = p.life;
        }
        p.z = 0; p.vz *= -.3;
      }
    }
    S.particles = S.particles.filter(p => p.age < p.life);
    for (const group of [S.floaters, S.trails, S.rings, S.impacts]) for (const item of group) item.age += dt;
    S.floaters = S.floaters.filter(f => f.age < f.life);
    S.trails = S.trails.filter(t => t.age < t.life);
    S.rings = S.rings.filter(r => r.age < r.life);
    S.impacts = S.impacts.filter(i => i.age < i.life);
    for (const g of S.ghosts) {
      const f = duel.fighters[g.who];
      g.left -= dt;
      g.next -= dt;
      if (g.next <= 0 && g.left > 0 && shown[g.who]) { g.next = g.swift ? .022 : .035; g.shots.push({ x: f.x, y: f.y, age: 0, sprite: shown[g.who].still?.() ?? shown[g.who] }); }
      for (const shot of g.shots) shot.age += dt;
      g.shots = g.shots.filter(s => s.age < (g.swift ? .34 : .22));
    }
    S.ghosts = S.ghosts.filter(g => g.left > 0 || g.shots.length);
    for (const [index, fall] of fallen) {
      fall.age += dt;
      // The pool opens once the body is down, under its torso. Paint can't be moved afterwards.
      if (!fall.bleeds || fall.age <= .5) continue;
      fall.bleeds = false;
      const f = duel.fighters[index], out = S.stage?.blood?.reach(index) ?? (f.kit.monster ? .3 * (f.size ?? 1) : 1.2);
      S.pools.push({ x: f.x + fall.x * out, y: f.y + fall.y * out, r: .1, to: rand(.9, 1.25) });
    }
    for (const pool of S.pools) {
      if (pool.r >= pool.to) continue;
      pool.r += dt * .5;
      stain(pool.x + rand(-.1, .1), pool.y + rand(-.1, .1), pool.r, .16);
    }
  }

  Object.assign(D, {
    ashWard, spray, jolt, floater, bloods, stain, crescent, burstArt, updateEffects, signatureRings,
    furyGlow, howl, covers, drawChains, outline, drawParticles, drawRings, spilled, shoved, onEvent
  });
})(this);
