'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const app = document.querySelector('.bg-app');
  if (!app) return;
  const get = (id) => app.querySelector('#bg-' + id);
  const text = (id, value) => { get(id).textContent = value; };
  const percent = value => Number((value * 100).toFixed(1)) + '%';
  const anglesText = value => String(value).replace('-', '−') + '°';
  const players = ['Alice', 'Bob'];
  let setup = BellGame.initial();
  let selected = 3;
  let measured = null;
  const observations = new Map();

  function countsKey() {
    return setup.mode === 'classical' ? 'c' + setup.bits.join('') : 'e' + [...setup.angles, setup.visibility].join(',');
  }

  function record() {
    return observations.get(countsKey()) || { rounds: 0, won: 0, counts: Array.from({ length: 4 }, () => ({ played: 0, won: 0 })) };
  }

  function buildControls() {
    const classical = setup.mode === 'classical';
    const desk = app.querySelector('.bg-workspace');
    const stage = app.querySelector('.bg-stage');
    const map = get('landscape');
    desk.prepend(classical ? stage : map);
    desk.after(classical ? map : stage);
    get('visibility-setting').hidden = classical;
    players.forEach((name, player) => {
      const answerId = player ? 'b' : 'a';
      const current = get(answerId);
      const cell = document.createElement(classical ? 'button' : 'div');
      cell.className = classical ? 'bg-signal bg-flip' : 'bg-signal';
      if (classical) {
        cell.type = 'button';
        cell.addEventListener('click', () => {
          const i = player ? 2 + (selected % 2) : selected >> 1;
          setup.bits[i] = 1 - setup.bits[i];
          changed();
          text('status', name + ' flipped an answer. ' + get('verdict').textContent);
        });
      }
      const label = document.createElement('span');
      label.textContent = classical ? 'Flip answer ↻' : 'Answer';
      const result = document.createElement('strong');
      result.id = current.id;
      cell.append(label, result);
      current.parentElement.replaceWith(cell);
    });
    const panels = players.map((name, player) => {
      const panel = document.createElement('div');
      panel.className = 'bg-player-plan';
      const heading = document.createElement('h4');
      heading.textContent = name;
      const fields = document.createElement('div');
      fields.className = 'bg-settings';
      for (let bit = 0; bit <= 1; bit++) {
        const i = 2 * player + bit;
        const field = document.createElement('div');
        field.className = 'bg-setting';
        const label = document.createElement(classical ? 'span' : 'label');
        label.textContent = 'Switch ' + bit + ' ';
        const id = 'bg-control-' + i;
        if (classical) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'bg-bit';
          button.id = id;
          button.addEventListener('click', () => {
            setup.bits[i] = 1 - setup.bits[i];
            changed();
          });
          field.append(label, button);
        } else {
          const output = document.createElement('output');
          output.id = 'bg-degrees-' + i;
          output.setAttribute('for', id);
          label.htmlFor = id;
          label.append(output);
          const slider = document.createElement('input');
          Object.assign(slider, { type: 'range', min: '-90', max: '90', step: '0.5', id });
          slider.setAttribute('aria-label', name + ', switch ' + bit + ', analyzer angle');
          slider.addEventListener('input', () => {
            setup.angles[i] = Number(slider.value);
            changed();
          });
          field.append(label, slider);
        }
        fields.append(field);
      }
      panel.append(heading, fields);
      return panel;
    });
    get('strategy').replaceChildren(...panels);
    app.querySelectorAll('[data-bg-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.bgMode === setup.mode));
    });
    text('instruction', classical
      ? 'Set each ghost’s answers before the switches arrive. Can you make all four switch pairs win?'
      : 'Each switch chooses an analyzer angle. Turn the analyzers until the pair beats the 75% classical limit.');
    if (!classical) {
      const jump = document.createElement('button');
      jump.type = 'button';
      jump.className = 'bg-map-jump';
      jump.textContent = 'Explore the strategy map ↓';
      jump.addEventListener('click', () => {
        get('map').scrollIntoView({ block: 'center' });
        get('map').querySelector('svg')?.focus({ preventScroll: true });
      });
      get('instruction').append(' ', jump);
    }
    get('example').hidden = classical;
    map.hidden = classical;
  }

  function refreshControls() {
    const classical = setup.mode === 'classical';
    for (let i = 0; i < 4; i++) {
      const control = get('control-' + i);
      if (classical) {
        control.textContent = 'Answer ' + setup.bits[i];
        control.setAttribute('aria-pressed', String(Boolean(setup.bits[i])));
        control.setAttribute('aria-label', 'Answer ' + setup.bits[i] + ' for ' + players[Math.floor(i / 2)] + ' on switch ' + (i % 2));
      } else {
        control.value = setup.angles[i];
        control.setAttribute('aria-valuetext', anglesText(setup.angles[i]));
        text('degrees-' + i, anglesText(setup.angles[i]));
      }
    }
    if (classical) return;
    get('visibility').value = Math.round(setup.visibility * 100);
    text('visibility-value', percent(setup.visibility));
    get('visibility').setAttribute('aria-valuetext', percent(setup.visibility));
    BellMap.draw(get('map'), {
      angles: setup.angles.slice(), visibility: setup.visibility,
      onPick(a1, b1) {
        setup.angles[1] = a1;
        setup.angles[3] = b1;
        changed();
      },
    });
  }

  function createCases() {
    for (let i = 0; i < 4; i++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bg-case';
      button.append(document.createElement('span'), document.createElement('strong'), document.createElement('small'));
      button.addEventListener('click', () => {
        selected = i;
        measured = null;
        showScore();
        text('status', 'Preview. ' + get('verdict').textContent);
      });
      get('cases').append(button);
    }
  }

  function showScore() {
    const classical = setup.mode === 'classical';
    const prediction = BellGame.model(setup);
    const evidence = record();
    document.dispatchEvent(new CustomEvent('bell-strategy', { detail: { probability: prediction.win } }));
    text('expected', percent(prediction.win));
    get('meter-fill').style.width = (100 * prediction.win) + '%';
    text('observed', evidence.rounds ? percent(evidence.won / evidence.rounds) : '—');
    text('count', evidence.rounds ? evidence.won.toLocaleString() + (evidence.won === 1 ? ' win / ' : ' wins / ') + evidence.rounds.toLocaleString() + (evidence.rounds === 1 ? ' round' : ' rounds') : '0 rounds played');
    text('other-label', classical ? 'Your entangled pair' : 'Your answer cards');
    text('other', percent(BellGame.model({ ...setup, mode: classical ? 'entangled' : 'classical' }).win));
    prediction.cases.forEach(({ x, y, win }, i) => {
      const button = get('cases').children[i];
      const [label, result, info] = button.children;
      const bin = evidence.counts[i];
      label.textContent = 'Switches ' + x + ' · ' + y;
      result.textContent = classical ? (win ? 'Win' : 'Lose') : percent(win) + ' win';
      info.textContent = bin.played ? bin.won + '/' + bin.played + ' observed wins' : (x && y ? 'Need opposite' : 'Need matching');
      button.dataset.result = win === 1 ? 'win' : win === 0 ? 'loss' : 'mixed';
      button.setAttribute('aria-pressed', String(i === selected && !measured));
    });
    const pair = prediction.cases[selected];
    text('x', pair.x);
    text('y', pair.y);
    text('a', measured ? measured.a : classical ? setup.bits[pair.x] : '?');
    text('b', measured ? measured.b : classical ? setup.bits[2 + pair.y] : '?');
    if (classical) {
      for (const [id, name, setting] of [['a', 'Alice', pair.x], ['b', 'Bob', pair.y]]) {
        const value = get(id).textContent;
        get(id).parentElement.setAttribute('aria-label', 'Flip answer ' + value + ' for ' + name + ' on switch ' + setting);
      }
    }
    text('round-label', measured ? 'Round ' + evidence.rounds.toLocaleString() : 'Strategy preview');
    const verdict = get('verdict');
    const requirement = pair.x && pair.y ? 'opposite' : 'matching';
    if (measured || classical) {
      const win = measured ? measured.win : Boolean(pair.win);
      const prefix = measured ? (win ? 'You won! ' : 'Round lost. ') : (win ? 'This pair wins. ' : 'This pair loses. ');
      verdict.dataset.outcome = win ? 'win' : 'loss';
      verdict.textContent = prefix + 'Switches ' + pair.x + ' and ' + pair.y + ' need ' + requirement + ' answers.';
      if (!measured && selected === 3 && !win) {
        verdict.textContent = 'Both switches are 1. These answers need to be opposite. Flip either ghost’s answer. Which switch pair loses now?';
      }
    } else {
      verdict.dataset.outcome = 'ready';
      verdict.textContent = 'Need ' + requirement + ' answers. Your angles give this pair a ' + percent(pair.win) + ' chance to win.';
    }
  }

  function changed() {
    measured = null;
    get('link-label').hidden = true;
    text('status', '');
    refreshControls();
    showScore();
    if (location.hash.startsWith('#bell=')) history.replaceState(null, '', '#bell=' + BellGame.encode(setup));
  }

  function play(rounds) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const sample = BellGame.sample(setup, rounds, seed);
    const evidence = record();
    evidence.won += sample.won;
    evidence.rounds += rounds;
    sample.counts.forEach((bin, i) => {
      evidence.counts[i].played += bin.played;
      evidence.counts[i].won += bin.won;
    });
    observations.set(countsKey(), evidence);
    measured = sample.last;
    selected = measured.x * 2 + measured.y;
    showScore();
    text('status', rounds === 1
      ? 'Alice drew ' + measured.x + ' and answered ' + measured.a + '. Bob drew ' + measured.y + ' and answered ' + measured.b + '. ' + get('verdict').textContent
      : sample.won + ' wins in this batch of ' + rounds + '. The stage shows round ' + evidence.rounds.toLocaleString() + '.');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      app.querySelectorAll('.bg-ghost').forEach(ghost => {
        ghost.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 260 });
      });
    }
  }

  function loadHash() {
    let shared;
    if (location.hash === '#map') {
      shared = { ...BellGame.initial(), mode: 'entangled', angles: [0, 0, 22.5, 0] };
    } else if (location.hash.startsWith('#bell=')) {
      shared = BellGame.decode(location.hash.slice(6));
    }
    if (!shared) return false;
    setup = shared;
    measured = null;
    selected = 3;
    return true;
  }

  app.querySelectorAll('[data-bg-mode]').forEach(button => {
    button.addEventListener('click', () => {
      if (setup.mode === button.dataset.bgMode) return;
      setup.mode = button.dataset.bgMode;
      buildControls();
      changed();
      const primary = app.querySelector('.bg-workspace').firstElementChild;
      if (primary.getBoundingClientRect().top < -24) primary.scrollIntoView({ block: 'start' });
    });
  });
  get('one').addEventListener('click', () => play(1));
  get('batch').addEventListener('click', () => play(100));
  get('visibility').addEventListener('input', event => {
    setup.visibility = Number(event.target.value) / 100;
    changed();
  });
  get('preset').addEventListener('click', () => {
    setup.angles = [0, 45, 22.5, -22.5];
    changed();
    text('status', 'Applied the suggested angles. Expected wins ' + get('expected').textContent + '.');
  });
  get('share').addEventListener('click', async () => {
    const url = new URL(location.protocol === 'file:' ? 'https://spookyqubits.com/labs/quantum-explorer/' : location.href);
    url.hash = 'bell=' + BellGame.encode(setup);
    get('link').value = url.href;
    get('link-label').hidden = false;
    if (location.protocol !== 'file:') history.replaceState(null, '', url.hash);
    try {
      await navigator.clipboard.writeText(url.href);
      text('status', 'Setup link copied.');
    } catch {
      get('link').focus();
      get('link').select();
      text('status', 'Copy the selected setup link.');
    }
  });
  window.addEventListener('hashchange', () => {
    if (loadHash()) {
      buildControls();
      changed();
      text('status', 'Shared Bell setup opened.');
    }
  });
  loadHash();
  createCases();
  buildControls();
  refreshControls();
  showScore();
});
