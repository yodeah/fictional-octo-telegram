import type { LineupSlot, SimEntry } from '../rules/build.ts';
import { itemName, weapons } from '../rules/gear.ts';
import portraits from './art/guide/versus.webp';

// The six portraits are archetypes. The name and weapon come from the actual lineup.
function portrait(entry: SimEntry) {
  if (entry.appearance?.unarmed) return 'unarmed';
  const weapon = weapons[entry.weapon];
  if (weapon?.style === 'magic') return 'mage';
  if (weapon?.style === 'ranged') return 'archer';
  if (entry.armor === 'plate') return 'heavy';
  return entry.weapon === 'axe' && !entry.appearance ? 'shade' : 'blade';
}

export function Versus({ slots, begin }: { slots: LineupSlot[]; begin: () => void }) {
  return <div className="versus">
    <div className="versus-sides">
      {[0, 1].map(team => <div key={team} className="versus-team">
        {slots.filter(slot => slot.team === team).map(({ entry, name }, i) => <div key={i}>
          <div className={`versus-art ${portrait(entry)}`} style={{ backgroundImage: `url("${portraits}")` }} />
          <strong>{name}</strong>
          <small>{entry.appearance?.unarmed ? 'Bare hands' : itemName(`${entry.weaponLook ?? entry.weapon}@${entry.weaponTier ?? 1}`)}</small>
        </div>)}
      </div>)}
      <span className="versus-mark">VS</span>
    </div>
    <button className="primary" onClick={begin}>Begin bout</button>
  </div>;
}
