import type { Metadata, Viewport } from 'next';
import { Bebas_Neue, Jersey_15 } from 'next/font/google';
import '../ui/theme.css';
import './globals.css';
import './fight.css';

const ui = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--ui' });
const pixel = Jersey_15({ subsets: ['latin'], weight: '400', variable: '--pixel' });
export const metadata: Metadata = { title: 'Revolusyon', description: 'Pick your move in secret, then clash at the same moment. A turn-based Filipino street fight for two players.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0a0f1c' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${ui.variable} ${pixel.variable}`}><body>{children}</body></html>;
}
