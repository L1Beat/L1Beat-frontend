import { TEST_ROWS } from './data';

/** Test cover: placeholder bars, large in the lead slot and small as a row thumbnail. */
export default function Cover({ compact = false }: { compact?: boolean }) {
  const max = Math.max(...TEST_ROWS.map((r) => r.v[0]));
  if (compact) {
    return (
      <div className="w-32 h-20 shrink-0 rounded border border-border bg-card px-2.5 py-2 flex flex-col justify-center gap-[3px]">
        {TEST_ROWS.map((r) => (
          <div key={r.key} className="h-[5px] rounded-[1px] bg-foreground" style={{ width: `${(r.v[0] / max) * 100}%` }} />
        ))}
      </div>
    );
  }
  return (
    <div className="h-full min-h-[260px] p-6 flex flex-col justify-center gap-2">
      {TEST_ROWS.map((r) => (
        <div key={r.key} className="h-4 rounded-[2px] bg-foreground" style={{ width: `${(r.v[0] / max) * 100}%` }} />
      ))}
    </div>
  );
}
