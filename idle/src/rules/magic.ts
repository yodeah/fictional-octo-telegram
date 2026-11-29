// Idle hunts estimate a cast cycle including the free Staff Spark between cooldowns.
// The incoming multiplier estimates protection from healing, wards and control over a hunt.
// Watched fights resolve each spell's costs and effects in the arena.
export const grimoires = {
  ember: { name: 'Ember Rite', magic: 1, spells: ['ember', 'ward', 'heal'], damage: 16, incoming: .88,
    summary: 'Ember Bolt (22 mana) deals fire damage. Iron Ward (27) absorbs hits. Second Wind (31) restores life.' },
  frost: { name: 'Winter Vigil', magic: 5, spells: ['frost', 'barrage', 'shell'], damage: 14, incoming: .70,
    summary: 'Frost Lance (20 mana) chills. Winter Barrage (36) freezes. Glacial Shell (22) absorbs hits.' },
  storm: { name: 'Storm Litany', magic: 9, spells: ['arc', 'thunder', 'tailwind'], damage: 19, incoming: 1,
    summary: 'Arc Flash (18 mana) drains energy. Thunderclap (38) strikes hard. Tailwind (23) restores energy and grants haste.' }
};
export type Book = keyof typeof grimoires;

export const schoolForKit: Partial<Record<string, Book>> = {
  emberpriest: 'ember', frostmage: 'frost', stormmage: 'storm'
};

export function activeBook(choice: Book | undefined, magic: number): Book {
  return choice && grimoires[choice]?.magic <= magic ? choice : 'ember';
}

export const manaCapacity = (magic: number) => 70 + 2 * magic;
