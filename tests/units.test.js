const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;

test('known conversions to metric', () => {
  const m = (dim, x) => F.units.fromUS(dim, x, 'metric');
  near(assert, m('inch', 1), 25.4, 1e-9);
  near(assert, m('foot', 1), 0.3048, 1e-9);
  near(assert, m('pound', 1), 0.45359237, 1e-9);
  near(assert, m('ounce', 16), 453.59237, 1e-7);
  near(assert, m('speed', 1000), 304.8, 1e-9);
  near(assert, m('pressure', 14.7), 101.35, 0.001);
  near(assert, m('impulse', 1), 6.894757, 1e-6);
  near(assert, m('densityIn', 0.283), 7833, 0.001);
  near(assert, m('densityFt', 490), 7849, 0.001);
  near(assert, m('area', 1), 645.16, 1e-9);
  near(assert, m('toughness', 12000), 82.74, 0.001);
  near(assert, m('airDensity', 0.115), 1.23, 0.002);
});
test('US values pass through unchanged and every unit survives a round trip', () => {
  for (const dim of Object.keys(F.units.DIMS)) {
    assert.equal(F.units.fromUS(dim, 3.7, 'us'), 3.7);
    near(assert, F.units.toUS(dim, F.units.fromUS(dim, 3.7, 'metric'), 'metric'), 3.7, 1e-12, dim);
    assert.equal(typeof F.units.label(dim, 'us'), 'string');
    assert.equal(typeof F.units.label(dim, 'metric'), 'string');
  }
});
test('display keeps four figures and separates thousands', () => {
  assert.deepEqual([5415.94, 0.77812, 12, 0, 101000, 0.00012346].map(F.units.format), ['5,416', '0.7781', '12', '0', '101,000', '0.0001235']);
});
test('text put back into a field can be read again', () => {
  for (const x of [7.13, 0.0588, 12345.678, 25.4, 1e-6]) near(assert, F.numeric.parseNumber(F.units.editable(x)), x, 1e-5);
});
test('quantities inside messages follow the unit switch', () => {
  const text = `Leaves at ${F.numeric.q('speed', 1000)}, ${F.numeric.q('foot', 20)} away.`;
  assert.equal(F.units.fill(text, 'us'), 'Leaves at 1,000 ft/s, 20 ft away.');
  assert.equal(F.units.fill(text, 'metric'), 'Leaves at 304.8 m/s, 6.096 m away.');
});
test('no message has a US quantity typed into it, so metric users never see one', () => {
  const seen = [];
  for (const f of F.forms.list) for (const e of f.examples) {
    const r = f.calc(F.forms.toInput(f, F.forms.start(f, e)));
    seen.push(...r.warnings.map((w) => w.text), e.note, e.name);
  }
  const extra = [
    F.primary.calc({ shape: 'sandwich', gurney: 1000, weightMode: 'weights', Wact: 1, Wc1: 1, Wc2: 9, fragMode: 'own', ownWf: 1, Rf: 5 }),
    F.primary.calc({ shape: 'cored', gurney: 1000, weightMode: 'weights', Wact: 1, Wc: 1, Wco: 9, di: 6, tc: 1, dCore: 3, fragMode: 'own', ownWf: 1, Rf: 5 }),
    F.secondary.loose({ W: 15, chargeShape: 'sphere', Re: 0.1, R: 3, ground: true, ao: 1100, po: 14.7, rho: 0.115, object: { ...F.secondary.object('cube', { s: 60 }), weight: 9000 } }),
    F.range.calc({ vo: 5000, weight: 1, CD: 1, A: 1, rho: 0.115, ao: 1100 }),
  ];
  extra.forEach((r) => { assert.equal(r.ok, true); seen.push(...r.warnings.map((w) => w.text)); });
  const errors = [F.secondary.loose({ W: 15, chargeShape: 'sphere', Re: 0.33, R: 0.1, ground: true, ao: 1100, po: 14.7, rho: 0.115, object: { ...F.secondary.object('cube', { s: 6 }), weight: 9 } })];
  errors.forEach((r) => seen.push(...r.errors.map((e) => e.message)));
  assert.ok(seen.length > 15);
  for (const t of seen) assert.doesNotMatch(t.replace(/\[\[.*?\]\]/g, ''), /\d\s?(ft|psi|lb|oz|in\b)/, t);
});
