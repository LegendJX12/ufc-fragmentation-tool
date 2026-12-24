// Loose and fixed objects thrown by a blast (secondary fragments): UFC 3-340-02 Section 2-18.
(function (Frag) {
  'use strict';
  const { checker, show, q, loglog, massOf } = Frag.numeric;
  const { PI, sqrt, log, exp, min } = Math;
  const TNT_DENSITY = 0.0588; // lb/in3, Table 2-5

  // ---- Objects: drag factors from Table 2-8, shape factors from Figure 2-249. Dimensions in inches. ----
  // A presented area, H smallest width across the blast, X depth from the front to the largest section, Rt target radius.
  const OBJECTS = {
    rodSide: ({ r, len }) => ({ A: 2 * r * len, H: min(2 * r, len), X: r, CD: 1.2, beta: PI / 4, Rt: r, volume: PI * r * r * len }),
    rodEnd: ({ r, len }) => ({ A: PI * r * r, H: 2 * r, X: 0, CD: 0.82, beta: 1, Rt: r, volume: PI * r * r * len }),
    sphere: ({ r }) => ({ A: PI * r * r, H: 2 * r, X: r, CD: 0.47, beta: 2 / 3, Rt: r, volume: (4 / 3) * PI * r ** 3 }),
    disc: ({ r, h }) => ({ A: PI * r * r, H: 2 * r, X: 0, CD: 1.17, beta: 1, Rt: r, volume: PI * r * r * h }),
    cube: ({ s }) => ({ A: s * s, H: s, X: 0, CD: 1.05, beta: 1, Rt: s / 2, volume: s ** 3 }),
    bar: ({ b, len, h }) => ({ A: b * len, H: min(b, len), X: 0, CD: 2.05, beta: 1, Rt: min(b, len) / 2, volume: b * len * h }),
    strip: ({ b, len, h }) => ({ A: b * len, H: min(b, len), X: 0, CD: 1.98, beta: 1, Rt: min(b, len) / 2, volume: b * len * h }),
  };
  const object = (kind, dims) => OBJECTS[kind](dims);

  // ---- Charge checks shared by loose and fixed objects ----
  function checkCharge(input, c) {
    c.positive('W');
    c.positive('R');
    if (input.chargeShape === 'cylinder') { c.positive('Re'); c.positive('le'); } else if (input.Re !== null && input.Re !== undefined) c.positive('Re');
    if (c.errors.length) return null;
    const Re = input.Re ?? Math.cbrt((3 * input.W) / (4 * PI * TNT_DENSITY)) / 12;
    if (input.R < Re) c.fail('R', `This is inside the charge, whose radius is ${q('foot', Re)}. Measure from the centre of the charge to the surface of the object.`);
    return Re;
  }

  function chargeFacts(input, Re, steps, warnings) {
    if (input.Re === null || input.Re === undefined) {
      steps.push({ ref: 'Geometry', title: 'Radius of a TNT sphere of this weight', formula: 'R_{e} = [3W / 4πρ_{e}]^{1/3}', sub: `[3 × ${show(input.W)} / (4π × ${TNT_DENSITY})]^{1/3} / 12`, result: `${show(Re)} ft` });
    } else {
      const volume = (input.chargeShape === 'cylinder' ? PI * Re ** 2 * input.le : (4 / 3) * PI * Re ** 3) * 1728;
      const density = input.W / volume;
      if (density > 0.12 || density < 0.02) {
        warnings.push({ level: 'limit', text: `The charge weight and size do not fit together: they give ${q('densityIn', density)}, and solid TNT is ${q('densityIn', TNT_DENSITY)}. Check the charge weight and dimensions.` });
      }
    }
  }

  const farLimit = 20; // charge radii (2-18.2)

  // Specific acquired impulse on an object up to 20 charge radii away. Needs R, W, Re (ft), le (ft), Rt (in), beta.
  function closeImpulse(charge) {
    const { W, chargeShape, Re, le, R, beta } = charge;
    const Rt = charge.Rt / 12;
    const n = R / Re;
    const steps = [];
    const warnings = [];
    const sphere = chargeShape !== 'cylinder';
    steps.push({ ref: 'Geometry', title: 'Distance in charge radii', formula: 'R / R_{e}', sub: `${show(R)} / ${show(Re)}`, result: show(n) });

    if (n <= (sphere ? 5.07 : 10)) {
      let ref;
      let formula;
      let sub;
      let term;
      if (sphere) {
        [ref, formula, sub, term] = ['Eq. 2-60', '47,690 [R_{e}/R]^{1.4}', `47,690 × [1/${show(n)}]^{1.4}`, 47690 * n ** -1.4];
      } else if (n <= 5.25) {
        [ref, formula, sub, term] = ['Eq. 2-62', '58,400 [R_{e}/R]', `58,400 / ${show(n)}`, 58400 / n];
      } else {
        [ref, formula, sub, term] = ['Eq. 2-63', '203,000 [R_{e}/R]^{1.75}', `203,000 × [1/${show(n)}]^{1.75}`, 203000 * n ** -1.75];
      }
      const Reff = sphere ? Re : 0.909 * (le / Re) ** 0.333 * Re;
      const scale = beta * Reff * (Rt / Re) ** 0.158;
      const i = scale * term;
      // The labels in Figure 2-250 are swapped: the line that follows Eq. 2-60 is labelled "cylindrical".
      const line = sphere ? Frag.charts.f2_250.labelledCylindrical : Frag.charts.f2_250.labelledSpherical;
      const iChart = scale * loglog(line, n);
      steps.push({ ref, title: 'Scaled impulse', formula: `(i / βR_{eff}) [R_{e}/R_{t}]^{0.158} = ${formula}`, sub, result: `${show(term)} psi-ms/ft` });
      steps.push({ ref: sphere ? 'Eq. 2-61' : 'Eq. 2-64', title: 'Effective radius', formula: sphere ? 'R_{eff} = R_{e}' : 'R_{eff} = 0.909 [l_{e}/R_{e}]^{0.333} R_{e}', sub: sphere ? show(Re) : `0.909 × [${show(le)}/${show(Re)}]^{0.333} × ${show(Re)}`, result: `${show(Reff)} ft` });
      steps.push({ ref, title: 'Specific acquired impulse', formula: 'i = βR_{eff} [R_{t}/R_{e}]^{0.158} × scaled impulse', sub: `${show(beta)} × ${show(Reff)} × [${show(Rt)}/${show(Re)}]^{0.158} × ${show(term)}`, result: `${show(i)} psi-ms` });
      return { regime: 'equation', n, i, iChart, scaled: term, steps, warnings };
    }

    const Z = R / Math.cbrt(W);
    const scaled = loglog(Frag.charts.f2_7.ir, Z);
    steps.push({ ref: 'Geometry', title: 'Scaled distance', formula: 'Z = R / W^{1/3}', sub: `${show(R)} / ${show(W)}^{1/3}`, result: `${show(Z)} ft/lb^{1/3}` });
    if (scaled === null) return { regime: 'reflected', n, Z, i: null, steps, warnings };
    const i = scaled * Math.cbrt(W);
    steps.push({ ref: 'Figure 2-7', title: 'Normal reflected impulse, used beyond the range of Figure 2-250', formula: 'i = (i_{r}/W^{1/3}) W^{1/3}', sub: `${show(scaled)} × ${show(W)}^{1/3}`, result: `${show(i)} psi-ms` });
    return { regime: 'reflected', n, Z, i, steps, warnings };
  }

  const impulseConflict = (dim, chart, used) => ({
    level: 'conflict',
    text: `The guide gives two answers for the impulse close to a charge. Its equations are about 25% higher than Figure 2-250, whose sphere and cylinder labels also appear to be swapped. This tool uses the equations, which give ${q(dim, used)}. Read from the figure, as Example 2A-15 does, the answer would be ${q(dim, chart)}.`,
  });

  // Figure 2-248: object speed term for x (impulse axis) and y (pressure axis).
  // `beyond` is true when the point is past the end of a printed curve:
  //  - curves up to 5.0 are nearly flat on the left, so they carry on at their starting slope to the chart edge at 0.2;
  //  - above the highest curve that reaches x, the spacing of the two curves below is carried on.
  function readSpeedChart(x, y) {
    if (x < 0.2 || x > 1e6 || y > 5) return null;
    const curves = [];
    for (const { v, points } of Frag.charts.f2_248) {
      const [[x0, y0], [x1, y1]] = points;
      if (x >= x0) curves.push({ v, y: loglog(points, Math.min(x, points[points.length - 1][0])), drawn: true });
      else if (v <= 5) curves.push({ v, y: y0 * (x / x0) ** (log(y1 / y0) / log(x1 / x0)), drawn: false });
    }
    if (y < curves[0].y) return null;
    let k = curves.findIndex((c) => c.y >= y);
    const above = k === -1;
    if (above) k = curves.length - 1;
    if (k === 0) k = 1;
    const lo = curves[k - 1];
    const hi = curves[k];
    const v = lo.v * exp((log(y / lo.y) * log(hi.v / lo.v)) / log(hi.y / lo.y));
    return v > 50 ? null : { v, beyond: above || !lo.drawn || !hi.drawn };
  }

  // ---- Loose (unconstrained) objects ----
  function loose(input) {
    const flat = { ...input, ...input.object };
    const c = checker(flat);
    const Re = checkCharge(flat, c);
    ['A', 'H', 'CD', 'beta', 'Rt', 'weight', 'ao', 'po', 'rho'].forEach((k) => c.positive(k));
    c.notNegative('X');
    if (c.errors.length) return c.result();

    const { W, R, A, H, X, CD, beta, weight, ao, po, rho } = flat;
    const steps = [];
    const warnings = [];
    const step = (ref, title, formula, sub, result, given = '') => steps.push({ ref, title, formula, given, sub, result });
    const M = massOf(weight);
    const values = { Re, n: R / Re, M, A, CD };
    chargeFacts(flat, Re, steps, warnings);
    const massStep = () => step('Geometry', 'Mass', 'M = W_{t} / (32.2 × 12 × 10^{−6})', `${show(weight)} / 0.0003864`, `${show(M)} lb-ms²/in`);

    if (values.n <= farLimit) {
      const near = closeImpulse({ ...flat, Re });
      if (near.i === null) {
        c.fail('R', `The scaled distance Z = ${show(near.Z)} is outside Figure 2-7, which covers Z from 0.132 to 100 (ft and lb).`);
        return c.result();
      }
      steps.push(...near.steps);
      massStep();
      const speed = (i) => (1000 * i * beta * A) / (12 * M);
      Object.assign(values, { regime: near.regime, i: near.i, scaled: near.scaled, Z: near.Z, vo: speed(near.i) });
      step('Eq. 2-59', 'Speed of the object', 'v_{o} = 1000iβA / 12M', `1000 × ${show(near.i)} × ${show(beta)} × ${show(A)} / (12 × ${show(M)})`, `${show(values.vo)} ft/s`);
      if (near.regime === 'equation') {
        values.iChart = near.iChart;
        values.voChart = speed(near.iChart);
        warnings.push(impulseConflict('speed', values.voChart, values.vo));
        if (beta < 1) {
          values.voOnce = values.vo / beta;
          warnings.push({ level: 'conflict', text: `The guide applies the shape factor β = ${show(beta)} twice, once in the impulse and again in Eq. 2-59, which lowers the speed. This tool follows the guide. With β applied once the speed would be ${q('speed', values.voOnce)}; consider using that for design.` });
        }
      }
    } else {
      const Z = R / Math.cbrt(W);
      const [sp, si, sr] = ['pso', 'is', 'ir'].map((k) => loglog(Frag.charts.f2_7[k], Z));
      if (sp === null) {
        c.fail('R', `The scaled distance Z = ${show(Z)} is outside Figure 2-7, which covers Z from 0.132 to 100 (ft and lb).`);
        return c.result();
      }
      const root = Math.cbrt(W);
      const [is, ir] = [si * root, sr * root];
      const K = input.ground ? 4 : 2;
      const span = K * H + X;
      const xAxis = (12 * CD * is * ao) / (1000 * sp * span);
      const yAxis = sp / po;
      const vCeiling = (1000 * ir * A) / (12 * M); // the most the blast can push on the front face
      const read = readSpeedChart(xAxis, yAxis);
      Object.assign(values, { Z, pso: sp, is, ir, K, xAxis, yAxis, vCeiling });
      step('Geometry', 'Distance in charge radii', 'R / R_{e}', `${show(R)} / ${show(Re)}`, `${show(values.n)}, so “far” from the charge`);
      step('Geometry', 'Scaled distance', 'Z = R / W^{1/3}', `${show(R)} / ${show(W)}^{1/3}`, `${show(Z)} ft/lb^{1/3}`);
      step('Figure 2-7', 'Peak incident pressure', 'P_{so}', '', `${show(sp)} psi`, `at Z = ${show(Z)}`);
      step('Figure 2-7', 'Incident impulse', 'i_{s} = (i_{s}/W^{1/3}) W^{1/3}', `${show(si)} × ${show(W)}^{1/3}`, `${show(is)} psi-ms`);
      massStep();
      step('2-18.2', 'Reflection constant', 'K', '', String(K), input.ground ? 'on the ground or another surface' : 'in the air, away from surfaces');
      step('Figure 2-248', 'Pressure axis', 'P_{so} / p_{o}', `${show(sp)} / ${show(po)}`, show(yAxis));
      step('Figure 2-248', 'Impulse axis', '12C_{D}i_{s}a_{o} / [10^{3}P_{so}(KH + X)]', `12 × ${show(CD)} × ${show(is)} × ${show(ao)} / [1000 × ${show(sp)} × (${K} × ${show(H)} + ${show(X)})]`, show(xAxis));
      if (read) farSpeed(); else if (yAxis > 5 || xAxis < 0.2) ceilingSpeed(); else {
        c.fail('R', `This case is outside Figure 2-248 (impulse axis ${show(xAxis)}, pressure axis ${show(yAxis)}). The object is too small for the guide’s method, so there is no speed to show.`);
        return c.result();
      }

      function ceilingSpeed() {
        Object.assign(values, { regime: 'ceiling', vo: vCeiling });
        step('Figure 2-7', 'Normal reflected impulse', 'i_{r} = (i_{r}/W^{1/3}) W^{1/3}', `${show(sr)} × ${show(W)}^{1/3}`, `${show(ir)} psi-ms`);
        step('Eq. 2-58', 'Speed from the full reflected impulse', 'v_{o} = 1000i_{r}A / 12M', `1000 × ${show(ir)} × ${show(A)} / (12 × ${show(M)})`, `${show(vCeiling)} ft/s`);
        warnings.push({ level: 'limit', text: `The guide has no method for this case: it is ${yAxis > 5 ? 'too close for Figure 2-248 but more than 20 charge radii away' : 'an object too large for Figure 2-248'}. The speed shown uses the full reflected impulse, which is the most the blast can push on the front face. This is the tool’s own rule, not the guide’s.` });
      }

      function farSpeed() {
        const vo = (read.v * 1e6 * po * A * span) / (144 * M * ao);
        Object.assign(values, { regime: 'far', vbar: read.v, vo });
        step('Figure 2-248', 'Read from the chart', '144Mv_{o}a_{o} / [10^{6}p_{o}A(KH + X)]', '', show(read.v), `at ${show(xAxis)} across, ${show(yAxis)} up`);
        step('Figure 2-248', 'Speed of the object', 'v_{o} = value × 10^{6}p_{o}A(KH + X) / 144Ma_{o}', `${show(read.v)} × 10^{6} × ${show(po)} × ${show(A)} × ${show(span)} / (144 × ${show(M)} × ${show(ao)})`, `${show(vo)} ft/s`);
        warnings.push({ level: 'conflict', text: `The note on Figure 2-248 divides by the blast pressure P_{so}, but Example 2A-16 divides by air pressure p_{o}. This tool follows the example. The note’s version would give ${q('speed', vo * yAxis)}, which can need more impulse than the blast delivers.` });
        if (read.beyond) warnings.push({ level: 'limit', text: 'This point is past the end of a printed curve in Figure 2-248, so the reading carries on the trend of the curves below it. The guide does the same in Example 2A-16. Allow about 15% on the speed.' });
        if (vo > vCeiling) warnings.push({ level: 'limit', text: `Figure 2-248 gives more speed here than the full reflected impulse could (${q('speed', vCeiling)}). It tends to read high for wide objects. This tool keeps the guide’s value, which is on the safe side.` });
      }
    }

    const flight = Frag.range.calc({ vo: values.vo, weight, CD, A, rho, ao });
    values.range = flight.values.R;
    steps.push(...flight.steps.filter((s) => s.title !== 'Mass'));
    warnings.push(...flight.warnings);
    return { ok: true, values, steps, warnings };
  }

  // ---- Fixed (constrained) objects ----
  const CONSTANTS = { cantilever: { C1: -0.2369, C2: 0.3931 }, fixed: { C1: -0.6498, C2: 0.4358 } };

  function fixed(input) {
    const c = checker(input);
    ['T', 'rhof', 'b', 'L'].forEach((k) => c.positive(k));
    if (input.section === 'rect') c.positive('h');
    if (input.section === 'custom') c.positive('A');
    const fromCharge = input.impulseMode === 'charge';
    let Re;
    if (fromCharge) {
      const c2 = checker(input);
      Re = checkCharge(input, c2);
      c2.errors.forEach((e) => c.fail(e.field, e.message));
    } else c.positive('i');
    if (c.errors.length) return c.result();

    const { T, rhof, support, section, b, h, L } = input;
    const steps = [];
    const warnings = [];
    const step = (ref, title, formula, sub, result, given = '') => steps.push({ ref, title, formula, given, sub, result });
    const values = {};
    let i = input.i;
    if (fromCharge) {
      chargeFacts(input, Re, steps, warnings);
      const near = closeImpulse({ ...input, Re, beta: section === 'round' ? PI / 4 : 1, Rt: b / 2 });
      if (near.i === null) {
        c.fail('R', `The scaled distance Z = ${show(near.Z)} is outside Figure 2-7, which covers Z from 0.132 to 100 (ft and lb).`);
        return c.result();
      }
      steps.push(...near.steps);
      i = near.i;
      values.n = near.n;
      values.iChart = near.iChart;
      if (near.n > farLimit) warnings.push({ level: 'limit', text: 'The object is more than 20 charge radii away. The guide’s method for fixed objects is meant for objects close to the charge (2-18.3).' });
    }
    const A = section === 'round' ? (PI * b * b) / 4 : section === 'rect' ? b * h : input.A;
    const rhoMass = rhof / 1728 / (32.2 * 12e-6);
    const { C1, C2 } = CONSTANTS[support];
    const threshold = -C1 / C2;
    const shapeTerm = (b / (A * sqrt(rhoMass * T))) * ((2 * L) / b) ** 0.3;
    const speedAt = (imp) => Math.max(0, (1000 / 12) * sqrt(T / rhoMass) * (C1 + C2 * imp * shapeTerm));
    const term = i * shapeTerm;
    const vo = speedAt(i);
    Object.assign(values, { i, A, rhoMass, term, threshold, vo, breaksFree: term > threshold, volume: A * L, weight: (A * L * rhof) / 1728 });

    step('Geometry', 'Cross-section area', section === 'round' ? 'A = πb^{2} / 4' : section === 'rect' ? 'A = b × depth' : 'A', section === 'round' ? `π × ${show(b)}² / 4` : section === 'rect' ? `${show(b)} × ${show(h)}` : '', `${show(A)} in²`, section === 'custom' ? 'as entered' : '');
    step('Geometry', 'Mass density', 'ρ_{f} = weight density / (1728 × 32.2 × 12 × 10^{−6})', `${show(rhof)} / 0.6677`, `${show(rhoMass)} lb-ms²/in^{4}`);
    step('Eq. 2-67', 'Break-away term', '(ib_{f} / A[ρ_{f}T]^{1/2}) [2L_{f}/b_{f}]^{0.3}', `${show(i)} × ${show(b)} / (${show(A)} × [${show(rhoMass)} × ${show(T)}]^{1/2}) × [2 × ${show(L)}/${show(b)}]^{0.3}`, `${show(term)}; breaks free above ${show(threshold)}`);
    step('Eq. 2-66', 'Speed after breaking free', `v_{o} = (1000/12)[T/ρ_{f}]^{1/2} (C_{1} + C_{2} × term)`,
      `83.33 × [${show(T)}/${show(rhoMass)}]^{1/2} × (${show(C1)} + ${show(C2)} × ${show(term)})`, vo > 0 ? `${show(vo)} ft/s` : '0: the object stays attached', `C_{1} = ${show(C1)}, C_{2} = ${show(C2)}`);

    if (values.iChart) {
      values.voChart = speedAt(values.iChart);
      warnings.push(impulseConflict('impulse', values.iChart, i));
      warnings.push({ level: 'note', text: values.voChart > 0 ? `With the impulse from the figure, the speed would be ${q('speed', values.voChart)}. Near the break-away point a small change in impulse changes the speed a lot.` : 'With the impulse from the figure, the object would stay attached. Near the break-away point a small change in impulse changes the speed a lot.' });
    }
    if (term > 9) warnings.push({ level: 'limit', text: `Figure 2-251 stops at a break-away term of 9 and this is ${show(term)}. Eq. 2-66 is used past the range the guide plots.` });
    warnings.push({ level: 'note', text: 'The constants come from tests on steel or aluminium members only (2-18.3).' });
    return { ok: true, values, steps, warnings };
  }

  Frag.secondary = { object, closeImpulse, readSpeedChart, loose, fixed };
})(globalThis.Frag = globalThis.Frag || {});
