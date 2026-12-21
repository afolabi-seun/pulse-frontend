import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Every dropdown is the searchable one, so they all look and behave the same: type to filter, same menu, same keys.
// A plain <select> is not used anywhere in the app's own screens.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'test' || name === '__tests__' ? [] : sourceFiles(path);
    return path.endsWith('.tsx') && !path.includes('.test.') ? [path] : [];
  });
}

describe('dropdowns', () => {
  it('use the searchable dropdown, not a plain <select>', () => {
    const root = join(__dirname, '..');
    const offenders: string[] = [];
    for (const file of sourceFiles(root)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/<select[\s>]/g)) {
        const line = text.slice(0, match.index).split('\n').length;
        offenders.push(`${relative(root, file)}:${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
