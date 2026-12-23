// Recomputes every issue's tags from its status and dependencies, writes the state into the Issue column of
// ideas.md and fighting-ideas.md, then prints the queue.
// Usage: node issues/update.mjs [folder]   (rules: AGENTS.md, "Issues")
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2] ?? dirname(fileURLToPath(import.meta.url));
const statuses = ['open', 'in-progress', 'done', 'failed', 'on-hold'];
const issues = new Map();
const errors = [];

for (const file of readdirSync(dir).filter((f) => /^\d+-.*\.md$/.test(f)).sort()) {
  const text = readFileSync(join(dir, file), 'utf8');
  const head = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
  const field = (name) => head?.match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'm'))?.[1].trim();
  const status = field('status');
  const deps = field('depends_on')?.match(/^\[([\d\s,]*)\]$/)?.[1];
  const id = parseInt(file, 10);
  const priority = Number(field('priority') || NaN);
  if (!head || !statuses.includes(status) || deps === undefined || field('tags') === undefined || !field('title') || !Number.isFinite(priority)) {
    errors.push(`${file}: needs title, status (${statuses.join(', ')}), depends_on: [ids], priority (a number) and tags`);
  } else if (issues.has(id)) {
    errors.push(`${file}: number ${id} is already used by ${issues.get(id).file}`);
  } else {
    issues.set(id, { id, file, text, status, priority, tokens: field('tokens') ?? '', title: field('title'), deps: deps.split(',').filter((d) => d.trim()).map(Number) });
  }
}

const state = new Map();
function visit(issue, path) {
  if (state.get(issue.id) === 'ok') return;
  if (state.get(issue.id) === 'seen') return errors.push(`dependency cycle: ${[...path, issue.id].join(' -> ')}`);
  state.set(issue.id, 'seen');
  for (const d of issue.deps) {
    if (issues.has(d)) visit(issues.get(d), [...path, issue.id]);
    else errors.push(`${issue.file}: depends on ${d}, which does not exist`);
  }
  state.set(issue.id, 'ok');
}
for (const issue of issues.values()) visit(issue, []);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const count = {};
const byPriority = [...issues.values()].sort((a, b) => b.priority - a.priority || a.id - b.id);
for (const issue of byPriority) {
  const waiting = issue.deps.filter((d) => issues.get(d).status !== 'done');
  const tags = issue.status === 'done' ? ['done']
    : ['open-issue', issue.status !== 'open' ? issue.status : waiting.length ? 'blocked' : 'ready'];
  const text = issue.text.replace(/^tags:.*$/m, `tags: [${tags.join(', ')}]`);
  if (text !== issue.text) writeFileSync(join(dir, issue.file), text);
  const kind = tags.at(-1);
  count[kind] = (count[kind] ?? 0) + 1;
  issue.state = tags[1] === 'blocked' ? `blocked by ${waiting.join(', ')}` : kind;
  if (issue.status === 'done') continue;
  const why = tags[1] === 'blocked' ? ` (waits for ${waiting.join(', ')})` : '';
  console.log(`${tags[1].padEnd(11)} ${String(issue.priority).padStart(5)}  ${issue.tokens.padStart(4)}  ${issue.file}  ${issue.title}${why}`);
}

// A backlog row ends in "[103](issues/103-name.md) ready |"; only that last column is rewritten.
for (const name of ['ideas.md', 'fighting-ideas.md']) {
  const path = join(dir, '..', name);
  if (!existsSync(path)) continue;
  const text = readFileSync(path, 'utf8');
  const next = text.replace(/ \[(\d+)\]\(issues\/[^)|]*\)[^|\n]*\|$/gm, (cell, n) => {
    const issue = issues.get(Number(n));
    return issue ? ` [${n}](issues/${issue.file}) ${issue.state} |` : cell;
  });
  if (next !== text) writeFileSync(path, next);
}

const done = count.done ?? 0;
const rest = ['ready', 'blocked', 'in-progress', 'failed', 'on-hold'].map((k) => `${count[k] ?? 0} ${k}`);
console.log(`\nProgress: ${done} of ${issues.size} done, ${issues.size - done} left (${rest.join(', ')})`);
