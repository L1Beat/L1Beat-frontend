import { lazy } from 'react';
import type { ComponentType } from 'react';
import { slugFromPath } from './registry';

// Each post body is its own chunk, loaded when its page opens.
const loaders = import.meta.glob<{ default: ComponentType }>('./*/Post.tsx');

const bodies = new Map<string, ComponentType>();
for (const [path, load] of Object.entries(loaders)) {
  bodies.set(slugFromPath(path), lazy(load));
}

export function getClientBody(slug: string): ComponentType | undefined {
  return bodies.get(slug);
}
