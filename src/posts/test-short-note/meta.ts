import type { NativePostMetaInput } from '../types';

// Test article: a short post with a number cover and no chart. Draft only.
export const meta: NativePostMetaInput = {
  title: 'Test: a short note with one finding',
  dek: 'A test article for the blog template. It checks a short post with a number as its cover, two sections and no lead chart.',
  publishedAt: '2026-11-20',
  authors: ['L1Beat'],
  tags: ['Test'],
  readTime: 2,
  coverFigure: { value: '42%', label: 'Test figure used as the cover of a post without a chart' },
  draft: true,
};
