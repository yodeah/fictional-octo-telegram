import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SPRITES } from './sprite-harness.ts';

const HadesData = createRequire(import.meta.url)('../public/engine/data.js');

// The painter is a browser script; posing a rig only needs canvases to exist, not to paint.
function loadSprites() {
  const root: any = { HadesData };
  const canvas = () => ({ getContext: () => ({}) });
  for (const name of SPRITES) {
    new Function('document', readFileSync(new URL(`../public/engine/${name}.js`, import.meta.url), 'utf8'))
      .call(root, { createElement: canvas });
  }
  return root.HadesSprites;
}

test('GIVEN a staggered fighter WHEN rigged with any weapon THEN no point goes through the sand', () => {
  const Sprites = loadSprites();
  for (const weapon of Object.keys(HadesData.weapons)) {
    for (const [kit, look] of [['murmillo'], ['murmillo', 'new'], ['sagittarius'], ['duelist']]) {
      for (let d = 0; d < Sprites.DIRECTIONS; d++) {
        for (let i = 0; i < 24; i++) {
          const { j } = Sprites.rig({ kit, rig: look, weapon }, d / Sprites.DIRECTIONS * Math.PI * 2, 'stun', null, i / 24);
          const tip = j.handR[2] + j.aim[2] * Sprites.weaponLength[weapon];
          assert.ok(tip >= 0, `${weapon} ${kit} ${look ?? ''} facing ${d} frame ${i}: tip at ${tip.toFixed(2)}`);
        }
      }
    }
  }
});
