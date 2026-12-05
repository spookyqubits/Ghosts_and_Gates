'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const engine = QuantumExplorer;
  const svgNS = 'http://www.w3.org/2000/svg';
  const letters = ['a', 'b'];
  const pairNotes = new Map();
  const blank = () => ({ recipes: engine.defaultRecipes(), angle: 0, claim: '', marks: { agree: null, differ: null }, records: [] });
  let state = blank();
  let prediction = '';
  let revealed = false;
  let savedToken = '';
  let hasWork = false;

  // Save the original inline application before populating controls. A downloaded
  // notebook can reopen itself on another computer without its original file path.
  const original = document.documentElement.cloneNode(true);
  original.querySelector('meta[name="qe-comparison"]')?.remove();
  original.querySelector('main > nav a, .sq-game-back')?.setAttribute('href', 'https://spookyqubits.com/#collections');
  original.querySelector('.sq-game-brand')?.setAttribute('href', 'https://spookyqubits.com/');
  const template = '<!doctype html>\n' + original.outerHTML;
  const embedded = document.querySelector('meta[name="qe-comparison"]')?.content;

  function svgElement(name, attrs) {
    const item = document.createElementNS(svgNS, name);
    Object.entries(attrs).forEach(([key, value]) => item.setAttribute(key, value));
    return item;
  }

  const pairKey = (recipes) => JSON.stringify(recipes.map(source => source.angles));
  const degrees = angle => angle + '°';
  function describe(recipe) {
    const angles = recipe.angles.map(degrees);
    return angles.length === 1 ? 'Always ' + angles[0] : 'Fair coin · ' + angles.join(' or ');
  }

  function editField(source) {
    const letter = source.toUpperCase();
    const box = element('fieldset');
    box.append(element('legend', 'Source ' + letter));
    const kind = element('select', undefined, { id: 'qe-kind-' + source });
    kind.append(element('option', 'One fixed angle', { value: 'fixed' }), element('option', 'Fair coin, two angles', { value: 'mix' }));
    box.append(element('label', 'Preparation', { for: kind.id }), kind);
    const inputs = [0, 1].map(index => {
      const id = 'qe-' + source + '-angle-' + index;
      const wrap = element('div', undefined, { class: 'qe-field' });
      const input = element('input', undefined, { id, type: 'number', min: 0, max: 180, step: 'any', required: '' });
      wrap.append(element('label', (index ? 'Second' : 'First') + ' angle (degrees)', { for: id }), input);
      box.append(wrap);
      return input;
    });
    function showSecond() {
      const hidden = kind.value === 'fixed';
      inputs[1].disabled = hidden;
      inputs[1].parentElement.hidden = hidden;
    }
    kind.addEventListener('change', showSecond);
    $('qe-recipe-fields').append(box);
    return {
      set(recipe) {
        kind.value = recipe.angles.length === 1 ? 'fixed' : 'mix';
        inputs[0].value = recipe.angles[0];
        inputs[1].value = recipe.angles[1] ?? ((recipe.angles[0] + 90) % 180);
        showSecond();
      },
      get() {
        return { angles: inputs.filter(input => !input.disabled).map(input => input.valueAsNumber) };
      },
    };
  }
  const fields = letters.map(editField);

  function paintSources() {
    state.recipes.forEach((recipe, i) => {
      const letter = letters[i];
      say('qe-recipe-' + letter, describe(recipe));
      fields[i].set(recipe);
      const glyph = $('qe-glyph-' + letter);
      glyph.replaceChildren(svgElement('circle', { cx: 32, cy: 32, r: 25, fill: 'none', stroke: 'currentColor', 'stroke-opacity': .35, 'stroke-width': 1.5 }));
      recipe.angles.forEach((angle, index) => {
        glyph.append(svgElement('path', {
          d: 'M 11 32 H 53', fill: 'none', stroke: 'currentColor', 'stroke-width': 3,
          'stroke-dasharray': index ? '4 3' : 'none', 'stroke-linecap': 'round', transform: 'rotate(' + (-angle) + ' 32 32)',
        }));
      });
      glyph.append(svgElement('circle', { cx: 32, cy: 32, r: 3, fill: 'currentColor' }));
    });
  }

  for (let angle = 0; angle <= 180; angle += 15) {
    const tick = svgElement('line', {
      x1: angle % 45 === 0 ? 150 : 154, x2: 159, y1: 87, y2: 87,
      transform: 'rotate(' + (-angle) + ' 88 87)', stroke: '#677b73', 'stroke-width': angle % 45 === 0 ? 2 : 1,
    });
    $('qe-dial-ticks').append(tick);
  }

  function observations() {
    const grouped = new Map();
    const wanted = pairKey(state.recipes);
    for (const record of state.records) {
      if (pairKey(record.recipes) !== wanted) continue;
      const combined = grouped.get(record.angle) || { angle: record.angle, shots: 0, hits: [0, 0] };
      combined.shots += record.shots;
      combined.hits[0] += record.hits[0];
      combined.hits[1] += record.hits[1];
      grouped.set(record.angle, combined);
    }
    return grouped;
  }

  function renderBench() {
    const grouped = observations();
    const current = grouped.get(state.angle);
    const predictFirst = $('qe-predict-first').checked;
    const modelVisible = !predictFirst || revealed;
    const full = state.records.length >= engine.maxRecords;
    $('qe-one').disabled = $('qe-fifty').disabled = full || (predictFirst && !prediction);
    show('qe-prediction-panel', predictFirst);
    say('qe-angle', degrees(state.angle));
    $('qe-slider').value = state.angle;
    $('qe-slider').setAttribute('aria-valuetext', state.angle + ' degrees');
    $('qe-needle').setAttribute('transform', 'rotate(' + (-state.angle) + ' 88 87)');
    for (const button of $('qe-quick').children) button.setAttribute('aria-pressed', String(Number(button.dataset.angle) === state.angle));
    QuantumExplorerPlot.draw($('qe-graph'), {
      recipes: state.recipes, angle: state.angle, showModel: modelVisible,
      observations: [...grouped.values()], marks: state.marks, onSelectAngle: setAngle,
    });
    say('qe-graph-key', modelVisible
      ? 'Lines show model predictions. Sampling adds points with 95% uncertainty intervals.'
      : 'The model curves are covered. Choose a prediction and send photons to reveal them.');
    letters.forEach((letter, i) => {
      const odds = 100 * engine.probability(state.recipes[i], state.angle);
      say('qe-odds-' + letter, modelVisible ? Number(odds.toFixed(1)) + '% predicted' : 'Prediction hidden');
      const tally = $('qe-count-' + letter);
      if (current) {
        tally.replaceChildren(
          element('span', 'D1: ' + current.hits[i], { 'data-detector': '1', title: 'Detector 1 count' }), ' · ',
          element('span', 'D2: ' + (current.shots - current.hits[i]), { 'data-detector': '2', title: 'Detector 2 count' }),
          ' at ' + degrees(state.angle),
        );
      } else {
        tally.textContent = 'No photons measured at ' + degrees(state.angle);
      }
    });
    showMarks();
    if (full) say('qe-status', 'This notebook is full. Save your comparison and start a new notebook for more trials.');
  }

  function invalidateSaved() {
    hasWork = true;
    savedToken = '';
    show('qe-share-panel', false);
    say('qe-notebook-status', '');
  }

  function resetPrediction() {
    prediction = '';
    revealed = false;
    $('qe-prediction').value = '';
  }

  function setAngle(angle) {
    if (angle === state.angle) return;
    state.angle = angle;
    invalidateSaved();
    resetPrediction();
    say('qe-status', '');
    renderBench();
  }

  function setRecipes(recipes) {
    const oldKey = pairKey(state.recipes);
    const newKey = pairKey(recipes);
    if (oldKey === newKey) return;
    pairNotes.set(oldKey, { claim: state.claim, marks: { ...state.marks } });
    const note = pairNotes.get(newKey);
    state.recipes = recipes;
    state.claim = note?.claim || '';
    state.marks = note ? { ...note.marks } : { agree: null, differ: null };
    $('qe-claim').value = state.claim;
    invalidateSaved();
    resetPrediction();
    paintSources();
  }

  function showMarks() {
    const captions = [];
    for (const [key, name] of [['agree', 'Agreement'], ['differ', 'Disagreement']]) {
      const at = state.marks[key];
      const active = at === state.angle;
      $('qe-' + key).setAttribute('aria-pressed', String(active));
      say('qe-' + key, (active ? 'Unmark ' : 'Mark ') + name.toLowerCase() + ' at ' + degrees(state.angle));
      if (at !== null) captions.push(name + ' at ' + degrees(at));
    }
    say('qe-marks', captions.length ? captions.join(' · ') : 'Mark the angles where you expect agreement or disagreement.');
  }

  function renderNotebook() {
    const count = state.records.length;
    say('qe-batch-count', '· ' + count + (count === 1 ? ' batch' : ' batches'));
    show('qe-log', count > 0);
    const rows = state.records.map((record, i) => {
      const row = element('tr');
      const setting = element('button', degrees(record.angle), {
        type: 'button', class: 'secondary', 'aria-label': 'Revisit batch ' + (i + 1) + ' at ' + degrees(record.angle),
      });
      setting.addEventListener('click', () => {
        setRecipes(record.recipes);
        setAngle(record.angle);
        renderBench();
        say('qe-status', 'Showing the sources and setting from batch ' + (i + 1) + '.');
        $('qe-slider').focus();
      });
      const cell = element('th', undefined, { scope: 'row' });
      cell.append(setting, element('small', 'A: ' + describe(record.recipes[0]) + ' · B: ' + describe(record.recipes[1])));
      row.append(cell, ...record.hits.map(hit => element('td', hit + ' / ' + record.shots)), element('td', record.prediction || '—'));
      return row;
    });
    $('qe-history-body').replaceChildren(...rows.reverse());
  }

  function send(shots) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const record = engine.sample(state.recipes, state.angle, shots, seed);
    if ($('qe-predict-first').checked) record.prediction = prediction;
    state.records.push(record);
    revealed = true;
    invalidateSaved();
    const message = shots === 1
      ? 'One photon each. A reached detector ' + (record.hits[0] ? 1 : 2) + ', B reached detector ' + (record.hits[1] ? 1 : 2) + '.'
      : 'Last 50 at ' + degrees(state.angle) + ' · detector 1 counted ' + record.hits[0] + ' from A and ' + record.hits[1] + ' from B.';
    say('qe-status', message);
    renderBench();
    renderNotebook();
    if (shots === 1) {
      letters.forEach((letter, i) => {
        const detector = record.hits[i] ? '1' : '2';
        $('qe-count-' + letter).querySelector('[data-detector="' + detector + '"]').classList.add('qe-hit');
      });
    }
  }

  function replaceNotebook(next) {
    state = next;
    pairNotes.clear();
    savedToken = '';
    hasWork = false;
    $('qe-claim').value = state.claim;
    $('qe-predict-first').checked = false;
    resetPrediction();
    show('qe-share-panel', false);
    $('qe-edit').open = false;
    say('qe-status', '');
    paintSources();
    renderBench();
    renderNotebook();
  }

  function tokenFrom(text) {
    const str = text.trim();
    const at = str.indexOf('#qe=');
    return at < 0 ? str : str.slice(at + 4);
  }

  function importComparison(token, opening = false) {
    const restored = engine.decodeShare(token);
    if (!restored) {
      $('qe-notebook').open = true;
      say('qe-notebook-status', 'This comparison could not be read. Copy the whole link or code and try again.');
      return;
    }
    if (!opening && hasWork && !window.confirm('Replace this open notebook with the saved comparison?')) return;
    replaceNotebook(restored);
    $('qe-notebook').open = true;
    $('qe-import').value = '';
    say('qe-notebook-status', 'Saved comparison opened. Each new batch uses fresh photons.');
    if (!opening) updateAddress('#qe=' + token);
  }

  function updateAddress(hash) {
    try {
      const url = new URL(location.href);
      url.hash = hash;
      history.replaceState(null, '', url.href);
    } catch {
      // Some file viewers do not allow rewriting their address bar.
    }
  }

  function saveComparison() {
    savedToken = engine.encodeShare(state);
    const fragment = '#qe=' + savedToken;
    updateAddress(fragment);
    const isWeb = ['http:', 'https:'].includes(location.protocol);
    const url = new URL(location.href);
    url.hash = fragment;
    $('qe-share-text').value = isWeb ? url.href : savedToken;
    say('qe-share-label', isWeb ? 'Comparison link' : 'Portable comparison code');
    say('qe-copy', isWeb ? 'Copy link' : 'Copy code');
    say('qe-share-help', isWeb
      ? 'Anyone with access to this site can reopen the link. The downloaded HTML also works offline.'
      : 'Send the downloaded HTML to open this experiment offline, or paste the code into another copy of Quantum Explorer.');
    show('qe-share-panel', true);
    say('qe-notebook-status', 'Comparison saved with your claim, marked angles and recorded batches.');
    hasWork = false;
  }

  async function copyShare() {
    const field = $('qe-share-text');
    try {
      await navigator.clipboard.writeText(field.value);
      say('qe-notebook-status', 'Copied to clipboard.');
    } catch {
      field.focus();
      field.select();
      say('qe-notebook-status', 'The comparison is selected. Use Copy on your device.');
    }
  }

  function download() {
    const html = template.replace('<head>', '<head><meta name="qe-comparison" content="' + savedToken + '">');
    const href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = element('a', undefined, { href, download: 'quantum-explorer-experiment.html' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }

  on('qe-slider', 'input', e => setAngle(e.target.valueAsNumber));
  on('qe-quick', 'click', e => {
    const button = e.target.closest('button[data-angle]');
    if (button) setAngle(Number(button.dataset.angle));
  });
  function turnDial(e) {
    const dial = $('qe-dial');
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(dial.getScreenCTM().inverse());
    if (Math.hypot(pt.x - 88, pt.y - 87) < 5) return;
    const angle = Math.atan2(Math.max(0, 87 - pt.y), pt.x - 88) * 180 / Math.PI;
    setAngle(Math.round(angle * 2) / 2);
  }
  on('qe-dial', 'pointerdown', e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    turnDial(e);
  });
  on('qe-dial', 'pointermove', e => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) turnDial(e);
  });
  on('qe-predict-first', 'change', () => {
    resetPrediction();
    say('qe-status', '');
    renderBench();
  });
  on('qe-prediction', 'change', e => {
    prediction = e.target.value;
    renderBench();
  });
  on('qe-edit-form', 'submit', e => {
    e.preventDefault();
    setRecipes(fields.map(field => field.get()));
    $('qe-edit').open = false;
    say('qe-status', 'Source recipes applied. Earlier batches keep their original recipes in the notebook.');
    renderBench();
  });
  click('qe-cancel-edit', () => { paintSources(); $('qe-edit').open = false; });
  click('qe-one', () => send(1));
  click('qe-fifty', () => send(50));
  on('qe-claim', 'input', e => { state.claim = e.target.value; invalidateSaved(); });
  for (const key of ['agree', 'differ']) {
    click('qe-' + key, () => {
      state.marks[key] = state.marks[key] === state.angle ? null : state.angle;
      invalidateSaved();
      renderBench();
    });
  }
  click('qe-save', saveComparison);
  click('qe-copy', copyShare);
  click('qe-download', download);
  on('qe-import-form', 'submit', e => { e.preventDefault(); importComparison(tokenFrom($('qe-import').value)); });
  click('qe-new', () => {
    if (hasWork && !window.confirm('Start a new notebook and discard these unsaved changes?')) return;
    replaceNotebook(blank());
    updateAddress('');
    say('qe-notebook-status', 'New notebook started.');
  });
  replaceNotebook(state);
  if (location.hash.startsWith('#qe=')) importComparison(tokenFrom(location.hash), true);
  else if (embedded) importComparison(embedded, true);
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#qe=')) importComparison(tokenFrom(location.hash));
  });
});
