import type { Action, Result } from '../application/session.ts';
import type { Game } from '../state/store.ts';

/** Commits one action and says why not, or what `success` makes of the saved value. */
export function perform<T>(game: Game, say: (message: string | null) => void, action: Action<T>,
  success?: (value: T) => string | null): Result<T> {
  const result = game.execute(action);
  say(result.ok ? success?.(result.value) ?? null : result.error);
  return result;
}
