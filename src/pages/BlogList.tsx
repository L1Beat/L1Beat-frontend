import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { BlogPost, BlogTag, formatBlogDate, getBlogPosts, getBlogTags } from '../api/blogApi';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { SEO } from '../components/SEO';
import { getBlogPostImageUrl } from '../utils/imageExtractor';
import { getNativeCover, listNativePosts, showDrafts } from '../posts/registry';
import type { NativePostMeta } from '../posts/types';

/** One row in the list, from either Substack (via the backend) or src/posts. */
interface ListItem {
  key: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  readTime?: number;
  authors: string[];
  tags: string[];
  imageUrl?: string | null;
  coverFigure?: NativePostMeta['coverFigure'];
  Cover?: ComponentType<{ compact?: boolean }>;
  draft?: boolean;
}

function fromSubstack(post: BlogPost): ListItem {
  return {
    key: post._id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
    authors: authorsOf(post),
    tags: post.tags ?? [],
    imageUrl: getBlogPostImageUrl(post),
  };
}

function fromNative(meta: NativePostMeta): ListItem {
  return {
    key: `native:${meta.slug}`,
    slug: meta.slug,
    title: meta.title,
    excerpt: meta.dek,
    publishedAt: meta.publishedAt,
    readTime: meta.readTime,
    authors: meta.authors,
    tags: meta.tags,
    coverFigure: meta.coverFigure,
    Cover: getNativeCover(meta.slug),
    draft: meta.draft,
  };
}

function authorsOf(post: BlogPost): string[] {
  if (post.authors && post.authors.length > 0) return post.authors;
  if (post.authorProfiles && post.authorProfiles.length > 0) return post.authorProfiles.map((p) => p.name);
  return post.author ? [post.author] : [];
}

function joinNames(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} +${names.length - 2}`;
}

const POSTS_PER_PAGE = 12;

export function BlogList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [tags, setTags] = useState<BlogTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const selectedTag = searchParams.get('tag');
  // Drafts are decided after mount so the first render matches the pre-rendered HTML.
  const [includeDrafts, setIncludeDrafts] = useState(false);
  useEffect(() => setIncludeDrafts(showDrafts()), []);
  const nativePosts = listNativePosts(includeDrafts);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [postsRes, tagsRes] = await Promise.all([
          getBlogPosts(POSTS_PER_PAGE, 0, selectedTag || undefined),
          getBlogTags(),
        ]);
        if (!active) return;
        setPosts(postsRes.data);
        setHasMore(postsRes.metadata.hasMore);
        setTags(tagsRes.data);
      } catch (err) {
        if (!active) return;
        console.error('Error loading blog data:', err);
        setError('Failed to load articles. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedTag]);

  const handleTagFilter = (tag: string | null) => {
    if (tag) setSearchParams({ tag });
    else setSearchParams({});
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await getBlogPosts(POSTS_PER_PAGE, posts.length, selectedTag || undefined);
      setPosts((prev) => [...prev, ...res.data]);
      setHasMore(res.metadata.hasMore);
    } catch (err) {
      console.error('Error loading more posts:', err);
    } finally {
      setLoadingMore(false);
    }
  };


  // Native posts are few and all known up front; Substack posts arrive in pages.
  // Merge them by date, keeping native posts older than the last loaded
  // Substack post for a later page. Native posts only have a day, so compare days.
  const oldestLoaded = hasMore && posts.length > 0 ? posts[posts.length - 1].publishedAt.slice(0, 10) : null;
  const items: ListItem[] = [
    ...posts.map(fromSubstack),
    ...nativePosts
      .filter((p) => !selectedTag || p.tags.includes(selectedTag))
      .filter((p) => !oldestLoaded || p.publishedAt.slice(0, 10) >= oldestLoaded)
      .map(fromNative),
  ].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const featured = items[0];
  const rest = items.slice(1);

  const allTags = mergeTags(tags, nativePosts);

  // Rendered in the loading state too: the SSG build only sees that state.
  const seo = (
    <SEO
      title="Blog"
      description="Insights, research, and deep-dives on Avalanche L1s: performance, economics, and the people building them."
      url="/blog"
      image="/og/blog.png"
    />
  );

  if (loading && items.length === 0) {
    return (
      <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 py-12 flex items-center justify-center">
        {seo}
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-muted-foreground">Loading articles…</p>
        </div>
      </div>
    );
  }

  const hasFilters = Boolean(selectedTag);

  return (
    <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      {seo}
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[18px] leading-6 font-semibold text-foreground">Research and notes</h1>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Research built on L1Beat data, and notes from across the Avalanche ecosystem.
          </p>
        </div>
      </header>

      {/* Toolbar: topic tabs, only once posts carry tags. Full-text search lives in the global ⌘K palette. */}
      {allTags.length > 0 && (
      <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4 py-2">
        <nav className="flex items-center gap-0.5 -ml-2.5 overflow-x-auto no-scrollbar" aria-label="Topics">
          <TopicTab label="All" count={items.length} active={!selectedTag} onClick={() => handleTagFilter(null)} />
          {allTags.map((tag) => (
            <TopicTab key={tag.name} label={tag.name} count={tag.count} active={selectedTag === tag.name} onClick={() => handleTagFilter(tag.name)} />
          ))}
        </nav>
      </div>
      )}

      {items.length === 0 && !loading ? (
        <div className="border-y border-border px-6 py-12 text-center text-[12px] text-muted-foreground">
          {hasFilters ? 'No articles on this topic yet.' : 'No articles yet.'}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Lead: the newest article, with its chart, figure or image. */}
          {featured && !hasFilters && <LeadArticle item={featured} />}

          {/* Index: every other article as a dated row. */}
          {(hasFilters ? items : rest).length > 0 && (
            <section>
              <div className="flex items-baseline justify-between border-b border-border pb-2">
                <h2 className="num text-[11px] uppercase tracking-wider text-muted-foreground">
                  {hasFilters ? selectedTag : 'Earlier'}
                </h2>
                <span className="num text-[11px] text-muted-foreground">
                  {(hasFilters ? items : rest).length} {(hasFilters ? items : rest).length === 1 ? 'article' : 'articles'}
                </span>
              </div>
              {(hasFilters ? items : rest).map((item) => (
                <ArticleRow key={item.key} item={item} />
              ))}
            </section>
          )}
          {loading && (
            <div className="py-4 text-[12px] text-muted-foreground flex items-center gap-2">
              <LoadingSpinner size="sm" /> Loading articles
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 text-[12px] text-muted-foreground">
          <span>Some articles could not be loaded.</span>
          <button onClick={() => window.location.reload()} className="inline-flex items-center gap-1.5 font-medium text-foreground hover:underline">
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {hasMore && items.length > 0 && (
        <div className="flex justify-center pt-2">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 h-8 px-3 rounded border border-border bg-background text-[12px] font-medium text-foreground hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMore ? 'animate-spin' : ''}`} />
            {loadingMore ? 'Loading' : 'Load more articles'}
          </button>
        </div>
      )}
    </div>
  );
}

function TopicTab({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-baseline gap-1.5 h-8 px-2.5 rounded whitespace-nowrap transition-colors ${
        active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <span className="text-[12.5px] font-medium">{label}</span>
      <span className="num text-[11px] text-muted-foreground">{count}</span>
    </button>
  );
}

function mergeTags(apiTags: BlogTag[], natives: NativePostMeta[]): BlogTag[] {
  const counts = new Map(apiTags.map((t) => [t.name, t.count]));
  for (const p of natives) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/** Cover for posts that lead with a number instead of an image. */
function FigureCover({ figure, compact = false }: { figure: NonNullable<ListItem['coverFigure']>; compact?: boolean }) {
  if (compact) {
    return (
      <div className="hidden md:flex w-32 h-20 shrink-0 flex-col justify-end rounded border border-border bg-card px-2.5 py-2">
        <div className="num text-[17px] leading-none text-foreground truncate">{figure.value}</div>
        <div className="mt-1 text-[10px] leading-tight text-muted-foreground line-clamp-2">{figure.label}</div>
      </div>
    );
  }
  return (
    <div className="h-full min-h-[220px] flex flex-col justify-end p-6 sm:p-8">
      <div className="num text-[44px] sm:text-[64px] leading-none tracking-tight text-foreground">{figure.value}</div>
      <div className="mt-3 max-w-[40ch] text-[13px] leading-snug text-muted-foreground">{figure.label}</div>
    </div>
  );
}

function DraftBadge() {
  return <span className="num text-[10px] uppercase tracking-wide text-yellow-700 dark:text-yellow-400">draft</span>;
}

function LeadArticle({ item }: { item: ListItem }) {
  const authors = joinNames(item.authors);
  // A chart cover leaves the headline number free to sit with the text.
  const stat = item.Cover ? item.coverFigure : undefined;
  return (
    <Link
      to={`/blog/${item.slug}`}
      className="group grid grid-cols-1 lg:grid-cols-12 rounded-md border border-border bg-card overflow-hidden hover:border-foreground/25 transition-colors"
    >
      <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col min-w-0">
        <div className="num text-[11px] uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <span>Latest{item.tags[0] ? ` · ${item.tags[0]}` : ''}</span>
          {item.draft && <DraftBadge />}
        </div>
        <h2 className="mt-3 text-[24px] sm:text-[30px] leading-[1.15] tracking-tight font-semibold text-foreground text-balance">
          {item.title}
        </h2>
        {item.excerpt && <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground line-clamp-4">{item.excerpt}</p>}
        {stat && (
          <div className="mt-6 pt-4 border-t border-border">
            <div className="num text-[28px] leading-none tracking-tight text-foreground">{stat.value}</div>
            <div className="mt-1.5 text-[12px] leading-snug text-muted-foreground max-w-[42ch]">{stat.label}</div>
          </div>
        )}
        <div className="mt-auto pt-6 flex items-center justify-between gap-4 text-[12px]">
          <span className="num text-muted-foreground truncate">
            {authors && <span className="text-foreground">{authors}</span>}
            {authors ? ' · ' : ''}
            {formatBlogDate(item.publishedAt)}
            {item.readTime ? ` · ${item.readTime} min` : ''}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-foreground shrink-0">
            Read
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
      <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-border bg-background/40 min-w-0">
        {item.Cover ? (
          <item.Cover />
        ) : item.coverFigure ? (
          <FigureCover figure={item.coverFigure} />
        ) : item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="w-full h-full min-h-[220px] max-h-[420px] object-cover" loading="lazy" />
        ) : null}
      </div>
    </Link>
  );
}

function ArticleRow({ item }: { item: ListItem }) {
  const authors = joinNames(item.authors);
  return (
    <Link
      to={`/blog/${item.slug}`}
      className="group flex items-center gap-5 py-4 border-b border-border hover:bg-accent/30 -mx-3 px-3 rounded-sm transition-colors"
    >
      <div className="num w-24 sm:w-28 shrink-0 text-[11px] text-muted-foreground self-start pt-0.5">
        {formatBlogDate(item.publishedAt)}
        {item.draft && <div><DraftBadge /></div>}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-[14px] font-medium text-foreground leading-snug line-clamp-2 group-hover:underline underline-offset-2 decoration-foreground/30">{item.title}</h3>
        {item.excerpt && <p className="mt-1 text-[12px] text-muted-foreground line-clamp-1 hidden sm:block">{item.excerpt}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground">
          {authors && <span className="text-foreground/80">{authors}</span>}
          {item.readTime ? <span className="num">{item.readTime} min read</span> : null}
          {item.tags.slice(0, 2).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      {item.Cover ? (
        <div className="hidden md:block">
          <item.Cover compact />
        </div>
      ) : item.coverFigure ? (
        <FigureCover figure={item.coverFigure} compact />
      ) : item.imageUrl ? (
        <img src={item.imageUrl} alt="" className="hidden md:block w-32 h-20 object-cover rounded bg-muted shrink-0" loading="lazy" />
      ) : null}
    </Link>
  );
}
