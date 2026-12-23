import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Mono, Noto_Sans_Thai } from 'next/font/google';
import './globals.css';

const notoThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-thai',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const ibmMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'หมากรุกกระดาษ',
  description:
    'กระดานหมากรุกแบบกระดาษคัสตอม เสกและย้ายหมากได้อย่างอิสระ เลือกฝ่ายเดิน และคำนวณตาเดินที่ดีที่สุดด้วย Stockfish 19 พร้อมลูกศรชี้บนกระดาน',
  openGraph: {
    title: 'หมากรุกกระดาษ',
    description:
      'กระดานหมากรุกแบบกระดาษคัสตอม เสกและย้ายหมากได้อย่างอิสระ เลือกฝ่ายเดิน และคำนวณตาเดินที่ดีที่สุดด้วย Stockfish 19 พร้อมลูกศรชี้บนกระดาน',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'หมากรุกกระดาษ',
    description:
      'กระดานหมากรุกแบบกระดาษคัสตอม เสกและย้ายหมากได้อย่างอิสระ เลือกฝ่ายเดิน และคำนวณตาเดินที่ดีที่สุดด้วย Stockfish 19 พร้อมลูกศรชี้บนกระดาน',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="th"
      className={`${notoThai.variable} ${fraunces.variable} ${ibmMono.variable}`}
    >
      <body className="paper-canvas min-h-screen antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
