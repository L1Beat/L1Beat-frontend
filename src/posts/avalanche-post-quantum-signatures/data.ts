// Added C-Chain history per month (GB) at 100% post-quantum adoption, for
// three measured activity levels. Values and over-target flags are the
// report's own arithmetic, as revised in the research artifact on 12 December 2026.
export const LEVELS = [
  { key: 'today', label: 'Today', detail: '0.33M tx/day, Nov–Dec 2026' },
  { key: 'q2', label: 'Q2 2026', detail: '2.59M tx/day average' },
  { key: 'peak', label: 'Peak day', detail: '4.06M tx/day, 6 Jul 2026' },
] as const;
export type Level = (typeof LEVELS)[number]['key'];

export const GROWTH_ROWS: { name: string; sub: string; v: [number, number, number]; ref?: boolean; over?: number[] }[] = [
  { name: 'ECDSA today', sub: 'all transaction bytes', v: [0.7, 5.1, 8.0], ref: true },
  { name: 'Falcon-512', sub: 'key registered', v: [6.2, 49, 77], over: [1, 2] },
  { name: 'Falcon-512', sub: 'key sent', v: [15, 118, 185], over: [1, 2] },
  { name: 'ML-DSA-44', sub: 'key registered', v: [24, 187, 293], over: [1, 2] },
  { name: 'ML-DSA-44', sub: 'key sent', v: [37, 289, 453], over: [1, 2] },
  { name: 'ML-DSA-65', sub: 'key sent', v: [52, 409, 641], over: [1, 2] },
  { name: 'SLH-DSA-128s', sub: '32 B key', v: [79, 616, 966], over: [1, 2] },
];

// Whole C-Chain archive growth per month (GB) at the 4M gas/s target if every
// user switched to each scheme, and the share of each activity level's
// transactions that still fit (%). From the report's simulator, version of 13 December 2026.
// p: the same for a pruned (state-synced) node.
export const HERO_ROWS: {
  name: string;
  sub: string;
  v: [number, number, number];
  p: [number, number, number];
  fit: [number, number, number];
  ref?: boolean;
}[] = [
  { name: 'No PQ', sub: 'ECDSA, as today', v: [242, 490, 491], p: [69, 167, 167], fit: [100, 100, 64], ref: true },
  { name: 'Falcon-512', sub: 'key registered', v: [248, 507, 507], p: [75, 200, 200], fit: [100, 91, 58] },
  { name: 'ML-DSA-44', sub: "smart wallet (Ava Labs' path)", v: [269, 546, 546], p: [95, 281, 281], fit: [100, 72, 46] },
  { name: 'ML-DSA-44', sub: 'key sent', v: [279, 577, 577], p: [106, 321, 321], fit: [100, 68, 43] },
  { name: 'ML-DSA-65', sub: 'key sent', v: [294, 597, 597], p: [121, 360, 360], fit: [100, 60, 38] },
  { name: 'SLH-DSA-128s', sub: 'key sent', v: [321, 637, 637], p: [147, 421, 421], fit: [100, 52, 33] },
];

export const fmtGb = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v).toLocaleString('en-US'));

