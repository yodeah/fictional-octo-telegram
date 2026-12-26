// Builds one fighter's state from a kit or a lineup entry.
(function (root) {
  const node = typeof module !== 'undefined';
  const D = node ? require('./data.js') : root.HadesData;
  const core = node ? require('./sim-core.js') : root.HadesSimCore;
  const { weapons, shields, moves, kits, boons } = D;
  const { clamp } = core;

  const styleMove = { melee: 'dash', ranged: 'roll', magic: 'blink' };

  // entry is a kit key, or { kit, weapon, reserve, armor } to change that kit's gear. A fighter who
  // picks up a staff without a spellbook of their own gets the Ember Priest's.
  // An RPG build (Ash & Obol, idle/src/rules/build.ts) adds a stats block:
  //   { hp, mana,            life (replaces the kit's) and starting mana; the pool tops out 30 higher
  //     ar, dr,              Attack and Defence ratings for the hit roll
  //     d,                   Defence, which raises the stance limit by 0.3 a point
  //     armor, shield,       armor rating of the body armor (with 0.4 x Defence) and of a raised shield
  //     power: { melee, ranged, magic },    damage multiplier by the style of the blow
  //     stance: { melee, ranged, magic } }  stance damage multiplier by style
  // A fighter's own numbers (hp, mana, stance limit, heals and wards) apply whenever it has the block;
  // the hit roll, damage and stance of a blow use it only when both sides have one. Without any
  // stats the sim is exactly what it was.
  function createFighter(index, entry, name, team = index, slot = 0, squad = 1) {
    const { kit: kitKey, stats = null, ...gear } = typeof entry === 'string' ? { kit: entry } : entry;
    const kit = { ...kits[kitKey] };
    for (const [slot, key] of Object.entries(gear)) if (key || slot === 'charges') kit[slot] = key;
    if (!kit.spells && [kit.weapon, kit.reserve].some(key => weapons[key].style === 'magic')) kit.spells = kits.emberpriest.spells;
    if (stats?.milestones) kit.move = styleMove[weapons[kit.weapon].style];
    const move = moves[kit.move];
    // Teams start on opposite sides; teammates stand a little apart.
    const x = team ? 6 : -6, y = squad > 1 ? (slot - (squad - 1) / 2) * 3.2 : 0;
    const hp = stats ? Math.round(stats.hp) : kit.hp, mana = stats ? stats.mana : 70;
    // One drawn boon (`boon`), or several with their own numbers (`blessings`, the catacombs).
    const boon = boons[kit.boon] ? kit.boon : null;
    const held = Object.entries(kit.blessings || {}).filter(([key]) => boons[key]).map(([key, own]) => [key, { ...boons[key], ...own }]);
    if (boon && !held.some(([key]) => key === boon)) held.unshift([boon, boons[boon]]);
    const blessings = held.length ? Object.fromEntries(held) : null;
    const charges = (kit.charges ?? move.charges) + (blessings?.swift ? blessings.swift.charges : 0);
    const recharge = blessings?.swift?.recharge ?? 1;
    const ward = blessings?.ward ? Math.round(hp * blessings.ward.share) : 0;
    return {
      boon, blessings, recharge, boonCount: 0, emberUntil: 0, size: kit.size ?? 1,
      index, team, name, kitKey, kit, weapon: kit.weapon, holding: 'weapon', swapReady: 1.2, shots: 0, x, y, vx: 0, vy: 0, facing: team ? Math.PI : 0,
      target: null, retargetAt: 0,
      hp: kit.startHp != null ? clamp(kit.startHp, 1, hp) : hp, maxHP: hp, mana, maxMana: mana + 30, energy: 100, stance: 0, ward, wardUntil: ward ? Infinity : 0, wardColor: ward ? blessings.ward.color : undefined,
      shieldHits: shields[kit.shield].durability, move: kit.move, charges, maxCharges: charges, rechargeAt: 0,
      zones: { tip: 0, shaft: 0, close: 0, far: 0, body: 0 }, dashes: 0,
      action: null, dash: null, readyAt: .5 + index * .12, stunnedUntil: 0, frozenUntil: 0, chilledUntil: 0,
      hastedUntil: 0, safeUntil: 0, detour: 0, fleetUntil: 0, openUntil: 0, counterDrawUntil: 0, hinderedUntil: 0, pinnedUntil: 0, counterUntil: 0, riposte: false, lastStanceHit: -9, lastHurt: -9,
      cooldowns: {}, novaReady: 0, strafe: index ? 1 : -1, strafeUntil: 0, threatSeen: null, stride: 0, gait: 0,
      dead: false, dealt: 0, escapes: 0, nextClose: 0, kickReady: 2, bashReady: stats?.milestones ? 0 : 2, altReady: 1.5, guardDownUntil: 0,
      stats, glances: 0,
      // A boss with spells: when each is ready again, and when it may next cast anything.
      ...(kit.casts ? { castReady: {}, nextCast: CAST_FIRST, castLast: {} } : null),
      training: stats?.milestones ? {
        ready: {}, gap: new Map(), dashUntil: 0, blinkUntil: 0, evasive: false, blockFoe: null,
        counterBash: false, shieldbreakerUntil: 0, wardUntil: 0, fastStaggerUntil: 0
      } : null
    };
  }

  // Seconds before a boss's first spell, and between one spell and the next.
  const CAST_FIRST = 2;

  const api = {
    styleMove, createFighter
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.HadesSimFighter = api;
})(this);
