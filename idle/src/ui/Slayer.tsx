// The Gaoler: Slayer tasks and the wares bought with Slayer points (rules/slayer.ts).
import { beginHunt } from '../application/hunt.ts';
import { dropTask, newTask, passTask, slayerPurchase } from '../application/slayer.ts';
import { enemies, enemyById } from '../rules/enemies.ts';
import { shadeHunt } from '../rules/farm.ts';
import { locationInfo, locationOf } from '../rules/locations.ts';
import { itemName } from '../rules/gear.ts';
import { MAX_SLAYER, nextSlayerXp, SKIP_COST, slayerLevel, slayerWares, slayerXpPerKill, taskEssence, taskPoints } from '../rules/slayer.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';
import { perform } from './perform.ts';
import { skillOpen } from '../rules/skillUnlocks.ts';
import { SkillHeading } from './SkillCard.tsx';
import { ItemLink } from './ItemView.tsx';
import { EnemyPortrait } from './HuntScene.tsx';

export function Slayer({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade, now } = game;
  const level = slayerLevel(shade.slayerXp);
  const task = shade.task;
  const target = task ? enemyById(task.enemy) : undefined;
  const localTarget = target?.zone === locationOf(shade);
  const odds = target ? shadeHunt(shade, target) : null;
  const points = shade.slayerPoints ?? 0, streak = shade.streak ?? 0;
  if (!skillOpen(shade, 'slayer')) return <div className="card section-intro">
    <h2>Slayer</h2>
    <p>Complete <a href="#grind/quests">The Gaoler’s Summons</a> to take Slayer tasks.</p>
  </div>;
  return <section className="stack">
    <div className="card">
      <SkillHeading skill="slayer"> · {level}</SkillHeading>
      <p className="muted">{level >= MAX_SLAYER ? 'Master' : `${fmt(shade.slayerXp ?? 0)} / ${fmt(nextSlayerXp(level))} XP`} · <b className="gold">{points} points</b> · streak {streak}</p>
      {!task ? <>
        <p>The Gaoler names an enemy in your current location and a number. Only kills on your task earn Slayer XP. Finish it for points and soul essence; every fifth task in a row pays triple points.</p>
        <button className="primary" data-tutor="task" onClick={() => perform(game, say, newTask)}>Take a task</button>
      </> : target && odds && <>
        <div className="skill-heading"><EnemyPortrait enemy={target} still /><h3>{task.total} × {target.name} <span className="lvl">Lv {target.level}</span></h3></div>
        <div className="cart-meter" aria-label={`Task ${task.total - task.left} of ${task.total}`}><i style={{ width: `${(task.total - task.left) / task.total * 100}%` }} /></div>
        <p><b>{task.left}</b> to go · {slayerXpPerKill(target)} Slayer XP a kill · pays {taskPoints(target, streak + 1)} points and {taskEssence(target)} essence</p>
        {odds.dangerous && !odds.risky && <p className="warn">Too dangerous for you now. Eat better food, upgrade, or give the task up.</p>}
        <div className="item-actions">
          {localTarget ? <button className="primary" data-tutor="task-hunt" disabled={shade.hunt === target.id || (shade.shore ?? 0) > now || (odds.dangerous && !odds.risky)}
            onClick={() => perform(game, say, beginHunt(target), () => `Hunting ${target.name}.`)}>
            {shade.hunt === target.id ? 'Hunting' : odds.risky ? 'Risk it' : 'Hunt it'}
          </button> : <a data-tutor="task-travel" href="#grind/hunt">Travel to the {locationInfo(target.zone)?.name} via Hunt →</a>}
          <button disabled={points < SKIP_COST} onClick={() => perform(game, say, passTask)}>Skip · {SKIP_COST} points</button>
          <button onClick={() => { if (confirm('Give up the task? Your streak resets to 0.')) perform(game, say, dropTask); }}>Give up</button>
        </div>
      </>}
    </div>
    <div className="card">
      <h2>The Gaoler's wares</h2>
      <ul className="trade-list">{slayerWares.map(ware => <li key={ware.key}>
        <ItemLink source="pack" itemKey={ware.key} detail={<>
          {ware.blurb} <span className={level < ware.level ? 'warn' : undefined}>Slayer {ware.level}</span> · {ware.points} points
        </>} />
        <button disabled={level < ware.level || points < ware.points}
          onClick={() => perform(game, say, slayerPurchase(ware.key), () => `Bought ${ware.qty > 1 ? `${ware.qty} × ` : ''}${itemName(ware.key)}.`)}>Buy</button>
      </li>)}</ul>
    </div>
    <div className="card">
      <h2>Slayer enemies</h2>
      <p className="muted">These only yield to a trained slayer. They pay 15% more XP and can drop soul essence.</p>
      <ul>{enemies.filter(e => e.slayer).map(e => <li key={e.id} className={level < e.slayer! ? 'muted' : undefined}>
        <strong>{e.name}</strong> · Lv {e.level} · Slayer {e.slayer}
      </li>)}</ul>
    </div>
  </section>;
}
