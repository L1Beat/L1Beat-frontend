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

// Order: the first audit's fixes 3-7, then its fixes 1 and 2 (inside the NEW
// vs Ethereum block), then the second review's fixes (8 and up); each group in
// page order.
// Later single additions (16 and up) follow in number order.
const group = (n: number) => (n >= 16 ? n : n >= 8 ? 2 : n <= 2 ? 1 : 0);

function fixTargets(): HTMLElement[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>('[data-review-fix]'));
  const byPage = (a: HTMLElement, b: HTMLElement) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  const num = (e: HTMLElement) => Number(e.dataset.reviewFix);
  const groups = [...new Set(all.map((e) => group(num(e))))].sort((a, b) => a - b);
  return groups.flatMap((g) => all.filter((e) => group(num(e)) === g).sort(byPage));
}

export function ReviewBar() {
  const [pos, setPos] = useState(0);
  const [total, setTotal] = useState(16);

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
