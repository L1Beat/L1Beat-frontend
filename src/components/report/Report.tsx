import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import type { NativePostMeta } from '../../posts/types';
import { NewsletterCard } from '../blog/NewsletterCard';

/**
 * Template for posts written in this repo: the finding as the headline with
 * its key figures, one lead chart, a section bar, sections titled by their
 * conclusions, and a method and sources footer.
 */

export interface ReportFigureItem {
  value: ReactNode;
  label: ReactNode;
}

export interface ReportSectionLink {
  id: string;
  label: string;
}

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

function formatPostDate(date: string): string {
  return format(parseISO(date), 'MMMM d, yyyy');
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'L1Beat';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function ShareButton({ title, slug }: { title: string; slug: string }) {
  const url = `https://l1beat.io/blog/${slug}`;
  return (
    <a
      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded text-xs font-semibold border border-border text-foreground hover:bg-accent transition-colors shrink-0"
    >
      <XIcon className="w-3.5 h-3.5" />
      Share
    </a>
  );
}

// Lets each section find its number and short label in the section bar.
const SectionsContext = createContext<ReportSectionLink[]>([]);

export function Report({
  meta,
  figures,
  lead,
  sections,
  method,
  dekMark,
  children,
}: {
  meta: NativePostMeta;
  /** Two to four headline numbers next to the title. */
  figures: ReportFigureItem[];
  /** The lead chart, beside the headline on wide screens. */
  lead: ReactNode;
  /** Section ids and short labels for the section bar, in page order. */
  sections: ReportSectionLink[];
  /** Where the numbers come from and which are estimates. */
  method: ReactNode;
  /** TEMPORARY review draft: highlight this tail of the dek. */
  dekMark?: string;
  children: ReactNode;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const { active, progress } = useReadingPosition(sections, bodyRef);
  return (
    <article className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 pt-5 pb-12">
      <Link
        to="/blog"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        All articles
      </Link>

      {/* Like the hero of a data page: on wide screens the header fills the
          first screen, with the section bar at the fold. Title and lead on the
          left, the lead chart and headline numbers on the right, both centred. */}
      <header className="mt-3 flex flex-col border-y border-border lg:min-h-[calc(100svh-9rem)]">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 py-6 lg:py-8 lg:pr-10 flex flex-col gap-4">
            <div className="num text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
              <span>{formatPostDate(meta.publishedAt)}</span>
              <span>·</span>
              <span>{meta.readTime} min read</span>
              {meta.updatedAt && meta.updatedAt !== meta.publishedAt && (
                <>
                  <span>·</span>
                  <span>updated {formatPostDate(meta.updatedAt)}</span>
                </>
              )}
              {meta.draft && <span className="text-yellow-700 dark:text-yellow-400">· draft</span>}
            </div>
            <h1 className="text-[28px] sm:text-[36px] xl:text-[40px] leading-[1.06] font-semibold tracking-tight text-foreground text-balance">
              {meta.title}
            </h1>
            <p className="text-[15px] sm:text-[16.5px] leading-relaxed text-foreground/80 text-pretty">
              {dekMark && meta.dek.endsWith(dekMark) ? (
                <>
                  {meta.dek.slice(0, -dekMark.length)}
                  <mark data-review-fix="8" className="review-mark">{dekMark}</mark>
                </>
              ) : (
                meta.dek
              )}
            </p>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-muted-foreground">
                By <span className="text-foreground">{joinNames(meta.authors)}</span>
              </span>
              <ShareButton title={meta.title} slug={meta.slug} />
            </div>
          </div>
          <div className="lg:col-span-7 py-6 lg:py-8 lg:pl-10 lg:border-l lg:border-border border-t border-border lg:border-t-0 min-w-0 lg:self-stretch lg:flex lg:flex-col lg:justify-center">
            {lead}
            {/* The headline numbers sit under the chart, so the right column has no empty band. */}
            <ReportFigures items={figures} />
          </div>
        </div>
      </header>

      {sections.length > 0 && <SectionBar sections={sections} active={active} progress={progress} />}

      <SectionsContext.Provider value={sections}>
        <div ref={bodyRef} className="report-body">{children}</div>
      </SectionsContext.Provider>

      <footer className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
        <div className="lg:col-span-8 min-w-0">
          <h2 className="text-[14px] font-semibold text-foreground mb-2">Method and sources</h2>
          <div className="max-w-[80ch] text-[13.5px] leading-relaxed text-foreground/75 space-y-2 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-foreground">
            {method}
          </div>
        </div>
        <div className="lg:col-span-4">
          <NewsletterCard />
        </div>
      </footer>
    </article>
  );
}

/** Headline numbers under the lead chart: four in a row from 900px, 2×2 below. */
export function ReportFigures({ items }: { items: ReportFigureItem[] }) {
  return (
    <dl className="mt-5 grid grid-cols-2 min-[900px]:grid-cols-4 border-t border-border">
      {items.map((f, i) => (
        <div
          key={i}
          className={`pt-[18px] pb-1 min-w-0 ${i % 2 ? 'pl-4' : 'pr-4'} ${i > 1 ? 'mt-3 min-[900px]:mt-0' : ''} ${i > 0 ? 'min-[900px]:pl-4' : ''}`}
        >
          <dt className="sr-only">{typeof f.label === 'string' ? f.label : `Figure ${i + 1}`}</dt>
          <dd className="num text-[clamp(24px,2.1vw,32px)] leading-none font-medium text-foreground whitespace-nowrap">
            {f.value}
          </dd>
          <dd className="mt-2 text-[12px] leading-snug text-muted-foreground max-w-[34ch] [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-foreground">{f.label}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A section built like the hero of a data page: its short name, the finding
 * as a large statement, then the text, tables and charts at full width. On
 * wide screens each section fills at least one screen.
 */
export function ReportSection({
  id,
  title,
  flow = false,
  titleMark = false,
  children,
}: {
  id: string;
  title: string;
  /** TEMPORARY review draft: highlight a changed title. */
  titleMark?: boolean;
  /** Kept for generated sections; every section is full width now. */
  wide?: boolean;
  /** Text-only section: paragraphs flow into two columns on wide screens. */
  flow?: boolean;
  children: ReactNode;
}) {
  const sections = useContext(SectionsContext);
  const index = sections.findIndex((s) => s.id === id);
  const label = index >= 0 ? sections[index].label : undefined;
  // Skip the short name when the title already says it ("Findings" over
  // "Key findings", "CPU" over "CPU and RAM look...").
  const showLabel = label && !title.toLowerCase().includes(label.toLowerCase().slice(0, 5));
  return (
    <section
      id={id}
      className="report-section scroll-mt-[5.5rem] py-8 sm:py-10 flex flex-col border-b border-border last:border-b-0"
    >
      <header className="mb-5">
        <div className="flex items-baseline gap-2 text-[13px] leading-5 font-medium text-muted-foreground">
          {index >= 0 && <span className="num text-[11.5px] font-normal">{String(index + 1).padStart(2, '0')}</span>}
          {showLabel && label}
        </div>
        <h2 className="mt-1 text-[20px] sm:text-[24px] leading-tight font-semibold tracking-tight text-foreground text-pretty">
          {titleMark ? <mark className="review-mark">{title}</mark> : title}
        </h2>
      </header>
      <div className={`report-prose min-w-0 ${flow ? 'report-flow' : ''}`}>{children}</div>
    </section>
  );
}

/** Two columns on wide screens, one on phones. */
export function Cols({ children }: { children: ReactNode }) {
  return <div className="report-cols">{children}</div>;
}

/** A boxed aside for the one claim a reader should not miss. */
export function Callout({ children }: { children: ReactNode }) {
  return <div className="report-callout">{children}</div>;
}

/** Small print under a table or chart: source and method. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="report-note">{children}</p>;
}

/** An inline source link. */
export function Src({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** A titled chart panel with an optional control row and source line. */
export function ChartPanel({
  title,
  sub,
  controls,
  source,
  children,
}: {
  title: string;
  sub?: ReactNode;
  controls?: ReactNode;
  source?: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-2.5 min-w-0">
      <div>
        <figcaption className="text-[14px] font-semibold text-foreground">{title}</figcaption>
        {sub && <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{sub}</p>}
      </div>
      {controls}
      <div className="min-w-0">{children}</div>
      {source && <p className="text-[11px] leading-relaxed text-muted-foreground">{source}</p>}
    </figure>
  );
}

/**
 * Which section is being read (the last one whose top has passed a line near
 * the top of the screen) and how far through that section the reader is, 0 to 1.
 */
function useReadingPosition(sections: ReportSectionLink[], bodyRef: React.RefObject<HTMLDivElement>) {
  const [active, setActive] = useState(sections[0]?.id ?? '');
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = 140;
      let at = 0;
      sections.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) at = i;
      });
      // On a tall screen the page can bottom out before the last section's top
      // reaches the line; at the bottom, the article has been read to the end.
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      if (left <= 1 && sections.length) at = sections.length - 1;
      setActive(sections[at]?.id ?? '');
      // Fraction read of the current section: from its top to the next one's.
      // The last section counts as read once the page can scroll no further.
      const top = document.getElementById(sections[at]?.id ?? '')?.getBoundingClientRect().top;
      const next = sections[at + 1] ? document.getElementById(sections[at + 1].id)?.getBoundingClientRect().top : undefined;
      const end = next ?? (top !== undefined ? line + Math.max(0, left) : undefined);
      setProgress(
        left <= 1 ? 1 : top !== undefined && end !== undefined && end > top ? Math.min(1, Math.max(0, (line - top) / (end - top))) : 0,
      );
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sections, bodyRef]);
  return { active, progress };
}

/**
 * A sticky row of section links: the current one lit. The progress line runs
 * along the row and ends inside the current link, as far across it as the
 * reader is through that section, so it never points past where they are.
 */
function SectionBar({ sections, active, progress }: { sections: ReportSectionLink[]; active: string; progress: number }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [lineEnd, setLineEnd] = useState(0);
  const updateScrollEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setCanScrollLeft(row.scrollLeft > 1);
    setCanScrollRight(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    const link = row.querySelector<HTMLElement>(`[data-id="${active}"]`);
    const nav = row.parentElement;
    if (link && nav) {
      const l = link.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      // Kept within the bar, even when the row is scrolled so the link is out of view.
      setLineEnd(Math.min(n.width, Math.max(0, l.left + l.width * progress - n.left)));
    }
  }, [active, progress]);
  useLayoutEffect(updateScrollEdges, [updateScrollEdges]);
  useEffect(() => {
    // Keep the current section's link in view as the reader scrolls.
    const row = rowRef.current;
    const link = row?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (row && link) row.scrollTo({ left: Math.max(0, link.offsetLeft - row.offsetLeft - 24), behavior: 'smooth' });
  }, [active]);
  useEffect(() => {
    updateScrollEdges();
    window.addEventListener('resize', updateScrollEdges);
    return () => window.removeEventListener('resize', updateScrollEdges);
  }, [sections, updateScrollEdges]);
  return (
    <nav
      aria-label="Sections"
      className="sticky top-12 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-background/95 supports-[backdrop-filter]:bg-background/80 backdrop-blur border-b border-border"
    >
      {canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll section links left"
          onClick={() => rowRef.current?.scrollBy({ left: -220, behavior: 'smooth' })}
          className="absolute left-0 top-0 z-10 h-full px-1.5 bg-background/95 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <div
        ref={rowRef}
        className="flex gap-5 overflow-x-auto no-scrollbar scroll-smooth"
        onScroll={updateScrollEdges}
        role="region"
        tabIndex={0}
        aria-label="Article sections; scroll horizontally for more"
      >
        {sections.map((s, i) => (
          <a
            key={s.id}
            data-id={s.id}
            href={`#${s.id}`}
            aria-current={active === s.id ? 'location' : undefined}
            className={`flex items-baseline gap-1.5 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
              active === s.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="num text-[11px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
            {s.label}
          </a>
        ))}
      </div>
      {canScrollRight && (
        <button
          type="button"
          aria-label="Scroll section links right"
          onClick={() => rowRef.current?.scrollBy({ left: 220, behavior: 'smooth' })}
          className="absolute right-0 top-0 z-10 h-full px-1.5 bg-background/95 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <div className="absolute left-0 bottom-[-1px] h-[2px] bg-foreground" style={{ width: lineEnd }} aria-hidden="true" />
    </nav>
  );
}
