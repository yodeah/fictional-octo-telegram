import { useRef, useState } from 'react';
import { describe, item, itemName, requirement, sellPrice, tiers, value } from '../rules/gear.ts';
import { shadeFighter } from '../rules/build.ts';
import { newItems } from '../rules/seen.ts';
import { ChampionPreview, EquippedGear } from './ChampionPreview.tsx';
import { equip, PACK_SLOTS, slotsUsed, unequip } from '../rules/shade.ts';
import { buy, drinkLethe, lethePrice, sell, shopItems, untilReset } from '../rules/shop.ts';
import type { Game } from '../state/store.ts';
import { duration, fmt } from './format.ts';
import { Workshop } from './Workshop.tsx';

const order = { weapon: 0, shield: 1, armor: 2, charm: 3, scrap: 4 };
const sortKey = (key: string) => {
  const it = item(key);
  return it ? order[it.kind] * 100 - ('tier' in it ? it.tier : 0) : 999;
};

export function Pack({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const [filter, setFilter] = useState<keyof typeof order | 'all'>('all');
  const keys = Object.keys(shade.pack).sort((a, b) => sortKey(a) - sortKey(b) || a.localeCompare(b));
  const visible = keys.filter(k => filter === 'all' || item(k)?.kind === filter);
  const scrap = keys.filter(k => k.startsWith('scrap.'));
  const scrapValue = scrap.reduce((sum, k) => sum + sellPrice(k) * shade.pack[k], 0);
  const used = slotsUsed(shade.pack);
  // Gear that was new on arrival, or landed during this visit, stays marked until you leave.
  const fresh = useRef(new Set<string>()).current;
  for (const key of newItems(shade)) fresh.add(key);
  return (
    <section className="stack">
      <div className="card">
        <h2>{shade.name} <small>· Lv {shade.level}</small></h2>
        <div className="loadout-layout">
          <ChampionPreview name={shade.name} entry={shadeFighter(shade).entry} />
          <EquippedGear loadout={shade.equip} remove={slot => say(game.act(s => unequip(s, slot)))} />
        </div>
      </div>
      <Workshop game={game} say={say} />
      <div className="card">
        <div className="row">
          <h2>Pack</h2>
          <span className={used >= PACK_SLOTS ? 'warn' : 'muted'}>{used} / {PACK_SLOTS} slots</span>
        </div>
        {used >= PACK_SLOTS && <p className="warn">Your pack is full. New loot goes straight to the Sutler at 40%.</p>}
        {scrap.length > 0 && (
          <button onClick={() => game.act(s => { for (const k of scrap) sell(s, k, s.pack[k]); })}>Sell all scrap for {fmt(scrapValue)} obols</button>
        )}
        {keys.length > 0 && (
          <div className="seg pack-filters" aria-label="Filter pack">
            {(['all', 'weapon', 'shield', 'armor', 'charm', 'scrap'] as const).map(kind => (
              <button key={kind} aria-pressed={filter === kind} className={filter === kind ? 'on' : ''}
                onClick={() => setFilter(kind)}>{kind === 'all' ? 'All' : kind[0].toUpperCase() + kind.slice(1)}</button>
            ))}
          </div>
        )}
        {keys.length === 0 ? <p className="muted">Empty. Loot from your hunts lands here.</p> : visible.length === 0 ? <p className="muted">No items in this category.</p> : (
          <ul className="items">
            {visible.map(key => {
              const it = item(key);
              const gear = it && it.kind !== 'scrap';
              const need = requirement(key);
              return (
                <li key={key}>
                  <div>
                    <strong>{itemName(key)}{shade.pack[key] > 1 ? ` × ${shade.pack[key]}` : ''}{fresh.has(key) ? <em className="badge" title="New">!</em> : null}</strong>
                    <small>{describe(key)}{need ? ` · Requires ${need.label}` : ''}</small>
                  </div>
                  {gear && <button data-tutor={item(key)?.kind === 'weapon' ? 'equip' : undefined} disabled={!!need && shade.stats[need.stat] < need.minimum} onClick={() => say(game.act(s => equip(s, key)))}>Equip</button>}
                  <button onClick={() => game.act(s => { sell(s, key, 1); })}>Sell {fmt(sellPrice(key))}</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

const groups = [
  { id: 'weapon', label: 'Weapons' }, { id: 'shield', label: 'Shields' }, { id: 'armor', label: 'Armor' }
] as const;

export function Sutler({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const [tier, setTier] = useState(1);
  const lethe = lethePrice(shade.level);
  return (
    <section className="stack">
      <div className="card">
        <div className="row">
          <h2>The Sutler</h2>
          <span className="muted">Restocks in {duration(untilReset(game.now) / 1000)}</span>
        </div>
        <p className="muted">"Bronze to grave-steel, five of each, fresh every midnight. Anything finer, you'll have to forge or pry off the dead. I buy anything at four in ten."</p>
        <div className="seg" role="tablist">
          {[1, 2, 3].map(t => (
            <button key={t} role="tab" aria-selected={tier === t} className={tier === t ? 'on' : ''} onClick={() => setTier(t)}>
              {tiers[t]!.name}
            </button>
          ))}
        </div>
        {groups.map(group => (
          <div key={group.id}>
            <h3>{group.label}</h3>
            <ul className="items">
              {shopItems.filter(k => k.endsWith(`@${tier}`) && item(k)?.kind === group.id).map(key => {
                const stock = shade.shop.stock[key] ?? 0;
                const price = value(key);
                const worn = Object.values(shade.equip).includes(key);
                return (
                  <li key={key}>
                    <div>
                      <strong>{itemName(key)}{worn ? ' · worn' : ''}</strong>
                      <small>{describe(key)} · Requires {requirement(key)?.label} · {stock} left</small>
                    </div>
                    <button data-tutor="buy" disabled={!stock || shade.purse < price} onClick={() => say(game.act((s, now) => buy(s, key, now)) ?? `Bought ${itemName(key)}. Equip it from your Pack.`)}>
                      {fmt(price)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Draught of Lethe</h2>
        <p>Drink from the river of forgetting: every stat returns to 1 and all {shade.unspent + Object.values(shade.stats).reduce((a, b) => a + b - 1, 0)} points come back to spend again.</p>
        <button disabled={shade.purse < lethe} onClick={() => {
          if (confirm(`Forget every stat point for ${fmt(lethe)} obols?`)) say(game.act(s => drinkLethe(s)) ?? 'Your mind is clear. Spend your points on the Shade tab.');
        }}>Drink for {fmt(lethe)} obols</button>
        <p className="fine">Price rises with your level ({fmt(lethe)} at level {shade.level}).</p>
      </div>
    </section>
  );
}
