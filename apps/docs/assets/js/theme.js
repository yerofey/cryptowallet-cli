(() => {
  const storageKey = 'cw-docs-theme';
  const darkStylesheet = document.getElementById('cw-dark-theme');
  const systemMedia = '(prefers-color-scheme: dark)';

  function readPreference() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // System mode also works when browser storage is unavailable.
    }
    return 'system';
  }

  function applyPreference(preference) {
    if (preference === 'system') {
      darkStylesheet.media = systemMedia;
    } else {
      darkStylesheet.media = preference === 'dark' ? 'all' : 'not all';
    }
  }

  const initialPreference = readPreference();
  applyPreference(initialPreference);

  document.addEventListener('DOMContentLoaded', () => {
    const control = document.getElementById('cw-theme');
    control.querySelector(`input[value="${initialPreference}"]`).checked = true;
    control.hidden = false;

    control.addEventListener('change', (event) => {
      const preference = event.target.value;
      applyPreference(preference);
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // The current page can still use the selected theme.
      }
    });
  });
})();
