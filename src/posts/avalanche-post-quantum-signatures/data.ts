// Added C-Chain history per month (GB) at 100% post-quantum adoption, for
// three measured activity levels. Values and over-target flags are the
// report's own arithmetic, unchanged from the research artifact.
export const LEVELS = [
  { key: 'today', label: 'Today', detail: '0.33M tx/day, Nov–Dec 2026' },
  { key: 'q2', label: 'Q2 2026', detail: '2.59M tx/day average' },
  { key: 'peak', label: 'Peak day', detail: '4.06M tx/day, 6 Jul 2026' },
] as const;
export type Level = (typeof LEVELS)[number]['key'];

export const GROWTH_ROWS: { name: string; sub: string; v: [number, number, number]; ref?: boolean; over?: number[] }[] = [
  { name: 'ECDSA today', sub: 'for scale', v: [0.7, 5.1, 8.0], ref: true },
  { name: 'Falcon-512', sub: 'key in state', v: [6, 47, 74], over: [1, 2] },
  { name: 'Falcon-512', sub: 'key in tx', v: [15, 118, 185], over: [1, 2] },
  { name: 'ML-DSA-44', sub: 'key in state', v: [24, 185, 291], over: [1, 2] },
  { name: 'ML-DSA-44', sub: 'key in tx', v: [37, 289, 453], over: [1, 2] },
  { name: 'ML-DSA-65', sub: 'key in tx', v: [52, 409, 641], over: [1, 2] },
  { name: 'SLH-DSA-128s', sub: '32 B key', v: [79, 616, 966], over: [1, 2] },
];

/** Where the gas target caps all block bytes, in GB/month (lower edge of ~400–650). */
export const CEILING_GB = 413;

export const fmtGb = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v).toLocaleString('en-US'));

