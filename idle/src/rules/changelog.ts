// The entries of CHANGELOG.md that the start screen shows. An entry starts with a timestamped heading,
// `### 2026-12-23 07:42 +0100 · Title`, and runs to the next heading. The older dated bullet lists
// have no such heading and are left out. vite.config.ts runs this at build time.
export interface ChangelogEntry { time: string; title: string; paragraphs: string[] }

const heading = /^### (\d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{4}) · (.+)$/;

export function changelogEntries(markdown: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  for (const block of markdown.split(/^(?=##)/m)) {
    const [first, ...rest] = block.split('\n');
    const match = heading.exec(first!.trim());
    if (!match) continue;
    const paragraphs = rest.join('\n').split(/\n\s*\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
    entries.push({ time: match[1]!, title: match[2]!, paragraphs });
  }
  return entries;
}
