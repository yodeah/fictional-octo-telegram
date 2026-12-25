// The Encyclopedia's Workshop articles. The Encyclopedia places each group among the other topics; an
// article added to a group needs no change there.
import { ENCHANT_MAGIC } from '../../rules/enchant.ts';
import { MAX_PLUS, PLUS_POWER } from '../../rules/gear.ts';
import { FISHING_INTERVAL, FOOD_HEAL, MEAL_RULE } from '../../rules/supplies.ts';
import { breakChance, FORGE_BATCH, forgeSeconds, METAL_COST, MINING_INTERVAL } from '../../rules/trades.ts';
import { illustration } from '../GuideArt.ts';
import type { WorkshopStation } from '../workshopRoutes.ts';

// The lookup is typed as possibly empty, but every station has its painting.
const art = (id: string) => String(illustration(id));

interface Article { art: string; title: string; text: string }
interface WorkshopGuide {
  /** The tour's step that opens a Workshop station. */
  lesson: Article & { tab: 'workshop'; station: WorkshopStation };
  /** Gathering, forging and cooking, in reading order. */
  trades: Article[];
  enchanting: Article;
  /** What the smithy does to a weapon already made. */
  weapons: Article[];
}

export const workshopGuide: WorkshopGuide = {
  lesson: { tab: 'workshop', station: 'fishing', art: art('fishing'), title: 'Fish and cook', text: 'Earn 20 Smithing XP and claim A Line in the Black in Quests. Start fishing at the Workshop’s Fishing station. After your first fish reaches the Pack, claim The Ashen Hearth in Quests, then cook and choose rations at the Cooking station. ' + MEAL_RULE },
  trades: [
    { art: art('mining'), title: 'Mining', text: `Claim Sound the landing after your first three kills to unlock Mining in the Workshop. Choose a seam and a piece goes straight to your Pack every ${MINING_INTERVAL / 1000} seconds, including while you’re away. Each piece earns 5 × the seam’s tier in XP. Each rank opens the next seam. Mining pauses while the Pack has no room.` },
    { art: art('smithing'), title: 'Smithing', text: `Collect four pieces of bronze, then claim The Anvil’s Due in Quests. Choose a metal and pattern in the Workshop. A standard recipe uses ${METAL_COST} pieces of that metal and awards 20 × its tier in Smithing XP. Quest patterns use ${METAL_COST * 2}. Each Smithing rank opens the next metal for forging. Check the finished item’s combat stat requirement before equipping it. Forged gear is for wearing, not for selling: the Sutler pays only 1.5 times what its scrap would sell for raw.` },
    { art: art('smithing'), title: 'The forge queue', text: `Forging takes time. Choose a metal, a pattern and how many (up to ${FORGE_BATCH}), then Start forging: the scrap is paid at once and one piece lands in your Pack when its time is up, about ${forgeSeconds(1)} seconds for a bronze piece and ${forgeSeconds(2) - forgeSeconds(1)} more for each metal above it, double for a quest weapon. The anvil keeps working while you hunt, and while you are away. A new shade has one order at a time. After your second day the smith offers The Second Anvil in Quests, and finishing it opens a second slot: that order starts the moment the first is done. With two orders, Swap orders trades their places: the piece in hand starts over and finished pieces stay. Cancel an order to take back the scrap for every piece not yet made. While an order is on the anvil, a line on Hunt counts it down and opens Smithing. If your Pack is full, the finished piece waits, the Workshop shows a ! and the line on Hunt says Anvil paused and opens the Pack. Reinforcing and setting gems are still instant.` },
    { art: art('cooking'), title: 'Fishing, Cooking and rations', text: `Choose a fish at the Fishing station and one goes straight to your Pack every ${FISHING_INTERVAL / 1000} seconds, even while away. Fishing pauses while the Pack has no room. Fishing and Cooking each have 8 ranks, one per fish. Cooking a fish at its own rank burns it a third of the time, and never three ranks above. Cooked fish heal, from the first to the eighth: ${FOOD_HEAL.slice(1).join(', ')} life. Pick your next meal on Hunt or at the Workshop’s Cooking station, where it is shown apart from your current meal. ${MEAL_RULE} A fed shade rests less, and a hard enemy takes less of its life. Food chosen during an unfed hunt is eaten when you switch targets, or stop and start again. If your chosen food runs out, the next hunt runs unfed. Hunts that would take more than three quarters of your life a kill are risky and marked so, never locked: the worse the odds, the likelier a fall, up to Deadly. Rations are not used in duels, the Pit or PK.` }
  ],
  enchanting: { art: art('enchanting'), title: 'Enchanting', text: `The Lantern Rite quest unlocks enchanting in the Workshop. With Magic ${ENCHANT_MAGIC}, bind one enchantment into a weapon of Grave-steel or better: Ember adds 8% weapon power, Seer adds 12% accuracy. It costs soul essence (the metal’s tier + 2), 3 scrap of the weapon’s metal and 100 × tier × tier obols. A new enchantment replaces the old. Champion weapons take none. The Sutler pays nothing extra for an enchantment.` },
  weapons: [
    { art: art('smithing'), title: 'Gems and sockets', text: 'Hunts can drop a copy of the enemy’s weapon with one gem socket, very rarely three, and the drops on each enemy’s card show the odds. Buy gems at the Grand Exchange on the Sutler tab from level 10: Ruby for power, Sapphire for accuracy, Onyx for a little of both. Set them at the Workshop’s Smithing station under Set gems. A gem is permanent, and a socketed weapon can never be sold or salvaged. Rivals see your primary weapon, shield and armor in the Gloam, but a secondary weapon only shows on your model, so a gemmed blade can wait there.' },
    { art: art('smithing'), title: 'Reinforcing weapons', text: `Choose an owned weapon in the Workshop and reinforce it in one step. Each level adds ${Math.round(PLUS_POWER * 100)}% weapon power, up to +${MAX_PLUS}, and costs twice the target level in material of the weapon’s own tier. Reinforcement is safe through your Smithing rank. One step beyond can shatter the weapon and spend the materials. At rank 1, attempting +2 has a ${Math.round(breakChance(2) * 100)}% chance to shatter. Reinforce to hit harder, not to sell: the Sutler pays for the plain weapon plus 1.5 times what the scrap would sell for raw.` }
  ]
};
