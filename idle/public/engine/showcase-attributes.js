// The 3D showcase's individual RPG attributes. Fifty preserves the tuned weapon and fighter numbers.
(function () {
  const fields = {
    attack: 'Attack · precision',
    strength: 'Strength · melee damage & balance resistance',
    defence: 'Defence · damage & balance resistance',
    ranged: 'Ranged · shot damage',
    magic: 'Magic · spell damage',
    agility: 'Agility · movement & evasion',
    endurance: 'Endurance · stamina & regeneration',
    mastery: 'Weapon mastery · recovery speed',
    intelligence: 'Combat intelligence · tactics',
    vitality: 'Vitality · maximum health'
  };
  /** @typedef {Record<keyof typeof fields, number>} Attributes */
  /** @typedef {{hp: number, pace: number, attributes: Attributes}} Profile */
  /** @typedef {{attributes: Attributes, weapon: string, stunnedUntil?: number, action?: {magic?: string} | null}} Fighter */
  /** @typedef {{damage: number, stance: number, projectile?: boolean, sure?: boolean}} Contact */
  /** @returns {Attributes} */
  const defaults = () => Object.fromEntries(Object.keys(fields).map(key => [key, 50]));
  const scale = value => (50 + value) / 100;

  /** Give a fighter his own derived numbers; never change the shared weapon or armor tables.
   * @param {object} f @param {Profile} line */
  function prepare(f, line) {
    const attributes = { ...line.attributes }, hp = Math.round(line.hp * scale(attributes.vitality));
    Object.assign(f, {
      attributes, hp, maxHP: hp, energy: 100 * scale(attributes.endurance), maxEnergy: 100 * scale(attributes.endurance),
      energyRegen: 11 * scale(attributes.endurance), recoveryTempo: scale(attributes.mastery), tactics: scale(attributes.intelligence),
      attributePace: line.pace * scale(attributes.agility)
    });
  }

  // A staff or demon's projectile is a spell; close weapon strikes are not, even for the wizard.
  /** @param {Fighter} attacker @param {Contact} hit */
  function damageStat(attacker, hit) {
    if (hit.projectile) return ['heavycrossbow', 'longbow'].includes(attacker.weapon) ? 'ranged' : 'magic';
    return attacker.action?.magic ? 'magic' : 'strength';
  }

  /** A contact remains a contact. Precision below the target's agility can turn it into a glancing blow;
   * superior precision raises critical chance. Nobody evades while he is staggered or in ice. Defence reduces both life and
   * balance damage; the defender's Strength keeps him on his feet too, half as much, whatever he is hit with.
   * @param {{random: () => number, time: number}} duel @param {Fighter} attacker @param {Fighter} defender @param {Contact} blow */
  function hit(duel, attacker, defender, blow) {
    const a = attacker.attributes, d = defender.attributes;
    const power = scale(a[damageStat(attacker, blow)]), protection = scale(d.defence), footing = protection * (1 + scale(d.strength)) / 2, gap = a.attack - d.agility;
    const glance = !blow.sure && gap < 0 && !(defender.stunnedUntil > duel.time) && duel.random() < -gap * .005;
    return {
      ...blow,
      damage: blow.damage * power / protection * (glance ? .25 : 1),
      stance: blow.stance * power / footing * (glance ? .5 : 1),
      glance,
      criticalBonus: Math.max(0, gap) * .003
    };
  }

  window.HadesShowcaseAttributes = { fields, defaults, prepare, hit };
})();
