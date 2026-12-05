import { enemyById, zones, type LocationId } from './enemies.ts';
import { crossing } from './quests.ts';
import type { Shade } from './shade.ts';

export const locationInfo = (id: string) => zones.find(zone => zone.id === id);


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
