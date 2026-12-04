'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const el = name => document.getElementById('fb-' + name);
  let middle = [];
  let selection = 0;
  let pinned = null;
  const trials = new Map();
  const angles = () => [0, ...middle, 90];
  const signature = () => middle.join(',');
  const percent = value => Number((100 * value).toFixed(2)) + '%';
  const order = values => values.map(value => value + '°').join(' → ');
  const counts = () => trials.get(signature()) || { hits: 0, total: 0 };

  function add() {
    if (middle.length >= 3) return;
    middle.push(0);
    selection = middle.length - 1;
    changed();
    el('rotation').focus({ preventScroll: true });
  }

  function select(index) {
    if (index < 1 || index > middle.length) return;
    selection = index - 1;
    render();
    el('rotation').focus({ preventScroll: true });
  }

  function sceneModel() {
    return { ...FilterBench.model(angles()), selected: middle.length ? selection + 1 : null, onSelect: select, onInsert: add };
  }

  function render() {
    const model = sceneModel();
    FilterBenchScene.draw(el('scene'), model);
    el('lamp').textContent = model.transmission === 0 ? 'Screen dark' : 'Screen lit';
    el('prompt').textContent = middle.length === 0
      ? 'Two crossed filters block the light. Can you light the ghost while both end filters stay put?'
      : model.transmission === 0 ? 'The end filter still blocks the light. Turn a middle filter and watch the screen.'
      : model.transmission <= .25 ? 'You let light through. Can you make the ghost brighter with another filter?'
      : 'Pin your setup, then try a different order. Which one lights the ghost more often?';
    el('add').disabled = middle.length >= 3;
    el('editor').hidden = !middle.length;
    el('parts').replaceChildren(...middle.map((angle, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fb-part';
      button.textContent = 'Filter ' + (index + 1);
      button.setAttribute('aria-pressed', String(index === selection));
      button.addEventListener('click', () => select(index + 1));
      return button;
    }));
    if (middle.length) {
      el('angle-label').textContent = 'Rotate filter ' + (selection + 1);
      el('rotation').value = middle[selection];
      el('rotation').setAttribute('aria-valuetext', middle[selection] + ' degrees');
      el('angle').textContent = middle[selection] + '°';
      el('left').disabled = selection === 0;
      el('right').disabled = selection === middle.length - 1;
    }
    const { hits, total } = counts();
    el('count').textContent = total ? hits + ' of ' + total + ' reached the screen with this setup.' : 'No photons sent with this setup.';
    el('model').textContent = order(model.angles) + ' gives ' + percent(model.transmission) + ' predicted transmission.';
    el('pinned').hidden = !pinned;
    if (pinned) {
      el('pinned').textContent = 'Pinned ' + order(pinned.angles) + ' · ' + percent(pinned.transmission) + ' predicted. Current setup · ' + percent(model.transmission) + ' predicted.';
    }
  }

  function changed() {
    el('share-box').hidden = true;
    if (location.hash.startsWith('#filters=')) {
      try { history.replaceState(null, '', '#filters'); } catch {}
    }
    render();
  }

  function move(by) {
    const next = selection + by;
    if (next < 0 || next >= middle.length) return;
    [middle[selection], middle[next]] = [middle[next], middle[selection]];
    selection = next;
    changed();
    el('rotation').focus({ preventScroll: true });
  }

  function send(shots) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const result = FilterBench.sample(angles(), shots, seed);
    const { hits, total } = counts();
    trials.set(signature(), { hits: hits + result.reached, total: total + shots });
    render();
    FilterBenchScene.fire(el('scene'), sceneModel(), result);
  }

  function loadShared() {
    if (!location.hash.startsWith('#filters=')) return;
    const value = location.hash.slice(9);
    const pieces = value ? value.split(',') : [];
    if (pieces.length > 3 || pieces.some(s => !/^\d{1,3}(?:\.5)?$/.test(s) || Number(s) > 180)) return;
    middle = pieces.map(Number);
    selection = 0;
    el('share-box').hidden = true;
    render();
  }

  el('add').addEventListener('click', add);
  el('one').addEventListener('click', () => send(1));
  el('batch').addEventListener('click', () => send(100));
  el('rotation').addEventListener('input', event => { middle[selection] = Number(event.target.value); changed(); });
  el('remove').addEventListener('click', () => {
    middle.splice(selection, 1);
    selection = Math.max(0, Math.min(selection, middle.length - 1));
    changed();
    el(middle.length ? 'rotation' : 'add').focus({ preventScroll: true });
  });
  el('left').addEventListener('click', () => move(-1));
  el('right').addEventListener('click', () => move(1));
  el('pin').addEventListener('click', () => { pinned = FilterBench.model(angles()); render(); });
  el('share').addEventListener('click', () => {
    const fragment = '#filters=' + signature();
    const url = new URL(location.protocol === 'file:' ? 'https://spookyqubits.com/labs/quantum-explorer/' : location.href);
    url.hash = fragment;
    try { history.replaceState(null, '', fragment); } catch {}
    el('url').value = url.href;
    el('share-box').hidden = false;
    el('url').select();
  });
  window.addEventListener('hashchange', loadShared);
  window.addEventListener('explorer-panel', event => { if (event.detail === 'filters') render(); });
  render();
  loadShared();
});
