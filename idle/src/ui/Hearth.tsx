// Fishing and Cooking stations, plus the ration picker shared with Hunt.
import { gatheringBlocked, stopGathering } from '../rules/gathering.ts';
import { fishNames, tiers } from '../rules/gear.ts';
import { burnChance, cook, currentMeal, FED_SHARE, FISHING_INTERVAL, FOOD_HEAL, MEAL_RULE, nextMealNote, setRations, startFishing } from '../rules/supplies.ts';
import { nextSkillXp, skillLevel } from '../rules/trades.ts';
import type { Game } from '../state/store.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { ItemArt, ItemLink } from './ItemView.tsx';
import { workshopHref, workshopItemHref } from './workshopRoutes.ts';

export const rankProgress = (xp = 0) => {
  const level = skillLevel(xp);
  return level === tiers.length - 1 ? 'Master' : `${xp} / ${nextSkillXp(level)} XP`;
};

export function RationPicker({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const held = FOOD_HEAL.map((_, tier) => tier).filter(tier => tier && (shade.pack[`food.${tier}`] > 0 || shade.rations === tier));
  return <div className="rations">
    <p>Current meal: <b>{currentMeal(shade)}</b></p>
    <label className="auto">
      Next meal
      <select data-tutor="rations" value={shade.rations ?? ''} onChange={e => say(game.act(s => setRations(s, Number(e.target.value) || null)))}>
        <option value="">eat nothing</option>
        {held.map(tier => <option key={tier} value={tier}>{fishNames[tier]} · +{Math.round(FOOD_HEAL[tier] * FED_SHARE)} life a kill · {shade.pack[`food.${tier}`] || 'none'} left</option>)}
      </select>
    </label>
    <p className="muted">{nextMealNote(shade)}</p>
    <p className="fine">{MEAL_RULE}</p>
  </div>;
}

type Props = { game: Game; say: (m: string | null) => void };

export function Fishing({ game, say }: Props) {
  const { shade } = game;
  const fishing = skillLevel(shade.fishingXp);
  const fishingBlocked = gatheringBlocked(shade, 'creel');
  const cookingOpen = skillOpen(shade, 'cooking');
  const tier = shade.creel?.tier;

  return <div className="card station-controls">
    <p className="muted">{rankProgress(shade.fishingXp)} · One fish goes to your Pack every {FISHING_INTERVAL / 1000} seconds, even while away.</p>
    {tier ? <>
      <div className="active-seam">
        <ItemArt itemKey={`fish.${tier}`} />
        <div><strong>Fishing for {fishNames[tier]}</strong><small>{shade.pack[`fish.${tier}`] ?? 0} in Pack</small></div>
      </div>
      {fishingBlocked && <p className="warn">Fishing paused. Make room in your Pack to resume.</p>}
      <button onClick={() => say(game.act(s => stopGathering(s, 'creel')))}>Stop fishing</button>
    </> : <div className="seam-grid">{fishNames.slice(1, fishing + 1).map((name, i) =>
      <button className="seam-choice" key={name} data-tutor={i === 0 ? 'fish' : undefined}
        onClick={() => say(game.act((s, t) => startFishing(s, i + 1, t)))}>
        <ItemArt itemKey={`fish.${i + 1}`} /><strong>Fish {name}</strong>
      </button>)}</div>}
    {cookingOpen ? <p className="skill-next"><a href={workshopHref('cooking')}>Take your catch to Cooking →</a></p>
      : (shade.fishingXp ?? 0) >= 5 && <p className="skill-next"><a href="#grind/quests">Claim The Ashen Hearth to learn Cooking →</a></p>}
  </div>;
}

export function Cooking({ game, say }: Props) {
  const { shade } = game;
  const cooking = skillLevel(shade.cookingXp);
  const raw = FOOD_HEAL.map((_, tier) => tier).filter(tier => tier && shade.pack[`fish.${tier}`] > 0);

  function cookCatch(tier: number) {
    let message = '';
    const error = game.act((s, now) => {
      const count = s.pack[`fish.${tier}`];
      const before = s.pack[`food.${tier}`] ?? 0;
      const failure = cook(s, tier, now);
      if (failure) return failure;
      const made = (s.pack[`food.${tier}`] ?? 0) - before;
      const burned = count - made;
      message = made ? `Cooked ${made} fish.${burned ? ` ${burned} burned.` : ''}` : 'The whole catch burned.';
    });
    say(error ?? message);
  }

  return <>
    <div className="card station-controls">
      <p className="muted">{rankProgress(shade.cookingXp)} · Cooking a fish needs its rank. It burns a third of the time at that rank and never three ranks above.</p>
      {raw.length === 0 ? <p><a href={workshopHref('fishing')}>Catch some fish</a> to start cooking.</p> : <ul className="trade-list">{raw.map(tier => <li key={tier}>
        <ItemLink source="pack" itemKey={`fish.${tier}`} href={workshopItemHref('cooking', `fish.${tier}`)}
          detail={`×${shade.pack[`fish.${tier}`]} · ${tier > cooking ? `needs Cooking ${tier}` : `${Math.round(burnChance(cooking, tier) * 100)}% burn · heals ${FOOD_HEAL[tier]}`}`} />
        <button data-tutor="cook" disabled={tier > cooking} onClick={() => cookCatch(tier)}>Cook all</button>
      </li>)}</ul>}
    </div>
    <div className="card station-controls">
      <h3>Rations</h3>
      <p className="muted">Rations shorten rests on easier hunts and help you survive tougher enemies.</p>
      <RationPicker game={game} say={say} />
    </div>
  </>;
}
