import type { Metadata } from 'next';
import { Inter, Barlow_Condensed } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-barlow-condensed',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Krikbuzz Live — Real-Time Cricket Match Centre with AI',
  description:
    'Follow live cricket scores with sub-second WebSocket sync, missed-ball replay, over predictions, fan chat, and grounded AI match commentary.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${barlowCondensed.variable} dark`}>
      <body className="font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-100">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
