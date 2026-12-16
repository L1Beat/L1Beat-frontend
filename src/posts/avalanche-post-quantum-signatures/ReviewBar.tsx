// TEMPORARY review-draft bar. Remove this file, its use in Post.tsx and the
// "Review draft" block in index.css once the highlighted text is approved;
// in Sections.tsx, unwrap the .review-new blocks and <mark className="review-mark">.
const CHANGES = [
  { id: 'review-1', label: 'Findings' },
  { id: 'review-2', label: 'Set Code' },
  { id: 'review-3', label: 'Wallets' },
  { id: 'review-4', label: 'Migration takeaway' },
  { id: 'review-5', label: 'Attack surface' },
  { id: 'direction', label: 'vs Ethereum' },
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'review-fix', label: 'Fixes' },
];

export function ReviewBar() {
  return (
    <div className="review-bar" role="note">
      <span>Review draft. Highlighted text is new or changed since the published version.</span>
      <span className="flex flex-wrap gap-x-3 gap-y-1">
        {CHANGES.map((c, i) => (
          <a key={c.id} href={`#${c.id}`}>
            {i + 1}. {c.label}
          </a>
        ))}
      </span>
    </div>
  );
}
