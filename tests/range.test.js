const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;
const ex = { vo: 95, weight: 7.13, CD: 1.2, A: 16, rho: 0.115, ao: 1100 };
const calc = (o) => F.range.calc({ ...ex, ...o });
// speed that gives a chosen value of the chart's horizontal axis
const speedFor = (X) => Math.sqrt((X * F.numeric.massOf(ex.weight) * 32.2) / (12 * ex.rho * ex.CD * ex.A));

test('Example 2A-15 steps 7 and 8', () => {
  const v = calc().values;
  near(assert, v.X, 0.40, 0.02, 'X');
  near(assert, v.Y, 0.33, 0.02, 'Y');
  near(assert, v.R, 230, 0.02, 'R');
});
test('solving the equations of motion agrees with Figure 2-252 within 10%', () => {
  for (const X of [0.05, 0.4, 1, 3, 10, 30, 100, 300, 900]) {
    const v = calc({ vo: speedFor(X) }).values;
    near(assert, v.X, X, 1e-9);
    near(assert, v.Rcheck, v.R, 0.1, `X = ${X}`);
  }
});
test('with almost no drag the range is v squared over g at 45 degrees', () => {
  const v = calc({ CD: 1e-6 }).values;
  near(assert, v.Rcheck, 95 ** 2 / 32.2, 0.001);
  near(assert, v.angle, 45, 0.03);
});
test('path starts at the ground, ends at the range and rises between', () => {
  const { path, Rcheck } = calc().values;
  assert.deepEqual(path[0], [0, 0]);
  near(assert, path.at(-1)[0], Rcheck, 1e-6);
  assert.equal(path.at(-1)[1], 0);
  assert.ok(Math.max(...path.map((p) => p[1])) > 10);
});
test('outside the chart the solved range is used and the reader is told', () => {
  for (const X of [0.005, 5000]) {
    const r = calc({ vo: speedFor(X) });
    assert.equal(r.values.Y, null);
    assert.equal(r.values.R, r.values.Rcheck);
    assert.ok(r.warnings.some((w) => w.level === 'limit' && /2-252/.test(w.text)));
  }
});
test('warns above the speed of sound only', () => {
  const sonic = (r) => r.warnings.some((w) => /speed of sound/.test(w.text));
  assert.equal(sonic(calc({ vo: 1101 })), true);
  assert.equal(sonic(calc({ vo: 1100 })), false);
});
test('bad input names the field', () => {
  assert.deepEqual(calc({ vo: NaN, A: 0 }).errors.map((e) => e.field), ['vo', 'A']);
});
