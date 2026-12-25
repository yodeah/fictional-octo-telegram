// The picture: a high three-quarter camera over a painted Underworld arena, inked procedural
// fighters built from 3D joints, and all effects. Reads the duel, never changes it.
(function (root) {
  const { weapons, shields, spells, maps, moves } = root.HadesData;
  // The map being shown; draw() switches it to the bout's and repaints the scenery.
  let arena = maps.temple, mapKey = 'temple';
  const Sprites = root.HadesSprites;

  const K = .64;      // how much floor depth is foreshortened
  const Z = .80;      // how tall one unit of height appears
  const ink = '#0b1116';
  const looks = Sprites.looks;
  const steel = '#c9d6dc', gold = '#d9a84e';
  const reducedMotion = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let canvas, ctx, width = 0, height = 0, unit = 40, dpr = 1;
  let floor, apron, decals, decalCtx, brazierSprite, obstacleArt = [];
  const bounds = { x: -15, y: -10, w: 30, h: 20 }; // painted area, in screen units
  // A tall canvas gets a camera that zooms in much further, so it needs finer art.
  const isPortrait = () => height >= width * .88;
  // Pixels in one scenery layer on a phone, about 17 MB. There are two: the floor and the blood.
  const MAX_SCENERY = 4.2e6;
  let painted = ''; // the map, dressing and resolution the floor was last painted at
  // What a catacomb room has lying about: { kind, seed }, or null in an arena.
  let dress = null, dressKey = '';
  // A tall camera pulls back past the painted area, so far sky and water lie behind it, painted coarsely.
  const beyond = { x: -15, y: -20, w: 30, h: 40 };
  const APRON_RES = 16;
  const camera = { x: 0, y: 0, zoom: 1 };
  let particles = [], floaters = [], trails = [], ghosts = [], rings = [], pools = [];
  // Lingering signature marks by fighter index (until a duel time): undertow, moored, smoke. The name
  // of a signature is called out at most once every few seconds per fighter.
  let marks = new Map(), sigCalled = new Map(), dripAt = 0;
  let shake = 0, shakeX = 0, shakeY = 0, clock = 0;
  const fallen = new Map();
  const shown = [];
  let vignette, fallArt, mistArt, shaftArt, shadeArt;
  let excitement = 0;
  // The blow that settled the bout, which the camera leans in on: { who, dx, dy, age }.
  let finisher = null;
  const FINISH = .35; // seconds of bout time, about 1.1 s on screen in the slow motion
  // The camera of a catacomb bout. How much each creature counts in the framing, 0 to 1, by index; how
  // long a closer framing has been possible; whether there is a framing to ease from yet; and whether
  // the champion was in the picture last frame.
  const weights = new Map();
  let closerFor = 0, framing = false, heroSeen = true;
  const bursts = new Map();
  let impacts = [];
  // When each fighter last blocked or parried, for the braced pose.
  const braced = new Map();
  const reactions = new WeakMap();
  // Catacomb bouts (any creature in them): the last rival each fighter struck, the wards and furies
  // already seen, where the boss's chains drag, and when its howl last rang.
  let inPack = false;
  // Boss spells that leave something to see for a moment: flames along a lane, pillars of light, a
  // taut chain, a cold fan.
  let casts = [];
  // Each boss's own color, for its rings and calls.
  const bossColors = { 'gate-hound': '#c88aff', 'bellows-keeper': '#ff9a3a', 'pale-warden': '#ffe8a0' };
  const struck = new Map(), warded = new Set(), furious = new Set(), chainEnds = new Map(), risen = new Set();

  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);

  function noise(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });

  // ---- Static scenery ----

  function ellipsePath(g, x, y, rx, ry) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function blob(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // ---- Stage light ----
  // The eye goes to the fighters first: everything round the ring sinks into haze, the middle of the
  // floor is the brightest ground, and scenery is inked in the arena's own dark, finer than a fighter.
  const dusk = () => theme().dusk;
  const SCENE_LINE = .6; // scenery outlines, as a share of the widths written beside each shape

  // Distance haze in the arena's own color: thickest at the horizon, gone by the floor's middle.
  function hazeFill(g) {
    const [rgb, alpha] = theme().haze;
    const fill = g.createLinearGradient(0, bounds.y, 0, -1.5);
    for (const [at, k] of [[0, .2], [.28, .75], [.42, 1], [.56, .72], [.76, .3], [1, 0]]) fill.addColorStop(at, `rgba(${rgb},${alpha * k})`);
    return fill;
  }

  // Haze and darkening over everything outside the floor. The ring itself stays clear.
  function atmosphere(g, rx, ry) {
    const [rgb, alpha] = theme().night;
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
    const { light, lift, mid, edge } = theme().stage;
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
    const t = theme();
    cracks = [];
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
    if (!dress) paintStands(g);
    const rx = arena.a + .75, ry = (arena.b + .75) * K;
    platformWall(g, rx, ry, t.wall);
    ellipsePath(g, 0, 0, rx, ry);
    g.fillStyle = t.platform;
    g.fill();
    g.save();
    ellipsePath(g, 0, 0, rx - .12, ry - .08);
    g.clip();
    tones = t.tones;
    paving(g, r, t);
    t.inlay(g, r);
    if (arena.floor) refloor(g, t);
    debris(g, noise(57), rx, ry);
    if (dress) scatter(g, rx, ry);
    floorLight(g, ry, t.pools);
    stageLight(g, rx, ry);
    for (const o of arena.obstacles) if (o.kind === 'pit') paintPit(g, o); else if (o.kind === 'pool') paintPool(g, o);
    g.restore();
    platformRim(g, rx, ry, t.rim);
    // A room's columns stand on the floor's far edge, where haze would cut them in two.
    if (dress) atmosphere(g, rx, ry);
    t.surroundings(g, r, rx, ry);
    if (!dress) atmosphere(g, rx, ry);
    if (dress?.kind === 'boss') paintGate(g, ry);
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
    tones = t.tones;
    for (let row = -3; row < 3; row++) {
      for (let x = -4.2 + (row & 1) * .7; x < 4; x += 1.4) {
        const y = row * 1.1;
        stone(g, [[x, y], [x + 1.4, y], [x + 1.4, y + 1.1], [x, y + 1.1]], t.stone(r), r);
      }
    }
    g.restore();
    if (arena.floor !== 'runner') return;
    const long = arena.a * .82, wide = 1.15 * K;
    const [cloth, trim] = { temple: ['#14504c', '#c9a454'], forge: ['#5c1410', '#c07a3a'], garden: ['#54406c', '#ecca70'] }[look()];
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
    const r = noise(1 + dress.seed % 2147483000);
    for (let i = 0; i < 4; i++) r();
    g.fillStyle = DRESS_TINT[look()];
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
        radial(g, x, y, 1.1, [[0, 'rgba(255,190,90,.35)'], [1, 'rgba(255,150,60,0)']]);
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

    if (dress.kind === 'elite') {
      // A circle drawn in blood with a skull at each point.
      g.strokeStyle = 'rgba(170,20,30,.75)';
      g.lineWidth = .14;
      ellipsePath(g, 0, 0, 3.6, 3.6 * K);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + .5, x = Math.cos(a) * 3.6, y = Math.sin(a) * 3.6 * K;
        radial(g, x, y, .8, [[0, 'rgba(255,60,40,.45)'], [1, 'rgba(255,60,40,0)']]);
        skull(x, y);
      }
    }
    if (dress.kind === 'hoard') {
      for (let i = 0; i < 9; i++) {
        const [x, y] = i < 3 ? [(i - 1) * 2.6 + (r() - .5), -ry * (.45 + r() * .2)] : spot(.3, .85);
        radial(g, x, y, 1, [[0, 'rgba(255,205,80,.35)'], [1, 'rgba(255,205,80,0)']]);
        for (let k = 0; k < 26; k++) {
          const px = x + (r() - .5) * 1.1 * r(), py = y + (r() - .5) * .6 * r();
          blob(g, px, py, .085, dusk());
          blob(g, px, py - .01, .062, r() < .3 ? '#fff0a8' : '#e2ac38');
        }
        if (i % 3 === 0) urn(g, x + .5, y - .1, .7);
      }
    }
    if (dress.kind === 'font') {
      const y = -ry * .34;
      radial(g, 0, y, 4, [[0, 'rgba(120,255,230,.45)'], [1, 'rgba(120,255,230,0)']]);
      for (const [rad, color] of [[1.7, dusk()], [1.6, '#8d8a7c'], [1.3, '#c2bca6'], [1.1, dusk()], [1, '#1f8f92']]) {
        ellipsePath(g, 0, y, rad, rad * K);
        g.fillStyle = color;
        g.fill();
      }
      radial(g, 0, y, .9, [[0, '#eafff8'], [.5, 'rgba(130,255,225,.8)'], [1, 'rgba(60,200,190,0)']]);
    }
    if (dress.kind === 'boss') {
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
    radial(g, 0, spring, 3.6, [[0, 'rgba(255,240,190,.5)'], [1, 'rgba(255,230,160,0)']]);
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
    const x = o.x, y = o.y * K, R = o.r, garden = look() === 'garden';
    ellipsePath(g, x, y + .08, R + .45, (R + .45) * K);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fill();
    for (const [rad, color] of [[R + .36, dusk()], [R + .3, garden ? '#ddd5bc' : '#4d7074'], [R + .02, dusk()], [R - .05, garden ? '#3d8f96' : '#06262e']]) {
      ellipsePath(g, x, y, rad, rad * K);
      g.fillStyle = color;
      g.fill();
    }
    radial(g, x - R * .2, y - R * .15, R * .8, [[0, 'rgba(190,255,240,.4)'], [1, 'rgba(120,220,210,0)']]);
    g.strokeStyle = 'rgba(210,255,245,.25)';
    g.lineWidth = .045;
    for (const rad of [.35, .65]) {
      ellipsePath(g, x + .15, y, R * rad, R * rad * K);
      g.stroke();
    }
  }

  function moat(g) {
    const water = g.createRadialGradient(0, 0, 3, 0, 0, 17);
    theme().moat.forEach((color, i) => water.addColorStop([0, .55, 1][i], color));
    return water;
  }

  // What lies past the painted area on a tall screen: the cave roof or the night sky above, and
  // more water below. The floor's top and bottom edges fade into it (see fadeEdges).
  function paintApron(g) {
    const t = theme(), r = noise(613);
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
    for (let i = 0; i < 14; i++) rock(g, beyond.x + r() * beyond.w, 10.5 + r() * 8, .25 + r() * .5, r, rockLooks[look()]);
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

  // The far side of the cavern, painted back to front: each layer nearer, darker and sharper.
  function cavern(g) {
    const r = noise(307);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    const sky = g.createLinearGradient(0, top, 0, -3.8);
    sky.addColorStop(0, '#12061f');
    sky.addColorStop(.4, '#3a1648');
    sky.addColorStop(.62, '#8a2f5c');
    sky.addColorStop(.74, 'rgba(48,50,92,.95)');
    sky.addColorStop(1, 'rgba(20,60,90,0)');
    g.fillStyle = sky;
    g.fillRect(left, top, bounds.w, -3.8 - top);
    // A pale sun of the underworld behind the ruins.
    const sun = g.createRadialGradient(0, -6.6, .1, 0, -6.6, 4.5);
    sun.addColorStop(0, 'rgba(255,205,150,.75)');
    sun.addColorStop(.25, 'rgba(255,120,110,.3)');
    sun.addColorStop(1, 'rgba(255,90,120,0)');
    g.fillStyle = sun;
    // Down past the glow's own edge, so it has no cut of its own over the water.
    g.fillRect(-5, -10, 10, 7.9);
    const ridge = (base, low, high, color, edge) => {
      const points = [[left, base + 1]];
      for (let x = left; x <= right; x += .5 + r() * .8) points.push([x, base - low - r() ** 2 * (high - low)]);
      points.push([right, base - low], [right, base + 1]);
      shapeAt(g, points, color, 0);
      g.strokeStyle = edge;
      g.lineWidth = .05;
      g.beginPath();
      points.slice(1, -1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.stroke();
    };
    ridge(-6.1, .35, 1.9, sunk(g, -6.1, '#4a2058'), 'rgba(255,140,150,.45)');
    ruins(g, r);
    const shore = g.createLinearGradient(0, -6.4, 0, -4.5);
    shore.addColorStop(0, '#1d1638');
    shore.addColorStop(.45, 'rgba(28,30,66,.85)');
    shore.addColorStop(1, 'rgba(20,48,80,0)');
    ridge(-5.5, .2, .9, shore, 'rgba(120,200,220,.35)');
    // Stone teeth hanging from the roof.
    for (let x = left; x < right; x += .55 + r() * .9) {
      const long = .5 + r() ** 2 * 2.6 + (Math.abs(x) > 8 ? 1 : 0), wide = .18 + r() * .34;
      const y = -9.3;
      shapeAt(g, [[x - wide, top], [x + wide, top], [x + wide * .6, y + long * .35], [x + r() * .1, y + long], [x - wide * .55, y + long * .3]], '#10061b', .04);
      g.strokeStyle = 'rgba(200,110,170,.35)';
      g.lineWidth = .04;
      g.beginPath();
      g.moveTo(x - wide * .55, y + long * .3);
      g.lineTo(x + r() * .1, y + long);
      g.stroke();
    }
    // Haze where the cavern meets the water.
    const haze = g.createLinearGradient(0, -6.4, 0, -4.4);
    haze.addColorStop(0, 'rgba(60,220,200,0)');
    haze.addColorStop(.5, 'rgba(70,230,205,.22)');
    haze.addColorStop(1, 'rgba(40,160,170,0)');
    g.fillStyle = haze;
    g.fillRect(left, -6.4, bounds.w, 2);
    // Broken reflections of the sunset on the water.
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${140 + r() * 90},150,${.08 + r() * .2})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // A drowned temple on the horizon: colonnades, broken pediments and lit doorways.
  function ruins(g, r, P = { dark: '#2b1440', lit: '#6b2e63', door: '#ffc176', doorGlow: 'rgba(255,190,110,.16)' }) {
    const stoneDark = P.dark, stoneLit = P.lit;
    for (const [cx, columns, tall, broken] of [[-10.6, 4, 2.1, true], [-5.4, 5, 1.7, false], [5.6, 5, 1.7, false], [10.8, 4, 2.2, true], [0, 3, 1.15, true]]) {
      const base = -5.75, wide = columns * .52;
      shapeAt(g, [[cx - wide / 2 - .3, base + .5], [cx - wide / 2 - .15, base], [cx + wide / 2 + .15, base], [cx + wide / 2 + .3, base + .5]], stoneDark, .05);
      for (let i = 0; i < columns; i++) {
        const x = cx - wide / 2 + i * .52 + .26;
        const high = broken && r() < .45 ? tall * (.35 + r() * .4) : tall;
        shapeAt(g, [[x - .13, base], [x - .11, base - high], [x + .11, base - high], [x + .13, base]], stoneDark, .04);
        g.fillStyle = stoneLit;
        g.fillRect(x - .08, base - high + .04, .05, high - .08);
        if (high === tall) g.fillRect(x - .17, base - high - .07, .34, .07);
        // A doorway glows between some of the columns.
        if (i < columns - 1 && r() < .5) {
          blob(g, x + .26, base - .28, .34, P.doorGlow);
          shapeAt(g, [[x + .18, base], [x + .18, base - .34], [x + .26, base - .46], [x + .34, base - .34], [x + .34, base]], P.door, .03);
        }
      }
      const y = base - tall - .07;
      if (!broken) {
        shapeAt(g, [[cx - wide / 2 - .1, y], [cx - wide / 2 - .1, y - .2], [cx + wide / 2 + .1, y - .2], [cx + wide / 2 + .1, y]], stoneLit, .05);
        shapeAt(g, [[cx - wide / 2 - .2, y - .2], [cx, y - .85], [cx + wide / 2 + .2, y - .2]], stoneDark, .05);
        blob(g, cx, y - .43, .12, P.door);
      } else {
        shapeAt(g, [[cx - wide / 2 - .1, y], [cx - wide / 2 - .1, y - .2], [cx - .1, y - .2], [cx + .12, y]], stoneLit, .05);
      }
    }
  }

  // Islands of rock in the dark water and urns on them, then, in a catacomb room, the colonnade and
  // guardians along the far side.
  function surroundings(g, r, rx, ry, L = {}) {
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2, far = 1.12 + r() * .5;
      const x = Math.cos(a) * rx * far, y = Math.sin(a) * ry * far;
      // An arena's stands cover the far side, so nothing stands in the water there.
      if (y < -5.2 || !dress && y < .6 && Math.abs(x) < 13) continue;
      rock(g, x, y, .25 + r() * .6, r, L.rock);
    }
    const around = (a, out = 1.05) => [Math.cos(a) * (rx + out), Math.sin(a) * (ry + out * .9)];
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + .1;
      const [x, y] = around(a);
      if (Math.sin(a) < -.35 || !dress && y < .4) continue;
      if (i % 2) urn(g, x, y + .1, .5 + r() * .25);
    }
    if (!dress) return;
    // Far side, drawn from the corners inward so nearer pieces overlap farther ones.
    for (const [a, kind, tall] of [[-1.571, 'statue'], [-2.0, 'column', 2.6], [-1.14, 'column', 2.6], [-2.36, 'statue'], [-.78, 'statue'],
      [-2.68, 'column', 1.7], [-.46, 'column', 2.1], [-2.94, 'column', 2.3], [-.2, 'column', 1.4]]) {
      const [x, y] = around(a, .35);
      // Kept low enough that heads and fire bowls stay inside the camera's view.
      g.save();
      g.translate(x, y);
      g.scale(.66, .66);
      if (kind === 'column') column(g, 0, 0, tall * .8, r, L.column);
      else statue(g, 0, 0, x > .1 ? -1 : 1, L.statue);
      g.restore();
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
    const L = LITTER[look()];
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

  function shapeAt(g, points, color, line = .07) {
    g.beginPath();
    points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (!line) return;
    g.strokeStyle = dusk();
    g.lineWidth = line * SCENE_LINE;
    g.lineJoin = 'round';
    g.stroke();
  }

  const rockLooks = {
    temple: { ring: 'rgba(110,235,215,.2)', under: '#0c2432', top: r => `hsl(${178 + r() * 40}, 32%, ${18 + r() * 9}%)`, lit: 'rgba(150,235,215,.16)' },
    forge: { ring: 'rgba(255,150,60,.28)', under: '#140605', top: r => `hsl(${8 + r() * 18}, 14%, ${12 + r() * 8}%)`, lit: 'rgba(255,140,70,.22)' },
    garden: { ring: 'rgba(255,250,220,.3)', under: '#2c4a3c', top: r => `hsl(${70 + r() * 50}, 24%, ${34 + r() * 12}%)`, lit: 'rgba(255,250,210,.25)' }
  };
  function rock(g, x, y, s, r, P = rockLooks.temple) {
    const top = Array.from({ length: 7 }, (_, i) => {
      const a = i / 7 * Math.PI * 2, reach = s * (.7 + r() * .55);
      return [x + Math.cos(a) * reach, y + Math.sin(a) * reach * .5];
    });
    g.strokeStyle = P.ring;
    g.lineWidth = .06;
    ellipsePath(g, x, y + s * .42, s * 1.35, s * .55);
    g.stroke();
    shapeAt(g, [top[0], [x + s * .6, y + s * .55], [x, y + s * .8], [x - s * .65, y + s * .5], top[3], top[2], top[1]], P.under);
    shapeAt(g, top, P.top(r), .05);
    shapeAt(g, [top[4], top[5], top[6], [x, y - s * .05]], P.lit, 0);
  }

  const statueLooks = {
    temple: { base: '#1b414a', band: '#8d7440', bandShade: '#6d5830', robe: '#3f7478', robeShade: '#24505a', fold: '#1d444e', hood: '#4b8586',
      face: '#07151d', eyeGlow: 'rgba(120,255,220,.22)', eye: '#c8fff0', blade: '#a9c9c9', bladeShade: '#5e868e', guard: '#c39b4c' },
    forge: { base: '#2a1410', band: '#9a6a32', bandShade: '#6a4422', robe: '#5a3a2c', robeShade: '#3a2218', fold: '#2e1a12', hood: '#6e4a36',
      face: '#120604', eyeGlow: 'rgba(255,140,60,.3)', eye: '#ffd08a', blade: '#8a8f96', bladeShade: '#4c5058', guard: '#c08a3a' },
    garden: { base: '#9a9a86', band: '#d8b45c', bandShade: '#a8883e', robe: '#ece6d2', robeShade: '#bdb59c', fold: '#cfc7ae', hood: '#f4efe0',
      face: '#3a4a52', eyeGlow: 'rgba(255,240,170,.3)', eye: '#fff6c8', blade: '#f0f2f0', bladeShade: '#b4bab8', guard: '#e2bc62' }
  };
  // A hooded guardian leaning on a greatsword, facing into the arena.
  function statue(g, x, y, turn, P = statueLooks.temple) {
    const at = list => list.map(([dx, dy]) => [x + dx * turn, y - dy]);
    shapeAt(g, at([[-.95, 0], [-.8, .5], [.8, .5], [.95, 0]]), P.base);
    shapeAt(g, at([[-.95, .5], [-.95, .66], [.95, .66], [.95, .5]]), P.band);
    shapeAt(g, at([[-.75, .66], [-.58, 1.9], [-.3, 2.35], [.3, 2.35], [.58, 1.9], [.75, .66]]), P.robe);
    shapeAt(g, at([[.05, .68], [.12, 2.3], [.3, 2.35], [.58, 1.9], [.75, .66]]), P.robeShade, 0);
    for (const fold of [-.46, -.2, .3, .54]) shapeAt(g, at([[fold, .68], [fold * .55, 1.7], [fold + .07, .68]]), P.fold, 0);
    shapeAt(g, at([[-.36, 2.2], [-.42, 2.75], [0, 3.15], [.42, 2.75], [.36, 2.2], [0, 2.05]]), P.hood);
    shapeAt(g, at([[-.22, 2.35], [-.24, 2.7], [0, 2.86], [.24, 2.7], [.22, 2.35], [0, 2.22]]), P.face, .04);
    for (const dx of [-.09, .09]) {
      blob(g, x + dx, y - 2.55, .09, P.eyeGlow);
      blob(g, x + dx, y - 2.55, .035, P.eye);
    }
    shapeAt(g, at([[-.09, 1.7], [-.14, .78], [0, .62], [.14, .78], [.09, 1.7]]), P.blade);
    shapeAt(g, at([[0, 1.7], [.09, 1.7], [.14, .78], [0, .62]]), P.bladeShade, 0);
    shapeAt(g, at([[-.4, 1.68], [-.4, 1.86], [.4, 1.86], [.4, 1.68]]), P.guard);
    shapeAt(g, at([[-.34, 1.86], [-.2, 2.12], [.2, 2.12], [.34, 1.86]]), P.hood);
    shapeAt(g, at([[-.62, 1.85], [-.9, 2.2], [-.42, 2.28], [-.3, 2.05]]), P.band);
    shapeAt(g, at([[.62, 1.85], [.9, 2.2], [.42, 2.28], [.3, 2.05]]), P.bandShade);
  }

  // One cut stone: face, lit upper edge, shaded lower edge and a few chips.
  function stone(g, points, color, r) {
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const inset = points.map(([x, y]) => {
      const d = Math.hypot(cx - x, cy - y) || 1;
      return [x + (cx - x) / d * .07, y + (cy - y) / d * .07];
    });
    const path = () => {
      g.beginPath();
      inset.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.closePath();
    };
    path();
    g.fillStyle = color;
    g.fill();
    g.save();
    path();
    g.clip();
    for (const [dx, dy, tone] of [[.07, .09, tones.lit], [-.08, -.1, tones.dark]]) {
      g.save();
      g.translate(dx, dy);
      path();
      g.strokeStyle = tone;
      g.lineWidth = .1;
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 7; i++) {
      blob(g, cx + (r() - .5) * 1.1, cy + (r() - .5) * 1.1, .02 + r() * .06, r() < .5 ? tones.chipDark : tones.chipLit);
    }
    if (r() < .3) {
      g.strokeStyle = tones.crack;
      g.lineWidth = .028;
      let x = cx + (r() - .5) * .6, y = cy - .6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x += r() * .46 - .23, y += .24);
      g.stroke();
    }
    g.restore();
  }

  const templeStone = (r, lift = 0) => `hsl(${186 + r() * 18}, ${17 + r() * 9}%, ${22 + r() * 5 + lift * .32}%)`;
  // The light and dark edges, chips and cracks of cut stone; set per map by paintFloor.
  let tones;

  // Uneven flagstones on the diagonal, ringed by a course of curved stones around the seal.
  function paving(g, r, t) {
    const stoneColor = t.stone;
    g.save();
    g.scale(1, K);
    g.fillStyle = t.grout;
    g.fillRect(-14, -12, 28, 24);
    g.save();
    g.rotate(Math.PI / 4);
    const size = 1.5, n = 11;
    const corner = [];
    for (let i = 0; i <= n * 2; i++) {
      corner[i] = [];
      for (let j = 0; j <= n * 2; j++) corner[i][j] = [(i - n) * size + (r() - .5) * .48, (j - n) * size + (r() - .5) * .48];
    }
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < n * 2; j++) {
      const a = corner[i][j], b = corner[i + 1][j], c = corner[i + 1][j + 1], d = corner[i][j + 1];
      const half = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      // Some slabs are split in two so the courses never line up too neatly.
      if (r() < .28) {
        stone(g, [a, half(a, b), half(d, c), d], stoneColor(r), r);
        stone(g, [half(a, b), b, c, half(d, c)], stoneColor(r), r);
      } else stone(g, [a, b, c, d], stoneColor(r), r);
    }
    g.restore();
    for (const [inner, outer, count] of [[2.9, 3.75, 20]]) {
      blob(g, 0, 0, outer + .06, '#0b252c');
      for (let i = 0; i < count; i++) {
        const from = i / count * Math.PI * 2, to = (i + 1) / count * Math.PI * 2;
        const at = (a, radius) => [Math.cos(a) * radius, Math.sin(a) * radius];
        stone(g, [at(from, inner), at(from, outer), at((from + to) / 2, outer), at(to, outer), at(to, inner), at((from + to) / 2, inner)],
          stoneColor(r, i % 2 ? 4 : 10), r);
      }
    }
    g.restore();
  }

  // Cracks where the light of the underworld shows through.
  function fissures(g, r, colors = ['rgba(60,255,200,.09)', 'rgba(80,255,210,.22)', '#04141a', '#8dffe0']) {
    g.save();
    g.scale(1, K);
    g.lineCap = g.lineJoin = 'round';
    for (const [startX, startY, heading] of [[-9.5, 3.2, -.35], [8.8, -5.2, 2.2], [3.6, 7.6, -1.9], [-6.2, -7.4, 1.2], [9.9, 4.4, 3.5]]) {
      const points = [[startX, startY]];
      let x = startX, y = startY;
      for (let i = 0; i < 8; i++) {
        const a = heading + (r() - .5) * 1.5;
        points.push([x += Math.cos(a) * .52, y += Math.sin(a) * .52]);
      }
      cracks.push(points[1], points[4], points[7]);
      for (const [w, color] of [.46, .2, .1, .035].map((w, i) => [w, colors[i]])) {
        for (let i = 1; i < points.length; i++) {
          g.strokeStyle = color;
          g.lineWidth = w * (1 - i / points.length * .75);
          g.beginPath();
          g.moveTo(...points[i - 1]);
          g.lineTo(...points[i]);
          g.stroke();
        }
      }
    }
    g.restore();
  }

  // The central seal: an inlaid sunburst in gold on dark stone.
  function seal(g, r) {
    g.save();
    g.scale(1, K);
    blob(g, 0, 0, 2.86, dusk());
    blob(g, 0, 0, 2.78, '#8d6a2e');
    blob(g, 0, 0, 2.62, '#123a42');
    const point = (a, radius) => [Math.cos(a) * radius, Math.sin(a) * radius];
    const shard = (a, inner, outer, wide, light, dark) => {
      for (const [side, color] of [[-1, light], [1, dark]]) {
        g.beginPath();
        g.moveTo(...point(a, outer));
        g.lineTo(...point(a + side * wide, inner));
        g.lineTo(...point(a, inner * .82));
        g.closePath();
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = dusk();
        g.lineWidth = .028;
        g.stroke();
      }
    };
    for (let i = 0; i < 8; i++) shard(i / 8 * Math.PI * 2 + Math.PI / 8, .8, 1.9, .3, '#2f8f82', '#1c5f63');
    for (let i = 0; i < 8; i++) shard(i / 8 * Math.PI * 2, .85, 2.5, .2, '#f2cf73', '#9c7430');
    for (let i = 0; i < 32; i++) blob(g, ...point(i / 32 * Math.PI * 2, 2.7), .045, '#ffe7a0');
    for (const [radius, w, color] of [[2.52, .045, '#e8d08a'], [2.02, .025, 'rgba(232,208,138,.6)'], [.95, .1, gold]]) {
      g.strokeStyle = color;
      g.lineWidth = w;
      ellipsePath(g, 0, 0, radius, radius);
      g.stroke();
    }
    blob(g, 0, 0, .86, '#0e2f38');
    for (let i = 0; i < 3; i++) shard(i / 3 * Math.PI * 2 - Math.PI / 2, .28, .8, .55, '#b6ffe6', '#4fc7ac');
    blob(g, 0, 0, .2, dusk());
    blob(g, 0, 0, .14, '#d8fff2');
    // Wear, so the inlay sits in the floor.
    for (let i = 0; i < 240; i++) {
      blob(g, ...point(r() * Math.PI * 2, Math.sqrt(r()) * 2.75), .015 + r() * .05, 'rgba(8,30,36,.35)');
    }
    g.restore();
  }

  const columnLooks = {
    temple: { plinth: '#8d7440', step: '#1f4a52', shaft: '#2f626a', lit: 'rgba(170,250,230,.28)', lit2: 'rgba(170,250,230,.12)', dark: 'rgba(2,14,26,.3)',
      dark2: 'rgba(2,14,26,.5)', band: '#b28d47', bowl: '#6d5830', rim: '#d4ad5c', glow: ['rgba(80,255,210,.08)', 'rgba(100,255,220,.16)'], flame: '#4fe8c4', core: '#e4fff6' },
    forge: { plinth: '#6a4426', step: '#2a1612', shaft: '#3a2a26', lit: 'rgba(255,170,110,.22)', lit2: 'rgba(255,170,110,.1)', dark: 'rgba(0,0,0,.3)',
      dark2: 'rgba(0,0,0,.5)', band: '#9a6430', bowl: '#5a3820', rim: '#c48a44', glow: ['rgba(255,120,40,.1)', 'rgba(255,150,60,.2)'], flame: '#ff8a2a', core: '#fff0b0', rock: rockLooks.forge },
    garden: { plinth: '#d6b25a', step: '#b8b29a', shaft: '#e6dfc8', lit: 'rgba(255,255,245,.4)', lit2: 'rgba(255,255,245,.18)', dark: 'rgba(80,80,60,.18)',
      dark2: 'rgba(80,80,60,.32)', band: '#d8b45c', bowl: '#a8883e', rim: '#f0d27e', glow: ['rgba(255,220,130,.1)', 'rgba(255,230,150,.2)'], flame: '#ffc85a', core: '#fffbe0', rock: rockLooks.garden }
  };
  // A fluted column; the taller ones carry a fire bowl, the rest are snapped off.
  function column(g, x, y, tall, r, P = columnLooks.temple) {
    const box = (x0, y0, w, h, color, line) => shapeAt(g, [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], color, line);
    box(x - .62, y - .22, 1.24, .24, P.plinth);
    box(x - .5, y - .38, 1, .17, P.step);
    const broken = tall < 1.75;
    const crown = broken ? [[x - .4, y - tall], [x - .14, y - tall + .22], [x + .04, y - tall - .14], [x + .2, y - tall + .16], [x + .4, y - tall + .02]]
      : [[x - .38, y - tall], [x + .38, y - tall]];
    shapeAt(g, [[x - .43, y - .36], ...crown, [x + .43, y - .36]], P.shaft);
    for (const [dx, w, color] of [[-.33, .13, P.lit], [-.1, .09, P.lit2], [.1, .12, P.dark], [.28, .13, P.dark2]]) {
      box(x + dx, y - tall + .26, w, tall - .62, color, 0);
    }
    box(x - .46, y - .62, .92, .13, P.band, .05);
    if (broken) {
      for (let k = 0; k < 3; k++) rock(g, x + (r() - .5) * 1.8, y + .15, .14 + r() * .16, r, P.rock);
      return;
    }
    box(x - .55, y - tall - .2, 1.1, .22, P.band);
    shapeAt(g, [[x - .62, y - tall - .55], [x + .62, y - tall - .55], [x + .34, y - tall - .2], [x - .34, y - tall - .2]], P.bowl);
    box(x - .68, y - tall - .66, 1.36, .13, P.rim, .05);
    for (const [dx, dy, rad, color] of [[0, 1.25, 1.3, P.glow[0]], [0, .95, .7, P.glow[1]]]) blob(g, x, y - tall - dy, rad, color);
    shapeAt(g, [[x - .4, y - tall - .66], [x - .18, y - tall - 1.2], [x - .08, y - tall - .95], [x + .06, y - tall - 1.55],
      [x + .2, y - tall - 1.02], [x + .34, y - tall - 1.18], [x + .42, y - tall - .66]], P.flame, .04);
    shapeAt(g, [[x - .2, y - tall - .66], [x - .04, y - tall - 1.06], [x + .08, y - tall - .86], [x + .22, y - tall - .66]], P.core, 0);
  }

  function urn(g, x, y, s) {
    g.lineWidth = .07;
    g.strokeStyle = dusk();
    g.fillStyle = '#8c3b3a';
    g.beginPath();
    g.moveTo(x - s * .3, y - s * 1.2);
    g.bezierCurveTo(x - s * .9, y - s * .6, x - s * .5, y, x - s * .2, y);
    g.lineTo(x + s * .2, y);
    g.bezierCurveTo(x + s * .5, y, x + s * .9, y - s * .6, x + s * .3, y - s * 1.2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#8f7444';
    g.fillRect(x - s * .38, y - s * 1.3, s * .76, s * .14);
    g.fillRect(x - s * .55, y - s * .66, s * 1.1, s * .09);
  }

  // The four cover blocks: carved stone plinths on the diagonal.
  function paintPillar(g, r) {
    const n = noise(19);
    const corners = [0, 1, 2, 3].map(i => [Math.cos(i * Math.PI / 2) * r * 1.12, Math.sin(i * Math.PI / 2) * r * 1.12 * K]);
    const tall = 1.05 * Z;
    const face = (a, b, from, to, color) => {
      g.beginPath();
      g.moveTo(a[0], a[1] - from);
      g.lineTo(b[0], b[1] - from);
      g.lineTo(b[0], b[1] - to);
      g.lineTo(a[0], a[1] - to);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .055 * SCENE_LINE;
      g.stroke();
    };
    const [east, south, west] = corners;
    face(west, south, 0, tall, '#2f5f66');
    face(south, east, 0, tall, '#1d3f4b');
    for (const [from, to] of [[0, .16], [tall - .2, tall]]) {
      face(west, south, from, to, '#8a7448');
      face(south, east, from, to, '#5f5032');
    }
    // A carved medallion with a gem on each face, and vines spilling over the rim.
    for (const [side, lit] of [[[west, south], true], [[south, east], false]]) {
      const x = (side[0][0] + side[1][0]) / 2, y = (side[0][1] + side[1][1]) / 2 - tall / 2;
      const slope = (side[1][1] - side[0][1]) / (side[1][0] - side[0][0]);
      g.save();
      g.translate(x, y);
      g.transform(1, slope, 0, 1, 0, 0);
      shapeAt(g, [[0, -.27], [.24, 0], [0, .27], [-.24, 0]], lit ? '#86703f' : '#5c4b2a', .04);
      shapeAt(g, [[0, -.15], [.13, 0], [0, .15], [-.13, 0]], lit ? '#5cbfa4' : '#368d7c', .03);
      shapeAt(g, [[0, -.15], [0, 0], [-.13, 0]], 'rgba(255,255,255,.3)', 0);
      for (const dx of [-.34, .34]) blob(g, dx, 0, .035, '#9c8556');
      g.restore();
    }
    g.beginPath();
    corners.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y - tall));
    g.closePath();
    g.fillStyle = '#10272e';
    g.fill();
    g.strokeStyle = dusk();
    g.lineWidth = .055 * SCENE_LINE;
    g.stroke();
    // The top: a recessed stone slab ringed in gold with a glowing gem, no growth.
    const top = scale => corners.map(([x, y]) => [x * scale, y * scale - tall]);
    const slab = (points, fill, line) => {
      g.beginPath();
      points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (!line) return;
      g.strokeStyle = line;
      g.lineWidth = .035;
      g.stroke();
    };
    slab(top(.96), '#3c6a70');
    slab(top(.78), '#264c55', '#8a7448');
    slab(top(.5), '#1a3a44', '#5f5032');
    const gem = g.createRadialGradient(0, -tall, 0, 0, -tall, r * .4);
    gem.addColorStop(0, 'rgba(160,255,225,.6)');
    gem.addColorStop(.35, 'rgba(70,200,170,.3)');
    gem.addColorStop(1, 'rgba(70,200,170,0)');
    g.fillStyle = gem;
    g.fillRect(-r, -tall - r * .5, r * 2, r);
    shapeAt(g, [[0, -tall - .1], [.14, -tall], [0, -tall + .1], [-.14, -tall]], '#5cbfa4', .025);
    // Chipped edges and a crack so the stone reads as old.
    g.strokeStyle = 'rgba(8,20,26,.8)';
    g.lineWidth = .03;
    g.beginPath();
    g.moveTo(west[0] * .9, west[1] * .9 - tall + .02);
    g.lineTo(west[0] * .6, west[1] * .6 - tall + .1);
    g.lineTo(west[0] * .45, west[1] * .4 - tall + .05);
    g.stroke();
  }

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

  // The screen-edge shadow, painted once per size. It is drawn under the bout, so it never dims a
  // fighter or a damage number.
  function paintFrame() {
    vignette = makeCanvas(width * dpr / 2, height * dpr / 2);
    let g = vignette.getContext('2d');
    const w = vignette.width, h = vignette.height;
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
    const t = theme();
    fallArt = makeCanvas(96, 256);
    let g = fallArt.getContext('2d');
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
    shaftArt = makeCanvas(128, 512);
    g = shaftArt.getContext('2d');
    for (let i = 0; i < 64; i++) {
      const edge = Math.sin((i + .5) / 64 * Math.PI) ** 2;
      const fade = g.createLinearGradient(0, 0, 0, 512);
      fade.addColorStop(0, `rgba(${t.shaft[0]},${edge * .9})`);
      fade.addColorStop(.6, `rgba(${t.shaft[1]},${edge * .35})`);
      fade.addColorStop(1, `rgba(${t.shaft[1]},0)`);
      g.fillStyle = fade;
      g.fillRect(i * 2, 0, 2, 512);
    }
    mistArt = makeCanvas(512, 96);
    g = mistArt.getContext('2d');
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
    if (!dress) return;
    const fall = theme().fall;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, top, bottom, wide] of fall.at) {
      const left = sx(x - wide / 2), width = wide * unit, from = top * unit, height = (bottom - top) * unit;
      ctx.save();
      ctx.beginPath();
      // The sheet widens as it drops.
      ctx.moveTo(left + width * .22, from);
      ctx.lineTo(left + width * .78, from);
      ctx.lineTo(left + width, from + height);
      ctx.lineTo(left, from + height);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = fall.sheet;
      ctx.fillRect(left, from, width, height);
      for (const [speed, alpha] of [[1.5, .55], [.9, .3]]) {
        const slide = (clock * speed + x) % 1 * height;
        ctx.globalAlpha = alpha;
        ctx.drawImage(fallArt, left, from + slide - height, width, height);
        ctx.drawImage(fallArt, left, from + slide, width, height);
      }
      ctx.restore();
      const pulse = Math.sin(clock * 5 + x) * .08;
      glow(sx(x), bottom * unit, unit * wide * (1.15 + pulse), fall.glow, .42);
      glow(sx(x), top * unit, unit * wide * .7, fall.glow, .22);
      for (let i = 0; i < 5; i++) {
        const t = (clock * .9 + i / 5 + x) % 1;
        glow(sx(x + (i - 2) * wide * .22), (bottom - Math.sin(t * Math.PI) * .45) * unit, unit * .09, fall.spray, 1 - t);
      }
    }
    ctx.restore();
  }

  // ---- The stands ----
  // Four stone tiers curve round the far side of the ring, and the dead fill them. The stone is painted
  // into the floor layer. The people are two images, calm or cheering, that move out of step: the
  // stairways cut the crowd into blocks, and every other block moves together. Catacomb rooms are
  // underground and have neither.
  // end: where the tiers stop on each side. top and bottom: the slice the two images cover.
  const STANDS = { rows: 4, end: 11.9, top: -8.8, bottom: -1 };
  // Stairways, as parts of a tier's half width, so they fan out from the ring.
  const AISLES = [-.78, -.5, -.17, .17, .5, .78];
  // Half width and depth of the lip of tier k: 0 is the front wall, STANDS.rows the wall behind the last.
  const tier = k => [arena.a + 2 + k * .9, (arena.b + .75) * K + .5 + k * .6];
  const lipAt = (k, x) => { const [rx, ry] = tier(k); return -ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); };

  function paintStands(g) {
    const P = theme().crowd, { rows, end } = STANDS, r = noise(661);
    const curve = (rx, ry, color, wide, down = 0) => {
      g.beginPath();
      g.ellipse(0, down, rx, ry, 0, Math.PI, Math.PI * 2);
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.stroke();
    };
    g.save();
    g.beginPath();
    g.rect(-end, bounds.y, end * 2, .4 - bounds.y);
    g.clip();
    // The shadow the front wall throws on the water.
    curve(tier(0)[0] - .7, tier(0)[1] - .7, 'rgba(0,0,0,.32)', .5, .25);
    for (let k = rows; k >= 0; k--) {
      const [rx, ry] = tier(k), [ix, iy] = k ? tier(k - 1) : [rx - .7, ry - .7];
      // The riser: lit under its lip, in shadow where it meets the tier below; paler the farther it is.
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
      g.ellipse(0, 0, ix, iy, 0, Math.PI * 2, Math.PI, true);
      g.closePath();
      g.save();
      g.scale(1, ry / rx);
      const face = g.createRadialGradient(0, 0, ix, 0, 0, rx);
      face.addColorStop(0, P.foot);
      face.addColorStop(1, P.face);
      g.fillStyle = face;
      g.fill();
      g.fillStyle = `rgba(${P.haze},${k * .07})`;
      g.fill();
      g.restore();
      // Masonry joints and a few worn patches.
      g.strokeStyle = P.joint;
      g.lineWidth = .04;
      for (let a = Math.PI + r() * .05; a < Math.PI * 2; a += (.8 + r() * .7) / rx) {
        const c = Math.cos(a), sn = Math.sin(a);
        g.beginPath();
        g.moveTo(c * ix, sn * iy);
        g.lineTo(c * rx, sn * ry);
        g.stroke();
        if (r() < .2) blob(g, c * (rx + ix) / 2 + r() * .4, sn * (ry + iy) / 2, .07 + r() * .12, P.joint);
      }
      // Low arched doors in the front wall.
      if (!k) for (let a = Math.PI + .06; a < Math.PI * 2; a += 1.5 / rx) {
        const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
        shapeAt(g, [[x - .18, y + .66], [x - .18, y + .32], [x, y + .17], [x + .18, y + .32], [x + .18, y + .66]], P.shade, 0);
      }
      curve(rx, ry, P.shade, .07, .09);
      curve(rx, ry, P.lip, .085);
      if (!k) continue;
      for (const at of AISLES) {
        const x0 = at * ix, y0 = lipAt(k - 1, x0), x1 = at * rx, y1 = lipAt(k, x1);
        shapeAt(g, [[x0 - .3, y0], [x0 + .3, y0], [x1 + .27, y1], [x1 - .27, y1]], P.shade, 0);
        for (const t of [.33, .66]) {
          g.beginPath();
          g.moveTo(mix(x0, x1, t) - .25, mix(y0, y1, t));
          g.lineTo(mix(x0, x1, t) + .25, mix(y0, y1, t));
          g.strokeStyle = P.step;
          g.lineWidth = .05;
          g.stroke();
        }
      }
    }
    g.restore();
    // Each side ends in a stepped wall that closes every tier.
    for (const side of [-1, 1]) {
      const top = lipAt(rows, end) - .3, base = lipAt(0, end) + .95;
      const at = (dx, y) => [side * (end + dx), y];
      g.fillStyle = 'rgba(0,0,0,.35)';
      ellipsePath(g, side * (end + .1), base, .85, .22);
      g.fill();
      const steps = [...Array(rows).keys()].reverse().flatMap(k => {
        const out = .1 + (rows - 1 - k) * .13, y = lipAt(k, end);
        return [at(out, y), at(out + .13, y)];
      });
      const stoneFill = g.createLinearGradient(0, top, 0, base);
      stoneFill.addColorStop(0, P.face);
      stoneFill.addColorStop(1, P.foot);
      shapeAt(g, [at(-.45, top), at(.1, top), ...steps, at(.1 + rows * .13, base), at(-.45, base)], stoneFill, 0);
      for (let k = 0; k <= rows; k++) {
        const y = k < rows ? lipAt(k, end) : top, out = .16 + (rows - k) * .13 - (k < rows ? 0 : .06);
        shapeAt(g, [at(-.52, y - .06), at(out, y - .06), at(out, y + .06), at(-.52, y + .06)], P.lip, 0);
      }
      shapeAt(g, [at(-.34, top - .06), at(-.17, top - .55), at(0, top - .06)], P.face, 0);
      blob(g, side * (end - .17), top - .6, .11, P.finial);
      shapeAt(g, [at(-.22, top + .75), at(-.22, top + .4), at(-.14, top + .3), at(-.06, top + .4), at(-.06, top + .75)], P.finial, 0);
    }
  }

  // One of the dead, seen from behind the ring: a dark shape with a thin light along its top.
  function spectator(g, p, cheer, color, rim) {
    const { x, y, s, turn, kind } = p, h = .92 * s;
    const arms = cheer ? (p.arm < .45 ? [-1, 1] : p.arm < .72 ? [p.side] : []) : p.arm < .05 ? [p.side] : [];
    for (const [lift, fill] of [[.05, rim], [0, color]]) {
      g.save();
      g.translate(x, y - lift);
      g.fillStyle = g.strokeStyle = fill;
      g.beginPath();
      g.moveTo(-.22 * s, .25);
      g.quadraticCurveTo(-.27 * s, -h * .56, -.09 * s, -h * .63);
      g.lineTo(.09 * s, -h * .63);
      g.quadraticCurveTo(.27 * s, -h * .56, .22 * s, .25);
      g.fill();
      if (kind < .32) {
        g.beginPath();
        g.moveTo(-.18 * s, -h * .58);
        g.quadraticCurveTo(-.17 * s, -h * .98, turn, -h * 1.04);
        g.quadraticCurveTo(.17 * s, -h * .98, .18 * s, -h * .58);
        g.fill();
      } else blob(g, turn, -h * .8, .13 * s, fill);
      // A crested helmet here and there among the bare heads.
      if (kind > .87) {
        g.lineWidth = .08 * s;
        g.beginPath();
        g.arc(turn, -h * .82, .18 * s, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
      g.lineWidth = .085 * s;
      for (const d of arms) {
        g.beginPath();
        g.moveTo(d * .17 * s, -h * .48);
        g.lineTo(d * .31 * s, -h * .76);
        g.lineTo(d * .25 * s, -h * 1.1);
        g.stroke();
        blob(g, d * .25 * s, -h * 1.12, .055 * s, fill);
      }
      g.restore();
    }
  }

  // The audience, painted calm and cheering: two images each.
  function paintShades(res) {
    // Safari is slow to reclaim canvases, so give their memory back at once.
    for (const c of shadeArt?.flat() ?? []) c.width = c.height = 0;
    shadeArt = null;
    if (dress) return;
    const P = theme().crowd, { rows, end, top, bottom } = STANDS, scale = Math.min(res * .75, 64);
    const r = noise(977), seats = [];
    for (let k = 0; k < rows; k++) {
      const [rx, ry] = tier(k);
      for (let a = Math.PI + .02; a < Math.PI * 2 - .02; a += (.43 + r() * .15) / Math.hypot(Math.sin(a) * rx, Math.cos(a) * ry)) {
        const x = Math.cos(a) * rx;
        if (Math.abs(x) > end - .75 || AISLES.some(at => Math.abs(x - at * rx) < .38) || r() < .09) continue;
        seats.push({ x, y: Math.sin(a) * ry + r() * .07, k, block: AISLES.filter(at => x > at * rx).length % 2,
          s: .85 + r() * .3, kind: r(), turn: (r() - .5) * .07, arm: r(), side: r() < .5 ? -1 : 1 });
      }
    }
    shadeArt = [false, true].map(cheer => [0, 1].map(block => {
      const c = makeCanvas(end * 2 * scale, (bottom - top) * scale), g = c.getContext('2d');
      g.setTransform(scale, 0, 0, scale, end * scale, -top * scale);
      g.lineCap = g.lineJoin = 'round';
      for (let k = rows - 1; k >= 0; k--) {
        for (const p of seats) if (p.k === k && p.block === block) spectator(g, p, cheer, P.rows[k], P.rim);
        // This tier's wall hides what hangs below its lip: their feet.
        const [rx, ry] = tier(k);
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = '#000';
        ellipsePath(g, 0, 0, rx + .02, ry + .03);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      // The same haze as the stone they sit on, painted on the people alone.
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = hazeFill(g);
      g.fillRect(-end, top, end * 2, bottom - top);
      return c;
    }));
  }

  // How far the crowd leans over the ring: all the way while someone still standing is near death.
  // fallenSeen and cheerUntil: how many the crowd has seen fall, and when it stops cheering the last.
  let lean = 0, leanAt = 0, fallenSeen = 0, cheerUntil = 0;
  function drawCrowd(duel) {
    if (!shadeArt) return;
    const low = duel.winner === null && duel.fighters.some(f => !f.dead && f.hp < f.maxHP * .3);
    lean = mix(lean, low ? 1 : 0, clamp((clock - leanAt) * 2.5, 0, 1));
    leanAt = clock;
    // A kill brings them up with their arms raised. The blows that follow it in a team bout cap the
    // excitement again, so the cheer keeps its own time.
    const down = duel.fighters.filter(f => f.dead).length;
    if (down !== fallenSeen) cheerUntil = down > fallenSeen ? clock + 3 : 0;
    fallenSeen = down;
    const cheer = clock < cheerUntil || excitement > .9, keen = clamp(excitement, 0, 1);
    const { end, top, bottom } = STANDS;
    shadeArt[cheer ? 1 : 0].forEach((art, i) => {
      const sway = Math.sin(clock * .9 + i * 2.6) * .035 * (1 - lean);
      const breathe = Math.sin(clock * 1.7 + i * 3.1) * .022 * (1 - lean);
      const hop = Math.abs(Math.sin(clock * (cheer ? 8 : 6) + i * 1.57)) * (cheer ? .16 : keen * .05);
      ctx.drawImage(art, (sway - end) * unit, (top + breathe - hop + lean * .1) * unit, end * 2 * unit, (bottom - top) * unit);
    });
  }

  function drawShafts() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, wide, long, lean, phase] of theme().shafts) {
      ctx.save();
      ctx.translate(sx(x), -7.6 * unit);
      ctx.rotate(lean + Math.sin(clock * .23 + phase) * .025);
      ctx.globalAlpha = .13 + Math.sin(clock * .6 + phase) * .035;
      ctx.drawImage(shaftArt, -wide / 2 * unit, 0, wide * unit, long * unit);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMist(y, speed, alpha, tall) {
    const step = 10, wide = 14 * unit, slide = ((clock * speed) % step + step) % step * unit;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    for (let x = -30 * unit + slide; x < 15 * unit; x += step * unit) ctx.drawImage(mistArt, x, (y - tall / 2) * unit, wide, tall * unit);
    ctx.restore();
  }

  let sized = false;
  function resize() {
    dpr = Math.min(root.devicePixelRatio || 1, 2);
    // A hidden tab or pane can load with no layout; wait until the canvas has a size.
    sized = canvas.clientWidth > 0 && canvas.clientHeight > 0;
    if (!sized) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    unit = Math.min(width / 23.6, height / 13);
    // Painted once, finer than the screen so zooming stays sharp. In portrait that matches the
    // sprites (2.5×), up to a memory cap; never coarser than the landscape 1.25×.
    const coarse = unit * dpr * 1.25;
    const res = isPortrait() ? Math.max(coarse, Math.min(unit * dpr * 2.5, Math.sqrt(MAX_SCENERY / (bounds.w * bounds.h)))) : coarse;
    // A phone's toolbar changes the height alone, which leaves the floor as it was.
    const key = mapKey + ':' + dressKey + ':' + res + ':' + isPortrait();
    if (key !== painted) {
      painted = key;
      const layer = () => {
        const c = makeCanvas(bounds.w * res, bounds.h * res), g = c.getContext('2d');
        g.setTransform(res, 0, 0, res, -bounds.x * res, -bounds.y * res);
        return [c, g];
      };
      const [old, oldFloor] = [decals, floor];
      const [newFloor, floorCtx] = layer();
      floor = newFloor;
      paintFloor(floorCtx);
      if (apron) apron.width = apron.height = 0;
      apron = null;
      if (isPortrait()) {
        fadeEdges(floorCtx);
        apron = makeCanvas(beyond.w * APRON_RES, beyond.h * APRON_RES);
        const g = apron.getContext('2d');
        g.setTransform(APRON_RES, 0, 0, APRON_RES, -beyond.x * APRON_RES, -beyond.y * APRON_RES);
        paintApron(g);
      }
      [decals, decalCtx] = layer();
      // Keep the blood already spilled.
      if (old) decalCtx.drawImage(old, bounds.x, bounds.y, bounds.w, bounds.h);
      // Safari is slow to reclaim canvases, so give their memory back at once.
      for (const stale of [old, oldFloor]) if (stale) stale.width = stale.height = 0;
    }
    brazierSprite = makeCanvas(2 * res, 2 * res);
    const bg = brazierSprite.getContext('2d');
    bg.setTransform(res, 0, 0, res, res, 1.6 * res);
    paintBrazier(bg);
    obstacleArt = paintObstacles(res);
    if (!lavaArt) paintLava();
    Sprites.setResolution(unit * dpr * (isPortrait() ? 2.5 : 1.25));
    paintFrame();
    paintWeather();
    paintShades(res);
  }

  // ---- Maps ----
  // Each map's look: colors for the shared painters above, its own backdrop and obstacle art, and
  // what moves on it each frame. All of it is decoration: none of it reads or changes the bout.

  // A ridge's fill, gone by the time its shape closes at base + 1: a solid one ends in a straight cut.
  // Solid down to base + .3, so the feet of what stands behind stay hidden. The color is #rrggbb.
  function sunk(g, base, color) {
    const fill = g.createLinearGradient(0, base + .3, 0, base + 1);
    fill.addColorStop(0, color);
    fill.addColorStop(1, color + '00');
    return fill;
  }

  // A ridge of silhouettes across the backdrop.
  function ridge(g, r, base, low, high, color, edge) {
    const left = bounds.x, right = bounds.x + bounds.w;
    const points = [[left, base + 1]];
    for (let x = left; x <= right; x += .5 + r() * .8) points.push([x, base - low - r() ** 2 * (high - low)]);
    points.push([right, base - low], [right, base + 1]);
    shapeAt(g, points, sunk(g, base, color), 0);
    g.strokeStyle = edge;
    g.lineWidth = .05;
    g.beginPath();
    points.slice(1, -1).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
    g.stroke();
  }

  function band(g, top, bottom, stops) {
    const fill = g.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    g.fillStyle = fill;
    g.fillRect(bounds.x, top, bounds.w, bottom - top);
  }

  function radial(g, x, y, radius, stops) {
    const fill = g.createRadialGradient(x, y, .1, x, y, radius);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    g.fillStyle = fill;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // A hanging chain: open links alternate with links seen edge-on.
  function chain(g, x, from, to, sway = 0) {
    for (let y = from, k = 0; y < to; y += .3, k++) {
      const cx = x + sway * ((y - from) / (to - from)) ** 2;
      if (k % 2) {
        ellipsePath(g, cx, y, .1, .19);
        g.strokeStyle = dusk();
        g.lineWidth = .08;
        g.stroke();
        g.strokeStyle = '#4a3a34';
        g.lineWidth = .04;
        g.stroke();
      } else shapeAt(g, [[cx - .035, y - .2], [cx + .035, y - .2], [cx + .035, y + .2], [cx - .035, y + .2]], '#5a463c', .03);
    }
  }

  // The far side of the forge: smoke and ember light, chimneys of the great forges and a colossal
  // anvil on the shore of the molten lake, chains hanging from the dark.
  function forgeBackdrop(g) {
    const r = noise(911);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    band(g, top, -3.8, [[0, '#0a0405'], [.4, '#2a0b0a'], [.64, '#7a2410'], [.76, 'rgba(110,40,22,.95)'], [1, 'rgba(90,30,16,0)']]);
    radial(g, 0, -6.2, 6, [[0, 'rgba(255,200,110,.75)'], [.3, 'rgba(255,110,40,.35)'], [1, 'rgba(255,80,30,0)']]);
    ridge(g, r, -6.1, .35, 2.2, '#2a0d0b', 'rgba(255,140,70,.5)');
    for (const [x, tall, wide] of [[-10.4, 2.6, .9], [-6.8, 3.1, 1.1], [6.9, 3.2, 1.1], [10.5, 2.5, .9]]) {
      const base = -5.7;
      for (let k = 0; k < 6; k++) blob(g, x + (r() - .5) * .8 + k * .14, base - tall - .4 - k * .5, .45 + k * .18, `rgba(28,12,12,${.55 - k * .07})`);
      shapeAt(g, [[x - wide / 2, base], [x - wide * .36, base - tall], [x + wide * .36, base - tall], [x + wide / 2, base]], '#1c0a09', .05);
      g.fillStyle = 'rgba(255,120,50,.3)';
      g.fillRect(x - wide * .36 + .05, base - tall + .1, .07, tall - .2);
      shapeAt(g, [[x - wide * .44, base - tall], [x - wide * .44, base - tall - .16], [x + wide * .44, base - tall - .16], [x + wide * .44, base - tall]], '#3a1a12', .04);
      blob(g, x, base - tall - .1, wide * .5, 'rgba(255,150,60,.35)');
      blob(g, x, base - .4, .34, 'rgba(255,170,80,.35)');
      shapeAt(g, [[x - .16, base], [x - .16, base - .36], [x, base - .5], [x + .16, base - .36], [x + .16, base]], '#ffb060', .03);
    }
    // The anvil: a stepped foot, a narrow waist and a long face ending in a horn.
    const ay = -5.68;
    shapeAt(g, [[-1.7, ay], [-1.2, ay - .38], [-.6, ay - .46], [-.6, ay - .92], [-2.9, ay - 1.02], [-2.3, ay - 1.3], [2.2, ay - 1.3], [2.3, ay - .98],
      [.6, ay - .92], [.6, ay - .46], [1.2, ay - .38], [1.7, ay]], '#170909', .06);
    g.strokeStyle = 'rgba(255,160,80,.6)';
    g.lineWidth = .05;
    g.beginPath();
    g.moveTo(-2.3, ay - 1.3);
    g.lineTo(2.2, ay - 1.3);
    g.stroke();
    ridge(g, r, -5.5, .2, .9, '#1a0807', 'rgba(255,130,60,.4)');
    for (let x = left; x < right; x += .55 + r() * .9) {
      const long = .5 + r() ** 2 * 2.6 + (Math.abs(x) > 8 ? 1 : 0), wide = .18 + r() * .34;
      shapeAt(g, [[x - wide, top], [x + wide, top], [x + wide * .6, -9.3 + long * .35], [x + r() * .1, -9.3 + long], [x - wide * .55, -9.3 + long * .3]], '#0d0505', .04);
    }
    for (const [x, sway] of [[-8.7, .3], [-4.9, -.2], [5.1, .25], [8.6, -.3]]) chain(g, x, top, -7.3 + Math.abs(x) * .1, sway);
    band(g, -6.4, -4.4, [[0, 'rgba(255,120,50,0)'], [.5, 'rgba(255,130,60,.24)'], [1, 'rgba(255,100,40,0)']]);
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${150 + r() * 90},70,${.08 + r() * .22})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // Elysium: a sunset over green hills, a marble temple and cypresses, a river of light below.
  function gardenBackdrop(g) {
    const r = noise(523);
    const left = bounds.x, right = bounds.x + bounds.w, top = bounds.y;
    band(g, top, -3.8, [[0, '#1c2656'], [.38, '#5052a0'], [.62, '#f0b07a'], [.75, 'rgba(240,222,176,.95)'], [1, 'rgba(200,230,200,0)']]);
    radial(g, 0, -6.6, 5, [[0, 'rgba(255,246,206,.9)'], [.25, 'rgba(255,210,150,.35)'], [1, 'rgba(255,190,140,0)']]);
    for (let i = 0; i < 9; i++) {
      const y = -9.4 + r() * 2.6, x = left + r() * bounds.w;
      g.fillStyle = `rgba(255,${210 + r() * 30},${190 + r() * 30},${.1 + r() * .12})`;
      ellipsePath(g, x, y, 1.6 + r() * 2.4, .1 + r() * .14);
      g.fill();
    }
    ridge(g, r, -6.2, .5, 2.1, '#6c6a9c', 'rgba(255,232,200,.55)');
    ruins(g, r, { dark: '#c9c2ae', lit: '#f6f1e2', door: '#ffe6a8', doorGlow: 'rgba(255,230,160,.25)' });
    // Cypresses: dark green flames along the far shore, kept clear of the middle.
    for (let x = left + .4; x < right; x += .7 + r() * 1.1) {
      if (Math.abs(x) < 2.2) continue;
      const tall = 1.1 + r() * 1.5, wide = .22 + r() * .14, base = -5.55 - r() * .3;
      shapeAt(g, [[x - wide, base], [x - wide * 1.1, base - tall * .45], [x - wide * .5, base - tall * .85], [x, base - tall], [x + wide * .5, base - tall * .85],
        [x + wide * 1.1, base - tall * .45], [x + wide, base]], `hsl(${140 + r() * 20}, 30%, ${18 + r() * 8}%)`, .04);
      g.strokeStyle = 'rgba(255,230,170,.35)';
      g.lineWidth = .04;
      g.beginPath();
      g.moveTo(x - wide * 1.05, base - tall * .45);
      g.lineTo(x - wide * .5, base - tall * .85);
      g.lineTo(x, base - tall);
      g.stroke();
    }
    ridge(g, r, -5.5, .2, .8, '#3c6250', 'rgba(255,240,200,.45)');
    // Leaves framing the top corners.
    for (let i = 0; i < 60; i++) {
      const side = i % 2 ? 1 : -1, x = side * (11 + r() * 4.5), y = top + r() * 3.2 * (1 - Math.abs(x) / 30);
      blob(g, x, y, .3 + r() * .5, `hsl(${120 + r() * 40}, ${28 + r() * 14}%, ${14 + r() * 12}%)`);
    }
    band(g, -6.4, -4.4, [[0, 'rgba(255,240,210,0)'], [.5, 'rgba(255,244,214,.3)'], [1, 'rgba(220,250,230,0)']]);
    for (let i = 0; i < 130; i++) {
      const y = -5.4 + r() * 1.5, x = (r() - .5) * (2 + (y + 5.4) * 5);
      g.fillStyle = `rgba(255,${230 + r() * 25},${170 + r() * 60},${.1 + r() * .22})`;
      g.fillRect(x, y, .1 + r() * .55, .035);
    }
  }

  // Grass and small flowers in the joints of the garden's paving, and a gold laurel ring under the
  // middle column.
  function gardenInlay(g, r) {
    g.save();
    g.scale(1, K);
    g.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 10.6, x = Math.cos(a) * d, y = Math.sin(a) * d * .7;
      g.strokeStyle = `hsl(${85 + r() * 40}, ${35 + r() * 25}%, ${26 + r() * 16}%)`;
      g.lineWidth = .03 + r() * .03;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        g.moveTo(x + k * .05, y);
        g.lineTo(x + k * .05 + (r() - .5) * .14, y - .1 - r() * .16);
      }
      g.stroke();
      if (r() < .22) blob(g, x + .05, y - .14, .035 + r() * .03, ['#fff6e8', '#ffd2e2', '#ffe27a', '#c8b8ff'][Math.floor(r() * 4)]);
    }
    // A mosaic disc inside the course of curved stones: pale marble, green and gold petals.
    blob(g, 0, 0, 2.92, dusk());
    blob(g, 0, 0, 2.85, '#bcb498');
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      g.save();
      g.rotate(a);
      shapeAt(g, [[2.0, 0], [2.4, -.26], [2.75, 0], [2.4, .26]], i % 2 ? '#8fb86a' : '#c9a24e', .03);
      shapeAt(g, [[2.12, 0], [2.4, -.13], [2.62, 0], [2.4, .13]], i % 2 ? '#c4e0a0' : '#f2d27a', 0);
      g.restore();
    }
    blob(g, 0, 0, 1.92, '#a9a184');
    blob(g, 0, 0, 1.4, '#c4bda4');
    for (const [radius, w, color] of [[1.55, .2, dusk()], [1.55, .13, '#a8883e'], [1.55, .05, '#f2d27a'], [1.98, .04, 'rgba(242,210,122,.7)']]) {
      g.strokeStyle = color;
      g.lineWidth = w;
      ellipsePath(g, 0, 0, radius, radius);
      g.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, x = Math.cos(a) * 1.76, y = Math.sin(a) * 1.76;
      g.save();
      g.translate(x, y);
      g.rotate(a + Math.PI / 2);
      shapeAt(g, [[0, -.13], [.07, 0], [0, .13], [-.07, 0]], i % 2 ? '#7fae5a' : '#5e8e46', .025);
      g.restore();
    }
    g.restore();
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

  // Lava texture slid across the pit each frame.
  let lavaArt;
  function paintLava() {
    lavaArt = makeCanvas(256, 128);
    const g = lavaArt.getContext('2d'), r = noise(83);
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
    const x = sx(o.x), y = sy(o.y), R = o.r * unit;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.scale(1, K);
    glow(0, 0, R * 2.1, '255,120,40', .09 + Math.sin(clock * 1.3) * .02);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, R, R * K, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(x, y + .3 * unit, R * .97, R * K * .92, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const wide = R * 2.4, tall = R * K * 2.2;
    for (const [speed, alpha, flip] of [[.08, .24, 1], [-.05, .16, -1]]) {
      const slide = ((clock * speed) % 1 + 1) % 1 * wide;
      ctx.globalAlpha = alpha * (.8 + Math.sin(clock * 2.1 + flip) * .2);
      for (const dx of [-wide, 0]) ctx.drawImage(lavaArt, x - R * 1.2 + slide + dx, y - tall / 2 + .3 * unit, wide, tall * flip);
    }
    ctx.globalAlpha = 1;
    // Bubbles swell and burst in a new place each time.
    for (let i = 0; i < 4; i++) {
      const cycle = clock * .5 + i * .27, t = cycle % 1, seed = Math.floor(cycle) * 7 + i * 13;
      const a = seed * 2.39, d = .2 + (seed * .618 % 1) * .6;
      const bx = x + Math.cos(a) * R * d, by = y + .3 * unit + Math.sin(a) * R * K * .85 * d;
      glow(bx, by, unit * (.08 + t * .22), t < .85 ? '255,240,170' : '255,255,230', t < .85 ? .4 : (1 - t) * 4);
    }
    ctx.restore();
  }

  // ---- Obstacle art ----
  // Each obstacle is painted once into a sprite of its own and drawn in depth order with the
  // fighters. A low wall is cut into short pieces so the sort stays right along it.
  function piecesOf(o, i) {
    if (o.kind === 'pit' || o.kind === 'pool') return [];
    if (o.kind === 'column') {
      const r = noise(31 + i * 17), whole = !!o.whole, tall = whole ? 2.5 : 1.05 + r() * .7, base = o.r * 1.14;
      return [{ x: o.x, y: o.y, left: -base - .4, top: -tall * Z - (whole ? 1.2 : .6), w: base * 2.9 + .9, h: tall * Z + base * K + (whole ? 1.6 : 1),
        depth: o.y + .1, tall: true, x0: o.x, x1: o.x, paint: g => paintColumn(g, o, tall, whole, r), live: whole ? strength => sacredFlame(o, tall, strength) : null }];
    }
    if (o.kind === 'hearth') {
      const L = o.x2 - o.x, R = o.r;
      return [{ x: o.x, y: o.y, left: -R - .4, top: -R * K - .8 - 1.1, w: L + R * 2 + .8, h: R * K * 2 + 2.3, depth: o.y + .2, tall: true,
        x0: o.x, x1: o.x2, paint: g => paintHearth(g, o, noise(61 + i)), live: () => hearthFire(o) }];
    }
    if (o.kind === 'balustrade') return balustradePieces(o);
    return [{ x: o.x, y: o.y, left: -1.5, top: -2.5, w: 3, h: 3.4, depth: o.y + .2, tall: true, x0: o.x, x1: o.x, paint: g => paintPillar(g, o.r) }];
  }

  // Stone borrowed from another arena takes this one's color.
  const STONE_TINT = {
    temple: { balustrade: 'rgba(20,80,86,.62)', column: 'rgba(20,80,86,.5)' },
    forge: { plinth: 'rgba(62,52,60,.66)', column: 'rgba(62,52,60,.6)', balustrade: 'rgba(66,54,60,.66)' },
    garden: { plinth: 'rgba(235,226,196,.55)', column: 'rgba(150,126,86,.24)', balustrade: 'rgba(150,126,86,.24)' }
  };

  function paintObstacles(res) {
    const art = [];
    arena.obstacles.forEach((o, i) => {
      for (const piece of piecesOf(o, i)) {
        piece.canvas = makeCanvas(piece.w * res, piece.h * res);
        const g = piece.canvas.getContext('2d');
        g.setTransform(res, 0, 0, res, -piece.left * res, -piece.top * res);
        piece.paint(g);
        const tint = o.kind === 'plinth' || o.kind === 'column' || o.kind === 'balustrade' ? STONE_TINT[look()]?.[o.kind] : null;
        if (tint) {
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = tint;
          g.fillRect(piece.left, piece.top, piece.w, piece.h);
          g.globalCompositeOperation = 'source-over';
        }
        art.push(piece);
      }
    });
    return art;
  }

  // A marble column on a round base, lit from the left: whole with a capital and a fire bowl, or
  // snapped off with a rough break, ivy and moss.
  function paintColumn(g, o, tall, whole, r) {
    const base = o.r * 1.14, R = o.r * .84, h = tall * Z;
    g.fillStyle = 'rgba(30,40,20,.32)';
    ellipsePath(g, base * .5, .06, base * 1.7, base * K * 1.15);
    g.fill();
    const drum = (radius, from, to, light, mid, dark) => {
      const fill = g.createLinearGradient(-radius, 0, radius, 0);
      fill.addColorStop(0, light);
      fill.addColorStop(.45, mid);
      fill.addColorStop(1, dark);
      g.beginPath();
      g.ellipse(0, -from, radius, radius * K, 0, 0, Math.PI);
      g.ellipse(0, -to, radius, radius * K, 0, Math.PI, 0, true);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .05 * SCENE_LINE;
      g.stroke();
    };
    const lid = (radius, z, color) => {
      ellipsePath(g, 0, -z, radius, radius * K);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .04 * SCENE_LINE;
      g.stroke();
    };
    drum(base, 0, .2, '#f4eedc', '#d6cdb4', '#8e8774');
    lid(base, .2, '#ebe4cf');
    drum(base * .92, .2, .3, '#e9c56a', '#c49a46', '#7c5a26');
    lid(base * .92, .3, '#dcb560');
    drum(R, .3, h, '#f7f1df', '#d8cfb6', '#8f8874');
    // Fluting follows the curve of the shaft.
    for (let k = 1; k < 8; k++) {
      const a = k / 8 * Math.PI, x = -Math.cos(a) * R, bow = Math.sin(a) * R * K;
      g.strokeStyle = k < 4 ? 'rgba(255,255,245,.5)' : 'rgba(80,72,56,.3)';
      g.lineWidth = .03;
      g.beginPath();
      g.moveTo(x, -.32 + bow);
      g.lineTo(x, -h + bow + (whole ? 0 : .2));
      g.stroke();
    }
    for (let k = 0; k < 7; k++) blob(g, (r() - .5) * base * 2, (r() - .2) * base * K * .8, .06 + r() * .08, `rgba(${80 + r() * 30},${120 + r() * 30},60,.6)`);
    if (whole) {
      drum(R * 1.12, h, h + .12, '#f0d888', '#caa24c', '#7a5826');
      shapeAt(g, [[-R * 1.5, -h - .12], [R * 1.5, -h - .12], [R * 1.5, -h - .3], [-R * 1.5, -h - .3]], '#efe8d4', .04);
      for (const side of [-1, 1]) {
        blob(g, side * R * 1.45, -h - .2, .13, dusk());
        blob(g, side * R * 1.45, -h - .2, .1, '#e8e0c8');
        blob(g, side * R * 1.45, -h - .2, .045, '#b4a888');
      }
      shapeAt(g, [[-R * 1.25, -h - .3], [R * 1.25, -h - .3], [R * 1.25, -h - .42], [-R * 1.25, -h - .42]], '#f7f2e4', .04);
      // A bronze bowl on top for the sacred flame.
      shapeAt(g, [[-.32, -h - .42], [.32, -h - .42], [.24, -h - .6], [-.24, -h - .6]], '#a8883e', .04);
      shapeAt(g, [[-.4, -h - .6], [.4, -h - .6], [.34, -h - .68], [-.34, -h - .68]], '#e8c46a', .04);
      return;
    }
    // A rough break: a jagged rim around a pale cross-section, then a crack and some ivy.
    const rim = Array.from({ length: 18 }, (_, k) => {
      const a = k / 18 * Math.PI * 2, far = Math.sin(a) < 0;
      return [Math.cos(a) * R, -h + Math.sin(a) * R * K - (far ? .05 + r() * .3 : r() * .1)];
    });
    shapeAt(g, rim, '#f1ead6', .045);
    shapeAt(g, rim.map(([x, y]) => [x * .55 - .03, (y + h) * .55 - h - .04]), 'rgba(170,160,130,.35)', 0);
    g.strokeStyle = 'rgba(70,62,46,.7)';
    g.lineWidth = .03;
    g.beginPath();
    g.moveTo(-R * .3, -h + .05);
    g.lineTo(-R * .1, -h * .7);
    g.lineTo(-R * .35, -h * .45);
    g.stroke();
    if (r() < .7) {
      g.strokeStyle = '#4f7a3a';
      g.lineWidth = .035;
      g.beginPath();
      for (let k = 0; k <= 10; k++) {
        const z = .3 + k / 10 * (h - .4), x = Math.sin(k * .9 + r()) * R * .8;
        g[k ? 'lineTo' : 'moveTo'](x, -z + Math.cos(k * .9) * R * K * .5);
        if (k % 2) blob(g, x + .05, -z, .06, k % 4 ? '#6fa04a' : '#4f8a3a');
      }
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const cx = base * (1.1 + r() * .5) * (k ? 1 : -1), cy = base * K * (.4 + r() * .4);
      shapeAt(g, [[cx - .12, cy], [cx - .06, cy - .1], [cx + .1, cy - .08], [cx + .13, cy]], '#e4dcc6', .03);
    }
  }

  // The whole column's bowl burns with the same solid fire as the braziers beside it.
  function sacredFlame(o, tall, strength) {
    ctx.save();
    ctx.globalAlpha *= strength;
    flames(sx(o.x), sy(o.y, tall) - .68 * unit, unit * .7, o.x, '255,140,40', '212,70,18', '255,160,34');
    ctx.restore();
  }

  // A long brick forge hearth with three fire mouths, iron straps, a bed of coals on top and an
  // anvil at one end. Drawn for walls that run east to west.
  function paintHearth(g, o, r) {
    const R = o.r, L = o.x2 - o.x, x0 = -R, x1 = L + R, near = R * K, far = -R * K, hz = .8;
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(x0 + .14, near - .04, x1 - x0, .24);
    shapeAt(g, [[x0, near], [x1, near], [x1, near - hz], [x0, near - hz]], '#3e1e18', .06);
    g.save();
    g.beginPath();
    g.rect(x0, near - hz, x1 - x0, hz);
    g.clip();
    for (let y = near, row = 0; y > near - hz; y -= .14, row++) {
      for (let x = x0 - (row % 2) * .17; x < x1; x += .34) {
        g.fillStyle = `hsl(${6 + r() * 12}, ${34 + r() * 16}%, ${16 + r() * 10}%)`;
        g.fillRect(x + .015, y - .125, .31, .11);
      }
    }
    const heat = g.createLinearGradient(0, near, 0, near - hz);
    heat.addColorStop(0, 'rgba(255,110,40,.25)');
    heat.addColorStop(1, 'rgba(255,110,40,0)');
    g.fillStyle = heat;
    g.fillRect(x0, near - hz, x1 - x0, hz);
    g.restore();
    for (const mx of [L / 2 - L * .32, L / 2, L / 2 + L * .32]) {
      const mouth = [[mx - .25, near - .05], [mx - .25, near - .34], [mx, near - .5], [mx + .25, near - .34], [mx + .25, near - .05]];
      shapeAt(g, mouth, '#160504', .05);
      g.save();
      g.beginPath();
      mouth.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y));
      g.clip();
      radial(g, mx, near - .14, .42, [[0, 'rgba(255,196,104,.9)'], [.4, 'rgba(226,104,34,.65)'], [1, 'rgba(255,80,20,0)']]);
      for (let k = 0; k < 5; k++) blob(g, mx + (r() - .5) * .4, near - .08 - r() * .06, .05 + r() * .04, r() < .5 ? '#ffd36a' : '#7a200c');
      g.restore();
    }
    for (const x of [x0 + .1, L / 2 - L * .16, L / 2 + L * .16, x1 - .1]) {
      shapeAt(g, [[x - .05, near], [x + .05, near], [x + .05, near - hz], [x - .05, near - hz]], '#2c2f36', .03);
      for (const y of [near - .12, near - hz + .12]) blob(g, x, y, .025, '#9aa0a8');
    }
    shapeAt(g, [[x0 - .05, near - hz], [x1 + .05, near - hz], [x1 + .05, far - hz], [x0 - .05, far - hz]], '#5a4840', .06);
    g.fillStyle = 'rgba(255,190,140,.4)';
    g.fillRect(x0, near - hz - .05, x1 - x0, .04);
    shapeAt(g, [[x0 + .2, near - hz - .07], [x1 - .2, near - hz - .07], [x1 - .2, far - hz + .07], [x0 + .2, far - hz + .07]], '#1e0805', .03);
    for (let k = 0; k < 90; k++) {
      const x = x0 + .26 + r() * (x1 - x0 - .52), y = far - hz + .1 + r() * (near - far - .2), heatLevel = r();
      blob(g, x, y, .03 + r() * .04, heatLevel < .45 ? '#3a120a' : heatLevel < .8 ? '#9a2a0c' : heatLevel < .95 ? '#ff7a2a' : '#ffd36a');
    }
    // The anvil: foot, waist and a face with a horn pointing to the middle of the hearth.
    const side = o.y < 0 ? 1 : -1, ax = side > 0 ? x1 - .6 : x0 + .6, ay = (near + far) / 2 - hz - .04;
    const at = list => list.map(([dx, dy]) => [ax + dx * side, ay - dy]);
    shapeAt(g, at([[-.3, 0], [.3, 0], [.2, .12], [.1, .14], [.1, .34], [.36, .38], [.36, .5], [-.3, .5], [-.62, .44], [-.3, .38], [-.1, .34], [-.1, .14], [-.2, .12]]), '#3c424c', .045);
    shapeAt(g, at([[-.3, .46], [.36, .46], [.36, .5], [-.3, .5]]), '#a8b0ba', 0);
  }

  function hearthFire(o) {
    const L = o.x2 - o.x, y = sy(o.y) + (o.r * K - .2) * unit;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [L / 2 - L * .32, L / 2, L / 2 + L * .32].forEach((mx, k) => {
      const flicker = .18 + Math.sin(clock * (9 + k) + k * 2) * .05 + Math.sin(clock * 23 + k) * .03;
      glow(sx(o.x + mx), y, unit * .55, '255,140,50', flicker);
    });
    const top = sy(o.y) - .8 * unit;
    glow(sx(o.x + L / 2), top, unit * L * .5, '255,90,30', .12 + Math.sin(clock * 3.1 + o.y) * .04);
    for (let i = 0; i < 4; i++) {
      const rise = (clock * .8 + i * .25 + o.y) % 1, x = o.x - o.r + .3 + ((i * .37 + Math.floor(clock * .8 + i * .25) * .61) % 1) * (L + o.r * 2 - .6);
      glow(sx(x) + Math.sin(rise * 9 + i) * unit * .1, top - rise * unit * 1.2, unit * .07, '255,200,110', 1 - rise);
    }
    ctx.restore();
  }

  // A low marble balustrade cut into pieces about 0.6 long: a base plinth, vase balusters, a hand
  // rail and square posts with gold finials at the ends.
  function balustradePieces(o) {
    const dx = o.x2 - o.x, dy = o.y2 - o.y, len = Math.hypot(dx, dy);
    const count = Math.max(1, Math.round(len / .6));
    let nx = -dy / len, ny = dx / len;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const pieces = [];
    for (let k = 0; k < count; k++) {
      const t0 = k / count, t1 = (k + 1) / count, ax = o.x + dx * t0, ay = o.y + dy * t0;
      const at = (t, off, z) => [o.x + dx * t + nx * off - ax, (o.y + dy * t + ny * off - ay) * K - z * Z];
      const ends = .3 / len;
      const corners = [at(t0 - ends, -o.r - .3, 1.1), at(t1 + ends, -o.r - .3, 1.1), at(t0 - ends, o.r + .3, 0), at(t1 + ends, o.r + .3, 0)];
      const left = Math.min(...corners.map(p => p[0])) - .2, right = Math.max(...corners.map(p => p[0])) + .2;
      const top = Math.min(...corners.map(p => p[1])) - .2, bottom = Math.max(...corners.map(p => p[1])) + .2;
      pieces.push({ x: ax, y: ay, left, top, w: right - left, h: bottom - top, depth: o.y + dy * (t0 + t1) / 2, tall: false,
        paint: g => paintBalustrade(g, o, t0, t1, at, len, k === 0, k === count - 1) });
    }
    return pieces;
  }

  function paintBalustrade(g, o, t0, t1, at, len, first, last) {
    const R = o.r, plinth = .14, rail = .56, cap = .68;
    shapeAt(g, [at(t0, R + .2, 0), at(t1, R + .2, 0), at(t1, -R + .15, 0), at(t0, -R + .15, 0)], 'rgba(30,40,20,.3)', 0);
    shapeAt(g, [at(t0, R, 0), at(t1, R, 0), at(t1, R, plinth), at(t0, R, plinth)], '#b6af96', .04);
    shapeAt(g, [at(t0, R, plinth), at(t1, R, plinth), at(t1, -R, plinth), at(t0, -R, plinth)], '#e2dbc4', .04);
    const count = Math.max(1, Math.round((t1 - t0) * len / .2));
    for (let k = 0; k < count; k++) {
      const t = t0 + (k + .5) / count * (t1 - t0);
      const [bx, by] = at(t, 0, plinth), ty = at(t, 0, rail)[1], span = ty - by;
      g.beginPath();
      g.moveTo(bx - .05, by);
      g.quadraticCurveTo(bx - .12, by + span * .35, bx - .04, by + span * .66);
      g.lineTo(bx - .06, ty);
      g.lineTo(bx + .06, ty);
      g.lineTo(bx + .04, by + span * .66);
      g.quadraticCurveTo(bx + .12, by + span * .35, bx + .05, by);
      g.closePath();
      g.fillStyle = '#ede7d3';
      g.fill();
      g.strokeStyle = dusk();
      g.lineWidth = .025;
      g.stroke();
      shapeAt(g, [[bx + .01, by], [bx + .05, by], [bx + .1, by + span * .35], [bx + .03, by + span * .66], [bx + .01, by + span * .66]], 'rgba(120,108,80,.3)', 0);
    }
    shapeAt(g, [at(t0, R * .8, rail), at(t1, R * .8, rail), at(t1, R * .8, cap), at(t0, R * .8, cap)], '#c6bea4', .04);
    shapeAt(g, [at(t0, R * .8, cap), at(t1, R * .8, cap), at(t1, -R * .8, cap), at(t0, -R * .8, cap)], '#f5f0e2', .04);
    const post = .24 / len;
    for (const [end, t] of [[first, t0], [last, t1]]) {
      if (!end) continue;
      const box = z => [at(t - post, R + .02, z), at(t + post, R + .02, z), at(t + post, -R - .02, z), at(t - post, -R - .02, z)];
      shapeAt(g, [at(t - post, R + .02, 0), at(t + post, R + .02, 0), at(t + post, R + .02, cap + .1), at(t - post, R + .02, cap + .1)], '#cfc8b0', .045);
      shapeAt(g, box(cap + .1), '#f5f0e2', .04);
      blob(g, ...at(t, 0, cap + .24), .11, dusk());
      blob(g, ...at(t, 0, cap + .24), .085, '#dcb75e');
      blob(g, ...at(t, -.03, cap + .28), .03, '#fff2c0');
    }
  }

  // ---- Ambient life ----

  // Bats circling under the temple roof.
  function drawBats() {
    ctx.save();
    ctx.fillStyle = '#1a0a24';
    ctx.strokeStyle = 'rgba(255,170,210,.55)';
    ctx.lineWidth = Math.max(1, unit * .02);
    for (let i = 0; i < 7; i++) {
      const home = [-9 + i * 3, -5.3 + (i % 3) * .4];
      const x = home[0] + Math.sin(clock * (.31 + i * .03) + i * 1.7) * 2.2, y = home[1] + Math.sin(clock * (.6 + i * .05) + i) * .45;
      const flap = Math.sin(clock * (13 + i) + i * 2), s = unit * (.26 + (i % 2) * .06), px = sx(x), py = y * unit;
      ctx.beginPath();
      ctx.moveTo(px - s * 1.4, py - flap * s * .9);
      ctx.quadraticCurveTo(px - s * .6, py - s * .2, px - s * .15, py);
      ctx.lineTo(px, py - s * .3);
      ctx.lineTo(px + s * .15, py);
      ctx.quadraticCurveTo(px + s * .6, py - s * .2, px + s * 1.4, py - flap * s * .9);
      ctx.quadraticCurveTo(px + s * .6, py + s * .35, px, py + s * .3);
      ctx.quadraticCurveTo(px - s * .6, py + s * .35, px - s * 1.4, py - flap * s * .9);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Birds crossing the evening sky over Elysium.
  function drawBirds() {
    ctx.save();
    ctx.strokeStyle = 'rgba(40,40,80,.75)';
    ctx.lineWidth = Math.max(1.2, unit * .035);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = ((clock * (.35 + i * .04) + i * 4.7) % 30) - 15, y = -5.7 + (i % 3) * .4 + Math.sin(clock * .5 + i) * .2;
      const flap = Math.sin(clock * (7 + i) + i), s = unit * (.18 + (i % 2) * .05), px = sx(x), py = y * unit;
      ctx.beginPath();
      ctx.moveTo(px - s, py - flap * s * .6);
      ctx.quadraticCurveTo(px - s * .4, py - s * .3, px, py);
      ctx.quadraticCurveTo(px + s * .4, py - s * .3, px + s, py - flap * s * .6);
      ctx.stroke();
    }
    ctx.restore();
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
    const w = unit * .5, h = unit * .33;
    for (let i = 0; i < 9; i++) {
      const a = clock * (.05 + i * .006) * (i % 2 ? 1 : -1) + i * .7, wobble = Math.sin(clock * 1.3 + i * 2) * .6;
      const x = Math.cos(a) * (arena.a + .2 + wobble), y = Math.sin(a) * (arena.b + .2 + wobble * .6);
      const z = 1.1 + Math.sin(clock * 2.2 + i) * .35, open = Math.min(3, Math.floor(Math.abs(Math.cos(clock * 16 + i * 3)) * 4));
      ctx.drawImage(butterflyArt, open * 24, (i % 4) * 16, 24, 16, sx(x) - w / 2, sy(y, z) - h / 2, w, h);
    }
  }

  // Petals drifting down across the garden, tumbling as they fall.
  function drawPetals() {
    if (!petalArt) paintFlutter();
    const size = unit * .16;
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const fall = (clock * (.08 + i % 4 * .015) + i * .137) % 1;
      const x = ((i * 5.3 + clock * (.5 + i % 3 * .15)) % 26) - 13 + Math.sin(clock + i) * .4, y = (i * 3.77) % 13 - 6.5;
      ctx.globalAlpha = Math.min(1, (1 - fall) * 4, fall * 8) * .85;
      const turn = Math.floor((clock * 2 + i) * 8 / Math.PI) & 7;
      ctx.drawImage(petalArt, turn * 16, (i % 3 ? 0 : 1) * 16, 16, 16, sx(x) - size / 2, sy(y, 5 - fall * 5) - size / 2, size, size);
    }
    ctx.restore();
  }

  // Motes of light (or embers, or fireflies) rising from the floor.
  function drawMotes(count, colors, speed = 1, height = 3, size = .13) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const x = ((i * 7.31 + Math.sin(clock * .2 + i) * 1.5 + 24) % 24) - 12;
      const rise = (clock * (.12 + i % 5 * .03) * speed + i * .37) % 1;
      glow(sx(x), sy(((i * 3.77) % 13) - 6.5, rise * height), unit * size, colors[i % colors.length], Math.sin(rise * Math.PI) * .7);
    }
    ctx.restore();
  }

  // A cloth banner on a pole with a crossbar, swaying from the bottom; drawn in screen units.
  function banner(atX, atY, tall, wide, long, [cloth, trim, mark], phase) {
    // Banners stand by the edge of the floor too.
    const x = atX * arena.a / 10.2, foot = atY * arena.b / 6.9;
    const px = sx(x), base = foot * unit, top = (foot - tall) * unit, w = wide * unit, l = long * unit;
    const sway = t => (Math.sin(clock * 1.6 + phase + t * 2.2) * .5 + Math.sin(clock * 2.7 + phase * 2) * .25) * t * unit * .22;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = dusk();
    ctx.lineWidth = unit * .08;
    ctx.beginPath();
    ctx.moveTo(px, base);
    ctx.lineTo(px, top - unit * .1);
    ctx.moveTo(px - w * .62, top);
    ctx.lineTo(px + w * .62, top);
    ctx.stroke();
    ctx.strokeStyle = '#8a6e3a';
    ctx.lineWidth = unit * .05;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - w / 2, top);
    ctx.lineTo(px + w / 2, top);
    for (let k = 1; k <= 4; k++) ctx.lineTo(px + w / 2 + sway(k / 4), top + l * k / 4);
    ctx.lineTo(px + sway(.85), top + l * .8);
    ctx.lineTo(px - w / 2 + sway(1), top + l);
    for (let k = 3; k >= 1; k--) ctx.lineTo(px - w / 2 + sway(k / 4), top + l * k / 4);
    ctx.closePath();
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = Math.max(1, unit * .04 * SCENE_LINE);
    ctx.strokeStyle = dusk();
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(px - w / 2 + sway(.1), top + l * .08, w, unit * .06);
    ctx.beginPath();
    ctx.arc(px + sway(.45), top + l * .42, w * .2, 0, Math.PI * 2);
    ctx.fillStyle = mark;
    ctx.fill();
    ctx.restore();
  }

  // Glints drifting on the water (or the molten lake) round the foot of the platform.
  function drawShimmer(rgb) {
    const rx = arena.a + .75, ry = (arena.b + .75) * K;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + clock * .03 * (i % 2 ? 1 : -1), far = 1.14 + (i * .37 % 1) * .34;
      if (Math.sin(a) < -.25) continue;
      const life = (clock * .35 + i * .61) % 1, x = Math.cos(a) * rx * far, y = Math.sin(a) * ry * far + 1.5;
      ctx.globalAlpha = Math.sin(life * Math.PI) * .55;
      ctx.drawImage(glowStamp(rgb), (x - .35) * unit, (y - .04) * unit, .7 * unit, .08 * unit);
    }
    ctx.restore();
  }

  // Cracks in the temple floor where the light below breathes in and out.
  let cracks = [];
  function drawCrackPulse(rgb) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    cracks.forEach(([x, y], i) => {
      const pulse = Math.max(0, Math.sin(clock * .9 - i * .55)) ** 2;
      if (pulse > .02) glow(sx(x), sy(y), unit * .5, rgb, pulse * .35);
    });
    ctx.restore();
  }

  const themes = {
    temple: {
      moat: ['#127a6c', '#14305c', '#14082a'],
      ripple: r => `rgba(${90 + r() * 80},230,210,${.04 + r() * .09})`,
      backdrop: cavern,
      sky: ['#06020c', '#12061f'], overhead: (g, r) => caveRoof(g, r, '#1d0c2e', 'rgba(200,110,170,.35)'),
      wall: { hue: 184, turn: 55, sat: 38, light: 25, drop: 17, buttress: '#2c5c62', buttressLight: 'rgba(170,245,225,.22)', niche: '#061820',
        glow: ['rgba(255,160,90,.28)', '#ffc07a', 'rgba(110,255,220,.18)', '#8ff7da'], bands: ['#5a4a2c', '#3a3a30'] },
      platform: '#304548', grout: '#24383c', stone: templeStone,
      tones: { lit: 'rgba(177,210,213,.13)', dark: 'rgba(0,8,24,.22)', chipDark: 'rgba(0,20,30,.16)', chipLit: 'rgba(180,218,220,.08)', crack: 'rgba(4,20,28,.36)' },
      inlay(g, r) {
        fissures(g, r);
        g.save();
        g.globalAlpha = .45;
        seal(g, r);
        g.restore();
      },
      pools: ry => [[0, -ry - .8, 5.5, '255,120,120', .18], [-10.5, .5, 4.8, '60,255,215', .12], [10.5, .5, 4.8, '60,255,215', .12],
        [-8, ry, 7, '60,20,110', .42, 'multiply'], [8, ry, 7, '60,20,110', .42, 'multiply']],
      dusk: '#0b222c', haze: ['20,58,92', .46], night: ['2,9,24', .76],
      stage: { light: '214,250,240', lift: .75, mid: '#c3cddd', edge: '#5d7092' },
      rim: { band: 'rgba(8,26,34,.82)', line: 'rgba(132,116,80,.6)', key: '#7f724e', lip: ['#4c4430', '#857650'], boss: ['#736240', '#a8966a'], gems: ['#459a84', '#9c4a56'] },
      surroundings: (g, r, rx, ry) => surroundings(g, r, rx, ry),
      fall: { core: r => `${150 + r() * 100},255,235`, edge: '120,255,225', sheet: 'rgba(45,190,175,.2)', glow: '110,255,220', spray: '200,255,240',
        at: [[-6.3, -7.7, -5.45, .8], [-2.5, -7.1, -5.35, .55], [2.5, -7.1, -5.35, .55], [6.3, -7.7, -5.45, .8]] },
      mist: '150,235,225', shaft: ['255,235,205', '190,245,230'],
      shafts: [[-7.4, 2.2, 10.5, -.42, 0], [-3.2, 1.1, 9, -.36, 2.1], [3.9, 2.7, 11, -.4, 4.2], [8.6, 1.3, 9.5, -.34, 1.3]],
      crowd: { face: '#35555c', foot: '#0f212c', lip: '#618c8b', shade: '#0a1822', step: 'rgba(120,175,175,.4)', joint: 'rgba(3,14,22,.4)', haze: '55,105,140', finial: 'rgba(140,240,215,.7)',
        rows: ['#0b1b28', '#112838', '#183648', '#214658'], rim: 'rgba(125,232,212,.55)' },
      flameCore: '#e6fff6',
      braziers: [[-8.6, -4.9, '90,220,255', '20,118,178', '66,208,236'], [8.6, -4.9, '90,220,255', '20,118,178', '66,208,236'],
        [-8.9, 4.7, '120,255,190', '16,130,100', '76,224,166'], [8.9, 4.7, '120,255,190', '16,130,100', '76,224,166']],
      back(duel) {
        drawShimmer('150,255,230');
        drawCrackPulse('90,255,210');
        drawBats();
        drawFalls();
        drawMist(-5.5, .35, .32, 1.7);
        drawMist(-6.6, -.2, .18, 2.2);
        drawCrowd(duel);
      },
      front() {
        drawMist(6.1, .5, .22, 1.9);
        drawShafts();
      },
      motes: () => drawMotes(38, ['255,230,170', '130,255,215', '130,255,215', '130,255,215'])
    },
    forge: {
      moat: ['#a85a1e', '#5c1a08', '#130303'],
      ripple: r => `rgba(255,${120 + r() * 100},${40 + r() * 50},${.06 + r() * .14})`,
      backdrop: forgeBackdrop,
      sky: ['#030101', '#0a0405'], overhead: (g, r) => caveRoof(g, r, '#1c0a08', 'rgba(255,130,60,.3)'),
      wall: { hue: 14, turn: -10, sat: 26, light: 18, drop: 12, buttress: '#3a2420', buttressLight: 'rgba(255,160,90,.2)', niche: '#120504',
        glow: ['rgba(255,140,60,.35)', '#ffb060', 'rgba(255,90,40,.25)', '#ff7a3a'], bands: ['#52321f', '#2c201b'] },
      platform: '#3a2622', grout: '#120807', stone: (r, lift = 0) => `hsl(${8 + r() * 22}, ${10 + r() * 12}%, ${13 + r() * 8 + lift * .7}%)`,
      tones: { lit: 'rgba(255,170,110,.16)', dark: 'rgba(0,0,0,.5)', chipDark: 'rgba(0,0,0,.3)', chipLit: 'rgba(255,160,100,.1)', crack: 'rgba(0,0,0,.6)' },
      inlay(g, r) {
        fissures(g, r, ['rgba(255,110,30,.12)', 'rgba(255,130,40,.32)', '#1a0603', '#ffcf6a']);
        g.save();
        g.scale(1, K);
        for (const [radius, w, color] of [[2.35, .16, dusk()], [2.35, .09, '#6e4824'], [2.35, .03, '#a87e4c']]) {
          g.strokeStyle = color;
          g.lineWidth = w;
          ellipsePath(g, 0, 0, radius, radius);
          g.stroke();
        }
        g.restore();
      },
      pools: ry => [[0, -ry - .5, 7.5, '255,120,60', .18], [-10.5, .5, 6, '255,90,40', .08], [10.5, .5, 6, '255,90,40', .08], [0, .2, 8, '255,190,135', .34],
        [-8, ry, 7, '40,8,8', .45, 'multiply'], [8, ry, 7, '40,8,8', .45, 'multiply']],
      dusk: '#27100b', haze: ['88,32,22', .4], night: ['12,2,4', .72],
      stage: { light: '255,206,150', lift: .9, mid: '#cbbcc0', edge: '#6b4c58' },
      rim: { band: 'rgba(20,8,6,.85)', line: 'rgba(134,86,48,.6)', key: '#80522e', lip: ['#3f2616', '#8a5c36'], boss: ['#64442a', '#9e7a52'], gems: ['#a8582a', '#9c7c30'] },
      surroundings: (g, r, rx, ry) => surroundings(g, r, rx, ry, { rock: rockLooks.forge, column: columnLooks.forge, statue: statueLooks.forge }),
      fall: { core: r => `255,${150 + r() * 80},${60 + r() * 40}`, edge: '255,140,50', sheet: 'rgba(220,80,20,.25)', glow: '255,140,50', spray: '255,220,140',
        at: [[-8.6, -7.9, -5.45, .7], [-6.8, -8.4, -5.5, .5], [6.9, -8.4, -5.5, .5], [8.7, -7.9, -5.45, .7]] },
      mist: '255,120,60', shaft: ['255,170,110', '255,110,60'], shafts: [],
      crowd: { face: '#3b2a2a', foot: '#120a0b', lip: '#8a4426', shade: '#0b0506', step: 'rgba(190,100,55,.4)', joint: 'rgba(0,0,0,.5)', haze: '140,55,30', finial: 'rgba(255,135,55,.85)',
        rows: ['#130708', '#1d0b0a', '#29100c', '#38170f'], rim: 'rgba(255,140,65,.6)' },
      flameCore: '#ffd88a',
      braziers: [[-8.6, -4.9, '255,140,60', '188,66,18', '232,126,36'], [8.6, -4.9, '255,140,60', '188,66,18', '232,126,36'],
        [-8.9, 4.7, '255,160,70', '196,78,20', '238,138,40'], [8.9, 4.7, '255,160,70', '196,78,20', '238,138,40']],
      back(duel) {
        for (const o of arena.obstacles) if (o.kind === 'pit') drawPit(o);
        drawShimmer('255,200,110');
        drawCrackPulse('255,120,40');
        drawFalls();
        drawMist(-5.5, .3, .3, 1.7);
        drawMist(-6.8, -.25, .22, 2.4);
        drawCrowd(duel);
        for (const [x, foot, tall, phase] of [[-10.1, -3.0, 2.1, 0], [-2.5, -4.8, 1.6, 1.7], [2.5, -4.8, 1.6, 3.1], [10.1, -3.0, 2.1, 4.4]]) {
          banner(x, foot, tall, .58, tall * .6, ['#6a1410', '#d89a3a', '#1a0a08'], phase);
        }
      },
      front() { drawMist(6.1, .45, .22, 1.9); },
      motes: () => drawMotes(54, ['255,170,70', '255,220,140', '255,120,40'], 2.4, 4.2, .1)
    },
    garden: {
      moat: ['#aedbcc', '#32877f', '#152f46'],
      ripple: r => `rgba(255,${235 + r() * 20},${190 + r() * 50},${.06 + r() * .12})`,
      backdrop: gardenBackdrop,
      sky: ['#090d26', '#1c2656'], overhead: nightSky,
      wall: { hue: 48, turn: 30, sat: 14, light: 66, drop: 34, buttress: '#d4ccb0', buttressLight: 'rgba(255,255,240,.45)', niche: '#33483a',
        glow: ['rgba(255,230,150,.3)', '#ffe9a0', 'rgba(150,255,200,.22)', '#c8ffd8'], bands: ['#9a8350', '#66735a'] },
      platform: '#9aa284', grout: '#56643f', stone: (r, lift = 0) => `hsl(${38 + r() * 26}, ${12 + r() * 14}%, ${50 + r() * 12 + lift * .5}%)`,
      tones: { lit: 'rgba(255,255,240,.35)', dark: 'rgba(40,50,30,.32)', chipDark: 'rgba(60,70,40,.22)', chipLit: 'rgba(255,255,230,.2)', crack: 'rgba(60,60,40,.5)' },
      inlay: gardenInlay,
      pools: ry => [[0, -ry - .5, 7.5, '255,220,150', .16], [-10.5, .5, 6, '150,255,210', .07], [10.5, .5, 6, '150,255,210', .07], [0, .2, 5.5, '255,245,200', .18],
        [-8, ry, 7, '80,70,130', .32, 'multiply'], [8, ry, 7, '80,70,130', .32, 'multiply']],
      dusk: '#47483a', haze: ['124,112,164', .36], night: ['26,32,74', .62],
      stage: { light: '255,246,206', lift: .8, mid: '#d3d3de', edge: '#8489ac' },
      rim: { band: 'rgba(70,82,58,.8)', line: 'rgba(182,164,112,.7)', key: '#a8945f', lip: ['#766640', '#b6a570'], boss: ['#99864f', '#cdbc88'], gems: ['#5a96aa', '#aa6278'] },
      surroundings: (g, r, rx, ry) => surroundings(g, r, rx, ry, { rock: rockLooks.garden, column: columnLooks.garden, statue: statueLooks.garden }),
      fall: { core: r => `${220 + r() * 35},250,255`, edge: '220,250,255', sheet: 'rgba(200,245,255,.22)', glow: '200,250,255', spray: '255,255,255',
        at: [[-6.3, -7.6, -5.45, .7], [6.3, -7.6, -5.45, .7]] },
      mist: '255,246,220', shaft: ['255,240,190', '255,220,160'],
      shafts: [[-7.4, 2.2, 10.5, -.42, 0], [-3.2, 1.1, 9, -.36, 2.1], [3.9, 2.7, 11, -.4, 4.2], [8.6, 1.3, 9.5, -.34, 1.3]],
      crowd: { face: '#97927f', foot: '#474c5c', lip: '#cbb67e', shade: '#3a3f52', step: 'rgba(225,210,165,.5)', joint: 'rgba(50,52,70,.3)', haze: '165,160,205', finial: 'rgba(245,205,110,.95)',
        rows: ['#23253c', '#2f334e', '#3d4361', '#4e5675'], rim: 'rgba(255,230,170,.65)' },
      washLight: true, flameCore: '#fff3b4',
      braziers: [[-8.6, -4.9, '255,140,40', '212,70,18', '255,160,34'], [8.6, -4.9, '255,140,40', '212,70,18', '255,160,34'],
        [-8.9, 4.7, '255,160,55', '222,88,18', '255,176,46'], [8.9, 4.7, '255,160,55', '222,88,18', '255,176,46']],
      back(duel) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.scale(1, K);
        glow(0, 0, unit * 3, '255,235,170', .08 + Math.sin(clock * 1.1) * .03);
        ctx.restore();
        drawShimmer('255,250,215');
        drawBirds();
        drawFalls();
        drawMist(-5.5, .25, .26, 1.7);
        drawCrowd(duel);
        for (const [x, foot, tall, phase] of [[-10.1, -3.0, 2.1, 0], [-2.5, -4.8, 1.6, 2.2], [2.5, -4.8, 1.6, 3.6], [10.1, -3.0, 2.1, 5.1]]) {
          banner(x, foot, tall, .5, tall * .58, ['#c9c4bb', '#b39a58', '#6f9452'], phase);
        }
      },
      front() {
        drawShafts();
        drawPetals();
        drawButterflies();
      },
      motes: () => drawMotes(24, ['230,255,150', '255,240,170'], .6, 2.2, .1)
    }
  };
  // A catacomb room wears the look of one of the three arenas.
  const look = () => arena.theme ?? mapKey;
  const theme = () => themes[look()] || themes.temple;

  // ---- Projection and primitives ----

  const sx = x => x * unit;
  const sy = (y, z = 0) => (y * K - z * Z) * unit;
  const point = p => [sx(p[0]), sy(p[1], p[2])];

  // An inked limb: a round-capped line with an outline, optionally bent through several joints.
  function limb(points, thickness, color, shine = true) {
    const path = points.map(point);
    ctx.lineCap = ctx.lineJoin = 'round';
    const stroke = (w, c, dx = 0) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      path.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x + dx, y + dx));
      ctx.stroke();
    };
    stroke(thickness * unit + Math.max(2.4, unit * .075), ink);
    stroke(thickness * unit, color);
    if (shine && thickness > .09) stroke(thickness * unit * .28, 'rgba(255,245,220,.24)', -thickness * unit * .22);
  }

  function shape(points, color, outline = true) {
    ctx.beginPath();
    points.map(point).forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (!outline) return;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, unit * .04);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function orb(p, radius, color, outline = true) {
    const [x, y] = point(p);
    ctx.beginPath();
    ctx.arc(x, y, radius * unit, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (!outline) return;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.3, unit * .045);
    ctx.stroke();
  }

  // Gradients are costly to create every frame, so each color is painted once and stamped.
  const glows = new Map();
  const glowStamp = rgb => { if (!glows.has(rgb)) glow(0, 0, 0, rgb, 0); return glows.get(rgb); };
  function glow(x, y, radius, rgb, alpha) {
    let stamp = glows.get(rgb);
    if (!stamp) {
      stamp = makeCanvas(128, 128);
      const g = stamp.getContext('2d');
      const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, `rgba(${rgb},1)`);
      gradient.addColorStop(.35, `rgba(${rgb},.55)`);
      gradient.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gradient;
      g.fillRect(0, 0, 128, 128);
      glows.set(rgb, stamp);
    }
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * Math.min(1, alpha);
    ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = before;
  }

  const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

  // ---- Fighters ----

  // How far a thrust extends, by where its tip lands: the full extension in the tip zone, a half
  // extension in the body zone, and a choked jab with the blade turned off the line at the shaft, so a
  // close stab never draws the weapon through the body. The zones are sim.js range bands (shaft under
  // 55% of reach, tip from 80%). Decided once, as the thrust lands, after its lunge.
  const thrustLooks = new Map();
  function thrustReach(duel, f, a) {
    let look = thrustLooks.get(a.id);
    if (!look) {
      let d = Infinity;
      for (const o of duel.fighters) if (o.team !== f.team && !o.dead) d = Math.min(d, Math.hypot(o.x - f.x, o.y - f.y));
      const q = (d - Math.max(0, (a.lunge || 0) - (a.lunged || 0))) / a.reach;
      look = q >= .8 ? 'thrust' : q >= .55 ? 'thrust-mid' : 'thrust-jab';
      if (thrustLooks.size > 64) thrustLooks.delete(thrustLooks.keys().next().value);
      thrustLooks.set(a.id, look);
    }
    return look;
  }

  // ---- Creatures ----

  const isBoss = f => !!f.kit.casts;
  const isPack = duel => duel.fighters.some(f => f.kit.monster);
  // How tall each creature stands, for its life bar and the numbers over it.
  const heights = { 'ash-hound': 1.75, 'grave-wisp': 2.35, 'tomb-brute': 3.1, 'gate-hound': 3.7, 'bellows-keeper': 4.1, 'pale-warden': 4.7 };
  const headroom = f => f.kit.monster ? heights[f.kit.monster] * (f.kit.elite ? 1.35 : 1) : 3.7;
  // 0 as a creature starts to climb out of the floor, 1 once it is up.
  const emerged = (duel, f) => f.spawnUntil > duel.time ? 1 - (f.spawnUntil - duel.time) / .5 : 1;

  // Seconds a body takes to fall; a boss goes down slowly.
  const fallTime = f => isBoss(f) ? 1.8 : .6;

  // Which baked animation and moment shows the fighter's current state.
  function animation(duel, f) {
    const fall = fallen.get(f.index);
    if (fall) return ['dead', null, fall.age / fallTime(f)];
    if (f.frozenUntil > duel.time) return ['idle', null, 0];
    if (f.stunnedUntil > duel.time) return ['stun', null, duel.time * 1.1];
    if (f.leap) return ['dash', null, .5];
    if (f.dash) return ['dash', f.dash.kind, 1 - (f.dash.until - duel.time) / moves[f.dash.kind].time];
    const a = f.action;
    if (a) {
      let shapeName = a.kind === 'bash' ? 'bash' : a.clip || a.shape;
      const long = (a.alt ? weapons[a.weapon].alt : weapons[a.weapon]).range === 'long';
      if (shapeName === 'thrust' && long && a.t >= a.windup) shapeName = thrustReach(duel, f, a);
      if (a.t < a.windup) return ['windup', shapeName, a.t / a.windup];
      const swing = a.active + .06;
      if (a.t < a.windup + swing) return ['active', shapeName, (a.t - a.windup) / swing];
      return ['recover', shapeName, (a.t - a.windup - swing) / Math.max(.1, a.recover - .06)];
    }
    const age = duel.time - f.lastHurt;
    if (age < .16) {
      const hit = reactions.get(f);
      return ['hurt', hit?.time === f.lastHurt ? hit.direction : null, age / .16];
    }
    if (duel.time - (braced.get(f.index) ?? -9) < .16) return ['brace', null, 0];
    if (f.gait > .18) {
      // Match the baked facing so feet track travel even when strafing or backing up.
      const turn = Math.PI * 2 / Sprites.DIRECTIONS;
      const travel = Math.round(Math.atan2(f.vy, f.vx) / turn);
      const facing = Math.round(f.facing / turn);
      return ['run', ((travel - facing) % Sprites.DIRECTIONS + Sprites.DIRECTIONS) % Sprites.DIRECTIONS, f.stride / Sprites.strideLength];
    }
    return ['idle', null, duel.time * .8 + f.index * .37];
  }

  const specOf = (duel, f, rig) => {
    const { kit } = f;
    const info = shields[kit.shield];
    const held = !weapons[f.weapon].twoHanded && (kit.shield === 'codex' ? weapons[f.weapon].style !== 'ranged' : f.shieldHits > 0);
    const reserve = f.holding === 'reserve';
    return {
      team: f.team, kit: f.kitKey, monster: kit.monster, elite: kit.elite, rig, enemyLook: kit.enemyLook, appearance: kit.appearance, armor: kit.armor, weapon: f.weapon, spare: reserve ? kit.weapon : kit.reserve,
      weaponLook: reserve ? kit.reserveLook : kit.weaponLook, spareLook: reserve ? kit.weaponLook : kit.reserveLook,
      weaponTier: reserve ? kit.reserveTier : kit.weaponTier, spareTier: reserve ? kit.weaponTier : kit.reserveTier,
      shield: held ? kit.shield : null, cracks: held ? info.durability - f.shieldHits : 0,
      frozen: f.frozenUntil > duel.time && !f.dead
    };
  };

  function blit(sprite, x, y) {
    ctx.drawImage(sprite.image, sx(x) + sprite.x * unit, sy(y) + sprite.y * unit, sprite.w * unit, sprite.h * unit);
  }

  // The picture of a fighter this moment calls for, drawn as its body and as its shadow.
  function portrayal(duel, f, pose, rig, fighterSprite) {
    const [anim, shapeName, progress] = pose
      ? [pose.anim, pose.shapes?.[f.index] ?? pose.shape ?? (['windup', 'active', 'recover'].includes(pose.anim) ? weapons[f.weapon].shape : null), pose.progress]
      : animation(duel, f);
    const fall = fallen.get(f.index);
    // A falling body keeps facing the blow that felled it, so it topples along it.
    // A whirlwind turns the whole body once round during the blow. A creature's howl stands still.
    const facing = fall ? Math.atan2(-fall.y, -fall.x) : f.facing + (shapeName === 'spin' && anim === 'active' && !f.kit.monster ? progress * Math.PI * 2 : 0);
    return fighterSprite?.(f, facing, anim, shapeName)
      ?? Sprites.get(specOf(duel, f, rig), facing, anim, shapeName, progress);
  }

  function drawFighter(duel, f, pose, rig, fighterSprite) {
    const sprite = portrayal(duel, f, pose, rig, fighterSprite);
    shown[f.index] = sprite;
    const up = emerged(duel, f);
    if (up < 1) {
      // The mark comes first; then the creature bursts up out of it.
      if (up < .35) return;
      const grow = ease((up - .35) / .65);
      ctx.save();
      ctx.translate(sx(f.x), sy(f.y));
      ctx.scale(1.25 - grow * .25, grow * (1 + Math.sin(grow * Math.PI) * .25));
      ctx.translate(-sx(f.x), -sy(f.y));
      blit(sprite, f.x, f.y);
      ctx.restore();
      return;
    }
    // A leaping body is lifted off the floor in an arc; its landing mark stays below.
    const air = leapAir(f);
    blit(sprite, f.x, f.y - air * 2.6 / K);
    if (f.fearUntil > duel.time && !f.dead) {
      // Scared: washed pale.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = .38;
      blit(sprite, f.x, f.y);
      ctx.restore();
    }
    const hurt = 1 - (duel.time - f.lastHurt) / .13;
    if (hurt > 0 && !f.dead) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = hurt * .6;
      blit(sprite, f.x, f.y);
      ctx.restore();
    }
    const a = f.action;
    if (a && a.t < a.windup && (a.shape === 'bolt' || a.shape === 'nova' || a.shape === 'self')) {
      const spell = spells[a.spellKey];
      const t = a.t / a.windup;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(sx(f.x + Math.cos(f.facing) * .6), sy(f.y + Math.sin(f.facing) * .6, 1.3), unit * (.3 + t * .8),
        spell ? hexRgb(spell.color) : looks[f.team].glow, .3 + t * .55);
      ctx.restore();
    }
    if (f.frozenUntil > duel.time && !f.dead) {
      ctx.save();
      ctx.globalAlpha = .6;
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4, r = .5 + (i % 3) * .12, tall = .45 + (i % 4) * .22;
        const bx = f.x + Math.cos(angle) * r, by = f.y + Math.sin(angle) * r;
        shape([[bx - .14, by, 0], [bx, by, tall], [bx + .14, by, 0]], '#c5ecff');
      }
      ctx.restore();
    }
    if (f.stunnedUntil > duel.time && !f.dead) {
      for (let i = 0; i < 3; i++) {
        const angle = clock * 4 + i * 2.1;
        orb([f.x + Math.cos(angle) * .45, f.y + Math.sin(angle) * .28, 3], .09, '#ffe36e');
      }
    }
    if (f.ward > 0 && !f.dead && f.blessings?.ward && f.wardColor === f.blessings.ward.color) ashWard(f);
    else if (f.ward > 0 && !f.dead) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = f.wardColor;
      ctx.globalAlpha = .55 + Math.sin(clock * 6) * .2;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx(f.x), sy(f.y, 1.05), unit * .95, unit * 1.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      glow(sx(f.x), sy(f.y, 1.05), unit * 1.3, hexRgb(f.wardColor), .22);
      ctx.restore();
    }
  }

  // ---- Ground markings ----

  function groundPath(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(x), sy(y)));
    ctx.closePath();
  }

  function sector(x, y, angle, reach, spread) {
    const points = [[x, y]];
    for (let i = 0; i <= 16; i++) {
      const a = angle - spread / 2 + spread * i / 16;
      points.push([x + Math.cos(a) * reach, y + Math.sin(a) * reach]);
    }
    return points;
  }

  const circle = (x, y, r) => Array.from({ length: 36 }, (_, i) =>
    [x + Math.cos(i / 36 * Math.PI * 2) * r, y + Math.sin(i / 36 * Math.PI * 2) * r]);

  // Wind-ups are written on the floor so a dodge reads as a choice.
  function telegraph(f) {
    const a = f.action;
    if (!a || a.t >= a.windup || a.shape === 'self') return;
    const t = a.t / a.windup;
    const rgb = looks[f.team].glow;
    const paint = (points, alpha, line = true) => {
      groundPath(points);
      ctx.fillStyle = `rgba(${rgb},${alpha})`;
      ctx.fill();
      if (!line) return;
      ctx.strokeStyle = `rgba(${rgb},.75)`;
      // A big attacker's mark is drawn heavier; its area is the real one.
      ctx.lineWidth = 1.5 * (f.size ?? 1);
      ctx.stroke();
    };
    if (a.shape === 'slam') {
      const x = f.x + Math.cos(a.angle) * a.reach, y = f.y + Math.sin(a.angle) * a.reach;
      paint(circle(x, y, a.radius), .1);
      paint(circle(x, y, a.radius * t), .26, false);
    } else if (a.shape === 'nova' || a.shape === 'spin') {
      paint(circle(f.x, f.y, a.reach), .08);
      paint(circle(f.x, f.y, a.reach * t), .2, false);
    } else if (a.shape === 'bolt') {
      const c = Math.cos(a.angle), s = Math.sin(a.angle);
      ctx.strokeStyle = `rgba(${rgb},${.25 + t * .5})`;
      ctx.lineWidth = 1 + t * 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(sx(f.x + c * .8), sy(f.y + s * .8));
      ctx.lineTo(sx(f.x + c * 5), sy(f.y + s * 5));
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      paint(sector(f.x, f.y, a.angle, a.reach + .3, a.spread), .09);
      paint(sector(f.x, f.y, a.angle, (a.reach + .3) * t, a.spread), .22, false);
    }
  }

  // ---- Catacomb traps ----
  // duel.traps (sim.js) says where each is and what it is doing; `since` is seconds in that state.
  const square = (x, y, half) => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
  const holes = trap => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(k => [trap.x + i * trap.r * .42, trap.y + k * trap.r * .42]));

  function floorShape(points, fill, stroke, wide = 2) {
    groundPath(points);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = wide; ctx.stroke(); }
  }

  function ember(x, y, z, radius, rgb, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(sx(x), sy(y, z), unit * radius, rgb, alpha);
    ctx.restore();
  }

  // What lies in the floor, under the fighters and under any warning.
  function trapFloor(duel, trap) {
    const { x, y, r, state } = trap;
    const since = duel.time - (trap.from ?? 0);
    const share = state === 'warning' ? clamp(since / trap.warn, 0, 1) : 0;
    if (trap.kind === 'pool') {
      if (state !== 'striking') return;
      // Molten iron, crusting over as it cools.
      const spread = Math.min(1, since / .2), cool = clamp((trap.until - duel.time) / .9, 0, 1);
      const rim = Array.from({ length: 22 }, (_, i) => {
        const a = i / 22 * Math.PI * 2, k = r * spread * (.93 + .09 * Math.sin(i * 2.7 + x));
        return [x + Math.cos(a) * k, y + Math.sin(a) * k];
      });
      ctx.save();
      ctx.globalAlpha = .35 + .65 * cool;
      floorShape(rim, '#8a2408', '#2a0c08', 4);
      floorShape(circle(x, y, r * .74 * spread), '#e05a10');
      floorShape(circle(x + .1, y - .08, r * .42 * spread), '#ffb02e');
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + x, d = r * (.2 + (i % 3) * .2), bubble = reducedMotion ? .6 : (clock * 1.6 + i * .31) % 1;
        floorShape(circle(x + Math.cos(a) * d, y + Math.sin(a) * d, .06 + bubble * .13), '#ffe08a', '#c2410c', 1.5);
      }
      ember(x, y, 0, r * 1.8, '255,110,30', .45);
      ctx.restore();
    } else if (trap.kind === 'spike') {
      const half = r * .68, sunk = state === 'warning' || state === 'striking';
      floorShape(square(x, y, half + .1), '#17141a', ink, 2);
      floorShape(square(x, y, sunk ? half - .1 : half), sunk ? '#4a2420' : '#6a6670', sunk ? '#ff9a3a' : '#a39dab', 2);
      for (const [hx, hy] of holes(trap)) floorShape(circle(hx, hy, .09), '#120d10');
      if (state === 'warning') ember(x, y, 0, r * 1.7, '255,120,40', .25 + share * .45);
    } else if (trap.kind === 'vent') {
      floorShape(circle(x, y, r * .72), '#1b1213', '#8a7468', 3);
      const hot = state === 'warning' ? share : state === 'striking' ? 1 : state === 'resting' ? Math.max(0, .6 - since * .3) : 0;
      if (hot) ember(x, y, 0, r * 1.5, '255,110,30', hot * .75);
      ctx.strokeStyle = hot > .3 ? '#ffb04a' : '#6e5c56';
      ctx.lineWidth = Math.max(2, unit * .1);
      for (let i = -2; i <= 2; i++) {
        const dx = i * r * .26, dy = Math.sqrt(Math.max(0, (r * .7) ** 2 - dx * dx));
        ctx.beginPath();
        ctx.moveTo(sx(x + dx), sy(y - dy));
        ctx.lineTo(sx(x + dx), sy(y + dy));
        ctx.stroke();
      }
    } else if (trap.kind === 'masonry') {
      if (state === 'warning') {
        floorShape(circle(x, y, r * (.35 + share * .5)), `rgba(4,2,6,${.3 + share * .4})`);
        ctx.setLineDash([6, 7]);
        floorShape(circle(x, y, r * (1.25 - share * .25)), null, '#e8d6b0', 3);
        ctx.setLineDash([]);
      } else if (state === 'striking' || state === 'resting') {
        const fade = state === 'resting' ? clamp((trap.rest - since) / 1.5, 0, 1) : 1;
        ctx.save();
        ctx.globalAlpha = fade;
        floorShape(circle(x, y, r * .8), 'rgba(20,14,12,.45)');
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, d = r * (.15 + (i % 4) * .2), size = .14 + (i % 3) * .09;
          floorShape(square(x + Math.cos(a) * d, y + Math.sin(a) * d, size), i % 2 ? '#8d857a' : '#6c655e', ink, 1.5);
        }
        ctx.restore();
      }
    } else if (trap.kind === 'bolt') {
      // The groove it shoots along, and the stone mouth in the wall.
      const c = Math.cos(trap.angle), end = x + c * trap.reach;
      ctx.setLineDash([10, 9]);
      ctx.strokeStyle = 'rgba(40,24,20,.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx(x), sy(y));
      ctx.lineTo(sx(end), sy(y));
      ctx.stroke();
      ctx.setLineDash([]);
      floorShape(square(x, y, .45), '#4c4648', ink, 2);
      floorShape(square(x + c * .2, y, .2), state === 'warning' || state === 'striking' ? '#ffb04a' : '#150f12', ink, 1.5);
      if (state === 'warning') ember(x, y, .2, 1.1, '255,150,50', .3 + share * .6);
    } else if (trap.kind === 'pit') {
      const hot = state === 'striking';
      ctx.setLineDash([9, 8]);
      floorShape(circle(x, y, r + .28), null, hot ? '#fff0a0' : `rgba(255,150,50,${.55 + Math.sin(clock * 3) * .2})`, hot ? 6 : 3);
      ctx.setLineDash([]);
    }
  }

  // What stands up out of a trap or drops into it, drawn in depth order with the fighters.
  function trapAbove(duel, trap) {
    const { x, y, r, state } = trap;
    const since = duel.time - (trap.from ?? 0);
    if (trap.kind === 'spike' && (state === 'striking' || state === 'resting')) {
      const tall = state === 'striking' ? Math.min(1, since / .07) : Math.max(0, 1 - since / .5);
      if (tall) for (const [hx, hy] of holes(trap)) {
        shape([[hx - .11, hy, 0], [hx, hy, 1.15 * tall], [hx + .11, hy, 0]], '#d9d6de');
      }
    } else if (trap.kind === 'vent' && state === 'striking') {
      const out = clamp(1 - (since - trap.strike * .6) / (trap.strike * .4), 0, 1) * Math.min(1, since / .08);
      for (let i = 0; i < 9; i++) {
        const lift = i * .3 * out, sway = reducedMotion ? 0 : Math.sin(clock * 17 + i * 1.7) * .16;
        ember(x + sway, y, lift, r * (1 - i * .07) * 1.1, i < 3 ? '255,235,150' : i < 6 ? '255,150,40' : '230,60,20', .75 * out);
      }
    } else if (trap.kind === 'masonry' && state === 'warning') {
      // The block drops over the last third of the warning.
      const fall = clamp((since / trap.warn - .65) / .35, 0, 1);
      if (fall) stoneBlock(x, y, 7 * (1 - fall * fall), .62);
    } else if (trap.kind === 'masonry' && state === 'striking') {
      stoneBlock(x, y, 0, .62);
    } else if (trap.kind === 'bolt' && state === 'striking') {
      const c = Math.cos(trap.angle), head = trap.reach * clamp(since / (trap.strike * .6), 0, 1), tail = Math.max(0, head - 2.2);
      for (const [color, wide] of [[ink, 8], ['#f4e2b8', 4]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(sx(x + c * tail), sy(y, .9));
        ctx.lineTo(sx(x + c * head), sy(y, .9));
        ctx.stroke();
      }
      ember(x + c * head, y, .9, .6, '255,220,150', .8);
    }
  }

  function stoneBlock(x, y, z, half) {
    const d = half * .7, tall = half * 1.5;
    shape([[x - half, y + d, z], [x + half, y + d, z], [x + half, y + d, z + tall], [x - half, y + d, z + tall]], '#6f685f');
    shape([[x - half, y + d, z + tall], [x + half, y + d, z + tall], [x + half, y - d, z + tall], [x - half, y - d, z + tall]], '#a59c8e');
  }

  function trapBurst(duel, e) {
    const trap = duel.traps?.[e.trap];
    if (!trap || e.state !== 'striking') return;
    if (trap.kind === 'spike') {
      spray(e.x, e.y, .2, 18, ['#ffffff', '#d9d6de', '#8f8470'], { speed: 2.4, up: 2.5, size: .07, life: .4 });
      jolt(.12);
    } else if (trap.kind === 'masonry') {
      rings.push({ x: e.x, y: e.y, z: .05, r: .4, to: e.r + .6, age: 0, life: .4, color: '#d8c49c' });
      spray(e.x, e.y, .2, 40, ['#a59c8e', '#8f8470', '#5d5648'], { speed: 4.5, up: 3, size: .13, life: .7 });
      jolt(.35);
    } else if (trap.kind === 'vent' || trap.kind === 'pit') {
      spray(e.x, e.y, .2, 30, ['#ffb02e', '#ff6a1f', '#fff3c0'], { speed: 2.5, up: 5, gravity: 3, glowing: true, size: .09, life: .6 });
      jolt(.15);
    }
  }

  function trapWound(duel, e, who) {
    const trap = duel.traps?.[e.trap];
    if (!trap) return;
    const fire = trap.kind === 'vent' || trap.kind === 'pit' || trap.kind === 'pool';
    floater(who, e.damage ? String(e.damage) : 'WARDED', '#ffc46a', e.damage ? damageSize(e.damage) : .9, trap.name.toUpperCase());
    if (!e.damage) return;
    reactions.set(who, { time: duel.time, direction: 1 });
    who.vx += e.dirX * 4;
    who.vy += e.dirY * 4;
    if (fire) spray(who.x, who.y, 1.1, 16, ['#ffb02e', '#ff6a1f', '#ffe0a0'], { speed: 2, up: 3, gravity: -1, glowing: true, size: .07, life: .5 });
    else {
      spray(who.x, who.y, 1, 22, bloods, { dirX: e.dirX, dirY: e.dirY, speed: 3.5, up: 3, stain: true, size: .08, life: .8 });
      for (let i = 0; i < 6; i++) stain(who.x + rand(-.5, .5), who.y + rand(-.5, .5), rand(.05, .16));
    }
  }

  // A boss spell's marked floor: a hard bright edge, and a fill that grows until it goes off.
  function warningMark(w, time) {
    const t = clamp((time - w.from) / (w.at - w.from), 0, 1);
    // A trap's mark is amber, whatever set it off.
    // A burning pool is drawn as itself (trapFloor).
    if (w.lasting) return;
    const rgb = w.trap !== undefined ? '255,190,50' : spellColors[w.cast] ?? '255,70,60';
    const paint = (points, alpha, line) => {
      groundPath(points);
      ctx.fillStyle = `rgba(${rgb},${alpha})`;
      ctx.fill();
      if (!line) return;
      // Dark under light, so the edge shows on water, stone and grass alike.
      for (const [color, wide] of [['rgba(10,4,12,.8)', 6], [`rgb(${rgb})`, 3]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.stroke();
      }
    };
    if (w.cone !== undefined) {
      paint(sector(w.x, w.y, w.cone, w.reach, w.spread), .18, true);
      if (t < 1) paint(sector(w.x, w.y, w.cone, w.reach * t, w.spread), .3, false);
      return;
    }
    if (!w.angles) {
      for (const spot of w.spots ?? [w]) {
        paint(circle(spot.x, spot.y, w.r), .2, true);
        if (t < 1) paint(circle(spot.x, spot.y, w.r * t), .32, false);
      }
      return;
    }
    for (const angle of w.angles) {
      const c = Math.cos(angle), s = Math.sin(angle), at = (along, side) => [w.x + c * along - s * side, w.y + s * along + c * side];
      const lane = length => [at(.8, -w.half), at(length, -w.half), at(length, w.half), at(.8, w.half)];
      paint(lane(w.reach), .16, true);
      paint(lane(.8 + (w.reach - .8) * t), .34, false);
      // Stoke: the vents down its lane, lighting one after another.
      if (w.cast !== 'stoke') continue;
      for (let along = 1.8, k = 0; along < w.reach; along += 1.7, k++) {
        const [x, y] = at(along, 0), lit = t * w.reach > along;
        if (!onFloor(x, y)) continue;
        floorShape(circle(x, y, .55), '#1b1213', '#8a7468', 2);
        ctx.strokeStyle = lit ? '#ffb04a' : '#6e5c56';
        ctx.lineWidth = Math.max(2, unit * .08);
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(sx(x + i * .2), sy(y - .34));
          ctx.lineTo(sx(x + i * .2), sy(y + .34));
          ctx.stroke();
        }
        if (lit) ember(x, y, 0, .8, '255,120,40', .55);
      }
    }
  }

  const spellColors = { howl: '205,130,255', fire: '255,150,40', slag: '255,130,30', stoke: '255,110,30', chain: '255,190,80', light: '190,235,255', judge: '255,232,150', gaze: '140,215,255' };
  const onFloor = (x, y) => Math.hypot(x / arena.a, y / arena.b) < 1;

  // Molten iron on its way down to each marked circle, over the last part of the windup.
  function lobs(duel, items) {
    for (const w of duel.warnings ?? []) {
      if (w.cast !== 'slag' || w.lasting) continue;
      const by = duel.fighters[w.who], u = (duel.time - (w.at - .5)) / .5;
      if (u < 0 || u >= 1) continue;
      for (const spot of w.spots) {
        const x = mix(by.x, spot.x, u), y = mix(by.y, spot.y, u), z = 2.6 * (1 - u) + Math.sin(u * Math.PI) * 2.6;
        items.push({ y, draw: () => {
          for (let i = 3; i >= 0; i--) {
            const v = Math.max(0, u - i * .05);
            ember(mix(by.x, spot.x, v), mix(by.y, spot.y, v), 2.6 * (1 - v) + Math.sin(v * Math.PI) * 2.6, .6 - i * .1, '255,130,30', .9 - i * .2);
          }
          orb([x, y, z], .26, '#ff8a1e');
          orb([x - .05, y, z + .06], .12, '#fff0b0', false);
        } });
      }
    }
  }

  // Judgement's light, painted once as brightness on black so that two lights can be compared: where
  // they overlap, the stronger one counts, not the sum, and the picture never burns out to white.
  const BEAM_HIGH = 3.5, BEAM_WIDE = .75, LIGHT_RES = 24;
  let beamStamp, poolStamp, lightLayer;
  function lightStamp(w, h, strength) {
    const stamp = makeCanvas(w, h), g = stamp.getContext('2d'), image = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = strength((x + .5) / w, (y + .5) / h), at = (y * w + x) * 4;
        // Gold at the edges, nearly white only in the heart of it.
        image.data.set([255 * i, (195 + 45 * i) * i, (80 + 120 * i) * i, 255], at);
      }
    }
    g.putImageData(image, 0, 0);
    return stamp;
  }

  // Screens one stamp over every spot, `half` to each side of it, `top` above and `bottom` below.
  function shine(spots, stamp, half, top, bottom, alpha) {
    if (alpha <= 0) return;
    const at = spots.map(s => [s.x - half, s.y * K - top]);
    const x0 = Math.min(...at.map(a => a[0])), y0 = Math.min(...at.map(a => a[1]));
    const w = Math.max(...at.map(a => a[0])) - x0 + half * 2, h = Math.max(...at.map(a => a[1])) - y0 + top + bottom;
    lightLayer ??= makeCanvas(1, 1);
    // Setting the size clears it.
    lightLayer.width = Math.ceil(w * LIGHT_RES);
    lightLayer.height = Math.ceil(h * LIGHT_RES);
    const g = lightLayer.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, lightLayer.width, lightLayer.height);
    g.globalCompositeOperation = 'lighten';
    for (const [x, y] of at) g.drawImage(stamp, (x - x0) * LIGHT_RES, (y - y0) * LIGHT_RES, half * 2 * LIGHT_RES, (top + bottom) * LIGHT_RES);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;
    ctx.drawImage(lightLayer, x0 * unit, y0 * unit, lightLayer.width / LIGHT_RES * unit, lightLayer.height / LIGHT_RES * unit);
    ctx.restore();
  }

  // Judgement going off: light falls on each marked spot, behind whoever stands in it, so the fighters
  // stay in sight. A short glow stays on the flagstones.
  function judgement(duel, c, items) {
    const flash = clamp(1 - (c.age - .12) / .3, 0, 1), glowing = clamp(1 - (c.age - .12) / (c.life - .12), 0, 1);
    const half = c.r * BEAM_WIDE, foot = half * K, high = BEAM_HIGH * Z;
    // The light's round foot lies on the floor; above it, it thins out to nothing at the top.
    beamStamp ??= lightStamp(48, 128, (u, v) => {
      const height = high - v * (high + foot), across = u * 2 - 1, under = Math.min(0, height) / foot;
      // A column with soft edges and a bright heart.
      const edge = clamp((1 - Math.hypot(across, under)) / .4, 0, 1), heart = Math.max(0, 1 - (across / .35) ** 2 - under * under);
      return (.58 * edge * edge * (3 - 2 * edge) + .32 * heart) * (1 - Math.max(0, height) / high) ** .8;
    });
    poolStamp ??= lightStamp(64, 64, (u, v) => .4 * Math.max(0, 1 - (u * 2 - 1) ** 2 - (v * 2 - 1) ** 2));
    shine(c.spots, poolStamp, c.r, c.r * K, c.r * K, glowing);
    // One depth for all of them: behind each spot's middle and behind anyone standing in one.
    const caught = duel.fighters.filter(f => !f.dead && c.spots.some(s => Math.hypot(f.x - s.x, f.y - s.y) < c.r + .5));
    items.push({ y: Math.min(...c.spots.map(s => s.y - .3), ...caught.map(f => f.y - .03)), draw: () => {
      shine(c.spots, beamStamp, half, high, foot, flash);
      ctx.save();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = Math.max(1.5, unit * .06);
      ctx.globalAlpha = glowing;
      for (const spot of c.spots) {
        groundPath(circle(spot.x, spot.y, c.r));
        ctx.stroke();
      }
      ctx.restore();
    } });
  }

  // What a spell leaves to see once it has gone off.
  function drawCasts(duel, dt, items) {
    casts = casts.filter(c => (c.age += dt) < c.life);
    for (const c of casts) {
      const fade = 1 - c.age / c.life;
      if (c.kind === 'stoke') {
        for (let along = 1.2; along < c.reach; along += .85) {
          const x = c.x + Math.cos(c.angle) * along, y = c.y + Math.sin(c.angle) * along;
          if (onFloor(x, y)) items.push({ y, draw: () => {
            const up = Math.min(1, c.age / .08) * fade;
            for (let i = 0; i < 7; i++) ember(x + (reducedMotion ? 0 : Math.sin(clock * 19 + i * 2 + along) * .18), y, i * .36 * up, .95 - i * .09, i < 2 ? '255,235,150' : i < 5 ? '255,140,40' : '225,60,20', .8 * fade);
          } });
        }
      } else if (c.kind === 'judge') {
        judgement(duel, c, items);
      } else if (c.kind === 'gaze') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const k of [1, .72, .46]) {
          groundPath(sector(c.x, c.y, c.angle, c.reach * k * Math.min(1, c.age / .12 + .3), c.spread));
          ctx.fillStyle = `rgba(150,220,255,${.2 * fade})`;
          ctx.fill();
        }
        ctx.restore();
      } else if (c.kind === 'chain') {
        const by = duel.fighters[c.who], to = duel.fighters[c.target];
        // Thrown out to the end of its lane, or taut on whoever it caught.
        const end = to ? { x: to.x, y: to.y } : { x: by.x + Math.cos(c.angle) * c.reach * fade, y: by.y + Math.sin(c.angle) * c.reach * fade };
        items.push({ y: Math.max(by.y, end.y) + .01, draw: () => {
          const links = Math.max(6, Math.round(Math.hypot(end.x - by.x, end.y - by.y) * 4));
          for (let k = 0; k <= links; k++) {
            const u = k / links, x = mix(by.x, end.x, u), y = mix(by.y, end.y, u), z = mix(1.9, 1.1, u);
            orb([x, y, z], k % 2 ? .1 : .13, k % 2 ? '#c9c2cc' : '#7a7280');
          }
          ember(end.x, end.y, 1.1, .7, '255,150,50', .8);
        } });
      }
    }
  }

  // Held by the Cold Gaze: a ring of frost and shards round the feet.
  function rootMark(duel, f) {
    if (f.dead || !(f.rootUntil > duel.time)) return;
    ember(f.x, f.y, .1, 1.2, '150,215,255', .6);
    floorShape(circle(f.x, f.y, .8), 'rgba(170,225,255,.22)', '#cfefff', 2);
    for (let i = 0; i < 7; i++) {
      const a = i * .9 + .3, x = f.x + Math.cos(a) * .62, y = f.y + Math.sin(a) * .5;
      shape([[x - .12, y, 0], [x + Math.cos(a) * .1, y, .5 + (i % 3) * .16], [x + .12, y, 0]], '#d8f2ff');
    }
  }

  // Over a scared fighter's head.
  function fearMark(duel, f) {
    if (f.dead || !(f.fearUntil > duel.time)) return;
    // Over the fighter's bar where there is one, so the two don't cross.
    const bar = bars.get(f.index);
    const x = sx(f.x), y = Math.min(sy(f.y, headroom(f)), bar ? bar.y : Infinity) - unit * .2 + (reducedMotion ? 0 : Math.sin(clock * 22) * unit * .05);
    ctx.save();
    ctx.font = `900 ${Math.max(18, unit * .75)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.strokeText('!!', x, y);
    ctx.fillStyle = '#e9dcff';
    ctx.fillText('!!', x, y);
    ctx.restore();
  }

  // ---- Shadows ----
  // Where each theme's light throws a shadow: the way it falls on the floor (radians, 0 is to the
  // right, a quarter turn is toward the camera), its length against the body's height, and its darkness.
  // The key light of the sprites comes from the upper left, so every shadow falls to the right.
  const sunlight = {
    temple: { angle: .7, length: .82, strength: .54 }, // cold shafts through the broken roof
    forge: { angle: .9, length: .9, strength: .58 }, // the glow along the far side, low and hard
    garden: { angle: .55, length: 1.05, strength: .36 } // a late sun: long and soft
  };

  // How high a leaping body is, from 0 on the floor to 1 at the top of its arc.
  const leapAir = f => f.leap ? Math.sin(Math.PI * clamp((f.action.t - f.action.windup + f.action.cast.air) / f.action.cast.air, 0, 1)) : 0;

  // A quarter-size, softened dark copy of each sprite. It goes when its sprite leaves the cache.
  const castArt = new WeakMap();
  let halved;
  function castCopy(sprite) {
    let copy = castArt.get(sprite);
    if (copy) return copy;
    const { width: wide, height: tall } = sprite.image;
    // Halved first, so shrinking to a quarter doesn't skip pixels.
    halved ||= makeCanvas(1, 1);
    halved.width = Math.ceil(wide / 2);
    halved.height = Math.ceil(tall / 2);
    halved.getContext('2d').drawImage(sprite.image, 0, 0, halved.width, halved.height);
    // Four copies a pixel apart, a quarter strength each, soften the edge. One pixel of margin all round.
    const w = Math.ceil(wide / 4), h = Math.ceil(tall / 4);
    copy = makeCanvas(w + 2, h + 2);
    const g = copy.getContext('2d');
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = .25;
    for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) g.drawImage(halved, x, y, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#02060c';
    g.fillRect(0, 0, copy.width, copy.height);
    castArt.set(sprite, copy);
    return copy;
  }

  // The fighter's own silhouette laid over the floor, away from the light.
  function castShadow(f, sprite) {
    const light = sunlight[look()] || sunlight.temple;
    const dx = Math.cos(light.angle) * light.length, dy = Math.sin(light.angle) * light.length;
    const copy = castCopy(sprite);
    const px = sprite.w / (copy.width - 2), py = sprite.h / (copy.height - 2);
    // c and d say where a point one unit up the picture lands: a standing body shears down and away, a
    // lying one is only nudged off itself. x and y move the whole shadow, in arena units.
    const lay = (alpha, c, d, x, y) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx(f.x + x), sy(f.y + y));
      ctx.transform(1, 0, c, d, 0, 0);
      ctx.drawImage(copy, (sprite.x - px) * unit, (sprite.y - py) * unit, (sprite.w + 2 * px) * unit, (sprite.h + 2 * py) * unit);
      ctx.restore();
    };
    const fall = fallen.get(f.index);
    const down = fall ? ease(Math.min(1, fall.age / fallTime(f))) : 0;
    // A leaper's shadow slides away from the light as it rises, and pales. It slides less than the
    // height would give, to stay near enough to read as the leaper's own.
    const air = leapAir(f), lift = air * 2.6 / Z * .6;
    if (down < 1) lay(light.strength * (1 - .35 * air) * (1 - down), -dx / Z, -dy * K / Z, dx * lift, dy * lift);
    if (down > 0) lay(light.strength * down, 0, 1, dx * .3, dy * .3);
  }

  // Every shadow goes down before any body, and before the floor's warnings, so it lies on neither.
  // A creature climbing out of the floor has none until it stands.
  function castShadows(duel, poseOf, rigs, fighterSprite) {
    ctx.save();
    ellipsePath(ctx, 0, 0, sx(arena.a + .63), sy(arena.b + .63));
    ctx.clip();
    for (const f of duel.fighters) {
      if (emerged(duel, f) >= 1) castShadow(f, portrayal(duel, f, poseOf(f), rigs?.[f.index], fighterSprite));
    }
    ctx.restore();
  }

  // The dark right under the feet: a soft oval, painted once.
  let contactArt;
  function contactStamp() {
    if (contactArt) return contactArt;
    contactArt = makeCanvas(64, 64);
    const g = contactArt.getContext('2d');
    const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, 'rgba(0,9,15,.6)');
    soft.addColorStop(.55, 'rgba(0,9,15,.42)');
    soft.addColorStop(1, 'rgba(0,9,15,0)');
    g.fillStyle = soft;
    g.fillRect(0, 0, 64, 64);
    return contactArt;
  }

  function footing(f, duel) {
    const rgb = looks[f.team].glow;
    const size = f.size ?? 1;
    // A falling body takes its shadow with it: the oval slides from the feet to the middle of the
    // body and stretches along the fall. A creature folds where it stood, so its shadow barely moves.
    const fall = fallen.get(f.index);
    const down = fall ? ease(Math.min(1, fall.age / fallTime(f))) : 0;
    const [out, long, wide] = f.kit.monster ? [.3, 1.2, .8] : [1.1, 1.6, .6];
    // Smaller and fainter under a leaper.
    const air = leapAir(f), near = 1 - .35 * air;
    ctx.save();
    ctx.translate(sx(f.x + (fall?.x ?? 0) * out * down * size), sy(f.y + (fall?.y ?? 0) * out * down * size));
    // Turned on the floor first, then foreshortened with it.
    ctx.scale(1, K);
    if (fall) ctx.rotate(Math.atan2(fall.y, fall.x));
    const rx = unit * mix(.6, long, down) * size * near, ry = unit * mix(.6, wide, down) * size * near;
    ctx.globalAlpha = 1 - .4 * air;
    if (emerged(duel, f) >= 1) ctx.drawImage(contactStamp(), -rx, -ry, rx * 2, ry * 2);
    ctx.restore();
    if (f.dead) return;
    // Creatures wear no team ring: only the champion does, so they stand out in a crowd.
    if (f.kit.monster) {
      const up = emerged(duel, f);
      if (up >= 1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(sx(f.x), sy(f.y), unit * 1.5 * size, '150,255,210', .7 * (1 - up));
      ctx.strokeStyle = '#a9ffdc';
      ctx.lineWidth = Math.max(2, unit * .09);
      for (const r of [.9, .9 * (1 - up)]) {
        ctx.beginPath();
        ctx.ellipse(sx(f.x), sy(f.y), unit * r * size, unit * r * size * K, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.strokeStyle = `rgba(${rgb},.95)`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(sx(f.x), sy(f.y), unit * .7, unit * .7 * K, 0, 0, Math.PI * 2);
    ctx.stroke();
    // The wedge shows which way the fighter faces.
    paintWedge(f, rgb);
  }

  function paintWedge(f, rgb) {
    const at = (angle, r) => [f.x + Math.cos(angle) * r, f.y + Math.sin(angle) * r];
    groundPath([at(f.facing, 1.05), at(f.facing + .3, .72), at(f.facing - .3, .72)]);
    ctx.fillStyle = `rgba(${rgb},.95)`;
    ctx.fill();
  }

  // ---- Effects ----

  function spray(x, y, z, count, colors, { dirX = 0, dirY = 0, speed = 3, up = 2.5, gravity = 8, size = .06, life = .5, glowing = false, stain = false } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), v = rand(.2, 1) * speed;
      particles.push({
        x, y, z, vx: Math.cos(a) * v * .6 + dirX * v, vy: Math.sin(a) * v * .6 + dirY * v, vz: rand(.2, 1) * up,
        gravity, size: size * rand(.6, 1.5), life: life * rand(.6, 1.3), age: 0,
        color: colors[Math.floor(Math.random() * colors.length)], glowing, stain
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
    decalCtx.save();
    decalCtx.translate(x, y * K);
    decalCtx.scale(1, K);
    decalCtx.rotate(angle);
    paint(decalCtx);
    decalCtx.restore();
  }

  // A patch of blood. With a stretch above 1 it is drawn out along `dir` from where it landed, and a
  // long one throws a smaller drop ahead.
  function stain(x, y, r, alpha = .75, dir = 0, stretch = 1) {
    if (!decalCtx) return;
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
    if (!decalCtx) return;
    splats ||= makeSplats();
    onLayer(x, y, dir, g => {
      if (Math.random() < .5) g.scale(1, -1);
      g.globalAlpha = alpha;
      g.drawImage(splats[Math.floor(Math.random() * splats.length)], -long * .23, -long * .25, long, long * .5);
    });
    for (let d = 0; d <= long * .5; d += .4) soak(x + Math.cos(dir) * d, y + Math.sin(dir) * d, .35);
  }

  // Bodies dragging through blood: who is rolling or dashing out of it, and where each fighter was
  // last hit from, in case that blow slams them into a wall.
  let smears = [], dried = 0;
  const shoved = new Map();

  // Three thin streaks from one floor point to the next, fading with the distance already covered.
  function drag(from, to, covered, reach) {
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
    if (!decalCtx || length < .01) return;
    const px = -dy / length, py = dx / length, pieces = Math.ceil(length / .25);
    decalCtx.save();
    decalCtx.scale(1, K);
    for (let i = 0; i < pieces; i++) {
      const fade = 1 - (covered + length * i / pieces) / reach;
      if (fade <= 0) break;
      for (const [off, wide, strength] of [[0, .26, .65], [-.23, .08, .55], [.2, .06, .5]]) {
        decalCtx.strokeStyle = `rgba(98,8,26,${strength * fade})`;
        decalCtx.lineWidth = wide * (.5 + fade * .5);
        decalCtx.beginPath();
        decalCtx.moveTo(from.x + dx * i / pieces + px * off, from.y + dy * i / pieces + py * off);
        decalCtx.lineTo(from.x + dx * (i + 1) / pieces + px * off, from.y + dy * (i + 1) / pieces + py * off);
        decalCtx.stroke();
      }
    }
    decalCtx.restore();
  }

  function updateSmears(duel) {
    for (const s of smears) {
      const f = duel.fighters[s.who], to = { x: f.x, y: f.y };
      drag(s.at, to, s.covered, s.reach);
      s.covered += Math.hypot(to.x - s.at.x, to.y - s.at.y);
      s.at = to;
    }
    smears = smears.filter(s => duel.time < s.until);
  }

  // Old blood darkens: every 6 s of bout time the whole layer takes a thin coat of dark brown.
  function dryBlood(duel) {
    const age = Math.floor(duel.time / 6);
    if (age > dried && decalCtx) {
      decalCtx.save();
      decalCtx.globalCompositeOperation = 'source-atop';
      decalCtx.fillStyle = 'rgba(34,14,8,.14)';
      decalCtx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      decalCtx.restore();
    }
    dried = age;
  }

  // Floating text. size is relative to a normal callout; big ones live a little longer. Text on the
  // same fighter a moment apart stacks upward instead of printing over the last one.
  function floater(who, text, color, size = 1, tag = '') {
    // A pack repeats the same words blow after blow; said once, they stay readable.
    if (inPack && !/^[+\d]/.test(text)) {
      const same = floaters.find(f => f.who === who.index && f.text === text && f.age < 1);
      if (same) { same.age = Math.min(same.age, .12); return; }
    }
    floaters.push({ x: who.x, y: who.y, who: who.index, high: headroom(who), text, tag, color, size, age: 0, life: .85 + Math.min(.45, size * .15) });
  }

  // In a pack the numbers would bury the fight: blows on one target within 0.2 s share a number, and a
  // weak blow's is small.
  function packNumber(who, e, color, tag) {
    const last = floaters.findLast(f => f.who === who.index && f.sum && f.age < .2);
    const sum = e.damage + (last?.sum ?? 0);
    const size = damageSize(sum, e.critical) * (sum < who.maxHP * .06 ? .65 : 1);
    if (!last) {
      floater(who, String(sum), color, size, tag);
      floaters.at(-1).sum = sum;
      return;
    }
    Object.assign(last, { sum, text: String(sum), size: Math.max(size, last.size), age: 0, tag: tag || last.tag, color: e.glance ? last.color : color });
  }

  // A hit number grows with the damage: a 3 is a small tick, a 60 critical fills the air.
  const damageSize = (damage, critical) => clamp(.42 + damage / 26, .5, 2.5) * (critical ? 1.2 : 1);

  const jolt = amount => { if (!reducedMotion) shake = Math.max(shake, amount); };

  const thrills = { hit: .12, block: .08, stagger: .3, wallslam: .4, shieldbreak: .35, freeze: .25, death: 1.6 };

  // Weapons whose blows crush: they land on a flat face, a knob or a shaft.
  const crushers = new Set(['mace', 'maul', 'hammer', 'flail', 'sling', 'staff', 'fists', 'forge-hammer', 'crook']);

  // What kind of blow a 'hit' event landed: 'cut', 'point', 'blunt' or 'magic'.
  function blowKind(e, duel) {
    if (e.style === 'magic') return 'magic';
    if (e.kick) return 'blunt';
    const f = duel.fighters[e.by];
    // A shot can land long after its shooter has moved on to something else.
    if (e.style === 'ranged') return f.weapon === 'sling' ? 'blunt' : 'point';
    const a = f.action;
    // A boss's leap and chain are casts.
    if (a?.kind === 'bash' || a?.kind === 'cast') return 'blunt';
    const key = a?.weapon || f.weapon;
    // The war hammer's Spike is the one point on a crushing weapon.
    if (a?.alt && weapons[key].alt.pierce) return 'point';
    if (crushers.has(key)) return 'blunt';
    return a?.clip === 'disengage' || (a?.shape || weapons[key].shape) === 'thrust' ? 'point' : 'cut';
  }

  // The mark a cut, point or blunt blow leaves where it lands. It stays small, so the wound shows.
  function blowMark(kind, e, who, team) {
    const size = (e.heavy || e.critical ? 1.4 : 1) * (e.glance ? .65 : 1);
    const rgb = e.glance ? '150,162,170' : looks[team].glow;
    impacts.push({
      kind, x: who.x, y: who.y, z: 1.2, dirX: e.dirX, dirY: e.dirY, size, rgb, glance: e.glance,
      tilt: rand(.3, .6) * (Math.random() < .5 ? -1 : 1), age: 0, life: kind === 'blunt' ? .13 : .22
    });
    if (kind !== 'blunt') return;
    // Dust kicked up all round the feet, thrown along the blow.
    for (let i = e.glance ? 6 : Math.round(16 * size); i > 0; i--) {
      spray(who.x + rand(-.45, .45), who.y + rand(-.3, .3), .08, 1, ['#8f8470', '#b7ab93', '#d8c49c'],
        { dirX: e.dirX, dirY: e.dirY, speed: 3, up: 1.1, gravity: 3.5, size: .085, life: .45 });
    }
  }

  function onEvent(e, duel) {
    inPack = isPack(duel);
    const who = duel.fighters[e.who];
    const thrill = (thrills[e.type] || 0) + (e.type === 'hit' && (e.heavy || e.critical) || e.perfect ? .3 : 0);
    // Small blows alone never stack into a full cheer; only a death holds it.
    excitement = e.type === 'death' ? thrill : Math.min(.9, excitement + thrill);
    if (e.type === 'hit') {
      // Quantize the incoming impulse in local space to keep the sprite cache bounded.
      const angle = Math.atan2(e.dirY, e.dirX) - who.facing;
      const sector = (Math.round(angle * 4 / Math.PI) + 8) % 8;
      reactions.set(who, { time: duel.time, direction: 1 + sector + (e.heavy || e.kick ? 8 : 0) });
      // A glance (a rated blow that missed its roll) reads grey and draws little blood.
      const rgb = e.color || (e.critical ? '#ffd23f' : e.glance ? '#b8c4c8' : '#fff4e6');
      struck.set(e.by, e.who);
      if (e.damage) {
        const tag = e.rear ? 'BACKSTAB' : e.critical ? 'CRITICAL' : e.glance ? 'GLANCE' : e.warded ? e.warded + ' WARDED' : '';
        if (inPack) packNumber(who, e, rgb, tag);
        else floater(who, String(e.damage), rgb, damageSize(e.damage, e.critical), tag);
      } else floater(who, 'ABSORBED', who.wardColor || '#fff', .9);
      shoved.set(e.who, { x: who.x, y: who.y });
      if (e.style !== 'magic' && e.damage) {
        spray(who.x, who.y, 1.2, Math.min(40, (e.glance ? 3 : 8) + e.damage), bloods, { dirX: e.dirX, dirY: e.dirY, speed: e.heavy ? 5.5 : 3.5, stain: true, size: .075, life: .8 });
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
        rings.push({ x: who.x, y: who.y, z: 1.15, r: .2, to: e.heavy || e.critical ? 1.4 : .85, age: 0, life: .2, color: rgb });
        impacts.push({ x: who.x, y: who.y, z: 1.2, size: e.heavy || e.critical ? 2.1 : 1.3, turn: rand(0, 6.3), age: 0, life: .17, rgb: looks[team].glow });
      } else blowMark(kind, e, who, team);
      jolt(e.heavy ? .22 : e.critical ? .16 : .07);
    } else if (e.type === 'block') {
      spray(e.x, e.y, 1.15, e.perfect ? 30 : 14, ['#ffe9a8', '#ffb63f', '#fff'], { dirX: -e.dirX, dirY: -e.dirY, speed: 4, glowing: true, size: .05, life: .3 });
      impacts.push({ x: e.x, y: e.y, z: 1.2, size: e.perfect ? 2.4 : 1.3, turn: rand(0, 6.3), age: 0, life: .2, rgb: '255,190,80' });
      floater(who, e.perfect ? 'PERFECT' : 'BLOCK', e.perfect ? '#fff0a0' : '#ffd79a', e.perfect ? 1.15 : .7);
      rings.push({ x: e.x, y: e.y, z: 1.15, r: .15, to: e.perfect ? 1.5 : .8, age: 0, life: .22, color: '#ffe2a0' });
      // The shield face snaps toward the blow: a bright rim across it.
      impacts.push({ kind: 'shield', x: e.x, y: e.y, z: 1.15, dirX: e.dirX, dirY: e.dirY, size: e.perfect ? 1.25 : .95, age: 0, life: e.perfect ? .28 : .2, rgb: e.perfect ? '255,240,170' : '255,214,150' });
      braced.set(e.who, duel.time);
      jolt(e.perfect ? .14 : .05);
    } else if (e.type === 'boon') {
      // The side's blessing for this bout, named over the fighter as the bell rings.
      floater(who, e.name.toUpperCase(), e.color, .8, 'BOON');
      rings.push({ x: who.x, y: who.y, z: .05, r: .3, to: 1.6, age: 0, life: .6, color: e.color });
      spray(who.x, who.y, .3, 24, [e.color, '#ffffff'], { speed: 1.2, up: 3, gravity: -.6, glowing: true, size: .06, life: .9 });
    } else if (e.type === 'spawn') {
      risen.delete(e.who);
      rings.push({ x: e.x, y: e.y, z: .05, r: 1.5, to: .4, age: 0, life: .35, color: '#a9ffdc' });
      spray(e.x, e.y, .05, 16, ['#8f8470', '#b7ab93', '#5d5648'], { speed: 1.6, up: 1.2, gravity: 2, size: .12, life: .6 });
    } else if (e.type === 'phase') {
      const boss = isBoss(who), color = bossColors[who.kit.monster];
      floater(who, e.name.toUpperCase(), boss ? '#ff8a7a' : '#ffd75e', boss ? 1.7 : .9);
      rings.push({ x: who.x, y: who.y, z: .05, r: .4, to: boss ? 4 : 1.6, age: 0, life: .5, color: boss ? color : '#ffd75e' });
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
      const chain = casts.findLast(c => c.kind === 'chain' && c.who === e.by);
      if (chain) Object.assign(chain, { target: e.who, age: 0, life: .45 });
      floater(who, 'DRAGGED', '#ffd27a', 1);
      spray(who.x, who.y, .2, 18, ['#8f8470', '#b7ab93', '#ffb04a'], { speed: 2.5, up: 2, size: .1, life: .5 });
      jolt(.2);
    } else if (e.type === 'vanish') {
      for (const [x, y] of [[e.fromX, e.fromY], [e.x, e.y]]) {
        rings.push({ x, y, z: .05, r: 1.8, to: .3, age: 0, life: .35, color: '#ffe8a0' });
        spray(x, y, 1.6, 30, ['#ffe8a0', '#cfefff', '#ffffff'], { speed: 2.6, up: 2.4, gravity: -.5, glowing: true, size: .08, life: .6 });
      }
      floater(who, 'BLINK', '#ffe8a0', .9);
    } else if (e.type === 'burst') {
      if (e.cast === 'howl') howl(who, e.r);
      else if (e.cast === 'slag') {
        for (const spot of e.spots) spray(spot.x, spot.y, .2, 34, ['#ffb02e', '#ff6a1f', '#fff3c0', '#7a2408'], { speed: 4, up: 3.5, size: .11, life: .6, glowing: true });
        jolt(.3);
      } else if (e.cast === 'stoke') {
        casts.push({ kind: 'stoke', x: e.x, y: e.y, angle: e.angles[0], reach: e.reach, age: 0, life: .65 });
        jolt(.45);
      } else if (e.cast === 'chain') {
        casts.push({ kind: 'chain', who: e.who, angle: e.angles[0], reach: e.reach, age: 0, life: .3 });
      } else if (e.cast === 'judge') {
        casts.push({ kind: 'judge', spots: e.spots, r: e.r, age: 0, life: .9 });
        for (const spot of e.spots) spray(spot.x, spot.y, .2, 8, ['#ffe8a0', '#ffd66b'], { speed: 3, up: 4, gravity: 2, glowing: true, size: .05, life: .5 });
        jolt(.35);
      } else if (e.cast === 'gaze') {
        casts.push({ kind: 'gaze', x: e.x, y: e.y, angle: e.cone, spread: e.spread, reach: e.reach, age: 0, life: .5 });
      } else if (e.cast === 'light') {
        spray(who.x, who.y, 2.6, 22, ['#cfefff', '#ffffff', '#ffe8a0'], { speed: 2.5, gravity: 1, glowing: true, size: .08, life: .45 });
      } else if (e.cast === 'fire') {
        spray(who.x, who.y, 1.6, 26, ['#ffb02e', '#ff6a1f', '#fff3c0'], { speed: 3, gravity: 2, glowing: true, size: .08, life: .4 });
        jolt(.2);
      } else {
        rings.push({ x: e.x, y: e.y, z: .05, r: .4, to: e.r + .3, age: 0, life: .4, color: '#ff8a7a' });
        spray(e.x, e.y, .1, 40, ['#8f8470', '#b7ab93', '#5d5648', '#ff7a4a'], { speed: 5, up: 3.5, size: .12, life: .7 });
        jolt(.45);
      }
    } else if (e.type === 'parry') {
      // Steel on steel: a white-hot cross of sparks where the blades meet.
      spray(e.x, e.y, 1.25, 24, ['#ffffff', '#e8f4ff', '#ffe7a6'], { speed: 5.5, gravity: 6, glowing: true, size: .04, life: .32 });
      impacts.push({ kind: 'cross', x: e.x, y: e.y, z: 1.25, dirX: e.dirX, dirY: e.dirY, size: 1.1, age: 0, life: .2, rgb: '235,245,255' });
      floater(who, 'PARRY', '#e8f4ff', .95);
      braced.set(e.who, duel.time);
      jolt(.08);
    } else if (e.type === 'swing') {
      // A thrust's streak stops where its point meets the nearest rival's body.
      let reach = e.reach;
      if (e.shape === 'thrust') for (const o of duel.fighters) if (o.team !== who.team && !o.dead) reach = Math.min(reach, Math.max(.4, Math.hypot(o.x - who.x, o.y - who.y) - .4));
      // A cut's trail follows the blade itself. A shield bash swings no blade.
      const path = who.action?.kind === 'bash' ? null : Sprites.cutPath(specOf(duel, who), e.angle, e.shape);
      trails.push({ x: who.x, y: who.y, who: e.who, team: who.team, shape: e.shape, angle: e.angle, reach, spread: e.spread, radius: e.radius, heavy: e.heavy, path, age: 0, life: e.shape === 'spin' ? .4 : e.heavy ? .34 : .24 });
      if (e.shape === 'spin') rings.push({ x: who.x, y: who.y, z: .9, r: .5, to: e.reach + .3, age: 0, life: .32, color: looks[who.team].trim });
      if (e.shape === 'slam') {
        const x = who.x + Math.cos(e.angle) * e.reach, y = who.y + Math.sin(e.angle) * e.reach;
        spray(x, y, .1, 34, ['#6fb3a3', '#9fd6c4', '#3d7a72'], { speed: 4.5, up: 3, size: .09 });
        rings.push({ x, y, z: 0, r: .3, to: e.radius * 1.15, age: 0, life: .4, color: '#d8fff0' });
        jolt(.25);
      }
      if (e.shape === 'nova') rings.push({ x: who.x, y: who.y, z: .5, r: .4, to: e.reach, age: 0, life: .35, color: '#d7c2ff' });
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
      rings.push({ x: who.x, y: who.y, z: .05, r: .3, to: 1.5, age: 0, life: .28, color: looks[who.team].trim });
    } else if (e.type === 'dash' || e.type === 'roll') {
      const swift = !!who.blessings?.swift;
      if (spilled.has(cell(e.from.x, e.from.y))) {
        smears.push({ who: e.who, at: e.from, until: duel.time + moves[e.type].time, covered: 0, reach: moves[e.type].distance + .6 });
      }
      ghosts.push({ who: e.who, left: moves[e.type].time, roll: e.type === 'roll', swift, next: 0, shots: [] });
      if (swift) {
        rings.push({ x: e.from.x, y: e.from.y, z: .05, r: .2, to: 1.5, age: 0, life: .4, color: '#a8e8d8' });
        spray(e.from.x, e.from.y, .9, 22, ['#a8e8d8', '#ffffff'], { dirX: Math.cos(e.angle), dirY: Math.sin(e.angle), speed: 6, up: .4, gravity: 0, glowing: true, size: .06, life: .4 });
      }
      spray(e.from.x, e.from.y, .15, 12, e.type === 'roll' ? ['#d29e68', '#ffdda3'] : ['#a8e8d8', '#e9fff8'], { dirX: -Math.cos(e.angle), dirY: -Math.sin(e.angle), speed: 2, up: .8, gravity: 1, size: .1, life: .35 });
    } else if (e.type === 'blink') {
      for (const p of [e.from, e.to]) {
        spray(p.x, p.y, .9, 26, ['#cdb4ff', '#8fe9ff', '#fff'], { speed: 2.6, up: 2, gravity: -1, glowing: true, size: .07, life: .45 });
        rings.push({ x: p.x, y: p.y, z: .05, r: 1.1, to: .15, age: 0, life: .32, color: '#c9b4ff' });
      }
      trails.push({ shape: 'streak', from: e.from, to: e.to, age: 0, life: .28 });
    } else if (e.type === 'support') {
      floater(who, e.text, e.color, 1, e.name.toUpperCase());
      spray(who.x, who.y, .4, 26, [e.color, '#fff'], { speed: 1.2, up: 3.4, gravity: -.5, glowing: true, size: .06, life: .8 });
      rings.push({ x: who.x, y: who.y, z: .05, r: .2, to: 1.3, age: 0, life: .45, color: e.color });
    } else if (e.type === 'heal') {
      // A heal from a weapon's signature carries its name as the tag (Reap).
      const leech = who.blessings?.leech && e.name === who.blessings.leech.name;
      floater(who, '+' + e.amount, leech ? '#ff8a98' : '#c2f5a1', damageSize(e.amount) * (inPack ? .65 : .9), e.name ? e.name.toUpperCase() : '');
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
      fallen.set(e.who, { x: e.dirX, y: e.dirY, age: 0, bleeds: e.style !== 'magic' });
      if (duel.winner !== null && !finisher) {
        // A little toward the killer and no more: the body falls the other way and needs the room,
        // and halfway to a distant caster is bare sand.
        const by = duel.fighters[e.by] ?? who, part = Math.min(.5, .5 / (Math.hypot(by.x - who.x, by.y - who.y) || 1));
        // Held as an offset from the fallen, whose body the blow still slides along the sand.
        finisher = { who, dx: (by.x - who.x) * part, dy: (by.y - who.y) * part, age: 0 };
      }
      if (e.style !== 'magic') {
        spray(who.x, who.y, 1.2, e.heavy ? 90 : 55, bloods, { dirX: e.dirX, dirY: e.dirY, speed: e.heavy ? 7 : 4.5, up: 3.5, stain: true, size: .09, life: 1.1 });
        splat(who.x + e.dirX * .6, who.y + e.dirY * .6, Math.atan2(e.dirY, e.dirX), e.heavy ? 3.8 : 3);
      }
      if (isBoss(who)) {
        for (let i = 0; i < 4; i++) rings.push({ x: who.x, y: who.y, z: .05, r: .4, to: 3 + i, age: -i * .3, life: .7, color: i % 2 ? '#ff6a5a' : '#c88aff' });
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
    if (e.kind !== 'reap' && (sigCalled.get(callKey) ?? -9) < clock - 2.6) {
      sigCalled.set(callKey, clock);
      floater(target, e.name.toUpperCase(), color, .7);
    }
    const x = e.x, y = e.y;
    switch (e.kind) {
      case 'bleed':
        spray(x, y, 1.1, 26, bloods, { speed: 3.2, up: 2.4, stain: true, size: .08, life: .7 });
        break;
      case 'burn':
        spray(x, y, 1, 22, [color, '#fff2c0', '#ff4a10'], { speed: 2.2, up: 3.2, gravity: -1.2, glowing: true, size: .07, life: .6 });
        rings.push({ x, y, z: .9, r: .2, to: 1.1, age: 0, life: .25, color });
        break;
      case 'undertow':
        spray(x, y, .2, 30, ['#6fd6c8', '#bff4ea', '#2f7f86'], { dirX: -e.dirX, dirY: -e.dirY, speed: 3.5, up: 1.6, size: .08, life: .55 });
        rings.push({ x, y, z: .05, r: 1.2, to: .2, age: 0, life: .4, color });
        marks.set(target.index + ':undertow', e.until);
        break;
      case 'chill':
        spray(x, y, 1.1, 16, ['#e8f8ff', '#bfe9ff', '#ffffff'], { speed: 1.6, up: 1.2, gravity: 1.5, glowing: true, size: .05, life: .7 });
        break;
      case 'smoke':
        spray(x, y, 1.9, 20, ['#8d8579', '#b9b0a4', '#6d665e'], { speed: .9, up: .6, gravity: -.6, size: .16, life: 1.1 });
        marks.set(target.index + ':smoke', e.until);
        break;
      case 'reap': {
        // Red wisps run from the wound back into the reaper.
        const [dx, dy] = [by.x - e.fromX, by.y - e.fromY], d = Math.hypot(dx, dy) || 1;
        spray(e.fromX, e.fromY, 1.2, 18, ['#ff5a6e', '#ffb0b8', '#c71f35'], { dirX: dx / d, dirY: dy / d, speed: 4.2, up: 1, gravity: -.4, glowing: true, size: .06, life: .45 });
        rings.push({ x: by.x, y: by.y, z: .05, r: .2, to: 1, age: 0, life: .35, color });
        break;
      }
      case 'behead':
        spray(x, y, 1.6, 30, bloods, { speed: 4.5, up: 3, stain: true, size: .09, life: .8 });
        rings.push({ x, y, z: 1.6, r: .2, to: 1.3, age: 0, life: .22, color });
        jolt(.18);
        break;
      case 'whistle':
        rings.push({ x, y, z: 1.3, r: .1, to: 1.6, age: 0, life: .3, color });
        rings.push({ x, y, z: 1.3, r: .1, to: .9, age: 0, life: .2, color });
        break;
      case 'clearSight':
        rings.push({ x, y, z: 1.15, r: .7, to: .15, age: 0, life: .22, color });
        break;
      case 'rattle':
        spray(x, y, 1.2, 6 + 2 * e.stack, ['#efe6cf', '#cfc2a2', '#fff'], { speed: 2.4, up: 1.6, size: .05, life: .4 });
        floater(target, '×' + (e.stack + 1), color, .55);
        break;
      case 'cadence':
        for (let i = 0; i < e.beat; i++) rings.push({ x, y, z: .05, r: .2 + i * .25, to: 1.1 + i * .35, age: -i * .06, life: .3, color });
        jolt(.12);
        break;
      case 'standard':
        spray(x, y, 1.3, 20, ['#ffcf5a', '#fff1b8', '#c98a2a'], { dirX: e.dirX, dirY: e.dirY, speed: 4, up: 1.4, glowing: true, size: .06, life: .4 });
        rings.push({ x, y, z: 1.2, r: .2, to: 1.2, age: 0, life: .2, color });
        break;
      case 'arc':
        trails.push({ shape: 'bolt', from: { x: e.fromX, y: e.fromY }, to: { x, y }, color, seed: Math.random() * 1000, age: 0, life: .5 });
        rings.push({ x, y, z: .05, r: .2, to: 1.6, age: 0, life: .35, color });
        impacts.push({ x, y, z: 1.1, size: 2.4, turn: rand(0, 6.3), age: 0, life: .25, rgb: hexRgb(color) });
        spray(x, y, 1.2, 16, [color, '#ffffff'], { speed: 3, up: 2, gravity: 2, glowing: true, size: .05, life: .3 });
        jolt(.1);
        break;
      case 'toll':
        rings.push({ x, y, z: .05, r: .9, to: .5, age: 0, life: .3, color });
        marks.set(target.index + ':toll', e.until);
        break;
    }
  }

  // The boss's howl: rings that show how far it throws you back. The other bosses roar in their own colors.
  function howl(who, reach, color = '#c88aff') {
    for (let i = 0; i < 3; i++) rings.push({ x: who.x, y: who.y, z: .05, r: .6, to: reach + .3, age: -i * .09, life: .5, color: i === 1 ? '#ffffff' : color });
    spray(who.x, who.y, .2, 30, [color, '#e6d0ff'], { speed: 6, up: .8, gravity: 1, glowing: true, size: .08, life: .45 });
    jolt(.3);
  }

  // Blood Thirst pulls red wisps from the wound back into the one who dealt it.
  function drain(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    for (let i = 0; i < 14; i++) {
      const life = rand(.25, .4);
      particles.push({ x: from.x, y: from.y, z: rand(.8, 1.5), vx: dx / life * 1.3 + rand(-1.5, 1.5), vy: dy / life * 1.3 + rand(-1.5, 1.5), vz: rand(-.5, 1.5),
        gravity: 0, size: rand(.05, .1), life, age: 0, color: i % 3 ? '#ff5a6e' : '#ffd0d6', glowing: true });
    }
    rings.push({ x: to.x, y: to.y, z: .05, r: 1.1, to: .2, age: 0, life: .3, color: '#ff5a6e' });
  }

  // Ash Ward: a shell of pale plates, apart from a spell's round ward.
  function ashWard(f) {
    ctx.save();
    ctx.strokeStyle = f.wardColor;
    ctx.fillStyle = f.wardColor;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, unit * .05);
    const size = f.size ?? 1;
    for (let i = 0; i < 6; i++) {
      const a = clock * 1.4 + i * Math.PI / 3;
      const x = sx(f.x + Math.cos(a) * .85 * size), y = sy(f.y + Math.sin(a) * .85 * size, 1.1 * size), r = unit * .24 * size;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(k * Math.PI / 3) * r * .7, y + Math.sin(k * Math.PI / 3) * r);
      ctx.closePath();
      ctx.globalAlpha = .28;
      ctx.fill();
      ctx.globalAlpha = .9;
      ctx.stroke();
    }
    ctx.restore();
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
          rings.push({ x: f.x, y: f.y, z: .05, r: .3, to: 2, age: 0, life: .45, color: held.fury.color });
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
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(sx(f.x), sy(f.y, 1), unit * (1.7 + Math.sin(clock * 9) * .15), '255,60,40', .6);
    ctx.restore();
  }

  // The Gate Hound drags three chains until it breaks them.
  function drawChains(f, dt) {
    let ends = chainEnds.get(f.index);
    const goal = i => {
      const a = f.facing + Math.PI + (i - 1) * 1.15;
      return { x: f.x + Math.cos(a) * 2.6, y: f.y + Math.sin(a) * 2 };
    };
    if (!ends) chainEnds.set(f.index, ends = [goal(0), goal(1), goal(2)]);
    ctx.save();
    ends.forEach((end, i) => {
      const to = goal(i), follow = 1 - Math.exp(-dt * 2);
      end.x += (to.x - end.x) * follow;
      end.y += (to.y - end.y) * follow;
      const links = 13;
      for (let k = 0; k <= links; k++) {
        const u = k / links;
        const x = mix(f.x + Math.cos(f.facing) * .5, end.x, u), y = mix(f.y + Math.sin(f.facing) * .5, end.y, u), z = 1.5 * (1 - u) ** 2;
        ctx.beginPath();
        ctx.ellipse(sx(x), sy(y, z), unit * (k % 2 ? .13 : .08), unit * (k % 2 ? .07 : .11), 0, 0, Math.PI * 2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = unit * .11;
        ctx.stroke();
        ctx.strokeStyle = k % 2 ? '#e8c46a' : '#a47d36';
        ctx.lineWidth = unit * .05;
        ctx.stroke();
      }
      orb([end.x, end.y, .08], .16, '#6f5224');
    });
    ctx.restore();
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
    const px = sprite.w * unit / image.width;
    ctx.drawImage(edge, sx(x) + sprite.x * unit - pad * px, sy(y) + sprite.y * unit - pad * px, edge.width * px, edge.height * px);
  }

  // Does this creature stand between the camera and the champion?
  const covers = (f, hero) => f !== hero && f.kit.monster && !f.dead && !hero.dead && f.y > hero.y &&
    Math.abs(f.x - hero.x) < .55 + .6 * (f.size ?? 1) && (f.y - hero.y) * K < headroom(f) * Z * .8;

  // Lingering looks while a signature's effect lasts: drips, flames, smoke, frost, water, a mooring.
  function signatureAuras(dt, duel) {
    dripAt -= dt;
    const tick = dripAt <= 0;
    if (tick) dripAt = .09;
    for (const f of duel.fighters) {
      if (f.dead) continue;
      if (tick && f.dots?.length) for (const d of f.dots) {
        if (d.kind === 'burn') spray(f.x + rand(-.25, .25), f.y + rand(-.2, .2), rand(.6, 1.6), 2, [d.color || '#ff8a2a', '#ffd27a', '#ff4a10'], { speed: .4, up: 2.2, gravity: -2.5, glowing: true, size: .07, life: .4 });
        else spray(f.x + rand(-.2, .2), f.y + rand(-.15, .15), rand(.7, 1.3), 1, bloods, { speed: .2, up: 0, gravity: 9, stain: true, size: .05, life: .5 });
      }
      if (tick && (marks.get(f.index + ':smoke') ?? 0) > duel.time) {
        spray(f.x + rand(-.3, .3), f.y + rand(-.2, .2), rand(1.7, 2.1), 1, ['#8d8579', '#a69d90'], { speed: .3, up: .3, gravity: -.4, size: .15, life: .8 });
      }
      if (tick && f.stats && f.chilledUntil > duel.time) {
        spray(f.x + rand(-.4, .4), f.y + rand(-.3, .3), rand(1.4, 2.2), 1, ['#e8f8ff', '#ffffff'], { speed: .1, up: 0, gravity: 1.2, glowing: true, size: .04, life: .7 });
      }
    }
  }

  function signatureRings(duel, f) {
    if (f.dead) return;
    const undertow = (marks.get(f.index + ':undertow') ?? 0) > duel.time, moored = (marks.get(f.index + ':toll') ?? 0) > duel.time;
    if (!undertow && !moored) return;
    ctx.save();
    ctx.lineWidth = Math.max(1.5, unit * .06);
    if (undertow) {
      ctx.strokeStyle = 'rgba(111,214,200,.75)';
      for (let i = 0; i < 2; i++) {
        const a = clock * 5 + i * Math.PI;
        ctx.beginPath();
        ctx.ellipse(sx(f.x), sy(f.y, .05), unit * .75, unit * .75 * K, 0, a, a + 2.2);
        ctx.stroke();
      }
    }
    if (moored) {
      ctx.strokeStyle = 'rgba(127,208,192,.85)';
      ctx.setLineDash([unit * .12, unit * .08]);
      ctx.beginPath();
      ctx.ellipse(sx(f.x), sy(f.y, .05), unit * .6, unit * .6 * K, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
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
    clock += dt;
    if (finisher) finisher.age += dt;
    shake = Math.max(0, shake - dt * 1.4);
    // After a kill the crowd keeps cheering for a while.
    excitement = Math.max(0, excitement - dt * (fallen.size ? .22 : .8));
    for (const p of particles) {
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
    particles = particles.filter(p => p.age < p.life);
    for (const group of [floaters, trails, rings, impacts]) for (const item of group) item.age += dt;
    floaters = floaters.filter(f => f.age < f.life);
    trails = trails.filter(t => t.age < t.life);
    rings = rings.filter(r => r.age < r.life);
    impacts = impacts.filter(i => i.age < i.life);
    for (const g of ghosts) {
      const f = duel.fighters[g.who];
      g.left -= dt;
      g.next -= dt;
      if (g.next <= 0 && g.left > 0 && shown[g.who]) { g.next = g.swift ? .022 : .035; g.shots.push({ x: f.x, y: f.y, age: 0, sprite: shown[g.who] }); }
      for (const shot of g.shots) shot.age += dt;
      g.shots = g.shots.filter(s => s.age < (g.swift ? .34 : .22));
    }
    ghosts = ghosts.filter(g => g.left > 0 || g.shots.length);
    for (const [index, fall] of fallen) {
      fall.age += dt;
      // The pool opens once the body is down, under its torso. Paint can't be moved afterwards.
      if (!fall.bleeds || fall.age <= .5) continue;
      fall.bleeds = false;
      const f = duel.fighters[index], out = f.kit.monster ? .3 * (f.size ?? 1) : 1.2;
      pools.push({ x: f.x + fall.x * out, y: f.y + fall.y * out, r: .1, to: rand(.9, 1.25) });
    }
    for (const pool of pools) {
      if (pool.r >= pool.to) continue;
      pool.r += dt * .5;
      stain(pool.x + rand(-.1, .1), pool.y + rand(-.1, .1), pool.r, .16);
    }
  }

  // Drawn over the blood in normal blending, turned so that +x is the way the blow travels on screen.
  function drawBlow(hit, t) {
    const along = Math.atan2(sy(hit.y + hit.dirY) - sy(hit.y), sx(hit.x + hit.dirX) - sx(hit.x));
    const size = unit * hit.size;
    const core = hit.glance ? '#c3ccd1' : '#fff6e8';
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = (1 - t * t) * (hit.glance ? .8 : 1);
    ctx.translate(sx(hit.x), sy(hit.y, hit.z));
    ctx.rotate(along);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(40,4,16,.75)';
    ctx.lineWidth = Math.max(1, unit * .035);
    ctx.fillStyle = core;
    ctx.shadowColor = `rgba(${hit.rgb},1)`;
    ctx.shadowBlur = unit * .22;
    const paint = () => { ctx.stroke(); ctx.fill(); };
    if (hit.kind === 'cut') {
      // A slash across the body, drawn from one end to the other and thinning as it fades.
      ctx.rotate(Math.PI / 2 + hit.tilt);
      const half = size * .7, end = -half + half * 2 * ease(Math.min(1, .35 + t * 3));
      const mid = (end - half) / 2, wide = size * .11 * (1 - t * .7), bow = size * .2;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.quadraticCurveTo(mid, -bow - wide, end, 0);
      ctx.quadraticCurveTo(mid, -bow + wide, -half, 0);
      paint();
    } else if (hit.kind === 'point') {
      // A bright dot where the point went in, with a short streak back along the thrust.
      const r = size * .13 * (1 - t * .45), tail = size * (1 - t * .6);
      ctx.beginPath();
      ctx.moveTo(-tail, 0);
      ctx.lineTo(0, -r * .7);
      ctx.lineTo(0, r * .7);
      ctx.closePath();
      paint();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      paint();
    } else {
      // A short flat flash, lying level whichever way the blow came: squat where a slash is long.
      ctx.translate(-size * .18, 0);
      ctx.rotate(-along);
      const wide = size * .56 * ease(Math.min(1, .5 + t * 2)), high = size * .2 * (1 - t * .5);
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2, reach = i % 2 ? .5 : 1;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * wide * reach, Math.sin(a) * high * reach);
      }
      ctx.closePath();
      paint();
    }
    ctx.restore();
  }

  // The smear a cutting blade leaves along its own path: it reaches from the top of the windup to
  // wherever the blade is now, widest at the blade, and its tail closes up after it.
  function drawCutTrail(t, rgb, fade) {
    const { points, hit } = t.path, last = points.length - 1;
    const head = mix(hit, 1, ease(clamp(t.age / .16, 0, 1)));
    const tail = mix(.1, head, ease(clamp((t.age - .04) / (t.life - .04), 0, 1)));
    if (head - tail < .02) return;
    // The point at u along the path, `across` of the way from the blade's point toward the hand.
    const at = (u, across) => {
      const i = Math.min(last - 1, Math.floor(u * last)), q = u * last - i;
      const [x, y, z] = [0, 1, 2].map(n => mix(mix(points[i][1][n], points[i][0][n], across), mix(points[i + 1][1][n], points[i + 1][0][n], across), q));
      return [sx(t.x + x), sy(t.y + y, z)];
    };
    const band = (depth, color, strength) => {
      const paint = ctx.createLinearGradient(...at(tail, 0), ...at(head, 0));
      paint.addColorStop(0, `rgba(${color},0)`);
      paint.addColorStop(1, `rgba(${color},${strength})`);
      ctx.fillStyle = paint;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(mix(tail, head, i / 14), 0));
      for (let i = 14; i >= 0; i--) ctx.lineTo(...at(mix(tail, head, i / 14), depth * Math.sin(i / 14 * Math.PI * .5)));
      ctx.closePath();
      ctx.fill();
    };
    band(t.heavy ? 1 : .85, rgb, fade * .7);
    band(.45, '255,240,205', fade * .6);
    band(.14, '255,255,255', fade * .9);
  }

  function drawTrails() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of trails) {
      const fade = 1 - t.age / t.life;
      if (t.shape === 'streak') {
        ctx.strokeStyle = `rgba(190,170,255,${fade * .6})`;
        ctx.lineWidth = unit * .55 * fade;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx(t.from.x), sy(t.from.y, .9));
        ctx.lineTo(sx(t.to.x), sy(t.to.y, .9));
        ctx.stroke();
        continue;
      }
      if (t.shape === 'bolt') {
        // A jagged lightning line between two bodies, flickering as it fades: a wide glow, then a white core.
        // With no second foe to jump to, the arc falls on the same one from above.
        const sky = Math.hypot(t.to.x - t.from.x, t.to.y - t.from.y) < .3;
        const path = [];
        for (let i = 0, n = 8; i <= n; i++) {
          const q = i / n, jag = i && i < n ? Math.sin(t.seed + i * 12.9 + t.age * 40) * .35 : 0;
          if (sky) path.push([sx(t.to.x + jag * 1.5), sy(t.to.y, mix(8, 1, q))]);
          else path.push([sx(mix(t.from.x, t.to.x, q) - (t.to.y - t.from.y) * jag * .3), sy(mix(t.from.y, t.to.y, q) + (t.to.x - t.from.x) * jag * .3, 1.2 + jag * .4)]);
        }
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const [width, rgb, alpha] of [[.6, hexRgb(t.color), .5], [.2, '255,255,255', 1]]) {
          ctx.strokeStyle = `rgba(${rgb},${alpha * fade})`;
          ctx.lineWidth = Math.max(2, unit * width * (.6 + .4 * fade));
          ctx.beginPath();
          path.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
          ctx.stroke();
        }
        continue;
      }
      if (t.shape === 'slam' || t.shape === 'nova' || t.shape === 'kick') continue;
      const rgb = looks[t.team].glow;
      if (t.shape === 'thrust') {
        const c = Math.cos(t.angle), s = Math.sin(t.angle);
        const side = .22 * fade;
        shape([[t.x + c * .6 - s * side, t.y + s * .6 + c * side, 1.05], [t.x + c * (t.reach + .4), t.y + s * (t.reach + .4), 1.05],
          [t.x + c * .6 + s * side, t.y + s * .6 - c * side, 1.05]], `rgba(${rgb},${fade * .75})`, false);
        continue;
      }
      if (t.path) {
        drawCutTrail(t, rgb, fade);
        continue;
      }
      // A sweeping crescent, stamped flat on the plane of the swing. A backhand sweeps the other
      // way; a whirlwind carries it once round.
      const grow = ease(clamp(t.age / (t.life * .45), 0, 1));
      const spin = t.shape === 'spin', back = t.shape === 'hook';
      const art = crescent(t.team, spin ? 2.6 : t.spread, !!t.heavy);
      const size = (t.reach + .55) * unit;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(sx(t.x), sy(t.y, 1.05));
      ctx.scale(1, K);
      ctx.rotate(t.angle + (spin ? grow * Math.PI * 2 - .75 : back ? mix(-.75, .25, grow) : mix(.75, -.25, grow)));
      ctx.scale(1, back ? 1 : -1);
      ctx.drawImage(art, -size, -size, size * 2, size * 2);
      ctx.restore();
    }
    for (const hit of impacts) {
      const t = hit.age / hit.life;
      if (hit.kind === 'cut' || hit.kind === 'point' || hit.kind === 'blunt') { drawBlow(hit, t); continue; }
      if (hit.kind) {
        // Drawn across the blow's line in screen space.
        const ex = sx(hit.x + hit.dirX) - sx(hit.x), ey = sy(hit.y + hit.dirY) - sy(hit.y);
        const across = Math.atan2(ey, ex) + Math.PI / 2;
        const size = unit * hit.size * (.8 + ease(Math.min(1, t * 3)) * .3);
        ctx.save();
        ctx.globalAlpha = 1 - t * t;
        ctx.translate(sx(hit.x), sy(hit.y, hit.z));
        ctx.rotate(across);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${hit.rgb},1)`;
        ctx.shadowColor = `rgba(${hit.rgb},.9)`;
        ctx.shadowBlur = unit * .25;
        if (hit.kind === 'shield') {
          // A rim bowed toward the attacker.
          ctx.lineWidth = unit * .09 * (1 - t * .6);
          ctx.beginPath();
          ctx.ellipse(0, 0, size * .5, size * .22, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.lineWidth = unit * .05 * (1 - t * .5);
          for (const turn of [-.55, .55]) {
            ctx.beginPath();
            ctx.moveTo(Math.cos(turn) * -size * .5, Math.sin(turn) * -size * .5);
            ctx.lineTo(Math.cos(turn) * size * .5, Math.sin(turn) * size * .5);
            ctx.stroke();
          }
        }
        ctx.restore();
        continue;
      }
      const size = unit * hit.size * (.55 + ease(Math.min(1, t * 2)) * .75);
      ctx.save();
      ctx.globalAlpha = 1 - t * t;
      ctx.translate(sx(hit.x), sy(hit.y, hit.z));
      ctx.rotate(hit.turn);
      ctx.drawImage(burstArt(hit.rgb), -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.restore();
  }

  // Where each arrow was first seen, so it can leave the bow at the archer's cheek and drop to
  // chest height over its flight.
  const launches = new WeakMap();

  function drawProjectile(p, duel) {
    const spell = spells[p.spellKey];
    const speed = Math.hypot(p.vx, p.vy), dx = p.vx / speed, dy = p.vy / speed;
    if (!spell && ['recurve', 'longbow', 'heavycrossbow', 'pilum'].includes(p.weapon)) {
      // A real arrow or javelin: shaft, head, fletching or weight, and a hot streak behind it.
      const javelin = p.weapon === 'pilum', long = javelin ? 1.5 : p.weapon === 'heavycrossbow' ? .74 : 1.1;
      let z = 1.25;
      if (!javelin) {
        if (!launches.has(p)) launches.set(p, [p.x, p.y]);
        const [x0, y0] = launches.get(p);
        z = 2.1 - .4 * Math.min(1, Math.hypot(p.x - x0, p.y - y0) / 7);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tail = ctx.createLinearGradient(sx(p.x), sy(p.y, z), sx(p.x - dx * 2.6), sy(p.y - dy * 2.6, z));
      tail.addColorStop(0, `rgba(${looks[duel.fighters[p.owner].team].glow},.55)`);
      tail.addColorStop(1, `rgba(${looks[duel.fighters[p.owner].team].glow},0)`);
      ctx.strokeStyle = tail;
      ctx.lineWidth = unit * (javelin ? .16 : .12);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx(p.x), sy(p.y, z)); ctx.lineTo(sx(p.x - dx * 2.6), sy(p.y - dy * 2.6, z)); ctx.stroke();
      ctx.restore();
      limb([[p.x - dx * long, p.y - dy * long, z], [p.x - dx * .1, p.y - dy * .1, z]], javelin ? .08 : .055, javelin ? '#7a432c' : '#c8975c', false);
      if (javelin) {
        limb([[p.x - dx * .55, p.y - dy * .55, z], [p.x, p.y, z]], .045, '#8497a8', false);
        orb([p.x - dx * .6, p.y - dy * .6, z], .06, '#5c7080', false);
      } else {
        for (const s of [1, -1]) {
          shape([[p.x - dx * long, p.y - dy * long, z], [p.x - dx * (long - .22) + dy * .07 * s, p.y - dy * (long - .22) - dx * .07 * s, z + .04],
            [p.x - dx * (long - .3), p.y - dy * (long - .3), z]], s > 0 ? '#c83b3b' : '#f2ead8');
        }
      }
      shape([[p.x - dx * .14 + dy * .07, p.y - dy * .14 - dx * .07, z], [p.x + dx * .14, p.y + dy * .14, z], [p.x - dx * .14 - dy * .07, p.y - dy * .14 + dx * .07, z]], '#e8f3f8');
      return;
    }
    if (p.cast?.key === 'light') {
      // One of the Warden's soul lights, slow and trailing.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 4; i >= 0; i--) glow(sx(p.x - dx * i * .32), sy(p.y - dy * i * .32, 1.3), unit * (.7 - i * .11), '170,225,255', .85 - i * .14);
      ctx.restore();
      orb([p.x, p.y, 1.3], .19, '#cfefff');
      orb([p.x + dx * .04, p.y + dy * .04, 1.3], .09, '#ffffff', false);
      return;
    }
    if (p.cast) {
      // One of the Gate Hound's three fireballs.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 4; i >= 0; i--) glow(sx(p.x - dx * i * .3), sy(p.y - dy * i * .3, 1.2), unit * (.75 - i * .11), '255,120,30', .9 - i * .15);
      ctx.restore();
      orb([p.x, p.y, 1.2], .2, '#ffb02e', false);
      orb([p.x + dx * .05, p.y + dy * .05, 1.2], .11, '#fff3c0', false);
      return;
    }
    if (!spell && p.weapon === 'spit') {
      // A grave wisp's cold spit: a slow knot of blue fire with a short tail, easy to see coming.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 3; i >= 0; i--) {
        glow(sx(p.x - dx * i * .28), sy(p.y - dy * i * .28, 1.3), unit * (.5 - i * .09), '110,200,255', .8 - i * .17);
      }
      ctx.restore();
      orb([p.x, p.y, 1.3], .11, '#dff4ff', false);
      return;
    }
    if (!spell && p.weapon === 'sling') {
      // A sling stone: a fast grey pebble with a faint streak, loosed from over the head. A lob
      // climbs high and drops onto the rival.
      const u = p.lob ? clamp(1 - p.life / p.flight, 0, 1) : 0;
      const z = 1.55 - u * .5 + Math.sin(u * Math.PI) * 2.6;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tail = ctx.createLinearGradient(sx(p.x), sy(p.y, z), sx(p.x - dx * 1.8), sy(p.y - dy * 1.8, z));
      tail.addColorStop(0, 'rgba(235,228,210,.5)');
      tail.addColorStop(1, 'rgba(235,228,210,0)');
      ctx.strokeStyle = tail;
      ctx.lineWidth = unit * .1;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx(p.x), sy(p.y, z)); ctx.lineTo(sx(p.x - dx * 1.8), sy(p.y - dy * 1.8, z)); ctx.stroke();
      ctx.restore();
      orb([p.x, p.y, z], .085, '#a8a196');
      orb([p.x - dx * .02, p.y - dy * .02, z + .03], .03, '#efe9dc', false);
      return;
    }
    if (!spell) {
      limb([[p.x - dx * .65, p.y - dy * .65, 1.1], [p.x, p.y, 1.1]], .065, '#e8d3a0', false);
      limb([[p.x - dx * .1, p.y - dy * .1, 1.1], [p.x + dx * .12, p.y + dy * .12, 1.1]], .1, steel, false);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(sx(p.x - dx * .4), sy(p.y - dy * .4, 1.1), unit * .45, looks[duel.fighters[p.owner].team].glow, .45);
      ctx.restore();
      return;
    }
    const rgb = hexRgb(spell.color);
    const big = spell.cost > 30 ? 1.7 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 6; i >= 0; i--) {
      const wobble = Math.sin(clock * 30 + i) * .04 * i / 3;
      glow(sx(p.x - dx * i * .22 + wobble), sy(p.y - dy * i * .22, 1.1 + wobble), unit * (.55 - i * .05) * big, rgb, .75 - i * .085);
    }
    ctx.restore();
    orb([p.x, p.y, 1.1], .14 * big, spell.color, false);
    orb([p.x, p.y, 1.1], .07 * big, '#ffffff', false);
    if (Math.random() < .5) spray(p.x, p.y, 1.1, 1, [spell.color], { speed: .6, up: .5, gravity: 2, glowing: true, size: .05, life: .35 });
  }

  function paintBrazier(g) {
    ellipsePath(g, 0, 0, .55, .2);
    g.fillStyle = 'rgba(0,10,18,.5)';
    g.fill();
    // Three clawed legs, a stem and a wide bowl.
    for (const [foot, color] of [[-.42, '#74592c'], [.42, '#4e3a1e'], [0, '#8b6d38']]) {
      shapeAt(g, [[-.07, -.5], [.07, -.5], [foot + .09, .04], [foot - .09, .04]], color, .05);
    }
    shapeAt(g, [[-.09, -.8], [.09, -.8], [.07, -.46], [-.07, -.46]], '#654d26', .05);
    shapeAt(g, [[-.52, -1.04], [.52, -1.04], [.36, -.8], [.14, -.72], [-.14, -.72], [-.36, -.8]], '#806534', .06);
    shapeAt(g, [[.06, -1.02], [.5, -1.02], [.34, -.82], [.1, -.75]], '#564020', 0);
    shapeAt(g, [[-.6, -1.12], [.6, -1.12], [.55, -1.0], [-.55, -1.0]], '#a48a52', .05);
    for (const dx of [-.3, 0, .3]) blob(g, dx, -.9, .045, '#62b09c');
  }

  // A pointed tongue of flame that sways and stretches.
  function tongue(x, y, wide, tall, lean, color) {
    ctx.beginPath();
    ctx.moveTo(x - wide, y);
    ctx.bezierCurveTo(x - wide * 1.1, y - tall * .5, x + lean - wide * .1, y - tall * .6, x + lean * 1.6, y - tall);
    ctx.bezierCurveTo(x + lean + wide * .5, y - tall * .55, x + wide * 1.2, y - tall * .4, x + wide, y);
    ctx.quadraticCurveTo(x, y + wide * .5, x - wide, y);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // A brazier's colors are its light and, for a flame with a body, its outer and inner fire. On a
  // pale floor additive fire washes out to white, so those are painted solid over a hot core. The
  // forge gives only its light and burns additively against its dark stone.
  function brazier(x, y, hue, outer, inner) {
    const px = sx(x), py = sy(y), t = theme();
    ctx.save();
    // Light spilling on the floor around the stand: added to dark stone, a warm wash on pale stone.
    ctx.globalCompositeOperation = t.washLight ? 'source-over' : 'lighter';
    ctx.translate(px, py);
    ctx.scale(1, K);
    glow(0, 0, unit * 2.4, hue, (t.washLight ? .2 : .11) + Math.sin(clock * 7 + x) * .02);
    ctx.restore();
    ctx.drawImage(brazierSprite, px - unit, py - unit * 1.6, unit * 2, unit * 2);
    // Smaller and dimmer than its bowl could hold: the fire is scenery, not what to look at.
    ctx.save();
    ctx.globalAlpha = .85;
    flames(px, py - unit * 1.08, unit * .72, x, hue, outer, inner);
    ctx.restore();
  }

  // The fire of a brazier or bowl: u is its scale and x sets its flicker apart from the others.
  function flames(px, top, u, x, hue, outer, inner) {
    const t = theme();
    const wave = k => Math.sin(clock * (7 + k * 2) + x * 3 + k * 2);
    ctx.save();
    ctx.globalCompositeOperation = outer && t.washLight ? 'source-over' : 'lighter';
    glow(px, top - u * .4, u * 1.2, hue, outer ? .4 : .5);
    const edge = () => {
      if (!outer) return;
      ctx.strokeStyle = `rgba(${outer.split(',').map(v => Math.round(v * .5))},.8)`;
      ctx.lineWidth = u * .045;
      ctx.stroke();
    };
    if (outer) ctx.globalCompositeOperation = 'source-over';
    const body = outer ? `rgb(${outer})` : `rgba(${hue},.8)`, side = outer ? body : `rgba(${hue},.65)`;
    tongue(px - u * .18, top, u * .16, u * (.62 + wave(2) * .14), -u * (.08 + wave(0) * .05), side);
    edge();
    tongue(px + u * .2, top, u * .15, u * (.55 + wave(3) * .14), u * (.07 + wave(2) * .05), side);
    edge();
    tongue(px, top, u * .36, u * (.95 + wave(0) * .12), u * wave(1) * .1, body);
    edge();
    if (outer) tongue(px, top, u * .25, u * (.72 + wave(2) * .09), u * wave(3) * .07, `rgb(${inner})`);
    tongue(px, top, u * (outer ? .13 : .19), u * (outer ? .42 : .55) + u * wave(3) * .08, u * wave(2) * .06,
      outer ? t.flameCore : 'rgba(235,255,250,.9)');
    for (let i = 0; i < 3; i++) {
      const rise = (clock * .7 + i / 3 + x) % 1;
      glow(px + u * Math.sin(rise * 7 + i) * .25, top - u * (.6 + rise * 1.1), u * .1, inner ?? hue, 1 - rise);
    }
    ctx.restore();
  }

  // Lay out bars first, then move callouts above occupied rectangles in camera space.
  function labelLayout() {
    const { a, e, f } = ctx.getTransform();
    const left = (4 * dpr - e) / a, right = ((width - 4) * dpr - e) / a;
    const top = (4 * dpr - f) / a;
    const used = [];
    const place = (cx, y, w, h) => {
      const x = clamp(cx, left + w / 2, right - w / 2);
      for (;;) {
        const overlap = used.find(b => Math.abs(b.x - x) < (w + b.w) / 2 && y < b.y + b.h && y + h > b.y);
        if (!overlap) break;
        y = overlap.y - h - 1;
      }
      if (y < top) return null;
      used.push({ x, y, w, h });
      return { x, y };
    };
    return Object.assign(place, { left, right, top, keep: box => used.push(box) });
  }

  // The name panels lie over the arena on a wide screen. Returns them in camera space, with the soft
  // edge of their plates.
  function namePanels() {
    const cards = canvas.closest?.('.fight-stage, .fight')?.querySelectorAll('.hud, .fight-side') ?? [];
    if (!cards.length) return [];
    const { a, e, f } = ctx.getTransform();
    const own = canvas.getBoundingClientRect(), edge = 8;
    return [...cards].map(card => card.getBoundingClientRect()).map(r => ({
      left: ((r.left - own.left - edge) * dpr - e) / a, right: ((r.right - own.left + edge) * dpr - e) / a,
      top: ((r.top - own.top - edge) * dpr - f) / a, bottom: ((r.bottom - own.top + edge) * dpr - f) / a
    }));
  }

  // The lowest edge among the panels a box would sit behind, or null if it is clear of them all.
  const behind = (panels, x, y, w, h) => panels.reduce((low, p) =>
    x + w / 2 > p.left && x - w / 2 < p.right && y < p.bottom && y + h > p.top ? Math.max(low ?? p.bottom, p.bottom) : low, null);

  // The bars of a bout between fighters. Each hangs just above its own fighter's painted head, with
  // a notch pointing down at it. Bars that would cover each other move only as far as it takes, and
  // every correction is eased so none of them jumps.
  const bars = new Map();
  const BAR = 1.2;     // width, narrow enough that fighters side by side don't collide
  const CLEAR = .62;   // from the middle of the head to the bar's notch, over helmet and crest

  function fighterBars(duel, dt, place, panels) {
    // The smallest sizes are in screen pixels, so a zoomed-in phone doesn't get chunky bars.
    const px = 1 / camera.zoom, edge = Math.min(2, Math.max(px, unit * .04));
    const w = unit * BAR, h = Math.max(5 * px, unit * .11), notch = Math.max(4 * px, unit * .11);
    const pips = Math.max(3 * px, unit * .065), gap = Math.max(px, unit * .03);
    const wide = w + edge * 2 + px * 2, tall = pips + gap + h + edge * 2 + notch;
    const share = rate => 1 - Math.exp(-dt * rate);
    const list = [];
    for (const f of duel.fighters) {
      if (f.dead) { bars.delete(f.index); continue; }
      const head = shown[f.index]?.head ?? [0, -2.2];
      let bar = bars.get(f.index);
      const fresh = !bar;
      if (fresh) bars.set(f.index, bar = { hx: head[0], hy: head[1], ox: 0, oy: 0, alpha: 1, lifted: false, hidden: false });
      bar.hx += (head[0] - bar.hx) * share(8);
      bar.hy += (head[1] - bar.hy) * share(10);
      // Sideways the bar follows only part of the head's lean, so turning round doesn't swing it.
      const ax = sx(f.x) + bar.hx * unit * .6, ay = sy(f.y) + (bar.hy - CLEAR) * unit - tall;
      const x = clamp(ax, place.left + wide / 2, place.right - wide / 2);
      let y = Math.max(ay, place.top);
      // Under a panel the bar slides down clear of it, as far as its owner's chest; a fighter deeper
      // behind one has no bar. It starts down a little before it reaches the panel's side, so it
      // never jumps.
      const reach = unit * .7, low = behind(panels, x, y, wide + reach * 2, tall);
      const near = low === null ? 0 : Math.max(0, ...panels.filter(p => y < p.bottom && y + tall > p.top)
        .map(p => clamp(Math.min(x + wide / 2 + reach - p.left, p.right - x + wide / 2 + reach) / reach, 0, 1)));
      const under = behind(panels, x, y, wide, tall);
      bar.hidden = under !== null && under - ay > unit * (bar.hidden ? 1.6 : 1.8);
      if (low !== null && !bar.hidden && low - ay <= unit * 1.8) y += (low + 1 - y) * near;
      list.push({ f, bar, fresh, ax, ay, x, y });
    }
    // Nearest the camera first: it keeps its place, and one further back makes way upward. A bar that
    // was lifted counts as further back, so two level fighters don't trade places.
    const rank = item => item.y - (item.bar.lifted ? unit * .5 : 0);
    list.sort((a, b) => rank(b) - rank(a));
    const placed = [];
    for (const item of list) {
      item.bar.lifted = false;
      if (item.bar.hidden) continue;
      // Only this bar moves, until it is clear of every bar already placed.
      const room = wide + unit * .1;
      for (let pass = 0; pass < 6; pass++) {
        const other = placed.find(p => Math.abs(item.x - p.x) < room - .5 && Math.abs(item.y - p.y) < tall);
        if (!other) break;
        const overX = room - Math.abs(item.x - other.x);
        // Barely touching side by side, it steps aside; otherwise it goes over the other.
        if (overX < unit * .35 && pass < 2) item.x += item.x < other.x ? -overX : overX;
        else {
          const up = other.y - tall - 1;
          // With no room above, it goes under instead.
          item.y = up < place.top || behind(panels, item.x, up, wide, tall) !== null ? other.y + tall + 1 : up;
          item.bar.lifted = true;
        }
      }
      placed.push(item);
    }
    for (const item of list) {
      const { bar, fresh, ax, ay, x, y } = item;
      // A bar fading out stays put; one coming back starts in its place.
      const ease = fresh || !bar.alpha ? 1 : bar.hidden ? 0 : share(20);
      bar.ox += (x - ax - bar.ox) * ease;
      bar.oy += (y - ay - bar.oy) * ease;
      bar.alpha = fresh ? Number(!bar.hidden) : clamp(bar.alpha + (bar.hidden ? -dt : dt) * 8, 0, 1);
      bar.x = ax + bar.ox;
      bar.y = ay + bar.oy;
      // Damage numbers and callouts move out of its way.
      bar.box = { x: bar.x, y: bar.y, w: wide, h: tall };
      if (bar.alpha) place.keep(bar.box);
    }
    // A bar lifted off its head keeps a thread down to it, under all the bars.
    for (const { f, bar, ax, ay } of list) {
      const lift = (ay - bar.y) / unit;
      if (!bar.alpha || lift < .2) continue;
      ctx.globalAlpha = bar.alpha * clamp((lift - .2) * 8, 0, 1);
      for (const [width, color] of [[edge * 2, ink], [edge, f.team ? '#52b4ff' : '#ff5c50']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(bar.x, bar.y + tall - 2);
        ctx.lineTo(ax, ay + tall);
        ctx.stroke();
      }
    }
    for (const { f, bar } of list) {
      if (!bar.alpha) continue;
      const top = bar.y + pips + gap + edge, mid = bar.x;
      ctx.globalAlpha = bar.alpha;
      ctx.fillStyle = ink;
      ctx.fillRect(mid - w / 2 - edge, top - edge, w + edge * 2, h + edge * 2);
      ctx.fillStyle = '#3a1620';
      ctx.fillRect(mid - w / 2, top, w, h);
      ctx.fillStyle = f.team ? '#52b4ff' : '#ff5c50';
      ctx.fillRect(mid - w / 2, top, w * f.hp / f.maxHP, h);
      // The notch points from the bar to the head under it.
      ctx.beginPath();
      ctx.moveTo(mid - notch, top + h + edge);
      ctx.lineTo(mid + notch, top + h + edge);
      ctx.lineTo(mid, top + h + edge + notch);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = edge;
      ctx.stroke();
      ctx.fill();
      escapePips(f, mid - w / 2, bar.y, pips);
    }
    ctx.globalAlpha = 1;
  }

  // Escape charges, as pips.
  function escapePips(f, x, y, tall) {
    for (let i = 0; i < moves[f.move].charges; i++) {
      ctx.fillStyle = i < f.charges ? '#d9fff1' : '#1d3b3c';
      ctx.fillRect(x + i * unit * .3, y, unit * .22, tall);
    }
  }

  // A pack champion's bar. bare leaves the life bar out: there is a fixed one above the arena.
  function labelFighter(f, place, bare) {
    if (f.dead) return;
    const w = unit * 1.5, h = Math.max(4, unit * .12);
    const pos = place(sx(f.x), sy(f.y, headroom(f)), w + 6, h + 8 + Math.max(3, unit * .07));
    if (!pos) return;
    const { x, y } = pos;
    if (!bare) {
      ctx.fillStyle = ink;
      ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = '#3a1620';
      ctx.fillRect(x - w / 2, y, w, h);
      ctx.fillStyle = f.team ? '#52b4ff' : '#ff5c50';
      ctx.fillRect(x - w / 2, y, w * f.hp / f.maxHP, h);
    }
    escapePips(f, x - w / 2, y + h + 4, Math.max(3, unit * .07));
  }

  // A creature's thin life bar, close over its head and only once it is hurt. It never moves to make
  // room, so it stays with its owner.
  function creatureBar(duel, f) {
    if (f.dead || f.hp >= f.maxHP || isBoss(f) || emerged(duel, f) < 1) return;
    const w = unit * (.7 + .4 * (f.size ?? 1)), h = Math.max(3, unit * .08);
    const x = sx(f.x) - w / 2, y = sy(f.y, headroom(f));
    ctx.fillStyle = ink;
    ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    ctx.fillStyle = f.kit.elite ? '#ffd75e' : '#ff8a4a';
    ctx.fillRect(x, y, w * Math.max(0, f.hp) / f.maxHP, h);
  }

  // The boss's wide bar along the bottom of the screen, marked where it changes.
  function bossBar(f) {
    const w = Math.min(width - 32, 520), h = 12, x = (width - w) / 2, y = height - h - 14;
    ctx.save();
    ctx.fillStyle = 'rgba(5,10,15,.75)';
    ctx.fillRect(x - 8, y - 23, w + 16, h + 31);
    ctx.font = '800 14px "Trebuchet MS", "Avenir Next", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd9c8';
    ctx.fillText(f.name, x, y - 8);
    ctx.textAlign = 'right';
    // The hound's chains are its state; the others show the last change they went through.
    const last = f.kit.monster === 'gate-hound' ? (f.haste ? 'Unchained' : 'Chained') : f.kit.phases?.findLast((_, i) => f.phased?.has(i))?.name;
    if (last) ctx.fillText(last, x + w, y - 8);
    ctx.fillStyle = '#3a1620';
    ctx.fillRect(x, y, w, h);
    const tints = { 'gate-hound': '#b06adf', 'bellows-keeper': '#e07a22', 'pale-warden': '#d8ae52' };
    ctx.fillStyle = f.phased?.size > 1 ? '#ff5a3a' : tints[f.kit.monster];
    ctx.fillRect(x, y, w * Math.max(0, f.hp) / f.maxHP, h);
    ctx.fillStyle = '#ffe9a8';
    for (const mark of f.kit.phases ?? []) ctx.fillRect(x + w * mark.below - 1, y - 2, 2, h + 4);
    ctx.restore();
  }

  // The boss's name over the darkened arena while it is introduced.
  function nameCard(f, t) {
    const show = clamp(Math.min(t * 5, (1 - t) * 6), 0, 1);
    const size = Math.min(44, width / 9), y = height * .2;
    ctx.save();
    ctx.globalAlpha = show;
    ctx.fillStyle = 'rgba(5,6,14,.6)';
    ctx.fillRect(0, y - size * 1.3, width, size * 2.2);
    ctx.textAlign = 'center';
    ctx.font = `900 ${size}px Georgia, serif`;
    // A long name shrinks to fit a narrow screen.
    const wide = ctx.measureText(f.name.toUpperCase()).width;
    if (wide > width - 24) ctx.font = `900 ${size * (width - 24) / wide}px Georgia, serif`;
    ctx.fillStyle = '#ffd9a8';
    ctx.fillText(f.name.toUpperCase(), width / 2, y);
    ctx.font = `700 ${Math.max(13, size * .36)}px "Trebuchet MS", sans-serif`;
    ctx.fillStyle = '#d9c7ff';
    ctx.fillText(f.kit.title ?? '', width / 2, y + size * .6);
    ctx.restore();
  }

  // ---- Catacomb doors (docs/catacombs.md, "Doors on the map") ----
  // The doors stand on the far side of the floor and the stair down on the near side. Where they are
  // comes from the room's doorSpots: one door takes the middle, two the sides.

  const DOOR = { wide: 2, tall: 2.5, sign: 3.45 };

  function places(count) {
    const spots = arena.doorSpots ?? [];
    return {
      doors: (count === 1 ? [spots[1]] : count === 2 ? [spots[0], spots[2]] : spots.slice(0, count)).filter(Boolean),
      stair: { x: 0, y: +(arena.b * .8).toFixed(2) }
    };
  }

  // Where a point of the floor, `high` units up, is on the canvas, in CSS pixels, as last drawn.
  const view = { x: 0, y: 0, z: 1 };
  const screen = (x, y, high = 0) => ({ x: view.x + sx(x) * view.z, y: view.y + sy(y, high) * view.z });

  // A walk round the room's stone and pits: a breadth-first search on a half-unit grid, then the
  // corners it doesn't need are cut.
  function route(from, to) {
    const CELL = .5, BODY = .5;
    const gap = (x, y) => Math.min(9, ...arena.obstacles.map(o => {
      const dx = (o.x2 ?? o.x) - o.x, dy = (o.y2 ?? o.y) - o.y;
      const t = dx || dy ? clamp(((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy), 0, 1) : 0;
      return Math.hypot(x - o.x - dx * t, y - o.y - dy * t) - o.r;
    }));
    const clear = (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .2);
      for (let i = 1; i < n; i++) if (gap(mix(a.x, b.x, i / n), mix(a.y, b.y, i / n)) < BODY) return false;
      return true;
    };
    if (clear(from, to)) return [from, to];
    const cell = p => [Math.round(p.x / CELL), Math.round(p.y / CELL)];
    const [gx, gy] = cell(to), start = cell(from), came = new Map([[String(start), null]]), queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const [x, y] = queue[head];
      if (x === gx && y === gy) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
        // Where it is going is let in even if the grid rounds it against stone.
        if (came.has(key) || (nx !== gx || ny !== gy) && (Math.hypot(nx * CELL / (arena.a + .5), ny * CELL / (arena.b + .5)) > 1 || gap(nx * CELL, ny * CELL) < BODY)) continue;
        came.set(key, [x, y]);
        queue.push([nx, ny]);
      }
    }
    const path = [to];
    for (let at = came.get(`${gx},${gy}`); at && came.get(String(at)); at = came.get(String(at))) path.unshift({ x: at[0] * CELL, y: at[1] * CELL });
    path.unshift(from);
    for (let i = 0; i < path.length - 2;) if (clear(path[i], path[i + 2])) path.splice(i + 1, 1); else i++;
    return path;
  }

  // Steps cut into the floor, climbing toward the viewer, with a little of the light above on them.
  function drawStair(at, lit) {
    const x = sx(at.x), y = sy(at.y), w = unit * 2.4, step = unit * .24;
    ctx.save();
    ctx.fillStyle = ink;
    ctx.fillRect(x - w / 2 - unit * .14, y - step * 3 - unit * .14, w + unit * .28, step * 6 + unit * .28);
    ['#241f27', '#3a3340', '#554b58', '#766a75', '#9d8f94', '#c2b4a8'].forEach((color, i) => {
      const inset = unit * .04 * (5 - i);
      ctx.fillStyle = color;
      ctx.fillRect(x - w / 2 + inset, y - step * 3 + step * i, w - inset * 2, step - Math.max(1, unit * .05));
    });
    ctx.globalCompositeOperation = 'lighter';
    glow(x, y + step * 2, unit * 1.6, '255,226,170', lit ? .4 : .14);
    ctx.restore();
  }

  // What waits behind a door: blades (fight), crown (elite), basin (font), coins (hoard), the
  // keeper's three heads, hammer or lantern (boss).
  function drawSign(kind, x, y, r, boss) {
    const color = { fight: '#d9e4ea', elite: '#ffd75e', font: '#7fffe0', hoard: '#ffc94a', boss: '#ff6a52' }[kind];
    const path = (points, fill = color) => {
      ctx.beginPath();
      points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + px * r, y + py * r));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const dot = (px, py, size, fill = color) => blob(ctx, x + px * r, y + py * r, size * r, fill);
    dot(0, 0, 1, ink);
    dot(0, 0, .9, '#2a2230');
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, r * .09);
    ctx.beginPath();
    ctx.arc(x, y, r * .9, 0, Math.PI * 2);
    ctx.stroke();
    if (kind === 'fight') {
      for (const s of [1, -1]) {
        path([[.56 * s, -.6], [.6 * s, -.36], [-.22 * s, .38], [-.38 * s, .22]]);
        path([[-.1 * s, .14], [-.52 * s, .2], [-.2 * s, .52]], '#c99a52');
        dot(-.48 * s, .48, .11, '#c99a52');
      }
    } else if (kind === 'elite') {
      path([[-.62, .34], [-.66, -.44], [-.3, -.08], [0, -.6], [.3, -.08], [.66, -.44], [.62, .34]]);
      path([[-.62, .42], [.62, .42], [.62, .58], [-.62, .58]]);
    } else if (kind === 'font') {
      path([[-.64, -.02], [.64, -.02], [.42, .32], [.14, .38], [.2, .6], [-.2, .6], [-.14, .38], [-.42, .32]], '#c9c2ac');
      path([[0, -.68], [.2, -.3], [0, -.14], [-.2, -.3]]);
      for (const s of [-1, 1]) dot(.36 * s, -.24, .08);
    } else if (kind === 'hoard') {
      for (const [px, py] of [[-.3, .28], [.3, .28], [0, -.22]]) {
        dot(px, py, .34, ink);
        dot(px, py, .28);
        dot(px, py, .13, '#a87818');
      }
    } else if (boss === 'bellows-keeper') {
      path([[-.56, -.54], [.3, -.54], [.3, -.06], [-.56, -.06]]);
      path([[-.21, -.1], [-.03, -.1], [-.03, .64], [-.21, .64]], '#c99a52');
      path([[.42, .58], [.2, .34], [.36, .04], [.44, .22], [.58, -.14], [.68, .34], [.58, .56]], '#ffb02e');
    } else if (boss === 'pale-warden') {
      // A lantern: ring, pointed cap, glass that swells and narrows, one flame.
      ctx.beginPath();
      ctx.arc(x, y - r * .56, r * .15, 0, Math.PI * 2);
      ctx.stroke();
      path([[-.46, -.24], [0, -.48], [.46, -.24]]);
      path([[-.3, -.22], [.3, -.22], [.46, .16], [.24, .46], [-.24, .46], [-.46, .16]], '#ffe8a0');
      path([[0, -.14], [.16, .14], [.1, .32], [-.1, .32], [-.16, .14]], '#e0661c');
      path([[-.3, .46], [.3, .46], [.2, .62], [-.2, .62]]);
    } else {
      for (const [px, py, s] of [[-.44, .08, .7], [.44, .08, .7], [0, -.06, 1]]) {
        path([[-.3, -.14], [-.34, -.54], [-.1, -.24], [.1, -.24], [.34, -.54], [.3, -.14], [.12, .5], [-.12, .5]].map(([a, b]) => [px + a * s, py + b * s]));
        for (const e of [-1, 1]) dot(px + .11 * e * s, py, .07 * s, ink);
      }
    }
  }

  // A stone arch with an iron grate that grinds up as `open` goes from 0 to 1; the sign lights with it.
  function drawDoor(at, kind, open, chosen, seeThrough, boss) {
    const x = sx(at.x), foot = sy(at.y), w = unit * DOOR.wide / 2, tall = unit * DOOR.tall * Z, spring = foot - tall + w * .8;
    const arch = (half, lift) => {
      ctx.beginPath();
      ctx.moveTo(x - half, foot);
      ctx.lineTo(x - half, spring);
      ctx.ellipse(x, spring, half, half * .8 + lift, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(x + half, foot);
      ctx.closePath();
    };
    const line = width => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    ctx.save();
    ctx.globalAlpha = seeThrough ? .4 : 1;
    ctx.fillStyle = 'rgba(0,8,12,.5)';
    ctx.beginPath();
    ctx.ellipse(x, foot, w * 1.5, w * .42, 0, 0, Math.PI * 2);
    ctx.fill();
    arch(w, unit * .1);
    ctx.fillStyle = chosen ? '#c8a45c' : '#7b7684';
    ctx.fill();
    line(unit * .09);
    const inner = w * .7;
    arch(inner, 0);
    ctx.fillStyle = '#08060c';
    ctx.fill();
    line(unit * .07);
    ctx.save();
    arch(inner, 0);
    ctx.clip();
    if (open > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(x, foot - unit * .3, unit * 1.3, kind === 'font' ? '80,255,215' : kind === 'boss' ? '255,90,60' : '255,170,90', .5 * open);
      ctx.globalCompositeOperation = 'source-over';
    }
    const up = (tall + unit * .2) * ease(open);
    for (const [width, color] of [[unit * .14, ink], [unit * .07, '#8b929c']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(x + i * inner * .42, foot - tall - up);
        ctx.lineTo(x + i * inner * .42, foot - up);
      }
      for (const h of [.25, .65]) {
        ctx.moveTo(x - inner, foot - tall * h - up);
        ctx.lineTo(x + inner, foot - tall * h - up);
      }
      ctx.stroke();
    }
    ctx.restore();
    // The joints of the arch.
    ctx.beginPath();
    for (const a of [1.2, 1.4, 1.6, 1.8]) {
      const c = Math.cos(a * Math.PI), s = Math.sin(a * Math.PI);
      ctx.moveTo(x + c * inner, spring + s * inner * .8);
      ctx.lineTo(x + c * w, spring + s * (w * .8 + unit * .1));
    }
    line(unit * .05);
    ctx.restore();
    if (open > 0) {
      const y = sy(at.y, DOOR.sign), r = unit * .58 * (chosen ? 1.14 : 1);
      ctx.save();
      ctx.globalAlpha = open;
      if (chosen) glow(x, y, r * 2.4, '255,220,140', .6);
      drawSign(kind, x, y, r, boss);
      ctx.restore();
    }
  }

  // Seconds for an arrival's weight to rise once it is out of the floor, and for a dead one's to fall.
  const ARRIVE = .7, LEAVE = .9;
  // Zoom is eased as its logarithm, so these are shares of it a second: out fast, in slowly, and only
  // once the closer framing has held for HOLD seconds. Smaller differences than BAND are left alone.
  const OUT = 1.6, IN = .35, HOLD = .8, BAND = Math.log(1.08);
  // And never more than 3% in one frame, however much bout time the frame holds.
  const MOST = .029;

  // The spots a pack's camera frames. Each creature stands between the champion and itself by its
  // weight, so one arriving or dying moves the framed area a little at a time.
  function packSpots(duel, dt) {
    const hero = duel.fighters[0];
    return duel.fighters.map(f => {
      if (!f.kit.monster) return f;
      // Creatures of the opening lineup are there from the start; arrivals are counted once they are up.
      let w = weights.get(f.index) ?? (f.spawnUntil ? 0 : 1);
      if (!f.dead) w = emerged(duel, f) < 1 ? w : Math.min(1, w + dt / ARRIVE);
      // The bodies of the last moments stay in the picture of a finished bout.
      else if (duel.winner === null || (fallen.get(f.index)?.age ?? 9) >= 2.5) w = Math.max(0, w - dt / LEAVE);
      weights.set(f.index, w);
      return { x: mix(hero.x, f.x, ease(w)), y: mix(hero.y, f.y, ease(w)) };
    });
  }

  // Eases the zoom toward `wanted`: at rate 5, capped at `cap` a second and MOST a frame.
  function zoomToward(wanted, dt, cap) {
    const gap = Math.log(wanted / camera.zoom);
    camera.zoom *= Math.exp(Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-dt * 5)), cap * dt, MOST));
  }

  // Follows a pack without ever jumping. left to bottom is what should be in view, and `wanted` the
  // zoom that fits it.
  function followPack(duel, dt, wanted, left, right, top, bottom) {
    const hero = duel.fighters[0];
    const aim = () => {
      const roomX = Math.max(0, 12.4 - width / unit / camera.zoom / 2), roomY = Math.max(0, 7.6 - height / unit / camera.zoom / 2);
      return [clamp((left + right) / 2, -roomX, roomX), clamp((top + bottom) / 2, -roomY, roomY)];
    };
    // The first frame of a bout has nothing to ease from.
    if (!framing) {
      camera.zoom = wanted;
      [camera.x, camera.y] = aim();
      framing = true;
      return;
    }
    closerFor = wanted > camera.zoom * Math.exp(BAND) ? closerFor + dt : 0;
    const [tx, ty] = aim();
    // A champion left behind by a close-up is brought back at twice the usual rate, about 0.6 s.
    const follow = 1 - Math.exp(-dt * (heroSeen ? 3 : 6));
    camera.x += (tx - camera.x) * follow;
    camera.y += (ty - camera.y) * follow;
    // The view's centre is .55 above camera.y.
    const halfW = width / unit / camera.zoom / 2, halfH = height / unit / camera.zoom / 2, midY = hero.y * K - 1.2;
    let most = Infinity;
    if (heroSeen) {
      // The champion always stays in the picture: near an edge the camera pans after them first, and
      // only if they still cross it does it zoom out.
      const x0 = hero.x - .6, x1 = hero.x + .6, y0 = hero.y * K - 2.8, y1 = hero.y * K + .3, edge = .6;
      const hurry = 1 - Math.exp(-dt * 10);
      camera.x += (clamp(camera.x, x1 + edge - halfW, x0 - edge + halfW) - camera.x) * hurry;
      camera.y += (clamp(camera.y, y1 + edge - halfH + .55, y0 - edge + halfH + .55) - camera.y) * hurry;
      // A blink lands further off than any easing covers: never let the champion's middle past the edge.
      camera.x = clamp(camera.x, hero.x - halfW, hero.x + halfW);
      camera.y = clamp(camera.y, midY - halfH + .55, midY + halfH + .55);
      const needW = Math.max(x1 - camera.x, camera.x - x0), needH = Math.max(y1 - camera.y + .55, camera.y - .55 - y0);
      most = Math.min(width / unit / needW / 2, height / unit / needH / 2);
    }
    if (most < camera.zoom) zoomToward(Math.min(most, wanted), dt, OUT);
    else if (wanted < camera.zoom * Math.exp(-BAND)) zoomToward(wanted, dt, OUT);
    else if (closerFor >= HOLD) zoomToward(wanted, dt, IN);
    heroSeen ||= Math.abs(hero.x - camera.x) <= halfW && Math.abs(midY - camera.y + .55) <= halfH;
  }

  // Zooms in as far as both fighters stay fully in view, head to feet, clear of the HUD.
  function aimCamera(duel, dt, close, room) {
    // A pack's dead are left behind: the camera holds the champion and what still stands.
    const pack = isPack(duel), framed = pack ? packSpots(duel, dt) : duel.fighters;
    const xs = framed.map(f => f.x), ys = framed.map(f => f.y);
    // A fallen body stretches well past its feet, so leave more room once someone is down.
    const sprawl = duel.winner === null ? 0 : 1.5;
    const left = Math.min(...xs) - 2.4 - sprawl, right = Math.max(...xs) + 2.4 + sprawl;
    const top = Math.min(...ys) * K - 4.2, bottom = Math.max(...ys) * K + 1.4 + sprawl;
    // Held 10% further out than a tight fit, so the fight has room around it.
    const fit = Math.min(width / unit / (right - left), height / unit / (bottom - top)) / 1.1;
    const portrait = isPortrait();
    if (room) {
      // The room at rest: every door with its sign, the stair and the champion.
      const xs = [...room.doors.map(p => p.x), room.stair.x, duel.fighters[0].x];
      const x0 = Math.min(...xs) - 1.4, x1 = Math.max(...xs) + 1.4;
      const y0 = Math.min(...room.doors.map(p => p.y * K - (DOOR.sign + .9) * Z)), y1 = room.stair.y * K + 1.2;
      const near = 1 - Math.exp(-dt * 4);
      camera.zoom += (Math.min(width / unit / (x1 - x0), height / unit / (y1 - y0), portrait ? 2.85 : 1.29) - camera.zoom) * near;
      camera.x += ((x0 + x1) / 2 - camera.x) * near;
      // The view's centre sits .55 above the middle of the canvas (see draw).
      camera.y += ((y0 + y1) / 2 + .55 - camera.y) * near;
      return;
    }
    const zoom = portrait ? Math.min(fit, duel.winner === null ? 2.85 : 2.45)
      : clamp(fit, 1 / 1.1, duel.winner === null ? 1.29 : 1.18);
    // Never pan far enough to show past the painted scenery.
    const roomX = Math.max(0, 12.4 - width / unit / zoom / 2), roomY = Math.max(0, 7.6 - height / unit / zoom / 2);
    const tx = clamp((left + right) / 2, -roomX, roomX);
    const ty = clamp((top + bottom) / 2, -roomY, roomY);
    const follow = 1 - Math.exp(-dt * 3);
    const kill = finisher && finisher.age < FINISH ? { x: finisher.who.x + finisher.dx, y: finisher.who.y + finisher.dy } : null;
    if (close && !reducedMotion) {
      // In on the boss: a meant close-up, but still no faster than the camera ever goes out.
      const near = 1 - Math.exp(-dt * 6);
      camera.x += (clamp(close.x, -roomX - 3, roomX + 3) - camera.x) * near;
      camera.y += (clamp(close.y * K - 1.2, -roomY - 2, roomY) - camera.y) * near;
      zoomToward(portrait ? 2.6 : 1.7, dt, OUT);
      heroSeen = false;
      return;
    }
    if (kill && !reducedMotion) {
      // The slow motion slows the camera too, so it leans in on a kill faster.
      const near = 1 - Math.exp(-dt * 9), by = portrait ? 3.5 : 1.6;
      camera.x += (clamp(kill.x, -roomX - 3, roomX + 3) - camera.x) * near;
      camera.y += (clamp(kill.y * K - 1.2, -roomY - 2, roomY) - camera.y) * near;
      camera.zoom += (by - camera.zoom) * near;
      heroSeen = false;
      return;
    }
    if (pack) {
      followPack(duel, dt, zoom, left, right, top, bottom);
      return;
    }
    camera.x += (tx - camera.x) * follow;
    camera.y += (ty - camera.y) * follow;
    camera.zoom += (zoom - camera.zoom) * follow;
    // After the zoom on a kill the camera eases back out; the clamp would snap it there.
    if (portrait && !(finisher && !reducedMotion)) {
      // Follow a dash smoothly, but give a retreating fighter room immediately at either edge.
      const halfWidth = Math.max(right - camera.x, camera.x - left);
      const halfHeight = Math.max(bottom - camera.y + .55, camera.y - top - .55);
      camera.zoom = Math.min(camera.zoom, width / (2 * unit * halfWidth), height / (2 * unit * halfHeight));
    }
  }

  // walk: { dx, stride, speed } shows the first fighter walking in or out, dx units from where they stand.
  // intro: 0 to 1 through the boss's introduction. fade: how black the screen is.
  // doors: { kinds, open, chosen, rest } draws the catacomb doors and stair; at rest the camera holds them.
  function draw(duel, dt, { debug = false, pose, rigs, previewSprite, fighterSprite, walk, intro, fade = 0, bare = false, doors, unseen = false } = {}) {
    if (walk) {
      const hero = duel.fighters[0];
      duel = { ...duel, fighters: [{ ...hero, x: hero.x + walk.dx, vx: walk.speed, vy: 0, gait: 1, stride: walk.stride, action: null, dash: null }, ...duel.fighters.slice(1)] };
    }
    // A bout on another map, or a room with other litter, repaints the scenery for it. A catacomb
    // room opened on its own (fight.html?map=) is dressed too.
    const map = duel.map && maps[duel.map] ? duel.map : mapKey;
    const wanted = duel.dress ?? (maps[map].litter ? { kind: maps[map].gate ? 'boss' : 'fight', seed: [...map].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7) >>> 0 } : null);
    const wantedKey = wanted ? `${wanted.kind}.${wanted.seed}` : '';
    if (map !== mapKey || wantedKey !== dressKey) {
      mapKey = map;
      arena = maps[mapKey];
      dress = wanted;
      dressKey = wantedKey;
      sized = false;
    }
    if (!sized || canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
    if (!sized) return;
    const pack = !pose && isPack(duel);
    const boss = pack ? duel.fighters.find(isBoss) : null;
    const meeting = intro !== undefined && boss;
    updateEffects(dt, duel);
    const way = doors ? places(doors.kinds.length) : null;
    const resting = way && doors.rest;
    // The last 0.6 s of the introduction already ease back to the fight, so the champion is in view
    // when it starts.
    aimCamera(duel, dt, meeting && intro < .7 && boss, resting && way.doors.length ? way : null);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#050f17';
    ctx.fillRect(0, 0, width, height);
    const z = pose?.zoom ?? camera.zoom;
    // A paused frame or hit stop must keep the previous camera transform.
    if (dt > 0) {
      shakeX = rand(-shake, shake);
      shakeY = rand(-shake, shake);
    }
    const jx = shakeX * unit * .5, jy = shakeY * unit * .5;
    Object.assign(view, { x: width / 2 - camera.x * unit * z, y: height / 2 + unit * .55 * z - camera.y * unit * z, z });
    // tools/pack-camera.html plays thousands of rooms and only asks where the camera went.
    if (unseen) return;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (view.x + jx), dpr * (view.y + jy));
    if (apron) ctx.drawImage(apron, beyond.x * unit, beyond.y * unit, beyond.w * unit, beyond.h * unit);
    ctx.drawImage(floor, bounds.x * unit, bounds.y * unit, bounds.w * unit, bounds.h * unit);
    ctx.drawImage(decals, bounds.x * unit, bounds.y * unit, bounds.w * unit, bounds.h * unit);
    const scenery = theme();
    scenery.back(duel);
    if (pose) {
      // Keep the live projection and sprite scale, with a quiet floor behind the silhouettes.
      ctx.fillStyle = 'rgba(5, 15, 23, .65)';
      ctx.fillRect(bounds.x * unit, bounds.y * unit, bounds.w * unit, bounds.h * unit);
      for (const f of duel.fighters) {
        if (previewSprite?.index === f.index) {
          if (previewSprite.frame) blit(previewSprite.frame, f.x, f.y);
        } else {
          drawFighter(duel, f, pose, rigs?.[f.index]);
        }
      }
      return;
    }
    // Screen-space framing, over the scenery and under everything that fights.
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(vignette, 0, 0, width, height);
    ctx.restore();
    if (way) drawStair(way.stair, resting && doors.chosen === way.doors.length);
    // The boss raises its heads and howls while it is introduced.
    const howling = meeting && intro > .3 && intro < .9
      ? intro < .55 ? { anim: 'windup', shape: boss.kit.roar, progress: (intro - .3) / .25 } : { anim: 'active', shape: boss.kit.roar, progress: (intro - .55) / .35 }
      : null;
    const poseOf = f => f === boss && howling ? howling : pose;
    castShadows(duel, poseOf, rigs, fighterSprite);
    for (const trap of duel.traps ?? []) trapFloor(duel, trap);
    for (const w of duel.warnings ?? []) warningMark(w, duel.time);
    duel.fighters.forEach(telegraph);
    duel.fighters.forEach(f => footing(f, duel));
    duel.fighters.forEach(f => signatureRings(duel, f));
    duel.fighters.forEach(f => rootMark(duel, f));
    duel.fighters.forEach(furyGlow);

    const hero = pack ? duel.fighters[0] : null;
    let covered = false;
    if (howling && intro >= .55 && !risen.has('howl')) { risen.add('howl'); howl(boss, 4, bossColors[boss.kit.monster]); }
    const items = duel.fighters.map(f => ({ y: f.y, draw: () => {
      // A creature in front of the champion turns see-through, as tall stone does.
      const hiding = hero && covers(f, hero);
      covered ||= hiding;
      if (hiding) ctx.globalAlpha = .55;
      drawFighter(duel, f, poseOf(f), rigs?.[f.index], fighterSprite);
      ctx.globalAlpha = 1;
    } }));
    if (boss?.kit.monster === 'gate-hound' && !boss.dead && !boss.haste && emerged(duel, boss) >= 1) items.push({ y: boss.y - .02, draw: () => drawChains(boss, dt) });
    for (const trap of duel.traps ?? []) items.push({ y: trap.y + (trap.kind === 'masonry' ? .4 : -.05), draw: () => trapAbove(duel, trap) });
    way?.doors.forEach((at, i) => items.push({
      y: at.y,
      draw: () => drawDoor(at, doors.kinds[i], doors.open, resting && doors.chosen === i,
        !resting && duel.fighters.some(f => !f.dead && f.y < at.y && f.y > at.y - 4 && Math.abs(f.x - at.x) < 1.6), doors.boss)
    }));
    for (const piece of obstacleArt) {
      items.push({
        y: piece.depth,
        draw: () => {
          // Tall stone fades when someone stands behind it, and a column's fire with it. The flame is
          // several layers on top of each other, so each has to go much fainter than the stone.
          const base = piece.depth - .2;
          const hiding = piece.tall && duel.fighters.some(f => f.y < base && f.y > base - 3 && f.x > piece.x0 - 1.2 && f.x < piece.x1 + 1.2);
          const aim = hiding ? 1 : 0;
          piece.faded = clamp(aim, (piece.faded ?? aim) - dt * 5, (piece.faded ?? aim) + dt * 5);
          ctx.globalAlpha = 1 - .5 * piece.faded;
          ctx.drawImage(piece.canvas, sx(piece.x) + piece.left * unit, sy(piece.y) + piece.top * unit, piece.w * unit, piece.h * unit);
          ctx.globalAlpha = 1;
          piece.live?.(1 - .8 * piece.faded);
        }
      });
    }
    for (const [bx, by, ...colors] of scenery.braziers) {
      // Braziers stand at the edge of the floor, however big it is.
      const x = bx * arena.a / 10.2, y = by * arena.b / 6.9;
      items.push({ y, draw: () => brazier(x, y, ...colors) });
    }
    for (const g of ghosts) for (const shot of g.shots) {
      items.push({
        y: shot.y - .01,
        draw: () => {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (g.swift ? .5 : g.roll ? .16 : .28) * (1 - shot.age / (g.swift ? .34 : .22));
          blit(shot.sprite, shot.x, shot.y);
          ctx.restore();
        }
      });
    }
    for (const p of duel.projectiles) items.push({ y: p.y, draw: () => drawProjectile(p, duel) });
    lobs(duel, items);
    drawCasts(duel, dt, items);
    items.sort((a, b) => a.y - b.y).forEach(item => item.draw());
    if (covered && shown[0]) outline(shown[0], hero.x, hero.y);

    scenery.front();
    drawTrails();
    ctx.save();
    for (const p of particles) {
      ctx.globalCompositeOperation = p.glowing ? 'lighter' : 'source-over';
      ctx.globalAlpha = clamp(2 * (1 - p.age / p.life), 0, 1);
      const x = sx(p.x), y = sy(p.y, p.z);
      ctx.beginPath();
      if (p.stain) {
        // Blood in flight is a short stroke along the way it is going.
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = p.size * unit * 1.5;
        ctx.moveTo(x - p.vx * .045 * unit, y - (p.vy * K - p.vz * Z) * .045 * unit);
        ctx.lineTo(x + .01, y);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.arc(x, y, p.size * unit, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of rings) {
      if (r.age < 0) continue;
      const t = r.age / r.life;
      const radius = mix(r.r, r.to, 1 - (1 - t) ** 2) * unit;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = unit * .14 * (1 - t) + 1;
      ctx.beginPath();
      ctx.ellipse(sx(r.x), sy(r.y, r.z), radius, radius * (r.z > .6 ? 1 : K), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    scenery.motes();

    const place = labelLayout();
    // A pack's dead and living creatures carry their own thin bars.
    const panels = pack ? [] : namePanels();
    if (pack) for (const f of duel.fighters) {
      if (f.kit.monster) creatureBar(duel, f);
      else if (!resting) labelFighter(f, place, bare);
    } else if (!resting) fighterBars(duel, dt, place, panels);
    for (const f of duel.fighters) fearMark(duel, f);
    if (debug) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      for (const body of [...duel.fighters.map(f => [f.x, f.y, root.HadesSim.radius]), ...arena.obstacles.filter(o => o.x2 === undefined).map(p => [p.x, p.y, p.r])]) {
        groundPath(circle(...body));
        ctx.stroke();
      }
      // Walls: a line with rounded ends; low ones dashed.
      for (const o of arena.obstacles) {
        if (o.x2 === undefined && !o.low) continue;
        ctx.setLineDash(o.low ? [4, 4] : []);
        if (o.x2 === undefined) groundPath(circle(o.x, o.y, o.r));
        else {
          const a = Math.atan2(o.y2 - o.y, o.x2 - o.x);
          groundPath([...Array.from({ length: 13 }, (_, i) => [o.x2 + Math.cos(a - Math.PI / 2 + i / 12 * Math.PI) * o.r, o.y2 + Math.sin(a - Math.PI / 2 + i / 12 * Math.PI) * o.r]),
            ...Array.from({ length: 13 }, (_, i) => [o.x + Math.cos(a + Math.PI / 2 + i / 12 * Math.PI) * o.r, o.y + Math.sin(a + Math.PI / 2 + i / 12 * Math.PI) * o.r])]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      groundPath(Array.from({ length: 60 }, (_, i) => [Math.cos(i / 60 * 6.283) * arena.a, Math.sin(i / 60 * 6.283) * arena.b]));
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    // Give fresh hits priority when the camera leaves little headroom.
    const calls = floaters.slice().reverse().sort((a, b) => Number(/^\d+$/.test(b.text)) - Number(/^\d+$/.test(a.text)));
    for (const f of calls) {
      const pop = 1 + Math.max(0, .12 - f.age) * 1.6;
      const limit = /^\d+$/.test(f.text) ? 32 : 19;
      const size = clamp(unit * .42 * f.size * pop * z, 12, limit) / z;
      ctx.font = `900 ${size}px "Trebuchet MS", "Avenir Next", sans-serif`;
      const w = Math.max(ctx.measureText(f.text).width, ctx.measureText(f.tag).width * .5) + size * .4;
      const h = size * (f.tag ? 1.95 : 1.36);
      // A number starts over its own target's head; the bars there push it on up.
      let at = sy(f.y, f.high ?? 3.7) - (f.age * .72 + .1) * unit - h;
      at = behind(panels, sx(f.x), at, w, h) ?? at;
      const pos = place(sx(f.x), at, w, h);
      if (!pos) continue;
      const x = pos.x, y = pos.y + size;
      ctx.globalAlpha = clamp((f.life - f.age) * 3, 0, 1);
      ctx.strokeStyle = ink;
      ctx.lineWidth = size * .24;
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
      if (f.tag) {
        ctx.font = `800 ${size * .48}px "Trebuchet MS", sans-serif`;
        ctx.strokeText(f.tag, x, y + size * .6);
        ctx.fillStyle = '#fff';
        ctx.fillText(f.tag, x, y + size * .6);
      }
      ctx.globalAlpha = 1;
    }
    // Screen space again for the boss's bar and name, and the fade.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (boss && !boss.dead && !meeting && emerged(duel, boss) >= 1) bossBar(boss);
    if (meeting) nameCard(boss, intro);
    if (fade > 0) {
      ctx.fillStyle = `rgba(2,5,9,${Math.min(1, fade)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function reset() {
    bars.clear();
    struck.clear(); warded.clear(); furious.clear(); chainEnds.clear(); risen.clear();
    casts = [];
    particles = []; floaters = []; trails = []; ghosts = []; rings = []; pools = []; impacts = []; braced.clear(); marks = new Map(); sigCalled = new Map();
    fallen.clear();
    finisher = null;
    weights.clear();
    closerFor = 0;
    framing = false;
    heroSeen = true;
    shake = shakeX = shakeY = 0;
    excitement = 0;
    Object.assign(camera, { x: 0, y: 0, zoom: 1 });
    if (decalCtx) decalCtx.clearRect(bounds.x, bounds.y, bounds.w, bounds.h);
    spilled.clear(); shoved.clear(); smears = []; dried = 0;
  }

  function init(element) {
    canvas = element;
    ctx = canvas.getContext('2d');
    resize();
    root.addEventListener('resize', resize);
  }

  // A copy for tools: nothing outside can move the camera.
  root.HadesRender = { init, draw, onEvent, blowKind, reset, resize, places, screen, route, colors: looks, get camera() { return { ...camera }; } };
})(this);
