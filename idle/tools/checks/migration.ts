import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// The regular typecheck must pass first. Keep a separate shrinking allowance
// per legacy file and diagnostic code for the stricter compiler pass.
export function checkMigration(output: string, budget: Record<string, Record<string, number>>) {
  const errors: string[] = [];
  const remaining = structuredClone(budget);
  for (const line of output.split(/\r?\n/)) {
    if (!/error TS\d+:/.test(line)) continue;
    const match = line.match(/^(.+?)\(\d+,\d+\): error (TS\d+):/);
    const file = match && remaining[match[1]!.replaceAll('\\', '/')];
    const code = match?.[2];
    if (file && code && file[code]) file[code] -= 1;
    else errors.push(line);
  }
  if (errors.length) throw Error(errors.join('\n'));
  for (const [path, codes] of Object.entries(remaining)) {
    for (const [code, unused] of Object.entries(codes)) {
      if (unused > 0) throw Error(`Reduce ${path} ${code} in tsconfig.debt.json by ${unused}`);
    }
  }
}

export function strictPass(compiler = 'node_modules/typescript/bin/tsc') {
  const run = spawnSync(process.execPath, [compiler, '-p', 'tsconfig.migration.json', '--pretty', 'false'], { encoding: 'utf8' });
  if (run.error || run.status === null || (run.status !== 0 && !run.stdout.includes('error TS'))) {
    throw Error('TypeScript failed: ' + run.stderr);
  }
  checkMigration(run.stdout, JSON.parse(readFileSync('tsconfig.debt.json', 'utf8')));
}
