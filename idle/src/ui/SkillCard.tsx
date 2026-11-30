import type { ReactNode } from 'react';
import { skillNames, type SkillId } from '../rules/skillUnlocks.ts';
import { illustration } from './GuideArt.ts';

export function SkillHeading({ skill, children }: { skill: SkillId | 'enchanting'; children?: ReactNode }) {
  return <header className="skill-heading" data-skill={skill}>
    <img src={illustration(skill)} alt="" width="68" height="68" />
    <h2>{skill === 'enchanting' ? 'Enchanting' : skillNames[skill]}{children}</h2>
  </header>;
}
