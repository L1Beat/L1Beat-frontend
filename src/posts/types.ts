/**
 * A post written in this repo rather than on Substack. Each post is a folder
 * under src/posts named after its slug, holding meta.ts (this shape, exported
 * as `meta`) and Post.tsx (the body, a default export).
 */
export interface NativePostMeta {
  /** Set from the folder name by the registry; leave it out of meta.ts. */
  slug: string;
  /** The finding, not the topic: "Post-quantum signatures bloat bytes, not databases". */
  title: string;
  /** One or two sentences under the title, also used as the search and preview description. */
  dek: string;
  /** YYYY-MM-DD. */
  publishedAt: string;
  /** YYYY-MM-DD, when the content last changed meaningfully. */
  updatedAt?: string;
  authors: string[];
  tags: string[];
  readTime: number;
  /** The number the post leads with, shown as the cover in the /blog list. */
  coverFigure: { value: string; label: string };
  /** Preview image under public/, e.g. /og/blog/my-post.png. Falls back to the blog card. */
  ogImage?: string;
  /** Drafts are left out of the build and only listed on localhost and preview deploys. */
  draft?: boolean;
}

export type NativePostMetaInput = Omit<NativePostMeta, 'slug'>;
