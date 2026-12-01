import { nextGear, nextHunt, nextQuest } from '../rules/next.ts';
import { startHunt, travel } from '../rules/farm.ts';
import { statNames } from '../rules/gear.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';

type Go = (tab: 'shade' | 'pack' | 'quests' | 'sutler') => void;

export function NextSteps({ game, say, go }: { game: Game; say: (m: string | null) => void; go: Go }) {
  const { shade } = game;
  const here = locationOf(shade);
  const hunt = nextHunt(shade), gear = nextGear(shade), quest = nextQuest(shade);
  const ashore = (shade.shore ?? 0) > game.now;
  if (!hunt && !gear && !quest) return null;
  const away = (zone: typeof here) => <button onClick={() => say(game.act((s, now) => travel(s, zone, now)))}>Travel</button>;
  return <section className="card next-steps" aria-labelledby="next-title">
    <h2 id="next-title">What next</h2>
    <ul>
      {hunt && <li>
        {hunt.kind === 'better' ? <>
          <div><strong>Hunt {hunt.enemy.name}</strong>
            <small>{fmt(hunt.xpPerHour)} XP/h{hunt.enemy.zone !== here && ` in the ${locationInfo(hunt.enemy.zone)!.name}`}</small></div>
          {hunt.enemy.zone !== here ? away(hunt.enemy.zone)
            : <button disabled={ashore} onClick={() => say(game.act((s, now) => startHunt(s, hunt.enemy, now)))}>Hunt</button>}
        </> : <div><strong>Work toward {hunt.enemy.name}</strong>
          <small>A kill would take {Math.round(hunt.hurtShare * 100)}% of your life. Better stats and gear bring it down.</small></div>}
      </li>}
      {gear && <li>
        {gear.kind === 'equip' ? <>
          <div><strong>Arm yourself</strong><small>A weapon is waiting in your Pack.</small></div>
          <button onClick={() => go('pack')}>Pack</button>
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
            : <button onClick={() => document.querySelector(quest.at === 'temple' ? '.quest-card' : '.ember-chapter')?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>Show</button>}
      </li>}
    </ul>
  </section>;
}
