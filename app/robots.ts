import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/** Search engines and AI assistants are welcome on the pages; the API is not for crawling. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: '/api/' }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
