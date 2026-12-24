// The sketch at the top of the sheet: the case being calculated, redrawn as the inputs change.
(function (Frag) {
  'use strict';
  const { svg, svgText } = Frag.dom;
  const H = 210;

  const line = (x1, y1, x2, y2, cls = 'ink') => svg('line', { x1, y1, x2, y2, class: cls });
  const label = (x, y, text, anchor = 'middle', cls = '') => svgText(svg('text', { x, y, 'text-anchor': anchor, class: cls }), text);
  const arrow = (x1, x2, y) => {
    const d = Math.sign(x2 - x1) * 9;
    return svg('g', {}, line(x1, y, x2, y), svg('path', { d: `M${x2 - d} ${y - 4}L${x2} ${y}L${x2 - d} ${y + 4}`, class: 'ink open' }));
  };
  // A dimension line with its end ticks and value
  const span = (x1, x2, y, text) => svg('g', {}, line(x1, y, x2, y, 'dim'), line(x1 - 3, y + 4, x1 + 3, y - 4, 'dim'), line(x2 - 3, y + 4, x2 + 3, y - 4, 'dim'), label((x1 + x2) / 2, y - 6, text));
  const hatch = (x, y, w, h) => {
    const g = svg('g', {});
    const n = Math.max(2, Math.round(Math.max(w, h) / 9));
    for (let k = 0; k < n; k++) g.append(h > w ? line(x, y + ((k + 1) * h) / n, x + w, y + (k * h) / n, 'dim') : line(x + (k * w) / n, y + h, x + ((k + 1) * w) / n, y, 'dim'));
    return g;
  };

  function casing(g, W, v, r, fmt) {
    const x = r.values;
    const narrow = W < 460;
    const big = narrow ? 42 : 62; // outside radius on the page
    const cx = narrow ? 58 : 108;
    const cy = 92;
    let toScale = true;
    if (v.shape === 'plate' || v.shape === 'sandwich') {
      toScale = false;
      g.append(svg('rect', { x: cx - 22, y: cy - 60, width: 44, height: 120, class: 'charge' }));
      g.append(svg('rect', { x: cx + 22, y: cy - 60, width: 10, height: 120, class: 'steel' }));
      if (v.shape === 'sandwich') g.append(svg('rect', { x: cx - 32, y: cy - 60, width: 10, height: 120, class: 'steel' }));
    } else {
      const known = v.di > 0 && v.tc > 0 && (x.MA || x.diAdj || (v.weightMode === 'dimensions'));
      const di = known ? v.di : 10;
      const tc = known ? v.tc : 0.8;
      const k = big / (di / 2 + tc);
      const c = (rad, cls) => g.append(svg('circle', { cx, cy, r: rad, class: cls }));
      c(big, 'steel');
      if (x.diAdj) { c((di / 2) * k, 'liquid'); c((di / 4) * k + 2, 'steel'); c((di / 4) * k, 'charge'); } else c((di / 2) * k, 'charge');
      if (v.shape === 'cored') c(Math.min(((v.dCore || di / 3) / 2) * k, x.diAdj ? (di / 5) * k : big - 2), 'steel');
      if (v.shape === 'hollow') c(((v.weightMode === 'dimensions' && v.dVoid ? v.dVoid : di / 3) / 2) * k, 'void');
      toScale = known && !x.diAdj && !(v.shape === 'hollow' && v.weightMode !== 'dimensions');
      if (known) g.append(span(cx - (di / 2) * k, cx + (di / 2) * k, 182, `${fmt.num('inch', v.di)} inside`));
    }
    const wall = W - 40;
    g.append(svg('rect', { x: wall, y: 26, width: 12, height: 132, class: 'wall' }), hatch(wall, 26, 12, 132));
    const from = cx + big + 10;
    g.append(svg('path', { d: `M${from + 4} ${cy - 5}l9 -3l5 7l-6 7l-8 -3z`, class: 'steel piece' }));
    g.append(arrow(from + 24, wall - 6, cy));
    const mid = (from + 24 + wall) / 2;
    g.append(label(from + 24, cy - 12, fmt.num('speed', x.vo), 'start'), label(wall - 8, cy - 12, fmt.num('speed', x.vs), 'end'), label(mid, cy + 22, `over ${fmt.num('foot', v.Rf)}`));
    return toScale ? 'Casing drawn to scale. Distance is not.' : 'Not to scale.';
  }

  function loose(g, W, v, r, fmt) {
    const x = r.values;
    const inch = 1 / 12;
    const deep = { rodSide: 2 * v.r, rodEnd: v.len, sphere: 2 * v.r, disc: v.h, cube: v.s, bar: v.h, strip: v.h }[v.kind] || 2 * (v.X || 0) || 2;
    const tall = { rodSide: 2 * v.r, rodEnd: 2 * v.r, sphere: 2 * v.r, disc: 2 * v.r, cube: v.s, bar: v.b, strip: v.b }[v.kind] || v.H || 2;
    const room = W - 150;
    const k = Math.min(room / (x.Re + v.R + deep * inch), 62 / x.Re, 110 / (tall * inch));
    const radius = Math.max(4, x.Re * k);
    const w = Math.max(5, deep * inch * k);
    const h = Math.max(6, tall * inch * k);
    const floor = 150;
    const toScale = radius === x.Re * k && w === deep * inch * k && h === tall * inch * k;
    const cx = 36 + radius;
    const front = cx + Math.max(v.R * k, radius + 2);
    const mid = floor - Math.max(h / 2, radius) - (v.ground ? 0 : 0);
    const oy = v.ground ? floor - h / 2 : mid;
    g.append(svg('circle', { cx, cy: v.ground ? floor - radius : mid, r: radius, class: 'charge' }));
    const round = v.kind === 'rodSide' || v.kind === 'sphere';
    g.append(round ? svg('ellipse', { cx: front + w / 2, cy: oy, rx: w / 2, ry: h / 2, class: 'steel' }) : svg('rect', { x: front, y: oy - h / 2, width: w, height: h, class: 'steel' }));
    if (v.ground) g.append(line(16, floor, W - 16, floor), hatch(16, floor, W - 32, 7));
    g.append(line(cx, floor - radius, cx, 182, 'dim'), line(front, oy, front, 182, 'dim'), span(cx, front, 182, fmt.num('foot', v.R)));
    const start = Math.min(front + w + 8, W - 60);
    g.append(arrow(start, start + 40, oy));
    const tx = start + 46;
    g.append(tx + 70 > W ? label(W - 14, oy - 14, fmt.num('speed', x.vo), 'end') : label(tx, oy + 4, fmt.num('speed', x.vo), 'start'));
    return toScale ? 'Drawn to scale.' : 'The distance is to scale. The charge or object is drawn larger so you can see it.';
  }

  function fixed(g, W, v, r, fmt) {
    const both = v.support === 'fixed';
    const depth = v.section === 'rect' ? v.h : v.b;
    const room = W - 150;
    const k = Math.min(room / v.L, 52 / depth, 420 / v.L);
    const len = v.L * k;
    const h = Math.max(4, depth * k);
    const x0 = (W - len) / 2;
    const y0 = 104;
    g.append(hatch(x0 - 12, y0 - 34, 12, 68 + h), line(x0, y0 - 34, x0, y0 + 34 + h));
    if (both) g.append(hatch(x0 + len, y0 - 34, 12, 68 + h), line(x0 + len, y0 - 34, x0 + len, y0 + 34 + h));
    g.append(svg('rect', { x: x0, y: y0, width: len, height: h, class: 'steel' }));
    const n = Math.max(3, Math.round(len / 42));
    for (let i = 0; i < n; i++) {
      const ax = x0 + ((i + 0.5) * len) / n;
      g.append(line(ax, 48, ax, y0 - 8, 'blast'), svg('path', { d: `M${ax - 4} ${y0 - 17}L${ax} ${y0 - 7}L${ax + 4} ${y0 - 17}`, class: 'blast open' }));
    }
    g.append(label(W / 2, 34, `Blast impulse ${fmt.num('impulse', r.values.i)}`));
    g.append(span(x0, x0 + len, Math.min(196, y0 + h + 40), fmt.num('inch', v.L)));
    return h === depth * k ? 'Member drawn to scale.' : 'Not to scale.';
  }

  function range(g, W, v, r, fmt) {
    const { path, Rcheck, angle } = r.values;
    const top = Math.max(...path.map((p) => p[1]));
    const k = Math.min((W - 90) / Rcheck, 106 / top);
    const x0 = (W - Rcheck * k) / 2;
    const floor = 152;
    g.append(line(16, floor, W - 16, floor), hatch(16, floor, W - 32, 7));
    g.append(svg('path', { d: path.map(([x, y], i) => `${i ? 'L' : 'M'}${(x0 + x * k).toFixed(1)} ${(floor - y * k).toFixed(1)}`).join(''), class: 'path' }));
    g.append(svg('circle', { cx: x0, cy: floor, r: 5, class: 'steel' }), svg('circle', { cx: x0 + Rcheck * k, cy: floor, r: 5, class: 'steel' }));
    const peak = path.find((p) => p[1] === top);
    g.append(label(x0 + peak[0] * k, floor - top * k - 10, `${fmt.num('foot', top)} high, thrown at ${Math.round(angle)}°`));
    g.append(span(x0, x0 + Rcheck * k, 188, fmt.num('foot', Rcheck)));
    return r.values.Y === null ? 'Path to scale, solved from Eq. 2-70 to 2-73.' : 'Path to scale, solved from Eq. 2-70 to 2-73. The answer above is read from Figure 2-252, so the two differ a little.';
  }

  const kinds = { casing, loose, fixed, range };
  Frag.drawing = {
    draw(id, v, r, fmt, width) {
      const W = Math.max(300, width - 2);
      const g = svg('g', {});
      const note = kinds[id](g, W, v, r, fmt);
      return { note, node: svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'sketch', role: 'img', 'aria-label': `Sketch of this case. ${note}` }, g) };
    },
  };
})(globalThis.Frag = globalThis.Frag || {});
