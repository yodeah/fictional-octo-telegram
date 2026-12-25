// The floor layer: stage light, the platform, what a catacomb room has lying about, and what lies
// past the painted area. Painted once per map and size.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const { bounds, noise, K, ellipsePath, shapeAt, dusk, blob, beyond } = D;

  // Distance haze in the arena's own color: thickest at the horizon, gone by the floor's middle.
  function hazeFill(g) {
    const [rgb, alpha] = D.theme().haze;
    const fill = g.createLinearGradient(0, bounds.y, 0, -1.5);
    for (const [at, k] of [[0, .2], [.28, .75], [.42, 1], [.56, .72], [.76, .3], [1, 0]]) fill.addColorStop(at, `rgba(${rgb},${alpha * k})`);
    return fill;
  }

  // Haze and darkening over everything outside the floor. The ring itself stays clear.
  function atmosphere(g, rx, ry) {
    const [rgb, alpha] = D.theme().night;
    g.save();
    g.beginPath();
    g.rect(bounds.x, bounds.y, bounds.w, bounds.h);
    g.ellipse(0, 0, rx + .1, ry + .1, 0, 0, Math.PI * 2);
    g.clip('evenodd');
    g.fillStyle = hazeFill(g);
    g.fillRect(bounds.x, bounds.y, bounds.w, -1.5 - bounds.y);
    const side = g.createRadialGradient(0, 0, 9.5, 0, 0, 17);
    side.addColorStop(0, `rgba(${rgb},0)`);
    side.addColorStop(1, `rgba(${rgb},${alpha})`);
    g.fillStyle = side;
    g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    g.restore();
  }

  // The floor as a stage: a soft light on the middle, falling off to a darker, cooler edge.
  function stageLight(g, rx, ry) {
    const { light, lift, mid, edge } = D.theme().stage;
    g.save();
    g.scale(1, ry / rx);
    const wash = (mode, stops) => {
      const fill = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      stops.forEach(([at, color]) => fill.addColorStop(at, color));
      g.globalCompositeOperation = mode;
      g.fillStyle = fill;
      g.fillRect(-rx, -rx, rx * 2, rx * 2);
    };
    wash('soft-light', [[0, `rgba(${light},${lift})`], [.4, `rgba(${light},${lift * .65})`], [.75, `rgba(${light},0)`]]);
    wash('multiply', [[0, '#ffffff'], [.4, '#ffffff'], [.72, mid], [1, edge]]);
    g.restore();
  }

  function paintFloor(g) {
    const t = D.theme();
    S.cracks = [];
    const r = noise(71);
    g.fillStyle = moat(g);
    g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = t.ripple(r);
      g.lineWidth = .04;
      const x = bounds.x + r() * bounds.w, y = bounds.y + r() * bounds.h;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + .5, y - .12, x + 1 + r(), y);
      g.stroke();
    }
    t.backdrop(g);
    if (!S.dress) D.paintStands(g);
    const rx = S.arena.a + .75, ry = (S.arena.b + .75) * K;
    platformWall(g, rx, ry, t.wall);
    ellipsePath(g, 0, 0, rx, ry);
    g.fillStyle = t.platform;
    g.fill();
    g.save();
    ellipsePath(g, 0, 0, rx - .12, ry - .08);
    g.clip();
    S.tones = t.tones;
    D.paving(g, r, t);
    t.inlay(g, r);
    if (S.arena.floor) refloor(g, t);
    debris(g, noise(57), rx, ry);
    if (S.dress) scatter(g, rx, ry);
    floorLight(g, ry, t.pools);
    stageLight(g, rx, ry);
    for (const o of S.arena.obstacles) if (o.kind === 'pit') D.paintPit(g, o); else if (o.kind === 'pool') paintPool(g, o);
    g.restore();
    platformRim(g, rx, ry, t.rim);
    // A room's columns stand on the floor's far edge, where haze would cut them in two.
    if (S.dress) atmosphere(g, rx, ry);
    t.surroundings(g, r, rx, ry);
    if (!S.dress) atmosphere(g, rx, ry);
    if (S.dress?.kind === 'boss') paintGate(g, ry);
  }

  // Some catacomb rooms have no seal in the middle: plain flags laid over it, or a long worn carpet.
  function refloor(g, t) {
    g.save();
    ellipsePath(g, 0, 0, 3.15, 3.15 * K);
    g.clip();
    g.fillStyle = t.grout;
    g.fillRect(-4, -4, 8, 8);
    const r = noise(131);
    g.scale(1, K);
    S.tones = t.tones;
    for (let row = -3; row < 3; row++) {
      for (let x = -4.2 + (row & 1) * .7; x < 4; x += 1.4) {
        const y = row * 1.1;
        D.stone(g, [[x, y], [x + 1.4, y], [x + 1.4, y + 1.1], [x, y + 1.1]], t.stone(r), r);
      }
    }
    g.restore();
    if (S.arena.floor !== 'runner') return;
    const long = S.arena.a * .82, wide = 1.15 * K;
    const [cloth, trim] = { temple: ['#14504c', '#c9a454'], forge: ['#5c1410', '#c07a3a'], garden: ['#54406c', '#ecca70'] }[D.look()];
    g.save();
    g.globalAlpha = .82;
    shapeAt(g, [[-long, -wide], [long, -wide], [long, wide], [-long, wide]], cloth, .06);
    g.strokeStyle = trim;
    g.lineWidth = .09;
    g.strokeRect(-long + .2, -wide + .14, long * 2 - .4, wide * 2 - .28);
    for (let x = -long + 1.2; x < long - .8; x += 1.5) shapeAt(g, [[x - .34, 0], [x, -.24], [x + .34, 0], [x, .24]], trim, .03);
    g.restore();
  }

  // ---- Catacomb dressing ----
  // Painted into the floor once, from the room's seed: bones, broken weapons, coffins, candles and
  // chains, a tint for the setting, and what marks an elite, hoard, font or boss room.
  const DRESS_TINT = { temple: 'rgba(30,120,90,.13)', forge: 'rgba(120,20,0,.16)', garden: 'rgba(110,80,170,.12)' };

  function scatter(g, rx, ry) {
    const r = noise(1 + S.dress.seed % 2147483000);
    for (let i = 0; i < 4; i++) r();
    g.fillStyle = DRESS_TINT[D.look()];
    g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    const spot = (d0, d1) => {
      const a = r() * Math.PI * 2, d = d0 + r() * (d1 - d0);
      return [Math.cos(a) * d * rx, Math.sin(a) * d * ry];
    };
    const bar = (x, y, turn, long, wide, color) => {
      const c = Math.cos(turn) * long / 2, s = Math.sin(turn) * long / 2 * K;
      g.lineCap = 'round';
      for (const [w, col] of [[wide + .05, dusk()], [wide, color]]) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x - c, y - s);
        g.lineTo(x + c, y + s);
        g.stroke();
      }
      return [[x - c, y - s], [x + c, y + s]];
    };
    const skull = (x, y) => {
      blob(g, x, y, .17, dusk());
      blob(g, x, y - .01, .13, '#d9d0b8');
      for (const dx of [-.05, .05]) blob(g, x + dx, y, .032, dusk());
    };
    const things = {
      bones() {
        const [x, y] = spot(.35, .9);
        for (let i = 0; i < 3 + r() * 3; i++) {
          for (const end of bar(x + (r() - .5), y + (r() - .5) * .6, r() * 6.3, .4 + r() * .25, .06, '#cfc5aa')) blob(g, ...end, .055, '#cfc5aa');
        }
        if (r() < .7) skull(x + .2, y - .15);
      },
      weapons() {
        const [x, y] = spot(.4, .88), turn = r() * 6.3;
        const [, tip] = bar(x, y, turn, .9 + r() * .4, .07, '#7a4a2c');
        shapeAt(g, [[tip[0], tip[1] - .13], [tip[0] + .34, tip[1]], [tip[0], tip[1] + .11]], '#98a8b0', .035);
        bar(x - .2, y + .45, turn + 1.3, .55, .08, '#a9bcc6');
      },
      coffin() {
        const [x, y] = spot(.7, .86), turn = x < 0 ? .5 - r() * .3 : r() * .3 - .5;
        g.save();
        g.translate(x, y);
        g.scale(1, K);
        g.rotate(turn);
        const lid = [[-1.05, -.28], [-.5, -.52], [1.05, -.3], [1.05, .3], [-.5, .52], [-1.05, .28]];
        shapeAt(g, lid.map(([px, py]) => [px + .1, py + .16]), '#1a100c', .07);
        shapeAt(g, lid, '#5a3d28', .07);
        shapeAt(g, lid.map(([px, py]) => [px * .8, py * .66]), '#6e4c32', .04);
        g.fillStyle = '#b08d48';
        g.fillRect(-.55, -.05, .75, .1);
        g.fillRect(-.33, -.24, .1, .48);
        g.restore();
      },
      candles() {
        const [x, y] = spot(.6, .92);
        D.radial(g, x, y, 1.1, [[0, 'rgba(255,190,90,.35)'], [1, 'rgba(255,150,60,0)']]);
        for (let i = 0; i < 3 + r() * 3; i++) {
          const px = x + (r() - .5) * .75, py = y + (r() - .5) * .45, tall = .16 + r() * .22;
          shapeAt(g, [[px - .05, py], [px + .05, py], [px + .05, py - tall], [px - .05, py - tall]], '#e8dcb8', .03);
          blob(g, px, py - tall - .07, .065, '#ffb648');
          blob(g, px, py - tall - .06, .03, '#fff4c8');
        }
      },
      chain() {
        let [x, y] = spot(.45, .85), a = r() * 6.3;
        for (let i = 0; i < 10; i++) {
          a += (r() - .5) * .9;
          x += Math.cos(a) * .2;
          y += Math.sin(a) * .2 * K;
          for (const [w, color] of [[.09, dusk()], [.04, '#8b929c']]) {
            g.strokeStyle = color;
            g.lineWidth = w;
            ellipsePath(g, x, y, .12, i % 2 ? .04 : .08);
            g.stroke();
          }
        }
      }
    };
    // Each room favors two kinds of litter, so neighbors don't look alike.
    const names = Object.keys(things), first = Math.floor(r() * names.length);
    const second = (first + 1 + Math.floor(r() * (names.length - 1))) % names.length;
    for (const name of names) {
      const count = name === names[first] || name === names[second] ? 4 : r() < .5 ? 1 : 0;
      for (let i = 0; i < count; i++) things[name]();
    }

    if (S.dress.kind === 'elite') {
      // A circle drawn in blood with a skull at each point.
      g.strokeStyle = 'rgba(170,20,30,.75)';
      g.lineWidth = .14;
      ellipsePath(g, 0, 0, 3.6, 3.6 * K);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + .5, x = Math.cos(a) * 3.6, y = Math.sin(a) * 3.6 * K;
        D.radial(g, x, y, .8, [[0, 'rgba(255,60,40,.45)'], [1, 'rgba(255,60,40,0)']]);
        skull(x, y);
      }
    }
    if (S.dress.kind === 'hoard') {
      for (let i = 0; i < 9; i++) {
        const [x, y] = i < 3 ? [(i - 1) * 2.6 + (r() - .5), -ry * (.45 + r() * .2)] : spot(.3, .85);
        D.radial(g, x, y, 1, [[0, 'rgba(255,205,80,.35)'], [1, 'rgba(255,205,80,0)']]);
        for (let k = 0; k < 26; k++) {
          const px = x + (r() - .5) * 1.1 * r(), py = y + (r() - .5) * .6 * r();
          blob(g, px, py, .085, dusk());
          blob(g, px, py - .01, .062, r() < .3 ? '#fff0a8' : '#e2ac38');
        }
        if (i % 3 === 0) D.urn(g, x + .5, y - .1, .7);
      }
    }
    if (S.dress.kind === 'font') {
      const y = -ry * .34;
      D.radial(g, 0, y, 4, [[0, 'rgba(120,255,230,.45)'], [1, 'rgba(120,255,230,0)']]);
      for (const [rad, color] of [[1.7, dusk()], [1.6, '#8d8a7c'], [1.3, '#c2bca6'], [1.1, dusk()], [1, '#1f8f92']]) {
        ellipsePath(g, 0, y, rad, rad * K);
        g.fillStyle = color;
        g.fill();
      }
      D.radial(g, 0, y, .9, [[0, '#eafff8'], [.5, 'rgba(130,255,225,.8)'], [1, 'rgba(60,200,190,0)']]);
    }
    if (S.dress.kind === 'boss') {
      // Daylight through the bars, falling across the floor.
      const light = g.createLinearGradient(0, -ry, 0, ry * .5);
      light.addColorStop(0, 'rgba(255,244,205,.55)');
      light.addColorStop(1, 'rgba(255,236,180,0)');
      g.save();
      g.globalCompositeOperation = 'screen';
      shapeAt(g, [[-1.3, -ry], [1.3, -ry], [3.4, ry * .5], [-3.4, ry * .5]], light, 0);
      g.restore();
    }
  }

  // The barred gate on the far side of the boss room, with the living day behind it.
  function paintGate(g, ry) {
    const foot = -ry + .25, wide = 1.7, spring = foot - 1.7;
    D.radial(g, 0, spring, 3.6, [[0, 'rgba(255,240,190,.5)'], [1, 'rgba(255,230,160,0)']]);
    const arch = (w, lift = 0) => {
      g.beginPath();
      g.moveTo(-w, foot + lift);
      g.lineTo(-w, spring);
      g.ellipse(0, spring, w, w * .7, 0, Math.PI, Math.PI * 2);
      g.lineTo(w, foot + lift);
      g.closePath();
    };
    const fill = (color, line = .08) => {
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = line;
      g.stroke();
    };
    arch(wide + .4);
    fill('#6d6a60');
    arch(wide);
    const sky = g.createLinearGradient(0, spring - wide, 0, foot);
    sky.addColorStop(0, '#8fc4ee');
    sky.addColorStop(.65, '#fff3cc');
    sky.addColorStop(1, '#e8c878');
    fill(sky);
    g.save();
    arch(wide);
    g.clip();
    blob(g, .45, spring - .35, .34, '#fffbe8');
    blob(g, -.9, foot + .25, .9, '#6f8f4e');
    blob(g, 1, foot + .35, .8, '#5c7c42');
    const iron = (x0, y0, x1, y1) => {
      for (const [w, color] of [[.2, dusk()], [.11, '#3b3f48']]) {
        g.strokeStyle = color;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    };
    for (let x = -wide + .35; x < wide; x += .45) iron(x, spring - wide, x, foot);
    for (const y of [spring - .1, foot - .7]) iron(-wide, y, wide, y);
    g.restore();
    shapeAt(g, [[-wide - .6, foot], [wide + .6, foot], [wide + .75, foot + .22], [-wide - .75, foot + .22]], '#8b877a', .06);
  }

  // Still black water in a stone lip: the middle of a ring room outside the forge.
  function paintPool(g, o) {
    const x = o.x, y = o.y * K, R = o.r, garden = D.look() === 'garden';
    ellipsePath(g, x, y + .08, R + .45, (R + .45) * K);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fill();
    for (const [rad, color] of [[R + .36, dusk()], [R + .3, garden ? '#ddd5bc' : '#4d7074'], [R + .02, dusk()], [R - .05, garden ? '#3d8f96' : '#06262e']]) {
      ellipsePath(g, x, y, rad, rad * K);
      g.fillStyle = color;
      g.fill();
    }
    D.radial(g, x - R * .2, y - R * .15, R * .8, [[0, 'rgba(190,255,240,.4)'], [1, 'rgba(120,220,210,0)']]);
    g.strokeStyle = 'rgba(210,255,245,.25)';
    g.lineWidth = .045;
    for (const rad of [.35, .65]) {
      ellipsePath(g, x + .15, y, R * rad, R * rad * K);
      g.stroke();
    }
  }

  function moat(g) {
    const water = g.createRadialGradient(0, 0, 3, 0, 0, 17);
    D.theme().moat.forEach((color, i) => water.addColorStop([0, .55, 1][i], color));
    return water;
  }

  // What lies past the painted area on a tall screen: the cave roof or the night sky above, and
  // more water below. The floor's top and bottom edges fade into it (see fadeEdges).
  function paintApron(g) {
    const t = D.theme(), r = noise(613);
    g.fillStyle = moat(g);
    g.fillRect(beyond.x, 0, beyond.w, beyond.h / 2);
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = t.ripple(r);
      g.lineWidth = .06;
      const x = beyond.x + r() * beyond.w, y = 8 + r() * 12;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + .5, y - .12, x + 1 + r(), y);
      g.stroke();
    }
    for (let i = 0; i < 14; i++) D.rock(g, beyond.x + r() * beyond.w, 10.5 + r() * 8, .25 + r() * .5, r, D.rockLooks[D.look()]);
    const [deep, near] = t.sky;
    const sky = g.createLinearGradient(0, beyond.y, 0, bounds.y);
    sky.addColorStop(0, deep);
    sky.addColorStop(1, near);
    g.fillStyle = sky;
    g.fillRect(beyond.x, beyond.y, beyond.w, bounds.y + 2 - beyond.y);
    t.overhead(g, r);
  }

  // Rows of rock teeth, fainter the higher they hang.
  function caveRoof(g, r, color, rim) {
    for (const [y, alpha] of [[-17.5, .35], [-14.6, .55], [-12.2, .8]]) {
      g.globalAlpha = alpha;
      for (let x = beyond.x; x < beyond.x + beyond.w; x += .8 + r() * 1.3) {
        const long = .6 + r() ** 2 * 2, wide = .3 + r() * .6, top = y - r();
        shapeAt(g, [[x - wide, top], [x + wide, top], [x + wide * .5, top + long * .4], [x, top + long], [x - wide * .6, top + long * .35]], color, 0);
        g.strokeStyle = rim;
        g.lineWidth = .07;
        g.beginPath();
        g.moveTo(x - wide * .6, top + long * .35);
        g.lineTo(x, top + long);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  function nightSky(g, r) {
    for (let i = 0; i < 90; i++) blob(g, beyond.x + r() * beyond.w, beyond.y + r() * 9.5, .03 + r() * .05, `rgba(255,244,214,${.2 + r() * .55})`);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(190,170,230,${.05 + r() * .09})`;
      ellipsePath(g, beyond.x + r() * beyond.w, -16 + r() * 5.5, 1.8 + r() * 2.8, .12 + r() * .18);
      g.fill();
    }
  }

  // Dissolves the floor layer's top and bottom edges so the apron shows through without a seam.
  function fadeEdges(g) {
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (const [edge, inner] of [[bounds.y, bounds.y + 1.5], [bounds.y + bounds.h, bounds.y + bounds.h - 2]]) {
      const fade = g.createLinearGradient(0, edge, 0, inner);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(bounds.x, Math.min(edge, inner), bounds.w, Math.abs(inner - edge));
    }
    g.restore();
  }

  // Painted light: the sunset spills over the far side, the water throws teal up from the flanks,
  // and the rest falls toward violet shadow. Drawn inside the floor's clip.
  function floorLight(g, ry, pools) {
    const pool = (x, y, radius, rgb, alpha, mode = 'screen') => {
      g.save();
      g.globalCompositeOperation = mode;
      g.translate(x, y);
      g.scale(1, K);
      const light = g.createRadialGradient(0, 0, 0, 0, 0, radius);
      light.addColorStop(0, `rgba(${rgb},${alpha})`);
      light.addColorStop(.55, `rgba(${rgb},${alpha * .45})`);
      light.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = light;
      g.fillRect(-radius, -radius, radius * 2, radius * 2);
      g.restore();
    };
    for (const [x, y, radius, rgb, alpha, mode] of pools(ry)) pool(x, y, radius, rgb, alpha, mode);
  }

  // The drop below the floor: a lit stone wall with arched niches, falling into shadow.
  function platformWall(g, rx, ry, P) {
    const deep = 1.5;
    ellipsePath(g, 0, deep + .12, rx + .22, ry + .1);
    g.fillStyle = 'rgba(0,8,16,.6)';
    g.fill();
    const slices = 30;
    for (let i = slices; i >= 0; i--) {
      const t = i / slices;
      ellipsePath(g, 0, t * deep, rx, ry);
      g.fillStyle = `hsl(${P.hue + t * P.turn}, ${P.sat}%, ${P.light - t * P.drop}%)`;
      g.fill();
    }
    const at = (a, down) => [Math.cos(a) * rx, Math.sin(a) * ry + down];
    const count = 34;
    for (let i = 0; i <= count / 2; i++) {
      const a = i / (count / 2) * Math.PI;
      // Buttresses between the niches.
      const [x, y] = at(a, 0);
      shapeAt(g, [[x - .13, y + .18], [x + .13, y + .18], [x + .09, y + deep * .92], [x - .09, y + deep * .92]], P.buttress, .05);
      g.fillStyle = P.buttressLight;
      g.fillRect(x - .09, y + .22, .05, deep * .6);
      const mid = a + Math.PI / count;
      if (mid > Math.PI - .05) continue;
      const [mx, my] = at(mid, 0);
      const wide = .26 * Math.max(.3, Math.sin(mid));
      shapeAt(g, [[mx - wide, my + 1.05], [mx - wide, my + .55], [mx, my + .32], [mx + wide, my + .55], [mx + wide, my + 1.05]], P.niche, .06);
      const lit = i % 3 === 1;
      blob(g, mx, my + .72, .24, P.glow[lit ? 0 : 2]);
      blob(g, mx, my + .74, .07, P.glow[lit ? 1 : 3]);
    }
    for (const [down, wide, color] of [[.16, .13, P.bands[0]], [deep * .94, .1, P.bands[1]]]) {
      g.beginPath();
      g.ellipse(0, down, rx, ry, 0, 0, Math.PI);
      g.strokeStyle = dusk();
      g.lineWidth = wide + .08;
      g.stroke();
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.stroke();
    }
  }

  // The edge of the floor: a Greek key inlaid in gold, a heavy lip and jeweled bosses.
  function platformRim(g, rx, ry, P) {
    const keys = 58;
    // u runs around the ring (one key per unit), v from the edge inward.
    const at = (u, v) => {
      const a = u / keys * Math.PI * 2;
      return [Math.cos(a) * (rx - v), Math.sin(a) * (ry - v * K)];
    };
    const path = points => {
      g.beginPath();
      points.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](...at(u, v)));
    };
    const ring = v => Array.from({ length: keys * 4 + 1 }, (_, i) => [i / 4, v]);
    g.lineJoin = 'round';
    path([...ring(.12), ...ring(.72).reverse()]);
    g.closePath();
    g.fillStyle = P.band;
    g.fill();
    for (const v of [.2, .66]) {
      path(ring(v));
      g.strokeStyle = P.line;
      g.lineWidth = .045;
      g.stroke();
    }
    for (let i = 0; i < keys; i++) {
      path([[i, .58], [i, .28], [i + .76, .28], [i + .76, .5], [i + .26, .5], [i + .26, .39], [i + .5, .39]]);
      g.strokeStyle = P.key;
      g.lineWidth = .055;
      g.stroke();
      path([[i, .58], [i + 1, .58]]);
      g.stroke();
    }
    ellipsePath(g, 0, 0, rx - .06, ry - .04);
    for (const [wide, color] of [[.32, dusk()], [.2, P.lip[0]], [.07, P.lip[1]]]) {
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const [x, y] = at(i / 24 * keys, .06);
      const big = i % 3 === 0, size = big ? .27 : .15;
      blob(g, x, y, size, dusk());
      blob(g, x, y - .02, size * .74, P.boss[0]);
      blob(g, x - size * .18, y - size * .22, size * .22, P.boss[1]);
      if (!big) continue;
      blob(g, x, y - .02, size * .42, dusk());
      blob(g, x, y - .02, size * .32, P.gems[i % 6 ? 0 : 1]);
      blob(g, x - .03, y - .06, size * .1, 'rgba(255,255,255,.45)');
    }
  }

  // What earlier bouts left behind near the edge, painted into the floor once, so it costs nothing per
  // frame: old bloodstains and a few things of the arena's own. The temple's metal has turned green,
  // the forge keeps scrap and ingots, and the garden dried laurel.
  const LITTER = {
    temple: { kinds: ['shield', 'arrows', 'helm', 'spear', 'arrows'], metal: '#6f8c8a', face: '#2c5a52' },
    forge: { kinds: ['blade', 'ingots', 'spear', 'blade', 'ingots'], metal: '#6a6870', face: '#5e2620' },
    garden: { kinds: ['laurel', 'helm', 'laurel', 'arrows', 'blade'], metal: '#9aa8ac', face: '#35587c' }
  };
  function debris(g, r, rx, ry) {
    const spot = (d0, d1) => {
      const a = r() * Math.PI * 2, d = d0 + r() * (d1 - d0);
      return [Math.cos(a) * d * rx, Math.sin(a) * d * ry];
    };
    const L = LITTER[D.look()];
    for (let i = 0; i < 8; i++) {
      const [x, y] = spot(.72, .93), size = .25 + r() * .4;
      for (let k = 0; k < 4; k++) {
        g.fillStyle = `rgba(${60 + r() * 30},8,${18 + r() * 10},${.16 + r() * .14})`;
        g.beginPath();
        g.ellipse(x + (r() - .5) * size, y + (r() - .5) * size * K, size * (.3 + r() * .5), size * K * (.25 + r() * .4), r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      for (let k = 0; k < 5; k++) blob(g, x + (r() - .5) * size * 2.4, y + (r() - .5) * size * 1.4 * K, .02 + r() * .04, 'rgba(70,6,16,.35)');
    }
    const shadow = (x, y, w) => {
      g.fillStyle = 'rgba(0,12,18,.4)';
      g.beginPath();
      g.ellipse(x + .06, y + .06, w * 1.7, w * 1.7 * K * .45, 0, 0, Math.PI * 2);
      g.fill();
    };
    // One piece to each fifth of the ring, so they never heap up.
    const first = r() * Math.PI * 2;
    for (const [i, kind] of L.kinds.entries()) {
      const a = first + (i + r() * .5) / L.kinds.length * Math.PI * 2, d = .78 + r() * .11, turn = r() * Math.PI * 2;
      const x = Math.cos(a) * d * rx, y = Math.sin(a) * d * ry;
      const c = Math.cos(turn), sn = Math.sin(turn);
      const S = 1.7;
      const at = (u, v) => [x + (u * c - v * sn) * S, y + (u * sn + v * c) * K * S];
      if (kind === 'blade') {
        shadow(x, y, .4);
        shapeAt(g, [at(-.36, -.04), at(-.12, -.05), at(.18, -.04), at(.26, .02), at(.12, .05), at(-.36, .04)], L.metal, .03);
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .015;
        g.beginPath(); g.moveTo(...at(-.3, -.015)); g.lineTo(...at(.12, -.02)); g.stroke();
        shapeAt(g, [at(-.4, -.13), at(-.36, -.13), at(-.36, .13), at(-.4, .13)], '#8a6a2e', .025);
        shapeAt(g, [at(-.58, -.035), at(-.4, -.035), at(-.4, .035), at(-.58, .035)], '#4a2a1c', .025);
        blob(g, ...at(-.6, 0), .045, '#b58a3a');
      } else if (kind === 'spear') {
        shadow(x, y, .7);
        g.strokeStyle = dusk(); g.lineWidth = .075;
        g.beginPath(); g.moveTo(...at(-.75, 0)); g.lineTo(...at(.4, 0)); g.stroke();
        g.strokeStyle = '#7a4a2c'; g.lineWidth = .045;
        g.beginPath(); g.moveTo(...at(-.75, 0)); g.lineTo(...at(.4, 0)); g.stroke();
        shapeAt(g, [at(.38, -.07), at(.7, 0), at(.38, .07)], L.metal, .025);
        // Snapped: a splintered stub lies apart from the head.
        g.strokeStyle = '#5e3824'; g.lineWidth = .04;
        g.beginPath(); g.moveTo(...at(-.9, .2)); g.lineTo(...at(-1.15, .32)); g.stroke();
      } else if (kind === 'shield') {
        shadow(x, y, .38);
        g.save();
        g.translate(x, y);
        g.scale(S, K * S);
        g.rotate(turn);
        for (const [rad, color] of [[.36, '#6e5a34'], [.3, L.face], [.08, '#8f7a4a']]) {
          g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2);
          g.fillStyle = color; g.fill();
          g.strokeStyle = dusk(); g.lineWidth = .03; g.stroke();
        }
        g.strokeStyle = 'rgba(10,4,8,.8)'; g.lineWidth = .025;
        g.beginPath(); g.moveTo(.06, -.06); g.lineTo(.18, -.16); g.lineTo(.16, -.26); g.stroke();
        g.restore();
      } else if (kind === 'helm') {
        shadow(x, y, .28);
        g.save();
        g.translate(x, y);
        g.scale(S, K * S);
        g.fillStyle = '#75603a'; g.strokeStyle = dusk(); g.lineWidth = .03;
        g.beginPath(); g.ellipse(0, .03, .27, .2, turn, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = L.metal;
        g.beginPath(); g.arc(0, -.02, .17, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.beginPath(); g.arc(-.05, -.07, .05, 0, Math.PI * 2); g.fill();
        g.restore();
      } else if (kind === 'ingots') {
        // Cold bars knocked off a smith's stack.
        shadow(x, y, .32);
        for (const [u, v] of [[-.2, .06], [.16, -.04], [-.02, -.1]]) {
          shapeAt(g, [at(u - .18, v - .06), at(u + .14, v - .06), at(u + .18, v + .06), at(u - .14, v + .06)], '#4c4347', .035);
          shapeAt(g, [at(u - .15, v - .04), at(u + .12, v - .04), at(u + .13, v - .01), at(u - .14, v - .01)], '#73646a', 0);
        }
      } else if (kind === 'laurel') {
        // A victor's sprig, dropped and drying.
        g.strokeStyle = '#5c5434'; g.lineWidth = .04;
        g.beginPath(); g.moveTo(...at(-.42, .1)); g.quadraticCurveTo(...at(0, -.18), ...at(.42, .08)); g.stroke();
        for (let k = 0; k < 8; k++) {
          const u = -.36 + k * .1, v = -.08 + u * u * .9, side = k % 2 ? 1 : -1;
          shapeAt(g, [at(u, v), at(u + .06, v + side * .11), at(u + .17, v + side * .08), at(u + .09, v)], k % 3 ? '#66803f' : '#8a8248', .025);
        }
      } else {
        for (let k = 0; k < 3; k++) {
          const u = (r() - .5) * .8, v = (r() - .5) * .8, a2 = turn + (r() - .5) * .8;
          const tip = [x + u + Math.cos(a2) * .5, y + (v + Math.sin(a2) * .5) * K], tail = [x + u - Math.cos(a2) * .5, y + (v - Math.sin(a2) * .5) * K];
          g.strokeStyle = dusk(); g.lineWidth = .045;
          g.beginPath(); g.moveTo(...tail); g.lineTo(...tip); g.stroke();
          g.strokeStyle = '#d6b27a'; g.lineWidth = .022;
          g.beginPath(); g.moveTo(...tail); g.lineTo(...tip); g.stroke();
          blob(g, ...tail, .07, k % 2 ? '#c83b3b' : '#f2ead8');
        }
      }
    }
  }

  Object.assign(D, { hazeFill, paintFloor, fadeEdges, paintApron, caveRoof, nightSky });
})(this);
