// Side quests with skill requirements (rules/errands.ts).
import { completeErrand, errandDone, errandReady, errands, skillNames, skillOf, type SkillId } from '../rules/errands.ts';
import type { Game } from '../state/store.ts';
import { Icon } from './icons.tsx';
import { ItemLink } from './ItemView.tsx';

export function Quests({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const done = errands.filter(e => errandDone(shade, e.id));
  return <section className="stack">
    <p className="muted">{done.length} of {errands.length} complete. The ferry keeper's story, The Last Crossing, is on Hunt.</p>
    {errands.filter(e => !errandDone(shade, e.id)).map(errand => {
      const ready = errandReady(shade, errand);
      return <article className="card errand" key={errand.id}>
        <h2><Icon name="scroll" /> {errand.title}</h2>
        <p>{errand.text}</p>
        <ul className="needs" aria-label="Requirements">
          {(Object.keys(errand.needs) as SkillId[]).map(skill => {
            const met = skillOf(shade, skill) >= errand.needs[skill]!;
            return <li key={skill} className={met ? 'met' : undefined}>{met ? '✓ ' : ''}{skillNames[skill]} {errand.needs[skill]} <small>(you {skillOf(shade, skill)})</small></li>;
          })}
        </ul>
        <ul className="trade-list">{Object.entries(errand.deliver).map(([key, qty]) => <li key={key}>
          <ItemLink source="pack" itemKey={key} detail={<span className={(shade.pack[key] ?? 0) >= qty ? 'gold' : undefined}>Deliver {shade.pack[key] ?? 0} / {qty}</span>} />
        </li>)}</ul>
        <p className="quest-reward"><Icon name="coin" size={18} /> {errand.obols} obols{errand.unlocks ? ` · unlocks ${errand.unlocks}` : ''}</p>
        {errand.weapon && <ItemLink source="pack" itemKey={errand.weapon} detail="Reward, and a new Workshop recipe" />}
        <button className="primary" disabled={!ready} onClick={() => say(game.act((s, t) => completeErrand(s, errand.id, t)) ?? `${errand.title} complete.`)}>
          Turn in{ready && <em className="badge" aria-hidden="true">!</em>}
        </button>
      </article>;
    })}
    {done.length > 0 && <details className="card">
      <summary>Completed quests ({done.length})</summary>
      <ul>{done.map(e => <li key={e.id}><strong>{e.title}.</strong> {e.done}</li>)}</ul>
    </details>}
  </section>;
}
