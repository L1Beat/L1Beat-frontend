import type { NativePostMetaInput } from '../types';

// Ported from the "PQC impact on Avalanche nodes" research artifact.
export const meta: NativePostMetaInput = {
  title: 'Post-quantum Avalanche: The numbers that actually matter',
  dek: "Post-quantum signatures make Avalanche transactions several times larger, but the gas target, not the signature scheme, caps how fast bytes reach a node. Archive nodes grow modestly; pruned nodes, which keep little history, are hit harder. The real costs are fewer transactions per block, and cross-chain messages signed by the Primary Network that outgrow today's transaction pool. On mainnet, only the key exchange that encrypts traffic between nodes is post-quantum today. Quill, Ava Labs' post-quantum signer for smart accounts, runs on a test network, with a C-Chain release planned for early 2027 if its audit passes. How nodes prove who they are is not, until staking certificates change.",
  publishedAt: '2026-12-10',
  authors: ['L1Beat'],
  tags: ['Research', 'Post-quantum'],
  readTime: 35,
  coverFigure: { value: '+20–45%', label: "larger archive today if all past transactions had used ML-DSA-44; the SoK's upper bound is 22×" },
  ogImage: '/og/blog-avalanche-post-quantum-signatures.png',
  draft: true,
};
