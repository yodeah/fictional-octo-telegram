// Energy, shared by the Gloam (rules/pk.ts) and the Catacombs (rules/delve.ts): a point returns every
// ENERGY_HOURS up to ENERGY_MAX. It lives on shade.pk, where the Gloam first kept it.

import type { PkState, Shade } from './shade.ts';

const HOUR = 3600000, DAY = 24 * HOUR;
/** A point returns every ENERGY_HOURS, and it stops at ENERGY_MAX, so a shade that stays away wastes the
 * points it could have spent. */
export const ENERGY_MAX = 6;
export const ENERGY_HOURS = 3;
/** The first visit to the Gloam each UTC day adds this much, even above ENERGY_MAX until it is spent. */
export const DAILY_ENERGY = 2;

export function pkState(shade: Shade, now: number): PkState {
  const pk = shade.pk ??= { energy: ENERGY_MAX, energyAt: now, markedUntil: 0, attacked: false, n: 0, won: 0, lost: 0, taken: 0, robbed: {} };
  // Saves from the daily grudges carry what was left of them over as energy.
  pk.energy ??= Math.min(ENERGY_MAX, pk.grudges ?? ENERGY_MAX);
  pk.energyAt ??= now;
  const step = ENERGY_HOURS * HOUR;
  if (pk.energy >= ENERGY_MAX) pk.energyAt = now; // a daily bonus above the cap stays until spent
  else if (now > pk.energyAt) {
    const gained = Math.floor((now - pk.energyAt) / step);
    pk.energy = Math.min(ENERGY_MAX, pk.energy + gained);
    pk.energyAt = pk.energy >= ENERGY_MAX ? now : pk.energyAt + gained * step;
  }
  return pk;
}

/** Takes cost Energy, or takes nothing and returns false. Spending from a full bar starts the clock. */
export function spendEnergy(shade: Shade, cost: number, now: number): boolean {
  const pk = pkState(shade, now);
  if (pk.energy < cost) return false;
  if (pk.energy >= ENERGY_MAX) pk.energyAt = now;
  pk.energy -= cost;
  return true;
}

/** Whether the bar is full, without touching the save. */
export function energyFull(shade: Shade, now: number): boolean {
  const pk = shade.pk;
  if (!pk) return true;
  const have = pk.energy ?? Math.min(ENERGY_MAX, pk.grudges ?? ENERGY_MAX);
  return have + Math.max(0, Math.floor((now - (pk.energyAt ?? now)) / (ENERGY_HOURS * HOUR))) >= ENERGY_MAX;
}

/** The daily login bonus: returns the Energy added, or 0 if today's was already claimed. A shade's
 * first day only starts the clock, so the first bonus arrives on the next UTC day. */
export function claimDailyEnergy(shade: Shade, now: number): number {
  const pk = pkState(shade, now);
  const today = Math.floor(now / DAY);
  const last = pk.bonusDay;
  pk.bonusDay = today;
  if (last === undefined || today <= last) return 0;
  pk.energy += DAILY_ENERGY;
  pk.energyAt = now;
  return DAILY_ENERGY;
}

/** Milliseconds until the next energy point, or 0 when full. */
export function energyIn(shade: Shade, now: number): number {
  const pk = pkState(shade, now);
  return pk.energy >= ENERGY_MAX ? 0 : Math.max(0, pk.energyAt + ENERGY_HOURS * HOUR - now);
}
