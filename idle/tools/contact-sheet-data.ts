// Writes the enemy list that tools/contact-sheet.html (at the repository root) draws. The page has no
// build step, so it cannot read the rules itself. Run `node tools/contact-sheet-data.ts` in idle/
// after changing an enemy; tests/contact-sheet.test.ts fails while the list is out of date.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { defaultAppearance, hairColors, skinTones } from '../src/rules/appearance.ts';
import { enemyFighter, quarryLooks, type SimEntry } from '../src/rules/build.ts';
import { enemies, enemyById, enemyTier } from '../src/rules/enemies.ts';

export const DATA_FILE = new URL('../../tools/contact-sheet-data.js', import.meta.url);

/** The sprite spec of a lineup entry, as render-fighters.js specOf() builds it on the enemy's side. */
const inFight = (e: SimEntry) => ({
  team: 1, kit: e.kit, enemyLook: e.enemyLook, armor: e.armor, weapon: e.weapon, spare: e.reserve,
  weaponLook: e.weaponLook, spareLook: e.reserveLook, weaponTier: e.weaponTier, spareTier: e.reserveTier,
  shield: e.shield === 'none' ? null : e.shield, cracks: 0, frozen: false
});

export function contactSheetData() {
  // `portrait` is the enemy's own kit, as ui/HuntScene.tsx draws it; `fight` is the champion body it
  // wears in an arena bout.
  const list: { key: string; portrait: object; fight: object }[] = enemies.map(e => ({
    key: e.id,
    portrait: {
      team: 1, kit: e.kit, enemyLook: quarryLooks[e.id], armor: e.armor, weapon: e.weapon, spare: e.weapon,
      weaponTier: enemyTier(e), shield: e.shield, cracks: 0, frozen: false
    },
    fight: inFight(enemyFighter(e).entry)
  }));
  // The Tollkeeper (ui/Crossing.tsx) is a Shade Reaver with a look of his own, and has no portrait.
  const keeper = inFight({ ...enemyFighter(enemyById('reaver')!).entry, enemyLook: 'tollkeeper' });
  list.push({ key: 'tollkeeper', portrait: keeper, fight: keeper });
  const a = defaultAppearance;
  return {
    appearance: { skin: skinTones[a.skin], hair: a.hair, color: hairColors[a.color], gender: a.gender },
    enemies: list
  };
}

export const contactSheetScript = () =>
  '// Written by idle/tools/contact-sheet-data.ts. Do not edit.\n' +
  `window.ContactSheetData = ${JSON.stringify(contactSheetData(), null, 1)};\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(DATA_FILE, contactSheetScript());
