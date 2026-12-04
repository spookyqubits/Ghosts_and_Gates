'use strict';

const BellMap = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  const charts = new WeakMap();
  const limit = .75;
  const edge = '#6b354b';
  const paper = '#fffdf8';
  const ink = '#353648';
  const ticks = [-90, -45, 0, 45, 90];
  const size = 181;
  const ramp = [
    [0, [47, 47, 80]], [.3, [121, 140, 183]], [.5, [151, 196, 189]],
    [.65, [208, 225, 188]], [.75, [254, 229, 156]], [.86, [243, 169, 76]], [1, [186, 91, 55]],
  ];
  let sequence = 0;

  function svgNode(name, attrs, text) {
    const el = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function label(x, y, text, anchor = 'middle', bold = false) {
    return svgNode('text', { x, y, 'text-anchor': anchor, 'font-size': 12, 'font-weight': bold ? 660 : 480, fill: ink }, text);
  }

  function line(x1, y1, x2, y2, attrs) {
    return svgNode('line', { x1, y1, x2, y2, ...attrs });
  }

  function signed(a) {
    return (a > 0 ? '+' : a < 0 ? '−' : '') + Math.abs(a) + '°';
  }

  const palette = Array.from({ length: 1001 }, (_, i) => {
    const p = i / 1000;
    let upper = 1;
    while (upper < ramp.length - 1 && p > ramp[upper][0]) upper++;
    const [a, from] = ramp[upper - 1], [b, to] = ramp[upper];
    return [...from.map((v, k) => Math.round(v + (to[k] - v) * (p - a) / (b - a))), 255];
  });

  // Marching squares locates the 75% line between the sampled angle pairs.
  function boundary(field) {
    const paths = [];
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const i = y * size + x;
        const values = [field[i], field[i + 1], field[i + 1 + size], field[i + size]];
        const above = values.map(v => v > limit + 1e-12);
        if (above.every(v => v === above[0])) continue;
        const vertices = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
        const cuts = [];
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          if (above[j] === above[k]) continue;
          const t = (limit - values[j]) / (values[k] - values[j]);
          cuts.push(vertices[j].map((v, axis) => (v + t * (vertices[k][axis] - v)).toFixed(3)).join(' '));
        }
        if (cuts.length === 4 && above[0] !== (values.reduce((a, b) => a + b) / 4 > limit)) {
          cuts.unshift(cuts.pop());
        }
        for (let j = 0; j < cuts.length; j += 2) paths.push('M' + cuts[j] + 'L' + cuts[j + 1]);
      }
    }
    return paths.join('');
  }

  function landscape(a0, b0, visibility) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(size, size);
    const field = new Float64Array(size * size);
    const same = (a, b) => BellGame.matchChance(a, b, visibility);
    const same00 = same(a0, b0);
    const same10 = Array.from({ length: size }, (_, x) => same(x - 90, b0));
    const same01 = Array.from({ length: size }, (_, y) => same(a0, 90 - y));
    // At whole-degree grid points A1 − B1 ranges from −180 to +180.
    const same11 = Array.from({ length: 361 }, (_, d) => same(d - 180, 0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const p = (same00 + same01[y] + same10[x] + 1 - same11[x + y]) / 4;
        field[i] = p;
        pixels.data.set(palette[Math.round(p * 1000)], i * 4);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return { image: canvas.toDataURL(), contour: boundary(field) };
  }

  function plot(chart) {
    const { svg, options, id, field } = chart;
    const { angles, visibility } = options;
    const width = chart.width = Math.max(250, Math.min(830, Math.round(svg.getBoundingClientRect().width || 470)));
    const height = Math.round(Math.min(360, Math.max(254, width * .57)));
    const left = 57, right = width - 20, top = 11, bottom = height - 83;
    const w = right - left, h = bottom - top;
    chart.box = { left, top, right, bottom };
    const x = a => left + (a + 90) * w / 180;
    const y = b => bottom - (b + 90) * h / 180;
    const content = document.createDocumentFragment();
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    content.append(svgNode('image', { href: field.image, x: left, y: top, width: w, height: h, preserveAspectRatio: 'none' }));

    const grid = { stroke: '#414054', opacity: .28, 'stroke-dasharray': '2 4' };
    for (const value of ticks) {
      if (Math.abs(value) !== 90) content.append(line(x(value), top, x(value), bottom, grid), line(left, y(value), right, y(value), grid));
      content.append(label(x(value), bottom + 16, signed(value)), label(left - 6, y(value) + 4, signed(value), 'end'));
    }
    content.append(svgNode('rect', { x: left, y: top, width: w, height: h, stroke: '#71747d', fill: 'none' }));
    if (field.contour) {
      const contour = { d: field.contour, transform: 'translate(' + left + ' ' + top + ') scale(' + w / 180 + ' ' + h / 180 + ')',
        'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round', fill: 'none' };
      content.append(svgNode('path', { ...contour, stroke: paper, 'stroke-width': 3.7 }),
        svgNode('path', { ...contour, stroke: edge, 'stroke-width': 1.9 }));
    }
    const axisY = label(0, 0, 'Bob · switch 1', 'middle', true);
    axisY.setAttribute('transform', 'translate(11 ' + (top + h / 2) + ') rotate(-90)');
    content.append(axisY, label(left + w / 2, bottom + 34, 'Alice · switch 1', 'middle', true));
    const defs = svgNode('defs', {});
    const grad = svgNode('linearGradient', { id: id + '-colors' });
    ramp.forEach(([n, rgb]) => grad.append(svgNode('stop', { offset: n, 'stop-color': 'rgb(' + rgb.join(',') + ')' })));
    defs.append(grad);
    const barY = bottom + 48;
    const barLeft = width < 355 ? 13 : left, barRight = width < 355 ? width - 13 : right;
    const barWidth = barRight - barLeft, cutoff = barLeft + limit * barWidth;
    content.append(defs, svgNode('rect', { x: barLeft, y: barY, width: barWidth, height: 8, rx: 3, fill: 'url(#' + id + '-colors)' }));
    content.append(line(cutoff, barY - 3, cutoff, barY + 10, { stroke: edge, 'stroke-width': 2.4 }));
    content.append(label(barLeft, barY + 23, '0%', 'start'), label(barLeft + barWidth * (width < 320 ? .46 : .5), barY + 23, '50%'),
      label(cutoff - (width < 320 ? 8 : 0), barY + 23, '75% limit'), label(barRight, barY + 23, '100%', 'end'));

    chart.cursor = svgNode('g', { 'pointer-events': 'none' });
    const cross = 'M-11 0h6m10 0h6M0-11v6m0 10v6';
    chart.cursor.append(svgNode('path', { d: cross, stroke: paper, 'stroke-width': 4.4 }),
      svgNode('path', { d: cross, stroke: ink, 'stroke-width': 2.1 }),
      svgNode('circle', { r: 5.2, stroke: ink, 'stroke-width': 2.1, fill: paper }),
      svgNode('circle', { r: 1.6, fill: ink }));
    content.append(chart.cursor);
    svg.replaceChildren(content);
    updateCursor(chart, angles, visibility);
  }

  function updateCursor(chart, angles, visibility) {
    const { left, top, bottom, right } = chart.box;
    const [a0, a, b0, b] = angles;
    const cx = left + (a + 90) * (right - left) / 180;
    const cy = bottom - (b + 90) * (bottom - top) / 180;
    chart.cursor.setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
    const { win } = BellGame.model({ mode: 'entangled', bits: [0, 0, 0, 0], angles, visibility });
    chart.caption.textContent = 'Alice ' + signed(a) + ' · Bob ' + signed(b) + ' · ' + (100 * win).toFixed(1) + '% expected wins';
    chart.svg.setAttribute('aria-label', 'Expected win rate by angle. Alice increases from −90° at left to +90° at right. Bob increases from −90° below to +90° above. '
      + 'The dark outline marks the 75% classical limit. Switch 0 stays at Alice ' + signed(a0) + ', Bob ' + signed(b0)
      + '. Use the angle sliders or arrow keys to move by half a degree.');
  }

  function create(host) {
    const figure = document.createElement('figure');
    figure.style.margin = '0';
    const svg = svgNode('svg', { role: 'img', tabindex: 0, width: '100%' });
    svg.style.cssText = 'display:block;height:auto;cursor:crosshair;font-family:inherit;overflow:visible;touch-action:none;user-select:none';
    const caption = document.createElement('figcaption');
    const id = 'bell-landscape-' + (++sequence);
    caption.id = id + '-value';
    caption.style.cssText = 'margin:.1rem 0 0;font-size:.9rem;font-weight:650;text-align:center;font-variant-numeric:tabular-nums';
    svg.setAttribute('aria-describedby', caption.id);
    figure.append(svg, caption);
    host.replaceChildren(figure);
    const chart = { id, svg, caption };
    let dragging = null;
    function pick(e, clampToPlot = false) {
      const matrix = svg.getScreenCTM();
      if (!chart.options.onPick || !matrix) return false;
      let { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
      const { left, top, right, bottom } = chart.box;
      if (!clampToPlot && (x < left || x > right || y < top || y > bottom)) return false;
      x = Math.min(right, Math.max(left, x));
      y = Math.min(bottom, Math.max(top, y));
      const snap = a => Math.round(2 * a) / 2;
      const a = snap(-90 + 180 * (x - left) / (right - left));
      const b = snap(90 - 180 * (y - top) / (bottom - top));
      if (a !== chart.options.angles[1] || b !== chart.options.angles[3]) chart.options.onPick(a, b);
      return true;
    }
    svg.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || !pick(e)) return;
      dragging = e.pointerId;
      svg.setPointerCapture(dragging);
    });
    svg.addEventListener('pointermove', e => { if (e.pointerId === dragging) pick(e, true); });
    svg.addEventListener('pointerup', e => { if (e.pointerId === dragging) { pick(e, true); dragging = null; } });
    svg.addEventListener('lostpointercapture', () => { dragging = null; });
    svg.addEventListener('click', e => pick(e));
    svg.addEventListener('keydown', e => {
      const arrows = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowDown: [0, -.5], ArrowUp: [0, .5] };
      if (!chart.options.onPick || !arrows[e.key]) return;
      e.preventDefault();
      const [da, db] = arrows[e.key];
      const clamp = v => Math.min(90, Math.max(-90, v));
      chart.options.onPick(clamp(chart.options.angles[1] + da), clamp(chart.options.angles[3] + db));
    });
    charts.set(host, chart);
    if (resize) resize.observe(host);
    return chart;
  }

  const resize = typeof ResizeObserver === 'function' && new ResizeObserver(entries => {
    entries.forEach(({ target, contentRect }) => {
      const chart = charts.get(target);
      if (chart && contentRect.width > 0 && Math.max(250, Math.min(830, Math.round(contentRect.width))) !== chart.width) plot(chart);
    });
  });

  function draw(host, options) {
    const chart = charts.get(host) || create(host);
    const [a0, a, b0, b] = options.angles;
    const key = [a0, b0, options.visibility].join('/');
    const point = [a, b].join('/');
    chart.options = options;
    if (key !== chart.key) {
      chart.key = key;
      chart.field = landscape(a0, b0, options.visibility);
      plot(chart);
    } else if (point !== chart.point) {
      updateCursor(chart, options.angles, options.visibility);
    }
    chart.point = point;
  }

  return Object.freeze({ draw });
})();
