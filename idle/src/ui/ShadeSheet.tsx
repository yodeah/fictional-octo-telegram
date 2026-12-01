import { combatLevel, throughArmor } from '../rules/combat.ts';
import { activeBook, grimoires, manaCapacity, type Book } from '../rules/magic.ts';
import { MAX_STAT, pointsAt } from '../rules/curve.ts';
import { describe, item, itemName, statNames, type StatKey } from '../rules/gear.ts';
import { allocate, choosePreset, combatOf, presets, unequip, type EquipSlot, type Preset } from '../rules/shade.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';
import { SkillHeading } from './SkillCard.tsx';
import { spellbookArt } from './GuideArt.ts';

const statHelp: Record<StatKey, string> = {
  a: 'Accuracy with every weapon and spell.',
  s: 'Damage with blades, axes and hammers.',
  d: 'Evasion, armor and staying power.',
  r: 'Damage with bows, slings and crossbows.',
  m: 'Spell damage, mana capacity and spellbook access.'
};
const slots: { id: EquipSlot; label: string }[] = [
  { id: 'weapon', label: 'Weapon' }, { id: 'reserve', label: 'Secondary' }, { id: 'shield', label: 'Offhand' }, { id: 'armor', label: 'Armor' }, { id: 'charm', label: 'Charm' }
];

export function ShadeSheet({ game, say, onDelete }: { game: Game; say: (m: string | null) => void; onDelete: () => void }) {
  const { shade } = game;
  const me = combatOf(shade);
  const charm = shade.equip.charm ? item(shade.equip.charm) : null;
  const bonus = (k: StatKey) => charm && charm.kind === 'charm' && charm.stat === k ? charm.amount : 0;
  const book = activeBook(shade.book, shade.stats.m);
  const mana = manaCapacity(shade.stats.m + bonus('m'));
  return (
    <section className="stack">
      <div className="card">
        <div className="row">
          <h2>Stats</h2>
          <span className={shade.unspent ? 'points on' : 'points'}>{shade.unspent} point{shade.unspent === 1 ? '' : 's'} to spend</span>
        </div>
        <ul className="stats">
          {(Object.keys(statNames) as StatKey[]).map(k => (
            <li key={k}>
              <div><strong>{statNames[k]}</strong><small>{statHelp[k]}</small></div>
              <b className="value">{shade.stats[k]}{bonus(k) ? <em> +{bonus(k)}</em> : null}</b>
              <button data-tutor="stat" disabled={!shade.unspent || shade.stats[k] >= MAX_STAT} onClick={() => game.act(s => { allocate(s, k, 1); })}>+1</button>
              <button disabled={shade.unspent < 2 || shade.stats[k] >= MAX_STAT} onClick={() => game.act(s => { allocate(s, k, 5); })}>+5</button>
            </li>
          ))}
        </ul>
        {shade.unspent > 0 && (
          <div className="presets">
            <span>Spend all as</span>
            {(Object.keys(presets) as Preset[]).map(p => (
              <button key={p} onClick={() => {
                let kept = false;
                game.act(s => { kept = choosePreset(s, p); });
                if (kept) say(`Later points will be spent as ${presets[p].name} too. Change that below.`);
              }}>{presets[p].name}</button>
            ))}
          </div>
        )}
        <label className="auto">
          Points earned while away
          <select value={shade.auto ?? ''} onChange={e => game.act(s => { s.auto = (e.target.value || null) as Preset | null; s.autoSet = true; })}>
            <option value="">wait for me</option>
            {(Object.keys(presets) as Preset[]).map(p => <option key={p} value={p}>auto-spend as {presets[p].name}</option>)}
          </select>
        </label>
        <p className="fine">{pointsAt(shade.level)} points at level {shade.level}: 8 to start and 3 a level. Stats cap at 99, so no shade can max all five. The Sutler sells a Draught of Lethe that refunds them.</p>
      </div>

      <div className="card">
        <div className="row"><SkillHeading skill="magic" /><strong>{mana} max mana</strong></div>
        <p className="muted">Equip a magic weapon to autocast. Start each bout with {mana - 30} mana and recover 6 per second while wielding it.</p>
        <div className="spellbook-picker" role="group" aria-label="Active spellbook">
          {(Object.keys(grimoires) as Book[]).map(id => {
            const { name, magic } = grimoires[id];
            const locked = shade.stats.m < magic;
            return <button key={id} aria-pressed={book === id} disabled={locked} onClick={() => say(game.act(s => {
              if (s.stats.m < magic) return 'Train Magic to unlock this book.';
              s.book = id;
            }))}>
              <img src={spellbookArt[id]} alt="" width="64" height="64" />
              <span><strong>{name}</strong><small>{locked ? `Unlocks at Magic ${magic}` : `Magic ${magic}`}</small></span>
            </button>;
          })}
        </div>
        <p>{grimoires[book].summary}</p>
        <small>Staff Spark costs no mana and fills the gaps between casts.</small>
      </div>

      <div className="card">
        <h2>Combat</h2>
        <dl className="facts">
          <div><dt>Life</dt><dd>{me.hp}</dd></div>
          <div><dt>Combat level</dt><dd>{combatLevel(shade.stats)}</dd></div>
          <div><dt>Style</dt><dd>{me.style}</dd></div>
          <div><dt>Max hit</dt><dd>{me.maxHit}</dd></div>
          <div><dt>Swing</dt><dd>{me.cycle.toFixed(2)} s</dd></div>
          <div><dt>Accuracy</dt><dd>{me.ar.toFixed(1)}</dd></div>
          <div><dt>Evasion</dt><dd>{me.dr.toFixed(1)}</dd></div>
          <div><dt>Armor</dt><dd>{me.armor.toFixed(0)} <small>({Math.round(100 - throughArmor(me.armor, 'melee') * 100)}% off)</small></dd></div>
        </dl>
      </div>

      <div className="card">
        <h2>Equipment</h2>
        <ul className="gear">
          {slots.map(slot => {
            const key = shade.equip[slot.id] ?? null;
            return (
              <li key={slot.id}>
                <small>{slot.label}</small>
                <div>{key ? <><strong>{itemName(key)}</strong><small>{describe(key)}</small></> : <span className="muted">empty</span>}</div>
                {key && <button onClick={() => say(game.act(s => unequip(s, slot.id)))}>Take off</button>}
              </li>
            );
          })}
        </ul>
        <p className="fine">Equip gear in your Pack. A secondary weapon rides on your back: in a fight your gladiator draws whichever suits it better, and the swap costs a moment and some energy. Melee weapons require Strength, bows and other ranged weapons require Ranged, and staves require Magic. Armor and shields require Defence. The wizard’s codex requires Magic. Charms check the stat they boost.</p>
      </div>

      <div className="card">
        <h2>Record</h2>
        <dl className="facts">
          <div><dt>Kills</dt><dd>{fmt(shade.kills)}</dd></div>
          <div><dt>Obols earned</dt><dd>{fmt(shade.earned)}</dd></div>
          <div><dt>Total XP</dt><dd>{fmt(shade.totalXp)}</dd></div>
          <div><dt>Arrived</dt><dd>{new Date(shade.created).toLocaleDateString()}</dd></div>
        </dl>
        <button className="danger" onClick={() => { if (confirm(`Delete ${shade.name} for good? This cannot be undone.`)) onDelete(); }}>Delete this shade</button>
      </div>
    </section>
  );
}
