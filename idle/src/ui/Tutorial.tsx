// The optional tutorial: a small bar at the bottom that names the next action, flashes the button
// that does it and ticks the step off once the action is complete.
import { useEffect, useState } from 'react';
import { enemyById } from '../rules/enemies.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import { combatLevel } from '../rules/combat.ts';
import { FIRST_WEAPON, phase, shadeHunt } from '../rules/farm.ts';
import { item, itemName } from '../rules/gear.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { nextMealNote } from '../rules/supplies.ts';
import type { Shade } from '../rules/shade.ts';
import { METAL_COST } from '../rules/trades.ts';
import { lessons } from './Encyclopedia.tsx';
import { duration } from './format.ts';
import type { Tab } from './Grind.tsx';
import type { WorkshopStation } from './workshopRoutes.ts';

/** The current action of a lesson: what to do, which data-tutor element to flash, and whether it's done. */
interface Step {
  hint: string; target?: string; done?: boolean; tab?: Tab; station?: WorkshopStation;
  /** Away from its screen, the hint stays and this names the link there, in place of "Take me there". */
  link?: string;
  /** Nothing to tap: the hint shows on whatever screen the player is on. */
  stay?: boolean;
  /** How far along the wait is, from 0 to 1. */
  progress?: { value: number; label: string };
}
type Guide = (s: Shade, start: Shade, now: number, watchedFreePit: boolean) => Step;

const owns = (s: Shade, kind: string) => Object.keys(s.pack).some(k => s.pack[k]! > 0 && item(k)?.kind === kind);

/** A new shade has no sword until its first kill, which always drops one. */
function firstKill(s: Shade, now: number): Step {
  const sword = itemName(FIRST_WEAPON), enemy = s.hunt ? enemyById(s.hunt) : undefined;
  if (enemy) {
    const info = shadeHunt(s, enemy), cycle = phase(info, s.carry);
    const progress = { value: cycle.progress, label: `${cycle.label} · ${duration(Math.ceil(info.cycle - s.carry))}` };
    // A fall wins no kill, so a new shade that dared a harder enemy is sent back.
    return info.risky
      ? { hint: `You could fall before your first kill, which drops a ${sword}. Hunt the Restless Shade instead.`, target: 'hunt', tab: 'hunt', link: 'Back to Hunt', progress }
      : { hint: `Your first ${enemy.name} kill drops a ${sword}. It lands when the bar fills.`, stay: true, progress };
  }
  const ashore = ((s.shore ?? 0) - now) / 1000;
  return ashore > 0
    ? { hint: `Washed up for ${duration(Math.ceil(ashore))}. Then hunt the Restless Shade: your first kill drops a ${sword}.`, stay: true }
    : { hint: `Your first Restless Shade kill drops a ${sword}. Tap Hunt beside it.`, target: 'hunt', tab: 'hunt', link: 'Back to Hunt' };
}

/** One guide per entry in `lessons`, in the same order. */
const guides: Guide[] = [
  s => s.hunt ? { hint: 'Your shade is hunting. Kills, loot and rests repeat on their own, even while the app is closed.', done: true }
    : { hint: 'Tap Hunt beside an enemy you can fight.', target: 'hunt' },
  (s, start) => s.unspent < start.unspent || !start.unspent ? { hint: start.unspent ? 'Point spent. Each level brings more.' : 'No points to spend yet. Each level brings more.', done: true }
    : { hint: 'Tap +1 beside a stat. Strength powers a sword.', target: 'stat' },
  (s, _start, now) => {
    if (s.equip.weapon) return { hint: 'A weapon in hand. Later, reinforce it in the Workshop.', done: true };
    if (s.equip.reserve) return { hint: 'Your weapon is on your back. Tap Swap to hold it.', target: 'swap' };
    if (owns(s, 'weapon')) return { hint: 'Tap Equip on your new weapon in the Pack.', target: 'equip' };
    if (s.apprenticeship && !s.kills) return firstKill(s, now);
    // The sword is gone: mine and forge a new one.
    if (!skillOpen(s, 'mining')) return s.kills >= 3
      ? { hint: 'Claim Sound the landing to open the mines.', target: 'crossing', tab: 'hunt' }
      : { hint: s.hunt ? `Clear the landing: ${s.kills} / 3 kills.` : 'Start a hunt to clear the landing.', target: s.hunt ? 'crossing-card' : 'hunt', tab: 'hunt' };
    if (!skillOpen(s, 'smithing') && (s.miningXp ?? 0) >= 20) return { hint: 'Claim The Anvil’s Due to learn Smithing.', target: 'learn-smithing', tab: 'quests' };
    if (skillOpen(s, 'smithing') && (s.pack['scrap.1'] ?? 0) >= METAL_COST) return { hint: 'Pick Bronze and a weapon pattern, then tap Start forging.', target: 'forge', tab: 'workshop', station: 'smithing' };
    if (s.forge?.length) return { hint: 'The anvil is working. The piece lands in your Pack when its time is up.', tab: 'workshop', station: 'smithing' };
    if (s.mine) return { hint: 'Mining is running. Bronze goes into your Pack automatically.', tab: 'workshop', station: 'mining' };
    return { hint: 'Tap Mine Verdigris vein to start mining.', target: 'mine', tab: 'workshop', station: 'mining' };
  },
  (s, start) => s.purse < start.purse ? { hint: 'Bought. Equip it from your Pack.', done: true }
    : { hint: 'Open a stock item to compare it with your gear. Buy one you can wear and afford, or tap Skip.', target: 'buy' },
  (s, start) => {
    const chapter = s.crossingChapter ?? 0, from = start.crossingChapter ?? 0;
    if (chapter < 3 && locationOf(s) !== 'temple') return { hint: 'Return to the Drowned Temple to continue The Last Crossing.' };
    if (chapter > from || chapter >= 3) return { hint: chapter >= 3 ? 'The crossing is complete.' : 'Chapter claimed. The next one waits on Hunt.', done: true };
    if (chapter === 0) return s.kills >= 3 ? { hint: 'Three kills. Tap Claim reward.', target: 'crossing' }
      : { hint: s.hunt ? `Let your hunt run: ${s.kills} / 3 kills.` : 'Start a hunt first: tap Hunt on the Restless Shade.', target: s.hunt ? 'crossing-card' : 'hunt' };
    if (chapter === 1) return (s.pack['buckler@1'] ?? 0) > 0 ? { hint: 'Tap Deliver buckler.', target: 'crossing' }
      : { hint: skillOpen(s, 'smithing') ? 'Forge a bronze buckler: tap Open Workshop.' : 'Tap Open Workshop and mine bronze, then claim The Anvil’s Due in Quests.', target: 'crossing' };
    return s.crossingWon ? { hint: 'The toll is paid. Tap Claim reward for the Ferry Bell.', target: 'crossing' }
      : { hint: 'Tap Challenge the Tollkeeper and watch the duel.', target: 'crossing' };
  },
  (s, start) => {
    if (!skillOpen(s, 'fishing')) return (s.smithingXp ?? 0) >= 20
      ? { hint: 'Claim A Line in the Black to learn Fishing.', target: 'learn-fishing', tab: 'quests' }
      : { hint: 'Forge a bronze item first. You can return to this lesson later.', tab: 'workshop', station: 'smithing' };
    if (!skillOpen(s, 'cooking') && (s.fishingXp ?? 0) >= 5) return { hint: 'Claim The Ashen Hearth to learn Cooking.', target: 'learn-cooking', tab: 'quests' };
    if (s.rations || s.fed) return { hint: nextMealNote(s), done: true };
    if (Object.keys(s.pack).some(k => k.startsWith('food.'))) return { hint: 'Choose your cooked fish under Next meal.', target: 'rations', station: 'cooking' };
    if ((s.pack['fish.1'] ?? 0) > 0) return { hint: 'Tap Cook all.', target: 'cook', station: 'cooking' };
    if (s.creel) return { hint: 'Fishing is running. Your catch goes into your Pack automatically.' };
    return (s.cookingXp ?? 0) > (start.cookingXp ?? 0) ? { hint: 'It all burned. Fish again, or tap Skip.', target: 'fish' } : { hint: 'Tap Fish Ash minnow.', target: 'fish' };
  },
  s => !skillOpen(s, 'slayer') ? ((s.crossingChapter ?? 0) >= 2
    ? { hint: 'Claim The Gaoler’s Summons to learn Slayer.', target: 'learn-slayer', tab: 'quests' }
    : { hint: 'Deliver the ferry keeper’s buckler first, or return to this lesson later.', tab: 'hunt' })
    : !s.task ? (s.slayerXp ? { hint: 'Task done. Take another when you like.', done: true } : { hint: 'Tap Take a task.', target: 'task' })
    : s.hunt === s.task.enemy ? { hint: 'Hunting your task. Each kill counts.', done: true }
      : enemyById(s.task.enemy)?.zone !== locationOf(s)
        ? { hint: `Travel to the ${locationInfo(enemyById(s.task.enemy)?.zone ?? '')?.name} to hunt your quarry.`, target: 'task-travel' }
        : { hint: 'Tap Hunt it. If it is too dangerous, tap Skip here and come back stronger.', target: 'task-hunt' },
  (s, _start, _now, watchedFreePit) => {
    if (s.pit?.bouts) return { hint: 'Wager settled. Check the result in your journal.', done: true };
    if (watchedFreePit) return { hint: 'Bout watched. Tap Next to continue.', done: true };
    return { hint: 'Tap Watch without a stake for a free bout, or pick a side and stake.', target: 'pit' };
  },
  s => combatLevel(s.stats) < 10 ? { hint: 'PK opens at combat level 10. Come back later.', done: true }
    : { hint: 'Bank your purse, then tap Attack on a rival.', target: 'attack' },
  () => ({ hint: 'Tap a rival’s name to inspect their gear.', target: 'rival' })
];

/** Adds the flashing class to the first enabled element with this data-tutor name, and keeps it there. */
function useFlash(target: string | undefined) {
  useEffect(() => {
    if (!target) return;
    // Scrolls once each time a target is asked for, including one asked for before.
    let el: Element | null = null, scrolled = false;
    const find = () => {
      const next = [...document.querySelectorAll(`[data-tutor="${target}"]:not(:disabled)`)].find(node => node.getClientRects().length) ?? null;
      if (next !== el) { el?.classList.remove('tutor-flash'); el = next; }
      el?.classList.add('tutor-flash');
      if (el && !scrolled) { scrolled = true; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    };
    find();
    const id = setInterval(find, 400);
    return () => { clearInterval(id); el?.classList.remove('tutor-flash'); };
  }, [target]);
}

export function TutorialBar({ index, shade, now, tab, station, watchedFreePit, onTab, go }: {
  index: number; shade: Shade; now: number; tab: Tab; station?: WorkshopStation | undefined; watchedFreePit: boolean;
  onTab: (t: Tab, station?: WorkshopStation) => void; go: (i: number | null) => void;
}) {
  const lesson = lessons[index]!;
  const [start, setStart] = useState(() => structuredClone(shade));
  const [open, setOpen] = useState(false);
  useEffect(() => { setStart(structuredClone(shade)); setOpen(false); }, [index]);
  const step = guides[index]!(shade, start, now, watchedFreePit);
  const destination = step.tab ?? lesson.tab;
  const nextStation = destination === 'workshop' ? step.station ?? lesson.station : undefined;
  const away = !step.stay && (tab !== destination || !!nextStation && station !== nextStation);
  useFlash(step.done ? 'tutor-next' : away && tab !== destination ? `tab-${destination}`
    : away ? `station-${nextStation}` : step.target);
  const last = index + 1 === lessons.length;
  return <aside className={`tutor-bar${step.done ? ' done' : ''}`} aria-label="Optional tutorial" aria-live="polite">
    <div className="tutor-head">
      <small>{index + 1}/{lessons.length}</small>
      <button className="tutor-title" onClick={() => setOpen(o => !o)} aria-expanded={open}><strong>{step.done ? '✓ ' : ''}{lesson.title}</strong> <span aria-hidden="true">{open ? '▾' : 'ⓘ'}</span></button>
      <button className="tutor-close" onClick={() => go(null)} aria-label="Leave tutorial">✕</button>
    </div>
    {open && <p className="tutor-more">{lesson.text}</p>}
    <p className="tutor-hint">{away && !step.done ? <>{step.link && `${step.hint} `}<button className="linkish" onClick={() => onTab(destination, nextStation)}>{step.link ?? 'Take me there'} →</button></> : step.hint}</p>
    {step.progress && <div className="tutor-progress">
      <progress value={step.progress.value} aria-label="First kill" />
      {/* Hidden from the live region, which would read out every second of the count. */}
      <small aria-hidden="true">{step.progress.label}</small>
    </div>}
    <div className="tutor-nav">
      <button disabled={index === 0} onClick={() => go(index - 1)}>Back</button>
      <button className="primary" data-tutor="tutor-next" onClick={() => go(last ? null : index + 1)}>{last ? 'Finish' : step.done ? 'Next →' : 'Skip'}{step.done && !last && <em className="badge" aria-hidden="true">!</em>}</button>
    </div>
  </aside>;
}
