// TEMPORARY review-draft bar. Remove this file, its use in Post.tsx and the
// "Review draft" block in index.css once the highlighted text is approved;
// in Sections.tsx, unwrap the .review-new blocks and <mark className="review-mark">,
// and drop the data-review-fix attributes.
import { useState } from 'react';

const CHANGES = [
  { id: 'review-1', label: 'Findings' },
  { id: 'review-2', label: 'Set Code' },
  { id: 'review-3', label: 'Wallets' },
  { id: 'review-4', label: 'Migration takeaway' },
  { id: 'review-5', label: 'Attack surface' },
  { id: 'direction', label: 'vs Ethereum' },
  { id: 'roadmap', label: 'Roadmap' },
];

// Audit fixes 1 and 2 sit inside the NEW vs Ethereum block: visit them last.
const LAST = new Set(['1', '2']);

function fixTargets(): HTMLElement[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>('[data-review-fix]'));
  const byPage = (a: HTMLElement, b: HTMLElement) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  const main = all.filter((e) => !LAST.has(e.dataset.reviewFix ?? '')).sort(byPage);
  const last = all.filter((e) => LAST.has(e.dataset.reviewFix ?? '')).sort(byPage);
  return [...main, ...last];
}

export function ReviewBar() {
  const [pos, setPos] = useState(0);
  const [total, setTotal] = useState(7);

  const nextFix = () => {
    const targets = fixTargets();
    if (!targets.length) return;
    const i = pos % targets.length;
    const el = targets[i];
    // Open any closed panel the fix sits in, then bring it into view.
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    el.scrollIntoView({ block: 'center' });
    el.classList.remove('review-flash');
    void el.offsetWidth;
    el.classList.add('review-flash');
    window.setTimeout(() => el.classList.remove('review-flash'), 1600);
    setTotal(targets.length);
    setPos(i + 1);
  };

  return (
    <div className="review-bar" role="note">
      <span>Review draft. Highlighted text is new or changed since the published version.</span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {CHANGES.map((c, i) => (
          <a key={c.id} href={`#${c.id}`}>
            {i + 1}. {c.label}
          </a>
        ))}
        <button type="button" onClick={nextFix} title="Step through the audit fixes">
          {CHANGES.length + 1}. Fixes {pos ? `${pos}/${total}` : `(${total})`}
        </button>
      </span>
    </div>
  );
}
