import { useMemo, useRef, useState } from 'react';
import { armorMul, gems, item, offhandSpell, statNames, styleStat, itemName, requirement, salePrice, slotOf, socketed, value } from '../rules/gear.ts';
import { shadeFighter } from '../rules/build.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import { newItems } from '../rules/seen.ts';
import { ChampionPreview } from './ChampionPreview.tsx';
import { equip, fits, isLocked, PACK_SLOTS, slotsUsed, swapWeapons, unequip, type EquipSlot } from '../rules/shade.ts';
import { spareCopies } from '../rules/sales.ts';
import { trade, type Say } from './sales.ts';
import { Icon } from './icons.tsx';
import { salvageSpares, spares } from '../rules/salvage.ts';
import { autoEquip } from '../rules/farm.ts';
import { buyGem, EXCHANGE_LEVEL, exchangeOpen, listings, untilExchange } from '../rules/exchange.ts';
import { packPrice, buy, buyLantern, LANTERN_LEVEL, LANTERN_PRICE, lethePrice, stockFor, sutlers, untilReset } from '../rules/shop.ts';
import type { Game } from '../state/store.ts';
import { duration, fmt } from './format.ts';
import { gainTone, ItemLink, LETHE, type ItemSource } from './ItemView.tsx';
import { gainKey, gainText, killsGain, LOST_BONUS_NOTE, suggestions, worthShowing } from '../rules/gearGain.ts';
import type { Shade } from '../rules/shade.ts';
import { usePackDrag } from './PackDrag.ts';
import { sutlerArt } from './LocationArt.ts';
import { workshopHref } from './workshopRoutes.ts';

const slots = { weapon: 'Weapon', reserve: 'Secondary', shield: 'Offhand', head: 'Head', armor: 'Armor', charm: 'Charm' } satisfies Record<EquipSlot, string>;
// The paper doll: body slots on one side of the figure, what the hands hold on the other.
const dollSides: EquipSlot[][] = [['head', 'armor', 'charm'], ['weapon', 'reserve', 'shield']];

interface Trial { key: string; as?: 'reserve' }
/** The shade as it would be wearing the trial item, or an error why it cannot. */
function tryOn(shade: Shade, trial: Trial): { shade: Shade; error: null } | { shade: null; error: string } {
  const copy = structuredClone(shade);
  const error = equip(copy, trial.key, trial.as);
  return error ? { shade: null, error } : { shade: copy, error: null };
}
/** What the trial item would replace, by slot. */
const replaced = (shade: Shade, trial: Trial) => {
  const slot = trial.as ?? slotOf(trial.key);
  return slot ? shade.equip[slot as EquipSlot] ?? null : null;
};
const order = { weapon: 0, shield: 1, head: 2, armor: 3, charm: 4, scrap: 5, supply: 6 };
type Category = keyof typeof order;
type Props = { game: Game; say: Say };

const LockMark = () => <span className="lock-mark" role="img" aria-label="Locked" title="Locked"><Icon name="lock" size={14} /></span>;

const sortKey = (key: string) => {
  const it = item(key);
  return it ? order[it.kind] * 100 - ('tier' in it ? it.tier : 0) : 999;
};

function Categories<T extends Category>({ options, selected, select }: {
  options: readonly T[]; selected: T | 'all'; select: (choice: T | 'all') => void;
}) {
  return <div className="seg pack-filters" role="group" aria-label="Item category">
    {(['all', ...options] as const).map(kind =>
      <button key={kind} aria-pressed={selected === kind} className={selected === kind ? 'on' : ''} onClick={() => select(kind)}>
        {kind === 'shield' ? 'Offhand' : kind === 'scrap' ? 'Materials' : kind === 'supply' ? 'Supplies' : kind[0].toUpperCase() + kind.slice(1)}
      </button>)}
  </div>;
}

function Suggestions({ suggested: { enemy, unhunted, offers }, source }: { suggested: ReturnType<typeof suggestions>; source: ItemSource }) {
  if (!offers.length) return null;
  return <section className="item-suggestions" aria-label="Suggested gear">
    <div className="row"><h3>{unhunted ? `Suggested against the ${unhunted}` : 'Suggested for your hunt'}</h3>{!unhunted && <small>{enemy}</small>}</div>
    <ul>{offers.map(({ key, swap }) => <li key={key}>
      <ItemLink source={source} itemKey={key} detail={<>
        <span className="item-gain">{gainText(swap, unhunted)}</span>
        {source === 'sutler' && ` · ${fmt(value(key))} obols`}
      </>} />
    </li>)}</ul>
  </section>;
}

export function Pack({ game, say }: Props) {
  const { shade } = game;
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [trial, setTrial] = useState<Trial | null>(null);
  const drag = usePackDrag((move, to) => {
    say(game.act(s => {
      if (move.from === 'pack') return equip(s, move.key, to === 'reserve' ? 'reserve' : undefined);
      if (s.equip[move.slot] === move.key) return unequip(s, move.slot);
      return null;
    }));
  });
  const keys = Object.keys(shade.pack).sort((a, b) => sortKey(a) - sortKey(b) || itemName(a).localeCompare(itemName(b)));
  const visible = keys.filter(k => filter === 'all' || item(k)?.kind === filter);
  const scrap = keys.filter(k => item(k)?.kind === 'scrap' && !isLocked(shade, k));
  const scrapLots = Object.fromEntries(scrap.map(k => [k, shade.pack[k]]));
  const scrapValue = scrap.reduce((sum, k) => sum + salePrice(k, shade.pack[k]), 0);
  const used = slotsUsed(shade.pack);
  const spareLots = spares(shade);
  const spare = Object.values(spareLots).reduce((a, b) => a + b, 0);
  const spareValue = Object.entries(spareLots).reduce((sum, [k, n]) => sum + packPrice(shade, k, n), 0);
  // Keep the arrival badge for this Pack visit, even after the tab acknowledges it.
  const fresh = useRef(new Set<string>()).current;
  for (const key of newItems(shade)) fresh.add(key);
  // While an item from the Pack is dragged, the figure wears it; otherwise whatever is being tried on.
  const dragged: Trial | null = drag.active?.move.from === 'pack' ? { key: drag.active.move.key } : null;
  const shown: Trial | null = dragged ?? (trial && shade.pack[trial.key] ? trial : null);
  const trialKey = JSON.stringify(shown) + gainKey(shade);
  const fitting = useMemo(() => shown ? tryOn(shade, shown) : null, [trialKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const swap = useMemo(() => shown && !shown.as ? killsGain(shade, [shown.key])[shown.key] : null, [trialKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggested = suggestions(shade, keys, 'pack');
  const hunted = shade.hunt ? undefined : suggested.enemy;
  const figure = fitting?.shade ?? shade;
  const slotList = (side: EquipSlot[]) => side.map(slot => {
    const key = shade.equip[slot] ?? null;
    const held = drag.active?.move.from === 'pack' ? drag.active.move.slot : null;
    const target = held === slot || slot === 'reserve' && held === 'weapon';
    const changing = !!fitting?.shade && (shown!.as ?? slotOf(shown!.key)) === slot;
    return <li key={slot} data-pack-drop={slot} className={[target && 'drop-ready', changing && 'trying'].filter(Boolean).join(' ') || undefined}>
      <div className="pack-slot-name">{slots[slot]}{key && isLocked(shade, key) && <LockMark />}</div>
      {key ? <div className="pack-slot-item">
        <ItemLink source="pack" itemKey={key} onPointerDown={e => drag.start(e, { from: 'equipped', key, slot })} />
        <button aria-label={`Remove ${slots[slot].toLowerCase()}`} onClick={() => say(game.act(s => unequip(s, slot)))}>Remove</button>
        {slot === 'reserve' && <button data-tutor="swap" aria-label="Swap main and secondary weapons" onClick={() => say(game.act(swapWeapons))}>Swap</button>}
      </div> : <p className="muted">{slot === 'reserve' ? 'Empty · drawn when it suits the fight' : 'Empty'}</p>}
    </li>;
  });
  return (
    <section className={`stack${drag.active ? ' pack-dragging' : ''}`}>
      <div className="card">
        <div className="row"><h2>Equipped gear</h2><small>Drag an item to its matching slot.</small></div>
        <div className="loadout-layout paper-doll">
          <ul className="pack-loadout doll-side" aria-label="Worn gear">{slotList(dollSides[0])}</ul>
          <div className="doll-figure">
            <ChampionPreview name={shade.name} entry={shadeFighter(figure).entry} inspect />
            {shown && <div className="trial" role="status">
              {fitting?.error ? <p className="warn">{fitting.error}</p> : <>
                <p><b>Trying on {itemName(shown.key)}</b>{shown.as === 'reserve' && ' as your secondary'}
                  {replaced(shade, shown) ? <> in place of {itemName(replaced(shade, shown)!)}</> : null}</p>
                {swap && <p className={gainTone(swap)}>{gainText(swap, hunted)}
                  {!swap.madeSafe && !swap.madeRisky && (hunted ? ` against the ${hunted}` : ' on your hunt')}</p>}
              </>}
              {!dragged && <div className="item-actions">
                {!fitting?.error && <button className="primary" onClick={() => { say(game.act(s => equip(s, shown.key, shown.as))); setTrial(null); }}>Wear it</button>}
                <button onClick={() => setTrial(null)}>Back</button>
              </div>}
            </div>}
          </div>
          <ul className="pack-loadout doll-side" aria-label="Held gear">{slotList(dollSides[1])}</ul>
        </div>
      </div>
      <div className={`card item-panel${drag.active?.move.from === 'equipped' ? ' drop-ready' : ''}`} data-pack-drop="pack">
        <div className="row">
          <h2>Pack</h2>
          <span className={used >= PACK_SLOTS ? 'warn' : 'muted'}>{used} / {PACK_SLOTS} slots</span>
        </div>
        <a className="back" href={workshopHref()}>Open Workshop →</a>
        {drag.active?.move.from === 'equipped' && <p className="muted">Drop here to put it back in your Pack.</p>}
        {used >= PACK_SLOTS && <p className="warn">Your pack is full. New loot goes straight to the Sutler at 40%.</p>}
        <label className="follow">
          <input type="checkbox" checked={!!shade.salvage} onChange={e => { const on = e.target.checked; game.act(s => { s.salvage = on; }); }} />
          Salvage spare loot into scrap
        </label>
        <p className="fine">Keeps one of each. A further copy no better in metal than what you wear in its slot becomes 1 scrap.</p>
        <label className="follow">
          <input type="checkbox" checked={!!shade.autoEquip} onChange={e => {
            const on = e.target.checked;
            let put: string[] = [];
            const error = game.act((s, now) => { s.autoEquip = on; if (on) put = autoEquip(s, now); });
            say(error ?? (put.length ? `Put on ${put.map(itemName).join(', ')}.` : null));
          }} />
          Put on upgrades for my hunt
        </label>
        <p className="fine">When loot or a level makes Pack gear safer or faster for your current hunt, your shade wears it, even while you are away.</p>
        {spare > 0 && <div className="spare-actions">
          <button onClick={() => {
            let n = 0;
            const error = game.act(s => { n = salvageSpares(s); });
            say(error ?? `Salvaged ${n} spare${n > 1 ? 's' : ''} into scrap.`);
          }}>Salvage {spare} spare{spare > 1 ? 's' : ''} now</button>
          <button disabled={!spareValue} onClick={() => trade(game, say, spareLots)}>Sell all spares · {fmt(spareValue)}</button>
        </div>}
        <Suggestions suggested={suggested} source="pack" />
        {(swap?.madeSafe || suggested.offers.some(o => o.swap.madeSafe)) && <p className="fine">{LOST_BONUS_NOTE}</p>}
        {keys.length > 0 && <Categories options={['weapon', 'shield', 'head', 'armor', 'charm', 'scrap', 'supply']} selected={filter} select={setFilter} />}
        {keys.length === 0 ? <p className="muted">Loot from your hunts and gear from the Workshop land here.</p>
          : visible.length === 0 ? <p className="muted">No items in this category.</p> : (
          <ul className="item-grid">
            {visible.map(key => {
              const slot = slotOf(key);
              const need = requirement(key);
              const qualified = !need || shade.stats[need.stat] >= need.minimum;
              const locked = isLocked(shade, key);
              const extra = spareCopies(shade, key);
              return <li key={key}>
                <ItemLink source="pack" itemKey={key}
                  onPointerDown={slot && qualified ? e => drag.start(e, { from: 'pack', key, slot }) : undefined}
                  detail={<>{shade.pack[key] > 1 && `×${shade.pack[key]} · `}
                    {need ? <span className={qualified ? '' : 'warn'}>Requires {need.label}</span> : item(key)?.kind === 'supply' ? 'Supplies' : 'Smithing material'}
                    {fresh.has(key) && <em className="badge" title="New">!</em>}
                    {locked && <LockMark />}</>} />
                <div className="item-actions">
                  {slot && <button data-tutor={slot === 'weapon' ? 'equip' : undefined} disabled={!qualified}
                    onClick={() => say(game.act(s => equip(s, key)))}>Equip</button>}
                  {slot && qualified && <button aria-pressed={trial?.key === key} onClick={() => {
                    setTrial(trial?.key === key ? null : { key });
                    if (trial?.key !== key) document.querySelector('.paper-doll')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }}>Try on</button>}
                  {slot === 'weapon' && <button disabled={!qualified} onClick={() => say(game.act(s => equip(s, key, 'reserve')))}>As secondary</button>}
                  {!socketed(key) && !locked && <div className="sell-actions">
                    <button disabled={!packPrice(shade, key, 1)} onClick={() => trade(game, say, { [key]: 1 })}>Sell · {fmt(packPrice(shade, key, 1))}</button>
                    {extra > 0 && <button disabled={!packPrice(shade, key, extra)} onClick={() => trade(game, say, { [key]: extra })}>Sell spares · {fmt(packPrice(shade, key, extra))}</button>}
                  </div>}
                </div>
              </li>;
            })}
          </ul>
        )}
        {scrap.length > 0 && <button className="sell-scrap" disabled={!scrapValue} onClick={() => trade(game, say, scrapLots)}>
          Sell all scrap · {fmt(scrapValue)} obols
        </button>}
      </div>
      {drag.active && <div className="item-drag-label" aria-hidden="true" style={{ left: drag.active.x, top: drag.active.y }}>{itemName(drag.active.move.key)}</div>}
    </section>
  );
}

/** The one number worth comparing on a shop row: damage for a weapon, armor for a shield, helm or armor. */
function keyNumber(key: string): string {
  const it = item(key);
  if (!it) return '';
  if (it.kind === 'weapon') return it.def.style === 'magic' ? 'spells' : `${it.def.damage} dmg`;
  if (it.kind === 'shield' && it.def.magicDamage) return `+${offhandSpell(it.def, it.tier)}% spells`;
  if (it.kind === 'shield' || it.kind === 'armor' || it.kind === 'head') return `${Math.round(it.def.defense * armorMul(it.tier))} armor`;
  return '';
}

export function Sutler({ game, say }: Props) {
  const { shade } = game;
  const here = locationOf(shade);
  const merchant = sutlers[here];
  const stock = stockFor(shade, here);
  const [category, setCategory] = useState<'all' | 'weapon' | 'shield' | 'head' | 'armor' | 'charm'>('all');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  // Weapons of the style you fight in, and gear you are within reach of; "Show all" lifts both limits.
  const styleKey = (['s', 'r', 'm'] as const).reduce((best, k) => shade.stats[k] > shade.stats[best] ? k : best, 's' as 's' | 'r' | 'm');
  const relevant = (k: string) => {
    const it = item(k), need = requirement(k);
    if (!it || !need) return true;
    if (it.kind === 'weapon' && styleStat[it.def.style] !== styleKey) return false;
    return shade.stats[need.stat] + 10 >= need.minimum;
  };
  const inCategory = merchant.items.filter(k => (category === 'all' || item(k)?.kind === category)
    && itemName(k).toLowerCase().includes(search.trim().toLowerCase()));
  const visible = showAll ? inCategory : inCategory.filter(relevant);
  // The game ticks four times a second; the gains only change with gear, stats, hunt or kit.
  const rowsKey = gainKey(shade) + visible.join();
  const gains = useMemo(() => killsGain(shade, visible), [rowsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggested = suggestions(shade, merchant.items, 'sutler');
  const unhunted = shade.hunt ? undefined : suggested.enemy;
  const makesSafe = suggested.offers.some(o => o.swap.madeSafe) || visible.some(k => gains[k]?.madeSafe);
  return (
    <section className="stack">
      <div className="card sutler-intro">
        <img src={sutlerArt[here]} alt="" width="420" height="420" />
        <div>
          <p className="fine">{locationInfo(here)?.name} · Sutler</p>
          <h2>{merchant.name}</h2>
          <p>{merchant.specialty}</p>
          <p className="muted">Restocks in {duration(untilReset(game.now, here) / 1000)}</p>
          <a href="#grind/hunt">Back to Hunt and travel →</a>
        </div>
      </div>
      <div className="card item-panel">
        <Suggestions suggested={suggested} source="sutler" />
        {makesSafe && <p className="fine">{LOST_BONUS_NOTE}</p>}
        <div className="shop-tools">
          <input type="search" aria-label="Search stock" placeholder="Search stock" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Categories options={here === 'garden' ? ['weapon', 'shield', 'head', 'armor', 'charm'] : ['weapon', 'shield', 'head', 'armor']} selected={category} select={setCategory} />
        <label className="check"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Show all {inCategory.length} items{showAll ? '' : ` (now showing ${visible.length} that suit your ${statNames[styleKey]} build)`}</label>
        {visible.length ? <ul className="item-grid shop-grid">
          {visible.map(key => {
            const remaining = stock[key] ?? 0;
            const price = value(key);
            const need = requirement(key)!;
            const worn = Object.values(shade.equip).includes(key);
            const swap = gains[key];
            return <li key={key}>
              <ItemLink source="sutler" itemKey={key} detail={<>
                <span className={shade.stats[need.stat] < need.minimum ? 'warn' : ''}>Requires {need.label}</span>
                {worn && ' · Equipped'}
                {keyNumber(key) && ` · ${keyNumber(key)}`}
                {swap && worthShowing(swap) && <span className="item-gain"> · {gainText(swap, unhunted)}</span>}
              </>} />
              <div className="item-actions">
                <small>{remaining ? `${remaining} left` : 'Sold out'}</small>
                <button data-tutor="buy" disabled={!remaining || shade.purse < price || !fits(shade.pack, key)} onClick={() =>
                  say(game.act((s, now) => buy(s, key, now)) ?? `Bought ${itemName(key)}. Equip it from your Pack.`)}>Buy · {fmt(price)}</button>
              </div>
            </li>;
          })}
        </ul> : <p className="muted">No stock matches your search.</p>}
      </div>
      <div className="card item-panel exchange">
        <h2>The Grand Exchange</h2>
        <p className="muted">Gems are not sold by any sutler. Set them in a socketed weapon at the Workshop. Offers change at 00:00 UTC, in {duration(untilExchange(game.now) / 1000)}.</p>
        {!exchangeOpen(shade) ? <p className="muted">The Exchange opens at level {EXCHANGE_LEVEL}.</p> : <ul className="item-grid shop-grid">
          {listings(shade, game.now).map(({ gem, price, left }) => <li key={gem}>
            <ItemLink source="sutler" itemKey={`gem.${gem}`} detail={gems[gem].summary} href="#grind/sutler" />
            <div className="item-actions">
              <small>{left ? `${left} left` : 'Sold out'}</small>
              <button disabled={!left || shade.purse < price || !fits(shade.pack, `gem.${gem}`)}
                onClick={() => say(game.act((s, now) => buyGem(s, gem, now)) ?? `Bought a ${gems[gem].name} gem.`)}>Buy · {fmt(price)}</button>
            </div>
          </li>)}
        </ul>}
      </div>
      <div className="card item-panel">
        <h2>Ferryman's Lantern</h2>
        <p className="muted">His lamp lights the way back, so your hunts keep going for 48 hours while you are away instead of 24. A one-time purchase from level {LANTERN_LEVEL}.</p>
        {shade.lantern ? <p className="muted">You carry the Lantern.</p>
          : <button className="primary" disabled={shade.level < LANTERN_LEVEL || shade.purse < LANTERN_PRICE}
            onClick={() => say(game.act(buyLantern) ?? 'The Ferryman hands over his Lantern. Your hunts now run 48 hours while you are away.')}>Buy · {fmt(LANTERN_PRICE)}</button>}
      </div>
      <div className="card item-panel">
        <ItemLink source="sutler" itemKey={LETHE} detail={`Refunds spent stat points · ${fmt(lethePrice(shade.level))} obols`} />
      </div>
    </section>
  );
}
