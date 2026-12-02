import { skillNames } from '../rules/skillUnlocks.ts';

export const workshopStations = ['smithing', 'mining', 'fishing', 'cooking', 'enchanting'] as const;
export type WorkshopStation = typeof workshopStations[number];
export const stationLabel = (station: WorkshopStation) => station === 'enchanting' ? 'Enchanting' : skillNames[station];

export function workshopStationFor(value: string | undefined) {
  return workshopStations.find(station => station === value);
}

export const workshopHref = (station?: WorkshopStation) => station ? `#grind/workshop/${station}` : '#grind/workshop';
export const workshopItemHref = (station: WorkshopStation, key: string) => `${workshopHref(station)}/item/${encodeURIComponent(key)}`;
