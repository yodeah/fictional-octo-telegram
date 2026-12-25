import { useMemo } from 'react';
import { nextGear, nextHunt, nextQuest } from '../rules/next.ts';
import { beginHunt, journey } from '../application/hunt.ts';
import { wear } from '../application/pack.ts';
import { itemName, statNames } from '../rules/gear.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';
import { perform } from './perform.ts';

type Go = (tab: 'shade' | 'pack' | 'quests' | 'sutler') => void;

export function NextSteps({ game, say, go }: { game: Game; say: (m: string | null) => void; go: Go }) {
  const { shade } = game;
  const here = locationOf(shade);
  // The game ticks four times a second; the weapon step only changes with gear, Pack, stats, hunt or kit.
  const gearKey = JSON.stringify([shade.equip, shade.pack, shade.stats, shade.level, shade.hunt, shade.task?.enemy, shade.rations, shade.fed, shade.book]);
  const gear = useMemo(() => nextGear(shade), [gearKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const hunt = nextHunt(shade), quest = nextQuest(shade);
  const ashore = (shade.shore ?? 0) > game.now;
  if (!hunt && !gear && !quest) return null;
  // Put the step's card under the sticky bar and focus its heading. The whole card, so the objective
  // and its button show on wide screens too, where the heading sits at the foot of the painting.
  const show = (title: string) => {
    const card = document.querySelector(`[data-quest-step="${title}"]`);
    card?.querySelector('h2')?.focus({ preventScroll: true });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    card?.scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' });
  };
  const away = (zone: typeof here) => <button onClick={() => perform(game, say, journey(zone))}>Travel</button>;
  return <section className="card next-steps" aria-labelledby="next-title">
    <h2 id="next-title">What next</h2>
    <ul>
      {hunt && <li>
        {hunt.kind === 'better' ? <>
          <div><strong>Hunt {hunt.enemy.name}</strong>
            <small>{fmt(hunt.xpPerHour)} XP/h{hunt.enemy.zone !== here && ` in the ${locationInfo(hunt.enemy.zone)!.name}`}</small></div>
          {hunt.enemy.zone !== here ? away(hunt.enemy.zone)
            : <button disabled={ashore} onClick={() => perform(game, say, beginHunt(hunt.enemy))}>Hunt</button>}
        </> : <div><strong>Work toward {hunt.enemy.name}</strong>
          <small>A kill would take {Math.round(hunt.hurtShare * 100)}% of your life. Better stats and gear bring it down.</small></div>}
      </li>}
      {gear && <li>
        {gear.kind === 'equip' ? <>
          <div><strong>Arm yourself</strong><small>A weapon is waiting in your Pack.</small></div>
          <button onClick={() => go('pack')}>Pack</button>
        </> : gear.kind === 'wear' ? <>
          <div><strong>{itemName(gear.key)}</strong>
            <small>In your Pack · {gear.madeSafe ? 'makes this hunt safe'
              : gear.gain === undefined ? 'a better metal' : `+${Math.round(gear.gain * 100)}% kills an hour`}</small></div>
          <button onClick={() => perform(game, say, wear(gear.key))}>Equip</button>
        </> : gear.kind === 'wield' ? <>
          <div><strong>{gear.name} weapon</strong>
            <small>You can wield one. {gear.tier <= 3 ? 'Forge it or buy it from a sutler.' : 'Forge it in the Workshop.'}</small></div>
          <button onClick={() => go('pack')}>Pack</button>
        </> : <>
          <div><strong>{gear.name} weapons</strong><small>Need {statNames[gear.stat]} {gear.need}. You have {gear.have}.</small></div>
          <button onClick={() => go('shade')}>Shade</button>
        </>}
      </li>}
      {quest && <li className={quest.ready ? 'ready' : undefined}>
        <div><strong>{quest.title}</strong><small>{quest.text}</small></div>
        {quest.at === 'quests' ? <button onClick={() => go('quests')}>Quests</button>
          : quest.at !== here ? away(quest.at)
            : <button onClick={() => show(quest.title)}>Show</button>}
      </li>}
    </ul>
  </section>;
}
