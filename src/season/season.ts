import { useSyncExternalStore } from 'react';

/**
 * The holiday theme's only switch. It shows from the start of `from` to the end
 * of `until` (the visitor's own dates) and then stops by itself. To bring it
 * back next December, change these two dates. To remove it for good, delete
 * src/season and the tags imported from it (TopNav, Footer,
 * NetworkTopologyGraph).
 */
const SEASON = { from: '2026-12-01', until: '2027-01-06' };

/** 'none' is out of season; 'off' is in season but turned off by the visitor. */
type HolidayTheme = 'none' | 'on' | 'off';

const STORAGE_KEY = 'holidayTheme';
const listeners = new Set<() => void>();
let current: HolidayTheme | undefined;

function read(): HolidayTheme {
  const now = Date.now();
  if (now < Date.parse(`${SEASON.from}T00:00:00`) || now > Date.parse(`${SEASON.until}T23:59:59`)) return 'none';
  try {
    return localStorage.getItem(STORAGE_KEY) === 'off' ? 'off' : 'on';
  } catch {
    return 'on'; // storage blocked
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Pre-rendered HTML never contains the theme: hydration sees 'none', matching
 * the server, and the visitor's own value follows right after. Call this only
 * in small leaf components. An update in Layout would reach page chunks that
 * are still hydrating and make React render them again.
 */
export function useHolidayTheme(): HolidayTheme {
  return useSyncExternalStore(subscribe, () => (current ??= read()), () => 'none');
}

export function toggleHolidayTheme() {
  current = current === 'on' ? 'off' : 'on';
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    /* storage blocked: the choice lasts until the page is reloaded */
  }
  listeners.forEach((listener) => listener());
}
