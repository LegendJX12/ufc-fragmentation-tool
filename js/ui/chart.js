// Draws a guide chart with this case marked on it. Everything is grey except the curve that applies.
(function (Frag) {
  'use strict';
  const { el, svg, svgText, rich } = Frag.dom;
  const { format } = Frag.units;

  function scale(axis, from, to) {
    const [a, b] = axis.domain;
    const f = axis.log ? Math.log10 : (x) => x;
    const k = (to - from) / (f(b) - f(a));
    const at = (x) => from + (f(x) - f(a)) * k;
    at.invert = (p) => { const u = f(a) + (p - from) / k; return axis.log ? 10 ** u : u; };
    return at;
  }

  function ticks(axis, room, crowded = 75) { // crowded: fewest pixels per tenfold step that fit labels at 1, 2 and 5
    const [a, b] = axis.domain;
    if (!axis.log) {
      const raw = (b - a) / Math.max(2, Math.floor(room / 70));
      const mag = 10 ** Math.floor(Math.log10(raw));
      const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
      const major = [];
      for (let k = Math.ceil(a / step - 1e-9); k * step <= b * (1 + 1e-9); k++) major.push(Number((k * step).toPrecision(10)));
      return { major, minor: [] };
    }
    const major = [];
    const minor = [];
    const decades = Math.log10(b / a);
    const perDecade = room / decades;
    const labelled = perDecade > 150 ? [1, 2, 3, 5, 7] : perDecade > crowded ? [1, 2, 5] : [1];
    const skip = perDecade < 34 ? 2 : 1;
    for (let d = Math.floor(Math.log10(a)); d <= Math.ceil(Math.log10(b)); d++) {
      for (let m = 1; m <= 9; m++) {
        const x = Number((m * 10 ** d).toPrecision(3));
        if (x < a * 0.9999 || x > b * 1.0001) continue;
        if (labelled.includes(m) && (m > 1 || d % skip === 0)) major.push(x); else minor.push(x);
      }
    }
    return { major, minor: decades > 5 ? [] : minor };
  }

  const tickText = (x) => (x !== 0 && (x >= 1e5 || x < 1e-3) ? null : format(x));
  function writeTick(node, x) {
    const plain = tickText(x);
    if (plain !== null) { node.textContent = plain; return; }
    const e = Math.floor(Math.log10(x) + 1e-9);
    const m = Number((x / 10 ** e).toPrecision(2));
    svgText(node, `${m === 1 ? '' : `${m}×`}10^{${String(e).replace('-', '−')}}`);
  }

  function read(points, x, spec) {
    if (x < points[0][0] || x > points[points.length - 1][0]) return null;
    if (spec.x.log && spec.y.log) return Frag.numeric.loglog(points, x);
    const k = Math.max(1, points.findIndex((p) => p[0] >= x));
    const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]];
    const t = (x - x0) / (x1 - x0);
    return spec.y.log ? y0 * (y1 / y0) ** t : y0 + (y1 - y0) * t;
  }

  function draw(spec, width) {
    const height = Math.round(Math.min(400, Math.max(290, width * 0.62)));
    const ty = ticks(spec.y, height - 66);
    const widest = Math.max(...ty.major.map((y) => (tickText(y) || '10−4').length));
    const m = { top: 14, right: Math.min(112, 14 + 6.4 * Math.max(4, ...spec.curves.map((c) => c.label.length))), bottom: 52, left: 36 + 7 * widest };
    const box = { l: m.left, r: width - m.right, t: m.top, b: height - m.bottom };
    const X = scale(spec.x, box.l, box.r);
    const Y = scale(spec.y, box.b, box.t);
    const [px, py] = spec.point;
    const inside = px >= spec.x.domain[0] && px <= spec.x.domain[1] && py >= spec.y.domain[0] && py <= spec.y.domain[1];
    const root = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', tabindex: 0,
      'aria-label': `${spec.figure}, ${spec.title}. This case is at ${format(px)} across and ${format(py)} up.` });
    const clip = `clip-${Math.random().toString(36).slice(2)}`;
    root.append(svg('defs', {}, svg('clipPath', { id: clip }, svg('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t }))));

    const grid = svg('g', { class: 'grid' });
    const labels = svg('g', { class: 'ticks' });
    const tx = ticks(spec.x, box.r - box.l, spec.x.domain[1] > 1000 ? 140 : 75);
    const line = (x1, y1, x2, y2, cls) => svg('line', { x1, y1, x2, y2, class: cls });
    tx.minor.forEach((x) => grid.append(line(X(x), box.t, X(x), box.b, 'minor')));
    ty.minor.forEach((y) => grid.append(line(box.l, Y(y), box.r, Y(y), 'minor')));
    tx.major.forEach((x) => {
      grid.append(line(X(x), box.t, X(x), box.b, 'major'));
      const t = svg('text', { x: X(x), y: box.b + 18, 'text-anchor': 'middle' });
      writeTick(t, x);
      labels.append(t);
    });
    ty.major.forEach((y) => {
      grid.append(line(box.l, Y(y), box.r, Y(y), 'major'));
      const t = svg('text', { x: box.l - 8, y: Y(y) + 4, 'text-anchor': 'end' });
      writeTick(t, y);
      labels.append(t);
    });
    root.append(grid, labels,
      svgText(svg('text', { x: (box.l + box.r) / 2, y: height - 10, 'text-anchor': 'middle', class: 'axis' }), spec.x.label),
      svgText(svg('text', { transform: `translate(15 ${(box.t + box.b) / 2}) rotate(-90)`, 'text-anchor': 'middle', class: 'axis' }), spec.y.label));

    const lines = svg('g', { 'clip-path': `url(#${clip})`, fill: 'none' });
    const ends = [];
    [...spec.curves].sort((a, b) => Boolean(a.focus) - Boolean(b.focus)).forEach((c) => {
      lines.append(svg('path', { d: c.points.map(([x, y], k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(Math.max(y, spec.y.log ? spec.y.domain[0] / 1000 : y)).toFixed(1)}`).join(''),
        class: `curve${c.focus ? ' focus' : ''}${c.dash ? ' dash' : ''}` }));
      const seen = c.points.filter(([x, y]) => x >= spec.x.domain[0] && x <= spec.x.domain[1] && y >= spec.y.domain[0] * 0.999 && y <= spec.y.domain[1] * 1.001);
      if (seen.length) ends.push({ c, x: X(seen[seen.length - 1][0]), y: Y(seen[seen.length - 1][1]), sx: X(seen[0][0]), sy: Y(seen[0][1]) });
    });
    root.append(svg('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t, class: 'frame' }), lines);
    root.append(nameCurves(ends, box));

    if (inside) {
      const [cx, cy] = [X(px), Y(py)];
      root.append(line(cx, cy, cx, box.b, 'lead'), line(box.l, cy, cx, cy, 'lead'));
      const flipX = cx > box.r - 70;
      const nearFloor = cy > box.b - 30;
      root.append(svg('text', { x: cx + (flipX ? -7 : 7), y: box.b - 24, 'text-anchor': flipX ? 'end' : 'start', class: 'reading' }, document.createTextNode(format(px))));
      if (!nearFloor || cx > box.l + 130) root.append(svg('text', { x: box.l + 6, y: cy - 6, class: 'reading' }, document.createTextNode(format(py))));
      root.append(svg('circle', { cx, cy, r: 6.5, class: 'case' }));
      if (spec.pointLabel) root.append(svg('text', { x: cx + 12, y: cy - 10, class: 'reading strong' }, document.createTextNode(spec.pointLabel)));
    }

    // Pointer or arrow keys read the curves
    const hair = line(0, box.t, 0, box.b, 'hair');
    hair.style.display = 'none';
    root.append(hair);
    const tip = el('div', { class: 'tip', hidden: true });
    const readable = spec.curves.length <= 4 ? spec.curves : spec.curves.filter((c) => c.focus);
    const show = (pos) => {
      if (!readable.length || pos < box.l || pos > box.r) return hide();
      const x = X.invert(pos);
      hair.setAttribute('x1', pos);
      hair.setAttribute('x2', pos);
      hair.style.display = '';
      tip.replaceChildren(el('div', {}, format(x), ' across'), ...readable.map((c) => {
        const y = read(c.points, x, spec);
        return el('div', { class: c.focus ? 'key focus' : 'key' }, el('strong', {}, y === null ? 'no reading' : format(y)), ` ${c.label}`);
      }));
      tip.hidden = false;
      tip.style.left = `${Math.min(pos + 12, width - 170)}px`;
      tip.style.top = `${box.t + 8}px`;
      return undefined;
    };
    const hide = () => { hair.style.display = 'none'; tip.hidden = true; };
    let at = inside ? X(px) : (box.l + box.r) / 2;
    root.addEventListener('pointermove', (e) => { at = e.clientX - root.getBoundingClientRect().left; show(at); });
    root.addEventListener('pointerleave', hide);
    root.addEventListener('focus', () => { if (root.matches(':focus-visible')) show(at); });
    root.addEventListener('blur', hide);
    root.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -8, ArrowRight: 8 }[e.key];
      if (!d) return;
      e.preventDefault();
      at = Math.min(box.r, Math.max(box.l, at + d));
      show(at);
    });
    return el('div', { class: 'plot' }, root, tip);
  }

  // Names go at the right-hand ends when curves leave there, otherwise beside the end that is inside the chart
  function nameCurves(ends, box) {
    const g = svg('g', { class: 'names' });
    const put = (x, y, e, anchor = 'start') => g.append(svgText(svg('text', { x, y, 'text-anchor': anchor, class: e.c.focus ? 'focus' : '' }), e.c.label));
    const right = ends.filter((e) => e.x > box.r - 3).sort((a, b) => a.y - b.y);
    const gap = 14;
    right.forEach((e, k) => { e.ly = Math.max(e.y, k ? right[k - 1].ly + gap : box.t + 4); });
    for (let k = right.length - 1, floor = box.b; k >= 0; k--, floor = right[k + 1].ly - gap) right[k].ly = Math.min(right[k].ly, floor);
    right.forEach((e) => put(box.r + 7, e.ly + 4, e));
    const placed = [];
    ends.filter((e) => !right.includes(e)).forEach((e) => {
      const startInside = e.sx > box.l + 3 || e.sy < box.b - 3;
      const useStart = (e.y < box.t + 3 || e.y > box.b - 3) && startInside; // leaves through the top or bottom: name it where it starts
      const fromFloor = e.sy > box.b - 3; // starts on the bottom edge: name it on the side the curve leans away from
      const [x, y, anchor] = useStart ? (fromFloor ? [e.sx - 3, box.b - 7, 'end'] : (e.y < e.sy ? [e.sx + 6, Math.min(e.sy + 15, box.b - 7), 'start'] : [e.sx + 2, e.sy - 5, 'start'])) : [e.x + 7, e.c.below ? e.y + 16 : e.y + 4, 'start'];
      if (placed.some((p) => Math.abs(p[0] - x) < 38 && Math.abs(p[1] - y) < gap)) return;
      placed.push([x, y]);
      put(x, y, e, anchor);
    });
    return g;
  }

  Frag.chart = {
    draw(spec, width) {
      return el('figure', {}, el('figcaption', {}, el('strong', {}, rich(spec.title)), el('span', {}, spec.figure)), draw(spec, width));
    },
  };
})(globalThis.Frag = globalThis.Frag || {});
