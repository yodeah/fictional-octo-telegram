import { ores } from '../rules/ores.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { illustration } from './GuideArt.ts';
import { SkillHeading } from './SkillCard.tsx';
import { useState } from 'react';
import { armors, enchants, shields, weapons, item, itemName, MAX_TIER, PLUS_POWER, requirement, tiers, type EnchantId } from '../rules/gear.ts';
import { breakChance, cartYield, CART_SIZE, collectCart, MINING_INTERVAL, nextSkillXp, recipes, reinforce, reinforcePlan, skillLevel, smith, startMining, swingPick } from '../rules/trades.ts';
import { enchant, ENCHANT_MAGIC, ENCHANT_MIN_TIER, enchantingOpen, enchantPlan } from '../rules/enchant.ts';
import type { Game } from '../state/store.ts';
import { ItemLink } from './ItemView.tsx';
import { TimingBar } from './TimingBar.tsx';

function progress(xp = 0) {
  const level = skillLevel(xp);
  return level === MAX_TIER ? 'Master' : `${xp} / ${nextSkillXp(level)} XP`;
}

export function Workshop({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade, now } = game;
  const [metal, setMetal] = useState(1);
  const [pattern, setPattern] = useState('sword');
  const [chosen, setChosen] = useState<string | null>(null);
  const mining = skillLevel(shade.miningXp), smithing = skillLevel(shade.smithingXp);
  const cart = cartYield(shade, now);
  const known = recipes(shade, metal);
  const recipe = known.find(r => r.type === pattern) ?? known[0];
  const gear = `${recipe.type}@${metal}`, material = `scrap.${metal}`;
  const materialCount = shade.pack[material] ?? 0;

  // Weapons you own: the ones in hand first, then the Pack.
  const owned = [...new Set([shade.equip.weapon, shade.equip.reserve, ...Object.keys(shade.pack).filter(k => shade.pack[k] > 0)])]
    .filter((k): k is string => !!k && item(k)?.kind === 'weapon');
  const target = chosen && owned.includes(chosen) ? chosen : owned[0] ?? null;
  const plan = target ? reinforcePlan(shade, target) : null;
  const have = plan && typeof plan !== 'string' ? shade.pack[plan.material] ?? 0 : 0;

  const swing = (clean: boolean) => {
    const before = cartYield(shade, Date.now());
    const error = game.act((s, t) => swingPick(s, clean, t));
    say(error ?? (clean ? `Clean strike! +${Math.max(0, cartYield(game.shade, Date.now()) - before)} scrap.` : 'Glancing blow. +1 scrap.'));
  };
  const temper = () => {
    if (!target || !plan || typeof plan === 'string') return;
    let kept = false;
    const error = game.act((s, t) => {
      const slot = s.equip.weapon === target ? 'weapon' : s.equip.reserve === target ? 'reserve' : null;
      const before = s.pack[plan.result] ?? 0;
      const result = reinforce(s, target, t);
      kept = slot ? s.equip[slot] === plan.result : (s.pack[plan.result] ?? 0) > before;
      return result;
    });
    if (error) return say(error);
    if (kept) setChosen(plan.result);
    say(kept ? `Reinforced ${itemName(plan.result)}.` : `${itemName(target)} shattered on the anvil.`);
  };

  if (!skillOpen(shade, 'mining')) return <div className="card section-intro">
    <h2>Workshop</h2>
    <p>Complete <a href="#grind/hunt">Sound the landing</a> on Hunt to open the mines.</p>
  </div>;
  const smithingOpen = skillOpen(shade, 'smithing');
  const seam = shade.mine && ores[shade.mine.tier - 1];

  return (
    <section className="stack workshop">
      <div className="card">
        <SkillHeading skill="mining"> · {mining}{cart >= CART_SIZE && <em className="badge" title="The cart is full">!</em>}</SkillHeading>
        <p className="muted">{progress(shade.miningXp)} · The cart gains one piece every {MINING_INTERVAL / 1000} seconds, even while away. It holds {CART_SIZE}.</p>
        {shade.mine && seam ? <>
          <div className="active-seam"><img src={illustration(`ore-${seam.tier}`)} alt="" width="58" height="58" /><div><strong>{seam.name}</strong><small>{cart} / {CART_SIZE} in cart</small></div></div>
          <div className="cart-meter" aria-label={`Cart ${cart} of ${CART_SIZE}`}><i style={{ width: `${cart / CART_SIZE * 100}%` }} /></div>
          <TimingBar tutor="swing" label="Swing the pick" disabled={cart >= CART_SIZE} onStrike={swing} />
          <p className="fine">Strike in the bright band to add two pieces to the cart.</p>
          <button data-tutor="collect" className="primary" disabled={!cart} onClick={() => say(game.act(collectCart))}>Collect {cart} × {itemName(`scrap.${seam.tier}`)}</button>
        </> : <div className="seam-grid">{ores.slice(0, mining).map(ore =>
          <button className="seam-choice" key={ore.tier} data-tutor={ore.tier === 1 ? 'mine' : undefined}
            onClick={() => say(game.act((s, t) => startMining(s, ore.tier, t)))}>
            <img src={illustration(`ore-${ore.tier}`)} alt="" width="58" height="58" />
            <span><strong>Mine {ore.name}</strong><small>{itemName(`scrap.${ore.tier}`)}</small></span>
          </button>)}</div>}
        {!smithingOpen && <p className="skill-next">{(shade.miningXp ?? 0) >= 20
          ? <a href="#grind/quests">Claim The Anvil’s Due to learn Smithing →</a>
          : 'Collect four pieces of bronze to finish The Anvil’s Due and learn Smithing.'}</p>}
      </div>
      {smithingOpen && <div className="card">
        <SkillHeading skill="smithing"> · {smithing}</SkillHeading>
        <p className="muted">{progress(shade.smithingXp)} · Each rank opens the next metal.</p>
        <div className="row-tools workshop-tools">
          <label>Metal <select value={metal} onChange={e => setMetal(Number(e.target.value))}>{tiers.slice(1, smithing + 1).map((tier, i) =>
            <option key={i} value={i + 1}>{tier!.name}</option>)}</select></label>
          <label>Pattern <select value={recipe.type} onChange={e => setPattern(e.target.value)}>{known.map(({ type }) =>
            <option key={type} value={type}>{(weapons[type] ?? shields[type] ?? armors[type]).name}</option>)}</select></label>
        </div>
        <div className="workshop-recipe" aria-label="Selected recipe">
          <ItemLink source="pack" itemKey={material} detail={<span className={materialCount < recipe.cost ? 'warn' : undefined}>
            {materialCount} / {recipe.cost} in Pack
          </span>} />
          <span className="workshop-arrow" aria-hidden="true">→</span>
          <ItemLink source="pack" itemKey={gear} detail={`Requires ${requirement(gear)?.label} to equip`} />
        </div>
        <button className="primary" data-tutor="forge" disabled={materialCount < recipe.cost}
          onClick={() => say(game.act(s => smith(s, metal, recipe.type)) ?? `Forged ${itemName(gear)}.`)}>Forge</button>
        {(shade.smithingXp ?? 0) >= 20 && !skillOpen(shade, 'fishing') && <p className="skill-next"><a href="#grind/quests">Claim A Line in the Black to learn Fishing →</a></p>}
        <h3>Reinforce</h3>
        <p className="muted">Fold the weapon's own metal into it for +{Math.round(PLUS_POWER * 100)}% power per level, up to +9. You can safely reach +{smithing}, your Smithing rank. One level past it is a gamble: the blade may shatter and be lost.</p>
        {!target ? <p>Forge or find a weapon first.</p> : <>
          <label>Weapon <select value={target} onChange={e => setChosen(e.target.value)}>{owned.map(k =>
            <option key={k} value={k}>{itemName(k)}{k === shade.equip.weapon ? ' (in hand)' : k === shade.equip.reserve ? ' (secondary)' : ''}</option>)}</select></label>
          {typeof plan === 'string' ? <p>{plan}</p> : plan && <>
            <div className="workshop-item"><ItemLink source="pack" itemKey={plan.result} detail={`${have} / ${plan.cost} ${itemName(plan.material)}`} /></div>
            {plan.risky && <p className="risk">Past your rank · {Math.round(breakChance(plan.target) * 100)}% chance to shatter.</p>}
            <button className={plan.risky ? 'danger' : 'primary'} disabled={have < plan.cost} onClick={temper}>{plan.risky ? 'Risk reinforcement' : 'Reinforce weapon'}</button>
          </>}
        </>}
      </div>}
      {smithingOpen && enchantingOpen(shade) && <div className="card">
        <SkillHeading skill="enchanting" />
        <p className="muted">Bind one enchantment into a weapon of Grave-steel (tier {ENCHANT_MIN_TIER}) or better, chosen in the Weapon list above. A new one replaces the old. Needs Magic {ENCHANT_MAGIC}.</p>
        {target && <ul className="trade-list">{(Object.keys(enchants) as EnchantId[]).map(id => {
          const cost = enchantPlan(shade, target, id);
          const short = typeof cost !== 'string' && ((shade.pack.essence ?? 0) < cost.essence || (shade.pack[cost.material] ?? 0) < cost.scrap || shade.purse < cost.obols);
          return <li key={id}>
            <div><strong>{enchants[id].name} · {enchants[id].summary}</strong>
              <small>{typeof cost === 'string' ? cost : `${cost.essence} soul essence (you ${shade.pack.essence ?? 0}) · ${cost.scrap} × ${itemName(cost.material)} · ${cost.obols} obols`}</small></div>
            <button disabled={typeof cost === 'string' || short} onClick={() => {
              if (typeof cost === 'string') return;
              const error = game.act((s, t) => enchant(s, target, id, t));
              if (!error) setChosen(cost.result);
              say(error ?? `${itemName(cost.result)}!`);
            }}>Enchant</button>
          </li>;
        })}</ul>}
      </div>}
    </section>
  );
}
