import type { NativePostMetaInput } from '../types';

// Test article: a chart cover that shows as a small thumbnail in the list. Draft only.
export const meta: NativePostMetaInput = {
  title: 'Test: an interactive chart with a chart cover',
  dek: 'A test article for the blog template. It checks a lead chart with a toggle, and a chart cover that shrinks to a thumbnail in the list.',
  publishedAt: '2026-10-05',
  authors: ['L1Beat'],
  tags: ['Test'],
  readTime: 4,
  coverFigure: { value: '7', label: 'test rows' },
  draft: true,
};
