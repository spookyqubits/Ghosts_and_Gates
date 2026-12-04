'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const buttons = Array.from(document.querySelectorAll('.fb-tab'));
  const intro = document.querySelector('main > header > p:last-child');
  const descriptions = {
    bell: intro.textContent,
    filters: 'Can you get more light through a path by adding something that absorbs it?',
    sources: 'Can you find a measurement that tells these photon sources apart?',
  };
  const fragments = {};
  let current = '';

  function fromAddress() {
    if (/^#(?:qe=|sources$)/.test(location.hash)) return 'sources';
    if (/^#filters(?:=|$)/.test(location.hash)) return 'filters';
    if (!location.hash && document.querySelector('meta[name="qe-comparison"]')) return 'sources';
    return 'bell';
  }

  function activate(key) {
    current = key;
    for (const button of buttons) {
      const active = button.id === 'tab-' + key;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
    intro.textContent = descriptions[key];
    window.dispatchEvent(new CustomEvent('explorer-panel', { detail: key }));
  }

  function select(button) {
    const key = button.id.slice(4);
    if (key === current) return;
    fragments[current] = location.hash;
    try { history.replaceState(null, '', fragments[key] || '#' + key); } catch {}
    activate(key);
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => select(button));
    button.addEventListener('keydown', event => {
      const dest = { ArrowRight: (index + 1) % buttons.length, ArrowLeft: (index + buttons.length - 1) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key];
      if (dest === undefined) return;
      event.preventDefault();
      buttons[dest].focus();
      select(buttons[dest]);
    });
  }
  activate(fromAddress());
  window.addEventListener('hashchange', () => activate(fromAddress()));
});
