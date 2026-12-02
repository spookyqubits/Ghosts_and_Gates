(() => {
  const prediction = document.querySelector('#puzzle-prediction');
  const feedback = document.querySelector('#puzzle-feedback');
  prediction.hidden = false;
  prediction.addEventListener('submit', (event) => {
    event.preventDefault();
    const choice = prediction.querySelector('input:checked');
    if (!choice) return;
    feedback.classList.toggle('correct', choice.dataset.correct === 'true');
    feedback.textContent = choice.dataset.feedback;
  });
  prediction.addEventListener('change', () => {
    feedback.textContent = '';
  });

  const invite = document.querySelector('#invite-player');
  const shareStatus = document.querySelector('#invite-status');
  const copyField = document.querySelector('#invite-fallback');
  const urlField = document.querySelector('#invite-url');
  const url = document.querySelector('link[rel="canonical"]').href;
  const text = document.querySelector('h1').textContent.trim();
  invite.hidden = false;
  invite.addEventListener('click', async () => {
    copyField.hidden = true;
    shareStatus.textContent = '';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'SpookyQubits puzzle', text, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      shareStatus.textContent = 'Puzzle invitation copied.';
    } catch {
      urlField.value = url;
      copyField.hidden = false;
      urlField.focus();
      urlField.select();
      shareStatus.textContent = 'Copy the selected link to invite someone.';
    }
  });
})();
