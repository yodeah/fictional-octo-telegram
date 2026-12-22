import { useState } from 'react';
import { enemies, zones } from '../rules/enemies.ts';
import { weapons } from '../rules/gear.ts';
import { grimoires, type Book } from '../rules/magic.ts';
import { ENCHANT_MAGIC } from '../rules/enchant.ts';
import { errands } from '../rules/errands.ts';
import { crossing } from '../rules/quests.ts';
import { apprenticeships, skillNames, type SkillId } from '../rules/skillUnlocks.ts';
import { ores } from '../rules/ores.ts';
import { breakChance, FORGE_BATCH, forgeSeconds, METAL_COST, MINING_INTERVAL } from '../rules/trades.ts';
import { armors, CODEX_STEP, helms, HOOD_BONUS, itemCount, itemName, MAX_PLUS, MAX_TIER, offhandSpell, PLUS_POWER, shields, tiers } from '../rules/gear.ts';
import { chapterDone, chapters } from '../rules/story.ts';
import { chapterArt } from './Story.tsx';
import { MAX_SLAYER, SKIP_COST, slayerWares } from '../rules/slayer.ts';
import { FISHING_INTERVAL, FOOD_HEAL } from '../rules/supplies.ts';
import { guideArt, illustration, openErrandArt, spellbookArt } from './GuideArt.ts';
import { EnemyPortrait } from './HuntScene.tsx';
import { GlimpseScene, glimpseTitles, type GlimpseId } from './Glimpse.tsx';
import { ItemArt, uniqueSource } from './ItemView.tsx';
import { rarityNames, uniques } from '../rules/uniques.ts';
import { masterworks } from '../rules/masterworks.ts';
import lanternblade from './art/items/lanternblade.jpg';
import { load } from '../state/store.ts';
import { QUICK_KILLS } from '../rules/farm.ts';
import keeper from './art/crossing/keeper.jpg';
import arrival from './art/crossing/lanternfall.jpg';
import axe from './art/items/axe@1.jpg';
import sword from './art/items/sword@1.jpg';
import robes from './art/items/robes.jpg';
import galea from './art/items/galea.jpg';
import { stageArt } from './LocationArt.ts';
import type { Tab } from './Grind.tsx';
import { workshopHref, type WorkshopStation } from './workshopRoutes.ts';

const { temple, forge } = stageArt;
export const lessons: { tab: Tab; station?: WorkshopStation; art: string; title: string; text: string }[] = [
  { tab: 'hunt', art: temple, title: 'Choose a hunt', text: 'Start in the Drowned Temple and look for an available Hunt button. Tap a target’s name or portrait to see a larger image and some of its drops. Later, travel from Hunt to open more hunting grounds. Your gladiator fights, loots and rests on a loop. A target that takes most of your life is a risky hunt: it pays more, but you can fall and lose that run’s loot. One that would take all of it stays locked. You can return later for up to 24 hours of progress. Hunts run for up to 24 hours while you are away; the Ferryman’s Lantern on the Sutler tab raises that to 48.' },
  { tab: 'shade', art: guideArt.shade, title: 'Train your gladiator', text: 'You start with eight stat points and earn one per level. Tap +1 beside a stat to spend a point. Attack improves accuracy, Defence helps you survive and heals you faster between hunt kills, and Strength, Ranged and Magic power their matching weapons. Open Techniques on Shade to see the next arena unlocks.' },
  { tab: 'pack', art: illustration('smithing'), title: 'Arm your gladiator', text: 'Your first kill drops a bronze sword. Equip it in the Pack. To forge more gear, claim Sound the landing on Hunt to open the mines, start mining Verdigris vein in the Workshop, and turn in The Anvil’s Due in Quests once four pieces of bronze reach your Pack.' },
  { tab: 'sutler', art: guideArt.sutler, title: 'Trade at the Sutler', text: 'Open an item’s picture or name to see its stats, requirements, and estimated hunt performance. The local sutler sells gear for obols. Equip purchases from your Pack. Sell spare gear from the Pack for obols.' },
  { tab: 'hunt', art: keeper, title: 'Follow the ferry keeper', text: 'The Last Crossing is the ferry keeper’s story on the Hunt screen. First win three hunts, then forge her a bronze buckler, then beat the Tollkeeper in a watched duel for the Ferry Bell and access to the Molten Forge. The tour flashes each button as its chapter opens.' },
  { tab: 'workshop', station: 'fishing', art: illustration('fishing'), title: 'Fish and cook', text: 'Earn 20 Smithing XP and claim A Line in the Black in Quests. Start fishing at the Workshop’s Fishing station. After your first fish reaches the Pack, claim The Ashen Hearth in Quests, then cook and choose rations at the Cooking station.' },
  { tab: 'slayer', art: illustration('slayer'), title: 'Take a Slayer task', text: 'Deliver the ferry keeper’s buckler and claim The Gaoler’s Summons in Quests. The Gaoler names an enemy in your current location and a number. Kills on the task earn Slayer XP, and finishing it pays points and soul essence. Slayer rank opens new enemies and the Gaoler’s wares.' },
  { tab: 'pit', art: guideArt.pit, title: 'Read the odds', text: 'The Cinder Pit offers wagers on other fighters. Inspect the pair and the payout before staking any obols. You can watch without staking.' },
  { tab: 'gloam', art: guideArt.vault, title: 'Enter the Gloam', text: 'At combat level 10 you can spend energy to attack rivals at your level or higher. Energy returns every 3 hours and stops at 6, so log in to spend it, and your first visit each day adds 2 more, even above 6; a win pays a big slice of a level. Your outcome is saved before the replay. Each target lists its primary weapon, shield and armor with their stats. A secondary weapon or charm would show on the model but never its stats, so a rival can hide a buffed weapon there. Bank obols in the Vault to protect them from raids.' },
  { tab: 'board', art: guideArt.ledger, title: 'Find your rivals', text: 'Visit Highscores to compare your shade with the bot world. Open a rival’s profile to inspect their equipment.' }
];

export function Encyclopedia() {
  const [query, setQuery] = useState(() => { try { return decodeURIComponent(location.hash.split('/')[1] ?? ''); } catch { return ''; } });
  const [shade] = useState(load);
  const headwear = {
    art: galea,
    title: 'Hats and helms',
    text: 'Equip hats and helms in the Head slot of the Pack. Every local sutler sells them in its own metal. They require Defence and contribute armor, evasion and power to their matching combat style.'
  };
  const hatStats = Object.entries(helms).map(([id, helm]) => ({
    id, name: helm.name,
    detail: `${helm.style} · +${Math.round((helm.power - 1) * 100)}% power · ${helm.defense} base armor · ${helm.evasion >= 0 ? '+' : ''}${Math.round(helm.evasion * 100)}% evasion`
  }));
  const spellbooks = { art: illustration('magic'), title: 'Spellbooks and mana', text: Object.values(grimoires).map(b => `${b.name} opens at Magic ${b.magic}. ${b.summary}`).join(' ') };
  const extra = [
    { art: guideArt.duel, title: 'Techniques', text: 'Open Techniques on Shade to browse five stat branches and the Shield Bash branch. Reach the rank shown with trained points to unlock a technique automatically for arena bouts. The icons and status labels show what you know and what you still need. Tap a technique to watch your shade use it on an opponent in a looping arena clip. At 25, 45 and 70 each stat gains more techniques, such as Follow Through for Strength and Echo for Magic. Invest 30 in both Strength and Defence for Shieldbreaker and 45 in both for Last Stand. A shield can block from the moment you equip it. Shield Bash needs 10 Strength, 10 Defence and a shield. You can learn Dash at 10 Attack, Ranged or Magic. Idle hunt rewards and outcomes use the hunt formulas.' },
    { art: guideArt.shade, title: 'Inspect your equipped gear', text: 'Open Pack to see your shade as a paper doll: what it wears (head, armor, charm) on one side, what it holds (weapon, secondary, offhand) on the other. Use Turn left or Turn right to see it from another angle, and tap Walk to see the gear in motion. Turning manually stops the walk. Tap Try on under any item you could wear and your shade puts it on in the picture, with the slot it would replace lit and the change to your hunt’s kills per hour; Wear it keeps it, Back takes it off. Dragging an item shows it on your shade the same way before you drop it.' },
    { art: guideArt.ledger, title: 'Moving to another device', text: 'Your gladiator lives only in this browser. On the Shade tab, Copy save code gives you one line of text. On your other device, paste it into Import a save code and choose Import and replace: that device’s gladiator is replaced by the one in the code. The code is a snapshot, so the two copies go their own ways afterwards.' },
    { art: guideArt.workshop, title: 'Stacks and salvage', text: 'Identical items share one Pack slot. Turn on Salvage spare loot into scrap in the Pack and further copies of a weapon, shield or armor you already hold become 1 scrap of their metal, as long as they are no better in metal than what you wear in that slot. One of each is always kept, and reinforced or enchanted weapons are never salvaged. Salvage now does the same for spares already in the Pack.' },
    { art: guideArt.workshop, title: 'Wearing upgrades', text: 'Turn on Put on upgrades for my hunt in the Pack and your shade puts on Pack gear that makes the current hunt safer or faster, after new loot or a level, even while you are away. An empty slot is filled by anything that helps. Worn gear is only replaced by something at least 2% faster. The away report lists what was put on.' },
    { art: guideArt.duel, title: 'Gloam trial bouts', text: 'Each target in the Gloam shows how many practice bouts your gladiator won against them with your current gear and stats. The real attack uses different dice, so a strong record can still lose.' },
    { art: guideArt.duel, title: 'Boons', text: 'Before every Gloam attack, raid and Cinder Pit bout, each side draws one boon for that bout. Ember Stride: the first blow after a dash, roll or blink sets the foe burning. Storm Chain: every third clean blow throws lightning at the nearest foe. Blood Thirst: clean blows heal you for 12% of their damage. Ash Ward: a ward that absorbs 8% of your life opens the bout. Red Fury: 20% more damage below half life. Swift Shade: one more dash, roll or blink. The boon is named over each fighter as the bout opens and under the arena when you watch. Pit cards show both boons before you bet, and the odds count them. The Gloam’s practice bouts draw boons at random. Hunts, the Tollkeeper and the Fight Sim have none.' },
    { art: temple, title: 'Following the best hunt', text: 'Turn on Move to a better safe hunt on the Hunt screen and your gladiator checks after each level, switching to the safe enemy in the same location that pays the most XP, if it pays clearly more. It also works while you are away. It never travels, leaves a risky hunt or abandons a Slayer task. For a new shade, the first Spend all as button also sets how later points are spent; change it on the Shade screen.' },
    { art: temple, title: 'What next', text: 'The What next card on Hunt names up to three steps: a safe hunt that pays more XP (or the next enemy still too strong), the next weapon metal and the stat it needs, and the quest to work on or turn in. Its buttons take you there.' },
    { art: arrival, title: 'Glimpses of the living', text: 'Claim the Ferry Bell at the end of The Last Crossing and the river shows you the living world for a breath. Finishing The Last Ember in the Forge and The Open Gate in the Garden each shows another glimpse, each closer than the last. A glimpse you have seen is kept in the Encyclopedia to read again.' },
    { art: forge, title: 'Travel through the descent', text: `Begin at the Drowned Temple. Finish The Last Crossing to open the Molten Forge. In the Forge, The Last Ember asks for kills, a delivery of Grave-steel scrap and a duel with the Slag Marshal before its brazier opens the Elysian Garden. In the Garden, The Open Gate asks the same of you, ending in a duel with the Gatekeeper. Each chapter shows on Hunt in its own location and ends with a glimpse of the living world. Choose a destination on Hunt. Travel ends your current hunt and secures its loot. You can return to any open location.` },
    { art: guideArt.sutler, title: 'Local sutlers and restocks', text: 'Eudora of the Steps stocks bronze blades and shields at the Drowned Temple and restocks at 00:00 UTC. The Iron Widow stocks iron gear and heavy weapons at the Molten Forge and restocks at 08:00 UTC. Ione the Gravekeeper stocks grave-steel gear, staves and charms at the Elysian Garden and restocks at 16:00 UTC. Each keeps a separate stock. On Hunt, the arrival scene links to the merchant in your current location.' },
    { art: illustration('mining'), title: 'Mining', text: `Claim Sound the landing after your first three kills to unlock Mining in the Workshop. Choose a seam and a piece goes straight to your Pack every ${MINING_INTERVAL / 1000} seconds, including while you’re away. Each piece earns 5 × the seam’s tier in XP. Each rank opens the next seam. Mining pauses while the Pack has no room.` },
    { art: illustration('smithing'), title: 'Smithing', text: `Collect four pieces of bronze, then claim The Anvil’s Due in Quests. Choose a metal and pattern in the Workshop. A standard recipe uses ${METAL_COST} pieces of that metal and awards 20 × its tier in Smithing XP. Quest patterns use ${METAL_COST * 2}. Each Smithing rank opens the next metal for forging. Check the finished item’s combat stat requirement before equipping it.` },
    { art: illustration('smithing'), title: 'The forge queue', text: `Forging takes time. Choose a metal, a pattern and how many (up to ${FORGE_BATCH}), then Start forging: the scrap is paid at once and one piece lands in your Pack when its time is up, about ${forgeSeconds(1)} seconds for a bronze piece and ${forgeSeconds(2) - forgeSeconds(1)} more for each metal above it, double for a quest weapon. The anvil keeps working while you hunt, and while you are away. A new shade has one order at a time. After your second day the smith offers The Second Anvil in Quests, and finishing it opens a second slot: that order starts the moment the first is done. Cancel an order to take back the scrap for every piece not yet made. If your Pack is full, the finished piece waits and the Workshop shows a !. Reinforcing and setting gems are still instant.` },
    { art: illustration('cooking'), title: 'Fishing, Cooking and rations', text: `Choose a fish at the Fishing station and one goes straight to your Pack every ${FISHING_INTERVAL / 1000} seconds, even while away. Fishing pauses while the Pack has no room. Fishing and Cooking each have 8 ranks, one per fish. Cooking a fish at its own rank burns it a third of the time, and never three ranks above. Cooked fish heal, from the first to the eighth: ${FOOD_HEAL.slice(1).join(', ')} life. Pick your food on Hunt or at the Workshop’s Cooking station. Starting a hunt eats one piece, and for the whole hunt that meal closes half its life after every kill, so you rest less and a hard enemy takes less of your life. A hunt with no food left just runs unfed. Hunts that would take more than three quarters of your life a kill are risky and marked so, never locked: the worse the odds, the likelier a fall, up to Deadly. Each hunt row shows some of what the enemy drops. Rations are not used in duels, the Pit or PK.` },
    { art: illustration('slayer'), title: 'Slayer', text: `Take a task from the Gaoler on the Slayer screen. Only task kills give Slayer XP, up to rank ${MAX_SLAYER}. A finished task pays Slayer points and soul essence, with triple points on every fifth in a row. Skipping costs ${SKIP_COST} points and keeps the streak; giving up is free and resets it. ${enemies.filter(e => e.slayer).map(e => `${e.name} needs Slayer ${e.slayer}`).join(', ')}. These pay 15% more XP and can drop essence. Points buy essence, the Gaoler’s hood (+${HOOD_BONUS * 100}% damage on task, hunts only) and named gear: ${slayerWares.filter(w => w.key.includes('@') || w.key.startsWith('relic.')).map(w => `${itemName(w.key)} at Slayer ${w.level}`).join(', ')}.` },
    { art: lanternblade, title: 'Named uniques and rarity', text: `${uniques.length} named uniques have their own art, lore and stats. A colored frame marks how rare an item is: blue for Rare, purple for Epic and gold for Legendary. Uniques never appear at the Sutler. Each comes from one place. Rare drops come from one or two enemies, and their odds show on the enemy’s Hunt row. Masterworks are made at the Workshop smithy under Masterworks from mixed goods: ${masterworks.map(w => itemName(w.key)).join(', ')}. Hunters’ quests ask for a level and spoils of the hunt. Slayer points buy two. A unique that drops when your Pack is full is kept anyway. Relics take the charm slot and raise several stats at once. A unique weapon swings like its base weapon but hits harder, and can be reinforced. Each unique weapon also has a signature of its own while you hold it, in hunts and in the arena: a bleed, a burn, a slow, chained lightning, a finishing blow and more. Its item page names the signature and shows it in a looping arena clip. Every enemy of the three zones drops some: ${uniques.filter(u => u.source.from === 'drop').length} in all, from Rare pieces for the Temple’s first shades to Legendary ones carried by the Pit Champions, and each enemy’s Hunt row lists its own with their odds. The rest come from elsewhere: ${uniques.filter(u => u.source.from !== 'drop').map(u => `${itemName(u.key)} (${rarityNames[u.rarity]}): ${uniqueSource(u)}.`).join(' ')}` },
    { art: sword, title: 'Quest and Slayer weapons', text: 'Quest weapons hit harder than the common weapon they move like: the Boilerman’s cleaver is an axe, the Widow’s edge a sword, the gaff a trident, the Warden’s pike a spear, the Seam-breaker a war hammer, the Glutton’s fang a katar, the lash a flail and the Mourning bow a repeating bow. A finished quest teaches the Workshop its weapon, in that metal or better, for 8 scrap. The Sutler never sells them. The Workshop also forges axes, spears and bows.' },
    { art: illustration('enchanting'), title: 'Enchanting', text: `The Lantern Rite quest unlocks enchanting in the Workshop. With Magic ${ENCHANT_MAGIC}, bind one enchantment into a weapon of Grave-steel or better: Ember adds 8% weapon power, Seer adds 12% accuracy. It costs soul essence (the metal’s tier + 2), 3 scrap of the weapon’s metal and 100 × tier × tier obols. A new enchantment replaces the old. Champion weapons take none.` }
  ];
  const entries = [...lessons, ...extra, { art: temple, title: 'Live hunts and stage backgrounds', text: 'When you choose a target, its first five hunt cycles play as a bout in a small arena on Hunt, with a new bout for each kill. The enemy falls when the hunt makes the kill. Full screen enlarges the same fight. After five kills, select Show live hunt to keep watching. The temple has flooded marble steps, the forge has glowing slag channels, and the garden has moonlit olive terraces. Each stage is also an arena you fight in. Watch a kill opens a separate arena exhibition that you can speed up or skip.' }, { art: guideArt.ledger, title: 'The ! marks', text: 'The ☰ button at the top left opens the game menu, which slides in from the side and lists every screen. A number on ☰ counts the screens with news. Inside, a ! points to new gear in the Pack, a paused gathering job in the Workshop, a chapter ready to claim on Hunt, or the newly opened Gloam. Visiting the screen clears its mark. The start screen shows the same marks and says what is waiting. New gear stays marked in the Pack list until you leave. Open the relevant screen to find what needs your attention. In the tour, ! on Next means the current step is complete. The number beside Shade counts unspent stat points.' }, { art: temple, title: 'Reach, dashes and the arena', text: 'Your first recharging Dash unlocks at 10 Attack, Ranged or Magic. Blades dash, ranged weapons roll and magic weapons blink. Shield Bash unlocks at 10 Strength and 10 Defence. Equip a shield and your shade can bash automatically after blocking a nearby opponent. A weapon is best at a different distance: long weapons (spear, Tide lance, trident, rapier, glaive, greatsword, falx) hit hardest with the tip, up to 20% more, and weakest with the shaft up close; a trident’s slowing hook fails there. Short weapons (gladius, sica, katar) are strongest inside the enemy’s reach and lose a little at the end of their own. Fighters know this and give ground or press in to use it. Rapiers, spears, Tide lances and tridents reach furthest of the one-handed weapons, and they step forward as they stab, so their point lands from further away than a sword cut. In the arena a heavy two-handed blow (maul, greatsword, glaive, falx) lands harder than its Pack number, because it is slow and often dodged, and once begun it cannot be knocked aside by a quick jab, only by a kick, a shield bash or another heavy blow, while quick blades like the katar and rapier land softer; at equal stats no blade wins much more than its share. Fighters see about two shots in five coming and sidestep them; the rest land, so bows and crossbows also hit harder in the arena than their Pack number. An archer or caster pinned against the wall with no dash left slides along it, looses a quick Wall shot or Wall cast, or plants a Shove kick that drives the blade back. A blade with no shield up can parry a light blow: rapiers most often, then swords, the gladius and sica, and now and then a katar or greatsword. A parry throws the attacker off and opens a quick, hard Riposte. Heavy blows, kicks and shots cannot be parried.' }, { art: guideArt.workshop, title: 'Secondary weapon', text: 'Besides your main weapon you can carry a secondary on your back. Use As secondary in the Pack, or drag a weapon onto the Secondary slot, and Swap trades the two. Your gladiator opens with the main weapon and draws the secondary when it suits the fight better: idle hunts use whichever hits that enemy harder, and drawing it costs a moment of each kill. In the arena every fighter leads with the style its stats favour, Strength for blades, Ranged for bows, Magic for staves, and reaches for the other weapon only when the moment calls for it, less often the weaker it is. Each switch costs energy and can only be made every couple of seconds. A shield must suit both weapons: only a buckler fits beside a bow, sling, crossbow or staff.' }, { art: temple, title: 'Risky hunts', text: 'A target that takes more than 75% of your life per kill, but not all of it, is a risky hunt. It shows Risk it instead of Hunt. Risky kills pay 25% more XP and obols. Each kill also has a chance to fell you, from 2% just past the line up to 25% when a kill takes nearly all your life. If you fall, you keep the XP but lose every obol and every item the run won that is still in your Pack, and the hunt stops. You then lie on the shore for 5 minutes before you can hunt again. Tap Stop and keep it to bank the run. While you are away, a fall also ends your hunting until you return.' }, { art: arrival, title: 'Death and arrival', text: 'Your gladiator is condemned to fight in hell for eternity. The river offers a fleeting glimpse of the living. Choose your appearance when you arrive. Your pack and equipment slots begin empty. Hunt the Restless Shade bare-handed. Your first ' + QUICK_KILLS + ' kills of it come quickly, and the very first drops a bronze sword. Then claim the ferry keeper’s first reward to open the mines.' }, spellbooks,
    { art: guideArt.catacombs, title: 'The Catacombs', text: 'Open Catacombs on the start screen for a practice run. Pick Varro, Cassian, Livia or your own shade, a level of 10, 30, 60 or 90 (your shade keeps its own) and one of three dungeons: the Flooded Stair (5 to 7 rooms), the Furnace Galleries (8 to 11) or the Pale Descent (12 to 15). Your champion fights on their own. Between rooms you choose one of up to three doors in the far wall, each with a sign: blades for a fight, a crown for an elite that always gives a boon, a basin for a font that heals 35% of your life, coins for a hard hoard and three heads for the boss. The grates stay down while anything is alive. Tap a door, or reach it with the keyboard, to see what is behind it, then tap it again or press Enter to go. Each setting has seven floors, such as a colonnade, a narrow hall, a ring around a pit or a split floor, shuffled and sometimes mirrored, so you do not fight on the same one twice running. Elite and hoard rooms are marked on the floor, and the boss waits before a barred gate. From the second room on, a room has one or two traps that hurt whoever stands in them, your champion or a creature: spike plates that fire when stepped on, falling masonry in the Flooded Stair, flame vents and the pit of metal (which burns those thrown against it) in the Furnace Galleries, and bolt launchers along a marked line in the Pale Descent. An amber mark shows where all but the pit will strike. Your champion usually gets clear; creatures seldom think to. The boss room has none. Life carries over and a cleared room heals 15%. A won room may offer one of three boons; each room without one makes the next more likely. The Gate Hound waits in the last room. It bites up close and casts three spells, each marked on the floor before it lands: Dread Howl (a wide ring that sends whoever it catches fleeing for a moment), Three-Head Fire (three fireballs along three lanes) and Gate Leap (a jump onto a marked circle). Your champion sees most marks and walks or dashes clear. The boss calls hounds at 60% life and breaks its chains at 30%, after which it is faster. A fight can be watched at 1×, 1.5× or 2×, or skipped. To walk out, take the stair on the near side, tapping it twice as with a door, or fight on. Practice spends nothing, pays nothing and never changes your save.' },
    { art: guideArt.duel, title: 'Sun & Tide', text: 'Choose Sun & Tide in Fight Sim to watch the 1v1. The Sun khopesh hooks foes back with Sun snare. Its light Sunscale harness adds 7% melee power and 8% evasion but leaves you exposed to arrows. The Tide lance hits hardest at the tip and uses Undertow to shove a close rival away. The Tideguard coat cuts magic damage by 14% at the cost of 3% evasion. Both weapons leave room for a shield. Buy all four pieces at any local sutler or forge each for four scrap at the Workshop.' },
    { art: sword, title: 'Rapier, great bows and offhands', text: `Local sutlers sell the rapier, longbow, heavy crossbow, kite shield and wizard’s codex in their own metals, and the Workshop forges them. The rapier is a quick Strength blade. The longbow and heavy crossbow use Ranged and need both hands. The kite shield uses Defence and sits beside a melee weapon. The offhand slot also takes the codex: it needs Magic, adds ${shields.codex.magicDamage}% spell damage in bronze and ${CODEX_STEP} points more with each metal above it, up to ${offhandSpell(shields.codex, MAX_TIER)}%, gives no armor and can’t block or bash. Carry it with a staff or a one-handed melee weapon. Higher metals also ask for more Magic. From Obsidian up, the rapier and both great bows take a gilded look.` },
    { art: guideArt.duel, title: 'Fight Sim armory exhibition', text: 'Open the Armory exhibition in Fight Sim to watch all five pieces together. The rapier uses a straight thrust, a low disengage and a sweeping riposte. The longbow draws to the cheek for a long shot. The heavy crossbow braces, releases a short bolt and reloads. Both need two hands. The pointed kite shield can block and bash. Pair the wizard’s codex with a staff for 15% more spell damage and zero shield defence. Fight Sim has no metals, so its codex stays at the bronze bonus.' },
    { art: axe, title: 'Pack, item pages and suggestions', text: 'Drag a gear picture from the Pack to its matching slot. Drag equipped gear back to the Pack to put it away. Equip and Remove buttons do the same job. A two-handed weapon can send your offhand item back to the Pack. Item pages show what you wear in that slot and how a swap would affect estimated kills per hour. Suggestions use your current target, or the first local enemy before you start hunting. The Sutler suggests affordable gear you can equip.' },
    { art: illustration('smithing'), title: 'Gems and sockets', text: 'Hunts can drop a copy of the enemy’s weapon with one gem socket, very rarely three, and the drops on each Hunt row show the odds. Buy gems at the Grand Exchange on the Sutler tab from level 10: Ruby for power, Sapphire for accuracy, Onyx for a little of both. Set them at the Workshop’s Smithing station under Set gems. A gem is permanent, and a socketed weapon can never be sold or salvaged. Rivals see your primary weapon, shield and armor in the Gloam, but a secondary weapon only shows on your model, so a gemmed blade can wait there.' },
    { art: illustration('smithing'), title: 'Reinforcing weapons', text: `Choose an owned weapon in the Workshop and reinforce it in one step. Each level adds ${Math.round(PLUS_POWER * 100)}% weapon power, up to +${MAX_PLUS}, and costs twice the target level in material of the weapon’s own tier. Reinforcement is safe through your Smithing rank. One step beyond can shatter the weapon and spend the materials. At rank 1, attempting +2 has a ${Math.round(breakChance(2) * 100)}% chance to shatter.` },
    { art: robes, title: 'Armor and robes', text: `Every local sutler sells all ${Object.keys(armors).length} armors in their own metal, and armor uses Defence. Each piece has its own armor rating, evasion and resistances, and makes one style hit harder. ${(['melee', 'ranged', 'magic'] as const).map(style => `${style[0].toUpperCase() + style.slice(1)}: ${Object.values(armors).filter(a => a.style === style).map(a => `${a.name} +${Math.round((a.power - 1) * 100)}%`).join(', ')}.`).join(' ')} Heavy mail, plate and lamellar stop more but slow you in the arena. Cloaks, pelts and shrouds dodge more and take more from blades. The Ember vestments give the strongest spells and the least protection; the Rime-woven robe shrugs off other casters; the Ferryman’s habit is a caster’s robe that expects to be hit.` },
    headwear,
    { art: sword, title: 'Gear and charms', text: 'Melee weapons require Strength, ranged weapons require Ranged, and casting weapons require Magic. Shields and armor use Defence, and the wizard’s codex uses Magic. A charm checks its own stat before its bonus applies.' }];
  const needle = query.trim().toLowerCase();
  const matches = (s: string) => s.toLowerCase().includes(needle);
  // Only a shade that has seen it, so the story isn't told ahead of time.
  const glimpses = ([['crossing', (shade?.crossingChapter ?? 0) >= crossing.length], ['ember', !!shade && chapterDone(shade, 'ember')], ['gate', !!shade && chapterDone(shade, 'gate')]] as [GlimpseId, boolean][])
    .filter(([, seen]) => seen).map(([id]) => id);
  const glimpsed = glimpses.length > 0 && matches('Your glimpses living memory ' + glimpses.map(id => glimpseTitles[id]).join(' '));
  const topics = entries.filter(e => matches(e.title + ' ' + e.text) || (e === headwear && hatStats.some(h => matches(h.name + ' ' + h.detail))));
  const seams = ores.filter(o => matches(`Mining ore ${o.name} ${o.lore} ${itemName(`scrap.${o.tier}`)} ${tiers[o.tier].name}`));
  const questList: { art: string; title: string; detail: string }[] = [
    { art: illustration('landing-active'), title: 'Sound the landing', detail: 'Defeat three enemies in idle hunts. Claim the reward on Hunt to unlock Mining.' },
    { art: illustration('repair'), title: 'A patch for the hull', detail: 'Deliver a bronze buckler from your Pack. Completing this chapter prepares The Gaoler’s Summons.' },
    { art: illustration('tollkeeper'), title: 'The other ferryman', detail: 'Defeat the Tollkeeper in the Drowned Temple and claim the Ferry Bell to open the Molten Forge.' },
    ...chapters.flatMap(c => c.steps.map((st, i) => ({
      art: chapterArt[c.id][i].src,
      title: `${c.title} ${i + 1}: ${st.title}`,
      detail: `${st.goal.kind === 'kills' ? `Defeat ${st.goal.count} enemies in the ${c.zone === 'forge' ? 'Molten Forge' : 'Elysian Garden'}.`
        : st.goal.kind === 'deliver' ? `Deliver ${itemCount(st.goal.item, st.goal.qty)}.` : `Beat ${st.goal.name} in a watched duel.`} Reward: ${st.reward} obols.${i === c.steps.length - 1 ? ` ${c.opens}` : ''}`
    }))),
    ...apprenticeships.map(q => ({ art: illustration(`learn-${q.skill}`), title: q.title, detail: `${q.objective} Unlocks ${skillNames[q.skill]}.` })),
    ...errands.map(e => ({ art: illustration(openErrandArt(e.id, e.art)), title: e.title, detail: `${e.afterDays ? `Offered after your ${e.afterDays === 2 ? 'second' : e.afterDays} day. ` : ''}Needs ${[...(e.level ? [`level ${e.level}`] : []), ...(Object.keys(e.needs) as SkillId[]).map(k => `${skillNames[k]} ${e.needs[k]}`)].join(', ')}. Reward: ${e.unlocks ?? itemName((e.weapon ?? e.reward)!)}.` }))
  ].filter(q => matches(q.title + ' ' + q.detail));
  const stages = zones.map(z => ({ ...z, foes: enemies.filter(e => e.zone === z.id && (matches(z.name + ' ' + z.blurb) || matches(e.name + ' ' + weapons[e.weapon].name))) })).filter(z => z.foes.length);
  return <main className="grind stack guide"><nav className="row"><a href="#">← Menu</a><a href="#grind">Return to Hunt</a></nav>
    <header className="guide-hero"><h1>Encyclopedia</h1><p>Trades, quests and enemies of Lanternfall.</p>
      <a href="#grind/tutorial">Start the guided tour →</a>
      {' · '}<a href={workshopHref()}>Open the Workshop →</a>
    </header>
    <label>Search the encyclopedia <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Try Smithing, Marrowstone or Bone Archer" /></label>
    {glimpsed && <section className="guide-section" aria-labelledby="guide-glimpses">
      <h2 id="guide-glimpses">Your glimpses</h2>
      {glimpses.map(id => <details className="card guide-index" key={id}>
        <summary>{glimpseTitles[id]}</summary>
        <GlimpseScene name={shade!.name} id={id} />
      </details>)}
    </section>}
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
          </ul> : <>
            <p>{e.text}</p>
            {e === headwear && <ul className="guide-spellbooks">
              {hatStats.map(hat => <li key={hat.id}>
                <ItemArt itemKey={`${hat.id}@1`} />
                <div><strong>{hat.name}</strong><small>{hat.detail}</small></div>
              </li>)}
            </ul>}
          </>}
        </details>)}
      </div>
    </section>}
    {questList.length > 0 && <section className="guide-section" aria-labelledby="guide-quests">
      <h2 id="guide-quests">Quests</h2>
      <details className="card guide-index" key={needle} open={!!needle}>
        <summary>Story, apprenticeships and side quests</summary>
        <p>New shades learn trades through Quests and the ferry story. Side quests appear as you learn the required skills.</p>
        <ul className="guide-spellbooks">{questList.map(q => <li key={q.title}>
          <img src={q.art} alt="" loading="lazy" width="66" height="66" />
          <div><strong>{q.title}</strong><p>{q.detail}</p></div>
        </li>)}</ul>
      </details>
    </section>}
    {seams.length > 0 && <section className="guide-section" aria-labelledby="guide-ores">
      <h2 id="guide-ores">Ore field guide</h2>
      <div className="ore-guide">{seams.map(o => <article className="card ore-entry" key={o.tier}>
        <img src={illustration(`ore-${o.tier}`)} loading="lazy" alt="" width="90" height="90" />
        <div><h3>{o.name}</h3>
          <small>Mining {o.tier} · {itemName(`scrap.${o.tier}`)}</small>
          <p>{o.lore}</p>
        </div>
      </article>)}</div>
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
    {!glimpsed && !topics.length && !stages.length && !seams.length && !questList.length && <p>No matching topics or enemies.</p>}
  </main>;
}
