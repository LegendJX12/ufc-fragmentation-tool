// Loads the page's plain scripts into Node so the tests run the same code as the browser.
const path = require('node:path');
const fs = require('node:fs');
const ORDER = ['data/charts.js', 'data/tables.js', 'engine/numeric.js', 'engine/units.js', 'engine/range.js', 'engine/primary.js', 'engine/secondary.js', 'ui/forms.js'];
for (const f of ORDER) {
  const p = path.join(__dirname, '..', 'js', f);
  if (fs.existsSync(p)) require(p);
}
module.exports = globalThis.Frag || {};
module.exports.near = function near(assert, actual, expected, relTol, msg) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= Math.abs(expected) * relTol,
    `${msg || 'value'}: got ${actual}, expected ${expected} within ${relTol * 100}%`);
};
