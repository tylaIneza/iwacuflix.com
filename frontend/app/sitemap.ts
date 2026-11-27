import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const API_URL  = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Rebuild at most hourly so newly published titles get listed.
export const revalidate = 3600;

const STATIC_PATHS: { path: string; priority: number }[] = [
  { path: '/',                     priority: 1 },
  { path: '/about-us',             priority: 0.5 },
  { path: '/contact-us',           priority: 0.4 },
  { path: '/privacy-policy',       priority: 0.2 },
  { path: '/terms-and-conditions', priority: 0.2 },
  { path: '/dmca',                 priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    priority,
  }));

  // Published titles from the existing public API. If the API is unreachable
  // (e.g. at build time), fall back to static pages only.
  try {
    const res = await fetch(`${API_URL}/api/content?limit=200`, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate },
    });
    if (res.ok) {
      const items: { _id: string; updatedAt?: string; createdAt?: string }[] = await res.json();
      for (const c of items.slice(0, 200)) {
        entries.push({
          url: `${SITE_URL}/watch/${c._id}`,
          lastModified: c.updatedAt || c.createdAt,
          priority: 0.6,
        });
      }
    }
  } catch {
    /* static entries only */
  }

  return entries;
}
