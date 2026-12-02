// Save codes: the whole shade as one line of text, so a gladiator can move between a phone and a
// laptop (copy the code on one, paste it on the other). The save lives only on the device, so this
// is the one way to carry it; there is no account to restore from.

import type { Shade } from './shade.ts';

const PREFIX = 'AO1.';

const toBase64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64 = (code: string) => {
  const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
};

export const exportCode = (shade: Shade): string => PREFIX + toBase64(JSON.stringify(shade));

/** The shade in a code, or a message saying what is wrong with it. */
export function importCode(text: string): Shade | string {
  const code = text.replace(/\s+/g, '');
  if (!code.startsWith(PREFIX)) return 'That is not an Ash & Obol save code. It should start with AO1.';
  let shade: Shade;
  try { shade = JSON.parse(fromBase64(code.slice(PREFIX.length))); } catch { return 'The code is damaged. Copy it again in full.'; }
  const ok = shade && shade.v === 1 && typeof shade.name === 'string' && typeof shade.level === 'number'
    && typeof shade.stats === 'object' && !!shade.stats && typeof shade.pack === 'object' && !!shade.pack && typeof shade.purse === 'number';
  return ok ? shade : 'The code is not a complete gladiator.';
}
