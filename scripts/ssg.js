import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// Extract first image URL from HTML content
function extractImageFromContent(content) {
    if (!content) return null;

    const patterns = [
        // Priority 1: Direct S3 URLs (clean, no CDN processing)
        /https:\/\/substack-post-media\.s3\.amazonaws\.com\/public\/images\/[a-f0-9-]+_\d+x\d+\.(jpeg|jpg|png|webp)/i,
        // Priority 2: Substack CDN URLs
        /<img[^>]*\ssrc=["'](https:\/\/substackcdn\.com\/[^"']+)["'][^>]*>/i,
        // Priority 3: Any other img src
        /<img[^>]*\ssrc=["']([^"']+)["'][^>]*>/i,
        // Priority 4: Markdown images
        /!\[[^\]]*\]\(([^)]+)\)/,
    ];

    for (const pattern of patterns) {
        const match = content.match(pattern);
        if (match && match[0]) {
            // For S3 pattern, extract just the URL
            if (pattern === patterns[0]) {
                return match[0];
            }
            // For other patterns, use captured group
            return match[1].replace(/["']/g, '').trim();
        }
    }
    return null;
}

async function generate() {
  try {
    // 1. Build Client
    console.log('Building client...');
    await build({
      root,
      build: {
        outDir: 'dist',
        ssrManifest: true,
        emptyOutDir: true,
        rollupOptions: {
          input: 'index.html',
        },
      },
    });

    // 2. Build Server
    console.log('Building server...');
    process.env.SSR_BUILD = 'true';
    await build({
      root,
      build: {
        ssr: 'src/entry-server.tsx',
        outDir: 'dist/server',
        emptyOutDir: true,
        rollupOptions: {
          output: {
            format: 'esm',
          },
        },
      },
    });

    // 3. Load server entry
    const template = await fs.readFile(path.resolve(root, 'dist/index.html'), 'utf-8');
    const { render, renderHead, getChainPages, staticPages, nativePosts = [] } = await import(path.resolve(root, 'dist/server/entry-server.js'));

    // When a page brings its own preview tags, drop the template's defaults so
    // crawlers don't see two conflicting sets. A page with only a title keeps
    // the default previews but not the default title.
    // Preview images are served by whichever site built this, so a dev or preview
    // deploy shows its own cards before they reach l1beat.io. Cloudflare Pages
    // sets CF_PAGES_URL to each deploy's address; production (main) uses
    // l1beat.io and dev uses dev.l1beat.io, since some ISPs block *.pages.dev
    // and cards hosted there fail to load. Netlify sets URL and DEPLOY_PRIME_URL
    // the same way. Canonical links keep pointing at l1beat.io.
    const branchOrigins = { main: '', dev: 'https://dev.l1beat.io' };
    const deployOrigin = process.env.CF_PAGES
      ? (branchOrigins[process.env.CF_PAGES_BRANCH] ?? process.env.CF_PAGES_URL ?? '')
      : (process.env.CONTEXT === 'production' ? process.env.URL : process.env.DEPLOY_PRIME_URL) || '';
    const imageOrigin = /^https?:\/\//.test(deployOrigin) ? deployOrigin.replace(/\/$/, '') : 'https://l1beat.io';
    const localImages = (head) =>
      imageOrigin === 'https://l1beat.io'
        ? head
        : head.replace(/content="https:\/\/l1beat\.io\/(og\/[^"]+)"/g, `content="${imageOrigin}/$1"`);
    const withHead = (html, head) => {
      head = localImages(head);
      html = localImages(html);
      head = head.replace(/<title[^>]*><\/title>/g, '');
      if (head.includes('og:title')) {
        html = html.replace(/<!--default-meta-->[\s\S]*?<!--\/default-meta-->/, '');
      } else if (/<title[^>]*>[^<]+<\/title>/.test(head)) {
        html = html.replace(/(<!--default-meta-->[\s\S]*?)<title>[^<]*<\/title>/, '$1');
      }
      return html.replace('<!--head-meta-->', head);
    };
    const helmetTags = (helmet) => [helmet?.title, helmet?.meta, helmet?.link, helmet?.script]
      .map((t) => t?.toString() || '').join('\n');
    // /chain/beam is written as chain/beam.html, not chain/beam/index.html:
    // Netlify serves the .html file at the bare path, while a directory index
    // costs a 301 to the trailing-slash URL.
    const writePage = async (url, html) => {
      const filePath = path.resolve(root, 'dist', url === '/' ? 'index.html' : `${url.replace(/^\//, '')}.html`);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, html);
    };

    // 4. Get API URL
    const getApiUrl = async () => {
      // Priority 1: Environment variable (Netlify/CI)
      if (process.env.VITE_API_BASE_URL) {
        return process.env.VITE_API_BASE_URL;
      }
      
      // Priority 2: Local .env file
      try {
        const envContent = await fs.readFile(path.resolve(root, '.env'), 'utf-8');
        const match = envContent.match(/VITE_API_BASE_URL=(.*)/);
        if (match) return match[1].trim();
      } catch (e) {}
      
      return process.env.VITE_L1BEAT_EXTERNAL_API || 'https://api.l1beat.io'; // Default fallback
    };
    
    const apiBaseUrl = await getApiUrl();
    console.log('Fetching routes from', apiBaseUrl);
    
    // No /404 here: a top-level 404.html turns off Cloudflare Pages' SPA
    // fallback, and client-only routes (validators, delegators) would answer 404.
    const routes = ['/', '/blog', '/acps'];

    // Fetch blog posts
    const blogPosts = new Map(); // Store blog posts by slug
    try {
        console.log(`Fetching blog posts from ${apiBaseUrl}/api/blog/posts?limit=100`);
        const res = await fetch(`${apiBaseUrl}/api/blog/posts?limit=100`);
        const data = await res.json();
        console.log(`Fetched ${data.data?.length || 0} blog posts`);
        if (data.data && Array.isArray(data.data)) {
            data.data.forEach(post => {
                routes.push(`/blog/${post.slug}`);
                blogPosts.set(post.slug, post);
            });
            console.log(`Added ${data.data.length} blog post routes`);
        }
    } catch (e) {
        console.error('Failed to fetch blog routes', e);
    }

    // Posts written in this repo render in full on the server.
    for (const p of nativePosts) {
      if (!routes.includes(p.url)) routes.push(p.url);
    }
    console.log(`Added ${nativePosts.length} native post routes`);

    // Skip ACP pages for now due to syntax highlighter SSR issues
    // They're technical content viewed by developers who can wait for client-side render
    // We can re-enable once we replace react-syntax-highlighter with a simpler solution
    console.log('Skipping ACP pages pre-rendering (technical content, less SEO critical)');

    // 5. Render
    console.log(`Prerendering ${routes.length} routes...`);
    
    for (const url of routes) {
      try {
          const { html: appHtml, helmet } = render(url, {});

          let html = template.replace('<!--app-html-->', appHtml);
          // Record which route this HTML is for. Netlify serves the root index.html
          // for client-only routes too, and hydrating it as another page fails.
          html = html.replace('<div id="root">', `<div id="root" data-prerendered="${url}">`);

          // Check if this is a blog post route
          const blogSlug = url.match(/^\/blog\/(.+)$/)?.[1];
          const post = blogSlug ? blogPosts.get(blogSlug) : null;

          let helmetHead = '';
          if (post) {
              // For blog posts, generate custom meta tags with extracted image
              const imageUrl = post.imageUrl || extractImageFromContent(post.mainContent || post.content) || 'https://l1beat.io/og/default.png';
              const fullImageUrl = imageUrl.startsWith('http') ? imageUrl : `https://l1beat.io${imageUrl}`;
              const description = post.excerpt || post.subtitle || '';
              const title = post.title || 'L1Beat - Avalanche L1 Analytics Platform';
              // Same BlogPosting data as src/components/SEO.tsx, since this head
              // replaces Helmet's for Substack posts.
              const pageUrl = `https://l1beat.io${url}`;
              const authorNames = post.authors?.length
                  ? post.authors
                  : post.authorProfiles?.length
                    ? post.authorProfiles.map((a) => a.name)
                    : post.author
                      ? [post.author]
                      : ['L1Beat'];
              const articleLd = {
                  '@context': 'https://schema.org',
                  '@type': 'BlogPosting',
                  headline: title,
                  description,
                  image: [fullImageUrl],
                  url: pageUrl,
                  mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
                  // publishedAt for both: the backend bumps updatedAt on every sync.
                  ...(post.publishedAt && { datePublished: post.publishedAt, dateModified: post.publishedAt }),
                  author: authorNames.map((name) =>
                      name === 'L1Beat' ? { '@type': 'Organization', name, url: 'https://l1beat.io' } : { '@type': 'Person', name },
                  ),
                  publisher: {
                      '@type': 'Organization',
                      name: 'L1Beat',
                      url: 'https://l1beat.io',
                      logo: { '@type': 'ImageObject', url: 'https://l1beat.io/apple-touch-icon.png' },
                  },
                  ...(post.tags?.length && { keywords: post.tags.join(', ') }),
              };

              helmetHead = `
                  <title>${title} | L1Beat</title>
                  <meta name="description" content="${description}" />
                  <meta property="og:type" content="article" />
                  <meta property="og:url" content="https://l1beat.io${url}" />
                  <meta property="og:title" content="${title}" />
                  <meta property="og:description" content="${description}" />
                  <meta property="og:image" content="${fullImageUrl}" />
                  <meta property="og:site_name" content="L1Beat" />
                  <meta name="twitter:card" content="summary_large_image" />
                  <meta name="twitter:url" content="https://l1beat.io${url}" />
                  <meta name="twitter:title" content="${title}" />
                  <meta name="twitter:description" content="${description}" />
                  <meta name="twitter:image" content="${fullImageUrl}" />
                  <meta property="tg:image" content="${fullImageUrl}" />
                  <link rel="canonical" href="https://l1beat.io${url}" />
                  <script data-rh="true" type="application/ld+json">${JSON.stringify(articleLd).replace(/</g, '\\u003c')}</script>
              `;
          } else {
              helmetHead = helmetTags(helmet);
          }

          await writePage(url, withHead(html, helmetHead));
          console.log(`Generated ${url}`);
      } catch (e) {
          console.error(`Error rendering ${url}:`, e);
      }
    }
    
    // Fixed pages that render in the browser get head-only files the same way.
    try {
      for (const seo of staticPages) {
        await writePage(seo.url, withHead(template.replace('<!--app-html-->', ''), helmetTags(renderHead(seo))));
      }
      console.log(`Generated ${staticPages.length} page heads`);
    } catch (e) {
      console.error('Failed to generate page heads', e);
    }

    // Chain pages render in the browser (their data is live), but each gets its
    // own HTML file so search results and link previews name the chain. The root
    // stays empty and unmarked, so the client renders it fresh.
    let chainPages = [];
    try {
      chainPages = await getChainPages();
      for (const seo of chainPages) {
        await writePage(seo.url, withHead(template.replace('<!--app-html-->', ''), helmetTags(renderHead(seo))));
      }
      console.log(`Generated ${chainPages.length} chain page heads`);
    } catch (e) {
      console.error('Failed to generate chain pages', e);
    }

    // sitemap.xml and robots.txt. Without them Netlify answers both paths with
    // the app's index.html.
    try {
      const siteUrl = 'https://l1beat.io';
      const entries = ['/', '/metrics', '/compare', '/stablecoins', '/rwa', '/staking', '/treasuries', '/trading', '/perps', '/lending', '/bridges', '/interchain', '/burn', '/acps', '/blog', '/api', '/brand', '/services']
        .map((url) => ({ url }));
      try {
        const { acps } = JSON.parse(await fs.readFile(path.resolve(root, 'dist/acps/processed-acps.json'), 'utf-8'));
        for (const acp of acps ?? []) if (acp.number != null) entries.push({ url: `/acps/${acp.number}` });
      } catch (e) {
        console.error('Sitemap: no ACP list', e.message);
      }
      for (const [slug, post] of blogPosts) {
        // publishedAt, not updatedAt: the backend bumps updatedAt on every sync.
        const date = post.publishedAt;
        entries.push({ url: `/blog/${slug}`, lastmod: date ? new Date(date).toISOString().slice(0, 10) : undefined });
      }
      for (const p of nativePosts) {
        if (!blogPosts.has(p.url.replace('/blog/', ''))) entries.push({ url: p.url, lastmod: p.lastmod });
      }
      for (const seo of chainPages) entries.push({ url: seo.url });

      const xmlEscape = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries.map(({ url, lastmod }) =>
          `  <url><loc>${xmlEscape(siteUrl + url)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`),
        '</urlset>',
        '',
      ].join('\n');
      await fs.writeFile(path.resolve(root, 'dist/sitemap.xml'), sitemap);
      await fs.writeFile(path.resolve(root, 'dist/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
      console.log(`Generated sitemap.xml with ${entries.length} URLs`);
    } catch (e) {
      console.error('Failed to generate sitemap', e);
    }

    // Dev and preview deploys are full copies of the site; keep them out of
    // search results so they don't compete with l1beat.io.
    const isPreview = process.env.CF_PAGES
      ? process.env.CF_PAGES_BRANCH !== 'main'
      : Boolean(process.env.CONTEXT) && process.env.CONTEXT !== 'production';
    if (isPreview) {
      // Added to the existing /* rule: a second /* rule drops some of the
      // first one's headers.
      const headersPath = path.resolve(root, 'dist/_headers');
      const headers = await fs.readFile(headersPath, 'utf-8');
      await fs.writeFile(headersPath, headers.replace(/^\/\*\n/m, '/*\n  X-Robots-Tag: noindex\n'));
      console.log('Preview deploy: added X-Robots-Tag noindex');
    }

    // Cleanup server build
    // await fs.rm(path.resolve(root, 'dist/server'), { recursive: true, force: true });
    console.log('SSG Build Complete!');
    
  } catch (e) {
    console.error('Build failed:', e);
    process.exit(1);
  }
}

generate();

