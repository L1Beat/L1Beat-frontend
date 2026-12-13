import type { NativePostMetaInput } from '../types';

// Ported from the "PQC impact on Avalanche nodes" research artifact.
export const meta: NativePostMetaInput = {
  title: 'Post-quantum signatures bloat transactions far more than Avalanche archives',
  dek: "Post-quantum signatures make a typical Avalanche transaction 3 to 26 times larger, but change an archive node's disk needs far less: had every past C-Chain transaction used ML-DSA-44, today's archive would be 20 to 45% larger, not the 22× of the SoK's upper bound. The gas target, not the signature scheme, caps how fast bytes reach a node, so at today's target archive growth rises by at most about a third. Pruned nodes, which keep little history, are hit harder: their growth rises about 70–90% at Q2 activity. The real costs are fewer transactions per block, and cross-chain messages signed by the Primary Network that outgrow the 128 KiB transaction pool. None of this is deployed yet; only the key exchange that encrypts traffic between nodes is already post-quantum.",
  publishedAt: '2026-12-10',
  authors: ['L1Beat'],
  tags: ['Research', 'Post-quantum'],
  readTime: 35,
  coverFigure: { value: '+20–45%', label: "larger archive today if all past transactions had used ML-DSA-44; the SoK's upper bound is 22×" },
  ogImage: '/og/blog-avalanche-post-quantum-signatures.png',
  draft: true,
};
