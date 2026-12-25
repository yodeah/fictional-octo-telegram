// Every armor has its own look on the shared bodies (sprites-body.js figure). Node has no canvas, so these
// bake sprites on a stand-in that writes down each drawing call: two armors that paint the same
// picture make the same list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { contactSheetData } from '../tools/contact-sheet-data.ts';
import { SPRITES } from './sprite-harness.ts';

let calls: string[] = [];
const plain = (v: unknown) => typeof v === 'number' ? Math.round(v * 10) / 10 : typeof v === 'object' ? '' : v;
const context = () => new Proxy({} as Record<string, unknown>, {
  get: (target, name: string) => name in target ? target[name] : (...args: unknown[]) => {
    calls.push(`${name}(${args.map(plain)})`);
    return { addColorStop() {} };
  },
  set: (target, name: string, value) => {
    calls.push(`${name}=${plain(value)}`);
    target[name] = value;
    return true;
  }
});
const sandbox = createContext({
  performance, document: { createElement: () => { const g = context(); return { width: 0, height: 0, getContext: () => g }; } }
});
for (const file of ['data', ...SPRITES]) runInContext(readFileSync(new URL(`../public/engine/${file}.js`, import.meta.url), 'utf8'), sandbox);
const armors: string[] = Object.keys(sandbox.HadesData.armors);

const facings = { front: Math.PI / 2, side: 0, back: -Math.PI / 2 };
function picture(spec: object, facing: number) {
  // A new resolution empties the frame cache, so every call is painted again.
  sandbox.HadesSprites.setResolution(61);
  sandbox.HadesSprites.setResolution(60);
  calls = [];
  sandbox.HadesSprites.get(spec, facing, 'idle', null, 0);
  return calls.join(';');
}
const raider = { team: 1, kit: 'raider', weapon: 'axe', spare: 'axe', shield: 'buckler', cracks: 0, frozen: false };

test('no two armors give the same picture on a shared body', () => {
  for (const [side, facing] of Object.entries(facings)) {
    const seen = new Map<string, string>();
    for (const armor of armors) {
      const drawn = picture({ ...raider, armor }, facing);
      assert.equal(seen.get(drawn), undefined, `${armor} looks like ${seen.get(drawn)} from the ${side}`);
      seen.set(drawn, armor);
    }
  }
});

test('each hunt enemy shows its own armor', () => {
  for (const { key, portrait } of contactSheetData().enemies) {
    const spec = portrait as { armor: string };
    // The Tollkeeper is not hunted, and wears only his gown.
    if (key === 'tollkeeper' || spec.armor === 'leather') continue;
    for (const [side, facing] of Object.entries(facings)) {
      assert.notEqual(picture(spec, facing), picture({ ...spec, armor: 'leather' }, facing), `${key} from the ${side}`);
    }
  }
});
