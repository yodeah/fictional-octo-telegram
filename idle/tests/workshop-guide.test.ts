import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, encyclopedia, textOf, type Node } from './encyclopedia-harness.ts';

const topics = (page: Node) => all(page, n => n.props.className === 'card guide-topic')
  .map(card => textOf(all(card, n => n.type === 'summary')[0]!));
const workshopTopics = ['Fish and cook', 'Mining', 'Smithing', 'The forge queue', 'Fishing, Cooking and rations',
  'Enchanting', 'Gems and sockets', 'Reinforcing weapons'];

test('GIVEN an empty search WHEN the Encyclopedia opens THEN Workshop articles keep their places among the others', async () => {
  const titles = topics((await encyclopedia()).page);
  assert.equal(titles.length, 53);
  assert.deepEqual(workshopTopics.map(title => titles.indexOf(title)), [5, 25, 26, 27, 28, 32, 48, 49]);
});

test('GIVEN a deep link with a search term WHEN the Encyclopedia opens THEN it shows the matching Workshop articles in order', async () => {
  const found = async (term: string) => {
    const { page } = await encyclopedia('#encyclopedia/' + encodeURIComponent(term));
    assert.equal(all(page, n => n.type === 'input')[0]!.props.value, term);
    return topics(page);
  };
  assert.deepEqual(await found('smithing'), ['Fish and cook', 'Smithing', 'The forge queue', 'Gems and sockets', 'Reinforcing weapons']);
  assert.deepEqual(await found('mining'), ['Arm your gladiator', 'Mining']);
  assert.deepEqual(await found('Fishing, Cooking'), ['Fishing, Cooking and rations']);
  assert.deepEqual(await found('zzzz'), []);
});

test('GIVEN the optional tour WHEN its lessons are listed THEN each keeps its step and the fishing lesson opens its station', async () => {
  const { lessons, page } = await encyclopedia();
  assert.deepEqual(lessons.map(l => l.station ? `${l.tab}/${l.station}` : l.tab),
    ['hunt', 'shade', 'pack', 'sutler', 'hunt', 'workshop/fishing', 'slayer', 'pit', 'gloam', 'board']);
  assert.equal(lessons[5]!.title, 'Fish and cook');
  const links = all(page, n => n.type === 'a').map(a => a.props.href);
  assert.ok(links.includes('#grind/tutorial') && links.includes('#grind/workshop'));
});

const source = (file: string) => readFileSync(new URL('../src/ui/' + file, import.meta.url), 'utf8');
const stylesheets = () => [...source('style.css').matchAll(/^@import '\.\/(.+\.css)';$/gm)].map(match => match[1]!);
/** The styles as the build reads them: the entry with each import in its place. */
const cascade = () => source('style.css').replace(/^@import '\.\/(.+\.css)';$/gm, (_, file: string) => source(file));

test('GIVEN the stylesheet entry WHEN its imports are read in order THEN Workshop rules keep their place in the cascade', () => {
  const css = cascade();
  const places = ['\n.mana-readout', '\n.workshop {', '\n.quest-card {', '\n.workshop-recipe {', '\n  .item-grid { grid-template-columns: repeat(2',
    '\n.skill-next {', '\n.seam-choice {', '\n.errand button', '\n.forge-queue {', '\n.technique-arena {'].map(rule => css.indexOf(rule));
  assert.ok(places.every((at, i) => at >= 0 && at > (places[i - 1] ?? -1)), places.join(' '));
  for (const file of ['style.css', ...stylesheets()]) assert.ok(source(file).split('\n').length <= 1000, file);
});
