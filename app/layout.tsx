import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import { AuthProvider } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'OptionsLab — Options Analysis Suite',
  description:
    'Comprehensive options pricing, strategy building, scenario analysis, Monte Carlo simulation, and volatility tools.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans bg-slate-950 text-slate-100 antialiased">
        <AuthProvider>
          <Sidebar />
          <main className="ml-64 min-h-screen">
            <div className="max-w-[1400px] mx-auto px-8 py-8">{children}</div>
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
