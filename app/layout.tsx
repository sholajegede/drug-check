import type { Metadata, Viewport } from 'next';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/600.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Drug Check: is this drug original?',
  description:
    'Take a photo of a drug pack. Drug Check tells you if the NAFDAC number belongs to that drug and reads the pack to you in English, Pidgin, Yorùbá, Hausa or Igbo.',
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
