import type { ComponentType } from 'react';
import { useParams } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { getNativePost } from '../posts/registry';

/**
 * Page for a post written in this repo. The body lookup is passed in: the
 * browser lazy-loads each body as its own chunk, while the server render
 * imports them eagerly so the pre-rendered HTML holds the whole article.
 */
export function createNativePostPage(getBody: (slug: string) => ComponentType | undefined): ComponentType {
  return function NativePost() {
    const { slug } = useParams<{ slug: string }>();
    const meta = getNativePost(slug);
    const Body = meta ? getBody(meta.slug) : undefined;
    if (!meta || !Body) return null;
    return (
      <>
        <SEO
          title={meta.title}
          description={meta.dek}
          image={meta.ogImage ?? '/og/blog.png'}
          url={`/blog/${meta.slug}`}
          type="article"
          publishedTime={meta.publishedAt}
          modifiedTime={meta.updatedAt ?? meta.publishedAt}
          author={meta.authors.join(', ')}
          tags={meta.tags}
        />
        <Body />
      </>
    );
  };
}
