import { Icon } from './icons.tsx';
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
  const quench = (clean: boolean) => {
    if (!target || !plan || typeof plan === 'string') return;
    const error = game.act((s, t) => reinforce(s, target, clean, t));
    if (error) return say(error);
    const kept = game.shade.equip.weapon === plan.result || game.shade.equip.reserve === plan.result || (game.shade.pack[plan.result] ?? 0) > 0;
    if (kept) setChosen(plan.result);
    say(kept ? `${clean ? 'Clean quench. ' : ''}${itemName(plan.result)}!` : `${itemName(target)} shattered on the anvil.`);
  };

  return (
    <div className="card">
      <h2><Icon name="forge" /> Workshop</h2>
      <h3>Mining · {mining}{cart >= CART_SIZE ? <em className="badge" title="The cart is full">!</em> : null}</h3>
      <p className="muted">{progress(shade.miningXp)} · The cart fills by one every {MINING_INTERVAL / 1000} seconds, even while away, and holds {CART_SIZE}. Swing the pick yourself to fill it faster: strike in the bright band for 2 scrap.</p>
      {shade.mine ? <>
        <div className="cart-meter" aria-label={`Cart ${cart} of ${CART_SIZE}`}><i style={{ width: `${cart / CART_SIZE * 100}%` }} /></div>
        <TimingBar tutor="swing" label={`Swing the pick · ${tiers[shade.mine.tier]!.name}`} disabled={cart >= CART_SIZE} onStrike={swing} />
        <button data-tutor="collect" disabled={!cart} onClick={() => say(game.act(collectCart))}>Collect {cart} × {itemName(`scrap.${shade.mine.tier}`)}</button>
      </> :
        <div className="row-tools workshop-tools">{tiers.slice(1, mining + 1).map((tier, i) =>
          <button key={i} data-tutor={i === 0 ? 'mine' : undefined} onClick={() => say(game.act((s, t) => startMining(s, i + 1, t)))}>Mine {tier!.name}</button>)}</div>}
      <h3>Smithing · {smithing}</h3>
      <p className="muted">{progress(shade.smithingXp)} · Each skill rank unlocks the next metal.</p>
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
      <h3>Reinforce</h3>
      <p className="muted">Fold the weapon's own metal into it for +{Math.round(PLUS_POWER * 100)}% power per level, up to +9. You can safely reach +{smithing}, your Smithing rank. One level past it is a gamble: the blade may shatter and be lost. A clean quench doubles the XP and halves the risk.</p>
      {!target ? <p>Forge or find a weapon first.</p> : <>
        <label>Weapon <select value={target} onChange={e => setChosen(e.target.value)}>{owned.map(k =>
          <option key={k} value={k}>{itemName(k)}{k === shade.equip.weapon ? ' (in hand)' : k === shade.equip.reserve ? ' (secondary)' : ''}</option>)}</select></label>
        {typeof plan === 'string' ? <p>{plan}</p> : plan && <>
          <div className="workshop-item"><ItemLink source="pack" itemKey={plan.result} detail={`${have} / ${plan.cost} ${itemName(plan.material)}`} /></div>
          {plan.risky && <p className="risk">Past your rank: {Math.round(breakChance(plan.target, false) * 100)}% chance to shatter, {Math.round(breakChance(plan.target, true) * 100)}% with a clean quench.</p>}
          <TimingBar label={plan.risky ? 'Quench · risk it' : 'Quench'} disabled={have < plan.cost} onStrike={quench} />
        </>}
      </>}
      <h3>Enchanting</h3>
      {!enchantingOpen(shade) ? <p className="muted">Locked. The Lantern Rite, on the Quests screen, teaches it: Magic {ENCHANT_MAGIC}, Smithing 4 and Slayer 8.</p> : <>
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
      </>}
    </div>
  );
}
