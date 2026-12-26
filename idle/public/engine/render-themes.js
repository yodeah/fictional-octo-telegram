// Each map's look, put together from the painters before it.
(function (root) {
  const D = root.HadesDraw, S = D.state;
  const {
    cavern, caveRoof, templeStone, fissures, seal, surroundings, drawShimmer, drawCrackPulse, drawBats,
    drawFalls, drawMist, drawCrowd, drawShafts, drawMotes, forgeBackdrop, K, dusk, ellipsePath,
    rockLooks, columnLooks, statueLooks, drawPit, banner, gardenBackdrop, nightSky, gardenInlay, glow,
    drawBirds, drawPetals, drawButterflies, courses, setts, flags, floodwater, ironAndCinders, turf
  } = D;

  const themes = {
    temple: {
      moat: ['#127a6c', '#14305c', '#14082a'],
      ripple: r => `rgba(${90 + r() * 80},230,210,${.04 + r() * .09})`,
      backdrop: cavern,
      sky: ['#06020c', '#12061f'], overhead: (g, r) => caveRoof(g, r, '#1d0c2e', 'rgba(200,110,170,.35)'),
      wall: { hue: 184, turn: 55, sat: 38, light: 25, drop: 17, buttress: '#2c5c62', buttressLight: 'rgba(170,245,225,.22)', niche: '#061820',
        glow: ['rgba(255,160,90,.28)', '#ffc07a', 'rgba(110,255,220,.18)', '#8ff7da'], bands: ['#5a4a2c', '#3a3a30'] },
      platform: '#304548', grout: '#1f3338', stone: templeStone,
      pave: courses, worn: 'rgba(176,214,212,.05)', overlay: floodwater,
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
      platform: '#3a2622', grout: '#1a0f0d', stone: (r, lift = 0) => `hsl(${8 + r() * 22}, ${10 + r() * 12}%, ${14 + r() * 6 + lift * .5}%)`,
      pave: setts, worn: 'rgba(214,170,140,.05)', overlay: ironAndCinders,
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
        for (const o of S.arena.obstacles) if (o.kind === 'pit') drawPit(o);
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
      platform: '#9aa284', grout: '#747757', stone: (r, lift = 0) => `hsl(${38 + r() * 26}, ${12 + r() * 14}%, ${52 + r() * 8 + lift * .5}%)`,
      pave: flags, worn: 'rgba(214,200,160,.09)', overlay: turf,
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
        S.ctx.save();
        S.ctx.globalCompositeOperation = 'lighter';
        S.ctx.scale(1, K);
        glow(0, 0, S.unit * 3, '255,235,170', .08 + Math.sin(S.clock * 1.1) * .03);
        S.ctx.restore();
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
  const look = () => S.arena.theme ?? S.mapKey;
  const theme = () => themes[look()] || themes.temple;

  Object.assign(D, { theme, look });
})(this);
