// The screen-edge shadow and what moves round the floor: water, mist, shafts of light, the molten
// pit, bats, birds, petals, motes and banners.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    makeCanvas, isPortrait, noise, sx, glow, K, ellipsePath, shapeAt, blob, sy, dusk, SCENE_LINE,
    glowStamp
  } = D;

  // The screen-edge shadow, painted once per size. It is drawn under the bout, so it never dims a
  // fighter or a damage number.
  function paintFrame() {
    S.vignette = makeCanvas(S.width * S.dpr / 2, S.height * S.dpr / 2);
    let g = S.vignette.getContext('2d');
    const w = S.vignette.width, h = S.vignette.height;
    let edge;
    if (isPortrait()) {
      // A circle sized from both sides turns into a hard ring on a tall canvas, so here the shadow is
      // an oval of the canvas's own shape: 1 reaches the middle of each side, √2 the corners.
      g.translate(w / 2, h / 2);
      g.scale(w / 2, h / 2);
      edge = g.createRadialGradient(0, 0, .8, 0, 0, 1.45);
      edge.addColorStop(.5, 'rgba(7,5,28,.26)');
    } else {
      edge = g.createRadialGradient(w / 2, h / 2, h * .38, w / 2, h / 2, w * .64);
    }
    edge.addColorStop(0, 'rgba(6,8,30,0)');
    edge.addColorStop(1, 'rgba(8,2,26,.74)');
    g.fillStyle = edge;
    if (isPortrait()) g.fillRect(-1, -1, 2, 2);
    else g.fillRect(0, 0, w, h);
  }

  // Falling water and mist are painted once and slid past each frame.
  function paintWeather() {
    const t = D.theme();
    S.fallArt = makeCanvas(96, 256);
    let g = S.fallArt.getContext('2d');
    const r = noise(41);
    for (let i = 0; i < 90; i++) {
      const x = 6 + r() * 84, y = r() * 256, long = 30 + r() * 100, wide = 1 + r() * 4;
      for (const shift of [0, -256]) {
        const streak = g.createLinearGradient(0, y + shift, 0, y + shift + long);
        streak.addColorStop(0, `rgba(${t.fall.edge},0)`);
        streak.addColorStop(.7, `rgba(${t.fall.core(r)},${.35 + r() * .5})`);
        streak.addColorStop(1, `rgba(${t.fall.edge},0)`);
        g.fillStyle = streak;
        g.fillRect(x, y + shift, wide, long);
      }
    }
    // A beam that is brightest at its core and top, fading out below.
    S.shaftArt = makeCanvas(128, 512);
    g = S.shaftArt.getContext('2d');
    for (let i = 0; i < 64; i++) {
      const edge = Math.sin((i + .5) / 64 * Math.PI) ** 2;
      const fade = g.createLinearGradient(0, 0, 0, 512);
      fade.addColorStop(0, `rgba(${t.shaft[0]},${edge * .9})`);
      fade.addColorStop(.6, `rgba(${t.shaft[1]},${edge * .35})`);
      fade.addColorStop(1, `rgba(${t.shaft[1]},0)`);
      g.fillStyle = fade;
      g.fillRect(i * 2, 0, 2, 512);
    }
    S.mistArt = makeCanvas(512, 96);
    g = S.mistArt.getContext('2d');
    for (let i = 0; i < 70; i++) {
      // Puffs stop short of the ends: neighboring strips overlap there without a visible join.
      const x = 48 + r() * 416, y = 48 + (r() - .5) * 34, rad = 16 + r() * 28;
      const puff = g.createRadialGradient(x, y, 0, x, y, rad);
      puff.addColorStop(0, `rgba(${t.mist},.2)`);
      puff.addColorStop(1, `rgba(${t.mist},0)`);
      g.fillStyle = puff;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // The biggest puffs reach past the strip, so its top and bottom fade out instead of being cut.
    g.globalCompositeOperation = 'destination-in';
    const soft = g.createLinearGradient(0, 0, 0, 96);
    [[0, 'rgba(0,0,0,0)'], [.25, '#000'], [.75, '#000'], [1, 'rgba(0,0,0,0)']].forEach(([at, color]) => soft.addColorStop(at, color));
    g.fillStyle = soft;
    g.fillRect(0, 0, 512, 96);
  }

  function drawFalls() {
    // An arena's stands rise where the far side's water fell; only catacomb rooms still have it.
    if (!S.dress) return;
    const fall = D.theme().fall;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (const [x, top, bottom, wide] of fall.at) {
      const left = sx(x - wide / 2), width = wide * S.unit, from = top * S.unit, height = (bottom - top) * S.unit;
      S.ctx.save();
      S.ctx.beginPath();
      // The sheet widens as it drops.
      S.ctx.moveTo(left + width * .22, from);
      S.ctx.lineTo(left + width * .78, from);
      S.ctx.lineTo(left + width, from + height);
      S.ctx.lineTo(left, from + height);
      S.ctx.closePath();
      S.ctx.clip();
      S.ctx.fillStyle = fall.sheet;
      S.ctx.fillRect(left, from, width, height);
      for (const [speed, alpha] of [[1.5, .55], [.9, .3]]) {
        const slide = (S.clock * speed + x) % 1 * height;
        S.ctx.globalAlpha = alpha;
        S.ctx.drawImage(S.fallArt, left, from + slide - height, width, height);
        S.ctx.drawImage(S.fallArt, left, from + slide, width, height);
      }
      S.ctx.restore();
      const pulse = Math.sin(S.clock * 5 + x) * .08;
      glow(sx(x), bottom * S.unit, S.unit * wide * (1.15 + pulse), fall.glow, .42);
      glow(sx(x), top * S.unit, S.unit * wide * .7, fall.glow, .22);
      for (let i = 0; i < 5; i++) {
        const t = (S.clock * .9 + i / 5 + x) % 1;
        glow(sx(x + (i - 2) * wide * .22), (bottom - Math.sin(t * Math.PI) * .45) * S.unit, S.unit * .09, fall.spray, 1 - t);
      }
    }
    S.ctx.restore();
  }

  function drawShafts() {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (const [x, wide, long, lean, phase] of D.theme().shafts) {
      S.ctx.save();
      S.ctx.translate(sx(x), -7.6 * S.unit);
      S.ctx.rotate(lean + Math.sin(S.clock * .23 + phase) * .025);
      S.ctx.globalAlpha = .13 + Math.sin(S.clock * .6 + phase) * .035;
      S.ctx.drawImage(S.shaftArt, -wide / 2 * S.unit, 0, wide * S.unit, long * S.unit);
      S.ctx.restore();
    }
    S.ctx.restore();
  }

  function drawMist(y, speed, alpha, tall) {
    const step = 10, wide = 14 * S.unit, slide = ((S.clock * speed) % step + step) % step * S.unit;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    S.ctx.globalAlpha = alpha;
    for (let x = -30 * S.unit + slide; x < 15 * S.unit; x += step * S.unit) S.ctx.drawImage(S.mistArt, x, (y - tall / 2) * S.unit, wide, tall * S.unit);
    S.ctx.restore();
  }

  // The molten pit, painted into the floor: an iron-bound rim, the far inner wall lit from below
  // and the surface of the metal with dark crust. drawPit animates it.
  function paintPit(g, o) {
    const r = noise(47), x = o.x, y = o.y * K, R = o.r;
    ellipsePath(g, x, y + .08, R + .5, (R + .5) * K);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    for (let i = 0; i < 16; i++) {
      const a0 = i / 16 * Math.PI * 2, a1 = (i + 1) / 16 * Math.PI * 2, at = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d * K];
      shapeAt(g, [at(a0 + .02, R), at(a0 + .02, R + .4), at(a1 - .02, R + .4), at(a1 - .02, R)], `hsl(${10 + r() * 14}, 12%, ${14 + r() * 7}%)`, .04);
      blob(g, ...at(a0 + .2, R + .2), .04, '#8a8f98');
    }
    ellipsePath(g, x, y, R + .04, (R + .04) * K);
    g.strokeStyle = '#b06a30';
    g.lineWidth = .05;
    g.stroke();
    g.save();
    ellipsePath(g, x, y, R, R * K);
    g.clip();
    const wall = g.createLinearGradient(0, y - R * K, 0, y + R * K * .3);
    wall.addColorStop(0, '#140605');
    wall.addColorStop(.5, '#5a1608');
    wall.addColorStop(1, '#e0601a');
    g.fillStyle = wall;
    g.fillRect(x - R, y - R * K, R * 2, R * K * 2);
    for (let i = 0; i < 9; i++) {
      const px = x - R * .9 + i * R * .22;
      shapeAt(g, [[px, y - R * K - .1], [px + .1, y - R * K * .2 + r() * .3], [px + .2, y - R * K - .1]], 'rgba(10,2,2,.45)', 0);
    }
    const lava = g.createRadialGradient(x, y + .3, .1, x, y + .3, R);
    lava.addColorStop(0, '#e8923a');
    lava.addColorStop(.35, '#c05c18');
    lava.addColorStop(.75, '#a22c0a');
    lava.addColorStop(1, '#7a1606');
    g.fillStyle = lava;
    ellipsePath(g, x, y + .3, R * .97, R * K * .92);
    g.fill();
    // Ragged plates of cooling crust, thicker toward the cooler rim.
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2, d = R * (.3 + r() * .62), cx = x + Math.cos(a) * d, cy = y + .3 + Math.sin(a) * d * K * .9, s = .1 + r() * .18 * d / R;
      const plate = Array.from({ length: 8 }, (_, k) => [cx + Math.cos(k * .785 + r() * .3) * s * (.55 + r() * .6), cy + Math.sin(k * .785 + r() * .3) * s * K * (.55 + r() * .6)]);
      shapeAt(g, plate, `rgba(${50 + r() * 30},${12 + r() * 10},6,${.45 + d / R * .35})`, 0);
    }
    g.restore();
  }
  function paintLava() {
    S.lavaArt = makeCanvas(256, 128);
    const g = S.lavaArt.getContext('2d'), r = noise(83);
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      let x = r() * 256, y = r() * 128;
      g.strokeStyle = `rgba(255,${200 + r() * 55},${110 + r() * 80},${.35 + r() * .45})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x += (r() - .3) * 30, y += (r() - .5) * 16);
      g.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const x = r() * 256, y = r() * 128, rad = 8 + r() * 18;
      const spot = g.createRadialGradient(x, y, 0, x, y, rad);
      spot.addColorStop(0, 'rgba(255,240,170,.55)');
      spot.addColorStop(1, 'rgba(255,160,60,0)');
      g.fillStyle = spot;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  function drawPit(o) {
    const x = sx(o.x), y = sy(o.y), R = o.r * S.unit;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    S.ctx.translate(x, y);
    S.ctx.scale(1, K);
    glow(0, 0, R * 2.1, '255,120,40', .09 + Math.sin(S.clock * 1.3) * .02);
    S.ctx.restore();
    S.ctx.save();
    S.ctx.beginPath();
    S.ctx.ellipse(x, y, R, R * K, 0, 0, Math.PI * 2);
    S.ctx.clip();
    S.ctx.beginPath();
    S.ctx.ellipse(x, y + .3 * S.unit, R * .97, R * K * .92, 0, 0, Math.PI * 2);
    S.ctx.clip();
    S.ctx.globalCompositeOperation = 'lighter';
    const wide = R * 2.4, tall = R * K * 2.2;
    for (const [speed, alpha, flip] of [[.08, .24, 1], [-.05, .16, -1]]) {
      const slide = ((S.clock * speed) % 1 + 1) % 1 * wide;
      S.ctx.globalAlpha = alpha * (.8 + Math.sin(S.clock * 2.1 + flip) * .2);
      for (const dx of [-wide, 0]) S.ctx.drawImage(S.lavaArt, x - R * 1.2 + slide + dx, y - tall / 2 + .3 * S.unit, wide, tall * flip);
    }
    S.ctx.globalAlpha = 1;
    // Bubbles swell and burst in a new place each time.
    for (let i = 0; i < 4; i++) {
      const cycle = S.clock * .5 + i * .27, t = cycle % 1, seed = Math.floor(cycle) * 7 + i * 13;
      const a = seed * 2.39, d = .2 + (seed * .618 % 1) * .6;
      const bx = x + Math.cos(a) * R * d, by = y + .3 * S.unit + Math.sin(a) * R * K * .85 * d;
      glow(bx, by, S.unit * (.08 + t * .22), t < .85 ? '255,240,170' : '255,255,230', t < .85 ? .4 : (1 - t) * 4);
    }
    S.ctx.restore();
  }

  // ---- Ambient life ----

  // Bats circling under the temple roof.
  function drawBats() {
    S.ctx.save();
    S.ctx.fillStyle = '#1a0a24';
    S.ctx.strokeStyle = 'rgba(255,170,210,.55)';
    S.ctx.lineWidth = Math.max(1, S.unit * .02);
    for (let i = 0; i < 7; i++) {
      const home = [-9 + i * 3, -5.3 + (i % 3) * .4];
      const x = home[0] + Math.sin(S.clock * (.31 + i * .03) + i * 1.7) * 2.2, y = home[1] + Math.sin(S.clock * (.6 + i * .05) + i) * .45;
      const flap = Math.sin(S.clock * (13 + i) + i * 2), s = S.unit * (.26 + (i % 2) * .06), px = sx(x), py = y * S.unit;
      S.ctx.beginPath();
      S.ctx.moveTo(px - s * 1.4, py - flap * s * .9);
      S.ctx.quadraticCurveTo(px - s * .6, py - s * .2, px - s * .15, py);
      S.ctx.lineTo(px, py - s * .3);
      S.ctx.lineTo(px + s * .15, py);
      S.ctx.quadraticCurveTo(px + s * .6, py - s * .2, px + s * 1.4, py - flap * s * .9);
      S.ctx.quadraticCurveTo(px + s * .6, py + s * .35, px, py + s * .3);
      S.ctx.quadraticCurveTo(px - s * .6, py + s * .35, px - s * 1.4, py - flap * s * .9);
      S.ctx.fill();
      S.ctx.stroke();
    }
    S.ctx.restore();
  }

  // Birds crossing the evening sky over Elysium.
  function drawBirds() {
    S.ctx.save();
    S.ctx.strokeStyle = 'rgba(40,40,80,.75)';
    S.ctx.lineWidth = Math.max(1.2, S.unit * .035);
    S.ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = ((S.clock * (.35 + i * .04) + i * 4.7) % 30) - 15, y = -5.7 + (i % 3) * .4 + Math.sin(S.clock * .5 + i) * .2;
      const flap = Math.sin(S.clock * (7 + i) + i), s = S.unit * (.18 + (i % 2) * .05), px = sx(x), py = y * S.unit;
      S.ctx.beginPath();
      S.ctx.moveTo(px - s, py - flap * s * .6);
      S.ctx.quadraticCurveTo(px - s * .4, py - s * .3, px, py);
      S.ctx.quadraticCurveTo(px + s * .4, py - s * .3, px + s, py - flap * s * .6);
      S.ctx.stroke();
    }
    S.ctx.restore();
  }

  // Petals and butterflies are stamped from small sheets painted once: a petal at eight turns of
  // its tumble, a butterfly of each color at four openings of its wings.
  const butterflyColors = ['#ffd25a', '#9fe0ff', '#ff9ac0', '#fff4d0'];
  let petalArt, butterflyArt;
  function paintFlutter() {
    petalArt = makeCanvas(16 * 8, 32);
    let g = petalArt.getContext('2d');
    for (let k = 0; k < 8; k++) for (const [row, color] of [[0, '#ffd6e4'], [1, '#fff8ec']]) {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(k * 16 + 8, row * 16 + 8, 7, 3.5 * (.35 + .65 * Math.abs(Math.cos(k * Math.PI / 4))), k * Math.PI / 8, 0, Math.PI * 2);
      g.fill();
    }
    butterflyArt = makeCanvas(24 * 4, 16 * 4);
    g = butterflyArt.getContext('2d');
    butterflyColors.forEach((color, row) => {
      for (let k = 0; k < 4; k++) {
        const open = .15 + k * .28, x = k * 24 + 12, y = row * 16 + 8;
        g.fillStyle = color;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.ellipse(x + side * 4.4 * open, y - 1, 5.5 * open + .6, 5, side * .4, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#2a2030';
        g.fillRect(x - .7, y - 3.5, 1.4, 6.5);
      }
    });
  }

  // Butterflies fluttering round the edge of the garden floor.
  function drawButterflies() {
    if (!butterflyArt) paintFlutter();
    const w = S.unit * .5, h = S.unit * .33;
    for (let i = 0; i < 9; i++) {
      const a = S.clock * (.05 + i * .006) * (i % 2 ? 1 : -1) + i * .7, wobble = Math.sin(S.clock * 1.3 + i * 2) * .6;
      const x = Math.cos(a) * (S.arena.a + .2 + wobble), y = Math.sin(a) * (S.arena.b + .2 + wobble * .6);
      const z = 1.1 + Math.sin(S.clock * 2.2 + i) * .35, open = Math.min(3, Math.floor(Math.abs(Math.cos(S.clock * 16 + i * 3)) * 4));
      S.ctx.drawImage(butterflyArt, open * 24, (i % 4) * 16, 24, 16, sx(x) - w / 2, sy(y, z) - h / 2, w, h);
    }
  }

  // Petals drifting down across the garden, tumbling as they fall.
  function drawPetals() {
    if (!petalArt) paintFlutter();
    const size = S.unit * .16;
    S.ctx.save();
    for (let i = 0; i < 26; i++) {
      const fall = (S.clock * (.08 + i % 4 * .015) + i * .137) % 1;
      const x = ((i * 5.3 + S.clock * (.5 + i % 3 * .15)) % 26) - 13 + Math.sin(S.clock + i) * .4, y = (i * 3.77) % 13 - 6.5;
      S.ctx.globalAlpha = Math.min(1, (1 - fall) * 4, fall * 8) * .85;
      const turn = Math.floor((S.clock * 2 + i) * 8 / Math.PI) & 7;
      S.ctx.drawImage(petalArt, turn * 16, (i % 3 ? 0 : 1) * 16, 16, 16, sx(x) - size / 2, sy(y, 5 - fall * 5) - size / 2, size, size);
    }
    S.ctx.restore();
  }

  // Motes of light (or embers, or fireflies) rising from the floor.
  function drawMotes(count, colors, speed = 1, height = 3, size = .13) {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const x = ((i * 7.31 + Math.sin(S.clock * .2 + i) * 1.5 + 24) % 24) - 12;
      const rise = (S.clock * (.12 + i % 5 * .03) * speed + i * .37) % 1;
      glow(sx(x), sy(((i * 3.77) % 13) - 6.5, rise * height), S.unit * size, colors[i % colors.length], Math.sin(rise * Math.PI) * .7);
    }
    S.ctx.restore();
  }

  // A cloth banner on a pole with a crossbar, swaying from the bottom; drawn in screen units.
  function banner(atX, atY, tall, wide, long, [cloth, trim, mark], phase) {
    // Banners stand by the edge of the floor too.
    const x = atX * S.arena.a / 10.2, foot = atY * S.arena.b / 6.9;
    const px = sx(x), base = foot * S.unit, top = (foot - tall) * S.unit, w = wide * S.unit, l = long * S.unit;
    const sway = t => (Math.sin(S.clock * 1.6 + phase + t * 2.2) * .5 + Math.sin(S.clock * 2.7 + phase * 2) * .25) * t * S.unit * .22;
    S.ctx.save();
    S.ctx.lineCap = 'round';
    S.ctx.strokeStyle = dusk();
    S.ctx.lineWidth = S.unit * .08;
    S.ctx.beginPath();
    S.ctx.moveTo(px, base);
    S.ctx.lineTo(px, top - S.unit * .1);
    S.ctx.moveTo(px - w * .62, top);
    S.ctx.lineTo(px + w * .62, top);
    S.ctx.stroke();
    S.ctx.strokeStyle = '#8a6e3a';
    S.ctx.lineWidth = S.unit * .05;
    S.ctx.stroke();
    S.ctx.beginPath();
    S.ctx.moveTo(px - w / 2, top);
    S.ctx.lineTo(px + w / 2, top);
    for (let k = 1; k <= 4; k++) S.ctx.lineTo(px + w / 2 + sway(k / 4), top + l * k / 4);
    S.ctx.lineTo(px + sway(.85), top + l * .8);
    S.ctx.lineTo(px - w / 2 + sway(1), top + l);
    for (let k = 3; k >= 1; k--) S.ctx.lineTo(px - w / 2 + sway(k / 4), top + l * k / 4);
    S.ctx.closePath();
    S.ctx.fillStyle = cloth;
    S.ctx.fill();
    S.ctx.lineWidth = Math.max(1, S.unit * .04 * SCENE_LINE);
    S.ctx.strokeStyle = dusk();
    S.ctx.stroke();
    S.ctx.fillStyle = trim;
    S.ctx.fillRect(px - w / 2 + sway(.1), top + l * .08, w, S.unit * .06);
    S.ctx.beginPath();
    S.ctx.arc(px + sway(.45), top + l * .42, w * .2, 0, Math.PI * 2);
    S.ctx.fillStyle = mark;
    S.ctx.fill();
    S.ctx.restore();
  }

  // Glints drifting on the water (or the molten lake) round the foot of the platform.
  function drawShimmer(rgb) {
    const rx = S.arena.a + .75, ry = (S.arena.b + .75) * K;
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + S.clock * .03 * (i % 2 ? 1 : -1), far = 1.14 + (i * .37 % 1) * .34;
      if (Math.sin(a) < -.25) continue;
      const life = (S.clock * .35 + i * .61) % 1, x = Math.cos(a) * rx * far, y = Math.sin(a) * ry * far + 1.5;
      S.ctx.globalAlpha = Math.sin(life * Math.PI) * .55;
      S.ctx.drawImage(glowStamp(rgb), (x - .35) * S.unit, (y - .04) * S.unit, .7 * S.unit, .08 * S.unit);
    }
    S.ctx.restore();
  }
  function drawCrackPulse(rgb) {
    S.ctx.save();
    S.ctx.globalCompositeOperation = 'lighter';
    S.cracks.forEach(([x, y], i) => {
      const pulse = Math.max(0, Math.sin(S.clock * .9 - i * .55)) ** 2;
      if (pulse > .02) glow(sx(x), sy(y), S.unit * .5, rgb, pulse * .35);
    });
    S.ctx.restore();
  }

  Object.assign(D, {
    paintPit, paintLava, paintFrame, paintWeather, drawShimmer, drawCrackPulse, drawBats, drawFalls,
    drawMist, drawShafts, drawMotes, drawPit, banner, drawBirds, drawPetals, drawButterflies
  });
})(this);
