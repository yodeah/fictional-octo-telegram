import { useState } from 'react';
import { defaultAppearance } from '../rules/appearance.ts';
import { item, statNames } from '../rules/gear.ts';
import { foeName } from '../rules/techniqueDemo.ts';
import { branches, dashCharges, DASH_STAT, milestone, missingRanks, rankText, type Branch } from '../rules/milestones.ts';
import type { Shade } from '../rules/shade.ts';
import { Icon, type IconName } from './icons.tsx';
import { TechniqueDemo } from './TechniqueDemo.tsx';

const branchIcons: Record<Branch, IconName> = { shield: 'bash', a: 'hunt', s: 'heavyHand', d: 'brace', r: 'pinningShot', m: 'echo' };
const branchKeys = Object.keys(branches) as Branch[];

export function techniqueBranch(value: string | undefined): Branch {
  return branchKeys.find(key => key === value) ?? 'shield';
}

export const techniquesHref = (branch?: Branch) => `#grind/shade/techniques${branch ? `/${branch}` : ''}`;

export function Techniques({ shade, branch }: { shade: Shade; branch: Branch }) {
  const [shown, setShown] = useState<string | null>(null);
  const { stats } = shade;
  const dash = dashCharges(stats) > 0;
  const offhand = shade.equip.shield ? item(shade.equip.shield) : null;
  const hasShield = offhand?.kind === 'shield' && offhand.def.defense > 0;
  const selected = branches[branch];
  return (
    <section className="card techniques">
      <a className="back" href="#grind/shade">← Shade</a>
      <div className="row">
        <h2>Techniques</h2>
        <span className={shade.unspent ? 'points on' : 'points'}>{shade.unspent} {shade.unspent === 1 ? 'point' : 'points'} to spend</span>
      </div>
      <p className="muted">Trained stats unlock techniques automatically for arena bouts.</p>
      <div className="tech-dash">
        <span className={dash ? 'tech-icon learned' : 'tech-icon'}><Icon name="dash" size={22} /></span>
        <div><h3>Dash</h3><span className="muted">Attack, Ranged or Magic {DASH_STAT} · One recharging charge</span></div>
        <strong className={dash ? 'gold' : 'muted'}>{dash ? 'Unlocked' : 'Locked'}</strong>
      </div>
      <div className="tech-layout">
        <nav className="tech-branches" aria-label="Technique branches">
          {branchKeys.map(key => <a key={key} href={techniquesHref(key)} aria-current={key === branch ? 'page' : undefined}>
            <Icon name={branchIcons[key]} size={20} />{branches[key].name}
          </a>)}
        </nav>
        <section className="tech-tree" aria-label={selected.name} key={branch}>
          <div className="row">
            <h3>{selected.name}</h3>
            <span className="muted">{selected.stats.map(key => `${stats[key]} ${statNames[key]}`).join(' · ')}</span>
          </div>
          {selected.ids.map(id => {
            const node = milestone(id);
            const missing = missingRanks(stats, node.rank);
            const learned = missing.length === 0;
            const active = learned && (!node.shield || hasShield);
            return <details className="tech-node" key={id} name="technique" onToggle={e => { const open = e.currentTarget.open; setShown(current => open ? id : current === id ? null : current); }}>
              <summary>
                <span className={active ? 'tech-icon learned' : 'tech-icon'}><Icon name={id} size={22} /></span>
                <span><b>{node.name}</b><small className="muted">{rankText(node.rank)}</small></span>
                <strong className={active ? 'gold' : 'muted'}>{active ? 'Unlocked' : learned ? 'Equip a shield' : 'Locked'}</strong>
              </summary>
              <div className="tech-effect">
                <p>{node.effect}</p>
                {shown === id && <>
                  <TechniqueDemo id={id} appearance={shade.appearance ?? defaultAppearance} name={shade.name} />
                  <small className="muted tech-caption">Demonstration: {shade.name} with this technique, against {foeName(id)}.</small>
                </>}
                {(!learned || node.shield) && <p className="muted">{!learned && `Needs ${missing.join(' + ')}`}{node.shield && hasShield && learned
                  ? 'Shield equipped' : node.shield && !hasShield ? (learned ? 'Equip a shield to use this technique.' : ' · Shield required') : null}</p>}
              </div>
            </details>;
          })}
        </section>
      </div>
    </section>
  );
}
