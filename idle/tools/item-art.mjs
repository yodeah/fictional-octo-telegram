// Inventory paintings for the hundred uniques (docs/items-100.md), as SVG rendered to 384 px JPGs.
//   node tools/item-art.mjs [key ...]        writes src/ui/art/items/<type>.jpg (relics relic.<id>.jpg)
//   node tools/item-art.mjs --sheet          also writes a contact sheet to the scratch folder it prints
// Needs Google Chrome (headless) and macOS sips. The look follows the first thirty: a dark ground, a
// soft glow in the item's own colour, flat inked shapes with a light grain and a top-left sheen.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../src/ui/art/items/', import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const INK = '#140b0a';

// ---------- primitives ----------
let defs = new Map();
const def = (id, body) => { defs.set(id, body); return `url(#${id})`; };
const P = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
const L = pts => 'M' + pts.map(p => p.join(' ')).join('L');
const path = (d, fill, o = {}) => `<path d="${d}" fill="${fill}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 4}" stroke-linejoin="round" stroke-linecap="round"${o.op ? ` opacity="${o.op}"` : ''}/>`;
const poly = (pts, fill, o) => path(P(pts), fill, o);
const line = (pts, color, w = 4, o = {}) => `<path d="${L(pts)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o.op ? ` opacity="${o.op}"` : ''}/>`;
const inkLine = (pts, color, w) => line(pts, INK, w + 6) + line(pts, color, w);
const circ = (x, y, r, fill, o = {}) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 4}"${o.op ? ` opacity="${o.op}"` : ''}/>`;
const dot = (x, y, r, fill, op = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${op}"/>`;
const ell = (x, y, rx, ry, fill, o = {}) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${o.stroke ?? INK}" stroke-width="${o.w ?? 4}"${o.op ? ` opacity="${o.op}"` : ''}/>`;
const glow = (x, y, r, color, op = .8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${def(`g${color.replace('#', '')}`, `<radialGradient id="g${color.replace('#', '')}"><stop offset="0" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`)}" opacity="${op}" style="mix-blend-mode:screen"/>`;
const g = (body, t = '') => `<g transform="${t}">${body}</g>`;

// A material: a gradient across the shape (light at the top, dark at the bottom of its box).
function mat(light, mid, dark) {
  const id = `m${[light, mid, dark].join('').replace(/#/g, '')}`;
  return def(id, `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`);
}
const M = {
  steel: () => mat('#eef3f6', '#b9c4cc', '#7d8a95'),
  iron: () => mat('#a9b0b6', '#737b84', '#474d55'),
  dark: () => mat('#5a5560', '#38343e', '#211e25'),
  bronze: () => mat('#f2c27a', '#c98a43', '#86522a'),
  gold: () => mat('#fff0b0', '#f0c050', '#a87420'),
  silver: () => mat('#ffffff', '#d4dce4', '#94a0ac'),
  bone: () => mat('#fbf4e2', '#e2d4b2', '#b2a07c'),
  wood: () => mat('#9a6a42', '#70482a', '#4a2e1a'),
  darkwood: () => mat('#5a4030', '#3e2a1e', '#261a12'),
  leather: () => mat('#9a6440', '#6e4228', '#462818'),
  ice: () => mat('#ffffff', '#cfeaff', '#86b8e0'),
  ember: () => mat('#ffe0a0', '#ff8a3a', '#b03a18'),
  slag: () => mat('#5a4e50', '#3a3034', '#221c20'),
  sea: () => mat('#a8c8c0', '#6a8e88', '#3e5a56'),
  red: () => mat('#e86a5a', '#b8302c', '#6e1418'),
  cloth: (a, b, c) => mat(a, b, c),
  copper: () => mat('#f8b88a', '#c8784a', '#7a4024'),
  glass: () => mat('#f4fbff', '#c8dceb', '#8aa4b8'),
  olive: () => mat('#a8b86a', '#6a8a3a', '#3e5420'),
  marble: () => mat('#ffffff', '#e8e0d0', '#b0a690')
};
const sheen = (x, y, r = 22) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .45}" fill="#fff" opacity=".35" transform="rotate(-30 ${x} ${y})"/>`;

function frame(glowColor, body, glowColor2) {
  defs = new Map();
  const inner = body();
  const bg = `<radialGradient id="bg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#2a1d1b"/><stop offset=".6" stop-color="#1a1110"/><stop offset="1" stop-color="#0c0706"/></radialGradient>
  <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${glowColor}" stop-opacity=".55"/><stop offset=".55" stop-color="${glowColor2 ?? glowColor}" stop-opacity=".2"/><stop offset="1" stop-color="${glowColor2 ?? glowColor}" stop-opacity="0"/></radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .32 0" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in" result="k"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="k"/></feMerge></filter>
  <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000" flood-opacity=".7"/></filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 384 384"><defs>${bg}${[...defs.values()].join('')}</defs>
<rect width="384" height="384" fill="url(#bg)"/><circle cx="192" cy="192" r="175" fill="url(#halo)"/>
<g filter="url(#shadow)"><g filter="url(#grain)">${inner}</g></g></svg>`;
}

// Weapons are laid on the diagonal: x runs from the pommel (-150) to the point (+150).
const diag = body => g(body, 'translate(192 196) rotate(-45)');
const grip = (x0, x1, w, m = M.leather(), wrap = '#2a1a10') => {
  let s = poly([[x0, -w], [x1, -w], [x1, w], [x0, w]], m);
  for (let x = x0 + 8; x < x1 - 4; x += 10) s += line([[x, -w + 1], [x + 6, w - 1]], wrap, 2.5, { op: .7 });
  return s;
};
const shaft = (x0, x1, w, m = M.wood()) => poly([[x0, -w], [x1, -w * .85], [x1, w * .85], [x0, w]], m);
const pommel = (x, r, m = M.bronze()) => circ(x, 0, r, m);

// ---------- weapons ----------
const weaponsArt = {
  flotsam: ['#4a6a7a', () => diag(
    shaft(-150, 40, 9, M.wood()) + poly([[30, -20], [150, -30], [158, 0], [150, 30], [30, 20]], M.cloth('#a8886a', '#7a5e44', '#4e3a28'))
    + [[60, -14], [84, 12], [106, -18], [128, 16], [140, -6], [96, 2]].map(([x, y]) => circ(x, y, 6, M.iron(), { w: 2.5 })).join('')
    + line([[150, 20], [130, 44], [96, 52], [70, 46]], '#4e7a4a', 7) + line([[120, -26], [104, -48], [80, -50]], '#5e8a52', 6)
    + line([[-140, 0], [20, -4]], '#c0a07a', 2.5, { op: .6 }) + sheen(80, -16))],
  spatha: ['#4a6a6a', () => diag(
    grip(-150, -96, 11, M.darkwood()) + pommel(-152, 14, M.iron())
    + poly([[-96, -36], [-82, -36], [-82, 36], [-96, 36]], M.iron())
    + poly([[-82, -16], [110, -17], [160, 0], [110, 17], [-82, 16]], M.steel())
    + [[-40, 6], [0, -8], [36, 5], [70, -6], [100, 4]].map(([x, y]) => dot(x, y, 3.5, '#e8f4ec', .9)).join('')
    + path('M20 16 Q32 4 44 16 Z', INK, { w: 2 }) + line([[-76, 0], [130, 0]], '#7d8a95', 2.5) + sheen(0, -8))],
  knucklebone: ['#5a6a8a', () => g(
    inkLine([[90, 70], [130, 150], [170, 226]], '#7a5232', 6) + inkLine([[300, 70], [260, 150], [224, 226]], '#7a5232', 6)
    + line([[90, 70], [112, 112], [130, 150], [160, 196], [180, 230]], '#c8a070', 2.5, { op: .6 })
    + path('M150 218 Q196 310 246 218 Q196 252 150 218 Z', M.leather())
    + circ(198, 238, 24, M.bone()) + circ(182, 226, 9, M.bone(), { w: 2.5 }) + circ(214, 226, 8, M.bone(), { w: 2.5 })
    + [[86, 62], [100, 82], [302, 62], [288, 82]].map(([x, y]) => ell(x, y, 11, 7, M.bone(), { w: 3 })).join('') + sheen(194, 226, 8))],
  leister: ['#3e6a6a', () => diag(
    shaft(-160, 70, 7, M.wood()) + poly([[60, -12], [84, -12], [84, 12], [60, 12]], M.iron())
    + [-34, 0, 34].map(w => poly([[82, w * .3 - 5], [150, w - 4], [168, w], [150, w + 4], [82, w * .3 + 5]], M.iron()) + poly([[136, w], [128, w + (w ? Math.sign(w) * 12 : 12)], [146, w]], M.steel(), { w: 2.5 })).join('')
    + line([[64, -14], [64, 14]], '#2a1a10', 3) + line([[-150, 2], [50, 2]], '#b08a5a', 2, { op: .5 }) + sheen(120, -8, 12))],
  barnacle: ['#4a7070', () => diag(
    shaft(-150, 60, 9, M.wood()) + poly([[44, -64], [104, -64], [110, 0], [104, 56], [44, 56]], M.sea())
    + [[58, -44], [88, -34], [70, -8], [96, 12], [60, 30], [86, 42]].map(([x, y]) => circ(x, y, 10, M.bone(), { w: 3 }) + dot(x, y, 4, '#2a2a26')).join('')
    + line([[46, -62], [46, 54]], '#2e4a46', 3) + sheen(70, -52, 14))],
  tribune: ['#7a5a3a', () => diag(
    grip(-150, -96, 11, M.red(), '#3a0a0a') + pommel(-154, 15, M.gold())
    + poly([[-96, -42], [-82, -30], [-82, 30], [-96, 42], [-104, 0]], M.gold()) + circ(-90, 0, 7, M.red(), { w: 2.5 })
    + poly([[-82, -18], [120, -19], [165, 0], [120, 19], [-82, 18]], M.steel())
    + line([[-74, 0], [140, 0]], '#8a96a0', 3) + line([[-70, -12], [118, -13], [154, 0]], '#ffffff', 2.5, { op: .8 })
    + line([[-40, 8], [20, 8]], '#c8a040', 2, { op: .7 }) + sheen(10, -10))],
  scourge: ['#3e5a6a', () => g(
    g(grip(-60, 40, 10, M.dark()) + pommel(-64, 12, M.iron()), 'translate(110 270) rotate(-55)')
    + [0, 1, 2].map(k => { const ex = 200 + k * 50, ey = 120 + k * 24; return inkLine([[150, 200], [170 + k * 18, 160 + k * 6], [ex, ey]], '#7a8a88', 4) + [.35, .6, .85].map(t => circ(150 + (ex - 150) * t, 200 + (ey - 200) * t - 10 * Math.sin(t * 3), 9, M.sea(), { w: 3 })).join('') + circ(ex, ey, 16, M.iron(), { w: 3.5 }) + [0, 1, 2, 3, 4, 5].map(a => poly([[ex + 14 * Math.cos(a), ey + 14 * Math.sin(a)], [ex + 26 * Math.cos(a + .2), ey + 26 * Math.sin(a + .2)], [ex + 14 * Math.cos(a + .45), ey + 14 * Math.sin(a + .45)]], M.steel(), { w: 2 })).join(''); }).join(''))],
  pyretongue: ['#a8481e', () => diag(
    shaft(-160, 70, 8, M.darkwood()) + [-90, 0].map(x => poly([[x, -11], [x + 12, -11], [x + 12, 11], [x, 11]], M.bronze(), { w: 3 })).join('')
    + glow(110, 0, 70, '#ff8a3a', .7)
    + path('M60 -12 Q90 -40 104 -20 Q118 -60 150 -30 Q142 -10 160 0 Q130 30 100 22 Q80 30 60 12 Z', M.ember())
    + path('M80 -4 Q100 -20 112 -6 Q126 -26 138 -8 Q120 12 96 8 Z', '#ffe8a0', { w: 0 }))],
  huskbreaker: ['#8a4a2a', () => diag(
    shaft(-150, 60, 9, M.darkwood()) + poly([[40, -70], [96, -70], [110, -20], [110, 20], [96, 50], [40, 50]], M.slag())
    + poly([[56, -70], [66, -110], [76, -70]], M.iron())
    + line([[56, -40], [76, -16], [66, 10], [84, 30]], '#ff8a3a', 5) + line([[90, -52], [98, -30]], '#ffb050', 4)
    + glow(72, -10, 48, '#ff7a2a', .55) + sheen(60, -58, 12))],
  kilnaxe: ['#6a4a3a', () => diag(
    shaft(-150, 110, 9, M.wood()) + path('M40 -10 L52 -84 Q108 -110 128 -84 L112 -22 L90 -8 Z', M.dark())
    + line([[56, -82], [124, -84]], '#8aa0b8', 4) + circ(84, -48, 9, M.ember(), { w: 3 }) + glow(84, -48, 30, '#ff9a4a', .6)
    + poly([[40, 8], [76, 34], [70, 8]], M.dark()) + sheen(80, -76, 14))],
  chainhook: ['#5a5050', () => g(
    g(grip(-60, 40, 10, M.dark()) + pommel(-64, 12, M.iron()), 'translate(100 280) rotate(-55)')
    + inkLine([[150, 200], [190, 170], [232, 150]], '#8a8478', 5) + [0, 1, 2, 3, 4].map(k => ell(158 + k * 18, 194 - k * 11, 8, 5, 'none', { w: 3, stroke: '#a8a294' })).join('')
    + g(path('M232 150 Q300 90 270 50 Q250 30 236 54 Q254 70 236 110 Z', M.iron()) + poly([[236, 54], [222, 40], [246, 44]], M.steel(), { w: 3 }) + sheen(262, 70, 10), 'translate(232 160) scale(1.3) translate(-232 -150)'))],
  anviltongue: ['#7a5a3a', () => diag(
    grip(-160, -110, 12, M.darkwood()) + pommel(-164, 14, M.iron())
    + poly([[-110, -46], [-96, -46], [-96, 46], [-110, 46]], M.slag())
    + poly([[-96, -26], [80, -30], [170, -4], [160, 14], [80, 26], [-96, 22]], M.slag())
    + line([[-90, 16], [80, 20], [158, 10]], '#ffb050', 4) + glow(60, 18, 60, '#ffa040', .5)
    + line([[-90, -18], [70, -22]], '#8a8088', 2.5) + sheen(0, -16))],
  wisp: ['#6a6a7a', () => diag(
    grip(-150, -110, 9, M.dark()) + pommel(-154, 11, M.silver())
    + path('M-110 -30 Q-80 -40 -76 0 Q-80 40 -110 30 Z', M.iron()) + poly([[-80, -7], [165, -1.5], [165, 1.5], [-80, 7]], M.steel(), { w: 3 })
    + [[-20, 18, 14], [30, -20, 18], [80, 22, 16], [126, -14, 12]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8d8e4" opacity=".28"/>`).join('')
    + line([[-60, 12], [-20, 18], [10, 4], [30, -20], [60, -8], [80, 22], [110, 6], [126, -14]], '#e8e8f4', 2, { op: .5 }))],
  twinfang: ['#7a3a3a', () => g(
    g(grip(-40, 30, 15, M.leather()) + poly([[30, -26], [44, -26], [44, 26], [30, 26]], M.bronze()) + circ(37, 0, 7, M.red(), { w: 2.5 })
      + poly([[44, -24], [160, -36], [44, -6]], M.steel()) + poly([[44, 6], [160, 36], [44, 24]], M.steel())
      + line([[52, -18], [148, -33]], '#fff', 2) + line([[52, 18], [148, 33]], '#fff', 2), 'translate(140 250) rotate(-45) scale(1.4)'))],
  sootbow: ['#5a5a6a', () => g(
    path('M140 40 Q260 192 140 344', 'none', { w: 16 }) + path('M140 40 Q260 192 140 344', 'none', { stroke: '#4a3a30', w: 9 })
    + line([[140, 40], [140, 344]], '#e8dcc0', 2.5) + poly([[182, 170], [202, 170], [202, 214], [182, 214]], M.leather())
    + line([[100, 192], [300, 192]], '#6a5040', 5) + poly([[300, 184], [324, 192], [300, 200]], M.iron(), { w: 3 })
    + [0, 1, 2].map(k => poly([[100 + k * 8, 192], [86 + k * 8, 176], [112 + k * 8, 186]], '#1e1618', { w: 2 }) + poly([[100 + k * 8, 192], [86 + k * 8, 208], [112 + k * 8, 198]], '#1e1618', { w: 2 })).join(''))],
  cindersling: ['#a04a20', () => g(
    line([[100, 70], [150, 160], [180, 226]], '#5a3a26', 7) + line([[290, 70], [250, 160], [212, 226]], '#5a3a26', 7)
    + path('M158 220 Q196 292 236 220 Q196 250 158 220 Z', M.leather()) + glow(196, 232, 60, '#ff8a3a', .75)
    + circ(196, 230, 16, M.ember()) + dot(190, 225, 6, '#fff2c0', .9)
    + [[184, 196], [208, 184], [220, 204]].map(([x, y]) => dot(x, y, 3, '#ffb050')).join(''))],
  keening: ['#7a8ab0', () => diag(
    shaft(-160, 80, 7, M.bone()) + [-120, -80, -40, 0, 40].map(x => line([[x, -6], [x + 6, 6]], '#3a3430', 2.5)).join('')
    + glow(120, 0, 64, '#c8dcff', .65)
    + path('M70 -10 Q100 -50 150 -34 Q170 0 150 34 Q100 50 70 10 Z', 'rgba(236,240,250,.9)') + ell(122, 0, 16, 20, '#0d0810', { w: 3 })
    + [-26, 0, 26].map(y => line([[84, y * .4], [150, y]], '#a8b4d0', 1.5, { op: .7 })).join(''))],
  wintergrove: ['#5a8ab0', () => diag(
    shaft(-160, 60, 7, M.cloth('#b8c4c8', '#8a9a9c', '#5a6a6e')) + [-110, -40, 20].map(x => line([[x, 4], [x + 16, 18]], '#dff2ff', 3)).join('')
    + poly([[50, -14], [60, -14], [60, 14], [50, 14]], M.silver(), { w: 3 })
    + glow(110, 0, 56, '#a8d8ff', .6) + poly([[60, -8], [80, -24], [168, 0], [80, 24], [60, 8]], M.ice())
    + line([[80, -14], [156, 0]], '#fff', 2.5) + [[100, 20], [126, 14]].map(([x, y]) => poly([[x, y], [x + 4, y + 10], [x + 8, y]], '#ffffff', { w: 1.5 })).join(''))],
  hoarfrost: ['#6a9ac0', () => g(
    path('M150 40 Q262 192 150 344', 'none', { w: 18 }) + path('M150 40 Q262 192 150 344', 'none', { stroke: '#e0e8ee', w: 11 })
    + [[176, 80], [214, 130], [214, 254], [176, 304]].map(([x, y]) => poly([[x, y], [x + 18, y - 4], [x + 6, y + 12]], M.ice(), { w: 2.5 })).join('')
    + line([[150, 40], [150, 344]], '#f4fbff', 2.5) + poly([[194, 172], [214, 172], [214, 212], [194, 212]], M.cloth('#c8d4dc', '#98a8b4', '#6a7a88'))
    + line([[110, 192], [300, 192]], '#8a9aa8', 5) + poly([[300, 184], [324, 192], [300, 200]], M.ice(), { w: 3 }) + glow(200, 192, 60, '#c8e8ff', .35))],
  mattock: ['#6a6a70', () => diag(
    shaft(-150, 70, 9, M.wood()) + circ(70, 0, 16, M.dark())
    + path('M60 -10 Q56 -70 50 -110 L92 -112 Q86 -60 80 -10 Z', M.iron()) + line([[52, -108], [90, -110]], '#d8dce0', 4)
    + path('M60 10 L74 100 L82 10 Z', M.iron()) + line([[-60, 0], [40, 0]], '#4a3020', 2.5, { op: .5 }) + sheen(70, -80, 10))],
  lychgate: ['#5a8a6a', () => diag(
    grip(-160, -112, 12, M.darkwood()) + pommel(-164, 14, M.cloth('#a8b49a', '#7a8a6e', '#4e5a44'))
    + poly([[-112, -64], [-98, -64], [-98, 64], [-112, 64]], M.dark()) + [-44, 0, 44].map(y => circ(-105, y, 5, '#9aa090', { w: 2 })).join('')
    + poly([[-98, -24], [90, -26], [172, 0], [90, 26], [-98, 24]], M.cloth('#e0e6dc', '#b8c0b4', '#7e887a'))
    + glow(30, 0, 70, '#a8ffc0', .5) + line([[-90, 0], [140, 0]], '#7aff9a', 4, { op: .8 }) + line([[-90, 0], [130, 0]], '#e8fff0', 1.5))],
  turnkey: ['#7a6a3a', () => g(
    g(grip(-60, 40, 10, M.dark()) + pommel(-64, 12, M.iron()), 'translate(100 280) rotate(-55)')
    + inkLine([[150, 200], [196, 164], [236, 148]], '#8a8070', 4)
    + g(circ(250, 138, 24, 'none', { stroke: '#c0a060', w: 7 }) + circ(250, 138, 24, 'none', { stroke: INK, w: 2 })
    + [[-30, -40], [10, -46], [40, -20], [36, 20]].map(([dx, dy], k) => { const x = 250 + dx, y = 138 + dy; return line([[250 + dx * .55, 138 + dy * .55], [x, y]], '#d0b060', 6) + poly([[x - 5, y - 5], [x + 7, y - 3], [x + 5, y + 7], [x - 5, y + 5]], M.gold(), { w: 2.5 }); }).join('') + sheen(240, 120, 8), 'translate(236 148) scale(1.7) translate(-236 -148)'))],
  shackle: ['#6a6458', () => diag(
    poly([[-150, -14], [60, -12], [60, 12], [-150, 14]], M.darkwood()) + path('M40 0 Q60 -120 0 -150', 'none', { w: 14 }) + path('M40 0 Q60 -120 0 -150', 'none', { stroke: '#6a6458', w: 8 })
    + path('M40 0 Q60 120 0 150', 'none', { w: 14 }) + path('M40 0 Q60 120 0 150', 'none', { stroke: '#6a6458', w: 8 })
    + line([[0, -150], [-60, 0], [0, 150]], '#e8dcc0', 2) + poly([[60, -6], [120, -6], [120, 6], [60, 6]], M.iron(), { w: 3 }) + poly([[120, -12], [150, 0], [120, 12]], M.steel(), { w: 3 })
    + line([[-40, 16], [-50, 40], [-44, 64]], '#8a8478', 4) + circ(-40, 84, 18, 'none', { stroke: INK, w: 10 }) + circ(-40, 84, 18, 'none', { stroke: '#8a8478', w: 5 }))],
  thunderhead: ['#6a78b0', () => diag(
    shaft(-160, 70, 8, M.dark()) + glow(120, 0, 80, '#c8d8ff', .7)
    + [[100, -20, 30], [130, 14, 34], [92, 24, 24], [150, -16, 24]].map(([x, y, r]) => circ(x, y, r, M.cloth('#9aa4b8', '#6a7088', '#444a5e'))).join('')
    + line([[108, 4], [122, 26], [112, 44], [132, 70]], '#f4f8ff', 4) + line([[140, -8], [158, -30]], '#f4f8ff', 3))],
  squall: ['#7a9ab8', () => g(
    path('M140 40 Q258 192 140 344', 'none', { w: 16 }) + path('M140 40 Q258 192 140 344', 'none', { stroke: '#5a6070', w: 9 })
    + line([[140, 40], [140, 344]], '#e8f0ff', 2.5) + poly([[182, 170], [202, 170], [202, 214], [182, 214]], M.cloth('#a8b4c8', '#7a88a0', '#4e5a70'))
    + path('M192 214 Q170 260 120 268 Q150 290 110 320', 'none', { stroke: INK, w: 13 }) + path('M192 214 Q170 260 120 268 Q150 290 110 320', 'none', { stroke: '#b8c4d8', w: 7 })
    + line([[100, 192], [300, 192]], '#8a90a0', 5) + poly([[300, 184], [324, 192], [300, 200]], M.steel(), { w: 3 }) + glow(250, 150, 50, '#d8e8ff', .4))],
  gleaner: ['#7a8a4a', () => g(
    g(grip(-60, 30, 13, M.wood()) + line([[-50, 0], [20, 0]], '#c0a050', 2.5), 'translate(130 270) rotate(-50)')
    + path('M178 210 Q170 120 240 90 Q300 76 320 120 Q280 100 250 116 Q200 140 200 214 Z', M.bone())
    + path('M200 210 Q206 146 250 120 Q286 104 316 118', 'none', { stroke: '#ffffff', w: 3 }) + sheen(250, 104, 12))],
  orchard: ['#6a8a4a', () => diag(
    shaft(-170, 40, 7, M.wood()) + poly([[30, -12], [48, -12], [48, 12], [30, 12]], M.olive(), { w: 3 })
    + path('M44 -12 L110 -16 Q160 -40 178 -76 Q186 -10 150 24 Q110 36 44 14 Z', M.steel()) + path('M44 14 Q110 36 150 24 Q186 -10 178 -76', 'none', { stroke: '#fff', w: 3 })
    + [-1, 1].map(s => path(`M30 0 Q12 ${s * 26} -8 ${s * 12} Q8 ${s * 6} 30 0 Z`, M.olive(), { w: 2.5 })).join(''))],
  sanddrinker: ['#b08a3a', () => diag(
    grip(-150, -96, 11, M.leather()) + pommel(-154, 15, M.gold())
    + poly([[-96, -40], [-84, -40], [-84, 40], [-96, 40]], M.gold())
    + poly([[-84, -18], [80, -20], [165, 0], [80, 20], [-84, 18]], M.cloth('#f4e8c8', '#d8c8a0', '#a8946a'))
    + path('M20 4 Q70 -2 120 10 Q150 2 160 0 Q120 20 60 16 Z', '#7a2018', { w: 0, op: .75 })
    + [[-50, -8], [-20, 6], [10, -10], [40, 2], [100, -6], [130, 4]].map(([x, y]) => dot(x, y, 2.5, '#9a7a40')).join('')
    + glow(0, 0, 80, '#ffd88a', .35) + line([[-76, -10], [120, -12], [156, 0]], '#fffaf0', 2, { op: .8 }))],
  dawnstring: ['#d0a040', () => g(
    glow(150, 192, 140, '#ffe0a0', .4)
    + path('M140 40 Q262 192 140 344', 'none', { w: 18 }) + path('M140 40 Q262 192 140 344', 'none', { stroke: '#e0b050', w: 11 })
    + line([[140, 40], [140, 344]], '#fff6c8', 5) + line([[140, 40], [140, 344]], '#ffffff', 2)
    + [[166, 78], [166, 306]].map(([x, y]) => circ(x, y, 7, M.gold(), { w: 3 })).join('')
    + poly([[186, 170], [208, 170], [208, 214], [186, 214]], M.leather())
    + line([[110, 192], [300, 192]], '#c8a060', 5) + poly([[300, 184], [324, 192], [300, 200]], M.gold(), { w: 3 }))],
  brokenstair: ['#b0a080', () => diag(
    shaft(-160, 40, 10, M.wood()) + glow(90, 0, 90, '#ffe8b0', .45)
    + path('M20 -80 L150 -80 L150 70 L118 70 L118 30 L86 30 L86 -10 L54 -10 L54 -40 L20 -40 Z', M.marble())
    + line([[20, -40], [54, -40], [54, -10], [86, -10], [86, 30], [118, 30], [118, 70]], '#a89a88', 3)
    + poly([[126, -80], [150, -56], [150, -80]], '#b8ae9e', { w: 3 }) + line([[80, -70], [100, -50], [96, -30]], '#a89a88', 2) + sheen(60, -66, 14))]
};

// ---------- helms ----------
const C = 192;
const dome = (fill, y = 110, w = 96, h = 150) => path(`M${C - w} ${y + h} Q${C - w} ${y} ${C} ${y} Q${C + w} ${y} ${C + w} ${y + h} Z`, fill);
const brim = (fill, y = 258, w = 118, h = 22) => ell(C, y, w, h, fill);
const eyes = (y, color = '#0d0810', gap = 34, r = 10) => [-1, 1].map(s => ell(C + s * gap, y, r * 1.4, r, color, { w: 2 })).join('');
const slit = (y, w = 70, color = '#0d0810') => poly([[C - w, y - 7], [C + w, y - 7], [C + w * .9, y + 7], [C - w * .9, y + 7]], color, { w: 2 });
const crown = (fill, y, w = 98, n = 7, tip = 34) => {
  const pts = [[C - w, y + 30]];
  for (let i = 0; i <= n * 2; i++) pts.push([C - w + i * w / n, y + (i % 2 ? 0 : -tip) + (i % 2 ? 6 : 0)]);
  pts.push([C + w, y + 30]);
  return poly(pts, fill);
};
const helmsArt = {
  kelphood: ['#3e6a4a', () => dome(M.cloth('#5e8a54', '#3e5a3a', '#26381e'), 96, 104, 190)
    + ell(C, 230, 62, 70, '#0e140c', { w: 3 }) + [-80, -50, -20, 20, 50, 80].map((x, i) => path(`M${C + x} 150 Q${C + x * 1.1 + (i % 2 ? 10 : -10)} 250 ${C + x * 1.15} 330`, 'none', { stroke: i % 2 ? '#5e8a54' : '#2e4a2c', w: 9 })).join('')
    + eyes(222, '#9ad0a8', 26, 5) + sheen(150, 130)],
  boarhelm: ['#6a5040', () => dome(M.iron(), 120, 92, 140) + brim(M.iron(), 258, 108, 18)
    + path(`M${C - 70} 170 Q${C} 70 ${C + 70} 170 Q${C + 50} 230 ${C} 236 Q${C - 50} 230 ${C - 70} 170 Z`, M.bone())
    + eyes(170, '#140b0a', 30, 9) + ell(C, 214, 20, 12, M.cloth('#c8b890', '#a89870', '#7a6a4a'), { w: 3 }) + dot(C - 7, 214, 3, INK) + dot(C + 7, 214, 3, INK)
    + [-1, 1].map(s => path(`M${C + s * 30} 222 Q${C + s * 70} 240 ${C + s * 80} 196`, M.bone(), { w: 3 })).join('')
    + [-1, 1].map(s => poly([[C + s * 60, 120], [C + s * 92, 84], [C + s * 84, 132]], M.cloth('#7a5a44', '#5a4030', '#3a2a1e'))).join('')],
  bonehood: ['#6a6a8a', () => dome(M.leather(), 96, 104, 190) + ell(C, 232, 62, 70, '#140c08', { w: 3 })
    + [-60, -30, 0, 30, 60].map(x => path(`M${C + x - 7} 130 L${C + x + 7} 130 L${C + x + 6} 160 L${C + x - 6} 160 Z`, M.bone(), { w: 3 }) + dot(C + x, 145, 2, '#8a7a5a')).join('')
    + eyes(224, '#e8e0c0', 24, 4) + sheen(150, 128)],
  reedmask: ['#7a7a44', () => path(`M${C - 90} 110 Q${C} 70 ${C + 90} 110 L${C + 84} 270 Q${C} 320 ${C - 84} 270 Z`, M.cloth('#c8c47a', '#9a9a5a', '#5e5e32'))
    + [-72, -48, -24, 0, 24, 48, 72].map(x => line([[C + x, 96], [C + x * 1.02, 290]], '#5a5a30', 2.5, { op: .7 })).join('')
    + [-1, 1].map(s => poly([[C + s * 18, 184], [C + s * 70, 178], [C + s * 66, 194], [C + s * 20, 196]], '#0d0a08', { w: 2 })).join('')
    + line([[C - 70, 240], [C + 70, 240]], '#3a3a20', 3) + sheen(150, 120)],
  barnaclegalea: ['#4a7070', () => dome(M.sea(), 104, 96, 150) + brim(M.sea(), 254, 116, 18)
    + [-1, 1].map(s => poly([[C + s * 70, 200], [C + s * 96, 200], [C + s * 90, 290], [C + s * 70, 300]], M.sea())).join('') + slit(200, 60)
    + [[-50, 140], [10, 124], [46, 156], [-20, 168], [70, 130], [-74, 176]].map(([x, y]) => circ(C + x, y, 11, M.bone(), { w: 3 }) + dot(C + x, y, 4, '#2a2a26')).join('')],
  optio: ['#8a4a3a', () => [0, 1, 2, 3, 4, 5, 6].map(k => path(`M${C - 30 + k * 10} 116 Q${C - 80 + k * 26} ${40 - Math.abs(k - 3) * 4} ${C - 66 + k * 22} 20`, 'none', { stroke: INK, w: 15 }) + path(`M${C - 30 + k * 10} 116 Q${C - 80 + k * 26} ${40 - Math.abs(k - 3) * 4} ${C - 66 + k * 22} 20`, 'none', { stroke: k % 2 ? '#f0ece4' : '#c0302c', w: 9 })).join('')
    + [-1, 1].map(s => path(`M${C + s * 96} 160 Q${C + s * 130} 90 ${C + s * 120} 50`, 'none', { stroke: INK, w: 10 }) + path(`M${C + s * 96} 160 Q${C + s * 130} 90 ${C + s * 120} 50`, 'none', { stroke: '#f2ead8', w: 5 })).join('')
    + dome(M.silver(), 110, 96, 150) + brim(M.bronze(), 258, 114, 18)
    + [-1, 1].map(s => poly([[C + s * 64, 196], [C + s * 96, 196], [C + s * 92, 290], [C + s * 66, 300]], M.silver())).join('') + slit(200, 58) + sheen(150, 140)],
  coralmitre: ['#a85a5a', () => path(`M${C - 90} 290 L${C - 76} 120 Q${C} 30 ${C + 76} 120 L${C + 90} 290 Z`, M.cloth('#f0907a', '#d86a5a', '#984236'))
    + line([[C, 60], [C, 286]], '#f8c0b0', 4) + [[-40, 160, -70, 110], [40, 160, 70, 110], [-30, 220, -60, 190], [30, 220, 60, 190]].map(([a, b, c, d]) => line([[C + a, b], [C + c, d]], '#f8a088', 6)).join('')
    + poly([[C - 92, 268], [C + 92, 268], [C + 92, 292], [C - 92, 292]], M.gold()) + circ(C, 280, 9, '#9ae0f0', { w: 3 }) + sheen(160, 120)],
  pyremitre: ['#a03a1e', () => glow(C, 70, 70, '#ff8a3a', .7) + path(`M${C - 90} 290 L${C - 80} 120 L${C - 30} 100 L${C} 50 L${C + 30} 100 L${C + 80} 120 L${C + 90} 290 Z`, M.cloth('#c04a30', '#8a2a1e', '#5a1810'))
    + line([[C, 66], [C, 286]], '#e0a040', 6) + line([[C - 60, 170], [C + 60, 170]], '#e0a040', 6)
    + path(`M${C - 30} 100 L${C} 50 L${C + 30} 100 Q${C} 86 ${C - 30} 100 Z`, '#2a1410', { w: 3 })
    + poly([[C - 92, 266], [C + 92, 266], [C + 92, 292], [C - 92, 292]], M.gold()) + sheen(160, 150)],
  cindercrown: ['#c05a20', () => glow(C, 180, 110, '#ff7a2a', .5) + path(`M${C - 104} 200 Q${C} 240 ${C + 104} 200 L${C + 96} 240 Q${C} 280 ${C - 96} 240 Z`, M.dark())
    + [-80, -40, 0, 40, 80].map((x, i) => glow(C + x, 190 - (i % 2 ? 0 : 10), 30, '#ff8a3a', .9) + circ(C + x, 196 + Math.abs(x) * .25 - (i % 2 ? 0 : 10), 15, M.ember(), { w: 3 }) + dot(C + x - 4, 190 + Math.abs(x) * .25 - (i % 2 ? 0 : 10), 5, '#fff0c0', .9)).join('')],
  huskface: ['#8a4a2a', () => path(`M${C - 92} 110 Q${C} 60 ${C + 92} 110 L${C + 86} 260 Q${C} 330 ${C - 86} 260 Z`, M.slag())
    + [[-60, 120, -40, 160], [40, 110, 60, 150], [-70, 230, -50, 270], [50, 240, 72, 220], [0, 260, 10, 300]].map(([a, b, c, d]) => line([[C + a, b], [C + c, d]], '#ff7a2a', 4)).join('')
    + [-1, 1].map(s => glow(C + s * 36, 190, 30, '#ff8a3a', .9) + ell(C + s * 36, 190, 16, 9, M.ember(), { w: 3 })).join('')
    + slit(250, 40, '#1a0a06') + sheen(150, 110)],
  embervisor: ['#9a5a2a', () => dome(M.leather(), 100, 98, 170) + path(`M${C - 100} 170 L${C + 100} 170 L${C + 94} 230 L${C - 94} 230 Z`, M.dark())
    + [-1, 1].map(s => glow(C + s * 40, 200, 30, '#ffb040', .95) + ell(C + s * 40, 200, 14, 10, M.ember(), { w: 3 })).join('')
    + [-60, 0, 60].map(x => dot(C + x, 178, 4, '#8a7a70')).join('') + sheen(150, 120)],
  bellowsmask: ['#7a4a2a', () => dome(M.leather(), 96, 100, 180)
    + [-1, 1].map(s => circ(C + s * 40, 180, 22, M.cloth('#d8c890', '#b8a070', '#7a6040')) + circ(C + s * 40, 180, 13, '#1a1410', { w: 2 })).join('')
    + path(`M${C - 44} 230 L${C + 44} 230 L${C + 56} 296 L${C - 56} 296 Z`, M.cloth('#9a6a48', '#7a5034', '#4e301e'))
    + [-30, -10, 10, 30].map(x => line([[C + x, 232], [C + x * 1.25, 294]], '#3a2416', 3)).join('') + sheen(150, 120)],
  forgemaster: ['#8a5a3a', () => [-1, 1].map(s => path(`M${C + s * 70} 150 Q${C + s * 150} 140 ${C + s * 150} 40`, 'none', { stroke: INK, w: 22 }) + path(`M${C + s * 70} 150 Q${C + s * 150} 140 ${C + s * 150} 40`, 'none', { stroke: '#7a7270', w: 14 }) + path(`M${C + s * 126} 118 Q${C + s * 120} 80 ${C + s * 128} 50`, 'none', { stroke: '#7a7270', w: 8 })).join('')
    + dome(M.dark(), 110, 96, 150) + brim(M.dark(), 258, 114, 18) + glow(C, 200, 50, '#ff8a3a', .9) + slit(200, 60, '#ff8a3a') + sheen(150, 140)],
  halfmask: ['#8a7a8a', () => path(`M${C} 90 Q${C + 92} 96 ${C + 96} 190 Q${C + 90} 290 ${C} 310 Z`, M.cloth('#ffffff', '#ece8e0', '#b8b0a4'))
    + path(`M${C} 90 Q${C - 92} 96 ${C - 96} 190 Q${C - 90} 290 ${C} 310 Z`, 'rgba(60,50,60,.35)', { stroke: '#5a4a5a', w: 3 })
    + ell(C + 40, 180, 18, 10, '#0d0810', { w: 2 }) + path(`M${C + 10} 246 Q${C + 40} 256 ${C + 60} 240`, 'none', { stroke: '#8a8278', w: 3 })
    + line([[C, 90], [C, 310]], INK, 5) + sheen(220, 130)],
  goggles: ['#8a6a3a', () => path(`M${C - 130} 200 Q${C} 170 ${C + 130} 200`, 'none', { stroke: INK, w: 22 }) + path(`M${C - 130} 200 Q${C} 170 ${C + 130} 200`, 'none', { stroke: '#5a3a24', w: 14 })
    + [-1, 1].map(s => circ(C + s * 50, 196, 44, M.copper()) + circ(C + s * 50, 196, 30, M.cloth('#6a5a80', '#3a2a40', '#1a1220'), { w: 3 }) + ell(C + s * 50 - 10, 184, 10, 6, '#d8c8ff', { w: 0, op: .8 })).join('')
    + [-1, 1].map(s => [0, 1, 2, 3].map(k => dot(C + s * 50 + 38 * Math.cos(k * 1.57 + .78), 196 + 38 * Math.sin(k * 1.57 + .78), 3.5, '#5a3020')).join('')).join('') + line([[C - 8, 194], [C + 8, 194]], '#b87a3a', 6)],
  smokehood: ['#5a5a6a', () => path(`M${C + 20} 80 Q${C + 120} 90 ${C + 110} 310 L${C - 110} 310 Q${C - 120} 120 ${C - 40} 70 Q${C - 70} 40 ${C - 110} 30 Q${C - 30} 30 ${C + 20} 80 Z`, M.cloth('#5a5458', '#3a3638', '#201e20'))
    + ell(C, 220, 64, 76, '#0c0a0c', { w: 3 }) + [[-60, 120, 30], [70, 150, 26], [20, 80, 22]].map(([x, y, r]) => `<circle cx="${C + x}" cy="${y}" r="${r}" fill="#c8c4c8" opacity=".22"/>`).join('')
    + eyes(214, '#d8c8a0', 24, 4)],
  lacecrown: ['#8a8ab0', () => path(`M${C - 100} 210 Q${C} 250 ${C + 100} 210 L${C + 96} 240 Q${C} 280 ${C - 96} 240 Z`, M.dark())
    + [-84, -56, -28, 0, 28, 56, 84].map((x, i) => path(`M${C + x - 14} ${222 + Math.abs(x) * .1} Q${C + x} ${150 - (i % 2 ? 0 : 20)} ${C + x + 14} ${222 + Math.abs(x) * .1} Z`, 'rgba(240,242,250,.92)', { w: 3 }) + circ(C + x, 196 - (i % 2 ? 0 : 14), 4, '#9aa8d0', { w: 0 })).join('')
    + [-60, -20, 20, 60].map(x => path(`M${C + x} 248 Q${C + x + 6} 290 ${C + x - 4} 320`, 'none', { stroke: 'rgba(230,234,248,.8)', w: 5 })).join('') + glow(C, 200, 90, '#c8d4ff', .3)],
  frostcrown: ['#6aa0d0', () => glow(C, 160, 110, '#a8d8ff', .45) + path(`M${C - 100} 220 Q${C} 256 ${C + 100} 220 L${C + 96} 250 Q${C} 286 ${C - 96} 250 Z`, M.ice())
    + [-80, -48, -16, 16, 48, 80].map((x, i) => poly([[C + x - 14, 226 + Math.abs(x) * .1], [C + x, (i % 2 ? 140 : 100) + Math.abs(x) * .3], [C + x + 14, 226 + Math.abs(x) * .1]], M.ice(), { w: 3 })).join('')
    + [-30, 30].map(x => line([[C + x, 230], [C + x + 4, 248]], '#fff', 3)).join('')],
  rimehelm: ['#6a8aa8', () => dome(M.cloth('#c8d8e4', '#8a9aa8', '#5a6a78'), 104, 96, 150) + brim(M.cloth('#a8bac8', '#7a8a98', '#4e5e6c'), 254, 116, 18)
    + [-1, 1].map(s => poly([[C + s * 68, 196], [C + s * 96, 196], [C + s * 90, 290], [C + s * 70, 300]], M.cloth('#a8bac8', '#7a8a98', '#4e5e6c'))).join('') + slit(200, 58)
    + [[-60, 130], [-10, 116], [40, 140], [70, 170]].map(([x, y]) => poly([[C + x - 10, y + 10], [C + x, y - 14], [C + x + 10, y + 10]], M.ice(), { w: 2.5 })).join('')
    + [-90, -60, -30, 0, 30, 60, 90].map(x => poly([[C + x - 8, 268], [C + x, 296], [C + x + 8, 268]], M.ice(), { w: 2 })).join('') + sheen(150, 140)],
  wardenhood: ['#5a6070', () => path(`M${C - 104} 330 L${C - 100} 150 Q${C} 60 ${C + 100} 150 L${C + 104} 330 Z`, M.iron())
    + [130, 160, 190, 220, 250, 280, 310].map(y => line([[C - 102, y], [C + 102, y]], '#a0a8b2', 2.5, { op: .8 })).join('')
    + [-90, -60, -30, 0, 30, 60, 90].map(x => line([[C + x, 110], [C + x, 330]], '#3a3e44', 1.5, { op: .5 })).join('')
    + ell(C, 214, 54, 62, '#1a1416', { w: 3 }) + eyes(206, '#d8b89a', 22, 5) + sheen(150, 120)],
  headsmanhood: ['#6a3a3a', () => path(`M${C - 98} 320 L${C - 96} 160 Q${C - 80} 60 ${C} 50 Q${C + 80} 60 ${C + 96} 160 L${C + 98} 320 Z`, M.cloth('#3a3438', '#1e1a1e', '#0e0c0e'))
    + [-1, 1].map(s => ell(C + s * 34, 190, 18, 12, '#2a0e0e', { w: 3 }) + glow(C + s * 34, 190, 22, '#ff5a3a', .5)).join('')
    + line([[C - 90, 290], [C + 90, 290]], '#5a1a1e', 4) + sheen(160, 110, 16)],
  ringhelm: ['#5a6878', () => dome(M.iron(), 104, 96, 156)
    + [140, 180, 220].map(y => path(`M${C - 94} ${y + 30} Q${C} ${y - 20} ${C + 94} ${y + 30}`, 'none', { stroke: INK, w: 14 }) + path(`M${C - 94} ${y + 30} Q${C} ${y - 20} ${C + 94} ${y + 30}`, 'none', { stroke: '#9aa4ae', w: 8 })).join('')
    + [-40, -14, 14, 40].map(x => line([[C + x, 194], [C + x, 262]], '#9aa4ae', 6)).join('') + [-40, 40].map(x => dot(C + x, 196, 4, '#5a6068')).join('') + sheen(150, 130)],
  belltower: ['#9a7a3a', () => path(`M${C - 70} 110 Q${C} 70 ${C + 70} 110 L${C + 84} 240 Q${C + 96} 280 ${C + 120} 296 L${C - 120} 296 Q${C - 96} 280 ${C - 84} 240 Z`, M.bronze())
    + circ(C, 66, 14, M.bronze()) + line([[C - 116, 286], [C + 116, 286]], '#ffd890', 4) + line([[C - 80, 150], [C + 80, 150]], '#86522a', 3)
    + slit(200, 50) + [-1, 1].map(s => glow(C + s * 22, 200, 16, '#ffd060', .8)).join('') + sheen(160, 120)],
  stormcirclet: ['#6a78b0', () => glow(C, 150, 100, '#c8d8ff', .55) + path(`M${C - 100} 220 Q${C} 256 ${C + 100} 220 L${C + 96} 244 Q${C} 280 ${C - 96} 244 Z`, M.copper())
    + line([[C, 220], [C - 14, 170], [C + 10, 150], [C - 6, 100], [C + 16, 70]], INK, 12) + line([[C, 220], [C - 14, 170], [C + 10, 150], [C - 6, 100], [C + 16, 70]], '#f4f8ff', 5)
    + [-60, 60].map(x => circ(C + x, 236, 8, '#8ab0ff', { w: 3 })).join('')],
  thunderveil: ['#6a7a98', () => [[-50, 120, 56], [30, 100, 62], [80, 150, 50], [-80, 170, 44], [0, 170, 60]].map(([x, y, r]) => circ(C + x, y, r, M.cloth('#9aa0b0', '#6a7080', '#444a58'))).join('')
    + path(`M${C - 90} 190 Q${C} 210 ${C + 90} 190 L${C + 80} 320 L${C - 80} 320 Z`, M.cloth('#7a8090', '#5a6070', '#3a3e4a'), { op: .92 })
    + line([[C + 20, 110], [C + 4, 150], [C + 24, 170], [C + 6, 214]], '#f4f8ff', 4) + glow(C + 14, 160, 50, '#e0ecff', .5)],
  harvestmask: ['#9a8a4a', () => path(`M${C - 92} 120 Q${C} 70 ${C + 92} 120 L${C + 86} 260 Q${C} 330 ${C - 86} 260 Z`, M.cloth('#f0d888', '#c8a858', '#8a7034'))
    + [-70, -50, -30, -10, 10, 30, 50, 70].map(x => line([[C + x, 96], [C + x * .96, 300]], '#9a8040', 2, { op: .6 })).join('')
    + eyes(186, '#140b0a', 34, 11) + path(`M${C - 40} 254 Q${C} 270 ${C + 40} 254`, 'none', { stroke: INK, w: 5 })
    + [-1, 1].map(s => path(`M${C + s * 70} 110 Q${C + s * 110} 60 ${C + s * 120} 30`, 'none', { stroke: INK, w: 10 }) + path(`M${C + s * 70} 110 Q${C + s * 110} 60 ${C + s * 120} 30`, 'none', { stroke: '#f0d070', w: 5 })).join('') + sheen(150, 130)],
  reapercowl: ['#5a6a3a', () => path(`M${C + 10} 70 Q${C + 120} 80 ${C + 110} 320 L${C - 110} 320 Q${C - 120} 110 ${C - 50} 64 Q${C - 80} 30 ${C - 130} 20 Q${C - 40} 20 ${C + 10} 70 Z`, M.cloth('#4a4436', '#2e2a22', '#18160f'))
    + path(`M${C - 104} 316 Q${C - 112} 120 ${C - 46} 66`, 'none', { stroke: '#6a8a3a', w: 4 })
    + ell(C, 214, 62, 74, '#080606', { w: 3 }) + [-1, 1].map(s => glow(C + s * 22, 206, 18, '#c8ff8a', .9) + dot(C + s * 22, 206, 4, '#f0ffd0')).join('')],
  championfin: ['#c09030', () => path(`M${C - 30} 110 Q${C - 20} 40 ${C + 40} 30 Q${C + 110} 40 ${C + 100} 120 Z`, M.gold())
    + [0, 1, 2].map(k => line([[C - 10 + k * 30, 110], [C + 6 + k * 30, 50 - k * 2]], '#a87420', 3)).join('')
    + dome(M.gold(), 104, 96, 156) + brim(M.gold(), 258, 124, 22)
    + path(`M${C - 70} 170 L${C + 70} 170 L${C + 64} 250 L${C - 64} 250 Z`, M.cloth('#a87420', '#7a5418', '#4a3210'))
    + [-50, -30, -10, 10, 30, 50].map(x => line([[C + x, 172], [C + x, 248]], '#ffd86a', 3)).join('') + [170, 200, 230].map(y => line([[C - 66, y], [C + 66, y]], '#ffd86a', 2.5)).join('')
    + glow(C, 120, 60, '#fff0b0', .45) + sheen(146, 136)],
  sunvisor: ['#d0a040', () => glow(C, 160, 120, '#ffe0a0', .5) + dome(M.leather(), 120, 92, 140)
    + path(`M${C - 104} 190 Q${C} 160 ${C + 104} 190 L${C + 70} 236 Q${C} 220 ${C - 70} 236 Z`, M.gold())
    + [-2, -1, 0, 1, 2].map(k => line([[C + k * 22, 184], [C + k * 40, 120]], '#fff2b0', 5, { op: .9 })).join('')
    + circ(C, 196, 14, M.cloth('#fff8d0', '#ffd86a', '#c89030'), { w: 3 }) + sheen(150, 140)],
  oracle: ['#c0a050', () => glow(C, 150, 120, '#fff0c0', .5) + path(`M${C - 100} 220 Q${C} 256 ${C + 100} 220 L${C + 96} 246 Q${C} 282 ${C - 96} 246 Z`, M.gold())
    + [-84, -56, -28, 0, 28, 56, 84].map((x, i) => line([[C + x, 226 + Math.abs(x) * .1], [C + x * 1.3, (i % 2 ? 140 : 110) + Math.abs(x) * .4]], INK, 9) + line([[C + x, 226 + Math.abs(x) * .1], [C + x * 1.3, (i % 2 ? 140 : 110) + Math.abs(x) * .4]], '#fff2b0', 4)).join('')
    + ell(C, 234, 22, 13, '#f8f4ec', { w: 3 }) + circ(C, 234, 9, '#5ab0ff', { w: 2 }) + dot(C, 234, 4, INK) + glow(C, 234, 36, '#8ad0ff', .7)]
};

// ---------- relics ----------
const coin = (r, fill, rim) => circ(C, C, r, fill) + circ(C, C, r - 14, 'none', { stroke: rim, w: 3 });
const cord = (pts, color = '#6a4a2a') => inkLine(pts, color, 4);
const relicsArt = {
  button: ['#4a5a6a', () => cord([[90, 90], [140, 150], [170, 170]], '#5a4a3a') + circ(C, 200, 62, M.bone()) + circ(C, 200, 46, 'none', { stroke: '#b2a07c', w: 3 })
    + [[-14, -14], [14, -14], [-14, 14], [14, 14]].map(([x, y]) => circ(C + x, 200 + y, 7, '#2a2018', { w: 2 })).join('') + sheen(170, 170)],
  salttooth: ['#5a6a7a', () => path(`M${C - 50} 110 Q${C} 90 ${C + 50} 110 Q${C + 60} 170 ${C + 40} 200 L${C + 30} 290 Q${C + 18} 300 ${C + 10} 280 L${C} 220 L${C - 10} 280 Q${C - 18} 300 ${C - 30} 290 L${C - 40} 200 Q${C - 60} 170 ${C - 50} 110 Z`, M.bone())
    + [[-30, 120], [-10, 112], [20, 116], [36, 130], [-40, 150], [30, 160]].map(([x, y]) => dot(C + x, y, 5, '#ffffff', .95)).join('') + sheen(170, 140)],
  knuckle: ['#6a4a3a', () => cord([[90, 80], [150, 140], [234, 140], [294, 80]], '#4a3020') + path(`M${C - 40} 150 Q${C - 60} 200 ${C - 30} 260 Q${C} 290 ${C + 30} 260 Q${C + 60} 200 ${C + 40} 150 Q${C} 130 ${C - 40} 150 Z`, M.bone())
    + ell(C, 210, 18, 26, M.cloth('#d8c8a0', '#b8a47a', '#8a7a54'), { w: 3 }) + line([[C - 30, 170], [C + 30, 170]], '#8a7a54', 3) + sheen(172, 180)],
  armring: ['#7a4a3a', () => ell(C, 200, 104, 70, 'none', { w: 34 }) + ell(C, 200, 104, 70, 'none', { stroke: '#c98a43', w: 24 })
    + ell(C, 200, 104, 70, 'none', { stroke: '#f2c27a', w: 6 }) + path(`M${C + 20} 140 Q${C + 70} 160 ${C + 100} 220 Q${C + 60} 250 ${C + 20} 268`, 'none', { stroke: '#7a1810', w: 14, op: .8 })
    + [-1, 1].map(s => circ(C + s * 104, 200, 14, M.bronze())).join('')],
  arrowhead: ['#5a6a8a', () => path(`M80 120 Q${C} 230 304 120`, 'none', { stroke: INK, w: 8 }) + path(`M80 120 Q${C} 230 304 120`, 'none', { stroke: '#7a5a3a', w: 4 })
    + [[-90, 140], [-56, 166], [-20, 180], [20, 180], [56, 166], [90, 140]].map(([x, y], i) => poly([[C + x - 12, y], [C + x + 12, y], [C + x, y + 40 + (i % 2) * 10]], i % 2 ? M.bronze() : M.iron(), { w: 3 })).join('')
    + poly([[C - 22, 186], [C + 22, 186], [C, 290]], M.bone())],
  bonewhistle: ['#6a6a8a', () => cord([[70, 100], [120, 150]], '#5a4a3a') + g(poly([[-110, -24], [110, -20], [120, 0], [110, 20], [-110, 24], [-124, 0]], M.bone())
    + [-50, -10, 30, 70].map(x => circ(x, 0, 8, '#2a2018', { w: 2 })).join('') + poly([[-110, -24], [-80, -24], [-80, 24], [-110, 24]], M.cloth('#c8b48a', '#a8946a', '#7a6a4a')) + sheen(10, -10), `translate(${C} ${C + 10}) rotate(-30)`)],
  pearl: ['#6a8a8a', () => path(`M${C - 110} 230 Q${C} 120 ${C + 110} 230 Q${C} 290 ${C - 110} 230 Z`, M.cloth('#5a5a64', '#3a3a44', '#222228'))
    + path(`M${C - 100} 230 Q${C} 160 ${C + 100} 230`, 'none', { stroke: '#a8b0c0', w: 3 }) + glow(C, 200, 60, '#d8e8f0', .5) + circ(C, 200, 34, M.cloth('#ffffff', '#c8ccd0', '#8a9098')) + sheen(180, 186, 12)],
  bognail: ['#5a5a4a', () => g(poly([[-120, -10], [100, -8], [140, 0], [100, 8], [-120, 10]], M.iron()) + ell(-124, 0, 12, 30, M.iron())
    + [[-60, -6], [0, 6], [50, -4]].map(([x, y]) => dot(x, y, 6, '#7a4a20', .8)).join('') + line([[-110, -4], [90, -3]], '#c0c8d0', 2, { op: .6 }), `translate(${C} ${C}) rotate(-50)`)],
  phalera: ['#5a7a7a', () => coin(84, M.silver(), '#94a0ac') + path(`M${C - 30} 150 Q${C} 136 ${C + 30} 150 Q${C + 36} 200 ${C} 236 Q${C - 36} 200 ${C - 30} 150 Z`, 'rgba(120,150,140,.45)', { stroke: '#6a8a80', w: 3 })
    + [[-50, -40], [40, 30], [-30, 50], [50, -40]].map(([x, y]) => dot(C + x, C + y, 9, '#5a9a7a', .55)).join('') + sheen(160, 150)],
  diploma: ['#7a6a4a', () => g(poly([[-100, -70], [100, -70], [100, 70], [-100, 70]], M.bronze()) + poly([[-86, -56], [86, -56], [86, 56], [-86, 56]], 'none', { stroke: '#86522a', w: 3 })
    + [-36, -16, 4, 24, 44].map(y => line([[-70, y], [70 - (y % 3) * 6, y]], '#86522a', 3, { op: .8 })).join('') + [[-80, -60], [80, -60]].map(([x, y]) => circ(x, y, 7, M.iron(), { w: 2 })).join(''), `translate(${C} ${C}) rotate(-8)`)],
  torque: ['#b08a3a', () => path(`M${C - 90} 150 Q${C - 110} 280 ${C} 286 Q${C + 110} 280 ${C + 90} 150`, 'none', { stroke: INK, w: 30 }) + path(`M${C - 90} 150 Q${C - 110} 280 ${C} 286 Q${C + 110} 280 ${C + 90} 150`, 'none', { stroke: '#f0c050', w: 20 })
    + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const t = k / 8, x = C - 96 + t * 192, y = 150 + Math.sin(t * Math.PI) * 132; return line([[x - 6, y - 8], [x + 6, y + 8]], '#a87420', 3); }).join('')
    + [-1, 1].map(s => circ(C + s * 90, 146, 20, M.gold())).join('')],
  votive: ['#a06a3a', () => glow(C + 70, 150, 50, '#ffb050', .9) + path(`M${C - 100} 220 Q${C - 100} 180 ${C - 40} 176 L${C + 80} 176 Q${C + 120} 190 ${C + 70} 210 Q${C} 270 ${C - 100} 220 Z`, M.cloth('#d8906a', '#b86a44', '#7a4024'))
    + ell(C - 10, 184, 40, 10, '#3a1e10', { w: 2 }) + path(`M${C + 70} 168 Q${C + 60} 140 ${C + 72} 116 Q${C + 86} 140 ${C + 76} 168 Z`, M.ember(), { w: 3 })
    + line([[C - 100, 220], [C - 140, 200]], '#b86a44', 10) + sheen(150, 196, 14)],
  rosary: ['#7a4a3a', () => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2; return circ(C + Math.cos(a) * 92, 170 + Math.sin(a) * 70, 11, M.cloth('#6a6060', '#3a3434', '#1e1a1a'), { w: 3 }); }).join('')
    + line([[C, 240], [C, 290]], '#3a3434', 5) + poly([[C - 6, 280], [C + 6, 280], [C + 6, 330], [C - 6, 330]], M.ember(), { w: 3 }) + poly([[C - 20, 296], [C + 20, 296], [C + 20, 306], [C - 20, 306]], M.ember(), { w: 3 })],
  pyreash: ['#a04a20', () => glow(C, 220, 70, '#ff8a3a', .7) + path(`M${C - 22} 90 L${C + 22} 90 L${C + 22} 130 Q${C + 70} 160 ${C + 70} 220 Q${C + 70} 300 ${C} 300 Q${C - 70} 300 ${C - 70} 220 Q${C - 70} 160 ${C - 22} 130 Z`, 'rgba(220,236,248,.35)', { w: 4 })
    + path(`M${C - 64} 220 Q${C} 200 ${C + 64} 220 Q${C + 64} 294 ${C} 294 Q${C - 64} 294 ${C - 64} 220 Z`, M.cloth('#8a7a70', '#5a4e48', '#3a302c'), { w: 0 })
    + [[-20, 250], [16, 240], [30, 270], [-34, 270]].map(([x, y]) => dot(C + x, y, 4, '#ff9a4a')).join('') + poly([[C - 26, 74], [C + 26, 74], [C + 26, 96], [C - 26, 96]], M.wood()) + sheen(150, 190, 12)],
  brazier: ['#b06a2a', () => glow(C, 110, 60, '#ff9a4a', .8) + circ(C, 110, 46, 'none', { w: 26 }) + circ(C, 110, 46, 'none', { stroke: '#c98a43', w: 16 })
    + poly([[C - 12, 150], [C + 12, 150], [C + 12, 300], [C - 12, 300]], M.bronze()) + poly([[C + 12, 250], [C + 50, 250], [C + 50, 266], [C + 12, 266]], M.bronze()) + poly([[C + 12, 280], [C + 40, 280], [C + 40, 296], [C + 12, 296]], M.bronze())
    + circ(C, 110, 16, M.ember(), { w: 3 })],
  huskheart: ['#a04a20', () => glow(C, 196, 100, '#ff6a2a', .7) + path(`M${C} 300 Q${C - 120} 220 ${C - 90} 140 Q${C - 50} 90 ${C} 140 Q${C + 50} 90 ${C + 90} 140 Q${C + 120} 220 ${C} 300 Z`, M.slag())
    + line([[C - 50, 150], [C - 20, 190], [C - 40, 230], [C, 260]], '#ff8a3a', 5) + line([[C + 40, 140], [C + 20, 180], [C + 50, 220]], '#ffb050', 4) + dot(C - 20, 190, 10, '#ffd090', .9)],
  kilnbrick: ['#8a5a3a', () => poly([[C - 110, 160], [C + 70, 130], [C + 120, 170], [C + 100, 260], [C - 60, 290], [C - 120, 240]], M.cloth('#c8784a', '#9a5434', '#6a3420'))
    + poly([[C - 110, 160], [C + 70, 130], [C + 120, 170], [C - 60, 196]], M.cloth('#6a6a80', '#4a4a64', '#2e2e44'), { w: 3 }) + [[-60, 230], [20, 220], [60, 240], [-20, 260]].map(([x, y]) => dot(C + x, y, 4, '#5a2e18')).join('') + sheen(140, 160, 16)],
  collar: ['#6a6060', () => path(`M${C + 60} 116 Q${C + 120} 180 ${C + 70} 260 Q${C} 300 ${C - 70} 260 Q${C - 120} 180 ${C - 60} 116`, 'none', { stroke: INK, w: 36 }) + path(`M${C + 60} 116 Q${C + 120} 180 ${C + 70} 260 Q${C} 300 ${C - 70} 260 Q${C - 120} 180 ${C - 60} 116`, 'none', { stroke: '#6a7078', w: 26 })
    + [-1, 1].map(s => poly([[C + s * 46, 104], [C + s * 76, 104], [C + s * 72, 128], [C + s * 50, 128]], M.iron())).join('') + [[-80, 200], [80, 200], [0, 286]].map(([x, y]) => circ(C + x, y, 6, '#a0a8b0', { w: 2 })).join('')],
  brand: ['#a04a2a', () => g(shaft(-140, 30, 9, M.darkwood()) + poly([[30, -6], [80, -6], [80, 6], [30, 6]], M.iron()), `translate(${C} ${C + 40}) rotate(-40)`)
    + glow(250, 120, 60, '#ff6a2a', .6) + circ(250, 120, 40, 'none', { w: 18 }) + circ(250, 120, 40, 'none', { stroke: '#c84a2a', w: 10 }) + line([[230, 100], [270, 140]], INK, 16) + line([[230, 100], [270, 140]], '#ff8a3a', 8)],
  anvilchip: ['#6a6a70', () => poly([[C - 100, 200], [C - 40, 140], [C + 80, 130], [C + 110, 180], [C + 60, 260], [C - 70, 270]], M.iron())
    + poly([[C - 40, 140], [C + 80, 130], [C + 110, 180], [C - 10, 196]], M.steel(), { w: 3 }) + line([[C - 60, 220], [C + 40, 210]], '#474d55', 3) + sheen(160, 160, 16)],
  ribbon: ['#a05a7a', () => path(`M${C - 20} 100 Q${C - 110} 150 ${C - 60} 220 Q${C - 20} 280 ${C - 80} 320`, 'none', { stroke: INK, w: 34 }) + path(`M${C - 20} 100 Q${C - 110} 150 ${C - 60} 220 Q${C - 20} 280 ${C - 80} 320`, 'none', { stroke: '#d87aa0', w: 24 })
    + path(`M${C + 20} 100 Q${C + 100} 170 ${C + 50} 230 Q${C + 10} 290 ${C + 70} 330`, 'none', { stroke: INK, w: 34 }) + path(`M${C + 20} 100 Q${C + 100} 170 ${C + 50} 230 Q${C + 10} 290 ${C + 70} 330`, 'none', { stroke: '#c0648a', w: 24 })
    + ell(C, 104, 30, 22, M.cloth('#f0a0c0', '#d87aa0', '#9a4a6a'))],
  mirror: ['#7a7a9a', () => g(grip(30, 130, 12, M.dark()) + pommel(134, 12, M.silver()), `translate(${C} ${C}) rotate(60)`) + circ(C - 10, 160, 74, M.silver())
    + circ(C - 10, 160, 58, M.cloth('#2a2834', '#1a1820', '#0c0a10'), { w: 3 }) + path(`M${C - 50} 130 Q${C - 30} 110 ${C} 118`, 'none', { stroke: '#8a88a0', w: 4, op: .6 })],
  spentbolt: ['#6a5a4a', () => g(poly([[-130, -6], [100, -6], [100, 6], [-130, 6]], M.wood()) + poly([[100, -14], [150, 0], [100, 14]], M.iron())
    + [-1, 1].map(s => poly([[-130, 0], [-100, s * 22], [-70, s * 4]], M.cloth('#d8d0c0', '#a8a090', '#7a7060'), { w: 3 })).join('') + line([[110, -6], [136, 0]], '#fff', 2), `translate(${C} ${C}) rotate(-35)`)],
  monocle: ['#7a5aa0', () => cord([[90, 300], [130, 270], [140, 230]], '#c8a060') + circ(C + 10, 170, 74, M.gold()) + circ(C + 10, 170, 56, M.cloth('#5a3a7a', '#3a2450', '#1e1230'), { w: 3 })
    + glow(C + 10, 170, 50, '#b07aff', .55) + ell(C - 14, 146, 16, 9, '#e8d8ff', { w: 0, op: .8 })],
  palelock: ['#8a8ab0', () => [-24, -8, 8, 24].map((x, i) => path(`M${C + x} 110 Q${C + x - 60 + i * 20} 200 ${C + x} 250 Q${C + x + 40} 300 ${C + x - 10} 330`, 'none', { stroke: INK, w: 16 })).join('')
    + [-24, -8, 8, 24].map((x, i) => path(`M${C + x} 110 Q${C + x - 60 + i * 20} 200 ${C + x} 250 Q${C + x + 40} 300 ${C + x - 10} 330`, 'none', { stroke: i % 2 ? '#f4f4f8' : '#d8dce8', w: 9 })).join('')
    + poly([[C - 36, 120], [C + 36, 120], [C + 30, 140], [C - 30, 140]], M.dark()) + glow(C, 220, 80, '#d8e0ff', .3)],
  tear: ['#7a8ab0', () => glow(C, 210, 80, '#c8d8ff', .55) + path(`M${C} 90 Q${C + 80} 200 ${C + 70} 240 Q${C + 60} 300 ${C} 300 Q${C - 60} 300 ${C - 70} 240 Q${C - 80} 200 ${C} 90 Z`, M.glass())
    + path(`M${C - 30} 200 Q${C - 40} 240 ${C - 20} 270`, 'none', { stroke: '#fff', w: 6, op: .8 }) + dot(C + 20, 250, 8, '#ffffff', .6)],
  frozentear: ['#6aa0d0', () => glow(C, 210, 90, '#a8d8ff', .6) + poly([[C, 80], [C + 60, 180], [C + 70, 250], [C + 30, 300], [C - 30, 300], [C - 70, 250], [C - 60, 180]], M.ice())
    + line([[C, 80], [C, 300]], '#ffffff', 2.5, { op: .7 }) + line([[C - 60, 180], [C + 60, 180]], '#8ab8e0', 2) + line([[C - 70, 250], [C + 70, 250]], '#8ab8e0', 2) + [[-1, 1]].flat().map(s => line([[C + s * 30, 300], [C + s * 34, 330]], '#dff2ff', 4)).join('')],
  snowdrop: ['#8ab0c8', () => path(`M${C - 70} 300 L${C - 70} 150 Q${C - 70} 80 ${C} 80 Q${C + 70} 80 ${C + 70} 150 L${C + 70} 300 Z`, 'rgba(220,236,248,.25)', { w: 4 })
    + line([[C, 290], [C, 170], [C + 20, 140]], '#5a8a3a', 5) + line([[C, 250], [C - 30, 220]], '#5a8a3a', 4)
    + [-1, 0, 1].map(s => path(`M${C + 20} 146 Q${C + 20 + s * 26} 170 ${C + 20 + s * 10} 200 Q${C + 20} 190 ${C + 20} 146 Z`, '#ffffff', { w: 3 })).join('')
    + poly([[C - 80, 296], [C + 80, 296], [C + 80, 316], [C - 80, 316]], M.wood()) + path(`M${C - 50} 140 Q${C - 46} 110 ${C - 30} 100`, 'none', { stroke: '#fff', w: 5, op: .6 })],
  keyring: ['#7a6a4a', () => circ(C, 140, 52, 'none', { w: 16 }) + circ(C, 140, 52, 'none', { stroke: '#8a7a5a', w: 8 })
    + [[-60, 70], [-20, 100], [24, 100], [62, 72]].map(([dx, len], i) => { const x = C + dx, y = 190; return line([[x, y - 20], [x + dx * .2, y + len]], INK, 14) + line([[x, y - 20], [x + dx * .2, y + len]], i % 2 ? '#c09a5a' : '#8a929a', 7) + poly([[x + dx * .2, y + len - 16], [x + dx * .2 + 16, y + len - 16], [x + dx * .2 + 16, y + len - 4], [x + dx * .2, y + len - 4]], i % 2 ? M.bronze() : M.iron(), { w: 2.5 }) + circ(x, y - 26, 12, 'none', { w: 9, stroke: i % 2 ? '#c09a5a' : '#8a929a' }); }).join('')],
  lychnail: ['#5a7a5a', () => g(poly([[-130, -11], [100, -8], [146, 0], [100, 8], [-130, 11]], M.iron()) + poly([[-140, -30], [-122, -30], [-122, 30], [-140, 30]], M.iron())
    + line([[-110, -4], [90, -3]], '#c0c8d0', 2, { op: .6 }) + [[-40, 4], [30, -4]].map(([x, y]) => dot(x, y, 6, '#5a8a5a', .7)).join(''), `translate(${C} ${C}) rotate(-60)`) + glow(C - 40, 260, 40, '#a8ffc0', .3)],
  gaolwhistle: ['#6a6a78', () => cord([[80, 100], [130, 150], [150, 170]], '#5a5a60') + g(poly([[-90, -28], [70, -28], [96, 0], [70, 28], [-90, 28]], M.iron())
    + circ(-90, 0, 30, M.iron()) + circ(-90, 0, 14, INK, { w: 2 }) + poly([[20, -28], [50, -28], [40, -8], [20, -8]], INK, { w: 2 }) + sheen(0, -14, 16), `translate(${C + 20} ${C + 30}) rotate(-25)`)],
  manacle: ['#7a5a3a', () => circ(C - 50, 220, 56, 'none', { w: 30 }) + circ(C - 50, 220, 56, 'none', { stroke: '#8a5a34', w: 20 }) + circ(C - 50, 220, 56, 'none', { stroke: '#b07a4a', w: 4 })
    + [0, 1, 2, 3].map(k => ell(C + 20 + k * 28, 170 - k * 26, 16, 10, 'none', { w: 11, stroke: '#7a5030' })).join('') + [[-80, 180], [-20, 260], [-90, 250]].map(([x, y]) => dot(C + x, y, 6, '#5a2a10', .9)).join('')
    + poly([[C - 64, 154], [C - 36, 154], [C - 36, 172], [C - 64, 172]], M.iron(), { w: 3 })],
  bottled: ['#7a8ad0', () => glow(C, 210, 90, '#c8d8ff', .6) + path(`M${C - 26} 90 L${C + 26} 90 L${C + 26} 120 Q${C + 84} 150 ${C + 84} 220 Q${C + 84} 310 ${C} 310 Q${C - 84} 310 ${C - 84} 220 Q${C - 84} 150 ${C - 26} 120 Z`, 'rgba(210,226,248,.3)', { w: 4 })
    + line([[C - 10, 140], [C + 20, 190], [C - 20, 220], [C + 16, 270], [C - 4, 296]], '#ffffff', 5) + line([[C + 20, 190], [C + 50, 210]], '#e8f0ff', 3)
    + poly([[C - 30, 72], [C + 30, 72], [C + 30, 94], [C - 30, 94]], M.cloth('#c8483a', '#9a2a20', '#6a1810')) + sheen(150, 180, 14)],
  stormglass: ['#8a7ab0', () => cord([[100, 90], [150, 140], [170, 150]], '#5a5060') + glow(C, 200, 70, '#d8c8ff', .5)
    + path(`M${C - 40} 140 Q${C - 70} 200 ${C - 30} 260 Q${C + 10} 290 ${C + 50} 250 Q${C + 70} 190 ${C + 30} 140 Q${C} 120 ${C - 40} 140 Z`, M.cloth('#c8b8a0', '#9a8a74', '#6a5a4a'))
    + line([[C - 20, 160], [C + 10, 200], [C - 10, 230], [C + 20, 260]], '#e8e0ff', 4) + sheen(172, 170)],
  olivepit: ['#7a8a4a', () => glow(C, 200, 80, '#e0f0a0', .4) + [-1, 1].map(s => path(`M${C} 130 Q${C + s * 80} 90 ${C + s * 110} 120 Q${C + s * 70} 150 ${C} 130 Z`, M.olive(), { w: 3 })).join('')
    + ell(C, 210, 50, 74, M.cloth('#d8b88a', '#a88a5a', '#7a5e38')) + [[-20, 180], [10, 210], [-10, 240], [20, 170]].map(([x, y]) => line([[C + x, y], [C + x + 14, y + 6]], '#7a5e38', 3)).join('') + sheen(172, 176)],
  whetstone: ['#7a7a6a', () => g(poly([[-130, -30], [120, -24], [136, 0], [120, 24], [-130, 30], [-144, 0]], M.cloth('#a8a89a', '#7a7a6c', '#4e4e44'))
    + [-90, -40, 10, 60].map(x => line([[x, -20], [x + 30, 18]], '#c8c8ba', 2, { op: .6 })).join('') + sheen(-20, -14, 20), `translate(${C} ${C + 10}) rotate(-20)`)
    + line([[100, 110], [130, 90]], '#fff', 4, { op: .7 }) + line([[120, 130], [160, 110]], '#fff', 3, { op: .5 })],
  wristwrap: ['#c0904a', () => g([0, 1, 2, 3, 4].map(k => poly([[-90, -70 + k * 28], [90, -80 + k * 28], [90, -54 + k * 28], [-90, -44 + k * 28]], M.cloth('#f8f0dc', '#e0d4b8', '#a89a7e'), { w: 3 })).join('')
    + path('M60 -40 Q100 10 70 70', 'none', { stroke: '#7a1810', w: 10, op: .5 }) + path('M90 60 Q130 90 120 130 Q140 100 150 120', 'none', { stroke: INK, w: 12 }) + path('M90 60 Q130 90 120 130 Q140 100 150 120', 'none', { stroke: '#e0d4b8', w: 6 }), `translate(${C - 10} ${C}) rotate(-15)`) + glow(C, C, 90, '#ffe0a0', .3)],
  thumbring: ['#b0903a', () => glow(C, C, 90, '#ffe0a0', .35) + ell(C, 200, 84, 60, 'none', { w: 44 }) + ell(C, 200, 84, 60, 'none', { stroke: '#8a6a40', w: 34 }) + ell(C, 200, 84, 60, 'none', { stroke: '#c8a070', w: 8 })
    + path(`M${C + 40} 148 Q${C + 96} 176 ${C + 90} 236`, 'none', { stroke: '#f8e0b0', w: 6, op: .7 }) + circ(C, 140, 12, M.gold(), { w: 3 })],
  sparrow: ['#c0a060', () => glow(C, C, 130, '#fff0c0', .5) + path(`M110 300 Q150 200 260 90 Q280 130 250 180 Q220 240 150 280 Z`, M.cloth('#c89a6a', '#8a5e3a', '#5a3a22'))
    + line([[110, 300], [260, 90]], '#f0e0c0', 4) + [0, 1, 2, 3, 4, 5].map(k => { const t = .25 + k * .12, x = 110 + 150 * t, y = 300 - 210 * t; return line([[x, y], [x + 40 - k * 3, y + 20 + k * 2]], '#5a3a22', 2.5) + line([[x, y], [x - 20, y - 14]], '#f0d8b0', 2, { op: .6 }); }).join('')],
  sunlit: ['#d0a040', () => glow(C, C, 140, '#fff0b0', .6) + coin(80, M.gold(), '#a87420') + circ(C, C, 26, M.cloth('#fffbe0', '#ffe07a', '#d0a040'), { w: 3 })
    + Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return line([[C + Math.cos(a) * 34, C + Math.sin(a) * 34], [C + Math.cos(a) * 52, C + Math.sin(a) * 52]], '#fff6c8', 5); }).join('') + sheen(160, 150, 18)]
};

// ---------- render ----------
function exhibitionArmor(sun) {
  const edge = sun ? M.gold() : M.ice();
  const base = sun ? M.red() : mat('#408799','#1c5269','#0d263b');
  const panel = sun ? M.bronze() : mat('#57dad0','#22838d','#15475e');
  let art = path('M76 95 L145 62 Q192 106 239 62 L308 95 L264 204 L290 321 L192 349 L94 321 L120 204Z', base);
  for (let y = 302; y > 115; y -= 36) {
    if (sun) {
      for (let i = -2; i <= 2; i++) art += g(path('M-16 -23 H16 V5 L0 21 L-16 5Z', i ? panel : edge)
        + line([[-11,1],[0,12],[11,1]], '#ffda7c', 3), 'translate(' + (192+i*32) + ' ' + y + ')');
    } else art += g(path('M106 -40 L192 -4 L278 -40 L271 0 L192 34 L113 0Z',panel)
      + line([[115,-7],[192,26],[269,-7]], '#aaeff1', 5), 'translate(0 ' + y + ')');
  }
  for (const flip of ['', 'translate(384 0) scale(-1 1)']) art += g(
    path('M144 56 Q47 44 31 155 L99 183 L139 104Z', base)
    + path('M147 57 Q74 32 42 122 L109 149Z', edge)
    + path('M134 62 Q77 55 54 116 L101 133Z', panel)
    + circ(92,100,10,edge) + sheen(84,78,16), flip);
  return art + path('M135 54 Q192 105 249 54 L257 88 L192 152 L127 88Z', edge)
    + path('M146 56 Q192 84 238 56 Q192 147 146 56Z',M.dark())
    + (sun ? circ(192,146,34,edge) + circ(192,146,21,M.red()) : path('M192 98 L221 142 L192 204 L163 142Z',edge))
    + sheen(183,139,14) + path('M108 258 L192 274 L276 258 L279 285 L192 305 L105 285Z',M.dark())
    + poly([[167,268],[217,268],[217,303],[167,303]],edge) + circ(192,285,11,base);
}
const exhibitionArt = {
  sunscale: ['#ff8324', () => exhibitionArmor(true)],
  tideguard: ['#22d4d9', () => exhibitionArmor(false)],
  khopesh: ['#ffa238', () => diag(grip(-175,-93,13,M.red()) + pommel(-177,17,M.gold())
    + path('M-95 -16 L14 -16 Q103 91 173 -39 Q157 109 40 66 L-10 18 L-95 16Z',M.gold())
    + path('M-83 -6 L10 -6 Q92 85 160 -5 Q102 104 0 6 L-83 6Z',M.copper(),{w:2})
    + path('M-88 -42 L-72 0 L-88 42 L-105 0Z',M.gold()) + circ(-88,0,22,M.gold()) + circ(-88,0,13,M.red()) + sheen(113,44))],
  tidelance: ['#40caca', () => diag(shaft(-196,94,10,M.sea()) + grip(-134,-36,12,M.dark(),'#419f9f')
    + [-188,-144,-39,50].map(x => shaft(x,x+15,14,M.gold())).join('')
    + path('M90 0 L50 -49 L127 -26 L205 0 L127 26 L50 49Z',M.ice())
    + path('M91 0 L181 0 L123 18 L74 33Z',M.sea(),{w:2})
    + line([[73,-32],[119,-17],[176,-4]],'#298291',5) + circ(94,0,16,M.gold()) + circ(94,0,9,M.ice()) + sheen(126,-17))],
};

const all = [
  ...Object.entries(exhibitionArt),
  ...Object.entries(weaponsArt).map(([k, v]) => [k, v]),
  ...Object.entries(helmsArt).map(([k, v]) => [k, v]),
  ...Object.entries(relicsArt).map(([k, v]) => [`relic.${k}`, v])
];
const args = process.argv.slice(2);
const sheet = args.includes('--sheet');
const only = args.filter(a => !a.startsWith('--'));
const list = only.length ? all.filter(([k]) => only.includes(k)) : all;
const work = join(tmpdir(), 'ash-item-art');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
for (const [key, [color, body]] of list) writeFileSync(join(work, `${key}.svg`), frame(color, body));

function shot(svgFile, png, size = '384,384') {
  return new Promise((resolve, reject) => {
    const p = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--window-size=${size}`, `--screenshot=${png}`, `--user-data-dir=${png}.profile`, `file://${svgFile}`], { stdio: 'ignore' });
    p.on('exit', code => code === 0 ? resolve() : reject(new Error(`${svgFile}: chrome ${code}`)));
  });
}
const queue = [...list];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let next; (next = queue.shift());) {
    const [key] = next, svg = join(work, `${key}.svg`), png = join(work, `${key}.png`);
    await shot(svg, png);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', png, '--out', join(OUT, `${key}.jpg`)], { stdio: 'ignore' });
  }
}));
console.log(`${list.length} paintings written to ${OUT}`);
if (sheet) {
  const html = `<html><body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(10,192px);gap:2px">${list.map(([k]) => `<div style="position:relative"><img src="${OUT}${k}.jpg" width="192" height="192"><span style="position:absolute;left:3px;bottom:2px;color:#fff;font:10px sans-serif;text-shadow:0 0 3px #000">${k}</span></div>`).join('')}</body></html>`;
  writeFileSync(join(work, 'sheet.html'), html);
  const rows = Math.ceil(list.length / 10);
  await shot(join(work, 'sheet.html'), join(work, 'sheet.png'), `${10 * 194},${rows * 194}`);
  console.log(`contact sheet: ${join(work, 'sheet.png')}`);
}
