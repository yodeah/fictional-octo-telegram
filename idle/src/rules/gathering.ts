import { addItem, fits, type Shade } from './shade.ts';
import { FISHING_INTERVAL } from './supplies.ts';
import { MINING_INTERVAL } from './trades.ts';

type Job = 'mine' | 'creel';

const jobs = [
  { id: 'mine', prefix: 'scrap', xp: 'miningXp', interval: MINING_INTERVAL, oldLimit: 40 },
  { id: 'creel', prefix: 'fish', xp: 'fishingXp', interval: FISHING_INTERVAL, oldLimit: 100 }
] as const;

export function stopGathering(shade: Shade, id: Job): string | null {
  const job = shade[id];
  if (job?.nextAt !== undefined && job.pending) return 'Make room in your Pack for your saved haul first.';
  shade[id] = null;
  return null;
}

export function gatheringBlocked(shade: Shade, id: Job): boolean {
  const job = shade[id];
  return !!job && !fits(shade.pack, `${id === 'mine' ? 'scrap' : 'fish'}.${job.tier}`);
}

/** Deposit in time order so the same gather wins the last Pack slot online or offline. */
export function gather(shade: Shade, from: number, to: number, found: Record<string, number>) {
  const active = jobs.flatMap(rule => {
    const saved = shade[rule.id];
    if (!saved) return [];
    const key = `${rule.prefix}.${saved.tier}`;
    // Preserve the accrued cart/creel, including old timed swings. Pay it only once.
    const job = saved.nextAt !== undefined ? saved : {
      tier: saved.tier, started: saved.started, nextAt: Math.max(from, saved.started) + rule.interval,
      pending: Math.min(rule.oldLimit, (saved.struck ?? 0) + Math.max(0, Math.floor((from - saved.started) / rule.interval)))
    };
    shade[rule.id] = job;
    const deposit = () => {
      addItem(shade.pack, key);
      shade[rule.xp] = (shade[rule.xp] ?? 0) + 5 * job.tier;
      found[key] = (found[key] ?? 0) + 1;
    };
    while (job.pending && fits(shade.pack, key)) {
      deposit();
      job.pending--;
    }
    if (job.nextAt <= from) job.nextAt += (1 + Math.floor((from - job.nextAt) / rule.interval)) * rule.interval;
    return [{ job, key, deposit, interval: rule.interval }];
  });
  const [first, second] = active;
  while (first) {
    const next = second && second.job.nextAt < first.job.nextAt ? second : first;
    if (next.job.nextAt > to) break;
    if (fits(shade.pack, next.key)) {
      next.deposit();
      next.job.nextAt += next.interval;
    } else {
      next.job.nextAt += (1 + Math.floor((to - next.job.nextAt) / next.interval)) * next.interval;
    }
  }
}
