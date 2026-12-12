import type { ComponentType } from 'react';
import { slugFromPath } from './registry';

// The server render imports every body eagerly so the pre-rendered page holds
// the full article. Only entry-server.tsx imports this file.
const modules = import.meta.glob<ComponentType>('./*/Post.tsx', { eager: true, import: 'default' });

const bodies = new Map<string, ComponentType>(
  Object.entries(modules).map(([path, Body]) => [slugFromPath(path), Body]),
);

export function getServerBody(slug: string): ComponentType | undefined {
  return bodies.get(slug);
}
