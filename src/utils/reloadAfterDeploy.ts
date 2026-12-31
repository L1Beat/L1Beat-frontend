const KEY = 'l1beat:reloaded-for-missing-file';
const RETRY_AFTER_MS = 60_000;

/**
 * A deploy removes the previous version's hashed files, so a tab opened before
 * it can't load the next page and would go blank. Reload to get the new version,
 * at most once a minute so a file that is really missing can't cause a loop.
 */
export function reloadAfterDeploy(): void {
  window.addEventListener('vite:preloadError', () => {
    // Offline, a reload would only replace the page with the browser's error.
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < RETRY_AFTER_MS) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // No storage means no way to stop a loop.
    }
    window.location.reload();
  });
}
