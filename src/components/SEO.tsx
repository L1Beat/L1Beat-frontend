import { Helmet } from 'react-helmet-async';

interface SEOProps {
    title: string;
    description: string;
    image?: string;
    url?: string;
    type?: 'website' | 'article';
    publishedTime?: string;
    modifiedTime?: string;
    author?: string;
    tags?: string[];
}

export function SEO({
    title,
    description,
    image,
    url,
    type = 'website',
    publishedTime,
    modifiedTime,
    author,
    tags = [],
}: SEOProps) {
    const siteUrl = 'https://l1beat.io';
    const fullUrl = url ? (url.startsWith('http') ? url : `${siteUrl}${url}`) : siteUrl;
    const fullTitle = `${title} | L1Beat`;

    // Use a default image if none provided
    const ogImage = image 
        ? (image.startsWith('http') ? image : `${siteUrl}${image}`)
        : `${siteUrl}/og/default.png`;

    // Article data for search results (headline, date, author, image).
    const articleLd =
        type === 'article'
            ? {
                  '@context': 'https://schema.org',
                  '@type': 'BlogPosting',
                  headline: title,
                  description,
                  image: [ogImage],
                  url: fullUrl,
                  mainEntityOfPage: { '@type': 'WebPage', '@id': fullUrl },
                  ...(publishedTime && { datePublished: publishedTime }),
                  ...((modifiedTime || publishedTime) && { dateModified: modifiedTime || publishedTime }),
                  author: (author ? author.split(/,\s*/) : ['L1Beat']).map((name) =>
                      name === 'L1Beat'
                          ? { '@type': 'Organization', name, url: siteUrl }
                          : { '@type': 'Person', name },
                  ),
                  publisher: {
                      '@type': 'Organization',
                      name: 'L1Beat',
                      url: siteUrl,
                      logo: { '@type': 'ImageObject', url: `${siteUrl}/apple-touch-icon.png` },
                  },
                  ...(tags.length > 0 && { keywords: tags.join(', ') }),
              }
            : null;

    return (
        <Helmet>
            {/* Basic Meta Tags */}
            <title>{fullTitle}</title>
            <meta name="description" content={description} />

            {/* Open Graph / Facebook */}
            <meta property="og:type" content={type} />
            <meta property="og:url" content={fullUrl} />
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={description} />
            <meta property="og:image" content={ogImage} />
            <meta property="og:site_name" content="L1Beat" />

            {/* Twitter Card */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:url" content={fullUrl} />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={ogImage} />
            <meta name="twitter:site" content="@l1beat_io" />
            <meta name="twitter:creator" content="@l1beat_io" />
            <meta name="twitter:domain" content="l1beat.io" />

            {/* Article specific tags */}
            {type === 'article' && (
                <>
                    {publishedTime && (
                        <meta property="article:published_time" content={publishedTime} />
                    )}
                    {modifiedTime && (
                        <meta property="article:modified_time" content={modifiedTime} />
                    )}
                    {author && (
                        <meta property="article:author" content={author} />
                    )}
                    {tags.map((tag) => (
                        <meta key={tag} property="article:tag" content={tag} />
                    ))}
                </>
            )}

            {/* Telegram specific (uses OG tags but also supports tg:image) */}
            <meta property="tg:image" content={ogImage} />

            {articleLd && (
                <script type="application/ld+json">
                    {JSON.stringify(articleLd).replace(/</g, '\\u003c')}
                </script>
            )}

            {/* Canonical URL */}
            <link rel="canonical" href={fullUrl} />
        </Helmet>
    );
}
