// Monthly C-Chain database growth model, ported unchanged from the research
// artifact (revision of 12 December 2026). Serves as many transactions as the gas target allows, then adds
// block bytes, state-history (trie) growth and any registered PQ keys, month
// by month, for 36 months.

export const HORIZON = 36;
const SECONDS_PER_MONTH = 2.628e6;
/** Gas level (M gas/s) at which the trie coefficients were calibrated. */
const CREF = 4;

export interface Preset {
  name: string;
  /** Demand, million tx/day. */
  tx: number;
  /** Classical gas per tx, thousands. */
  gpt: number;
  /** Mean classical tx size, bytes. */
  b0: number;
  /** Receipt bytes per tx. */
  rc: number;
  /** Active senders who would register keys, millions. */
  snd: number;
}

export const PRESETS: Preset[] = [
  { name: 'Today', tx: 0.33, gpt: 376, b0: 600, rc: 950, snd: 0.45 },
  { name: 'Q2 2026', tx: 2.59, gpt: 133, b0: 300, rc: 600, snd: 1.6 },
  { name: 'Peak day', tx: 4.06, gpt: 133, b0: 300, rc: 600, snd: 1.64 },
];

export type SchemeKey = 'falcon' | 'ml44' | 'ml65' | 'slh';
export type KeyPlacement = 'tx' | 'st' | 'sw';

type Delta = [number, number];
/**
 * Added bytes and gas per tx: key sent in every tx (tx), registered in state
 * (st, including the 20-byte key address), or the measured x/mldsaevm smart
 * wallet path (sw, wallet logic excluded; ML-DSA-44 only).
 */
export const SCHEMES: Record<SchemeKey, { name: string; key: number; st: Delta; tx: Delta; sw?: Delta }> = {
  falcon: { name: 'Falcon-512', key: 897, st: [621, 12936], tx: [1498, 26968] },
  ml44: { name: 'ML-DSA-44', key: 1312, st: [2375, 42500], tx: [3667, 63172], sw: [2659, 52030] },
  ml65: { name: 'ML-DSA-65', key: 1952, st: [3264, 58224], tx: [5196, 89100] },
  slh: { name: 'SLH-DSA-128s', key: 32, st: [7823, 125000], tx: [7823, 125000] },
};

export interface Inputs {
  tx: number;
  gpt: number;
  scheme: SchemeKey;
  placement: KeyPlacement;
  /** Adoption, percent. */
  adoption: number;
  /** Months until adoption is reached; 0 means at once. */
  rampMonths: number;
  /** Gas target, million gas/s. */
  target: number;
  certs: boolean;
  // Assumptions
  archiveTb: number;
  prunedTb: number;
  b0: number;
  rc: number;
  senders: number;
  trieGbPerMgas: number;
  prunedGbPerMgas: number;
  headersGb: number;
  keyOverhead: number;
  /** Trie growth elasticity to gas served; 1 is linear. */
  trieElasticity: number;
}

export const DEFAULT_ASSUMPTIONS = {
  archiveTb: 19.4,
  prunedTb: 1,
  trieGbPerMgas: 104,
  prunedGbPerMgas: 23,
  headersGb: 4,
  keyOverhead: 2,
  trieElasticity: 0.61,
};

export function defaultInputs(preset = PRESETS[1]): Inputs {
  return {
    tx: preset.tx,
    gpt: preset.gpt,
    scheme: 'ml44',
    placement: 'tx',
    adoption: 100,
    rampMonths: 0,
    target: 4,
    certs: false,
    ...DEFAULT_ASSUMPTIONS,
    b0: preset.b0,
    rc: preset.rc,
    senders: preset.snd,
  };
}

export interface Month {
  body: number;
  trie: number;
  pst: number;
  keys: number;
  /** Archive growth, GB. */
  ga: number;
  /** Pruned growth, GB. */
  gp: number;
  /** Served tx/s. */
  srv: number;
  /** Share of demand served. */
  share: number;
  /** Gas used, million gas/s. */
  gas: number;
}

export interface Run {
  /** Archive size, TB, month 0..HORIZON. */
  archive: number[];
  pruned: number[];
  months: Month[];
}

/** Trie growth, GB/month: k x CREF x (g / CREF)^e, g = classical gas served in M gas/s. */
const trieGrowth = (k: number, g: number, e: number) => (g > 0 ? k * CREF * Math.pow(g / CREF, e) : 0);

function simulate(p: Inputs, pq: boolean): Run {
  const g0 = p.gpt * 1e3;
  const sch = SCHEMES[p.scheme];
  const placement: KeyPlacement = sch[p.placement] ? p.placement : 'st';
  const [dB, dG] = sch[placement] as Delta;
  const ad = p.adoption / 100;
  const tg = p.target * 1e6;
  const dem = (p.tx * 1e6) / 86400;
  const registers = placement === 'st' || placement === 'sw';

  let ar = p.archiveTb;
  let pr = p.prunedTb;
  let reg = 0;
  const archive = [ar];
  const pruned = [pr];
  const months: Month[] = [];
  for (let m = 1; m <= HORIZON; m++) {
    const a = pq ? ad * (p.rampMonths > 0 ? Math.min(1, m / p.rampMonths) : 1) : 0;
    const gpt = g0 + a * dG;
    const srv = Math.min(dem, tg / gpt);
    const body = (srv * (p.b0 + p.rc + a * dB) * SECONDS_PER_MONTH) / 1e9 + p.headersGb + (pq && p.certs && a > 0 ? 7 : 0);
    const cg = (srv * g0) / 1e6;
    const nreg = registers ? p.senders * 1e6 * a : 0;
    const keys = (Math.max(0, nreg - reg) * sch.key * p.keyOverhead) / 1e9;
    reg = nreg;
    const trie = trieGrowth(p.trieGbPerMgas, cg, p.trieElasticity);
    const pst = trieGrowth(p.prunedGbPerMgas, cg, p.trieElasticity);
    const ga = body + trie + keys;
    const gp = body + pst + keys;
    ar += ga / 1e3;
    pr += gp / 1e3;
    archive.push(ar);
    pruned.push(pr);
    months.push({ body, trie, pst, keys, ga, gp, srv, share: srv / dem, gas: (srv * gpt) / 1e6 });
  }
  return { archive, pruned, months };
}

/** Band multipliers on the user's settings (elasticity is additive), from the calibration ranges. */
const BAND = { kt: [94 / 104, 119 / 104], kp: [19 / 23, 31 / 23], te: [-0.2, 0.2], ko: [0.5, 1.5] } as const;

export interface Swing {
  name: string;
  /** Which growth the swing moves: archive (ga) or pruned (gp). */
  k: 'ga' | 'gp';
  lo: number;
  hi: number;
  range: string;
}

export function runModel(p: Inputs) {
  const sch = SCHEMES[p.scheme];
  const pq = simulate(p, true);
  const base = simulate(p, false);
  const dem = (p.tx * 1e6) / 86400;
  const fallback = !sch[p.placement];

  // Uncertainty band: min/max over the 16 corners of the calibration ranges.
  const corners: Inputs[] = [];
  for (const a of BAND.kt)
    for (const b of BAND.kp)
      for (const c of BAND.te)
        for (const d of BAND.ko)
          corners.push({
            ...p,
            trieGbPerMgas: p.trieGbPerMgas * a,
            prunedGbPerMgas: p.prunedGbPerMgas * b,
            trieElasticity: Math.max(0.1, p.trieElasticity + c),
            keyOverhead: p.keyOverhead * d,
          });
  const runs = corners.map((c) => simulate(c, true));
  const lo = (k: 'archive' | 'pruned') => pq[k].map((_, i) => Math.min(...runs.map((r) => r[k][i])));
  const hi = (k: 'archive' | 'pruned') => pq[k].map((_, i) => Math.max(...runs.map((r) => r[k][i])));
  /** Reporting month: when adoption is reached. */
  const sm = Math.max(1, Math.min(HORIZON, p.rampMonths || 1));
  const gl = (k: 'ga' | 'gp') => Math.min(...runs.map((r) => r.months[sm - 1][k]));
  const gh = (k: 'ga' | 'gp') => Math.max(...runs.map((r) => r.months[sm - 1][k]));

  // One-at-a-time swings at the reporting month.
  const one = (over: Partial<Inputs>, k: 'ga' | 'gp') => simulate({ ...p, ...over }, true).months[sm - 1][k];
  const swings: Swing[] = [];
  const add = (name: string, k: 'ga' | 'gp', o1: Partial<Inputs>, o2: Partial<Inputs>, range: string) =>
    swings.push({ name, k, lo: one(o1, k), hi: one(o2, k), range });
  const teLo = Math.max(0.1, p.trieElasticity - 0.2);
  const teHi = p.trieElasticity + 0.2;
  const teRange = `${teLo.toFixed(2)}–${teHi.toFixed(2)}`;
  add('How fast archive state history grows', 'ga', { trieGbPerMgas: p.trieGbPerMgas * BAND.kt[0] }, { trieGbPerMgas: p.trieGbPerMgas * BAND.kt[1] },
    `${(p.trieGbPerMgas * BAND.kt[0]).toFixed(0)}–${(p.trieGbPerMgas * BAND.kt[1]).toFixed(0)}`);
  add('How archive growth scales with activity', 'ga', { trieElasticity: teLo }, { trieElasticity: teHi }, teRange);
  add('How fast pruned-node state grows', 'gp', { prunedGbPerMgas: p.prunedGbPerMgas * BAND.kp[0] }, { prunedGbPerMgas: p.prunedGbPerMgas * BAND.kp[1] },
    `${(p.prunedGbPerMgas * BAND.kp[0]).toFixed(0)}–${(p.prunedGbPerMgas * BAND.kp[1]).toFixed(0)}`);
  add('How pruned growth scales with activity', 'gp', { trieElasticity: teLo }, { trieElasticity: teHi }, teRange);
  if (pq.months[sm - 1].keys > 0)
    add('Storage overhead per registered key', 'ga', { keyOverhead: p.keyOverhead * BAND.ko[0] }, { keyOverhead: p.keyOverhead * BAND.ko[1] },
      `${(p.keyOverhead * BAND.ko[0]).toFixed(1)}–${(p.keyOverhead * BAND.ko[1]).toFixed(1)}×`);
  add('Gas target', 'ga', { target: p.target / 2 }, { target: p.target * 2 }, `${p.target / 2}–${p.target * 2}M gas/s`);
  swings.sort((x, y) => Math.abs(y.hi - y.lo) - Math.abs(x.hi - x.lo));

  return {
    pq,
    base,
    demand: dem,
    scheme: sch,
    fallback,
    sm,
    band: { archive: [lo('archive'), hi('archive')], pruned: [lo('pruned'), hi('pruned')], ga: [gl('ga'), gh('ga')], gp: [gl('gp'), gh('gp')] },
    swings,
  };
}

export function fmtG(v: number): string {
  return v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(v >= 10 ? 0 : 1);
}
