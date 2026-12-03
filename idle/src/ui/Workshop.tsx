import { useLayoutEffect, useRef, useState } from 'react';
import { gatheringBlocked, stopGathering } from '../rules/gathering.ts';
import { ores } from '../rules/ores.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { armors, enchants, gems, gemIds, type GemId, fishNames, shields, weapons, item, itemName, PLUS_POWER, requirement, tiers, type EnchantId } from '../rules/gear.ts';
import { socketGem } from '../rules/exchange.ts';
import { breakChance, forgeBlocked, MINING_INTERVAL, reinforce, reinforcePlan, skillLevel, startMining } from '../rules/trades.ts';
import { craftMasterwork, masterworkBlocked, masterworks } from '../rules/masterworks.ts';
import { rarityNames, rarityOf } from '../rules/uniques.ts';
import { enchant, ENCHANT_MAGIC, ENCHANT_MIN_TIER, enchantingOpen, enchantPlan } from '../rules/enchant.ts';
import type { Shade } from '../rules/shade.ts';
import type { Game } from '../state/store.ts';
import { ItemLink } from './ItemView.tsx';
import { illustration } from './GuideArt.ts';
import { Forge } from './Forge.tsx';
import { Cooking, Fishing, rankProgress } from './Hearth.tsx';
import { stationLabel, workshopHref, workshopItemHref, workshopStations, type WorkshopStation } from './workshopRoutes.ts';
import panorama from './art/guide/workshop-hall.jpg';
import smithingArt from './art/guide/workshop-smithing.jpg';
import cookingArt from './art/guide/workshop-cooking.jpg';
import miningArt from './art/guide/workshop-mining.jpg';
import fishingArt from './art/guide/workshop-fishing.jpg';
import enchantingArt from './art/guide/workshop-enchanting.jpg';

type Props = { game: Game; say: (m: string | null) => void };

const stationArt: Record<WorkshopStation, string> = {
  smithing: smithingArt,
  mining: miningArt,
  fishing: fishingArt,
  cooking: cookingArt,
  enchanting: enchantingArt
};

const unlocks = {
  mining: 'Sound the landing',
  smithing: 'The Anvil’s Due',
  fishing: 'A Line in the Black',
  cooking: 'The Ashen Hearth',
  enchanting: 'The Lantern Rite'
};

function stationStatus(shade: Shade, station: WorkshopStation) {
  if (station === 'enchanting') return enchantingOpen(shade) && skillOpen(shade, 'smithing') ? 'Unlocked' : null;
  if (!skillOpen(shade, station)) return null;
  if (station === 'mining' && shade.mine) return gatheringBlocked(shade, 'mine')
    ? 'Paused · Pack full' : `Mining ${ores[shade.mine.tier - 1]?.name ?? 'ore'}`;
  if (station === 'fishing' && shade.creel) return gatheringBlocked(shade, 'creel')
    ? 'Paused · Pack full' : `Fishing for ${fishNames[shade.creel.tier]}`;
  if (station === 'smithing' && shade.forge?.length) {
    const o = shade.forge[0];
    return forgeBlocked(shade) ? 'Paused · Pack full'
      : `Forging ${o.made}/${o.qty} ${itemName(`${o.type}@${o.tier}`)}${shade.forge.length > 1 ? ' · 1 queued' : ''}`;
  }
  return `Rank ${skillLevel(shade[`${station}Xp`])}`;
}

export function Workshop({ game, say, station }: Props & { station?: WorkshopStation }) {
  const { shade } = game;
  const heading = useRef<HTMLHeadingElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [station]);

  if (!station) return <section className="stack workshop">
    <header className="workshop-hero">
      <img src={panorama} alt="" width="1440" height="720" />
      <div><h2 ref={heading} tabIndex={-1}>Workshop</h2><p>Forge gear, gather supplies, and prepare rations.</p></div>
    </header>
    <nav className="station-grid" aria-label="Workshop stations">
      {workshopStations.map(id => {
        const status = stationStatus(shade, id);
        return <a className="station-tile" key={id} href={workshopHref(id)} data-station={id} data-tutor={`station-${id}`}>
          <img src={stationArt[id]} alt="" />
          <span className="station-copy">
            <strong>{stationLabel(id)}</strong>
            <small className={status?.startsWith('Paused') ? 'warn' : undefined}>{status ?? `Unlock with ${unlocks[id]}`}</small>
          </span>
          <span className="station-arrow" aria-hidden="true">→</span>
        </a>;
      })}
    </nav>
  </section>;

  const status = stationStatus(shade, station);
  return <section className="stack workshop">
    <a className="station-back" href={workshopHref()}>← Workshop</a>
    <header className="workshop-hero station-hero" data-station={station}>
      <img src={stationArt[station]} alt="" />
      <div><h2 ref={heading} tabIndex={-1}>{stationLabel(station)}</h2><p>{status ?? 'Locked'}</p></div>
    </header>
    {!status ? <div className="card station-controls">
      <p>Complete <a href={station === 'mining' ? '#grind/hunt' : '#grind/quests'}>{unlocks[station]}</a> to unlock {stationLabel(station)}.</p>
    </div> : <>
      {station === 'mining' && <Mining game={game} say={say} />}
      {station === 'smithing' && <Smithing {...{ game, say, chosen, setChosen }} />}
      {station === 'fishing' && <Fishing game={game} say={say} />}
      {station === 'cooking' && <Cooking game={game} say={say} />}
      {station === 'enchanting' && <Enchanting {...{ game, say, chosen, setChosen }} />}
    </>}
  </section>;
}

function Mining({ game, say }: Props) {
  const { shade } = game;
  const mining = skillLevel(shade.miningXp);
  const miningBlocked = gatheringBlocked(shade, 'mine');
  const smithingOpen = skillOpen(shade, 'smithing');
  const seam = shade.mine && ores[shade.mine.tier - 1];

  return <div className="card station-controls">
    <p className="muted">{rankProgress(shade.miningXp)} · One piece goes to your Pack every {MINING_INTERVAL / 1000} seconds, even while away.</p>
    {shade.mine && seam ? <>
      <div className="active-seam"><img src={illustration(`ore-${seam.tier}`)} alt="" width="58" height="58" /><div>
        <strong>Mining {seam.name}</strong>
        <small>{shade.pack[`scrap.${seam.tier}`] ?? 0} × {itemName(`scrap.${seam.tier}`)} in Pack</small>
      </div></div>
      {miningBlocked && <p className="warn">Mining paused. Make room in your Pack to resume.</p>}
      <button onClick={() => say(game.act(s => stopGathering(s, 'mine')))}>Stop mining</button>
    </> : <div className="seam-grid">{ores.slice(0, mining).map(ore =>
      <button className="seam-choice" key={ore.tier} data-tutor={ore.tier === 1 ? 'mine' : undefined}
        onClick={() => say(game.act((s, t) => startMining(s, ore.tier, t)))}>
        <img src={illustration(`ore-${ore.tier}`)} alt="" width="58" height="58" />
        <span><strong>Mine {ore.name}</strong><small>{itemName(`scrap.${ore.tier}`)}</small></span>
      </button>)}</div>}
    <p className="skill-next">{smithingOpen ? <a href={workshopHref('smithing')}>Take your ore to Smithing →</a>
      : (shade.miningXp ?? 0) >= 20 ? <a href="#grind/quests">Claim The Anvil’s Due to learn Smithing →</a>
        : 'Mine four pieces of bronze to finish The Anvil’s Due and learn Smithing.'}</p>
  </div>;
}

type WeaponSelection = { chosen: string | null; setChosen: (key: string) => void };

function weaponsFor(shade: Shade, chosen: string | null) {
  const owned = [...new Set([shade.equip.weapon, shade.equip.reserve, ...Object.keys(shade.pack).filter(k => shade.pack[k] > 0)])]
    .filter((k): k is string => !!k && item(k)?.kind === 'weapon');
  const target = chosen && owned.includes(chosen) ? chosen : owned[0] ?? null;
  return { owned, target };
}

function WeaponPicker({ shade, owned, target, setChosen }: {
  shade: Shade; owned: string[]; target: string; setChosen: WeaponSelection['setChosen'];
}) {
  return <label>Weapon <select value={target} onChange={e => setChosen(e.target.value)}>{owned.map(k =>
    <option key={k} value={k}>{itemName(k)}{k === shade.equip.weapon ? ' (in hand)' : k === shade.equip.reserve ? ' (secondary)' : ''}</option>)}</select></label>;
}

function Smithing({ game, say, chosen, setChosen }: Props & WeaponSelection) {
  const { shade } = game;
  const smithing = skillLevel(shade.smithingXp);
  const { owned, target } = weaponsFor(shade, chosen);
  const plan = target ? reinforcePlan(shade, target) : null;
  const have = plan && typeof plan !== 'string' ? shade.pack[plan.material] ?? 0 : 0;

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

  return <div className="card station-controls">
    <Forge game={game} say={say} />
    {(shade.smithingXp ?? 0) >= 20 && !skillOpen(shade, 'fishing') && <p className="skill-next"><a href="#grind/quests">Claim A Line in the Black to learn Fishing →</a></p>}
    <h3>Reinforce</h3>
    <p className="muted">Fold the weapon's own metal into it for +{Math.round(PLUS_POWER * 100)}% power per level, up to +9. You can safely reach +{smithing}, your Smithing rank. One level past it is a gamble: the blade may shatter and be lost.</p>
    {!target ? <p>Forge or find a weapon first.</p> : <>
      <WeaponPicker {...{ shade, owned, target, setChosen }} />
      {typeof plan === 'string' ? <p>{plan}</p> : plan && <>
        <div className="workshop-item"><ItemLink source="pack" itemKey={plan.result} href={workshopItemHref('smithing', plan.result)} detail={`${have} / ${plan.cost} ${itemName(plan.material)}`} /></div>
        {plan.risky && <p className="risk">Past your rank · {Math.round(breakChance(plan.target) * 100)}% chance to shatter.</p>}
        <button className={plan.risky ? 'danger' : 'primary'} disabled={have < plan.cost} onClick={temper}>{plan.risky ? 'Risk reinforcement' : 'Reinforce weapon'}</button>
      </>}
    </>}
    <Sockets {...{ game, say, chosen, setChosen }} />
    <Masterworks game={game} say={say} />
  </div>;
}

// Named uniques the smith can make from mixed goods: one action each, any number of copies.
function Masterworks({ game, say }: Props) {
  const { shade } = game;
  return <>
    <h3>Masterworks</h3>
    <p className="muted">Named pieces made from hunt, mine and river goods in one go. Each needs the ranks below and is made at once.</p>
    <ul className="trade-list masterworks">{masterworks.map(work => {
      const blocked = masterworkBlocked(shade, work);
      const needs = Object.entries(work.needs).map(([skill, rank]) => `${skill[0].toUpperCase() + skill.slice(1)} ${rank}`).join(', ');
      const goods = Object.entries(work.materials).map(([key, qty]) => `${shade.pack[key] ?? 0}/${qty} ${itemName(key)}`).join(' · ');
      return <li key={work.key}>
        <ItemLink source="pack" itemKey={work.key} href={workshopItemHref('smithing', work.key)}
          detail={`${rarityNames[rarityOf(work.key)!]} · needs ${needs} · ${goods} · ${work.obols.toLocaleString('en-US')} obols`} />
        <button disabled={!!blocked} title={blocked ?? undefined} onClick={() => say(game.act((s, t) => craftMasterwork(s, work.key, t)) ?? `Made ${itemName(work.key)}.`)}>Make</button>
      </li>;
    })}</ul>
  </>;
}

// Gems go into the sockets of the rare weapons that drop on hunts. Setting one is permanent.
function Sockets({ game, say, chosen, setChosen }: Props & WeaponSelection) {
  const { shade } = game;
  const { owned } = weaponsFor(shade, null);
  const socketedOnes = owned.filter(k => { const it = item(k); return it?.kind === 'weapon' && it.sockets > 0; });
  const target = chosen && socketedOnes.includes(chosen) ? chosen : socketedOnes[0] ?? null;
  const it = target ? item(target) : null;
  const open = it?.kind === 'weapon' ? it.sockets - it.gems.length : 0;
  return <>
    <h3>Set gems</h3>
    <p className="muted">Rare weapons drop from hunts with one socket, and very rarely three. A gem set in one is permanent, and a socketed weapon can never be sold. Gems come only from the Grand Exchange.</p>
    {!target ? <p>No socketed weapon yet. Keep hunting.</p> : <>
      <label>Socketed weapon <select value={target} onChange={e => setChosen(e.target.value)}>{socketedOnes.map(k =>
        <option key={k} value={k}>{itemName(k)}{k === shade.equip.weapon ? ' (in hand)' : k === shade.equip.reserve ? ' (secondary)' : ''}</option>)}</select></label>
      <ul className="trade-list">{gemIds.map((g: GemId) => <li key={g}>
        <div><strong>{gems[g].name} · {gems[g].summary}</strong><small>{shade.pack[`gem.${g}`] ?? 0} in Pack</small></div>
        <button disabled={!open || !(shade.pack[`gem.${g}`] > 0)} onClick={() => {
          let next = '';
          const error = game.act((s, t) => { const r = socketGem(s, target, g, t); if (typeof r === 'string') return r; next = r.result; return null; });
          if (!error) setChosen(next);
          say(error ?? `Set a ${gems[g].name} in ${itemName(next)}.`);
        }}>Set</button>
      </li>)}</ul>
      {!open && <p className="muted">Every socket is set.</p>}
    </>}
  </>;
}

function Enchanting({ game, say, chosen, setChosen }: Props & WeaponSelection) {
  const { shade } = game;
  const { owned, target } = weaponsFor(shade, chosen);

  return <div className="card station-controls">
    <p className="muted">Bind one enchantment into a weapon of Grave-steel (tier {ENCHANT_MIN_TIER}) or better. A new one replaces the old. Needs Magic {ENCHANT_MAGIC}.</p>
    {!target ? <p>Forge or find a weapon first.</p> : <>
      <WeaponPicker {...{ shade, owned, target, setChosen }} />
      <ul className="trade-list">{(Object.keys(enchants) as EnchantId[]).map(id => {
        const cost = enchantPlan(shade, target, id);
        const short = typeof cost !== 'string' && ((shade.pack.essence ?? 0) < cost.essence || (shade.pack[cost.material] ?? 0) < cost.scrap || shade.purse < cost.obols);
        return <li key={id}>
          <div><strong>{enchants[id].name} · {enchants[id].summary}</strong>
            <small>{typeof cost === 'string' ? cost : `${cost.essence} soul essence (you ${shade.pack.essence ?? 0}) · ${cost.scrap} × ${itemName(cost.material)} · ${cost.obols} obols`}</small></div>
          <button disabled={typeof cost === 'string' || short} onClick={() => {
            if (typeof cost === 'string') return;
            const error = game.act((s, t) => enchant(s, target, id, t));
            if (!error) setChosen(cost.result);
            say(error ?? `Enchanted ${itemName(cost.result)}.`);
          }}>Enchant</button>
        </li>;
      })}</ul>
    </>}
  </div>;
}
