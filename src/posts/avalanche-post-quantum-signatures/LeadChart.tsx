import { useState } from 'react';
import { SegmentedControl } from '../../components/instrument';
import { ChartPanel } from '../../components/report/Report';
import { HERO_ROWS, LEVELS, fmtGb } from './data';
import type { Level } from './data';

type Node = 'archive' | 'pruned';

const SCALE_MAX = 700;
const TICKS = [0, 175, 350, 525, 700];
const COLS = 'grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.5rem] sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_4.5rem]';

export function LeadChart() {
  const [level, setLevel] = useState<Level>('q2');
  const [node, setNode] = useState<Node>('archive');
  const i = LEVELS.findIndex((l) => l.key === level);
  const val = (r: (typeof HERO_ROWS)[number]) => (node === 'archive' ? r.v[i] : r.p[i]);
  const base = val(HERO_ROWS[0]);

  return (
    <ChartPanel
      title="C-Chain node growth per month at today's 4M gas/s target"
      sub="GB/month if every user switched to each scheme, from the simulator below (our arithmetic; activity levels from L1Beat data). Archive growth rises by at most about a third: instead, fewer transactions fit, as the percentages show. Pruned nodes keep little history, so their growth rises much more."
      controls={
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <SegmentedControl<Node>
            value={node}
            onChange={setNode}
            ariaLabel="Node type"
            options={[
              { value: 'archive', label: 'Archive node' },
              { value: 'pruned', label: 'Pruned node' },
            ]}
          />
          <SegmentedControl<Level>
            value={level}
            onChange={setLevel}
            ariaLabel="Activity level"
            options={LEVELS.map((l) => ({ value: l.key, label: l.label }))}
          />
          <span className="num text-[12px] text-muted-foreground">{LEVELS[i].detail}</span>
        </div>
      }
      source={
        <span>
          "Fit" is the share of that activity level's transactions the 4M gas/s target can serve; at the 6 July peak, even
          today's ECDSA traffic exceeded it. Raising the target lets everyone fit but grows the disk much more (
          <a href="#growth" className="underline underline-offset-2 hover:text-foreground">
            DB growth
          </a>
          ).
        </span>
      }
    >
      <div className={`grid ${COLS} items-end gap-3 mb-0.5 text-[10.5px] text-muted-foreground`}>
        <span aria-hidden="true" />
        <div className="num flex justify-between" aria-label="Archive growth scale, gigabytes per month">
          {TICKS.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <span className="text-right">GB/mo</span>
      </div>

      <div className="grid gap-1.5">
        {HERO_ROWS.map((r) => {
          const v = val(r);
          return (
            <div key={`${r.name}-${r.sub}`} className={`grid ${COLS} items-center gap-3 text-[12px]`}>
              <div className="leading-tight min-w-0">
                <span className="block truncate text-foreground">{r.name}</span>
                <span className="block text-[11px] text-muted-foreground sm:truncate">
                  {r.sub} · <span className="num">{r.fit[i]}% fit</span>
                </span>
              </div>
              <div className="relative self-stretch min-h-[18px]">
                {[25, 50, 75].map((position) => (
                  <div
                    key={position}
                    className="absolute inset-y-0 border-l border-border/70"
                    style={{ left: `${position}%` }}
                    aria-hidden="true"
                  />
                ))}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 h-[15px] left-0 rounded-[2px] transition-[width] duration-500 ${
                    r.ref ? 'bg-muted-foreground/60' : 'bg-foreground'
                  }`}
                  style={{ width: `${Math.max(0.4, (v / SCALE_MAX) * 100)}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="num text-right whitespace-nowrap leading-tight text-foreground">
                {fmtGb(v)}
                <span className="block text-[10.5px] text-muted-foreground">{r.ref ? 'baseline' : `+${fmtGb(v - base)} (${Math.round(((v - base) / base) * 100)}%)`}</span>
              </div>
            </div>
          );
        })}
      </div>
    </ChartPanel>
  );
}
