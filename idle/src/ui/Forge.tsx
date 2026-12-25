// The anvil: a queue of timed orders (rules/trades.ts) and the form that adds to it.

import { useState } from 'react';
import { cancelOrder, forgeOrder, swapOrders } from '../application/workshop.ts';
import { errands, errandOffered, FORGE_QUEUE_QUEST } from '../rules/errands.ts';
import { armors, itemName, requirement, shields, tiers, weapons } from '../rules/gear.ts';
import { FORGE_BATCH, forgeBlocked, forgeDefault, forgeLeft, forgeSeconds, forgeSlots, recipes, skillLevel } from '../rules/trades.ts';
import type { ForgeOrder } from '../rules/shade.ts';
import type { Game } from '../state/store.ts';
import { duration } from './format.ts';
import { ItemLink } from './ItemView.tsx';
import { perform } from './perform.ts';
import { rankProgress } from './Hearth.tsx';
import { workshopHref, workshopItemHref } from './workshopRoutes.ts';

type Props = { game: Game; say: (m: string | null) => void };

const label = (type: string) => (weapons[type] ?? shields[type] ?? armors[type])!.name;

/** The share of an order done, counting the piece in hand. */
function share(o: ForgeOrder, active: boolean, now: number) {
  const piece = active && o.nextAt !== undefined ? Math.min(1, Math.max(0, 1 - (o.nextAt - now) / o.ms)) : 0;
  return (o.made + piece) / o.qty;
}

function Order({ game, say, order, index }: Props & { order: ForgeOrder; index: number }) {
  const { shade } = game;
  const now = Date.now(), active = index === 0, blocked = active && forgeBlocked(shade);
  const key = `${order.type}@${order.tier}`, rest = order.qty - order.made;
  const pct = Math.round(share(order, active, now) * 100);
  const piece = active && order.nextAt !== undefined ? Math.max(0, Math.ceil((order.nextAt - now) / 1000)) : order.ms / 1000;
  const total = piece + (rest - 1) * order.ms / 1000;
  const cancel = () => {
    if (!window.confirm(`Cancel this order? The scrap for the ${rest} unmade ${rest === 1 ? 'piece' : 'pieces'} comes back to your Pack.`)) return;
    perform(game, say, cancelOrder(index), () => 'Order cancelled. Scrap returned to your Pack.');
  };
  return <li className="forge-order" data-state={blocked ? 'blocked' : active ? 'active' : 'waiting'}>
    <div className="forge-head">
      <span className="forge-slot">{active ? 'On the anvil' : 'Up next'}</span>
      <button className="forge-cancel" onClick={cancel} aria-label={`Cancel the order for ${order.qty} × ${itemName(key)} and take the scrap back`}>Cancel</button>
    </div>
    <ItemLink source="pack" itemKey={key} href={workshopItemHref('smithing', key)}
      detail={`${order.made} of ${order.qty} made`} />
    <div className="forge-bar" role="progressbar" aria-label={`${itemName(key)} order`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <i style={{ width: `${pct}%` }} /><span>{pct}%</span>
    </div>
    {blocked ? <p className="warn">Paused. Make room in your Pack and the anvil carries on.</p>
      : active ? <p className="forge-time">Next piece in {duration(piece)}{rest > 1 && <> · order done in {duration(total)}</>}</p>
        : <p className="forge-time">Starts when the first order is done · takes {duration(total)}</p>}
  </li>;
}

function Slots({ game, say }: Props) {
  const { shade } = game;
  const orders = shade.forge ?? [], slots = forgeSlots(shade);
  const quest = errands.find(e => e.id === FORGE_QUEUE_QUEST)!;
  const offered = errandOffered(shade, quest);
  const left = forgeLeft(shade, Date.now());
  return <div className="forge-queue" aria-label="Forge queue">
    {orders.length === 0 && <p className="forge-empty">The anvil is cold. Choose a recipe below and start an order, then go hunt while it works.</p>}
    {orders.length > 0 && <ul className="forge-orders">{orders.map((o, i) => <Order key={`${o.started}-${i}`} {...{ game, say }} order={o} index={i} />)}</ul>}
    {slots > 1 && orders.length === 1 && <p className="forge-slot-open">Second slot free. Add another order below and it starts when this one is done.</p>}
    {orders.length === 2 && <>
      <p className="forge-total">Whole queue done in {duration(left)}.</p>
      <div className="forge-swap">
        <button onClick={() => perform(game, say, swapOrders, () => 'Orders swapped.')}>Swap orders</button>
        <span>The piece in hand starts over. Finished pieces stay.</span>
      </div>
    </>}
    {slots === 1 && <p className="forge-locked">{offered
      ? <>A second order slot is waiting: <a href="#grind/quests">The Second Anvil</a> is in Quests.</>
      : <>Come back after your second day: the smith has a quest that opens a second order slot.</>}</p>}
  </div>;
}

export function Forge({ game, say }: Props) {
  const { shade } = game;
  // Read once, so the choice doesn't move while the form is open.
  const [first] = useState(() => forgeDefault(shade));
  const [metal, setMetal] = useState(first.tier);
  const [pattern, setPattern] = useState(first.type);
  const [count, setCount] = useState(1);
  const smithing = skillLevel(shade.smithingXp);
  const known = recipes(shade, metal);
  const recipe = known.find(r => r.type === pattern) ?? known[0]!;
  const gear = `${recipe.type}@${metal}`, material = `scrap.${metal}`;
  const have = shade.pack[material] ?? 0;
  const affordable = Math.floor(have / recipe.cost);
  const most = Math.min(FORGE_BATCH, affordable);
  const qty = Math.max(1, Math.min(count, FORGE_BATCH));
  const need = recipe.cost * qty;
  const orders = shade.forge?.length ?? 0, slots = forgeSlots(shade);
  const full = orders >= slots;
  const seconds = qty * forgeSeconds(metal, recipe.cost);
  // A patch for the hull takes a bronze buckler, whatever the form opened on.
  const patching = (shade.crossingChapter ?? 0) === 1 && !((shade.pack['buckler@1'] ?? 0) > 0)
    && !shade.forge?.some(o => o.type === 'buckler' && o.tier === 1);
  const why = have < need ? <>Needs {need} × {itemName(material)}, you have {have}. <a href={workshopHref('mining')}>Mine more →</a></> : null;

  return <>
    <h3>Forge gear</h3>
    <p className="muted">{rankProgress(shade.smithingXp)} · Each rank opens the next metal. Each piece takes time at the anvil, and orders keep working while you hunt.</p>
    <p className="muted">Forged gear is for wearing, not for selling: the Sutler pays little more than its scrap is worth.</p>
    <Slots game={game} say={say} />
    {full ? <p className="forge-why">{slots > 1 ? 'Both orders are busy. When one finishes, or if you cancel it, you can add another.' : 'The anvil is busy. When this order finishes, or if you cancel it, you can start another.'}</p> : <>
    <h4 className="forge-title">{orders ? 'Add a second order' : 'Start an order'}</h4>
    <div className="row-tools workshop-tools">
      <label>Metal <select value={metal} onChange={e => setMetal(Number(e.target.value))}>{tiers.slice(1, smithing + 1).map((tier, i) =>
        <option key={i} value={i + 1}>{tier!.name}</option>)}</select></label>
      <label>Pattern <select value={recipe.type} onChange={e => setPattern(e.target.value)}>{known.map(({ type }) =>
        <option key={type} value={type}>{label(type)}</option>)}</select></label>
    </div>
    {patching && gear !== 'buckler@1' && <p className="forge-quest">The ferry keeper needs a Bronze buckler for <b>A patch for the hull</b>.</p>}
    <div className="workshop-recipe" aria-label="Selected recipe">
      <ItemLink source="pack" itemKey={material} href={workshopItemHref('smithing', material)} detail={<span className={have < need ? 'warn' : undefined}>
        {have} / {need} in Pack
      </span>} />
      <span className="workshop-arrow" aria-hidden="true">→</span>
      <ItemLink source="pack" itemKey={gear} href={workshopItemHref('smithing', gear)} detail={`Requires ${requirement(gear)?.label} to equip`} />
    </div>
    <div className="forge-qty" role="group" aria-label="How many to forge">
      <span>How many</span>
      <button onClick={() => setCount(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="One fewer">−</button>
      <output aria-live="polite">{qty}</output>
      <button onClick={() => setCount(Math.min(FORGE_BATCH, qty + 1))} disabled={qty >= FORGE_BATCH} aria-label="One more">+</button>
      <button onClick={() => setCount(Math.max(1, most))} disabled={most <= 1 || qty === most}>Max</button>
    </div>
    <p className="forge-summary">{qty} × {itemName(gear)} · {need} scrap · {duration(seconds)} at the anvil</p>
    <button className="primary" data-tutor="forge" disabled={!!why}
      onClick={() => {
        const queued = perform(game, say, forgeOrder(metal, recipe.type, qty), () =>
          orders ? `Queued ${qty} × ${itemName(gear)}.` : `Forging ${qty} × ${itemName(gear)}.`);
        if (queued.ok) setCount(1);
      }}>{orders ? 'Add to queue' : 'Start forging'}</button>
    {why && <p className="forge-why">{why}</p>}
    </>}
  </>;
}
