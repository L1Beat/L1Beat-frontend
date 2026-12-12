import { useState } from 'react';
import { SegmentedControl } from '../../components/instrument';
import { ChartPanel } from '../../components/report/Report';
import { CEILING_GB, GROWTH_ROWS, LEVELS, fmtGb } from './data';
import type { Level } from './data';

const HATCH = 'repeating-linear-gradient(135deg, var(--foreground) 0 5px, transparent 5px 8px)';

export function LeadChart() {
  const [level, setLevel] = useState<Level>('q2');
  const i = LEVELS.findIndex((l) => l.key === level);
  const max = Math.max(700, ...GROWTH_ROWS.map((r) => r.v[i])) * 1.04;
  const ceilLeft = (CEILING_GB / max) * 100;

  return (
    <ChartPanel
      title="Added C-Chain history per month at 100% post-quantum adoption"
      sub={
        <>
          GB/month of extra transaction bytes at measured activity levels (L1Beat data). Our arithmetic. Hatched bars would push the
          chain over its gas target, which it was already pinned at from April to September.
        </>
      }
      controls={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <SegmentedControl<Level>
            value={level}
            onChange={setLevel}
            ariaLabel="Activity level"
            options={LEVELS.map((l) => ({ value: l.key, label: l.label }))}
          />
          <span className="num text-[11px] text-muted-foreground">{LEVELS[i].detail}</span>
        </div>
      }
      source={
        <span className="inline-flex items-center gap-2">
          <i
            className="inline-block w-3.5 h-2.5 border border-dashed border-foreground/60 bg-foreground/10"
            aria-hidden="true"
          />
          Gas-target ceiling on transaction bytes: about 410 GB/month at the Helicon minimum charge, more while fees climb, whatever the scheme
        </span>
      }
    >
      <div className="grid gap-2.5">
        {GROWTH_ROWS.map((r) => {
          const v = r.v[i];
          const over = r.over?.includes(i) ?? false;
          return (
            <div
              key={`${r.name}-${r.sub}`}
              className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_4rem] items-center gap-3 text-[12px]"
            >
              <div className="leading-tight min-w-0">
                <div className="truncate text-foreground">{r.name}</div>
                <div className="truncate text-[11px] text-muted-foreground">{r.sub}</div>
              </div>
              <div className="relative self-stretch min-h-[22px]">
                {/* The ceiling band, drawn in every track so it reads as one column. */}
                <div
                  className="absolute -inset-y-[5px] right-0 bg-foreground/[0.07] border-x border-dashed border-foreground/40 transition-[left] duration-500"
                  style={{ left: `${ceilLeft}%` }}
                  aria-hidden="true"
                />
                <div
                  className={`absolute top-1/2 -translate-y-1/2 h-[22px] left-0 rounded-[2px] transition-[width] duration-500 ${
                    r.ref ? 'bg-muted-foreground/50' : over ? 'border border-foreground' : 'bg-foreground'
                  }`}
                  style={{ width: `${Math.max(0.4, (v / max) * 100)}%`, backgroundImage: over ? HATCH : undefined }}
                />
              </div>
              <div className="num text-right text-foreground whitespace-nowrap">
                {fmtGb(v)}
                {over ? '*' : ''}
              </div>
            </div>
          );
        })}
      </div>
    </ChartPanel>
  );
}
