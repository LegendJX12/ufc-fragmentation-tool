// Turns "W_{f}^{1/3}" into text with subscripts and superscripts, for the page or for a chart. Text is never treated as HTML.
(function (Frag) {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';

  function parse(text) {
    let i = 0;
    function run(nested) {
      const parts = [];
      let plain = '';
      const flush = () => { if (plain) parts.push(plain); plain = ''; };
      while (i < text.length) {
        const ch = text[i];
        if ((ch === '_' || ch === '^') && text[i + 1] === '{') {
          flush();
          i += 2;
          parts.push({ tag: ch === '_' ? 'sub' : 'sup', parts: run(true) });
        } else if (ch === '}' && nested) { i++; break; } else { plain += ch; i++; }
      }
      flush();
      return parts;
    }
    return run(false);
  }

  function rich(text) {
    const build = (parts, into) => {
      for (const p of parts) {
        if (typeof p === 'string') into.append(p);
        else into.append(build(p.parts, document.createElement(p.tag)));
      }
      return into;
    };
    return build(parse(text), document.createDocumentFragment());
  }

  // SVG has no sub/sup, so shift the baseline and shift it back afterwards
  function svgText(node, text) {
    let debt = 0;
    const walk = (parts, level) => {
      for (const p of parts) {
        if (typeof p === 'string') {
          const t = document.createElementNS(SVG, 'tspan');
          const target = level;
          if (target !== debt) t.setAttribute('dy', `${(target - debt).toFixed(2)}em`);
          debt = target;
          if (level) t.setAttribute('class', 'small');
          t.textContent = p;
          node.append(t);
        } else walk(p.parts, level + (p.tag === 'sub' ? 0.28 : -0.4));
      }
    };
    walk(parse(text), 0);
    return node;
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k in node && k !== 'list' && k !== 'form') node[k] = v;
      else node.setAttribute(k, v);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  function svg(tag, attrs = {}, ...children) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...children.filter(Boolean));
    return node;
  }

  Frag.dom = { rich, svgText, el, svg };
})(globalThis.Frag = globalThis.Frag || {});
