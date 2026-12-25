// The art contact sheet (tools/contact-sheet.html) draws enemies from a written list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contactSheetScript, DATA_FILE } from '../tools/contact-sheet-data.ts';

test('the contact sheet enemy list is up to date', () => {
  assert.equal(readFileSync(DATA_FILE, 'utf8'), contactSheetScript(), 'run: node tools/contact-sheet-data.ts');
});
