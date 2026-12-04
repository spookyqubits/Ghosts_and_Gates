'use strict';

const FilterBenchScene = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  const views = new WeakMap();
  let nextId = 0;

  function node(tag, attributes = {}, text) {
    const item = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
    if (text !== undefined) item.textContent = text;
    return item;
  }

  function path(d, fill, stroke = 'none', width = 1) {
    return node('path', { d, fill, stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  }

  function ellipse(cx, cy, rx, ry, fill, stroke = 'none', width = 1) {
    return node('ellipse', { cx, cy, rx, ry, fill, stroke, 'stroke-width': width });
  }

  function label(x, y, text, size, fill = '#dbe3de') {
    return node('text', {
      x, y, 'text-anchor': 'middle', 'font-size': size, fill,
      'font-family': '"Avenir Next", Avenir, system-ui, sans-serif', 'font-weight': 650,
    }, text);
  }

  function gradient(defs, tag, id, colors, attrs = {}) {
    const grad = node(tag, { id, ...attrs });
    colors.forEach(([offset, color, opacity = 1]) => {
      grad.append(node('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }));
    });
    defs.append(grad);
    return 'url(#' + id + ')';
  }

  function geometry(svg, angles) {
    const width = Math.round(Math.max(284, Math.min(1040, svg.getBoundingClientRect().width || 720)));
    const compact = width < 490;
    const height = compact ? 174 : Math.min(243, 190 + Math.round((width - 490) * .12));
    const y = height * .45;
    const scale = compact ? .72 : Math.min(1.18, width / 595);
    const source = 40 * scale + 5;
    const screen = width - source + 1;
    const start = source + 37 * scale;
    const end = screen - 17 * scale;
    const margin = compact ? 28 : width * .055;
    const first = start + margin;
    const last = end - margin;
    const gap = (last - first) / Math.max(1, angles.length - 1);
    const centers = angles.map((_, i) => angles.length === 1 ? (first + last) / 2 : first + i * gap);
    const rx = Math.max(8.5, Math.min(compact ? 16 : 25, gap * .33));
    const ry = (compact ? 27 : 36) * Math.min(1, gap / 32);
    return { width, height, y, scale, source, screen, start, end, centers, rx, ry, compact, rail: y + 51 * scale };
  }

  function lamp(x, y, scale, rail) {
    const group = node('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + scale + ')' });
    const edge = '#28343e';
    const foot = (rail - y) / scale;
    group.append(
      path('M-12 13 H3 V' + (foot - 4) + ' H-12 Z', '#85999b', edge, 2),
      path('M-23 ' + (foot - 5) + ' h37 l5 6 h-48 Z', '#c8bcaa', edge, 1.8),
      path('M-33 0 Q-26 -6 -27 -23 C-28 -38 -21 -48 -8 -47 C5 -47 11 -36 10 -23 Q10 -13 15 -8 Q9 -4 5 -8 Q1 -2 -5 -6 Q-11 0 -16 -4 Q-23 3 -27 -2 Q-29 2 -33 0Z', '#fff3dd', edge, 2.1),
      ellipse(-9, -29, 2, 2.7, edge), ellipse(3, -28, 2, 2.7, edge),
      path('M-6 -23 q3 4 6 0', 'none', edge, 1.6),
      ellipse(-14, -24, 3, 1.8, '#e9a5a4'),
      path('M-22 -8 H12 V12 H-22 Q-27 12 -27 7 V-3 Q-27 -8 -22 -8Z', '#d67462', edge, 2),
      path('M-26 6 H12 V12 H-22 Q-26 12 -26 6Z', '#b65e56'),
      path('M10 -8 H20 L29 -14 H34 V14 H29 L20 8 H10Z', '#e6bb78', edge, 2),
      ellipse(34, 0, 4, 13, '#ffe6a1', edge, 1.6),
      ellipse(35, 0, 1.6, 8, '#fff6c2'),
      path('M-17 -10 q-2 -8 3 -8 q5 0 6 8', '#fff3dd', edge, 1.6),
      path('M-21 0 h9 m-9 4 h7', 'none', '#843f3e', 1.5),
    );
    return group;
  }

  // Mix radiances in linear RGB; alpha interpolation in sRGB would make
  // useful intermediate transmissions look almost as dark as a blocked beam.
  function screenColor(t) {
    const dark = [50, 63, 72], lit = [255, 235, 151];
    const components = dark.map((level, i) => Math.round(
      255 * (((1 - t) * (level / 255) ** 2.2 + t * (lit[i] / 255) ** 2.2) ** (1 / 2.2)),
    ));
    return 'rgb(' + components.join(',') + ')';
  }

  function receiver(x, y, s, rail, transmission, halo) {
    const g = node('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' });
    const foot = (rail - y) / s;
    const ghost = 'M-23 17 C-20 11 -23 0 -22 -12 C-22 -28 -13 -37 0 -37 C14 -37 22 -27 22 -13 V5 Q22 14 27 22 Q19 28 12 20 Q6 28 0 21 Q-8 29 -14 21 Q-18 24 -25 22Z';
    g.append(
      path('M-4 12 H4 V' + (foot - 3) + ' H-4Z', '#809497', '#24303d', 2),
      path('M-16 ' + (foot - 5) + ' h31 l4 6 h-40Z', '#b9b3a7', '#29323b', 1.7),
    );
    if (transmission > 0) {
      const glow = ellipse(0, -3, 49, 54, halo);
      glow.setAttribute('opacity', Math.sqrt(transmission));
      g.append(glow);
    }
    const backing = path(ghost, '#202d38', '#16252c', 3);
    backing.setAttribute('transform', 'translate(3 2)');
    g.append(backing, path(ghost, screenColor(transmission), '#adb7a8', 1.6));
    const face = transmission > .08 ? '#3d403e' : '#93a39e';
    g.append(ellipse(-8, -13, 2.1, 3, face), ellipse(7, -13, 2.1, 3, face));
    g.append(path('M-4 -5 q4 4.5 8 -.5', 'none', face, 1.6));
    if (transmission > 0) {
      const shine = path('M-16 -17 q1 -9 7 -13', 'none', '#fff5c8', 2.3);
      shine.setAttribute('opacity', Math.sqrt(transmission));
      g.append(shine);
    }
    return g;
  }

  function tile(x, index, model, geom) {
    const { y, rx, ry, rail, compact } = geom;
    const angle = model.angles[index];
    const selected = model.selected === index;
    const entry = index === 0, exit = index === model.angles.length - 1;
    const hue = entry ? '#9cd8c9' : exit ? '#c8b5dc' : '#f6c28d';
    const depth = entry ? '#578f8c' : exit ? '#92809d' : '#b58260';
    const ink = '#283641';
    const g = node('g', {
      transform: 'translate(' + x + ' 0)', 'data-filter-index': index,
    });
    g.append(node('title', {}, (entry ? 'Fixed entrance' : exit ? 'Fixed exit' : 'Middle') + ' filter at ' + angle + ' degrees'));
    g.append(
      path('M-3 ' + (y + ry - 1) + ' H3 V' + (rail - 2) + ' H-3Z', '#a1a9a3', ink, 1.3),
      path('M-9 ' + (rail - 4) + ' h18 l4 5 h-26Z', depth, ink, 1.3),
    );
    if (selected) {
      g.append(node('ellipse', { cx: 0, cy: y, rx: rx + 5, ry: ry + 5, stroke: '#ffdc99',
        'stroke-width': 1.35, 'stroke-dasharray': '3 4', fill: 'none' }));
    }
    g.append(ellipse(2.6, y + .8, rx + 1, ry + 1, depth, ink, 1.5));
    g.append(ellipse(0, y, rx, ry, hue, ink, 1.7));
    g.append(ellipse(0, y, rx * .77, ry * .79, '#304b57', depth, 1));
    const rad = angle * Math.PI / 180;
    const ux = Math.cos(rad), uy = -Math.sin(rad);
    for (const t of [-.68, -.35, 0, .35, .68]) {
      const reach = Math.sqrt(1 - t * t);
      const x1 = (-ux * reach - uy * t) * rx * .72;
      const y1 = (-uy * reach + ux * t) * ry * .73 + y;
      const x2 = (ux * reach - uy * t) * rx * .72;
      const y2 = (uy * reach + ux * t) * ry * .73 + y;
      g.append(path('M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2, 'none', t === 0 ? '#fff2cf' : hue, t === 0 ? 2.4 : 1.05));
    }
    g.append(ellipse(ux * rx * .88, y + uy * ry * .9, 1.8, 1.8, '#8b4946'));
    g.append(label(0, rail + 19, angle + '°', compact ? 11 : 14, selected ? '#ffdfa3' : '#e2e3df'));
    if (model.onSelect && !entry && !exit) {
      g.append(node('rect', { x: -Math.max(13, rx), y: y - ry - 6,
        width: 2 * Math.max(13, rx), height: rail + 24 - y + ry, fill: 'transparent' }));
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => model.onSelect(index));
    }
    return g;
  }

  function drawScene(svg, view) {
    const model = view.model;
    const g = view.geom = geometry(svg, model.angles);
    const { width, height, y, source, screen, start, end, centers, scale, rail, compact } = g;
    const content = document.createDocumentFragment();
    const defs = node('defs');
    content.append(defs);
    const sky = gradient(defs, 'linearGradient', view.id + '-back', [
      ['0%', '#2b3445'], ['64%', '#222e3d'], ['100%', '#1c2835'],
    ], { x1: 0, y1: 0, x2: 1, y2: 1 });
    const halo = gradient(defs, 'radialGradient', view.id + '-halo', [
      ['0%', '#ffe79c', .96], ['50%', '#fbd87e', .42], ['100%', '#ffcf88', 0],
    ]);
    content.append(node('rect', { width, height, fill: sky }));
    content.append(path('M0 ' + (rail + 3) + 'H' + width + 'V' + height + 'H0Z', '#273240'));
    content.append(path('M0 ' + (rail + 4) + 'H' + width, 'none', '#667371', .8));
    content.append(path('M0 ' + (rail + 7) + 'H' + width, 'none', '#3a4853', 1));
    const benchEnd = width - 19;
    for (let x = 21; x <= benchEnd; x += 19) {
      content.append(path('M' + x + ' ' + (rail + 4) + 'v3', 'none', '#788681', .7));
    }
    const stops = [start, ...centers, end];
    const after = model.after;
    stops.slice(0, -1).forEach((left, i) => {
      const power = i === 0 ? 1 : after[i - 1];
      if (power <= 0) return;
      const segment = 'M' + left + ' ' + y + ' H' + stops[i + 1];
      const thickness = compact ? 8 : 13;
      const soft = path(segment, 'none', '#ffbe63', thickness);
      soft.setAttribute('opacity', .16 * Math.sqrt(power));
      const light = path(segment, 'none', '#ffcf7c', 4);
      light.setAttribute('opacity', Math.sqrt(power) * .72);
      const core = path(segment, 'none', '#fff5bd', 1.6);
      core.setAttribute('opacity', Math.sqrt(power));
      content.append(soft, light, core);
    });
    if (centers.length === 2) {
      const mid = (centers[0] + centers[1]) / 2;
      const socket = node('g', { 'data-empty-slot': '' });
      socket.append(ellipse(mid, rail - 1, 11, 3.2, '#17222e', '#69787b', 1));
      if (model.onInsert) {
        const placeholder = node('ellipse', { cx: mid, cy: y, rx: g.rx, ry: g.ry, stroke: '#8a9498',
          fill: '#2d3845', 'fill-opacity': .4, 'stroke-dasharray': '3 5' });
        socket.append(placeholder, path('M' + (mid - 5) + ' ' + y + 'h10m-5 -5v10', 'none', '#ecdfba', 2));
        socket.append(node('rect', { x: mid - g.rx - 3, y: y - g.ry, width: g.rx * 2 + 6, height: g.ry * 2, fill: 'transparent' }));
        socket.prepend(node('title', {}, 'Insert a filter'));
        socket.style.cursor = 'pointer';
        socket.addEventListener('click', model.onInsert);
      }
      content.append(socket);
    }
    content.append(lamp(source, y, scale, rail));
    centers.forEach((x, i) => content.append(tile(x, i, model, g)));
    content.append(receiver(screen, y, scale, rail, model.transmission, halo));
    content.append(label(source, rail + 19, 'Source', compact ? 11 : 13));
    content.append(label(screen, rail + 19, 'Screen', compact ? 11 : 13));
    view.overlay = node('g', { 'pointer-events': 'none', 'aria-hidden': 'true' });
    content.append(view.overlay);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'A horizontal photon source, filters at ' + model.angles.join(', ') +
      ' degrees, and a ghost-shaped screen. ' + Number((model.transmission * 100).toFixed(1)) + '% expected to reach the screen.');
    svg.replaceChildren(content);
  }

  const observer = typeof ResizeObserver === 'function' && new ResizeObserver(entries => {
    for (const { target } of entries) {
      const view = views.get(target);
      if (view && geometry(target, view.model.angles).width !== view.geom.width) draw(target, view.model);
    }
  });

  function draw(svg, model) {
    let view = views.get(svg);
    if (!view) {
      view = { id: 'filter-scene-' + (++nextId), frame: 0 };
      views.set(svg, view);
      if (observer) observer.observe(svg);
    }
    cancelAnimationFrame(view.frame);
    view.model = model;
    drawScene(svg, view);
  }

  function fire(svg, model, result) {
    if (!views.has(svg)) draw(svg, model);
    const view = views.get(svg);
    cancelAnimationFrame(view.frame);
    const { start, centers, screen, y } = view.geom;
    const hitScreen = result.firstStop === null;
    const target = hitScreen ? screen : centers[result.firstStop];
    const color = hitScreen ? '#fff3a7' : '#f6ad91';
    const ring = ellipse(target, y, 8, 8, 'none', color, 2.5);
    const spot = ellipse(start, y, 4.5, 4.5, '#fff4c0', '#eca245', 2);
    view.overlay.replaceChildren(spot);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spot.setAttribute('cx', target);
      view.overlay.append(ring);
      return;
    }
    const duration = 250 + 450 * (target - start) / (screen - start);
    const origin = performance.now();
    function animate(now) {
      const elapsed = now - origin;
      const progress = Math.min(1, elapsed / duration);
      spot.setAttribute('cx', start + (target - start) * progress);
      if (progress === 1) {
        if (!ring.parentNode) view.overlay.append(ring);
        const fade = Math.min(1, (elapsed - duration) / 450);
        ring.setAttribute('rx', 6 + 13 * fade);
        ring.setAttribute('ry', 6 + 13 * fade);
        ring.setAttribute('opacity', 1 - fade);
        spot.setAttribute('opacity', 1 - fade);
        if (fade === 1) { view.overlay.replaceChildren(); return; }
      }
      view.frame = requestAnimationFrame(animate);
    }
    view.frame = requestAnimationFrame(animate);
  }

  return Object.freeze({ draw, fire });
})();
