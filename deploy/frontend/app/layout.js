import { Manrope, Space_Grotesk } from 'next/font/google';
import TopNav from '@/components/top-nav';
import Footer from '@/components/footer';
import './globals.css';

// Se cargan dos familias tipográficas para separar texto y títulos.
const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display'
});

const body = Manrope({
  subsets: ['latin'],
  variable: '--font-body'
});

export const metadata = {
  title: 'Nulley | Academic portal',
  description: 'Academic portal'
};

// RootLayout envuelve todas las páginas de la aplicación.
// Aquí se aplica el shell común, la navegación superior y los estilos globales.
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