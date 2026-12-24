const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;
const S = () => F.secondary;
const air = { ao: 1100, po: 14.7, rho: 0.115 };
const rod = () => ({ ...S().object('rodSide', { r: 1, len: 8 }), weight: 7.13 });
const ex15 = () => ({ W: 15, chargeShape: 'sphere', Re: 0.33, R: 1, ground: true, ...air, object: rod() });
const ex16 = () => ({ ...ex15(), Re: 0.33, R: 10 });
const ex17 = { T: 12000, rhof: 490, support: 'cantilever', section: 'round', b: 2, L: 8, impulseMode: 'enter', i: 1667 };
const has = (r, level, re) => r.warnings.some((w) => w.level === level && re.test(w.text));

test('object properties come from the shape', () => {
  const o = S().object('rodSide', { r: 1, len: 8 });
  assert.deepEqual([o.A, o.H, o.X, o.CD, o.beta, o.Rt], [16, 2, 1, 1.2, Math.PI / 4, 1]);
  near(assert, S().object('sphere', { r: 2 }).A, 4 * Math.PI, 1e-12);
  assert.equal(S().object('sphere', { r: 2 }).beta, 2 / 3);
  assert.deepEqual(S().object('cube', { s: 3 }), { A: 9, H: 3, X: 0, CD: 1.05, beta: 1, Rt: 1.5, volume: 27 });
  assert.equal(S().object('bar', { b: 4, len: 30, h: 2 }).CD, 2.05);
  assert.equal(S().object('bar', { b: 4, len: 30, h: 2 }).volume, 240);
});
test('Example 2A-15: the chart-based values are the guide’s answers', () => {
  const v = S().loose(ex15()).values;
  assert.equal(v.regime, 'equation');
  near(assert, v.iChart, 1667, 0.01, 'impulse');
  near(assert, v.M, 18450, 0.001, 'mass');
  near(assert, v.voChart, 95, 0.01, 'speed');
});
test('Example 2A-15: the equations give 25% more and the reader is told why', () => {
  const r = S().loose(ex15());
  near(assert, r.values.i / r.values.iChart, 1.255, 0.005);
  near(assert, r.values.vo, 119.5, 0.005);
  assert.ok(has(r, 'conflict', /2-250/));
  assert.ok(has(r, 'conflict', /twice/));
  near(assert, r.values.voOnce, r.values.vo / (Math.PI / 4), 1e-9);
});
test('Example 2A-16: far from the charge', () => {
  const r = S().loose(ex16());
  assert.equal(r.values.regime, 'far');
  near(assert, r.values.pso, 46, 0.02);
  near(assert, r.values.is, 29.6, 0.05);
  near(assert, r.values.xAxis, 1.13, 0.05);
  near(assert, r.values.vbar, 7.5, 0.04); // the example rounds its Figure 2-7 readings
  near(assert, r.values.vo, 5.43, 0.04);
  assert.ok(has(r, 'conflict', /2-248/));
  assert.ok(has(r, 'limit', /past the end/));
});
test('Figure 2-248 read at the example’s own coordinates gives the example’s 7.5', () => {
  near(assert, S().readSpeedChart(1.13, 3.13).v, 7.5, 0.01);
});
test('reading past a curve end stays within 15% of a curve left out of the data', () => {
  const all = F.charts.f2_248;
  const ten = all.find((c) => c.v === 10).points;
  F.charts.f2_248 = all.filter((c) => c.v < 10);
  try {
    for (const x of [4.01, 10, 50, 200, 1000]) {
      const r = S().readSpeedChart(x, F.numeric.loglog(ten, x));
      assert.equal(r.beyond, true);
      near(assert, r.v, 10, 0.15, `x = ${x}`);
    }
  } finally { F.charts.f2_248 = all; }
});
test('the flat left side of Figure 2-248 is readable down to the edge of the chart', () => {
  // The lower curves start at 0.3 to 1.7; the chart itself starts at 0.2.
  for (const [x, y] of [[0.35, 0.05], [0.22, 0.05], [0.6, 0.01], [0.22, 1]]) {
    const r = S().readSpeedChart(x, y);
    assert.ok(r, `${x}, ${y}`);
    assert.equal(r.beyond, true, `${x}, ${y}`);
  }
  near(assert, S().readSpeedChart(0.35, 0.05).v, S().readSpeedChart(0.51, 0.05).v, 0.1);
  assert.equal(S().readSpeedChart(0.19, 1), null);
  assert.equal(S().readSpeedChart(50, 0.05).beyond, false);
});
test('speed read from Figure 2-248 rises with pressure everywhere on the chart', () => {
  for (let lx = -0.69; lx < 5.9; lx += 0.2) {
    let last = 0;
    for (let ly = -3; ly < 0.69; ly += 0.05) {
      const r = S().readSpeedChart(10 ** lx, 10 ** ly);
      if (!r) continue;
      assert.ok(r.v > last, `x ${10 ** lx} y ${10 ** ly}`);
      last = r.v;
    }
  }
});
test('the tool holder in Example 2A-16 gets less than the full reflected impulse', () => {
  const r = S().loose(ex16());
  assert.ok(r.values.vo < r.values.vCeiling);
  assert.ok(!has(r, 'limit', /full reflected impulse/));
});
test('a wide object whose chart speed is above the physical ceiling is flagged', () => {
  const r = S().loose({ ...ex16(), object: { ...S().object('cube', { s: 6 }), weight: 61 } });
  assert.equal(r.values.regime, 'far');
  assert.ok(r.values.vo > r.values.vCeiling);
  assert.ok(has(r, 'limit', /full reflected impulse/));
});
test('sphere: equation to 5.07 radii, reflected impulse to 20, then Figure 2-248 once the pressure is low enough', () => {
  const at = (n) => S().loose({ ...ex15(), R: 0.33 * n }).values.regime;
  assert.deepEqual([1, 5.06, 5.08, 19.9, 20.1, 26].map(at), ['equation', 'equation', 'reflected', 'reflected', 'ceiling', 'far']);
});
test('cylinder: equation to 10 radii', () => {
  const at = (n) => S().loose({ ...ex15(), chargeShape: 'cylinder', le: 0.8, R: 0.33 * n }).values.regime;
  assert.deepEqual([5, 9.9, 10.1, 26].map(at), ['equation', 'equation', 'reflected', 'far']);
});
test('cylinder equations 2-62 and 2-63 meet at 5.25 radii', () => {
  const at = (n) => S().closeImpulse({ W: 15, chargeShape: 'cylinder', Re: 0.33, le: 0.8, R: 0.33 * n, beta: 1, Rt: 1 }).i;
  near(assert, at(5.249), at(5.251), 0.005);
});
test('cylinder uses the effective radius of Eq. 2-64', () => {
  const r = S().closeImpulse({ W: 15, chargeShape: 'cylinder', Re: 0.5, le: 2, R: 1, beta: 1, Rt: 6 });
  near(assert, r.i, 58400 * 0.5 * 0.909 * 4 ** 0.333 * 0.5, 1e-9);
});
test('sphere and cylinder read the correct line of the mislabelled Figure 2-250', () => {
  const at = (chargeShape) => S().closeImpulse({ W: 15, chargeShape, Re: 0.5, le: 0.5 / 0.909 ** 3, R: 1.5, beta: 1, Rt: 6 });
  near(assert, at('sphere').i / at('sphere').iChart, 1.255, 0.005);
  near(assert, at('cylinder').i / at('cylinder').iChart, 1.256, 0.005);
});
test('a blank sphere radius is worked out from the TNT weight', () => {
  const v = S().loose({ ...ex15(), Re: null }).values;
  near(assert, v.Re, 0.327, 0.005);
});
test('range follows from the speed, area and drag', () => {
  const v = S().loose(ex15()).values;
  near(assert, v.range, F.range.calc({ vo: v.vo, weight: 7.13, CD: 1.2, A: 16, rho: 0.115, ao: 1100 }).values.R, 1e-12);
});
test('object inside the charge is an error at the distance field', () => {
  const r = S().loose({ ...ex15(), R: 0.2 });
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => e.field), ['R']);
});
test('beyond Figure 2-7 is an error, not a number', () => {
  const r = S().loose({ ...ex15(), R: 300 });
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /2-7/);
});
test('outside Figure 2-248 on the high-pressure or large-object side, the full reflected impulse is used and flagged', () => {
  const big = S().loose({ ...ex16(), object: { ...S().object('cube', { s: 60 }), weight: 61000 } });
  const close = S().loose({ ...ex15(), R: 0.33 * 20.5 });
  for (const r of [big, close]) {
    assert.equal(r.values.regime, 'ceiling');
    near(assert, r.values.vo, (1000 * r.values.ir * r.values.A) / (12 * r.values.M), 1e-9);
    assert.ok(has(r, 'limit', /no method/));
  }
});
test('outside Figure 2-248 on the small-object side there is no number', () => {
  const r = S().loose({ ...ex16(), object: { ...S().object('rodSide', { r: 0.0005, len: 1 }), weight: 1e-6 } });
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /2-248/);
});
test('a charge that cannot fit in its stated size is questioned', () => {
  assert.ok(has(S().loose({ ...ex15(), Re: 0.1, R: 0.4 }), 'limit', /charge/i));
  assert.ok(!has(S().loose(ex15()), 'limit', /charge weight/i));
});
test('missing weight names the field', () => {
  assert.deepEqual(S().loose({ ...ex15(), object: { ...rod(), weight: NaN } }).errors.map((e) => e.field), ['weight']);
});

test('Example 2A-17: cantilever tool holder', () => {
  const v = S().fixed(ex17).values;
  near(assert, v.rhoMass, 734, 0.001);
  near(assert, v.A, 3.14, 0.001);
  near(assert, v.term, 0.668, 0.002);
  near(assert, v.vo, 8.6, 0.01);
  assert.equal(v.breaksFree, true);
});
test('a weak impulse leaves the object attached', () => {
  const v = S().fixed({ ...ex17, i: 1400 }).values;
  assert.equal(v.breaksFree, false);
  assert.equal(v.vo, 0);
});
test('fixed at both ends needs 1.491 to break free', () => {
  near(assert, S().fixed({ ...ex17, support: 'fixed' }).values.threshold, 1.491, 0.001);
  const at = (term) => S().fixed({ ...ex17, support: 'fixed', i: (1667 * term) / 0.66761 }).values.breaksFree;
  assert.deepEqual([at(1.48), at(1.5)], [false, true]);
});
test('fixed objects match both lines of Figure 2-251', () => {
  for (const [support, key] of [['cantilever', 'cantilever'], ['fixed', 'fixed']]) {
    const [x, y] = F.charts.f2_251[key].at(-1);
    const v = S().fixed({ ...ex17, support, i: (1667 * x) / 0.667612 }).values;
    near(assert, (v.vo * 12) / 1000 * Math.sqrt(v.rhoMass / 12000), y, 0.002);
  }
});
test('impulse can come from the charge, and both readings of it are reported', () => {
  const r = S().fixed({ ...ex17, impulseMode: 'charge', W: 15, chargeShape: 'sphere', Re: 0.33, R: 1 });
  near(assert, r.values.iChart, 1667, 0.01);
  near(assert, r.values.voChart, S().fixed({ ...ex17, i: r.values.iChart }).values.vo, 1e-9);
  near(assert, r.values.voChart, 8.6, 0.08); // very sensitive: the example rounds 8049 to 8000
  assert.ok(r.values.vo > r.values.voChart);
  assert.ok(has(r, 'conflict', /2-250/));
});
test('rectangular section uses width times depth', () => {
  assert.equal(S().fixed({ ...ex17, section: 'rect', h: 3 }).values.A, 6);
});
test('other materials are allowed but limited to steel and aluminium', () => {
  assert.ok(S().fixed(ex17).warnings.some((w) => /steel or aluminium/i.test(w.text)));
});
test('fixed object input errors name the field', () => {
  assert.deepEqual(S().fixed({ ...ex17, i: NaN, L: 0 }).errors.map((e) => e.field), ['L', 'i']);
});
test('beyond the end of Figure 2-251 is flagged', () => {
  const at = (i) => has(S().fixed({ ...ex17, i }), 'limit', /2-251/);
  assert.deepEqual([at(1667), at(1667 * 9.1 / 0.6676)], [false, true]);
});
