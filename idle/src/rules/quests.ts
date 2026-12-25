import { addItem, fits, note, removeItem, takeForged, type Shade } from './shade.ts';
import { FERRY_CHARM } from './gear.ts';

export const crossing = [
  { title: 'Sound the landing', text: 'Three knocks rise from beneath the ferry steps. The keeper will lower the gangplank once the road is clear.', reward: 50 },
  { title: 'A patch for the hull', text: 'A stone has punched through the bow. The keeper holds a bronze buckler over the hole. “One this size. Leave the straps on.”', reward: 100 },
  { title: 'The other ferryman', text: 'At the far bank, a man in a sodden cloak holds out his hand for a second fare. The keeper knows his face. She buried him herself.', reward: 150 }
] as const;

/** The seed of the first bout with the Tollkeeper. */
export const TOLLKEEPER_SEED = 6210;

/** Starts a duel with the Tollkeeper: each challenge is a new bout, so a loss can be won on a later try. Returns its seed. */
export function challengeTollkeeper(shade: Shade): number | null {
  if ((shade.crossingChapter ?? 0) !== 2 || shade.crossingWon) return null;
  const tries = shade.crossingTries ?? 0;
  shade.crossingTries = tries + 1;
  return TOLLKEEPER_SEED + tries;
}

export function questReady(shade: Shade, chapter: number) {
  if ((shade.crossingChapter ?? 0) !== chapter) return false;
  switch (chapter) {
    case 0: return shade.kills >= 3;
    case 1: return (shade.pack['buckler@1'] ?? 0) > 0;
    case 2: return !!shade.crossingWon;
    default: return false;
  }
}

export function claimCrossing(shade: Shade, chapter: number, now: number) {
  if (!questReady(shade, chapter)) return 'This quest is not ready to turn in.';
  if (chapter === 2) {
    if (!fits(shade.pack, FERRY_CHARM)) return 'Make room for the Ferry Bell in your Pack.';
    addItem(shade.pack, FERRY_CHARM);
  }
  if (chapter === 1) {
    takeForged(shade, 'buckler@1');
    removeItem(shade.pack, 'buckler@1');
  }
  const quest = crossing[chapter]!;
  shade.purse += quest.reward;
  shade.earned += quest.reward;
  shade.crossingChapter = chapter + 1;
  note(shade, now, 'info', `${quest.title} complete. Earned ${quest.reward} obols${chapter === 2 ? ' and the Ferry Bell' : ''}.`);
  return null;
}
