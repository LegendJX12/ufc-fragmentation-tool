const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./load.js');
const { near } = F;
const form = (id) => F.forms.list.find((f) => f.id === id);
const example = (id, name) => {
  const f = form(id);
  const e = f.examples.find((x) => x.name.includes(name));
  return { f, v: F.forms.start(f, e) };
};
const run = (f, v) => f.calc(F.forms.toInput(f, v));

test('four calculators, each opening with a worked example that calculates', () => {
  assert.deepEqual(F.forms.list.map((f) => f.id), ['casing', 'loose', 'fixed', 'range']);
  for (const f of F.forms.list) for (const e of f.examples) assert.equal(run(f, F.forms.start(f, e)).ok, true, `${f.id} ${e.name}`);
});
test('loaded examples give the guide’s answers', () => {
  let { f, v } = example('casing', '2A-13');
  near(assert, run(f, v).values.Wf, 0.78, 0.005);
  ({ f, v } = example('casing', '2A-14'));
  near(assert, run(f, v).values.vs, 5440, 0.01);
  ({ f, v } = example('loose', '2A-15'));
  near(assert, run(f, v).values.voChart, 95, 0.01);
  ({ f, v } = example('loose', '2A-16'));
  near(assert, run(f, v).values.vo, 5.43, 0.04);
  ({ f, v } = example('fixed', '2A-17'));
  near(assert, run(f, v).values.vo, 8.6, 0.01);
  ({ f, v } = example('range', '2A-15'));
  near(assert, run(f, v).values.R, 230, 0.02);
});
test('choosing an explosive fills its constants, and leaves blanks the guide does not give', () => {
  const { f, v } = example('casing', '2A-13');
  const tnt = F.forms.set(f, v, 'explosive', 'TNT');
  assert.deepEqual([tnt.gurney, tnt.motB, tnt.motA, tnt.rhoE], [8000, 0.312, 0.302, 0.0588]);
  const h6 = F.forms.set(f, v, 'explosive', 'H-6');
  assert.equal(h6.gurney, null);
  assert.deepEqual(run(f, h6).errors.map((e) => e.field), ['gurney']);
});
test('a sphere, plate or sandwich uses a typed weight without being asked for a confidence level', () => {
  const { f, v } = example('casing', '2A-13');
  for (const shape of ['sphere', 'plate', 'sandwich']) {
    const s = { ...F.forms.set(f, v, 'shape', shape), ownWf: 2, Wc: 10, Wc1: 5, Wc2: 5, Wact: 5 };
    const keys = F.forms.visible(f, s).map((x) => x.key);
    assert.ok(!keys.includes('CL') && !keys.includes('fragMode') && keys.includes('ownWf'), shape);
    assert.equal(run(f, s).ok, true, shape);
  }
});
test('every input error points at a field the person can see', () => {
  for (const f of F.forms.list) for (const e of f.examples) {
    const base = F.forms.start(f, e);
    const choices = f.groups.flatMap((g) => g.fields).filter((x) => x.options);
    const states = [base];
    for (const c of choices) for (const o of c.options) states.push(F.forms.set(f, base, c.key, o.value));
    for (const s of [...states]) for (const c of f.groups.flatMap((g) => g.fields).filter((x) => x.type === 'check')) states.push({ ...s, [c.key]: !s[c.key] });
    for (const s of states) {
      const seen = F.forms.visible(f, s);
      for (const bad of [null, NaN, 0, -1]) {
        const blank = { ...s };
        for (const x of seen) if (!x.options && x.type !== 'check') blank[x.key] = bad;
        const r = run(f, blank);
        assert.equal(r.ok, false);
        for (const err of r.errors) assert.ok(seen.some((x) => x.key === err.field), `${f.id}/${e.name}: error at hidden field ${err.field}: ${err.message}`);
      }
    }
  }
});
test('results carry a sentence and labelled rows', () => {
  const fmt = { num: (dim, x) => `${F.units.format(x)} ${F.units.label(dim, 'us')}` };
  for (const f of F.forms.list) for (const e of f.examples) {
    const v = F.forms.start(f, e);
    const r = run(f, v);
    assert.match(f.headline(r, v, fmt), /\d/);
    const rows = f.rows(r, v);
    assert.ok(rows.length >= 3);
    for (const row of rows) assert.ok(row.label && Number.isFinite(row.value) && row.dim in F.units.DIMS, `${f.id}: ${row.label}`);
  }
});
test('results can be handed to the range calculator', () => {
  for (const id of ['casing', 'fixed']) {
    const f = form(id);
    const v = F.forms.start(f, f.examples[0]);
    const r = run(f, v);
    const range = form('range');
    const next = { ...F.forms.start(range, range.examples[0]), ...f.toRange(r, v) };
    const out = run(range, next);
    assert.equal(out.ok, true, id);
    near(assert, next.vo, r.values.vo, 1e-12);
  }
});
test('each working line reads as arithmetic, with any reading or condition kept apart from it', () => {
  const shapes = ['cylinder', 'sphere', 'cored', 'hollow', 'plate', 'sandwich'];
  const steps = [];
  for (const f of F.forms.list) for (const e of f.examples) steps.push(...run(f, F.forms.start(f, e)).steps);
  const { f, v } = example('casing', '2A-14');
  for (const shape of shapes) steps.push(...run(f, { ...v, shape, L: 12, dCore: 1, dVoid: 1, Wact: 5, Wc: 9, Wc1: 3, Wc2: 9 }).steps);
  const fx = example('fixed', '2A-17');
  for (const section of ['rect', 'custom']) steps.push(...run(fx.f, { ...fx.v, section, A: 3 }).steps);
  assert.ok(steps.length > 60);
  for (const s of steps) {
    assert.match(s.sub, /^$|^[\d([π]/, `${s.title}: ${s.sub}`);
    assert.doesNotMatch(s.formula + s.sub + s.result, /-\d/, `${s.title}: use a real minus sign`);
  }
});
test('a weight left over from another size is pointed out', () => {
  const { f, v } = example('loose', '2A-15');
  const about = (x) => run(f, { ...v, ...x }).warnings.filter((w) => /solid steel/.test(w.text)).map((w) => w.text);
  assert.deepEqual(about({}), []);
  assert.deepEqual(about({ weight: null }), []);
  assert.match(about({ len: 4 })[0], /2 times/);
  assert.match(about({ len: 24 })[0], /0\.33 times/);
});
