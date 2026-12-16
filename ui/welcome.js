'use strict';

// First-run page: explain the two modes, save the chosen one with the
// extension switched on, then close this tab.
(() => {
  const cards = {
    trusted: document.getElementById('mode-trusted'),
    all: document.getElementById('mode-all'),
  };
  const startButton = document.getElementById('start');
  let selectedMode = 'trusted';

  function selectMode(mode) {
    selectedMode = mode;
    cards.trusted.setAttribute('aria-pressed', String(mode === 'trusted'));
    cards.all.setAttribute('aria-pressed', String(mode === 'all'));
  }

  cards.trusted.addEventListener('click', () => selectMode('trusted'));
  cards.all.addEventListener('click', () => selectMode('all'));

  startButton.addEventListener('click', async () => {
    await chrome.storage.sync.set({ mode: selectedMode, enabled: true });
    window.close();
  });

  (async () => {
    await ApproveI18n.load();
    const stored = await chrome.storage.sync.get({ mode: 'trusted' });
    selectMode(stored.mode === 'all' ? 'all' : 'trusted');
  })();
})();
