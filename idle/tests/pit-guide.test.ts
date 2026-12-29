import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, encyclopedia, textOf, type Node } from './encyclopedia-harness.ts';

const topics = (page: Node) => all(page, n => n.props.className === 'card guide-topic')
  .map(card => textOf(all(card, n => n.type === 'summary')[0]!));

test('GIVEN an empty search WHEN the Encyclopedia opens THEN the Pit article sits between its neighbours, ahead of the shared boons', async () => {
  const titles = topics((await encyclopedia()).page);
  const at = titles.indexOf('Read the odds');
  assert.deepEqual(titles.slice(at - 1, at + 2), ['Take a Slayer task', 'Read the odds', 'Enter the Gloam']);
  assert.ok(titles.indexOf('Boons') > at + 1);
});

test('GIVEN the Pit screen help link WHEN the Encyclopedia opens on it THEN only the Pit article is shown with its painting', async () => {
  const { page } = await encyclopedia('#encyclopedia/' + encodeURIComponent('Read the odds'));
  assert.equal(all(page, n => n.type === 'input')[0]!.props.value, 'Read the odds');
  assert.deepEqual(topics(page), ['Read the odds']);
  assert.equal(all(page, n => n.type === 'img')[0]!.props.src, 'ui/art/guide/cinder-pit.webp');
});

test('GIVEN a deep link about the Pit WHEN the Encyclopedia opens THEN every article naming it is listed in order', async () => {
  const { page } = await encyclopedia('#encyclopedia/' + encodeURIComponent('Cinder Pit'));
  assert.deepEqual(topics(page), ['Read the odds', 'Boons']);
});

test('GIVEN the optional tour WHEN the Pit step comes between Slayer and the Gloam THEN it explains the stake', async () => {
  const { lessons } = await encyclopedia();
  const at = lessons.findIndex(l => l.tab === 'pit');
  const step = lessons[at]!;
  assert.deepEqual(lessons.slice(at - 1, at + 2).map(l => l.tab), ['slayer', 'pit', 'gloam']);
  assert.deepEqual([step.station, step.title], [undefined, 'Read the odds']);
  assert.match(step.text, /^The Cinder Pit offers wagers on other fighters\..*You can watch without staking\.$/);
});

const source = (file: string) => readFileSync(new URL('../src/ui/' + file, import.meta.url), 'utf8');
/** The styles as the build reads them: the entry with each import in its place. */
const cascade = () => source('style.css').replace(/^@import '\.\/(.+\.css)';$/gm, (_, file: string) => source(file));

test('GIVEN the stylesheet entry WHEN its imports are read in order THEN Pit rules keep their place among the shared ones', () => {
  const css = cascade();
  const places = ['\n.update span', '\n.pit .card', '\n.pit-side .boon', '\n.watch .boons', '\n.pit-boons {', '\n.pit-side.on::after',
    '\n.chips button', '\n.wide {', '\n.pit-more {', '\n@media (max-width: 480px) { .seg', '\n.targets {', '\n.fold > summary',
    '\n.loadout-layout'].map(rule => css.indexOf(rule));
  assert.ok(places.every((at, i) => at >= 0 && at > (places[i - 1] ?? -1)), places.join(' '));
});
