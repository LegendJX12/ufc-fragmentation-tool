// What each calculator asks for, and how its results are worded. No page code here, so Node can test it.
(function (Frag) {
  'use strict';
  const { checker, q } = Frag.numeric;
  const { explosives, drag, steels } = Frag.tables;
  const { PI } = Math;
  const STEEL = 490; // lb/ft3

  const num = (key, label, dim, extra) => ({ key, label, dim, type: 'number', ...extra });
  const select = (key, label, options, extra) => ({ key, label, options, type: 'select', ...extra });
  const choice = (key, label, options, extra) => ({ key, label, options, type: 'choice', ...extra });
  const check = (key, label, extra) => ({ key, label, type: 'check', ...extra });
  const opt = (value, label) => ({ value, label });

  const airFields = [
    num('ao', 'Speed of sound', 'speed', { sym: 'a_{o}' }),
    num('po', 'Air pressure', 'pressure', { sym: 'p_{o}' }),
    num('rho', 'Air density', 'airDensity', { sym: 'ρ_{o}' }),
  ];
  const AIR = { ao: 1100, po: 14.7, rho: 0.115 };

  const isSphere = (v) => v.chargeShape === 'sphere';
  const chargeFields = (showIf = () => true) => [
    num('W', 'Charge weight (TNT equivalent)', 'pound', { sym: 'W', showIf, hint: 'Include the 20% safety factor if your project needs it. The worked examples here do not add it.' }),
    choice('chargeShape', 'Charge shape', [opt('sphere', 'Sphere'), opt('cylinder', 'Cylinder')], { showIf }),
    num('Re', 'Charge radius', 'foot', { sym: 'R_{e}', showIf, optional: isSphere, hint: (v) => (isSphere(v) ? 'Leave blank to work it out for solid TNT.' : '') }),
    num('le', 'Charge length', 'foot', { sym: 'l_{e}', showIf: (v) => showIf(v) && !isSphere(v) }),
    num('R', 'Distance from charge centre to object', 'foot', { sym: 'R', showIf }),
  ];
  const CHARGE = { W: 15, chargeShape: 'sphere', Re: 0.33, le: null, R: 1 };

  // ---------- 1. Casing fragments ----------
  const byWeightMethod = (v) => Frag.primary.MASS_METHOD.includes(v.shape);
  const canHoldLiquid = (v) => v.shape === 'cylinder' || v.shape === 'cored';
  const liquid = (v) => canHoldLiquid(v) && v.fluid;
  const flatPlates = (v) => v.shape === 'plate' || v.shape === 'sandwich';
  const dims = (v) => !liquid(v) && !flatPlates(v) && v.weightMode === 'dimensions';
  const byLevel = (v) => byWeightMethod(v) && v.fragMode === 'confidence';
  const needsCasing = (v) => dims(v) || liquid(v) || byLevel(v);
  const OTHER = 'Other';

  const casing = {
    id: 'casing',
    title: 'Casing fragments',
    intro: 'Pieces of the metal container that holds the explosive. Find the fragment to design for and how fast it hits.',
    groups: [
      { title: 'Casing', fields: [
        select('shape', 'Shape', [
          opt('cylinder', 'Cylinder'), opt('sphere', 'Sphere'), opt('cored', 'Cylinder with a steel core'),
          opt('hollow', 'Hollow cylinder of explosive'), opt('plate', 'Plate on one side'), opt('sandwich', 'Plates on both sides'),
        ]),
        check('fluid', 'Liquid between the explosive and the outer casing', { showIf: canHoldLiquid }),
        choice('weightMode', 'What do you know?', [opt('dimensions', 'Dimensions'), opt('weights', 'Weights')], { showIf: (v) => !flatPlates(v) && !liquid(v) }),
        num('di', 'Inside diameter', 'inch', { sym: 'd_{i}', showIf: (v) => needsCasing(v) || v.shape === 'cored' }),
        num('tc', 'Casing thickness', 'inch', { sym: 't_{c}', showIf: needsCasing }),
        num('L', 'Length', 'inch', { sym: 'L', showIf: (v) => (dims(v) && v.shape !== 'sphere') || liquid(v) }),
        num('dCore', 'Core diameter', 'inch', { sym: 'd_{co}', showIf: (v) => v.shape === 'cored' }),
        num('Wco', 'Core weight', 'pound', { showIf: (v) => v.shape === 'cored' && !dims(v), optional: () => true, hint: 'Used to tell you when the guide allows a lower speed.' }),
        num('dVoid', 'Diameter of the hollow', 'inch', { showIf: (v) => v.shape === 'hollow' && dims(v) }),
        num('rhoC', 'Casing density', 'densityIn', { sym: 'ρ_{c}', showIf: (v) => dims(v) || liquid(v), hint: 'Mild steel is 0.283 lb/in³ (7,830 kg/m³).' }),
        num('Wc', (v) => (liquid(v) ? 'Outer casing weight' : v.shape === 'plate' ? 'Plate weight' : 'Casing weight'), 'pound', { sym: (v) => (liquid(v) ? 'W_{CO}' : 'W_{c}'), showIf: (v) => !dims(v) && v.shape !== 'sandwich' }),
        num('Wci', 'Inner casing weight', 'pound', { sym: 'W_{CI}', showIf: liquid, hint: 'Enter 0 if there is none.' }),
        num('Wa', 'Liquid weight', 'pound', { sym: 'W_{A}', showIf: liquid }),
        num('Wc1', 'First plate weight', 'pound', { sym: 'W_{c1}', showIf: (v) => v.shape === 'sandwich' }),
        num('Wc2', 'Second plate weight', 'pound', { sym: 'W_{c2}', showIf: (v) => v.shape === 'sandwich' }),
      ] },
      { title: 'Explosive', fields: [
        select('explosive', 'Type', [...explosives.map((e) => opt(e.name, e.name)), opt(OTHER, OTHER)]),
        num('gurney', 'Gurney constant', 'speed', { sym: '√(2E′)', hint: (v) => missing(v, 'gurney', 'Table 2-5') }),
        num('motB', 'Mott constant B', 'mottB', { sym: 'B', showIf: byLevel, hint: (v) => missing(v, 'B', 'Table 2-7') || 'Table 2-7 is for mild steel casings.' }),
        num('motA', 'Mott constant A', 'mottA', { sym: 'A', showIf: (v) => byLevel(v) && liquid(v), optional: () => true, hint: (v) => missing(v, 'A', 'Table 2-7') }),
        num('rhoE', 'Explosive density', 'densityIn', { sym: 'ρ_{e}', showIf: dims, hint: (v) => missing(v, 'density', 'Table 2-5') }),
        num('Wact', 'Explosive weight', 'pound', { sym: 'W_{ACT}', showIf: (v) => !dims(v), hint: 'The actual weight. The 20% safety factor is added for you.' }),
      ] },
      { title: 'Design fragment', fields: [
        choice('fragMode', 'Fragment weight', [opt('confidence', 'From a confidence level'), opt('own', 'I’ll enter it')], { showIf: byWeightMethod }),
        num('CL', 'Confidence level', 'none', { sym: 'C_{L}', showIf: byLevel, hint: 'The chance that no fragment is heavier, as a decimal. 0.95 is common.' }),
        num('ownWf', 'Fragment weight', 'ounce', { sym: 'W_{f}', showIf: (v) => !byLevel(v), hint: (v) => (byWeightMethod(v) ? '' : 'The guide can only work out fragment weights for cylindrical casings (2-17.3.3), so enter one here.') }),
        num('Rf', 'Distance from the charge', 'foot', { sym: 'R_{f}' }),
      ] },
    ],
    examples: [
      { name: 'Example 2A-14: TNT in a steel sphere', values: { shape: 'sphere', weightMode: 'dimensions', explosive: 'TNT', di: 6, tc: 0.25, rhoE: 0.0558, rhoC: 0.283, fragMode: 'own', ownWf: 2, Rf: 35 },
        note: `The guide gets ${q('speed', 5440)} because it rounds its chart reading. It also uses a TNT density of ${q('densityIn', 0.0558)}, where its own Table 2-5 gives ${q('densityIn', 0.0588)}.` },
      { name: 'Example 2A-13: Composition B in a steel cylinder', values: { shape: 'cylinder', weightMode: 'weights', explosive: 'Composition B', motB: 0.22, di: 12, tc: 0.5, Wc: 65, Wact: 82, fragMode: 'confidence', CL: 0.95, Rf: 35 },
        note: `The guide only finds the fragment weights here, ${q('ounce', 0.78)} for the design fragment. The ${q('pound', 82)} charge (what fits this casing) and the ${q('foot', 35)} distance are added so there is a speed to show.` },
    ],
    base: { shape: 'cylinder', fluid: false, weightMode: 'dimensions', di: 12, tc: 0.5, L: 12, dCore: null, Wco: null, dVoid: null, rhoC: 0.283, Wc: null, Wci: 0, Wa: null, Wc1: null, Wc2: null, explosive: 'TNT', gurney: 8000, motB: 0.312, motA: 0.302, rhoE: 0.0588, Wact: null, fragMode: 'confidence', CL: 0.95, ownWf: 1, Rf: 35 },
    calc: (input) => Frag.primary.calc({ ...input, fragMode: input.fragMode || 'own', weightMode: input.weightMode || 'weights' }),
    headline: (r, v, fmt) => `A ${fmt.num('ounce', r.values.Wf)} fragment hits at ${fmt.num('speed', r.values.vs)}, ${fmt.num('foot', v.Rf)} from the charge.`,
    rows: ({ values: x }, v) => list(
      ['Speed on impact', 'v_{s}', x.vs, 'speed', true],
      ['Design fragment weight', 'W_{f}', x.Wf, 'ounce', true],
      [v.shape === 'hollow' ? 'Initial speed, upper limit' : v.shape === 'sandwich' ? 'Initial speed, lighter plate' : 'Initial speed', 'v_{o}', x.vo, 'speed'],
      ['Initial speed, lower limit', 'v_{o}', x.voLow, 'speed'],
      ['Initial speed, heavier plate', 'v_{o}', x.voOther, 'speed'],
      ['Fragments heavier than the design fragment', 'N_{f}', x.Nf, 'none'],
      ['Total number of fragments', 'N_{T}', x.NT, 'none'],
      ['Average fragment weight', 'W̄_{f}', x.Wavg, 'ounce'],
      ['Largest fragment expected', '', x.Wmax, 'ounce'],
      ['Standard fragment diameter (N = 0.845)', 'd', x.d, 'inch'],
      ['Sharper fragment diameter (N = 1.00)', 'd', x.dAlt, 'inch'],
      [x.bf ? 'Strip thickness' : 'Rod diameter', 't_{c}′', x.tcAdj, 'inch'],
      ['Strip width', 'b_{f}', x.bf, 'inch'],
      [x.bf ? 'Strip length' : 'Rod length', 'L_{f}', x.Lf, 'inch'],
      ['Design charge weight', 'W', x.W, 'pound'],
      ['Casing weight', 'W_{c}', x.Wc, 'pound'],
    ),
    charts: ({ values: x }, v, input) => {
      const out = [];
      const names = { cylinder: 'Cylinder', sphere: 'Sphere', plate: 'One plate', sandwich: 'Two plates' };
      const evenPlates = v.shape === 'sandwich' && v.Wc1 === v.Wc2;
      if (evenPlates || ['cylinder', 'sphere', 'plate'].includes(v.shape)) {
        out.push({ figure: 'Figure 2-237', title: 'Initial speed for this casing', x: { label: 'Casing weight / charge weight, W_{c}/W', domain: [0.1, 10], log: true }, y: { label: 'v_{o} / √(2E′)', domain: [0.08, 2], log: true },
          curves: Object.keys(names).map((k) => ({ points: Frag.charts.f2_237[k], label: names[k], focus: k === v.shape })), point: [x.Wc / x.W, x.vo / input.gurney] });
      }
      if (input.Rf > 0) {
        const own = [];
        for (let i = 0; i <= 60; i++) { const w = 0.1 * 1000 ** (i / 60); own.push([Math.exp((-0.004 * input.Rf) / Math.cbrt(w)), w]); }
        out.push({ figure: 'Figure 2-243', title: 'Loss of speed with distance', x: { label: 'Speed on impact / initial speed', domain: [0.3, 1] }, y: { label: 'Fragment weight, oz', domain: [0.1, 100], log: true },
          curves: [...Frag.charts.f2_243.filter((c) => c.distance !== input.Rf).map((c) => ({ points: c.points, label: `${c.distance} ft` })), { points: own, label: `${Frag.units.format(input.Rf)} ft`, focus: true }], point: [x.vs / x.vo, x.Wf] });
      }
      return out;
    },
    // Presented area and drag of a random steel fragment, from the assumptions behind Eq. 2-48
    toRange: ({ values: x }) => ({ vo: x.vo, weight: x.Wf / 16, dragShape: OTHER, CD: 1.2, A: 0.78 * x.Wf ** (2 / 3) }),
  };

  function missing(v, key, table) {
    const e = explosives.find((x) => x.name === v.explosive);
    return e && e[key] === null ? `${table} has no value for ${e.name}. Enter one from another source.` : '';
  }

  // ---------- 2. Loose objects ----------
  const KINDS = {
    rodSide: { label: 'Round bar, side facing the charge', dims: ['r', 'len'] },
    rodEnd: { label: 'Round bar, end facing the charge', dims: ['r', 'len'] },
    sphere: { label: 'Ball', dims: ['r'] },
    disc: { label: 'Disc, face towards the charge', dims: ['r', 'h'] },
    cube: { label: 'Cube, face towards the charge', dims: ['s'] },
    bar: { label: 'Rectangular bar, face towards the charge', dims: ['b', 'len', 'h'] },
    strip: { label: 'Thin strip or plate, face towards the charge', dims: ['b', 'len', 'h'] },
    custom: { label: 'Other: enter its properties', dims: [] },
  };
  const uses = (key) => (v) => KINDS[v.kind].dims.includes(key);
  const custom = (v) => v.kind === 'custom';

  const loose = {
    id: 'loose',
    title: 'Loose objects',
    intro: 'Tools, parts and other unattached objects thrown by the blast. Find how fast one leaves and how far it can go.',
    groups: [
      { title: 'Charge', fields: chargeFields() },
      { title: 'Object', fields: [
        select('kind', 'Shape', Object.entries(KINDS).map(([k, x]) => opt(k, x.label))),
        num('r', 'Radius', 'inch', { showIf: uses('r') }),
        num('s', 'Side', 'inch', { showIf: uses('s') }),
        num('b', 'Width', 'inch', { showIf: uses('b') }),
        num('len', 'Length', 'inch', { showIf: uses('len') }),
        num('h', 'Depth, away from the charge', 'inch', { showIf: uses('h') }),
        num('A', 'Area facing the charge', 'area', { sym: 'A', showIf: custom }),
        num('H', 'Smallest width facing the charge', 'inch', { sym: 'H', showIf: custom }),
        num('X', 'Depth from the front to the widest section', 'inch', { sym: 'X', showIf: custom, hint: 'Enter 0 for a flat face.' }),
        num('Rt', 'Radius or half-width', 'inch', { sym: 'R_{t}', showIf: custom }),
        num('CD', 'Drag coefficient', 'none', { sym: 'C_{D}', showIf: custom, hint: 'From Table 2-8. A cube edge-on is 0.80; a long rectangular bar edge-on is 1.55.' }),
        select('face', 'Face towards the charge', [opt('flat', 'Flat (β = 1)'), opt('cylinder', 'Cylindrical (β = π/4)'), opt('sphere', 'Spherical (β = 2/3)')], { showIf: custom }),
        num('weight', 'Weight', 'pound', { sym: 'W_{t}', optional: (v) => !custom(v), hint: (v) => (custom(v) ? '' : 'Leave blank to work it out for solid steel.') }),
        check('ground', 'Resting on the ground, a table or another surface'),
      ] },
      { title: 'Air', folded: true, fields: airFields },
    ],
    examples: [
      { name: 'Example 2A-15: tool holder close to the charge', values: {},
        note: `The guide gets ${q('speed', 95)} and ${q('foot', 230)} from Figure 2-250. This tool uses the guide’s equations, which give a higher speed. Both are explained below.` },
      { name: 'Example 2A-16: tool holder far from the charge', values: { R: 10 }, note: `The guide gets ${q('speed', 5.43)}, from rounded chart readings.` },
    ],
    base: { ...CHARGE, kind: 'rodSide', r: 1, len: 8, s: 2, b: 2, h: 1, A: null, H: null, X: 0, Rt: null, CD: null, face: 'flat', weight: 7.13, ground: true, ...AIR },
    calc(input) {
      const c = checker(input);
      const { kind } = input;
      KINDS[kind].dims.forEach((k) => c.positive(k));
      let object;
      if (kind === 'custom') {
        ['A', 'H', 'Rt', 'CD'].forEach((k) => c.positive(k));
        c.notNegative('X');
        object = { A: input.A, H: input.H, X: input.X, Rt: input.Rt, CD: input.CD, beta: { flat: 1, cylinder: PI / 4, sphere: 2 / 3 }[input.face] };
      } else object = Frag.secondary.object(kind, input);
      const estimated = kind !== 'custom' && input.weight === null;
      const asSteel = (object.volume * STEEL) / 1728;
      const weight = estimated ? asSteel : input.weight;
      if (c.errors.length) {
        // report charge and air problems at the same time as object problems
        const rest = Frag.secondary.loose({ ...input, object: { A: 1, H: 1, X: 0, Rt: 1, CD: 1, beta: 1, weight: estimated ? 1 : weight } });
        if (!rest.ok) rest.errors.filter((e) => e.field !== 'R' || !(input.R > 0)).forEach((e) => c.fail(e.field, e.message));
        return c.result();
      }
      const r = Frag.secondary.loose({ ...input, object: { ...object, weight } });
      if (r.ok) {
        r.values.weight = weight;
        const times = weight / asSteel;
        if (times > 1.2 || times < 0.8) r.warnings.push({ level: 'note', text: `The weight entered is ${Number(times.toPrecision(2))} times what this shape and size would weigh in solid steel. Check that the weight and the size belong to the same object.` });
        if (estimated) r.steps.unshift({ ref: 'Geometry', title: 'Object weight, as solid steel', formula: 'W_{t} = volume × 490 / 1728', sub: `${Frag.numeric.show(object.volume)} × 490 / 1728`, result: `${Frag.numeric.show(weight)} lb` });
      }
      return r;
    },
    headline: (r, v, fmt) => `The object leaves at ${fmt.num('speed', r.values.vo)} and can travel up to ${fmt.num('foot', r.values.range)}.`,
    rows: ({ values: x }) => list(
      ['Speed of the object', 'v_{o}', x.vo, 'speed', true],
      ['Maximum range', 'R', x.range, 'foot', true],
      ['Speed using Figure 2-250 instead', '', x.voChart, 'speed'],
      ['Speed with the shape factor applied once', '', x.voOnce, 'speed'],
      ['Impulse on the object', 'i', x.i, 'impulse'],
      ['Peak incident pressure', 'P_{so}', x.pso, 'pressure'],
      ['Incident impulse', 'i_{s}', x.is, 'impulse'],
      ['Distance in charge radii', 'R/R_{e}', x.n, 'none'],
      ['Object weight', 'W_{t}', x.weight, 'pound'],
      ['Area facing the charge', 'A', x.A, 'area'],
      ['Drag coefficient', 'C_{D}', x.CD, 'none'],
    ),
    charts: ({ values: x }, v, input) => {
      const out = [];
      if (x.regime === 'equation') out.push(impulseChart(x, input));
      else if (x.regime === 'far') {
        out.push({ figure: 'Figure 2-248', title: 'Speed of an object far from the charge', x: { label: '12C_{D}i_{s}a_{o} / [1000P_{so}(KH+X)]', domain: [0.2, 1e6], log: true }, y: { label: 'P_{so} / p_{o}', domain: [1e-3, 5], log: true },
          curves: Frag.charts.f2_248.map((c) => ({ points: c.points, label: String(c.v) })), point: [x.xAxis, x.yAxis], pointLabel: Frag.units.format(x.vbar) });
      } else {
        out.push({ figure: 'Figure 2-7', title: 'Reflected impulse', x: { label: 'Scaled distance Z, ft/lb^{1/3}', domain: [0.1, 100], log: true }, y: { label: 'i_{r}/W^{1/3}, psi-ms/lb^{1/3}', domain: [1, 10000], log: true },
          curves: [{ points: Frag.charts.f2_7.ir, label: 'Reflected impulse', focus: true }], point: [x.Z, (x.ir ?? x.i) / Math.cbrt(input.W)] });
      }
      return out;
    },
  };

  function impulseChart(x, input) {
    const sphere = input.chargeShape !== 'cylinder';
    const law = sphere ? [[1, 47690], [5.07, 47690 * 5.07 ** -1.4]] : [[1, 58400], [5.25, 58400 / 5.25], [10, 203000 * 10 ** -1.75]];
    return { figure: 'Figure 2-250', title: 'Impulse close to the charge', x: { label: 'Distance in charge radii, R/R_{e}', domain: [1, 10], log: true }, y: { label: '(i / βR_{eff}) [R_{e}/R_{t}]^{0.158}, psi-ms/ft', domain: [2000, 70000], log: true },
      curves: [{ points: law, label: sphere ? 'Eq. 2-60' : 'Eq. 2-62, 2-63', focus: true }, { points: sphere ? Frag.charts.f2_250.labelledCylindrical : Frag.charts.f2_250.labelledSpherical, label: 'As plotted', dash: true, below: true }], point: [x.n, x.scaled] };
  }

  // ---------- 3. Fixed objects ----------
  const fromCharge = (v) => v.impulseMode === 'charge';
  const fixed = {
    id: 'fixed',
    title: 'Fixed objects',
    intro: 'Bolted or welded steel members close to the charge. Find whether one breaks off, and how fast it leaves.',
    groups: [
      { title: 'Member', fields: [
        choice('support', 'Held at', [opt('cantilever', 'One end'), opt('fixed', 'Both ends')]),
        select('section', 'Cross-section', [opt('round', 'Round'), opt('rect', 'Rectangular'), opt('custom', 'Other')]),
        num('b', (v) => (v.section === 'round' ? 'Diameter' : 'Width facing the charge'), 'inch', { sym: 'b_{f}' }),
        num('h', 'Depth, away from the charge', 'inch', { showIf: (v) => v.section === 'rect' }),
        num('A', 'Cross-section area', 'area', { sym: 'A', showIf: (v) => v.section === 'custom' }),
        num('L', 'Length facing the charge', 'inch', { sym: 'L_{f}' }),
      ] },
      { title: 'Material', fields: [
        select('material', 'Steel grade', [...steels.map((s) => opt(s.name, s.name)), opt(OTHER, 'Other steel or aluminium')]),
        num('T', 'Toughness', 'toughness', { sym: 'T', hint: 'The area under the stress-strain curve, from Table 2-9.' }),
        num('rhof', 'Density', 'densityFt'),
      ] },
      { title: 'Blast', fields: [
        choice('impulseMode', 'Impulse on the member', [opt('charge', 'Work it out from the charge'), opt('enter', 'I’ll enter it')]),
        num('i', 'Impulse', 'impulse', { sym: 'i', showIf: (v) => !fromCharge(v) }),
        ...chargeFields(fromCharge),
      ] },
    ],
    examples: [{ name: 'Example 2A-17: tool holder held at one end', values: {}, note: `The guide gets ${q('speed', 8.6)}.` }],
    base: { support: 'cantilever', section: 'round', b: 2, h: 2, A: null, L: 8, material: 'ASTM A 36', T: 12000, rhof: STEEL, impulseMode: 'enter', i: 1667, ...CHARGE },
    calc: (input) => Frag.secondary.fixed(input),
    headline: (r, v, fmt) => (r.values.breaksFree
      ? `The member breaks off and leaves at ${fmt.num('speed', r.values.vo)}.`
      : `The member stays attached: its break-away term is ${Frag.units.format(r.values.term)} and it needs ${Frag.units.format(r.values.threshold)}.`),
    rows: ({ values: x }) => list(
      ['Speed after breaking off', 'v_{o}', x.vo, 'speed', true],
      ['Break-away term', '', x.term, 'none'],
      ['Breaks off above', '', x.threshold, 'none'],
      ['Impulse on the member', 'i', x.i, 'impulse'],
      ['Impulse using Figure 2-250 instead', '', x.iChart, 'impulse'],
      ['Speed using Figure 2-250 instead', '', x.voChart, 'speed'],
      ['Cross-section area', 'A', x.A, 'area'],
      ['Member weight', '', x.weight, 'pound'],
    ),
    charts: ({ values: x }, v, input) => {
      const end = Math.max(9, x.term * 1.1);
      const line = (C1, C2) => [[-C1 / C2, 0], [end, C1 + C2 * end]];
      return [{ figure: 'Figure 2-251', title: 'Speed after breaking off', x: { label: '(ib_{f} / A[ρ_{f}T]^{1/2}) [2L_{f}/b_{f}]^{0.3}', domain: [0, end] }, y: { label: '(12v_{o}/1000) [ρ_{f}/T]^{1/2}', domain: [0, 0.3931 * end] },
        curves: [{ points: line(-0.2369, 0.3931), label: 'Held at one end', focus: v.support === 'cantilever' }, { points: line(-0.6498, 0.4358), label: 'Held at both ends', focus: v.support === 'fixed', below: true }],
        point: [x.term, ((12 * x.vo) / 1000) * Math.sqrt(x.rhoMass / input.T)] }];
    },
    toRange: ({ values: x }, v) => ({ vo: x.vo, weight: x.weight, dragShape: OTHER, CD: v.section === 'round' ? 1.2 : 2.05, A: v.b * v.L }),
  };

  // ---------- 4. Range ----------
  const range = {
    id: 'range',
    title: 'Maximum range',
    intro: 'How far a fragment or object can travel from where it starts, slowed by air.',
    groups: [
      { title: 'Fragment or object', fields: [
        num('vo', 'Starting speed', 'speed', { sym: 'v_{o}' }),
        num('weight', 'Weight', 'pound'),
        num('A', 'Area facing the direction of travel', 'area', { sym: 'A_{D}' }),
        select('dragShape', 'Shape', [...drag.map((d) => opt(d.shape, d.shape)), opt(OTHER, OTHER)]),
        num('CD', 'Drag coefficient', 'none', { sym: 'C_{D}', hint: 'From Table 2-8 for the shape chosen.' }),
      ] },
      { title: 'Air', folded: true, fields: airFields.filter((f) => f.key !== 'po') },
    ],
    examples: [{ name: 'Example 2A-15, steps 7 and 8: tool holder', values: {}, note: `The guide gets ${q('foot', 230)}.` }],
    base: { vo: 95, weight: 7.13, A: 16, dragShape: drag[0].shape, CD: 1.2, ao: AIR.ao, rho: AIR.rho },
    calc: (input) => Frag.range.calc(input),
    headline: (r, v, fmt) => `It can travel up to ${fmt.num('foot', r.values.R)}.`,
    rows: ({ values: x }) => list(
      ['Maximum range', 'R', x.R, 'foot', true],
      [x.Y === null ? 'Solved from Eq. 2-70 to 2-73' : 'Check: solved from Eq. 2-70 to 2-73', '', x.Rcheck, 'foot'],
      ['Launch angle for the farthest throw', 'α_{o}', x.angle, 'degree'],
      ['Highest point of that throw', '', Math.max(...x.path.map((p) => p[1])), 'foot'],
    ),
    charts: ({ values: x }) => list2(
      x.Y !== null && { figure: 'Figure 2-252', title: 'Range chart', x: { label: '12ρ_{o}C_{D}A_{D}v_{o}^{2} / Mg', domain: [0.01, 1000], log: true }, y: { label: '12ρ_{o}C_{D}A_{D}R / M', domain: [0.01, 10], log: true }, curves: [{ points: Frag.charts.f2_252, label: 'Range', focus: true }], point: [x.X, x.Y] },
    ),
  };

  // ---------- Shared behaviour ----------
  function list(...rows) {
    return rows.filter((r) => Number.isFinite(r[2])).map(([label, sym, value, dim, strong]) => ({ label, sym, value, dim, strong: Boolean(strong) }));
  }
  function list2(...items) { return items.filter(Boolean); }

  const fieldsOf = (form) => form.groups.flatMap((g) => g.fields);
  const visible = (form, v) => fieldsOf(form).filter((f) => !f.showIf || f.showIf(v));

  // Change one value, filling in anything that follows from it
  function set(form, v, key, value) {
    const next = { ...v, [key]: value };
    if (key === 'explosive') {
      const e = explosives.find((x) => x.name === value);
      if (e) Object.assign(next, { gurney: e.gurney, motA: e.A, motB: e.B, rhoE: e.density });
    }
    if (key === 'dragShape') {
      const d = drag.find((x) => x.shape === value);
      if (d) next.CD = d.CD;
    }
    if (key === 'material') {
      const s = steels.find((x) => x.name === value);
      if (s) next.T = s.T;
    }
    return next;
  }

  function start(form, example) {
    let v = { ...form.base };
    const given = example ? example.values : {};
    if (given.explosive) v = set(form, v, 'explosive', given.explosive);
    return { ...v, ...given };
  }

  // Only what the person can see is used. A blank is an error unless the field is optional.
  function toInput(form, v) {
    const input = {};
    for (const f of visible(form, v)) {
      const x = v[f.key];
      if (f.type !== 'number') input[f.key] = x;
      else if (x === null || x === undefined) input[f.key] = f.optional && f.optional(v) ? null : NaN;
      else input[f.key] = x;
    }
    return input;
  }

  Frag.forms = { list: [casing, loose, fixed, range], visible, set, start, toInput };
})(globalThis.Frag = globalThis.Frag || {});
