import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// A dropdown over data that can grow (people, projects, sprints, teams, roles, departments) must be the searchable
// one. A plain <select> is fine only for the short fixed lists named below.
const FIXED_LISTS = /PRIORITIES|STATUSES|WIKI_CATEGORIES|DAY_OPTIONS|metricOptions|taskTypes|taskStatuses|\bscale\b|scopes|selectableScopes|\[1, 2, 3, 4, 5\]|\boptions\.map/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'test' || name === '__tests__' ? [] : sourceFiles(path);
    return path.endsWith('.tsx') && !path.includes('.test.') ? [path] : [];
  });
}

describe('dropdowns over long lists', () => {
  it('use the searchable dropdown, not a plain <select>', () => {
    const root = join(__dirname, '..');
    const offenders: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/<select[\s\S]*?<\/select>/g)) {
        if (/\.map\(/.test(match[0]) && !FIXED_LISTS.test(match[0])) {
          const line = text.slice(0, match.index).split('\n').length;
          offenders.push(`${relative(root, file)}:${line}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
