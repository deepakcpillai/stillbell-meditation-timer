import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://stillbell-meditation-timer.deepak-c-pillai.chatgpt.site'),
  title: 'StillBell Meditation Timer',
  description: 'A shareable meditation timer with custom interval bells.',
  manifest: '/site.webmanifest',
  openGraph: {
    title: 'StillBell Meditation Timer',
    description: 'Set custom meditation intervals and share the bell schedule.',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'StillBell meditation timer preview',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'StillBell Meditation Timer',
    description: 'Set custom meditation intervals and share the bell schedule.',
    images: ['/og.png'],
  },
};

export const viewport: Viewport = {
  initialScale: 1,
  themeColor: '#f7fbf6',
  viewportFit: 'cover',
  width: 'device-width',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
