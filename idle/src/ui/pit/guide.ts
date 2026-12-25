// The Encyclopedia's Cinder Pit article. It is also a step of the tour; the Encyclopedia places it.
import { guideArt } from '../GuideArt.ts';

interface PitGuide {
  /** The tour's step that opens the Pit, and the article behind the screen's help link. */
  lesson: { tab: 'pit'; art: string; title: string; text: string };
}

export const pitGuide: PitGuide = {
  lesson: { tab: 'pit', art: guideArt.pit, title: 'Read the odds', text: 'The Cinder Pit offers wagers on other fighters. Inspect the pair before staking any obols: tap What the boons do to read both boons, and pick a side and a stake to see what a win returns and how much of that is profit. A loss returns nothing and a draw returns the stake. You can watch without staking.' }
};
