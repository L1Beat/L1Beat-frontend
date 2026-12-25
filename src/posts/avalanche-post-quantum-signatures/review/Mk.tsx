// REVIEW COPY ONLY: marks what the Quill update added, changed or removed.
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Kind = 'add' | 'chg' | 'del';

export function Mk({
  id,
  k,
  old,
  svg,
  first,
  children,
}: {
  /** Pieces of one change share an id, so the stepper counts them once. */
  id: string;
  k: Kind;
  /** The text this replaced, shown on hover, focus or tap. */
  old?: string;
  /** Inside a diagram, where only SVG text is allowed. */
  svg?: boolean;
  /** The first piece of the change. */
  first?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLElement & SVGTSpanElement>(null);
  const [at, setAt] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const show = () => {
    if (!old || !ref.current) return;
    const r = ref.current.getClientRects()[0] ?? ref.current.getBoundingClientRect();
    const below = r.top < 260;
    setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - 368)), top: below ? r.bottom + 24 : r.top - 6, below });
  };
  const hide = () => setAt(null);
  const props = {
    ref,
    'data-rv': id,
    'data-k': k,
    'data-old': first ? old : undefined,
    className: `rv rv-${k}`,
    ...(old ? { tabIndex: 0, onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide, onClick: show } : {}),
  };
  const pop =
    at &&
    createPortal(
      <div className="rv-pop" role="tooltip" style={{ left: at.left, top: at.top, transform: at.below ? undefined : 'translateY(-100%)' }}>
        <b>{k === 'del' ? 'Removed' : 'Before'}</b>
        {old}
      </div>,
      document.body,
    );
  if (svg)
    return (
      <>
        <tspan {...props}>{children}</tspan>
        {pop}
      </>
    );
  return (
    <mark {...props}>
      {k === 'add' && first && <span className="rv-tag">NEW</span>}
      {k === 'del' ? '✕ removed' : children}
      {pop}
    </mark>
  );
}
