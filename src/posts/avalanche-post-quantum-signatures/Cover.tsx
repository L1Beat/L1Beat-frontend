import { CEILING_GB, GROWTH_ROWS, fmtGb } from './data';

const Q2 = 1;

/** The post's cover in the /blog list: its lead chart at Q2 2026 load. */
export default function Cover({ compact = false }: { compact?: boolean }) {
  const max = 700 * 1.12;
  const ceil = (CEILING_GB / max) * 100;

  if (compact) {
    return (
      <div className="relative w-32 h-20 shrink-0 rounded border border-border bg-card px-2.5 py-2 flex flex-col justify-center gap-[3px] overflow-hidden">
        <div
          className="absolute inset-y-1 right-2.5 border-x border-dashed border-foreground/30 bg-foreground/[0.06]"
          style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${ceil / 100})` }}
          aria-hidden="true"
        />
        {GROWTH_ROWS.map((r) => (
          <div
            key={`${r.name}-${r.sub}`}
            className={`relative h-[5px] rounded-[1px] ${r.ref ? 'bg-muted-foreground/60' : 'bg-foreground'}`}
            style={{ width: `${Math.max(2, (r.v[Q2] / max) * 100)}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="h-full min-h-[300px] p-5 sm:p-7 flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12px] font-medium text-foreground">Added C-Chain history per month</span>
        <span className="num text-[11px] text-muted-foreground">GB, Q2 2026 load</span>
      </div>
      <div className="relative flex-1 grid content-stretch gap-1 my-5 [--lw:8.5rem] sm:[--lw:10rem]">
        <div
          className="absolute inset-y-0 right-0 border-x border-dashed border-foreground/30 bg-foreground/[0.06]"
          style={{ left: `calc(var(--lw) + 0.75rem + (100% - var(--lw) - 0.75rem) * ${ceil / 100})` }}
          aria-hidden="true"
        />
        {GROWTH_ROWS.map((r) => {
          const v = r.v[Q2];
          return (
            <div
              key={`${r.name}-${r.sub}`}
              className="relative grid grid-cols-[var(--lw)_minmax(0,1fr)] items-center gap-3"
            >
              <span className="num truncate text-[11px] text-muted-foreground">
                {r.name}
                {r.ref ? '' : `, ${r.sub.replace('key ', '')}`}
              </span>
              <div className="relative self-stretch flex items-center">
                <div
                  className={`relative h-3 sm:h-4 rounded-[2px] ${r.ref ? 'bg-muted-foreground/60' : 'bg-foreground'}`}
                  style={{ width: `${Math.max(0.6, (v / max) * 100)}%` }}
                />
                <span className="num relative ml-2 text-[11px] text-foreground">{fmtGb(v)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] text-muted-foreground flex items-center gap-2">
        <i className="inline-block w-3.5 h-2.5 border border-dashed border-foreground/40 bg-foreground/[0.06]" aria-hidden="true" />
        Gas-target ceiling: growth past it would price transactions out
      </div>
    </div>
  );
}
