import { useState } from 'react';
import { SegmentedControl } from '../../components/instrument';
import { ChartPanel } from '../../components/report/Report';
import { GROWTH_ROWS, LEVELS, fmtGb } from './data';
import type { Level } from './data';

// Hatching in the text colour: neutral, since red is kept for the logo and for falls.
const HATCH = 'repeating-linear-gradient(135deg, currentColor 0 5px, transparent 5px 8px)';
const SCALE_MAX = 1000;
const TICKS = [0, 250, 500, 750, 1000];

export function LeadChart() {
  const [level, setLevel] = useState<Level>('q2');
  const i = LEVELS.findIndex((l) => l.key === level);

  return (
    <ChartPanel
      title="Modeled extra C-Chain history per month"
      sub="Estimated transaction-history bytes at 100% post-quantum adoption, before any transactions are priced out."
      controls={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <SegmentedControl<Level>
            value={level}
            onChange={setLevel}
            ariaLabel="Activity level"
            options={LEVELS.map((l) => ({ value: l.key, label: l.label }))}
          />
          <span className="num text-[12px] text-muted-foreground">{LEVELS[i].detail}</span>
        </div>
      }
      source={<span>Source: L1Beat activity data; byte estimates are our arithmetic.</span>}
    >
      <div
        role="note"
        className={`mb-3 border-l-2 px-3 py-1.5 text-[11.5px] leading-relaxed ${
          level === 'today'
            ? 'border-border bg-muted/30 text-muted-foreground'
            : 'border-foreground/60 bg-muted/40 text-foreground'
        }`}
      >
        {level === 'today' ? (
          'At today’s average load, the model has gas-target headroom for this extra traffic.'
        ) : (
          <>At {LEVELS[i].detail}, the C-Chain was already at its ~4M gas/s target. Hatched PQ bars would mean higher fees and some transactions priced out, rather than all modeled bytes being added.</>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] sm:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_3.5rem] items-end gap-3 mb-0.5 text-[10.5px] text-muted-foreground">
        <span aria-hidden="true" />
        <div className="num flex justify-between" aria-label="Extra history scale, gigabytes per month">
          {TICKS.map((tick) => <span key={tick}>{tick === 1000 ? '1,000' : tick}</span>)}
        </div>
        <span className="text-right">GB/mo</span>
      </div>

      <div className="grid gap-1.5">
        {GROWTH_ROWS.map((r) => {
          const v = r.v[i];
          const over = r.over?.includes(i) ?? false;
          return (
            <div
              key={`${r.name}-${r.sub}`}
              className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] sm:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-[12px]"
            >
              <div className="leading-tight min-w-0">
                <span className="block sm:inline truncate text-foreground">{r.name}</span>{' '}
                <span className="block sm:inline truncate text-[11px] sm:text-[12px] text-muted-foreground">{r.sub}</span>
              </div>
              <div className="relative self-stretch min-h-[18px]">
                {[25, 50, 75].map((position) => (
                  <div
                    key={position}
                    className="absolute -inset-y-[3px] border-l border-border/70"
                    style={{ left: `${position}%` }}
                    aria-hidden="true"
                  />
                ))}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 h-[15px] left-0 rounded-[2px] transition-[width] duration-500 ${
                    r.ref ? 'bg-muted-foreground/60' : over ? 'border border-foreground text-foreground' : 'bg-foreground'
                  }`}
                  style={{
                    width: `${Math.max(0.4, (v / SCALE_MAX) * 100)}%`,
                    backgroundImage: over ? HATCH : undefined,
                  }}
                  aria-hidden="true"
                />
              </div>
              <div className={`num text-right whitespace-nowrap ${over ? 'text-foreground font-semibold' : 'text-foreground'}`}>
                {fmtGb(v)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <i className="inline-block h-3 w-5 rounded-[2px] border border-muted-foreground/60 bg-muted-foreground/60" aria-hidden="true" />
          ECDSA baseline
        </span>
        <span className="inline-flex items-center gap-2">
          <i className="inline-block h-3 w-5 rounded-[2px] border border-foreground text-foreground" style={{ backgroundImage: HATCH }} aria-hidden="true" />
          PQ estimate; hatching means the gas target binds
        </span>
      </div>
    </ChartPanel>
  );
}
