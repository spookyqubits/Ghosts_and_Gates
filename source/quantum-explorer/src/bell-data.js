'use strict';

(() => {
  const trials = 245;
  const observed = 196;
  const logChoose = [0];
  for (let k = 1; k <= trials; k++) logChoose[k] = logChoose[k - 1] + Math.log((trials - k + 1) / k);
  let rate = .75;

  function paint() {
    if (!document.getElementById('bd-delft').open) return;
    const masses = logChoose.map((c, k) => {
      if (rate === 0) return Number(k === 0);
      if (rate === 1) return Number(k === trials);
      return Math.exp(c + k * Math.log(rate) + (trials - k) * Math.log1p(-rate));
    });
    const peak = Math.max(...masses);
    const tail = Math.min(1, masses.slice(observed).reduce((sum, p) => sum + p, 0));
    // Show the full support so moving the local strategy moves the curve on a fixed axis.
    const x = wins => 18 + 432 * wins / trials;
    const points = masses.map((p, k) => x(k).toFixed(2) + ',' + (78 - 57 * p / peak).toFixed(2)).join(' ');
    const svg = document.getElementById('bd-distribution');
    const ns = 'http://www.w3.org/2000/svg';
    const shape = (name, attrs, label) => {
      const item = document.createElementNS(ns, name);
      Object.entries(attrs).forEach(([key, value]) => item.setAttribute(key, value));
      if (label) item.textContent = label;
      return item;
    };
    svg.replaceChildren(
      shape('polygon', {points: '18,78 ' + points + ' 450,78', fill: '#a2d3c9'}),
      shape('polyline', {points, fill: 'none', stroke: '#2d736b', 'stroke-width': 2}),
      shape('path', {d: 'M18 79H450', stroke: '#5f6571'}),
      shape('path', {d: 'M' + x(observed) + ' 20V79', stroke: '#bb151d', 'stroke-width': 2}),
      shape('text', {x: x(observed), y: 14, 'text-anchor': 'middle', fill: '#9d1218'}, 'Delft · 196'),
      shape('text', {x: 14, y: 98}, '0 wins'),
      shape('text', {x: 450, y: 98, 'text-anchor': 'end'}, '245 wins')
    );
    const chance = tail < .0001 ? 'less than 0.01%' : (tail * 100).toFixed(2) + '%';
    document.getElementById('bd-probability').textContent =
      'At ' + (rate * 100).toFixed(1) + '% expected wins per round, your chance of matching or beating Delft’s total is ' + chance + '.';
  }

  document.getElementById('bd-delft').addEventListener('toggle', paint);
  document.addEventListener('bell-strategy', event => {
    rate = event.detail.probability;
    paint();
  });
})();
