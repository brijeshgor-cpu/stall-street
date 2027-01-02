import { execSync } from 'node:child_process';
import { expect, test } from 'vitest';

test("no other game's name appears anywhere we publish", () => {
  const name = ['lemonade', 'tycoon'].join(' '), hits = execSync(`git grep -il --untracked "${name}" || true`, { encoding: 'utf8' }).trim();
  expect(hits).toBe('');
});
