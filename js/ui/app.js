// Joins the page together: reads the form, runs the calculation on every change, and fills in the sheet.
(function (Frag) {
  'use strict';
  const { el, rich } = Frag.dom;
  const { units, forms } = Frag;
  const $ = (id) => document.getElementById(id);

  const state = {
    tab: forms.list[0].id,
    system: 'us',
    // For each calculator: values in US units, the text of any field being edited, the example in use, and fields the person has changed
    cases: Object.fromEntries(forms.list.map((f) => [f.id, { v: forms.start(f, f.examples[0]), text: {}, example: f.examples[0], touched: new Set() }])),
  };
  const form = () => forms.list.find((f) => f.id === state.tab);
  const current = () => state.cases[state.tab];
  const say = (x, v) => (typeof x === 'function' ? x(v) : x) || '';

  const fmt = {
    num(dim, x) {
      const label = units.label(dim, state.system);
      return `${units.format(units.fromUS(dim, x, state.system))}${label === '°' || !label ? '' : '\u00a0'}${label}`;
    },
  };
  const fill = (text) => units.fill(text, state.system);

  // ---------- Header ----------
  function segmented(name, legend, options, value, onChange, showLegend) {
    return el('fieldset', { class: 'choice' }, el('legend', { class: showLegend ? '' : 'unseen' }, legend),
      el('div', { class: 'segments' }, ...options.map((o) => el('label', {},
        el('input', { type: 'radio', name, id: `${name}-${o.value}`, value: o.value, checked: o.value === value, onchange: () => onChange(o.value) }),
        el('span', {}, o.label)))));
  }

  function renderHeader() {
    $('units').replaceChildren(segmented('system', 'Units', [{ value: 'us', label: 'US units' }, { value: 'metric', label: 'Metric' }], state.system, (s) => {
      state.system = s;
      // Rewrite the fields from the stored values, so switching back and forth never changes an answer
      for (const c of Object.values(state.cases)) for (const key of Object.keys(c.text)) if (Number.isFinite(c.v[key])) delete c.text[key];
      renderAll();
    }));
    $('tabs').replaceChildren(...forms.list.map((f) => el('a', { href: `#${f.id}`, ...(f.id === state.tab ? { 'aria-current': 'page' } : {}) }, f.title)));
  }

  // ---------- Form ----------
  function setValue(key, value) {
    const c = current();
    const before = c.v;
    c.v = forms.set(form(), c.v, key, value);
    c.example = null;
    for (const k of Object.keys(c.v)) if (k !== key && !Object.is(c.v[k], before[k])) delete c.text[k];
  }

  function numberField(f, v) {
    const c = current();
    const id = `f-${f.key}`;
    const shown = f.key in c.text ? c.text[f.key] : Number.isFinite(v[f.key]) ? units.editable(units.fromUS(f.dim, v[f.key], state.system)) : '';
    const hint = say(f.hint, v);
    const label = units.label(f.dim, state.system);
    const sym = say(f.sym, v);
    return el('div', { class: 'field' },
      el('label', { htmlFor: id }, say(f.label, v), sym && el('i', { class: 'sym' }, rich(sym)), f.optional && f.optional(v) && el('span', { class: 'optional' }, 'optional')),
      el('div', { class: 'entry' },
        el('input', { id, type: 'text', inputMode: 'decimal', value: shown, 'aria-describedby': `${id}-error ${id}-hint`,
          oninput: (e) => {
            const text = e.target.value;
            const x = Frag.numeric.parseNumber(text);
            setValue(f.key, text.trim() === '' ? null : Number.isFinite(x) ? units.toUS(f.dim, x, state.system) : NaN);
            c.text[f.key] = text;
            c.touched.add(f.key);
            renderExamples();
            renderResults();
          } }),
        label && el('span', { class: 'unit' }, rich(label))),
      el('p', { id: `${id}-error`, class: 'error' }),
      el('p', { id: `${id}-hint`, class: 'hint' }, hint));
  }

  function field(f, v) {
    const change = (value) => { setValue(f.key, value); renderForm(); renderResults(); };
    if (f.type === 'number') return numberField(f, v);
    if (f.type === 'choice') return segmented(`f-${f.key}`, say(f.label, v), f.options, v[f.key], change, true);
    if (f.type === 'check') return el('label', { class: 'check' }, el('input', { type: 'checkbox', id: `f-${f.key}`, checked: v[f.key], onchange: (e) => change(e.target.checked) }), el('span', {}, f.label));
    const select = el('select', { id: `f-${f.key}`, onchange: (e) => change(e.target.value) }, ...f.options.map((o) => el('option', { value: o.value }, o.label)));
    select.value = v[f.key];
    return el('div', { class: 'field' }, el('label', { htmlFor: `f-${f.key}` }, say(f.label, v)), select);
  }

  function renderExamples() {
    const box = $('examples');
    if (!box) return;
    const c = current();
    const buttons = form().examples.map((x) => el('button', { type: 'button', class: 'link', 'aria-pressed': String(x === c.example), onclick: () => {
      Object.assign(c, { v: forms.start(form(), x), text: {}, example: x, touched: new Set() });
      renderForm();
      renderResults();
      const again = [...document.querySelectorAll('#examples button')].find((b) => b.textContent === x.name);
      if (again) again.focus();
    } }, x.name));
    box.replaceChildren(el('p', {}, 'Load a worked example from the guide:'), ...buttons);
  }

  function renderForm() {
    const f = form();
    const { v } = current();
    const focused = document.activeElement && document.activeElement.id;
    const open = new Set([...document.querySelectorAll('#form details[open]')].map((d) => d.dataset.title));
    const shown = new Set(forms.visible(f, v));
    const groups = f.groups.map((g) => {
      const fields = g.fields.filter((x) => shown.has(x)).map((x) => field(x, v));
      if (!g.folded) return el('section', {}, el('h2', {}, g.title), ...fields);
      const d = el('details', { open: open.has(g.title) }, el('summary', {}, g.title), ...fields);
      d.dataset.title = g.title;
      return d;
    });
    $('form').replaceChildren(el('p', { class: 'intro' }, f.intro), el('div', { id: 'examples' }), ...groups);
    renderExamples();
    if (focused && focused !== 'form' && $(focused)) $(focused).focus();
  }

  // ---------- Sheet ----------
  function renderTitleBlock() {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const box = (id, label, extra) => el('label', {}, el('span', {}, label), el('input', { id: `t-${id}`, type: 'text', ...extra }));
    $('titleblock').replaceChildren(box('project', 'Project'), box('ref', 'Reference'), box('by', 'Prepared by'), box('date', 'Date', { type: 'date', value: date }));
  }

  const LEVELS = [
    ['limit', 'Outside the guide’s limits'],
    ['conflict', 'Where the guide disagrees with itself'],
    ['note', 'Notes'],
  ];
  function warningList(warnings) {
    return LEVELS.map(([level, title]) => {
      const some = warnings.filter((w) => w.level === level);
      return some.length > 0 && el('section', { class: `warnings ${level}` }, el('h3', {}, title), ...some.map((w) => el('p', {}, rich(fill(w.text)))));
    });
  }

  function inputTable(f, v) {
    const rows = forms.visible(f, v).filter((x) => x.type !== 'check' || v[x.key]).map((x) => {
      const value = x.type === 'check' ? 'Yes' : x.options ? x.options.find((o) => o.value === v[x.key]).label
        : Number.isFinite(v[x.key]) ? rich(fmt.num(x.dim, v[x.key])) : 'Worked out below';
      return el('tr', {}, el('th', { scope: 'row' }, say(x.label, v)), el('td', { class: 'sym' }, x.sym ? rich(say(x.sym, v)) : ''), el('td', {}, value));
    });
    return el('section', { class: 'inputs' }, el('h3', {}, 'Inputs'), el('table', {}, el('tbody', {}, ...rows)));
  }

  // Say more than "Enter a number" when something was typed but cannot be read as one
  function messageFor(e) {
    const typed = (current().text[e.field] || '').trim();
    return typed && Number.isNaN(current().v[e.field]) ? 'Use a plain number such as 12.5, with a point for decimals.' : fill(e.message);
  }

  function showFieldErrors(errors, f) {
    const c = current();
    for (const x of forms.visible(f, c.v)) {
      if (x.type !== 'number') continue;
      const input = $(`f-${x.key}`);
      const found = errors.find((e) => e.field === x.key);
      const quiet = found && input.value.trim() === '' && !c.touched.has(x.key); // not filled in yet is not a mistake
      const message = found && !quiet ? messageFor(found) : '';
      $(`f-${x.key}-error`).replaceChildren(rich(message));
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        const d = input.closest('details');
        if (d) d.open = true;
      } else input.removeAttribute('aria-invalid');
    }
  }

  function problems(errors, f, v) {
    const rows = errors.map((e) => {
      const x = forms.visible(f, v).find((y) => y.key === e.field);
      return el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => {
        const input = $(`f-${e.field}`);
        const d = input.closest('details');
        if (d) d.open = true;
        input.focus();
      } }, x ? say(x.label, v) : e.field), ' ', rich(messageFor(e)));
    });
    return el('div', { class: 'problems' }, el('h2', {}, errors.length === 1 ? 'One value is needed before there is a result' : `${errors.length} values are needed before there is a result`), el('ul', {}, ...rows));
  }

  let drawn = 0;
  function renderResults() {
    const f = form();
    const c = current();
    const { v } = c;
    const input = forms.toInput(f, v);
    let r;
    try { r = f.calc(input); } catch (e) {
      // Never leave an old result on the sheet
      console.error(e);
      showFieldErrors([], f);
      $('results').replaceChildren(el('div', { class: 'problems' }, el('h2', {}, 'These values could not be calculated'), el('p', {}, 'Check each value and its unit. One of them is probably far too large or too small.')));
      return;
    }
    showFieldErrors(r.ok ? [] : r.errors, f);
    const box = $('results');
    const width = box.clientWidth;
    drawn = width;
    if (width === 0) return; // not laid out yet: the resize observer below draws it once it is
    if (!r.ok) { box.replaceChildren(problems(r.errors, f, v)); return; }

    const sketch = Frag.drawing.draw(f.id, v, r, fmt, width);
    const rows = f.rows(r, v).map((row) => el('tr', { class: row.strong ? 'strong' : '' }, el('th', { scope: 'row' }, row.label), el('td', { class: 'sym' }, rich(row.sym)), el('td', {}, rich(fmt.num(row.dim, row.value)))));
    const canTravel = f.toRange && r.values.vo > 0;
    const chartWidth = Math.min(width, 660);
    const metric = state.system === 'metric';
    box.replaceChildren(...[
      el('h2', { class: 'headline' }, f.headline(r, v, fmt)),
      el('div', { class: 'pad' }, sketch.node, el('p', { class: 'hint' }, sketch.note)),
      inputTable(f, v),
      el('section', { class: 'answers' }, el('h3', { class: 'unseen' }, 'Results'), el('table', {}, el('tbody', {}, ...rows)),
        canTravel && el('button', { type: 'button', class: 'outline', onclick: () => {
          const range = forms.list.find((x) => x.id === 'range');
          Object.assign(state.cases.range, { v: { ...range.base, ...f.toRange(r, v) }, text: {}, example: null, touched: new Set() });
          location.hash = '#range';
        } }, 'Find how far it can travel')),
      c.example && el('section', { class: 'warnings note' }, el('h3', {}, `Compared with ${c.example.name.split(/[:,]/)[0]}`), el('p', {}, rich(fill(c.example.note)))),
      ...warningList(r.warnings),
      el('section', { class: 'charts' }, el('h3', {}, 'On the guide’s charts'),
        el('p', { class: 'hint' }, `The orange dot is this case.${metric ? ' The charts keep the guide’s US units.' : ''}`),
        ...f.charts(r, v, input).map((spec) => Frag.chart.draw(spec, chartWidth))),
      el('section', { class: 'working' }, el('h3', {}, 'Working'),
        el('p', { class: 'hint' }, metric ? 'The working is in US units because the guide’s constants depend on them. The results above are converted.' : 'Equation, table and figure numbers are those in the guide.'),
        el('ol', {}, ...r.steps.map((s) => el('li', {}, el('div', { class: 'what' }, el('span', {}, rich(s.title)), el('span', { class: 'ref' }, s.ref)),
          el('div', { class: 'math' }, rich(s.formula), s.given && el('span', { class: 'given' }, '\u2003', rich(s.given))),
          el('div', { class: 'math' }, s.sub && el('span', { class: 'given' }, '= ', rich(s.sub)), s.sub ? ' = ' : '= ', el('strong', {}, rich(s.result))))))),
    ].filter(Boolean));
  }

  function renderAll() { renderHeader(); renderForm(); renderResults(); }

  function readTab() {
    const id = location.hash.slice(1);
    if (id === state.tab || !forms.list.some((f) => f.id === id)) return false;
    state.tab = id;
    return true;
  }

  renderTitleBlock();
  readTab();
  renderAll();
  window.addEventListener('hashchange', () => {
    if (!readTab()) return;
    renderAll();
    window.scrollTo(0, 0);
    $('tabs').querySelector('[aria-current]').focus({ preventScroll: true });
  });
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('print').addEventListener('click', () => window.print());
  new ResizeObserver(() => { if (Math.abs($('results').clientWidth - drawn) > 4 && !matchMedia('print').matches) renderResults(); }).observe($('results'));
})(globalThis.Frag = globalThis.Frag || {});
