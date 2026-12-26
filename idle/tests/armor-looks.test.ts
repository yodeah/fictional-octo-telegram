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

const shade = { gender: 'Man', hair: 'Cropped', color: '#2a1a1a', skin: '#b98260', bare: false, unarmed: true };
const champion = { team: 0, kit: 'murmillo', weapon: 'gladius', spare: 'gladius', shield: null, cracks: 0, frozen: false, appearance: shade };
/** The picture with the team's main color swapped for one nothing else is painted in. */
function teamColored(spec: object, facing: number) {
  const look = sandbox.HadesSprites.looks[0], main = look.main;
  look.main = '#123456';
  try { return picture(spec, facing); } finally { look.main = main; }
}

test('GIVEN an unarmed shade WHEN its back is turned THEN team-colored cloth covers the seat', () => {
  assert.ok(teamColored({ ...champion, armor: 'leather' }, facings.back).includes('fillStyle=#123456'));
});

test('GIVEN an armor with its own skirt WHEN its back is turned THEN the cloth is cut from the armor', () => {
  const back = teamColored({ ...champion, armor: 'mail' }, facings.back);
  assert.ok(!back.includes('fillStyle=#123456'));
});

test('GIVEN an armor with a detail on its front WHEN its back is turned THEN the detail is not painted there', () => {
  const details = { sunscale: '#ffdb68', tideguard: '#d2f6ff', plate: '#d6e1dd', robes: '#be92ce', mantle: '#ffbf71' };
  for (const [armor, color] of Object.entries(details)) {
    for (const spec of [{ ...champion, armor }, { ...raider, armor }]) {
      // The shared body draws its own plate and robes.
      if ((armor === 'plate' || armor === 'robes') && spec.kit === 'raider') continue;
      assert.ok(picture(spec, facings.front).includes(`=${color}`), `${armor} from the front`);
      assert.ok(!picture(spec, facings.back).includes(`=${color}`), `${armor} from the back`);
    }
  }
});

test('GIVEN a shaved shade WHEN seen from behind THEN its ears and hairline are painted', () => {
  const from = (hair: string) => picture({ ...champion, armor: 'leather', appearance: { ...shade, hair, color: '#654321' } }, facings.back);
  assert.ok(from('Shaved').includes('strokeStyle=#654321'));
});

/** The fill colors of the torso's thirteen masses, in the order championFigure paints them. */
function torsoFills(armor: string, pose: [string, string | null, number]) {
  const spec = { ...champion, armor, appearance: { ...shade, skin: '#30e030' } };
  sandbox.HadesSprites.setResolution(61);
  sandbox.HadesSprites.setResolution(60);
  calls = [];
  sandbox.HadesSprites.get(spec, facings.front, ...pose);
  const fills = calls.filter(c => c.startsWith('fillStyle='));
  const body = `fillStyle=${sandbox.HadesPaint.armorLooks[armor].body ?? '#30e030'}`;
  // The torso's run is the one that holds the neck between masses of the armor's own color.
  const neck = fills.findIndex((c, i) => c === 'fillStyle=#30e030' && fills[i - 8] === body && fills[i + 1] === body);
  assert.ok(neck >= 8, armor);
  return fills.slice(neck - 8, neck + 5);
}

test('GIVEN each armor that covers the body WHEN its wearer lunges THEN no mass below the neck is skin', () => {
  for (const [armor, look] of Object.entries<any>(sandbox.HadesPaint.armorLooks)) {
    if (!look.body) continue;
    for (const pose of [['active', 'thrust', 0], ['stun', null, .3]] as [string, string | null, number][]) {
      assert.equal(torsoFills(armor, pose).filter(c => c === 'fillStyle=#30e030').length, 1, armor);
    }
  }
});

test('GIVEN each armor WHEN painted THEN its waist is painted in its own material', () => {
  for (const [armor, look] of Object.entries<any>(sandbox.HadesPaint.armorLooks)) {
    assert.ok(look.belly, `${armor} has no waist material`);
    const spec = { ...champion, armor };
    assert.ok(picture(spec, facings.front).includes(`Style=${look.belly[1]}`), armor);
  }
  assert.ok(!('leather' in sandbox.HadesPaint.armorLooks));
});
