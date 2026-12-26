// Runs before the first paint, so a dark-theme user never sees a light flash.
(() => {
  let saved = null;
  try {
    saved = localStorage.getItem('applytrail:pref:theme');
  } catch {
    // Storage can be blocked; fall back to the system setting.
  }
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
})();
