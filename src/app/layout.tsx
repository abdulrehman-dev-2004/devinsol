import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://devinsol.vercel.app"),
  title: "Devinsol Blog",
  description: "Articles and insights powered by AutoGeneratic Blog Automation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand">
              Devinsol
            </Link>
            <nav className="nav">
              <Link href="/">Home</Link>
              <Link href="/blog">Blog</Link>
            </nav>
          </div>
        </header>
        <main>
          <div className="container">{children}</div>
        </main>
        <footer className="site-footer">
          <div className="container">
            &copy; {new Date().getFullYear()} Devinsol. All rights reserved.
          </div>
        </footer>
      </body>
    </html>
  );
}
