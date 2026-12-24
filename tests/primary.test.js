const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;
const calc = (o) => F.primary.calc(o);
const errs = (r) => r.errors.map((e) => e.field);
const conflicts = (r) => r.warnings.filter((w) => w.level === 'conflict').map((w) => w.text).join('\n');

const ex13 = { shape: 'cylinder', gurney: 9100, motB: 0.22, weightMode: 'weights', Wact: 100, Wc: 65, di: 12, tc: 0.5, fragMode: 'confidence', CL: 0.95, Rf: 35 };
const ex14 = { shape: 'sphere', gurney: 8000, weightMode: 'dimensions', di: 6, tc: 0.25, rhoE: 0.0558, rhoC: 0.283, fragMode: 'own', ownWf: 2, Rf: 35 };

test('Example 2A-13: weight and number of fragments', () => {
  const r = calc(ex13);
  assert.equal(r.ok, true);
  near(assert, r.values.MA, 0.294, 0.003, 'M_A');
  near(assert, r.values.Wavg, 0.17, 0.03, 'average weight');
  near(assert, r.values.NT, 6016, 0.01, 'N_T');
  near(assert, r.values.Wf, 0.78, 0.005, 'W_f');
  near(assert, r.values.Nf, 300, 0.01, 'N_f');
});
test('largest fragment is the one with N_f = 1 (Eq. 2-38)', () => {
  const { Wmax, MA, NT } = calc(ex13).values;
  near(assert, NT * Math.exp(-Math.sqrt(Wmax) / MA), 1, 1e-9);
});
test('Example 2A-14: speeds of a spherical casing', () => {
  const v = calc(ex14).values;
  near(assert, v.W, 7.57, 0.002, 'W');
  near(assert, v.Wc, 8.69, 0.002, 'W_c');
  near(assert, v.vo, 6050, 0.002, 'v_o');
  near(assert, v.vs, 5440, 0.01, 'v_s');
  assert.equal(v.NT, undefined);
});
test('speed formulas match the curves of Figure 2-237', () => {
  for (const x of [0.1, 0.5, 1, 3, 10]) { // casing weight / charge weight
    const base = { gurney: 1000, weightMode: 'weights', Wact: 1 / 1.2, Wc: x, di: 1, tc: 1, fragMode: 'own', ownWf: 1, Rf: 30 };
    for (const shape of ['cylinder', 'sphere', 'plate']) {
      near(assert, calc({ ...base, shape }).values.vo / 1000, F.numeric.loglog(F.charts.f2_237[shape], x), 0.005, `${shape} at ${x}`);
    }
    near(assert, calc({ ...base, shape: 'sandwich', Wc1: x / 2, Wc2: x / 2 }).values.vo / 1000, F.numeric.loglog(F.charts.f2_237.sandwich, x), 0.005, `sandwich at ${x}`);
  }
});
test('steel-cored cylinder with no core is a plain cylinder limit (a = 0)', () => {
  // Table 2-6: a = d_co / 1.6 d_i; with a -> 0 the denominator term becomes W / 2W_c.
  const o = { shape: 'cored', gurney: 1000, weightMode: 'weights', Wact: 1 / 1.2, Wc: 1, Wco: 1e-9, di: 6, tc: 0.25, dCore: 1e-9, fragMode: 'own', ownWf: 1, Rf: 30 };
  near(assert, calc(o).values.vo, calc({ ...o, shape: 'cylinder' }).values.vo, 1e-6);
});
test('steel-cored cylinder uses a = d_co / 1.6 d_i', () => {
  const o = { shape: 'cored', gurney: 1000, weightMode: 'weights', Wact: 1 / 1.2, Wc: 1, Wco: 1, di: 6, tc: 0.25, dCore: 3, fragMode: 'own', ownWf: 1, Rf: 30 };
  const a = 3 / (1.6 * 6);
  near(assert, calc(o).values.vo, 1000 * Math.sqrt(1 / (1 + (3 + a) / (6 * (1 + a)))), 1e-9);
});
test('a very heavy core reports the reduced speed but keeps the higher one', () => {
  const o = { shape: 'cored', gurney: 1000, weightMode: 'weights', Wact: 1, Wc: 1, Wco: 12, di: 6, tc: 0.25, dCore: 3, fragMode: 'own', ownWf: 1, Rf: 30 };
  const r = calc(o);
  assert.ok(r.warnings.some((w) => /core/i.test(w.text) && F.units.fill(w.text, 'us').includes(F.numeric.show(r.values.vo * Math.sqrt(1 - 0.02 * 12 / 1.2)))));
});
test('unequal sandwich plates conserve energy and momentum', () => {
  const o = { shape: 'sandwich', gurney: 1000, weightMode: 'weights', Wact: 10 / 1.2, Wc1: 2, Wc2: 8, fragMode: 'own', ownWf: 1, Rf: 30 };
  const { vo, voOther } = calc(o).values; // lighter plate, heavier plate
  assert.ok(vo > voOther);
  const energy = (2 * vo ** 2 + 8 * voOther ** 2 + (10 / 3) * (vo ** 2 - vo * voOther + voOther ** 2)) / 10;
  near(assert, energy, 1000 ** 2, 1e-9, '2E');
  near(assert, (2 + 5) * vo, (8 + 5) * voOther, 1e-9, 'momentum');
  assert.match(conflicts(calc(o)), /Table 2-6/);
});
test('plate order does not matter in a sandwich', () => {
  const o = { shape: 'sandwich', gurney: 1000, weightMode: 'weights', Wact: 10, fragMode: 'own', ownWf: 1, Rf: 30 };
  near(assert, calc({ ...o, Wc1: 2, Wc2: 8 }).values.vo, calc({ ...o, Wc1: 8, Wc2: 2 }).values.vo, 1e-12);
});
test('hollow cylinder reports the upper and lower limits and uses the upper', () => {
  const o = { gurney: 1000, weightMode: 'weights', Wact: 1, Wc: 1, di: 6, tc: 0.25, fragMode: 'own', ownWf: 1, Rf: 30 };
  const v = calc({ ...o, shape: 'hollow' }).values;
  near(assert, v.vo, calc({ ...o, shape: 'cylinder' }).values.vo, 1e-12);
  near(assert, v.voLow, calc({ ...o, shape: 'plate' }).values.vo, 1e-12);
});
test('dimensions give the weights of a cylinder, with core or void taken out', () => {
  const o = { shape: 'cylinder', gurney: 8000, weightMode: 'dimensions', di: 10, tc: 0.5, L: 20, rhoE: 0.06, rhoC: 0.283, fragMode: 'own', ownWf: 1, Rf: 30 };
  near(assert, calc(o).values.Wact, Math.PI * 25 * 20 * 0.06, 1e-9);
  near(assert, calc(o).values.Wc, Math.PI * (5.5 ** 2 - 25) * 20 * 0.283, 1e-9);
  near(assert, calc({ ...o, shape: 'cored', dCore: 4 }).values.Wact, Math.PI * (25 - 4) * 20 * 0.06, 1e-9);
  near(assert, calc({ ...o, shape: 'hollow', dVoid: 4 }).values.Wact, Math.PI * (25 - 4) * 20 * 0.06, 1e-9);
});
test('above C_L 0.9999 the finite-distribution equation is used (Eq. 2-43)', () => {
  const r = calc({ ...ex13, CL: 0.99995 });
  const { MA } = r.values;
  const expected = (MA * Math.log(1 - 0.99995 * (1 - Math.exp(-4 * Math.sqrt(65) / MA)))) ** 2;
  near(assert, r.values.Wf, expected, 1e-9);
  assert.ok(r.steps.some((s) => s.ref.includes('2-43')));
  assert.ok(calc({ ...ex13, CL: 0.9999 }).steps.some((s) => s.ref.includes('2-42')));
});
test('says when fewer than one fragment is heavier than the design fragment', () => {
  assert.ok(calc({ ...ex13, CL: 0.9999 }).warnings.some((w) => /fewer than one/i.test(w.text)));
  assert.ok(!calc(ex13).warnings.some((w) => /fewer than one/i.test(w.text)));
});
test('liquid between explosive and casing: total weight for speed, outer casing for fragments', () => {
  const o = { shape: 'cylinder', fluid: true, gurney: 8000, motB: 0.312, motA: 0.302, weightMode: 'weights', Wact: 10, Wc: 60, Wci: 5, Wa: 35, di: 12, tc: 0.5, L: 20, rhoC: 0.283, fragMode: 'confidence', CL: 0.95, Rf: 35 };
  const { values: v } = calc(o);
  const x = 12 / 100;
  near(assert, v.vo, 8000 * Math.sqrt(x / (1 + 0.5 * x)), 1e-9);
  const mB = 0.312 * 0.5 ** (5 / 6) * 12 ** (1 / 3) * (1 + 0.5 / 12);
  const mA = 0.302 * 0.5 * 12.5 ** 1.5 / 12 * Math.sqrt(1 + 12 / 120);
  near(assert, v.MA, Math.max(mA, mB), 1e-9);
  near(assert, v.NT, 8 * 60 / v.MA ** 2, 1e-9);
  // necked-down casing keeps its volume: outside diameter grows 1.5 times
  near(assert, v.diAdj + 2 * v.tcAdj, 1.5 * 13, 1e-9);
  near(assert, (1.5 * 13) ** 2 - v.diAdj ** 2, 13 ** 2 - 12 ** 2, 1e-9);
  near(assert, v.Lf, 4 * (v.Wf / 16) / (Math.PI * 0.283 * v.tcAdj ** 2), 1e-9);
});
test('a rod longer than the casing becomes a rectangular strip (Eq. 2-52)', () => {
  const o = { shape: 'cylinder', fluid: true, gurney: 8000, motB: 0.312, motA: 0.302, weightMode: 'weights', Wact: 10, Wc: 60, Wci: 5, Wa: 35, di: 12, tc: 0.5, L: 1, rhoC: 0.283, fragMode: 'own', ownWf: 16, Rf: 35 };
  const { values: v } = calc(o);
  assert.equal(v.Lf, 1);
  near(assert, v.bf * v.tcAdj * 1 * 0.283, 1, 1e-9, 'strip weight in lb');
});
test('impact speed drops with distance as Eq. 2-48', () => {
  near(assert, calc({ ...ex14, Rf: 100 }).values.vs, 6052.45 * Math.exp(-0.4 / 2 ** (1 / 3)), 1e-4);
});
test('impact speed ratio matches Figure 2-243 at 35 ft', () => {
  const c = F.charts.f2_243.find((k) => k.distance === 35).points;
  const v = calc(ex14).values;
  near(assert, F.numeric.loglog(c, v.vs / v.vo), 2, 0.01, 'weight read from the chart');
});
test('fragment diameters follow Figure 2-245', () => {
  const v = calc({ ...ex14, ownWf: 0.786680362453 * 16 }).values;
  near(assert, v.d, 1.61837481072, 0.001, 'standard');
  near(assert, v.dAlt, 1.32710499954, 0.004, 'alternate');
});
test('confidence level typed as a percentage is explained', () => {
  const r = calc({ ...ex13, CL: 95 });
  assert.equal(r.ok, false);
  assert.deepEqual(errs(r), ['CL']);
  assert.match(r.errors[0].message, /0\.95/);
  for (const CL of [0, 1, -0.5, NaN]) assert.deepEqual(errs(calc({ ...ex13, CL })), ['CL']);
});
test('shapes without a weight method ask for a fragment weight', () => {
  for (const shape of ['sphere', 'plate', 'sandwich']) {
    const r = calc({ ...ex13, shape, Wc1: 1, Wc2: 1, fragMode: 'confidence' });
    assert.equal(r.ok, false, shape);
    assert.deepEqual(errs(r), ['fragMode'], shape);
  }
});
test('missing explosive constants are named', () => {
  assert.deepEqual(errs(calc({ ...ex13, gurney: null })), ['gurney']);
  assert.deepEqual(errs(calc({ ...ex13, motB: null })), ['motB']);
  assert.equal(calc({ ...ex14, motB: null }).ok, true, 'B is not needed when the weight is typed in');
});
test('blank, zero and impossible dimensions are caught', () => {
  assert.deepEqual(errs(calc({ ...ex14, di: NaN, tc: 0 })).sort(), ['di', 'tc']);
  const o = { shape: 'cored', gurney: 8000, weightMode: 'dimensions', di: 10, tc: 0.5, L: 20, rhoE: 0.06, rhoC: 0.283, fragMode: 'own', ownWf: 1, Rf: 30 };
  assert.deepEqual(errs(calc({ ...o, dCore: 10 })), ['dCore']);
  assert.deepEqual(errs(calc({ ...o, shape: 'hollow', dVoid: 12 })), ['dVoid']);
});
test('every step carries a guide reference, formula and result', () => {
  for (const s of calc(ex13).steps) for (const k of ['ref', 'title', 'formula', 'sub', 'result']) assert.ok(s[k], `${s.title}: ${k}`);
});
