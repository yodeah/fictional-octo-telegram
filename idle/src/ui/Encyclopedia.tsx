import { useState } from 'react';
import { enemies, zones } from '../rules/enemies.ts';
import { weapons } from '../rules/gear.ts';
import { grimoires, type Book } from '../rules/magic.ts';
import { ENCHANT_MAGIC } from '../rules/enchant.ts';
import { errands, skillNames, type SkillId } from '../rules/errands.ts';
import { HOOD_BONUS, itemName } from '../rules/gear.ts';
import { MAX_SLAYER, SKIP_COST, slayerWares } from '../rules/slayer.ts';
import { CREEL_SIZE, FISHING_INTERVAL, FOOD_HEAL } from '../rules/supplies.ts';
import { guideArt, spellbookArt } from './GuideArt.ts';
import { EnemyPortrait } from './HuntScene.tsx';
import keeper from './art/crossing/keeper.jpg';
import arrival from './art/crossing/lanternfall.jpg';
import axe from './art/items/axe@1.jpg';
import sword from './art/items/sword@1.jpg';
import temple from './art/stages/temple.jpg';
import forge from './art/stages/forge.jpg';
import garden from './art/stages/garden.jpg';
import type { Tab } from './Grind.tsx';

const stageArt = { temple, forge, garden };
export const lessons: { tab: Tab; art: string; title: string; text: string }[] = [
  { tab: 'hunt', art: temple, title: 'Choose a hunt', text: 'Look for an available Hunt button in the Drowned Temple. Your gladiator fights, loots and rests on a loop. A target that takes most of your life is a risky hunt: it pays more, but you can fall and lose that run’s loot. One that would take all of it stays locked. You can return later for up to 24 hours of progress.' },
  { tab: 'shade', art: guideArt.shade, title: 'Train your gladiator', text: 'Spend a point beside a stat. Attack improves accuracy, Defence helps you survive, and Strength, Ranged and Magic power their matching weapons. Magic also expands your mana pool.' },
  { tab: 'pack', art: guideArt.workshop, title: 'Make your first weapon', text: 'In the Workshop, mine Bronze. Swing the pick when the marker crosses the bright band to fill the cart faster. Collect at least four scrap, pick a pattern and forge it. In the Pack, press Equip or drag the item picture to its equipment slot. Each metal requires its own Mining and Smithing rank.' },
  { tab: 'sutler', art: guideArt.sutler, title: 'Trade at the Sutler', text: 'Open an item’s picture or name to see its stats, requirements, and estimated hunt performance. Buy from the Sutler and equip purchases from your Pack. Sell spare gear from the Pack for obols.' },
  { tab: 'hunt', art: keeper, title: 'Follow the ferry keeper', text: 'The Last Crossing is the ferry keeper’s story on the Hunt screen. First win three hunts, then forge her a bronze buckler, then beat the Tollkeeper in a watched duel for the Ferry Bell. The tour flashes each button as its chapter opens.' },
  { tab: 'hearth', art: guideArt.workshop, title: 'Fish and cook', text: 'In the Hearth, fish the black water, haul in the creel and cook the catch. Choose cooked fish as your rations and your gladiator eats them on hunts: easy hunts need less resting, and harder enemies become huntable.' },
  { tab: 'slayer', art: forge, title: 'Take a Slayer task', text: 'The Gaoler names an enemy and a number. Kills on the task earn Slayer XP, and finishing it pays points and soul essence. Slayer rank opens new enemies and the Gaoler’s wares.' },
  { tab: 'pit', art: guideArt.pit, title: 'Read the odds', text: 'The Cinder Pit offers wagers on other fighters. Inspect the pair and the payout before staking any obols. You can watch without staking.' },
  { tab: 'gloam', art: guideArt.vault, title: 'Enter the Gloam', text: 'At combat level 10 you can spend grudges to attack rivals. Your outcome is saved before the replay. Bank obols in the Vault to protect them from raids.' },
  { tab: 'board', art: guideArt.ledger, title: 'Find your rivals', text: 'Visit Highscores to compare your shade with the bot world. Open a rival’s profile to inspect their equipment.' }
];

export function Encyclopedia() {
  const [query, setQuery] = useState('');
  const spellbooks = { art: guideArt.magic, title: 'Spellbooks and mana', text: Object.values(grimoires).map(b => `${b.name} opens at Magic ${b.magic}. ${b.summary}`).join(' ') };
  const extra = [
    { art: guideArt.workshop, title: 'Fishing, Cooking and rations', text: `The creel gains a fish every ${FISHING_INTERVAL / 1000} seconds, even while away, and holds ${CREEL_SIZE}. Fishing and Cooking each have 8 ranks, one per fish. Cooking a fish at its own rank burns it a third of the time, and never three ranks above. Cooked fish heal, from the first to the eighth: ${FOOD_HEAL.slice(1).join(', ')} life. Pick your rations on Hunt or in the Hearth. A kill uses at most one meal: food first closes the wounds, so less resting, and a hard enemy takes less of your life. Eating takes a moment. If food runs out on a hunt too dangerous without it, the hunt stops. Rations are not used in duels, the Pit or PK.` },
    { art: forge, title: 'Slayer', text: `Take a task from the Gaoler on the Slayer screen. Only task kills give Slayer XP, up to rank ${MAX_SLAYER}. A finished task pays Slayer points and soul essence, with triple points on every fifth in a row. Skipping costs ${SKIP_COST} points and keeps the streak; giving up is free and resets it. ${enemies.filter(e => e.slayer).map(e => `${e.name} needs Slayer ${e.slayer}`).join(', ')}. These pay 15% more XP and can drop essence. Points buy essence, the Gaoler’s hood (+${HOOD_BONUS * 100}% damage on task, hunts only) and two weapons: ${slayerWares.filter(w => w.key.includes('@')).map(w => `${itemName(w.key)} at Slayer ${w.level}`).join(' and ')}.` },
    { art: temple, title: 'Skill quests', text: `The Quests screen holds one-time quests with skill requirements and goods to deliver. ${errands.map(e => `${e.title} needs ${(Object.keys(e.needs) as SkillId[]).map(k => `${skillNames[k]} ${e.needs[k]}`).join(', ')} and gives ${e.unlocks ?? itemName(e.weapon!)}.`).join(' ')}` },
    { art: sword, title: 'Quest and Slayer weapons', text: 'Quest weapons hit harder than the common weapon they move like: the Boilerman’s cleaver is an axe, the Widow’s edge a sword, the gaff a trident, the Warden’s pike a spear, the Seam-breaker a war hammer, the Glutton’s fang a katar, the lash a flail and the Mourning bow a repeating bow. A finished quest teaches the Workshop its weapon, in that metal or better, for 8 scrap. The Sutler never sells them. The Workshop also forges axes, spears and bows.' },
    { art: guideArt.magic, title: 'Enchanting', text: `The Lantern Rite quest unlocks enchanting in the Workshop. With Magic ${ENCHANT_MAGIC}, bind one enchantment into a weapon of Grave-steel or better: Ember adds 8% weapon power, Seer adds 12% accuracy. It costs soul essence (the metal’s tier + 2), 3 scrap of the weapon’s metal and 100 × tier × tier obols. A new enchantment replaces the old. Champion weapons take none.` }
  ];
  const entries = [...lessons, ...extra, { art: temple, title: 'Live hunts and stage backgrounds', text: 'When you choose a target, its first five hunt cycles play as a bout in a small arena on Hunt, with a new bout for each kill. The enemy falls when the hunt makes the kill. Full screen enlarges the same fight. After five kills, select Show live hunt to keep watching. The temple has flooded marble steps, the forge has glowing slag channels, and the garden has moonlit olive terraces. Each stage is also an arena you fight in. Watch a kill opens a separate arena exhibition that you can speed up or skip.' }, { art: guideArt.ledger, title: 'The ! marks', text: 'The ☰ button at the top left opens the game menu, which slides in from the side and lists every screen. A number on ☰ counts the screens with news. Inside, a ! points to new gear or a full mining cart in Pack, a chapter ready to claim on Hunt, or the newly opened Gloam. Visiting the screen clears its mark. New gear stays marked in the Pack list until you leave. A full cart and a ready quest reward keep their marks until you collect them. In the tour, ! on Next means the current step is complete. The number beside Shade counts unspent stat points.' }, { art: guideArt.workshop, title: 'Secondary weapon', text: 'Besides your main weapon you can carry a secondary on your back. Use As secondary in the Pack, or drag a weapon onto the Secondary slot, and Swap trades the two. Your gladiator opens with the main weapon and draws the secondary when it suits the fight better: idle hunts use whichever hits that enemy harder, and drawing it costs a moment of each kill. In the arena every fighter leads with the style its stats favour, Strength for blades, Ranged for bows, Magic for staves, and reaches for the other weapon only when the moment calls for it, less often the weaker it is. Each switch costs energy and can only be made every couple of seconds. A shield must suit both weapons: only a buckler fits beside a bow, sling, crossbow or staff.' }, { art: temple, title: 'Risky hunts', text: 'A target that takes more than 75% of your life per kill, but not all of it, is a risky hunt. It shows Risk it instead of Hunt. Risky kills pay 25% more XP and obols. Each kill also has a chance to fell you, from 2% just past the line up to 25% when a kill takes nearly all your life. If you fall, you keep the XP but lose every obol and every item the run won that is still in your Pack, and the hunt stops. You then lie on the shore for 5 minutes before you can hunt again. Tap Stop and keep it to bank the run. While you are away, a fall also ends your hunting until you return.' }, { art: arrival, title: 'Death and arrival', text: 'Your gladiator is condemned to fight in hell for eternity. The river offers a fleeting glimpse of the living. Choose your appearance when you arrive. Your pack and equipment slots begin empty. Hunt the Restless Shade bare-handed, or mine bronze and forge a weapon.' }, spellbooks,
    { art: axe, title: 'Pack, item pages and suggestions', text: 'Drag a gear picture from the Pack to its matching slot. Drag equipped gear back to the Pack to put it away. Equip and Remove buttons do the same job. A two-handed weapon can send your shield back to the Pack. Item pages show what you wear in that slot and how a swap would affect estimated kills per hour. Suggestions use your current target, or the Restless Shade before you start hunting. The Sutler suggests affordable gear you can equip.' },
    { art: guideArt.workshop, title: 'Reinforcing weapons', text: 'In the Workshop, fold a weapon’s own metal back into it to raise it from +0 to +9. Each level adds 3% weapon power and costs twice its level in scrap: +3 costs 6. You can safely reinforce up to your Smithing rank. One level past it is a gamble: the blade may shatter and is gone for good, along with the scrap. Strike the quench in the bright band to halve that risk and double the Smithing XP. The Sutler pays more for reinforced blades.' },
    { art: sword, title: 'Gear and charms', text: 'Melee weapons require Strength, ranged weapons require Ranged, and casting weapons require Magic. Shields and armor use Defence. A charm checks its own stat before its bonus applies.' }];
  const needle = query.trim().toLowerCase();
  const matches = (s: string) => s.toLowerCase().includes(needle);
  const topics = entries.filter(e => matches(e.title + ' ' + e.text));
  const stages = zones.map(z => ({ ...z, foes: enemies.filter(e => e.zone === z.id && (matches(z.name + ' ' + z.blurb) || matches(e.name + ' ' + weapons[e.weapon].name))) })).filter(z => z.foes.length);
  return <main className="grind stack guide"><nav className="row"><a href="#">← Menu</a><a href="#grind">Return to Hunt</a></nav>
    <header><h1>Encyclopedia</h1><p>Mechanics, stages and inhabitants of Lanternfall.</p></header>
    <a href="#grind/tutorial">Start optional guided tour →</a>
    <label>Search the encyclopedia <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Try Magic or Bone Archer" /></label>
    {topics.length > 0 && <section className="guide-section" aria-labelledby="guide-topics">
      <h2 id="guide-topics">Mechanics</h2>
      <div className="guide-topics">
        {topics.map(e => <details className="card guide-topic" key={e.title}>
          <summary><img src={e.art} loading="lazy" alt="" /><span>{e.title}</span></summary>
          {e === spellbooks ? <ul className="guide-spellbooks">
            {(Object.keys(grimoires) as Book[]).map(id => <li key={id}>
              <img src={spellbookArt[id]} alt="" loading="lazy" width="66" height="66" />
              <div><strong>{grimoires[id].name}</strong><small>Magic {grimoires[id].magic}</small><p>{grimoires[id].summary}</p></div>
            </li>)}
          </ul> : <p>{e.text}</p>}
        </details>)}
      </div>
    </section>}
    {stages.length > 0 && <section className="guide-section" aria-labelledby="guide-stages">
      <h2 id="guide-stages">Stages and enemies</h2>
      {stages.map(z => <article className="card guide-stage" key={z.id}>
        <img className="stage-plate" src={stageArt[z.id]} loading="lazy" alt="" />
        <div className="guide-stage-info">
          <h3>{z.name}</h3><p>{z.blurb}</p>
          <ul>{z.foes.map(e => <li key={e.id}>
            <EnemyPortrait enemy={e} still />
            <div><strong>{e.name}</strong><small>Lv {e.level} · {weapons[e.weapon].name}{e.slayer ? ` · Slayer ${e.slayer}` : ''}</small></div>
          </li>)}</ul>
        </div>
      </article>)}
    </section>}
    {!topics.length && !stages.length && <p>No matching topics or enemies.</p>}
  </main>;
}
