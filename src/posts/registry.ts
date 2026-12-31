import type { ComponentType } from 'react';
import type { NativePostMeta, NativePostMetaInput } from './types';

// Metadata is tiny, so every page that lists posts loads it eagerly. Bodies are
// loaded separately (see App.tsx and entry-server.tsx).
const metaModules = import.meta.glob<{ meta: NativePostMetaInput }>('./*/meta.ts', { eager: true });
// Optional chart covers for the /blog list, small enough to load with the list.
const coverModules = import.meta.glob<ComponentType<{ compact?: boolean }>>('./*/Cover.tsx', { eager: true, import: 'default' });

/** Folder name of a post module path, e.g. './my-post/meta.ts' -> 'my-post'. */
export function slugFromPath(path: string): string {
  return path.split('/')[1];
}

const ALL: NativePostMeta[] = Object.entries(metaModules)
  .map(([path, mod]) => ({ ...mod.meta, slug: slugFromPath(path) }))
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

/**
 * Drafts show on localhost and on dev and preview deploys, never on l1beat.io.
 * The server render never includes them, so they are never pre-rendered.
 */
export function showDrafts(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return window.location.hostname !== 'l1beat.io' && window.location.hostname !== 'www.l1beat.io';
}

export function listNativePosts(includeDrafts = showDrafts()): NativePostMeta[] {
  return includeDrafts ? ALL : ALL.filter((p) => !p.draft);
}

export function getNativePost(slug: string | undefined, includeDrafts = showDrafts()): NativePostMeta | undefined {
  if (!slug) return undefined;
  return listNativePosts(includeDrafts).find((p) => p.slug === slug);
}

/** A post's chart cover for the /blog list, if it has one (Cover.tsx in its folder). */
export function getNativeCover(slug: string): ComponentType<{ compact?: boolean }> | undefined {
  const entry = Object.entries(coverModules).find(([path]) => slugFromPath(path) === slug);
  return entry?.[1];
}
