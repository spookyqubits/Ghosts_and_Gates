document.querySelectorAll('[data-print]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => window.print());
});

const clock = document.querySelector('#station-clock');
if (clock) {
  const toggle = document.querySelector('#station-toggle');
  const reset = document.querySelector('#station-reset');
  const status = document.querySelector('#station-status');
  const duration = 5 * 60 * 1000;
  let remaining = duration;
  let deadline;
  let interval;

  function renderClock() {
    const secondsLeft = Math.ceil(remaining / 1000);
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    clock.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;
    clock.setAttribute('aria-label', `${minutes} minutes, ${seconds} seconds remaining`);
    reset.disabled = interval === undefined && remaining === duration;
  }

  function stopTimer(message) {
    window.clearInterval(interval);
    interval = undefined;
    toggle.textContent = remaining === 0 || remaining === duration ? 'Start timer' : 'Resume timer';
    status.textContent = message;
    renderClock();
  }

  function tick() {
    remaining = Math.max(0, deadline - Date.now());
    if (remaining === 0) stopTimer('Five minutes are up. Move on when your group is ready.');
    else renderClock();
  }

  toggle.addEventListener('click', () => {
    if (interval !== undefined) {
      tick();
      if (remaining > 0) stopTimer('Timer paused.');
      return;
    }
    if (remaining === 0) remaining = duration;
    deadline = Date.now() + remaining;
    interval = window.setInterval(tick, 250);
    toggle.textContent = 'Pause timer';
    status.textContent = 'Timer running.';
    renderClock();
  });

  reset.addEventListener('click', () => {
    remaining = duration;
    stopTimer('Timer reset to five minutes.');
  });

  document.querySelector('.arcade-timer').hidden = false;
}
