// Inlined in the <head> of every page by vite.config.ts, so the stored theme
// applies before the first paint. The app takes over from `bindTheme`.
(() => {
  let theme;
  try {
    theme = JSON.parse(localStorage.getItem("signal-workbench")).theme;
  } catch {
    // Nothing stored, or storage is blocked.
  }
  document.documentElement.dataset.workbenchTheme =
    theme === "cream" ? "cream" : "dark";
})();
