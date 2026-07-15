import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TOR-System',
  description: 'TOR development flow: pre-sale interview → review → proposal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
