// REVIEW COPY ONLY: legend, counts and a stepper through every marked change.
import { useEffect, useState } from 'react';

interface Stop {
  id: string;
  k: string;
  old: string;
  section: string;
}

const NAMES: Record<string, string> = { add: 'New', chg: 'Changed', del: 'Removed' };
const pieces = (id: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-rv="${id}"]`));

export function ReviewBar() {
  const [stops, setStops] = useState<Stop[]>([]);
  const [at, setAt] = useState(-1);
  const [off, setOff] = useState(false);

  useEffect(() => {
    const seen = new Map<string, Stop>();
    document.querySelectorAll<HTMLElement>('[data-rv]').forEach((e) => {
      const id = e.dataset.rv!;
      if (seen.has(id)) return;
      const s = e.closest('section[id]')?.id;
      const label = s ? document.querySelector(`nav [data-id="${s}"]`)?.lastChild?.textContent : e.closest('footer') ? 'Sources' : 'Header';
      seen.set(id, { id, k: e.dataset.k!, old: e.dataset.old ?? '', section: label ?? '' });
    });
    setStops([...seen.values()]);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('rv-off', off);
    return () => document.documentElement.classList.remove('rv-off');
  }, [off]);

  const go = (step: number) => {
    if (!stops.length) return;
    const next = at < 0 ? (step > 0 ? 0 : stops.length - 1) : (at + step + stops.length) % stops.length;
    const els = pieces(stops[next].id);
    // Open any closed panel the change sits in.
    for (let d = els[0]?.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    els[0]?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    document.querySelectorAll('.rv-on').forEach((e) => e.classList.remove('rv-on'));
    els.forEach((e) => e.classList.add('rv-on'));
    setOff(false);
    setAt(next);
  };

  const n = (k: string) => stops.filter((s) => s.k === k).length;
  const cur = stops[at];
  return (
    <aside className="rv-bar" aria-label="Review of the Quill update">
      <div className="rv-row">
        <span><i className="rv-key rv-key-add" />{n('add')} new</span>
        <span><i className="rv-key rv-key-chg" />{n('chg')} changed</span>
        <span><i className="rv-key rv-key-del" />{n('del')} removed</span>
        <span className="rv-steps">
          <button type="button" onClick={() => go(-1)}>Previous</button>
          <b>{at < 0 ? stops.length : `${at + 1} of ${stops.length}`}</b>
          <button type="button" onClick={() => go(1)}>Next</button>
        </span>
        <button type="button" onClick={() => setOff(!off)}>{off ? 'Show marks' : 'Hide marks'}</button>
      </div>
      {cur && !off && (
        <p className="rv-was" aria-live="polite">
          <b>{NAMES[cur.k]} · {cur.section}</b>
          {cur.old && <> Before: {cur.old}</>}
        </p>
      )}
    </aside>
  );
}
