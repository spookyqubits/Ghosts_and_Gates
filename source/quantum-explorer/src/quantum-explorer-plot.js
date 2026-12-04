'use strict';

const QuantumExplorerPlot = (() => {
  const namespace = 'http://www.w3.org/2000/svg';
  const colors = ['#176b64', '#7752a1'];
  const ink = '#524e54';
  const charts = new WeakMap();

  function element(name, attributes, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function line(x1, y1, x2, y2, attributes) {
    return element('line', { x1, y1, x2, y2, ...attributes });
  }

  function label(x, y, value, anchor = 'middle') {
    return element('text', {
      x, y, fill: ink, 'font-size': 12, 'text-anchor': anchor,
    }, value);
  }

  function wilsonInterval(hits, shots) {
    const z = 1.959963984540054;
    const p = hits / shots;
    const weight = 1 + z ** 2 / shots;
    const center = (p + z ** 2 / (2 * shots)) / weight;
    const half = z * Math.sqrt(p * (1 - p) / shots + z ** 2 / (4 * shots ** 2)) / weight;
    return [Math.max(0, center - half), Math.min(1, center + half)];
  }

  function drawPoint(record, source, x, y, select) {
    const hits = record.hits[source];
    const rate = hits / record.shots;
    const [lower, upper] = wilsonInterval(hits, record.shots);
    const color = colors[source];
    const fraction = value => (100 * value).toFixed(1) + '%';
    const title = `Source ${source === 0 ? 'A' : 'B'} at ${record.angle}°. Detector 1: ${hits} of ${record.shots} (${fraction(rate)}). 95% Wilson interval: ${fraction(lower)} to ${fraction(upper)}.`;
    const point = element('g', { 'data-angle': record.angle });
    point.append(element('title', {}, title));
    const bar = element('g', { stroke: color, 'stroke-width': 1.4, opacity: 0.77 });
    bar.append(
      line(x, y(lower), x, y(upper)),
      line(x - 3, y(lower), x + 3, y(lower)),
      line(x - 3, y(upper), x + 3, y(upper)),
    );
    const center = y(rate);
    const symbol = source === 0
      ? element('circle', { cx: x, cy: center, r: 4.4 })
      : element('path', { d: `M ${x} ${center - 5.2} l 5.2 5.2 -5.2 5.2 -5.2 -5.2 Z` });
    symbol.setAttribute('fill', color);
    symbol.setAttribute('stroke', '#fffdf8');
    symbol.setAttribute('stroke-width', '1.3');
    point.append(bar, symbol);
    if (select) {
      point.append(element('circle', { cx: x, cy: center, r: 11, fill: 'transparent' }));
      point.style.cursor = 'pointer';
      point.addEventListener('click', () => select(record.angle));
    }
    return point;
  }

  function render(svg, width, { recipes, angle, showModel, observations, marks, onSelectAngle }) {
    const height = Math.round(Math.min(270, Math.max(202, width * 0.38)));
    const left = 42, right = width - 18, top = 24, bottom = height - 43;
    const x = setting => left + (right - left) * setting / 180;
    const y = fraction => bottom - (bottom - top) * fraction;
    const content = document.createDocumentFragment();
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Detector 1 fraction by analyzer angle, currently ${angle} degrees. ${showModel ? 'Both model curves are visible.' : 'Model curves are hidden.'} ${observations.length} measured settings.`);
    content.append(element('title', {}, 'Detector 1 response by analyzer angle'));

    for (const percent of [0, 25, 50, 75, 100]) {
      const row = y(percent / 100);
      content.append(line(left, row, right, row, { stroke: '#dedad2' }));
      content.append(label(left - 7, row + 4, percent + '%', 'end'));
    }
    for (const setting of [0, 45, 90, 135, 180]) {
      const column = x(setting);
      content.append(line(column, top, column, bottom, { stroke: '#e7e3dc', 'stroke-dasharray': '2 4' }));
      content.append(label(column, bottom + 17, setting + '°'));
    }
    content.append(label((left + right) / 2, height - 4, 'Analyzer angle'));

    if (showModel) {
      recipes.forEach((recipe, i) => {
        const coordinates = [];
        for (let setting = 0; setting <= 180; setting++) {
          const rate = QuantumExplorer.probability(recipe, setting);
          coordinates.push(`${x(setting).toFixed(2)},${y(rate).toFixed(2)}`);
        }
        content.append(element('polyline', {
          points: coordinates.join(' '), fill: 'none', stroke: colors[i],
          'stroke-width': i === 0 ? 3.2 : 2.6, 'stroke-dasharray': i === 0 ? 'none' : '6 4',
          'stroke-linejoin': 'round', 'stroke-linecap': 'round',
        }));
      });
    }

    const cursor = x(angle);
    content.append(line(cursor, top - 2, cursor, bottom, { stroke: '#615d66', 'stroke-dasharray': '3 4' }));
    content.append(element('path', { d: `M ${cursor - 4} ${top - 5} h8 l-4 5 Z`, fill: ink }));
    content.append(label(cursor, 13, angle + '°'));

    if (marks) {
      const marked = new Set([marks.agree, marks.differ].filter(Number.isFinite));
      for (const setting of marked) {
        const isAgreement = setting === marks.agree;
        const isDifference = setting === marks.differ;
        const abbreviation = isAgreement && isDifference ? '= ≠' : isAgreement ? '=' : '≠';
        const marker = label(x(setting), bottom - 5, abbreviation);
        marker.setAttribute('paint-order', 'stroke');
        marker.setAttribute('stroke', '#fffdf8');
        marker.setAttribute('stroke-width', '3');
        marker.append(element('title', {}, `Marked ${isAgreement && isDifference ? 'agreement and disagreement' : isAgreement ? 'agreement' : 'disagreement'} at ${setting}°`));
        content.append(marker);
      }
    }

    for (const record of observations) {
      // Separate the two error bars horizontally by a few display pixels while
      // preserving their exact analyzer setting in the tooltip and notebook.
      content.append(drawPoint(record, 0, x(record.angle) - 3, y, onSelectAngle));
      content.append(drawPoint(record, 1, x(record.angle) + 3, y, onSelectAngle));
    }
    svg.replaceChildren(content);
  }

  function chartWidth(svg) {
    return Math.max(190, Math.round(svg.getBoundingClientRect().width || 360));
  }

  const resize = typeof ResizeObserver === 'function' && new ResizeObserver(entries => {
    for (const { target } of entries) {
      const chart = charts.get(target);
      const width = chartWidth(target);
      if (chart && chart.width !== width) {
        chart.width = width;
        render(target, width, chart.options);
      }
    }
  });

  function draw(svg, options) {
    const width = chartWidth(svg);
    if (resize && !charts.has(svg)) resize.observe(svg);
    charts.set(svg, { width, options });
    render(svg, width, options);
  }

  return Object.freeze({ draw });
})();
