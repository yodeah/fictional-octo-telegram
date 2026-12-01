import { enemyById, zones, type LocationId } from './enemies.ts';
import { crossing } from './quests.ts';
import { note, type Shade } from './shade.ts';

export const locationInfo = (id: string) => zones.find(zone => zone.id === id);

export const forgeChapter = {
  title: 'The Last Ember',
  kills: 10,
  story: 'The Iron Widow points to a brazier full of cold ash. “Ten souls to stoke it. When it burns, watch where the smoke goes.”',
  completed: 'In the smoke you smell bread from a street above the arena. Then the coals go black. Beyond them, a stair sinks into the Garden.'
};

export const locationOf = (shade: Shade): LocationId =>
  shade.location ?? enemyById(shade.hunt ?? '')?.zone ?? 'temple';

export function locationOpen(shade: Shade, id: LocationId): boolean {
  if (id === 'temple') return true;
  if (id === 'garden') return shade.deepestLocation === 'garden';
  return !!shade.deepestLocation || (shade.crossingChapter ?? 0) >= crossing.length;
}

export function locationGate(shade: Shade, id: LocationId): string | null {
  if (locationOpen(shade, id)) return null;
  return id === 'forge' ? 'Finish The Last Crossing' : 'Complete The Last Ember in the Forge';
}

/** Keep an older shade's active hunt and any already assigned Slayer task within reach. */
export function restoreLocation(shade: Shade) {
  if (shade.location) return;
  shade.location = locationOf(shade);
  const taskZone = enemyById(shade.task?.enemy ?? '')?.zone;
  if (shade.location === 'garden' || taskZone === 'garden') shade.deepestLocation = 'garden';
  else if (shade.location === 'forge' || taskZone === 'forge') shade.deepestLocation = 'forge';
}

export const forgeChapterReady = (shade: Shade) =>
  !locationOpen(shade, 'garden') && (shade.forgeKills ?? 0) >= forgeChapter.kills;

export function claimForgeChapter(shade: Shade, now: number): string | null {
  if (locationOf(shade) !== 'forge' || !forgeChapterReady(shade)) return 'The Last Ember is not ready to claim here.';
  shade.deepestLocation = 'garden';
  note(shade, now, 'info', 'The Last Ember is lit. The stair to the Elysian Garden opens.');
  return null;
}
