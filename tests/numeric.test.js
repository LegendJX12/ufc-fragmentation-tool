const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;

test('loglog returns the end points exactly', () => {
  const p = [[1, 10], [10, 1000]];
  near(assert, F.numeric.loglog(p, 1), 10, 1e-9);
  near(assert, F.numeric.loglog(p, 10), 1000, 1e-9);
});
test('loglog is a straight line on log axes', () => near(assert, F.numeric.loglog([[1, 10], [100, 1000]], 10), 100, 1e-9));
test('loglog returns null outside the curve', () => {
  assert.equal(F.numeric.loglog([[1, 10], [10, 1000]], 0.99), null);
  assert.equal(F.numeric.loglog([[1, 10], [10, 1000]], 10.01), null);
});
test('Figure 2-7 matches the readings in Example 2A-16', () => {
  near(assert, F.numeric.loglog(F.charts.f2_7.pso, 4.05), 46, 0.02, 'Pso');
  near(assert, F.numeric.loglog(F.charts.f2_7.is, 4.05), 12, 0.05, 'is');
});
test('chart tables are complete', () => {
  assert.equal(F.charts.f2_248.length, 10);
  assert.equal(F.charts.f2_243.length, 9);
  assert.deepEqual(F.charts.f2_243.map((c) => c.distance), [5, 10, 20, 35, 50, 75, 100, 150, 200]);
  assert.equal(F.charts.f2_252.at(-1)[0], 1000);
});
test('explosive table joins Table 2-5 and Table 2-7', () => {
  const tnt = F.tables.explosives.find((e) => e.name === 'TNT');
  assert.deepEqual(tnt, { name: 'TNT', density: 0.0588, gurney: 8000, A: 0.302, B: 0.312 });
  const compB = F.tables.explosives.find((e) => e.name === 'Composition B');
  assert.deepEqual(compB, { name: 'Composition B', density: 0.0621, gurney: 9100, A: 0.214, B: 0.222 });
  const h6 = F.tables.explosives.find((e) => e.name === 'H-6');
  assert.equal(h6.gurney, null);
  assert.equal(h6.B, 0.276);
  assert.equal(F.tables.explosives.length, 12 + 13 - 4);
});
test('drag and steel tables match the guide', () => {
  assert.equal(F.tables.drag.length, 9);
  assert.equal(F.tables.drag.find((d) => d.shape.startsWith('Sphere')).CD, 0.47);
  assert.deepEqual(F.tables.steels.map((s) => s.T), [12000, 15000, 19000]);
});
test('parseNumber reads plain, signed, exponent and thousands forms', () => {
  assert.equal(F.numeric.parseNumber('1,000'), 1000);
  assert.equal(F.numeric.parseNumber(' 12,345.5 '), 12345.5);
  assert.equal(F.numeric.parseNumber('1.2e-3'), 0.0012);
  assert.equal(F.numeric.parseNumber('-4'), -4);
  assert.equal(F.numeric.parseNumber(7.5), 7.5);
});
test('parseNumber rejects anything ambiguous', () => {
  for (const bad of ['', ' ', 'abc', '1,5', '1,00', '12 in', null, undefined, 'Infinity']) {
    assert.ok(Number.isNaN(F.numeric.parseNumber(bad)), `should reject ${JSON.stringify(bad)}`);
  }
});
