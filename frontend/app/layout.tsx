import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ኢትዮ ትሬድ - Ethio Trade',
  description: 'Ethiopian-themed paper trading platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
