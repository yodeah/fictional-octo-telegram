// The renderer's shared state and the small things every part draws with: the canvas, the
// camera and its projection, and the inked primitives. render.js and the other render-*.js files
// are one renderer: each adds to root.HadesDraw, and they load in the order render.js lists.
(function (root) {
  const D = root.HadesDraw = {};
  const { weapons, shields, spells, maps, moves } = root.HadesData;
  const Sprites = root.HadesSprites;

  const K = .64;      // how much floor depth is foreshortened
  const Z = .80;      // how tall one unit of height appears
  const ink = '#0b1116';
  const looks = Sprites.looks;
  const steel = '#c9d6dc', gold = '#d9a84e';
  const reducedMotion = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const bounds = { x: -15, y: -10, w: 30, h: 20 }; // painted area, in screen units
  // A tall canvas gets a camera that zooms in much further, so it needs finer art.
  const isPortrait = () => S.height >= S.width * .88;
  // Pixels in one scenery layer on a phone, about 17 MB. There are two: the floor and the blood.
  const MAX_SCENERY = 4.2e6;
  // A tall camera pulls back past the painted area, so far sky and water lie behind it, painted coarsely.
  const beyond = { x: -15, y: -20, w: 30, h: 40 };
  const APRON_RES = 16;
  const camera = { x: 0, y: 0, zoom: 1 };
  const fallen = new Map();
  const shown = [];
  const FINISH = .35; // seconds of bout time, about 1.1 s on screen in the slow motion
  // The camera of a catacomb bout. How much each creature counts in the framing, 0 to 1, by index; how
  // long a closer framing has been possible; whether there is a framing to ease from yet; and whether
  // the champion was in the picture last frame.
  const weights = new Map();
  const bursts = new Map();
  // When each fighter last blocked or parried, for the braced pose.
  const braced = new Map();
  const reactions = new WeakMap();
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
  const dusk = () => D.theme().dusk;
  const SCENE_LINE = .6; // scenery outlines, as a share of the widths written beside each shape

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

  // ---- Projection and primitives ----

  const sx = x => x * S.unit;
  const sy = (y, z = 0) => (y * K - z * Z) * S.unit;
  const point = p => [sx(p[0]), sy(p[1], p[2])];

  // An inked limb: a round-capped line with an outline, optionally bent through several joints.
  function limb(points, thickness, color, shine = true) {
    const path = points.map(point);
    S.ctx.lineCap = S.ctx.lineJoin = 'round';
    const stroke = (w, c, dx = 0) => {
      S.ctx.strokeStyle = c;
      S.ctx.lineWidth = w;
      S.ctx.beginPath();
      path.forEach(([x, y], i) => S.ctx[i ? 'lineTo' : 'moveTo'](x + dx, y + dx));
      S.ctx.stroke();
    };
    stroke(thickness * S.unit + Math.max(2.4, S.unit * .075), ink);
    stroke(thickness * S.unit, color);
    if (shine && thickness > .09) stroke(thickness * S.unit * .28, 'rgba(255,245,220,.24)', -thickness * S.unit * .22);
  }

  function shape(points, color, outline = true) {
    S.ctx.beginPath();
    points.map(point).forEach(([x, y], i) => S.ctx[i ? 'lineTo' : 'moveTo'](x, y));
    S.ctx.closePath();
    S.ctx.fillStyle = color;
    S.ctx.fill();
    if (!outline) return;
    S.ctx.strokeStyle = ink;
    S.ctx.lineWidth = Math.max(1.2, S.unit * .04);
    S.ctx.lineJoin = 'round';
    S.ctx.stroke();
  }

  function orb(p, radius, color, outline = true) {
    const [x, y] = point(p);
    S.ctx.beginPath();
    S.ctx.arc(x, y, radius * S.unit, 0, Math.PI * 2);
    S.ctx.fillStyle = color;
    S.ctx.fill();
    if (!outline) return;
    S.ctx.strokeStyle = ink;
    S.ctx.lineWidth = Math.max(1.3, S.unit * .045);
    S.ctx.stroke();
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
    const before = S.ctx.globalAlpha;
    S.ctx.globalAlpha = before * Math.min(1, alpha);
    S.ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
    S.ctx.globalAlpha = before;
  }

  const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');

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

  // What more than one part reads or changes: the canvas and its size, the loaded map and its painted
  // layers, and everything a bout leaves on screen.
  const S = D.state = {
    // The map being shown; draw() switches it to the bout's and repaints the scenery.
    arena: maps.temple, mapKey: 'temple',
    canvas: undefined, ctx: undefined, width: 0, height: 0, unit: 40, dpr: 1,
    floor: undefined, apron: undefined, decals: undefined, decalCtx: undefined, brazierSprite: undefined, obstacleArt: [],
    // A page's own surroundings instead of the map's painted ones (see init in render.js), or null in the game.
    stage: null,
    // the map, dressing and resolution the floor was last painted at
    painted: '',
    // What a catacomb room has lying about: { kind, seed }, or null in an arena.
    dress: null, dressKey: '',
    particles: [], floaters: [], trails: [], ghosts: [], rings: [], pools: [],
    // Lingering signature marks by fighter index (until a duel time): undertow, moored, smoke. The name
    // of a signature is called out at most once every few seconds per fighter.
    marks: new Map(), sigCalled: new Map(), dripAt: 0,
    shake: 0, shakeX: 0, shakeY: 0, clock: 0,
    vignette: undefined, fallArt: undefined, mistArt: undefined, shaftArt: undefined, shadeArt: undefined,
    excitement: 0,
    // The blow that settled the bout, which the camera leans in on: { who, dx, dy, age }.
    finisher: null,
    closerFor: 0, framing: false, heroSeen: true,
    impacts: [],
    // Catacomb bouts (any creature in them): the last rival each fighter struck, the wards and furies
    // already seen, where the boss's chains drag, and when its howl last rang.
    inPack: false,
    // Boss spells that leave something to see for a moment: flames along a lane, pillars of light, a
    // taut chain, a cold fan.
    casts: [],
    // The light and dark edges, chips and cracks of cut stone; set per map by paintFloor.
    tones: undefined,
    // Lava texture slid across the pit each frame.
    lavaArt: undefined,
    // Cracks in the temple floor where the light below breathes in and out.
    cracks: [],
    // Bodies dragging through blood: who is rolling or dashing out of it, and where each fighter was
    // last hit from, in case that blow slams them into a wall.
    smears: [], dried: 0
  };

  Object.assign(D, {
    bounds, noise, K, ellipsePath, shapeAt, dusk, blob, beyond, gold, Z, SCENE_LINE, makeCanvas, mix,
    bursts, looks, isPortrait, sx, glow, clamp, MAX_SCENERY, APRON_RES, Sprites, sy, glowStamp, fallen,
    fallTime, moves, weapons, reactions, braced, shields, shown, emerged, ease, spells, hexRgb, shape,
    orb, reducedMotion, ink, rand, headroom, isPack, struck, risen, isBoss, bossColors, chainEnds,
    warded, furious, limb, steel, camera, weights, FINISH, maps
  });
})(this);
