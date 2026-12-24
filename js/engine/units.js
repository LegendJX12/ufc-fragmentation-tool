// Unit conversion at the edges of the page. The calculations themselves always run in US units.
(function (Frag) {
  'use strict';
  const LB = 0.45359237; // kg
  const PSI = 6.894757293; // kPa
  const PER_IN3 = LB / 0.0254 ** 3; // lb/in3 to kg/m3

  // [US label, metric label, metric per US]
  const DIMS = {
    none: ['', '', 1],
    inch: ['in', 'mm', 25.4],
    foot: ['ft', 'm', 0.3048],
    pound: ['lb', 'kg', LB],
    ounce: ['oz', 'g', (LB * 1000) / 16],
    speed: ['ft/s', 'm/s', 0.3048],
    pressure: ['psi', 'kPa', PSI],
    impulse: ['psi-ms', 'kPa-ms', PSI],
    densityIn: ['lb/in³', 'kg/m³', PER_IN3],
    densityFt: ['lb/ft³', 'kg/m³', PER_IN3 / 1728],
    airDensity: ['lb-ms^{2}/in^{4}', 'kg/m³', PER_IN3 * 32.2 * 12e-6],
    area: ['in²', 'mm²', 645.16],
    toughness: ['in-lb/in³', 'MPa', PSI / 1000],
    mottA: ['oz^{1/2} in^{−3/2}', 'oz^{1/2} in^{−3/2}', 1],
    mottB: ['oz^{1/2} in^{−7/6}', 'oz^{1/2} in^{−7/6}', 1],
    degree: ['°', '°', 1],
  };
  const factor = (dim, system) => (system === 'metric' ? DIMS[dim][2] : 1);

  function format(x) {
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e9 || a < 1e-5) return x.toExponential(3);
    return Number(x.toPrecision(4)).toLocaleString('en-US', { maximumFractionDigits: 10 });
  }

  const label = (dim, system) => DIMS[dim][system === 'metric' ? 1 : 0];
  // Replace [[speed:123.4]] marks in a message with a value in the chosen units
  const fill = (text, system) => text.replace(/\[\[(\w+):([^\]]+)\]\]/g, (_, dim, x) => `${format(Number(x) * factor(dim, system))} ${label(dim, system)}`);

  Frag.units = {
    DIMS,
    toUS: (dim, x, system) => x / factor(dim, system),
    fromUS: (dim, x, system) => x * factor(dim, system),
    label,
    fill,
    format,
    editable: (x) => String(Number(x.toPrecision(6))),
  };
})(globalThis.Frag = globalThis.Frag || {});
