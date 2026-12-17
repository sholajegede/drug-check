import type { Metadata, Viewport } from 'next';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/600.css';
import './globals.css';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author.name, url: SITE.author.url }],
  creator: SITE.author.name,
  category: 'health',
  keywords: [
    'NAFDAC number check',
    'is my drug original',
    'fake drugs Nigeria',
    'NAFDAC Greenbook',
    'verify medicine Nigeria',
    'drug check in Yoruba',
    'drug check in Hausa',
    'drug check in Igbo',
    'Pidgin',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE.name,
    locale: 'en_NG',
    title: 'Drug Check: is your drug original?',
    description: SITE.description,
  },
  twitter: {
    card: 'summary_large_image',
    creator: '@wani_shola',
    title: 'Drug Check: is your drug original?',
    description: SITE.description,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0A1C1F',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
