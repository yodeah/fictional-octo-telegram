// Three boons after a room; take one.

import { BOONS, RANKS, boonOffers, type Run } from '../../rules/catacombs.ts';
import { BoonIcon, LifeBar } from './bits.tsx';

export function BoonPick({ run, news, onTake }: { run: Run; news: string; onTake: (i: number) => void }) {
  return (
    <>
      <h1>Take a boon</h1>
      <p className="run-news" role="status">{news}</p>
      <LifeBar hp={run.hp} max={run.maxHp} />
      <div className="boon-cards">
        {boonOffers(run).map((offer, i) => (
          <button key={offer.id} type="button" className={`boon-card rank${offer.rank}`} onClick={() => onTake(i)}>
            <BoonIcon id={offer.id} size={30} />
            <strong style={{ color: BOONS[offer.id].color }}>{BOONS[offer.id].name}</strong>
            <small className="rarity">{offer.from === undefined ? RANKS[offer.rank] : `${RANKS[offer.from]} → ${RANKS[offer.rank]}`}</small>
            <span>{BOONS[offer.id].text(offer.rank)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
