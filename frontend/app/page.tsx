import type { Metadata } from 'next';
import HomeView from '@/components/home/HomeView';

// Render per request: the homepage switches views via ?type= / ?category= / ?q=,
// and a statically prerendered "/" makes the client router ignore links back to
// plain "/" (Next 16 production builds).
export const dynamic = 'force-dynamic';

const TITLE = 'Iwacuflix | Discover African Movies and Global Entertainment';
const DESCRIPTION =
  'Discover African cinema, independent films, and unforgettable entertainment on Iwacuflix. Explore stories, discover creators, and watch free.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/',
    type: 'website',
    siteName: 'Iwacuflix',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

/** Headline text editable in Admin → Homepage. Falls back to the built-in text. */
async function getHeroText(): Promise<{
  headline?: string; intro?: string;
  africanMode?: 'auto' | 'categories' | 'hidden'; africanCategories?: string[];
}> {
  try {
    const res = await fetch(`${API_URL}/api/settings`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!res.ok) return {};
    const s = await res.json();
    return { headline: s.heroHeadline, intro: s.heroIntro, africanMode: s.africanMode, africanCategories: s.africanCategories };
  } catch {
    return {};
  }
}

export default async function HomePage() {
  return <HomeView {...await getHeroText()} />;
}
