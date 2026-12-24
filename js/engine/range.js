// Maximum range: UFC 3-340-02 Section 2-19, Figure 2-252 and Equations 2-70 to 2-73.
(function (Frag) {
  'use strict';
  const { checker, show, q, loglog, massOf, G_FT } = Frag.numeric;

  // Flight with drag, in dimensionless form. Lengths are multiples of M/(12 rho C_D A_D);
  // X is the horizontal axis of Figure 2-252, equal to the launch speed squared.
  function fly(X, angle, keepPath) {
    let vx = Math.sqrt(X) * Math.cos(angle);
    let vy = Math.sqrt(X) * Math.sin(angle);
    let x = 0;
    let y = 0;
    const path = [[0, 0]];
    const size = Math.min(1, Math.sqrt(X)); // short flights need short time steps
    for (let n = 0; n < 200000; n++) {
      const dt = (0.01 * size) / (1 + Math.hypot(vx, vy));
      const h = Math.hypot(vx, vy) / 2;
      const mx = vx - (h * vx * dt) / 2;
      const my = vy - ((1 + h * vy) * dt) / 2;
      const hm = Math.hypot(mx, my) / 2;
      const nx = x + mx * dt;
      const ny = y + my * dt;
      if (ny < 0) {
        const end = x + ((nx - x) * y) / (y - ny);
        path.push([end, 0]);
        return keepPath ? path : end;
      }
      vx -= hm * mx * dt;
      vy -= (1 + hm * my) * dt;
      x = nx;
      y = ny;
      if (keepPath && n % 10 === 9) path.push([x, y]);
    }
    throw new Error('Trajectory did not land');
  }

  function farthest(X) {
    let lo = (5 * Math.PI) / 180;
    let hi = (50 * Math.PI) / 180;
    while (hi - lo > 0.002) {
      const a = lo + (hi - lo) / 3;
      const b = hi - (hi - lo) / 3;
      if (fly(X, a) < fly(X, b)) lo = a; else hi = b;
    }
    const angle = (lo + hi) / 2;
    return { angle, Y: fly(X, angle) };
  }

  function calc(input) {
    const c = checker(input);
    ['vo', 'weight', 'CD', 'A', 'rho', 'ao'].forEach((k) => c.positive(k));
    if (c.errors.length) return c.result();

    const { vo, weight, CD, A, rho, ao } = input;
    const steps = [];
    const warnings = [];
    const M = massOf(weight);
    const k = (12 * rho * CD * A) / M; // per foot
    const X = (k * vo ** 2) / G_FT;
    const Y = loglog(Frag.charts.f2_252, X);
    const best = farthest(X);
    const Rcheck = best.Y / k;
    const R = Y === null ? Rcheck : Y / k;

    steps.push({ ref: 'Geometry', title: 'Mass', formula: 'M = W / (32.2 × 12 × 10^{−6})', sub: `${show(weight)} / 0.0003864`, result: `${show(M)} lb-ms²/in` });
    steps.push({ ref: 'Figure 2-252', title: 'Horizontal axis of the chart', formula: '12ρ_{o}C_{D}A_{D}v_{o}^{2} / Mg', sub: `12 × ${show(rho)} × ${show(CD)} × ${show(A)} × ${show(vo)}² / (${show(M)} × 32.2)`, result: show(X) });
    if (Y !== null) {
      steps.push({ ref: 'Figure 2-252', title: 'Read from the chart', formula: '12ρ_{o}C_{D}A_{D}R / M', given: `at ${show(X)}`, sub: '', result: show(Y) });
      steps.push({ ref: 'Figure 2-252', title: 'Maximum range', formula: 'R = value × M / 12ρ_{o}C_{D}A_{D}', sub: `${show(Y)} × ${show(M)} / (12 × ${show(rho)} × ${show(CD)} × ${show(A)})`, result: `${show(R)} ft` });
    } else {
      warnings.push({ level: 'limit', text: `This case is outside Figure 2-252 (its axis runs from 0.01 to 1000 and this is ${show(X)}). The range comes from solving Eq. 2-70 to 2-73 instead.` });
    }
    steps.push({ ref: 'Eq. 2-70 to 2-73', title: Y === null ? 'Maximum range from the equations of motion' : 'Check: maximum range from the equations of motion', formula: 'a_{x} = −C_{D}A_{D}ρ_{o}v^{2} cos α / 2M,  a_{y} = −g − C_{D}A_{D}ρ_{o}v^{2} sin α / 2M', given: `solved in small time steps; farthest when thrown at ${Math.round((best.angle * 180) / Math.PI)}°`, sub: '', result: `${show(Rcheck)} ft` });
    if (vo > ao) {
      warnings.push({ level: 'limit', text: `The object starts faster than the speed of sound (${q('speed', ao)}). The guide’s range method is only valid below that (2-19), so treat this range as a rough guide.` });
    }
    const path = fly(X, best.angle, true).map(([x, y]) => [x / k, y / k]);
    return { ok: true, values: { M, X, Y, R, Rcheck, angle: (best.angle * 180) / Math.PI, path }, steps, warnings };
  }

  Frag.range = { calc };
})(globalThis.Frag = globalThis.Frag || {});
