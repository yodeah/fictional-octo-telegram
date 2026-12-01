/** `slots` different pieces of gear, one to a slot. None is a sword, mace or anything the first enemy drops. */
export const fill = (slots: number): Record<string, number> => Object.fromEntries(
  ['spear', 'rapier', 'trident', 'bow'].flatMap(type => [1, 2, 3, 4, 5, 6, 7, 8].map(tier => `${type}@${tier}`))
    .slice(0, slots).map(key => [key, 1]));
