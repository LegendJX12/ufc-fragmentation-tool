// Casing (primary) fragments: UFC 3-340-02 Section 2-17. All values in the guide's US units.
(function (Frag) {
  'use strict';
  const { checker, show, q } = Frag.numeric;
  const { PI, sqrt, exp, log, max } = Math;

  const MASS_METHOD = ['cylinder', 'cored', 'hollow']; // Section 2-17.3 only covers cylindrical casings
  const LIQUID_SHAPES = ['cylinder', 'sphere', 'cored']; // Figure 2-236
  const SHAPES = ['cylinder', 'sphere', 'cored', 'hollow', 'plate', 'sandwich'];

  // (v_o / Gurney constant)^2 from Table 2-6. r = W / W_c.
  const SPEED = {
    cylinder: (r) => r / (1 + r / 2),
    sphere: (r) => r / (1 + 0.6 * r),
    cored: (r, a) => r / (1 + ((3 + a) * r) / (6 * (1 + a))),
    plate: (r) => (0.6 * r) / (1 + r / 5 + 4 / (5 * r)),
  };
  const FORMULA = {
    cylinder: 'v_{o} = √(2E′) [ (W/W_{c}) / (1 + W/2W_{c}) ]^{1/2}',
    sphere: 'v_{o} = √(2E′) [ (W/W_{c}) / (1 + 3W/5W_{c}) ]^{1/2}',
    cored: 'v_{o} = √(2E′) [ (W/W_{c}) / (1 + (3+a)W / 6(1+a)W_{c}) ]^{1/2},  a = d_{co} / 1.6d_{i}',
    plate: 'v_{o} = √(2E′) [ (3W/5W_{c}) / (1 + W/5W_{c} + 4W_{c}/5W) ]^{1/2}',
  };

  function validate(input) {
    const c = checker(input);
    const { shape } = input;
    if (!SHAPES.includes(shape)) c.fail('shape', 'Choose a casing shape.');
    c.positive('gurney');
    const liquid = Boolean(input.fluid) && LIQUID_SHAPES.includes(shape);
    const byDims = input.weightMode === 'dimensions' && shape !== 'plate' && shape !== 'sandwich' && !liquid;
    const byLevel = input.fragMode === 'confidence';

    if (byDims) {
      ['di', 'tc', 'rhoE', 'rhoC'].forEach((k) => c.positive(k));
      if (shape !== 'sphere') c.positive('L');
      if (shape === 'cored' && c.positive('dCore') && input.dCore >= input.di) c.fail('dCore', 'The core must be smaller than the inside diameter.');
      if (shape === 'hollow' && c.positive('dVoid') && input.dVoid >= input.di) c.fail('dVoid', 'The hollow must be smaller than the inside diameter.');
    } else {
      c.positive('Wact');
      if (shape === 'sandwich') { c.positive('Wc1'); c.positive('Wc2'); } else c.positive('Wc');
      if (shape === 'cored') {
        c.positive('di');
        if (c.positive('dCore') && input.dCore >= input.di) c.fail('dCore', 'The core must be smaller than the inside diameter.');
      }
      if (liquid) {
        c.notNegative('Wci');
        c.positive('Wa');
        ['di', 'tc', 'L', 'rhoC'].forEach((k) => c.positive(k));
      }
    }
    if (byLevel) {
      if (!MASS_METHOD.includes(shape)) {
        c.fail('fragMode', 'The guide can only work out fragment weights for cylindrical casings (2-17.3.3). Choose “I’ll enter it” and type a fragment weight.');
      } else {
        ['motB', 'di', 'tc'].forEach((k) => c.positive(k));
        if (!(input.CL > 0 && input.CL < 1)) {
          c.fail('CL', input.CL > 1 && input.CL < 100
            ? `Enter the confidence level as a decimal: ${Number((input.CL / 100).toPrecision(8))} for ${input.CL}%, for example 0.95 for 95%.`
            : 'Enter a decimal between 0 and 1, such as 0.95.');
        }
      }
    } else c.positive('ownWf');
    c.notNegative('Rf');
    return { c, liquid, byDims, byLevel };
  }

  function calc(input) {
    const { c, liquid, byDims, byLevel } = validate(input);
    if (c.errors.length) return c.result();

    const { shape, gurney, di, tc, L, rhoE, rhoC } = input;
    const steps = [];
    const warnings = [];
    const step = (ref, title, formula, sub, result, given = '') => steps.push({ ref, title, formula, given, sub, result });
    const warn = (level, text) => warnings.push({ level, text });
    const values = {};

    // Charge and casing weights
    let Wact = input.Wact;
    let Wouter = shape === 'sandwich' ? input.Wc1 + input.Wc2 : input.Wc;
    if (byDims) {
      const inner = shape === 'cored' ? input.dCore : shape === 'hollow' ? input.dVoid : 0;
      const do_ = di + 2 * tc;
      if (shape === 'sphere') {
        Wact = (PI / 6) * di ** 3 * rhoE;
        Wouter = (PI / 6) * (do_ ** 3 - di ** 3) * rhoC;
        step('Geometry', 'Explosive weight', 'W_{ACT} = (π/6) d_{i}^{3} ρ_{e}', `(π/6) × ${show(di)}³ × ${show(rhoE)}`, `${show(Wact)} lb`);
        step('Geometry', 'Casing weight', 'W_{c} = (π/6) [(d_{i}+2t_{c})^{3} − d_{i}^{3}] ρ_{c}', `(π/6) × [${show(do_)}³ − ${show(di)}³] × ${show(rhoC)}`, `${show(Wouter)} lb`);
      } else {
        Wact = (PI / 4) * (di ** 2 - inner ** 2) * L * rhoE;
        Wouter = (PI / 4) * (do_ ** 2 - di ** 2) * L * rhoC;
        step('Geometry', 'Explosive weight', inner ? 'W_{ACT} = (π/4)(d_{i}^{2} − d_{inner}^{2}) L ρ_{e}' : 'W_{ACT} = (π/4) d_{i}^{2} L ρ_{e}',
          `(π/4) × ${inner ? `(${show(di)}² − ${show(inner)}²)` : `${show(di)}²`} × ${show(L)} × ${show(rhoE)}`, `${show(Wact)} lb`);
        step('Geometry', 'Casing weight', 'W_{c} = (π/4)[(d_{i}+2t_{c})^{2} − d_{i}^{2}] L ρ_{c}', `(π/4) × [${show(do_)}² − ${show(di)}²] × ${show(L)} × ${show(rhoC)}`, `${show(Wouter)} lb`);
        warn('note', 'The casing weight counts the cylinder wall only, not the end plates.');
      }
    }
    const W = 1.2 * Wact;
    step(liquid ? 'Eq. 2-34' : 'Eq. 2-33', 'Design charge weight, with the 20% safety factor', 'W = 1.2 W_{ACT}', `1.2 × ${show(Wact)}`, `${show(W)} lb`);

    let Wc = Wouter;
    if (liquid) {
      Wc = Wouter + input.Wci + input.Wa;
      step('Eq. 2-35', 'Total weight pushed by the explosive', 'W_{c} = W_{CO} + W_{CI} + W_{A}', `${show(Wouter)} + ${show(input.Wci)} + ${show(input.Wa)}`, `${show(Wc)} lb`);
    }
    const r = W / Wc;
    Object.assign(values, { Wact, W, Wc, ratio: r });

    // Initial speed
    if (shape === 'sandwich') {
      const light = Math.min(input.Wc1, input.Wc2);
      const heavy = max(input.Wc1, input.Wc2);
      const g = (light + W / 2) / (heavy + W / 2);
      const gas = (W / 3) * (1 - g + g * g);
      values.vo = gurney * sqrt(W / (light + heavy * g * g + gas));
      values.voOther = g * values.vo;
      if (light === heavy) {
        step('Table 2-6', 'Initial speed of both plates', 'v_{o} = √(2E′) [ (W/2W_{c1}) / (1 + W/6W_{c1}) ]^{1/2}', `${show(gurney)} × [ ${show(W / (2 * light))} / (1 + ${show(W / (6 * light))}) ]^{1/2}`, `${show(values.vo)} ft/s`);
      } else {
        const printed = gurney * sqrt(W / (light + heavy * g + gas));
        step('Table 2-6', 'Ratio of plate speeds', 'g = (W_{c1} + W/2) / (W_{c2} + W/2)', `(${show(light)} + ${show(W / 2)}) / (${show(heavy)} + ${show(W / 2)})`, show(g));
        step('Table 2-6, corrected', 'Initial speed of the lighter plate', 'v_{o} = √(2E′) [ W / (W_{c1} + W_{c2}g^{2} + (W/3)(1 − g + g^{2})) ]^{1/2}',
          `${show(gurney)} × [ ${show(W)} / (${show(light)} + ${show(heavy)} × ${show(g)}² + ${show(gas)}) ]^{1/2}`, `${show(values.vo)} ft/s`);
        warn('conflict', `Table 2-6 prints W_{c2}g where energy balance needs W_{c2}g^{2}. As printed, the lighter plate would leave at ${q('speed', printed)}. This tool uses the corrected form because the speed is higher.`);
      }
    } else {
      const kind = shape === 'hollow' ? 'cylinder' : shape;
      const a = shape === 'cored' ? input.dCore / (1.6 * di) : 0;
      const factor = sqrt(SPEED[kind](r, a));
      values.vo = gurney * factor;
      step(shape === 'cylinder' ? 'Eq. 2-32' : 'Table 2-6', shape === 'hollow' ? 'Initial speed, upper limit (as a solid cylinder)' : 'Initial speed', FORMULA[kind],
        `${show(gurney)} × ${show(factor)}`, `${show(values.vo)} ft/s`, `W/W_{c} = ${show(r)}${shape === 'cored' ? `, a = ${show(a)}` : ''}`);
      if (shape === 'hollow') {
        values.voLow = gurney * sqrt(SPEED.plate(r));
        step('Table 2-6', 'Initial speed, lower limit (as a single plate)', FORMULA.plate, `${show(gurney)} × ${show(sqrt(SPEED.plate(r)))}`, `${show(values.voLow)} ft/s`, `W/W_{c} = ${show(r)}`);
        warn('note', 'The guide has no speed formula for a hollow charge, only an upper and a lower limit. The upper limit is used.');
      }
      if (shape === 'cored') {
        const Wco = byDims ? (PI / 4) * input.dCore ** 2 * L * 0.283 : input.Wco;
        if (Wco > 3 * W) {
          const k = 1 - (0.02 * Wco) / W;
          warn('note', k > 0
            ? `The steel core is ${show(Wco / W)} times heavier than the charge. Table 2-6 allows the speed to be reduced to ${q('speed', values.vo * sqrt(k))}. This tool keeps the higher speed.`
            : 'The steel core is so heavy that the reduction factor in Table 2-6 no longer works. This tool keeps the unreduced speed.');
        }
      }
    }

    // Fragment weights
    let Wf = input.ownWf;
    if (byLevel) {
      const { CL, motB, motA } = input;
      const mB = motB * tc ** (5 / 6) * di ** (1 / 3) * (1 + tc / di);
      let MA = mB;
      step('Eq. 2-37', 'Fragment distribution factor', 'M_{A} = B t_{c}^{5/6} d_{i}^{1/3} (1 + t_{c}/d_{i})', `${show(motB)} × ${show(tc)}^{5/6} × ${show(di)}^{1/3} × (1 + ${show(tc)}/${show(di)})`, `${show(mB)} oz^{1/2}`);
      if (liquid && motA > 0) {
        const mA = ((motA * tc * (di + tc) ** 1.5) / di) * sqrt(1 + W / (2 * Wouter));
        MA = max(mA, mB);
        step('Eq. 2-45', 'Fragment distribution factor for a thick outer casing; the larger value governs', 'M_{A} = A t_{c} [(d_{i}+t_{c})^{3/2} / d_{i}] [1 + W/2W_{c}]^{1/2}',
          `${show(motA)} × ${show(tc)} × [${show(di + tc)}^{3/2} / ${show(di)}] × [1 + ${show(W / (2 * Wouter))}]^{1/2}`, `${show(mA)} oz^{1/2}; use ${show(MA)}`);
      } else if (liquid) {
        warn('limit', 'Table 2-7 gives no A constant for this explosive, so Eq. 2-45 could not be checked. The fragment weight may be too low.');
      }
      const NT = (8 * Wouter) / MA ** 2;
      const Wavg = 2 * MA ** 2;
      step('Eq. 2-39', 'Total number of fragments', 'N_{T} = 8W_{c} / M_{A}^{2}', `8 × ${show(Wouter)} / ${show(MA)}²`, show(NT));
      step('Eq. 2-40', 'Average fragment weight', 'W̄_{f} = 2M_{A}^{2}', `2 × ${show(MA)}²`, `${show(Wavg)} oz`);
      if (CL <= 0.9999) {
        Wf = (MA * log(1 - CL)) ** 2;
        step('Eq. 2-42', 'Design fragment weight', 'W_{f} = M_{A}^{2} ln^{2}(1 − C_{L})', `${show(MA)}² × ln²(1 − ${CL})`, `${show(Wf)} oz`);
      } else {
        Wf = (MA * log(1 - CL * (1 - exp((-4 * sqrt(Wouter)) / MA)))) ** 2;
        step('Eq. 2-43', 'Design fragment weight, for C_{L} above 0.9999', 'W_{f} = M_{A}^{2} ln^{2}[1 − C_{L}(1 − e^{−4√W_{c}/M_{A}})]', `${show(MA)}² × ln²[1 − ${CL}(1 − e^{−4√${show(Wouter)}/${show(MA)}})]`, `${show(Wf)} oz`);
      }
      const Nf = NT * exp(-sqrt(Wf) / MA);
      step('Eq. 2-36', 'Fragments heavier than the design fragment', 'N_{f} = N_{T} e^{−√W_{f}/M_{A}}', `${show(NT)} × e^{−√${show(Wf)}/${show(MA)}}`, show(Nf));
      Object.assign(values, { MA, NT, Wavg, Nf });
      if (NT > 1) {
        values.Wmax = (MA * log(NT)) ** 2;
        step('Eq. 2-38', 'Largest fragment expected', 'W_{f} = [M_{A} ln(8W_{c}/M_{A}^{2})]^{2}', `[${show(MA)} × ln(${show(NT)})]²`, `${show(values.Wmax)} oz`);
      }
      if (Nf < 1) warn('note', 'Fewer than one fragment is expected to be heavier than this, so the design fragment is at least as heavy as the largest one the casing should produce.');
      warn('note', 'These fragment weights do not apply to casings designed to break in a set pattern (2-17.3.1). For a casing whose thickness or diameter varies a lot, run each length separately and use the worst result (2-17.3.2).');
      if (Wf / 16 > Wouter) warn('limit', 'The design fragment is heavier than the whole casing. The method does not suit this casing: check the thickness and weight.');
    }
    values.Wf = Wf;

    // Speed on impact
    const ratio = exp((-0.004 * input.Rf) / Wf ** (1 / 3));
    values.vs = values.vo * ratio;
    step('Eq. 2-48', 'Speed on impact', 'v_{s} = v_{o} e^{−0.004R_{f}/W_{f}^{1/3}}', `${show(values.vo)} × e^{−0.004 × ${show(input.Rf)} / ${show(Wf)}^{1/3}}`, `${show(values.vs)} ft/s`);
    if (input.Rf <= 20) warn('note', `Within ${q('foot', 20)} the guide allows the loss of speed to be ignored (2-17.4), so you can use the initial speed.`);

    // Fragment size
    const lb = Wf / 16;
    if (liquid) {
      const od = di + 2 * tc;
      const diAdj = sqrt(1.25 * od ** 2 + di ** 2);
      const tcAdj = 0.75 * od - 0.5 * diAdj;
      let Lf = (4 * lb) / (PI * rhoC * tcAdj ** 2);
      step('Eq. 2-49', 'Inside diameter when the casing bursts', 'd_{i}′ = [1.25(d_{i}+2t_{c})^{2} + d_{i}^{2}]^{1/2}', `[1.25 × ${show(od)}² + ${show(di)}²]^{1/2}`, `${show(diAdj)} in`);
      step('Eq. 2-50', 'Casing thickness when it bursts', 't_{c}′ = 0.75(d_{i}+2t_{c}) − 0.5d_{i}′', `0.75 × ${show(od)} − 0.5 × ${show(diAdj)}`, `${show(tcAdj)} in`);
      step('Eq. 2-51', 'Length of a round rod of this weight', 'L_{f} = 4W_{f} / πρ_{c}t_{c}′^{2}', `4 × ${show(lb)} / (π × ${show(rhoC)} × ${show(tcAdj)}²)`, `${show(Lf)} in`);
      if (Lf > L) {
        Lf = L;
        values.bf = lb / (rhoC * tcAdj * L);
        step('Eq. 2-52', 'The rod would be longer than the casing, so it is a flat strip of this width', 'b_{f} = W_{f} / ρ_{c}t_{c}′L_{cyl}', `${show(lb)} / (${show(rhoC)} × ${show(tcAdj)} × ${show(L)})`, `${show(values.bf)} in`);
      }
      Object.assign(values, { diAdj, tcAdj, Lf });
    } else {
      values.d = (lb / 0.186) ** (1 / 3);
      values.dAlt = (lb / 0.34) ** (1 / 3);
      step('Figure 2-244(a)', 'Diameter of the standard fragment, nose factor N = 0.845', 'd = (W_{f} / 0.186)^{1/3}', `(${show(lb)} / 0.186)^{1/3}`, `${show(values.d)} in`);
      step('Figure 2-244(b)', 'Diameter of the sharper alternate fragment, N = 1.00', 'd = (W_{f} / 0.34)^{1/3}', `(${show(lb)} / 0.34)^{1/3}`, `${show(values.dAlt)} in`);
    }
    return { ok: true, values, steps, warnings };
  }

  Frag.primary = { calc, MASS_METHOD, LIQUID_SHAPES };
})(globalThis.Frag = globalThis.Frag || {});
