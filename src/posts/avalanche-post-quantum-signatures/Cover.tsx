import { HERO_ROWS, fmtGb } from './data';

const Q2 = 1;

/** The post's cover in the /blog list: its lead chart at Q2 2026 load. */
export default function Cover({ compact = false }: { compact?: boolean }) {
  const max = 700;

  if (compact) {
    return (
      <div className="relative w-32 h-20 shrink-0 rounded border border-border bg-card px-2.5 py-2 flex flex-col justify-center gap-[3px] overflow-hidden">
        {HERO_ROWS.map((r) => (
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
        <span className="text-[12px] font-medium text-foreground">C-Chain archive growth per month</span>
        <span className="num text-[11px] text-muted-foreground">GB, Q2 2026 load, 4M gas/s</span>
      </div>
      <div className="relative flex-1 grid content-stretch gap-1 my-5 [--lw:8.5rem] sm:[--lw:10rem]">
        {HERO_ROWS.map((r) => {
          const v = r.v[Q2];
          return (
            <div
              key={`${r.name}-${r.sub}`}
              className="relative grid grid-cols-[var(--lw)_minmax(0,1fr)_auto] items-center gap-3"
            >
              <span className="num truncate text-[11px] text-muted-foreground">
                {r.name}
                {r.ref ? '' : `, ${r.sub.startsWith('smart') ? 'smart wallet' : r.sub.replace('key ', '')}`}
              </span>
              {/* The bar gets its own track, so its length never depends on the labels beside it. */}
              <div className="relative self-stretch flex items-center">
                <div
                  className={`h-3 sm:h-4 rounded-[2px] ${r.ref ? 'bg-muted-foreground/60' : 'bg-foreground'}`}
                  style={{ width: `${Math.max(0.6, (v / max) * 100)}%` }}
                />
              </div>
              <span className="num whitespace-nowrap text-right text-[11px] text-foreground">
                {fmtGb(v)}
                <span className="ml-1.5 text-[10.5px] text-muted-foreground">{r.fit[Q2]}% fit</span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="text-[11px] text-muted-foreground">
        Bigger signatures barely grow the disk at the gas target; fewer transactions fit instead.
      </div>
    </div>
  );
}
