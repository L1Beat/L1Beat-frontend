import type { NativePostMetaInput } from '../types';

// Ported from the "PQC impact on Avalanche nodes" research artifact.
export const meta: NativePostMetaInput = {
  title: 'Post-quantum signatures bloat bytes, not Avalanche databases',
  dek: 'Transactions grow 2 to 35 times, but signatures are under 1% of a 13 to 19 TB C-Chain archive and the gas target caps how fast bytes enter blocks. The real costs are a throughput tax and Warp/ICM, where BLS aggregation has no post-quantum drop-in; the real risk is the 66% of C-Chain AVAX already behind exposed keys.',
  publishedAt: '2026-12-10',
  authors: ['L1Beat'],
  tags: ['Research', 'Post-quantum'],
  readTime: 22,
  coverFigure: { value: '+20–45%', label: 'archive growth if every past C-Chain transaction used ML-DSA-44, not the 22× often quoted' },
  ogImage: '/og/blog-avalanche-post-quantum-signatures.png',
  draft: true,
};
