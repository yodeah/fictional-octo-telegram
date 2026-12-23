import { useEffect, useRef, type MouseEventHandler, type PointerEventHandler } from 'react';
import { describe, item, itemName, requirement, slotOf, socketed, value } from '../rules/gear.ts';
import { enemies, enemyById, enemyCombatant } from '../rules/enemies.ts';
import { QUICK_KILLS, shadeHunt } from '../rules/farm.ts';
import { locationOf } from '../rules/locations.ts';
import { equip, fits, forgedInPack, isLocked, setLock, type Shade } from '../rules/shade.ts';
import { spareCopies } from '../rules/sales.ts';
import { trade, type Say } from './sales.ts';
import { buy, drinkLethe, lethePrice, packPrice, stockFor, sutlers } from '../rules/shop.ts';
import { forgedPrice } from '../rules/trades.ts';
import type { Game } from '../state/store.ts';
import { illustration } from './GuideArt.ts';
import { fmt } from './format.ts';
import { Icon, type IconName } from './icons.tsx';
import { rarityNames, rarityOf, uniqueOf, uniques, uniqueType, type Unique } from '../rules/uniques.ts';
import { errands } from '../rules/errands.ts';
import { defaultAppearance } from '../rules/appearance.ts';
import { findSignatureDemo, signatureFoe, signatureSlots } from '../rules/signatureDemo.ts';
import { signatureOf } from '../rules/signatures.ts';
import { ArenaClip } from './TechniqueDemo.tsx';

export type ItemSource = 'pack' | 'sutler';
export const LETHE = 'lethe';
export const itemLabel = (key: string) => key === LETHE ? 'Draught of Lethe' : itemName(key);
export const itemHref = (source: ItemSource, key: string) => `#grind/${source}/item/${encodeURIComponent(key)}`;

const art = import.meta.glob<string>('./art/items/*.jpg', { eager: true, import: 'default', query: '?url' });
const itemImage = (key: string) => art[`./art/items/${key}-2.5d.jpg`] ?? art[`./art/items/${key}.jpg`];
const glyph: Record<string, IconName> = { weapon: 'hunt', shield: 'arena', armor: 'shade', head: 'shade', charm: 'bell', scrap: 'forge', supply: 'fish', essence: 'lantern', lethe: 'lantern' };

// The hand-painted material variants take precedence. Shared silhouettes pick up the ore palette.
const tierFinish = [
  '', '',
  'grayscale(.95) brightness(.93)',
  'grayscale(1) sepia(.47) hue-rotate(153deg) saturate(1.58) brightness(.95)',
  'grayscale(1) sepia(.42) hue-rotate(218deg) saturate(1.75) brightness(.79)',
  'grayscale(1) sepia(.78) hue-rotate(335deg) saturate(2.15)',
  'grayscale(1) sepia(.55) hue-rotate(115deg) saturate(1.62)',
  'grayscale(1) sepia(.60) hue-rotate(229deg) saturate(2.1) brightness(1.1)',
  'grayscale(1) sepia(.88) hue-rotate(6deg) saturate(1.96) brightness(1.15)'
];

const rewardMetal: Record<string, number> = {
  cleaver: 2, widow: 3, gaff: 3, gravepike: 3, seamhammer: 4, emberfang: 5, lash: 3, mourning: 5,
  ...Object.fromEntries(uniques.filter(u => u.key.includes('@')).map(u => [uniqueType(u.key), Number(u.key.split('@')[1])]))
};

/** Where a named unique comes from, in a few words. */
export function uniqueSource(u: Unique): string {
  const s = u.source;
  if (s.from === 'drop') return `Dropped by ${s.enemy.map(id => enemyById(id)?.name ?? id).join(' and ')} · 1 in ${Math.round(1 / s.chance).toLocaleString('en-US')} per kill`;
  if (s.from === 'craft') return 'Masterwork at the Workshop smithy';
  if (s.from === 'slayer') return 'Sold by the Gaoler for Slayer points';
  return `Reward from the quest ${errands.find(e => e.id === s.quest)?.title ?? s.quest}`;
}

// These pieces use the garment or crest color the player sees in the arena at every tier.
const arenaPalette = new Set([
  'khopesh', 'tidelance', 'sunscale', 'tideguard',
  'tower', 'scutum', 'round', 'mail', 'linothorax', 'bonemail', 'hide', 'cloak', 'gambeson',
  'shroud', 'vestment', 'rimerobe', 'habit', 'robes', 'pelt'
]);

export function ItemArt({ itemKey, large = false }: { itemKey: string; large?: boolean }) {
  const it = item(itemKey);
  let filter: string | undefined;
  let src = itemImage(itemKey);
  if (it?.kind === 'weapon' || it?.kind === 'shield' || it?.kind === 'armor' || it?.kind === 'head') {
    src = itemImage(`${it.type}@${it.tier}`);
    if (!src) {
      src = itemImage(`${it.type}@1`) ?? itemImage(it.type);
      if (it.kind !== 'head' && !arenaPalette.has(it.type) && it.tier !== (rewardMetal[it.type] ?? 1)) filter = tierFinish[it.tier];
    }
  } else if (it?.kind === 'scrap') {
    src ??= illustration(`ore-${it.tier}`);
  } else if (it?.kind === 'charm') {
    src ??= itemImage(`charm.${it.stat}`);
  }
  const rarity = rarityOf(itemKey);
  return <span className={`item-art${large ? ' item-art-large' : ''}${rarity ? ` rarity-${rarity}` : ''}`} aria-hidden="true">
    {src ? <img src={src} alt="" style={filter ? { filter } : undefined} draggable={false} loading={large ? 'eager' : 'lazy'} width={384} height={384} />
      : <Icon name={glyph[itemKey === 'essence' ? itemKey : it?.kind ?? itemKey] ?? 'pack'} size={large ? 70 : 26} />}
  </span>;
}

export function ItemLink({ source, itemKey, detail, href = itemHref(source, itemKey), onClick, onPointerDown }: {
  source: ItemSource; itemKey: string; detail?: React.ReactNode; onClick?: MouseEventHandler<HTMLAnchorElement>;
  onPointerDown?: PointerEventHandler<HTMLAnchorElement>; href?: string;
}) {
  return <a className={`item-link${onPointerDown ? ' item-draggable' : ''}`} href={href}
    draggable={false} onClick={onClick} onPointerDown={onPointerDown}>
    <ItemArt itemKey={itemKey} />
    <span className="item-copy"><strong>{itemLabel(itemKey)}</strong>{detail && <small>{detail}</small>}</span>
  </a>;
}

function huntComparison(shade: Shade) {
  const enemy = enemyById(shade.hunt ?? '') ?? enemies.find(e => e.zone === locationOf(shade))!;
  const foe = enemyCombatant(enemy);
  const estimate = (s: Shade) => shadeHunt({ ...s, kills: Math.max(s.kills, QUICK_KILLS) }, enemy, foe);
  const current = estimate(shade);
  return { enemy, current, compare(key: string, inPack: boolean, as?: 'reserve') {
    const trial = { ...shade, equip: { ...shade.equip }, pack: { ...shade.pack } };
    if (!inPack) trial.pack[key] = (trial.pack[key] ?? 0) + 1;
    const reason = equip(trial, key, as);
    if (reason) return { reason, next: null, stowsShield: false };
    return { reason: null, next: estimate(trial), stowsShield: !!shade.equip.shield && !trial.equip.shield };
  } };
}

/** Percent change in kills per hour on the current hunt if this item were put on, or null when it has no slot, is worn already or is unsafe. */
export function killsGain(shade: Shade, keys: string[]): Record<string, number | null> {
  const comparison = huntComparison(shade);
  const out: Record<string, number | null> = {};
  for (const key of keys) {
    const slot = slotOf(key);
    if (!slot || shade.equip[slot] === key) { out[key] = null; continue; }
    const { next } = comparison.compare(key, false);
    out[key] = !next || next.dangerous ? null : comparison.current.dangerous ? 100 : Math.round((next.killsPerHour / comparison.current.killsPerHour - 1) * 100);
  }
  return out;
}

export function suggestions(shade: Shade, keys: string[], source: ItemSource) {
  const comparison = huntComparison(shade);
  const stock = stockFor(shade);
  const offers = keys.flatMap(key => {
    const slot = slotOf(key);
    if (!slot || shade.equip[slot] === key) return [];
    if (source === 'sutler' && ((stock[key] ?? 0) <= 0 || shade.purse < value(key) || !fits(shade.pack, key) || shade.pack[key])) return [];
    const { next } = comparison.compare(key, source === 'pack');
    if (!next || next.dangerous) return [];
    const gain = comparison.current.dangerous ? 100 : Math.round((next.killsPerHour / comparison.current.killsPerHour - 1) * 100);
    return gain > 0 ? [{ key, gain, rate: next.killsPerHour }] : [];
  }).sort((a, b) => b.rate - a.rate || value(a.key) - value(b.key));
  // Show alternatives across slots instead of multiple versions of the same swap.
  return { enemy: comparison.enemy.name, offers: offers.filter(({ key }, i) =>
    offers.findIndex(other => slotOf(other.key) === slotOf(key)) === i).slice(0, 3), unsafe: comparison.current.dangerous };
}

export function ItemPage({ itemKey, source, game, say, backHref = `#grind/${source}`, backLabel = source === 'pack' ? 'Pack' : 'Sutler' }: {
  itemKey: string; source: ItemSource; game: Game; say: Say; backHref?: string; backLabel?: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [itemKey]);
  const { shade } = game;
  const back = <a href={backHref} className="back">← {backLabel}</a>;
  const it = item(itemKey), lethe = itemKey === LETHE;
  if (!it && !lethe) return <section className="card">{back}<h2 ref={heading} tabIndex={-1}>Item unavailable</h2></section>;
  const slot = slotOf(itemKey);
  const worn = slot ? shade.equip[slot] : null;
  const count = shade.pack[itemKey] ?? 0;
  const locked = isLocked(shade, itemKey);
  const owned = count > 0 || Object.values(shade.equip).includes(itemKey);
  const extra = spareCopies(shade, itemKey);
  // The forged copies this page speaks of: those in the Pack, or the one worn when the Pack has none.
  const forged = source !== 'pack' ? 0 : count ? forgedInPack(shade, itemKey) : shade.forged?.[itemKey] ?? 0;
  const sellValue = forged && !count ? forgedPrice(itemKey) : packPrice(shade, itemKey, 1);
  const requirementInfo = requirement(itemKey);
  const merchant = sutlers[locationOf(shade)];
  const soldHere = merchant.items.includes(itemKey);
  const stock = stockFor(shade)[itemKey] ?? 0;
  const price = lethe ? lethePrice(shade.level) : value(itemKey);
  const canBuy = soldHere && stock > 0 && shade.purse >= price && fits(shade.pack, itemKey);
  const comparison = huntComparison(shade);
  const preview = slot && worn !== itemKey ? comparison.compare(itemKey, count > 0) : null;
  const asReserve = slot === 'weapon' && shade.equip.reserve !== itemKey ? comparison.compare(itemKey, count > 0, 'reserve') : null;
  const rate = (info: typeof comparison.current) => info.dangerous ? 'Too dangerous' : `${fmt(Math.round(info.killsPerHour))} kills/hr`;
  return <section className="card item-page">
    {back}
    <div className="item-page-layout">
      <ItemArt itemKey={itemKey} large />
      <div className="item-page-info">
        {rarityOf(itemKey) && <p className={`item-rarity rarity-${rarityOf(itemKey)}`}>{rarityNames[rarityOf(itemKey)!]}{uniqueOf(itemKey) ? ' unique' : ''}</p>}
        <p className="item-kicker">{lethe ? 'Consumable' : it?.kind === 'scrap' ? 'Smithing material' : it?.kind === 'supply' ? 'Supplies' : it?.kind === 'shield' ? 'Offhand' : it?.kind}</p>
        <h2 ref={heading} tabIndex={-1}>{itemLabel(itemKey)}</h2>
        <p>{lethe ? 'Refunds your spent stat points and returns every trained stat to 1.' : describe(itemKey)}</p>
        {signatureOf(itemKey) && <p className="item-signature"><strong>{signatureOf(itemKey)!.sim.name}.</strong> {signatureOf(itemKey)!.summary}</p>}
        {uniqueOf(itemKey) && <p className="item-lore">“{uniqueOf(itemKey)!.lore}”</p>}
        {uniqueOf(itemKey) && <p className="muted">{uniqueSource(uniqueOf(itemKey)!)}</p>}
        {requirementInfo && <p className={shade.stats[requirementInfo.stat] < requirementInfo.minimum ? 'warn' : 'muted'}>Requires {requirementInfo.label} to equip</p>}
        {worn === itemKey && <p className="gold">Equipped</p>}
        {slot === 'weapon' && shade.equip.reserve === itemKey && <p className="gold">Carried as your secondary</p>}
        {count > 0 && <p className="muted">{count} in Pack</p>}
        {soldHere && <p className="muted">{stock} in stock at {merchant.name} · {fmt(price)} obols</p>}
        {source === 'sutler' && it && !soldHere && <p className="muted">{merchant.name} does not carry this item.</p>}
        {it && (socketed(itemKey) ? <p className="muted">Cannot be sold. Rare and kept for good.</p> : <p className="muted">{sellValue ? `Sell value ${fmt(sellValue)} obols` : 'Worth under 1 obol each: sell a stack.'}</p>)}
        {forged > 0 && <p className="muted">{forged < count && `${forged} of ${count} forged, sold first. `}Forged gear is for wearing: it sells for little more than its scrap.</p>}
        {locked && <p className="gold">Locked: it can’t be sold or salvaged.</p>}
        {lethe && <p className="muted">Price rises with your level · {fmt(price)} obols</p>}
        <div className="item-actions">
          {source === 'pack' && count > 0 && slot && <button className="primary" disabled={!!preview?.reason} onClick={() => say(game.act(s => equip(s, itemKey)))}>Equip</button>}
          {source === 'pack' && count > 0 && asReserve && <button disabled={!!asReserve.reason} onClick={() => say(game.act(s => equip(s, itemKey, 'reserve')))}>As secondary</button>}
          {source === 'pack' && owned && <button aria-pressed={locked} onClick={() => say(game.act(s => setLock(s, itemKey, !locked)))}>{locked ? 'Unlock' : 'Lock'}</button>}
          {source === 'pack' && count > 0 && !socketed(itemKey) && !locked && <div className="sell-actions">
            <button disabled={!packPrice(shade, itemKey, 1)} onClick={() => trade(game, say, { [itemKey]: 1 })}>Sell one · {fmt(packPrice(shade, itemKey, 1))}</button>
            {extra > 0 && <button disabled={!packPrice(shade, itemKey, extra)} onClick={() => trade(game, say, { [itemKey]: extra })}>Sell spares · {fmt(packPrice(shade, itemKey, extra))}</button>}
          </div>}
          {source === 'sutler' && soldHere && <button className="primary" disabled={!canBuy} onClick={() =>
            say(game.act((s, now) => buy(s, itemKey, now)) ?? `Bought ${itemLabel(itemKey)}. Equip it from your Pack.`)}>Buy · {fmt(price)}</button>}
          {source === 'sutler' && lethe && <button className="primary" disabled={shade.purse < price} onClick={() => {
            if (confirm(`Forget every stat point for ${fmt(price)} obols?`)) say(game.act(drinkLethe) ?? 'Your mind is clear. Spend your points on the Shade tab.');
          }}>Drink · {fmt(price)}</button>}
        </div>
      </div>
    </div>
    {signatureOf(itemKey) && <SignatureClip itemKey={itemKey} shade={shade} />}
    {preview && <div className="item-comparison">
      <h3>Compare with your loadout</h3>
      {worn ? <ItemLink source={source} itemKey={worn} detail={describe(worn)} /> : <p className="muted">Your {slot} slot is empty.</p>}
      {preview.reason && <p className="warn">{preview.reason}</p>}
      {preview.next && <p><strong>{comparison.enemy.name}</strong> · {rate(comparison.current)} → <strong className="gold">{rate(preview.next)}</strong></p>}
      {preview.stowsShield && <p className="warn">Equipping this weapon puts your offhand item back in the Pack.</p>}
      {asReserve?.next && <p>As your secondary · {rate(comparison.current)} → <strong className="gold">{rate(asReserve.next)}</strong>{asReserve.next.swapped ? ' (drawn for this hunt)' : ' (stays on your back here)'}</p>}
      {asReserve?.reason && <p className="muted">As your secondary: {asReserve.reason}</p>}
    </div>}
  </section>;
}

/** The unique's signature at work in a looping arena clip, worn by a shade in the player's looks. */
function SignatureClip({ itemKey, shade }: { itemKey: string; shade: Shade }) {
  // Every metal, reinforcement and enchantment of a unique shows the clip of the key it drops as.
  const key = uniques.find(u => u.key.split('@')[0] === itemKey.split('@')[0])?.key ?? itemKey;
  const sig = signatureOf(key)!, appearance = shade.appearance ?? defaultAppearance;
  return <div className="item-signature-clip">
    <h3>{sig.sim.name}</h3>
    <ArenaClip clipKey={`signature:${key}`} find={sim => findSignatureDemo(sim, key)} slots={() => signatureSlots(key, appearance, shade.name)}
      appearanceKey={JSON.stringify(appearance) + shade.name} label={`A looping arena clip of ${sig.sim.name}`} />
    <p className="muted">Against the {signatureFoe(key)}. Signatures work in watched bouts, the Gloam and hunts.</p>
  </div>;
}
