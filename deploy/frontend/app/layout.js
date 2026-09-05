import { Manrope, Space_Grotesk } from 'next/font/google';
import TopNav from '@/components/top-nav';
import Footer from '@/components/footer';
import './globals.css';

const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display'
});

const body = Manrope({
  subsets: ['latin'],
  variable: '--font-body'
});

export const metadata = {
  title: 'Investigación-EIC | Academic portal',
  description: 'Academic portal'
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${display.variable} ${body.variable}`}>
      <body>
        <div className="page-shell">
          {/* La navegación vive aquí para estar disponible en todas las rutas. */}
          <TopNav />
          {/* Cada página inyecta su contenido dentro de <main>. */}
          <main>{children}</main>
          <footer className="site-footer">
            <Footer />
          </footer>
        </div>
      </body>
    </html>
  );
}