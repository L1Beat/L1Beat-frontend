import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

const MAX_W = 288;
const GAP = 6;
const EDGE = 8;

/** Whether any of the term is still visible: in the viewport and not clipped
 * away by a scrolling ancestor such as a wide table. */
function inView(el: HTMLElement, r: DOMRect) {
  let top = 0;
  let left = 0;
  let bottom = window.innerHeight;
  let right = window.innerWidth;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) {
      const c = p.getBoundingClientRect();
      top = Math.max(top, c.top);
      left = Math.max(left, c.left);
      bottom = Math.min(bottom, c.bottom);
      right = Math.min(right, c.right);
    }
  }
  return r.bottom > top && r.top < bottom && r.right > left && r.left < right;
}

/**
 * A glossary term: dotted underline, with its definition on hover, focus or
 * tap. Escape or a tap elsewhere closes it; scrolling moves it with the term.
 * The definition is always linked through a hidden copy, so screen readers
 * get it when focus lands, before the visible tooltip opens.
 */
export function Term({ tip, children }: { tip: string; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  // open: hovered, focused or tapped. away: the term is scrolled or clipped
  // out of view, so the tooltip hides but comes back when the term does.
  const [open, setOpen] = useState(false);
  const [away, setAway] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  const place = useCallback(() => {
    const el = ref.current;
    const t = tipRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!inView(el, r)) {
      setAway(true);
      return;
    }
    setAway(false);
    // While away the tooltip is not rendered; it is placed on the next pass.
    if (!t) return;
    const w = Math.min(MAX_W, window.innerWidth - EDGE * 2);
    const h = t.offsetHeight;
    const left = Math.max(EDGE, Math.min(r.left, window.innerWidth - w - EDGE));
    // Below the term unless that would run off the bottom of the screen.
    const below = r.bottom + GAP;
    const top = below + h > window.innerHeight - EDGE && r.top - GAP - h > EDGE ? r.top - GAP - h : below;
    setPos({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
    else setAway(false);
  }, [open, away, place]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    // Follow the term rather than close: focusing or tapping a term can
    // scroll it into view, and a phone tap can resize the visual viewport.
    // Listening stays on while away, so the tooltip returns with the term.
    const onMove = () => place();
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('scroll', onMove, { passive: true, capture: true });
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onMove, { capture: true });
      window.removeEventListener('resize', onMove);
    };
  }, [open, place]);

  return (
    <span
      ref={ref}
      tabIndex={0}
      aria-describedby={id}
      className="cursor-help underline decoration-dotted decoration-muted-foreground underline-offset-[3px] focus:outline-none focus-visible:rounded-[2px] focus-visible:ring-1 focus-visible:ring-foreground/40"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        // Keep it open while the term still has keyboard focus.
        if (document.activeElement !== ref.current) setOpen(false);
      }}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen(true)}
    >
      {children}
      <span id={id} hidden>
        {tip}
      </span>
      {open &&
        !away &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            aria-hidden="true"
            className="pointer-events-none fixed z-50 rounded border border-border bg-card px-2.5 py-1.5 text-[12px] leading-snug text-foreground shadow-md"
            style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: 'max-content', maxWidth: Math.min(MAX_W, window.innerWidth - EDGE * 2) }}
          >
            {tip}
          </div>,
          document.body,
        )}
    </span>
  );
}
