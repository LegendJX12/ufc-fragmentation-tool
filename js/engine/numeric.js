// Number helpers shared by every calculation.
(function (Frag) {
  'use strict';

  // Read a curve on log-log axes. Returns null outside the printed curve: never extrapolates.
  function loglog(points, x) {
    const last = points.length - 1;
    if (!(x >= points[0][0] && x <= points[last][0])) return null;
    let lo = 0;
    let hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][0] <= x) lo = mid; else hi = mid;
    }
    const [x0, y0] = points[lo];
    const [x1, y1] = points[hi];
    return y0 * Math.pow(y1 / y0, Math.log(x / x0) / Math.log(x1 / x0));
  }

  // Read what a person typed. "1,000" is a thousand; "1,5" could mean two things, so it is rejected.
  function parseNumber(text) {
    if (typeof text === 'number') return Number.isFinite(text) ? text : NaN;
    if (typeof text !== 'string') return NaN;
    let s = text.trim();
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, '');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  // Collects input problems, one message per field.
  function checker(input) {
    const errors = [];
    const fail = (field, message) => {
      if (!errors.some((e) => e.field === field)) errors.push({ field, message });
      return false;
    };
    return {
      errors,
      fail,
      positive(field) {
        const v = input[field];
        if (v === undefined || v === null || Number.isNaN(v)) return fail(field, 'Enter a number.');
        return v > 0 ? true : fail(field, 'Must be more than zero.');
      },
      notNegative(field) {
        const v = input[field];
        if (v === undefined || v === null || Number.isNaN(v)) return fail(field, 'Enter a number.');
        return v >= 0 ? true : fail(field, 'Cannot be negative.');
      },
      result: () => ({ ok: false, errors }),
    };
  }

  // Engineering notation for the written steps: 4 significant figures, thousands separated.
  function show(x) {
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e7 || a < 1e-4) {
      const [m, e] = x.toExponential(3).split('e');
      return `${m.replace('-', '−')} × 10^{${String(Number(e)).replace('-', '−')}}`;
    }
    return Number(x.toPrecision(4)).toLocaleString('en-US', { maximumFractionDigits: 8 }).replace('-', '−');
  }

  // A quantity inside a message. The page fills it in with the person's units (see units.js).
  const q = (dim, x) => `[[${dim}:${x}]]`;

  const G_FT = 32.2; // ft/s2, the guide's value
  Frag.numeric = { loglog, parseNumber, checker, show, q, G_FT, massOf: (lb) => lb / (G_FT * 12e-6) };
})(globalThis.Frag = globalThis.Frag || {});
