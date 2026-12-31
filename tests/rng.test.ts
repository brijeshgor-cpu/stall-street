import { expect, it } from 'vitest';
import { rngFor } from '../src/sim/rng';

it('is even-handed between streams, days and neighbouring seeds', () => {
  for (const key of ['bot', 'rival', 'crowd', 'weather']) for (const draw of [0, 1, 2]) {
    let sum = 0;
    for (let s = 0; s < 500; s++) for (let d = 1; d <= 8; d++) { const r = rngFor(s, d, key, 0); for (let i = 0; i < draw; i++) r(); sum += r(); }
    expect(Math.abs(sum / 4000 - 0.5), `${key} ${draw}`).toBeLessThan(0.018); // four standard errors
  }
});
