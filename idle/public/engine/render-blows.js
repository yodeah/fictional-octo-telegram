// What kind of blow a hit was and how loud it reads. Pure: no canvas and no state, so it also
// loads in Node.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const { weapons } = node ? require('./data.js') : root.HadesData;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // A hit number grows with the damage: a 3 is a small tick, a 60 critical fills the air.
  const damageSize = (damage, critical) => clamp(.42 + damage / 26, .5, 2.5) * (critical ? 1.2 : 1);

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

  // How hard a 'hit' event throws the struck body, from 0 to 1 (render-fighters.js recoil).
  function blowForce(e) {
    if (e.glance || !e.damage) return .3;
    if (e.heavy || e.kick) return 1;
    return e.style === 'melee' ? .7 : .5;
  }

  const api = { blowKind, blowForce, damageSize, thrills };
  if (node) module.exports = api;
  else Object.assign(root.HadesDraw, api);
})(this);
