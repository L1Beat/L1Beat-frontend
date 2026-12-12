import type { NativePostMetaInput } from '../types';

// Ported from the "PQC impact on Avalanche nodes" research artifact.
export const meta: NativePostMetaInput = {
  title: 'Post-quantum signatures bloat bytes, not Avalanche databases',
  dek: 'Post-quantum signatures make a typical Avalanche transaction 3 to 26 times larger (up to 72× for a simple transfer), but the C-Chain archive would grow 20 to 45%, far below the 22× upper bound often quoted. The gas target, not the signature scheme, caps how fast bytes reach a node. The real costs land elsewhere: fewer transactions per block, and cross-chain messages that outgrow the mempool.',
  publishedAt: '2026-12-10',
  authors: ['L1Beat'],
  tags: ['Research', 'Post-quantum'],
  readTime: 35,
  coverFigure: { value: '+20–45%', label: 'archive growth if every past C-Chain transaction used ML-DSA-44, far below the 22× upper bound often quoted' },
  ogImage: '/og/blog-avalanche-post-quantum-signatures.png',
  draft: true,
};
