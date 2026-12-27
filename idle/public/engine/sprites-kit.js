// The brushes of the sprite painter: its shared state, the measures and colors, the vector helpers, the
// projection and the inked shapes. sprites.js and the sprites-*.js files are one painter: each adds to
// root.HadesPaint, and they load in the order sprites.js lists.
(function (root) {
  const Painter = root.HadesPaint = {};

  const { weapons, shields } = root.HadesData;

  const K = .64;          // floor depth foreshortening, matching the camera
  const Z = .80;          // apparent height of one unit
  const SIZE = 1.38;      // fighters are painted a little larger than their collision circle
  const DIRECTIONS = 16;
  const strideLength = 2.1;

  const ink = '#0a0710';
  const looks = [
    { main: '#c3283a', deep: '#6d1230', light: '#ff6a52', trim: '#ffc54d', skin: '#f0b186', shade: '#a8604f',
      hair: '#231022', rim: '#ff9a5a', eye: '#ffe45c', glow: '255,120,80' },
    { main: '#2275d6', deep: '#15306e', light: '#55c2ff', trim: '#e9f6ff', skin: '#d39a78', shade: '#85505a',
      hair: '#f4ecd6', rim: '#7ff0ff', eye: '#a9fbff', glow: '110,190,255' }
  ];
  const metal = { steel: '#d3e2ea', edge: '#ffffff', dark: '#5c7080', iron: '#8497a8', gold: '#e0a93f', goldDeep: '#8a5a22', wood: '#7a432c' };

  const SAND = .07;       // how high a tip resting on the sand lies, in world units

  const makeCanvas = () => document.createElement('canvas');
  const work = makeCanvas(), mask = makeCanvas(), solid = makeCanvas();
  const m = mask.getContext('2d'), s = solid.getContext('2d');
  const paint = work.getContext('2d');
  const PS = Painter.state = {
    g: paint,          // the context the brushes paint on
    res: 80,           // pixels per world unit
    ox: 0, oy: 0,      // where the fighter's feet fall on the painting
    lw: .028, fw: .06, // ink widths in world units; champions are inked finer so their smaller shapes stay readable
    lights: [],        // queued glows
    late: [],          // motion trails, drawn after the ink outline so they stay pale
    keptAny: false, masking: false,
    // Set while a fallen body is baked, so blades, bow limbs and cords lie on the sand instead of
    // turning toward the camera or hanging.
    lying: false,
    // Set, with lying, while a staggered fighter's weapon is drawn, so its chain or sling drapes on the sand.
    resting: false
  };

  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  // Loose bits (keys, tufts, ribbons) lie on the sand rather than hang through it.
  const aboveSand = v => v[2] < SAND / 2 ? [v[0], v[1], SAND / 2] : v;
  const handBow = key => key === 'recurve' || key === 'longbow';
  const hasFinish = key => ['rapier', 'longbow', 'heavycrossbow'].includes(key);

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = v => { const size = Math.hypot(...v) || 1; return v.map(x => x / size); };

  // Two-bone limb: places the middle joint so both bones keep their length, bending toward the
  // hint the pose gives for that joint.
  function bend(a, b, hint, l1, l2) {
    const span = sub(b, a);
    const full = Math.hypot(...span) || 1;
    const dir = span.map(v => v / full);
    const d = Math.min(full, (l1 + l2) * .999);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let pole = sub(hint, lerp(a, b, .5));
    const along = pole.reduce((sum, v, i) => sum + v * dir[i], 0);
    pole = pole.map((v, i) => v - dir[i] * along);
    const size = Math.hypot(...pole) || 1;
    return a.map((v, i) => v + dir[i] * x + pole[i] / size * h);
  }

  // Tilts a weapon up about the hand until a tip `reach` along it rests on the sand, keeping its length.
  function onSand(hand, aim, reach) {
    if (hand[2] + aim[2] * reach >= SAND) return aim;
    const up = (SAND - hand[2]) / reach;
    const flat = Math.sqrt(Math.max(0, Math.hypot(...aim) ** 2 - up * up)) / (Math.hypot(aim[0], aim[1]) || 1);
    return [aim[0] * flat, aim[1] * flat, up];
  }

  // Where the end of a slack chain or cord comes to rest: down on the sand and out along the weapon,
  // or hanging straight if it is too short to reach.
  function slack(from, aim, length, height = SAND) {
    const drop = Math.min(length, Math.max(0, from[2] - height));
    const out = Math.sqrt(length * length - drop * drop) / (Math.hypot(aim[0], aim[1]) || 1);
    return [from[0] + aim[0] * out, from[1] + aim[1] * out, from[2] - drop];
  }

  // Draws or measures a held weapon. Staggered, it rests on the sand the way a dropped one lies,
  // blades and bow limbs flat.
  function atRest(p, draw) {
    const was = [PS.lying, PS.resting];
    if (p.droop) PS.lying = PS.resting = true;
    const out = draw();
    [PS.lying, PS.resting] = was;
    return out;
  }

  // ---- Painting ----

  const px = v => (v[0]) * PS.res + PS.ox;
  const py = v => (v[1] * K - v[2] * Z) * PS.res + PS.oy;

  function poly(points, color, line = true) {
    PS.g.beginPath();
    points.forEach((v, i) => PS.g[i ? 'lineTo' : 'moveTo'](px(v), py(v)));
    PS.g.closePath();
    PS.g.fillStyle = color;
    PS.g.fill();
    if (!line) return;
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * (line === true ? PS.lw : line);
    PS.g.lineJoin = 'round';
    PS.g.stroke();
  }

  function disc(v, r, color, line = true) {
    PS.g.beginPath();
    PS.g.arc(px(v), py(v), r * PS.res, 0, Math.PI * 2);
    PS.g.fillStyle = color;
    PS.g.fill();
    if (!line) return;
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * PS.lw;
    PS.g.stroke();
  }

  // fresh = false adds the shape to the current path, for building a clip from several shapes.
  function taperPath(a, b, wa, wb, fresh = true) {
    const ax = px(a), ay = py(a), bx = px(b), by = py(b);
    const angle = Math.atan2(by - ay, bx - ax);
    if (fresh) PS.g.beginPath();
    else PS.g.moveTo(ax + Math.cos(angle + Math.PI / 2) * wa * PS.res / 2, ay + Math.sin(angle + Math.PI / 2) * wa * PS.res / 2);
    PS.g.arc(ax, ay, wa * PS.res / 2, angle + Math.PI / 2, angle - Math.PI / 2);
    PS.g.arc(bx, by, wb * PS.res / 2, angle - Math.PI / 2, angle + Math.PI / 2);
    PS.g.closePath();
  }

  // Several segments inked as one body part: every outline first, then every fill, so the joints
  // melt together instead of showing a ring. Each segment is [from, to, fromWidth, toWidth, color].
  function fused(segments) {
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * PS.fw;
    for (const [a, b, wa, wb] of segments) { taperPath(a, b, wa, wb); PS.g.stroke(); }
    for (const [a, b, wa, wb, color] of segments) { taperPath(a, b, wa, wb); PS.g.fillStyle = color; PS.g.fill(); }
  }

  // A tapered, round-ended shape from a to b: the basic brush stroke of a limb.
  function taper(a, b, wa, wb, color, line = true) {
    taperPath(a, b, wa, wb);
    PS.g.fillStyle = color;
    PS.g.fill();
    if (!line) return;
    PS.g.strokeStyle = ink;
    PS.g.lineWidth = PS.res * PS.lw;
    PS.g.stroke();
  }

  function stroke(points, width, color) {
    PS.g.beginPath();
    points.forEach((v, i) => PS.g[i ? 'lineTo' : 'moveTo'](px(v), py(v)));
    PS.g.strokeStyle = color;
    PS.g.lineWidth = width * PS.res;
    PS.g.lineCap = PS.g.lineJoin = 'round';
    PS.g.stroke();
  }

  const weaponLength = { khopesh: 1.32, tidelance: 1.87, rapier: 1.59, longbow: 1.2, heavycrossbow: 1.0, katar: .75, glaive: 1.95, sling: .7, hammer: 1.15, falx: 1.4, flail: 1.05, trident: 2.0, gladius: .95, pilum: 1.25, recurve: .9, sica: .95, sword: 1.2, greatsword: 1.75, spear: 1.85, axe: 1.15, mace: 1.3, maul: 1.4, staff: 1.25, crossbow: 1.0, bow: 1.0 };

  // ---- Champions ----
  // Varro the murmillo and Cassian the archer are fixed characters with their own, finer drawing:
  // thinner ink, smaller armor pieces, faces and gear that read at the arena camera distance.

  const champ = {
    murmillo: {
      skin: '#dca077', shade: '#a2603f', deep: '#6e3a26', glint: 'rgba(255,226,190,.55)', scar: '#f3cdb0',
      bronze: '#d39a3e', bronzeDeep: '#7d5020', bronzeLight: '#ffdc8c', linen: '#efe2c4', linenShade: '#b9a684', leather: '#5b3322'
    },
    sagittarius: {
      skin: '#c8906a', shade: '#8f5840', deep: '#5e3524', glint: 'rgba(255,220,190,.45)', beard: '#2a1a14',
      leather: '#7a4a2c', leatherDeep: '#43271a', leatherLight: '#b47c4c', cloth: '#352f42', clothShade: '#211c2b',
      scale: '#c2cfd5', scaleDeep: '#6b7c86', bronze: '#cf963c', bronzeLight: '#ffd88a', fletch: '#f2ead8'
    }
  };
  const isChampion = kit => !!champ[kit];
  // Short blades ride sheathed at the hip; other spares go on the back.
  const stowedAtHip = ['gladius', 'sica'];

  const clamp01 = t => Math.min(1, Math.max(0, t));

  // Up along the weapon's own plane, for bows held upright.
  function upOf(aim, side) {
    const u = [aim[1] * side[2] - aim[2] * side[1], aim[2] * side[0] - aim[0] * side[2], aim[0] * side[1] - aim[1] * side[0]];
    const size = Math.hypot(...u) || 1;
    return u.map(v => v / size * (u[2] < 0 ? -1 : 1));
  }

  // The bow's own frame: A along the shot, U along the limbs, L across them. The bow is rolled
  // around the arrow so its plane turns toward the high camera: canted when the shot runs toward
  // or away from the camera, leaning back a little when it crosses the screen, and never edge-on.
  // Lengths in bow units (the aim vector's length): brace height, full draw to the cheek, arrow.
  // The blade or hammer face lies just inside the full outline of the weapon.
  const edgeLength = weapon => weaponLength[weapon] - .12;
  const CANT = .75, BRACE = .2, FULL_DRAW = .7, ARROW = .82;
  // Position of the support hand along the held weapon, measured from the main hand.
  const supportGrips = { tidelance: .26, glaive: .26, maul: .34, greatsword: -.24, spear: .26, trident: .26,
    falx: .26, longbow: BRACE, heavycrossbow: .44, crossbow: .42, bow: .42, recurve: BRACE };
  const CAM = [0, Z / Math.hypot(Z, K), K / Math.hypot(Z, K)];   // toward the camera
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function bowAxes(aim, side, cant = CANT) {
    const s = Math.hypot(...aim) || 1;
    const A = aim.map(v => v / s);
    const up = upOf(aim, side);
    const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // Limbs at right angles to both the arrow and the line of sight show the bow's full face.
    let face = cross(A, CAM);
    const size = Math.hypot(...face);
    let U = up;
    if (PS.lying) {
      // A dropped bow lies on its side, limbs along the floor.
      const k = Math.hypot(...side) || 1;
      U = side.map(v => v / k);
    } else if (cant && size > 1e-3) {
      face = face.map(v => v / size);
      // Keep the top limb up; if that's a tie, cant it toward the drawing hand.
      if (d(face, up) + .3 * d(face, side) / (Math.hypot(...side) || 1) < 0) face = face.map(v => -v);
      const k = cant * Math.min(1, size / .35);
      U = up.map((v, i) => v + face[i] * k);
      const l = Math.hypot(...U);
      U = U.map(v => v / l);
    }
    return { A, s, U, L: cross(A, U) };
  }

  Object.assign(Painter, {
    makeCanvas, work, paint, ease, handBow, weapons, DIRECTIONS, mix, add, BRACE, clamp01, lerp, sub, isChampion,
    SIZE, strideLength, unit, dot, cross, CAM, supportGrips, onSand, weaponLength, edgeLength, FULL_DRAW, bend, px, py,
    slack, SAND, taper, disc, stroke, ink, poly, aboveSand, upOf, metal, champ, Z, K, shields, fused, looks,
    taperPath, atRest, bowAxes, CANT, ARROW, stowedAtHip, mask, m, solid, s, hasFinish
  });
})(this);
