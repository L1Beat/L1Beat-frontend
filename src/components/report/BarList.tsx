import type { ReactNode } from 'react';

export interface BarListRow {
  key: string;
  label: ReactNode;
  /** Second line under the label, e.g. a ticker or a date. */
  sub?: ReactNode;
  value: number;
  /** Formatted value shown at the end of the row. */
  display: string;
  /** A muted bar, for reference rows such as "today". */
  muted?: boolean;
}

/**
 * Horizontal bars drawn with plain elements, so they render in the
 * pre-rendered HTML and need no chart library.
 */
export function BarList({ rows, max, loading = false }: { rows: BarListRow[]; max?: number; loading?: boolean }) {
  if (loading) {
    return (
      <div className="grid gap-2.5" aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[22px] rounded-sm bg-muted animate-pulse" style={{ width: `${90 - i * 14}%` }} />
        ))}
      </div>
    );
  }
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  return (
    <div className="grid gap-2.5">
      {rows.map((r) => {
        const pct = top > 0 ? Math.max(0, Math.min(100, (r.value / top) * 100)) : 0;
        return (
          <div key={r.key} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] items-center gap-3 text-[12px]">
            <div className="min-w-0 leading-tight">
              <div className="truncate text-foreground">{r.label}</div>
              {r.sub && <div className="truncate text-[11px] text-muted-foreground">{r.sub}</div>}
            </div>
            <div className="relative h-[22px]">
              <div
                className={`absolute inset-y-0 left-0 rounded-sm transition-[width] duration-500 ${
                  r.muted ? 'bg-muted-foreground/40' : 'bg-foreground'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="num text-right text-foreground whitespace-nowrap">{r.display}</div>
          </div>
        );
      })}
    </div>
  );
}
