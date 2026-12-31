import { useEffect, useState } from 'react';
import { PLAYGROUND_API_BASE } from './constants';
import type { ParamDef } from './endpointCatalog';

/** One entry of GET /api/v1/metrics/evm/{chainId}/timeseries. */
interface MetricEntry {
  metric_name: string;
  description?: string;
  unit?: string;
  aggregation?: string;
  since?: string;
  note?: string;
}

const AGGREGATION_HINT: Record<string, string> = {
  sum: 'Add it across periods.',
  running_total: 'Running total: take the last value, never add.',
  distinct_count: 'Distinct per period: do not add.',
  average: 'An average within each period: do not add.',
  min: 'Smallest within each period: do not add; the min of mins is exact.',
  median: 'Median within each period: do not add or average; query a coarser granularity instead.',
  max: 'Largest within each period: do not add; the max of maxes is exact.',
};

const cache = new Map<string, Promise<MetricEntry[]>>();

function loadCatalog(chainId: string): Promise<MetricEntry[]> {
  let p = cache.get(chainId);
  if (!p) {
    p = fetch(`${PLAYGROUND_API_BASE}/api/v1/metrics/evm/${encodeURIComponent(chainId)}/timeseries`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => (Array.isArray(j?.data) ? (j.data as MetricEntry[]) : []));
    // A failed load is not cached, so the next visit tries again.
    p.catch(() => cache.delete(chainId));
    cache.set(chainId, p);
  }
  return p;
}

/**
 * The timeseries metric list and its definitions come from the API, which
 * describes each metric. The param's own options and descriptions are the
 * fallback when the list can't be loaded.
 */
export function useMetricCatalogParam(param: ParamDef, chainId: string | undefined, enabled: boolean): ParamDef {
  const [entries, setEntries] = useState<MetricEntry[] | null>(null);

  useEffect(() => {
    if (!enabled || !chainId) return;
    let live = true;
    setEntries(null);
    loadCatalog(chainId).then(
      (e) => live && setEntries(e.length ? e : null),
      () => live && setEntries(null),
    );
    return () => {
      live = false;
    };
  }, [enabled, chainId]);

  if (!enabled || !entries) return param;

  const optionDescriptions: Record<string, string> = {};
  const optionNotes: Record<string, string> = {};
  for (const m of entries) {
    const parts = [m.description, m.aggregation && AGGREGATION_HINT[m.aggregation], m.unit && `Unit: ${m.unit}.`, m.since && `From ${m.since}.`];
    optionDescriptions[m.metric_name] = parts.filter(Boolean).join(' ');
    if (m.note) optionNotes[m.metric_name] = m.note;
  }
  return {
    ...param,
    options: entries.map((m) => m.metric_name),
    optionDescriptions,
    optionNotes,
  };
}
