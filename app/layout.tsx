import type { Metadata } from 'next';
import './globals.css';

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
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="paper-canvas min-h-screen antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
