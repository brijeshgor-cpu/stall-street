import { expect, test } from 'vitest';
import pkg from '../package.json';
import versions from '../src/versions.json';

test('the newest version comes first and matches the package', () => {
  expect(pkg.version).toBe(versions[0].version + '.0'); const n = versions.map(v => Number(v.version.split('.')[1])); expect(n).toEqual([...n].sort((a, b) => b - a)); expect(new Set(n).size).toBe(n.length);
  for (const v of versions) { expect(v.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(v.changes.length).toBeGreaterThan(0); }
});
