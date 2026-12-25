import { Mk } from './review/Mk';
import { useEffect, useMemo, useRef, useState, Fragment } from 'react';
import type { ReactNode } from 'react';
import { SegmentedControl } from '../../components/instrument';
import { DEFAULT_ASSUMPTIONS, HORIZON, PRESETS, SCHEMES, defaultInputs, fmtG, runModel } from './model';
import type { Inputs, KeyPlacement, Month, SchemeKey } from './model';

type PresetKey = '0' | '1' | '2' | 'custom';

export function Simulator() {
  const [inputs, setInputs] = useState<Inputs>(() => defaultInputs());
  const [preset, setPreset] = useState<PresetKey>('1');
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setInputs((p) => ({ ...p, [k]: v }));

  const applyPreset = (key: PresetKey) => {
    if (key === 'custom') return;
    const p = PRESETS[+key];
    setPreset(key);
    setInputs((prev) => ({
      ...prev,
      tx: p.tx,
      gpt: p.gpt,
      b0: p.b0,
      rc: p.rc,
      senders: p.snd,
    }));
  };

  const resetAssumptions = () => {
    const p = PRESETS[preset === 'custom' ? 1 : +preset];
    setInputs((prev) => ({
      ...prev,
      ...DEFAULT_ASSUMPTIONS,
      b0: p.b0,
      rc: p.rc,
      senders: p.snd,
    }));
  };

  const r = useMemo(() => runModel(inputs), [inputs]);
  // Figures are read at the month adoption is reached (month 1 when at once).
  const sm = r.sm;
  const B = r.band;
  const es = r.pq.months[sm - 1];
  const bs = r.base.months[sm - 1];
  const over = es.share < 0.999;
  const perM = (m: Month) => (m.share > 0 ? 2.628 * r.demand * m.share : 0);
  const pa = perM(es);
  const pb = perM(bs);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] gap-6 lg:gap-8">
      <form
        className="flex flex-col gap-3 rounded-md border border-border bg-card p-4 self-start min-w-0"
        onSubmit={(e) => e.preventDefault()}
      >
        <SegmentedControl<PresetKey>
          value={preset}
          onChange={applyPreset}
          ariaLabel="Activity preset"
          options={[
            { value: '0', label: 'Today' },
            { value: '1', label: 'Q2 2026' },
            { value: '2', label: 'Peak day' },
          ]}
        />
        <Range
          label="Demand"
          value={inputs.tx}
          min={0.1}
          max={8}
          step={0.01}
          show={`${inputs.tx.toFixed(2)}M tx/day`}
          onChange={(v) => {
            setPreset('custom');
            set('tx', v);
          }}
        />
        <Range
          label="Gas per tx, before PQ"
          value={inputs.gpt}
          min={21}
          max={500}
          step={1}
          show={`${Math.round(inputs.gpt)}k`}
          onChange={(v) => {
            setPreset('custom');
            set('gpt', v);
          }}
        />
        <Select
          label="Signature scheme"
          value={inputs.scheme}
          onChange={(v) => set('scheme', v as SchemeKey)}
          options={(Object.keys(SCHEMES) as SchemeKey[]).map((k) => ({
            value: k,
            label: SCHEMES[k].name,
          }))}
        />
        <Select
          label="Public key"
          value={inputs.placement}
          onChange={(v) => set('placement', v as KeyPlacement)}
          options={[
            { value: 'tx', label: 'Sent in every tx' },
            { value: 'st', label: 'Registered once in state (PR #329 style)' },
            {
              value: 'sw',
              label: 'Registered, Quill-style smart wallet (measured gas, ML-DSA-44 only)',
            },
          ]}
        />
        <p className="text-[11px] leading-snug text-muted-foreground">
          Third option in this list: Registered, <Mk id="sim" k="chg" old="x/mldsaevm" first>Quill-style</Mk> smart wallet
        </p>
        <Range label="PQ adoption" value={inputs.adoption} min={0} max={100} step={5} show={`${inputs.adoption}%`} onChange={(v) => set('adoption', v)} />
        <Range
          label="Reached after"
          value={inputs.rampMonths}
          min={0}
          max={36}
          step={1}
          show={inputs.rampMonths === 0 ? 'at once' : `${inputs.rampMonths} months`}
          onChange={(v) => set('rampMonths', v)}
        />
        <Range label="Gas target" value={inputs.target} min={2} max={20} step={0.5} show={`${inputs.target}M gas/s`} onChange={(v) => set('target', v)} />
        <label className="flex items-center gap-2.5 text-[12px] text-foreground min-h-[32px]">
          <input
            type="checkbox"
            checked={inputs.certs}
            onChange={(e) => set('certs', e.target.checked)}
            className="w-4 h-4"
            style={{ accentColor: 'var(--foreground)' }}
          />
          PQ staking certificates sign every block
        </label>
        <details className="border-t border-border pt-2 group">
          <summary className="cursor-pointer text-[12px] font-medium text-foreground py-1.5">Assumptions</summary>
          <div className="grid gap-2 pt-2">
            <NumberField label="Archive size at start, TB" value={inputs.archiveTb} step={0.5} onChange={(v) => set('archiveTb', v)} />
            <NumberField label="Pruned size at start, TB" value={inputs.prunedTb} step={0.1} onChange={(v) => set('prunedTb', v)} />
            <NumberField label="Mean tx size before PQ, bytes" value={inputs.b0} step={10} onChange={(v) => set('b0', v)} />
            <NumberField label="Receipts per tx, bytes" value={inputs.rc} step={10} onChange={(v) => set('rc', v)} />
            <NumberField label="Active senders who would register keys, M" value={inputs.senders} step={0.1} onChange={(v) => set('senders', v)} />
            <NumberField label="Archive state-history growth at 4M gas/s, GB/mo per M gas/s" value={inputs.trieGbPerMgas} step={1} onChange={(v) => set('trieGbPerMgas', v)} />
            <NumberField label="Pruned state growth at 4M gas/s, GB/mo per M gas/s" value={inputs.prunedGbPerMgas} step={1} onChange={(v) => set('prunedGbPerMgas', v)} />
            <NumberField label="Block headers, GB/mo" value={inputs.headersGb} step={0.5} onChange={(v) => set('headersGb', v)} />
            <NumberField label="Storage overhead per registered key, ×" value={inputs.keyOverhead} step={0.1} onChange={(v) => set('keyOverhead', v)} />
            <NumberField label="How growth scales with activity (elasticity)" value={inputs.trieElasticity} step={0.05} min={0.1} onChange={(v) => set('trieElasticity', v)} />
            <button
              type="button"
              onClick={resetAssumptions}
              className="mt-1 h-8 rounded border border-border text-[12px] font-medium text-foreground hover:bg-accent"
            >
              Reset assumptions
            </button>
          </div>
        </details>
      </form>

      <div className="min-w-0">
        <dl className="grid grid-cols-2 xl:grid-cols-4 gap-x-5 gap-y-4 mb-6">
          <Kpi value={fmtG(es.ga)} label={`GB/month archive growth (range ${fmtG(B.ga[0])}–${fmtG(B.ga[1])}; ${fmtG(bs.ga)} without PQ)`} />
          <Kpi value={fmtG(es.gp)} label={`GB/month pruned growth (range ${fmtG(B.gp[0])}–${fmtG(B.gp[1])}; ${fmtG(bs.gp)} without PQ)`} />
          <Kpi value={`${Math.round(es.share * 100)}%`} label={`of demand served at ${inputs.target}M gas/s (${Math.round(bs.share * 100)}% without PQ)`} />
          <Kpi
            value={`${fT(B.archive[0][HORIZON])}–${fT(B.archive[1][HORIZON])} / ${fT(B.pruned[0][HORIZON])}–${fT(B.pruned[1][HORIZON])}`}
            label={`TB after 3 years, archive / pruned (central ${r.pq.archive[HORIZON].toFixed(1)} / ${r.pq.pruned[HORIZON].toFixed(1)}; without PQ ${r.base.archive[HORIZON].toFixed(1)} / ${r.base.pruned[HORIZON].toFixed(1)}). A range, because the growth curve is fitted to two data points.`}
          />
        </dl>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          <SizeChart title="Archive node size, TB" pq={r.pq.archive} base={r.base.archive} band={B.archive} />
          <SizeChart title="Pruned (state-synced) node size, TB" pq={r.pq.pruned} base={r.base.pruned} band={B.pruned} />
        </div>
        <ChartLegend />

        <h3 className="text-[13px] font-semibold text-foreground mt-6 mb-2">Monthly growth once adoption is reached, GB/month</h3>
        <MixBars
          rows={[
            ['Archive, PQ', es, 'trie'],
            ['Archive, classical', bs, 'trie'],
            ['Pruned, PQ', es, 'pst'],
            ['Pruned, classical', bs, 'pst'],
          ]}
        />
      </div>

        <div className="lg:col-span-2 grid grid-cols-1 content-start gap-y-6 border-t border-border pt-5">
          <div>
            <h3 className="!mt-0 text-[13px] font-semibold text-foreground mb-2">Reading this result</h3>
          <p className="report-note !my-0 max-w-[120ch]">
            Projection, not a forecast. {r.scheme.name}, {inputs.adoption}% adoption
            {inputs.placement === 'sw' && !r.fallback ? ', measured smart-wallet costs (wallet logic excluded)' : ''}
            {r.fallback ? '; no smart-wallet measurement for this scheme, so the registered-key model is used' : ''}. Demand {r.demand.toFixed(1)} tx/s; gas
            used {es.gas.toFixed(2)}M of {inputs.target}M gas/s target.
            {over
              ? ` The target binds: ${Math.round((1 - es.share) * 100)}% of demand is priced out, which caps block bytes and lowers state-history growth.`
              : ' The target does not bind at this load.'}
            {pa && pb
              ? ` Per million served transactions: archive ${(es.ga / pa).toFixed(1)} GB (${(bs.ga / pb).toFixed(1)} without PQ), pruned ${(es.gp / pa).toFixed(1)} GB (${(bs.gp / pb).toFixed(1)}).`
              : ''}
            {inputs.rampMonths > 0 ? ` Figures shown at month ${sm}, when adoption is reached.` : ''}
          </p>
          </div>

          <div>
            <h3 className="!mt-0 text-[13px] font-semibold text-foreground">What moves this result most</h3>
            <p className="mt-0.5 mb-3 text-[12px] text-muted-foreground">Each bar moves one input across its range, others held fixed.</p>
            <SwingChart swings={r.swings.filter((x) => Math.abs(x.hi - x.lo) >= 0.5).slice(0, 5)} base={(k) => es[k]} />
          </div>
        </div>
    </div>
  );
}


// TB values: whole numbers from 10 up, one decimal below.
const fT = (v: number) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1));

function Field({ label, show, children }: { label: string; show?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="flex justify-between gap-2 text-[12px] font-medium text-foreground">
        {label}
        {show && <output className="num font-normal text-muted-foreground whitespace-nowrap">{show}</output>}
      </span>
      {children}
    </label>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  show,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  show: string;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={label} show={show}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-6"
        style={{ accentColor: 'var(--foreground)' }}
      />
    </Field>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full min-w-0 rounded border border-border bg-background px-2 text-[13px] text-foreground"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function NumberField({ label, value, step, min, onChange }: { label: string; value: number; step: number; min?: number; onChange: (v: number) => void }) {
  // Keep what is being typed ("0.", "") until it is a usable number, so a
  // minimum never rewrites a value mid-entry. A new value from outside (a
  // preset or reset) replaces the draft.
  const [draft, setDraft] = useState<{ text: string; forValue: number } | null>(null);
  const text = draft && draft.forValue === value ? draft.text : String(value);
  const ok = (v: number) => Number.isFinite(v) && (min == null || v >= min);
  return (
    <Field label={label}>
      <input
        type="number"
        value={text}
        step={step}
        min={min}
        onChange={(e) => {
          // Mid-entry text such as "0." reads as "" with badInput set; leave
          // the field alone until it parses.
          if (e.target.validity.badInput) return;
          const v = parseFloat(e.target.value);
          if (ok(v)) {
            setDraft({ text: e.target.value, forValue: v });
            onChange(v);
          } else {
            setDraft({ text: e.target.value, forValue: value });
          }
        }}
        onBlur={() => setDraft(null)}
        className="num h-9 rounded border border-border bg-background px-2 text-[13px] text-foreground"
      />
    </Field>
  );
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-t border-foreground/80 pt-2 min-w-0">
      {/* Long values such as two ranges wrap after the slash, never inside a number. */}
      <dd className="num text-[22px] sm:text-[26px] leading-tight text-foreground">
        {value.split(' / ').map((part, i) => (
          <Fragment key={i}>
            {i > 0 ? ' / ' : ''}
            <span className="whitespace-nowrap">{part}</span>
          </Fragment>
        ))}
      </dd>
      <dt className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">{label}</dt>
    </div>
  );
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const STEPS = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50];

/** Size over 36 months: solid with post-quantum adoption, dashed without. */
function SizeChart({ title, pq, base, band }: { title: string; pq: number[]; base: number[]; band: number[][] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 200;
  const l = 40;
  const rgt = 10;
  const t = 10;
  const b = 24;
  const all = [...pq, ...base, ...band[0], ...band[1]];
  const mx = Math.max(...all);
  const mn = Math.min(...all);
  const span = mx - mn || 1;
  const step = STEPS.find((s) => span / s <= 4) ?? 100;
  const y0 = Math.floor(mn / step) * step;
  const y1 = Math.ceil(mx / step) * step || step;
  const X = (i: number) => l + ((W - l - rgt) * i) / HORIZON;
  const Y = (v: number) => t + (H - t - b) * (1 - (v - y0) / (y1 - y0 || 1));
  const path = (v: number[]) => v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
  const ticks: number[] = [];
  for (let v = y0; v <= y1 + 1e-9; v += step) ticks.push(v);
  const xs = W < 420 ? [0, 12, 24, 36] : [0, 6, 12, 18, 24, 30, 36];

  return (
    <figure className="min-w-0">
      <figcaption className="text-[12px] font-medium text-foreground mb-1">{title}</figcaption>
      <div ref={ref} className="h-[200px]">
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label={title} className="block">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={l} x2={W - rgt} y1={Y(v)} y2={Y(v)} stroke="var(--border)" />
                <text x={l - 6} y={Y(v) + 4} textAnchor="end" className="num" fontSize={11} fill="var(--muted-foreground)">
                  {+v.toFixed(2)}
                </text>
              </g>
            ))}
            {xs.map((m) => (
              <text key={m} x={X(m)} y={H - 6} textAnchor="middle" className="num" fontSize={11} fill="var(--muted-foreground)">
                {m === 0 ? 'now' : `${m}m`}
              </text>
            ))}
            <path
              d={`${path(band[1])}${band[0]
                .map((y, i) => `L${X(i).toFixed(1)} ${Y(y).toFixed(1)}`)
                .reverse()
                .join('')}Z`}
              fill="var(--foreground)"
              fillOpacity={0.12}
              stroke="none"
            />
            <path d={path(base)} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="5 4" />
            <path d={path(pq)} fill="none" stroke="var(--foreground)" strokeWidth={2.5} />
            <circle cx={X(HORIZON)} cy={Y(pq[HORIZON])} r={3.5} fill="var(--foreground)" />
          </svg>
        )}
      </div>
    </figure>
  );
}

function ChartLegend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <i className="inline-block w-5 h-[2.5px] bg-foreground" aria-hidden="true" />
        With post-quantum adoption
      </span>
      <span className="inline-flex items-center gap-2">
        <i className="inline-block w-5 border-t-[1.5px] border-dashed border-muted-foreground" aria-hidden="true" />
        Same node, no adoption
      </span>
      <span className="inline-flex items-center gap-2">
        <i className="inline-block w-5 h-2.5 bg-foreground/[0.12]" aria-hidden="true" />
        Uncertainty band (calibration ranges)
      </span>
    </div>
  );
}

const MIX = [
  {
    key: 'body',
    label: 'Blocks and receipts (txs, signatures, logs, headers)',
    className: 'bg-foreground',
  },
  {
    key: 'state',
    label: 'State history (archive) or state (pruned)',
    className: 'bg-muted-foreground/50',
  },
  { key: 'keys', label: 'Registered PQ keys', className: 'bg-yellow-500/80' },
] as const;

/**
 * One input at a time, from the low to the high end of its range: how far
 * monthly growth moves from the value shown above (the centre line).
 */
type SwingRow = { name: string; k: 'ga' | 'gp'; lo: number; hi: number; range: string };

const SWING_GROUPS: { k: 'ga' | 'gp'; title: string }[] = [
  { k: 'ga', title: 'Archive node growth' },
  { k: 'gp', title: 'Pruned node growth' },
];

// Rows move different outputs (archive or pruned growth), so each output gets
// its own group, centre line and scale. Order inside a group stays biggest
// swing first.
function SwingChart({ swings, base }: { swings: SwingRow[]; base: (k: 'ga' | 'gp') => number }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-x-10 text-[12px]">
      {SWING_GROUPS.map(({ k, title }) => {
        const rows = swings.filter((x) => x.k === k);
        return rows.length ? <SwingGroup key={k} title={title} rows={rows} shown={base(k)} /> : null;
      })}
    </div>
  );
}

function SwingGroup({ title, rows, shown }: { title: string; rows: SwingRow[]; shown: number }) {
  const dev = (v: number) => (shown > 0 ? (v - shown) / shown : 0);
  const worst = Math.max(0.1, ...rows.flatMap((x) => [Math.abs(dev(x.lo)), Math.abs(dev(x.hi))]));
  const scale = Math.ceil(worst * 10) / 10;
  const at = (v: number) => `${(50 + (dev(v) / scale) * 50).toFixed(2)}%`;
  const cols = 'grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.5rem] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_4.5rem] gap-3';
  return (
    <div>
      <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">{title}</div>
      <div className="grid gap-2.5">
        {rows.map((x) => {
          const lo = Math.min(x.lo, x.hi);
          const hi = Math.max(x.lo, x.hi);
          return (
            <div key={x.name} className={`${cols} items-center`}>
              <div className="min-w-0 leading-snug">
                <div className="text-foreground text-pretty">{x.name}</div>
                <div className="num text-[10.5px] text-muted-foreground">{x.range}</div>
              </div>
              <div className="relative h-[14px] bg-muted rounded-[2px]">
                <i className="absolute inset-y-0 bg-foreground/70 rounded-[2px]" style={{ left: at(lo), width: `calc(${at(hi)} - ${at(lo)})` }} />
                <i className="absolute -inset-y-1 left-1/2 w-px bg-foreground" aria-hidden="true" />
              </div>
              <div className="num text-right text-foreground whitespace-nowrap">
                {fmtG(lo)}–{fmtG(hi)}
              </div>
            </div>
          );
        })}
      </div>
      <div className={`mt-1.5 ${cols} text-[10.5px] text-muted-foreground`}>
        <span />
        <span className="num">
          <span className="flex justify-between">
            <span>−{Math.round(scale * 100)}%</span>
            <span>+{Math.round(scale * 100)}%</span>
          </span>
          <span className="block text-center whitespace-nowrap text-foreground">shown: {fmtG(shown)} GB/month</span>
        </span>
        <span className="text-right">GB/month</span>
      </div>
    </div>
  );
}

function MixBars({ rows }: { rows: [string, Month, 'trie' | 'pst'][] }) {
  const total = (m: Month, k: 'trie' | 'pst') => m.body + m[k] + m.keys;
  const mx = Math.max(...rows.map(([, m, k]) => total(m, k))) || 1;
  const w = (v: number) => `${((v / mx) * 100).toFixed(2)}%`;
  return (
    <div>
      <div className="grid gap-2">
        {rows.map(([name, m, k]) => (
          <div
            key={name}
            className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4rem] gap-3 items-center text-[12px]"
          >
            <div className="truncate text-foreground">{name}</div>
            <div className="flex h-[20px] bg-muted rounded-[2px] overflow-hidden">
              <i className={MIX[0].className} style={{ width: w(m.body) }} />
              <i className={MIX[1].className} style={{ width: w(m[k]) }} />
              <i className={MIX[2].className} style={{ width: w(m.keys) }} />
            </div>
            <div className="num text-right text-foreground">{fmtG(total(m, k))}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
        {MIX.filter((s) => s.key !== 'keys' || rows.some(([, m]) => m.keys > 0)).map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2">
            <i className={`inline-block w-2.5 h-2.5 rounded-[2px] ${s.className}`} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
