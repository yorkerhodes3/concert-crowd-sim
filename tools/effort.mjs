import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function effortReport(plan, csv) {
  const rows = new Map();
  for (const [, id, base, buffered] of plan.matchAll(/^\| (M\d+): [^|]+ \|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|/gm)) {
    if (rows.has(id) || !(Number(buffered) >= Number(base) && Number(base) > 0)) throw new Error(`Invalid budget: ${id}`);
    rows.set(id, { id, budget: Number(buffered) * 3600, actual: 0 });
  }
  if (!rows.size) throw new Error('No milestone budgets found in the plan');
  const [header, ...blocks] = csv.trim().split(/\r?\n/);
  if (header !== 'milestone,start_utc,end_utc,work') throw new Error('Invalid effort ledger header');
  let lastEnd = 0;
  for (const [i, line] of blocks.entries()) {
    const fields = /^(M\d+),(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ),(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ),(.+)$/.exec(line);
    if (!fields || !rows.has(fields[1])) throw new Error(`Unknown milestone or invalid ledger row ${i + 2}`);
    const start = Date.parse(fields[2]), end = Date.parse(fields[3]);
    if (!(start >= lastEnd && end > start)) throw new Error(`Overlapping, unordered or invalid time on row ${i + 2}`);
    rows.get(fields[1]).actual += (end - start) / 1000;
    lastEnd = end;
  }
  const result = [...rows.values()];
  result.push({ id: 'Total', budget: result.reduce((s, r) => s + r.budget, 0), actual: result.reduce((s, r) => s + r.actual, 0) });
  return result.map(r => ({ ...r, overrun: Math.max(0, r.actual - r.budget) }));
}

function hms(seconds) {
  const two = n => String(n).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  console.log('Work     Actual     Buffered budget     Overrun (h:mm:ss)');
  for (const r of effortReport(read('PLAN.md'), read('effort.csv'))) {
    console.log(`${r.id.padEnd(8)} ${hms(r.actual).padEnd(11)} ${hms(r.budget).padEnd(18)} ${hms(r.overrun)}`);
  }
}
