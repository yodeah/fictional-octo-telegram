import { useMemo, useState } from 'react';
import { exportCode, importCode } from '../rules/saveCode.ts';
import { combatLevel, throughArmor } from '../rules/combat.ts';
import { activeBook, grimoires, manaCapacity, type Book } from '../rules/magic.ts';
import { MAX_STAT, pointsAt } from '../rules/curve.ts';
import { stopHunt } from '../rules/farm.ts';
import { nextUnlock, previewHunt, previewText, statPreview } from '../rules/statPreview.ts';
import { locationOf } from '../rules/locations.ts';
import { rationHeal } from '../rules/supplies.ts';
import { describe, item, itemName, statNames, type StatKey } from '../rules/gear.ts';
import { allocate, choosePreset, combatOf, presets, refundTraining, unequip, type EquipSlot, type Preset } from '../rules/shade.ts';
import { quietCodeReminder, replaceSave, type Game } from '../state/store.ts';
import { fmt } from './format.ts';
import { SkillHeading } from './SkillCard.tsx';
import { spellbookArt } from './GuideArt.ts';
import { Icon } from './icons.tsx';
import { techniquesHref } from './Techniques.tsx';

const statHelp: Record<StatKey, string> = {
  a: 'Accuracy with every weapon and spell.',
  s: 'Damage with blades, axes and hammers.',
  d: 'Evasion, armor, quicker rests between hunt kills and fewer falls on risky hunts.',
  r: 'Damage with bows, slings and crossbows.',
  m: 'Spell damage, mana capacity and spellbook access.'
};
const slots: { id: EquipSlot; label: string }[] = [
  { id: 'weapon', label: 'Weapon' }, { id: 'reserve', label: 'Secondary' }, { id: 'shield', label: 'Offhand' }, { id: 'head', label: 'Head' }, { id: 'armor', label: 'Armor' }, { id: 'charm', label: 'Charm' }
];

export function ShadeSheet({ game, say, onDelete }: { game: Game; say: (m: string | null) => void; onDelete: () => void }) {
  const { shade } = game;
  const me = combatOf(shade);
  const charm = shade.equip.charm ? item(shade.equip.charm) : null;
  const bonus = (k: StatKey) => charm && charm.kind === 'charm' ? charm.relic ? charm.relic.bonus[k] ?? 0 : charm.stat === k ? charm.amount : 0 : 0;
  const book = activeBook(shade.book, shade.stats.m);
  const mana = manaCapacity(shade.stats.m + bonus('m'));
  // The sheet redraws four times a second, so the trial hunts run only when something they read changes.
  const measuredOn = JSON.stringify([shade.stats, shade.equip, shade.book, shade.level, shade.hunt, locationOf(shade), rationHeal(shade), shade.task?.enemy, shade.slayerXp]);
  const preview = useMemo(() => {
    if (!shade.unspent) return null;
    const { enemy, current } = previewHunt(shade);
    const lines = {} as Record<StatKey, string>;
    for (const k of Object.keys(statNames) as StatKey[]) lines[k] = shade.stats[k] < MAX_STAT ? previewText(statPreview(shade, k, enemy)) : '';
    return { enemy, current, lines };
  }, [measuredOn, !shade.unspent]);
  function rebuild() {
    say(game.act(s => {
      if (!s.freeRebuild) return 'Your free rebuild has already been used.';
      refundTraining(s);
      stopHunt(s);
      s.freeRebuild = null;
    }) ?? 'Training refunded. Your points are ready to spend.');
  }
  return (
    <section className="stack">
      <div className="card">
        <div className="row">
          <h2>Stats</h2>
          <a className="tech-link" href={techniquesHref()}><Icon name="dash" size={20} />Techniques</a>
          <span className={shade.unspent ? 'points on' : 'points'}>{shade.unspent} point{shade.unspent === 1 ? '' : 's'} to spend</span>
        </div>
        {preview && <p className="fine">What one more point does, measured on {preview.current
          ? <>your {preview.enemy.name} hunt.</> : <>{preview.enemy.name}, the strongest safe enemy here.</>}</p>}
        <ul className="stats">
          {(Object.keys(statNames) as StatKey[]).map(k => {
            const next = nextUnlock(shade, k);
            const unlock = next && `${next.name} in ${next.points} point${next.points === 1 ? '' : 's'}`;
            return <li key={k}>
              <div><strong>{statNames[k]}</strong><small>{statHelp[k]}</small></div>
              <b className="value">{shade.stats[k]}{bonus(k) ? <em> +{bonus(k)}</em> : null}</b>
              <button data-tutor="stat" disabled={!shade.unspent || shade.stats[k] >= MAX_STAT} onClick={() => game.act(s => { allocate(s, k, 1); })}>+1</button>
              <button disabled={shade.unspent < 2 || shade.stats[k] >= MAX_STAT} onClick={() => game.act(s => { allocate(s, k, 5); })}>+5</button>
              {(preview?.lines[k] || next) && <div className="stat-effect">
                {preview?.lines[k] && <small className={preview.lines[k] === 'Nothing on this hunt' ? undefined : 'gain'}>{preview.lines[k]}</small>}
                {next && <small>{next.technique ? <a href={techniquesHref(k)}>{unlock}</a> : unlock}</small>}
              </div>}
            </li>;
          })}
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
        <p className="fine">{pointsAt(shade.level)} points at level {shade.level}. Start with 8 and gain 1 per level. Stats cap at 99. The Sutler sells a Draught of Lethe that refunds them.</p>
        {shade.freeRebuild && <div className="row tech-rebuild">
          <p>Training now grants one point per level. Refund your spent points once for free. Rebuilding ends your current hunt safely.</p>
          <button onClick={rebuild}>Use free rebuild</button>
        </div>}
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
        <p className="fine">Equip gear in your Pack. A secondary weapon rides on your back: in a fight your gladiator draws whichever suits it better, and the swap costs a moment and some energy. Melee weapons require Strength, bows and other ranged weapons require Ranged, and staves require Magic. Armor, hats and shields require Defence. The wizard’s codex requires Magic. Charms check the stat they boost.</p>
      </div>

      <div className="card">
        <h2>Record</h2>
        <dl className="facts">
          <div><dt>Kills</dt><dd>{fmt(shade.kills)}</dd></div>
          <div><dt>Obols earned</dt><dd>{fmt(shade.earned)}</dd></div>
          <div><dt>Total XP</dt><dd>{fmt(shade.totalXp)}</dd></div>
          <div><dt>Arrived</dt><dd>{new Date(shade.created).toLocaleDateString()}</dd></div>
        </dl>
        <SaveCode game={game} say={say} />
        <button className="danger" onClick={() => { if (confirm(`Delete ${shade.name} for good? This cannot be undone.`)) onDelete(); }}>Delete this shade</button>
      </div>
    </section>
  );
}

/** Copy this gladiator as a code, or paste one to replace it, to move between devices. */
function SaveCode({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const [pasted, setPasted] = useState('');
  const copy = async () => {
    const code = exportCode(game.shade);
    try { await navigator.clipboard.writeText(code); quietCodeReminder(); say('Save code copied. Paste it into Import on your other device.'); }
    catch { setPasted(code); say('Could not copy automatically. The code is in the box: select it and copy.'); }
  };
  const restore = () => {
    const shade = importCode(pasted);
    if (typeof shade === 'string') { say(shade); return; }
    if (!confirm(`Replace ${game.shade.name} with ${shade.name} (level ${shade.level}) from this code? This cannot be undone.`)) return;
    if (!replaceSave(shade)) { say('Could not save the imported gladiator. Check your browser storage.'); return; }
    location.reload();
  };
  return <div className="save-code">
    <h3>Move to another device</h3>
    <p className="fine">Copy a code here and paste it into Import on your other device. Importing replaces the gladiator on that device.</p>
    <div className="row-tools"><button onClick={copy}>Copy save code</button></div>
    <label>Import a save code <textarea rows={3} value={pasted} onChange={e => setPasted(e.target.value)} placeholder="AO1.…" spellCheck={false} /></label>
    <button disabled={!pasted.trim()} onClick={restore}>Import and replace</button>
  </div>;
}
