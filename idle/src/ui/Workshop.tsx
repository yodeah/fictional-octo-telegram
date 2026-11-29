import { Icon } from './icons.tsx';
import { useState } from 'react';
import { armors, shields, weapons, itemName, MAX_TIER, requirement, tiers } from '../rules/gear.ts';
import { cartYield, CART_SIZE, collectCart, METAL_COST, MINING_INTERVAL, nextSkillXp, patterns, skillLevel, smith, startMining } from '../rules/trades.ts';
import type { Game } from '../state/store.ts';

function progress(xp = 0) {
  const level = skillLevel(xp);
  return level === MAX_TIER ? 'Master' : `${xp} / ${nextSkillXp(level)} XP`;
}

export function Workshop({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade, now } = game;
  const [metal, setMetal] = useState(1);
  const [pattern, setPattern] = useState<typeof patterns[number]>('sword');
  const mining = skillLevel(shade.miningXp), smithing = skillLevel(shade.smithingXp);
  const cart = cartYield(shade, now);
  const gear = `${pattern}@${metal}`, material = `scrap.${metal}`;
  return (
    <div className="card">
      <h2><Icon name="forge" /> Workshop</h2>
      <h3>Mining · {mining}</h3>
      <p className="muted">{progress(shade.miningXp)} · One material every {MINING_INTERVAL / 1000} seconds, even while away. The cart holds {CART_SIZE}.</p>
      {shade.mine ? <button disabled={!cart} onClick={() => say(game.act(collectCart))}>Collect {cart} × {itemName(`scrap.${shade.mine.tier}`)}</button> :
        <div className="row-tools workshop-tools">{tiers.slice(1, mining + 1).map((tier, i) =>
          <button key={i} onClick={() => say(game.act((s, t) => startMining(s, i + 1, t)))}>Mine {tier!.name}</button>)}</div>}
      <h3>Smithing · {smithing}</h3>
      <p className="muted">{progress(shade.smithingXp)} · Each skill rank unlocks the next metal.</p>
      <div className="row-tools workshop-tools">
        <label>Metal <select value={metal} onChange={e => setMetal(Number(e.target.value))}>{tiers.slice(1, smithing + 1).map((tier, i) =>
          <option key={i} value={i + 1}>{tier!.name}</option>)}</select></label>
        <label>Pattern <select value={pattern} onChange={e => setPattern(e.target.value as typeof pattern)}>{patterns.map(type =>
          <option key={type} value={type}>{(weapons[type] ?? shields[type] ?? armors[type]).name}</option>)}</select></label>
      </div>
      <p>{itemName(gear)} · Requires {requirement(gear)?.label} to equip</p>
      <button disabled={(shade.pack[material] ?? 0) < METAL_COST} onClick={() => say(game.act(s => smith(s, metal, pattern)) ?? `Forged ${itemName(gear)}.`)}>
        Forge · {shade.pack[material] ?? 0} / {METAL_COST} {itemName(material)}
      </button>
    </div>
  );
}
