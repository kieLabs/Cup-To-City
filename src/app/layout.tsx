import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Brew Empire — From Tea Cart to City King',
  description:
    'Start with a street tea cart, serve customers, hire staff, expand your business, and buy the entire 3D city in Brew Empire.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#bae6fd',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="m-0 h-screen w-screen overflow-hidden bg-sky-200 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
