// Side quests with skill requirements (rules/errands.ts).
import { learnTrade, turnIn } from '../application/quests.ts';
import { errandDone, errandOffered, errandReady, errands, skillOf } from '../rules/errands.ts';
import { apprenticeships, skillNames, skillOpen, type SkillId } from '../rules/skillUnlocks.ts';
import { illustration, openErrandArt } from './GuideArt.ts';
import type { Game } from '../state/store.ts';
import { Icon } from './icons.tsx';
import { perform } from './perform.ts';
import { ItemLink } from './ItemView.tsx';
import { workshopHref, type WorkshopStation } from './workshopRoutes.ts';

const trainingStation: Partial<Record<SkillId, WorkshopStation>> = { smithing: 'mining', fishing: 'smithing', cooking: 'fishing' };

export function Quests({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade } = game;
  const done = errands.filter(e => errandDone(shade, e.id));
  const training = shade.apprenticeship ? apprenticeships.filter(q => q.offered(shade)) : [];
  const available = training.filter(q => !skillOpen(shade, q.skill));
  const finished = training.filter(q => skillOpen(shade, q.skill));
  const open = errands.filter(e => !errandDone(shade, e.id) && errandOffered(shade, e));
  return <section className="stack">
    <header className="card section-intro">
      <h2>Quest Journal</h2>
      <p>Follow <a href="#grind/hunt">The Last Crossing</a> on Hunt. Trade quests appear here as you learn the skills they require.</p>
    </header>
    {!skillOpen(shade, 'mining') && <article className="card errand">
      <QuestHeading art="landing-active" title="Sound the landing" />
      <p>Defeat three enemies and claim the ferry keeper’s reward on Hunt to unlock Mining.</p>
      <a className="action-link" href="#grind/hunt">Go to Hunt →</a>
    </article>}
    {available.map(q => <article className="card errand" key={q.skill}>
      <QuestHeading art={`learn-${q.skill}`} title={q.title} />
      <p>{q.story}</p>
      <p className="quest-objective">{q.objective}</p>
      <p className="quest-reward">Unlocks {skillNames[q.skill]}</p>
      {q.ready(shade) ?
        <button data-tutor={`learn-${q.skill}`} className="primary" onClick={() =>
          perform(game, say, learnTrade(q.skill), () => `${skillNames[q.skill]} unlocked.`)
        }>Learn {skillNames[q.skill]}</button> :
        <a className="action-link" href={q.skill === 'slayer' ? '#grind/hunt' : workshopHref(trainingStation[q.skill])}>Continue task →</a>}
    </article>)}
    {open.map(errand => {
      const ready = errandReady(shade, errand);
      return <article className="card errand" key={errand.id}>
        <QuestHeading art={openErrandArt(errand.id, errand.art)} title={errand.title} />
        <p>{errand.text}</p>
        <ul className="needs" aria-label="Requirements">
          {errand.level && <li className={shade.level >= errand.level ? 'met' : undefined}>{shade.level >= errand.level ? '✓ ' : ''}Level {errand.level} <small>(you {shade.level})</small></li>}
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
        {errand.reward && <ItemLink source="pack" itemKey={errand.reward} detail="Reward" />}
        <button className="primary" disabled={!ready} onClick={() => perform(game, say, turnIn(errand.id), () => `${errand.title} complete.`)}>
          Turn in{ready && <em className="badge" aria-hidden="true">!</em>}
        </button>
      </article>;
    })}
    {done.length + finished.length > 0 && <details className="card">
      <summary>Completed quests ({done.length + finished.length})</summary>
      <ul className="quest-history">
        {finished.map(q => <li key={q.skill}><QuestHeading art={`learn-${q.skill}`} title={q.title} /><p>{skillNames[q.skill]} unlocked.</p></li>)}
        {done.map(e => <li key={e.id}><QuestHeading art={e.art ?? e.id} title={e.title} /><p>{e.done}</p></li>)}
      </ul>
    </details>}
  </section>;
}

function QuestHeading({ art, title }: { art: string; title: string }) {
  return <div className="quest-heading">
    <img src={illustration(art)} alt="" width="88" height="88" loading="lazy" />
    <h2>{title}</h2>
  </div>;
}
