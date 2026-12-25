// Gear, spells and fighter kits for the 2.5D arena. Weapon damage, energy costs, armor matchups and
// spells came from the old side-view battler; reach and timing are tuned for a two-dimensional floor.
// Loads in the browser and in Node (tools/hades-balance.js).
(function (root) {
  // shape: arc (sweep), thrust (narrow lunge), slam (circle where the weapon lands), bolt (projectile).
  // lunge: a long thrust steps the fighter this far forward as it lands, so its tip reaches reach + lunge.
  const weapons = {
    khopesh: { name: 'Sun khopesh', style: 'melee', shape: 'arc', reach: 2.05, spread: 1.38, damage: 14, energy: 15, windup: .32, recover: .38, stance: 31, block: .23 },
    tidelance: { name: 'Tide lance', style: 'melee', range: 'long', shape: 'thrust', lunge: .25, reach: 2.72, spread: .48, damage: 17, energy: 16, windup: .37, recover: .41, stance: 32, block: .28 },
    rapier: { name: 'Rapier', style: 'melee', range: 'long', shape: 'thrust', lunge: .25, reach: 2.45, spread: .42, damage: 9, energy: 10, windup: .23, recover: .29, stance: 17, block: .20 },
    longbow: { name: 'Longbow', style: 'ranged', shape: 'bolt', reach: 10.4, speed: 20, damage: 30, energy: 12, windup: .52, recover: .42, stance: 19, block: .30, twoHanded: true },
    heavycrossbow: { name: 'Heavy crossbow', style: 'ranged', shape: 'bolt', reach: 9.8, speed: 21, damage: 45, energy: 15, windup: .69, recover: .74, stance: 38, push: 1.4, block: .24, twoHanded: true },
    katar: { name: 'Katar', style: 'melee', range: 'short', shape: 'thrust', reach: 1.65, spread: .55, damage: 8, trainedDamage: 10, energy: 10, windup: .20, recover: .27, stance: 16, block: .20 },
    glaive: { name: 'Crescent glaive', style: 'melee', range: 'long', shape: 'arc', reach: 2.65, spread: 1.35, damage: 39, energy: 22, windup: .49, recover: .49, stance: 38, block: .28, heavy: true, twoHanded: true },
    sword: { name: 'Sword', style: 'melee', shape: 'arc', reach: 2.0, spread: 1.15, damage: 13, energy: 14, windup: .30, recover: .34, stance: 29, block: .25 },
    spear: { name: 'Spear', style: 'melee', range: 'long', shape: 'thrust', lunge: .25, reach: 2.8, spread: .42, damage: 15, energy: 14, windup: .31, recover: .38, stance: 27, block: .30 },
    axe: { name: 'Axe', style: 'melee', shape: 'arc', reach: 1.85, spread: 1.05, damage: 25, energy: 18, windup: .40, recover: .44, stance: 36, block: .31, breaks: true },
    maul: { name: 'War maul', style: 'melee', shape: 'slam', reach: 1.8, radius: 1.55, damage: 48, energy: 26, windup: .66, recover: .62, stance: 52, block: .30, breaks: true, heavy: true, twoHanded: true },
    greatsword: { name: 'Greatsword', style: 'melee', range: 'long', shape: 'arc', reach: 2.45, spread: 1.55, damage: 39, energy: 23, windup: .54, recover: .54, stance: 46, block: .25, heavy: true, twoHanded: true },
    mace: { name: 'Mace', style: 'melee', shape: 'arc', reach: 1.8, spread: 1.1, damage: 16, energy: 17, windup: .35, recover: .40, stance: 40, block: .25, breaks: true },
    crossbow: { name: 'Crossbow', style: 'ranged', shape: 'bolt', reach: 9.5, speed: 17, damage: 30, energy: 11, windup: .54, recover: .48, stance: 22, push: .8, hinder: .8, block: .30 },
    bow: { name: 'Repeating bow', style: 'ranged', shape: 'bolt', reach: 8.5, speed: 15, damage: 17, energy: 8, windup: .32, recover: .32, stance: 12, hinder: .35, block: .30 },
    // The two champions' own gear.
    gladius: { name: 'Gladius', style: 'melee', range: 'short', shape: 'arc', reach: 1.9, spread: 1.1, damage: 11, energy: 14, windup: .29, recover: .32, stance: 30, block: .25 },
    pilum: { name: 'Pilum', style: 'ranged', shape: 'bolt', reach: 8, speed: 16, damage: 34, energy: 13, windup: .5, recover: .5, stance: 26, push: 1, hinder: .6, block: .30 },
    recurve: { name: 'Composite bow', style: 'ranged', shape: 'bolt', reach: 9, speed: 18, damage: 20, energy: 9, windup: .38, recover: .34, stance: 14, hinder: .4, block: .30 },
    sica: { name: 'Sica', style: 'melee', range: 'short', shape: 'arc', reach: 1.8, spread: 1.25, damage: 11, energy: 11, windup: .23, recover: .29, stance: 24, block: .22 },
    // The wider armory, open to any champion.
    // Trident: three barbed prongs, a little wider than a spear's point; a hit snags and slows.
    trident: { name: 'Trident', style: 'melee', range: 'long', shape: 'thrust', lunge: .25, reach: 2.85, spread: .6, damage: 14, energy: 14, windup: .31, recover: .38, stance: 26, block: .30, hinder: .9 },
    // Flail: a spiked ball on a chain that whips around a raised shield, so it is rarely blocked.
    flail: { name: 'Flail', style: 'melee', shape: 'arc', reach: 2.15, spread: 1.3, damage: 18, energy: 17, windup: .35, recover: .4, stance: 34, block: .06 },
    // Falx: a two-handed Dacian blade hooked forward like a beak; heavy, and it splits shields.
    falx: { name: 'Falx', style: 'melee', range: 'long', shape: 'arc', reach: 2.35, spread: 1.45, damage: 31, energy: 22, windup: .43, recover: .45, stance: 44, block: .22, heavy: true, twoHanded: true, breaks: true },
    // War hammer: a one-handed overhead slam that crushes stance and knocks the wind out.
    hammer: { name: 'War hammer', style: 'melee', shape: 'slam', reach: 1.65, radius: 1.15, damage: 17, energy: 18, windup: .47, recover: .46, stance: 40, block: .25, breaks: true, winded: 9 },
    // Sling: a stone whirled overhead and loosed fast; light, but it rattles the stance.
    sling: { name: 'Sling', style: 'ranged', shape: 'bolt', reach: 8.8, speed: 21, damage: 14, energy: 7, windup: .42, recover: .3, stance: 30, push: .7, block: .30 },
    staff: { name: 'Staff', style: 'magic', shape: 'bolt', reach: 8, speed: 11, damage: 8, energy: 6, windup: .42, recover: .42, stance: 10, block: .10, spellPower: 1.3 }
  };

  // Every weapon's second attack. A fighter uses it when the moment fits (use names the rule in
  // sim-decisions.js altRules) and then waits cooldown seconds. Unset values come from the weapon. hook is a
  // backhand cut, spin a full turn that hits all round. push below zero drags the rival in;
  // guardBreak keeps a shield down that long; pierce ignores armor; lob flies over pillars.
  const techniques = {
    khopesh: { name: 'Sun snare', use: 'reachEdge', shape: 'hook', reach: 2.36, spread: 1.12, damage: 11, energy: 13, windup: .27, recover: .33, stance: 23, block: .14, push: -1.2, cooldown: 3 },
    tidelance: { name: 'Undertow', use: 'crowded', shape: 'arc', reach: 1.9, spread: 1.95, damage: 9, energy: 14, windup: .26, recover: .36, stance: 29, push: 1.7, interrupt: true, cooldown: 3 },
    rapier: { name: 'Sweeping riposte', use: 'winding', shape: 'hook', reach: 2.15, spread: 1.1, damage: 12, energy: 13, windup: .17, recover: .35, stance: 20, interrupt: true, cooldown: 2.8 },
    longbow: { name: 'Full draw', use: 'clear', shape: 'bolt', damage: 39, energy: 16, windup: .74, recover: .46, speed: 24, stance: 25, cooldown: 4 },
    heavycrossbow: { name: 'Siege bolt', use: 'shielded', shape: 'bolt', damage: 48, energy: 19, windup: .85, recover: .80, speed: 23, stance: 44, block: .1, push: 1.7, breaks: true, cooldown: 5 },
    katar: { name: 'Counter jab', use: 'winding', shape: 'thrust', reach: 1.75, spread: .6, damage: 8, energy: 12, windup: .15, recover: .33, stance: 18, interrupt: true, cooldown: 3 },
    glaive: { name: 'Clearing sweep', use: 'crowded', shape: 'arc', reach: 2, spread: 2.1, damage: 12, energy: 16, windup: .33, recover: .45, stance: 30, push: 1.5, cooldown: 3.4 },
    // Just past reach: a long lunge after a rival who steps back.
    sword: { name: 'Lunge', use: 'lunge', range: 'long', shape: 'thrust', lunge: .3, reach: 2.75, spread: .4, damage: 14, energy: 15, windup: .27, recover: .48, stance: 24, cooldown: 2.4 },
    // Too close for the point: sweep the shaft and shove the rival back out to spear range.
    spear: { name: 'Shaft sweep', use: 'crowded', shape: 'arc', reach: 2.0, spread: 2.3, damage: 7, energy: 12, windup: .24, recover: .32, stance: 30, block: .2, push: 1.5, interrupt: true, cooldown: 2.6 },
    // The bearded head hooks the shield rim and drags it down: the next blow cannot be blocked.
    axe: { name: 'Shield hook', use: 'shielded', shape: 'hook', reach: 1.95, spread: 1.0, damage: 6, energy: 13, windup: .28, recover: .32, stance: 22, unblockable: true, push: -1, guardBreak: 1.1, cooldown: 3.4 },
    // The maul is slow to lift: a quick shove with the haft knocks a rival's own swing away first.
    maul: { name: 'Haft jab', use: 'winding', range: 'short', shape: 'thrust', reach: 1.45, spread: .9, damage: 8, energy: 10, windup: .19, recover: .3, stance: 28, push: 1.3, interrupt: true, cooldown: 2.8 },
    // A full turn with the blade out: hits everyone round the fighter, and a sidestep cannot beat it.
    greatsword: { name: 'Whirlwind', use: 'surrounded', shape: 'spin', reach: 2.3, damage: 19, energy: 24, windup: .48, active: .22, recover: .55, stance: 34, heavy: true, cooldown: 5 },
    // An overhead blow on the helmet to finish off a rival already reeling.
    mace: { name: 'Crown smash', use: 'reeling', shape: 'slam', reach: 1.45, radius: .85, damage: 14, energy: 18, windup: .4, recover: .44, stance: 62, breaks: true, winded: 10, cooldown: 3 },
    // Feet set, a long aim: a heavy bolt that flies fast and goes through most guards.
    crossbow: { name: 'Braced shot', use: 'clear', shape: 'bolt', windup: .9, recover: .5, damage: 41, energy: 14, speed: 25, stance: 34, push: 1.2, block: .12, hinder: 1, cooldown: 4.5 },
    // Three arrows in a fan for a rival who keeps dodging.
    bow: { name: 'Volley', use: 'dodgy', shape: 'bolt', windup: .48, recover: .4, damage: 13, energy: 12, count: 3, fan: .13, stance: 9, hinder: .3, cooldown: 3.5 },
    // Under the rim of a raised shield.
    gladius: { name: 'Low stab', use: 'shielded', range: 'short', shape: 'thrust', reach: 1.65, spread: .5, damage: 15, energy: 12, windup: .22, recover: .3, stance: 22, block: .06, cooldown: 2.2 },
    // Thrown at a shield, the soft iron shank bends and sticks: the shield is weighed down for a while.
    pilum: { name: 'Shield-pinning throw', use: 'shielded', shape: 'bolt', windup: .55, recover: .5, damage: 28, energy: 14, stance: 24, breaks: true, guardBreak: 1.8, cooldown: 4 },
    // A quick shot from the hip at a blade closing in: weaker and wilder, but it slows the rush.
    recurve: { name: 'Snap shot', use: 'pressed', shape: 'bolt', windup: .17, recover: .26, damage: 12, energy: 8, stance: 18, hinder: .7, wild: .12, cooldown: 2.6 },
    // A backhand slash at the back of the knee: the rival limps for a while.
    sica: { name: 'Hamstring', use: 'slow', shape: 'hook', reach: 1.8, spread: 1.2, damage: 9, energy: 11, windup: .25, recover: .3, stance: 18, block: .12, hinder: 1.8, cooldown: 3.2 },
    // A low sweep of the prongs that takes the legs of a rival who got too close.
    trident: { name: 'Leg sweep', use: 'crowded', shape: 'arc', reach: 2.4, spread: 1.9, damage: 6, energy: 13, windup: .3, recover: .36, stance: 42, block: .15, hinder: 1.2, interrupt: true, cooldown: 3 },
    // The chain wraps the legs under the shield and yanks.
    flail: { name: 'Leg wrap', use: 'slow', shape: 'hook', reach: 2.25, spread: 1.1, damage: 7, energy: 14, windup: .3, recover: .38, stance: 34, unblockable: true, hinder: 1.8, push: -.6, cooldown: 3.2 },
    // The hooked tip reaches round and reaps the rival back into range.
    falx: { name: 'Reaping hook', use: 'reachEdge', shape: 'hook', reach: 2.65, spread: 1.2, damage: 14, energy: 17, windup: .36, recover: .4, stance: 30, block: .12, push: -1.5, heavy: false, cooldown: 3 },
    // The back spike punches through armor and shield alike.
    hammer: { name: 'Spike', use: 'armored', range: 'short', shape: 'thrust', reach: 1.75, spread: .5, damage: 15, energy: 16, windup: .36, recover: .4, stance: 22, pierce: true, breaks: true, cooldown: 2.6 },
    // A high, slow stone that drops over a pillar onto a rival hiding behind it.
    sling: { name: 'Lob', use: 'hidden', shape: 'bolt', windup: .55, recover: .34, damage: 16, energy: 9, speed: 12, stance: 40, lob: true, cooldown: 2.5 },
    // A caster with no blink left sweeps the staff to trip and shove a blade off them.
    staff: { name: 'Staff sweep', use: 'crowded', shape: 'arc', reach: 1.9, spread: 1.8, damage: 6, energy: 10, windup: .22, recover: .32, stance: 36, block: .1, push: 1.4, interrupt: true, cooldown: 3 }
  };
  for (const [key, technique] of Object.entries(techniques)) weapons[key].alt = { ...technique, heavy: !!technique.heavy, breaks: !!technique.breaks };

  const shields = {
    none: { name: 'No shield', defense: 0, mobility: 1, energy: 0, durability: 0, block: 0 },
    buckler: { name: 'Buckler', defense: 11, mobility: 1.05, energy: 9, durability: 2, block: .02, radius: .27 },
    round: { name: 'Round shield', defense: 20, mobility: .97, energy: 13, durability: 3, block: .10, radius: .38 },
    scutum: { name: 'Scutum', defense: 21, mobility: .93, energy: 15, durability: 3, block: .08, radius: .42 },
    kite: { name: 'Kite shield', defense: 26, mobility: .92, energy: 15, durability: 3, block: .14, radius: .43 },
    codex: { name: 'Wizard’s codex', defense: 0, mobility: 1, energy: 0, durability: 0, block: 0, magicDamage: 15 },
    tower: { name: 'Tower shield', defense: 34, mobility: .86, energy: 19, durability: 4, block: .20, radius: .46 }
  };

  // The triangle is damage taken, by the attacker's style. Gentler than in the 2D battler, because
  // distance already favors one side in most pairings.
  const armors = {
    sunscale: { name: 'Sunscale harness', style: 'melee', power: 1.07, defense: 4, mobility: 1.05, taken: { melee: 1.02, ranged: 1.09, magic: 1.03 } },
    tideguard: { name: 'Tideguard coat', style: 'melee', power: 1.02, defense: 8, mobility: .96, taken: { melee: 1.04, ranged: 1.06, magic: .86 } },
    scale: { name: 'River scale coat', style: 'melee', power: 1.04, defense: 9, mobility: .94, taken: { melee: .94, ranged: .98, magic: 1.10 } },
    mantle: { name: 'Cinder mantle', style: 'magic', power: 1.07, defense: 5, mobility: 1.01, taken: { melee: 1.08, ranged: 1.06, magic: .88 } },
    plate: { name: 'Plate', style: 'melee', power: 1.06, defense: 12, mobility: .95, taken: { melee: .98, ranged: .88, magic: 1.1 } },
    leather: { name: 'Leather', style: 'ranged', power: 1.09, defense: 7, mobility: 1.04, taken: { melee: 1.07, ranged: .98, magic: .9 } },
    robes: { name: 'Robes', style: 'magic', power: 1.12, defense: 3, mobility: 1.02, taken: { melee: 1.05, ranged: 1.08, magic: .98 } },
    // Worn over a champion's own outfit (see sprites-armor.js armorLooks).
    // Lorica segmentata: steel hoops and shoulder lames; strong against blades and arrows, but heavy
    // enough that an archer can keep away.
    segmentata: { name: 'Lorica segmentata', style: 'melee', power: 1, defense: 10, mobility: .89, taken: { melee: 1, ranged: .9, magic: 1.12 } },
    // Bronze cuirass: a sculpted breastplate over leather strips; lighter than steel hoops, and a
    // swordsman hits a little harder in it.
    cuirass: { name: 'Bronze cuirass', style: 'melee', power: 1.03, defense: 6, mobility: .97, taken: { melee: 1.02, ranged: .97, magic: 1.04 } },
    // Wolf pelt: a fur mantle over bare skin or a jerkin; almost no protection, but the lightest
    // thing to run in, and a shooter's aim is surer in it.
    pelt: { name: 'Wolf pelt', style: 'ranged', power: 1.08, defense: 2, mobility: 1.09, taken: { melee: 1.1, ranged: 1.0, magic: .92 } },
    // Grave-mail hauberk: riveted rings to the knee; turns blades and arrows alike, but rings let spells through.
    mail: { name: 'Grave-mail hauberk', style: 'melee', power: 1.02, defense: 9, mobility: .95, taken: { melee: .95, ranged: .93, magic: 1.08 } },
    // Linen linothorax: glued linen layers; light enough to keep the footwork, stiff enough to stop an arrow.
    linothorax: { name: 'Linen linothorax', style: 'melee', power: 1.04, defense: 5, mobility: 1.01, taken: { melee: 1.03, ranged: .94, magic: 1.02 } },
    // Ossuary lamellar: plaques of the drowned dead laced in rows; heavy and hungry, it makes a blade bite harder.
    bonemail: { name: 'Ossuary lamellar', style: 'melee', power: 1.09, defense: 8, mobility: .91, taken: { melee: .97, ranged: 1.03, magic: 1.08 } },
    // Boar-hide jerkin: a thick bristled hide; tougher than leather, with a little less draw.
    hide: { name: 'Boar-hide jerkin', style: 'ranged', power: 1.06, defense: 8, mobility: 1.02, taken: { melee: 1.02, ranged: .95, magic: .97 } },
    // Ashen cloak: a grey cloak and nothing under it; the fastest thing to run in and the surest aim, if nothing touches you.
    cloak: { name: 'Ashen cloak', style: 'ranged', power: 1.11, defense: 1, mobility: 1.11, taken: { melee: 1.12, ranged: 1.04, magic: .94 } },
    // Quilted gambeson: padded linen that swallows arrows and blunts blades; slower to move in than a jerkin.
    gambeson: { name: 'Quilted gambeson', style: 'ranged', power: 1.04, defense: 9, mobility: .98, taken: { melee: .97, ranged: .92, magic: 1.02 } },
    // Burial shroud: the wrappings a caster was buried in; light, ashen, and hard to pin down.
    shroud: { name: 'Burial shroud', style: 'magic', power: 1.09, defense: 2, mobility: 1.05, taken: { melee: 1.06, ranged: 1.04, magic: .95 } },
    // Ember vestments: a priest’s crimson and gold; the strongest spells and the softest target.
    vestment: { name: 'Ember vestments', style: 'magic', power: 1.16, defense: 2, mobility: 1, taken: { melee: 1.09, ranged: 1.1, magic: 1 } },
    // Rime-woven robe: frost in the weave; built to outlast other casters.
    rimerobe: { name: 'Rime-woven robe', style: 'magic', power: 1.06, defense: 4, mobility: 1, taken: { melee: 1.05, ranged: 1.05, magic: .85 } },
    // Ferryman’s habit: heavy black wool and an obol at the throat; a caster who expects to be hit.
    habit: { name: 'Ferryman’s habit', style: 'magic', power: 1.08, defense: 7, mobility: .97, taken: { melee: .98, ranged: .97, magic: .97 } }
  };

  const spells = {
    ember: { name: 'Ember Bolt', cost: 22, cooldown: 3.2, damage: 24, speed: 13, color: '#ffab64' },
    ward: { name: 'Iron Ward', cost: 27, cooldown: 17, absorb: 18, duration: 5, color: '#ffda84' },
    heal: { name: 'Second Wind', cost: 31, cooldown: 20, heal: 18, color: '#c2eca1' },
    drain: { name: 'Crimson Drain', cost: 20, cooldown: 3.5, damage: 14, speed: 12, lifesteal: .5, color: '#ff6f86' },
    surge: { name: 'Scarlet Surge', cost: 36, cooldown: 7.5, damage: 25, speed: 10, lifesteal: .27, color: '#ff9784' },
    pact: { name: 'Blood Pact', cost: 5, cooldown: 11, hpCost: 9, manaRestore: 28, color: '#e98baf' },
    frost: { name: 'Frost Lance', cost: 20, cooldown: 3.4, damage: 15, speed: 13, chill: 2.6, color: '#a9e6ff' },
    barrage: { name: 'Winter Barrage', cost: 36, cooldown: 10, damage: 21, speed: 11, freeze: 1.5, color: '#d9f4ff' },
    shell: { name: 'Glacial Shell', cost: 22, cooldown: 11, absorb: 15, duration: 4, color: '#b5ebf5' },
    arc: { name: 'Arc Flash', cost: 18, cooldown: 3, damage: 18, speed: 19, energyDrain: 14, color: '#d3c6ff' },
    thunder: { name: 'Thunderclap', cost: 38, cooldown: 8.5, damage: 36, speed: 15, color: '#edd8ff' },
    tailwind: { name: 'Tailwind', cost: 23, cooldown: 11, energyRestore: 30, haste: 4.5, color: '#cce8a0' },
    spark: { name: 'Staff Spark', cost: 0, cooldown: 0, damage: 8, speed: 11, color: '#d1b7ff' }
  };

  // The quick movement each style gets. Melee closes distance, archers roll away, mages blink.
  const moves = {
    dash: { name: 'Dash', charges: 2, recharge: 3.2, distance: 3.3, time: .17, energy: 12, safe: .17 },
    roll: { name: 'Roll', charges: 2, recharge: 4.2, distance: 3.4, time: .28, energy: 15, safe: .22 },
    blink: { name: 'Blink', charges: 2, recharge: 5.6, distance: 4.2, time: .16, energy: 10, safe: .16 }
  };

  // Every fighter carries a main weapon and a backup, and switches as the distance changes.
  const switchCost = 7;

  // The two champions are fixed characters with their own painted sprites (champion: true) and are
  // the default matchup: Varro the murmillo against Cassian the archer.
  const kits = {
    murmillo: { name: 'Murmillo', weapon: 'gladius', reserve: 'pilum', shield: 'scutum', armor: 'leather', move: 'dash', speed: 3.9, hp: 245, champion: true },
    sagittarius: { name: 'Sagittarius', weapon: 'recurve', reserve: 'sica', shield: 'none', armor: 'leather', move: 'roll', speed: 3.75, hp: 248, champion: true },
    duelist: { name: 'Duelist', weapon: 'sword', reserve: 'crossbow', shield: 'round', armor: 'leather', move: 'dash', speed: 4.0, hp: 245 },
    hoplite: { name: 'Hoplite', weapon: 'spear', reserve: 'sword', shield: 'tower', armor: 'plate', move: 'dash', speed: 3.85, hp: 245 },
    raider: { name: 'Raider', weapon: 'axe', reserve: 'bow', shield: 'buckler', armor: 'leather', move: 'dash', speed: 4.15, hp: 245 },
    breaker: { name: 'Breaker', weapon: 'maul', reserve: 'sword', shield: 'none', armor: 'plate', move: 'dash', speed: 3.9, hp: 285 },
    executioner: { name: 'Executioner', weapon: 'greatsword', reserve: 'crossbow', shield: 'none', armor: 'plate', move: 'dash', speed: 3.9, hp: 275 },
    marksman: { name: 'Marksman', weapon: 'crossbow', reserve: 'sword', shield: 'none', armor: 'leather', move: 'roll', speed: 3.5, hp: 235 },
    huntress: { name: 'Skirmisher', weapon: 'bow', reserve: 'spear', shield: 'buckler', armor: 'leather', move: 'roll', speed: 3.65, hp: 230 },
    frostmage: { name: 'Cryomancer', weapon: 'staff', reserve: 'sword', shield: 'none', armor: 'robes', move: 'blink', speed: 3.4, hp: 232, spells: ['frost', 'barrage', 'shell'] },
    stormmage: { name: 'Stormcaller', weapon: 'staff', reserve: 'spear', shield: 'none', armor: 'robes', move: 'blink', speed: 3.4, hp: 232, spells: ['arc', 'thunder', 'tailwind'] },
    bloodmage: { name: 'Sanguinist', weapon: 'staff', reserve: 'axe', shield: 'none', armor: 'robes', move: 'blink', speed: 3.4, hp: 232, spells: ['drain', 'surge', 'pact'] },
    emberpriest: { name: 'Ember Priest', weapon: 'staff', reserve: 'mace', shield: 'none', armor: 'robes', move: 'blink', speed: 3.4, hp: 232, spells: ['ember', 'ward', 'heal'] }
  };

  // The maps. a and b are the half width and half depth of the elliptical floor. Obstacles are
  // circles ({ x, y, r }) or walls ({ x, y, x2, y2, r }: a line with rounded ends); a low one (a pit,
  // a balustrade) stops bodies but not shots. kind picks the painting (render.js). The temple is the
  // default and the one the balance tools measure.
  const maps = {
    temple: {
      name: 'Drowned temple', a: 10.2, b: 6.9,
      // Four carved stone plinths on the diagonals.
      obstacles: [
        { x: -4.4, y: -2.6, r: .78, kind: 'plinth' }, { x: 4.4, y: -2.6, r: .78, kind: 'plinth' },
        { x: -4.4, y: 2.8, r: .78, kind: 'plinth' }, { x: 4.4, y: 2.8, r: .78, kind: 'plinth' }
      ]
    },
    forge: {
      name: 'Molten forge', a: 10.2, b: 6.9,
      // A pit of molten metal in the middle (shots fly over it) between two forge hearths.
      obstacles: [
        { x: 0, y: 0, r: 1.6, low: true, kind: 'pit' },
        { x: -1.7, y: -4.2, x2: 1.7, y2: -4.2, r: .4, kind: 'hearth' },
        { x: -1.7, y: 4.4, x2: 1.7, y2: 4.4, r: .4, kind: 'hearth' }
      ]
    },
    garden: {
      name: 'Elysian garden', a: 10.2, b: 6.9,
      // Broken marble columns in a quincunx, the middle one whole, and a low balustrade along the
      // far and near terraces that shots clear but bodies do not.
      obstacles: [
        { x: 0, y: 0, r: .56, kind: 'column', whole: true },
        { x: -3.4, y: -2.9, r: .62, kind: 'column' }, { x: 3.4, y: 2.9, r: .62, kind: 'column' },
        { x: -3.4, y: 2.9, r: .5, kind: 'column' }, { x: 3.4, y: -2.9, r: .5, kind: 'column' },
        { x: -2, y: -4.9, x2: 2, y2: -4.9, r: .3, low: true, kind: 'balustrade' },
        { x: -2, y: 5.1, x2: 2, y2: 5.1, r: .3, low: true, kind: 'balustrade' }
      ]
    }
  };
  const arena = maps.temple;

  // Boons: before a Gloam attack, a raid or a Pit bout each side draws one blessing for that bout
  // (idle/src/rules/boons.ts draws it; a lineup entry carries it as `boon`). The Fight Sim has none.
  const boons = {
    ember: { name: 'Ember Stride', color: '#ff8a3a', burnShare: .4, burnSecs: 3, window: 1.6 },
    storm: { name: 'Storm Chain', color: '#9fd8ff', every: 3, bonus: .35 },
    leech: { name: 'Blood Thirst', color: '#ff5a6e', share: .12 },
    ward: { name: 'Ash Ward', color: '#d9d2c4', share: .08 },
    fury: { name: 'Red Fury', color: '#ff4a3a', below: .5, bonus: .2 },
    swift: { name: 'Swift Shade', color: '#a8e8d8', charges: 1 }
  };

  // ---- Catacomb creatures (docs/catacombs-build.md) ----
  // Added as non-enumerable properties: every lookup by key works, and every listing (the Fight Sim
  // menus, shuffle, the balance tools, the identity hash) skips them.
  const hide = (table, extra) => { for (const [key, value] of Object.entries(extra)) Object.defineProperty(table, key, { value }); };
  // A creature's natural weapon; it cannot be dropped, swapped or parried with.
  hide(weapons, {
    fangs: { name: 'Fangs', style: 'melee', shape: 'thrust', lunge: .25, reach: 1.55, spread: .55, damage: 10, energy: 11, windup: .30, recover: .45, stance: 18, block: .15 },
    spit: { name: 'Cold spit', style: 'ranged', shape: 'bolt', reach: 7.5, speed: 8, damage: 12, energy: 7, windup: .60, recover: .60, stance: 14, block: .30 },
    fists: { name: 'Grave fists', style: 'melee', shape: 'slam', reach: 1.6, radius: 1.4, damage: 26, energy: 26, windup: .85, recover: .75, stance: 52, block: .30, heavy: true, breaks: true },
    maw: { name: 'Maw', style: 'melee', shape: 'arc', reach: 2.3, spread: 1.7, damage: 24, energy: 20, windup: .55, recover: .60, stance: 46, block: .25, heavy: true },
    'forge-hammer': { name: 'Forge hammer', style: 'melee', shape: 'slam', reach: 1.9, radius: 1.5, damage: 30, energy: 22, windup: .66, recover: .6, stance: 50, block: .3, heavy: true, breaks: true },
    crook: { name: 'Lantern staff', style: 'melee', shape: 'arc', reach: 2.3, spread: 1.6, damage: 20, energy: 17, windup: .55, recover: .60, stance: 34, block: .3 }
  });
  // A boss's spells (kit.casts). Each is offered when its rival stands from min to max away, warns on the
  // floor for windup seconds and is then ready again after cooldown. r is the radius of a ring or landing
  // circle; a fan throws count shots, spread radians apart, that fly reach units at speed.
  const gateSpells = [
    { key: 'howl', name: 'Dread Howl', shape: 'ring', min: 0, max: 4.2, cooldown: 11, gap: 0, windup: 1.25, recover: .25, r: 4, damage: 13, stance: 0, style: 'magic', fear: 1.2 },
    { key: 'fire', name: 'Three-Head Fire', shape: 'fan', min: 2.8, max: 11, cooldown: 6, windup: 1, recover: .6, count: 3, spread: .36, speed: 9, reach: 11, damage: 29, stance: 14, style: 'magic' },
    { key: 'leap', name: 'Gate Leap', shape: 'leap', min: 3, max: 30, cooldown: 9, windup: 1.15, air: .45, recover: .7, r: 2, damage: 45, stance: 40, style: 'melee' }
  ];
  // Slag Toss lobs iron onto a circle (three of them once the phase says so) that goes on burning:
  // champion and creature are the share of maximum life it takes every tick. Stoke is one long lane of
  // fire. Hot Chain drags whoever it catches to the boss.
  const keeperSpells = [
    { key: 'slag', name: 'Slag Toss', shape: 'lob', min: 0, max: 30, cooldown: 5.5, windup: 1.1, recover: .6, r: 1.35, damage: 22, stance: 14, push: .4, style: 'magic',
      pool: { name: 'Slag pool', r: 1.35, seconds: 5, tick: .6, champion: .025, creature: .025 } },
    { key: 'stoke', name: 'Stoke', shape: 'line', min: 0, max: 12, cooldown: 7, windup: 1.2, recover: .6, reach: 13, half: .95, damage: 34, stance: 18, push: 1, style: 'magic' },
    { key: 'chain', name: 'Hot Chain', shape: 'chain', min: 2.3, max: 9, cooldown: 6.5, windup: .9, recover: .45, reach: 9.5, half: .55, damage: 12, stance: 0, push: 0, pull: true, style: 'melee' }
  ];
  // Grave Light's bolts turn after their target (homing, radians a second). Judgement marks several
  // circles. Cold Gaze is a cone that holds whoever it catches to the spot for root seconds.
  const wardenSpells = [
    { key: 'light', name: 'Grave Light', shape: 'fan', min: 2.2, max: 30, cooldown: 7, windup: .9, recover: .6, count: 3, spread: .7, speed: 3.6, reach: 12, homing: 1.7, damage: 18, stance: 10, style: 'magic' },
    { key: 'judge', name: 'Judgement', shape: 'spots', min: 0, max: 30, cooldown: 8, windup: 1.2, recover: .7, count: 4, r: 1.35, damage: 34, stance: 24, push: .4, style: 'magic' },
    { key: 'gaze', name: 'Cold Gaze', shape: 'cone', min: 0, max: 5, cooldown: 10, windup: 1, recover: .4, reach: 6, spread: 1.25, damage: 12, stance: 0, push: 0, root: 1, style: 'magic' }
  ];
  hide(armors, { beast: { name: 'Hide', style: 'none', power: 1, defense: 8, mobility: 1, taken: { melee: 1, ranged: 1, magic: 1 } } });
  // The reserve is the same weapon, so a creature never swaps. monster names its drawing (monsters.js).
  const creature = (key, name, weapon, speed, hp, charges) =>
    ({ name, monster: key, weapon, reserve: weapon, shield: 'none', armor: 'beast', move: 'dash', speed, hp, charges });
  hide(kits, {
    'ash-hound': creature('ash-hound', 'Ash Hound', 'fangs', 4.4, 46, 1),
    'grave-wisp': creature('grave-wisp', 'Grave Wisp', 'spit', 3.0, 52, 0),
    'tomb-brute': creature('tomb-brute', 'Tomb Brute', 'fists', 2.5, 105, 0),
    // roar is the pose a boss takes as it is introduced, title the line under its name.
    'gate-hound': { ...creature('gate-hound', 'Gate Hound', 'maw', 3.4, 320, 0), casts: gateSpells, roar: 'howl', title: 'Warden of the last gate' },
    'bellows-keeper': { ...creature('bellows-keeper', 'Bellows Keeper', 'forge-hammer', 3.4, 320, 0), casts: keeperSpells, roar: 'stoke', title: 'Stoker of the furnace gate' },
    'pale-warden': { ...creature('pale-warden', 'Pale Warden', 'crook', 3.1, 320, 0), casts: wardenSpells, roar: 'judge', title: 'Keeper of the pale gate' }
  });

  // ---- Catacomb rooms (docs/catacombs.md, "Room layouts") ----
  // Hand-made templates the run shuffles, hidden like the creatures. theme names the arena whose look a
  // room wears. A key with a ~ on the end is the same room mirrored left to right. trapSpots and
  // doorSpots are places kept clear for traps and doors. Fighters start at x = -6 and 6, so nothing
  // stands there. rules/catacombs.ts lists which rooms each dungeon draws from.
  // Distance from a point to the edge of an obstacle.
  function clearOf(o, p) {
    const dx = (o.x2 ?? o.x) - o.x, dy = (o.y2 ?? o.y) - o.y;
    const t = dx || dy ? Math.max(0, Math.min(1, ((p.x - o.x) * dx + (p.y - o.y) * dy) / (dx * dx + dy * dy))) : 0;
    return Math.hypot(p.x - o.x - dx * t, p.y - o.y - dy * t) - o.r;
  }
  // Where a room keeps floor clear for traps and doors.
  function spots(obstacles, a, b) {
    const spot = (x, y) => ({ x: +(x * a).toFixed(2), y: +(y * b).toFixed(2) });
    return {
      // Of the likely places, the first four with no stone on them.
      trapSpots: [[-.22, -.62], [.22, .62], [-.2, .42], [.2, -.42], [-.4, 0], [.4, 0], [0, .5], [0, -.45], [-.55, .4], [.55, -.4]]
        .map(([x, y]) => spot(x, y)).filter(p => obstacles.every(o => clearOf(o, p) > .8)).slice(0, 4),
      doorSpots: [spot(-.5, -.8), spot(0, -.9), spot(.5, -.8)]
    };
  }
  function room(theme, title, obstacles, { a = 10.2, b = 6.9, floor } = {}) {
    return { name: `${maps[theme].name}: ${title}`, theme, a, b, obstacles, floor, litter: true, ...spots(obstacles, a, b) };
  }
  // The three arenas are in the pools too. They gain only what a room has and an arena never reads;
  // litter stays off, so they look as they always did outside a run.
  for (const [key, map] of Object.entries(maps)) Object.assign(map, { theme: key }, spots(map.obstacles, map.a, map.b));
  const mirrored = map => ({
    ...map, litter: true,
    // A wall keeps its left end first, which the hearth painting relies on.
    obstacles: map.obstacles.map(o => o.x2 === undefined ? { ...o, x: 0 - o.x }
      : o.x === o.x2 ? { ...o, x: 0 - o.x, x2: 0 - o.x2 } : { ...o, x: 0 - o.x2, y: o.y2, x2: 0 - o.x, y2: o.y }),
    trapSpots: map.trapSpots?.map(p => ({ x: 0 - p.x, y: p.y })),
    doorSpots: map.doorSpots?.map(p => ({ x: 0 - p.x, y: p.y })).reverse()
  });
  const rooms = {};
  for (const [theme, kind, r] of [['temple', 'plinth', .72], ['forge', 'plinth', .72], ['garden', 'column', .58]]) {
    const post = (x, y) => ({ x, y, r, kind });
    // A low wall is seen and shot over.
    const rail = (x, y, x2, y2) => ({ x, y, x2, y2, r: .42, low: true, kind: 'balustrade' });
    // The middle of a ring: molten metal in the forge, still water elsewhere.
    const pit = (x, y, size) => ({ x, y, r: size, low: true, kind: theme === 'forge' ? 'pit' : 'pool' });
    const hearth = (x, y, x2) => ({ x, y, x2, y2: y, r: .4, kind: 'hearth' });
    rooms[`${theme}-open`] = room(theme, 'open floor', [post(-8, -2.6), post(8.2, 3)]);
    rooms[`${theme}-wall`] = room(theme, 'central wall',
      [rail(0, -2.2, 0, 2.2), post(-2.8, -4.2), post(3.2, 4.2), ...(theme === 'forge' ? [hearth(.8, -4.6, 4.2)] : [])], { floor: 'flags' });
    rooms[`${theme}-colonnade`] = room(theme, 'colonnade',
      [post(-3.4, -2.6), post(0, -2.6), post(3.4, -2.6), post(-1.7, 2.7), post(1.7, 2.7)], { floor: 'runner' });
    rooms[`${theme}-hall`] = room(theme, 'narrow hall',
      theme === 'forge' ? [hearth(-3.4, -2.9, -.8), hearth(.8, 2.9, 3.4)] : [post(-2.6, -2.2), post(2.6, 2.2), post(.4, -3.2)],
      { a: 9.4, b: 5.3, floor: 'runner' });
    rooms[`${theme}-ring`] = room(theme, 'ring', [pit(0, .1, 2), post(-3.4, -3.4), post(3.4, 3.6), post(3.6, -3.4)]);
    rooms[`${theme}-split`] = room(theme, 'split floor',
      [rail(-1.7, -4.4, -1.7, -.9), rail(1.7, .9, 1.7, 4.4), post(3.2, -3.4), post(-3.2, 3.4)], { floor: 'flags' });
    // Where a run begins: a bare landing at the foot of the stair, with its first doors.
    rooms[`${theme}-stair`] = room(theme, 'the stair', [post(-8.4, -2.4), post(8.4, -2.4)]);
    // The boss room: its own floor, with the barred gate on the far side (render.js).
    rooms[`${theme}-gate`] = { ...room(theme, 'the gate', [post(-3.6, -3.9), post(3.6, -3.9), post(-8, 2.6), post(8, 2.6)]), gate: true };
  }
  hide(maps, rooms);
  hide(maps, Object.fromEntries(['temple', 'forge', 'garden', ...Object.keys(rooms)].map(key =>
    [`${key}~`, mirrored(Object.getOwnPropertyDescriptor(maps, key).value)])));

  const data = { switchCost, weapons, shields, armors, spells, moves, kits, maps, arena, boons };
  if (typeof module !== 'undefined') module.exports = data;
  else root.HadesData = data;
})(this);
