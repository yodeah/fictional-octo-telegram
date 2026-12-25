// The browser behind the application's storage and clock. Both look the global up at each call,
// because reaching localStorage can itself throw.

import type { Slots } from '../application/saves.ts';
import type { Clock } from '../application/session.ts';

export const browserSlots: Slots = {
  read: key => localStorage.getItem(key),
  write: (key, value) => localStorage.setItem(key, value),
  remove: key => localStorage.removeItem(key)
};

export const browserClock: Clock = () => Date.now();
