(() => {
  const share = document.querySelector('#share-challenge');
  const url = document.querySelector('#share-url');
  const status = document.querySelector('#share-status');
  const fallback = document.querySelector('#share-fallback');
  share.hidden = false;

  share.addEventListener('click', async () => {
    status.textContent = '';
    fallback.hidden = true;
    const destination = new URL(url.value);
    destination.searchParams.set('utm_source', 'challenge_share');
    destination.searchParams.set('utm_medium', 'referral');
    destination.searchParams.set('utm_campaign', destination.pathname.split('/').pop().replace('.html', ''));
    const link = destination.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url: link });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Challenge link copied.';
    } catch {
      url.value = link;
      fallback.hidden = false;
      url.focus();
      url.select();
      status.textContent = 'Copy the selected link to share this challenge.';
    }
  });
})();
