// The Hearth: Fishing, Cooking and the rations eaten on hunts (rules/supplies.ts).
import { fishNames, tiers } from '../rules/gear.ts';
import { burnChance, castLine, cook, CREEL_SIZE, creelYield, FISHING_INTERVAL, FOOD_HEAL, haulCreel, setRations, startFishing } from '../rules/supplies.ts';
import { nextSkillXp, skillLevel } from '../rules/trades.ts';
import type { Game } from '../state/store.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { SkillHeading } from './SkillCard.tsx';
import { ItemLink } from './ItemView.tsx';
import { TimingBar } from './TimingBar.tsx';

export const rankProgress = (xp = 0) => {
  const level = skillLevel(xp);
  return level === tiers.length - 1 ? 'Master' : `${xp} / ${nextSkillXp(level)} XP`;
};

export function RationPicker({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const held = FOOD_HEAL.map((_, tier) => tier).filter(tier => tier && (shade.pack[`food.${tier}`] > 0 || shade.rations === tier));
  return <label className="auto">
    Rations on hunts
    <select data-tutor="rations" value={shade.rations ?? ''} onChange={e => say(game.act(s => setRations(s, Number(e.target.value) || null)))}>
      <option value="">eat nothing</option>
      {held.map(tier => <option key={tier} value={tier}>{fishNames[tier]} · +{FOOD_HEAL[tier]} life · {shade.pack[`food.${tier}`] ?? 0} left</option>)}
    </select>
  </label>;
}

export function Hearth({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade, now } = game;
  const fishing = skillLevel(shade.fishingXp), cooking = skillLevel(shade.cookingXp);
  const catchNow = creelYield(shade, now);
  const raw = FOOD_HEAL.map((_, tier) => tier).filter(tier => tier && shade.pack[`fish.${tier}`] > 0);
  const cast = (clean: boolean) => say(game.act((s, t) => castLine(s, clean, t)) ?? (clean ? 'A clean cast! Two on the line.' : 'A small tug. One fish.'));

  if (!skillOpen(shade, 'fishing')) return <div className="card section-intro">
    <h2>Hearth</h2>
    <p>Learn Fishing through <a href="#grind/quests">A Line in the Black</a> to open the Hearth.</p>
  </div>;
  const cookingOpen = skillOpen(shade, 'cooking');

  return <section className="stack">
    <div className="card">
      <SkillHeading skill="fishing"> · {fishing}</SkillHeading>
      <p className="muted">{rankProgress(shade.fishingXp)} · The creel gains a fish every {FISHING_INTERVAL / 1000} seconds, even while away, and holds {CREEL_SIZE}. Cast in the bright band for 2.</p>
      {shade.creel ? <>
        <div className="cart-meter" aria-label={`Creel ${catchNow} of ${CREEL_SIZE}`}><i style={{ width: `${catchNow / CREEL_SIZE * 100}%` }} /></div>
        <TimingBar tutor="cast" label={`Cast · ${fishNames[shade.creel.tier]}`} disabled={catchNow >= CREEL_SIZE} onStrike={cast} />
        <button data-tutor="haul" disabled={!catchNow} onClick={() => say(game.act(haulCreel))}>Haul in {catchNow} × {fishNames[shade.creel.tier]}</button>
      </> : <div className="row-tools workshop-tools">{fishNames.slice(1, fishing + 1).map((name, i) =>
        <button key={name} data-tutor={i === 0 ? 'fish' : undefined} onClick={() => say(game.act((s, t) => startFishing(s, i + 1, t)))}>Fish {name}</button>)}</div>}
      {!cookingOpen && (shade.fishingXp ?? 0) >= 5 && <p className="skill-next"><a href="#grind/quests">Claim The Ashen Hearth to learn Cooking →</a></p>}
    </div>
    {cookingOpen && <>
      <div className="card">
        <SkillHeading skill="cooking"> · {cooking}</SkillHeading>
        <p className="muted">{rankProgress(shade.cookingXp)} · Cooking a fish needs its rank. It burns a third of the time at that rank and never three ranks above.</p>
        {raw.length === 0 ? <p>Haul in some fish first.</p> : <ul className="trade-list">{raw.map(tier => <li key={tier}>
          <ItemLink source="pack" itemKey={`fish.${tier}`} detail={`×${shade.pack[`fish.${tier}`]} · ${tier > cooking ? `needs Cooking ${tier}` : `${Math.round(burnChance(cooking, tier) * 100)}% burn · heals ${FOOD_HEAL[tier]}`}`} />
          <button data-tutor="cook" disabled={tier > cooking} onClick={() => say(game.act((s, t) => cook(s, tier, t)))}>Cook all</button>
        </li>)}</ul>}
      </div>
      <div className="card">
        <h2>Rations</h2>
        <p className="muted">Your shade eats at most one meal a kill. On easy hunts food closes the wounds, so there is less resting. On hard ones it takes the blows, so a stronger enemy becomes huntable. When the food runs out on a hunt too strong without it, the hunt stops. Rations are not eaten in duels or PK.</p>
        <RationPicker game={game} say={say} />
      </div>
    </>}
  </section>;
}
